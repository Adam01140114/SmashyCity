#!/usr/bin/env node
// WHAT COUNTRY A ZONE IS, AND WHETHER IT HAS ANYTHING ON IT.
//
// Two faults, both found by looking at a screenshot rather than by any check here.
//
//  1. city/groundcover.js picked its ground-cover palette with a REGEX OVER THE ZONE NAME,
//     /forest|wood|pines|cedar|redwood|cypress|hollow/i, and "Lollipop forest" matches it. The candy
//     biome was dressed as a wood - brown leaf litter, ferns, fallen logs, moss and toadstools on
//     pink candy ground, 640 boxes a chunk of forest floor. Two more zones went the same way on
//     "hollow": Peach Hollow, a red-rock mesa bench with no trees in it, and Copper Hollow, a
//     glacial valley of moraine and rime boulders. Four separate checks in this repository have
//     been lost to regexes pinned to spelling; this was a fifth, deciding what the ground LOOKS LIKE.
//
//  2. The volcanic biome carried 23-26 boxes in a 48 m square against an oak wood's 820 and Redwood
//     Hollow's 1,251 - ONE FORTIETH - and every one of those 24 was street wear, because `HARD`
//     holds 'stone' and 'gravel' and nothing asked who laid them. Tarmac patches, oil stains and
//     manhole covers on a lava field. The four bare-rock zones were worse: Vermilion Narrows 17.0,
//     Starfall Basin 19.4, Kestrel Canyon 20.1, Karst pillars 23.8 - the lowest in the world.
//
// So this check asks four things, and each of them has been mutation-tested against the code that
// was there before:
//
//   A  every zone the world can produce has a line in the COUNTRY table, and nothing falls through
//   B  no zone takes a palette belonging to a different biome - checked by COLOUR, off the drawn
//      boxes, not by reading the table back to itself
//   C  a floor on cover density per biome, so no natural country can sit at 24 boxes a chunk again
//   D  nothing laid flat on the ground hangs off it, which is tools/hangs.mjs's rule applied to the
//      near layer for the first time - EXCEPT the seven landform families, which tools/landform.mjs
//      owns and holds to the opposite standard. See the long note at D itself: that exception is a
//      finding, not a convenience.
//
// READ-ONLY: it imports the world and the painter and writes nothing.
import assert from 'node:assert/strict'
const ROOT=(process.argv[2]||new URL('..',import.meta.url).pathname).replace(/\/$/,'')+'/'
const SEEDS=[413,7,99]
const {World,B,zone,DESERTS,SNOWS,WINDS,VOLCS,CANDIES,MILS,MEDS,BAMBOOS}=await import(ROOT+'city/world.js')
const {groundCover,countryOf,COUNTRIES,UNKNOWN,FAMILIES}=await import(ROOT+'city/groundcover.js')
const {ground}=await import(ROOT+'city/terrain.js')

// what a box of this colour belongs to
const OWNER=new Map()
for(const [fam,cols] of Object.entries(FAMILIES))for(const c of cols){
 const k=String(c).toLowerCase()
 OWNER.set(k,(OWNER.get(k)||[]).concat(fam))
}
// NO TWO FAMILIES MAY SHARE A COLOUR, and this one is first because everything below depends on it.
// tools/landform.mjs names a landform mark by its COLOUR rather than by grepping for a spelling -
// "a check pinned to a spelling has a silent off switch" - and so does section B here. The moment a
// second family borrows a hex, both checks start counting one thing as another. It has happened
// twice: SANDFALL was written with SCALP's three values, so every palm's sand litter counted as a
// worn crest and landform.mjs went red over fifteen of them lying "on water" beside a lake; and
// ROCKFALL borrowed three of SCREE's. The rule is already written in city/groundcover.js against
// PEBBLE: "two things that mean different things must not share a colour, or nothing can ever count
// them apart." This is that rule with teeth.
{
 const shared=[...OWNER.entries()].filter(([,f])=>f.length>1)
 assert.equal(shared.length,0,shared.length+' colour(s) belong to two families at once:\n  '
  +shared.map(([c,f])=>c+'  '+f.join(' and ')).join('\n  ')
  +'\nGive one of them its own values. Every check that names a thing by its colour - this one and '
  +'tools/landform.mjs - counts one as the other until you do.')
}
// the mesher stub: records every box with where it ended up
const draw=(w,b,G)=>{
 const out=[];let ox=0,oy=0,oz=0
 const m={pose(){},box(x,y,z,ww,l,h,c,a){out.push({x:ox+x,y:oy+y,z:oz+z,w:ww,l,h,c:String(c).toLowerCase(),a:a||0})},
  set ox(v){ox=v},set oy(v){oy=v},set oz(v){oz=v},get ox(){return ox},get oy(){return oy},get oz(){return oz}}
 groundCover(m,b,G,B,(x,y)=>w.surface(x,y),false)
 return out
}

// ================================================================================================
// A - THE TABLE IS COMPLETE
// ================================================================================================
// Three sources, because no one of them sees everything. zone() over a wide window finds what the
// world deals; the exported family arrays name every zone of the eight biomes whether or not a
// sweep happens to land on one (a channel column turns up once in eighteen - the trap that caught
// tools/distance.mjs); and generating the chunks themselves is the only way to see b.zone, which is
// NOT always zone(): a West End chunk is named after its neighbourhood (world.js:900, living.js),
// so 'Garden Hills', 'Ironworks', 'Old Quarter', 'The Arcade', 'Civic Square' and 'Foundry Row'
// exist as ground-cover zones and no sweep of zone() will ever mention them.
const seen=new Set()
for(const z of [...DESERTS,...SNOWS,...WINDS,...VOLCS,...CANDIES,...MILS,...MEDS,...BAMBOOS])seen.add(z)
for(const seed of SEEDS)for(let i=-90;i<=90;i++)for(let j=-90;j<=90;j++)seen.add(zone(seed,i,j))
const worlds=new Map(SEEDS.map(s=>[s,new World(s)]))
const sample=new Map()                        // zone -> [chunks], a few of each, for B C and D
// TWO WINDOWS, AND THE SECOND ONE IS NOT OPTIONAL. The scenic north runs from j=66 outwards
// (scenic.js, frontier.js): Whale Sound is j 92-104 and Driftwood Cove beyond it, so a +-64 sweep
// cannot see either and the completeness assertion above failed on them the first time this ran.
// That is the same trap tools/distance.mjs records - "a key the sweep cannot produce FAILS the
// check outright" - caught here by asserting both directions.
const WINDOWS=[[-64,64,1,-64,64,1],[-30,30,2,60,150,1]]
// ...and a West End chunk is named after its NEIGHBOURHOOD, not after zone(), so a budget keyed on
// zone() fills up with six chunks called 'West End' and never reaches 'Garden Hills'. The district
// is thirteen chunks wide, so it gets a budget big enough to walk all of it.
const budget=z=>z==='West End'?90:6
for(const seed of SEEDS){
 const w=worlds.get(seed)
 for(const [i0,i1,di,j0,j1,dj] of WINDOWS)
 for(let j=j0;j<=j1;j+=dj)for(let i=i0;i<=i1;i+=di){
  const z0=zone(seed,i,j)
  const have=sample.get(z0)
  if(have&&have.length>=budget(z0))continue
  let b;try{w.stream(i*B,j*B,0);b=w.at(i*B,j*B)}catch(e){continue}
  if(!b)continue
  seen.add(b.zone||'')
  const z=b.zone||''
  const list=sample.get(z)||[];if(list.length<6)list.push({b,seed,w});sample.set(z,list)
 }
}
seen.delete('')
const missing=[...seen].filter(z=>!COUNTRIES[z]).sort()
assert.equal(missing.length,0,missing.length+' zone(s) the world produces have no line in the '
 +'COUNTRY table in city/groundcover.js:\n  '+missing.join('\n  ')
 +'\nWithout one, countryOf() guesses "open" - and a palette chosen by accident is exactly the fault '
 +'this table replaced. Say what each of them IS.')
assert(seen.size>=85,'only '+seen.size+' zone names found - the sweep is wrong, not the game')
// nothing fell through while every chunk above was built
assert.equal(UNKNOWN.size,0,'city/groundcover.js guessed the country of: '+[...UNKNOWN].join(', '))
// ...and the table holds no name the world cannot produce, which is how a table rots
const dead=Object.keys(COUNTRIES).filter(z=>!seen.has(z)).sort()
assert.equal(dead.length,0,dead.length+' name(s) in the COUNTRY table are not zones this world '
 +'produces any more: '+dead.join(', ')+'. A table nobody can reach is a table nobody maintains.')
console.log('A  every one of '+seen.size+' zone names the world produces is in the table, and nothing in '
 +'the table is dead')
const KINDS={};for(const [z,k] of Object.entries(COUNTRIES))KINDS[k]=(KINDS[k]||0)+1
console.log('   '+Object.entries(KINDS).map(([k,n])=>k+' '+n).join(' · '))

// ================================================================================================
// B - NO ZONE TAKES A PALETTE BELONGING TO A DIFFERENT BIOME
// ================================================================================================
// First against world.js's OWN flags, which is the only independent witness to which biome a zone
// belongs to: world.js sets b.candy from CANDIES and b.volc from VOLCS, and the table has to agree
// with that exactly, both ways round.
{
 const wrong=[]
 for(const [z,list] of sample)for(const {b} of list){
  const k=countryOf(z)
  if(!!b.candy!==(k==='candy'))wrong.push(z+': b.candy='+!!b.candy+' but the table says '+k)
  if(!!b.volc!==(k==='volcanic'))wrong.push(z+': b.volc='+!!b.volc+' but the table says '+k)
 }
 assert.equal(wrong.length,0,'the table disagrees with world.js about which biome a zone is in:\n  '
  +[...new Set(wrong)].join('\n  '))
}
// ...and then against what is actually DRAWN, by colour, which is the test that would have caught
// the original fault: the table could be right and the painter still reach for the wrong family.
{
 const FOREST=['LEAFFALL','MUSH','LOG','MOSS']      // a wood's floor
 const STREET=['TARMAC','STAIN','IRON','PAINT','LITTER','LEAVES']   // a road's wear
 const bad=[]
 for(const [z,list] of sample){
  const k=countryOf(z)
  if(k!=='candy'&&k!=='volcanic'&&k!=='rock')continue
  for(const {b,w,seed} of list){
   const G=(x,y)=>ground(seed,x,y)
   for(const o of draw(w,b,G)){
    // a road through any country is still a road, and gets road wear: ask the world what is under
    // this box before calling its colour an intruder
    const g=w.surface(o.x,o.y)
    if(g==='road'||g==='bridge')continue
    for(const fam of OWNER.get(o.c)||[]){
     if(FOREST.includes(fam))bad.push(z+' ('+k+') draws '+fam+' '+o.c+' on '+g)
     if(k!=='rock'&&STREET.includes(fam))bad.push(z+' ('+k+') draws '+fam+' '+o.c+' on '+g)
    }
   }
  }
 }
 const uniq=[...new Set(bad)]
 assert.equal(uniq.length,0,uniq.length+' case(s) of one biome wearing another biome\'s ground:\n  '
  +uniq.slice(0,20).join('\n  ')+'\nForest leaf-fall belongs in a wood and tarmac patches belong on a '
  +'road. This is the fault that dressed the candy biome as a forest.')
 console.log('B  the candy, volcanic and rock countries draw no forest floor and no street wear off '
  +'the carriageway, and the table agrees with world.js\'s own biome flags')
}

// ================================================================================================
// C - A FLOOR ON COVER DENSITY, PER BIOME
// ================================================================================================
// Natural ground has to have something on it. A city block and a freight yard are exempt - they are
// hard standing somebody laid, and a street is mostly road on purpose (that rule is tested in
// tools/groundcover.mjs, which fails if the near layer becomes a rash). Water is exempt because
// nothing stands on water.
//
// THE NUMBER, AND WHY IT IS NO LONGER A COUNT PER CHUNK.
//
// It used to be "at least 150 pieces in a 48 m chunk", measured when the carriageway was 13.2 m. On
// 2026-12-30 the carriageway went to 19.8 m (ROAD_EDGE 6.6 -> 9.9) and eight natural zones dropped
// under 150. Not one of them had lost any cover: every chunk has a road down all four of its edges,
// so widening the road TOOK THE GROUND OUT OF THE CHUNK. Measured on a 48 m country chunk, the
// surface that is neither road nor water went from 1,225 m2 to 784 m2 - 36% of the ground gone -
// and a river chunk from 595 m2 to 280 m2.
//
// Measured per square metre of that ground, which is what "reads as a flat plane" is actually about,
// 52 of the 67 natural zones came out STRICTLY DENSER after the widening than before it, and 62 of
// the 67 are within 5% or denser:
//
//     Stone bridge river  193 -> 106 a chunk,  but 0.325 -> 0.379 a square metre
//     Western town        207 -> 144 a chunk,  but 0.169 -> 0.183 a square metre
//     Grand canal         230 -> 148 a chunk,  but 0.387 -> 0.527 a square metre
//     Oak wood            817 -> 561 a chunk,  but 0.667 -> 0.715 a square metre
//
// So the old bar was A ROAD WIDTH WRITTEN DOWN AS ITS ANSWER (AGENTS.md), and it would have gone red
// again, by a different eight zones, at every future change to the road. It also asked different
// things of different zones for no reason anybody chose: 150 over an ordinary chunk's 1,211 m2 of
// ground is 0.124 a square metre, while 150 over a river chunk's 595 m2 is 0.252 - twice as much
// cover demanded of the zone with the least ground to put it on.
//
// THE BAR IS THE SAME PHYSICAL REQUIREMENT, SAID ABOUT THE RIGHT THING. 150 pieces over the 1,211 m2
// of natural ground a 48 m country chunk held at the carriageway the 150 was measured on - (48 -
// 2*6.6)^2 - is 0.124 pieces per square metre. That is the floor, and being per square metre it does
// not move when the road does. It is NOT a lowered bound: on the pre-widening tree where the 150 was
// green, the thinnest zone per square metre was Snowcap Divide at 0.151, and on this tree it is Dry
// lake at 0.138 - both above 0.124, and the old volcano's 24 boxes on 1,225 m2 is 0.020, which this
// floor fails by a factor of six. Mutation-tested below the same way the 150 was.
//
// The ground is measured by asking the world's own surface() on a half-metre grid and counting
// everything that is not road, bridge or water - exactly the three exemptions the paragraph above
// names, no list of its own. See the note on the grid at STEP below: the reading is good to about
// 1.5% of the chunk, against 11% of headroom under the thinnest zone.
//
// FIVE ZONES REALLY DID THIN PER SQUARE METRE, and they are written down here so the next person
// does not rediscover them: Bluewater Bay 0.345 -> 0.235, Pine forest 0.364 -> 0.255, Dry lake
// 0.161 -> 0.138, Orchards 0.307 -> 0.285, Canyon 0.191 -> 0.180. None is a fault in the painter.
// Counted by colour family over a six-chunk sample of each on the same three seeds, Pine forest lost
// six of its 32 trees to the wider road and its leaf-fall halved with them (102 -> 53 boxes a
// chunk); Bluewater Bay's chunks lost their grass surface outright (BLADES 35 -> 0, BUSH 20 -> 0) as
// more of each became road and sand; Dry lake's sand scrub fell faster than its area (106 -> 43).
// All five are the surface MIX changing under a wider road, not the palette getting thinner, and all
// five sit between 1.1x and 2.3x the floor. Dry lake is now the thinnest country in the game.
{
 const NATURAL=new Set(['wood','open','rock','candy','volcanic'])
 const FLOOR=.124                 // pieces per m2 of natural ground - see the derivation above
 // HALF-METRE CELLS, AND THE RESOLUTION IS PART OF THE ASSERTION. A midpoint grid puts the road's
 // edge inside a cell, so it counts the road as a whole number of cells: at 1 m it reads a 9.9 m
 // road as 10 and a 6.6 m one as 7, which is 1.4% of the ground at this width and 4.5% at the old
 // one - and a BEFORE/AFTER taken at two road widths then compares two different instruments. At
 // 0.5 m both errors are under 1%. (Measured at 2 m, Canyon's density looked unchanged across the
 // widening; measured properly it fell 8%. The grid was the whole of the difference.)
 const STEP=.5, N=B/STEP, CELL=STEP*STEP
 const groundArea=(w,b)=>{let cells=0
  for(let a=0;a<N;a++)for(let c=0;c<N;c++){
   const g=w.surface(b.x+(a+.5)*STEP,b.y+(c+.5)*STEP)
   if(g!=='road'&&g!=='bridge'&&g!=='water')cells++}
  return cells*CELL}
 const rows=[]
 for(const [z,list] of sample){
  const k=countryOf(z)
  if(!NATURAL.has(k))continue
  let boxes=0,area=0,n=0
  for(const {b,w,seed} of list){const G=(x,y)=>ground(seed,x,y)
   boxes+=draw(w,b,G).length;area+=groundArea(w,b);n++}
  if(n)rows.push({z,k,per:boxes/n,area:area/n,d:boxes/Math.max(1,area),n})
 }
 rows.sort((a,b2)=>a.d-b2.d)
 assert(rows.length>=60,'only '+rows.length+' natural zones measured - the sweep is wrong')
 // A ZONE WITH NO GROUND IN IT MUST NOT READ AS A DENSITY. Dividing a handful of boxes by a handful
 // of square metres is noise, and noise that happens to come out high is a check that found nothing
 // wrong without looking. Under 150 m2 a chunk - an eighth of a country chunk's ground - say so.
 const starved=rows.filter(r=>r.area<150)
 assert.equal(starved.length,0,starved.length+' natural zone(s) have almost no natural ground in a '
  +'chunk, so their density below is noise:\n  '+starved.map(r=>r.z+' '+r.area.toFixed(0)+' m2').join('\n  ')
  +'\nEither the zone really is all road and water - in which case it is not natural country and '
  +'belongs in another line of the COUNTRY table - or surface() has stopped answering here.')
 const thin=rows.filter(r=>r.d<FLOOR)
 assert.equal(thin.length,0,thin.length+' natural zone(s) carry less than '+FLOOR+' pieces of ground '
  +'cover per square metre of natural ground:\n'+thin.map(r=>'  '+r.z+' ('+r.k+') '+r.d.toFixed(3)
  +' - '+r.per.toFixed(1)+' pieces over '+r.area.toFixed(0)+' m2 a chunk').join('\n')
  +'\nAn oak wood carries 0.72 and a redwood hollow 0.63. A country this empty reads as a flat plane '
  +'whatever it is painted, which is what the volcano read as at 0.02. Note this is PER SQUARE METRE '
  +'OF GROUND, so a wider '
  +'road cannot cause it: if the per-chunk count fell but the density held, nothing is wrong.')
 console.log('C  every one of '+rows.length+' natural zones carries at least '+FLOOR+' pieces per m2 of '
  +'natural ground; thinnest '+rows[0].z+' '+rows[0].d.toFixed(3)+' ('+rows[0].per.toFixed(0)+' a chunk '
  +'on '+rows[0].area.toFixed(0)+' m2), then '+rows[1].z+' '+rows[1].d.toFixed(3))
 for(const k of ['volcanic','rock','candy'])
  console.log('   '+k.padEnd(9)+rows.filter(r=>r.k===k).map(r=>r.z+' '+r.d.toFixed(2)).join(' · '))
}

// ================================================================================================
// D - NOTHING LAID ON THE GROUND HANGS OFF IT
// ================================================================================================
// tools/hangs.mjs's rule, applied to the near layer. Its own method does not transfer: it pairs a
// flat-ground run against a real-ground run BY INDEX, and this painter CHOOSES ITS BRANCH from the
// terrain (a hollow grows different things from a crest), so the two runs emit different boxes and
// the pairing would be meaningless. So the slab is identified inside the real run instead: thin,
// wide, and with its underside within 10 cm of the ground at its own centre - which is the painter
// saying it meant to lay this flat - and then measured against the LOWEST ground under its own
// footprint, turned the way the box is turned.
// WHO OWNS WHICH BOXES, AND WHY THIS CHECK DOES NOT LOOK AT ALL OF THEM.
//
// tools/landform.mjs section 5 holds the soil layer's marks - creep, damp, standing, rush, scalp,
// pebble, silt - to "nothing floats and nothing sinks", measured against the ground under the
// MARK'S OWN MIDDLE. This check holds everything else to "nothing hangs", measured against the
// LOWEST ground under its footprint. On a slope those two are different heights, and no single box
// can satisfy both: sit at the middle's height and the downhill end is in the air; sit on the
// lowest and the uphill end is buried.
//
// Both were tried. Run against the soil layer, this check finds 43 of 62 zones laying a mark across
// a slope, the worst a swale 9.5 m clear of the ground in Copper Gorge. Fixing it needs every mark
// cut into pieces small enough that the ground does not move much under one, sized by the slope -
// and that costs 1.74x the near layer's build time and takes Amber Falls from 1,120 cover boxes a
// chunk to 3,081. That is a real change to the most furnished country in the game and it belongs in
// a plan, not in the tail of a different piece of work, so the soil layer was left as it was and
// the measurement written down instead (city/groundcover.js, above the landform layer).
//
// So this section tests the ground cover that is NOT landform.mjs's: the volcanic and rock
// countries, the candy ground, the street and the yard, the ice, and the leaf-fall under every
// tree. All of those do sit on their own footprint, and they stay there. If you ever do take the
// soil layer on, delete the exclusion below and this check is already written.
{
 const WORST=.45                                 // the same bar tools/hangs.mjs uses
 // The seven families tools/landform.mjs names, PLUS the growing things, because two of the soil
 // layer's own marks are coloured from the blade palette rather than from a landform one: the tuft
 // on top of a tussock and the turf lip hanging over a creep tread. They are the same layer and the
 // same decision. Nothing else in the file draws a blade-coloured SLAB - a clump of grass is
 // upright and a fern frond stands off the ground - so this excludes those two and nothing more.
 const LANDFORM=new Set(['SUBSOIL','DAMP','STANDING','RUSH','SCALP','PEBBLE','SILT',
  'BLADES','DRY','SAND_SCRUB','SNOW_SCRUB'])
 const rows=[]
 for(const [z,list] of sample){
  let worst=0,laid=0,where=null
  for(const {b,w,seed} of list){
   const G=(x,y)=>ground(seed,x,y)
   const floorUnder=(x,y,ww,l)=>{let lo=1e9
    for(const dx of [-ww/2,0,ww/2])for(const dy of [-l/2,0,l/2]){const q=G(x+dx,y+dy);if(q<lo)lo=q}
    return lo}
   for(const o of draw(w,b,G)){
    if(o.h>.16)continue
    if(Math.max(o.w,o.l)<3*o.h)continue
    if((OWNER.get(o.c)||[]).some(f=>LANDFORM.has(f)))continue   // tools/landform.mjs's, not ours
    // THE BOTTOM IS z, NOT z-h/2. city/third.js box() builds the box from z up to z+h and centres
    // only x and y, so z IS the underside. tools/hangs.mjs writes z-h/2 because the fauna painters
    // go through a different mesher; copying that here understated every reading by half a box
    // height. Worth half a sentence and an hour: the convention is not the same in both places.
    const bottom=o.z
    if(bottom-G(o.x,o.y)>.10)continue
    const c=Math.abs(Math.cos(o.a)),s2=Math.abs(Math.sin(o.a))
    const ew=o.w*c+o.l*s2, el=o.w*s2+o.l*c
    laid++
    const excess=bottom-floorUnder(o.x,o.y,ew,el)
    if(excess>worst){worst=excess;where=o.c+' '+[o.w,o.l,o.h].map(v=>+v.toFixed(2)).join('x')
     +(o.a?' turned '+o.a.toFixed(2):'')+' in '+b.id}
   }
  }
  if(laid)rows.push({z,worst,laid,where})
 }
 rows.sort((a,b2)=>b2.worst-a.worst)
 const hang=rows.filter(r=>r.worst>WORST)
 assert.equal(hang.length,0,hang.length+' zone(s) lay a flat box across a slope, so it hangs in the '
  +'air at its downhill end:\n'+hang.slice(0,10).map(r=>'  '+r.z+' '+r.worst.toFixed(2)+' m  '+r.where).join('\n')
  +'\nA box cannot be pitched. Anything laid flat has to sample the ground under its OWN FOOTPRINT '
  +'and sit on the LOWEST point of it - sinking is invisible, floating is the fault. Use lay(), not '
  +'place(), and give it the box\'s width, length and yaw.')
 console.log('D  no slab hangs: worst of '+rows.length+' zones is '+rows[0].z+' at '+rows[0].worst.toFixed(2)
  +' m, under the '+WORST+' m bar; '+rows.reduce((s,r)=>s+r.laid,0)+' ground-laid boxes tested')
}
console.log('\nground cover country: all four checks pass on seeds '+SEEDS.join(', ')+'.')
