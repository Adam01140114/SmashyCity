// PEOPLE ON THE BEACH - the crowd system, done the way this game looks.
//
// Robert's reference, off a video of what makes a blocky driving game look real, calls this one the
// crowd system and subtitles it "people walk the beach". They did not. `city/curb.js crowds()` is
// gated on `urban(b)`, and a coast chunk is not urban - so the seafront, the one place in the world
// a crowd would actually BE, got the two people every block's pavement gets and nobody at all on the
// sand. Driven here against the real world on seed 413 before the fix: ZERO figures on the beach.
//
// Two halves, because each can be right while the other is wrong:
//   1. the PLACEMENT reads the ground - it only stands people on sand, it only stands them where the
//      beach is wide enough to walk along, and it asks which way the shore runs rather than assuming;
//   2. and in the REAL WORLD, at a real beach, people actually turn up, walk, and go home at night.
import assert from 'node:assert/strict'
import {crowds,BEACH_REACH,BEACH_MOST} from '../city/curb.js'

// ---------------------------------------------------------------- 1. the placement, on a made-up map
// A beach that runs north-south: sand in a band from x 16 to x 30, water east of it, road west.
const strip=(x,y)=>x>=16&&x<30?'sand':x>=30?'water':'road'
function run(surface,{coast=true,hour=13,rain=0,d=10,t=0,items=[]}={}){
 const people=[]
 const s={sky:{rain,reduce:false},count:0,person(g,x,y,phase,n,pace,axis){people.push({x,y,pace,axis})}}
 const g={seed:413,hour,t,world:{surface}}
 crowds(s,g,{coast,i:3,j:-2,x:0,y:0,zone:'Bluewater Bay',items},d)
 return people
}
const onBeach=run(strip)
assert(onBeach.length>0,'nobody at all on a beach fourteen metres wide')
assert(onBeach.length<=BEACH_MOST,onBeach.length+' people on one chunk of beach, over the '+BEACH_MOST+' cap')
assert(onBeach.every(p=>strip(p.x,p.y)==='sand'),'somebody is standing in the sea or on the road')
// they walk ALONG the shore, which here is the y axis - never out into the water
assert(onBeach.filter(p=>!p.pace).length<onBeach.length,'everybody on the beach is standing still')
assert(onBeach.filter(p=>p.pace).every(p=>p.axis===1),'somebody is strolling out to sea: the shore '
 +'runs north-south here and they are walking east-west')

// THEY MOVE. The same chunk a few seconds later has the same people somewhere else.
const later=run(strip,{t:9})
assert(later.length===onBeach.length,'the crowd changed size between two frames')
assert(later.some((p,i)=>Math.abs(p.y-onBeach[i].y)>.6),'nobody moved in nine seconds - they are a '
 +'row of statues, not a crowd')

// A SCRAP OF SAND IS NOT A BEACH. Two metres of it between the road and the water has nowhere to
// walk, and nobody is put there.
assert(run((x,y)=>x>=20&&x<22?'sand':x>=22?'water':'road').length===0,
 'people are walking a two-metre ribbon of sand between a road and the sea')
// ...and a chunk with no sand in it at all gets nobody, however coastal it says it is.
assert(run(()=>'grass').length===0,'people are sunbathing on grass')

// WHICH WAY THE SHORE RUNS IS ASKED, NOT ASSUMED. The same beach turned through ninety degrees.
const across=run((x,y)=>y>=16&&y<30?'sand':y>=30?'water':'road')
assert(across.length>0,'an east-west beach gets nobody, so the shore direction is hard-coded')
assert(across.filter(p=>p.pace).every(p=>p.axis===0),'on an east-west beach they still walk north-south')

// NOTHING STANDS INSIDE SOMETHING ELSE. A parasol in the middle of the sand is given room.
const blocked=run(strip,{items:[{x:23,y:24,w:40,l:40,type:'stall'}]})
assert(blocked.length<onBeach.length,'a forty-metre obstruction across the beach changed nothing')

// IT EMPTIES AT NIGHT AND IN THE RAIN, which is both what a beach does and the cheapest thing this
// can do for the frame rate on the night the weather turns.
assert(run(strip,{hour:23}).length===0,'the beach is full at eleven at night')
assert(run(strip,{hour:5}).length===0,'the beach is full at five in the morning')
assert(run(strip,{rain:.8}).length===0,'the beach is full in a rainstorm')
// AND IT IS DRAWN NEAR, NOT TO THE HORIZON.
assert(run(strip,{d:BEACH_REACH+6}).length===0,'the beach crowd is still being drawn past '+BEACH_REACH+' m')
assert(run(strip,{d:BEACH_REACH-20}).length<=run(strip,{d:5}).length,'a distant beach costs as many figures as a near one')
// A chunk that is not coast gets none of this at all.
assert(run(strip,{coast:false}).length===0,'an inland chunk is growing a beach crowd')

// ---------------------------------------------------------- 2. and on the real beach, on seed 413
class Shape {scale(){}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {Getaway}=await import('../city/game.js')
const g=new Getaway(()=>{},{seed:413,mode:'Cruise'})
g.world.stream(24,24,2)
g.hour=13;g.t=4
let real=0,coast=0
const s={sky:{rain:0,reduce:false},count:0,person(){real++}}
for(const b of g.world.chunks.values()){
 if(!b.coast)continue
 coast++
 crowds(s,g,b,Math.hypot(b.x+24-24,b.y+24-24))
}
assert(coast>0,'no coast chunk within reach of the bay on seed 413, so nothing below was tested')
assert(real>0,'the real beach at Bluewater Bay on seed 413 has '+real+' people on it over '+coast
 +' coast chunk(s) - which is what it had before any of this')

console.log('beach crowd: '+real+' figures over '+coast+' coast chunk(s) at Bluewater Bay (seed 413) '
 +'· up to '+BEACH_MOST+' a chunk within '+BEACH_REACH+' m, all of them on sand, all walking along the '
 +'shore whichever way it runs · none at night, none in the rain, none on a two-metre ribbon of sand')
