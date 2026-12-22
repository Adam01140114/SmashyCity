// Low-detail distant scenery for the perspective camera. Distant lots are keyed to
// the same chunk coordinates as the streamed street, so the skyline has parallax.
import {zone,landmark,mod} from './world.js'
import {height} from './terrain.js'
import {tile,wanted,skyline as ridgeTops,treesIn,SAMPLE,NEAR,FAR} from './distance.js'
import {flying} from './wildlife.js'
import {mix} from './region.js'
import {sunlight} from './finish.js'
const T=window.THREE
const color=hex=>new T.Color(hex).convertSRGBToLinear()
const tau=2*Math.PI
function skyline(seed){
 const group=new T.Group()
 const dome=new T.Mesh(new T.SphereGeometry(960,48,24),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:{sunDir:{value:new T.Vector3},detail:{value:1},night:{value:0},cloud:{value:0},flash:{value:0},haze:{value:new T.Vector3},gold:{value:0},sunY:{value:1},clock:{value:0}},
  vertexShader:`varying vec3 ray;
   void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 ray;
   uniform float night,cloud,flash,gold,sunY,clock;
   uniform vec3 haze,sunDir;
   uniform float detail;
   float noise2d(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    float k=dot(i,vec2(43.,157.));
    vec4 h=fract(sin(k+vec4(0.,43.,157.,200.))*4375.);
    return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
   }
   void main(){
    vec3 d=normalize(ray);
    float up=smoothstep(0.,.64,d.y);
    vec3 sky=mix(vec3(.99,.86,.68),vec3(.12,.46,.77),pow(up,.42));
    sky=mix(haze,sky,smoothstep(.035,.59,d.y));
    vec3 sunset=mix(vec3(1.,.69,.28),vec3(.88,.34,.37),smoothstep(.12,.39,d.y));
    sunset=mix(sunset,vec3(.17,.14,.38),smoothstep(.32,.78,d.y));
    sky=mix(sky,sunset,gold);
    float sun=clamp(dot(d,normalize(sunDir)),0.,1.);
    sky=mix(sky,vec3(.26,.34,.43)+.12*up,cloud*.85);
    sky+=(1.-cloud)*(vec3(.48,.33,.15)*pow(sun,30.)+vec3(1.,.97,.85)*smoothstep(.998,.9987,sun));
    // Long banks of broken high cloud above the block-shaped cumulus layer.
    vec2 p=d.xz/max(.09,d.y)*1.6+vec2(clock*.014,clock*.004);
    float wisps=sin(p.y*4.+sin(p.x*1.7))+sin(p.x*.9+p.y*2.)+.25*sin(p.y*29.+sin(p.x*8.));
    sky=mix(sky,mix(vec3(1.,.93,.84),vec3(.38,.42,.49),cloud),smoothstep(.9,2.1,wisps)*smoothstep(.1,.28,d.y)*.27);
    if(detail>.5&&d.y>.025){
     vec2 flow=d.xz/(.15+d.y)*1.35+vec2(clock*.009,0.);
     float field=noise2d(flow)*.62+noise2d(flow*2.4)*.27+noise2d(flow*5.)*.11;
     if(detail>1.5)field+=.045*(noise2d(flow*12.)-.5);
     float density=smoothstep(.48-.17*cloud,.64-.13*cloud,field);
     float edge=smoothstep(.46,.58,field)*(1.-smoothstep(.58,.67,field));
     vec3 shadow=mix(vec3(.46,.59,.74),vec3(.19,.24,.36),cloud);
     vec3 lit=mix(vec3(1.,.99,.93),vec3(1.,.57,.26),gold);
     vec3 bank=mix(shadow,lit,clamp(.26+edge*.56+d.y*.44-cloud*.36,0.,1.));
     bank+=edge*pow(sun,8.)*vec3(.57,.32,.18);
     sky=mix(sky,bank,density*smoothstep(.025,.14,d.y)*.86);
    }
    float moon=dot(d,normalize(vec3(.37,.24,-1.)));
    vec2 uv=vec2(atan(d.x,d.z),d.y)*120.;
    float star=step(.987,fract(sin(dot(floor(uv),vec2(12.9898,78.233)))*43758.54));
    star*=1.-smoothstep(.04,.17,length(fract(uv)-.5));
    vec3 dusk=mix(vec3(.32,.19,.46),vec3(.009,.017,.086),pow(up,.62));
    dusk+=vec3(.5,.76,1.)*max(0.,pow(max(0.,moon),165.)*.63+smoothstep(.9985,.9988,moon)*3.+star*2.*up)*(1.-cloud*.87);
    dusk+=vec3(.14,.18,.26)*smoothstep(.12,.8,wisps)*smoothstep(.04,.24,d.y)*(.22+.55*cloud);
    float fork=.19+.12*d.y+.014*sin(73.*d.y)+.005*sin(182.*d.y);
    float bolt=(1.-smoothstep(0.,.006,abs(d.x-fork)))*step(.04,d.y)*step(d.y,.52);
    sky=mix(sky,dusk,night)+vec3(3.)*flash*bolt+flash*vec3(.46,.58,.9);
    gl_FragColor=vec4(sky,1.);
    #include <encodings_fragment>
   }`
 }))
 dome.renderOrder=-100
 group.add(dome)
 // The two ridges. They used to be three sine waves of nothing in particular, which is fine while the
 // land stops at a hundred and fifty metres and nobody can compare them to anything. Now that the real
 // ground runs out to six hundred (city/distance.js) the ridge beyond it has to be the same country, or
 // the far half of every view is a painting hung in front of the thing it is a painting of. ridgeline()
 // reads the actual terrain round the camera, and the ring is rebuilt as you travel.
 const rings=[]
 for(let layer=0;layer<2;layer++){
  // 144 segments: measured at 1.8 ms to rebuild both rings against 1.4 at 96, once every 140 m of
  // travel, for half again the detail in the silhouette.
  const n=144,r=layer?660:830
  const geo=new T.BufferGeometry()
  const pos=new T.Float32BufferAttribute(new Float32Array(n*6*3),3)
  const col=new T.Float32BufferAttribute(new Float32Array(n*6*3),3)
  pos.setUsage(T.DynamicDrawUsage);col.setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position',pos);geo.setAttribute('color',col)
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false}))
  mesh.frustumCulled=false
  group.add(mesh)
  rings.push({layer,n,r,pos,col})
 }
 group.userData.ridge=(cx,cy)=>{
  for(const {layer,n,r,pos,col} of rings){
   const tops=ridgeTops(seed,cx,cy,r,layer?1.5:2.1,n)
   const peak=i=>tops[i%n]
   let p=0,c=0
   const put=(x,y,z,t)=>{pos.array[p++]=x;pos.array[p++]=y;pos.array[p++]=z;col.array[c++]=t.r;col.array[c++]=t.g;col.array[c++]=t.b}
   let h0=peak(0)
   for(let i=0;i<n;i++){
    const h1=peak(i+1),a0=i*tau/n,a1=(i+1)*tau/n
    const x0=Math.sin(a0),z0=Math.cos(a0),x1=Math.sin(a1),z1=Math.cos(a1)
    const light=h0>h1
    const face=color(layer?(light?0x88a3b5:0x7894ab):(light?0xcad0cc:0xb5c4cd))
    const skirt=color(layer?0x94adbb:0xc9d2d6)
    put(x0*r,h0,z0*r,face);put(x1*r,h1,z1*r,face);put(x0*(r-95),-45,z0*(r-95),face)
    put(x0*(r-95),-45,z0*(r-95),skirt);put(x1*r,h1,z1*r,skirt);put(x1*(r-95),-45,z1*(r-95),skirt)
    h0=h1
   }
   pos.needsUpdate=true;col.needsUpdate=true
  }
 }
 group.userData.ridge(0,0)
 const clouds=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({fog:false}),96)
 const matrix=new T.Matrix4()
 for(let i=0;i<96;i++){
  const k=Math.floor(i/4),a=k*tau/24,n=mix(seed,k,i%4)
  matrix.makeScale(30+n%41,5+n%12,32+n%28)
  matrix.setPosition(Math.sin(a)*510+(i%4-2)*24,95+mix(seed,k,9)%96+n%14,Math.cos(a)*510+(n%44)-22)
  clouds.setMatrixAt(i,matrix)
  clouds.setColorAt(i,color(i%4===0?0xdae6eb:0xfff8ed))
 }
 group.add(clouds)
 // Birds. city/wildlife.js put them in the air an hour ago and you could only hear them; three flocks
 // of a dozen, each wheeling about its own centre at its own rate, which is what a flock looks like
 // from a car. They ride the same ring as the clouds so they move with you and never arrive, because a
 // bird you can catch up with is a prop. Kept as three groups rather than one so the three turn at
 // different speeds - one mesh turning as a whole is a mobile, not a flock.
 const flocks=[]
 for(let f=0;f<3;f++){
  const n=12,birds=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({fog:false}),n)
  const m=new T.Matrix4(),tint=color(0x3b4654)
  for(let i=0;i<n;i++){
   const k=mix(seed,f*31+i,7),a=i*tau/n+((k%100)/100)*.7,rad=26+k%34
   m.makeScale(2.6+k%3,.55,1.1)
   m.setPosition(Math.sin(a)*rad,(k%17)-8,Math.cos(a)*rad)
   birds.setMatrixAt(i,m);birds.setColorAt(i,tint)
  }
  const k=mix(seed,f,19)
  birds.position.set(Math.sin(f*2.3+1)*340,128+k%74,Math.cos(f*2.3+1)*340)
  birds.userData.spin=.09+(k%40)/260
  group.add(birds);flocks.push(birds)
 }
 group.userData.flocks=flocks
 return group
}

export class Horizon{
 constructor(scene){
  this.scene=scene
  this.leaf=color(0x507762);this.tower=color(0x566d89);this.wall=color(0xa79589)
  this.lots=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),6400)
  this.lots.frustumCulled=false
  this.lots.visible=false
  scene.add(this.lots)
  this.transform=new T.Matrix4()
  this.look=new T.Vector3()
  this.redwood=color(0x225949);this.trunk=color(0x704637);this.rock=color(0x826a5c)
  this.haze=new T.Fog(0xb1cad5,60,465)
  // The coarse land (city/distance.js) as one mesh with a slot per chunk, so a view full of distant
  // country is a single draw call rather than seven hundred. A slot nobody is using is collapsed to a
  // point, which costs nothing to rasterise and saves rebuilding the buffers every time one is freed.
  this.LAND=760;this.VERTS=(48/SAMPLE)**2*6
  const geo=new T.BufferGeometry()
  this.landPos=new T.Float32BufferAttribute(new Float32Array(this.LAND*this.VERTS*3),3)
  this.landCol=new T.Float32BufferAttribute(new Float32Array(this.LAND*this.VERTS*3),3)
  this.landPos.setUsage(T.DynamicDrawUsage);this.landCol.setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position',this.landPos);geo.setAttribute('color',this.landCol)
  geo.setDrawRange(0,0)
  this.land=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
  this.land.frustumCulled=false;this.land.renderOrder=-50;this.land.visible=false
  scene.add(this.land)
  this.slots=new Map();this.free=[];this.used=0
 }
 // Hand the coarse land the chunks it should be covering. A few are built each frame: one chunk is
 // 81 height samples, and a hundred of them in one go would be felt as a stutter when you crest a hill.
 ground(seed,cx,cy,chunks,far=FAR){
  const want=wanted(cx,cy,id=>chunks?.has(id),far)
  const keep=new Set()
  let built=0
  for(const [i,j] of want){
   const id=i+','+j
   keep.add(id)
   if(this.slots.has(id)||built>=6)continue
   let slot=this.free.pop()
   if(slot===undefined){
    if(this.used>=this.LAND)continue
    slot=this.used++
    this.land.geometry.setDrawRange(0,this.used*this.VERTS)
   }
   const {position,color}=tile(seed,i,j)
   this.landPos.array.set(position,slot*this.VERTS*3)
   this.landCol.array.set(color,slot*this.VERTS*3)
   this.slots.set(id,slot);built++
  }
  for(const [id,slot] of this.slots){
   if(keep.has(id))continue
   this.landPos.array.fill(0,slot*this.VERTS*3,(slot+1)*this.VERTS*3)
   this.slots.delete(id);this.free.push(slot);built++
  }
  if(built){this.landPos.needsUpdate=true;this.landCol.needsUpdate=true}
 }
 prepare(seed,cam,chunks,world){
  if(this.seed!==seed){
   if(this.sky){
    this.scene.remove(this.sky)
    this.sky.traverse(o=>{o.dispose?.();o.geometry?.dispose();o.material?.dispose()})
   }
   this.sky=skyline(seed)
   this.scene.add(this.sky)
   this.seed=seed
   this.cells=new Map()
   this.bases=new WeakMap()
   this.slots.clear();this.free.length=0;this.used=0
   this.ridgeAt=null
   this.land.geometry.setDrawRange(0,0)
  }
  // The ridge and the clouds follow you across the map but not up it. Riding the camera's height
  // floats the whole ring: from a hilltop its skirt sits level with your eye and the land you can
  // actually see ends in a band of bare sky underneath it. Anchored, it stays behind the land.
  this.sky.position.set(cam.position.x,0,cam.position.z)
  // The ridge is the country round you, so it is redrawn when you have gone far enough for that to be
  // different country - 140 m, which at speed is every few seconds and costs a few hundred height()
  // calls (city/alpine.js's note on measuring: height() is about 4 us).
  {
   const rx=cam.position.x,ry=-cam.position.z
   if(!this.ridgeAt||Math.hypot(rx-this.ridgeAt[0],ry-this.ridgeAt[1])>140){
    this.ridgeAt=[rx,ry]
    this.sky.userData.ridge?.(rx,ry)
   }
  }
  this.sky.visible=this.lots.visible=this.land.visible=true
  const cx=cam.position.x,cy=-cam.position.z
  // Performance mode keeps a horizon, just a nearer one: the land is what makes an open view worth
  // looking at, so it is shortened rather than dropped.
  this.ground(seed,cx,cy,chunks,this.far??FAR)
  // What is in the air over this particular place (wildlife.js), so the flocks are the same birds the
  // ears are hearing rather than three shapes that follow you everywhere.
  this.aloft=flying(world?.at(cx,cy)?.zone,this.hour??13)
  const I=Math.floor(cx/48),J=Math.floor(cy/48)
  const look=cam.getWorldDirection(this.look)
  let count=0
  for(let i=I-12;i<=I+12;i++)for(let j=J-12;j<=J+12;j++){
   const x=i*48+24,y=j*48+24,dist=Math.hypot(x-cx,y-cy)
   // Out as far as the coarse land goes (distance.js FAR), not 60 m short of it - trees and buildings
   // stopping before the ground they stand on is a seam you can see on any long view. Measured before
   // widening it: the pool runs at about a sixth of its 6400 in the busiest place, so there is room.
   if(dist>FAR||dist<90)continue
   // Conservatively skip whole cells behind a low driving camera.
   if(cam.isPerspectiveCamera&&Math.abs(look.y)<.42&&(x-cx)*look.x-(y-cy)*look.z< -75)continue
   const id=i+','+j
   if(chunks?.has(id))continue
   // Use the actual footprints for streamed blocks still waiting for meshes.
   // Never replace a detailed block with an empty ring during a fast turn.
   const block=world?.chunks.get(id)
   if(block&&(dist<355||block.pass!=null)){
    for(const o of block.items){
     if(o.gone||o.h<4||!o.block||count>=6400)continue
     const tree=o.type==='oak'||o.type==='palm'||o.type==='pine'||o.type==='snowpine'
     if(!tree&&(o.w<3||o.l<3))continue
     if(!this.bases.has(o))this.bases.set(o,o.g??height(seed,o.x,o.y))
     if(o.grove==='redwood'&&count<6399){
      const z=this.bases.get(o)
      this.transform.makeScale(1.45,o.h*.45+2,1.45)
      this.transform.setPosition(o.x,z+o.h*.225-1,-o.y)
      this.lots.setMatrixAt(count,this.transform);this.lots.setColorAt(count++,this.trunk)
      this.transform.makeScale(5,o.h*.66,5)
      this.transform.setPosition(o.x,z+o.h*.66,-o.y)
      this.lots.setMatrixAt(count,this.transform);this.lots.setColorAt(count++,this.redwood)
      continue
     }
     this.transform.makeScale(tree?3.6:o.w,o.h+3,tree?3.6:o.l)
     this.transform.setPosition(o.x,this.bases.get(o)+o.h/2-1.5,-o.y)
     this.lots.setMatrixAt(count,this.transform)
     this.lots.setColorAt(count++,tree?this.leaf:o.type==='seaStack'||o.type==='boulder'?this.rock:o.h>12?this.tower:this.wall)
    }
    continue
   }
   if(!this.cells.has(id)){
    if(this.cells.size>2200)this.cells.clear()
    this.cells.set(id,proxies(seed,i,j))
   }
   for(const [u,v,z,w,l,h,tint] of this.cells.get(id)){
    if(count>=6400)break
    const scale=Math.min(1,(FAR-dist)/48)
    this.transform.makeScale(w,(h+5)*scale,l)
    this.transform.setPosition(u,z-5+(h+5)*scale/2,-v)
    this.lots.setMatrixAt(count,this.transform)
    this.lots.setColorAt(count++,tint)
   }
  }
  this.lots.count=count
  this.lots.instanceMatrix.needsUpdate=true
  if(this.lots.instanceColor)this.lots.instanceColor.needsUpdate=true
 }
 render(gl,cam,seed,chunks,st={},world){
  this.prepare(seed,cam,chunks,world)
  const n=st.night||0,u=this.sky.children[0].material.uniforms
  const {gold,cover,haze,sunHeight}=st.air
  u.sunDir.value.fromArray(sunlight(st.hour))
  u.detail.value=st.graphics==='low'?0:st.graphics==='high'?2:1
  this.far=st.graphics==='low'?FAR*.62:FAR
  u.haze.value.fromArray(haze);u.gold.value=gold;u.sunY.value=sunHeight
  u.clock.value=st.reduce?0:st.time
  u.night.value=n;u.cloud.value=cover;u.flash.value=st.flash||0
  const clouds=this.sky.children.at(-1)
  clouds.rotation.y=u.clock.value*.0038
  // The flocks turn, and go home at dusk: nothing is up there at night, which is the cheapest way to
  // make the daytime sky mean something.
  this.hour=st.hour
  const aloft=this.aloft||[]
  this.sky.userData.flocks?.forEach((f,i)=>{
   f.rotation.y=u.clock.value*f.userData.spin
   // one flock per kind that is actually up here, so a wood gets birds, the bay gets gulls, the city
   // gets an empty sky, and everywhere is empty after dark
   const kind=aloft[i%Math.max(1,aloft.length)]
   f.visible=n<.35&&!!kind&&i<aloft.length+1
   if(!f.visible)return
   const pale=kind==='gull'
   f.material.color.setRGB((pale?.92:1)-n*.9,(pale?.93:1)-n*.9-gold*.2,(pale?.96:1)-n*.85-gold*.3)
   f.position.y=pale?74+i*12:128+i*22
  })
  clouds.material.color.setRGB(1-n*.91,1-n*.88-gold*.31,1-n*.78-gold*.46).multiplyScalar(1-cover*.62)
  for(let i=1;i<=2;i++)this.sky.children[i].material.color.setRGB(1,1-gold*.24,1-gold*.12).multiplyScalar(1-n*.65-cover*.23)
  // Far enough to carry the coarse land (distance.js FAR) rather than washing it out well short of
  // where it ends, which left the far half of every open view a flat sheet of haze.
  this.haze.near=108-(st.fog||0)*58
  this.haze.far=790-(st.fog||0)*430
  this.haze.color.fromArray(haze)
  const fog=this.scene.fog
  this.scene.fog=this.haze
  gl.render(this.scene,cam)
  this.scene.fog=fog
  this.sky.visible=this.lots.visible=this.land.visible=false
 }
}
function proxies(seed,i,j){
 const zoneName=zone(seed,i,j),n=mix(seed,i,j),lots=[]
 const x=i*48+24,y=j*48+24,z=height(seed,x,y)
 const box=(u,v,w,l,h,tint)=>lots.push([x+u,y+v,z,w,l,h,color(tint)])
 if(zoneName==='Downtown'&&landmark(seed,i,j,zoneName)==='skyscraper'){box(0,0,22,22,50,0x566c86);box(0,0,15,15,58,0x617f99);box(0,0,2,2,66,0x394963)}
 else if(['Downtown','Freight yards','Sunset Strip','Old town'].includes(zoneName)){
  for(const u of [-8,8])for(const v of [-8,8])box(u,v,12,12,zoneName==='Downtown'?11:6,0x988e88)
 }else if(zoneName==='Volcano'&&mod(i,3)===1&&mod(j,3)===1){
  for(let k=0;k<5;k++)box(0,0,32-k*5,32-k*5,6+k*5,0x563e41)
 }else if(['Ash plains','Obsidian field','Canyon','Mountain','Lava fields'].includes(zoneName)){
  for(let k=0;k<3;k++)box(k*7-7,n%15-7,8,10,6+mix(seed+i,j,k)%17,0x594951)
 }
 // Whatever this region actually grows, stood up as far-off trees (distance.js TREED, measured from
 // the world). Four zones used to get these; twenty-eight do now, which is most of the wooded country.
 const grows=treesIn(zoneName)
 if(grows){
  const many=Math.min(9,2+Math.round(grows*.55))
  for(let k=0;k<many;k++){
   const n=mix(seed+i,j,k),m=mix(seed+j,i,k)
   box(n%40-20,m%40-20,4+n%3,4+m%3,5+m%7+(grows>8?4:0),grows>12?0x2f5346:0x43634f)
  }
 }
 return lots
}
