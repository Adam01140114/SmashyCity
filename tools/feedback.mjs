import assert from 'node:assert/strict'
import {car,move,setWet,step,garage} from '../city/physics.js'
import {followCar,tireCue,drivingSound,suspension} from '../city/feel.js'
import {AudioRig} from '../sound.js'

const rad=Math.PI/180
// Record Web Audio automation without a browser. Use the actual scheduled
// time constant to simulate the gain envelope between mix frames.
function rig(){
 const param=()=>({setTargetAtTime(v,time,k){
  assert(Number.isFinite(v)&&k>0)
  this.target=v
  this.k=k
 }})
 const audio=new AudioRig()
 Object.assign(audio,{ctx:{currentTime:0},live:true,neighbours:[],os:[],motor:{gain:param()},lp:{frequency:param()},wet:{gain:param()}})
 for(const key of ['air','spool','grit','tires','wind','rain','surf','skid'])
  audio[key]={f:{frequency:param(),Q:param()},v:{gain:param()}}
 return audio
}
function mix(audio,a){
 audio.update({feedback:drivingSound(a),t:audio.ctx.currentTime,v:a.v*2,gas:a.gas,brake:a.brake,rpm:4500})
}
const sample=car(1,'player','sport',0,0,0,27)
Object.assign(sample,{surface:'road',gas:1,gripEdge:10*rad})
const audio=rig()
let gain=-1,pitch=-1,bank=-1
for(const degrees of [0,5,8,10,16,22,26,30,33]){
 sample.tireAngle=degrees*rad
 mix(audio,sample)
 const s={yaw:0}
 for(let i=0;i<60;i++)followCar(s,sample,1/60,false)
 assert(audio.skid.v.gain.target>gain&&audio.skid.f.frequency.target>pitch)
 assert(Math.abs(s.bank)>bank)
 gain=audio.skid.v.gain.target
 pitch=audio.skid.f.frequency.target
 bank=Math.abs(s.bank)
 assert.equal(followCar(s,sample,step,true),0)
 assert.equal(s.bank,0)
}
assert.equal(drivingSound({...sample,surface:'gravel'}).gain,0)
assert.equal(drivingSound({...sample,air:.01}).gain,0)
assert.equal(tireCue({...sample,forward:-9}),0)
assert.equal(tireCue({...sample,v:2}),0)
assert(drivingSound({...sample,pitch:.05}).load>drivingSound({...sample,pitch:-.05}).load)
assert(suspension(sample).bank<0)
assert(tireCue({...sample,tireAngle:6*rad,gripEdge:7*rad})>tireCue({...sample,tireAngle:6*rad,gripEdge:13*rad}))

let count=0,crossings=0,peakBank=0,peakYaw=0
function run(m,hz,wet,sign){
 setWet(wet)
 const a=car(1,'player',m,0,0,0,27),state={yaw:0},audio=rig()
 let sound,lean,edge,slide,level=0
 for(let i=0;i<360;i++){
  move(a,{turn:sign*(i<68?1:i<88?-.45:i<230?-.1:i<258?-1:0),gas:i<230?1:0,hand:i>=24&&i<68,brake:0},'road')
  const gain=audio.skid.v.gain
  if(i)level+=(gain.target-level)*(1-Math.exp(-step/gain.k))
  if(i%(120/hz)===0){
   audio.ctx.currentTime=i*step
   mix(audio,a)
   const look=followCar(state,a,1/hz,false)
   assert(Math.abs(look)<=.085)
   if(-sign*state.bank>.0005)lean??=i
   peakYaw=Math.max(peakYaw,Math.abs(a.a-state.yaw)/rad)
   peakBank=Math.max(peakBank,Math.abs(state.bank)/rad)
  }
  if(level>.016)sound??=i
  if(Math.abs(a.tireAngle)>=a.gripEdge)edge??=i
  if(Math.abs(a.tireAngle)>=26*rad)slide??=i
 }
 count++
 if(edge!=null){
  crossings++
  assert(sound<edge&&lean<edge,JSON.stringify({m,hz,wet,sign,sound,lean,edge}))
 }
 if(slide!=null)assert(slide-Math.max(sound,lean)>=12)
 assert(Math.abs(state.bank)<.0002&&level<.001&&Math.abs(state.lead)<.001,m)
 if(m==='sport'&&hz===60&&!wet&&sign===1)
  console.log({soundBeforeLimitMs:(edge-sound)*step*1000,bankBeforeLimitMs:(edge-lean)*step*1000,soundBefore26Ms:(slide-sound)*step*1000})
}
for(const hz of [30,60,120])for(const wet of [0,1])for(const m of garage)for(const sign of [-1,1])run(m,hz,wet,sign)
setWet(0)
assert(crossings>350&&peakBank<1.04&&peakYaw<=10.001)
console.log({count,crossings,peakBank,peakYaw})
