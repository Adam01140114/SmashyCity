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
//   - how far a landing really overhangs the water, measured out of `surface()` AT THAT LANDING. This
//     used to be two assertions: "the ground puts the bank at u=15 and riverside.js says 15", and then
//     an overhang worked out from that same constant. riverside.js WATER is read from
//     city/channels.js CH now, so the first was about to become one number agreeing with itself and
//     the second was never measuring the ground at all - it subtracted a constant from a position
//     derived from the same constant. Both are one measurement now, taken at the real waterline on
//     every landing's own row;
//   - that a landing straddles its bank, water under the far end and grass under the near one, and
//     that REACH of it is over the water, which is the part a sign error quietly swaps;
//   - that each model is BUILT to the size and on the axis its item DECLARES. A sign once came out 0.3 m
//     wide and 5.4 m long - correct geometry, turned ninety degrees, lettering on an edge - and nothing
//     headless could see it. `riversideModel` only ever calls box(), so a stub that records the calls
//     measures the model without needing the real mesher, which lives inside third.js and wants THREE.
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {World,B,generate} from '../city/world.js'
import {riversideModel,DECK,BOAT,BERTH,REACH} from '../city/riverside.js'
import {fillSpan,edgeFrom,firstChunk} from './channel.mjs'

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

// WHAT THE RIVER THE GROUND CUT WILL HOLD, measured rather than trusted.
//
// THE SCAN'S OWN ARITHMETIC COST THIS CHECK A SESSION ONCE AND IT IS WRITTEN DOWN IN ONE PLACE NOW.
// It read `for(let u=0;u<B;u+=STEP)` and failed with "the ground puts the bank at u=15.05 and
// riverside.js says 15" - a failure entirely of its own arithmetic, with nothing wrong in the world.
// Adding .05 to itself three hundred times gives 15.000000000000078, the generator's half-open `u>15`
// is false there, and the scan sees water one step late. Four of the five corridor checks carried that
// same loop and two of them papered it over with a `+1e-6`; tools/channel.mjs steps by MULTIPLYING
// (k*STEP, exact at every step that matters) and then bisects, once, for all five.
{
 const w=new World(7)
 const b=firstChunk(generate,7,'River',-40,40,-40,420)
 assert(b,'no River chunk found at all')
 const ch=fillSpan(w,b,'water')
 assert(ch,'the River has no water across it')
 // TWO LANDINGS MUST NOT MEET IN THE MIDDLE. One reaches REACH out from each bank, so a river the
 // ground cut narrower than twice that has a footbridge across it rather than two landings on it -
 // and a boat berthed off each bank needs its own water between them.
 assert(2*REACH<ch.width,'a landing reaches '+REACH+' m out from each bank of a river the ground '
  +'makes '+ch.width.toFixed(2)+' m wide, so the two of them meet over the middle')
 assert(ch.width>2*BERTH+BOAT[0],'a river '+ch.width.toFixed(2)+' m wide cannot hold a boat berthed '
  +BERTH+' m off each bank with its own '+BOAT[0]+' m of beam')
 assert(BERTH-BOAT[0]/2>.3,'a boat moored '+BERTH+' m out overlaps the bank')
 assert(REACH<DECK[1],'the staithe reaches further over the water than it is long, so none of it is on land')
 // An absolute floor as well as the relative one: the overhang check above compares against REACH, so it
 // moves with the code and cannot see REACH itself shrink. A landing you cannot step off onto a boat is
 // not a landing - the boats moor BERTH out, so it has to reach most of that way.
 assert(REACH>BERTH*.8,'the landing reaches '+REACH+' m over water and the boats moor '+BERTH+' m out')
 assert(REACH>2,'a '+REACH+' m overhang is a step, not a landing')
 console.log('river channel: the ground cut '+ch.width.toFixed(2)+' m of water, for landings reaching '
  +REACH+' m out from each bank and boats berthed '+BERTH+' m off')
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
  const land=b.items.filter(o=>o.type==='staithe')
  assert(land.length<=1,b.id+' has '+land.length+' landings')
  if(land.length)withLanding++
  for(const o of land){
   staithes++
   // A LANDING STRADDLES ITS BANK: one end over water, the other on grass. WHICH end is which is the
   // GROUND's answer now and not a bank worked out from a constant - nothing here needs to know which
   // side of the river this chunk's landing is on, which is what the sign error it was written for got
   // wrong. A landing with both ends wet is a raft and both ends dry is a platform in a field; exactly
   // one of each is the only thing a landing can be.
   const ends=[1,-1].map(s=>({s,x:o.x+s*(o.w/2-.4),surf:w.surface(o.x+s*(o.w/2-.4),o.y)}))
   const wet=ends.filter(e=>e.surf==='water'),dry=ends.filter(e=>e.surf==='grass')
   assert.equal(wet.length,1,'a landing at '+b.id+' has its ends on '+ends.map(e=>e.surf).join(' and ')
    +' - one of them has to be over the water')
   assert.equal(dry.length,1,'a landing at '+b.id+' has its ends on '+ends.map(e=>e.surf).join(' and ')
    +' - one of them has to be on the bank')
   // AND REACH OF IT OVER THE WATER, NOT REACH OF IT ON THE GRASS - measured from the waterline THE
   // GROUND PUTS UNDER THIS LANDING, bisected to a millimetre along the landing's own row. The old
   // version took the same number by subtracting riverside.js's own band from a position derived from
   // that same band, so it could only ever have caught the sign, and once the band came from CH it
   // could not have caught that either. Flipping the sign of `out` leaves a landing that still
   // straddles its bank - the deck is long and the offset small - and silently swaps 3.1 m of overhang
   // for 2.5 m. A check on 'does it straddle' passes either way; this one does not.
   const tip=o.x+wet[0].s*o.w/2                     // the far end, out over the water
   const over=edgeFrom(w,tip,o.y,-wet[0].s,'water',B/2)
   assert(over!==null,'a landing at '+b.id+' stands over water that reaches the far side of the chunk, '
    +'so there is no bank under its shore end to measure an overhang from')
   assert(Math.abs(over-REACH)<.25,'a landing at '+b.id+' overhangs the water by '+over.toFixed(2)
    +' m, not '+REACH)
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

// ---------------------------------------------------------------------------------------------------
// THE MARSH: ten wetland models along the river's banks and round the lake shore (city/riverside.js
// marshIn, drawn by city/models-n-wetland.js).
//
// Two things here that nothing else would see, and one of them is the whole reason the feature can be
// trusted:
//
//  1. ANYTHING AFLOAT IS REALLY AFLOAT. generate() runs before a chunk has neighbours, so marshIn
//     cannot call World.surface() - it uses lakeSurface() for the lake and the WATER band the block at
//     the top of this file already pins for the river. That is a shortcut, and a shortcut drifts. So
//     this walks every marsh item the world actually places and asks THE AUTHORITY, at the centre of
//     the box and at all four of its corners rather than only at the point it is pinned to: a reed bed
//     whose middle is in the water can still have a third of itself up the beach, which is the same
//     fault as the thirteen metre boat in the seven metre box.
//
//  2. THE MODEL TURNS WITH ITS SHORE. Every wetland model is written in one frame - +x along the
//     shore, +y toward the water - and o.axis turns it a quarter turn for a bank that runs the other
//     way. If that wrapper ever stops working the models still draw, still connect, still count the
//     right number of boxes and colours, and every boardwalk on an east-west shore lies ALONG the
//     beach instead of reaching out over the water. The same class of error as a sign 0.3 m wide and
//     5.4 m long with the lettering on an edge, and nothing headless would notice it.
{
 const {MARSH}=await import('../city/riverside.js')
 const {wetlandModel}=await import('../city/models-n-wetland.js')

 // 2 first, because it needs no world: build each model both ways round and insist the footprint swaps
 const foot=o=>{
  const lo=[Infinity,Infinity],hi=[-Infinity,-Infinity]
  const m={ox:0,oy:0,oz:0,pose(){},text(){},line(){},poly(){},
   box(x,y,z,bw,bl){lo[0]=Math.min(lo[0],x-bw/2);hi[0]=Math.max(hi[0],x+bw/2)
    lo[1]=Math.min(lo[1],y-bl/2);hi[1]=Math.max(hi[1],y+bl/2)}}
  assert(wetlandModel(m,o),'the wetland model refused to draw a '+o.type)
  return [hi[0]-lo[0],hi[1]-lo[1]]
 }
 for(const t of MARSH){
  const a=foot({type:t,x:3.25,y:7.5,w:3,l:5,h:1.4,axis:0,face:0,style:1})
  const b=foot({type:t,x:3.25,y:7.5,w:5,l:3,h:1.4,axis:1,face:0,style:1})
  assert(Math.abs(a[0]-b[1])<.6&&Math.abs(a[1]-b[0])<.6,
   t+' is drawn '+a.map(v=>v.toFixed(1)).join(' x ')+' on one shore and '+b.map(v=>v.toFixed(1)).join(' x ')
   +' on a shore running the other way. o.axis is meant to turn the model a quarter turn, so the two '
   +'should be each other swapped - as they stand, one of them is lying along the water instead of '
   +'reaching out over it, and nothing else here can see that')
 }
 // and the turn has to DO something: a model that ignored axis would pass the test above by symmetry
 {
  const a=foot({type:'boardwalk',x:3.25,y:7.5,w:1.8,l:5.2,h:1.3,axis:0,face:0,style:0})
  assert(a[1]>a[0]*1.8,'a boardwalk is drawn '+a[0].toFixed(1)+' x '+a[1].toFixed(1)
   +' - it is meant to reach OUT over the water, so it is long across the shore, not along it')
 }

 // 1. every placed item, against the ground itself
 let items=0,probes=0,afloat=0,ashore=0
 const seen=new Map()
 const w=new World(413)
 for(let i=-30;i<=30;i++)for(let j=-30;j<=30;j++){
  w.stream(i*B,j*B,0); const b=w.at(i*B,j*B); if(!b)continue
  for(const o of b.items||[]){
   if(!MARSH.includes(o.type))continue
   items++; seen.set(o.type,(seen.get(o.type)||0)+1)
   if(o.wet)afloat++; else ashore++
   for(const dx of [-1,0,1])for(const dy of [-1,0,1]){
    const x=o.x+dx*(o.w/2-.2),y=o.y+dy*(o.l/2-.2),s=w.surface(x,y)
    probes++
    if(o.wet)assert.equal(s,'water','a '+o.type+' at '+b.id+' has a corner on '+s+', not in the water')
    else if(o.type!=='boardwalk')
     assert(s!=='water'&&s!=='road'&&s!=='bridge',
      'a '+o.type+' at '+b.id+' has a corner on '+s+' - it is meant to stand on the wet ground')
   }
  }
 }
 assert(items>300,'only '+items+' marsh items were found, so none of this is really tested')
 assert(afloat>50&&ashore>50,'the marsh is '+afloat+' afloat and '+ashore+' ashore - one half of it '
  +'has stopped being placed, and a margin is both')
 // EVERY ONE OF THE TEN IS REALLY IN THE WORLD. A model that is placed nowhere is a model
 // tools/connected.mjs and tools/modelsplit.mjs skip for want of an example, and they say so by
 // saying nothing - which is how a weighting that drops a type to one in sixty ships unmeasured.
 const absent=MARSH.filter(t=>!seen.has(t))
 assert.equal(absent.length,0,'the marsh never places '+absent.join(', ')+', so nothing measures them')
 console.log('marsh: '+items+' wetland items over 61x61 chunks ('+afloat+' afloat, '+ashore
  +' on the wet ground), '+probes+' surface probes against World.surface() with none astray; all '
  +MARSH.length+' models placed ('+MARSH.map(t=>t+' '+seen.get(t)).join(', ')+') and each turns with its shore')
}
