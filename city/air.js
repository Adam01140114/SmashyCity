// The air war (city/game.js runs air() every tick, after the vehicles move).
// When you fly - a plane, or a helicopter - police helicopters come after you (who:'air': they fly themselves, here,
// not with physics.js). They keep near you, a little above you, and shoot in bursts: tracers, and each hit dents what
// you fly. Shoot back with the fire button (Q / J / the mouse / R1): your guns fire ahead and find a helicopter in front
// of you whatever its height. A helicopter shot down smokes, spins, falls and goes up in a big explosion where it hits
// (it hurts what's near). More come: one 6 s after you take off, then one every 20-35 s, two at a time from 3 stars.
// Your aircraft shot to nothing: the engine dies and it glides down smoking - jump out (your parachute opens,
// city/walker.js) or go down with it; hit it more on the way down and it blows up in the air.
import {car,clamp,smooth,distance} from './physics.js'
import {ignite,FUSE,FLAMES,CATCH} from './destruction.js'
import {CUBE_STEP,FIRE_CUBE,ALIEN_CUBE,SOOT_CUBE,SHARD_N,cubeYaw,cubeBudget} from './blast.js'
import {TUNE} from './tune.js'
const TAU=Math.PI*2
export const AIR={speed:64,range:72,burst:.65,pause:1.6,rate:.13,dmg:5,gun:115,gunRate:.085,gunDmg:7,first:6}
export const aircraft=a=>a.p.cls==='plane'||a.p.cls==='heli'
// Armed and off the ground: the one condition under which the crosshair means anything, and it is
// exactly the condition guns() fires under, so the sight cannot promise a shot the guns refuse.
export const flyingGun=a=>aircraft(a)&&a.hp>0&&a.z>=1
// (one of you up in the air, still flying)
const flying=q=>!q.out&&q.car&&aircraft(q.car)&&q.car.z>2.5&&q.car.hp>0
export function air(g,h){
 const up=g.hunt?.phase==='free'?[]:g.players.filter(flying)
 // more helicopters while you're up (none in Cruise: no police there); land and they give up
 if(up.length&&g.level>0){
  g.airT=(g.airT??AIR.first)-h
  const max=g.level>=3?2:1,alive=g.cars.filter(a=>a.who==='air'&&a.hp>0).length
  if(g.airT<=0&&alive<max){spawn(g,up[Math.floor(Math.random()*up.length)].car);g.airT=20+Math.random()*15}
 }else g.airT=Math.max(g.airT??AIR.first,AIR.first)
 for(const a of g.cars)if(a.who==='air'){
  fly(g,a,up,h)
  if(a.hp>0&&a.hp<68&&!a.shot){
   const hurt=1-a.hp/68                       // 0 at the first real damage, 1 just before it goes
   if(Math.random()<h*(6+hurt*34)){
    const back=-1.6, sa=Math.sin(a.a),ca=Math.cos(a.a)
    g.spray(a.x-sa*back,a.y-ca*back,hurt>.62?'#2e2b33':'#7e7a84',1,.5+hurt*.9,true,(a.z||0)+.4)
   }
   // and fire licking out of it once it is nearly done
   if(hurt>.72&&Math.random()<h*16)g.spray(a.x,a.y,Math.random()<.5?'#ff9a3a':'#ffd24a',1,.3,false,(a.z||0)+.5)
  }
 }
 // your guns, and the smoke off anything flying that's hurt
 for(const q of g.players)if(!q.out&&q.car&&aircraft(q.car))guns(g,q,q.car,h)
 for(const a of g.cars)if(aircraft(a)&&a.z>.5&&a.hp<45&&Math.random()<h*(a.hp<=0?32:12)){
  const s=Math.sin(a.a),c=Math.cos(a.a);g.spray(a.x-s*1.8,a.y-c*1.8,a.hp<=0?'#3b3842':'#67646f',1,.75,true,a.z+.4)
 }
 // shot down: it hits the ground - a big explosion, and whoever was still in it is gone; or it blew up in the air
 for(const a of g.cars){
  if(!a.shot||a.boomed||a.who==='air')continue
  if(a.blown||a.z<.3){
   a.boomed=true;boom(g,a.x,a.y,a.blown?a.z:0,a.blown?1.1:1.25)
   const q=g.players.find(q=>q.car===a)
   if(a.blown)a.remove=true;else Object.assign(a,{hp:0,vx:0,vy:0,v:0,forward:0,who:q?a.who:'parked',parked:!q})
   if(q&&!q.out)g.lose(q,a.downBy||(a.blown?'Blown out of the sky':'Shot down'))
  }
 }
 if(g.cars.some(a=>a.remove))g.cars=g.cars.filter(a=>!a.remove)
}
function spawn(g,t){
 // (from ahead of you, somewhere off to one side, ~140 m out: it comes at you, rather than chasing a fast plane)
 const ang=t.a+(Math.random()-.5)*2.2,id=90000+(g.airId=(g.airId||0)+1)
 const a=car(id,'air','heli',t.x+Math.sin(ang)*140,t.y+Math.cos(ang)*140,ang+Math.PI,0)
 Object.assign(a,{z:Math.max(9,t.z+5),cop:true,cool:1.5,burst:0,shotT:0,rotor:0})
 g.cars.push(a);g.emit('air',{})
}
function fly(g,a,up,h){
 a.age+=h;a.hit=Math.max(0,(a.hit||0)-h);a.rotor=(a.rotor||0)+h*(a.boomed?0:32)
 if(a.hp<=0)return fall(g,a,h)
 // its target: the nearest of you in the air; nobody up any more, it climbs away and is gone once out of sight
 let t=null,bd=1e9;for(const q of up){const d=distance(q.car,a);if(d<bd){bd=d;t=q.car}}
 let gx,gy,gz
 if(t){
  // about 30 m off you, slowly circling, a few metres up; a little ahead of a fast plane
  const k=g.t*.33+a.id*1.7;gx=t.x+t.vx*.7+Math.sin(k)*30;gy=t.y+t.vy*.7+Math.cos(k)*30;gz=Math.max(8,t.z+3);a.gone=0
  a.tv=Math.hypot(t.vx,t.vy)
 }else{
  const p=g.nearest(a),d=distance(a,p)||1;gx=a.x+(a.x-p.x)/d*80;gy=a.y+(a.y-p.y)/d*80;gz=30;a.gone=(a.gone||0)+h
  if(a.gone>10&&d>170){a.remove=true;return}
 }
 // (as fast as it needs: faster than any plane when it's far behind, your speed once it's with you)
 const dx=gx-a.x,dy=gy-a.y,d=Math.hypot(dx,dy)||1,sp=Math.min(AIR.speed,(a.tv||0)+d*1.3)
 a.vx=smooth(a.vx,dx/d*sp,h*1.5);a.vy=smooth(a.vy,dy/d*sp,h*1.5);a.vz=clamp((gz-a.z)*1.1,-8,8)
 a.x+=a.vx*h;a.y+=a.vy*h;a.z+=a.vz*h;a.v=Math.hypot(a.vx,a.vy);a.forward=a.v
 // its nose: toward you when it has you (to shoot), else the way it goes
 const face=t?Math.atan2(t.x-a.x,t.y-a.y):Math.atan2(a.vx,a.vy),da=((face-a.a+Math.PI)%TAU+TAU)%TAU-Math.PI
 a.omega=clamp(da*3,-2.6,2.6);a.a+=a.omega*h
 a.lean=smooth(a.lean||0,clamp(-a.omega*.08,-.25,.25),h*4);a.pitch=smooth(a.pitch||0,clamp(a.v/AIR.speed*.12,0,.14),h*3)
 // bursts at you while you're in range and in front of its nose
 a.cool-=h
 if(t&&bd<AIR.range&&Math.abs(da)<.6){
  if(a.cool<=0){a.burst=AIR.burst;a.cool=AIR.burst+AIR.pause+Math.random()*.8}
  if(a.burst>0){a.burst-=h;a.shotT-=h;if(a.shotT<=0){a.shotT=AIR.rate;fire(g,a,t,bd)}}
 }
}
// one round at you: a hit more often the closer it is and the slower you go
function fire(g,a,t,d){
 const lead=d/260,hit=Math.random()<clamp(.72-d/170-t.v/230,.16,.6),sp=hit?1.1:9
 const x1=t.x+t.vx*lead+(Math.random()-.5)*sp,y1=t.y+t.vy*lead+(Math.random()-.5)*sp,z1=t.z+(Math.random()-.5)*(hit?.6:4)
 const s=Math.sin(a.a),c=Math.cos(a.a)
 g.fx.push({x:a.x+s*1.6,y:a.y+c*1.6,z:a.z-.3,x1,y1,z1,tracer:true,air:true,age:0,dur:.12,col:'#ff9a52'})
 g.emit('airshot',{})
 if(hit)hurt(g,t,AIR.dmg)
}
// a hit on something flying: down to nothing and the engine dies (it glides down smoking, physics.js); hit more on the
// way down and it blows up in the air
export function hurt(g,a,dmg){
 a.hit=.15;g.spray(a.x,a.y,'#ffcb3c',2,.12,false,a.z)
 if(a.hp>0){
  a.hp=Math.max(0,a.hp-dmg)
  if(a.hp<=0){a.shot=true;const q=g.players.find(q=>q.car===a);g.emit('engine',{q})}
 }else if(a.z>1.2){a.over=(a.over||0)+dmg;if(a.over>=26)a.blown=true}
}
// ---------------------------------------------------------------- flying into things
// WHAT A BUILDING DOES TO AN AIRCRAFT.
//
// Robert: "add a game mechanic where the player cant crash into buildings with the plane or else the
// plane will explode, that makes flying it through the city more risky."
//
// WHAT WAS ACTUALLY WRONG, because it is not quite what it looks like. An aircraft is not outside the
// collision system - city/game.js runs the same `o.block` loop for it that it runs for a car, so a
// plane flown squarely at a skyscraper does stop. But what it stops with is the FUSELAGE, and that is
// all the game has ever known about an aircraft's shape: city/physics.js car() builds the collision
// body out of `p.w`, which is 1.9 m for a plane and 2.4 m for a helicopter, giving three overlapping
// discs 0.93 m across down the centre line. The WING is 9.8 m across and the rotor disc 9.78 m, so
// the outer four metres of each side has no collision at all - fly past a tower with three metres of
// daylight on the nose and the wing goes clean through the wall. And where it did stop, it only
// stopped: it hung there in mid-air grinding against the stonework, losing a little health every
// 0.39 s, and when it finally died it dropped without ever exploding, because ignite() does not light
// aircraft (destruction.js flammable) and the explosion in air() below only fires for something that
// was SHOT down.
//
// So this is the rule, and it is about the whole aircraft rather than its fuselage.
//
// WHAT COUNTS AS A BUILDING. A world item that BLOCKS, is built of STONE, and stands at least CRASH_H
// metres. Stone is the game's own word for "you cannot smash through this" - city/game.js materials
// gives it infinite mass and infinite health, where wood, metal, plastic, glass and drystone can all
// be broken - so it is already the set of things a vehicle is simply stopped by, which is exactly the
// set that should kill an aircraft. On seed 413 it is the buildings (shop, house, office,
// skyscraper, hospital, hangar, barracks, policehq, the haunted house), the bridge pylons (col), the
// roof doors on top of the towers and the walls along a viaduct (guard). The height bar keeps the
// stone things that are not structures out of it without naming any of them: a boulder tops out at
// 1.9 m, a gravestone at 1.1, a garden wall at 2.1, a parked car at 1.5.
//
// WHAT IS DELIBERATELY NOT IN IT, and is for Robert to say yes or no to: trees (wood), street lamps,
// traffic signals, cranes, gantries, masts and advertising hoardings (metal), the ground, bridge
// DECKS - which are `span` items and do not block at all - and water. He said buildings, so this is
// buildings and the stone structures that are indistinguishable from them.
//
// WHY THERE IS A SPEED. A helicopter is landed deliberately, next to things, and a machine that blew
// up for brushing a wall at walking pace would be infuriating - it is the one aircraft in this game
// you are MEANT to park on a roof. So each class states the speed at which it is flying rather than
// manoeuvring. A plane cannot stay in the air below 26 m/s at all (physics.js), so 18 means "any
// plane that is really flying, and a fast one on the runway"; a helicopter tops out at 34, so 14 is
// about forty per cent of full tilt - well past anything you would do on purpose beside a building.
// Below the bar, nothing new happens: the fuselage is stopped by the wall the way it always was.
//
// WHY THE POLICE ARE EXEMPT. A `who:'air'` helicopter is flown by fly() above, which has no obstacle
// avoidance whatever - it takes the straight line to you and holds it. Downtown that is a line
// through a tower every few seconds, so this rule applied to them would quietly delete the air war
// over the one part of the map where it matters most. The rule is for aircraft a PLAYER is flying.
//
// THE SPAN IS WRITTEN DOWN IN TWO PLACES and held together by a check rather than by a promise:
// city/models-v-aircraft.js draws the wing 9.8 m across and the rotor 9.78, and tools/airframe.mjs
// measures what that file actually draws and fails if these numbers have drifted from it. The height
// is the same arrangement. Nothing here may guess at a shape the model does not have.
export const SPAN={plane:9.8,heli:9.78}
export const AIRFRAME_H={plane:2.6,heli:2.95}
export const CRASH_SPEED={plane:18,heli:14}
export const CRASH_H=4
// IS ANY PART OF THIS AIRCRAFT INSIDE A BUILDING? Seven points, in the aircraft's own frame: the
// nose, the tail, the middle, and four out along the wing. Forward is (sin a, cos a) and the right
// hand is (cos a, -sin a), the same two vectors guns() lays its barrels on. A helicopter's reach is
// its rotor DISC - the blades sweep forward and aft as well as out to the sides - so its fore-and-aft
// reach is the disc's radius rather than the body's.
export function flewInto(g,a){
 const cls=a.p&&a.p.cls
 if(cls!=='plane'&&cls!=='heli')return null
 if(!(a.hp>0)||a.who==='air'||a.who==='ufo')return null
 const v=Math.hypot(a.vx||0,a.vy||0)
 if(v<CRASH_SPEED[cls])return null
 const half=SPAN[cls]*.5, fore=cls==='heli'?half:(a.p.l||7.4)*.5
 const s=Math.sin(a.a),c=Math.cos(a.a),z=a.z||0
 const pts=[[0,fore],[0,-fore],[0,0],[-half,0],[half,0],[-half*.55,0],[half*.55,0]]
 for(const o of g.world.near(a.x,a.y,Math.max(half,fore)+1)){
  if(!o.block||o.mat!=='stone'||!((o.h||0)>=CRASH_H))continue
  if(!g.world.inWay(o,z,a.G,AIRFRAME_H[cls]))continue
  for(const [u,f] of pts){
   const px=a.x+f*s+u*c, py=a.y+f*c-u*s
   if(Math.abs(px-o.x)<o.w*.5&&Math.abs(py-o.y)<o.l*.5)return {o,v,x:px,y:py}
  }
 }
 return null
}
// AND WHAT IT DOES. A bang on the stonework where it went in, the aircraft dead and its way taken off
// it so it drops against the wall instead of grinding on through, and `shot` set - which is how the
// rest of this file already knows an aircraft is coming down: physics.js glides it down at 7 m/s
// rather than dropping it like a stone, the smoke and fire above trail off it on the way, and the
// loop in air() blows it up properly where it lands and leaves the hulk (city/wreck.js) in the
// street. `downBy` is so the words on the screen say what happened, instead of "Shot down".
export function crashInto(g,a,hit){
 a.hp=0;a.shot=true;a.hit=.4
 a.downBy='Flew into a building'
 a.forward=Math.min(a.forward||0,5)
 a.vx*=.12;a.vy*=.12;a.v=Math.hypot(a.vx,a.vy)
 a.vz=Math.min(a.vz||0,-4)
 a.thr=0
 const q=g.players.find(q=>q.car===a)
 if(q)g.emit('engine',{q})
 // the fireball against the wall: smaller than the one where it lands, and it hurts what is around
 // it the way any vehicle going up does
 boom(g,hit.x,hit.y,(a.z||0)+.3,.95)
 g.spray(hit.x,hit.y,'#8d8794',8,.9,true,(a.z||0)+.5)
 return true
}
export const MISSILE_RATE=.72   // seconds between launches: slow enough that each one is a decision
// WHERE THIS AIRCRAFT'S GUNS POINT. The airframe's heading unless the player is aiming, in which case
// it is the bearing to whatever the crosshair is sitting on (city/main.js aimAt, handed over as
// cmd.aim). One function, asked by the cannon and by the missile pods, so a helicopter and a plane
// cannot end up aiming differently; and `a.a` is the fallback, so a pad, a phone and the cockpit view
// - none of which aim with a pointer - shoot down the nose exactly as they always did.
//
// It takes the COMMAND rather than the player so that nothing here has to know how a player is
// steered: buddy.js and the network hand over the same shape.
export const gunHeading=(a,cmd)=>cmd&&cmd.aim!=null?cmd.aim:a.a
export function missile(g,a,A=a.a){
 a.pod=1-(a.pod||0)
 const side=(a.pod?1:-1)*a.p.w*.42
 // The pod is on the AIRFRAME, so where the rocket leaves from follows the aircraft; where it goes
 // follows the sight. On a helicopter those are routinely 90 degrees apart - it can hover sideways -
 // and that gap is the whole reason this change exists.
 const bs=Math.sin(a.a),bc=Math.cos(a.a)
 const s=Math.sin(A),c=Math.cos(A)
 const x0=a.x+bs*1.9+bc*side, y0=a.y+bc*1.9-bs*side
 // down the sight and a little below it: you are above what you are shooting at
 const S=52, drop=-.18
 g.shells.push({x:x0,y:y0,z:(a.z||0)-.25,vx:s*S,vy:c*S,vz:drop*S,age:0,from:a,missile:true})
 g.spray(x0+s*.9,y0+c*.9,'#ffd98a',5,.28,false,(a.z||0)-.2)
 g.spray(x0,y0,'#8d8794',4,.75,true,(a.z||0)-.25)
 g.emit('tankfire',{})
}

// your guns: two, firing in turn, down the sight - which is the nose unless you are aiming with a
// mouse, in which case it is wherever the crosshair is (gunHeading) - or, in a helicopter, its
// missile pods
export function guns(g,q,a,h){
 a.gunT=(a.gunT||0)-h
 if(!q.cmd.fire||a.gunT>0||a.hp<=0||a.z<1)return
 const A=gunHeading(a,q.cmd)
 if(a.p.cls==='heli'){a.gunT=MISSILE_RATE;missile(g,a,A);return}
 a.gunT=AIR.gunRate;a.gunSide=-(a.gunSide||1)
 // the muzzle is on the wing (the airframe); the burst goes down the sight (A)
 const bs=Math.sin(a.a),bc=Math.cos(a.a),s=Math.sin(A),c=Math.cos(A)
 const side=a.gunSide*a.p.w*.45,x0=a.x+bs*2+bc*side,y0=a.y+bc*2-bs*side
 // WHAT THE CROSSHAIR IS ON, which since the sight went in (city/main.js, .cross.air) is a promise
 // the guns have to keep. They used to find ONLY another aircraft - so with a reticle on the screen
 // you could put it squarely on a car in the street, fire, and have the burst sail through it.
 // Everything with a hull is a target now: traffic, parked cars, police on the road, the tank, and
 // the helicopters this was written for, which still come first when two are both in the cone.
 //
 // The cone is the same one, and it is deliberately narrow: AIR.gun long, widening a little with
 // range the way a burst does. It is NOT a lock - nothing turns the bullets - it is the search for
 // what the barrel is already pointing at. What changed is only WHERE the barrel points: it used to
 // be the nose and nothing else, and it is now the sight (A above), which is the nose until the
 // player aims. The cone is laid along A, so the thing under the crosshair is the thing in the cone.
 let best=null,bd=AIR.gun,bestAir=false
 for(const o of g.cars){
  if(o===a||o.hp<=0||o.remove)continue
  const air=o.who==='air'||o.who==='ufo'
  const dx=o.x-x0,dy=o.y-y0,along=dx*s+dy*c
  if(along<2||along>AIR.gun)continue
  if(Math.abs(dx*c-dy*s)>3.5+along*.07||Math.abs((o.z||0)-a.z)>6+along*.1)continue
  // an aircraft in the cone beats a car in the cone, however much closer the car is: the thing
  // shooting back at you is the thing you meant to point at
  if(bestAir&&!air)continue
  if(air&&!bestAir){best=o;bd=along;bestAir=true;continue}
  if(along<bd){best=o;bd=along;bestAir=air}
 }
 // with nothing in the cone the tracer runs out to where the sight is looking - down the nose, on
 // the line the shot really takes - so a miss shows you how far off you were
 const x1=best?best.x:x0+s*AIR.gun*.8,y1=best?best.y:y0+c*AIR.gun*.8
 const z1=best?(best.z||0)+.6:Math.max(0,a.z-AIR.gun*.8*.028)
 g.fx.push({x:x0,y:y0,z:a.z,x1,y1,z1,tracer:true,air:true,age:0,dur:.08,col:'#fff2a8'})
 g.emit('shot',{who:a})
 if(best&&Math.random()<.82){
  best.hp=Math.max(0,best.hp-AIR.gunDmg);best.hit=.15
  g.spray(best.x,best.y,'#ffcb3c',3,.12,false,best.z||0)
  if(best.hp<=0&&best.who==='air')downed(g,best)
 }
}
// a police helicopter shot down: points, and the next one takes a while
function downed(g,a){
 a.spin=(Math.random()<.5?-1:1)*(4+Math.random()*2);a.vz=Math.min(a.vz,0)
 g.award(500,'Chopper down');g.airT=Math.max(g.airT??0,18+Math.random()*14);g.emit('chopper',{})
}
// going down: spinning, smoking, faster and faster - then the explosion where it hits; the wreck stays a while
function fall(g,a,h){
 if(a.boomed){if(distance(a,g.nearest(a))>220)a.remove=true;return}
 a.fallT=(a.fallT||0)+h
 // it sinks rather than drops: autorotation holds it up at first and gives way as it goes
 a.vz-=(4.5+a.fallT*4.5)*h
 a.z+=a.vz*h
 // the spin winds UP; it does not start at full tilt
 a.a+=(a.spin||5)*Math.min(1,a.fallT*.7)*h
 // and it keeps its forward way for a while, which is what makes it read as gliding down rather than dropped
 a.vx*=1-h*.25;a.vy*=1-h*.25;a.x+=a.vx*h;a.y+=a.vy*h;a.v=Math.hypot(a.vx,a.vy)
 a.lean=smooth(a.lean||0,.22+Math.min(.4,a.fallT*.2),h*2)
 // the trail on the way down: thick black smoke and fire, dropped where it has been
 if(Math.random()<h*46)g.spray(a.x,a.y,'#26242b',1,1.5,true,(a.z||0)+.3)
 if(Math.random()<h*30)g.spray(a.x,a.y,Math.random()<.5?'#ff8a2a':'#ffc24a',1,.45,false,(a.z||0)+.3)
 if(a.z<=0){a.z=0;a.boomed=true;a.vx=a.vy=a.v=a.vz=0;a.lean=.25;boom(g,a.x,a.y,0,2.1)}
}
// a big explosion: a fireball and a shock ring (scene.js / third.js draw o.boom), fire and smoke, the screen shakes;
// it dents and shoves cars near it and knocks anyone on foot flat
// `hurt` is what this blast takes off a car at its centre. It used to be 60 for everything, which is
// why a mine - which you drive straight over, so the distance falloff never helps you - took two to
// kill a car with full health. Each kind of explosion states its own now (chaos.js MINE_HURT).
// `fire` says whether this blast SETS VEHICLES ALIGHT as well as denting them - a vehicle going up is
// a burning fuel tank thrown over everything beside it, and a land mine is not. Only the kinds that
// state it spread; a mine still has to wreck a car outright to make it explode, which is what keeps
// "three mines are survivable and four are not" (tools/mines.mjs) true.
export function boom(g,x,y,z=0,big=1,hurt=60,hot='',fire=0){
 // AN EXPLOSION, PROPERLY. Robert: "right now its just like some cheap orangle circle effect, i want
 // real detailed explosisons". It was two spheres - a yellow core inside an orange glow - growing and
 // fading together, which is exactly one orange circle however big you make it.
 //
 // What makes an explosion read is that its parts do DIFFERENT things on different clocks: a white
 // flash that is gone almost at once, a fireball that swells and darkens, a ring running out along the
 // ground, debris thrown flat and fast, and smoke that is still climbing long after the fire has gone.
 // All of those are below, and none of them shares a timing with another.
 //
 // A CUBEY EXPLOSION. Robert: "i dont like hwo the explosions are just like 2d circles, it should be a
 // real 3d cubey explosion". He is right about the cause as well as the look: a sphere seen from a
 // camera that never changes angle IS a circle, and stacking more of them just makes a bigger circle.
 //
 // So the fireball is made of the same stuff as the rest of the world - boxes. Several dozen of them
 // thrown outward, each tumbling on its own axis, growing as it flies and swapped for a cooler colour
 // the longer it lives. The particle system already draws a `shape` as a tumbling box; this is the
 // same machinery the car panels use when a wreck sheds them.
 //
 // The flash stays a sphere on purpose: it lasts a sixth of a second and is pure light, and light does
 // not have corners.
 // SMALLER THAN IT WAS, BY A LOT. These two were r 11 and r 16 and they grow to 1.25x that: a pair of
 // see-through spheres twenty metres across, covering a quarter of the screen in flat gold for half a
 // second. That IS the "cheap orange circle" - the cubes behind it never had a chance, and on a phone
 // it is a quarter of a screen of blended fragments every frame of every blast. A flash is now a
 // punch at the heart of the thing rather than a wash over the street.
 g.fx.push({boom:true,x,y,z,age:0,dur:.17,r:4.2*big,core:0xffffff,glow:0xffc46a,lift:.1})
 // the shockwave: a flat ring running out along the ground, which is what gives the thing a scale
 g.fx.push({boom:true,x,y,z:z+.15,age:0,dur:.55,r:7*big,core:0xffe7b8,glow:0xffbe6a,flat:true,fade:.45})
 // THE FIREBALL, IN CUBES - and `blast:true` is the whole difference. It marks a particle as part of
 // an explosion, and the views then draw it in the cube mesh: a face-shaded box, lined up with the
 // world, opaque, instead of a single-colour quad tumbling on three axes. city/blast.js says why.
 //
 // Four cohorts, hottest and nearest first, because a particle keeps the colour it was born with and
 // the eye reads the overlapping lifetimes as fire cooling.
 // THE DEVELOPER'S KNOB. TUNE.blastCubes scales how many cubes a blast is built of, so the look can
 // be turned down on a slow phone or up for a screenshot without touching this file. cubeBudget()
 // returns 1 when the entry is not in TUNE, so the explosion is exactly as shipped until it is added.
 const BUD=cubeBudget(TUNE.blastCubes)
 const puff=(n,col,speed,size,dur,up,smoke)=>{
  n=Math.round(n*BUD)
  for(let k=0;k<n;k++){
   const th=Math.random()*Math.PI*2, ph=Math.acos(2*Math.random()-1)
   const sp=speed*(.35+Math.random()*.65)
   // SIZES IN STEPS, not a range. Continuous random sizes average into a fog; four discrete steps
   // keep the eye finding whole blocks inside the mass, which is what the screenshots do.
   const d=size*CUBE_STEP[k%CUBE_STEP.length]*(.88+Math.random()*.2), q=.9+Math.random()*.18
   // the soot starts LOW and stays low: it is the base the fire stands on, not a lid over it
   g.fx.push({x,y,z:z+(smoke?.12:.5),col,size:d,smoke:!!smoke,blast:true,age:0,dur:dur*(.7+Math.random()*.6),
    yaw:cubeYaw(Math.random()),
    shape:[d,d*q,d*(.92+Math.random()*.16)],
    vx:Math.sin(ph)*Math.cos(th)*sp, vy:Math.sin(ph)*Math.sin(th)*sp,
    vz:Math.abs(Math.cos(ph))*sp*.8+up})
   if(g.fx.length>260)g.fx.shift()
  }
 }
 const FIRE=hot==='alien'?ALIEN_CUBE:FIRE_CUBE
 // NOTHING WHITE AND NOTHING PALE YELLOW any more: the reference is four saturated oranges and reds,
 // and a white-hot core inside them is what washed ours out to the colour of a streetlamp.
 // THROWN UP, not out. In the screenshots a blast is a COLUMN - widest near the top, narrow at the
 // base - and ours arced out and down because its cubes left with barely more lift than sideways
 // speed and then took the full -18 of gravity. The fire is the hero of the picture, so it is what
 // climbs; the soot below it is deliberately slower.
 puff(Math.round(12*big),FIRE[0],6*big,1.5*big,.55,3.6)         // the bright heart of it
 puff(Math.round(13*big),FIRE[1],9*big,1.3*big,.85,4.6)         // orange, and the column that rises
 puff(Math.round(14*big),FIRE[2],12*big,1.15*big,1.15,3.4)      // deep orange, thrown furthest
 puff(Math.round(11*big),FIRE[3],10*big,1.25*big,1.62,2.4)      // the red edge, which
 // outlives the rest: the heart is gone in .55s and the deep orange in 1.15, so this is the
 // only thing still burning a second after the bang. tools/landing.mjs holds it to 1.4s because
 // an explosion that is wholly gone in a second reads as a flicker rather than a fireball.
 // AND THE SOOT, which outlives all of it, sits UNDER and BEHIND the fire, and is nearly black.
 // Ours was four mid purple-greys, #5a5560 down to #2a2831, and nine overlapping cubes of a mid grey
 // do not read as smoke - they merge into one slab over the wreck with no edges inside it, the same
 // fault Robert found in the dust plume. The reference goes almost to black, which both keeps every
 // edge and gives the blast the dark base its silhouette stands on.
 // SMALL, AND THROWN LOW. The first build of this had them at 1.3-1.6 m before the step multiplier,
 // lifted 2-3 m/s, twenty-five of them: they merged into one black lump that covered the fireball
 // whole - the dust-plume fault again, in the opposite colour. Half the size and a third of the
 // lift, and they read as the dark root the fire grows out of, which is what the pictures show.
 for(const [n,col,sz,dur,up] of [[6,SOOT_CUBE[0],.78,1.6,1.3],[6,SOOT_CUBE[1],.9,1.9,1.0],
   [5,SOOT_CUBE[2],.98,2.2,.8],[4,SOOT_CUBE[3],.86,2.5,.6]])
  puff(Math.round(n*big),col,5.4*big,sz*big,dur,up,true)
 // DEBRIS ON VISIBLE TRAILS - the charming detail in the screenshots. Each piece is a small dark cube
 // arcing out and away, drawing the places it has just been as a dotted line of shrinking cubes. They
 // carry no velocity: blast.js shardAt() works out where they are, and where they were, from the age,
 // because a particle that game.js has already moved has no history left to draw.
 const nsh=Math.max(1,Math.round(SHARD_N*big*BUD))
 for(let k=0;k<nsh;k++){
  const a2=(k+Math.random()*.7)/nsh*Math.PI*2, sp=(9+Math.random()*9)*big
  g.fx.push({shard:true,smoke:true,x,y,z:z+.6,age:0,dur:1.25+Math.random()*.5,
   // two of five are pale: in the pictures some trails are soot and some are dust
   col:k%5===2?'#b9b2ad':k%5===4?'#8d867f':SOOT_CUBE[k%2],
   size:.42+Math.random()*.2,
   ux:Math.cos(a2)*sp, uy:Math.sin(a2)*sp, uz:(5.5+Math.random()*6)*big,
   vx:0,vy:0,vz:0})
  if(g.fx.length>260)g.fx.shift()
 }
 // debris: panels and lumps thrown out hard and low, tumbling
 for(let k=0;k<Math.round(14*big);k++){
  const a2=Math.random()*Math.PI*2,sp=.4+Math.random()*.5
  g.spray(x+Math.cos(a2)*sp,y+Math.sin(a2)*sp,k%3?'#4a4248':'#7a6a5c',1,.3+Math.random()*.4,false,z+.4)
 }
 // fire thrown clear of the fireball, which stops the edge looking like a drawn circle
 for(const col of FIRE)g.spray(x,y,col,9,.62,false,z+.3)
 // AND THE PLUME, still climbing when the fire has gone - the part you see from across the city.
 //
 // These were three g.spray() calls into the GENERIC particle pool, at 1.6, 2.3 and 3.1 m, and that
 // pool swells a smoke particle by (1 + age*2.25): by the end they were five- and seven-metre cubes
 // of one flat colour with no shading on them, overlapping into a single black slab hanging over the
 // street. Darkening them to match the reference made it worse, not better, because the fault was
 // never the colour - it was one value with no edges in it, which is the dust-plume fault exactly.
 // Through the cube mesh instead: smaller, more of them, four values, every one a shaded box.
 for(const [n,col,sz,dur,up] of [[5,SOOT_CUBE[1],.72,2.4,4.0],[4,SOOT_CUBE[2],.8,2.9,3.4],
   [3,SOOT_CUBE[3],.88,3.4,2.8]])
  puff(Math.round(n*big),col,4.6*big,sz*big,dur,up,true)
 const near=g.players.map(q=>q.car||q.walker).filter(Boolean).reduce((m,b)=>Math.min(m,Math.hypot(b.x-x,b.y-y)),1e9)
 g.shake=Math.max(g.shake,1.05*big*clamp(1-near/140,.12,1))
 g.emit('boom',{force:clamp(1-near/90,.15,1)})
 const R=9*big
 for(const a of g.cars){
  if(a.who==='air'||a.who==='ufo')continue
  const d=Math.hypot(a.x-x,a.y-y);if(d>R||Math.abs((a.z||0)-z)>6)continue
  const k=1-d/R;a.hp=Math.max(0,a.hp-k*hurt);a.hit=.3;a.vx+=(a.x-x)/(d||1)*k*12;a.vy+=(a.y-y)/(d||1)*k*12
  const took=k*hurt
  // THE CHAIN. A blast dented the cars round it and always did - but it took the health off by hand
  // rather than through damage(), so a car it destroyed outright just stopped where it was and never
  // went up, however it died. That is the first line: any wreck a blast makes gets a fuse.
  //
  // The second is spreading fire, and only the kinds of explosion that state `fire` do it: a vehicle
  // going up throws a burning tank over whatever is beside it. CATCH is about an eighth of a car, which
  // reaches 6.8 m from a car and 18.7 m from a tanker; kerbside cars are parked 5.6-7.9 m apart
  // (city/curb.js), so the ones genuinely parked close go one after the other and the roomier ones do
  // not. A mine passes no fire, so driving over one still only dents you.
  //
  // It cannot run away: ignite() sets `boomed` and never clears it, so no vehicle is lit twice, and
  // each explosion reaches R metres and no further. The fuse is what makes it read as a chain rather
  // than one big bang - you see the next one catch, then go.
  if(a.hp<=0)ignite(g,a,FUSE.chain+Math.random()*FUSE.chainSpread)
  else if(fire&&(took>CATCH||a.hp<FLAMES))ignite(g,a,FUSE.caught+Math.random()*FUSE.caughtSpread)
 }
 for(const q of g.players){
  const w=q.walker;if(!w||q.out||w.downed||w.inv>0)continue
  const d=Math.hypot(w.x-x,w.y-y);if(d>R*.9||Math.abs(w.z-z)>6)continue
  const k=1-d/(R*.9);w.hp=Math.max(0,w.hp-k*40);w.hit=.6;w.down=1;w.inv=2;w.vx=(w.x-x)/(d||1)*9*k;w.vy=(w.y-y)/(d||1)*9*k;w.vz=4+5*k;w.z=.05
 }
}
