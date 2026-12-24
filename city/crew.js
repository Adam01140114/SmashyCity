// The crew: Squirrel Commando's fighters (../characters.js) in SmashyCity.
//  - turntable(canvas): the character select's 3D preview, turning slowly (drag to turn it yourself)
//  - sprites(ch,k): the fighter drawn from the game's own camera angle (models.js U/V, elevation k) in 16 headings,
//    standing and four running frames, into one atlas the 2D renderer cuts frames from (city/scene.js)
// One WebGL renderer does all of it (three r128, window.THREE); the game itself stays on its 2D canvas.
import {CHARS,PALS,buildCritter,holdGun} from '../characters.js'
import {U,V} from './models.js'
export {CHARS}
const T=window.THREE,TAU=Math.PI*2
let gl=null
function renderer(){
 if(!gl){gl=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});gl.outputEncoding=T.sRGBEncoding;gl.setClearColor(0,0)}
 return gl
}
function lit(scene){
 scene.add(new T.HemisphereLight(0xfff6e4,0x3a4658,1.15))
 const sun=new T.DirectionalLight(0xffffff,1.05);sun.position.set(-2.5,6,3.5);scene.add(sun)
}
// a fighter's model, holding the Acorn Blaster; its walk: feet stepping, a bob, the tail swaying
export function fighter(ch,pal=0){
 const m=buildCritter(CHARS[ch]?.id||'squirrel',PALS[pal%PALS.length])
 if(m.guns)holdGun(m,0)
 m.base=(m.feet||[]).map(f=>f.position.z)
 return m
}
export function pose(m,phase,moving){
 const s=Math.sin(phase),c=Math.cos(phase)
 ;(m.feet||[]).forEach((f,i)=>{f.position.z=m.base[i]+(moving?(i?-s:s)*.17:0);f.position.y=.09+(moving?Math.max(0,(i?-c:c))*.07:0)})
 if(m.body)m.body.position.y=moving?Math.abs(s)*.05:0
 if(m.tail)m.tail.rotation.y=moving?s*.18:0
 if(m.wings){const a=moving?.15+Math.abs(s)*.25:.1;m.wings[0].rotation.z=-a;m.wings[1].rotation.z=a}
}
// SWIMMING (walker.js w.swim). Two poses and everything between them.
//
// Robert, with a screenshot of the player floating on the sea: "i dont like how even if they are in
// the water and not moving they just stay in this stupid pose with their arms out". He was right
// twice over. The still pose was an arms-straight-out T with a 0.35 rad scull on top - which is not
// what treading water looks like, and barely moved - and there was NO blend at all between it and the
// crawl, so the instant you touched a key the body snapped from a crucifix to a racing dive.
//
// What a person treading water actually does: the hands sweep in and out in front of the chest in a
// flat figure of eight (a SCULL - the hands are never still and never above the surface), the legs run
// an eggbeater underneath, the shoulders roll a little with it, and the whole body rises and falls on
// the swell. The arms are low and forward, about 40 degrees out from the body, not 90.
//
//   swimPose(m, moving, t) -> k, 0 treading .. 1 crawling
//
// `k` is a real blend that travels at SWIM_BLEND per second, and EVERY number below is interpolated
// across it, including the two the renderer needs (how far the body is tipped forward and how deep it
// floats) - third.js reads the returned k for those. So pushing the stick leans the body down into the
// crawl over a third of a second and letting go lifts it back upright, with no frame that is neither.
export const SWIM_BLEND=3.6
const mix=(a,b,k)=>a+(b-a)*k
export function swimPose(m,moving,t){
 if(!m.swimming){
  m.swimming=true;m.swimK=moving?1:0;m.swimT=t
  if(m.gunRig)m.gunRig.visible=false;if(m.off?.gunRig)m.off.gunRig.visible=false
  if(!m.swimArms){
   const paw=m.gunRig?.children.find(c=>c.isMesh&&c.geometry?.type==='SphereGeometry')?.material||mat(0x8a5a2a)
   m.swimArms=[1,-1].map(side=>{const g=new T.Group;g.position.set(side*.3,.92,-.08)
    const arm=new T.Mesh(new T.CylinderGeometry(.07,.08,.58,8).translate(0,.29,0),paw),hand=new T.Mesh(new T.SphereGeometry(.1,10,8),paw);hand.position.y=.62
    g.add(arm,hand);m.body.add(g);return g})
  }
  for(const g of m.swimArms)g.visible=true
 }
 // the blend, on this model's own clock (the renderer hands us the world time, not a step)
 const dt=Math.max(0,Math.min(.14,t-(m.swimT??t)));m.swimT=t
 const want=moving?1:0,k=m.swimK=m.swimK+(want-m.swimK)*Math.min(1,dt*SWIM_BLEND)
 const stroke=t*7.5                 // the crawl's arm cycle
 const scull=t*2.9                  // the tread's sweep - slower, and never stops
 const kick=t*(mix(4.6,16,k))       // the legs: an eggbeater under you, a flutter when you go
 m.swimArms.forEach((g,i)=>{
  const ph=i*Math.PI
  // TREADING: the forearm low and forward, sweeping in and out across the chest and lifting a little
  // at the outside of each sweep, the two hands half a cycle apart. Nothing reaches shoulder height.
  // (the numbers are the Euler that puts the hand DOWN, FORWARD and OUT - worked out from the XYZ
  //  order rather than guessed: an earlier -1.02 here put the hand above the head, which is a wave,
  //  not a scull. Hands stay a third of a metre under the surface through the whole sweep.)
  const s=Math.sin(scull+ph),c=Math.cos(scull+ph)
  const tx=-2.02+s*.24, ty=(i?1:-1)*(.16*c), tz=(i?1:-1)*(.58+s*.22)
  // CRAWLING: the arm turns right over, out past the head and down to the hip
  const cx=-(stroke+ph), cy=0, cz=(i?1:-1)*.12
  g.rotation.set(mix(tx,cx,k),mix(ty,cy,k),mix(tz,cz,k))
 })
 if(m.body){
  // the swell lifts and drops you, and the shoulders roll - with the stroke swimming, with the sea
  // when you are not. Something is always moving: this is the whole of why it read as frozen.
  m.body.position.y=mix(Math.sin(t*1.9)*.055-.02,Math.abs(Math.sin(stroke))*.03,k)
  m.body.rotation.y=mix(Math.sin(scull)*.1,Math.sin(stroke)*.32,k)
  m.body.rotation.z=mix(Math.sin(t*1.45)*.075,0,k)
 }
 if(m.head)m.head.rotation.x=mix(Math.sin(t*1.7)*.07-.1,.34,k)   // chin up to breathe; face down to swim
 ;(m.feet||[]).forEach((f,i)=>{
  const ph=i*Math.PI
  f.position.z=m.base[i]+mix(Math.sin(kick+ph)*.13,.08,k)
  f.position.y=.09+Math.sin(kick+ph+(k<.5?1.57:0))*mix(.11,.1,k)
  f.position.x=(f.position.x||0)   // (left where the model put it: the eggbeater is fore and aft)
 })
 // A squirrel's tail stands straight up, which in the water looks like a sail. It lies back along the
 // surface and drags instead. The two numbers are far apart because the BODY tips as well: third.js
 // pitches a crawling swimmer forward by 1.12 rad, so the angle that lays the tail flat behind a
 // prone body is 2.62 in its own frame, not the 1.02 that does it for an upright one. Mixing to the
 // upright value in the crawl is what stood a transparent tail straight up out of the sea.
 if(m.tail){m.tail.rotation.x=mix(1.02,2.62,k);m.tail.rotation.y=Math.sin(t*mix(2.6,8,k))*mix(.17,.25,k)}
 return k
}
// how far into the crawl a model is, 0 treading .. 1 swimming along (third.js tips and sinks the body by it)
export const swimK=m=>m&&m.swimming?(m.swimK||0):0
export function unswim(m){
 if(!m.swimming)return
 m.swimming=false;m.swimK=0
 if(m.gunRig)m.gunRig.visible=true;if(m.off?.gunRig)m.off.gunRig.visible=true
 for(const g of m.swimArms||[])g.visible=false
 if(m.body){m.body.rotation.y=0;m.body.rotation.z=0;m.body.position.y=0}
 if(m.tail)m.tail.rotation.x=0
 if(m.head)m.head.rotation.x=0
}
// ---------------------------------------------------------------- the turntable
export class Turntable{
 constructor(el){
  this.el=el;this.scene=new T.Scene();lit(this.scene)
  this.cam=new T.PerspectiveCamera(30,1,.1,50);this.cam.position.set(0,1.5,4.4);this.cam.lookAt(0,.8,0)
  const disc=new T.Mesh(new T.CylinderGeometry(1.05,1.12,.12,40),new T.MeshStandardMaterial({color:0x2a3a55,roughness:.9}))
  disc.position.y=-.06;this.scene.add(disc)
  // (yaw PI: the fighter faces the camera; every new pick starts from the front)
  this.yaw=Math.PI;this.spin=.35;this.drag=null;this.m=null;this.ch=-1
  el.addEventListener('pointerdown',e=>{this.drag={x:e.clientX,yaw:this.yaw};el.setPointerCapture(e.pointerId)})
  el.addEventListener('pointermove',e=>{if(this.drag)this.yaw=this.drag.yaw+(e.clientX-this.drag.x)*.012})
  const up=()=>{this.drag=null};el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up)
 }
 show(ch,pal){
  if(ch===this.ch&&pal===this.pal)return
  if(this.m)this.scene.remove(this.m.group)
  this.m=fighter(ch,pal);this.scene.add(this.m.group);this.ch=ch;this.pal=pal;this.yaw=Math.PI;this.drag=null
 }
 draw(dt,t){
  if(!this.m)return
  const r=renderer(),w=this.el.clientWidth||240,h=this.el.clientHeight||240,ratio=Math.min(devicePixelRatio||1,2)
  if(this.el.width!==Math.round(w*ratio)||this.el.height!==Math.round(h*ratio)){this.el.width=Math.round(w*ratio);this.el.height=Math.round(h*ratio)}
  if(!this.drag)this.yaw+=this.spin*dt
  this.m.group.rotation.y=this.yaw;pose(this.m,t*7,false)
  if(this.m.body)this.m.body.position.y=Math.sin(t*2.2)*.025
  this.cam.aspect=w/h;this.cam.updateProjectionMatrix()
  r.setSize(this.el.width,this.el.height,false);r.render(this.scene,this.cam)
  const c=this.el.getContext('2d');c.clearRect(0,0,this.el.width,this.el.height);c.drawImage(r.domElement,0,0)
 }
}
// ---------------------------------------------------------------- the sprites
// 16 headings x (standing + 4 running frames), CELL px each, of a FRAME world units square; the model's feet at
// (0, ANCHOR) of a frame (world units from its centre, down). The game draws a frame FRAME units wide.
export const DIRS=16,FRAMES=5,CELL=144,FRAME=3.9,SCALE=1.4
const atlases=new Map
export function sprites(ch,k,pal=0){
 const key=ch+"|"+pal+"|"+k.toFixed(3)
 if(atlases.has(key))return atlases.get(key)
 const scene=new T.Scene();lit(scene)
 const m=fighter(ch,pal);m.group.scale.setScalar(SCALE);scene.add(m.group)
 // the game's camera: looking along -(V,-U) in the ground plane (three: x=x, z=-y), from an elevation whose
 // sine is k (ground squashed by k, heights by sqrt(1-k^2): models.js)
 const el=Math.asin(k),h=.85,cam=new T.OrthographicCamera(-FRAME/2,FRAME/2,FRAME/2,-FRAME/2,.1,40)
 cam.position.set(V*Math.cos(el)*12,h+Math.sin(el)*12,U*Math.cos(el)*12);cam.up.set(0,1,0);cam.lookAt(0,h,0)
 const r=renderer();r.setSize(CELL,CELL,false)
 const atlas=document.createElement('canvas');atlas.width=CELL*FRAMES;atlas.height=CELL*DIRS
 const c=atlas.getContext('2d')
 for(let d=0;d<DIRS;d++)for(let f=0;f<FRAMES;f++){
  m.group.rotation.y=-d/DIRS*TAU;pose(m,(f-1)/4*TAU,f>0)
  r.render(scene,cam);c.drawImage(r.domElement,f*CELL,d*CELL)
 }
 const out={atlas,anchor:h*Math.sqrt(1-k*k)}
 if(atlases.size>12)atlases.delete(atlases.keys().next().value)
 atlases.set(key,out);return out
}
// which atlas cell for a heading (a: the game's, forward = (sin a, cos a)) and a running phase
export function cell(a,phase,moving){
 const d=((Math.round(a/TAU*DIRS)%DIRS)+DIRS)%DIRS
 return [moving?1+(Math.floor(phase/(TAU/4))%4+4)%4:0,d]
}
// ---------------------------------------------------------------- the police on foot (city/foot.js)
const mats=new Map,mat=hex=>{let m=mats.get(hex);if(!m){m=new T.MeshStandardMaterial({color:new T.Color(hex).convertSRGBToLinear(),roughness:.85,flatShading:true});mats.set(hex,m)}return m}
// an officer: a German Shepherd in a navy vest with a gold badge and a peaked cap, the Acorn Blaster in hand
export function officer(){
 const m=buildCritter('shepherd',{name:'Police',fur:0xc48a48,light:0xe0a060,dark:0x2a2420,cream:0xe8c48e,band:0x1f3a7a,css:'#1f3a7a'})
 if(m.guns)holdGun(m,0)
 const add=(geo,hex,x,y,z,p)=>{const k=new T.Mesh(geo,mat(hex));k.position.set(x,y,z);p.add(k);return k}
 add(new T.CylinderGeometry(.47,.5,.46,10),0x1f3a7a,0,.74,0,m.body)
 add(new T.BoxGeometry(.13,.15,.05),0xe8b93a,.16,.86,-.47,m.body)
 const cap=new T.Group;m.head.add(cap)
 add(new T.CylinderGeometry(.25,.23,.17,12),0x1f3a7a,0,.3,0,cap);add(new T.CylinderGeometry(.255,.255,.05,12),0x111a33,0,.23,0,cap)
 add(new T.BoxGeometry(.36,.03,.2),0x111a33,0,.22,-.26,cap);add(new T.BoxGeometry(.08,.08,.02),0xe8b93a,0,.32,-.25,cap)
 m.base=(m.feet||[]).map(f=>f.position.z)
 return m
}
// a police dog: a German Shepherd, up on two legs like everyone else in the city (never on all fours) - no gun and no
// cap: a navy K9 vest with a yellow stripe and a badge, its tongue out. It runs as the crew do (pose).
export function k9(){
 const m=buildCritter('shepherd',{name:'K9',fur:0xc48a48,light:0xe0a060,dark:0x2a2420,cream:0xe8c48e,band:0x1f3a7a,css:'#1f3a7a'})
 for(const gun of [...(m.guns||[]),...(m.off?.guns||[])])gun.visible=false
 const add=(geo,hex,x,y,z,p)=>{const k=new T.Mesh(geo,mat(hex));k.position.set(x,y,z);p.add(k);return k}
 add(new T.CylinderGeometry(.47,.5,.5,10),0x1f3a7a,0,.72,0,m.body)
 add(new T.CylinderGeometry(.485,.515,.09,10),0xffd23f,0,.66,0,m.body)
 add(new T.BoxGeometry(.13,.15,.05),0xe8b93a,.16,.86,-.47,m.body)
 add(new T.BoxGeometry(.3,.16,.04),0xffd23f,0,.86,.48,m.body)
 add(new T.BoxGeometry(.08,.025,.14),0xe8848c,0,-.17,-.52,m.head)
 m.base=(m.feet||[]).map(f=>f.position.z)
 return m
}
