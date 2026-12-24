// The 3D map (PLAN-WORLD.md "Also asked"; PROGRESS-LOOP.md item 4): the map screen as a real little landscape - the
// ground around where you're looking as a heightfield (terrain.js, hills drawn 2.5x as high so the geography reads),
// the 2D map's own drawing (districts, water, roads, landmarks, the route) laid over it, buildings and landmarks
// standing up as blocks, you and your friend as arrows, the cops as red dots, your pins as tall coloured posts.
//
// It looks the way the game does (from the south-west), so the map screen's pan and zoom (MapScreen cx, cy, s - drag,
// wheel, the sticks) move it the same way; a tap finds the spot on the ground under it (pick).
import {B} from './world.js'
import {height} from './terrain.js'
import {U,V} from './models.js'
const T=window.THREE,EX=2.5,N=96
// A DISCOVERED MAP. Robert: "the map needs to work like a real map where areas ive discorved in the map
// are always there and theres no lag when moving the map around. the mapo should only show you chunks
// you have actually driven through so there should be no lag when viewing the map sicne it doesnt have
// to come up with naything new."
//
// He is right, and it is a better design than what was here. The old map built ONE patch around
// wherever you were looking and rebuilt it as you panned - so panning generated world (the lag) and
// threw the old patch away (the vanishing). Making the rebuild faster, which is what the last round
// did, never addressed either.
//
// Now: fixed tiles on a fixed grid, each built ONCE from ground the player has actually driven through,
// and kept. Panning builds nothing. Nothing is ever thrown away while you look at it.
const TILE=8*B            // 384 m: eight chunks square
const TN=24               // cells across a tile's heightfield - 16 m a cell
const TPX=512             // its painting, 1.3 pixels a metre (the old map managed 0.6)
const TILE_CAP=80         // tiles kept: about 11 square kilometres of explored ground
export class Map3D{
 constructor(host){
  this.canvas=document.createElement('canvas');this.canvas.className='map3d';host.after(this.canvas)
  this.gl=new T.WebGLRenderer({canvas:this.canvas,antialias:true});this.gl.outputEncoding=T.sRGBEncoding
  this.scene=new T.Scene();this.scene.background=new T.Color(0x222733).convertSRGBToLinear();this.scene.fog=null
  this.cam=new T.PerspectiveCamera(42,1,1,20000)
  // (the ground is the tiles now - there is no single moving mesh any more)
  // (water is painted into each tile, so there is no sea plane to size either)
  // (lit, so a block's sides read darker than its top - the sun in the north-west, as the game's shadows have it)
  this.scene.add(new T.HemisphereLight(0xffffff,0x8a90a0,.75));const sun=new T.DirectionalLight(0xffffff,.65);sun.position.set(-1,1.6,-.5);this.scene.add(sun)
  // (three r128: the colour buffer is sized from count at the first setColorAt - colour every slot first,
  //  then count. Each tile does this for itself in tileBlocks.)
  // every tile ever built, by '<ti>,<tj>'. Kept - that is the whole point.
  this.tiles=new Map()
  this.tileRoot=new T.Group;this.scene.add(this.tileRoot)
  this.marks=new T.Group;this.scene.add(this.marks)
  // reused marker meshes - see render(): nothing is allocated per frame
  this.pool=[]
 }
 // ---------------------------------------------------------------- the discovered map, in tiles
 // One tile: its ground, its painting and its buildings, built once from the chunks inside it and then
 // left alone. A tile is built only when the player has actually driven through part of it, and the
 // parts they have NOT driven through are painted dark - so the map fills in as you explore, and
 // nothing on it was ever invented on your behalf.
 buildTile(g,maps,ti,tj){
  const seed=g.seed,x0=ti*TILE,y0=tj*TILE,c=TILE/TN
  const seen=g.seen||new Set()
  // the ground, as a heightfield over the tile
  const pos=[],uv=[],col=[],idx=[],hs=new Float32Array((TN+1)*(TN+1))
  for(let a=0;a<=TN;a++)for(let k=0;k<=TN;k++)hs[a*(TN+1)+k]=height(seed,x0+k*c,y0+a*c)
  const H=(a,k)=>hs[Math.max(0,Math.min(TN,a))*(TN+1)+Math.max(0,Math.min(TN,k))]
  for(let a=0;a<=TN;a++)for(let k=0;k<=TN;k++){
   pos.push(x0+k*c,H(a,k)*EX,-(y0+a*c));uv.push(k/TN,a/TN)
   const sx=(H(a,k+1)-H(a,k-1))*EX/(2*c),sy=(H(a+1,k)-H(a-1,k))*EX/(2*c)
   const lit=Math.min(1.18,Math.max(.62,1+((.53*sx-.25*sy+.81)/Math.hypot(sx,sy,1)-.81)*1.5))
   col.push(lit,lit,lit)
  }
  for(let a=0;a<TN;a++)for(let k=0;k<TN;k++){const i=a*(TN+1)+k;idx.push(i,i+1,i+TN+2,i,i+TN+2,i+TN+1)}
  const geo=new T.BufferGeometry();geo.setIndex(idx)
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('color',new T.Float32BufferAttribute(col,3))
  // its painting
  const canvas=document.createElement('canvas');canvas.width=canvas.height=TPX
  const tex=new T.CanvasTexture(canvas);tex.encoding=T.sRGBEncoding;tex.anisotropy=8
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({map:tex,vertexColors:true}))
  const tile={mesh,canvas,tex,hs,c,x0,y0,ti,tj,blocks:null,cones:null,seenCount:0,used:0}
  this.tileRoot.add(mesh)
  this.tiles.set(ti+','+tj,tile)
  this.paintTile(g,maps,null,tile)
  this.tileBlocks(g,maps,tile)
  // keep a lid on it: the furthest tile from the one just built goes if we are over the cap
  if(this.tiles.size>TILE_CAP){
   let worst=null,far=-1
   for(const [k,t] of this.tiles){
    const d=Math.hypot(t.ti-ti,t.tj-tj)
    if(d>far){far=d;worst=k}
   }
   if(worst&&worst!==ti+','+tj)this.dropTile(worst)
  }
  return tile
 }
 dropTile(key){
  const t=this.tiles.get(key);if(!t)return
  this.tileRoot.remove(t.mesh);t.mesh.geometry.dispose();t.mesh.material.dispose();t.tex.dispose()
  if(t.blocks){this.tileRoot.remove(t.blocks);t.blocks.geometry.dispose();t.blocks.material.dispose()}
  if(t.cones){this.tileRoot.remove(t.cones);t.cones.geometry.dispose();t.cones.material.dispose()}
  this.tiles.delete(key)
 }
 // A tile's painting: the 2D map's own drawing over the tile, with everything the player has NOT been
 // through blacked back out. Repainted only when the discovered ground inside it changes, or the route
 // does - never while panning.
 paintTile(g,maps,nav,tile){
  const c=tile.canvas.getContext('2d'),k=TPX/TILE
  c.setTransform(1,0,0,1,0,0);c.fillStyle='#39404e';c.fillRect(0,0,TPX,TPX)
  c.save()
  c.setTransform(k,0,0,-k,-tile.x0*k,(tile.y0+TILE)*k)
  // The painting carries the height ramp and the contour lines, but NOT the hillshade: this tile is
  // laid on a real heightfield lit by its own sun (see the vertex colours in buildTile), so a second
  // hillshade painted into the texture fights the first and the ground comes out muddy instead of
  // deep. The ramp is the part the geometry cannot give you - it says how high, not just which way.
  maps.paintArea(c,g,nav||{pins:[],route:[]},tile.x0,tile.y0,tile.x0+TILE,tile.y0+TILE,2.2,
   {px:TPX/TILE,shade:false,contour:true,level:0})
  c.restore()
  // the fog: chunks never visited go back to dark
  const seen=g.seen||new Set()
  let n=0
  c.setTransform(1,0,0,1,0,0);c.fillStyle='#2b3038'
  const per=TPX/(TILE/B)
  for(let i=0;i<TILE/B;i++)for(let j=0;j<TILE/B;j++){
   const ci=tile.ti*(TILE/B)+i, cj=tile.tj*(TILE/B)+j
   if(seen.has(ci+','+cj)){n++;continue}
   // canvas y runs the other way from world y
   c.fillRect(i*per,TPX-(j+1)*per,per+1,per+1)
  }
  tile.seenCount=n
  tile.tex.needsUpdate=true
 }
 // the buildings inside a tile, instanced once
 tileBlocks(g,maps,tile){
  const seed=g.seed,seen=g.seen||new Set()
  const bank=this.blockBank||(this.blockBank=new Map())
  const want=[]
  const per=TILE/B
  for(let i=0;i<per;i++)for(let j=0;j<per;j++){
   const ci=tile.ti*per+i, cj=tile.tj*per+j
   if(!seen.has(ci+','+cj))continue          // undiscovered ground shows no buildings
   const key=seed+'|'+ci+','+cj
   let list=bank.get(key)
   if(!list){
    list=[]
    const b=maps.chunk(seed,ci,cj)
    for(const o of b.items){
     if(!o.block&&o.type!=='garage'||o.h<3||o.w*o.l<8||o.z0)continue
     const cone=['pyramid','minipyramid','volcano','obelisk','turret','skyscraper','crane'].includes(o.type)&&o.type!=='skyscraper'&&o.type!=='crane'
     const tall=o.type==='skyscraper'||o.type==='crane'
     list.push({x:o.x,y:o.y,w:o.w,l:o.l,h:o.h*(tall?1:1.4),cone,col:PAINT[o.type]||'#d9d3c5'})
    }
    bank.set(key,list)
    if(bank.size>9000)bank.delete(bank.keys().next().value)
   }
   for(const o of list)want.push(o)
  }
  if(tile.blocks){this.tileRoot.remove(tile.blocks);tile.blocks.geometry.dispose();tile.blocks.material.dispose();tile.blocks=null}
  if(tile.cones){this.tileRoot.remove(tile.cones);tile.cones.geometry.dispose();tile.cones.material.dispose();tile.cones=null}
  const boxes=want.filter(o=>!o.cone),cones=want.filter(o=>o.cone)
  const M=new T.Matrix4(),C=new T.Color(),Q=new T.Quaternion(),P=new T.Vector3(),S=new T.Vector3()
  const put=(list,geo,mat)=>{
   if(!list.length)return null
   const m=new T.InstancedMesh(geo,mat,list.length);m.frustumCulled=true
   for(let i=0;i<list.length;i++)m.setColorAt(i,new T.Color(1,1,1))
   list.forEach((o,i)=>{
    P.set(o.x,this.tileAt(tile,o.x,o.y),-o.y);S.set(o.w,o.h,o.l);M.compose(P,Q,S)
    m.setMatrixAt(i,M);C.set(o.col).convertSRGBToLinear();m.setColorAt(i,C)
   })
   m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true
   this.tileRoot.add(m)
   return m
  }
  tile.blocks=put(boxes,this.boxGeo||(this.boxGeo=new T.BoxGeometry(1,1,1).translate(0,.5,0)),new T.MeshLambertMaterial())
  tile.cones=put(cones,this.coneGeo||(this.coneGeo=new T.ConeGeometry(.7071,1,4).rotateY(Math.PI/4).translate(0,.5,0)),new T.MeshLambertMaterial({flatShading:true}))
 }
 // a tile's own ground height at a point
 tileAt(tile,x,y){
  const k=Math.max(0,Math.min(TN,Math.round((x-tile.x0)/tile.c))),a=Math.max(0,Math.min(TN,Math.round((y-tile.y0)/tile.c)))
  return tile.hs[a*(TN+1)+k]*EX
 }
 // The ground's height anywhere on the map, taken from whichever tile holds that point. Used to stand
 // the markers and the buildings on the ground; returns 0 off the explored map, which is where there
 // is no ground to stand on anyway.
 at(x,y){
  const t=this.tiles.get(Math.floor(x/TILE)+','+Math.floor(y/TILE))
  return t?this.tileAt(t,x,y):0
 }
 // draw it: the tiles the camera can see, built once each and kept. The camera is from the south-west
 // at a distance set by the zoom, as the game's own view is.
 render(g,maps,nav,me){
  const el=maps.el,W=el.clientWidth||800,Hh=el.clientHeight||500,r=Math.min(devicePixelRatio||1,2)
  if(this.canvas.width!==Math.round(W*r)||this.canvas.height!==Math.round(Hh*r))this.gl.setSize(W,Hh,false),this.gl.setPixelRatio(r),this.canvas.style.width=this.canvas.style.height=''
  const D=1100/maps.s
  if(this.seed!==g.seed){for(const k of [...this.tiles.keys()])this.dropTile(k);this.seed=g.seed;this.blockBank=null}

  // WHICH TILES ARE IN VIEW. Generous: a tile either side of what the camera can see, so a tile is
  // never built in the moment it first appears at the edge.
  const reach=D*1.6
  const ti0=Math.floor((maps.cx-reach)/TILE),ti1=Math.floor((maps.cx+reach)/TILE)
  const tj0=Math.floor((maps.cy-reach)/TILE),tj1=Math.floor((maps.cy+reach)/TILE)
  const seen=g.seen||new Set(),per=TILE/B

  // AT MOST ONE TILE A FRAME, and only tiles the player has actually driven through. Panning over
  // ground already built does nothing at all - which is the whole point of the design.
  let job=null
  for(let ti=ti0;ti<=ti1&&!job;ti++)for(let tj=tj0;tj<=tj1;tj++){
   const key=ti+','+tj
   const tile=this.tiles.get(key)
   // how much of this tile the player has been through
   let n=0
   for(let i=0;i<per;i++)for(let j=0;j<per;j++)if(seen.has((ti*per+i)+','+(tj*per+j)))n++
   if(!n)continue                                  // never been here: nothing to draw
   if(!tile){job={ti,tj,make:true};break}
   if(n!==tile.seenCount){job={ti,tj,tile};break}  // explored more of it since it was painted
  }
  if(job){
   if(job.make)this.buildTile(g,maps,job.ti,job.tj)
   else{this.paintTile(g,maps,nav,job.tile);this.tileBlocks(g,maps,job.tile)}
   maps.dirty=true                        // come back next frame and do the next one
  }

  const key=nav.pins.map(p=>p.x|0).join()+':'+nav.route.length+':'+(nav.route[0]?.[0]|0)
  if(key!==this.routeKey){this.routeKey=key;for(const t of this.tiles.values())t.stale=true}
  if(!job)for(const t of this.tiles.values())if(t.stale){t.stale=false;this.paintTile(g,maps,nav,t);maps.dirty=true;break}
  const ty=this.at(maps.cx,maps.cy),el2=.95,P=new T.Vector3(maps.cx,ty,-maps.cy)
  this.cam.position.set(P.x+V*Math.cos(el2)*D,ty+Math.sin(el2)*D,P.z+U*Math.cos(el2)*D);this.cam.lookAt(P)
  this.cam.aspect=W/Hh;this.cam.far=D*6;this.cam.updateProjectionMatrix()
  // MARKERS, POOLED. This used to throw every marker away and build new ones each frame - a new Mesh
  // AND a new MeshBasicMaterial per player and per pin, every frame, none of them ever disposed. A
  // material is not a cheap object: three.js looks up or compiles a program for each one. With a few
  // cops and a pin or two that was most of the 32 ms a frame the map was costing while you panned it.
  //
  // Now they are kept and reused: take the next one from the pool, set where it is and what colour,
  // and hide whatever is left over. Nothing is allocated in a steady state.
  const sz=D/60
  let used=0
  const take=(geo,col)=>{
   let m=this.pool[used]
   if(!m){m=this.pool[used]={mesh:new T.Mesh(geo,new T.MeshBasicMaterial({color:col}))};this.marks.add(m.mesh)}
   if(m.mesh.geometry!==geo)m.mesh.geometry=geo
   if(m.mesh.material.color.getHex()!==col)m.mesh.material.color.setHex(col)
   m.mesh.visible=true;m.mesh.rotation.set(0,0,0);used++
   return m.mesh
  }
  const arrow=this.arrow||(this.arrow=new T.ConeGeometry(.6,1.6,3).rotateX(-Math.PI/2))
  const dot=this.dot||(this.dot=new T.SphereGeometry(.5,8,6))
  const post=this.post||(this.post=new T.CylinderGeometry(.15,.15,1,6).translate(0,.5,0))
  for(const q of g.players||[]){
   const o=q.car||q.walker;if(!o||q.out)continue
   const m=take(arrow,q.down?0xff5442:q.idx===me?0xffdc44:0x6fb7ff)
   m.scale.setScalar(sz);m.position.set(o.x,this.at(o.x,o.y)+sz*1.5,-o.y);m.rotation.y=-o.a+Math.PI
  }
  for(const a of g.traffic?.cops||[]){
   const m=take(dot,0xff3642)
   m.scale.setScalar(sz*.8);m.position.set(a.x,this.at(a.x,a.y)+sz,-a.y)
  }
  for(const p of nav.pins){
   const h=sz*8,col=typeof p.col==='string'?parseInt(p.col.slice(1),16):p.col
   const m=take(post,col)
   m.scale.set(sz,h,sz);m.position.set(p.x,this.at(p.x,p.y),-p.y)
   const top=take(dot,col)
   top.scale.setScalar(sz*1.6);top.position.set(p.x,this.at(p.x,p.y)+h,-p.y)
  }
  for(let k=used;k<this.pool.length;k++)this.pool[k].mesh.visible=false
  this.gl.render(this.scene,this.cam)
 }
 // (the warmer is gone: with tiles there is nothing to generate while the map is open at all)
 // the world point under a pixel of the map (for a tap): where the ray meets the ground
 pick(X,Y){
  if(!this.tiles.size)return null
  const r=this.canvas.getBoundingClientRect(),ndc=new T.Vector2(X/this.canvas.width*2-1,-(Y/this.canvas.height*2-1)),ray=new T.Raycaster()
  ray.setFromCamera(ndc,this.cam);const hit=ray.intersectObjects([...this.tiles.values()].map(t=>t.mesh))[0]
  return hit?[hit.point.x,-hit.point.z]:null
 }
}
// the blocks' colours (the 2D map's)
const PAINT={house:'#e8dcc5',shop:'#efe2c9',diner:'#f2d9c2',office:'#aab3c4',depot:'#b9b2a2',barn:'#c96a52',policehq:'#4a72c4',firehall:'#c84a3c',hospital:'#f4f6f8',
 school:'#c97d5c',mart:'#f2efe6',parkade:'#bdb8ad',garage:'#bdb8ad',skyscraper:'#5f9bcb',haunted:'#6a4f80',scaffold:'#f2b705',crane:'#f2b705',pyramid:'#e0b872',minipyramid:'#e0b872',
 volcano:'#4a3f3f',obelisk:'#e4c487',turret:'#a39b8c',keep:'#a8a091',wall:'#a8a091',saloon:'#b8743f',cabin:'#8b5a3c',gable:'#9b4a3a',windmill:'#3f6b8f',farmhouse:'#c9b79a',
 ginger:'#b8763a',cupcake:'#ff8fb8',barracks:'#6f7752',hangar:'#8f98a3',tudor:'#f2ece0',mesa:'#c96a3d',butte:'#b55a34',watertower:'#9b6a42'}
