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
import {bedRow,PITCH,WIDE,SORTS} from '../city/tulips.js'
import {TERRAIN} from '../city/terrain.js'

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

// THE BEDS MUST NOT REACH THE ROADS, and these two assertions used to say so with the wrong numbers.
// They were `FIRST-WIDE/2 > 16.5` and `last edge < B-7`: 16.5 was the verge's field boundary at 15
// plus slack and B-7 was the far road at 41.4 minus slack, and both of those are the 6.6 m carriageway
// written down as a result. At 9.9 the far road reaches 38.1 and `B-7` is 41 - three metres of tarmac
// the old assertion called clear, which is exactly why it stayed green while every bed in the world
// had an end in the road (the sampling below is what finally said so, 29,016 corners' worth). Both
// limits come off TERRAIN.roadEdge now, so a widening turns these red rather than the sweep.
const ROW=bedRow()
const {beds:BEDS,first:FIRST,long:LONG}=ROW
assert(FIRST-WIDE/2>ROW.bound,'the first bed reaches u='+(FIRST-WIDE/2).toFixed(2)+' and the verge '
 +'lays its field boundary at u='+ROW.bound.toFixed(2)+' - the bed is over the fence')
assert(FIRST+(BEDS-1)*PITCH+WIDE/2<ROW.posts,'the last bed reaches u='
 +(FIRST+(BEDS-1)*PITCH+WIDE/2).toFixed(2)+' and the verge stands its marker posts at u='
 +ROW.posts.toFixed(2)+' - the bed is laid through them')
assert(FIRST-WIDE/2>TERRAIN.roadEdge&&FIRST+(BEDS-1)*PITCH+WIDE/2<B-TERRAIN.roadEdge,
 'the bed row runs u='+(FIRST-WIDE/2).toFixed(2)+' to '+(FIRST+(BEDS-1)*PITCH+WIDE/2).toFixed(2)
 +' and the carriageways reach '+TERRAIN.roadEdge+' and '+(B-TERRAIN.roadEdge)+' - a bed is in the road')
assert(LONG/2<24-TERRAIN.roadEdge,'the beds are '+LONG+' m long and centred on the chunk, so they run '
 +(24-LONG/2).toFixed(2)+' to '+(24+LONG/2).toFixed(2)+' against carriageways at '+TERRAIN.roadEdge
 +' and '+(B-TERRAIN.roadEdge)+' - both ends of every bed are in the road across the chunk')
assert(BEDS>=3,'the field holds only '+BEDS+' beds, which is not a set of stripes')
assert(WIDE<PITCH,'the beds touch, so no grass shows between them and the stripes merge')
assert(SORTS.length>2,'with two colours or fewer the beds cannot avoid repeating along a row')

let chunks=0,beds=0,offGrass=0,inFurniture=0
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
   // AND NOT THROUGH WHAT THE VERGE ALREADY STOOD IN THIS FIELD. city/tulips.js derives where the
   // row goes from city/verge.js's two lines - the field boundary and the far marker posts - and
   // both of those are verge.js's own numbers, so this reads them back off the chunk rather than
   // trusting that the two files still agree. The verge lays its boundary as a RUN of sections and
   // its posts as a run too, so a line is anything standing in three or more places at one u; a lone
   // bale or windmill in the middle of a field is not a line and a bed may be laid past it.
   const runs=new Map()
   for(const q of b.items){
    if(q.type==='tulipbed')continue
    const u=Math.round((q.x-b.x)*4)/4
    runs.set(u,(runs.get(u)||0)+1)
   }
   for(const [u,n] of runs){
    if(n<3)continue
    if(Math.abs(u-(o.x-b.x))<WIDE/2){inFurniture++
     assert.fail('a tulip bed at u='+(o.x-b.x).toFixed(2)+' in '+b.id+' is laid straight through the '
      +'line of '+n+' things the verge stands at u='+u+' - the bed row and the verge no longer agree '
      +'about where the field is')}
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
assert.equal(offGrass,0,offGrass+" bed corner samples are off the grass, in the road or the verge - "
 +"that is "+(offGrass/(chunks*BEDS*9)*100).toFixed(1)+"% of the "+(chunks*BEDS*9)+" taken over "+chunks
 +" chunks, so read it as a layout fault counted many times rather than as that many faults")
// Every colour the growers plant should actually turn up, and none should dominate.
assert.equal(cols.size,SORTS.length,'only '+cols.size+' of '+SORTS.length+' colours are ever planted')
for(const [k,v] of cols)assert(v>beds/SORTS.length*.6,'colour '+k+' is planted '+v+' times out of '+beds)
console.log('tulips: '+chunks+' chunks of bulb field, '+beds+' beds in '+cols.size+' colours, none repeating along a row, every corner on grass - ok')
