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

// The army base had 324 parked tanks, 306 barracks and 249 watchtowers, and not one thing in it that
// moved. The census that found it counted every registered drawing layer, not just eventArt - which is
// the mistake that made half the map look dead the first time I asked.
const LAMP=0xf8f0c4, BEAM=0xf4e7a0
const src=await readFile(new URL('../city/happenings.js',import.meta.url),'utf8')
assert(/\n *if\(b\.zone==='Army base'&&\(g\.night\|\|0\)>\.35\)\{/.test(src),
 'the watchtowers lost their searchlights, or stopped caring whether it is night')

const draw=(b,n,t,night)=>{
 const out=[]
 eventArt({box:(x,y,z,w,l,h,c)=>out.push({x,y,z,w,l,h,c}),person:()=>{},sky:{reduce:false,graphics:'high'}},
  {t,seed:413,night,cards:new Set(),players:[{}],world:{surface:()=>'gravel'}},b,n,()=>0)
 return out
}
let bases=0,checked=0
for(let j=-220;j<=430;j++)for(let i=-60;i<=60;i++){
 const b=generate(413,i,j)
 if(b.zone!=='Army base')continue
 bases++
 if(bases%11)continue
 checked++
 const n=mix(413,i,j)
 const towers=b.items.filter(o=>o.type==='watchtower')
 assert(towers.length>0,'an army base chunk with no watchtower at '+b.id)
 // A searchlight in daylight is an unlit lamp on a pole, and a beam drawn across a sunlit parade
 // ground is worse than none.
 assert.equal(draw(b,n,9.1,0).filter(k=>k.c===BEAM).length,0,'a searchlight burning at midday in '+b.id)
 const night=draw(b,n,9.1,1)
 const beam=night.filter(k=>k.c===BEAM),lamp=night.filter(k=>k.c===LAMP)
 assert.equal(lamp.length,towers.length,'a watchtower without a lamp in '+b.id)
 assert.equal(beam.length,towers.length*9,'a beam of '+beam.length+' for '+towers.length+' towers in '+b.id)
 for(const o of towers){
  const mine=beam.filter(k=>Math.hypot(k.x-o.x,k.y-o.y)<40)
  // It has to come OUT of the tower and go DOWN and AWAY, or it is a row of blocks in the air.
  const r=mine.map(k=>Math.hypot(k.x-o.x,k.y-o.y)).sort((a,c)=>a-c)
  assert(r[0]<7,'the beam starts '+r[0].toFixed(1)+' m from its tower in '+b.id)
  assert(r[r.length-1]>24,'the beam reaches only '+r[r.length-1].toFixed(0)+' m, which lights nothing')
  const far=mine.slice().sort((a,c)=>Math.hypot(c.x-o.x,c.y-o.y)-Math.hypot(a.x-o.x,a.y-o.y))[0]
  const near=mine.slice().sort((a,c)=>Math.hypot(a.x-o.x,a.y-o.y)-Math.hypot(c.x-o.x,c.y-o.y))[0]
  assert(far.z<near.z,'the beam climbs as it goes out, so it points at the sky')
  assert(far.w>near.w,'the beam does not widen, so it is a pole not a light')
 }
 // IT SWEEPS. A searchlight that does not go round is a floodlight, and the whole point of the tower is
 // that the light moves. Sampled across a full turn rather than at two moments, because two moments a
 // half-turn apart look identical.
 const angles=[]
 for(let q=0;q<8;q++){
  const b2=draw(b,n,9.1+q*2.3,1).filter(k=>k.c===LAMP)[0]
  angles.push(Math.atan2(b2.x-towers[0].x,b2.y-towers[0].y))
 }
 const spread=new Set(angles.map(a=>Math.round(a*2))).size
 assert(spread>=4,'the lamp took only '+spread+' directions over 18 s, so it is not sweeping')
}
assert(bases>200,'the scan found only '+bases+' army base chunks, so this rule is untested')
assert(checked>12,'only '+checked+' chunks actually checked')
// And nowhere else: a searchlight over a village is a different game.
for(const z of ['Fields','Snow village','Downtown','Training ground']){
 for(let i=-60;i<=60;i++)for(let j=-220;j<=430;j++){
  const b=generate(413,i,j); if(b.zone!==z)continue
  assert.equal(draw(b,mix(413,i,j),9.1,1).filter(k=>k.c===BEAM).length,0,'a searchlight sweeping over '+z)
  i=99;break
 }
}
console.log('searchlight: '+checked+' of '+bases+' army base chunks - lamps sweeping, beams out and down, dark by day - ok')
