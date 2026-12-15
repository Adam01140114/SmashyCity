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
// a police dog: a German Shepherd on all fours in a K9 vest (navy, a yellow stripe)
export function k9(){
 const group=new T.Group,body=new T.Group;group.add(body)
 const box=(w,h,l,hex,x,y,z,p=body)=>{const k=new T.Mesh(new T.BoxGeometry(w,h,l),mat(hex));k.position.set(x,y,z);p.add(k);return k}
 box(.38,.34,.95,0xc48a48,0,.62,0);box(.4,.16,.62,0x2a2420,0,.8,.06)
 box(.43,.22,.5,0x1f3a7a,0,.67,-.06);box(.44,.05,.12,0xffd23f,0,.72,-.06)
 const head=new T.Group;head.position.set(0,.88,-.54);body.add(head)
 box(.3,.28,.3,0xc48a48,0,0,0,head);box(.18,.14,.26,0xc48a48,0,-.05,-.24,head);box(.1,.08,.07,0x1a120c,0,-.01,-.38,head)
 for(const s of [-1,1]){const e=box(.08,.18,.06,0x2a2420,s*.1,.21,.05,head);e.rotation.z=-.2*s}
 const legs=[[-.13,-.36],[.13,-.36],[-.13,.36],[.13,.36]].map(([x,z])=>{const l=new T.Group;l.position.set(x,.5,z);box(.1,.5,.1,0xc48a48,0,-.25,0,l);body.add(l);return l})
 const tail=new T.Group;tail.position.set(0,.74,.47);box(.08,.08,.42,0xc48a48,0,0,.19,tail);tail.rotation.x=.5;body.add(tail)
 return {group,body,head,legs,tail}
}
export function k9pose(m,phase,moving){
 const s=Math.sin(phase)
 m.legs.forEach((l,i)=>{l.rotation.x=moving?(i===0||i===3?s:-s)*.65:0})
 m.body.position.y=moving?Math.abs(Math.cos(phase))*.05:0;m.tail.rotation.y=Math.sin(phase*(moving?1:3))*.4;m.head.rotation.x=moving?-.1:0
}
