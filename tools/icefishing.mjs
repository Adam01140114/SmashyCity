// SWEEP WIDENED AGAIN (an eighth biome, the bamboo forest, landed on 30 Dec). Adding a biome
// re-indexes BIOMES and re-cycles the twelve regions ringing the start, so the whole near-origin map
// is dealt again - and the Frozen river moved clean out of the window this check was looking in. It
// failed with "no Frozen river chunk found at all", which reads like a zone that has stopped being
// generated and was nothing of the kind: on seed 7 there are 96 Frozen river chunks and the nearest
// is at i=-36, sixteen columns outside the old i in [-20,20]. tools/chocolate.mjs hit the same wall
// the same day and was widened to i in [-45,45], j in [-60,430]; this is the same window, for the
// same reason. THE INSTRUMENT IS WIDER AND EVERY THRESHOLD BELOW IS EXACTLY WHAT IT WAS - the only
// numbers that changed are the two loop bounds.
//
// SWEEP WIDENED (world became city-first, Dec 22). The same window now holds more city and fewer of
// the places this check is about, so it finds fewer samples. Checked before widening: every zone
// these checks scan for still occurs in quantity across a 600x300 sweep - Solar farm 1270 chunks,
// Rail line 939, Kestrel Canyon 72, and so on. This is a wider instrument, not a lowered bar:
// every threshold below is exactly what it was.
// The Frozen river's ice fishing huts.
//
// The last corridor with nothing on it, and the widest: twenty-four metres of ice, with the snow banks
// and the road either side carrying the same furniture as the fields. What is on a frozen river in
// winter is people fishing through it.
//
// Three things worth measuring, learned from the four corridors before this one:
//   - the ice, out of `surface()` rather than out of a constant here;
//   - every corner of a hut on it, not just the point it is pinned to, and the hole beside it as well;
//   - the model built to the size and on the axis the item declares, measured off the box() calls, which
//     is what catches a thing turned ninety degrees - the fault no headless check could see until the
//     stub trick, and the one that put a sign's lettering on a 30 cm edge.
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {World,B,generate} from '../city/world.js'
import {iceFishingModel,ICE,CLEAR,HUT,HOLE,BANKS} from '../city/icefishing.js'
import {TERRAIN} from '../city/terrain.js'

// No name this file draws may be one the rest of the city already draws.
{
 const src=await readFile(new URL('../city/icefishing.js',import.meta.url),'utf8')
 const mine=[...new Set([...src.matchAll(/o\.type===?'([a-z]+)'|type:'([a-z]+)'/g)].map(m=>m[1]||m[2]))]
 assert(mine.length,'the check can no longer tell which types icefishing.js draws')
 const dir=new URL('../city/',import.meta.url)
 for(const f of await readdir(dir)){
  if(!f.endsWith('.js')||f==='icefishing.js'||f==='models.js'||f==='third.js'||f==='catalogue.js')continue
  const other=await readFile(new URL(f,dir),'utf8')
  for(const t of mine)assert(!new RegExp("'"+t+"'").test(other),"icefishing.js draws '"+t+"' and so does "+f)
 }
}

// What the model actually builds, off the box() calls it makes.
{
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
 const boxes=[]
 const m={ox:0,oy:0,oz:0,pose(){},poly(){},text(){},line(){},
  box(x,y,z,w,l,h){boxes.push({w,l,h});for(const [a,c,s] of [[0,x,w],[1,y,l],[2,z,h]]){lo[a]=Math.min(lo[a],c-s/2);hi[a]=Math.max(hi[a],c+s/2)}}}
 assert(iceFishingModel(m,{type:'icehut',w:HUT[0],l:HUT[1],h:HUT[2],style:0,face:1}),'the model refused to draw a hut')
 const x=hi[0]-lo[0],y=hi[1]-lo[1],z=hi[2]-lo[2]
 // The hut is deeper than it is wide, and the hole sits off to one side, so the built thing reaches
 // further across than the hut alone. Both still have to be the size the item declares, give or take.
 assert(Math.abs(y-(HUT[1]+.26))<.5,'the hut is built '+y.toFixed(1)+' m along and declares '+HUT[1])
 assert(x>HUT[0]&&x<HUT[0]+HOLE*3.2,'the hut and its hole span '+x.toFixed(1)+' m, which is not a hut with a hole beside it')
 assert(z>HUT[2]&&z<HUT[2]+1.4,'the hut is built '+z.toFixed(1)+' m tall and declares '+HUT[2])
 // Too loose to check only the outer extent - the roof overhangs and the door stands proud, so they
 // define the bounds whatever the walls do, and a body turned ninety degrees slips through. The box list
 // is right there: one of them must be the hut's body, at exactly the size the item declares.
 const body=boxes.find(k=>Math.abs(k.w-HUT[0])<.02&&Math.abs(k.l-HUT[1])<.02&&Math.abs(k.h-HUT[2])<.02)
 assert(body,'no box is built at the hut\'s declared '+HUT[0]+' x '+HUT[1]+' x '+HUT[2]+
  ' - built instead: '+boxes.slice(0,3).map(k=>k.w.toFixed(1)+'x'+k.l.toFixed(1)+'x'+k.h.toFixed(1)).join(', '))
}

// The ice, out of the ground.
{
 const w=new World(7)
 let b=null
 for(let i=-45;i<=45&&!b;i++)for(let j=-60;j<=430;j++){const c=generate(7,i,j);if(c.zone==='Frozen river'){b=c;break}}
 assert(b,'no Frozen river chunk found at all')
 const STEP=.05;let lo=null,hi=null
 for(let u=0;u<B;u+=STEP){if(w.surface(b.x+u,b.y+24)==='ice'){if(lo===null)lo=u;hi=u}}
 assert(lo!==null,'the Frozen river has no ice across it')
 // The probe accumulates floating point as it steps, so the tolerance carries an epsilon; the surface is
 // 'ice' strictly inside (12,36), so the first sample lands at 12.05 and the last at 35.95.
 assert(Math.abs(lo-ICE[0])<=STEP+1e-6,'the ground puts the ice edge at u='+lo.toFixed(2)+' and icefishing.js says '+ICE[0])
 assert(Math.abs(hi+STEP-ICE[1])<=STEP+1e-6,'the ground puts the far ice edge at u='+(hi+STEP).toFixed(2)+' and icefishing.js says '+ICE[1])
 // A hut set CLEAR inside the bank, half its width wide, with a hole beyond that, must still be on ice.
 // Absolute bounds as well as the relative ones: every assertion above compares the model against HUT,
 // which the check imports, so it moves with the code and cannot see HUT itself become the wrong size.
 // A hut is a thing a person sits inside out of the wind.
 assert(HUT[2]>1.7&&HUT[2]<3,'a '+HUT[2]+' m hut is a kennel or a barn, not something to sit in')
 assert(HUT[0]>1.4&&HUT[0]<4&&HUT[1]>1.4&&HUT[1]<4,'the hut is '+HUT[0]+' x '+HUT[1]+' m on plan')
 assert(HOLE>.5&&HOLE<2,'a '+HOLE+' m hole is not something you cut with an auger')
 assert(CLEAR>HUT[0]/2+HOLE*1.8,'a hut '+CLEAR+' m in from the bank puts its hole over the edge')
 assert(ICE[1]-ICE[0]>2*CLEAR+HUT[0],'the ice is too narrow for a hut set '+CLEAR+' m in from either bank')
 // AND ALONG THE CHUNK, WHERE THE ROADS ARE. A road runs down every chunk boundary and is bridged
 // across the river there, so the band a hut may stand in is bounded by the carriageway and not by a
 // number: the hut keeps BANKS metres of ice between its own corner and the tarmac. Asserted here as
 // well as sampled below, because the sweep can only catch a hut in the road once it reaches a chunk
 // that has one - and for two commits it reached none at all.
 assert(BANKS>1,'a hut set '+BANKS+' m off the bridge deck is close enough to be clipped by a car on it')
 assert(B-2*(TERRAIN.roadEdge+HUT[1]/2+BANKS)>6,'with a '+TERRAIN.roadEdge+' m carriageway bridging '
  +'each end of the chunk there is no stretch of ice left in the middle to put a '+HUT[1]+' m hut on')
}

let chunks=0,huts=0,withHut=0
for(const seed of [7,2,11]){
 const w=new World(seed)
 for(let i=-45;i<=45;i++)for(let j=-60;j<=430;j++){
  const b=generate(seed,i,j)
  const mine=b.items.filter(o=>o.type==='icehut')
  if(b.zone!=='Frozen river'){
   assert.equal(mine.length,0,'an ice hut in '+b.zone+', which is not the frozen river')
   continue
  }
  chunks++
  assert(mine.length<=1,b.id+' has '+mine.length+' huts')
  if(mine.length)withHut++
  for(const o of mine){
   huts++
   assert.equal(o.block,true,'a hut at '+b.id+' you drive straight through')
   // Every corner, not the pin: a hut is 2.3 x 2.8 m and its pin can be on ice while a corner is in snow.
   for(const dx of [-o.w/2,0,o.w/2])for(const dy of [-o.l/2,0,o.l/2])
    assert.equal(w.surface(o.x+dx,o.y+dy),'ice','a hut at '+b.id+' has a corner on '+w.surface(o.x+dx,o.y+dy))
   // And the hole cut beside it.
   assert.equal(w.surface(o.x+o.w/2+HOLE*.8,o.y),'ice','the hole at '+b.id+' is cut in '+w.surface(o.x+o.w/2+HOLE*.8,o.y))
   // Clear of the roads, which run across the chunk as well as along it.
   for(const d of [-o.l/2,o.l/2]){
    const s=w.surface(o.x,o.y+d)
    assert(s!=='road'&&s!=='bridge','a hut at '+b.id+' is in the road')
   }
  }
 }
}
assert(chunks>60,'only '+chunks+' frozen river chunks were seen, so none of this is really tested')
// About one chunk in three: enough to come across, not so many that the river reads as a village.
assert(withHut>chunks*.2&&withHut<chunks*.5,'huts in '+withHut+' of '+chunks+' chunks')
console.log('ice fishing: '+chunks+' frozen river chunks, '+huts+' huts out on the ice with a hole cut beside each, every corner on ice - ok')
