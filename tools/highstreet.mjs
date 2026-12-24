// IS THERE ANYTHING OPEN WHERE THE PLAYER WAKES UP?
//
// Robert's standing goal for this world is that it be "filled with life", and the first thing a
// player meets is the starting city. This check exists because half of that city's shops went
// missing and every check in the repository stayed green - tools/bigscore.mjs reads errand jobs,
// which depend on where each seed happens to start, and it went UP while the shops went down.
//
// What happened, and why this check asks it in two ways. city/world.js scores each district against
// the shape of the ground (`HOME`/`suit`/`fit`), and the share a district ends up with is decided by
// the WIDTH of its tolerances against the SPREAD of the ground it is scored over. So the table was a
// fit to one population and one option list, and the starting city is neither: it uses region.js's
// five-district `layouts`, not world.js's eight-entry `areas`, and its land stands higher and
// steeper than the map's average. Sunset Strip - the narrowest tolerances in the table, and 57% of
// the city's shops - fell to 2.5% of the starting city against the 20% a blind pick gave it, and the
// districts that took its place place no shops at all.
//
// Measured over the fixed window below (13 seeds x +-10 chunks = 5,733 chunks), with nothing else
// changed:
//
//      2,347 shop items   the last pushed commit before the overhaul (bf4cde1)
//      1,131              the overhaul, with the scores read raw
//      2,080              the scores balanced against the land nearby
//
// SO SECTION 1 COUNTS THE SHOPS and section 2 asks WHY, because a count alone would also go red if
// somebody simply stopped drawing shops, and the two faults want different fixes. Section 2 takes no
// list of districts on trust: it asks region.js which districts each seed's starting region is made
// of, by standing in for the picker and watching what it is handed, and then asks whether each of
// them got a fair share of that region. A district that is nearly absent from the city it is part of
// is the fault, whatever its name - no district is named anywhere in this file.
import assert from 'node:assert/strict'
class Shape {scale(){}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {generate,zone}=await import('../city/world.js')
const {openAt}=await import('../city/shops.js')
const {region,useSuit}=await import('../city/region.js')

// --- 1: the starting city has shops in it ---------------------------------------------------------
// A FIXED window, so that the start positions moving cannot confound it: the same 13 seeds and the
// same +-10 chunks, before and after any change. The floor is 1,700 - comfortably under the 2,080
// measured and under the 2,347 the pre-overhaul world had, and well over the 1,131 that sent
// somebody looking. It is a floor on CONTENT, not a target: more is always fine.
const SEEDS=[413,42,77,1,2,3,4,5,6,7,8,9,10]
const FLOOR=1700
let shops=0,open=0,chunks=0
for(const seed of SEEDS)for(let i=-10;i<=10;i++)for(let j=-10;j<=10;j++){
 chunks++
 for(const o of generate(seed,i,j).items){if(!o.shop)continue;shops++;if(openAt(o,13))open++}
}
assert.equal(chunks,5733,'the window is meant to be 13 seeds x 21 x 21 chunks and it is '+chunks)
assert(shops>=FLOOR,'only '+shops+' shop items in the starting cities of '+SEEDS.length+' seeds ('
 +chunks+' chunks), against a floor of '+FLOOR+' - the pre-overhaul world had 2,347 and a world whose '
 +'district scores were read raw had 1,131. A start with nothing open in it is the opposite of a world '
 +'filled with life. Section 2 below says whether the districts that carry shops are still being '
 +'chosen for the starting city; if it is green, look at what places the shops instead.')
assert(open>=FLOOR*.7,'only '+open+' of '+shops+' shop items are open at 13:00')

// --- 2: every district the starting city is made of gets a share of it ----------------------------
// The shares first, with the real picker, over the starting region of each seed...
const POOL=[413,42,77,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30]
const tally=new Map()
for(const seed of POOL){
 const t=new Map()
 for(let i=-9;i<=9;i++)for(let j=-9;j<=9;j++){
  let z;try{ z=zone(seed,i,j) }catch(e){ continue }
  t.set(z,(t.get(z)||0)+1)
 }
 tally.set(seed,t)
}
// ...and only then stand in for the picker, to learn WHICH districts each region is made of. This way
// round on purpose: a recorder that answers blindly must never run before the real measurement, or
// the blind answers are what gets measured (and world.js remembers a block's district once it has
// been asked). The starting region asks for every chunk and remembers nothing, so it is safe here.
const lists=new Map()
useSuit((options,seed,i,j,h)=>{lists.set(seed,options);return options[h%options.length]})
for(const seed of POOL)for(let i=-9;i<=9;i++)for(let j=-9;j<=9;j++){try{ zone(seed,i,j) }catch(e){}}
assert.equal(lists.size,POOL.length,'only '+lists.size+' of '+POOL.length+' starting regions handed the '
 +'picker a list of districts - this check cannot judge a region it never saw chosen')

// Pooled by the LAYOUT a region uses, because the three layouts are three different lists and each
// has its own fair share. A district named twice in a list is owed twice as much.
const FLOOR_SHARE=.5, CEILING_SHARE=2.0
const pools=new Map()
for(const seed of POOL){
 const k=region(seed).kind
 let p=pools.get(k)
 if(!p){p={list:lists.get(seed),count:new Map(),total:0};pools.set(k,p)}
 for(const [z,n] of tally.get(seed)){p.count.set(z,(p.count.get(z)||0)+n);p.total+=n}
}
const bad=[],rows=[]
for(const [k,p] of [...pools].sort()){
 const owed=new Map()
 for(const o of p.list)owed.set(o,(owed.get(o)||0)+1)
 // the share the list's own districts hold between them, split by how many entries each one has
 let held=0
 for(const o of owed.keys())held+=p.count.get(o)||0
 const each=held/p.list.length
 for(const [o,n] of owed){
  const got=p.count.get(o)||0, want=each*n, ratio=got/want
  rows.push('  layout '+k+'  '+o.padEnd(14)+' '+(got/p.total*100).toFixed(1)+'% of the region, '
   +ratio.toFixed(2)+' x its share')
  if(ratio<FLOOR_SHARE||ratio>CEILING_SHARE)
   bad.push('layout '+k+': '+o+' gets '+(got/p.total*100).toFixed(1)+'% of the starting city, '
    +ratio.toFixed(2)+' x the '+(want/p.total*100).toFixed(1)+'% a blind pick would have given it')
 }
}
assert(!bad.length,'a district the starting city is MADE OF is not getting a fair share of it. The '
 +'tolerances in world.js HOME decide a district\'s share by their WIDTH against the spread of the '
 +'ground, so a table fitted on one option list and one population does not carry over to another - '
 +'and the starting region uses a list of its own, on land that stands higher and steeper than the '
 +'map\'s average. Allowed: '+FLOOR_SHARE+' to '+CEILING_SHARE+' times a blind pick\'s share.\n  '
 +bad.join('\n  ')+'\n\nall of it:\n'+rows.join('\n'))

console.log('high street: '+shops+' shop items in '+chunks+' chunks of starting city over '+SEEDS.length
 +' seeds ('+open+' open at 13:00), floor '+FLOOR+'; and over '+POOL.length+' seeds every district the '
 +'three starting layouts are made of holds '+FLOOR_SHARE+'-'+CEILING_SHARE+' x a blind pick\'s share of '
 +'its city')
for(const r of rows)console.log(r)
