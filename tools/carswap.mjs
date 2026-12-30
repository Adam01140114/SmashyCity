// CHANGING CAR DOES NOT COST YOU THE RUN.
//
// Robert: "you should be able to access the car garage and chnage the car using the pause menu."
// The shop was already behind the G key, and picking a car there said "yours to drive NEXT RUN" -
// `changed()` in city/main.js counts `model` among the four settings that force a fresh world, so
// closing the menu threw away the distance, the cash and the wanted level you had.
//
// This drives the real thing: it starts a run, puts distance on the clock, opens the pause menu,
// uses the Vehicle dropdown the way a player does (set the value, dispatch 'change'), closes the
// menu with the close button, and then asks three questions.
//
//  1. Are you in the car you picked?        -> it fails on the old build, which kept the old car
//                                              until a restart and only promised one "next run".
//  2. Is it the SAME run?                   -> distance, cash and wanted level still there. A
//                                              restart would zero all three, which is the bug.
//  3. Did the swap hand you a free new car? -> the hull has to carry over. A full-health car on
//                                              demand at five stars is not a garage, it is a cheat
//                                              button, and nothing else in the repo would notice.
//
// And one more, because a way in that nothing says is there is no way in: the pause menu has to
// carry a visible control that opens the shop.
import assert from 'node:assert/strict'
import {open, serve, sleep} from './cdp.mjs'

const {srv, url} = await serve()
const b = await open(url + '/index.html?seed=413&dev=1&nocloud=1&cb=' + Date.now())
const done = async code => { await b.close(); srv.close(); if (code) process.exit(code) }
try {
 assert(await b.eval('!!window.__dev&&!!window.SC'), 'the game did not load')
 await b.eval("document.getElementById('crewGo').click()")
 await sleep(2600)

 // Give the test account a second car to swap into, in this throwaway browser profile only
 // (cdp.mjs runs Chrome on its own mkdtemp user-data-dir, so nothing of the user's is touched).
 const target = await b.eval(`
  const {prefs,g}=__dev
  const have=g.players[0].car.model
  const sel=document.getElementById('model')
  const other=[...sel.options].map(o=>o.value).find(v=>v!==have)
  if(!prefs.owned.includes(other))prefs.owned.push(other)
  return other
 `)
 assert(target, 'the Vehicle dropdown offers only one car, so there is nothing to swap to')

 // Put a real run on the clock: distance, some cash, a wanted level. All three are what a restart
 // would throw away, so all three are the evidence.
 const before = await b.eval(`
  const g=__dev.g
  g.s=1234.5;g.coins=77;g.level=3
  g.players[0].car.hp=52
  const a=g.players[0].car
  return {model:a.model,s:g.s,coins:g.coins,level:g.level,hp:a.hp,x:+a.x.toFixed(2),y:+a.y.toFixed(2)}
 `)
 assert.notEqual(before.model, target, 'the car was already the one we mean to swap to')

 // The player's own path: open the menu, use the dropdown, close the menu.
 await b.eval("document.getElementById('pauseBtn').click()")
 await sleep(700)
 // THE WAY IN. Not "is there a key for it" - a control on the screen that opens the shop.
 const way = await b.eval(`
  const g=document.getElementById('garageBtn')
  if(!g)return {found:false}
  const r=g.getBoundingClientRect()
  return {found:true,text:(g.textContent||'').replace(/\\s+/g,' ').trim(),w:Math.round(r.width),h:Math.round(r.height)}
 `)
 assert(way.found, 'the pause menu has no control that opens the car shop - it is still only the G key, '
  + 'and a way in that nothing on the screen mentions is not a way in')
 assert(way.w > 40 && way.h > 10, 'the car shop control is ' + way.w + 'x' + way.h + ' - it is in the markup and not on the screen')

 await b.eval(`
  const sel=document.getElementById('model')
  sel.value=${JSON.stringify(target)}
  sel.dispatchEvent(new Event('change',{bubbles:true}));
  return sel.value
 `)
 await sleep(500)
 await b.eval("document.getElementById('closeBtn').click()")
 await sleep(1400)

 const after = await b.eval(`
  const g=__dev.g,a=g.players[0].car
  return {model:a.model,s:g.s,coins:g.coins,level:g.level,hp:a.hp,
   x:+a.x.toFixed(2),y:+a.y.toFixed(2),p:a.p&&a.p.name,hd:!!a.hd,
   inCars:g.cars.indexOf(a)>=0,isP:g.p===a}
 `)

 // 1. you are in the car you picked
 assert.equal(after.model, target, 'the Vehicle dropdown was set to ' + target + ' and the car is still a '
  + after.model + ' - picking a car in the pause menu does not change the car you are driving')

 // 2. it is the same run
 assert(Math.abs(after.s - before.s) < 60, 'the run restarted: distance went from ' + before.s.toFixed(0)
  + ' m to ' + after.s.toFixed(0) + ' m. Changing car must not cost the run.')
 assert.equal(after.coins, before.coins, 'the cash went from ' + before.coins + ' to ' + after.coins + ' - the run restarted')
 assert.equal(after.level, before.level, 'the wanted level went from ' + before.level + ' to ' + after.level + ' - the run restarted')
 assert(Math.abs(after.x - before.x) < 80 && Math.abs(after.y - before.y) < 80,
  'the car moved from ' + before.x + ',' + before.y + ' to ' + after.x + ',' + after.y + ' - that is a new world, not a swap')

 // 3. the swap is not a repair
 assert(after.hp <= before.hp + 1, 'the swap handed over a car on ' + after.hp + '% hull when the old one was on '
  + before.hp + '%. At five stars that is an escape button, not a garage.')
 assert(after.hp > 0, 'the swap left the car on ' + after.hp + '% hull, which explodes immediately')

 // 4. the car is still the car the rest of the game is holding
 assert(after.inCars, 'the swapped car is not in g.cars any more - the traffic and the police are chasing a ghost')
 assert(after.isP, 'g.p is not the swapped car - the camera and the controls are on something else')
 assert(after.hd, "the new car has no handling derived (a.hd) - it is driving on the old car's numbers")

 console.log('car swap: ' + before.model + ' -> ' + after.model + ' mid-run; distance ' + after.s.toFixed(0)
  + ' m, ' + after.coins + ' cash and ' + after.level + ' stars all kept; hull carried over at ' + after.hp + '%')
 console.log('the pause menu offers it: "' + way.text + '"')
 await done(0)
} catch (e) {
 console.error(e && e.stack || e)
 await done(1)
}
