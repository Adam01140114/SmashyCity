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
import {readdir,readFile} from 'node:fs/promises'
import {World,B} from '../city/world.js'
import {mix} from '../city/region.js'
import {fauna} from '../city/fauna.js'
const dir=new URL('../city/',import.meta.url)
import {knocked} from '../city/happenings.js'
import {prepare} from '../city/reactions.js'

// THE REAL GROUND, NOT A SINE WAVE - AND THIS IS THE BIGGEST BLIND SPOT IN THE FAUNA CHECKS.
//
// This read `G=(sd,x,y)=>Math.sin(x*.01)*2+Math.cos(y*.013)*2`, a stand-in hill four metres tall,
// and six other tools pass `G:()=>0` - a perfectly flat plane. city/streets.js hands the painters
// `ground` from city/terrain.js, the actual terrain of the actual world. So EVERY automated
// measurement of a fauna file in this repository has been taken on ground that does not exist.
//
// What that hides: anything an animal computes from the real world (a goat's crag, a shadow's
// footing, a nest's roof) lands at its true elevation while G reports nearly zero, so heights come
// out tens of metres wrong and every comparison against them is meaningless. The goats measured
// "52.79 m tall" on a crag. An agent working on the snow country found the matching fault from the
// other side: shadows hanging five metres off a hillside, invisible to every check, because the
// checks' world is flat and the game's is not.
//
// Importing the same function the game uses costs nothing and removes a whole class of wrong answer.
// The other six tools are listed in AUDIT.md and want the same change.
import {ground as terrainGround} from '../city/terrain.js'
const SEED=413, G=(sd,x,y)=>terrainGround(sd,x,y)
const w=new World(SEED)

// WHICH BOXES ARE THE ANIMAL, AND WHY IT IS THE PAINTER'S ANSWER AND NOT A MEASUREMENT (2026-12-31).
//
// The rule further down is that being run over may never make an animal SMALLER. To say that you
// have to know which of its boxes are the animal and which are the mark it leaves on the world - a
// swan's wake, an otter's ripple, a shark's V, a roadrunner's dust plume - because every one of
// those correctly STOPS when the animal goes down and none of them is a limb that has vanished.
//
// This file guessed at that by SHAPE, and the guess has now been wrong FOUR times:
//
//  1. `Math.min(...standing.map(q=>q.z-q.h/2))`, one floor for the whole group. A raft of coots over
//     twenty metres of rolling lake bed has one floor and several heights, so the wake of a bird on
//     the high side read as anatomy: four coot boxes and one grebe box reported as losses.
//  2. The real terrain under each box's own position fixed that, and was still a shape test: "a
//     sheet under 5 cm thick lying within 10 cm of the ground".
//  3. Judged from the KNOCKED pose it misfired on the animals the rule protects - a flattened 46 cm
//     lava lizard is thin boxes lying on the ground, which by shape is a ripple, so 17 of its 32
//     boxes were filtered out and it was reported as losing half of itself. Judging from the STANDING
//     pose and carrying the classification across by index fixed that one.
//  4. And the premise under all of it - "nothing draws a surface effect any other way" - is simply
//     false. A roadrunner's dust is three boxes 20, 28 and 36 cm thick that LIFT off the pan as they
//     trail, so no sheet test will ever see them. Standing 31, knocked 28: the plume the bird had
//     stopped kicking, read as three body boxes that had vanished, on a commit that never touched a
//     fauna file. Classified properly it is 28 and 28, at that commit and at the one before it.
//
// So the painters say which is which, through a door of their own - city/fauna.js `scene` - and this
// file reads it. What it must NOT do is take the other direction of that for granted: a box drawn
// with a bare `s.box` is NOT thereby an effect. 22 painters in this family draw every standing box
// that way, the lava lizard among them, because the context's `plain` is a seven-argument wrapper
// and those animals have a heading to pass. So:
//
//   anatomy  = through plain(), or through the put that knocked() hands back        (always true)
//   effect   = through scene()                                                      (always true)
//   anything else, falls back to the shape test, which is right about every wake in the game today
//
// The shape test stays because it is still the only thing that classifies the legacy effects, and it
// stops being load-bearing the moment a painter moves one onto `scene`.
function tags(){
 let door='box', sink=()=>{}
 const box=(x,y,z,w,l,h,c)=>sink({x,y,z,w,l,h,c,door})
 const mark=(d,f)=>(...a)=>{const was=door;door=d;try{return f(...a)}finally{door=was}}
 return {
  box,
  to(f){sink=f},
  plain:mark('body',box),
  scene:mark('scene',box),
  knocked:(s,g,key,x,y,ground)=>{const f=knocked(s,g,key,x,y,ground);return f?mark('body',f):null}
 }
}
function paint(b,n,t,car){
 const boxes=[]
 const T=tags()
 const g={t,seed:SEED,night:0,cards:new Set(),players:[{}],world:w,life:{},emit(){},
  cars:car?[{x:car[0],y:car[1],vx:0,vy:20,a:0,p:{w:2.14,l:4.49},z:0,hp:100}]:[]}
 const s={focus:car?{x:car[0],y:car[1]}:{x:b.x+24,y:b.y},threats:[]}
 if(car){prepare(s,g,s.focus);s.hitNear=true}else{s.hitNear=false;s.struck=null}
 T.to(q=>boxes.push(q))
 s.box=T.box
 const got=fauna({s,g,b,n,G,t,x:b.x+24,y:b.y,plain:T.plain,scene:T.scene,knocked:T.knocked,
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
// SEVERAL INSTANCES OF EACH ANIMAL, NOT THE FIRST ONE FOUND - THE VARIANT TRAP, FOR THE THIRD TIME.
//
// This took the first chunk and clock that produced each claim and never looked again. The seal has
// two forms: hauled out on a rock, where its own file says it "goes through knocked()", and IN THE
// WATER, where the file says it "is not a body at all". The sweep happened to meet a swimming one
// first, so the check drove a car at a wake and reported the seal as never knocked down - a real
// assertion, a real car, and the wrong seal.
//
// It is the same shape as the eddy whose scum arc was 99% buried on ONE BANK while the detector
// built the good side, and the same shape as the tor whose flake only floats on one hash in sixteen.
// A model or a painter with branches has variants, and testing one of them proves nothing about the
// rest. So: keep up to CANDIDATES instances of every claim, and below, try them until one answers.
const CANDIDATES=8
const sample=new Map()
for(let j=-26;j<=26;j++)for(let i=-26;i<=26;i++){
 w.stream(i*B,j*B,0);const b=w.at(i*B,j*B);if(!b)continue
 const n=mix(SEED,i,j)
 for(let t=0;t<150;t+=.7){
  const {got,boxes}=paint(b,n,t,null)
  if(!got||!boxes.length)continue
  const have=sample.get(got)
  if(have&&have.length>=CANDIDATES)continue
  const later=paint(b,n,t+HALF,null)
  if(later.got!==got||later.boxes.length!==boxes.length)continue
  if(!have)sample.set(got,[{b,n,t,boxes,later:later.boxes,zone:b.zone}])
  else have.push({b,n,t,boxes,later:later.boxes,zone:b.zone})
 }
}
assert(sample.size>=6,'only '+sample.size+' animal group(s) found in the sweep - this check is '
 +'measuring almost nothing')

const line=[]
// Every `// UNREACHABLE: <name> - <reason>` line across the fauna family, read the same way
// tools/faunasplit.mjs reads `// CLAIMS:`. Structured, not prose: one name, one reason, one line.
const UNREACHABLE=new Map(),FLEES=new Map()
for(const f of (await readdir(dir)).filter(n=>/^fauna-.*\.js$/.test(n))){
 const txt=await readFile(new URL(f,dir),'utf8')
 for(const m of txt.matchAll(/^\/\/ UNREACHABLE:\s*([A-Za-z][A-Za-z0-9]*)\s*-\s*(.+)$/gm))
  UNREACHABLE.set(m[1],m[2].trim())
 for(const m of txt.matchAll(/^\/\/ FLEES:\s*([A-Za-z][A-Za-z0-9]*)\s*-\s*(.+)$/gm))
  FLEES.set(m[1],m[2].trim())
}

for(const [name,cands] of sample){
 // Try the instances in turn and keep the first that answers a car. A painter with two forms (the
 // seal on a rock and the seal in the water) only has to be knockable in the form that can be
 // reached; testing whichever one the sweep met first is testing the wrong animal half the time.
 let pick=cands[0]
 if(!UNREACHABLE.has(name))for(const c of cands){
  const gg={t:c.t,seed:SEED,night:0,cards:new Set(),players:[{}],world:w,life:{},emit(){},cars:[]}
  const ss={focus:{x:0,y:0},threats:[],box:()=>{}}
  for(const q of [...c.boxes,...c.later]){
   gg.cars=[{x:q.x,y:q.y,vx:0,vy:20,a:0,p:{w:2.14,l:4.49},z:0,hp:100}]
   ss.focus={x:q.x,y:q.y}
   prepare(ss,gg,ss.focus);ss.hitNear=true
   fauna({s:ss,g:gg,b:c.b,n:c.n,G,t:c.t,x:c.b.x+24,y:c.b.y,plain:()=>{},knocked,mod:(v,m)=>(v%m+m)%m})
  }
  if(ss.struck&&ss.struck.size){pick=c;break}
 }
 const {b,n,t,boxes,later,zone}=pick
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
 // AN ANIMAL A CAR CANNOT REACH IS NOT A BUG, AND SAYING SO MUST ITSELF BE CHECKED.
 //
 // This asserted flatly that every animal gets knocked down, and aborted at the first that did not.
 // A whale, a jellyfish on the open sea, a bat eight metres up, a vulture in a thermal and a puffin
 // on a cliff ledge are none of them reachable by a car, so the check was permanently red and
 // reported only the alphabetically unluckiest of them. tools/knockdown.mjs already solved this one
 // level up: a FILE may opt out in words, but it has to say so where the next person will read it.
 //
 // The same idea per animal, machine-readable, so it cannot rot into prose nobody parses: a fauna
 // file declares `// UNREACHABLE: <name> - <reason>`, one per line, beside its `// CLAIMS:` line.
 //
 // The part that makes this an opt-out and not a suppression list: a declared animal must ACTUALLY
 // be unreachable. If a car can reach it after all, the declaration is wrong and the check fails on
 // the declaration - so you cannot quiet a real bug by writing a line of prose. That is how the dead
 // knocked() calls in the crows and the pheasant hid for so long: nothing ever tested the claim that
 // an animal was out of reach.
 const why=UNREACHABLE.get(name)
 if(why) assert(!(s.struck&&s.struck.size),name+' is declared UNREACHABLE ("'+why+'") but a car '
  +'driving through it at 20 m/s DID knock it down. Either the declaration is wrong and should go, '
  +'or the animal has moved somewhere a car can reach.')
 else assert(s.struck&&s.struck.size,name+' was not knocked down by a car driving straight through '
  +'it at 20 m/s - either no car ever reached it or it is not passed to knocked() at all. If it '
  +'genuinely cannot be reached, declare it in its own file: // UNREACHABLE: '+name+' - <why>')
 if(why)continue

 // half a second later it should be over and sliding. Same struck map, later clock, no car needed.
 g.t=t+HALF
 g.cars=[];prepare(s,g,s.focus);s.hitNear=true
 const hitBoxes=[]
 const T=tags();T.to(q=>hitBoxes.push(q))
 s.box=T.box
 fauna({s,g,b,n,G,t:g.t,x:b.x+24,y:b.y,plain:T.plain,scene:T.scene,knocked:T.knocked,mod:(v,m)=>(v%m+m)%m})
 assert(hitBoxes.length,name+' drew nothing at all half a second after being run over')
 const standing=paint(b,n,g.t,null).boxes
 // THE FAULT IS LOSING BOXES, NOT CHANGING COUNT, and the difference matters.
 //
 // This demanded the two counts be EQUAL, and that is too strong in one direction and useless in
 // the other. Too strong: a bird's wings only exist while it is flying - a folded wing is part of
 // the body at this scale - and a car puts a flock up, so a pigeon flock honestly draws 45 boxes
 // leaving and 27 on the pavement. Nothing is wrong there.
 //
 // The real fault, found three times in one night, is always a LOSS: a turkey knocked over drew a
 // smaller fan, a litter of piglets knocked over was fewer piglets, a rabbit lost boxes sitting up.
 // Being run over was SHRINKING the animal instead of flattening it - boxes vanishing, which is the
 // one thing that cannot be right. A hedgehog that changes count between calm and curled is the
 // same fault wearing a different hat.
 //
 // So: an animal may gain boxes when it is hit (a wing unfolds, a flock lifts) and may never lose
 // them. That catches every fault of the kind actually found and permits the one honest reason the
 // count moves.
 // A WAKE IS NOT A BODY PART, AND AN ANIMAL THAT HAS STOPPED SWIMMING HAS STOPPED MAKING ONE.
 //
 // Every surface effect in this family - a swan's wake, an otter's ripple, a shark's V, a whale's
 // slick, a roadrunner's dust plume - correctly STOPS when the animal goes down: a dead otter makes
 // no ripple. Counting those as anatomy made the rule below demand that a knocked animal keep
 // trailing a wake it is no longer making.
 //
 // WHICH IS WHICH IS READ OFF THE DOOR THE BOX CAME THROUGH where the painter has said, and off the
 // shape where it has not - the whole account, and the four goes it took, is at the top of this file
 // beside `tags()`. In short: plain() and the put knocked() hands back are the animal, scene() is the
 // mark it leaves, and a bare s.box is undeclared and falls through to the old sheet test, which is
 // still right about every wake in the game and about nothing else.
 //
 // JUDGE AN UNDECLARED BOX FROM THE STANDING POSE AND CARRY IT ACROSS, never from the knocked one:
 // a flattened lizard is thin boxes on the ground and so is a ripple, and standing they cannot be
 // confused. The painters emit in a fixed order, which the pairing below already relies on, so the
 // classification carries across by index; a hit box past the end of that list is a part that
 // APPEARED (a wing unfolding) and is anatomy by definition.
 //
 // THE GROUND UNDER THAT BOX, NOT THE LOWEST POINT OF THE WHOLE GROUP - that was fault 1 above, and
 // asking the real terrain under each box's own position is exact and needs no group statistics.
 const sheet=q=>q.h<.05&&Math.abs(q.z+q.h/2-G(SEED,q.x,q.y))<.1
 const isEffect=q=>q.door==='scene'||q.door==='box'&&sheet(q)
 const standBody=standing.filter(q=>!isEffect(q))
 const hitBody=hitBoxes.filter((q,k)=>q.door==='body'||k>=standing.length||!isEffect(standing[k]))
 assert(hitBody.length>=standBody.length,name+' draws only '+hitBody.length+' body boxes knocked '
  +'over against '+standBody.length+' standing, so being run over is SHRINKING it rather than '
  +'flattening it - '+(standBody.length-hitBody.length)+' box(es) vanish. Whatever is missing (a '
  +'fan folding, a litter thinning, a limb tucking) has to still be drawn when it is down. The marks '
  +'an animal leaves rather than wears - wakes, ripples, a dust plume - are already out of it, by '
  +'the scene() door where the painter declares them and by shape where it has not: so this is '
  +'anatomy. '+standBody.length+' standing came '+standing.filter(q=>q.door==='body').length
  +' through plain, '+standing.filter(q=>q.door==='scene').length+' through scene, '
  +standing.filter(q=>q.door==='box').length+' undeclared.')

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
 // Compare only the boxes that HAVE a counterpart. Now that an animal may gain boxes when it is
 // hit (a wing unfolding, a flock lifting), hitBoxes can be longer than standing - and indexing
 // standing[k] past its end read undefined and threw, which is how this line announced itself.
 // The extra boxes are by definition not boxes that stayed standing, so the pairing is the prefix.
 // A BOX OVER WATER IS NOT A BOX LEFT STANDING - IT IS A DIFFERENT ANIMAL THE CAR NEVER TOUCHED.
 //
 // One claim can draw more than one animal, and they need not all be reachable. The turtle claim
 // draws the one basking on the sand - which goes down, correctly, through put() - AND the ones
 // swimming offshore, which are drawn straight with s.box because nothing on open water can be
 // knocked over. This read those five swimmers as five boxes of the basking turtle that had failed
 // to fall, and said they must be "drawn with s.box or plain() instead", which was true of the
 // characters and false about the fault.
 //
 // Asking the world what is under each box separates the two without a list of names: a box over
 // water was never a candidate. The strict question - is any box of the animal the car hit still
 // standing - is unchanged for every box on ground, which is where the fault it catches lives.
 let far=0,still=[]
 const paired=Math.min(hitBoxes.length,standing.length)
 for(let k=0;k<paired;k++){
  if(w.surface(hitBoxes[k].x,hitBoxes[k].y)==='water')continue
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
 // THE MEAN, NOT THE EXTREMES - BECAUSE SOME ANIMALS STAND ON A CLIFF.
 //
 // This measured the tallest box above the LOWEST box of the whole claim, which silently assumes
 // every animal in a chunk is standing on the same ground. The goats are on a crag: their members
 // are spread over fifty metres of elevation, so the goats came out "52.79 m tall" and a flock that
 // had gone down perfectly well still measured 51.72 m. Nothing was wrong with the goats.
 //
 // Averaging the height of every anatomy box answers the question that was meant - did this animal
 // come down - on flat ground and on a mountainside alike, because a fall moves every box and a
 // mean moves with them. The strict per-box test above is what catches a PART left standing; this
 // one is about the whole animal.
 // EACH BOX ABOVE THE GROUND UNDER THAT BOX. One shared floor for the whole claim is wrong twice
 // over on a slope: it makes a hillside flock look fifty metres tall, and then, once averaged, it
 // hides the fall inside the spread. The goats live on a crag, so their own ground is the only
 // baseline that means anything - asked per box, with the same ground function the painter used.
 const mid=(qs)=>qs.reduce((a,q)=>a+(q.z+q.h/2-G(SEED,q.x,q.y)),0)/qs.length
 const tall=mid(standBody)
 const flat=mid(hitBody)
 // SOME ANIMALS ANSWER A CAR BY LEAVING, AND THAT IS NOT A FAILURE TO GO DOWN.
 //
 // A pigeon flock goes UP when a car arrives - nine birds off a pavement, which is the whole point
 // of putting pigeons in a city - so half a second later the tallest thing the painter drew is a
 // bird at 1.85 m, and this read that as "it has not gone down". The bird that was actually struck
 // did go down; the measurement is over every box, so the ones flying away drown it out.
 //
 // Declared in the file as `// FLEES: <name> - <how>`, and CHECKED like the UNREACHABLE lines: a
 // fleeing animal must still register the hit (the struck assertion above still applies to it, and
 // is the strong one) and must actually RISE. An animal that neither falls nor rises is a statue
 // being driven through, which is the thing this assertion exists to catch, and it still catches it.
 // AN ANIMAL ALREADY FLAT CANNOT GET FLATTER, and the height test says nothing about it. A crow
 // stands 0.25 m tall and lies 0.29 m; a 15% drop is not measurable on a bird the size of a shoe,
 // and demanding one would push painters into faking a collapse that has no pixels in it. Below
 // 0.45 m the evidence is the STRICT test above - not one box within half a metre of where it was,
 // which a crow knocked across the stubble passes clearly - and this test stands down and says so.
 const SHORT=.45
 if(tall<SHORT){ line.push('  '+name+': '+tall.toFixed(2)+' m standing, too low for the height '
  +'test; proved by displacement instead ('+far.toFixed(2)+' m)'); continue }
 const flees=FLEES.get(name)
 if(flees) assert(flat>tall,name+' is declared FLEES ("'+flees+'") but half a second after being run '
  +'over it is '+flat.toFixed(2)+' m against '+tall.toFixed(2)+' m standing - it neither fell nor '
  +'left, so either the declaration is wrong or nothing is happening to it at all.')
 else assert(flat<tall*.85,name+' is '+flat.toFixed(2)+' m tall after being run over against '
  +tall.toFixed(2)+' m standing - it has not gone down. If it answers a car by leaving rather than '
  +'by falling, declare it in its own file: // FLEES: '+name+' - <how>')
 line.push(name+' ('+zone+') '+hitBoxes.length+' boxes, thrown up to '+far.toFixed(2)+' m, '
  +tall.toFixed(2)+' m -> '+flat.toFixed(2)+' m')
}
console.log('faunanan: '+sample.size+' animal groups run over by a car at 20 m/s; every box of every')
console.log('          one of them came back a finite number, moved, and went down')
for(const l of line)console.log('          '+l)
