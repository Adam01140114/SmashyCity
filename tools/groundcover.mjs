// SWEEP WIDENED (world became city-first, Dec 22). The same window now holds more city and fewer of
// the places this check is about, so it finds fewer samples. Checked before widening: every zone
// these checks scan for still occurs in quantity across a 600x300 sweep - Solar farm 1270 chunks,
// Rail line 939, Kestrel Canyon 72, and so on. This is a wider instrument, not a lowered bar:
// every threshold below is exactly what it was.
import assert from 'node:assert/strict'
import {World,B} from '../city/world.js'
import {groundCover} from '../city/groundcover.js'

// Robert, with the city beside Cedar Pass: "you see how colorful and vibrant and filled the world
// looks? ... now compare this to the second screenshot of the forrest ... ideally id expect grass and
// flowers instead of flat monogreen ground".
//
// The reason rural chunks look empty is structural: a city chunk is full of things each worth
// modelling, while a rural one gets a 4x4 grid of trees with a third skipped, on one flat colour. The
// trees are fine. What was missing is everything UNDER them.
//
// This is drawn into the chunk's mesh rather than added as items, so it costs nothing per frame and
// does not lengthen the loops that walk b.items. The checks below are about the two ways it could be
// wrong: growing nothing, or growing grass on the tarmac.
const w=new World(413)

// a mesher stub that records what was drawn and where
const run=(b,surface,reduce=false)=>{
 const out=[];let ox=0,oy=0,oz=0
 const m={pose(){},box(x,y,z,ww,l,h,c){out.push({x:ox+x,y:oy+y,z:oz+z,c,h})},
  set ox(v){ox=v},set oy(v){oy=v},set oz(v){oz=v},get ox(){return ox},get oy(){return oy},get oz(){return oz}}
 groundCover(m,b,()=>0,B,surface,reduce)
 return out
}

// --- it grows on grass --------------------------------------------------------------------------------
// AND IT HAS TO BE A WOOD ON SOIL. This took the first chunk whose zone name matched, and when the
// world grew a zone called "Snowy pines" the sweep started handing the whole file a SNOW chunk -
// whose near layer is snow scrub, correctly two colours, so the "one flat green" assertion below
// failed about a perfectly healthy forest. The check is about what grows under trees; ask for
// ground that grows things, not only for a name with "pine" in it. (AUDIT.md: a sampling check is
// only as true as its sample, and a check pinned to a spelling has a silent off switch.)
let grassy=null
// STRIDE 1 ON BOTH AXES (was j+=3 from -60, i+=2 from -30; the i stride was 3 until Dec 31 and that is
// what hid `ford` having no ground cover at all). j+=3 from a multiple of 3 could never land on
// j = 1 (mod 3) - an oasis or a volcano centre - nor on a level crossing at mod(j,18)===13
// (city/roads.js). This sweep stops at the first wooded chunk on soil, so reading every row is cheap.
// 1 shares no factor with any period this world declares (2,3,4,6,9,13,18,40), so it can be neither
// blind nor biased to any of them. tools/alias.mjs is what checks that.
for(let j=-60;j<=60&&!grassy;j+=1)for(let i=-30;i<=30;i+=1){
 w.stream(i*B,j*B,0);const c=w.at(i*B,j*B)
 if(!c||!/forest|wood|pine/i.test(c.zone||''))continue
 let soil=0
 for(let a=8;a<44;a+=6)for(let b2=8;b2<44;b2+=6)if(w.surface(c.x+b2,c.y+a)==='grass')soil++
 if(soil>=20){grassy=c;break}
}
assert(grassy,'no wooded chunk on grass found - the sweep is wrong, not the game')
const grown=run(grassy,(x,y)=>w.surface(x,y))
assert(grown.length>120,'a whole forest chunk grew only '+grown.length+' pieces of ground cover - that is '
 +'litter, not cover, and the ground will still read as flat')

// --- nothing GROWS on tarmac, but the street has a near layer of its own ---------------------------------
//
// This assertion used to be "nothing at all on tarmac", and it was right at the time: a tuft of grass
// on a road is worse than bare ground. But the city had the best middle layer in the game and the
// worst near layer - bare asphalt kerb to kerb - so the street now gets its own wear: repairs, oil,
// drain covers, leaves banked in the gutter. So the rule is sharper than it was rather than weaker.
// NOTHING GROWS there, and something is there.
const onRoad=run(grassy,()=>'road')
const GREENS=/^#(3f7a3e|4b8c45|356b38|56994d|2f6033|4a7a46)$/i
const growing=onRoad.filter(o=>GREENS.test(o.c)||o.h>.2)
assert(growing.length===0,growing.length+' things grow out of the tarmac: ground cover has to ask the '
 +'world what the ground is, and a road is not soil')
assert(onRoad.length>4,'a whole chunk of street has '+onRoad.length+' marks on it: that is the bare '
 +'asphalt the near layer exists to fix')
// and it must not become a rash: the first attempt put ~190 marks on a chunk and the street read as
// spotted rather than worn. A street is mostly road.
assert(onRoad.length<70,onRoad.length+' marks on one chunk of street - that reads as a rash on the '
 +'tarmac rather than as a road that has been repaired a few times')
const onWater=run(grassy,()=>'water')
assert(onWater.length===0,'ground cover grows on water')

// --- it is varied, which is the whole point ---------------------------------------------------------------
const colours=new Set(grown.map(o=>o.c))
const blades=new Set(grown.filter(o=>o.h>.25&&o.h<1.1).map(o=>o.c))
assert(blades.size>=4,'the growing things come in '+blades.size+' colour(s): the complaint was that the '
 +'ground reads as one flat green, and this would read the same way. (All colours including the fixed '
 +'props: '+colours.size+' - which is why counting those is not the measure.)')
const tall=grown.filter(o=>o.h>.5).length
assert(tall>0,'nothing grown stands over half a metre - at driving speed it would all vanish into the ground')

// --- a desert grows scrub, not meadow flowers ----------------------------------------------------------------
const sand=run(grassy,()=>'sand')
assert(sand.length>0,'nothing grows on sand at all - a desert should still have scrub')
const sandCols=new Set(sand.map(o=>o.c))
const greens=[...colours].filter(c=>/^#3|^#4|^#5/.test(c))
const sandGreens=[...sandCols].filter(c=>greens.includes(c))
assert(sandGreens.length<greens.length,'the desert grows the same greens as the forest')

// --- and the reduced-detail setting actually reduces it -----------------------------------------------------
const less=run(grassy,(x,y)=>w.surface(x,y),true)
assert(less.length<grown.length*.65,'"reduce motion/detail" grows '+less.length+' against '+grown.length
 +': it is meant to be a lighter world, not the same one')

console.log('ground cover: '+grown.length+' pieces in a forest chunk, '+blades.size+' plant colours ('+colours.size+' in all), '
 +tall+' of them over half a metre · none on road or water · '+sand.length+' pieces of desert scrub · '
 +less.length+' on reduced detail')

// --- EVERY GROUND TYPE THE WORLD PRODUCES, not just the ones somebody remembered ------------------
//
// The plan's Stage B asks for exactly this: "a new ground type with no cover should fail the check
// rather than quietly ship bare". The world was swept for every value surface() returns, with how
// often each one comes up:
//
//   road 1959 · grass 1670 · stone 751 · water 660 · gravel 427 · sand 243 · snow 188 · mud 120
//   bridge 83 · ice 13 · lava 9 · ford 1 · dirt 1
//
// Water is meant to be bare - you cannot stand on it. Everything else has to have something, and ice
// and lava were the last two that did not: a frozen lake was flat white shore to shore and lava was
// one flat orange. This reads the list from the world rather than from a note, so a ground type added
// later arrives here on its own.
{
 const found=new Map()
 // EVERY CHUNK, NOT EVERY THIRD. This swept `i+=3` from -34, so every column it looked at was 2 mod 3
 // and a multiple of 9 is 0 mod 3: it NEVER ONCE landed on a channel column. Every watercourse in this
 // world - River, Frozen river, Lava river, Chocolate river, Stone bridge river, Grand canal, Dry wash -
 // runs on that nine-column lattice, and so does the railway and the bay. This sweep exists to find a
 // ground type with nothing on it, and it could not see the ones that only happen at water.
 // What it was hiding: `ford`, the creek bed a car wades through, had NO ground cover at all.
 // tools/composition.mjs had the identical fault and the same fix; its header has the full account.
 for(let i=-34;i<=34;i+=1)for(let j=-34;j<=34;j+=1){
  for(const [dx,dy] of [[4,4],[24,24],[8,30],[40,12]]){
   const x=i*B+dx,y=j*B+dy
   let g2,z;try{w.stream(x,y,0);g2=w.surface(x,y);z=w.at(x,y)?.zone}catch(e){continue}
   if(!g2)continue
   if(!found.has(g2))found.set(g2,z||'')
  }
 }
 assert(found.size>=8,'only '+found.size+' ground types found - the sweep is wrong, not the game')
 const bare=[]
 for(const [g2,z] of found){
  if(g2==='water')continue                     // nothing stands on water, and nothing should
  const marks=run({...grassy,zone:z},()=>g2)
  if(!marks.length)bare.push(g2+(z?' (as in '+z+')':''))
 }
 assert(!bare.length,'these ground types are bare - whatever the world is made of, it has to have '
  +'something on it:\n  '+bare.join('\n  '))
 console.log('       every ground type has a near layer: '+[...found.keys()].filter(k=>k!=='water').join(', ')
  +'  (water bare, as it should be)')
}

// --- THE SCENIC DISTRICTS GET SOMETHING AT EYE HEIGHT ---------------------------------------------
//
// Measured before writing it: Glasswater Falls and Heron Summit are 94% GRASS, Twin Forks 87%, with
// 5-7% road threading through, and between 1.2 and 6.0 items in a whole chunk against 30 in an Old
// town one. They are also every one of them 0% "roadside", so the verge furniture - gates, poles,
// barns, log stacks - cannot reach them: they are hand-built landscapes where the road wanders
// instead of running down a chunk edge, and the verge machinery has nothing to attach to.
//
// They had a near layer and nothing at eye height. Open upland now gets what open upland has in it:
// boulders the size of a car, low outcrops breaking the turf, and smaller stones at their feet.
// Keyed on the chunk's own flags rather than a list of district names, so one added later is covered
// without anybody remembering.
{
 const wild={...grassy,hills:true,zone:'Heron Summit'}
 const tame={...grassy,hills:false,north:false,valley:false,pass:null,bw:false,landmark:false,zone:'Fields'}
 const big=o=>o.h>=.5&&/^#(7d7a82|6e6b74|8b8790|656069)$/i.test(o.c)
 const onWild=run(wild,()=>'grass').filter(big).length
 const onTame=run(tame,()=>'grass').filter(big).length
 assert(onWild>6,'an open scenic chunk grew '+onWild+' things standing at eye height - that is the '
  +'empty meadow this fixes: 94% grass with a road through it and nothing to look at')
 assert(onWild>onTame,'open upland ('+onWild+') has no more standing in it than farmland ('+onTame
  +') - the scenic districts are the ones that needed it')
 assert(onWild<70,onWild+' boulders in one chunk is a quarry, not a hillside')
 console.log('       open upland: '+onWild+' boulders and outcrops a chunk (farmland: '+onTame+')')
}

// --- AND HIGH SNOW COUNTRY, which was the barest of all ------------------------------------------
//
// Snowcap Divide is 84% snow with 1.9 items in a whole chunk, and snow had the thinnest near layer of
// any surface (n .35, against 1 for open grass) - because what GROWS in snow is almost nothing, which
// is true and still leaves a white sheet with a road across it. What high ground actually has is rock
// coming through the drift and the snow itself carved into ridges by the wind. Neither grows, so
// neither was there.
{
 const alp={...grassy,hills:true,zone:'Snowcap Divide'}
 const marks=run(alp,()=>'snow')
 assert(marks.length>40,'a whole chunk of high snow country has '+marks.length+' marks on it - that '
  +'is the white sheet this fixes')
 const rock=marks.filter(o=>/^#(7d7a82|6e6b74|8b8790|656069|5a5560)$/i.test(o.c)).length
 const ridge=marks.filter(o=>/^#(eef4f8|e2ecf2)$/i.test(o.c)).length
 assert(rock>3,'only '+rock+' pieces of rock come through the snow: high ground is rock with snow on '
  +'it, not snow all the way down')
 assert(ridge>3,'only '+ridge+' wind ridges in a snowfield - close up it is a flat white plane again')
 console.log('       high snow: '+marks.length+' marks a chunk, '+rock+' of them rock through the drift, '
  +ridge+' wind ridges')
}
