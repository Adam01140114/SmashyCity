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
import {LAVA,VERGE,PLATES,EDGE,SPAN,LIFT,HOVER,GLOWBAND,GLOWCORE,POOL} from '../city/lavabank.js'
import {VOLCS,DESERTS} from '../city/world.js'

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
assert(GLOWBAND[0]<=LAVA[1]-LAVA[0],'the glow band is wider than the flow, so it spills onto the banks')
assert(GLOWCORE[0]<GLOWBAND[0],'the hot middle is not inside the band')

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

// Where the ground actually puts the flow and its banks, measured rather than trusted.
let bank=null
{
 const w=new World(7)
 let b=null
 for(let i=-20;i<=20&&!b;i++)for(let j=-20;j<=430;j++){const c=generate(7,i,j);if(c.zone==='Lava river'){b=c;break}}
 assert(b,'no Lava river chunk found at all')
 const STEP=.05,runs=[];let cur=null
 for(let u=0;u<B;u+=STEP){const s=w.surface(b.x+u,b.y+24)
  if(!cur||cur.s!==s){if(cur)runs.push(cur);cur={s,a:u,z:u}}else cur.z=u}
 runs.push(cur)
 const flow=runs.find(r=>r.s==='lava')
 assert(flow,'the Lava river has no lava across it')
 assert(Math.abs(flow.a-LAVA[0])<=STEP,'the ground puts the flow edge at u='+flow.a.toFixed(2)+', lavabank.js says '+LAVA[0])
 assert(Math.abs(flow.z+STEP-LAVA[1])<=STEP,'the ground puts the far flow edge at u='+(flow.z+STEP).toFixed(2)+', lavabank.js says '+LAVA[1])
 const stones=runs.filter(r=>r.s==='stone')
 assert.equal(stones.length,2,'the flow no longer has a stone bank on each side')
 bank=Math.min(...stones.map(r=>r.z+STEP-r.a))
 // A plate sits back EDGE from the lava and is at most SPAN[1] wide, so the bank has to hold both.
 assert(EDGE+SPAN[1]<=bank+.01,'a widest plate set back '+EDGE+' m needs '+(EDGE+SPAN[1]).toFixed(1)+' m of bank and there is '+bank.toFixed(2))
 // And along the chunk it must clear the road at both ends, which is the mistake that put 4,170 corners
 // in the tarmac: the roads run across the chunk as well as along it.
 assert(B-2*VERGE>SPAN[1]*PLATES*.8,'the plates cannot be spread between the roads at the chunk ends')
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
   // The plate must be on the bank its face says it is, or its glow points inland.
   const mid=b.x+(LAVA[0]+LAVA[1])/2
   assert.equal(o.x>mid?1:0,o.face,'a plate at '+b.id+' faces the wrong way across the flow')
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
