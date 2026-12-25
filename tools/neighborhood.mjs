import assert from 'node:assert/strict'
import {World} from '../city/world.js'
import {car} from '../city/physics.js'
import {Traffic} from '../city/traffic.js'
import {initLife,useStop,lifeHint,nearby,lifeStep} from '../city/living.js'
import {counter,blockLife} from '../city/neighborhood.js'
import {ground} from '../city/terrain.js'

// THE ROADSIDE BREAKDOWNS ARE GONE and this check is what stops them coming back by accident.
//
// Robert: "I was talking about the ones where it's people broken down on the road and it says bring a
// working car... those are really boring." They were `incidentStep()` in city/neighborhood.js: a parked
// car with its hazards on, dropped into the kerb lane 103 m ahead of you every few seconds, in three
// flavours - Road works, Crash response, Stranded courier. Section 3 below fails if anything starts
// putting one on the street again, and it fails by DRIVING rather than by reading the source, so a
// second mechanism under a different name is caught too.
//
// What is left in that module is the part that was never a breakdown: `counter()` and `localCounter()`,
// which make a pump, a firehall, a body shop or a garage usable as a service, and `blockLife()`, the
// curbside vignettes. Sections 1 and 2 are the old check's service half, unchanged.
const services=new Set()
const s={box(...v){assert(v.every(Number.isFinite))},person(){}}
let blocks=0,sited=0
for(let seed=1;seed<=32;seed++){
 const world=new World(seed),p=car(0,'player','sport',0,0)
 const g={world,p,seed,t:5,coins:0,players:[{car:p}],cars:[p],emit(){},award(){},healed(){}}
 g.traffic=Object.assign(Object.create(Traffic.prototype),{g,r:()=>.5,id:0,failed:0,approved:0})
 initLife(g)

 // 1. A SERVICE FOLLOWS ITS BUILDING. Demolish it or wreck it and the counter closes.
 for(const b of world.chunks.values()){
  blockLife(s,g,b,ground,seed,20)
  blocks++
  for(const o of b.items){
   const service=counter(o)
   if(!service)continue
   services.add(service[0])
   assert(!counter({...o,wreck:true}),'a wrecked '+o.type+' still offers '+service[0])
   assert(!counter({...o,gone:true}),'a demolished '+o.type+' still offers '+service[0])
  }
 }

 // 2. ...and `localCounter` hands one to a car standing outside it, through nearby().
 for(const b of world.chunks.values()){
  for(const o of b.items){
   const service=counter(o)
   if(!service)continue
   Object.assign(p,{x:o.x,y:o.y-o.l/2-2,v:0})
   const found=nearby(g)
   assert(found,'standing at a '+o.type+' at '+Math.round(o.x)+','+Math.round(o.y)+' found no counter')
   assert(found.kind,'the counter found at a '+o.type+' has no kind')
   sited++
   break
  }
  if(sited>seed)break
 }

 // 3. NOTHING PUTS A BROKEN-DOWN CAR ON THE ROAD ANY MORE.
 //
 // Driven, not read: the old breakdown was placed by `lifeStep` from the player's own heading and
 // position, every two seconds of game time, so twelve headings over a couple of minutes of driving
 // used to produce several. The assertion is on the WORLD - a parked traffic car near the player, and
 // `g.life.incident` - rather than on the name of a function, so a replacement under another name
 // fails here too.
 for(let i=0;i<12;i++){
  Object.assign(p,{a:i*Math.PI/2,x:0,y:0,v:0,hp:100})
  g.cars=[p];g.t+=12
  lifeStep(g)
  assert(!g.life.incident,'seed '+seed+': something set g.life.incident again - the roadside '
   +'breakdowns were removed on purpose (AUDIT.md, "Robert asked for the roadside breakdowns to go")')
  const planted=g.cars.filter(a=>a!==p&&a.parked&&a.who==='traffic')
  assert.equal(planted.length,0,'seed '+seed+': '+planted.length+' parked traffic car(s) appeared beside '
   +'the player after one step - that is a roadside breakdown by another name')
  // and the stop prompt never offers to help one
  const hint=lifeHint(g)
  assert(!/Assist crew|Help driver|Take parcel|Road works|Crash response|Stranded courier/.test(hint),
   'seed '+seed+': the HUD still offers a roadside breakdown: '+hint)
 }

 // 4. ...and the message Robert quoted is only ever the city stops' own guard now. Walk up to one of
 // the six West End stops on foot: it still says to bring a working car, which is right - that is the
 // stop telling you it cannot serve a pedestrian, not an activity.
 // not the dealer: that one opens the car shop before it ever reaches the guard
 const stop=g.life.sites.find(x=>x.kind!=='dealer')
 Object.assign(p,{x:stop.x,y:stop.y,v:0,hp:0})
 const said=[]
 g.emit=(k,d)=>{if(k==='local')said.push(d.text)}
 useStop(g)
 assert(said.some(t=>t==='Bring a working car'),'the city stop guard has changed wording: '+said.join(' / '))
 g.emit=()=>{}
}
assert.equal(services.size,3,'the three building services are fuel, repair and dealer; found '+[...services])
console.log('neighborhood: '+blocks+' blocks, '+sited+' counters reached on foot, all three services, and no '
 +'roadside breakdown on 32 worlds x 12 headings - ok')
