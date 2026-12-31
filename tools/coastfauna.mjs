// THE PELICAN AND THE HARBOUR SEAL (city/fauna-coast.js).
//
// tools/faunasplit.mjs already holds the wiring: that both animals are claimed once, that the file is in
// the chain, and that each claim really puts boxes down somewhere in the world. This holds the two things
// a coast animal can get wrong that nothing else here would notice.
//
//  1. STANDING ON THE WRONG THING. A coast chunk is promenade, sand and sea at once - Bluewater Bay's
//     water is an 11 m channel across a 48 m chunk - so "it is in a water zone" says almost nothing about
//     whether a given point is wet. ducks.mjs and dolphins.mjs check one direction of this: everything
//     they draw must be ON water. The seal needs BOTH directions, and the second one is new here: a seal
//     hauled out is on LAND, and asking only "not water" would have put a colony in the Breakwater car
//     park, which is land too. So a hauled-out seal must be on dry land AND within reach of the sea.
//
//  2. BEING RUN OVER AND NOT CARING. tools/knockdown.mjs reads city/happenings.js for its list of ground
//     animals, and every animal in this game now lives in a city/fauna-*.js file instead, so it cannot
//     see any of them (that is a real break on main and is reported separately, not worked around here).
//     The seal is the one thing in this group a car can reach, so its knock-down is proved below by
//     driving a car over it and watching the boxes go down.
//
// Everything is driven through happenings.js eventArt(), the way the game reaches it, rather than through
// the painter directly: a painter that works and a chain that never asks it look identical from inside.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {World,B} from '../city/world.js'
import {mix} from '../city/region.js'
import {eventArt} from '../city/happenings.js'
import {prepare,struck} from '../city/reactions.js'

// The nine colours the group draws with. Read off the source below as well, so renaming one there
// without updating this check fails rather than quietly measuring nothing.
const BODY=0x8a8f96, WING=0x5d6670, HEAD=0xe6dfcd, BILL=0xd8a24b, POUCH=0xc9b07a
const HIDE=0x4b4f52, BACK=0x383c40, MUZZLE=0x2f3337, WAKE=0xdce9ee
const src=await readFile(new URL('../city/fauna-coast.js',import.meta.url),'utf8')
for(const [name,c] of [['BODY',BODY],['WING',WING],['HEAD',HEAD],['BILL',BILL],['POUCH',POUCH],
 ['HIDE',HIDE],['BACK',BACK],['MUZZLE',MUZZLE],['WAKE',WAKE]])
 assert(src.includes('0x'+c.toString(16)),name+' (0x'+c.toString(16)+') is not in city/fauna-coast.js any '
  +'more, so every count below is of boxes that no longer exist and this check is measuring nothing')
// No Math.random anywhere: an animal built on it changes every time its chunk streams back in.
assert(!/Math\.random/.test(src),'city/fauna-coast.js uses Math.random, so these animals are different '
 +'every time the chunk streams back in')
// The water tests themselves, in the source. A painter that stops asking passes every count below - the
// boxes are all still there, they are simply in the car park.
assert(/if\(!wet\(g,a,v\)\)continue/.test(src),'the gliding pelicans no longer check they are over water')
assert(/surface\(a,v\)/.test(src),'nothing in fauna-coast.js asks the world what is under a point')

const w=new World(413)
// A gliding pelican's body and a hauled-out seal's body are told apart from everything else they draw by
// their own length, which is how the counts below pick ONE animal out of a frame.
const GLIDE=k=>k.c===BODY&&k.l===1.25
const PERCH=k=>k.c===BODY&&k.l===.56
const HAUL=k=>k.c===HIDE&&k.l===1.30
const SWIM=k=>k.c===BACK&&k.l===.40
const draw=(b,n,t,extra)=>{
 const out=[]
 const s={box:(x,y,z,ww,l,h,c)=>out.push({x,y,z,w:ww,l,h,c}),person:()=>{},sky:{reduce:false,graphics:'high'},
  threats:[],...extra}
 eventArt(s,{t,seed:413,night:0,hour:13,cards:new Set(),players:[{}],world:w},b,n,()=>0)
 return out
}
// Water within `r` metres of a point, in any of eight directions. Deliberately a LOOSER reach than the
// painter's own 4 m: the painter anchors one seal at the waterline and lays the rest of the colony round
// it, so a seal at the back of a group is legitimately a little further from the sea than the anchor.
const SEA_NEAR=(x,y,r)=>[[r,0],[-r,0],[0,r],[0,-r],[r*.72,r*.72],[-r*.72,-r*.72],[r*.72,-r*.72],[-r*.72,r*.72]]
 .some(([du,dv])=>w.surface(x+du,y+dv)==='water')

// --- the sweep ----------------------------------------------------------------------------------------
const COAST=['Bluewater Bay','Breakwater','Port Luma','Pelican Bluffs','Cypress Cliffs','Moss Landing',
 'Open ocean']
let coast=0,glides=0,hauls=0,swims=0,perches=0,withBirds=0,withSeals=0,withHauls=0
let undulating=0,spanOk=0,headsUp=0,huddles=0
const zonesSeen=new Set(), chunksWithBirds=[], chunksWithSeals=[], chunksAshore=[]
for(let j=-60;j<=60;j++)for(let i=-45;i<=45;i++){
 w.stream(i*B,j*B,0); const b=w.at(i*B,j*B)
 if(!b||!COAST.includes(b.zone))continue
 coast++
 if(coast%3)continue                                   // every third coast chunk: the sweep is big enough
 const n=mix(413,i,j)
 let sawB=false,sawS=false,sawH=false
 for(let q=0;q<6;q++){
  const t=2.5+q*4.13
  const f=draw(b,n,t)
  const fly=f.filter(GLIDE), sit=f.filter(PERCH), out=f.filter(HAUL), sw=f.filter(SWIM)
  glides+=fly.length; perches+=sit.length; hauls+=out.length; swims+=sw.length
  if(fly.length||sit.length){sawB=true;zonesSeen.add(b.zone)}
  if(out.length||sw.length){sawS=true;zonesSeen.add(b.zone)}
  if(out.length)sawH=true

  // 1a. EVERYTHING AFLOAT IS AFLOAT. The ducks' rule, both animals.
  for(const k of fly)assert.equal(w.surface(k.x,k.y),'water',
   'a pelican gliding over '+w.surface(k.x,k.y)+' at '+b.id)
  for(const k of sw)assert.equal(w.surface(k.x,k.y),'water',
   'a seal swimming through '+w.surface(k.x,k.y)+' at '+b.id)
  // 1b. AND EVERYTHING HAULED OUT IS ASHORE, AND ASHORE AT THE SEA. The new half of the rule.
  for(const k of out){
   const sf=w.surface(k.x,k.y)
   assert(sf!=='water','a seal hauled out onto the water at '+b.id+', which is a seal standing on the sea')
   assert(!['road','bridge','gravel'].includes(sf),'a seal hauled out onto the '+sf+' at '+b.id)
   assert(SEA_NEAR(k.x,k.y,6),'a seal hauled out on '+sf+' at '+b.id+' with no sea within 6 m of it - '
    +'that is a seal in a field, which is the failure the land test on its own cannot see')
  }
  // 2. IN THE AIR, NOT ON THE WATER. A pelican at duck height is a duck.
  for(const k of fly)assert(k.z>.5&&k.z<2.1,'a pelican at '+k.z.toFixed(2)+' m over the water at '+b.id)
  for(const k of sw)assert(k.z<.6,'a seal '+k.z.toFixed(2)+' m above the sea at '+b.id+', which is flying')
  // 3. THE SPAN, which is the whole silhouette. 2.1 m of wing on a 1.7 m player.
  if(fly.length){
   const wings=f.filter(k=>k.c===WING)
   assert(wings.length>=fly.length*2,'a pelican with fewer than two wings at '+b.id)
   assert(f.filter(k=>k.c===BILL).length>=fly.length,'a pelican without a bill at '+b.id)
   assert(f.filter(k=>k.c===POUCH).length>=fly.length,'a pelican without its pouch at '+b.id)
   assert(f.filter(k=>k.c===HEAD).length>=fly.length,'a pelican without a head at '+b.id)
   // WHOSE WINGS THESE ARE is asked by the distance from this bird's own body, not by its y alone.
   //
   // THE BUG THIS REPLACES WAS IN THE CHECK AND NOT IN THE BIRD, and it is the third form of the same
   // fault AGENTS.md now has a rule about ("never pin a check to the spelling of an expression"): a
   // check that identifies a thing by a PROXY which was unique when it was written, and stops being
   // unique the moment the world grows. It filtered the frame's WING boxes to those within 0.6 m of
   // the lead glider's y and measured the span of whatever came back. A gliding pelican's two wings
   // are at exactly that y - but so, four frames in six, is the FOLDED wing of the pelican hunched on
   // a dock post several metres away, which this painter also draws in WING. At seed 413 chunk 9,4,
   // t=23.15 that pooled a glider's two 0.86 m wings with a perched bird's two 0.10 m folded ones and
   // reported "a pelican with a 7.21 m wingspan - that is an airliner". Measured: the bird is 2.10 m
   // (body at x, wings at x +- 0.62, each 0.86 wide), which is exactly what city/fauna-coast.js says
   // it draws, and it has been 2.10 m the whole time. The check was measuring two birds and one of
   // them was in a different pose on a different thing.
   //
   // WHAT THE LINE HAS TO BE TRUE OF is one bird's silhouette: the two OUTSTRETCHED wings on THIS body
   // span about 2.1 m. Two questions, and distance alone answers only one of them - writing this check
   // the first time taught me that, because a radius on its own went red too, at 9,12 t=10.76, where
   // the dock post stands directly under the glide lane and a perched bird's folded wings were 0.32 m
   // and 0.72 m from a gliding bird's body. Neither y nor distance separates two pelicans that are
   // genuinely in the same place at different heights.
   //
   //  * WHICH POSE. A wing held OUT is a flat plank - thinner than it is broad in both directions. A
   //    wing folded down a hunched bird's flank is a tall narrow fin, taller than it is thick. That is
   //    a sentence about the two poses this painter draws, true of any numbers it draws them with, and
   //    it is the only thing that tells the two apart when they overlap in plan.
   //  * WHOSE. Of the outstretched wings, this bird's own are 0.62 m from its middle; the next glider
   //    down the line is 3.6 m along it and 0.9 m across it. So 1.2 m names its pair and no other's.
   //
   // The count is ASSERTED rather than tested with `if`, so the day a third thing does get within arm's
   // reach of a gliding pelican this says so instead of quietly measuring a mixture again - which is
   // exactly how the 7.21 m airliner got reported about a bird that has always been 2.10 m.
   const lead=fly[0]
   const held=wings.filter(k=>k.h<Math.min(k.w,k.l))
   const mine=held.filter(k=>Math.hypot(k.x-lead.x,k.y-lead.y)<1.2)
   assert.equal(mine.length,2,'the lead gliding pelican at '+b.id+' has '+mine.length+' outstretched wing '
    +'boxes within 1.2 m of its own body, not 2 - so a span measured off them would be of more than one '
    +'bird, or of none. THAT IS THIS CHECK FAILING TO TELL TWO BIRDS APART, not a malformed pelican: '
    +'read it before believing anything the span assertions below say.')
   {
    const span=Math.max(...mine.map(k=>k.x+k.w/2))-Math.min(...mine.map(k=>k.x-k.w/2))
    assert(span>1.9,'a pelican with a '+span.toFixed(2)+' m wingspan at '+b.id+' - that is a gull')
    assert(span<3.2,'a pelican with a '+span.toFixed(2)+' m wingspan at '+b.id+' - that is an airliner')
    spanOk++
   }
   // 4. THE LINE RIPPLES. Four birds at one height is a fence panel sliding over the sea; each reads the
   //    swell at its own point along the run, so their heights must differ. dolphins.mjs measures the
   //    same thing within one body.
   if(fly.length>=3){
    const hs=fly.map(k=>k.z)
    if(Math.max(...hs)-Math.min(...hs)>.08)undulating++
   }
  }
  // 5. THE SEAL LIFTS ITS HEAD, and the colony is a huddle rather than a scatter.
  if(out.length){
   assert(f.filter(k=>k.c===MUZZLE).length>=out.length,'a seal without a muzzle at '+b.id)
   if(out.length>=2){
    const spread=Math.max(...out.map(k=>Math.hypot(k.x-out[0].x,k.y-out[0].y)))
    assert(spread<5,'a colony of seals spread over '+spread.toFixed(1)+' m at '+b.id+' - they haul out '
     +'touching, and five lumps scattered over a chunk is five rocks')
    huddles++
   }
  }
  if(sw.length)assert(f.filter(k=>k.c===WAKE).length>=sw.length*3,'a swimming seal with no wake at '+b.id)
 }
 if(sawB){withBirds++;if(chunksWithBirds.length<4)chunksWithBirds.push([b,n])}
 if(sawS){withSeals++;if(chunksWithSeals.length<4)chunksWithSeals.push([b,n])}
 // AND A SEPARATE LIST OF THE CHUNKS WITH A SEAL ASHORE, because the knock-down proof at the bottom of
 // this file needs one and `chunksWithSeals` is not it: that list is filled on either kind of seal, so
 // on this coast its first four entries were four chunks of SWIMMERS, the knock-down loop found no
 // hauled-out seal to drive at in any of them, skipped all four, and reported "the knock-down is
 // asserted nowhere" - about a knock-down that works perfectly. A sample has to be a sample OF THE
 // THING, and 54% of the seal chunks on this coast have no beach in them at all.
 if(sawH){withHauls++;if(chunksAshore.length<4)chunksAshore.push([b,n])}
 // 6. THE HEAD GOES UP AND DOWN. Read over a long enough stretch of clock to catch the lift, and on the
 //    muzzle, which is the box the lift moves furthest.
 //
 //    ONLY A HAULED-OUT SEAL HAS A HEAD TO LIFT, and counting this over every seal chunk was the wrong
 //    denominator. A seal in the water is drawn as a nose and a wake - no MUZZLE box at all - and the
 //    swimmers go in whether or not the chunk has a beach, so `withSeals` is very nearly every seal
 //    chunk in the sweep while only some of them have a haul-out on them. Asking for a head lift in
 //    half of ALL seal chunks is therefore asking for something the painter cannot give however well
 //    it works: measured, 46% of seal chunks have a haul-out, and the bar was 50% of all of them. It
 //    reads as "the seals are statues" and means "most of these seals are swimming". Counted against
 //    the chunks that actually have a seal ashore it is a far stronger assertion than the old one -
 //    not half of them but nearly all - and it is about the thing it names.
 if(sawH){
  const zs=[]
  for(let q=0;q<22;q++)for(const k of draw(b,n,1+q*1.1).filter(m=>m.c===MUZZLE&&m.l===.20))zs.push(k.z)
  if(zs.length>8&&Math.max(...zs)-Math.min(...zs)>.1)headsUp++
 }
}

assert(coast>600,'only '+coast+' coast chunks found in the sweep - the instrument is wrong, not the game')
assert(withBirds>40,'only '+withBirds+' sampled coast chunks ever showed a pelican')
assert(withSeals>30,'only '+withSeals+' sampled coast chunks ever showed a seal')
assert(glides>200&&hauls>200&&swims>50,'too few animals to be measuring anything: '+glides+' gliding, '
 +hauls+' hauled out, '+swims+' swimming')
assert(perches>0,'not one pelican is ever on a post - the perch is dead code')
assert(spanOk>20,'only '+spanOk+' pelicans had a measurable wingspan')
assert(undulating>withBirds*.4,'the line is flat in all but '+undulating+' frames: every bird is reading '
 +'the same point of the swell, so it is a fence panel sliding over the sea rather than a line of birds')
assert(huddles>10,'only '+huddles+' frames had more than one seal hauled out together')
assert(headsUp>withHauls*.9,'only '+headsUp+' of the '+withHauls+' chunks with a seal ASHORE ever lift a '
 +'head: a seal that never moves is a rock, and a rock is what this is meant not to be. (Counted over the '
 +'chunks with a haul-out, not over all '+withSeals+' seal chunks - a swimming seal is a nose and a wake and '
 +'has no head box to lift.)')

// --- nothing where it does not belong -------------------------------------------------------------------
// Pacific Steps and Heron Summit are coast zones with no water in them at all, so they are the two that
// prove the predicate is about the sea rather than about the word "coast".
for(const z of ['Pacific Steps','Heron Summit','Downtown','Dune sea','Fields']){
 let looked=0
 for(let j=-60;j<=60&&looked<3;j++)for(let i=-45;i<=45&&looked<3;i++){
  w.stream(i*B,j*B,0); const c=w.at(i*B,j*B)
  if(!c||c.zone!==z)continue
  looked++
  for(let q=0;q<4;q++){
   const f=draw(c,mix(413,i,j),3+q*5.7)
   assert.equal(f.filter(k=>GLIDE(k)||PERCH(k)).length,0,'a pelican in '+z)
   assert.equal(f.filter(k=>HAUL(k)||SWIM(k)).length,0,'a seal in '+z)
  }
 }
}

// --- the same chunk at the same moment draws the same thing twice ------------------------------------------
{
 const [b,n]=chunksWithSeals[0]
 const a1=JSON.stringify(draw(b,n,9.25)), a2=JSON.stringify(draw(b,n,9.25))
 assert.equal(a1,a2,'drawing '+b.id+' twice at one moment gave two different frames')
}

// --- A CAR DRIVES OVER A HAULED-OUT SEAL AND IT GOES DOWN ---------------------------------------------------
// The one thing in this group a wheel can reach. knocked() pivots every box of the animal about its feet,
// so what is measured is the pose: the muzzle, which sits about half a metre up, must move sideways and
// drop. A painter that calls knocked() and then draws with s.box anyway passes every other check here.
//
// THREE THINGS IN THIS RIG WERE WRONG AND EACH ONE HID THE NEXT. Written down because every one of them
// made a working knock-down look broken, or - worse - made a broken rig look like a missing feature:
//
//  1. THE THREAT LIST WAS HAND-BUILT, as `[{a:rg.cars[0]}]`. prepare() builds a threat as
//     `{a, speed, x, y}` - the car, how fast it is going, and the unit vector it is going along - and
//     reactions.js struck() reads all four. Given only `a`, its `v.speed<KILL` guard compares undefined
//     with a number, which is false, so it does NOT skip the threat: it carries on and computes
//     `push = undefined * k` and `ux: undefined`. knocked() then drew every box of the seal at
//     x=NaN, y=NaN, z=NaN. The animal did not fall over and did not stay standing - IT LEFT THE WORLD,
//     and because the HAUL filter below found nothing, the loop hit `continue` and the file reported
//     "the knock-down is asserted nowhere". Pass prepare() its own list, which is what the game does.
//  2. THE HIT FRAME WAS DRAWN AT THE INSTANT OF THE HIT, AND ONLY ONCE. knocked() tilts over `age = g.t - k.at` and
//     reaches flat at 0.34 s, so at age 0 nothing has moved by construction - measured, 0.000 m - and
//     the assertion that the muzzle moves could never have passed. Half a second later it has moved
//     3.59 m. Same lesson as tools/faunanan.mjs, which also reads the pose half a second after.
//  3. THE WINDOW WAS 2.5 m WIDE, which is narrower than the throw. reactions.js pitches a struck animal
//     up to about five metres down the road, so a seal that topples correctly leaves the window and
//     reads as a seal that vanished. There is one colony in a chunk and the `l===1.30` body and
//     `l===.20` muzzle belong to no other animal here (a swimming seal's nose is 0.18), so the frame
//     itself is the window and no radius is needed.
//
// AND THE SHAPE OF THE FAILURE IS FIXED TOO: every way of not proving it now ASSERTS, in its own
// sentence. A `continue` past a seal that vanished is how a specific, nameable fault came back as the
// vaguest sentence this file can produce.
{
 const T=6.5, AFTER=.5           // when the car hits, and how long after it we read the pose
 const MZ=k=>k.c===MUZZLE&&k.l===.20
 let proved=0
 for(const [b,n] of chunksAshore){
  const before=draw(b,n,T).filter(HAUL)
  assert(before.length,'chunk '+b.id+' was sampled as having a seal ashore and has none at t='+T)
  const seal=before[0]
  // a car standing on the seal, and reactions.js asked about it the way streets.js asks
  const rs={focus:{x:seal.x,y:seal.y}}
  const rg={t:T,life:{},cars:[{x:seal.x,y:seal.y,vx:0,vy:20,a:0,p:{w:2.14,l:4.49},z:0,hp:100}],
   world:{clear:()=>true},emit(){}}
  prepare(rs,rg,rs.focus)
  assert(struck(rs,rg,seal.x,seal.y,'probe'),'the rig never even registers the car, so this proves nothing')
  assert(rs.threats.length,'prepare() built no threat out of the car, so nothing below is being hit by '
   +'anything and every measurement after this line is of an undisturbed seal')
  // THE HIT HAPPENS IN ITS OWN FRAME, AND THAT IS NOT A DETAIL. An animal is not entered in the struck
  // map by prepare() or by the car: it is entered by reactions.js struck() the first time the PAINTER
  // asks about it, keyed at whatever `g.t` that draw is at. So a single draw at T+AFTER stamps every
  // seal with at=T+AFTER, `age` comes out 0, tilt comes out 0 and the animal has not begun to fall -
  // measured, 0.000 m, which reads exactly like "it is hit and never moves". The car has to hit in one
  // frame and the pose be read in a later one, which is what happens in the game. (The probe strike
  // above does not do this for us: it keys 'probe', not the seals.)
  const rig={struck:rs.struck,hitNear:true,threats:rs.threats}
  draw(b,n,T,rig)                                   // the frame of the hit: this is what keys the seals
  const hit=draw(b,n,T+AFTER,rig)                   // and a later frame, where they are over
  // NOTHING COMES BACK NaN. This is the guard that would have named fault 1 above in one line instead
  // of a season of "asserted nowhere", and it costs one pass over the frame.
  for(const k of hit)for(const f of ['x','y','z','w','l','h'])
   assert(Number.isFinite(k[f]),'a box at '+b.id+' is drawn with '+f+'='+k[f]+' after the car hit. A NaN '
    +'box is drawn nowhere and is counted by nothing, so it reads as the animal not existing.')
  const now=hit.filter(HAUL)
  assert(now.length,'the seal at '+b.id+' vanished when it was hit rather than falling over: '+before.length
   +' bodies standing, none '+AFTER+' s later')
  const a=draw(b,n,T).filter(MZ), c=hit.filter(MZ)
  assert(a.length&&c.length,'the seal at '+b.id+' has '+a.length+' muzzles standing and '+c.length+' after '
   +'the hit, so the pose cannot be compared')
  const moved=Math.max(...c.map(k=>Math.min(...a.map(q=>Math.hypot(k.x-q.x,k.y-q.y)))))
  assert(moved>.1,'a car driving over the seal at '+b.id+' moved its muzzle '+moved.toFixed(3)
   +' m: it is named to knocked() but still drawn straight to s.box, so it is hit and never moves')
  proved++
  if(proved>=2)break
 }
 assert(proved>=1,'no hauled-out seal could be driven over in any sampled chunk, so the knock-down is '
  +'asserted nowhere - which is not the same as it working. chunksAshore held '+chunksAshore.length+' chunk(s).')
 console.log('       a car over a hauled-out seal rolls it, proved in '+proved+' chunk(s)')
}

console.log('coast fauna: '+coast+' coast chunks, '+withBirds+' with pelicans and '+withSeals+' with seals')
console.log('             '+glides+' gliding pelicans and '+swims+' swimming seals, every one of them over '
 +'water; '+hauls+' hauled out, every one ashore within 6 m of the sea; '+perches+' on a post')
console.log('             span measured on '+spanOk+', the line rippling in '+undulating+' frames, '
 +headsUp+' of the '+withHauls+' chunks with a seal ashore lifting a head ('+withSeals+' seal chunks in '
 +'all, the rest of them swimming), '+huddles+' frames with a colony')
console.log('             zones: '+[...zonesSeen].sort().join(', '))
