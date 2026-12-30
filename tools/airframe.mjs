// A PLANE FLOWN INTO A BUILDING MUST NOT COME OUT THE OTHER SIDE.
//
// Robert: "add a game mechanic where the player cant crash into buildings with the plane or else the
// plane will explode, that makes flying it through the city more risky."
//
// THE HOLE THIS CLOSES, which is not where you would first look. An aircraft is not outside the
// collision system: city/game.js runs the same `o.block` loop for it that it runs for a car. But the
// body that loop resolves against is built out of `p.w` (city/physics.js car(): three discs 0.93 m
// across down the centre line), and `p.w` for a plane is 1.9 m - the FUSELAGE. The wing is 9.78 m
// from tip to tip and the rotor disc the same, so the outer four metres of each side had no
// collision at all: three metres of daylight on the nose and the wing went clean through a
// skyscraper, every time, with no damage and no sound.
//
// So this asks six things, and the first two are about a number written down twice:
//
//   1. Is SPAN the span city/models-v-aircraft.js actually DRAWS?   (measured off the model)
//   2. Is AIRFRAME_H the height it actually draws?                  (same)
//   3. Flown squarely at a tower, is the aircraft destroyed?
//   4. Flown PAST it with the fuselage clear and only the wing inside the wall - the case that had
//      no collision whatever - is it destroyed?                     (it was not: it flew on, hp 100)
//   5. Flown past with the whole aircraft clear, does it survive?   (the rule needs an edge)
//   6. Does the speed bar hold, both ways?                          (a helicopter lands next to things)
//
// and the thing that makes the mechanic read: a destroyed aircraft comes DOWN. It used to hang in
// mid-air grinding against the stonework, because nothing had set `shot`.
import assert from 'node:assert/strict'
import {open, serve, sleep} from './cdp.mjs'

const {srv, url} = await serve()
const b = await open(url + '/index.html?seed=413&dev=1&nocloud=1&cb=' + Date.now())
const done = async code => { await b.close(); srv.close(); if (code) process.exit(code) }

// One run: line the plane up `off` metres to one side of the tallest tower, `z` metres up, and fly
// it north past it at 60 m/s. Returns where it got to and what became of it.
const run = (off, z) => b.eval(`
 const {g}=__dev,w=g.world,q=g.players[0],a=q.car
 const P=await import('./city/physics.js');a.model='plane';a.p=P.autos.plane;delete a.hd
 let best=null
 for(const o of w.near(0,0,900))if(o.block&&o.mat==='stone'&&o.type==='skyscraper'&&o.h>40)
  if(!best||o.h>best.h)best=o
 if(!best)return {ok:false,why:'no tower on this seed'}
 const put=()=>{a.x=best.x+${off};a.y=best.y-70;a.a=0;a.z=${z};a.vz=0;a.hp=100;a.hit=0
  a.forward=60;a.thr=1;a.v=60;a.vx=0;a.vy=60;a.shot=false;a.boomed=false;a.blown=false
  a.downBy=null;delete a.blowAt;q.out=null}
 put();w.stream(a.x,a.y,3)
 for(let n=0;n<10;n++)await new Promise(r=>requestAnimationFrame(r))
 put()
 let hit=null,lowest=${z}
 for(let n=0;n<170;n++){
  await new Promise(r=>requestAnimationFrame(r))
  if(a.hp>0){a.thr=1;if(a.forward<50)a.forward=60;a.z=${z};a.vz=0}
  else lowest=Math.min(lowest,a.z)
  if(!hit&&a.hp<=0)hit={at:+(a.y-best.y).toFixed(1),downBy:a.downBy,shot:!!a.shot}
  if(a.y-best.y>best.l/2+22)break
 }
 return {ok:true,off:${off},half:best.l/2,h:+best.h.toFixed(0),hit,hp:a.hp,
  endDy:+(a.y-best.y).toFixed(1),lowest:+lowest.toFixed(1)}
`, {timeoutMs: 180000})

try {
 assert(await b.eval('!!window.__dev&&!!window.SC'), 'the game did not load')
 await b.eval("document.getElementById('crewGo').click()")
 await sleep(2600)

 // 1 & 2. THE NUMBERS, MEASURED OFF THE DRAWING. city/air.js has to know how wide and how tall an
 // aircraft is to test the whole of it, and city/models-v-aircraft.js is what decides that. Two
 // copies of a number held together by a check, rather than by a comment asking the next person to
 // remember - which is the arrangement that let the wing fall out of the collision in the first place.
 const drawn = await b.eval(`
  const M=await import('./city/third.js'),P=await import('./city/physics.js')
  const A=await import('./city/air.js')
  const of=kind=>{
   const m=new M.Mesher();m.ox=m.oy=m.oz=0;m.pose(0)
   const a=P.car(7,'parked',kind,0,0,0,0)
   m.auto({...a,hp:100,a:0,pitch:0,lean:0,roll:0,z:0,vz:0,flip:0,rotor:0,prop:0,v:0,bare:false},0,true)
   const p=m.geometry().attributes.position.array;m.texts=[]
   let wide=0,top=0
   for(let i=0;i<p.length;i+=3){if(Math.abs(p[i])>wide)wide=Math.abs(p[i]);if(p[i+1]>top)top=p[i+1]}
   return {span:+(wide*2).toFixed(2),tall:+top.toFixed(2)}
  }
  return {plane:of('plane'),heli:of('heli'),SPAN:A.SPAN,TALL:A.AIRFRAME_H,SPEED:A.CRASH_SPEED,H:A.CRASH_H}
 `, {timeoutMs: 120000})
 for (const cls of ['plane', 'heli']) {
  assert(Math.abs(drawn.SPAN[cls] - drawn[cls].span) <= .15, 'city/air.js SPAN.' + cls + ' is '
   + drawn.SPAN[cls] + ' m but city/models-v-aircraft.js draws a ' + cls + ' ' + drawn[cls].span
   + ' m across - the collision reach and the shape on the screen have drifted apart')
  assert(Math.abs(drawn.TALL[cls] - drawn[cls].tall) <= .15, 'city/air.js AIRFRAME_H.' + cls + ' is '
   + drawn.TALL[cls] + ' m but a ' + cls + ' is drawn ' + drawn[cls].tall + ' m tall')
 }

 // 3. STRAIGHT INTO IT.
 const head = await run(0, 24)
 assert(head.ok, head.why)
 assert(head.hit, 'a plane flown squarely into a ' + head.h + ' m tower at 60 m/s was not destroyed')
 assert(head.hit.downBy === 'Flew into a building', 'it died of "' + head.hit.downBy + '"')
 assert(head.endDy < head.half, 'the plane ended up ' + head.endDy + ' m past the middle of a tower '
  + head.half * 2 + ' m deep - it went through it')
 // and it comes DOWN. Hanging in mid-air against the stonework is what it used to do.
 assert(head.hit.shot && head.lowest < 24 - 4, 'the destroyed plane is still at ' + head.lowest
  + ' m - it hung in the air against the wall instead of falling out of the sky')

 // 4. THE WING ONLY. Fuselage 3 m clear of the wall, wing 1.9 m inside it. This one flew straight
 //    through, unmarked, before city/air.js flewInto() existed.
 for (const off of [14, -14]) {
  const r = await run(off, 24)
  assert(r.hit, 'a plane whose WING is inside a ' + r.h + ' m tower (fuselage ' + (Math.abs(off) - r.half)
   + ' m clear of the wall) flew straight past it at 60 m/s with ' + r.hp + ' health - the collision '
   + 'body is the fuselage and the outer four metres of each wing was never in it')
  assert(r.hit.downBy === 'Flew into a building', 'it died of "' + r.hit.downBy + '"')
 }

 // 5. AND THE EDGE. Whole aircraft clear: it has to get past, or the city is unflyable.
 const clear = await run(19, 24)
 const tip = (19 - clear.half - drawn.SPAN.plane / 2).toFixed(1)
 assert(!clear.hit && clear.hp === 100, 'a plane with its wingtip ' + tip
  + ' m clear of the tower was destroyed anyway (' + clear.hp + ' health) - this rule has to have an edge')
 assert(clear.endDy > clear.half, 'it never got past the tower (' + clear.endDy + ' m)')

 // 6. THE SPEED BAR, both ways, asked of the rule itself at one fixed pose: a helicopter is landed
 //    deliberately next to things and must not blow up for drifting against a wall.
 const bar = await b.eval(`
  const {g}=__dev,w=g.world
  const A=await import('./city/air.js'),P=await import('./city/physics.js')
  let best=null
  for(const o of w.near(0,0,900))if(o.block&&o.mat==='stone'&&o.type==='skyscraper'&&o.h>40)
   if(!best||o.h>best.h)best=o
  const at=(kind,speed)=>{
   const a=P.car(9,'player',kind,best.x+13,best.y,0,0)
   a.z=20;a.G=0;a.vx=0;a.vy=speed;a.v=speed;a.forward=speed;a.hp=100
   return !!A.flewInto(g,a)
  }
  const cop=(()=>{const a=P.car(9,'air',g.world?'heli':'heli',best.x+13,best.y,0,0)
   a.z=20;a.G=0;a.vx=0;a.vy=30;a.v=30;a.forward=30;a.hp=100;return !!A.flewInto(g,a)})()
  return {planeFast:at('plane',40),planeSlow:at('plane',6),
   heliFast:at('heli',22),heliSlow:at('heli',4),police:cop,bars:A.CRASH_SPEED}
 `, {timeoutMs: 120000})
 assert(bar.planeFast && bar.heliFast, 'an aircraft at flying speed with its wing in a wall is not '
  + 'registering a crash at all (plane ' + bar.planeFast + ', heli ' + bar.heliFast + ')')
 assert(!bar.planeSlow, 'a plane taxiing at 6 m/s is destroyed by touching a building')
 assert(!bar.heliSlow, 'a helicopter at 4 m/s - which is how one is landed - is destroyed by '
  + 'touching a building. It is the one aircraft here you are meant to park next to things.')
 assert(!bar.police, 'a police helicopter (who:air) is destroyed by a building. fly() has no '
  + 'obstacle avoidance at all, so this would delete the air war over downtown.')

 console.log('airframe: SPAN and AIRFRAME_H match what city/models-v-aircraft.js draws (plane '
  + drawn.plane.span + ' x ' + drawn.plane.tall + ' m, heli ' + drawn.heli.span + ' x ' + drawn.heli.tall
  + ' m). A plane at 60 m/s into a ' + head.h + ' m tower is destroyed and falls (' + head.lowest
  + ' m); so is one with only its WING in the wall; one with its wingtip '
  + tip + ' m clear flies past unharmed. The bars hold: plane '
  + bar.bars.plane + ' m/s, heli ' + bar.bars.heli + ' m/s, and the police are exempt.')
 await done(0)
} catch (e) {
 console.error(e && e.stack || e)
 await done(1)
}
