// SWEEP WIDENED (world became city-first, Dec 22). The same window now holds more city and fewer of
// the places this check is about, so it finds fewer samples. Checked before widening: every zone
// these checks scan for still occurs in quantity across a 600x300 sweep - Solar farm 1270 chunks,
// Rail line 939, Kestrel Canyon 72, and so on. This is a wider instrument, not a lowered bar:
// every threshold below is exactly what it was.
// The Tulip fields' beds.
//
// 45 chunks called 'Tulip fields' and not one tulip in them: the farm fence, the marker posts and the
// telegraph line that every other field has, a windmill every third chunk, and plain grass from the road
// out. What a bulb field looks like from a road is long parallel strips of flat solid colour, so that is
// what goes there.
//
// The two things that can quietly go wrong: a bed laid over the road or the fence, which the eye reads as
// a painting error, and two beds of the same colour side by side, which stops the stripes being stripes.
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {World,B,generate} from '../city/world.js'
import {FIRST,BEDS,PITCH,WIDE,LONG,SORTS} from '../city/tulips.js'

// No name this file draws may be a name the rest of the city already uses: tulipsModel sits in the same
// dispatch chain as every other prop, so a shared name means one quietly replaces the other. 'fence' did
// it to the orchards and 'bollard' nearly did it to Port Luma.
{
 const src=await readFile(new URL('../city/tulips.js',import.meta.url),'utf8')
 const mine=[...new Set([...src.matchAll(/o\.type===?'([a-z]+)'|type:'([a-z]+)'/g)].map(m=>m[1]||m[2]))]
 assert(mine.length,'the check can no longer tell which types tulips.js draws')
 const dir=new URL('../city/',import.meta.url)
 // (models.js and third.js name every type in the game because they dispatch on them, and
 //  catalogue.js is the model catalogue's list - city/catalogue.js draws nothing at all)
 for(const f of await readdir(dir)){
  if(!f.endsWith('.js')||f==='tulips.js'||f==='models.js'||f==='third.js'||f==='catalogue.js')continue
  const other=await readFile(new URL(f,dir),'utf8')
  for(const t of mine)
   assert(!new RegExp("'"+t+"'").test(other),"tulips.js draws '"+t+"' and so does "+f+", so one replaces the other")
 }
}

// The beds must not reach the roads at the chunk edges, nor the field boundary the verge puts at u=15.
assert(FIRST-WIDE/2>16.5,'the first bed at u='+FIRST+' overlaps the fence the verge lays at u=15')
assert(FIRST+(BEDS-1)*PITCH+WIDE/2<B-7,'the last bed runs into the road at the far edge of the chunk')
assert(WIDE<PITCH,'the beds touch, so no grass shows between them and the stripes merge')
assert(SORTS.length>2,'with two colours or fewer the beds cannot avoid repeating along a row')

let chunks=0,beds=0,offGrass=0
const cols=new Map()
for(const seed of [7,2,11]){
 const w=new World(seed)
 for(let i=-32;i<=32;i++)for(let j=-12;j<=380;j++){
  const b=generate(seed,i,j)
  const bed=b.items.filter(o=>o.type==='tulipbed')
  if(b.zone!=='Tulip fields'){
   assert.equal(bed.length,0,'a tulip bed in '+b.zone+', which is not the tulip fields')
   continue
  }
  chunks++
  assert.equal(bed.length,BEDS,b.id+' has '+bed.length+' beds, not '+BEDS)
  bed.sort((a,c)=>a.x-c.x)
  for(let k=0;k<bed.length;k++){
   const o=bed[k]
   beds++
   cols.set(o.style,(cols.get(o.style)||0)+1)
   // Both long edges and both ends, not just the middle: a bed is 3.8 x 33 m and the point it is pinned
   // to can sit on grass while a third of it lies in the road.
   for(const dx of [-WIDE/2,0,WIDE/2])for(const dy of [-LONG/2+.3,0,LONG/2-.3]){
    const s=w.surface(o.x+dx,o.y+dy)
    if(s!=='grass'){offGrass++}
   }
   assert.equal(o.block,false,'a tulip bed you cannot drive through at '+b.id)
   assert(o.h<.6,'the beds at '+b.id+' are '+o.h+' m tall, which is a hedge not a crop')
   if(k)assert.notEqual(o.style,bed[k-1].style,'two beds the same colour side by side at '+b.id)
   if(k)assert(Math.abs(o.x-bed[k-1].x)>=WIDE,'two beds overlap at '+b.id)
  }
 }
}
assert(chunks>60,'only '+chunks+' tulip chunks were seen, so none of this is really tested')
assert.equal(beds,chunks*BEDS,'some tulip chunks lost their beds')
assert.equal(offGrass,0,offGrass+' bed corners are off the grass, in the road or the verge')
// Every colour the growers plant should actually turn up, and none should dominate.
assert.equal(cols.size,SORTS.length,'only '+cols.size+' of '+SORTS.length+' colours are ever planted')
for(const [k,v] of cols)assert(v>beds/SORTS.length*.6,'colour '+k+' is planted '+v+' times out of '+beds)
console.log('tulips: '+chunks+' chunks of bulb field, '+beds+' beds in '+cols.size+' colours, none repeating along a row, every corner on grass - ok')
