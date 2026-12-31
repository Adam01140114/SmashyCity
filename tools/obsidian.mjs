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
// HOW FAR OFF THE CHUNK EDGE A FLOW IS KEPT. The old single line asserted `EDGE>roadEdge && EDGE<16`
// under one message naming TWO different failures - running into the road, and being pinned to the
// middle of the chunk - and the 16 was a bare number with nothing behind it. They are separate
// sentences with separate arithmetic, and both have to hold at ANY road width:
//
//  1. CLEAR OF THE ROAD. A road reaches exactly roadEdge in from the edge it runs along, so the
//     clearance between the glass and the tarmac is EDGE - roadEdge. (city/obsidian.js derives EDGE
//     from city/roadwidth.js for this reason; the per-corner sweep below is what catches a retyped
//     one, at any width, because it asks the world's own surface() instead of the arithmetic.)
assert(EDGE>TERRAIN.roadEdge,'flows kept '+EDGE+' m off the chunk edge reach a road that comes '
 +TERRAIN.roadEdge+' m in - every flow\'s near edge is '+(TERRAIN.roadEdge-EDGE).toFixed(1)
 +' m inside the tarmac. Derive EDGE from ROAD_EDGE rather than writing out an answer')
//  2. NOT ONLY THE MIDDLE. What is left for a flow to wander in is B - 2*EDGE - w, and if that
//     approaches zero every sheet is pinned to the chunk's spine and the field reads as a row of
//     slabs rather than scattered glass. The largest sheet must be able to move by more than its own
//     width: that is the smallest statement of "scattered" that does not name a number of its own.
{
 const band=B-2*EDGE, room=band-SPAN[1]
 assert(room>SPAN[1],'flows kept '+EDGE+' m off the chunk edge leave a '+band.toFixed(1)+' m band, so '
  +'the largest '+SPAN[1]+' m sheet can only wander '+room.toFixed(1)+' m - less than its own width, '
  +'which puts every flow down the middle of the chunk')
}
assert(FACETS>=2&&FACETS<=6,FACETS+' breaks on a sheet is either unbroken or gravel')
// (the line that used to stand here read `EDGE>roadEdge+SPAN[1]/2-SPAN[1]/2`, which cancels to
// `EDGE>roadEdge` - the same assertion as 1 above under a message about a different thing. A second
// copy of a bound cannot fail where the first one passes, so it was never a check.)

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
assert(chunks>100,'only '+chunks+' obsidian chunks were seen over three seeds. Either the field has '
 +'stopped being dealt, or the DEAL HAS MOVED and this window no longer covers it - that is what '
 +'happened to the vent sweep below when 422bc4b re-dealt the world')
assert.equal(onRoad,0,onRoad+' flow corners are lying in the road')
assert(flows>chunks*2,'only '+flows+' flows over '+chunks+' chunks')
console.log('obsidian: '+chunks+' chunks, '+flows+' glass flows broken across with bright edges, none in the road - ok')

// ---------------------------------------------------------------------------------------------------
// Steam. The obsidian field was the only one of the six volcanic zones with none in it - 57 chunks of
// volcanic glass, which is lava that cooled fast, sitting between the lava fields and the ash plains
// and giving off nothing at all. The vent and its plume already existed (game.js sprays off any
// 'vent'); they had simply never been placed here, which is the inheritance gap in reverse: not a
// farmland default turning up where it does not belong, but a volcanic one that never arrived.
//
// WHERE THE VOLCANIC BIOME IS, ASKED RATHER THAN ASSUMED - and that is this section's whole history.
// It used to stream seed 413 over i -30..30, j 0..430 and count what it found. On 2026-12-30 commit
// 422bc4b ("Adding a biome re-dealt the whole world; stop that") re-dealt the deal, and on seed 413
// the volcanic biome moved to NEGATIVE j: measured across that commit, the same window held 1,302
// volcanic chunks and 886 vents at db71e4c and 0 and 0 at 422bc4b. The world had not lost a single
// vent. A HARD-CODED WINDOW IS A PROXY FOR "WHERE THE ZONE IS", and when the deal moved, a check that
// found nothing reported that there was nothing there - which is the same family as a check pinned to
// the spelling of an expression, and reads as a real fault for as long as nobody re-measures it.
//
// So the window is now wide enough to hold the deal in either direction AND the chunks are chosen by
// asking zone() which ones are volcanic, which also makes it 50x cheaper: 990 chunks generated
// instead of 26,000 streamed. If the search comes back empty it says so IN ITS OWN SENTENCE, because
// a check that found nothing must never look like a check that found nothing wrong.
{
 const {zone,VOLCS}=await import('../city/world.js')
 const by={},chunksOf={}
 let looked=0
 for(let j=-220;j<=220;j++)for(let i=-60;i<=60;i++){
  if(!VOLCS.includes(zone(413,i,j)))continue
  const b=generate(413,i,j); if(!b)continue
  looked++
  chunksOf[b.zone]=(chunksOf[b.zone]||0)+1
  for(const o of b.items)if(o.type==='vent'){
   (by[b.zone]||(by[b.zone]=[])).push(o)
   // A vent is something you can see steam from, which means it has to be above the ground it sits on.
   assert(o.h>0,'a vent with no height at '+b.id)
  }
 }
 assert(looked>300,'the sweep found only '+looked+' volcanic chunks anywhere in i -60..60, j -220..220 '
  +'on seed 413, so NOTHING BELOW WAS MEASURED. This is a fault in the search, not in the world: find '
  +'where the deal has put the volcanic biome before reading any number under here')
 for(const z of ['Lava fields','Ash plains','Volcano','Obsidian field'])
  assert((chunksOf[z]||0)>40,'only '+(chunksOf[z]||0)+' '+z+' chunks were generated, which is too few '
   +'for the vent counts below to mean anything')
 const glass=by['Obsidian field']||[]
 assert(glass.length>12,'only '+glass.length+' steam vents over the whole obsidian field')
 // And still fewer than the ash plains, which is younger ground and should be the steamiest.
 assert(glass.length<(by['Ash plains']||[]).length,
  'the obsidian field now has more vents than the ash plains, which is the wrong way round')
 // Every volcanic zone has some: that is the rule this restores.
 for(const z of ['Lava fields','Ash plains','Volcano','Obsidian field'])
  assert((by[z]||[]).length>8,z+' has only '+((by[z]||[]).length)+' vents')
 console.log('vents: '+Object.entries(by).map(([z,v])=>z+' '+v.length).join(', ')
  +' - every volcanic zone steams, over '+looked+' volcanic chunks found by asking zone() - ok')
}
