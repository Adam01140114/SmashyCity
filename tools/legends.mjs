// Only the character module's static mesh declarations need a renderer.
import assert from 'node:assert/strict'
class Shape {scale(){}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {Getaway}=await import('../city/game.js')
const {meetLegend,challenge,leagues,center}=await import('../city/legends.js')
const {mergeRep,record}=await import('../city/careers.js')
function run(i,seed,pace,tier=0){
 const events=[]
// The start is pinned here on purpose. A race line is defined against where the player is, so this
// check needs the same one every run - it is about racing, not about where a run begins, and since
// city/start.js each seed wakes up somewhere of its own.
 const g=new Getaway((k,d)=>{if(k==='local'&&d.text)events.push(d.text)},{seed,mode:'Cruise',model:i===2?'pickup':'sport',density:2,start:{x:0,y:-12}})
 g.reputation=mergeRep({[leagues[i].key]:tier})
 if(!meetLegend(g,i)||!challenge(g))return ['meet fail']
 const r=g.legend,a=g.p,b=r.car
 let worst=0
 for(let k=0;k<7000&&g.life.job;k++){
  const x=center(seed,i,a.y+12),err=Math.atan2(x-a.x-1.8,12)-a.a
  g.step({turn:Math.max(-1,Math.min(1,err*1.9)),gas:a.v<pace?1:0,brake:a.v>pace+1?.5:0})
  worst=Math.max(worst,Math.abs(b.x-center(seed,i,b.y)))
 }
 return [events.at(-1),Math.round(g.t),Math.round(a.y),Math.round(b.y),Math.round(worst),Math.round(b.hp)]
}
// Keep three full traffic simulations. A slow but moving player should
// be beaten by a rival that has to drive every gate.
for(let i=0;i<3;i++){
 const [msg,t,y,r,err,hp]=run(i,413,12)
 console.log(leagues[i].area,msg,t,r,err,hp)
 assert.match(msg,/won/)
 assert(t<33&&hp>0&&err<11)
}
const {raceStep,nearLegend,roaming}=await import('../city/legends.js')
const {browse}=await import('../city/living.js')
const {Nav}=await import('../city/nav.js')
const {trophies}=await import('../city/collection.js')
const rep=mergeRep(),unlocks=new Set()
for(let i=0;i<3;i++)for(let tier=0;tier<=1;tier++){
 const l=leagues[i]
 const g=new Getaway((k,d)=>{
  if(k==='career')for(const name of record(rep,d.kind))unlocks.add(name)
 },{seed:413,mode:'Cruise'})
 g.reputation=mergeRep(rep)
 assert(meetLegend(g,i))
 const a=g.p,b=g.legend.car
 assert.equal(b.model,l.cars[tier])
 a.a+=Math.PI;assert(!challenge(g));a.a-=Math.PI
 assert(nearLegend(g)&&challenge(g))
 const j=g.life.job,nav=new Nav(),p=j.points[0]
 nav.add(p.x,p.y,p.name);nav.update(g,a,1)
 assert.equal(nav.route.at(-1)[1],j.finish)
 a.x=j.points.at(-1).x;a.y=j.finish
 raceStep(g,j,a)
 assert.equal(j.index,0)
 for(const q of j.points){
  a.x=q.x;a.y=q.y
  raceStep(g,j,a)
 }
 assert(!g.life.job&&!g.legend)
 assert.equal(b.who,'traffic')
 assert.equal(g.coins,tier?180:85)
 assert.equal(rep[l.key],tier+1)
 assert.equal(unlocks.has(l.cars[1]),!!tier)
}
assert.deepEqual([...unlocks].sort(),Object.keys(trophies).sort())
assert.deepEqual(mergeRep(rep,{}),rep)
// pinned for the same reason as the races above: a legend is found relative to where you are
const g=new Getaway(()=>{},{seed:413,mode:'Cruise',start:{x:0,y:-12}})
g.reputation=mergeRep()
g.inView=()=>true
roaming(g,.01);assert(!g.legend)
g.t=3;g.inView=()=>false;roaming(g,.01)
assert(g.legend&&g.cars.includes(g.legend.car))
assert(!challenge(g))
assert(meetLegend(g,2)&&challenge(g))
browse(g)
assert(!g.legend&&!g.life.job&&g.coins===0)
