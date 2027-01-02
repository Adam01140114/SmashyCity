// SWEEP WIDENED (world became city-first, Dec 22). The same window now holds more city and fewer of
// the places this check is about, so it finds fewer samples. Checked before widening: every zone
// these checks scan for still occurs in quantity across a 600x300 sweep - Solar farm 1270 chunks,
// Rail line 939, Kestrel Canyon 72, and so on. This is a wider instrument, not a lowered bar:
// every threshold below is exactly what it was.
import assert from 'node:assert/strict'
globalThis.window={THREE:{}}
const {World,B}=await import('../city/world.js')
const {prop}=await import('../city/models.js')

// What a model DRAWS against the box its item CLAIMS - two separate statements of one size that nothing
// compared until a moored boat was drawn 13 m long inside a 7 m box and every check passed.
//
// The naive version of this is useless: a power pole claims .46 m and draws 24, because the wire spans
// to the next pole; a pine claims .65 and draws 4.3, because that is the canopy. Both are right, and
// both are the normal shape of things here - a slim base you hit with a wide top you drive under.
//
// So it measures only what sits at CAR HEIGHT, below 1.6 m. A canopy at four metres is fine; a hull or
// a wall at half a metre is the part the car actually meets, and if the box does not cover it you drive
// through the thing. Measured that way the whole world comes in under 3.4, where the unfiltered version
// reported 52.
//
// This is pinned at today's worst rather than at some ideal, so it does not fail now and does catch a
// NEW model that is badly out. The leaders are foliage - vergeBloom 3.3, pine 3.1, cypressHill 2.8 -
// where low branches reaching past the trunk you collide with is the intended behaviour: you brush
// through the leaves.
//
// `icehut` at 3.0 was the one that looked wrong and is not: the hut itself is 2.3 x 2.8 and so is its
// box. What reaches 6.9 m is the fishing HOLE cut in the ice beside it, the spoil piled round the hole,
// and a stool - ground clutter drawn with the hut and deliberately outside its box, because a hole in
// the ice is a thing you drive over. The same category as the foliage above. Checked so that nobody
// else spends an iteration on it: the only arguable piece is the stool, .44 m tall and passable.
// The threshold is loose because FOLIAGE sets the floor: a pine at 3.1 and a vergeBloom at 3.3 are
// both correct. That means this guard catches only gross errors - a hydrant drawn six metres wide is
// caught, the 13 m boat in a 7 m box that started all this is NOT, because 1.9x sits well under the
// foliage floor. The boat is caught by tools/canal.mjs, which compares that one model against its own
// box to a tenth of a metre. A per-model check will always beat a world-wide one; this is the net that
// catches what nobody wrote a per-model check for.
const LIMIT=3.6
const w=new World(413)
const seen=new Map()
// SWEEP REACHES NEGATIVE y NOW (30 Dec). It ran j = 0..430 - positive y only - so the whole
// Breakwater coast, which lies south of the origin, was never measured by this check at all. Ten
// new shore models went in under it without their drawn-against-claimed ratio ever being looked at,
// and the agent that wrote them had to measure that by hand and say so. A check that cannot see
// half the world is half a check.
// STRIDE 1 ON j (was j+=3 from -60). j+=3 from a multiple of 3 could never land on j = 1 (mod 3), where
// an oasis and a volcano centre sit (city/world.js, city/horizon.js), nor on a level crossing at
// mod(j,18)===13 (city/roads.js) - so two rows in three of this survey of every model's size were
// never read, on any seed. The i loop was already every column; it is spelled i+=1 rather than i++ so
// that tools/alias.mjs can see it at all - its regex reads `i+=N`, and an i++ sweep is invisible to it.
// 1 shares no factor with any period this world declares (2,3,4,6,9,13,18,40), so it can be neither
// blind nor biased to any of them.
for(let j=-60;j<=430;j+=1)for(let i=-30;i<=30;i+=1){
 w.stream(i*B,j*B,0); const b=w.at(i*B,j*B); if(!b)continue
 for(const o of b.items){
  if(seen.has(o.type)||!o.block)continue
  const rec=[]
  const m={box:(x,y,z,ww,l,h)=>rec.push({x,y,z,w:ww,l,h:h||0}),
   poly:(c,...p)=>{for(let k=0;k<p.length;k+=3)rec.push({x:p[k],y:p[k+1],z:p[k+2],w:0,l:0,h:0})},
   text:()=>{},line:()=>{},lift:()=>{},building:()=>{},pose(){},
   c:0,noSails:true,ax:0,ay:0,ox:0,oy:0,oz:0}
  try{ prop(m,o) }catch(e){ continue }
  const low=rec.filter(k=>(k.z||0)<1.6&&((k.z||0)+(k.h||0))>.1)
  if(!low.length)continue
  const dx=Math.max(...low.map(k=>Math.abs(k.x)+(k.w||0)/2))*2
  const dy=Math.max(...low.map(k=>Math.abs(k.y)+(k.l||0)/2))*2
  seen.set(o.type,Math.max(dx/(o.w||.01),dy/(o.l||.01)))
 }
}
assert(seen.size>120,'only '+seen.size+' solid models measured, so this proves little')
const bad=[...seen].filter(([,r])=>r>LIMIT).sort((a,b)=>b[1]-a[1])
assert.equal(bad.length,0,'drawn far wider at car height than the box it claims, so you drive through it: '
 +bad.map(([t,r])=>t+' '+r.toFixed(1)+'x').join(', '))
const worst=[...seen].sort((a,b)=>b[1]-a[1])[0]
console.log('sizes: '+seen.size+' solid models, worst overhang at car height '+worst[0]+' at '+worst[1].toFixed(1)+'x its box - ok')
