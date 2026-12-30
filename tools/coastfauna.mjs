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
let coast=0,glides=0,hauls=0,swims=0,perches=0,withBirds=0,withSeals=0
let undulating=0,spanOk=0,headsUp=0,huddles=0
const zonesSeen=new Set(), chunksWithBirds=[], chunksWithSeals=[]
for(let j=-60;j<=60;j++)for(let i=-45;i<=45;i++){
 w.stream(i*B,j*B,0); const b=w.at(i*B,j*B)
 if(!b||!COAST.includes(b.zone))continue
 coast++
 if(coast%3)continue                                   // every third coast chunk: the sweep is big enough
 const n=mix(413,i,j)
 let sawB=false,sawS=false
 for(let q=0;q<6;q++){
  const t=2.5+q*4.13
  const f=draw(b,n,t)
  const fly=f.filter(GLIDE), sit=f.filter(PERCH), out=f.filter(HAUL), sw=f.filter(SWIM)
  glides+=fly.length; perches+=sit.length; hauls+=out.length; swims+=sw.length
  if(fly.length||sit.length){sawB=true;zonesSeen.add(b.zone)}
  if(out.length||sw.length){sawS=true;zonesSeen.add(b.zone)}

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
   const lead=fly[0]
   const mine=wings.filter(k=>Math.abs(k.y-lead.y)<.6)
   if(mine.length>=2){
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
 // 6. THE HEAD GOES UP AND DOWN. Read over a long enough stretch of clock to catch the lift, and on the
 //    muzzle, which is the box the lift moves furthest.
 if(sawS){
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
assert(headsUp>withSeals*.5,'only '+headsUp+' of '+withSeals+' seal chunks ever lift a head: a seal that '
 +'never moves is a rock, and a rock is what this is meant not to be')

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
{
 let proved=0
 for(const [b,n] of chunksWithSeals){
  const before=draw(b,n,6.5).filter(HAUL)
  if(!before.length)continue
  const seal=before[0]
  // a car standing on the seal, and reactions.js asked about it the way streets.js asks
  const rs={focus:{x:seal.x,y:seal.y}}
  const rg={t:6.5,life:{},cars:[{x:seal.x,y:seal.y,vx:0,vy:20,a:0,p:{w:2.14,l:4.49},z:0,hp:100}],
   world:{clear:()=>true},emit(){}}
  prepare(rs,rg,rs.focus)
  assert(struck(rs,rg,seal.x,seal.y,'probe'),'the rig never even registers the car, so this proves nothing')
  const hit=draw(b,n,6.5,{struck:rs.struck,hitNear:true,threats:[{a:rg.cars[0]}]})
  const mine=k=>Math.abs(k.x-seal.x)<2.5&&Math.abs(k.y-seal.y)<2.5
  const was=before.filter(mine), now=hit.filter(HAUL).filter(mine)
  const mz=f=>f.filter(k=>k.c===MUZZLE&&k.l===.20&&mine(k))
  const a=mz(draw(b,n,6.5)), c=mz(hit)
  if(!a.length||!c.length)continue
  const moved=Math.max(...c.map(k=>Math.min(...a.map(q=>Math.hypot(k.x-q.x,k.y-q.y)))))
  assert(was.length&&now.length,'the seal vanished when it was hit rather than falling over')
  assert(moved>.1,'a car driving over the seal at '+b.id+' moved its muzzle '+moved.toFixed(3)
   +' m: it is named to knocked() but still drawn straight to s.box, so it is hit and never moves')
  proved++
  if(proved>=2)break
 }
 assert(proved>=1,'no hauled-out seal could be driven over in any sampled chunk, so the knock-down is '
  +'asserted nowhere - which is not the same as it working')
 console.log('       a car over a hauled-out seal rolls it, proved in '+proved+' chunk(s)')
}

console.log('coast fauna: '+coast+' coast chunks, '+withBirds+' with pelicans and '+withSeals+' with seals')
console.log('             '+glides+' gliding pelicans and '+swims+' swimming seals, every one of them over '
 +'water; '+hauls+' hauled out, every one ashore within 6 m of the sea; '+perches+' on a post')
console.log('             span measured on '+spanOk+', the line rippling in '+undulating+' frames, '
 +headsUp+' of '+withSeals+' seal chunks lifting a head, '+huddles+' frames with a colony')
console.log('             zones: '+[...zonesSeen].sort().join(', '))
