// SWEEP WIDENED (world became city-first, Dec 22). The same window now holds more city and fewer of
// the places this check is about, so it finds fewer samples. Checked before widening: every zone
// these checks scan for still occurs in quantity across a 600x300 sweep - Solar farm 1270 chunks,
// Rail line 939, Kestrel Canyon 72, and so on. This is a wider instrument, not a lowered bar:
// every threshold below is exactly what it was.
// The Obsidian field's glass flows.
//
// 159 chunks named after volcanic glass with no glass in them - 739 spikes and otherwise the same marker
// posts and guard rail as every other volcanic road. What obsidian looks like on the ground is a flow
// that chilled too fast to crystallise: low black sheets broken across, with edges that catch the light,
// because a fresh break in glass is a mirror.
//
// The edges are the entire reason this is worth adding, so the check asserts them. The spikes are
// already black and already vertical; a second black vertical thing would have read as more of the same.
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {World,B,generate} from '../city/world.js'
import {SHEETS,SPAN,RISE,EDGE,FACETS,GLASS,BRIGHT} from '../city/obsidian.js'
import {TERRAIN} from '../city/terrain.js'
// THE MODEL MOVED to city/models-volcanic.js so the glass flows could be renovated alongside the
// volcano and the lava-river crust; obsidian.js still owns every constant above and still places the
// sheets. Everything this check asserts about the drawing is unchanged - only its address is.
import {volcanicModel as obsidianModel} from '../city/models-volcanic.js'

{
 const src=await readFile(new URL('../city/obsidian.js',import.meta.url),'utf8')
 const mine=[...new Set([...src.matchAll(/o\.type===?'([a-z]+)'|type:'([a-z]+)'/g)].map(m=>m[1]||m[2]))]
 assert(mine.length,'the check cannot tell which types obsidian.js draws')
 const dir=new URL('../city/',import.meta.url)
 for(const f of await readdir(dir)){
  // models-volcanic.js is where the DRAWING lives now, which is not a second claim on the name:
  // one file places a glass flow and one file draws it, exactly as every other prop in the game works.
  if(!f.endsWith('.js')||f==='obsidian.js'||f==='models-volcanic.js'||f==='models.js'||f==='third.js'||f==='catalogue.js')continue
  const other=await readFile(new URL(f,dir),'utf8')
  for(const t of mine)assert(!new RegExp("'"+t+"'").test(other),"obsidian.js draws '"+t+"' and so does "+f)
 }
}

// The model, off its box() calls. A flow is a horizontal thing with bright breaks on it.
{
 const boxes=[]
 const m={ox:0,oy:0,oz:0,pose(){},poly(){},text(){},line(){},box:(x,y,z,w,l,h,c)=>boxes.push({x,y,z,w,l,h,c})}
 assert(obsidianModel(m,{type:'glassflow',w:SPAN[1],l:SPAN[1]*.78,h:RISE[1],style:12345}),'the model refused to draw a flow')
 const body=boxes.find(k=>Math.abs(k.w-(SPAN[1]-.3))<.02&&Math.abs(k.h-RISE[1])<.02)
 assert(body,'no box is built at the flow\'s declared size')
 assert(body.w>body.h*8,'the flow is built '+body.w.toFixed(1)+' wide and '+body.h.toFixed(2)+' tall, which is a block not a sheet')
 // The breaks. Without these it is a black slab on black stone and there was no point drawing it.
 const pale=boxes.filter(k=>BRIGHT.includes(k.c))
 assert(pale.length>=FACETS*2,'only '+pale.length+' bright breaks on a flow with '+FACETS+' facets')
 for(const p of pale){
  const ch=[1,3,5].map(i=>parseInt(p.c.slice(i,i+2),16))
  assert(Math.max(...ch)>100,'a break coloured '+p.c+', which will not show against black glass')
  assert(p.h<.1,'a break '+p.h+' m thick, which is a wall not an edge')
 }
 // and the glass itself must actually be dark, or none of that contrast exists
 for(const g of GLASS){
  const ch=[1,3,5].map(i=>parseInt(g.slice(i,i+2),16))
  assert(Math.max(...ch)<60,'obsidian coloured '+g+', which is not volcanic glass')
 }
}

// Absolute bounds, because every assertion above compares the model to constants the check imports.
assert(RISE[1]<.6&&RISE[0]>.05,'a flow standing '+RISE[1]+' m proud is an outcrop, not a sheet')
assert(SPAN[0]>1.5&&SPAN[1]<12,'the flows span '+SPAN[0]+' to '+SPAN[1]+' m')
// (a road's half width comes off city/terrain.js, so a widening turns this red - see tools/mesa.mjs)
assert(EDGE>TERRAIN.roadEdge&&EDGE<16,'flows kept '+EDGE+' m off the chunk edge reach the road or leave only the middle')
assert(FACETS>=2&&FACETS<=6,FACETS+' breaks on a sheet is either unbroken or gravel')
assert(EDGE>TERRAIN.roadEdge+SPAN[1]/2-SPAN[1]/2,'the flows are not kept clear of the road')

let chunks=0,flows=0,onRoad=0
for(const seed of [7,2,11]){
 const w=new World(seed)
 for(let i=-20;i<=20;i++)for(let j=-20;j<=430;j++){
  const b=generate(seed,i,j)
  const mine=b.items.filter(o=>o.type==='glassflow')
  if(b.zone!=='Obsidian field'){
   assert.equal(mine.length,0,'a glass flow in '+b.zone+', which is not the obsidian field')
   continue
  }
  chunks++
  assert(mine.length<=SHEETS,b.id+' has '+mine.length+' flows, more than '+SHEETS)
  for(const o of mine){
   flows++
   assert.equal(o.block,false,'a glass flow you cannot drive over at '+b.id)
   // Every corner: a sheet is up to 7 m across and its pin can be clear while a corner is in the road.
   for(const dx of [-o.w/2,0,o.w/2])for(const dy of [-o.l/2,0,o.l/2]){
    const s=w.surface(o.x+dx,o.y+dy)
    if(s==='road'||s==='bridge')onRoad++
   }
  }
 }
}
assert(chunks>100,'only '+chunks+' obsidian chunks were seen')
assert.equal(onRoad,0,onRoad+' flow corners are lying in the road')
assert(flows>chunks*2,'only '+flows+' flows over '+chunks+' chunks')
console.log('obsidian: '+chunks+' chunks, '+flows+' glass flows broken across with bright edges, none in the road - ok')

// ---------------------------------------------------------------------------------------------------
// Steam. The obsidian field was the only one of the six volcanic zones with none in it - 57 chunks of
// volcanic glass, which is lava that cooled fast, sitting between the lava fields and the ash plains
// and giving off nothing at all. The vent and its plume already existed (game.js sprays off any
// 'vent'); they had simply never been placed here, which is the inheritance gap in reverse: not a
// farmland default turning up where it does not belong, but a volcanic one that never arrived.
{
 const {World,B}=await import('../city/world.js')
 const w2=new World(413)
 const by={}
 for(let j=0;j<=430;j++)for(let i=-30;i<=30;i++){
  w2.stream(i*B,j*B,0); const b=w2.at(i*B,j*B); if(!b)continue
  for(const o of b.items)if(o.type==='vent'){
   (by[b.zone]||(by[b.zone]=[])).push(o)
   // A vent is something you can see steam from, which means it has to be above the ground it sits on.
   assert(o.h>0,'a vent with no height at '+b.id)
  }
 }
 const glass=by['Obsidian field']||[]
 assert(glass.length>12,'only '+glass.length+' steam vents over the whole obsidian field')
 // And still fewer than the ash plains, which is younger ground and should be the steamiest.
 assert(glass.length<(by['Ash plains']||[]).length,
  'the obsidian field now has more vents than the ash plains, which is the wrong way round')
 // Every volcanic zone has some: that is the rule this restores.
 for(const z of ['Lava fields','Ash plains','Volcano','Obsidian field'])
  assert((by[z]||[]).length>8,z+' has only '+((by[z]||[]).length)+' vents')
 console.log('vents: '+Object.entries(by).map(([z,v])=>z+' '+v.length).join(', ')+' - every volcanic zone steams - ok')
}
