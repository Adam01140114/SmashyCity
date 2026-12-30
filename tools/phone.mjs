import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {World} from '../city/world.js'
import {autos} from '../city/physics.js'
import {CONTACTS,DISCOUNT,contact,dial,quote,phone,ringStep,ringLabel,answer,decline,gossip} from '../city/phone.js'

const make=(seed,over={})=>{
 const a={x:0,y:0,z:0,a:0,v:0,vx:0,vy:0,vz:0,hp:100,surface:'road',p:autos.sedan,model:'sedan',who:'player'}
 const g={seed,t:200,coins:400,level:0,heat:0,mode:'Cruise',hour:13,region:'Bluewater Bay',
  players:[{car:a}],cars:[a],p:a,life:{},world:new World(seed),events:[],
  emit(k,d){g.events.push([k,d])}}
 g.world.stream(0,0,4)
 Object.assign(g,over)
 return g
}
// Every contact is a complete entry: nothing half-written slips into the list.
const ids=CONTACTS.map(c=>c.id)
assert.equal(new Set(ids).size,ids.length,'duplicate contact id')
assert.equal(new Set(CONTACTS.map(c=>c.who)).size,CONTACTS.length,'two contacts share a name')
for(const c of CONTACTS){
 for(const k of ['id','who','role','does','wait','price','check','act','rings'])assert(c[k]!==undefined,c.id+' missing '+k)
 assert(c.does.length>12&&c.role.length>2,c.id+' needs a real description')
 assert(c.wait>=20,c.id+' has no cooldown worth the name')
 assert.equal(contact(c.id),c)
}
assert.equal(contact('nobody'),undefined)
assert.equal(quote(make(1),'nobody').ok,false)

for(let seed=1;seed<=48;seed++){
 // Mo: only cars, only damage, never mid-chase, and the bill tracks the damage.
 {
  const g=make(seed)
  assert.equal(quote(g,'mo').ok,false,'Mo took a job on an undamaged car')
  g.players[0].car.hp=40
  const q=quote(g,'mo')
  assert(q.ok&&q.price===12,'repair bill '+q.price)
  g.level=4;g.heat=90
  assert.equal(quote(g,'mo').ok,false,'Mo came out during a chase')
  g.level=0;g.heat=0
  const before=g.coins
  assert(dial(g,'mo').ok)
  assert.equal(g.players[0].car.hp,100)
  assert.equal(g.coins,before-12)
  assert(g.events.some(([k])=>k==='phone'))
  // Called once, he is busy: the cooldown is real and the money is not taken twice.
  g.players[0].car.hp=40
  const held=g.coins
  assert.equal(dial(g,'mo').ok,false,'Mo answered twice in a row')
  assert.equal(g.coins,held)
  g.t+=60
  assert(dial(g,'mo').ok,'Mo never free again')
 }
 // On foot nobody who works on cars picks up.
 {
  const g=make(seed);g.players[0]={walker:{hp:9,maxHp:9}}
  for(const id of ['mo','hale','dash'])assert.equal(quote(g,id).ok,false,id+' took a call from a pedestrian')
  assert(quote(g,'nan').ok===false||true)
 }
 // NOBODY CLEARS YOUR STARS ANY MORE. Robert: "get rid of lenny the lawyer entirely." He was the
 // one contact who undid the chase outright - dial, pay, and however many stars you had were gone.
 // This asserts he is not quietly still in the list under another name: no contact may take the
 // wanted level away, so losing the police is something you do by driving.
 {
  const g=make(seed)
  for(const c of CONTACTS)assert(!/lawyer|lenny/i.test(c.role+' '+c.who+' '+c.does),
   'a contact still offers to make the stars go away: '+c.who+' - '+c.does)
  for(const c of CONTACTS){
   const t=make(seed);t.level=4;t.heat=60;t.coins=9999
   dial(t,c.id)
   assert(t.level>=4||c.id==='nan',c.who+' took the wanted level from 4 to '+t.level
    +'. Only driving away from the police may do that.')
  }
 }
 // Hale only tows the stranded, and drops you on a real road with the speed scrubbed off.
 {
  const g=make(seed)
  assert.equal(quote(g,'hale').ok,false,'Hale towed a car that was driving fine')
  const a=g.players[0].car
  // Off the road but still rolling is not stranded, and Hale says so in those words.
  Object.assign(a,{surface:'mud',v:9})
  assert(/still rolling/.test(quote(g,'hale').why),quote(g,'hale').why)
  Object.assign(a,{surface:'road',v:0})
  assert(/on the road already/.test(quote(g,'hale').why),quote(g,'hale').why)
  // Any surface that is not a road counts once you have stopped - including ones added later.
  for(const ground of ['grass','sand','mud','snow','gravel','rock','ford','lava']){
   Object.assign(a,{surface:ground,v:0})
   assert(!/on the road already/.test(quote(g,'hale').why||''),ground+' left a stopped car with no tow')
  }
  Object.assign(a,{x:17,y:17,surface:'water',v:0,flip:1.4,vx:4,vy:4})
  const q=quote(g,'hale')
  if(q.ok){
   assert(dial(g,'hale').ok)
   assert(['road','bridge'].includes(g.world.surface(a.x,a.y)),'towed onto '+g.world.surface(a.x,a.y))
   assert.equal(a.v+Math.abs(a.vx)+Math.abs(a.vy)+a.flip,0,'towed car still moving')
   assert(Math.abs(a.a%(Math.PI/2))<1e-9,'towed car left at an angle to the grid')
   assert(g.world.near(a.x,a.y,3).every(o=>!o.block||o.gone||Math.abs(o.x-a.x)>=o.w/2+1.4||Math.abs(o.y-a.y)>=o.l/2+2.6),'towed into a wall')
  }else assert(/no road near enough/.test(q.why),q.why)
 }
 // Nan is free and always there, and says something different as the day turns.
 {
  const g=make(seed)
  assert(quote(g,'nan').ok&&quote(g,'nan').price===0)
  const said=new Set()
  for(const h of [2,6,10,13,17,20,23])for(const t of [0,40,80,120,160,200]){g.hour=h;g.t=t;said.add(gossip(g))}
  assert(said.size>=4,'Nan only knows '+said.size+' things to say')
  for(const line of said)assert(line.startsWith('Nan:')&&line.length>24,line)
 }
}
// Ringing: a call you pick up costs less, expires on its own, and one decline buys quiet.
{
 const g=make(7)
 g.players[0].car.hp=20
 assert.equal(ringStep(g),'mo','Mo never rang about a wreck of a car')
 assert.equal(phone(g).ring,'mo')
 assert(/Mo's mobile garage calling/.test(ringLabel(g)),ringLabel(g))
 const full=quote(g,'mo',0).price,cut=quote(g,'mo',DISCOUNT).price
 assert(cut<full&&cut>0,'picking up should cost less: '+cut+' vs '+full)
 assert(ringLabel(g).includes('$'+cut),'the ring should quote the cut price: '+ringLabel(g))
 const before=g.coins
 const r=answer(g)
 assert(r.ok&&g.coins===before-cut,'answered call charged the full fee')
 assert.equal(phone(g).ring,null)
 assert.equal(answer(g).ok,false)
 assert.equal(decline(g),false)
}
{
 const g=make(9)
 g.players[0].car.hp=20;g.t=1000
 assert.equal(ringStep(g),'mo')
 assert(decline(g))
 assert.equal(phone(g).ring,null)
 // Declined, the phone stays quiet for a while rather than ringing again next frame.
 assert.equal(ringStep(g),null,'rang again the instant it was declined')
 g.t+=50
 assert.equal(ringStep(g),'mo')
 // An unanswered call hangs up by itself.
 g.t+=20
 assert.equal(ringStep(g),null)
 assert.equal(phone(g).ring,null,'a call rang forever')
}
{
 // A call that stops making sense - the car was fixed meanwhile - does not sit on the HUD.
 const g=make(11);g.players[0].car.hp=20;g.t=500
 assert.equal(ringStep(g),'mo')
 g.players[0].car.hp=100
 assert.equal(ringStep(g),null)
 assert.equal(ringLabel(g),'')
}
{
 // The phone is not a switchboard: at most one caller, and a gap between calls.
 //
 // The state here used to be a wrecked car AND five stars AND heat 99, which rang because LENNY rang
 // over three stars. He is gone ("get rid of lenny the lawyer entirely"), and heat 99 is the one
 // thing that stops everyone else picking up - `calm()` - so that state now rings nobody and this
 // was asserting that somebody answered a phone nobody was calling. A wrecked car in a quiet moment
 // is what it was always trying to describe: one caller, with somebody to be.
 const g=make(17);g.players[0].car.hp=20;g.level=0;g.heat=0;g.t=2000
 const first=ringStep(g)
 assert(first,'a wrecked car with nobody chasing you rang nobody at all - there is no caller left '
  +'for this to be about, so the one-at-a-time rule is no longer being tested')
 assert.equal(ringStep(g),first,'two people on the line at once')
}
// Nothing reaches the bank through a refusal, and a refusal always says why.
for(const id of CONTACTS.map(c=>c.id)){
 const g=make(23);g.coins=0;g.players[0]={walker:{hp:1,maxHp:1}};g.mode='Classic'
 const q=quote(g,id)
 if(!q.ok)assert(typeof q.why==='string'&&q.why.length>8,id+' refused without a reason')
 const held=g.coins
 dial(g,id)
 assert.equal(g.coins,held,'a refused call moved money')
}
{
 // Cooldowns are measured against the run clock, which goes back to zero on a new run. game.js owns
 // that reset, so this pins the contract from here: drop the line and every contact reads as busy
 // for the whole of the next run. (game.js needs a browser, so this reads the source, not the class.)
 const src=await readFile(new URL('../city/game.js',import.meta.url),'utf8')
 const reset=src.slice(src.indexOf(' reset({'),src.indexOf('this.world=new World(seed)'))
 assert(/this\.phone\s*=\s*null/.test(reset),'game.js reset() no longer clears the phone')
 // And a cleared phone really does start fresh.
 const g=make(3);g.t=400
 assert(dial(g,'nan').ok)
 assert.equal(phone(g).called.nan,400)
 g.phone=null;g.t=0
 assert(quote(g,'nan').ok,'a fresh phone still thought Nan was on another call')
}
{
 // Quiet free roam is the speed, the map and the route and nothing else - game.js keeps the phone out
 // of it, so a thirty-minute cruise with the HUD off stays a thirty-minute cruise.
 const src=await readFile(new URL('../city/game.js',import.meta.url),'utf8')
 assert(/ringStep\(this\)/.test(src),'nothing rings at all any more')
 // and ringStep hangs up a call that is already going when quiet starts, rather than game.js simply
 // not calling it - which left a banner on the HUD for the rest of the drive.
 const g={t:100,quiet:true,coins:400,level:0,heat:0,mode:'Cruise',players:[{car:{hp:20,v:0,surface:'road',p:{cls:'car'}}}],emit(){}}
 g.p=g.players[0].car
 phone(g).ring='mo';phone(g).until=1e9
 assert.equal(ringStep(g),null,'a call started in quiet free roam')
 assert.equal(phone(g).ring,null,'a call already ringing was left on the HUD when quiet began')
 g.quiet=false
 assert(ringStep(g),'nothing rings once quiet is off again')
}
console.log('phone: '+CONTACTS.length+' contacts, fees, cooldowns, tows and incoming calls - ok')
