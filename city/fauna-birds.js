// TEN WILD BIRDS. (city/fauna.js is the shape of a fauna file; city/fauna-herds.js is the worked
// example; city/fauna-sky.js is the closest neighbour and the one whose clock argument this file
// copies on purpose.)
//
// WHY BIRDS ARE THE HARDEST THING IN THIS FOLDER, AND WHAT THAT CHANGED.
//
// Every other animal here is read by its body. A camel is a hump, a moose is a rack, a seal is a
// dark slug on a rock - you can see the shape from the road because the shape is a metre or two
// across. A bird is not. A swallow is 13 cm long and you pass it at 40 m/s: it is a few pixels, and
// a few pixels of brown is nothing at all. So this file is NOT ten little bodies. Every one of the
// ten was chosen because it has a SHAPE or a BEHAVIOUR you recognise before you can resolve the
// animal, and the boxes are spent on that and on nothing else:
//
//   skein        A V. Thirteen geese in two arms twenty-six metres up, and the V is the single most
//                recognisable thing any bird does. You do not see a goose; you see the formation,
//                and you knew what it was before you looked.
//   starlings    A MASS. A murmuration is not birds at all at any distance - it is one dark cloud
//                that pulses, leans and turns, and the thing you read is the DENSITY changing.
//                Nothing else in this world moves like a single object made of a hundred pieces.
//   swallows     SPEED, LOW DOWN. Not a shape: a set of fast scythes cutting across a field at
//                head height, banking hard. You read the velocity, against a static field.
//   stork        A NEST ON A ROOF. You read the nest first - a two-and-a-half-metre raft of sticks on
//                somebody's ridge tiles, which is a thing no roof in this game has otherwise - and
//                the tall white bird standing in it second. Context, not silhouette.
//   woodpecker   VERTICAL. It is the only bird in the game that is not horizontal: a bird standing
//                UP the side of a trunk, braced on its tail, is a pose with no competition. And
//                when you come close it sidles round the far side of the trunk and vanishes, which
//                is both what they really do and the motion you actually notice.
//   barnOwl      WHITE, AT DUSK, LOW. A pale bird quartering a dark field at walking pace is the
//                highest-contrast thing in this world after dark, and the slow deep wingbeat is
//                nothing like the flock birds above. By day it is a white blob on a fence post.
//   pheasant     A TAIL LONGER THAN THE BIRD, and then a vertical rocket. The take-off is almost
//                straight up - no other bird here leaves like that - and it is triggered by you.
//   magpies      HALF BLACK AND HALF WHITE, IN TWOS, HOPPING. The pied blocking reads as a bird at
//                four times the distance a brown one does, the pair says it is not a crow, and the
//                two-footed bound is a gait nothing else in the game has.
//   kingfisher   A COLOUR THAT IS IN NOTHING ELSE. 0x1397d4 appears nowhere in city/ or tools/ but
//                here. A bird you cannot resolve is still an electric blue spark on a stick over
//                brown water - and then it drops vertically into it and throws a splash.
//   goldenEagle  SIZE. 2.6 m across the mantled wings, hunched on a rock, in a world where the
//                player is 1.7 m tall. It is the biggest perched living thing in the game.
//
// WHAT WAS NOT BUILT, AND WHY - both of these were on the brief and both would have been a second
// copy of something already in the world:
//   * A BUZZARD CIRCLING is the vulture. city/fauna-volcanic.js already has a big raptor turning
//     in a thermal with its wings in a dihedral V, and at the distance you see a soaring bird the
//     two are the same animal. The golden eagle is here instead and is deliberately the OPPOSITE
//     read: it is PERCHED almost all the time, and when it goes it goes in a straight flat glide
//     away from the crag rather than round and round above it.
//   * A HOVERING KESTREL IS ALREADY IN THE GAME, and this is the one worth shouting about because
//     nothing in city/fauna-*.js mentions it. `life()` in city/frontier.js puts two hovering
//     kestrels over Kestrel Canyon - they hold station, fan the tail, beat fast and slip to a new
//     spot every 11 s - and tools/kestrel.mjs holds them there. It is outside the fauna chain
//     entirely, so a grep of the fauna files finds nothing. An eleventh bird holding station in
//     the air would have been that bird again.
//
// THE RESIDUES THIS FILE TAKES. A hash residue is a shared resource: the chain asks the files in
// order and this one is LAST, so any chunk an earlier file claims is a chunk nothing here can ever
// draw in - silently, with no error and nothing wrong in the diff. Two agents picked n%5===3 in the
// desert once and the second animal drew in none of the 2,809 chunks swept. So, written down:
//
//   n%10===1  skein        over open water and open ground (nobody else uses modulus 10; the
//                          FRESH zones' heron is n%5===0, the swan n%5===3, the kingfisher below
//                          n%5===4, so residue 1 of 5 was free and this is half of it)
//   n%7===5   goldenEagle  (n%7===3 is the vulture in fauna-volcanic.js AND the fox in
//                          fauna-woods.js; 5 is free everywhere)
//   n%4===0   stork        in the three settlement zones. Residue 1 there is the deer and the
//                          cattle, residue 2 the geese (fauna-farmyard.js), residue 3 the crows
//                          (fauna-sky.js, which has 'Village'). Residue 0 is the only one left, and
//                          the jackrabbit's n%4===0 (fauna-outpost.js) is candy country with
//                          'Gingerbread town' explicitly excluded, so it does not reach here.
//   n%5===2   woodpecker   in the woods. The caravan owns n%5===2 but only on SANDY zones, none of
//                          which is a wood; the bats own n%5===1 and the boar n%5===3.
//   n%5===4   kingfisher   on fresh water. The jackrabbit owns n%5===4 but only on DRY zones, and
//                          DRY excludes the Oasis, which is the one desert zone with water in it.
//   n%8===2   barnOwl      \
//   n%8===4   starlings     | the four residues of 8 that are not n%4===1 (every herd) and not
//   n%8===0   swallows      | n%4===3 (the goats in the medieval zones, the crows in the rest).
//   n%8===6   pheasant     /  Mutually exclusive by construction, so none of the four can shadow
//                          another however the zone lists are widened later. fauna-snow.js's moose
//                          is also n%8===6 - on SNOWS only, which no list here touches.
//   n%4===3   magpies      on 'The Heights' and 'Airport' ONLY, and that is why residue 3 is safe
//                          here when it is taken everywhere else: the goats are medieval, the crows
//                          are farmland and villages, the wolves are snow. Nothing claims either of
//                          these two zones at all - measured, 189 of 189 chunks of them came back
//                          unclaimed by the whole chain.
//
// AND THE DEER ARE A FALLBACK. `herd` in fauna-herds.js takes n%4===1 on ANY rural chunk that is
// not over a road overlay and not somebody else's biome, and that file is first in the chain. Every
// residue above avoids n%4===1 outright except n%10===1 and n%7===5, which cross it; both of those
// are mostly over water, a road overlay or an airfield, where the deer never get a look in anyway.
//
// WHAT CAN BE RUN OVER. Four of the ten stand where a wheel can reach them - the pheasant and the
// hen in the stubble, the magpie pair on the grass, the owl on its fence post and the kingfisher on
// its stake at the water's edge - and every box of all four is drawn through knocked(), so a car
// that hits one rolls it. The other six CANNOT BE HIT BY A CAR and each one says why here rather
// than leaving it to be worked out: the skein is 26 m up and the starlings 18 to 30 m up, which is
// four to eight times the height of the tallest thing you can drive; the swallows' lowest box is
// 1.85 m off the ground and the whole flight flares to 6.24 m the moment a car is within 80 m, both
// measured over a clock sweep of every swallow chunk in seed 413, so they are over the roof before
// it arrives; the stork is standing on a rooftop nest 6 to 13 m up; the woodpecker is clinging to a
// tree trunk, which is a blocking item a car cannot drive into, and it goes round the back of it
// when one comes; and the eagle leaves its crag when a car gets near - it is given the startle the
// perched pelican has in city/fauna-coast.js, not a topple, because a bird that is already in the
// air by the time you arrive is the honest answer rather than a knock-down that could never fire.
//
// THE CLOCK, AND THE TRAP fauna-sky.js PAID FOR. tools/faunasplit.mjs builds the world with
// `const g={t:7.3,seed:413,night:0,...}` and NO HOUR IN IT AT ALL, so anything time-gated has to be
// visible at one o'clock in the afternoon or the check sweeps 2,809 chunks and never sees it. Two
// of these answer to the hour - the barn owl and the starlings - and NEITHER IS GATED OFF:
//   * the owl is in the world at EVERY hour. By day it is sitting tight on its post with its head
//     down, which is what a barn owl actually does; after dark it is up, turning its head, and
//     quartering the field. The post and the bird are drawn whatever the clock says.
//   * the starling cloud is in the air at every hour too. It is a loose, smaller, higher flock by
//     day and a tight low roiling mass at dusk, which is the real difference between a feeding
//     flock and a roost flight - not present and absent.
// So both claims draw in a one-o'clock sweep. Measured, and the numbers are in the report: nothing
// in this file disappears at any hour, and no claim here depends on `g.hour` being set.
//
// NO Math.random ANYWHERE. Everything is a function of `n` and `g.t`, so a chunk that streams out
// and back in has the same birds doing the same thing - which is the rule the whole folder is built
// on and the reason none of this flickers.
import {MEDS,WINDS,CANDIES} from './world.js'

const clamp=v=>v<0?0:v>1?1:v
const md=(v,m)=>(v%m+m)%m
// HOW LONG A FLUSHED PHEASANT TAKES TO GET CLEAR, and how long the road has to be quiet before it is
// back in the stubble. 1.4 s is what a cock pheasant really takes to go from standing to above head
// height, and it is also the number that decides whether a car can catch one - see drawPheasant().
const FLUSH=1.4, SETTLE=6
// HOW HIGH A CAR REACHES. reactions.js struck() tests the car's FOOTPRINT and nothing whatever about
// height, so every bird in this file that leaves the ground has to decide for itself when it is out
// of the way - ask knocked() while a flushed bird is six metres up and a car passing underneath
// would flatten it in mid-air. 1.5 m is the roof of a van, which is the tallest part of most of what
// you can drive here; the tanker is a little over 3 m and is the exception that nothing can help.
const ROOF=1.5

// ---------------------------------------------------------------- the colours
//
// EVERY HEX BELOW IS NEW. The water, duck, dolphin, sailboat, horse, kestrel and coast checks each
// read boxes out of one frame of one chunk and key on colour, so a shared hex files a starling as
// part of a dolphin's pod. Swept: none of these 34 appears anywhere else in city/ or tools/.
const GOOSE=0x5b5346, GOOSEPALE=0xd2cbbd, GOOSEDARK=0x332f29        // skein
const MURMUR=0x241e2b                                               // starlings - one colour, on purpose
const SWALLOW=0x1e2f52, SWALLOWRED=0xa33a2c, SWALLOWPALE=0xe3d9c2   // swallows
const COPPER=0xa6522a, COCKHEAD=0x184a3a, RING=0xf0ece1             // pheasant, the cock
const WATTLE=0xc02a24, PTAIL=0x8a6a33, HENBUFF=0x9c7f58             // and the hen
const PIE=0x16181f, PIEWHITE=0xf2f2ee, PIEGLOSS=0x1d3a4a            // magpies
// NEST IS PALE, AND IT HAS TO BE. Built at 0x6a5a44 - the brown a heap of sticks really is - the
// nest was photographed on a Village tudor and could not be seen at all: the roof is brown too, and
// a brown raft on a brown roof is a patch of roof. These are weathered sticks, bleached by a summer
// of sitting on a chimney, and they read against tile, thatch, slate and gingerbread alike.
const STORKWHITE=0xf4f1e6, STORKBLACK=0x201d22, STORKRED=0xd4442a, NEST=0x9a8e74
const PECKBLACK=0x1b1c20, PECKWHITE=0xeeeae0, PECKRED=0xcc2a22      // woodpecker
const OWLFACE=0xf6f2e8, OWLBACK=0xc79a52, OWLSPECK=0x7d6a4e         // barn owl
const FISHER=0x1397d4, FISHERRUST=0xc2652c, FISHERWHITE=0xf0f4f2    // kingfisher
const SPLASH=0xc6e7f6, STAKE=0x6b5b4a
const EAGLE=0x4a3a2a, EAGLEGOLD=0xc09a4e, EAGLEBILL=0xe0c054, CRAG=0x7a736a

// ---------------------------------------------------------------- where each one is
//
// Written against the zone families in world.js wherever there is one, so a zone added to a biome
// arrives here on its own instead of being forgotten (fauna-farmyard.js's lesson).

// OPEN FARMLAND, and nothing else. The four zones that are actually a crop or a pasture you can see
// across: 'Fields' and 'Orchards' from the old country, 'Tulip fields' and 'Polder farm' from the
// windmill country. Left out, and why:
//   'Village', 'Canal town'   settlements. The stork has those, and three flock birds over a street
//                             is a street with birds in it rather than a field with birds over it
//   'Windmills'               the cattle's pasture (fauna-herds.js, n%4===1) and only 9 chunks
//   'Castle', 'Oak wood'      the goats and the woodpecker; a murmuration needs a horizon
//   'River', 'Grand canal'    water, which is the skein's and the kingfisher's
const FARM=['Fields','Orchards','Tulip fields','Polder farm']
const farmland=b=>b.rural&&FARM.includes(b.zone)&&!b.valley&&!b.mil&&!b.hw&&!b.hw2&&!b.bw&&!b.lake&&!b.trail
// b.over is NOT excluded for the flock birds and that is deliberate: they are in the air, and the
// road overlay is on the ground. It IS excluded for the pheasant, which walks.
const starlingsHere=(b,n)=>farmland(b)&&n%8===4
const swallowsHere=(b,n)=>farmland(b)&&n%8===0
const pheasantHere=(b,n)=>(farmland(b)||(b.rural&&b.zone==='Oak wood'&&!b.mil&&!b.hw&&!b.hw2&&!b.bw&&!b.lake&&!b.trail))
 &&!b.over&&n%8===6

// OPEN SKY WITH A REASON TO BE CROSSING IT. Geese move between water and stubble, so the skein goes
// over the big flat open things: the lakes, the sound, the frozen lake, the airfield, the dry lake
// bed and the two north-coast water zones. Left out: every forest and every town, because a V you
// only ever see over trees is a V you see through trees.
const SKY=['Lake','The Sound','Frozen lake','Airport','Dry lake','Glasswater Falls',
 'Moss Landing','Pacific Steps']
const skeinHere=(b,n)=>SKY.includes(b.zone)&&!b.mil&&n%10===1

// SETTLEMENTS WITH A STEEP ROOF ON THEM. Canal town has 168 stepped-gable fronts across 21 chunks in
// the swept window (8 a chunk), the Village has half-timbered tudors and the Gingerbread town has
// its icing-trimmed houses. Written as the families less what they leave out, like fauna-farmyard.js:
// WINDS once the dry and watery halves are gone, MEDS once the castle, the fields and the wood are,
// plus the one candy town. 'Tea village' is in by name because the bamboo country has a settlement
// too and a stork on a tea house is exactly right - it draws nothing in this window because there is
// no bamboo near the origin, which tools/faunasplit.mjs is content with as long as the CLAIM draws.
const ROOFS=z=>(WINDS.includes(z)&&(z==='Canal town'||z==='Polder farm'))
 ||(MEDS.includes(z)&&z==='Village')||(CANDIES.includes(z)&&z==='Gingerbread town')||z==='Tea village'
const storkHere=(b,n)=>ROOFS(b.zone)&&!b.mil&&!b.hw&&!b.hw2&&n%4===0

// WOODS WITH TRUNKS IN THEM. Every zone here is one the world really plants standing timber in -
// oaks, pines or dead snags - and the painter looks the trunk up in b.items rather than assuming
// one, so a chunk with no tree is handed back to the rest of the chain instead of getting a bird
// clinging to thin air.
//   b.over is NOT excluded: Cathedral Woods, Fernwood and Cedar Pass are 100% `over` chunks in this
//   world, so a predicate that excluded it would delete three of the eight zones outright. The bird
//   is on a tree the world placed, and the world does not plant trees on its own roads.
const WOODS=['Oak wood','Pine forest','Cathedral Woods','Redwood Hollow','Fernwood','Cedar Pass',
 'Lupine Valley','Amber Falls']
const woodpeckerHere=(b,n)=>WOODS.includes(b.zone)&&!b.mil&&!b.hw&&!b.hw2&&!b.lake&&n%5===2

// A POST TO SIT ON, AT THE EDGE OF SOMETHING OPEN. Farmland and the rough wooded ground above the
// city - the two places that have both fence posts and voles. 'The Heights' and 'Pine forest' are in
// because city/wildlife.js ALREADY HOOTS AN OWL THERE after dark (its `homes` table gives 'owl' to
// the Pine forest and the Canyon): this is the first time the thing making that noise is in the
// world to be looked at, in the zone the noise already comes from.
const POSTED=['Fields','Orchards','Oak wood','Pine forest','The Heights']
const owlHere=(b,n)=>b.rural&&POSTED.includes(b.zone)&&!b.mil&&!b.hw&&!b.hw2&&!b.bw&&!b.lake&&!b.trail&&n%8===2

// FRESH WATER WITH A BANK. The same list city/fauna-water.js uses, for the same reason - these are
// the freshwater zones, and the salt ones belong to the coast and the dolphins. The painter asks
// g.world.surface() where the water actually is; the zone name decides nothing.
const FRESH=['Lake','Alder Lake','Grand canal','Glasswater Falls','Amber Falls','River',
 'Chocolate river','Oasis']
const kingfisherHere=(b,n)=>FRESH.includes(b.zone)&&!b.mil&&!b.hw&&!b.hw2&&!b.trail&&n%5===4

// HIGH ROCK. Mountains, passes, gorges and the cliff tops over the sea - the places with something
// to perch above and something to look down over. 'Canyon' is in for the red mesas, 'Pacific Steps'
// and 'Heron Summit' because they are the ridges ABOVE the coast (fauna-coast.js leaves them out for
// having no water in them at all, which is exactly what makes them right for a bird that wants none).
const CRAGS=['Mountain','Snowcap Divide','Copper Gorge','Canyon','Heron Summit','Pacific Steps',
 'Cypress Cliffs','Cedar Pass']
const eagleHere=(b,n)=>CRAGS.includes(b.zone)&&!b.mil&&!b.hw&&!b.hw2&&n%7===5

// HOW STARTLED A PERCHED BIRD IS BY WHOEVER IS DRIVING AT IT, 0 to 1. The same shape as the perched
// pelican in fauna-coast.js and the birds off the trees in happenings.js, and for the same reason: a
// drawn feature has nowhere to remember that it was startled, so the alarm IS the distance. A
// harness that drives the chain with no player gets 0 and a bird that sits there, which is right.
function startle(g,a,v,reach){
 const me=g.p||(g.players&&g.players[0])
 if(!me||typeof me.x!=='number')return 0
 const d=Math.hypot(me.x-a,me.y-v)
 return d>reach?0:clamp((reach-d)/(reach*.7))
}
// THE NEAREST MOVING CAR to a point, for the birds that flee along a bearing rather than straight up.
// s.threats is what city/reactions.js fills with every car near the player doing more than 6 m/s, so
// a parked car never flushes anything.
function threat(s,a,v){
 let nd=1e9,nx=0,ny=0
 for(const q of s.threats||[]){
  const dd=Math.hypot(q.a.x-a,q.a.y-v)
  if(dd<nd){nd=dd;nx=q.a.x;ny=q.a.y}
 }
 return nd<1e8?{d:nd,x:nx,y:ny}:null
}
// WHICH WAY A BOX POINTS. s.box's eighth argument is a yaw (city/streets.js box()): the box's l axis
// is its local +Z, rotation.y=a sends that to world (sin a, -cos a), so for a heading (ux,uy) the
// yaw is atan2(ux,-uy) - and the w axis then lands across the flight path, which is where a wingspan
// belongs. Derived in full at the top of fauna-sky.js; this is the one line of it.
const yawOf=(ux,uy)=>Math.atan2(ux,-uy)

// THE TALLEST ROOF IN THIS CHUNK, or null. General rather than a list of house types: anything the
// world placed that is at least 3 m across and between 5 and 14 m tall is a building with a roof a
// stork can nest on, whatever the biome calls it. A list of type names would have been a rule for
// one zone (`no-hard-coding`), and would have missed the next town somebody builds.
function roofIn(b){
 let best=null
 for(const o of b.items||[]){
  if(o.gone||!o.block)continue
  const w=o.w||0,l=o.l||0,h=o.h||0
  if(w<3||l<3||h<5||h>14)continue
  if(!best||h>best.h)best=o
 }
 return best
}
// A TRUNK IN THIS CHUNK, or null. Same idea from the other end: tall and THIN - at least 3.4 m of it
// and under 1.2 m across - which is a tree whatever the zone plants. The hash picks one of them, so
// it is the same tree every time the chunk streams back in.
function trunkIn(b,n){
 const t=[]
 for(const o of b.items||[]){
  if(o.gone)continue
  const w=o.w||0,l=o.l||0,h=o.h||0
  if(h<3.4||w>1.2||l>1.2||w<=0)continue
  t.push(o)
 }
 return t.length?t[n%t.length]:null
}
// A POST IN THIS CHUNK, or null. Short, thin and standing: between 0.8 and 2.2 m, under 0.8 m across.
// That is a marker post, a field fence post, a bollard or a pole-top in any zone in the game.
function postIn(b,n){
 const p=[]
 for(const o of b.items||[]){
  if(o.gone)continue
  const w=o.w||0,l=o.l||0,h=o.h||0
  if(h<.8||h>2.2||w>.8||l>.8||w<=0)continue
  p.push(o)
 }
 return p.length?p[n%p.length]:null
}
// A BOULDER IN THIS CHUNK, or null - the eagle's perch when the world has already put a rock there.
// When it has not, the painter builds its own outcrop, the way fauna-sky.js's bat colony builds its
// own snag: a bird whose perch only exists in some chunks is a claim that draws nothing in the rest.
function rockIn(b,n){
 const r=[]
 for(const o of b.items||[]){
  if(o.gone)continue
  const w=o.w||0,h=o.h||0
  if(h<1.2||h>4||w<1.6)continue
  r.push(o)
 }
 return r.length?r[n%r.length]:null
}
// WHERE THE WATER'S EDGE IS, asked rather than assumed - the kingfisher's whole place. Lifted in
// shape from fauna-water.js's heronAt() because that file already paid for the lesson: a lake chunk
// is 48 m square and up to half of it is beach, dock and car park, the canal is an 18 m channel down
// the middle, and the oasis is a pond of radius 11 in the middle of one desert chunk in nine. So ten
// candidates off the chunk hash, and from each one that is water it MARCHES OUT to find the bank
// instead of asking whether the bank happens to be exactly a stride away. Cached on the chunk, which
// is not state in the sense the no-Math.random rule is about: the search is a pure function of the
// chunk and its hash, so it finds the same stick every time the chunk streams in. `false` is cached
// too - a lake chunk that is all water has no bank in it and never will.
const PROBE=[[1,0],[-1,0],[0,1],[0,-1]]
function perchAt(g,b,n){
 if(b.kfAt!==undefined)return b.kfAt
 b.kfAt=false
 if(!g.world)return b.kfAt
 for(let k=0;k<10;k++){
  const a=b.x+4+((n*17+k*31)%40), v=b.y+4+((n*23+k*19)%40)
  if(g.world.surface(a,v)!=='water')continue
  for(const [dx,dy] of PROBE){
   for(let m=1;m<=6;m++){
    if(g.world.surface(a+dx*m*.6,v+dy*m*.6)==='water')continue
    // the bank is at step m, so the last water is step m-1. The stake is driven in on the bank and
    // leans OUT over the water, and the bird sits on the end of it looking down - which is the one
    // place a kingfisher ever is.
    const back=m-1
    b.kfAt={wx:a+dx*back*.6, wy:v+dy*back*.6, bx:a+dx*m*.6, by:v+dy*m*.6, dx, dy}
    return b.kfAt
   }
  }
 }
 return b.kfAt
}

// MAGPIES: the hillside above the city, and the airfield grass. Both are places a magpie really is -
// rough mown ground beside things people have built - and both are places NOTHING ELSE IN THE CHAIN
// GOES: measured over seed 413, all 114 chunks of 'The Heights' and all 75 of 'Airport' came back
// unclaimed by every other fauna file (the deer claim 21 of the Heights' and draw in 4). That is why
// n%4===3 is safe here while it is the goats' in the medieval zones and the crows' in the farmland:
// neither of those two files names either of these two zones.
const MAGPIE=['The Heights','Airport']
function magpiesHere(b,n){return MAGPIE.includes(b.zone)&&!b.mil&&!b.hw&&!b.hw2&&!b.lake&&n%4===3}

// THE LADDER, in one list. Tried in order, and a painter that cannot find its PLACE returns false so
// the next one gets a look at the chunk instead of the chunk being killed for everybody - which is
// what happens when a painter claims and draws nothing (city/fauna.js). Four of these need something
// the world really placed (a roof, a trunk, a post, a bank) and will hand the chunk back.
//
// THE ORDER IS LOAD-BEARING in exactly two places and nowhere else, because the residues above are
// otherwise disjoint: 'Oak wood' is in both WOODS (n%5===2) and POSTED/pheasant (n%8===2, n%8===6),
// and 'Cedar Pass' is in both WOODS and CRAGS (n%7===5). A chunk can satisfy two of those at once -
// n=42 is 2 mod 5 and 2 mod 8 - so the rarer bird is put first and the commoner one keeps the rest.
const KINDS=[
 ['goldenEagle',eagleHere,drawEagle],
 ['skein',skeinHere,drawSkein],
 ['stork',storkHere,drawStork],
 ['woodpecker',woodpeckerHere,drawWoodpecker],
 ['kingfisher',kingfisherHere,drawKingfisher],
 ['barnOwl',owlHere,drawOwl],
 ['magpies',magpiesHere,drawMagpies],
 ['starlings',starlingsHere,drawStarlings],
 ['swallows',swallowsHere,drawSwallows],
 ['pheasant',pheasantHere,drawPheasant]]

// CLAIMS: skein starlings swallows stork woodpecker barnOwl pheasant magpies kingfisher goldenEagle
// WHICH OF THESE A CAR CANNOT REACH, AND WHY - read by tools/faunanan.mjs, which then
// CHECKS each line: if a car can reach a declared animal after all, the declaration fails.
// So this is an opt-out, not a suppression list. A dead knocked() call hid in the crows for
// weeks precisely because nothing ever tested the claim that an animal was out of reach.
// UNREACHABLE: skein - the V flies at 26 m
// UNREACHABLE: starlings - the cloud is never below 12.2 m
// UNREACHABLE: swallows - they flare to 6.24 m inside 80 m, and their lowest box is 1.85 m
// UNREACHABLE: stork - the nest is a raft of sticks on a roof ridge, 7 to 10 m up
// UNREACHABLE: woodpecker - braced on a trunk, which is itself a blocking item, and it sidles round the back as you come
// UNREACHABLE: goldenEagle - it leaves at 50 m, the perched pelican s rule
//
// Returns the NAME of what it drew, or false - see city/fauna.js. A boolean cannot tell
// tools/faunasplit.mjs whether a claim ever actually put a box anywhere, and a check that settles
// for "something in this chunk moved" passes on a dead painter, because flags and level crossings
// move too.
export function birdsFauna(c){
 for(const [name,where,paint] of KINDS){
  if(!where(c.b,c.n))continue
  if(paint(c))return name
 }
 return false
}

// ---------------------------------------------------------------- 1. the skein
//
// THIRTEEN GEESE IN A V, 26 m up, crossing the chunk. The V is the whole of it: at this height a
// goose is two pixels and the formation is forty metres across, so what you read is a shape in the
// sky with a leader at the point of it. The two arms are deliberately UNEQUAL (seven and six) and
// the leader sits a little ahead of both, because a perfectly symmetrical V reads as a graphic.
//
// THE BEAT TRAVELS DOWN THE LINE. Each bird's wings lag the one in front of it by a fifth of a
// second, so the whole formation ripples from the point outwards - that travelling wave is the
// second thing you notice after the shape and it costs nothing but a term in the phase.
//
// CANNOT BE HIT BY A CAR: 26 m up, which is eight times the tanker - the tallest thing you can drive
// in this game, at a bit over 3 m. A knock-down for this would be code that could never run.
function drawSkein({s,g,b,n,G,t,x,y}){
 const lots=!s.sky?.reduce
 // the heading, off the chunk hash, so a skein does not cross every chunk the same way. Normalised,
 // because the yaw and every offset below are measured along it.
 const ang=(n%16)/16*6.2832
 const ux=Math.sin(ang), uy=Math.cos(ang)
 // WHERE IT IS ALONG ITS OWN PATH, and the length of the run is not a free choice. A chunk is 48 m
 // square and it is only ASKED to paint while it is streamed, so a skein that wanders far from its
 // own chunk is drawn over somewhere else entirely - written at 320 m the formation spent most of
 // its time up to 160 m away, and a skein claimed by a chunk of Pacific Steps was photographed over
 // a city street two zones inland. 140 m keeps it within about 70 m of the chunk that owns it,
 // which is inside the streamed radius the whole time and still a nine-second crossing at 15 m/s.
 const run=md(t*15+n*37,140)-70
 const cx=x+ux*run, cy=y+24+uy*run
 const gh=G(g.seed,x,y)
 const birds=lots?13:7
 for(let i=0;i<birds;i++){
  // the point of the V is bird 0; after that they alternate left arm, right arm, each one further
  // back and further out. `rank` is how far down an arm it is.
  const arm=i===0?0:(i%2?1:-1), rank=i===0?0:Math.ceil(i/2)
  const back=rank*3.4, side=arm*rank*2.6
  const a=cx-ux*back-uy*side, v=cy-uy*back+ux*side
  // the formation flexes - the arms breathe in and out a little, which is what stops it being a
  // stencil dragged across the sky
  const flex=Math.sin(t*.6+rank*.8)*.5*rank*arm
  const a2=a-uy*flex, v2=v+ux*flex
  // 26 m, AND THE NUMBER CAME OUT OF LOOKING AT IT RATHER THAN OUT OF ORNITHOLOGY. Real geese cross
  // at ten times this. Written at 55 m the skein was invisible: `face()` pins the camera pitch at
  // -.08 rad, so the top of the frame is about 18 degrees up, and a bird 55 m up only comes into
  // frame from 169 m away - which is past FOG_FAR (165 m, third.js), so it was a grey smudge in the
  // haze at the one distance you could have seen it at. At 26 m it enters the frame from 80 m, which
  // is inside the fog and is the distance a 40 m V actually reads at. It is still eight times the
  // height of the tallest thing you can drive, which is the only other number that matters here.
  const z=gh+26+Math.sin(t*.31+n%11)*2.2+rank*.35
  const yaw=yawOf(ux,uy)
  // the beat, lagging one bird behind the next - about two and a half a second, which is a goose
  const beat=Math.sin(t*5.1-rank*.42)*.5
  s.box(a2,v2,z,.26,.9,.24,GOOSE,yaw)                      // the body, long and level
  s.box(a2+ux*.62,v2+uy*.62,z+.02,.2,.42,.18,GOOSEDARK,yaw) // the black neck stretched out in front
  for(const d of [-1,1]){
   s.box(a2-uy*d*.5,v2+ux*d*.5,z+beat*.5,.84,.3,.07,GOOSE,yaw)     // inner wing
   s.box(a2-uy*d*1.0,v2+ux*d*1.0,z+beat,.86,.24,.06,GOOSEPALE,yaw) // outer wing, paler underneath
  }
 }
 return true
}

// ---------------------------------------------------------------- 2. the starlings
//
// A MURMURATION, WHICH IS ONE OBJECT MADE OF A HUNDRED PIECES. Nothing else in this game is drawn
// this way on purpose: every box is identical, one colour, and small enough that at any distance
// they stop being birds and become a density. What you read is the cloud LEANING and PULSING, and
// the whole design is in those two words.
//
// HOW THE PULSE IS MADE, and why it is not noise. Each bird keeps a fixed place on a sphere (worked
// out from its index with a cheap spiral, so it is a function of i and nothing else) and the cloud
// scales that place in and out. When the scale drops the birds crowd together and the cloud goes
// DARK and small; when it rises they spread and it goes thin. That is exactly what a murmuration
// looks like from a road and it costs one multiply a bird.
//
// AND IT ANSWERS TO THE HOUR WITHOUT EVER BEING ABSENT. At dusk it is a tight, low, fast mass going
// to roost; in the middle of the day it is a looser, higher, slower feeding flock. The cloud is in
// the air at every hour, which is what makes this claim visible to a check that builds the world at
// one o'clock (tools/faunasplit.mjs sets no hour at all) - see the essay at the top of this file.
//
// CANNOT BE HIT BY A CAR: the cloud centre is 18 to 30 m up depending on the hour and the cloud is
// 11 m across at its widest, so the lowest box in the whole murmuration over seed 413 is 12.2 m off
// the ground - four times the height of the tanker, which is the tallest thing you can drive.
function drawStarlings({s,g,b,n,G,t,x,y}){
 const hour=g.hour??((g.night||0)>=.5?23:13)
 // how much of a roost flight this is, 0 by day and 1 at dusk. The numbers are city/sky.js's own -
 // its `night` starts at 19.2 - so the mass tightens as the light goes.
 const roost=hour>=17.2?clamp((hour-17.2)/2.4):hour<6.4?clamp((6.4-hour)/1.6):0
 const lots=!s.sky?.reduce
 const birds=lots?Math.round(64+roost*40):28
 const gh=G(g.seed,x,y)
 // the cloud's own slow wander over the field, and its height: lower and tighter as it goes to roost
 const drift=t*.21+n%19
 const cx=x+Math.sin(drift)*16+Math.sin(drift*1.7)*5
 const cy=y+24+Math.cos(drift*.83)*15
 // 18 m at dusk to 30 m by day, for the reason written against the skein's 26 m: a camera that is
 // pinned a few degrees below the horizon only has the top 18 degrees of the frame to put a bird in,
 // and a flock above that is a flock nobody ever sees. The lowest box in the cloud is 12.2 m off
 // the ground, which is four times the tanker.
 const cz=gh+30-roost*12+Math.sin(drift*1.31)*3
 // THE PULSE. Two beats against each other so it never settles into a rhythm you can count.
 const pulse=.55+.45*(.6*Math.sin(t*.74+n%7)+.4*Math.sin(t*1.63+n%13))
 const wide=(11-roost*3.5)*pulse
 // and the LEAN: the whole mass tips as it turns, which is the other half of reading it as one thing
 const lean=Math.sin(t*.52+n%5)*.5
 for(let i=0;i<birds;i++){
  // a fixed place on a sphere from the index alone - the golden-angle spiral, so the hundred places
  // are spread instead of clumped, and bird 40 is in the same place in the cloud every time
  const u=(i+.5)/birds, ring=Math.acos(1-2*u), spin=i*2.3999632
  const px=Math.sin(ring)*Math.cos(spin), py=Math.sin(ring)*Math.sin(spin), pz=Math.cos(ring)
  // each bird also churns a little inside its own place, so the mass boils rather than breathing
  const ch=Math.sin(t*2.1+i*1.7)*.5
  const a=cx+(px+ch*.1)*wide
  const v=cy+(py-ch*.1)*wide*.82
  const z=cz+pz*wide*.45+lean*px*wide*.3+Math.sin(t*3.4+i*2.3)*.3
  s.box(a,v,z,.5,.5,.34,MURMUR)
 }
 return true
}

// ---------------------------------------------------------------- 3. the swallows
//
// SEVEN BIRDS CUTTING LOW ACROSS THE FIELD. The readable thing is not the bird, it is the SPEED and
// the HEIGHT: scythes going flat out at head height over a crop that is standing still. Each one is
// on its own long arc at its own speed, half of them going the other way, so what you get is a set
// of fast crossing lines rather than a flight of birds in formation.
//
// THE WINGS ARE SWEPT BACK, not out. A swallow's wing is a sickle held behind it, and that - plus
// the forked tail - is the only part of the shape that survives at this size, so both get a box and
// the body gets one.
//
// CANNOT BE HIT BY A CAR, and this one needed arranging rather than asserting - see the note on the
// 3.3 below, which is the one number in this file that was wrong and got caught. The lowest box in
// the flight is 1.85 m off the ground, which is still under the roof of a van, so the birds FLARE:
// `s.hitNear` is true when a vehicle is within 80 m of the chunk, which is about two seconds at
// speed, and at that the whole flight climbs - measured over a 40-step clock sweep of all 20 swallow
// chunks in seed 413, the lowest box goes from 1.85 m to 6.24 m and the highest from 5.55 m to
// 11.09 m - and stays up while the car is about. So they are over the roof before it arrives, which
// is both what swallows do round a tractor and the honest way to say a flying bird cannot be run
// over.
function drawSwallows({s,g,b,n,G,t,x,y}){
 const lots=!s.sky?.reduce
 const birds=lots?7:4
 const up=s.hitNear?1:0
 for(let i=0;i<birds;i++){
  const dir=(i%2)?1:-1
  // a long flattened loop over the field, each bird on its own ellipse and its own clock
  const sp=(.46+((i*5)%4)*.11)*dir, ph=t*sp+i*2.4
  const ra=17+((i*7)%5)*3.2, rb=11+((i*3)%4)*2.6
  const a=x+Math.cos(ph)*ra
  const v=y+24+Math.sin(ph)*rb
  const gh=G(g.seed,a,v)
  // the height: skimming, with a bob, and lifted clear when a car is near
  // 3.3 IS NOT A ROUND NUMBER AND IT IS NOT A STYLE CHOICE. Written at 1.9 - the figure the header
  // claims for the lowest pass - the swing below took the lowest BOX BOTTOM to 0.95 m over a 40-step
  // clock sweep of all 20 swallow chunks in seed 413, which is under the bonnet of a van: a swallow
  // you could drive through, in a file whose header says none of them can be. Measured, not assumed.
  // At 3.3 the same sweep gives 1.85 m at the bottom and 5.55 m at the top with no car about, and
  // 6.24 m to 11.09 m with one inside 80 m - so they really are over the roof before it arrives,
  // and they are still skimming: at 1.85 m you look DOWN at them from a lorry cab.
  const z=gh+3.3+Math.sin(ph*2.1+i)*.9+((i*11)%3)*.4+up*(4.1+((i*13)%4)*.8)
  // the heading is the tangent of its own ellipse, so the bird points where it is actually going
  const hx=-Math.sin(ph)*ra*sp, hy=Math.cos(ph)*rb*sp
  const hl=Math.hypot(hx,hy)||1, ux=hx/hl, uy=hy/hl
  const yaw=yawOf(ux,uy)
  // BANKING. A swallow turns on its side to turn, and the roll is what makes the arc read as an arc
  // rather than as a thing sliding along a line: the two wings go to opposite heights.
  const roll=Math.cos(ph)*.34*dir
  const beat=Math.sin(t*14+i*2.1)*.16
  s.box(a,v,z,.14,.34,.11,SWALLOW,yaw)                     // the body, steel blue above
  s.box(a+ux*.2,v+uy*.2,z,.11,.12,.09,SWALLOWRED,yaw)      // the rust throat, out in front
  // the deeply forked tail, two streamers rather than one pad - the fork is half the bird
  for(const d of [-1,1])s.box(a-ux*.3-uy*d*.07,v-uy*.3+ux*d*.07,z-.01,.05,.26,.04,SWALLOW,yaw)
  for(const d of [-1,1]){
   // swept BACK as well as out, which is what makes it a sickle
   s.box(a-uy*d*.2-ux*.05,v+ux*d*.2-uy*.05,z+beat+roll*d*.5,.4,.16,.05,SWALLOW,yaw)
   s.box(a-uy*d*.42-ux*.16,v+ux*d*.42-uy*.16,z+beat*1.4+roll*d,.34,.12,.04,SWALLOWPALE,yaw)
  }
 }
 return true
}

// ---------------------------------------------------------------- 4. the stork
//
// A RAFT OF STICKS ON SOMEBODY'S ROOF, with a bird standing in it. The nest is the readable thing
// and it is drawn first and biggest: 2.4 m across, which is wider than the ridge it sits on, and
// there is nothing else like it anywhere in this world - no other roof in the game has anything on
// it. You read "something has built on that house" from three hundred metres, and the tall white
// bird a good deal later.
//
// BILL-CLATTERING. A stork has no voice; it throws its head right back over its shoulders and claps
// its bill, and the head going vertical is a big slow readable motion at exactly the size this bird
// is. Every eleven seconds, for about a second and a half, which is the real rhythm of it.
//
// ON ONE LEG the rest of the time, because that is the pose everybody has seen, and the second bird
// of the pair stands on the rim of the nest when there is one.
//
// CANNOT BE HIT BY A CAR: it is standing on a nest on a roof ridge between 6 and 13 m up. Returns
// false, and hands the chunk back to the chain, when the chunk has no building with a roof on it.
function drawStork({s,g,b,n,G,t,x,y}){
 const o=roofIn(b)
 if(!o)return false
 const base=(o.g??G(g.seed,o.x,o.y))+o.h
 // the nest sits on the ridge, offset along the longer axis of the roof so it is not dead centre
 const lx=(o.l||4)>(o.w||4)
 const off=((n>>>4)%5-2)*.6
 const nx=o.x+(lx?0:off), ny=o.y+(lx?off:0)
 // THE NEST: a flat raft of sticks, drawn as three courses so it has a rim you can see against the
 // sky rather than being a disc. The rim is what the second bird stands on.
 s.box(nx,ny,base+.14,2.4,2.4,.3,NEST)
 s.box(nx,ny,base+.36,1.9,1.9,.22,NEST)
 for(const d of [-1,1]){
  s.box(nx+d*1.06,ny,base+.44,.34,2.3,.4,NEST)            // the rim, two sides of it
  s.box(nx,ny+d*1.06,base+.44,2.3,.34,.4,NEST)
 }
 const h=base+.5
 // the clatter: a 1.5 s display every 11 s, eased up and down so the head does not snap
 const cyc=md(t*.43+(n%9)/9*4.73,4.73)
 const disp=cyc<.65?Math.sin(cyc/.65*Math.PI):0
 // and the slow turn of the head when it is not clattering, a few degrees over eight seconds
 const look=Math.sin(t*.37+n%7)*.3
 const side=(n%2)?1:-1
 // the legs. One tucked up under the body, which is the pose, and the other taking the weight.
 s.box(nx,ny,h+.42,.09,.09,.84,STORKRED)                  // the standing leg
 s.box(nx+side*.13,ny,h+.76,.08,.3,.09,STORKRED)          // the other one folded up against it
 // the body: a big white horizontal block with black laid along the back half of it - that black and
 // white split is what makes the bird read as a stork and not as a heron
 s.box(nx,ny,h+1.02,.38,.86,.42,STORKWHITE)
 s.box(nx,ny-.36,h+1.04,.34,.42,.38,STORKBLACK)           // the black flight feathers, folded
 s.box(nx,ny-.62,h+1.0,.22,.3,.2,STORKBLACK)              // and the tail under them
 // THE NECK AND THE HEAD. Clattering, the whole neck goes back and over - the head ends up behind
 // the shoulders pointing at the sky, which is the one unmistakable thing a stork does.
 const nz=h+1.3+disp*.22
 const nb=disp*.62                                        // how far back over the shoulders
 s.box(nx,ny+.22-nb,nz+.2,.17,.17,.5,STORKWHITE)          // the neck
 const hx=nx+look*.22, hy=ny+.3-nb*1.5, hz=nz+.5+disp*.12
 s.box(hx,hy,hz,.16,.24,.17,STORKWHITE)                   // the head
 // the long red dagger: forward and level normally, straight up and open when it is clattering
 const gape=disp*.18
 s.box(hx,hy+(1-disp)*.34,hz+disp*.3+gape,.07,.1+(1-disp)*.52,.07+disp*.5,STORKRED)
 // THE SECOND BIRD OF THE PAIR, on the rim, in half the nests - a pair reads as a nest that is in
 // use, and one bird reads as an ornament.
 if(((n>>>9)&1)){
  const sx=nx+side*.8, sy=ny+.2
  s.box(sx,sy,base+1.0,.34,.78,.4,STORKWHITE)             // body
  s.box(sx,sy-.32,base+1.02,.3,.38,.36,STORKBLACK)        // folded wings
  s.box(sx,sy+.4,base+1.3,.15,.15,.44,STORKWHITE)         // neck, down over the nest
  s.box(sx,sy+.52,base+1.5,.15,.22,.16,STORKWHITE)        // head
  s.box(sx,sy+.78,base+1.48,.07,.44,.07,STORKRED)         // bill
 }
 return true
}

// ---------------------------------------------------------------- 5. the woodpecker
//
// THE ONLY BIRD IN THIS GAME THAT IS VERTICAL. Everything else alive here is a horizontal body on
// legs or a horizontal body in the air; this one stands UP the side of a trunk with its tail jammed
// against the bark as a third leg. That pose, against the vertical line of the trunk, is the whole
// read - and the red crown patch is a bright dot on a dark tree, which is what makes you look.
//
// THE HAMMER. Bursts of about a dozen strikes in two thirds of a second, then four seconds still,
// then it hitches a little further up the trunk and starts again. The burst is far too fast to count
// and that is the point: it reads as a twitch, which is exactly what drumming looks like.
//
// AND IT GOES ROUND THE BACK OF THE TREE WHEN YOU COME. A woodpecker's answer to anything
// approaching is to sidle round the trunk and keep it between the two of you, and it is the motion
// you actually notice from a car - the bird appears to be swallowed by the tree. That is `startle`
// off the player's distance, as the perched pelican's is in fauna-coast.js.
//
// CANNOT BE HIT BY A CAR. It is clinging to a trunk 2.2 to 3.6 m up a tree the world placed, and a
// tree is an item a car collides with rather than drives through - so there is no path by which a
// wheel reaches this bird. Returns false, handing the chunk back to the chain, when the chunk has no
// trunk in it: a bird clinging to thin air is worse than no bird.
function drawWoodpecker({s,g,b,n,G,t,x,y}){
 const o=trunkIn(b,n)
 if(!o)return false
 const gh=o.g??G(g.seed,o.x,o.y)
 const r=Math.max(.16,(o.w||.6)/2)
 // how far up it has worked: it hitches up the trunk in steps and starts again at the bottom, which
 // is what a bird working a tree for grubs does. Bounded well inside the trunk's own height.
 const reach=Math.min(o.h-1.1,3.6)
 const climb=md(t*.055+(n%13)/13,1)
 const up=gh+2.2+climb*Math.max(0,reach-2.2)
 // WHICH SIDE OF THE TRUNK. Normally the hash's side; when something is coming it slides round to
 // the far side of the trunk from the player and is hidden by it.
 const side=(n%2)?1:-1
 const away=startle(g,o.x,o.y,30)
 const me=g.p||(g.players&&g.players[0])
 let fx=side,fy=0
 if(away>0&&me&&typeof me.x==='number'){
  const dx=o.x-me.x, dy=o.y-me.y, dl=Math.hypot(dx,dy)||1
  // interpolated so the bird sidles rather than teleports round
  fx=side*(1-away)+(dx/dl)*away
  fy=(dy/dl)*away
 }
 const fl=Math.hypot(fx,fy)||1
 fx/=fl; fy/=fl
 const a=o.x+fx*(r+.13), v=o.y+fy*(r+.13)
 // THE HAMMER, in bursts. `hit` is 1 only inside a burst, and the strike itself is a fast sine, so
 // the head travels a couple of centimetres and comes back a dozen times.
 const bar=md(t*.21+(n%11)/11,1)
 const burst=bar<.14?1:0
 const hit=burst?Math.max(0,Math.sin((bar/.14)*Math.PI*12))*.07:0
 const yaw=yawOf(fx,fy)
 // the body, standing UP the trunk - a tall thin box, not a long flat one
 s.box(a,v,up+.14,.22,.14,.46,PECKBLACK,yaw)
 s.box(a+fx*.02,v+fy*.02,up+.1,.1,.1,.3,PECKWHITE,yaw)    // the white braces down the back
 // THE TAIL, braced DOWN against the bark. It is stiff, it carries the bird's weight, and it is the
 // one box that says "this animal is standing on a wall" rather than "perched".
 s.box(a-fx*.04,v-fy*.04,up-.24,.13,.1,.3,PECKBLACK,yaw)
 // the head, out from the trunk and level - and it is the head that moves when it drums
 s.box(a+fx*(.14+hit),v+fy*(.14+hit),up+.44,.17,.16,.17,PECKBLACK,yaw)
 s.box(a+fx*(.2+hit),v+fy*(.2+hit),up+.46,.1,.1,.09,PECKWHITE,yaw)   // the white cheek
 s.box(a+fx*(.3+hit*1.6),v+fy*(.3+hit*1.6),up+.45,.05,.16,.05,PECKBLACK,yaw) // the chisel
 s.box(a+fx*.08,v+fy*.08,up+.54,.14,.1,.07,PECKRED)       // THE RED CROWN - the dot you see
 s.box(a,v,up-.02,.2,.1,.1,PECKRED)                       // and the red under the tail
 // the wings, folded flat against the body with white bars across them
 for(const d of [-1,1])s.box(a-fy*d*.12,v+fx*d*.12,up+.16,.07,.12,.38,PECKWHITE,yaw)
 return true
}

// ---------------------------------------------------------------- 6. the barn owl
//
// WHITE, AT DUSK, LOW, AND SLOW. After dark this is the highest-contrast animal in the game: a pale
// bird quartering a dark field at four metres a second with a deep unhurried wingbeat, which is
// nothing at all like the swallows two fields over or the starling mass above them. By day it is
// still there - hunched on its post with its head down, which is what a barn owl actually does - so
// you meet the same bird twice and it is doing two different things.
//
// THE HEART FACE. The one feature worth the box: a flat pale disc on the front of a round head,
// with no neck under it. A round head on a short body is already unlike every other bird here.
//
// THE CLOCK, AND WHY THIS CLAIM IS NOT INVISIBLE TO A CHECK. tools/faunasplit.mjs builds the world
// with no `g.hour` at all, which comes out as one o'clock in the afternoon. The bats in
// fauna-sky.js paid for that lesson and the answer here is the same: the bird and its post are drawn
// at EVERY hour, and the hour only decides whether it is sitting or hunting. Measured at hours 1, 7,
// 13, 19 and 23 - boxes every time, and the counts are in the report.
//
// CAN BE HIT, AND GOES THROUGH knocked(). A fence post is a thing you can drive into, so while the
// owl is on it every box is drawn through what knocked() returns - hit it and the bird comes off the
// post and rolls, like the crows in the stubble. Once it is in the air it is drawn with s.box, the
// way the lifting crows are, because by then the car that put it there is underneath it. Returns
// false when the chunk has no post, so the chain still gets the chunk.
function drawOwl({s,g,b,n,G,t,x,y,plain,knocked}){
 const o=postIn(b,n)
 if(!o)return false
 const hour=g.hour??((g.night||0)>=.5?23:13)
 // out hunting, 0 to 1. Barn owls are out at dusk and before dawn and over much of the night - the
 // ramps are city/sky.js's own light curve (night full at 20.6, down from 5), set a little early
 // because an owl is up while there is still colour in the west.
 const hunt=hour>=20||hour<5.2?1:hour>=18.6?(hour-18.6)/1.4:hour<6.4?clamp((6.4-hour)/1.2):0
 const px=o.x, py=o.y
 const base=(o.g??G(g.seed,px,py))+o.h
 // the sally: off the post for nine seconds in every fifteen once it is dark, so there is a bird on
 // the post to see as well as a bird in the air
 const cyc=md(t*.067+(n%17)/17,1)
 const out=hunt>0&&cyc<.6?hunt*Math.min(1,Math.min(cyc,.6-cyc)*8):0
 if(out<=.02){
  // ON THE POST. Through knocked(), because a post is reachable.
  const put=knocked(s,g,b.id+'/owl',px,py,base)||plain
  const down=put!==plain
  // by day it is hunched and facing its own feet; after dark it is up and the head turns
  const tuck=down?0:(1-hunt)*.1
  const turn=down?0:Math.sin(t*.44+n%9)*.26*hunt
  const z=base+.26-tuck
  put(px,py,z,.26,.24,.44,OWLBACK)                        // the body, buff and upright
  put(px,py-.1,z+.02,.2,.12,.36,OWLSPECK)                 // the speckled back of it
  put(px,py+.09,z-.02,.22,.1,.36,OWLFACE)                 // the white front, which is the whole bird
  // THE HEAD: round, big for the body, no neck. The face disc is a flat pale plate on the front.
  const hz=z+.38-tuck*.6
  put(px+turn*.18,py+turn*.05,hz,.26,.24,.24,OWLBACK)
  put(px+turn*.22,py+.13+turn*.02,hz,.22,.08,.22,OWLFACE) // the heart face
  put(px+turn*.24,py+.18,hz+.01,.07,.06,.09,OWLSPECK)     // the small dark bill in the middle of it
  for(const d of [-1,1])put(px+d*.04,py,base-.04,.05,.05,.12,OWLSPECK)  // feet on the post top
 }else{
  // QUARTERING. Slow, low, straight-ish, head down - and the beat is deep and unhurried, about two
  // a second, which is half the crows' and a sixth of the bats'. Drawn with s.box: it is in the air.
  const lane=(n%2)?1:-1
  const ph=t*.5+n%13
  const a=px+Math.cos(ph)*13*lane
  const v=py+Math.sin(ph*.7)*9
  const gh=G(g.seed,a,v)
  const z=gh+2.6+Math.sin(t*.9+n)*.5
  const hx=-Math.sin(ph)*13*lane*.5, hy=Math.cos(ph*.7)*9*.35
  const hl=Math.hypot(hx,hy)||1, ux=hx/hl, uy=hy/hl
  const yaw=yawOf(ux,uy)
  const beat=Math.sin(t*4.1+n%5)*.44
  s.box(a,v,z,.26,.5,.24,OWLBACK,yaw)                     // the body
  s.box(a,v-.02,z-.1,.24,.44,.1,OWLFACE,yaw)              // white underneath - the bit you see
  s.box(a+ux*.3,v+uy*.3,z+.04,.24,.2,.22,OWLBACK,yaw)     // the round head
  s.box(a+ux*.38,v+uy*.38,z+.02,.2,.08,.2,OWLFACE,yaw)    // the face, turned down at the grass
  s.box(a-ux*.38,v-uy*.38,z,.2,.26,.07,OWLSPECK,yaw)      // the short tail
  for(const d of [-1,1]){
   s.box(a-uy*d*.38,v+ux*d*.38,z+beat*.5,.66,.34,.07,OWLFACE,yaw)   // long broad wings, pale
   s.box(a-uy*d*.76,v+ux*d*.76,z+beat,.6,.26,.06,OWLBACK,yaw)
  }
 }
 return true
}

// ---------------------------------------------------------------- 7. the pheasant
//
// A TAIL AS LONG AS THE REST OF THE BIRD, and then a vertical rocket.
//
// The cock is the only animal in this world whose tail is a third of its total length - 0.86 m of it
// trailing out behind a 0.5 m body - and that out-of-proportion line in the stubble is what you read
// before anything else. On top of it the head is bottle green with a white collar and a red face,
// which is three hard colour changes in 20 cm and the brightest head on any bird here.
//
// THE FLUSH IS THE BEHAVIOUR. A pheasant does not fly away from a car; it goes almost STRAIGHT UP,
// very fast, in a panic, and then flattens out and glides. Nothing else in this game leaves like
// that. It is triggered off the nearest moving car, at 54 m, which at speed is about a second and a
// half - so it goes up as you arrive rather than after you have gone past.
//
// A HEN AS WELL, plain brown and half the tail, because the cock reads as gaudy only next to
// something that is not. Both are in the stubble.
//
// CAN BE HIT, AND BOTH GO THROUGH knocked(). This is the bird in this file most likely to be run
// over - it walks about in open fields with its head down - and a pheasant you can drive through
// would be the one thing city/fauna.js says this game must never do.
function drawPheasant({s,g,b,n,G,t,x,y,plain,knocked}){
 const side=(n%2)?1:-1
 const cx=x+side*10, cy=y+13
 const th=threat(s,cx,cy)
 // WHEN THE ALARM STARTED, written on the chunk. The heron in fauna-water.js does exactly this and
 // for exactly this reason, and it is the one piece of arithmetic in this file that had to be redone
 // after measuring. A flush that is a function of DISTANCE ALONE CAN NEVER BE CAUGHT, because "the
 // bird is still low" and "the car is still a long way off" are then the same statement: written
 // that way, with the ramp at 54 m, a car driven at 20 m/s through every square metre of a pheasant
 // chunk recorded no hit at all, and the knocked() call below was decoration.
 //
 // Off a CLOCK instead, a fast car beats the bird off the ground and a slow one does not - which is
 // the truth about pheasants and cars, and the reason a pheasant is the classic thing in the road.
 // The alarm does not start until a moving car is inside 26 m, so the bird has FLUSH seconds to get
 // clear: at 40 m/s the car covers that 26 m in 0.65 s and the bird is 1.4 m up, which is inside
 // what a car sweeps; at 20 m/s it takes 1.3 s and the bird is 5.5 m up and away over the hedge.
 // Measured both ways below. The record clears itself once the road has been quiet for SETTLE
 // seconds, and it clears if g.t ever runs backwards, which it does in the checks.
 if(th&&th.d<26&&b.phT==null)b.phT=g.t
 let u=-1
 if(b.phT!=null){
  u=g.t-b.phT
  if(u<0||(u>FLUSH+SETTLE&&!(th&&th.d<26))){b.phT=null;u=-1}
 }
 // AWAY OVER THE HEDGE, AND THE CHUNK IS STILL THE COVEY'S. A claim that draws nothing for part of
 // its cycle is usually a bug - an animal that is not drawn is never passed to knocked(), so its key
 // is never recorded, a car cannot hit it, and it reappears standing out of a group that has been
 // flattened around it (city/fauna-arctic.js's lemmings). This one was swept and is RIGHT, for the
 // same three reasons the heron's is in city/fauna-water.js: the bird is drawn in every frame of its
 // CALM cycle - measured, 17 boxes, 100% of 4,000 clock samples - so nothing but a car ever empties
 // this field; the FLUSH is drawn in full, so the player sees it go rather than finding it missing;
 // and a pheasant that is over the hedge is not an animal that is still there and not drawn. Note it
 // returns the NAME and not false: a claim that returned false would hand the chunk to whoever is
 // next in city/fauna.js's chain and the stubble would turn into another animal while the covey was
 // away, which is what 55 chunks of seed 413 were measured doing.
 if(u>FLUSH)return true
 const alarm=u>=0?clamp(u/FLUSH):0
 const awx=th?(cx-th.x)/(th.d||1):0, awy=th?(cy-th.y)/(th.d||1):1
 for(let i=0;i<2;i++){
  const cock=i===0
  const a=cx+(cock?0:2.3*side), v=cy+(cock?0:-1.7)
  const h=G(g.seed,a,v)
  // they do not go on the same frame - the hen is a beat behind the cock
  const al=clamp(alarm*1.25-i*.14)
  // WHETHER THIS BIRD IS STILL IN THE SPACE A CAR SWEEPS.
  // AND THE QUESTION IS ASKED BY HEIGHT. While the climb is under ROOF the bird is inside the box a
  // car sweeps and it is asked whether it was hit; above that the car goes underneath it and the
  // question is not asked at all, because struck() would say yes on the footprint alone.
  // lift is al*al*6.4 below, so this is exactly "is it still under the roof of a van"
  const low=al*al*6.4<=ROOF
  const hit=low?knocked(s,g,b.id+'/pheasant'+i,a,v,h):null
  if(hit||al<=.04){
   // HIT, or still on the ground. A bird the car really caught never got off the ground, so it is
   // drawn in the walking pose through what knocked() returned, flattened about its own feet.
   const put=hit||plain
   const down=!!hit
   // WALKING. Head down in the stubble most of the time, up and craning every few seconds - a
   // pheasant's neck is never still, which is what tells it from a hen sitting.
   const step=down?0:Math.sin(t*1.6+i*2.3)*.1
   const craned=!down&&Math.sin(t*.63+i*1.9)>.45
   const f=cock?side:-side                                // the hen faces the other way
   const hz=craned?h+.62:h+.34
   put(a,v+step,h+.3,.24,.5,.26,cock?COPPER:HENBUFF)      // the body
   // THE TAIL: one long box trailing out behind, and a second shorter one above it so it has a
   // taper. The cock's is 0.86 m; the hen's is less than half that.
   const tl=cock?.86:.38
   put(a,v+step-.25-tl/2,h+.3,.1,tl,.07,cock?PTAIL:HENBUFF)
   if(cock)put(a,v+step-.9,h+.36,.07,.5,.05,PTAIL)
   // the neck and the head, which is where all the colour is
   put(a,v+step+f*.22,h+.46,.14,.16,.3,cock?COCKHEAD:HENBUFF)
   if(cock)put(a,v+step+f*.24,h+.4,.16,.14,.08,RING)      // the white collar
   put(a,v+step+f*.28,hz,.15,.2,.15,cock?COCKHEAD:HENBUFF) // the head
   if(cock)put(a+.1,v+step+f*.3,hz,.08,.14,.1,WATTLE)     // the red face wattle
   put(a,v+step+f*.4,hz,.05,.14,.05,HENBUFF)              // the bill
   for(const d of [-1,1])put(a+d*.07,v+step,h+.1,.05,.05,.2,WATTLE)   // the legs
  }else{
   // UP. Almost vertically - the climb is four times the distance it covers over the ground, which
   // is what a flushed pheasant does and is the whole reason this bird is here.
   const lift=al*al*(6.4+i*1.1)
   const fwd=al*(1.4+i*.7)
   const a2=a+awx*fwd, v2=v+awy*fwd
   const z=h+lift
   const yaw=yawOf(awx,awy)
   // the beat: frantic, and much faster than anything else in this file. A flushing pheasant is all
   // noise and blur, and 18 is what that looks like.
   const beat=Math.sin(t*18+i*2.1)*.3
   s.box(a2,v2,z+.2,.24,.5,.26,cock?COPPER:HENBUFF,yaw)
   s.box(a2-awx*.6,v2-awy*.6,z+.16,.1,cock?.86:.38,.07,cock?PTAIL:HENBUFF,yaw)  // the tail, streaming
   s.box(a2+awx*.34,v2+awy*.34,z+.24,.15,.2,.15,cock?COCKHEAD:HENBUFF,yaw)
   if(cock)s.box(a2+awx*.3,v2+awy*.3,z+.18,.16,.12,.08,RING,yaw)
   for(const d of [-1,1]){
    s.box(a2-awy*d*.3,v2+awx*d*.3,z+.2+beat,.46,.26,.07,cock?COPPER:HENBUFF,yaw)
    s.box(a2-awy*d*.56,v2+awx*d*.56,z+.2+beat*1.4,.34,.2,.06,PTAIL,yaw)
   }
  }
 }
 return true
}

// ---------------------------------------------------------------- 8. the magpies
//
// TWO BIRDS, HALF BLACK AND HALF WHITE, HOPPING. Three readable things and all three are cheap:
//
//   THE BLOCKING. A magpie is not a dark bird with markings, it is a black bird with a WHITE SLAB
//   down its belly and another across each wing. Hard blocks of opposite tone survive at four times
//   the distance a brown bird does - this is the one small bird in the file you can honestly see
//   from a long way off, and it is the colour doing it, not the shape.
//   THE PAIR. Magpies go about in twos. Two of a thing says it is not the crow mob and not a pigeon
//   flock, both of which are already in this world and both of which are many.
//   THE HOP. It brings both feet together and BOUNDS - a little arc, a pause, another bound. No
//   other animal in this game moves in discrete jumps, and a gait is readable when a body is not.
//
// They also flick the tail up on landing, which is the most magpie thing there is and costs nothing
// because the tail is already its own box.
//
// CAN BE HIT, AND GOES THROUGH knocked(). They are on the ground, on mown grass beside a road, which
// is the most run-over-able place in the game.
function drawMagpies({s,g,b,n,G,t,x,y,plain,knocked}){
 const side=(n%2)?1:-1
 const cx=x+side*12, cy=y+17
 const th=threat(s,cx,cy)
 // HOW FAR THEY GET OUT OF THE WAY, and the cap is the whole point of it. Written as a 5 m slide the
 // knocked() call below is dead code: the step is away from the car and it is a function of the
 // car's distance, so the bird keeps 5 m of daylight at EVERY distance and a car can never reach it
 // - measured, a car driven at 20 m/s through every square metre of a magpie chunk recorded no hit.
 // 1.2 m is both honest - a magpie hops aside and stands there looking at you, it does not run - and
 // inside the 2.58 m half-length of an ordinary car's box, so aim at one and you get it.
 const alarm=th&&s.hitNear?clamp((46-th.d)/28):0
 const awx=th?(cx-th.x)/(th.d||1):0, awy=th?(cy-th.y)/(th.d||1):1
 for(let i=0;i<2;i++){
  // THE BOUND. A 1.1 s cycle: the bird is in the air for the first third of it and still for the
  // rest, and each bound moves it on a step. The arc is what you see.
  const cyc=md(t*.9+i*.47+(n%7)/7,1)
  const air=cyc<.34?Math.sin(cyc/.34*Math.PI):0
  const bounds=Math.floor(t*.9+i*.47+(n%7)/7)
  const walk=md(bounds*.37,4)-2
  const f=i?-1:1
  const a=cx+i*1.9*side+alarm*awx*1.2
  const v=cy+walk*f+alarm*awy*1.2
  const h=G(g.seed,a,v)
  const put=knocked(s,g,b.id+'/magpie'+i,a,v,h)||plain
  const down=put!==plain
  const hop=down?0:air*.22
  // the tail flicks UP as it lands - the cock of the tail is the signature
  const flick=down?0:(cyc>.34&&cyc<.5?(.5-cyc)/.16:0)*.5
  const z=h+.17+hop
  put(a,v,z,.17,.36,.19,PIE)                              // the black body
  put(a,v-.02,z-.06,.15,.3,.08,PIEWHITE)                  // THE WHITE BELLY SLAB
  // THE TAIL - longer than the body, a wedge, and the single thing that makes this not a crow
  put(a,v-.46,z+.02+flick*.3,.1,.56,.06,PIE)
  put(a,v-.66,z+.04+flick*.5,.07,.3,.05,PIEGLOSS)         // the blue-green gloss on the end of it
  put(a,v+.24,z+.1,.13,.16,.14,PIE)                       // the head
  put(a,v+.35,z+.11,.06,.14,.05,PIE)                      // the bill
  for(const d of [-1,1]){
   put(a+d*.11,v-.02,z+.01,.06,.26,.14,PIE)               // the folded wing
   put(a+d*.12,v-.1,z+.03,.05,.14,.08,PIEWHITE)           // and the white bar across it
   // A KNOCKED BIRD STILL HAS FEET - drawn always, tucked when it is down or in the air, rather than
   // skipped. `!down` here deleted two boxes the moment a car caught the bird, which is the fault
   // AUDIT.md records three times over: being run over SHRANK the animal instead of flattening it.
   // (`!air` was right for a different reason - a flying bird's feet are up - so they tuck for that
   // too, and the count stays the same in all three states, which is what lets a check compare them.)
   put(a+d*.05,v,h+(down||air?.02:.05),.04,.04,down||air?.05:.14,PIE)       // feet, tucked or planted
  }
 }
 return true
}

// ---------------------------------------------------------------- 9. the kingfisher
//
// A COLOUR THAT IS IN NOTHING ELSE IN THIS GAME, on a stick over the water, and then a vertical
// plunge into it.
//
// 0x1397d4 appears nowhere else in city/ or tools/ and it is the whole reason this bird works at the
// size it is. A kingfisher is 17 cm long - two pixels at any honest distance - but two pixels of
// electric blue on brown water is a spark you see and nothing else in this world can make. The rust
// belly under it is the second half of the signal.
//
// AND IT DIVES STRAIGHT DOWN. Every eleven seconds: motionless, then straight down into the water,
// a splash, a beat under, and back up to the stick. Vertical motion at the water's surface is a
// thing nothing else here does - the heron strikes sideways, the swan glides, the ducks drift.
//
// THE PERCH IS BUILT RATHER THAN BORROWED. A kingfisher needs a stick leaning out over water, and
// none of the zones here plants one, so the painter drives its own stake on the bank and leans it
// out - the same answer fauna-sky.js gives the bat colony's snag, and for the same reason: a bird
// whose perch only exists in some chunks is a claim that draws nothing in the rest. Where the bank
// IS comes out of g.world.surface(), never out of the zone name.
//
// CAN BE HIT, AND GOES THROUGH knocked(). The stake's foot is on the bank and the bird is 1.6 m up
// at the end of it, which is within reach of a car that has driven down to the water's edge - so the
// perched pose is drawn through knocked() the way the standing heron's is. The dive is not: by then
// it is in the water.
function drawKingfisher({s,g,b,n,G,t,x,y,plain,knocked}){
 const at=perchAt(g,b,n)
 if(!at)return false
 // the stake: driven in on the bank, leaning out over the water. `out` is the direction from the
 // bank towards the water, which is the opposite of the march that found the bank.
 const ox=-at.dx, oy=-at.dy
 const fx=at.bx, fy=at.by                                  // the foot of it, on dry land
 const gh=G(g.seed,fx,fy)
 const tipx=fx+ox*1.5, tipy=fy+oy*1.5
 const yaw=yawOf(ox,oy)
 s.box((fx+tipx)/2,(fy+tipy)/2,gh+.9,.09,1.7,.09,STAKE,yaw)  // the leaning stake
 s.box(tipx,tipy,gh+1.52,.3,.22,.07,STAKE,yaw)               // a stub across the end to sit on
 // THE DIVE, on an 11 s cycle. Down for a fifth of it, under for a moment, and back up.
 const cyc=md(t*.0909+(n%23)/23,1)
 const dive=cyc<.2?Math.sin(cyc/.2*Math.PI):0
 const drop=dive*1.85                                       // 1.85 m takes it from the stub to the water
 const a=tipx, v=tipy
 const z=gh+1.68-drop
 if(dive<=.02){
  // ON THE STICK. Dead still except for a bob of the head and a flick of the stub tail - a perched
  // kingfisher is the stillest thing in this file, and the stillness is what makes the dive land.
  const put=knocked(s,g,b.id+'/kingfisher',a,v,gh)||plain
  const bob=(put===plain?1:0)*Math.sin(t*1.7+n%9)*.025
  put(a,v,z+bob,.17,.3,.2,FISHER)                           // the body, blue above
  put(a,v-.02,z+bob-.09,.15,.26,.08,FISHERRUST)             // rust underneath
  put(a,v+.2,z+bob+.03,.14,.14,.15,FISHER)                  // the big head
  put(a,v+.3,z+bob+.01,.07,.08,.07,FISHERWHITE)             // the white throat patch
  put(a+ox*.28,v+oy*.28,z+bob+.01,.05,.26,.05,PECKBLACK)    // THE DAGGER, a third of the bird
  put(a,v-.2,z+bob,.1,.12,.05,FISHER)                       // the stub tail
 }else{
  // GOING DOWN. Head first, wings back along the body, which is a straight dart - and it comes out
  // the same way. Drawn with s.box; it is over the water.
  s.box(a,v,z,.15,.34,.17,FISHER)
  s.box(a,v,z-.2,.12,.14,.13,FISHER)                        // the head, below the body
  s.box(a,v,z-.34,.05,.24,.05,PECKBLACK)                    // the bill, straight down
  for(const d of [-1,1])s.box(a+d*.11,v-.06,z+.02,.06,.3,.05,FISHER)  // wings swept back
  // THE SPLASH, which is the part you actually see. Three rings at the surface while it is in, each
  // wider and fainter - the same trick the swan's wake uses, and for the same reason: at this
  // distance the water is the bird.
  if(drop>1.4)for(let k=0;k<3;k++)
   s.box(a,v,gh+.06,.3+k*.34,.3+k*.34,.04,SPLASH)
 }
 return true
}

// ---------------------------------------------------------------- 10. the golden eagle
//
// THE BIGGEST PERCHED LIVING THING IN THIS GAME, hunched on a rock. 2.6 m across the mantled wings,
// in a world where the player is 1.7 m tall - you do not need to resolve a feather to know that
// whatever is standing on that crag is enormous.
//
// AND IT IS DELIBERATELY NOT THE VULTURE. city/fauna-volcanic.js already has a big raptor turning in
// a thermal with its wings held in a dihedral V, and a second soaring bird would have read as that
// one at any distance you ever see a soaring bird from. So this one is the opposite in both halves:
// it is PERCHED almost all of the time, and when it leaves it leaves in a straight FLAT glide away
// from the crag and downhill, never a circle - flat wings, one heading, gone.
//
// THE MANTLE. Wings half open and draped over the rock, which is what an eagle does over a kill and
// is the one pose that is unmistakably a big raptor and not a big anything else. It is also what
// makes the span readable while the bird is sitting still.
//
// CANNOT BE HIT BY A CAR, and the argument is the perched pelican's in fauna-coast.js rather than a
// knock-down that could never fire: the eagle LEAVES. `startle` reads the player's distance, and
// inside 50 m the bird is already off the rock and climbing away - so there is no frame in which a
// car and this bird are in the same place. A topple would be code nothing could ever reach.
function drawEagle({s,g,b,n,G,t,x,y}){
 const o=rockIn(b,n)
 const side=(n%2)?1:-1
 // the perch: a boulder the world placed if there is one, otherwise an outcrop of our own, so this
 // claim draws in every chunk its predicate accepts rather than in the lucky ones
 const px=o?o.x:x+side*15, py=o?o.y:y+19
 const gh=o?(o.g??G(g.seed,px,py)):G(g.seed,px,py)
 let top
 if(o)top=gh+(o.h||2)
 else{
  // a small crag, drawn at every hour and in every state - it is what makes this a PLACE rather
  // than a bird standing on nothing
  s.box(px,py,gh+.9,2.4,2.0,1.8,CRAG)
  s.box(px+side*.5,py-.4,gh+2.0,1.3,1.1,.6,CRAG)
  top=gh+2.3
 }
 // GOING, OR GONE. It leaves when a car comes near, and otherwise it leaves anyway every 27 s or so,
 // because an eagle that is always on the same rock is furniture. 5 s of climb and then it is a
 // speck - cut there, honestly: by then it is 30 m up and 50 m out.
 const cyc=md(t*.037+(n%29)/29,1)
 const sched=cyc<.19?clamp(cyc/.19*5.2):0
 const spooked=startle(g,px,py,50)
 const up=Math.max(sched,spooked*2.4)
 if(up>2.6)return true                                     // away over the ridge; the chunk is still the eagle's
 if(up<=.03){
  // ON THE ROCK, mantled. Nothing goes through knocked() - see the note above - and nothing needs
  // to: the bird is off the crag before any car is within 50 m of it.
  const breathe=Math.sin(t*.8+n%7)*.02
  const look=Math.sin(t*.31+n%11)*.3
  s.box(px,py,top+.34+breathe,.46,.76,.62,EAGLE)           // the body, hunched and huge
  s.box(px,py-.42,top+.2,.3,.4,.3,EAGLE)                   // the tail, down the back of the rock
  // THE MANTLE: wings half open, draped either side. 1.3 m a side - this is the span, and it is the
  // reason the bird reads at all.
  for(const d of [-1,1]){
   s.box(px+d*.5,py-.05,top+.3+breathe,.6,.72,.4,EAGLE)
   s.box(px+d*1.0,py-.12,top+.16+breathe,.66,.56,.2,EAGLE)
  }
  // the head: pale golden nape, which is the one bright thing on an otherwise dark bird, and a heavy
  // hooked bill
  s.box(px+look*.1,py+.42,top+.66,.3,.3,.3,EAGLEGOLD)
  s.box(px+look*.1,py+.3,top+.72,.26,.2,.2,EAGLEGOLD)      // the nape, over the shoulders
  s.box(px+look*.12,py+.58,top+.62,.12,.22,.16,EAGLEBILL)  // the bill
  for(const d of [-1,1])s.box(px+d*.14,py+.1,top+.08,.12,.12,.3,EAGLEBILL)  // the yellow feet
 }else{
  // AWAY IN A FLAT GLIDE. Out from the crag and downhill, wings held dead level - no circling, no
  // dihedral, no flapping to speak of. A bird that is gone in a straight line is a different animal
  // from one that is going round and round over the lava.
  const ang=(n%12)/12*6.2832
  const ux=Math.sin(ang), uy=Math.cos(ang)
  const out=up*up*2.4
  const a=px+ux*out, v=py+uy*out
  const z=top+up*2.2+Math.sin(t*.9+n)*.4
  const yaw=yawOf(ux,uy)
  // a beat only in the first second of it, and then it is a glider
  const beat=up<1?Math.sin(t*4.4+n%5)*.5*(1-up):0
  s.box(a,v,z,.42,.9,.3,EAGLE,yaw)                         // the body
  s.box(a+ux*.56,v+uy*.56,z+.04,.28,.3,.26,EAGLEGOLD,yaw)  // the golden head, out in front
  s.box(a-ux*.62,v-uy*.62,z,.5,.44,.08,EAGLE,yaw)          // the broad square tail
  for(const d of [-1,1]){
   s.box(a-uy*d*.62,v+ux*d*.62,z+beat*.4,1.1,.5,.09,EAGLE,yaw)        // FLAT. Not a V.
   s.box(a-uy*d*1.3,v+ux*d*1.3,z+beat*.7,1.0,.36,.07,EAGLE,yaw)
  }
 }
 return true
}
