// SWEEP WIDENED (world became city-first, Dec 22). The same window now holds more city and fewer of
// the places this check is about, so it finds fewer samples. Checked before widening: every zone
// these checks scan for still occurs in quantity across a 600x300 sweep - Solar farm 1270 chunks,
// Rail line 939, Kestrel Canyon 72, and so on. This is a wider instrument, not a lowered bar:
// every threshold below is exactly what it was.
// The Lava river's crust plates.
//
// The third corridor with the same story: the Rail line had a ballast bed and no rails, the Grand canal
// had a channel and nothing on it, and the Lava river had seventeen metres of molten rock down the
// middle and eight rocks across twenty-four chunks. What is actually at the edge of a flow is crust -
// the surface chills black and cracks, with the glow coming up through the gaps - so that is what the
// banks carry now.
//
// Two things here can go wrong without anyone noticing. The plates can drift off the stone bank into the
// lava or the road, which the ground is the authority on, not a constant in the source. And the glow can
// end up on the face nobody looks at: it goes at the foot of the side facing the flow, because from a
// car you see a plate's side and almost none of its top.
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {World,B,generate} from '../city/world.js'
import {VERGE,PLATES,EDGE,SPAN,LIFT,HOVER,GLOWBAND,GLOWCORE,POOL} from '../city/lavabank.js'
import {VOLCS,DESERTS} from '../city/world.js'
import {fillSpan,edgeFrom,firstChunk} from './channel.mjs'

// No name this file draws may be one the rest of the city already uses: every prop model sits in one
// dispatch chain, so a shared name means one quietly replaces the other. 'fence' did it to the orchards.
//
// ASK WHAT ANOTHER FILE DOES WITH THE NAME, NOT WHETHER THE NAME APPEARS IN IT. This used to match
// the bare string `'lavacrust'` anywhere in any city file, and went red the day city/civic.js listed
// lavacrust among the natural rocks that get a pedestal of subsoil rather than a course of masonry
// (ROCK, in groundworks) - reported as "lavabank.js draws 'lavacrust' and so does civic.js". civic.js
// does not draw it and never did. A membership list is an ATTRIBUTE of a type - is it flat, is it
// rock, does it get groundworks - and those are additive and shared on purpose, by a dozen files. A
// CLASH is two places DRAWING or PLACING one name, and only those are exclusive. tools/typenames.mjs,
// which asks every model function in the chain the behavioural question, never saw a clash here: that
// was the second opinion that settled it. AUDIT.md, "A check pinned to a spelling has a silent off
// switch": ask the question about the behaviour, not about the text.
//
// Comments are stripped first, because the agents here quote code in comments and a check that
// punishes that teaches everybody to stop writing them - the same fault has been found twice before,
// in tools/typenames.mjs and tools/modelsplit.mjs.
{
 const bare=src=>src.replace(/\/\*[\s\S]*?\*\//g,'').split('\n')
  .map(l=>{const i=l.indexOf('//');return i<0?l:l.slice(0,i)}).join('\n')
 const src=bare(await readFile(new URL('../city/lavabank.js',import.meta.url),'utf8'))
 const mine=[...new Set([...src.matchAll(/o\.type===?'([a-z]+)'|type:'([a-z]+)'/g)].map(m=>m[1]||m[2]))]
 assert(mine.length,'the check can no longer tell which types lavabank.js draws')
 // drawn (the model chain tests the type by name), switched on (a case label), or placed
 const claims=t=>new RegExp("(?:^|[^.\\w])(?:t|type|[a-z]+\\.type)\\s*!?===?\\s*'"+t+"'"
  +"|case\\s*'"+t+"'\\s*:|type\\s*:\\s*'"+t+"'")
 const dir=new URL('../city/',import.meta.url)
 for(const f of await readdir(dir)){
  // models-volcanic.js DRAWS the plate now and lavabank.js PLACES it, which is not two claims on
  // one name - it is the ordinary division every other prop in the game already has, one placer and
  // one model. What this loop still forbids, and what matters, is a THIRD file joining in.
  if(!f.endsWith('.js')||f==='lavabank.js'||f==='models-volcanic.js')continue
  const other=bare(await readFile(new URL(f,dir),'utf8'))
  for(const t of mine)
   assert(!claims(t).test(other),"lavabank.js draws '"+t+"' and so does "+f)
 }
 // The glow has to be on the side that faces the flow, and the model has to be told which side that is.
 assert(/face:side/.test(src),'the plates no longer carry which bank they are on, so the glow cannot face the flow')
 const model=await readFile(new URL('../city/models-volcanic.js',import.meta.url),'utf8')
 assert(/const toward=o\.face\?-1:1/.test(model),'the model no longer turns its glow toward the flow')
 // The flow itself glows at night through the emissive layer the lit windows use, not by being recognised
 // by colour in the shader - an earlier attempt at that lit up a tan chevron painted on the tarmac.
 assert(/export function lavaGlow/.test(src),'the flow no longer has a night glow at all')
 const third=await readFile(new URL('../city/third.js',import.meta.url),'utf8')
 assert(/lavaGlow\(lights,b,/.test(third),'the glow is never added to the chunk')
 assert(/lavaGlow\(lights,b,\(x,y\)=>this\.gnd\(x,y\)\)/.test(third),
  'the ground accessor is passed unbound again, which threw on every frame in a lava chunk')
 const neonLine=third.split('\n').find(l=>l.includes('lights.geometry()'))
 assert(neonLine&&/this\.neon/.test(neonLine),'the emissive layer is no longer drawn with the neon material')
 assert(third.indexOf('lavaGlow(lights')<third.indexOf('if(lights.P.length)'),
  'the glow is added after the layer is built, so it never reaches the mesh')
}

// Laid flush with the ground it was drawn and invisible: the ground mesh does not sit exactly where gnd()
// says the terrain is, so a sheet at 5 cm was depth-tested away. It must clear that, and stay low enough
// that an eighteen-metre band does not visibly float.
assert(HOVER>.15,'the glow at '+HOVER+' m will be swallowed by the ground mesh again')
assert(HOVER<.6,'the glow at '+HOVER+' m hovers over the flow instead of lying on it')
assert(GLOWCORE[0]<GLOWBAND[0],'the hot middle is not inside the band')
// (GLOWBAND's width against the flow's is measured against THE GROUND further down, where the flow has
//  been swept, rather than against lavabank.js's own copy of the band - which is read from
//  city/channels.js CH now and would have been the glow's width compared with itself.)

// The lava fields' pools, which ground.js paints as circles at the middle of the chunk: crust at 10.5 m,
// lava at 9, hotter at 6, white hot at 3.
{
 const lin=c=>c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4)
 const hex=h=>[1,3,5].map(i=>lin(parseInt(h.slice(i,i+2),16)/255))
 for(let k=1;k<POOL.length;k++)assert(POOL[k][0]<POOL[k-1][0],'the pool rings are not drawn largest first')
 assert(POOL[0][0]<=9,'the outermost glow ring at '+POOL[0][0]+' m spills past the lava the ground paints at 9 m')
 // The rings are ADDITIVE and they stack, so the middle of the pool gets all of them at once. Grading
 // them hotter inward summed to linear red 1.30: red clips at 1.0 while green keeps climbing, so the
 // hottest part of a lava pool came out yellow-green. Nothing about each colour on its own showed it.
 const tot=POOL.reduce((a,[,h])=>{const c=hex(h);return [a[0]+c[0],a[1]+c[1],a[2]+c[2]]},[0,0,0])
 assert(tot[0]<=1,'the pool rings stack to linear red '+tot[0].toFixed(2)+', which clips and drifts the hue')
 assert(tot[1]/tot[0]<.4,'the stacked rings are '+(tot[1]/tot[0]).toFixed(2)+' green to red, which reads yellow not molten')
 const src2=await readFile(new URL('../city/lavabank.js',import.meta.url),'utf8')
 // `pond` is also set on the desert chunk holding the oasis. An oasis glowing orange would be memorable.
 assert(/VOLCS\.includes\(b\.zone\)/.test(src2),'the pool glow no longer checks the country, so the oasis glows')
 const third2=await readFile(new URL('../city/third.js',import.meta.url),'utf8')
 assert(/poolGlow\(lights,b,\(x,y\)=>this\.gnd\(x,y\)\)/.test(third2),'the pool glow is not wired in, or its accessor is unbound')
}

// And it must reach the pools and leave the oasis alone.
{
 let volcPonds=0,desertPonds=0
 for(const seed of [7,2,11])for(let i=-20;i<=20;i++)for(let j=-20;j<=430;j++){
  const b=generate(seed,i,j); if(!b.pond)continue
  if(VOLCS.includes(b.zone))volcPonds++; else if(DESERTS.includes(b.zone))desertPonds++
 }
 assert(volcPonds>100,'only '+volcPonds+' lava pools were found, so the glow is barely tested')
 assert(desertPonds>0,'no oasis ponds were seen, so the rule that skips them is untested')
}

// WHERE THE GROUND PUTS THE FLOW AND ITS BANKS, measured rather than trusted.
//
// THIS USED TO COMPARE THE GROUND'S FLOW EDGE WITH lavabank.js LAVA - two independently written copies
// of [15,33], which is a real test for exactly as long as they stay independent. LAVA is read from
// city/channels.js CH now, so that comparison would be a number agreeing with itself, and so would
// `EDGE+SPAN[1] <= bank`: SPAN is derived from LAVA through BANK = LAVA[0] - ROAD_EDGE, and the bank
// swept here is the same subtraction measured off the ground, so the two sides cancel to `EDGE >= 0`.
// An assertion that cannot fail is worse than no assertion, so it is gone rather than kept for looks.
//
// What is left here is about the flow and the bank being the SIZE the things laid on them were built
// for, and every number on the other side of these comparisons is one CH cannot produce: the night
// glow's own width, the road's half width, how many plates a bank carries.
let bank=null
{
 const w=new World(7)
 const b=firstChunk(generate,7,'Lava river',-20,20,-20,430)
 assert(b,'no Lava river chunk found at all')
 const flow=fillSpan(w,b,'lava')
 assert(flow,'the Lava river has no lava across it')
 const stones=flow.runs.filter(r=>r.s==='stone')
 assert.equal(stones.length,2,'the flow no longer has a stone bank on each side - the cross-section is '
  +flow.runs.map(r=>r.s+' '+r.a.toFixed(1)+'-'+r.z.toFixed(1)).join(', '))
 bank=Math.min(...stones.map(r=>r.z-r.a))
 // THE NIGHT GLOW IS LAID AT THE FULL WIDTH OF THE FLOW - that is what GLOWBAND's own comment says it
 // is - so it must match the flow THE GROUND DREW in both directions. Too wide and the orange sheet
 // hangs over the stone banks at night; too narrow and there is a dark strip of lava down each side of
 // a river that is meant to be glowing. Neither is visible in a daytime screenshot and nothing else
 // here looks at it.
 assert(Math.abs(GLOWBAND[0]-flow.width)<.5,'the night glow is laid '+GLOWBAND[0]+' m across and the '
  +'ground draws the flow '+flow.width.toFixed(2)+' m wide, so it '+(GLOWBAND[0]>flow.width
  ?'spills '+((GLOWBAND[0]-flow.width)/2).toFixed(2)+' m onto each stone bank'
  :'leaves '+((flow.width-GLOWBAND[0])/2).toFixed(2)+' m of unlit lava down each side'))
 // A plate sits back EDGE from the lava and is at most SPAN[1] wide, so the bank has to hold both, and
 // the four of them have to spread ALONG the chunk between the roads at its ends - which is the mistake
 // that put 4,170 corners in the tarmac: the roads run across the chunk as well as along it.
 // THE BANK HAS TO BE WIDER THAN THE TWO CLEARANCES IT CARRIES, or there is nothing left to be a plate:
 // SPAN[1] is the bank less EDGE at the lava and EDGE at the road, and EDGE is this file's own margin,
 // so `what is left is positive` is a statement about the ground against a number CH cannot produce.
 // Move the flow's edge out to u 12 and the bank is 2.1 m, the widest plate -0.7 m, and this is red.
 assert(SPAN[1]>.5,'a '+bank.toFixed(2)+' m stone bank less '+EDGE+' m at the lava and '+EDGE+' m at the '
  +'road leaves '+SPAN[1].toFixed(2)+' m for the widest plate, which is not a slab of crust')
 assert(B-2*VERGE>SPAN[1]*PLATES*.8,'the plates cannot be spread between the roads at the chunk ends')
 console.log('lava channel: the ground draws '+flow.width.toFixed(2)+' m of flow between '+bank.toFixed(2)
  +' m stone banks, glow band '+GLOWBAND[0]+' m, widest plate '+SPAN[1].toFixed(2)+' m set '+EDGE+' m back')
}

let chunks=0,plates=0,west=0,east=0,offStone=0,overlap=0
for(const seed of [7,2,11]){
 const w=new World(seed)
 for(let i=-20;i<=20;i++)for(let j=-20;j<=430;j++){
  const b=generate(seed,i,j)
  const c=b.items.filter(o=>o.type==='lavacrust')
  if(b.zone!=='Lava river'){
   assert.equal(c.length,0,'crust in '+b.zone+', which is not the lava river')
   continue
  }
  chunks++
  assert.equal(c.length,PLATES*2,b.id+' has '+c.length+' plates, not '+PLATES*2)
  for(const o of c){
   plates++
   o.face?east++:west++
   assert.equal(o.block,false,'a crust plate you cannot drive over at '+b.id)
   assert(o.h>=LIFT[0]-1e-9&&o.h<=LIFT[1]+1e-9,'a plate '+o.h+' m proud at '+b.id)
   // Every corner and the middle. A plate is up to 5.4 m across and the point it is pinned to can be on
   // stone while a third of it lies in the lava or the road.
   for(const dx of [-o.w/2+.1,0,o.w/2-.1])for(const dy of [-o.l/2+.1,0,o.l/2-.1]){
    const s=w.surface(o.x+dx,o.y+dy)
    if(s!=='stone')offStone++
   }
   // THE PLATE MUST FACE THE FLOW, or its glow points inland - and which way the flow lies is asked of
   // the GROUND at this plate rather than worked out from a band. `face` 1 is the east bank, so the
   // lava is toward -x from it; walking that way from the plate must reach lava, and walking the other
   // way must not. Nothing here needs to know where the channel is, which is the point.
   const toFlow=o.face?-1:1
   assert(edgeFrom(w,o.x,o.y,toFlow,'lava',B/2)!==null,'a plate at '+b.id+' faces the wrong way across '
    +'the flow: there is no lava anywhere in the direction its glow points')
   assert(edgeFrom(w,o.x,o.y,-toFlow,'lava',B/2)===null,'a plate at '+b.id+' has lava BEHIND it as well, '
    +'so it is not on a bank at all')
   // AND IT STANDS BACK EDGE FROM THE LAVA, measured from the ground at the plate's own inner corner.
   // lavabank.js reads the flow's band out of city/channels.js CH and city/world.js works out where the
   // lava IS by asking channelAt() - two readers of one table, so this still tests channelAt's
   // arithmetic even though the band is no longer written down twice. "Every corner on stone" leaves a
   // plate anywhere on a 5 m bank; EDGE is where it is meant to be.
   {
    const inner=o.x+toFlow*o.w/2
    const gap=edgeFrom(w,inner,o.y,toFlow,'lava',B/2)
    assert(gap!==null,'a plate at '+b.id+' has no lava across the chunk from it')
    assert(Math.abs(gap-EDGE)<.05,'a plate at '+b.id+' stands '+gap.toFixed(2)+' m back from the lava '
     +'and lavabank.js sets them '+EDGE+' m back, so the plates and the flow have come apart')
   }
  }
  for(let a=0;a<c.length;a++)for(let z=a+1;z<c.length;z++){
   const p=c[a],q=c[z]
   if(Math.abs(p.x-q.x)<(p.w+q.w)/2&&Math.abs(p.y-q.y)<(p.l+q.l)/2)overlap++
  }
 }
}
assert(chunks>40,'only '+chunks+' lava river chunks were seen, so none of this is really tested')
assert.equal(plates,chunks*PLATES*2,'some chunks lost their plates')
assert.equal(offStone,0,offStone+' plate corners are off the stone bank, in the lava or the road')
assert.equal(overlap,0,overlap+' pairs of plates overlap, which welds them into a kerb')
assert.equal(west,east,'the banks are not plated equally: '+west+' west against '+east+' east')
console.log('lava river: '+chunks+' chunks, '+plates+' crust plates on a '+bank.toFixed(1)+' m bank, every corner on stone, each glowing toward the flow - ok')
