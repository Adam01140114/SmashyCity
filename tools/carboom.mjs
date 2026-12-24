// Robert: "also if you shoot at a car for long enought then it should explode and cause an explosion."
//
// It did not, and nothing about the machinery was missing: the fuse (game.js blowAt/fuses) and the
// explosion (air.js boom) both worked, and a CRASH lit them. A SHOT went down a different path -
// walker.js shoot() took the health off by hand and, at zero, sprayed some paint and awarded forty
// points. Measured in the running game before the fix: holding fire took a saloon from 100 to 0 in
// 1.6 seconds and then it sat there, undented, unsmoking, exactly as it had looked at full health.
// A kerbside parked car was worse: it is a world prop, not one of g.cars, so shooting one threw a
// puff of dust and did nothing at all.
//
// So this check fires REAL SHOTS from the real gun at real vehicles and watches what happens. Every
// claim below fails on the build before the fix - that is the point of it.
import {readFileSync} from 'fs'
const fail=m=>{console.error('FAIL: '+m);process.exit(1)}
class Shape {scale(){}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {Getaway}=await import('../city/game.js')
const {shoot,DAMAGE}=await import('../city/walker.js')
const {autos,car}=await import('../city/physics.js')
const {ignite,burning,blastSize,flammable,SMOKES,FLAMES,ALIGHT}=await import('../city/destruction.js')
const {boom}=await import('../city/air.js')

const H=1/60
// Count the explosions through the game's OWN event, not by looking for boom layers left in g.fx:
// the particle pool is 240 and shared, and one explosion pushes enough fire, debris and smoke to
// evict its own two layers. A check that counts what is left in the pool passes and fails for
// reasons that have nothing to do with explosions.
let bangs=0
const g=new Getaway(k=>{if(k==='boom')bangs++},{seed:413,mode:'Cruise'})
g.world.stream(0,0)
const me=g.players[0].walker||{id:0,x:0,y:0,z:0,a:0,perk:{guns:1},hp:100}
// Stand the shooter, and the camera the effects are budgeted around (g.nearest), in the same place:
// burning() spends the shared particle pool only on what is on screen.
const stand=(x,y)=>{me.x=x;me.y=y;me.z=0;const b=g.players[0].car;if(b){b.x=x;b.y=y;b.v=b.vx=b.vy=0}}
stand(0,0)
const booms=()=>bangs
// run the world's fuses for `s` seconds without the rest of the step
const tick=s=>{for(let i=0;i<Math.round(s/H);i++){g.t+=H;g.fuses(H)}}
function put(model,who='parked',x=0,y=9){
 const a=car(90000+Math.floor(Math.random()*1e6),who,model,x,y,Math.PI,0,'#d94f3d')
 a.parked=true;a.ctrl={turn:0,gas:0,brake:1,lock:true};a.goal=null;a.z=0
 g.cars.push(a);return a
}
const aimAt=t=>Math.atan2(t.x-me.x,t.y-me.y)
// hold the trigger down on something until it dies, and say how many rounds it took
function empty(t,max=40){
 let n=0
 while(t.hp>0&&n<max){shoot(g,me,aimAt(t),0,0);n++}
 return n
}

// --- 1. SUSTAINED FIRE ENDS IN AN EXPLOSION ----------------------------------------------------------
{
 const t=put('sedan')
 const n=empty(t)
 if(t.hp>0)fail('forty rounds into a saloon and it is still on '+Math.round(t.hp)+' health')
 // the balance: long enough to be a commitment (you stand still and exposed while you do it), short
 // enough that you can see it working. Eight rounds is about 1.4 s of continuous fire.
 if(n<6)fail('a saloon dies in '+n+' rounds - at that price the gun is a win button')
 if(n>16)fail('a saloon takes '+n+' rounds, which is a chore rather than a decision')
 if(!t.blowAt)fail('a car shot to zero health has no fuse: this is exactly what Robert reported - it '
  +'stops, and nothing else happens')
 const before=booms()
 tick(2.5)
 if(booms()<=before)fail('the fuse was lit and nothing ever went off')
 if(!t.blewAt)fail('nothing recorded when it went up, so the hull cannot smoulder afterwards')
 var shotsToKill=n
}

// --- 2. IT HAS TO BUILD: SMOKE, THEN FIRE, BEFORE THE BANG --------------------------------------------
// A car at 12 health used to look exactly like a car at 100. You could not tell you were winning and -
// now that they go up - you could not tell when to get clear.
{
 // One car, alone in the world, so the count is that car's and nothing else's - and driven through
 // the game's OWN step hook (fuses), not by calling burning() here. A check that calls the painter
 // directly stays green when nothing in the game ever calls it, which is the whole bug class this
 // repository keeps hitting: a feature that works perfectly and is never reached.
 // (five short runs rather than one long one: every emitter here is a per-frame chance, the particle
 // pool only holds 240, and a single sample of a random process makes a check that fails on a quiet
 // afternoon and passes on a busy one)
 const look=(hp,secs=2,runs=5)=>{
  const all=g.cars
  const t=car(123,'parked','sedan',0,9,Math.PI,0,'#d94f3d');t.z=0;t.hp=hp
  g.cars=[t]
  let n=0,smoke=0,fire=0
  for(let r=0;r<runs;r++){
   g.fx.length=0
   for(let i=0;i<Math.round(secs/H);i++){g.t+=H;g.fuses(H)}
   n+=g.fx.length
   smoke+=g.fx.filter(f=>f.smoke).length
   fire+=g.fx.filter(f=>!f.smoke&&/^#ff/.test(f.col||'')).length
  }
  g.cars=all
  return {n,smoke,fire}
 }
 stand(0,0)
 const healthy=look(100),half=look(SMOKES-4),hurt=look(FLAMES-4),last=look(ALIGHT-4)
 if(healthy.n)fail('an undamaged car is smoking ('+healthy.n+' particles)')
 if(!half.smoke)fail('a car on half health shows nothing at all - there is no warning that it is burning, '
  +'and nothing in the game step is drawing it')
 if(half.fire)fail('a car on half health is already in flames: the stages have collapsed into one')
 if(!hurt.fire)fail('a car two thirds destroyed shows no fire')
 if(!(last.fire>hurt.fire))fail('a car one shot from exploding ('+last.fire+' flames) looks no worse '
  +'than one three shots away ('+hurt.fire+') - the player cannot tell when to get clear')
 // and the SMOKE builds on its own, not just by having flames added on top of it
 if(!(last.smoke>half.smoke*1.8))fail('the smoke does not thicken as the car dies: '+half.smoke
  +' puffs at half health, '+last.smoke+' at the end (about three times as many is the design)')
 var stages=[half.smoke,hurt.smoke,last.smoke]
 var flames=[half.fire,hurt.fire,last.fire]
}

// --- 3. THE EXPLOSION HAS CONSEQUENCES ----------------------------------------------------------------
{
 stand(44,42)
 const t=put('sedan',undefined,40,40)
 const near=put('sedan',undefined,43,40)      // 3 m away
 const far=put('sedan',undefined,40,70)       // 30 m away: outside any car blast
 const w=g.players[0].walker
 if(w){w.x=44;w.y=42;w.hp=100;w.inv=0;w.down=0;w.downed=false}
 const nearHp=near.hp,farHp=far.hp
 t.hp=0;ignite(g,t,.1);tick(.4)
 if(near.hp>=nearHp)fail('a car 3 m from the explosion took no damage')
 if(!(Math.abs(near.vx)+Math.abs(near.vy)>.5))fail('a car 3 m from the explosion was not shoved')
 if(far.hp<farHp)fail('a car 30 m away was damaged: a car bomb is not a nuke')
 if(w&&w.hp>=100)fail('the player standing 4 m from the explosion was not hurt by it')
 if(w&&!w.down)fail('the player standing 4 m from the explosion was not knocked off their feet')
 // --- and a chain: the neighbour it left in flames goes up too, a beat later, not at the same instant
 if(!near.blowAt&&!near.blewAt)fail('a car left burning beside an explosion never goes up: there is no chain')
 const b=booms();tick(2.5)
 if(booms()<=b)fail('the neighbour was given a fuse and never exploded')
 // --- the spacing that matters: city/curb.js parks cars 5.6-7.9 m apart along a kerb. A chain that
 // only works at 3 m never happens in the street; one that works at 12 m runs down the whole block.
 stand(-300,-306)
 const p1=put('sedan',undefined,-300,-300),p2=put('sedan',undefined,-294,-300)
 const p3=put('sedan',undefined,-292,-300),p4=put('sedan',undefined,-288,-300)
 p1.hp=0;ignite(g,p1,.1);tick(.5)
 if(!p2.blowAt&&!p2.blewAt)fail('two cars parked 6 m apart - the spacing city/curb.js lays down along a '
  +'kerb - do not chain, so "a chain if cars are parked close" is true of no real pair in the city')
 // 8 m is still inside the blast and takes damage from it, and must NOT catch: otherwise every car
 // the fireball touches at all goes up and one shot runs a chain down the whole block
 if(!(p3.hp<100))fail('this check proves nothing: the car 8 m away was outside the blast altogether')
 if(p3.blowAt||p3.blewAt)fail('a car 8 m away caught fire: anything the fireball so much as touches '
  +'goes up, and one shot would take out a whole street')
 if(p4.blowAt||p4.blewAt)fail('a car 12 m away, outside the blast entirely, caught fire')
 // --- and the other half of the chain: a neighbour the blast KILLS outright. A blast takes health off
 // by hand rather than through damage(), so this is a second path and needs its own fuse.
 stand(-44,-42)
 const src=put('sedan',undefined,-40,-40)
 const wreck=put('sedan',undefined,-42,-40)
 wreck.hp=8                                   // already shot to pieces: this blast finishes it
 src.hp=0;ignite(g,src,.1);tick(.4)
 if(wreck.hp>0)fail('this check proves nothing: the blast did not kill the neighbour outright')
 if(!wreck.blowAt&&!wreck.blewAt)fail('a car a blast destroys outright never goes up - the chain only '
  +'works on the ones it leaves alive')
 // and it goes almost at once, where one merely set alight takes a beat longer: a wreck thrown into
 // the air by the blast beside it is part of the same bang, and a car that catches is its own event
 if(wreck.blowAt&&wreck.blowAt-g.t>1)fail('a car destroyed outright by a blast waits '
  +(wreck.blowAt-g.t).toFixed(1)+' s - that is the slow "it caught fire" fuse, not the chain')
 const b2=booms();tick(2.5)
 if(booms()<=b2)fail('the car the blast destroyed was given a fuse and never exploded')
 var chainHp=Math.round(nearHp-0)
}

// --- 3b. A MINE IS NOT A BURNING FUEL TANK ------------------------------------------------------------
// Only the kinds of explosion that say so set vehicles alight, and a land mine does not. Without that
// distinction the chain quietly rewrites the minefield: three mines are survivable and four are not
// (tools/mines.mjs), which holds only while driving over one leaves a healthy car dented, not burning.
{
 const {MINE_HURT}=await import('../city/chaos.js')
 stand(300,298)
 const t=put('sedan',undefined,300,300)
 boom(g,t.x,t.y,0,1.6,MINE_HURT)                 // exactly the call chaos.js makes when you drive over one
 if(t.hp<=0)fail('one mine wrecks a healthy car outright - this check is testing the wrong thing')
 if(t.blowAt||t.blewAt)fail('driving over ONE mine sets a healthy car alight, so one mine is now a kill: '
  +'three were meant to be survivable')
 // but a mine that WRECKS a car still blows it up - a wreck is a wreck however it was made
 stand(320,298)
 const u=put('sedan',undefined,320,300);u.hp=12
 boom(g,u.x,u.y,0,1.6,MINE_HURT)
 if(u.hp>0)fail('this check proves nothing: the mine did not wreck the car')
 if(!u.blowAt&&!u.blewAt)fail('a car a mine wrecks does not go up')
}

// --- 4. GENERAL: ANY VEHICLE, AND NOT THE AIRCRAFT (city/air.js owns those) -----------------------------
{
 for(const model of ['moto','boat','bus','tank','pickup']){
  stand(200,195)
  const t=put(model,'parked',200+Math.random()*40,200)
  t.hp=0
  if(!ignite(g,t))fail('a '+model+' cannot catch fire, so "shoot it until it explodes" is a rule for cars only')
  if(!(blastSize(t)>0))fail('a '+model+' explodes at no size at all')
 }
 if(!(blastSize({p:autos.bus})>blastSize({p:autos.mini})))
  fail('a bus goes up no bigger than a mini: the blast is not sized by what is exploding')
 if(!(blastSize({p:autos.tanker})>blastSize({p:autos.bus})))fail('the tanker lost its outsized explosion')
 for(const [model,who] of [['heli','air'],['plane','traffic'],['heli','traffic']]){
  const t={x:500,y:500,z:12,a:0,hp:0,who,p:autos[model]}
  if(flammable(t))fail('a '+model+' is on the ground fuse: air.js already smokes it, spins it down and '
   +'blows it where it lands, and a fuse here would go off under one that is still flying')
  if(ignite(g,t))fail('a '+model+' was given a ground fuse')
 }
}

// --- 5. NOTHING BLOWS UP TWICE, AND A CHAIN CANNOT RUN AWAY -------------------------------------------
{
 stand(-200,-205)
 const t=put('sedan','parked',-200,-200)
 t.hp=0
 if(!ignite(g,t))fail('ignite refused to light a fresh wreck')
 if(ignite(g,t))fail('the same car can be lit twice - a chain of two cars could bounce for ever')
 tick(2.5)
 if(ignite(g,t))fail('a car that has already gone up can be lit again')
}

// --- 6. A CAR PARKED AT THE KERB IS A CAR -------------------------------------------------------------
// The streets are full of these and they are world props, not g.cars. Before the fix a shot at one
// threw a puff of dust: no health, no sparks, no wreck, no explosion.
{
 let o=null
 for(let r=30;r<=260&&!o;r+=40)o=[...g.world.near(0,0,r)].find(q=>q.type==='curbCar'&&!q.gone)
 if(!o)fail('no kerbside parked car anywhere near the start - this check proves nothing')
 stand(o.x,o.y-7)
 const was=g.cars.length
 shoot(g,me,Math.atan2(o.x-me.x,o.y-me.y),0,0)
 if(g.cars.length<=was)fail('shooting a car parked at the kerb still does nothing at all - it stays a '
  +'lump of scenery, and most cars a player walks past are these')
 const a=g.cars[g.cars.length-1]
 if(!(a.hp<100))fail('the kerbside car became a car and took no damage from the shot that found it')
 const n=empty(a)+1
 if(!a.blowAt)fail('a kerbside parked car shot to pieces does not go up')
 var kerb=n
}

console.log('carboom: '+shotsToKill+' rounds of the Acorn Blaster ('+DAMAGE+' a hit, x1.4 off the police) '
 +'wreck a saloon and light its fuse, and it explodes · '+kerb+' rounds do it to a car parked at the kerb, '
 +'which used to be bulletproof scenery · the damage builds '+stages.join('/')+' particles and '
 +flames.join('/')+' flames at half, two thirds and seven eighths gone · the blast hurts and shoves a car '
 +'3 m away, knocks the player flat, misses one 30 m away, and chains into the neighbour it left burning · '
 +'bikes, boats, buses and tanks all catch, aircraft do not, and nothing goes up twice')
