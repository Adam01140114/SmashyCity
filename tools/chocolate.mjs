// SWEEP WIDENED AGAIN (an eighth biome, the bamboo forest, landed on 30 Dec). Adding a biome
// re-indexes BIOMES and re-cycles the twelve regions ringing the start, so the whole near-origin
// map is dealt again - this check's zone moved clean out of the window it was looking in and it
// failed with 'not found at all' while the zone was perfectly healthy a few regions further out.
// The window is wider; every threshold below is exactly what it was.
// SWEEP WIDENED (world became city-first, Dec 22). The same window now holds more city and fewer of
// the places this check is about, so it finds fewer samples. Checked before widening: every zone
// these checks scan for still occurs in quantity across a 600x300 sweep - Solar farm 1270 chunks,
// Rail line 939, Kestrel Canyon 72, and so on. This is a wider instrument, not a lowered bar:
// every threshold below is exactly what it was.
// The Chocolate river's marshmallows.
//
// The last of the five corridors to get anything on the water itself: the other four had their track,
// their moorings, their crust and their fishing huts while this one had a candy fence on the bank and
// nothing between the banks at all. What floats on a river of chocolate is marshmallows, in drifts.
//
// The same three measurements the other corridors taught: the channel out of `surface()`, every corner
// of every float on it rather than the point it is pinned to, and the model built to the size the item
// declares - measured off the box() calls, because that is the only thing that catches a shape turned.
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {World,B,generate} from '../city/world.js'
import {chocolateModel,WATER,EDGE,DRIFTS,PER,SIZE,RISE,SWEETS,FLOAT_REACH} from '../city/chocolate.js'
import {TERRAIN} from '../city/terrain.js'

{
 const src=await readFile(new URL('../city/chocolate.js',import.meta.url),'utf8')
 const mine=[...new Set([...src.matchAll(/o\.type===?'([a-z]+)'|type:'([a-z]+)'/g)].map(m=>m[1]||m[2]))]
 assert(mine.length,'the check cannot tell which types chocolate.js draws')
 const dir=new URL('../city/',import.meta.url)
 for(const f of await readdir(dir)){
  if(!f.endsWith('.js')||f==='chocolate.js'||f==='models.js'||f==='third.js'||f==='catalogue.js')continue
  const other=await readFile(new URL(f,dir),'utf8')
  for(const t of mine)assert(!new RegExp("'"+t+"'").test(other),"chocolate.js draws '"+t+"' and so does "+f)
 }
}

// The model, off its box() calls.
{
 const boxes=[]
 const m={ox:0,oy:0,oz:0,pose(){},poly(){},text(){},line(){},box:(x,y,z,w,l,h,c)=>boxes.push({x,y,z,w,l,h,c})}
 assert(chocolateModel(m,{type:'marshmallow',w:SIZE[1],l:SIZE[1]*.92,h:RISE,style:0}),'the model refused to draw one')
 const body=boxes.find(k=>Math.abs(k.w-SIZE[1])<.02&&Math.abs(k.h-RISE)<.02)
 assert(body,'no box is built at the marshmallow\'s declared size')
 // Pale, because the river is dark and that is the entire reason these are here.
 const ch=[(body.c&&parseInt(String(body.c).slice(1,3),16))||0,
  (body.c&&parseInt(String(body.c).slice(3,5),16))||0,(body.c&&parseInt(String(body.c).slice(5,7),16))||0]
 assert(Math.min(...ch)>150,'a marshmallow coloured '+body.c+', which will not show on chocolate')
 // Low in the water. A marshmallow standing a metre proud is a buoy.
 // Relative to RISE this says nothing, because the check imports RISE and it moves with the code - the
 // fourth time tonight for that trap. A marshmallow is a few centimetres of sweet floating in a river.
 assert(RISE>.1&&RISE<.5,'a marshmallow standing '+RISE+' m out of the chocolate is a buoy')
 assert(Math.max(...boxes.map(k=>k.z+k.h/2))<.6,'the floats stand too far out of the chocolate')
}

// The channel, out of the ground.
{
 const w=new World(7)
 let b=null
 for(let i=-45;i<=45&&!b;i++)for(let j=-60;j<=430;j++){const c=generate(7,i,j);if(c.zone==='Chocolate river'){b=c;break}}
 assert(b,'no Chocolate river chunk found at all')
 const STEP=.05;let lo=null,hi=null
 for(let u=0;u<B;u+=STEP){if(w.surface(b.x+u,b.y+24)==='water'){if(lo===null)lo=u;hi=u}}
 assert(lo!==null,'the Chocolate river has no chocolate in it')
 assert(Math.abs(lo-WATER[0])<=STEP+1e-6,'the ground puts the bank at u='+lo.toFixed(2)+' and chocolate.js says '+WATER[0])
 assert(Math.abs(hi+STEP-WATER[1])<=STEP+1e-6,'the ground puts the far bank at u='+(hi+STEP).toFixed(2)+' and chocolate.js says '+WATER[1])
 // A CLEARANCE IS ABOUT THE FLOAT, NOT THE PIN, and this assertion used to be about the pin: it asked
 // only that EDGE cleared half the biggest float, which a drift that SCATTERS its floats 3.4 m across
 // its centre overshoots by 1.7 m however wide the float is. Both faults this check has caught were
 // exactly that - a centre comfortably clear of something its own floats were sitting on - so what is
 // asserted now is the whole reach of a drift, which is the number chocolate.js itself derives its two
 // clearances from.
 assert(EDGE>=FLOAT_REACH,'a drift set '+EDGE+' m off the bank scatters floats '+FLOAT_REACH.toFixed(2)
  +' m from its centre, so its outer corner is '+(FLOAT_REACH-EDGE).toFixed(2)+' m over the bank')
 // and not so far off that every drift huddles down the middle of an eighteen-metre channel.
 assert(EDGE<(WATER[1]-WATER[0])/4,'drifts kept '+EDGE+' m off both banks leave only the middle')
 // The bridges at both ends of the chunk are decked to the carriageway's own half width, so the band
 // a drift may be pinned in has to clear that PLUS the reach, and still leave a river to drift in.
 assert(B-2*(TERRAIN.roadEdge+FLOAT_REACH)>6,'with a '+TERRAIN.roadEdge+' m carriageway decking each chunk '
  +'boundary and drifts reaching '+FLOAT_REACH.toFixed(2)+' m, there is no stretch of river left between '
  +'the two bridges to put one on')
 assert(SWEETS.length>1&&SIZE[0]<SIZE[1],'the drifts would be uniform')
}

let chunks=0,floats=0,withDrift=0
for(const seed of [7,2,11]){
 const w=new World(seed)
 for(let i=-45;i<=45;i++)for(let j=-60;j<=430;j++){
  const b=generate(seed,i,j)
  const mine=b.items.filter(o=>o.type==='marshmallow')
  if(b.zone!=='Chocolate river'){
   assert.equal(mine.length,0,'a marshmallow in '+b.zone+', which is not the chocolate river')
   continue
  }
  chunks++
  if(mine.length)withDrift++
  assert(mine.length<=DRIFTS*PER,b.id+' has '+mine.length+' floats, more than '+DRIFTS+' drifts of '+PER)
  for(const o of mine){
   floats++
   assert.equal(o.block,false,'a marshmallow you cannot drive through at '+b.id)
   // Every corner: a float is up to 1.5 m across and its pin can be on chocolate while a corner is not.
   for(const dx of [-o.w/2,0,o.w/2])for(const dy of [-o.l/2,0,o.l/2])
    assert.equal(w.surface(o.x+dx,o.y+dy),'water','a marshmallow at '+b.id+' aground on '+w.surface(o.x+dx,o.y+dy))
  }
 }
}
assert(chunks>40,'only '+chunks+' chocolate river chunks were seen')
assert(withDrift>chunks*.6,'only '+withDrift+' of '+chunks+' chunks have anything floating')
assert(floats>chunks*3,'only '+floats+' floats over '+chunks+' chunks, which is not a drift')
console.log('chocolate: '+chunks+' chunks, '+floats+' marshmallows adrift on '+withDrift+' of them, every corner on chocolate - ok')
