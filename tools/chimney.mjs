// CHIMNEY SMOKE.
//
// The world had no ambient smoke at all - the only smoke in the game came out of explosions. A house
// with a fire lit is the cheapest possible sign that somebody lives there, and it MOVES, which is
// what the eye picks up from a moving car.
//
// Not every house and not all day: about one in four by a hash of its own position, and only when
// you would actually light a fire - after five, before eight, or any time at all up in the cold.
//
// This calls the painter directly and counts what comes out, which is the decisive test and the one
// I should have reached for first: three attempts at a screenshot put the car inside a building
// twice and left a pale smudge above a roof that could not be told from a cloud.
import assert from 'assert'
import {eventArt} from '../city/happenings.js'
import {mix} from '../city/region.js'

const SMOKE=[0xc8ccd2,0xdde1e6,0xeef1f4]
const house=(x,y)=>({type:'house',x,y,w:6,l:6,h:5,g:0})
const cabin=(x,y)=>({type:'cabin',x,y,w:6,l:6,h:5,g:0})
// the hash the painter uses, so the test can ask for a house that definitely has a fire lit
const lit=(x,y)=>mix(413^0x5ec0,Math.round(x),Math.round(y))%4===0
let hx=0,hy=0
for(let k=0;k<4000&&!lit(hx,hy);k++){hx=k*3;hy=k*7}
assert(lit(hx,hy),'could not find a house position with a fire lit - the hash is wrong')

const run=(hour,items,t=3)=>{
 const out=[]
 // the painter asks the game for a few things on its way past; a stub that is missing one of them
 // stops the function partway, which would quietly truncate the count
 const s={box(x,y,z,w,l,h,c){out.push({x,y,z,c})},person(){},line(){},text(){},hitNear:false,threats:[]}
 const g={t,hour,seed:413,players:[{}],level:0,life:{}}
 const b={x:0,y:0,i:0,j:0,id:'0,0',zone:'Fields',items}
 eventArt(s,g,b,0,()=>0)
 return out.filter(o=>SMOKE.includes(o.c))
}

// 1. a house with a fire lit smokes in the evening
const night=run(23,[house(hx,hy)])
assert(night.length>=3,'a house with a fire lit drew '+night.length+' puffs of smoke at eleven at night')

// 2. and not in the middle of the day
assert(run(13,[house(hx,hy)]).length===0,'a house is smoking at one in the afternoon in temperate '
 +'farmland - the whole point is that it means somebody has lit a fire')

// 3. but it does up in the cold, at any hour
{
 const s={box(x,y,z,w,l,h,c){this.out.push(c)},person(){},line(){},text(){},out:[],hitNear:false,threats:[]}
 eventArt(s,{t:3,hour:13,seed:413,players:[{}],level:0,life:{}},{x:0,y:0,i:0,j:0,id:'0,0',zone:'Snowcap Divide',items:[house(hx,hy)]},0,()=>0)
 assert(s.out.filter(c=>SMOKE.includes(c)).length>=3,'a house up in the snow is not smoking at midday')
}

// 4. Not every house - a street where every chimney smokes is a diorama. Measured against the houses
//    the WORLD actually makes, which matters here more than usual: the first version of this
//    assertion walked a synthetic line (x=5k, y=11k) and reported 100%, because both terms of the
//    hash share the factor k and the low bits cancel. The hash is fine; the sample was pathological.
//    A test that generates its own inputs can generate a degenerate set and call the code broken.
//
//    AND THEN IT WENT RED THE OTHER WAY ROUND, on 2026-12-31. One seed, 41 x 41 chunks, 220 houses,
//    44 of them lit: 20.0%, which fails `>.2` by nothing at all, because 0.2 is not greater than 0.2.
//    Nothing was wrong with the hearths. Measured over 2,122 dwellings on six seeds the rate is
//    25.54% against a designed 25% (z = +0.58) - the rate had not moved at all. What had moved was
//    the HOUSES: `3006bce` re-laid the world's zones, Old town came out with 116 houses where it had
//    138, and the survivors stood on slightly different coordinates, so every one of them re-rolled
//    its own fire.
//
//    So the fault was in the check's ARITHMETIC OF SAMPLING, and it is worth stating plainly because
//    it is the mirror image of the trap recorded above. A share of a quarter measured over 220 houses
//    has a standard deviation of 2.9 percentage points, which puts a 20% floor just 1.7 sd below the
//    mean: the exact binomial says such a sweep reads 20.0% or less ONCE IN EVERY 21 WORLDS with a
//    perfectly uniform hash. This check was a coin toss with a one-in-twenty-one tail, and it was
//    only ever going to be a matter of which commit re-rolled the houses. The sister trap is
//    'a test that generates its own inputs can generate a degenerate set and call the code broken';
//    this one is A TEST THAT SAMPLES TOO FEW REAL INPUTS CALLS GOOD CODE BROKEN, and the tell is the
//    same - the number it printed was never outside what chance allows.
//
//    THE BOUND IS NOT MOVED. A fifth to a half is the right statement about a village and it stays
//    exactly where it was; what changes is that there is now enough sample behind it for it to be a
//    statement about the world rather than about luck. Four seeds and a wider sweep give ~1,300
//    dwellings, 1 sd = 1.2 points, and the 20% floor sits 4.2 sd below the mean - a false red about
//    once in 70,000 worlds instead of once in 21. It costs about 6 seconds.
//
//    CABINS COUNT. happenings.js lights 'everything somebody lives in' and the cold branch below
//    proves a cabin smokes, so a cabin is a dwelling for this purpose. Counting them was not done to
//    pad the sample - a snow village is exactly the village this assertion is about.
{
 const {World}=await import('../city/world.js')
 const SEEDS=[413,4242,7,20],R=24,B=48
 let n=0,withFire=0
 const per=[]
 for(const seed of SEEDS){
  const w=new World(seed),hot=(x,y)=>mix(seed^0x5ec0,Math.round(x),Math.round(y))%4===0
  let sn=0,sf=0
  for(let i=-R;i<=R;i++)for(let j=-R;j<=R;j++){
   let c;try{w.stream(i*B,j*B,0);c=w.at(i*B,j*B)}catch(e){continue}
   for(const o of c?.items||[])if(o.type==='house'||o.type==='cabin'){sn++;if(hot(o.x,o.y))sf++}
  }
  per.push({seed,n:sn,f:sf});n+=sn;withFire+=sf
 }
 // the sample has to BE there - an empty sweep would satisfy any share you like
 assert(n>800,'only '+n+' dwellings found across '+SEEDS.length+' seeds, which is not enough sample '
  +'for a share to mean anything: 1 sd of a quarter over '+n+' is '
  +(100*Math.sqrt(.25*.75/Math.max(1,n))).toFixed(1)+' points')
 const share=withFire/n, sd=Math.sqrt(n*.25*.75)
 assert(share>.2&&share<.5,(100*share).toFixed(1)+'% of real dwellings have a fire lit ('+withFire+' of '
  +n+' over seeds '+SEEDS.join(', ')+') - it should be somewhere between a fifth and a half, so a '
  +'village reads as lived in rather than as a diorama or a ghost town. At this sample 1 sd is '
  +(100*sd/n).toFixed(2)+' points and the bound you have crossed is '
  +(Math.abs(withFire-n*.25)/sd).toFixed(1)+' sd from the designed quarter, so this is NOT sampling '
  +'luck - the rate itself has moved. Check the hash in city/happenings.js before the hearths: it is '
  +'read with % 4, which takes the bottom two bits, and anything keyed on a position in metres has to '
  +'go through mix() to have any.')
 // and no single world is a ghost town or a diorama. Derived from that seed's OWN sample size rather
 // than typed, because 5 sd of a quarter is 14 points over 300 houses and 7 over 1,200: a broken hash
 // puts a seed at 0% or 100%, which is 9 sd or worse, so this catches the break and not the luck.
 for(const q of per){
  const qsd=Math.sqrt(q.n*.25*.75),off=Math.abs(q.f-q.n*.25)/qsd
  assert(q.n>120,'seed '+q.seed+' turned up only '+q.n+' dwellings in a '+(2*R+1)+' chunk sweep')
  assert(off<5,'seed '+q.seed+' has '+q.f+' of '+q.n+' dwellings lit ('+(100*q.f/q.n).toFixed(1)+'%), '
   +off.toFixed(1)+' sd from a quarter - one world out on its own like that is a hash that has '
   +'collapsed on the way this seed happens to lay its houses out, not a quiet village')
 }
 console.log('       '+withFire+' of '+n+' real dwellings have a fire lit ('+(100*share).toFixed(2)
  +'%, 1 sd '+(100*sd/n).toFixed(2)+' points) over seeds '+SEEDS.join(', '))
 for(const q of per)console.log('         seed '+String(q.seed).padStart(5)+': '+String(q.f).padStart(4)
  +' of '+String(q.n).padStart(4)+'  '+(100*q.f/q.n).toFixed(1)+'%')
}

// 5. the smoke rises: the puffs are at different heights, not a stack of boxes in one place
const zs=new Set(night.map(o=>Math.round(o.z*10)))
assert(zs.size>=3,'every puff is at the same height - it is a pillar, not smoke')

// 6. and it leans, so a row of houses leans the same way downwind
const xs=new Set(night.map(o=>Math.round(o.x*10)))
assert(xs.size>=3,'the smoke goes straight up with no drift at all')

console.log('chimney: '+night.length+' puffs over a lit house at 23:00 across '+zs.size+' heights, '
 +'none at 13:00 in temperate farmland, and smoking at midday in the snow')

// --- THE HASH MUST SURVIVE A GRID ----------------------------------------------------------------
//
// This is the bug that took three goes. The first hash was an xor of two multiplications read with
// `% 4`. A synthetic sample along x=5k, y=11k came out 100% lit; the real HOUSES read 37%, so I
// called the sample pathological and moved on. Then the real CABINS came out 0 of 76 - because
// unlike houses, cabins sit on a grid. The signal I dismissed was true.
//
// Adding the mixing multiply that every other hash in this codebase ends with changed nothing,
// which is the instructive part: multiplication mixes bits UPWARD and can never carry information
// down into the bottom two, and `% 4` reads exactly those. Reading from bit 13 instead fixes it.
//
// AND THEN THE GENERALISATION WAS CHECKED, which changed the conclusion. Six files hand-roll the
// same hash, all ending in a multiply with no final xor-shift. Measured rather than assumed:
//
//     the codebase's hash on CHUNK INDICES   4 of 4 buckets, 25%   fine
//     the same hash on a 24 m grid           1 of 4 buckets, 100%  broken
//     the same hash on a 48 m grid           1 of 4 buckets, 100%  broken
//     mix() on a 24 m grid                   4 of 4 buckets, 26%   fine
//
// So the hash family is not broken and the other five copies are safe - they all hash chunk indices,
// where it behaves. What broke here was feeding one of them WORLD COORDINATES, which in this game
// are multiples of a metre grid, so both products share factors and the low bits cancel. The rule
// worth carrying: hash chunk indices with the local one if you like, but anything keyed on a
// position in metres goes through mix().
//
// So the check now tries the layouts that broke it rather than trusting one sample of real data.
{
 const share=pts=>pts.filter(([x,y])=>lit(x,y)).length/pts.length
 const line=[...Array(400)].map((_,k)=>[k*5,k*11])
 const grid=[...Array(400)].map((_,k)=>[(k%20)*24,Math.floor(k/20)*24])
 const coarse=[...Array(400)].map((_,k)=>[(k%20)*48,Math.floor(k/20)*48])
 for(const [name,pts] of [['a straight line of houses',line],['a 24 m grid',grid],['a 48 m grid',coarse]]){
  const sh=share(pts)
  assert(sh>.12&&sh<.42,(100*sh).toFixed(0)+'% of houses on '+name+' have a fire lit. A hash read '
   +'with % 4 takes the bottom two bits. A hand-rolled hash that ends in a multiply never mixes '
   +'those, so anything laid out regularly lands in one bucket - use mix() from region.js, which '
   +'xors the high bits down into the low ones.')
 }
 // and cabins must be reachable at all: the cold branch was dead for a while because snow villages
 // use `cabin` and the rule only knew `house`
 const cold=run(13,[cabin(hx,hy)],3)
 const s2={box(x,y,z,w,l,h,c){this.out.push(c)},person(){},line(){},text(){},out:[],hitNear:false,threats:[]}
 eventArt(s2,{t:3,hour:13,seed:413,players:[{}],level:0,life:{}},
  {x:0,y:0,i:0,j:0,id:'0,0',zone:'Snowcap Divide',items:[cabin(hx,hy)]},0,()=>0)
 assert(s2.out.filter(c=>SMOKE.includes(c)).length>=3,'a CABIN in the snow is not smoking - snow '
  +'villages place cabins and no houses at all, so a rule that only knows about houses never fires '
  +'in the cold it was written for')
 console.log('       the hash survives a line and two grids, and a cabin in the snow smokes')
}

// --- AND STEAM OUT OF THE ROAD, the city's half of the same idea ---------------------------------
//
// Chimney smoke says somebody lives here; a plume out of a manhole says the city has machinery under
// it. Both are pure movement and both cost nothing per frame beyond a handful of boxes from the
// clock. Keyed on the CHUNK INDICES through mix(), which is the safe way round - a position in
// metres through a hand-rolled hash is what cost a session above.
{
 const STEAM=[0xe8ecf2,0xf4f7fa,0xffffff]
 const vent=(zone,hour,i=0,j=0)=>{
  const out=[]
  const s2={box(x,y,z,w,l,h,c){out.push(c)},person(){},line(){},text(){},hitNear:false,threats:[]}
  eventArt(s2,{t:3,hour,seed:413,players:[{}],level:0,life:{}},
   {x:i*48,y:j*48,i,j,id:i+','+j,zone,items:[]},0,()=>0)
  return out.filter(c=>STEAM.includes(c)).length
 }
 // find a chunk the rule actually puts a vent in
 let found=0,at=null
 for(let i=0;i<60&&!at;i++)for(let j=0;j<60;j++){
  const n=vent('Downtown',23,i,j)
  if(n>=3){at=[i,j];found=n;break}
 }
 assert(at,'no chunk in a 60x60 sweep of Downtown has a steaming vent at eleven at night')
 assert(vent('Downtown',14,at[0],at[1])===0,'the vents are steaming at two in the afternoon - steam '
  +'in the afternoon sun is a burst main, not a city')
 assert(vent('Fields',23,at[0],at[1])===0,'a field has a steaming manhole in it')
 console.log('       street steam: '+found+' puffs in a city chunk at 23:00, none at 14:00, none in a field')
}

// --- A FLAG THAT ACTUALLY MOVES -------------------------------------------------------------------
//
// The flag was a single flat box hanging off a pole and it never moved once. That is the most
// obviously wrong static object a game can have, because a flag's whole character is that it
// ripples. The pole stays a cached prop in models.js; the cloth moved here, to the painter that runs
// every frame and can therefore use the clock.
{
 const flag=(x,y)=>({type:'flag',x,y,w:.3,l:.3,h:8,g:0})
 const CLOTH=[0x2f5fb3,0xffffff]
 const at=t=>{
  const out=[]
  const s2={box(x,y,z,w,l,h,c){if(CLOTH.includes(c))out.push({y,z})},person(){},line(){},text(){},hitNear:false,threats:[]}
  eventArt(s2,{t,hour:13,seed:413,players:[{}],level:0,life:{}},
   {x:0,y:0,i:0,j:0,id:'0,0',zone:'Fields',items:[flag(20,20)]},0,()=>0)
  return out
 }
 const a=at(0), b2=at(.52)
 assert(a.length>=6,'a flag drew '+a.length+' pieces of cloth - it is not there')
 // the whole point: it is in a different place a moment later
 const moved=a.some((p,i)=>Math.abs(p.y-b2[i].y)>.02||Math.abs(p.z-b2[i].z)>.01)
 assert(moved,'the flag is in exactly the same place half a second later - it is a painted board on '
  +'a stick, which is what this replaced')
 // and the ripple travels: the far end swings further than the end at the pole
 const near=Math.abs(a[0].y-b2[0].y), far=Math.abs(a[a.length-1].y-b2[b2.length-1].y)
 assert(far>near,'the tip of the flag moves no more than the end against the pole - the whole sheet '
  +'is flapping as one board rather than rippling')
 console.log('       a flag: '+a.length+' pieces of cloth, and the tip swings '+(far/Math.max(1e-6,near)).toFixed(1)+'x the root')
}
