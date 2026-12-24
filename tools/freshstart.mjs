// Is the world actually new every run?
//
// Robert: "also lets make sure the world is truly new everyt ime, right now every single time i
// reload the page and go straight i end up on the bridge that takes me to alder lake and the whole
// world just looks the same on every run".
//
// He was right, and the seed was NOT the reason - the seed has been fresh on every reload all along,
// which is a thing worth saying because it is where two people would stop looking. The start was the
// reason: the first car was placed at a hard-coded (2.72, -12) every single time. Measured across six
// seeds, before the fix:
//
//      0-120 m from the start:  64% of the ground identical in every world
//      straight north:          450 m Cedar Pass, 600 m Copper Gorge, 750 m Pelican Bluffs,
//                               900 m Cathedral Woods - the same four, in the same order, every seed
//
// The hand-built districts are pinned to fixed chunks and should stay pinned; their geometry depends
// on where they are. The player was pinned too, and that was the fault: one fixed slice of a large
// world was the only slice anyone ever saw.
//
// So this checks the thing he asked for, from the player's seat: start six worlds and drive north,
// and insist the drives are different from each other.
import assert from 'assert'
import {World} from '../city/world.js'
import {startSpot,LANE} from '../city/start.js'

const SEEDS=[413,8490804,8663460,99991,20260101,7]
const runs=SEEDS.map(seed=>{
 const w=new World(seed), t0=Date.now(), p=startSpot(w,seed), ms=Date.now()-t0
 const road=(()=>{try{w.stream(p.x,p.y,0);return w.surface(p.x+LANE,p.y)}catch(e){return null}})()
 const drive=[]
 for(let d=150;d<=900;d+=150){
  try{w.stream(p.x,p.y+d,0);drive.push(w.at(p.x,p.y+d)?.zone||'?')}catch(e){drive.push('?')}
 }
 return {seed,p,ms,road,drive}
})

// 1. every run starts somewhere you can actually drive away from
for(const r of runs)assert(r.road==='road',
 'seed '+r.seed+' starts on '+r.road+' at '+Math.round(r.p.x)+','+Math.round(r.p.y)+', not on a road')

// 2. the starts are not the same place
const spots=new Set(runs.map(r=>Math.round(r.p.x)+','+Math.round(r.p.y)))
assert(spots.size>=SEEDS.length-1,'only '+spots.size+' distinct starting places across '+SEEDS.length
 +' seeds - the world is new but you always wake up in the same spot, which is what this fixes')

// 3. and driving straight out of them does not show you the same things in the same order
const drives=new Set(runs.map(r=>r.drive.join('>')))
assert(drives.size>=SEEDS.length-1,'only '+drives.size+' distinct drives north across '+SEEDS.length
 +' seeds - "go straight and you end up in the same place every time" is still true')
// no single zone may dominate every run either: that is the old Cedar Pass / Copper Gorge corridor
const counts=new Map()
for(const r of runs)for(const z of new Set(r.drive))counts.set(z,(counts.get(z)||0)+1)
for(const [z,n] of counts)assert(n<SEEDS.length,'"'+z+'" is on the way out of EVERY seed - '
 +'the drive away from the start is still a fixed corridor')

// 4. and it must not cost the player a visible pause at load.
//
// Measured as WORK, not as wall-clock. The first version of this asserted under 400 ms and failed at
// 516 in the suite - where 118 checks run at once on a busy machine - while the same code took 27 to
// 55 ms run on its own. Timing under load is not what the player experiences, and raising the number
// until it goes green would only be agreeing with the noise. How many places the search has to try
// before it settles is deterministic, seed by seed, and that is the thing worth bounding.
const tries=Math.max(...runs.map(r=>r.p.tries))
assert(tries<=10,'the search tried '+tries+' places before settling - each one streams a chunk, so a '
 +'search that long is a pause before the game appears')
// THE WALL CLOCK IS NOT A MEASUREMENT ON A MACHINE LIKE THIS ONE. The comment above already says so,
// and then this assertion used to ignore it and bound raw milliseconds anyway - with the message
// "something is looping rather than searching", which is a diagnosis, and on this repo it was the
// WRONG one. Measured while it was failing: startSpot settled in 1 or 2 tries out of 90 on all three
// seeds. It was not looping. Each single probe had become expensive, which is the opposite problem
// and is fixed somewhere else entirely. A check that names a cause had better be right about it,
// because everybody downstream believes it: that message sent two agents looking for a loop.
//
// So: divide by a fixed arithmetic loop timed in the same process, the way tools/perf.mjs does. The
// ratio is dimensionless, this process's share of the CPU cancels, and the budget means the same
// thing on an idle Mac and on one carrying a swarm. (It does not cancel memory pressure - nothing
// cheap does - so the bound is deliberately loose. The sharp bound is `tries`, above.)
let spin=0
const probe0=Date.now()
for(let i=0;i<4e6;i++)spin+=Math.sqrt(i%97)
const probe=Math.max(1,Date.now()-probe0)
if(spin<0)throw new Error('unreachable')
const worst=Math.max(...runs.map(r=>r.ms))
const units=worst/probe
assert(units<180,'finding the start cost '+units.toFixed(0)+' units of CPU (budget 180; '+worst
 +' ms against a '+probe+' ms arithmetic probe). The search itself is fine - it settled in '+tries
 +' tries - so this is the cost of ONE probe, not the number of them. Each probe streams a chunk, so '
 +'look at what generating a chunk now costs: tools/perf.mjs --cheap, and PERFORMANCE.md has the '
 +'baseline.')

// 5. A fresh start must land somewhere ALIVE, not merely somewhere new.
//
// This is here because of what moving the start cost elsewhere: four checks that look at shops, kerbs
// and pavements had quietly been testing one fixed corner of one world, and they only passed because
// everybody always woke up there. Those four now pin the start on purpose, since they are about
// crowds and parked cars rather than about where a run begins - so the question "is the place you
// actually wake up any good?" has to be asked somewhere, and this is the somewhere.
{
 const sparse=[]
 for(const r of runs){
  const w=new World(r.seed)
  w.stream(r.p.x,r.p.y)                       // the radius the game itself runs with
  const near=[...w.chunks.values()]
  let shops=0,items=0
  for(const b of near){for(const o of b.items){items++;if(o.shop)shops++}}
  if(near.length<20||items<200)sparse.push('seed '+r.seed+' wakes up with '+near.length+' chunks and '+items+' things in them')
 }
 assert(!sparse.length,'a run begins somewhere empty:\n  '+sparse.join('\n  '))
}

console.log('freshstart: '+spots.size+'/'+SEEDS.length+' distinct starts, '+drives.size+'/'+SEEDS.length
 +' distinct drives north, at most '+tries+' places tried ('+worst+' ms, machine-dependent)')
for(const r of runs)console.log('       '+String(r.seed).padStart(9)+'  '+(r.p.zone||'-').padEnd(13)+'  '+r.drive.join(' > '))

// ====================================================================================================
// THE OPENING TRAFFIC HAS TO BE WHERE THE PLAYER IS.
//
// This file exists because the start was hard-coded and every run looked the same. The start was
// made per-seed - and the eight hand-placed cars in Traffic's constructor, the first traffic you
// ever see, were left behind in absolute coordinates at the old world origin. On seed 413 that is
// 752 m from where the run begins. So the fix to THIS bug was half-applied for as long as it has
// existed: the player moved and the hand-authored street did not, and what you actually saw at the
// start of every run was whatever fill() happened to scatter.
//
// Nothing noticed, because every check here asks about the ground and none asked where the cars are.
{
 const {Traffic}=await import('../city/traffic.js')
 const realFill=Traffic.prototype.fill
 Traffic.prototype.fill=function(){}            // fill() is the scatter; this is about the hand-placed
 try{
  const far=[]
  for(const seed of [413,1,7,99,20260101,20251,88]){
   const world=new World(seed),start=startSpot(world,seed)
   const g={seed,world,start,cars:[],level:0,night:0,t:0,hour:12,
    p:{x:start.x+LANE,y:start.y}}
   new Traffic(g)
   assert(g.cars.length,'seed '+seed+': not one of the hand-placed opening cars survived placement')
   const d=g.cars.map(a=>Math.hypot(a.x-g.p.x,a.y-g.p.y))
   const worst=Math.max(...d)
   if(worst>120)far.push('seed '+seed+': furthest opening car is '+Math.round(worst)+' m away')
  }
  assert(!far.length,'the hand-placed opening traffic is not where the run begins:\n  '+far.join('\n  ')
   +'\n  They are written as offsets from g.start for exactly this reason - something has gone back '
   +'to absolute coordinates, and the first thing the player sees is an empty street.')
  console.log('opening traffic: hand-placed cars land within 120 m of the start on all 7 seeds tried')
 }finally{Traffic.prototype.fill=realFill}
}
