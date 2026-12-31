// A CHECKBOX FOR HUGE MOUNTAINS.
//
// Robert, with a photograph of a towering white slope: "add a checkbox for huge mountains like
// this". Off, no ground in the world rises above ordinary hill country.
//
// WHY THE CHECK IS WORTH MORE THAN THE SWITCH. I got this wrong twice, and both times it read
// perfectly from the console and changed nothing on screen:
//   - capping the biome's `amp`. The macro term is one of three and the swell and the mid relief
//     carry most of the procedural relief, so the knob moved nothing.
//   - compressing shape()'s output. Proved useless by setting it to ZERO and watching the 212 m
//     peak at 1560,-120 not move a centimetre: the tall ground in this world is not procedural at
//     all. It comes from the hand-built ranges - the divide, the pass, the mesa, the frontier, the
//     north coast - each returning its own height.
// A switch that is read and then dropped is the way a world knob fails. So this measures the GROUND
// over a wide sweep, which is the only statement that covers every source at once.
import assert from 'node:assert/strict'
const {TUNE,SWITCH,setSwitch}=await import('../city/tune.js')
const {ground}=await import('../city/terrain.js')

const fail=m=>{console.error('FAIL: '+m);process.exit(1)}
// the hand-authored saddle around the origin is held at zero by city/terrain.js height(); sweeping
// through it would dilute the measurement with ground that no switch can move
const skip=(x,y)=>y>892&&y<1988&&Math.abs(x)<234
const sweep=()=>{
 let hi=0,tall=0,n=0,sum=0
 for(let x=-2400;x<=2400;x+=120)for(let y=-2400;y<=2400;y+=120){
  if(skip(x,y))continue
  const h=ground(413,x,y)
  hi=Math.max(hi,h);n++;sum+=h;if(h>60)tall++
 }
 return {hi:+hi.toFixed(1),tall,n,mean:+(sum/n).toFixed(2)}
}

if(!('bigMountains' in SWITCH))fail('there is no bigMountains switch in city/tune.js')

const on=sweep()
setSwitch('bigMountains',false)
const off=sweep()
setSwitch('bigMountains',true)
const back=sweep()

// 1. ON, the world has mountains in it - or everything below passes for the wrong reason
if(!(on.hi>100))fail('with the switch ON the highest ground in a 4.8 km box is '+on.hi+' m. There '
 +'are no mountains here to turn off, so switching them off would prove nothing.')
if(!(on.tall>8))fail('with the switch ON only '+on.tall+' of '+on.n+' samples are over 60 m')

// 2. OFF, nothing towers
if(off.hi>60)fail('with the switch OFF the highest ground is still '+off.hi+' m. The knob is read '
 +'and then dropped on the floor - which is how both of my first two attempts at this failed, each '
 +'of them reading correctly from the console and changing nothing.')
if(off.tall)fail('with the switch OFF, '+off.tall+' samples are still over 60 m')

// 3. ...and it is a CAP, not a flattening. Ordinary country has to survive, or the switch has
//    simply deleted the landscape.
if(!(off.mean>on.mean*.45))fail('with the switch OFF the mean height fell from '+on.mean+' to '
 +off.mean+'. That is not capping the mountains, it is flattening the world.')

// 4. and it goes back
assert.equal(back.hi,on.hi,'turning the switch back on did not restore the mountains: '+back.hi
 +' against '+on.hi)

console.log('huge mountains: on, the highest ground in a 4.8 km box is '+on.hi+' m with '+on.tall
 +' samples over 60; off, '+off.hi+' m and none - and the mean only moves '+on.mean+' -> '+off.mean
 +', so the hill country survives. Reversible.')
