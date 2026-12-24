// RUNNING ON FOOT, in the chase camera.
//
// Robert: "also rebuild how the charcter movment works on foot in the chase camera angle. right now
// it feels lazy cause you cant go in all directions, its like they are limitsed to just up down left
// right and diagnolly. we need to have this be professionally done".
//
// He was describing the input, not the camera. Forward was 1 or 0 and sideways was 1 or 0, so the
// pair of them could only ever name the eight corners of a square. Every angle between those existed
// in the maths all along and no keyboard could reach one of them.
//
// What this measures is therefore the thing he actually said: HOW MANY DIRECTIONS can a keyboard
// produce? Not whether the code looks analog - it always did, which is why nothing caught this.
import assert from 'node:assert/strict'
// (walker.js reaches characters.js, which reads window for its model shapes)
class Shape {scale(){}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {analogStick,moveAxes,gait,turnTo,STICK_RISE,STICK_FALL,TURN_AIM,TURN_STILL,TURN_RUN,BACKSTEP,SIDESTEP}=await import('../city/walker.js')

const H=1/60
// press and release keys over time, and collect every heading the stick produces
function headings(script,secs=2.2){
 const s={f:0,r:0},out=[]
 for(let i=0;i<secs/H;i++){
  const {f,r}=script(i*H)
  const v=moveAxes(s,{f,r},{f:0,r:0},H)
  if(Math.hypot(v.f,v.r)>.12)out.push(Math.atan2(v.r,v.f))
 }
 return out
}
// how many distinct directions, to the nearest N degrees
// buckets wrap, so -180 and +180 are the one direction they are
const distinct=(a,deg=5)=>new Set(a.map(h=>((Math.round(h*57.2958/deg)%(360/deg))+360/deg)%(360/deg))).size

// 1. THE COMPLAINT, measured. Hold W; a second in, add A; a second after that, let A go. On a
//    keyboard that is three key states, and it used to be three directions: ahead, the diagonal,
//    ahead again. It has to sweep between them instead.
{
 const script=t=>({f:1,r:t>.8&&t<1.6?-1:0})
 const hs=headings(script,2.4)
 // the headings that are NOT one of the eight a keyboard can name on its own - the ones that did not
 // exist before, which is the measurement Robert made with his eyes
 const off=h=>{const d=Math.abs(((h*57.2958)%45+45)%45);return Math.min(d,45-d)}
 const between=distinct(hs.filter(h=>off(h)>8))
 assert(between>=6,'holding forward and tapping left passes through '+between+' headings that are not '
  +'one of the eight corners a keyboard can name. The point of ramping the axes is that the vector '
  +'SWEEPS between them rather than cutting from one to the next')
 assert(distinct(hs)>=8,'only '+distinct(hs)+' distinct directions in the whole movement')
}

// 2. And across the whole of what a keyboard can hold, the eight corners are not the limit. 36
//    five-degree buckets is a full circle; eight-way input can reach eight of them and no more.
{
 const all=[]
 // every pair of adjacent key combinations, held and then changed - which is all a player ever does
 for(const [a,b] of [[[1,0],[1,-1]],[[1,-1],[0,-1]],[[0,-1],[-1,-1]],[[-1,-1],[-1,0]],
                     [[-1,0],[-1,1]],[[-1,1],[0,1]],[[0,1],[1,1]],[[1,1],[1,0]]])
  all.push(...headings(t=>({f:t<.6?a[0]:b[0],r:t<.6?a[1]:b[1]}),1.4))
 const n=distinct(all,10)
 assert(n>=30,'the keyboard can reach '+n+' of the 36 ten-degree directions in a circle. Eight-way '
  +'input reaches eight. Anything much short of the full circle and there are still directions a '
  +'player can see and cannot run in')
}

// 3. A REAL STICK MUST NOT BE SLOWED DOWN by this. The ramp is there because keys are on or off; a
//    thumb on a stick is already giving a continuous value and has every right to be obeyed the
//    instant it moves. Ramping both would have been the lazy version of this fix - it would have
//    read as fixed in a screenshot and put 190 ms of treacle between a controller and the game.
{
 const s={f:0,r:0};let worst=0
 // a brisk circle with the thumb: a full revolution in 0.6 s, which is faster than anyone plays
 for(let i=0;i<1.8/H;i++){
  const t=i*H,f=Math.cos(t*10.47),r=Math.sin(t*10.47)
  const out=moveAxes(s,{f:0,r:0},{f,r},H)
  if(t>.3)worst=Math.max(worst,Math.hypot(out.f-f,out.r-r))
 }
 assert(worst<1e-9,'a thumb circling the stick once every 0.6 s is '+worst.toFixed(3)+' out of '
  +'position - the ramp meant for keys is being felt as lag by somebody holding a controller')
 assert(STICK_FALL>STICK_RISE,'letting go is no quicker than pushing: a direction you have released '
  +'keeps steering you')
 // and the two halves add, so a stick and a key held together do not cancel or clip oddly
 const t={f:0,r:0}
 for(let i=0;i<1/H;i++)moveAxes(t,{f:1,r:0},{f:0,r:0},H)
 assert(Math.abs(moveAxes(t,{f:1,r:0},{f:0,r:.5},H).r-.5)<1e-9,'the analog half is not reaching the '
  +'output at all')
}

// 4. It still ARRIVES. A ramp that never reaches the corner is a control that fights you.
{
 const s={f:0,r:0}
 for(let i=0;i<.4/H;i++)analogStick(s,1,0,H)
 assert(s.f===1,'holding forward for 0.4 s only reaches '+s.f.toFixed(2)+' - it has to get there, and '
  +'quickly, or the whole thing feels like treacle')
 for(let i=0;i<.2/H;i++)analogStick(s,0,0,H)
 assert(s.f===0,'letting go for 0.2 s still leaves '+s.f.toFixed(2)+' on the stick: you would drift')
}

// 5. A step across or backwards is shorter than a stride forward - and because the direction is now
//    continuous, so is the speed. Eight directions could only ever have been three numbers.
{
 assert(gait(0,0,1)===1,'running straight ahead is not full speed')
 assert(Math.abs(gait(0,1,0)-SIDESTEP)<1e-9,'a side-step is not scaled')
 assert(Math.abs(gait(0,0,-1)-BACKSTEP)<1e-9,'back-pedalling is not scaled')
 assert(BACKSTEP<SIDESTEP&&SIDESTEP<1,'the three gaits are not in order')
 const steps=new Set()
 for(let d=0;d<360;d+=10)steps.add(gait(0,Math.sin(d/57.2958),Math.cos(d/57.2958)).toFixed(3))
 assert(steps.size>12,'the gait takes only '+steps.size+' values round a full circle - it is reading '
  +'the direction as a handful of cases rather than as an angle')
}

// 6. THE BODY TURNS, it does not cut. Both facings used to be plain assignments, so the shoulders
//    jumped between headings in a single frame - the other half of why it read as eight directions.
{
 // (-pi and pi are the same heading: compare the angle between them, not the numbers)
 const apart=(x,y)=>Math.abs(((x-y+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI)
 let a=0
 const to=Math.PI                                   // asked to turn right round
 for(let i=0;i<1/H;i++)a=turnTo(a,to,TURN_AIM,H)
 assert(apart(a,to)<1e-6,'a second is not enough to turn round at '+TURN_AIM+' rad/s')
 let b=0,frames=0
 while(apart(b,to)>1e-6&&frames<600){b=turnTo(b,to,TURN_AIM,H);frames++}
 assert(frames>4,'turning 180 degrees takes '+frames+' frames - that is a cut, not a turn')
 assert(frames<30,'turning 180 degrees takes '+frames+' frames (' +(frames*H).toFixed(2)+'s) - aiming '
  +'behind you should feel direct, not like steering a ship')
 // the short way round, always
 assert(turnTo(3.0,-3.0,20,H)>3.0,'turning from 3.0 to -3.0 rad goes the long way round the circle')
 assert(TURN_STILL>TURN_RUN,'you turn as sharply at a sprint as you do standing still - a running '
  +'person turns in an arc')
}

const off=h=>{const d=Math.abs(((h*57.2958)%45+45)%45);return Math.min(d,45-d)}
const n=distinct(headings(t=>({f:1,r:t>.8&&t<1.6?-1:0}),2.4).filter(h=>off(h)>8))
const apart=(x,y)=>Math.abs(((x-y+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI)
let frames=0,a=0;while(apart(a,Math.PI)>1e-6&&frames<600){a=turnTo(a,Math.PI,TURN_AIM,H);frames++}
console.log('on foot: holding W and tapping A sweeps through '+n+' headings that are not one of the '
 +'eight a keyboard can name · it reaches '+distinct((()=>{const all=[]
 for(const [p,q] of [[[1,0],[1,-1]],[[1,-1],[0,-1]],[[0,-1],[-1,-1]],[[-1,-1],[-1,0]],[[-1,0],[-1,1]],
  [[-1,1],[0,1]],[[0,1],[1,1]],[[1,1],[1,0]]])all.push(...headings(t=>({f:t<.6?p[0]:q[0],r:t<.6?p[1]:q[1]}),1.4))
 return all})(),10)+' of the 36 ten-degree directions round the circle · a side-step is '+SIDESTEP+' of a stride and a '
 +'back-step '+BACKSTEP+' · the body turns 180 degrees in '+(frames*H).toFixed(2)+'s instead of a frame')
