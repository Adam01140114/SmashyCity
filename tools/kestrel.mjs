// SWEEP WIDENED (world became city-first, Dec 22). The same window now holds more city and fewer of
// the places this check is about, so it finds fewer samples. Checked before widening: every zone
// these checks scan for still occurs in quantity across a 600x300 sweep - Solar farm 1270 chunks,
// Rail line 939, Kestrel Canyon 72, and so on. This is a wider instrument, not a lowered bar:
// every threshold below is exactly what it was.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {generate} from '../city/world.js'
import {life,line} from '../city/frontier.js'
import {TERRAIN} from '../city/terrain.js'
// A BUDGET OF ITS OWN (tools/deadline.mjs). 450.9 s measured on 2026-12-25 at load 5-6, which matches
// the 7 min 08 s in MACHINE.md: this check is HONESTLY slow, and sampled through node's inspector it
// was progressing the whole way, never pinned. The budget is here so that if it ever stops
// progressing it says so instead of burning a core until somebody looks. A setTimeout cannot stop
// these sweeps (the event loop never turns inside them), so budget() runs this check on a worker
// thread and keeps the clock on the empty main thread; clock.at() only reports how far it has got.
import {budget} from './deadline.mjs'
const clock=await budget('kestrel',1800,'three seeds of canyon chunks, then three neighbouring districts')

// Kestrel Canyon: 144 chunks of red rock and stone arches named after a bird of prey, with nothing alive
// in it. The census that found it counted every registered drawing layer (tools/drawn.mjs) and not just
// eventArt, which is the mistake that would have made half the map look dead.
//
// The only thing aloft was the distant flock horizon.js puts over everywhere. A kestrel is the opposite
// of a flock: it holds one spot with its head still. That hover is what this pins - the numbers below
// are absolute, not imported from frontier.js, because a check that reads the constant it asserts
// against passes whatever that constant becomes.
const BODY=0xb5713f, HEAD=0xd8c6a8, TAIL=0x8e5a33, WING=0xa9683a
const src=await readFile(new URL('../city/frontier.js',import.meta.url),'utf8')
assert(/\n *if\(b\.zone==='Kestrel Canyon'&&!s\.sky\.reduce&&Math\.abs\(line\(g\.seed,b\.y\+24\)-\(b\.x\+24\)\)<30\)\{/.test(src),
 'the canyon lost its kestrels, or stopped keeping them where the road is')

const draw=(b,t,sd=413)=>{
 const out=[]
 const s={box:(x,y,z,w,l,h,c)=>out.push({x,y,z,w,l,h,c}),count:0,sky:{reduce:false,graphics:'high'}}
 life(s,{t,seed:sd,cars:[],players:[{}],cards:new Set()},b,()=>0,10)
 return out
}
let canyon=0,checked=0,roadside=0
for(const sd of [413,9001,7]){
 for(let i=-30;i<=30;i++){
  clock.at('seed '+sd+', column '+i+' of -30..30, '+checked+' chunks checked so far')
  for(let j=0;j<=430;j++){
  const b=generate(sd,i,j)
  if(b.zone!=='Kestrel Canyon')continue
  canyon++
  const near=Math.abs(line(sd,b.y+24)-(b.x+24))<30
  if(near)roadside++
  if(canyon%7)continue
  checked++
  const now=draw(b,7.3,sd)
  const birds=now.filter(k=>k.c===BODY)
  if(!near){assert.equal(birds.length,0,'kestrels in '+b.id+', which the road never reaches');continue}
  assert.equal(birds.length,2,'drew '+birds.length+' kestrels in '+b.id+', not two')
  assert.equal(now.filter(k=>k.c===WING).length,4,'a kestrel short of a wing in '+b.id)
  assert.equal(now.filter(k=>k.c===TAIL).length,2,'a kestrel without its fanned tail in '+b.id)
  assert.equal(now.filter(k=>k.c===HEAD).length,2,'a kestrel without its head in '+b.id)
  for(const k of birds){
   // Aloft. A kestrel on the ground is a pigeon.
   assert(k.z>7,'a kestrel only '+k.z.toFixed(1)+' m up in '+b.id)
   assert(k.z<26,'a kestrel '+k.z.toFixed(1)+' m up, which is a speck not a bird')
   // In its own patch of the chunk, and never over the carriageway - nothing hunts voles on tarmac.
   // (a road's half width comes off city/terrain.js, so a widening turns this red - see tools/mesa.mjs)
   assert(Math.abs(k.x-line(sd,k.y))>TERRAIN.roadEdge,'a kestrel hovering over the road in '+b.id)
   assert(Math.abs(k.x-line(sd,k.y))<30,'a kestrel '+Math.abs(k.x-line(sd,k.y)).toFixed(0)+' m off the road, where nobody driving will ever see it')
   assert(Math.abs(k.x-(b.x+24))<72&&k.y>=b.y-8&&k.y<b.y+56,'a kestrel miles from its own chunk at '+b.id)
  }
  // THE HOVER. Over a second the body must barely move and the wings must beat hard. Get this backwards
  // and it is a bird flying past, which is the one thing a kestrel is not.
  const later=draw(b,7.3+.55,sd)
  const b2=later.filter(k=>k.c===BODY)
  const drift=Math.max(...birds.map((k,n)=>Math.hypot(k.x-b2[n].x,k.y-b2[n].y)))
  assert(drift<1.6,'a kestrel moved '+drift.toFixed(2)+' m in half a second, so it is flying, not hovering')
  const rel=f=>f.filter(k=>k.c===WING).map((k,n)=>k.z-f.filter(q=>q.c===BODY)[n>>1].z)
  const r1=rel(now),r2=rel(later)
  const beat=Math.max(...r1.map((z,n)=>Math.abs(z-r2[n])))
  assert(beat>.08,'the wings moved '+beat.toFixed(3)+' m relative to the body in half a second, so the bird is a glider')
  // And over a long gap it DOES move on - a kestrel that never changes station is a kite on a string.
  // Across a whole slip, every quarter of it: the bird crossed the road MID-slip once, because x and y
  // were interpolated in a straight line while the road curved between the two stations.
  for(let q=0;q<=12;q++){
   for(const k of draw(b,7.3+q*.95,sd).filter(z=>z.c===BODY))
    assert(Math.abs(k.x-line(sd,k.y))>TERRAIN.roadEdge,'a kestrel crossed the road mid-slip in '+b.id)
  }
  const far=draw(b,7.3+34,sd).filter(k=>k.c===BODY)
  const moved=Math.max(...birds.map((k,n)=>Math.hypot(k.x-far[n].x,k.y-far[n].y)))
  assert(moved>2,'a kestrel sat in the same spot for 34 s, which is a kite not a bird')
  }
 }
}
assert(canyon>300,'the scan found only '+canyon+' canyon chunks, so this rule is untested')
assert(checked>8,'only '+checked+' chunks actually checked')
assert(roadside>30,'only '+roadside+' canyon chunks have the road in them, so the rule is barely tested')
// And it must stay OUT of the neighbouring districts, which have their own thing going on.
for(const z of ['Giant Fern Park','Juniper Ranch','Whale Sound']){
 let seen=0
 for(let i=-30;i<=30&&seen<1;i++){
  clock.at('checking that '+z+' has no kestrels, column '+i)
  for(let j=0;j<=430;j++){
  const b=generate(413,i,j); if(b.zone!==z)continue
  if(draw(b,7.3).some(k=>k.c===BODY)){seen++;break}
  }
 }
 assert.equal(seen,0,'kestrels drawn in '+z+', which is not the canyon')
}
console.log('kestrel: '+checked+' of '+canyon+' canyon chunks checked ('+roadside+' with the road in them) - two hovering, wings beating, moving station - ok')
