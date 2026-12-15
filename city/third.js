// On foot, in 3D: the camera behind your fighter's shoulder, mouse to look and aim anywhere, WASD the way you face
// (the feel of Bogo GTA's on-foot camera: 4.4 m back, 1.25 m to the right, pivot 1.9 m up, pitch -1.1..0.85).
// The city is the same one city/scene.js draws: its buildings, props, cars and ground come from the very same model
// code (models.js) through Mesher, a 3D stand-in for Model's canvas - each box() becomes a box, each poly() a fan.
// Unlit colours with the 2D renderer's own face shading (top, x sides .66, y sides .84), so it looks like the city.
// One WebGL canvas over the 2D one; a view on foot is drawn into its part of it (split screen: each its own).
// Coordinates: the game's (x, y, z up) are three's (x, z, -y); a heading a (forward (sin a, cos a)) is rotation.y -a.
import {Model,U,V,big,prop,siren} from './models.js'
// a cracked windscreen's web of cracks (drawn once), laid over the glass of a car that's been shot
let crackTex=null
const cracks=()=>crackTex||(crackTex=(()=>{const el=document.createElement('canvas');el.width=el.height=128;const c=el.getContext('2d');c.strokeStyle='rgba(240,250,255,.95)';c.lineWidth=2.2
 for(let k=0;k<11;k++){const a=k*.57+Math.sin(k)*.3,r=40+(k%3)*18;c.beginPath();c.moveTo(64,64);c.lineTo(64+Math.cos(a)*r*.5,64+Math.sin(a)*r*.5+3);c.lineTo(64+Math.cos(a)*r,64+Math.sin(a)*r);c.stroke()}
 for(const r of [14,30]){c.beginPath();for(let k=0;k<=12;k++){const a=k/12*6.283;c.lineTo(64+Math.cos(a)*r*(1+.2*Math.sin(k*3)),64+Math.sin(a)*r)}c.stroke()}
 return new window.THREE.CanvasTexture(el)})())
import {ground} from './ground.js'
import {fighter,pose} from './crew.js'
import {B as CHUNK} from './world.js'
const T=window.THREE,T3=T,TAU=Math.PI*2
export const PMIN=-1.1,PMAX=.85,LOOK=.0022
const lin=new Map
function col(hex){let c=lin.get(hex);if(!c){const k=new T.Color();k.setStyle(hex.length>7?hex.slice(0,7):hex);k.convertSRGBToLinear();c=[k.r,k.g,k.b];lin.set(hex,c)}return c}
const shadeOf=(c,k)=>[c[0]*k,c[1]*k,c[2]*k]
// ---------------------------------------------------------------- Model's calls, into triangles
class Mesher extends Model{
 constructor(){super(null,.666);this.P=[];this.C=[];this.ox=0;this.oy=0;this.oz=0}
 pose(a,pitch=0,lean=0){super.pose(a,pitch,lean);this.ca=Math.cos(a);this.sa=Math.sin(a)}
 at(x,y,z){return [this.ox+x*this.ca+y*this.sa,this.oz+z,-(this.oy-x*this.sa+y*this.ca)]}
 tri(a,b,c,k){this.P.push(...a,...b,...c);for(let i=0;i<3;i++)this.C.push(k[0],k[1],k[2])}
 quad(a,b,c,d,k){this.tri(a,b,c,k);this.tri(a,c,d,k)}
 box(x,y,z,w,l,h,color){
  if(!color||w<=0||l<=0)return
  const k=col(color),x0=x-w/2,x1=x+w/2,y0=y-l/2,y1=y+l/2,z1=z+Math.max(h,.001),p=(a,b,c)=>this.at(a,b,c)
  this.quad(p(x0,y0,z1),p(x1,y0,z1),p(x1,y1,z1),p(x0,y1,z1),k)
  if(h>.002){
   const xs=shadeOf(k,.66),ys=shadeOf(k,.84)
   this.quad(p(x1,y0,z),p(x1,y1,z),p(x1,y1,z1),p(x1,y0,z1),xs);this.quad(p(x0,y1,z),p(x0,y0,z),p(x0,y0,z1),p(x0,y1,z1),xs)
   this.quad(p(x0,y0,z),p(x1,y0,z),p(x1,y0,z1),p(x0,y0,z1),ys);this.quad(p(x1,y1,z),p(x0,y1,z),p(x0,y1,z1),p(x1,y1,z1),ys)
  }
 }
 poly(color,...pts){const k=col(color),v=[];for(let i=0;i<pts.length;i+=3)v.push(this.at(pts[i],pts[i+1],pts[i+2]));for(let i=1;i+1<v.length;i++)this.tri(v[0],v[i],v[i+1],k)}
 line(color,w,x,y,z,a,b,d){
  // a thin upright ribbon between the two points
  const k=col(color),p=this.at(x,y,z),q=this.at(a,b,d),hw=Math.max(.03,w/2)
  this.quad([p[0],p[1]-hw,p[2]],[q[0],q[1]-hw,q[2]],[q[0],q[1]+hw,q[2]],[p[0],p[1]+hw,p[2]],k)
 }
 text(){}
 geometry(){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(this.P,3));g.setAttribute('color',new T.Float32BufferAttribute(this.C,3))
  this.P=[];this.C=[];return g
 }
}
// ---------------------------------------------------------------- the view
export class Third{
 constructor(host){
  // (right after the 2D canvas: the HUD, the crosshair and the radar stay on top of it)
  this.canvas=document.createElement('canvas');this.canvas.id='road3d';(host.querySelector('#road')||host).after(this.canvas)
  this.gl=new T.WebGLRenderer({canvas:this.canvas,antialias:true,alpha:true});this.gl.outputEncoding=T.sRGBEncoding
  this.gl.setClearColor(0,0);this.gl.autoClear=false
  this.scene=new T.Scene();this.scene.fog=new T.Fog(0xbfe3f2,70,150)
  this.scene.add(new T.HemisphereLight(0xfff6e4,0x6a7890,1.05))
  const sun=new T.DirectionalLight(0xffffff,.9);sun.position.set(-30,60,40);this.scene.add(sun)
  this.flat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  this.sky=new T.Color(0xbfe3f2).convertSRGBToLinear()
  this.chunks=new Map;this.cars=new Map;this.carGeo=new Map;this.fighters=new Map;this.grounds=new Map
  this.m=new Mesher;this.cams=[new T.PerspectiveCamera(66,1,.1,300),new T.PerspectiveCamera(66,1,.1,300)]
  this.tracers=new T.Group;this.scene.add(this.tracers);this.loose=new T.Group;this.scene.add(this.loose);this.heli=null
  this.shotMat=new T.MeshBasicMaterial({color:0xfff2a8});this.shotGeo=new T.CylinderGeometry(.045,.045,1,5);this.shotGeo.rotateX(Math.PI/2)
  // explosions (city/air.js boom): a few fireballs, kept and reused - an inner hot core and an outer glow each
  this.booms=[];this.boomGeo=new T.SphereGeometry(1,16,10)
 }
 resize(w,h){if(this.canvas.width!==w||this.canvas.height!==h){this.gl.setSize(w,h,false)}}
 clear(){this.gl.setScissorTest(false);this.gl.clear(true,true,true)}
 // a chunk: its ground (the same drawing as the 2D tiles, seen from straight above) and everything on it
 chunk(b){
  let e=this.chunks.get(b.id)
  const ver=this.ver(b)
  if(e&&e.ver===ver)return e
  if(e){this.scene.remove(e.group);e.items?.geometry.dispose()}
  const group=new T.Group
  group.add(this.groundOf(b))
  const m=this.m
  for(const o of b.items){
   if(o.gone||o.type==='vehicle'||o.type==='coin'||o.type==='repair')continue
   m.ox=o.x;m.oy=o.y;m.oz=0;m.pose(0);prop(m,o)
  }
  const items=new T.Mesh(m.geometry(),this.flat);group.add(items)
  // stacks of cash and repair kits: turning above the road (the cash's shape is models.js cash, built once)
  for(const o of b.items)if(!o.gone&&(o.type==='coin'||o.type==='repair')){
   if(o.type==='coin'&&!this.cashGeo){const m=this.m;m.ox=m.oy=m.oz=0;m.pose(0);m.cash(0);this.cashGeo=m.geometry()}
   const g=o.type==='coin'?new T.Mesh(this.cashGeo,this.flat):new T.Mesh(new T.BoxGeometry(1.4,.9,1.2),new T.MeshBasicMaterial({color:0xee4341}))
   g.position.set(o.x,o.type==='coin'?.45:1,-o.y);g.userData.spin=o.type==='coin';group.add(g)
  }
  this.scene.add(group)
  e={group,items,ver};this.chunks.set(b.id,e);return e
 }
 // what changed on a chunk since it was built: things broken, things knocked somewhere else
 ver(b){let n=0;for(const o of b.items)n+=(o.gone?1:0)+(o.mobile?Math.round(o.x*7+o.y*13):0);return n}
 groundOf(b){
  const key=(b.key||b.zone)+(b.coast?'c':'')+(b.rural?'r':'')
  let tex=this.grounds.get(key)
  if(!tex){
   const el=document.createElement('canvas'),r=14;el.width=el.height=48*r
   const c=el.getContext('2d');c.setTransform(r,0,0,r,0,0);ground(c,b,true)
   tex=new T.CanvasTexture(el);tex.encoding=T.sRGBEncoding;tex.anisotropy=4;this.grounds.set(key,tex)
  }
  const g=new T.BufferGeometry(),x0=b.x,y0=b.y,x1=b.x+CHUNK,y1=b.y+CHUNK
  g.setAttribute('position',new T.Float32BufferAttribute([x0,0,-y0,x1,0,-y0,x1,0,-y1,x0,0,-y0,x1,0,-y1,x0,0,-y1],3))
  g.setAttribute('uv',new T.Float32BufferAttribute([0,1,1,1,1,0,0,1,1,0,0,0],2))
  return new T.Mesh(g,new T.MeshBasicMaterial({map:tex}))
 }
 // a car's shape, built once per look (model, paint, police or not), then moved about
 carMesh(a){
  const key=a.model+'|'+a.paint+'|'+a.who+(a.cop?'|cop':'')
  let geo=this.carGeo.get(key)
  if(!geo){
   const m=this.m;m.ox=0;m.oy=0;m.oz=0
   m.auto({...a,a:0,pitch:0,lean:0,z:0,vz:0,flip:0,hp:100,age:0,forward:0,brake:0,rotor:0,prop:0},0,true)
   geo=m.geometry();this.carGeo.set(key,geo)
  }
  return new T.Mesh(geo,this.flat)
 }
 sync(g,t){
  // the chunks: build what's near, drop what's gone (a couple a frame, so it never stutters)
  // (the ones within ~70 m straight away, farther ones three a frame; past 150 m the fog hides them anyway)
  const want=new Set,f=g.p;let built=0
  for(const b of g.world.chunks.values()){
   const d=Math.hypot(b.x+CHUNK/2-f.x,b.y+CHUNK/2-f.y);if(d>150)continue
   want.add(b.id)
   const e=this.chunks.get(b.id)
   if(e&&e.ver===this.ver(b)){for(const ch of e.group.children)if(ch.userData.spin){ch.rotation.y=t*1.6;ch.position.y=.45+Math.sin(t*3+ch.position.x)*.12}continue}
   if(e&&d>70&&built>=3)continue
   if(!e&&d>70&&built>=3)continue
   this.chunk(b);built++
  }
  for(const [id,e] of this.chunks)if(!want.has(id)){this.scene.remove(e.group);e.items.geometry.dispose();this.chunks.delete(id)}
  // the cars
  const seen=new Set
  for(const a of g.cars){
   const key=a.id+'|'+a.model+'|'+a.paint+'|'+a.who+(a.cop?'|cop':'');seen.add(key)
   let m=this.cars.get(key);if(!m){m=this.carMesh(a);this.cars.set(key,m);this.scene.add(m)}
   m.position.set(a.x,a.z||0,-a.y);m.rotation.set(0,-a.a,0);m.rotation.z=a.flip||0
   if(a.glass>0&&a.p.cls==='car'){
    if(!m.userData.crack){const G=Model.glass(a),d=new T.Mesh(new T.PlaneGeometry(G.w*.96,G.cab*.94),new T.MeshBasicMaterial({map:cracks(),transparent:true,depthWrite:false,side:T.DoubleSide}))
     d.position.set(0,G.top+G.cab/2,-(G.front+.03));m.add(d);m.userData.crack=d}
    m.userData.crack.material.opacity=Math.min(1,.35+a.glass*.75)
   }
   // a police car's lights: red and blue in turn while it's driven (yours too, once you've stolen it)
   if(a.cop&&a.p.cls==='car'){
    if(!m.userData.beacon){const G=Model.glass(a),y=G.top+G.cab+.36,z=-(G.cy+.27),bx=new T.BoxGeometry(a.p.w*.38,.25,.42)
     const red=new T.Mesh(bx,new T.MeshBasicMaterial({color:0xff4a5c})),blue=new T.Mesh(bx,new T.MeshBasicMaterial({color:0x4aa8ff}))
     red.position.set(-a.p.w*.193,y,z);blue.position.set(a.p.w*.193,y,z);m.add(red,blue);m.userData.beacon=[red,blue]}
    const on=siren(a,20),ph=Math.sin(t*16+a.id)>0;m.userData.beacon[0].visible=on&&ph;m.userData.beacon[1].visible=on&&!ph
   }
   m.visible=true
  }
  for(const [k,m] of this.cars)if(!seen.has(k)){this.scene.remove(m);this.cars.delete(k)}
  // the crew: their fighters, walking and aiming (and riding their motorcycles)
  const crew=new Set
  for(const q of g.players||[]){
   const w=q.walker,bike=q.car&&(q.car.p.cls==='bike'||q.car.p.kind==='jetski')?q.car:null,b=w||bike
   if(!b||q.out)continue
   const key=q.idx+'|'+q.ch+'|'+q.pal;crew.add(key)
   let f=this.fighters.get(key);if(!f){f=fighter(q.ch,q.pal);f.group.scale.setScalar(1.15);this.fighters.set(key,f);this.scene.add(f.group)}
   // (swimming: up to the shoulders in it - the ground plane is the water's surface)
   f.group.position.set(b.x,(b.z||0)+(bike?.55:0)-(w&&w.swim?.95-.05*Math.sin(t*4):0),-b.y);f.group.rotation.set(0,-b.a,0)
   if(w&&w.down>0)f.group.rotation.z=1.2*Math.sin(Math.min(1,w.down*2)*Math.PI/2)
   pose(f,w?w.phase:0,!!w&&w.moving)
   // a parachute over them (out of an aircraft up high: city/walker.js)
   const chute=!!(w&&w.chute&&w.z>0)
   if(chute&&!f.chute){
    // the canopy in red and white panels, and its lines down to the shoulders
    const c=new T.Group,n=10
    for(let k=0;k<n;k++){const p=new T.Mesh(new T.SphereGeometry(1.55,3,6,k*Math.PI*2/n,Math.PI*2/n,0,Math.PI/2.2),new T.MeshBasicMaterial({color:k%2?0xfff3e4:0xff4a3a,side:T.DoubleSide}));p.scale.set(1,.62,1);c.add(p)}
    const lm=new T.LineBasicMaterial({color:0xf4f1ea}),pts=[]
    for(let k=0;k<6;k++){const a=k*Math.PI/3;pts.push(new T.Vector3(Math.cos(a)*1.45,.2,Math.sin(a)*1.45),new T.Vector3(Math.cos(a)*.18,-1.75,Math.sin(a)*.12))}
    c.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(pts),lm));c.position.y=3.3;f.group.add(c);f.chute=c
   }
   if(f.chute)f.chute.visible=chute
   if(f.tailMats)for(const m of f.tailMats){m.transparent=true;m.opacity=.38;m.depthWrite=false}
   f.group.visible=!(w&&w.inv>0&&!w.downed&&Math.sin(t*40)>0)
  }
  for(const [k,f] of this.fighters)if(!crew.has(k)){this.scene.remove(f.group);this.fighters.delete(k)}
  // shots: tracers from the gun to what they hit
  // (kept and reused, not made new every frame: a gunfight is a lot of them)
  this.pool??=[];this.va??=new T.Vector3;this.vb??=new T.Vector3;let nt=0
  for(const f of g.fx)if(f.tracer&&nt<80){
   const a=this.va.set(f.x,f.air?f.z:1.25,-f.y),b=this.vb.set(f.x1,f.air?f.z1:1.25,-f.y1)
   let m=this.pool[nt];if(!m){m=this.pool[nt]=new T.Mesh(this.shotGeo,this.shotMat);this.tracers.add(m)}
   m.visible=true;m.position.copy(a).add(b).multiplyScalar(.5);m.scale.set(1,1,a.distanceTo(b));m.lookAt(b);nt++
  }
  for(let i=nt;i<this.pool.length;i++)this.pool[i].visible=false
  let nb=0
  for(const f of g.fx)if(f.boom&&nb<6){
   let b=this.booms[nb]
   if(!b){const core=new T.Mesh(this.boomGeo,new T.MeshBasicMaterial({color:0xffd46a,transparent:true,depthWrite:false})),glow=new T.Mesh(this.boomGeo,new T.MeshBasicMaterial({color:0xff6a2a,transparent:true,depthWrite:false}))
    b=this.booms[nb]={core,glow};this.scene.add(core,glow)}
   const k=f.age/f.dur,r=f.r*(.35+k*.9)
   b.core.position.set(f.x,f.z+r*.45,-f.y);b.core.scale.setScalar(r*.62);b.core.material.opacity=Math.max(0,1-k*1.25)
   b.glow.position.copy(b.core.position);b.glow.scale.setScalar(r);b.glow.material.opacity=Math.max(0,.75-k*.8)
   b.core.visible=b.glow.visible=true;nb++
  }
  for(let i=nb;i<this.booms.length;i++)this.booms[i].core.visible=this.booms[i].glow.visible=false
  // the police helicopter, if it's up
  if(g.chopper){
   if(!this.heli){const m=this.m;m.ox=m.oy=m.oz=0;m.heli({a:0,pitch:0,lean:0,hp:100,who:'police',paint:'#26354d',p:{},rotor:0,z:1,v:0},0);this.heli=new T.Mesh(m.geometry(),this.flat);this.scene.add(this.heli)}
   this.heli.visible=true;this.heli.position.set(g.chopper.x,7+.3*Math.sin(t*3),-g.chopper.y);this.heli.rotation.y=-Math.atan2(g.p.x-g.chopper.x,g.p.y-g.chopper.y)
  }else if(this.heli)this.heli.visible=false
 }
 // one view: the camera over that player's shoulder (or swooping down to it), drawn into its part of the canvas
 // where a point of the world shows in view i (canvas pixels), or null when it's behind the camera
 project(i,x,y,z){
  const cam=this.cams[i],v=this.rects?.[i];if(!cam||!v)return null
  const p=new T.Vector3(x,z,-y).project(cam);if(p.z>1||Math.abs(p.x)>1.2||Math.abs(p.y)>1.2)return null
  return [v.x0+(p.x+1)/2*v.w,v.y0+(1-p.y)/2*v.h]
 }
 render(g,view,q,look,t,dt){
  const w=q.walker;if(!w)return
  ;(this.rects||(this.rects=[]))[view.i||0]={x0:view.x0||0,y0:view.y0||0,w:view.w,h:view.h}
  this.sync(g,t)
  // the pin you're heading for: a tall blue beam
  const pin=view.nav?.target
  if(!this.beam){this.beam=new T.Mesh(new T.CylinderGeometry(.6,.6,60,10,1,true),new T.MeshBasicMaterial({color:0x2f86ff,transparent:true,opacity:.35,depthWrite:false}));this.scene.add(this.beam)}
  this.beam.visible=!!pin;if(pin)this.beam.position.set(pin.x,30,-pin.y)
  const cam=this.cams[view.i||0],yaw=look.yaw,pitch=look.pitch
  const dir=new T.Vector3(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch))
  const right=new T.Vector3(Math.cos(yaw),0,-Math.sin(yaw))
  // (under a parachute: further back and a little higher, to see the canopy over you and the ground coming up)
  const chute=!!(w.chute&&w.z>0)
  const pivot=new T.Vector3(w.x,(w.z||0)+1.9+(w.down>0?.8:chute?1.6:0),-w.y)
  const dist=w.down>0?5.5:chute?9:4.4,side=w.down>0||chute?0:1.25
  const want=pivot.clone().addScaledVector(dir,-dist).addScaledVector(right,side)
  // keep the camera out of the buildings: pull it in toward the pivot
  const step=want.clone().sub(pivot),len=step.length();step.divideScalar(len)
  for(let d=.4;d<len;d+=.3){
   const x=pivot.x+step.x*d,y=-(pivot.z+step.z*d),z=pivot.y+step.y*d
   if(g.world.near(x,y,.6).some(o=>o.block&&z<o.h&&Math.abs(x-o.x)<o.w/2+.25&&Math.abs(y-o.y)<o.l/2+.25)){want.copy(pivot).addScaledVector(step,Math.max(.4,d-.35));break}
  }
  if(want.y<.4)want.y=.4
  // the swoop from the car view down behind your shoulder (look.blend: 0 high above, 1 behind you)
  const b=look.blend??1,e=b*b*(3-2*b)
  if(e<1){
   const high=pivot.clone().add(new T.Vector3(V*Math.cos(.73)*30,Math.sin(.73)*30,U*Math.cos(.73)*30))
   want.lerpVectors(high,want,e)
  }
  cam.position.copy(want)
  const target=e<1?pivot.clone().lerp(want.clone().add(dir),e):want.clone().add(dir)
  cam.lookAt(target)
  if(g.shake>.02){cam.position.x+=(Math.random()-.5)*g.shake*.5;cam.position.y+=(Math.random()-.5)*g.shake*.35}
  cam.aspect=view.w/view.h;cam.fov=66+(w.moving?4:0);cam.updateProjectionMatrix()
  const gl=this.gl,H=this.canvas.height
  gl.setScissorTest(true);gl.setViewport(view.x0,H-view.y0-view.h,view.w,view.h);gl.setScissor(view.x0,H-view.y0-view.h,view.w,view.h)
  gl.setClearColor(this.sky,1);gl.clear(true,true,true);gl.setClearColor(0,0)
  gl.render(this.scene,cam)
 }
}
