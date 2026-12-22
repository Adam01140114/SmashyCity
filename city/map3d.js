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
export class Map3D{
 constructor(host){
  this.canvas=document.createElement('canvas');this.canvas.className='map3d';host.after(this.canvas)
  this.gl=new T.WebGLRenderer({canvas:this.canvas,antialias:true});this.gl.outputEncoding=T.sRGBEncoding
  this.scene=new T.Scene();this.scene.background=new T.Color(0x9fd3ea).convertSRGBToLinear();this.scene.fog=new T.Fog(0x9fd3ea,1,10)
  this.cam=new T.PerspectiveCamera(42,1,1,20000);this.built=null
  this.paint=document.createElement('canvas');this.paint.width=this.paint.height=2048
  this.tex=new T.CanvasTexture(this.paint);this.tex.encoding=T.sRGBEncoding;this.tex.anisotropy=8
  this.ground=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({map:this.tex,vertexColors:true}));this.scene.add(this.ground)
  const sea=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:new T.Color(0x2fa8cc).convertSRGBToLinear(),transparent:true,opacity:.55}));sea.position.y=.2;this.sea=sea;this.scene.add(sea)
  // (lit, so a block's sides read darker than its top - the sun in the north-west, as the game's shadows have it)
  this.scene.add(new T.HemisphereLight(0xffffff,0x8a90a0,.75));const sun=new T.DirectionalLight(0xffffff,.65);sun.position.set(-1,1.6,-.5);this.scene.add(sun)
  this.blocks=new T.InstancedMesh(new T.BoxGeometry(1,1,1).translate(0,.5,0),new T.MeshLambertMaterial(),3000);this.blocks.frustumCulled=false
  // (three r128: the colour buffer is sized from count at the first setColorAt - colour every slot first, then count)
  for(let i=0;i<3000;i++)this.blocks.setColorAt(i,new T.Color(1,1,1));this.blocks.count=0;this.scene.add(this.blocks)
  this.cones=new T.InstancedMesh(new T.ConeGeometry(.7071,1,4).rotateY(Math.PI/4).translate(0,.5,0),new T.MeshLambertMaterial({flatShading:true}),400);this.cones.frustumCulled=false
  for(let i=0;i<400;i++)this.cones.setColorAt(i,new T.Color(1,1,1));this.cones.count=0;this.scene.add(this.cones)
  this.marks=new T.Group;this.scene.add(this.marks)
  // reused marker meshes - see render(): nothing is allocated per frame
  this.pool=[]
 }
 // the area: A metres square round (cx, cy), N x N cells; its painting (the 2D map's drawing, north up) and its blocks
 build(g,maps,cx,cy,A){
  const seed=g.seed,x0=Math.round((cx-A/2)/B)*B,y0=Math.round((cy-A/2)/B)*B,c=A/N
  this.built={x0,y0,A,cx,cy,seed,route:''}
  const pos=[],uv=[],col=[],idx=[],hs=new Float32Array((N+1)*(N+1))
  for(let a=0;a<=N;a++)for(let k=0;k<=N;k++)hs[a*(N+1)+k]=height(seed,x0+k*c,y0+a*c)
  const H=(a,k)=>hs[Math.max(0,Math.min(N,a))*(N+1)+Math.max(0,Math.min(N,k))]
  for(let a=0;a<=N;a++)for(let k=0;k<=N;k++){
   pos.push(x0+k*c,H(a,k)*EX,-(y0+a*c));uv.push(k/N,a/N)
   const sx=(H(a,k+1)-H(a,k-1))*EX/(2*c),sy=(H(a+1,k)-H(a-1,k))*EX/(2*c),lit=Math.min(1.18,Math.max(.62,1+((.53*sx-.25*sy+.81)/Math.hypot(sx,sy,1)-.81)*4))
   col.push(lit,lit,lit)
  }
  for(let a=0;a<N;a++)for(let k=0;k<N;k++){const i=a*(N+1)+k;idx.push(i,i+1,i+N+2,i,i+N+2,i+N+1)}
  const geo=new T.BufferGeometry();geo.setIndex(idx);geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setAttribute('color',new T.Float32BufferAttribute(col,3))
  this.ground.geometry.dispose();this.ground.geometry=geo
  this.sea.scale.set(A,1,A);this.sea.position.set(x0+A/2,.2,-(y0+A/2))
  this.hs=hs;this.c=c
  // blocks: buildings, landmarks (tall ones as points: pyramids, volcanoes, towers)
  let nb=0,nc=0;const M=new T.Matrix4(),C=new T.Color(),Q=new T.Quaternion(),P=new T.Vector3(),S=new T.Vector3()
  const i0=Math.floor(x0/B),j0=Math.floor(y0/B),n=Math.ceil(A/B)
  // THE BLOCKS. This walks every chunk in the patch - about 1,225 of them holding some 25,000 items -
  // and it is the whole of the rebuild cost. Measured:
  //
  //   panning into new ground   1225 lookups, 78.6 ms generating, 103.6 ms in all
  //   panning over seen ground  1225 lookups,  0.7 ms generating,  29.0 ms in all
  //
  // Two separate costs. Generating unseen chunks is the big one, and that is dealt with by warming
  // them ahead of the view a few a frame (see `warm` below). The 29 ms that remains is THIS: deciding
  // all over again, for 25,000 items, which are big enough to draw and what colour they are - every
  // rebuild, for chunks that have not changed since the last one.
  //
  // Kept per chunk now, so a rebuild copies numbers instead of re-reading the world.
  //
  // AND A BUDGET. Even with the bank, panning into ground nobody has looked at still has to generate
  // it, and that was 50-80 ms landing in one frame. So a build spends only so long making new chunks:
  // past that it leaves the rest out and says so, and the next frame picks up where it stopped. The
  // blocks in the far corner of the patch arrive a frame or two late, which nobody can see, instead of
  // the whole map freezing, which everybody can.
  const bank=this.blockBank||(this.blockBank=new Map())
  const t0=performance.now(),makeBudget=6
  let ranOut=false
  for(let i=i0;i<i0+n;i++)for(let j=j0;j<j0+n;j++){
   const key=seed+'|'+i+','+j
   let list=bank.get(key)
   if(!list){
    if(performance.now()-t0>makeBudget){ranOut=true;continue}
    list=[]
    const b=maps.chunk(seed,i,j)
    for(const o of b.items){
     if(!o.block&&o.type!=='garage'||o.h<3||o.w*o.l<8||o.z0)continue
     const cone=['pyramid','minipyramid','volcano','obelisk','turret','skyscraper','crane'].includes(o.type)&&o.type!=='skyscraper'&&o.type!=='crane'
     const tall=o.type==='skyscraper'||o.type==='crane'
     list.push({x:o.x,y:o.y,w:o.w,l:o.l,h:o.h*(tall?1:1.4),cone,col:PAINT[o.type]||'#d9d3c5'})
    }
    bank.set(key,list)
    if(bank.size>9000)bank.delete(bank.keys().next().value)
   }
   for(const o of list){
    // the HEIGHT is not kept with the block: it comes from this patch's own grid, which moves every
    // time the patch does, so it has to be read fresh each build
    P.set(o.x,this.at(o.x,o.y),-o.y);S.set(o.w,o.h,o.l);M.compose(P,Q,S);C.set(o.col).convertSRGBToLinear()
    if(o.cone&&nc<400){this.cones.setMatrixAt(nc,M);this.cones.setColorAt(nc++,C)}
    else if(nb<3000){this.blocks.setMatrixAt(nb,M);this.blocks.setColorAt(nb++,C)}
   }
  }
  // `short` means some of the patch's blocks are missing because the budget ran out; render() sees it
  // and runs the block pass again next frame, which by then has more of the ground already made.
  this.built.short=ranOut
  this.blocks.count=nb;this.cones.count=nc
  for(const m of [this.blocks,this.cones]){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}
 }
 // the ground's height on the map (as drawn: EX times the terrain), from the built grid
 at(x,y){
  const b=this.built;if(!b)return 0
  const k=Math.max(0,Math.min(N,Math.round((x-b.x0)/this.c))),a=Math.max(0,Math.min(N,Math.round((y-b.y0)/this.c)))
  return this.hs[a*(N+1)+k]*EX
 }
 // the map's own drawing, north up, over the area (repainted when the route or the pins change)
 repaint(g,maps,nav){
  const b=this.built,c=this.paint.getContext('2d'),k=this.paint.width/b.A
  c.setTransform(1,0,0,1,0,0);c.fillStyle='#4a4e5e';c.fillRect(0,0,this.paint.width,this.paint.height)
  // (the 2D map draws in world units through its own transform: give it ours - north up, the area filling the canvas;
  //  canvas y down = world y down the texture, so flip)
  c.setTransform(k,0,0,-k,-b.x0*k,(b.y0+b.A)*k)
  maps.paintArea(c,g,nav,b.x0,b.y0,b.x0+b.A,b.y0+b.A,2.2)
  this.tex.needsUpdate=true
 }
 // draw it: built round where the map looks (rebuilt when that moves far or the zoom needs more), the camera from
 // the south-west at a distance set by the zoom
 render(g,maps,nav,me){
  const el=maps.el,W=el.clientWidth||800,Hh=el.clientHeight||500,r=Math.min(devicePixelRatio||1,2)
  if(this.canvas.width!==Math.round(W*r)||this.canvas.height!==Math.round(Hh*r))this.gl.setSize(W,Hh,false),this.gl.setPixelRatio(r),this.canvas.style.width=W+'px',this.canvas.style.height=Hh+'px'
  const D=1100/maps.s,A=Math.min(3200,Math.max(1100,D*2.4)),b=this.built
  // WARM THE GROUND AHEAD. Generating chunks nobody has looked at yet is 63-79 ms of a 103 ms rebuild,
  // and it all lands in one frame the moment you pan far enough. So do it beforehand, a handful a
  // frame, in a ring OUTSIDE the patch - the ground you are about to reach. By the time the rebuild
  // comes the chunks are already made and it costs 29 ms instead of 103.
  //
  // A budget rather than a count: generating a chunk is not a fixed price, and a frame is 16 ms.
  if(b&&b.seed===g.seed)this.warm(maps,g.seed,A)
  const moved=!b||b.seed!==g.seed||Math.hypot(maps.cx-b.cx,maps.cy-b.cy)>A*.14||A>b.A*1.3||A<b.A*.6
  if(moved){this.build(g,maps,maps.cx,maps.cy,A);this.repaint(g,maps,nav)}
  else if(b.short){
   // the last build ran out of budget making new ground; more of it exists by now, so carry on
   this.build(g,maps,b.cx,b.cy,b.A);this.repaint(g,maps,nav)
  }
  const key=nav.pins.map(p=>p.x|0).join()+':'+nav.route.length+':'+(nav.route[0]?.[0]|0)
  if(key!==this.built.route){this.built.route=key;this.repaint(g,maps,nav)}
  const ty=this.at(maps.cx,maps.cy),el2=.95,P=new T.Vector3(maps.cx,ty,-maps.cy)
  this.cam.position.set(P.x+V*Math.cos(el2)*D,ty+Math.sin(el2)*D,P.z+U*Math.cos(el2)*D);this.cam.lookAt(P)
  this.cam.aspect=W/Hh;this.cam.far=D*6;this.cam.updateProjectionMatrix();this.scene.fog.near=D*1.6;this.scene.fog.far=D*3.2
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
 // Make chunks the map is about to need, a few a frame, so a rebuild never has to make them all at
 // once. Walks outward in rings from the patch's edge and stops on a time budget; chunks already made
 // cost nothing to skip, so this settles to doing nothing once you stop moving.
 warm(maps,seed,A){
  const b=this.built;if(!b)return
  const i0=Math.floor(b.x0/B),j0=Math.floor(b.y0/B),n=Math.ceil(A/B)
  const ring=(this.warmRing=(this.warmRing||0))
  const t0=performance.now(),budget=3.5                  // ms a frame: a fifth of a frame at 60fps
  let made=0
  // one ring out from the patch each pass, up to four rings - beyond that is further than a pan can
  // reach before the next rebuild anyway
  for(let pass=0;pass<4;pass++){
   const r=1+((ring+pass)%4)
   for(let i=i0-r;i<i0+n+r;i++)for(let j=j0-r;j<j0+n+r;j++){
    // only the ring itself, not the inside of it, which is already built
    if(i>=i0-r+1&&i<i0+n+r-1&&j>=j0-r+1&&j<j0+n+r-1)continue
    const key=seed+'|'+i+','+j
    if(this.blockBank&&this.blockBank.has(key))continue
    maps.chunk(seed,i,j)
    made++
    if(performance.now()-t0>budget){this.warmRing=(ring+pass)%4;this.warmed=(this.warmed||0)+made;return}
   }
  }
  this.warmRing=(ring+1)%4
  this.warmed=(this.warmed||0)+made
 }
 // the world point under a pixel of the map (for a tap): where the ray meets the ground
 pick(X,Y){
  if(!this.built)return null
  const r=this.canvas.getBoundingClientRect(),ndc=new T.Vector2(X/this.canvas.width*2-1,-(Y/this.canvas.height*2-1)),ray=new T.Raycaster()
  ray.setFromCamera(ndc,this.cam);const hit=ray.intersectObject(this.ground)[0]
  return hit?[hit.point.x,-hit.point.z]:null
 }
}
// the blocks' colours (the 2D map's)
const PAINT={house:'#e8dcc5',shop:'#efe2c9',diner:'#f2d9c2',office:'#aab3c4',depot:'#b9b2a2',barn:'#c96a52',policehq:'#4a72c4',firehall:'#c84a3c',hospital:'#f4f6f8',
 school:'#c97d5c',mart:'#f2efe6',parkade:'#bdb8ad',garage:'#bdb8ad',skyscraper:'#5f9bcb',haunted:'#6a4f80',scaffold:'#f2b705',crane:'#f2b705',pyramid:'#e0b872',minipyramid:'#e0b872',
 volcano:'#4a3f3f',obelisk:'#e4c487',turret:'#a39b8c',keep:'#a8a091',wall:'#a8a091',saloon:'#b8743f',cabin:'#8b5a3c',gable:'#9b4a3a',windmill:'#3f6b8f',farmhouse:'#c9b79a',
 ginger:'#b8763a',cupcake:'#ff8fb8',barracks:'#6f7752',hangar:'#8f98a3',tudor:'#f2ece0',mesa:'#c96a3d',butte:'#b55a34',watertower:'#9b6a42'}
