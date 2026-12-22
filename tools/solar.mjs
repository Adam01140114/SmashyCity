// SWEEP WIDENED (world became city-first, Dec 22). The same window now holds more city and fewer of
// the places this check is about, so it finds fewer samples. Checked before widening: every zone
// these checks scan for still occurs in quantity across a 600x300 sweep - Solar farm 1270 chunks,
// Rail line 939, Kestrel Canyon 72, and so on. This is a wider instrument, not a lowered bar:
// every threshold below is exactly what it was.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {generate} from '../city/world.js'
import {mix} from '../city/region.js'
import {eventArt} from '../city/happenings.js'

// 1,944 panels over 81 chunks, every one a fixed dark rectangle at the same angle whatever the hour -
// which is the one thing a field of glass never is. A real array is almost black at noon and a sheet of
// white fire when the sun comes off the face of it, and the whole field lights at once because every
// panel is set at the same tilt.
const HOT=0xfff6d8, WARM=0xe8dca8
const src=await readFile(new URL('../city/happenings.js',import.meta.url),'utf8')
assert(/\n *if\(b\.zone==='Solar farm'\)\{/.test(src),'the solar farm lost its glare')

const draw=(b,n,hour,night=0)=>{
 const out=[]
 eventArt({box:(x,y,z,w,l,h,c)=>out.push({x,y,z,w,l,h,c}),person:()=>{},sky:{reduce:false,graphics:'high'}},
  {t:5,hour,night,seed:413,cards:new Set(),players:[{}],world:{surface:()=>'dirt'}},b,n,()=>0)
 return out.filter(k=>k.c===HOT||k.c===WARM)
}
let farm=0,checked=0,panels=0
for(let j=-220;j<=430;j++)for(let i=-60;i<=60;i++){
 const b=generate(413,i,j)
 if(b.zone!=='Solar farm')continue
 farm++
 if(farm%7)continue
 checked++
 const n=mix(413,i,j),mine=b.items.filter(o=>o.type==='solar')
 assert(mine.length>0,'a solar farm chunk with no panels at '+b.id)
 panels+=mine.length
 // DARK AT MIDDAY. A panel lit at noon is a panel that is always lit, which is worse than never.
 assert.equal(draw(b,n,13).length,0,'the array is glaring at one in the afternoon in '+b.id)
 assert.equal(draw(b,n,10).length,0,'the array is glaring mid-morning in '+b.id)
 // DARK AT NIGHT, and not because the hour is wrong - because there is no sun to catch.
 assert.equal(draw(b,n,18.4,1).length,0,'the array is glaring after dark in '+b.id)
 // LIT when the sun is low, and the WHOLE field at once: they share a tilt, so it is all or none.
 for(const hour of [6.4,18.4]){
  const lit=draw(b,n,hour)
  assert.equal(lit.length,mine.length,'only '+lit.length+' of '+mine.length+' panels caught the sun at '+hour+' in '+b.id)
  for(const k of lit){
   const panel=mine.find(o=>Math.hypot(o.x-k.x,o.y-k.y)<4)
   assert(panel,'a glare with no panel under it in '+b.id)
   // On the FACE of the panel, not hovering over the field or buried in the dirt.
   assert(k.z>0,'a glare at or below ground level in '+b.id)
   assert(k.w<=panel.w,'a glare wider than the panel it is on in '+b.id)
   assert(k.h<.2,'a glare '+k.h+' m thick, which is a block of light not a sheet')
  }
 }
 // Brighter at the bottom of the sun's run than part way down it.
 const edge=draw(b,n,18.4)[0],mid=draw(b,n,17.2)[0]
 assert(edge&&mid,'nothing lit at either sampled hour in '+b.id)
 assert.equal(edge.c,HOT,'the array is not at its brightest when the sun is lowest')
 assert.equal(mid.c,WARM,'the array is at full glare already, part way down')
}
assert(farm>60,'the scan found only '+farm+' solar farm chunks')
assert(checked>8,'only '+checked+' chunks actually checked')
// Nowhere else: a glare needs panels under it.
for(const z of ['Fields','Downtown','Dune sea','Army base']){
 for(let i=-60;i<=60;i++)for(let j=-220;j<=430;j++){
  const b=generate(413,i,j); if(b.zone!==z)continue
  assert.equal(draw(b,mix(413,i,j),18.4).length,0,'a solar glare in '+z)
  i=99;break
 }
}
console.log('solar: '+checked+' of '+farm+' farm chunks, '+panels+' panels - dark at noon and after dark, the whole field alight at sunset - ok')
