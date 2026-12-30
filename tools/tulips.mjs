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

// ONE FILE DRAWS IT, A DIFFERENT FILE PLACES IT, AND EXACTLY ONE OF EACH.
//
// This block used to read "no other file in city/ contains the string 'tulipbed'", because tulipsModel
// lived in tulips.js and the fear was a second claim on the name quietly winning the dispatch - 'fence'
// did that to the orchards and 'bollard' nearly did it to Port Luma. Then the model moved out to
// city/models-garden.js, which is the whole point of the models-*.js split, and the old form forbade
// exactly that: it failed with "tulips.js draws 'tulipbed' and so does models-garden.js".
//
// The rule it was reaching for is the one below, and it is STRICTER than the string test, not looser.
// The string test could not tell a name that nothing draws from a name drawn once - a branch deleted
// in a refactor would have left it perfectly happy, with the beds placed in the world and invisible.
// This one counts the files that DRAW each type tulips.js places and insists on exactly one, and
// insists that one is not tulips.js, so the cut is a cut and not a copy.
{
 const dir=new URL('../city/',import.meta.url)
 const src=await readFile(new URL('tulips.js',dir),'utf8')
 const mine=[...new Set([...src.matchAll(/o\.type===?'([a-z]+)'|type:'([a-z]+)'/gi)].map(m=>m[1]||m[2]))]
 assert(mine.length,'the check can no longer tell which types tulips.js places')
 // How a file DRAWS a type, in every form this codebase uses: `t==='x'` in a models-*.js category
 // function, or `o.type==='x'` in a placer file that still draws its own props.
 const drawsIt=(text,t)=>new RegExp("(?:^|[^.\\w])(?:t|o\\.type)\\s*===?\\s*'"+t+"'").test(text)
 const files=(await readdir(dir)).filter(f=>f.endsWith('.js'))
 for(const t of mine){
  const drawn=[]
  for(const f of files){
   // models.js and third.js dispatch on every name in the game and catalogue.js is only a list of
   // them; none of the three draws a prop itself.
   if(f==='models.js'||f==='third.js'||f==='catalogue.js')continue
   if(drawsIt(await readFile(new URL(f,dir),'utf8'),t))drawn.push(f)
  }
  assert.equal(drawn.length,1,"'"+t+"' is drawn by "+(drawn.length?drawn.length+' files ('+drawn.join(', ')+'), so one of them replaces the others':'no file at all, so tulips.js places something the world never draws'))
  assert.notEqual(drawn[0],'tulips.js',"'"+t+"' is drawn in tulips.js, the file that places it - the model was meant to be CUT out to a city/models-*.js category file, not left behind beside its placer")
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
