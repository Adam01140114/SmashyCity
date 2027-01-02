#!/usr/bin/env node
// DRIVE A REAL CAR AT A REAL AMBULANCE, IN A REAL PAGE, AND SEE WHETHER IT STOPS.
//
// Robert reported driving through ambulances TWICE. The first report was fixed, a check was written,
// the check went green, and he drove through one again. So the interesting question is not "is the
// ambulance solid" - it is why a green check did not know.
//
// tools/ambulance.mjs is a good check that cannot answer this. It drives the real respond() and
// ambulanceSolid() against a STUB WORLD: a recording object with a near() that answers out of what was
// placed in it. That proves the item is created and registered. It cannot prove the GAME collides with
// it, because the game is not in the room - city/game.js's collision loop, world.inWay(), the height
// comparison between an item's ground and the car's, the push-out in collide(), none of it runs.
//
// That is AUDIT.md's "tests the wiring while nobody tests the premise", and the gap was real: the
// second fault was not in the wiring at all. The item was placed perfectly, every time - only while
// PARKED. ambulance() has three phases, and a third to a half of the ambulance's life on screen is the
// two driving ones. The stub check asserted that hole was correct, in so many words.
//
// So this file does the crude, expensive, literal thing instead: load the game, summon an ambulance,
// point a car at it, let go, and look at where the car ends up. In all three phases.
import {open, serve, until, sleep} from './cdp.mjs'

const fail = m => { console.error('FAIL: ' + m); process.exit(1) }
let phase = 'starting'
const watchdog = setTimeout(() => fail('timed out in: ' + phase + ' - NOTHING WAS ASSERTED, which is '
 + 'not the same as finding a fault'), 420000)

const s = await serve()
const b = await open('about:blank', {w: 900, h: 640})
try {
 phase = 'loading the page'
 await b.send('Page.navigate', {url: s.url + '/index.html?seed=413&dev=1'})
 const up = await until(() => b.probe('!!window.SC'), {ms: 150000, what: 'window.SC'})
 if (!up.ok) fail(up.explain())
 phase = 'starting the game'
 await b.eval(`if(window.SC&&typeof SC.crewGo==='function'){SC.crewGo();return 1}
  const e=[...document.querySelectorAll('button')].find(x=>x.textContent.trim().toLowerCase()==='play')
  if(e)e.click();return !!e`)
 const ran = await until(() => b.probe('!!(window.__dev&&__dev.g&&__dev.g.t>0.2)'),
  {ms: 90000, what: 'the game clock'})
 if (!ran.ok) fail(ran.explain())

 // The module is loaded into the page rather than reimplemented here, so this drives the same
 // respond() the game does. A second import of an ES module is the same module instance.
 phase = 'reaching city/rhythm.js from inside the page'
 const hooked = await b.eval(`const m=await import('./city/rhythm.js')
  window.__amb={respond:m.respond, ambulance:m.ambulance, BOX:m.AMBULANCE_BOX}
  return !!(window.__amb.respond&&window.__amb.ambulance&&window.__amb.BOX)`)
 if (!hooked) fail('could not import city/rhythm.js in the page, so no ambulance can be summoned and '
  + 'nothing below would be measuring anything. NOTHING WAS ASSERTED.')

 // SUMMON ONE. respond() needs the car on a street and refuses a lot of places (it wants an
 // unobstructed run of at least MIN_RUN metres), so this tries a number of road positions rather than
 // assuming the first works - and FAILS LOUDLY if none does, instead of reporting a pass on no scene.
 phase = 'summoning an ambulance'
 const got = await b.eval(`const d=window.__dev, g=d.g
  // ON A ROAD, NOT IN A BLOCK. respond() gives up unless the car is within 7 m of a street line, and
  // the streets here are the 48 m lattice - so a chunk CENTRE (x%48==24, y%48==24) is 24 m from both
  // and was refused all forty times, which is what the first run of this file reported.
  for(let k=0;k<40;k++){
   const x=k%8*48+24, y=Math.floor(k/8)*48
   d.go(x,y); g.p.z=0; g.p.v=0; g.response=null
   window.__amb.respond(g, g.p)
   if(g.response)return {x,y,r:{...g.response}}
  }
  return null`)
 if (!got) fail('respond() refused every one of 40 road positions, so no ambulance was ever summoned. '
  + 'NOTHING WAS ASSERTED.')
 console.log('ambulance summoned from ' + got.x + ',' + got.y + ' - run ' + got.r.span + ' m along '
  + got.r.dx + ',' + got.r.dy)

 // THE THREE PHASES, BY THE CLOCK ambulance() ITSELF USES. t = g.t - time - 1.5; duration = span/12;
 // wait = t - duration. Approaching is wait<0, parked 0..14, leaving >14. The times below are chosen
 // from those, and each one is CHECKED - a phase that turns out not to be the phase it was aimed at is
 // reported rather than measured, because a test of "leaving" that actually samples "parked" is a test
 // that passes for the wrong reason.
 const duration = got.r.span / 12
 const PHASES = [
  {name: 'approaching', wait: -duration * .45, moving: true},
  {name: 'parked', wait: 6, moving: false},
  {name: 'leaving', wait: 14 + duration * .45, moving: true},
 ]

 const results = []
 for (const ph of PHASES) {
  phase = 'driving at the ambulance while it is ' + ph.name
  // Put the clock where this phase lives, read where the ambulance is, then place the car up the road
  // from it, pointed at it, and let go. RUNUP is well clear of the 5.4 m box; SPEED is ordinary.
  const RUNUP = 16, SPEED = Number(process.env.AMBU_SPEED||14), SECONDS = 2.6
  const setup = await b.eval(`const d=window.__dev, g=d.g, A=window.__amb
   g.response={...${JSON.stringify(got.r)}}
   g.response.time = g.t - 1.5 - (${duration}) - (${ph.wait})
   const r=A.ambulance(g)
   if(!r)return {err:'ambulance() returned nothing at this clock'}
   // up the road from it, on the side it is coming from, aimed along the same axis
   const ax=r.dx, ay=r.dy
   const x=r.x - ax*${RUNUP}, y=r.y - ay*${RUNUP}
   d.go(x,y)
   // HEADING IS MEASURED FROM +y, NOT FROM +x. city/physics.js: vx = f*sin(a), vy = f*cos(a). So the
   // angle that faces (ax,ay) is atan2(ax,ay), and the obvious atan2(ay,ax) is ninety degrees out -
   // which drove the car sideways past the ambulance and made this file report "it barely moved".
   Object.assign(g.p,{x,y,z:0,a:Math.atan2(ax,ay),v:${SPEED},vx:ax*${SPEED},vy:ay*${SPEED}})
   return {amb:{x:r.x,y:r.y,parked:!!r.parked,wait:+r.wait.toFixed(2)},
           car:{x:g.p.x,y:g.p.y}, ax, ay}`)
  if (setup.err) fail(setup.err + ' (phase ' + ph.name + ') - NOTHING WAS ASSERTED for this phase.')
  if (setup.amb.parked === ph.moving)
   fail('phase "' + ph.name + '" was aimed at parked=' + (!ph.moving) + ' but the game reports parked='
    + setup.amb.parked + ' at wait=' + setup.amb.wait + '. The clock arithmetic here no longer matches '
    + 'city/rhythm.js ambulance(), so these samples are of the wrong phase. NOTHING WAS ASSERTED.')

  // HOLD THE THROTTLE. Setting g.p.v once is not driving: with nothing pressed the car coasts and this
  // file's own "it barely moved" guard fired on the first run, correctly - a car that stops on its own
  // proves nothing about an ambulance. The game reads `keys` off real keydown/keyup (city/main.js:1350,
  // KeyW), so this presses W the way a player does, and lets go at the end.
  await b.send('Input.dispatchKeyEvent', {type: 'rawKeyDown', code: 'KeyW', key: 'w',
   windowsVirtualKeyCode: 87, nativeVirtualKeyCode: 87})
  // SAMPLED THROUGH THE DRIVE, NOT READ AT THE END, and that is the measurement rather than a
  // refinement of it. A final position alone cannot tell driving THROUGH an ambulance from bouncing
  // off one and rolling on, nor from an ambulance that drove away while the car sat still - and the
  // end of the run is exactly where the two look the same. The furthest the car ever got along the
  // axis, and how close it ever came, are what the question is about.
  //
  // BOTH ARE TAKEN AGAINST THE AMBULANCE WHERE IT IS AT THAT MOMENT. It moves in two of the three
  // phases, so a distance measured against where it started is a distance to nowhere.
  let closest = 1e9, furthest = -1e9, hpLost = 0, sawSolid = 0, samples = 0
  for (let k = 0; k < 13; k++) {
   await sleep(SECONDS * 1000 / 13)
   const q = await b.eval(`const g=window.__dev.g, A=window.__amb
    const r=A.ambulance(g); if(!r)return null
    return {along:(g.p.x-r.x)*(${setup.ax})+(g.p.y-r.y)*(${setup.ay}),
            d:Math.hypot(g.p.x-r.x,g.p.y-r.y), hp:g.p.hp,
            solids:g.world.near(g.p.x,g.p.y,6).filter(o=>o.type==='ambulance').length}`)
   if (!q) continue
   samples++
   if (q.d < closest) closest = q.d
   if (q.along > furthest) furthest = q.along
   if (q.solids) sawSolid++
   hpLost = Math.max(hpLost, 100 - q.hp)
  }
  await b.send('Input.dispatchKeyEvent', {type: 'keyUp', code: 'KeyW', key: 'w',
   windowsVirtualKeyCode: 87, nativeVirtualKeyCode: 87})
  if (samples < 6) fail('only ' + samples + ' usable samples during the ' + ph.name + ' run: the '
   + 'ambulance stopped existing part way through, so most of the drive was measured against nothing. '
   + 'NOTHING WAS ASSERTED.')
  const end = await b.eval(`const g=window.__dev.g
   return {v:+g.p.v.toFixed(2), hp:g.p.hp}`)

  const past = furthest
  results.push({name: ph.name, past, closest, hpLost, sawSolid, samples, v: end.v,
   parked: setup.amb.parked})
  console.log('  ' + ph.name.padEnd(12) + 'furthest along the axis ' + (past >= 0 ? '+' : '')
   + past.toFixed(1) + ' m (negative = never reached it), closest ' + closest.toFixed(1)
   + ' m, damage ' + hpLost.toFixed(1) + ', solid within 6 m on ' + sawSolid + '/' + samples
   + ' samples, final speed ' + end.v + ' m/s')
 }

 // THE INSTRUMENT, PROVED: with a 16 m run-up at 14 m/s over 2.6 s, a car that is NOT stopped travels
 // far past the ambulance. If every phase reported "stopped short" even with no collision in the game,
 // this file would be measuring a car that never moved. So at least one phase must show real travel.
 const HALF = 5.4 / 2
 const stuck = results.every(r => r.past < -12)
 if (stuck) fail('the car never got within 12 m of the ambulance in any phase (furthest '
  + results.map(r => r.past.toFixed(1)).join(', ') + ' m, from a ' + 16 + ' m run-up). It is not being '
  + 'driven at it, so "it did not pass the ambulance" says nothing. NOTHING WAS ASSERTED.')
 // AND IT MUST HAVE MET ONE. A run where the solid was never within 6 m is a run that drove somewhere
 // else; "no pass-through" would then be true of an empty street.
 const never = results.filter(r => r.sawSolid === 0)
 if (never.length === results.length)
  fail('no phase ever had an ambulance solid within 6 m of the car, so this drove past nothing at all. '
   + 'NOTHING WAS ASSERTED.')

 const through = results.filter(r => r.past > HALF)
 if (through.length) fail('the car drove THROUGH the ambulance in ' + through.length + ' of '
  + results.length + ' phase(s):\n  '
  + through.map(r => r.name + ': got ' + r.past.toFixed(1) + ' m past its centre (the box is only '
    + HALF.toFixed(1) + ' m long from there), closest approach ' + r.closest.toFixed(1) + ' m, damage '
    + r.hpLost.toFixed(1) + ', solid within 6 m on ' + r.sawSolid + '/' + r.samples + ' samples').join('\n  ')
  + '\n\nAn ambulance is a vehicle. It is solid in every phase - arriving, parked and leaving - and '
  + 'city/rhythm.js ambulanceSolid() is what puts the box in the world and keeps it under the vehicle '
  + 'as it moves.')

 console.log('\nOK - a car driven at the ambulance from 16 m out is stopped by it in all '
  + results.length + ' phases (approaching, parked and leaving), in a real page, by the game\'s own '
  + 'collision - not by a stub. Closest approaches: '
  + results.map(r => r.name + ' ' + r.closest.toFixed(1) + ' m').join(', ')
  + '; damage taken ' + results.map(r => r.hpLost.toFixed(0)).join('/') + '.')
} finally {
 clearTimeout(watchdog)
 await b.close().catch(() => {})
 s.srv.close()
}
