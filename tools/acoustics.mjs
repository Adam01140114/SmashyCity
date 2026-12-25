// SWEEP WIDENED (world became city-first, Dec 22). The same window now holds more city and fewer of
// the places this check is about, so it finds fewer samples. Checked before widening: every zone
// these checks scan for still occurs in quantity across a 600x300 sweep - Solar farm 1270 chunks,
// Rail line 939, Kestrel Canyon 72, and so on. This is a wider instrument, not a lowered bar:
// every threshold below is exactly what it was.
import assert from 'node:assert/strict'
import {car,garage,autos} from '../city/physics.js'
import {engine,passing,scene} from '../city/acoustics.js'
// A BUDGET OF ITS OWN (tools/deadline.mjs). 242.2 s measured on 2026-12-25 at load 5-6, nearly all of
// it in the 86,733-chunk sweep at the end. SIX copies of this check were found alive at once on
// 2026-12-24, aged five to twenty-three hours, each holding about a gigabyte - six gigabytes of the
// 13.6 GB that took this Mac to load 42. Four minutes of honest work does not become five hours by
// itself; but six copies of four minutes, started one after another because none of them had been
// seen to finish, will fill a machine until none of them can. A setTimeout cannot stop the sweep (the
// event loop never turns inside it), so budget() runs this check on a worker thread and keeps the
// clock on the empty main thread; clock.at() only tells that thread how far it has got.
import {budget} from './deadline.mjs'
const clock=await budget('acoustics',1000,'the 86,733-chunk sweep for a region with no air sound')
for(const id of garage){
 const v=engine(autos[id],id)
 assert(v.tone>0&&v.bands.every(x=>x>0))
}
assert.equal(new Set(['finch','dune','sable','arrow'].map(id=>engine(autos[id],id).bands)).size,4)
const p=car(1,'player','sport',0,0),a=car(2,'traffic','mini',4,12,Math.PI,22)
const approach=passing(p,a,0)
a.y=-12
const away=passing(p,a,0)
assert(approach.hz>away.hz&&approach.pan>0&&passing(p,a,Math.PI).pan<0)
a.z=12
assert.equal(passing(p,a,0),null)
a.z=0;a.parked=true
assert.equal(passing(p,a,0),null)
const roof={type:'troof',x:0,y:0,w:15,l:8,z0:6}
let zone='Peach Hollow'
const g={world:{near:()=>[roof],at:()=>({zone})},level:0,t:3}
assert.equal(scene(g,p).echo,1)
p.z=9
assert.equal(scene(g,p).echo,0)
p.z=0;p.y=10
const orchard=scene(g,p)
zone='Vermilion Narrows'
const canyon=scene(g,p)
zone='Starfall Basin'
assert(canyon.echo>0&&orchard.hz>scene(g,p).hz&&scene(g,p).hz>canyon.hz)
const calm=scene(g,p).gain
g.level=5
assert(scene(g,p).gain<calm)
console.log('Garage voices, passing pitch, pan, cover and district transitions passed')

// Every country has a voice.
// ---------------------------------------------------------------------------------------------------
// `air` names nineteen regions and the world has eighty-two, so everything added since that table was
// written fell through to a fallback whose level is 0 - silence. **63 regions and 20,366 of the world's
// 26,529 chunks had no air sound at all**: the Open ocean, the lava fields, the Dune sea, the Lollipop
// forest, Snow village, the Army base, the Fields. The same shape as the wooden farm fence in candy
// country: a system written for the places it was designed in, inherited as nothing by everything since.
{
 const {readFile}=await import('node:fs/promises')
 const {generate}=await import('../city/world.js')
 const {country}=await import('../city/acoustics.js')
 const src=await readFile(new URL('../city/acoustics.js',import.meta.url),'utf8')
 const table=src.slice(src.indexOf('const air={'),src.indexOf('export function scene'))
 const named=new Set([...table.matchAll(/'([^']+)':\[/g)].map(m=>m[1]))
 assert(named.size>15,'the hand-tuned table has shrunk to '+named.size+' regions')
 // The hand-tuned entries must still win, or the tuning is lost.
 const live=src.split('\n').filter(l=>!l.trim().startsWith('//')).join('\n')
 assert(/air\[zone\]\|\|country\(zone\)/.test(live),'the country fallback is not wired in, or the table no longer wins')

 const seen=new Map()
 for(const seed of [7,1,413])for(let i=-34;i<=34;i++){
  clock.at('seed '+seed+', column '+i+' of -34..34')
  for(let j=-18;j<=400;j++){
   const b=generate(seed,i,j);seen.set(b.zone,(seen.get(b.zone)||0)+1)}}
 let chunks=0,silent=[]
 for(const [z,n] of seen){
  chunks+=n
  if(named.has(z))continue
  const [hz,level,period,q]=country(z)
  if(!level)silent.push(z)
  // Plausible as weather, not merely as numbers.
  assert(hz>80&&hz<6000,z+' is given a '+hz+' Hz band, which is not weather')
  assert(level>0&&level<.3,z+' is given a level of '+level)
  assert(period>1&&period<20,z+' gusts every '+period+' s')
  assert(q>.4&&q<6,z+' is given a resonance of '+q)
 }
 assert(seen.size>60,'only '+seen.size+' regions were seen, so this proves little')
 assert.equal(silent.length,0,silent.length+' regions are still silent: '+silent.slice(0,6).join(', '))

 // And the countries must not all sound alike, or it is one noise over the whole world.
 const voices=['Open ocean','Lava fields','Dune sea','Snow village','Lollipop forest','Army base','Fields','Oak wood']
  .map(z=>country(z).join(','))
 assert(new Set(voices).size>=6,'only '+new Set(voices).size+' distinct voices across eight countries')
 // Water lowest, sweets highest. If those have swapped, the table is wrong in a way no range check sees.
 assert(country('Open ocean')[0]<country('Lollipop forest')[0],'the sea is pitched above the sweets')
 assert(country('Lava fields')[0]<country('Snow village')[0],'a lava field is pitched above a snowfield')
 console.log('air: '+seen.size+' regions over '+chunks+' chunks, every one with a voice, '+named.size+' still tuned by hand')
}
