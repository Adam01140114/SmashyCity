// The sweep below was widened when the world became city-first: the same window now holds more
// city and fewer of the places these checks are about, so it finds fewer samples. The world's
// make-up INSIDE those biomes did not change - snow regions are still 4.3% of the world and 80%
// of their chunks are snow country - so this is a wider instrument, not a lowered bar. Every
// threshold below is exactly what it was.
// The River's staithes and rowing boats.
//
// The medieval country's river: 192 chunks whose only furniture was the farm fence and marker posts of
// the fields either side. Its cross-section is the Grand canal's exactly, so the shape of the answer is
// the same and the furniture is not - a river running past a castle, a village and an oak wood gets
// timber, not iron bollards and painted narrowboats.
//
// Three things this measures that nothing else would:
//   - the channel, out of `surface()` rather than out of a constant in the source;
//   - that a landing straddles its bank, water under the far end and grass under the near one, which is
//     and that REACH of it is over the water, which is the part a sign error quietly swaps;
//   - that each model is BUILT to the size and on the axis its item DECLARES. A sign once came out 0.3 m
//     wide and 5.4 m long - correct geometry, turned ninety degrees, lettering on an edge - and nothing
//     headless could see it. `riversideModel` only ever calls box(), so a stub that records the calls
//     measures the model without needing the real mesher, which lives inside third.js and wants THREE.
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {World,B,generate} from '../city/world.js'
import {riversideModel,WATER,DECK,BOAT,BERTH,REACH} from '../city/riverside.js'

// No name this file draws may be one the rest of the city already draws: every prop model sits in one
// dispatch chain. 'jetty' is breakwater.js's and 'skiff' is alder.js's, which is why these are not those.
// (A NAME IS ONLY TAKEN WHEN SOMETHING ELSE DRAWS IT. This used to grep the other files for the bare
// string, and that goes wrong as soon as a file simply NAMES a type without drawing it: civic.js keeps a
// NOWORKS set of the things that need no groundworks, 'mooring' is in it because a mooring post has none,
// and this check called that a stolen name and failed. What matters is the dispatch chain - two model
// functions answering to one name - so what is looked for in the other files is the test a model function
// makes, o.type==='x', and not a mention.)
{
 const src=await readFile(new URL('../city/riverside.js',import.meta.url),'utf8')
 const mine=[...new Set([...src.matchAll(/o\.type===?'([a-z]+)'|type:'([a-z]+)'/g)].map(m=>m[1]||m[2]))]
 assert(mine.length>=2,'the check can no longer tell which types riverside.js draws')
 const dir=new URL('../city/',import.meta.url)
 for(const f of await readdir(dir)){
  if(!f.endsWith('.js')||f==='riverside.js'||f==='models.js'||f==='third.js'||f==='catalogue.js')continue
  const other=await readFile(new URL(f,dir),'utf8')
  for(const t of mine)
   assert(!new RegExp("o\\.type===?'"+t+"'").test(other),"riverside.js draws '"+t+"' and so does "+f)
 }
}

// What each model actually builds, measured off the box() calls it makes.
function built(o){
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
 const m={
  ox:0,oy:0,oz:0,pose(){},
  box(x,y,z,w,l,h){
   for(const [a,c,s] of [[0,x,w],[1,y,l],[2,z,h]]){lo[a]=Math.min(lo[a],c-s/2);hi[a]=Math.max(hi[a],c+s/2)}
  },
  poly(){},text(){},line(){}
 }
 assert(riversideModel(m,o),'the model refused to draw a '+o.type)
 assert(hi[0]>-Infinity,'the model drew nothing for a '+o.type)
 return {x:hi[0]-lo[0],y:hi[1]-lo[1],z:hi[2]-lo[2]}
}
{
 const s=built({type:'staithe',w:DECK[1],l:DECK[0],h:.9,face:1})
 // A landing reaches OUT over the water, so it is long across the bank (x) and narrow along it (y).
 assert(Math.abs(s.x-DECK[1])<.6,'the staithe is built '+s.x.toFixed(1)+' m across and declares '+DECK[1])
 assert(Math.abs(s.y-DECK[0])<.6,'the staithe is built '+s.y.toFixed(1)+' m along and declares '+DECK[0])
 assert(s.x>s.y,'the staithe is built wider than it is long, so it runs along the bank instead of out over the water')
 const r=built({type:'rowboat',w:BOAT[0],l:BOAT[1],h:.6,style:0})
 assert(Math.abs(r.y-BOAT[1])<.8,'the rowboat is built '+r.y.toFixed(1)+' m long and declares '+BOAT[1])
 assert(r.y>r.x*1.8,'the rowboat is '+r.x.toFixed(1)+' x '+r.y.toFixed(1)+', which is a raft not a boat')
 assert(r.x<=BOAT[0]+.6,'the rowboat is built '+r.x.toFixed(1)+' m in the beam and declares '+BOAT[0])
}

// The channel, out of the ground rather than out of the source.
{
 const w=new World(7)
 let b=null
 for(let i=-40;i<=40&&!b;i++)for(let j=-40;j<=420;j++){const c=generate(7,i,j);if(c.zone==='River'){b=c;break}}
 assert(b,'no River chunk found at all')
 const STEP=.05;let lo=null,hi=null
 for(let u=0;u<B;u+=STEP){if(w.surface(b.x+u,b.y+24)==='water'){if(lo===null)lo=u;hi=u}}
 assert(lo!==null,'the River has no water across it')
 assert(Math.abs(lo-WATER[0])<=STEP,'the ground puts the bank at u='+lo.toFixed(2)+' and riverside.js says '+WATER[0])
 assert(Math.abs(hi+STEP-WATER[1])<=STEP,'the ground puts the far bank at u='+(hi+STEP).toFixed(2)+' and riverside.js says '+WATER[1])
 assert(BERTH-BOAT[0]/2>.3,'a boat moored '+BERTH+' m out overlaps the bank')
 assert(REACH<DECK[1],'the staithe reaches further over the water than it is long, so none of it is on land')
 // An absolute floor as well as the relative one: the overhang check above compares against REACH, so it
 // moves with the code and cannot see REACH itself shrink. A landing you cannot step off onto a boat is
 // not a landing - the boats moor BERTH out, so it has to reach most of that way.
 assert(REACH>BERTH*.8,'the landing reaches '+REACH+' m over water and the boats moor '+BERTH+' m out')
 assert(REACH>2,'a '+REACH+' m overhang is a step, not a landing')
}

let chunks=0,staithes=0,boats=0,withLanding=0
for(const seed of [7,2,11]){
 const w=new World(seed)
 for(let i=-40;i<=40;i++)for(let j=-40;j<=420;j++){
  const b=generate(seed,i,j)
  const mine=b.items.filter(o=>o.type==='staithe'||o.type==='rowboat')
  if(b.zone!=='River'){
   assert.equal(mine.length,0,'riverside furniture in '+b.zone+', which is not the river')
   continue
  }
  chunks++
  const mid=b.x+(WATER[0]+WATER[1])/2
  const land=b.items.filter(o=>o.type==='staithe')
  assert(land.length<=1,b.id+' has '+land.length+' landings')
  if(land.length)withLanding++
  for(const o of land){
   staithes++
   // The end nearer the middle of the river must be over water and the far end on grass. This is what
   // was backwards: `out` was up in u on both banks, and the river is BELOW the east bank's edge.
   const wet=o.x+(mid>o.x?1:-1)*(o.w/2-.4),dry=o.x+(mid>o.x?-1:1)*(o.w/2-.4)
   assert.equal(w.surface(wet,o.y),'water','a landing at '+b.id+' has its far end on '+w.surface(wet,o.y))
   assert.equal(w.surface(dry,o.y),'grass','a landing at '+b.id+' has its shore end on '+w.surface(dry,o.y))
   // And REACH of it over the water, not REACH of it on the grass. Flipping the sign of `out` leaves a
   // landing that still straddles its bank - the deck is long and the offset small - and silently swaps
   // 3.1 m of overhang for 2.5 m. A check on 'does it straddle' passes either way; this one does not.
   const edge=mid>o.x?o.x+o.w/2:o.x-o.w/2  // the far end, in the water
   const bank=mid>o.x?WATER[0]:WATER[1]
   const over=Math.abs((b.x+bank)-(o.x-(mid>o.x?-1:1)*o.w/2))
   assert(Math.abs(over-REACH)<.25,'a landing at '+b.id+' overhangs the water by '+over.toFixed(1)+' m, not '+REACH)
  }
  for(const o of b.items.filter(o=>o.type==='rowboat')){
   boats++
   assert(land.length,'a boat moored at '+b.id+' with nothing to tie it to')
   for(const d of [-o.l/2+.3,0,o.l/2-.3])
    assert.equal(w.surface(o.x,o.y+d),'water','a boat at '+b.id+' is aground '+d.toFixed(1)+' m along')
   for(const s of [-1,1])
    assert.equal(w.surface(o.x+s*o.w/2,o.y),'water','a boat at '+b.id+' is over the bank side-on')
  }
 }
}
assert(chunks>100,'only '+chunks+' river chunks were seen, so none of this is really tested')
// About one chunk in three: enough that you come across them, not so many that it reads as a marina.
assert(withLanding>chunks*.2&&withLanding<chunks*.5,'landings in '+withLanding+' of '+chunks+' chunks')
assert(boats>staithes*.5,'only '+boats+' boats for '+staithes+' landings')
console.log('river: '+chunks+' chunks, '+staithes+' timber landings straddling the bank, '+boats+' boats afloat beside them, both models built to the size they declare - ok')
