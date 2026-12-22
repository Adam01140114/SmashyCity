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
const URBAN=/Downtown|Old town|Sunset Strip|The Heights|West End|Ribbon|Crown|Port Luma|Village|Snow village|Canal town|Gingerbread|Western town|Freight yards|Airport|Castle|Moss Landing|Grand canal/i
const WATER=/^(Open ocean|The Sound|Breakwater|Lake|Alder Lake|Bluewater Bay|Frozen lake|Whale Sound|Frozen river|River)$/

// A WIDE sweep, and deliberately not near the start: the first few regions are hand-placed (the coast,
// the sound, the heights, the ring of one-of-each biomes) and tell you nothing about what the
// generator does. An early run of this measured only the start area and moved by 4 points when the
// real change was 24.
let urban=0,water=0,nature=0,total=0
const seen=new Map()
for(let i=-260;i<=260;i+=3)for(let j=-260;j<=260;j+=3){
 const z=zone(413,i,j);total++
 seen.set(z,(seen.get(z)||0)+1)
 if(URBAN.test(z))urban++; else if(WATER.test(z))water++; else nature++
}
const pc=n=>n/total*100
assert(total>25000,'only '+total+' chunks sampled - too few to say anything about the world')

// --- 1: cities are the majority -------------------------------------------------------------------------
assert(pc(urban)>=48,'the world is '+pc(urban).toFixed(1)+'% cities. Robert asked for most chunks to be '
 +'cities; it was 28% before and the target is a clear majority.')
assert(pc(urban)>pc(nature)+12,'cities are '+pc(urban).toFixed(1)+'% against '+pc(nature).toFixed(1)
 +'% countryside - too close for the countryside to read as a break from anything')

// --- 2: but the countryside has not been wiped out ----------------------------------------------------------
assert(pc(nature)>=20,'only '+pc(nature).toFixed(1)+'% of the world is countryside. A world of nothing but '
 +'streets is as monotone as a world of nothing but trees, just louder - the nature zones are the break.')
assert(pc(water)>=8,'water is down to '+pc(water).toFixed(1)+'%: the coast roads, the bridges and the boats '
 +'all need somewhere to be')
assert(pc(water)<=20,'water is '+pc(water).toFixed(1)+'% of the world - that much of it is not drivable')

// --- 3: and nothing has been lost ---------------------------------------------------------------------------
assert(seen.size>=70,'only '+seen.size+' distinct zones appear in the whole world: something has been '
 +'weighted out of existence, and the variety is the best thing this game has')
for(const z of ['Western town','Castle','Volcano','Pyramids','Snow village','Gingerbread town','Canal town',
                'Airport','Army base','Ski hill','Obsidian field','Lollipop forest'])
 assert(seen.has(z),'"'+z+'" no longer appears anywhere - a rare place is a find, a missing one is a loss')

// --- 4: and no single zone eats the map ----------------------------------------------------------------------
const [big,n]=[...seen].sort((a,b)=>b[1]-a[1])[0]
assert(pc(n)<22,'"'+big+'" alone is '+pc(n).toFixed(1)+'% of the world. Open ocean was 31% before this '
 +'work and contained nothing at all.')

console.log('composition: '+pc(urban).toFixed(1)+'% cities, '+pc(nature).toFixed(1)+'% countryside, '
 +pc(water).toFixed(1)+'% water across '+total+' chunks · '+seen.size+' zones still present · biggest '
 +'single zone "'+big+'" at '+pc(n).toFixed(1)+'%')
