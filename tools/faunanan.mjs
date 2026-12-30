// RUN OVER AN ANIMAL AND IT MUST STILL BE SOMEWHERE.
//
// knocked() (city/happenings.js) is what makes hitting an animal with a car mean anything, and every
// fauna file is told to route every box through it. Every one of them did, and every one of them was
// broken, in a way no check in this repository could see:
//
//   reactions.js struck() varies the throw and the spin by a modulo of the knock-down's KEY, so that
//   two bodies hit by the same car do not land in the same pose. The crowds key theirs by the
//   figure's index - a number. The animals key theirs by NAME, 'A1B2/deer2', because a drawn animal
//   has no index. `'A1B2/deer2' % 4` is NaN, so `push` was NaN, so dx and dy came back NaN, and
//   every box of every knocked-over animal in the game was drawn at NaN.
//
// Nothing caught it, and nothing could have. tools/knockdown.mjs asserts the TILT, which was always
// correct - the animal does rotate - and reads the source to insist each species is wired to
// knocked() at all, which they were. faunasplit.mjs paints the world with no car in it. The pose was
// right and the position was not a number, so the animal did not fall over: it VANISHED. A NaN box
// is not dropped on the way out - streets.js Streets.box guards only the instance count - so it
// reaches the InstancedMesh as a NaN matrix and that instance rasterises nothing at all. Which is
// the exact opposite of what was asked for ("run over npcs and wildlife and SEE THEM FALL OVER").
//
// So this asks the only question that was never asked: drive a car through each animal, and look at
// the numbers that come out. It is general - it sweeps whatever the chain claims, so an animal added
// after this was written is covered without anyone coming back here.
import assert from 'node:assert/strict'
import {World,B} from '../city/world.js'
import {mix} from '../city/region.js'
import {fauna} from '../city/fauna.js'
import {knocked} from '../city/happenings.js'
import {prepare} from '../city/reactions.js'

const SEED=413, G=(sd,x,y)=>Math.sin(x*.01)*2+Math.cos(y*.013)*2
const w=new World(SEED)

// paint one chunk, optionally with a car sitting on top of whatever is in it
function paint(b,n,t,car){
 const boxes=[]
 const g={t,seed:SEED,night:0,cards:new Set(),players:[{}],world:w,life:{},emit(){},
  cars:car?[{x:car[0],y:car[1],vx:0,vy:20,a:0,p:{w:2.14,l:4.49},z:0,hp:100}]:[]}
 const s={focus:car?{x:car[0],y:car[1]}:{x:b.x+24,y:b.y},threats:[]}
 if(car){prepare(s,g,s.focus);s.hitNear=true}else{s.hitNear=false;s.struck=null}
 s.box=(x,y,z,ww,l,h,c)=>boxes.push({x,y,z,w:ww,l,h,c})
 const got=fauna({s,g,b,n,G,t,x:b.x+24,y:b.y,plain:(...a)=>s.box(...a),knocked,
  mod:(v,m)=>(v%m+m)%m})
 return {got,boxes,s,g}
}

// ONE CHUNK PER CLAIM, AT A CLOCK TIME WHERE THE CAST DOES NOT CHANGE.
//
// A knock-down needs half a second to topple, so the animal is hit at t and looked at at t+HALF -
// and most of these groups are PHASE GATED (`if(phase<0||phase>7)continue`), so in that half second
// a sixth gummy bear can walk into frame that no car ever touched. The first version of this check
// did exactly that and blamed the painter for the bear it had not hit. So the sample is a moment
// when the group draws the same number of boxes at t and at t+HALF: the same animals, before and
// after, which is the only way the two can be compared box for box.
const HALF=.5
const sample=new Map()
for(let j=-26;j<=26;j++)for(let i=-26;i<=26;i++){
 w.stream(i*B,j*B,0);const b=w.at(i*B,j*B);if(!b)continue
 const n=mix(SEED,i,j)
 for(let t=0;t<150;t+=.7){
  const {got,boxes}=paint(b,n,t,null)
  if(!got||!boxes.length||sample.has(got))continue
  const later=paint(b,n,t+HALF,null)
  if(later.got!==got||later.boxes.length!==boxes.length)continue
  sample.set(got,{b,n,t,boxes,later:later.boxes,zone:b.zone})
 }
}
assert(sample.size>=6,'only '+sample.size+' animal group(s) found in the sweep - this check is '
 +'measuring almost nothing')

const line=[]
for(const [name,{b,n,t,boxes,later,zone}] of sample){
 // EVERY animal in the chunk has to be hit, not one of them. A flock is six sheep spread over four
 // metres and a car covers one of them, so "half the boxes moved" is the wrong question - of a
 // six-sheep chunk only a sixth of the boxes ever should. So the car is driven to each of the
 // standing animal's own box positions in turn, on ONE struck map (prepare keeps it while g.life is
 // the same object), until every animal in the chunk has a knock-down recorded against it. Then the
 // question is the strict one: is there a single box left standing.
 const g={t,seed:SEED,night:0,cards:new Set(),players:[{}],world:w,life:{},emit(){},cars:[]}
 const s={focus:{x:0,y:0},threats:[]}
 // the positions from BOTH clocks, because an animal that has walked on a metre between them is
 // still the same animal and still has to be hit
 const spots=[...new Set([...boxes,...later].map(q=>Math.round(q.x*2)+','+Math.round(q.y*2)))]
  .map(k=>k.split(',').map(v=>+v/2))
 for(const [cx,cy] of spots){
  g.cars=[{x:cx,y:cy,vx:0,vy:20,a:0,p:{w:2.14,l:4.49},z:0,hp:100}]
  s.focus={x:cx,y:cy}
  prepare(s,g,s.focus);s.hitNear=true
  s.box=()=>{}
  fauna({s,g,b,n,G,t,x:b.x+24,y:b.y,plain:(...a)=>s.box(...a),knocked,mod:(v,m)=>(v%m+m)%m})
 }
 assert(s.struck&&s.struck.size,name+' was not knocked down by a car driving straight through it at '
  +'20 m/s - either no car ever reached it or it is not passed to knocked() at all')

 // half a second later it should be over and sliding. Same struck map, later clock, no car needed.
 g.t=t+HALF
 g.cars=[];prepare(s,g,s.focus);s.hitNear=true
 const hitBoxes=[]
 s.box=(x,y,z,ww,l,h,c)=>hitBoxes.push({x,y,z,w:ww,l,h,c})
 fauna({s,g,b,n,G,t:g.t,x:b.x+24,y:b.y,plain:(...a)=>s.box(...a),knocked,mod:(v,m)=>(v%m+m)%m})
 assert(hitBoxes.length,name+' drew nothing at all half a second after being run over')
 const standing=paint(b,n,g.t,null).boxes
 assert(hitBoxes.length===standing.length,name+' draws '+hitBoxes.length+' boxes knocked over against '
  +standing.length+' standing, so the two cannot be compared box for box')

 // 1. EVERY NUMBER IS A NUMBER. This is the whole point of the file.
 for(const q of hitBoxes)
  for(const f of ['x','y','z','w','l','h'])
   assert(Number.isFinite(q[f]),name+' is drawn with '+f+'='+q[f]+' after being run over. A NaN box '
    +'is not dropped on the way out - it reaches the InstancedMesh as a NaN matrix and that instance '
    +'rasterises nothing - so the animal does not fall over, it vanishes the moment it is hit. '
    +'See reactions.js keyi().')

 // 2. AND NOT ONE BOX IS LEFT STANDING. A finite animal that never moved passes (1) and is still a
 //    car driving through a statue. This is also what catches HALF an animal going down: a painter
 //    that routes its body through put() and its head and legs through s.box leaves the head and the
 //    legs standing in the grass while the body falls out from under them, and every other check in
 //    this repository passes on that, because the body does fall.
 let far=0,still=[]
 for(let k=0;k<hitBoxes.length;k++){
  const d=Math.hypot(hitBoxes[k].x-standing[k].x,hitBoxes[k].y-standing[k].y,
   hitBoxes[k].z-standing[k].z)
  if(d<.5)still.push(k)
  if(d>far)far=d
 }
 assert(!still.length,name+': '+still.length+' of '+hitBoxes.length+' boxes are still within half a '
  +'metre of where the standing animal has them, with every animal in the chunk knocked down. Those '
  +'boxes are drawn with s.box or plain() instead of the put() that knocked() returns, so that part '
  +'of the animal stays standing while the rest of it falls over.')

 // 3. flat on the ground, not standing up in a new place: the top of it comes down
 const ground=Math.min(...standing.map(q=>q.z-q.h/2))
 const tall=Math.max(...standing.map(q=>q.z+q.h/2))-ground
 const flat=Math.max(...hitBoxes.map(q=>q.z+q.h/2))-ground
 assert(flat<tall*.85,name+' is '+flat.toFixed(2)+' m tall after being run over against '
  +tall.toFixed(2)+' m standing - it has not gone down')
 line.push(name+' ('+zone+') '+hitBoxes.length+' boxes, thrown up to '+far.toFixed(2)+' m, '
  +tall.toFixed(2)+' m -> '+flat.toFixed(2)+' m')
}
console.log('faunanan: '+sample.size+' animal groups run over by a car at 20 m/s; every box of every')
console.log('          one of them came back a finite number, moved, and went down')
for(const l of line)console.log('          '+l)
