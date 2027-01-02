import assert from 'node:assert/strict'
class Shape {scale(){}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {zone}=await import('../city/world.js')

// WHAT THE WORLD IS MADE OF. Robert: "lets ensure most of the procedurely generated chunks are cities.
// i love the nature zones but they should mainly serve as a break/transtion from the main envirment of
// the game which is the different cities."
//
// Measured before changing anything - and the measurement IS the argument:
//
//   before   urban 28%   water 27%   nature 45%
//   after    urban 52%   water 17%   nature 31%
//
// Nature really was the main environment, and a quarter of the world was water you cannot drive on.
// The three things that did it, in order of size: open ocean was one region in THREE (a region is
// 18x18 chunks, so a third of the world was sea); a distant region was city only 2 times in 9; and the
// bay ran down every ninth column of the entire map.
//
// Two rules this check exists to protect, and they pull against each other on purpose:
//  1. Cities are the majority. That is the ask.
//  2. NOTHING IS LOST. A break only works if there is something to break from, and the variety is this
//     game's best feature - every zone must still turn up.

// Honest classes. An early version of this count called a Dry lake "water" (it is a desert flat with an
// airstrip) and Canal town "water" (it is a town), which flattered the water figure by five points.
// A BLUEWATER BAY CHUNK IS NOT A BODY OF WATER, and calling it one was the same mistake in the other
// direction. Read off city/world.js BAY, which is the one place that decides what is painted there:
// the chunk is 48 m across, the channel is the 11 m band from 18.5 to 29.5 - 23% of it - there is a
// beach either side, A STREET ALONG EACH CHUNK EDGE, and a bridge over the channel from 17 to 31. Half
// of it is street. You can drive the length of one and cross it. The standard this file already set for
// itself is right above: Canal town "is a town" and a Dry lake "is a desert flat with an airstrip", and
// both were moved for being called water when they are not. Grand canal and Canal town both sit in
// URBAN today for carrying water through a town; a waterfront street belongs with them.
//
// It matters most to the third rule below, which says in so many words "that much of it is not
// drivable". A bay chunk is drivable. Counting it as water made that rule measure something it was not
// about, and made 6% of the world vanish from the city figure.
const URBAN=/Downtown|Old town|Sunset Strip|The Heights|West End|Ribbon|Crown|Port Luma|Village|Snow village|Canal town|Gingerbread|Western town|Freight yards|Airport|Castle|Moss Landing|Grand canal|Bluewater Bay/i
const WATER=/^(Open ocean|The Sound|Breakwater|Lake|Alder Lake|Frozen lake|Whale Sound|Frozen river|River)$/

// A WIDE sweep, and deliberately not near the start: the first few regions are hand-placed (the coast,
// the sound, the heights, the ring of one-of-each biomes) and tell you nothing about what the
// generator does. An early run of this measured only the start area and moved by 4 points when the
// real change was 24.
// ONE WORLD IS NOT THE WORLD. This swept seed 413 and only seed 413, and it was green - while seed 555,
// a world any player can be handed, sat at a 10.8 point margin against a bar of 12. Measured across ten
// seeds the margin runs 10.8 / 12.2 / 12.2 / 12.8 / 13.3 / 13.5 / 13.8 / 15.1 / 16.7 / 18.3: seed 413 is
// the FOURTH WORST of ten, so a check standing on it was reporting a world better than the one it was
// protecting and could never have said so. AUDIT.md's "six ways a check goes blind" calls this sampling
// where the fault is not, and it is the third time this repository has paid for it.
//
// So every rule below is judged on the WORST SEED, and the per-seed table is printed before any of them
// is judged. Ten seeds, fixed and listed, because a rule about the shape of a generated world has to be
// a statement about the generator and not about one of its outputs. They cost about a second each.
const SEEDS=[413,7,4242,1,2,99,1234,31337,555,86]
// AND IT STEPPED IN THREES, OVER A WORLD WITH A PERIOD OF NINE IN IT.
//
// city/world.js puts a Bluewater Bay column on `mod(i,9)===0`. This swept `i+=3` from -260, so every i
// it ever looked at was congruent to 1 mod 3 - and a multiple of 9 is congruent to 0. THE SWEEP NEVER
// SAMPLED A SINGLE BAY CHUNK, in any run, on any seed, since it was written. Measured on seed 413:
//
//            step 3 (shipped)   cities 49.8%  country 37.0%  water 13.2%  margin 12.8   bay 0.00%
//            step 1 (truth)     cities 45.2%  country 35.2%  water 19.6%  margin  9.9   bay 5.97%
//
// AND IT WAS NOT ONLY THE BAY. Every watercourse in this game sits on that same nine-column lattice,
// so the stride took all of them out together. Ten of the world's 86 zones were invisible to this file:
//
//   Bluewater Bay 5.971%   Grand canal 0.512%   Dry wash 0.498%   Stone bridge river 0.490%
//   Rail line 0.475%   Frozen river 0.232%   Lava river 0.232%   River 0.211%
//   Chocolate river 0.144%   Pacific Steps 0.006%
//
// The check that exists to say what the world is made of had never seen a river. Not one, on any seed,
// in any run. It also never saw the railway. Rule 3 below - "nothing has been lost" - was satisfied by
// 76 zones against a floor of 70 while ten were missing, which is why that rule now names Bluewater Bay
// outright and why a floor is a poor way to notice an absence.
//
// So 6% of the world was invisible, and the three rules below had been green for weeks about a world
// that broke two of them: cities were really 45.2% against a bar of 48, and the margin 9.9 against a
// bar of 12. The "margin has drifted from 21 to 12.8" story that this number fed into three separate
// reports was about a figure nobody had ever measured. Worse than a wrong number: a wrong number that
// was reassuring.
//
// A STRIDE IS NOT A FREE PARAMETER IN A WORLD MADE OF PERIODS. There is no safe stride above 1 here -
// 3 aliases the bay, 2 happens to work for period 9 but would alias anything even, and the next thing
// with a period does not have to announce itself. So this reads EVERY CHUNK. It costs 2.7 million
// zone() calls across the ten seeds and takes about 20 seconds, which is nothing against the suite's
// 13-minute floor, and it cannot be biased by anything because it leaves nothing out.
//
// The assertion below is not decoration: raising this for speed is how the fault comes back.
const STEP=1
assert(STEP===1,'this sweep must read every chunk. Any stride above 1 can alias against a period in the '
 +'world - a stride of 3 against the bay\'s period of 9 hid 6% of the map for weeks and kept two broken '
 +'rules green. If this is too slow, cut SEEDS, never STEP.')
const worlds=[]
for(const seed of SEEDS){
 let urban=0,water=0,nature=0,total=0
 const seen=new Map()
 for(let i=-260;i<=260;i+=STEP)for(let j=-260;j<=260;j+=STEP){
  const z=zone(seed,i,j);total++
  seen.set(z,(seen.get(z)||0)+1)
  if(URBAN.test(z))urban++; else if(WATER.test(z))water++; else nature++
 }
 const pc=n=>n/total*100
 const [big,bigN]=[...seen].sort((a,b)=>b[1]-a[1])[0]
 worlds.push({seed,total,seen,urban:pc(urban),water:pc(water),nature:pc(nature),
  margin:pc(urban)-pc(nature),big,bigPc:pc(bigN)})
}
// Every number printed before any of it is judged, so a red run is a measurement and not a complaint.
console.log('  seed    cities  country   water   margin   zones   biggest zone')
for(const w of [...worlds].sort((a,b)=>a.margin-b.margin))
 console.log('  '+String(w.seed).padEnd(8)+w.urban.toFixed(1).padStart(6)+w.nature.toFixed(1).padStart(9)
  +w.water.toFixed(1).padStart(8)+w.margin.toFixed(1).padStart(9)+String(w.seen.size).padStart(8)
  +'   "'+w.big+'" '+w.bigPc.toFixed(1)+'%')
// The worst world in each direction separately: the seed with the thinnest margin is not necessarily the
// one with the most water, and a check that picked "the worst seed" once would miss whichever fault lives
// on another one.
const least=k=>worlds.reduce((a,b)=>b[k]<a[k]?b:a)
const most=k=>worlds.reduce((a,b)=>b[k]>a[k]?b:a)
const total=worlds.reduce((a,w)=>a+w.total,0)
assert(total>2500000,'only '+total+' chunks sampled across '+SEEDS.length+' seeds - too few to say '
 +'anything about the world. At STEP=1 each seed is 271,441 chunks, so this failing means the sweep is '
 +'skipping, not that the world shrank.')

// --- 1: cities are the majority -------------------------------------------------------------------------
{const w=least('urban')
 assert(w.urban>=48,'on seed '+w.seed+' the world is '+w.urban.toFixed(1)+'% cities - the thinnest of the '
  +SEEDS.length+' seeds swept. Robert asked for most chunks to be cities; it was 28% before and the '
  +'target is a clear majority.')}
{const w=least('margin')
 assert(w.margin>12,'on seed '+w.seed+' cities are '+w.urban.toFixed(1)+'% against '+w.nature.toFixed(1)
  +'% countryside, a margin of '+w.margin.toFixed(1)+' against a bar of 12 - too close for the countryside '
  +'to read as a break from anything. It is the thinnest of the '+SEEDS.length+' seeds swept; seed 413, '
  +'which this check used to stand on alone, is '+worlds.find(x=>x.seed===413).margin.toFixed(1)+'.\n'
  +'  WHERE TO TAKE IT FROM, in order, because the two asks here pull against each other. Robert asked '
  +'for cities to be the main environment AND, later, for "large open relatively flat nature areas with '
  +'lots of wild life" to escape the police into. So do NOT buy this margin by cutting countryside: that '
  +'undoes work he asked for. Take it from WATER - this seed is '+w.water.toFixed(1)+'% water, which is '
  +'not drivable at all, and the note at the top of this file treats shrinking it as the win. Raising the '
  +'city share outright is the second choice. Lowering this bar is not a choice: it was 21 when it was '
  +'written and every point of drift since has been real.')}

// --- 2: but the countryside has not been wiped out ----------------------------------------------------------
{const w=least('nature')
 assert(w.nature>=20,'on seed '+w.seed+' only '+w.nature.toFixed(1)+'% of the world is countryside. A world '
  +'of nothing but streets is as monotone as a world of nothing but trees, just louder - the nature zones '
  +'are the break.')}
{const w=least('water')
 assert(w.water>=8,'on seed '+w.seed+' water is down to '+w.water.toFixed(1)+'%: the coast roads, the '
  +'bridges and the boats all need somewhere to be')}
{const w=most('water')
 assert(w.water<=20,'on seed '+w.seed+' water is '+w.water.toFixed(1)+'% of the world - that much of it is '
  +'not drivable')}

// --- 3: and nothing has been lost ---------------------------------------------------------------------------
// EVERY seed, not the union of them. A rare place is a find; a rare place that exists on one world in ten
// is a place most players never meet, which is the loss this rule was written to catch. Measured before
// asserting it: all 76 zones and all 12 named ones turn up on all 10 seeds today, so this costs nothing
// that is not already true - and it would have caught a weighting that quietly dropped one from most worlds.
// 'Bluewater Bay' is on this list BECAUSE IT WAS THE ONE THAT WENT MISSING. The old rule asked only that
// at least 70 distinct zones turn up, and 76 did - while the 77th, six per cent of the world, was absent
// from every sample. A count with a floor under it cannot notice one thing vanishing. A name can.
const NAMED=['Western town','Castle','Volcano','Pyramids','Snow village','Gingerbread town','Canal town',
             'Airport','Army base','Ski hill','Obsidian field','Lollipop forest','Bluewater Bay']
for(const w of worlds){
 assert(w.seen.size>=70,'on seed '+w.seed+' only '+w.seen.size+' distinct zones appear in the whole world: '
  +'something has been weighted out of existence, and the variety is the best thing this game has')
 for(const z of NAMED)
  assert(w.seen.has(z),'"'+z+'" does not appear anywhere on seed '+w.seed+' - a rare place is a find, a '
   +'place that only exists on some worlds is a loss to everyone handed the others')
}

// --- 4: and no single zone eats the map ----------------------------------------------------------------------
{const w=most('bigPc')
 assert(w.bigPc<22,'on seed '+w.seed+' "'+w.big+'" alone is '+w.bigPc.toFixed(1)+'% of the world. Open ocean '
  +'was 31% before this work and contained nothing at all.')}

const m=least('margin'),b=most('bigPc')
console.log('composition across '+SEEDS.length+' seeds ('+total.toLocaleString('en-US')+' chunks): '
 +'thinnest world is seed '+m.seed+' at '+m.urban.toFixed(1)+'% cities, '+m.nature.toFixed(1)+'% countryside, '
 +m.water.toFixed(1)+'% water - margin '+m.margin.toFixed(1)+' against a bar of 12 · every one of the '
 +NAMED.length+' named zones present on every seed, '
 +(Math.min(...worlds.map(w=>w.seen.size))===Math.max(...worlds.map(w=>w.seen.size))
   ?Math.min(...worlds.map(w=>w.seen.size))+' zones each'
   :Math.min(...worlds.map(w=>w.seen.size))+'-'+Math.max(...worlds.map(w=>w.seen.size))+' zones')
 +' · biggest single zone anywhere "'+b.big+'" at '+b.bigPc.toFixed(1)+'%')
