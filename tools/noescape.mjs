// CAN YOU SHAKE THE POLICE, AND DOES THE SWITCH DECIDE IT?
//
// Robert: "i dont know if i really want the ability to lose the cops, lets make it a checkmark in
// the develope options". So there is one, SWITCH.escape in city/tune.js, and this is what holds it
// honest - because a developer tickbox wired to nothing is the easiest thing in the world to ship
// and the hardest to notice. tools/switches.mjs knows the switch EXISTS and has a label; it cannot
// know whether turning it off changes the game.
//
// Three questions:
//   1. ON, which is how the game ships: a manhunt can be won, and winning it takes a star off.
//   2. OFF: the same manhunt, run for ten times as long, is never won and the star never comes off.
//   3. OFF does not switch the chase off. The search still runs - they still lose sight of you, the
//      circle still goes up, hiding and swapping cars still matter. Taking THAT out would leave the
//      police simply knowing where you are at all times, which is a worse game than either option,
//      so the check insists the search phase is still reached.
import assert from 'node:assert/strict'
import {setSwitch, SWITCH} from '../city/tune.js'
import {newHunt, updateHunt, huntLabel} from '../city/escape.js'

// A game, cut down to what updateHunt() actually reads. No world is needed: the player is parked in
// the open with no cover and no police in sight, which is the state a search runs in.
const LEVELS = [0, 0, 33, 88, 170, 300, 476, 720, 1050, 1500, 2100]
function makeGame () {
 const p = {x: 0, y: 0, z: 0, v: 0, inside: null}
 const g = {
  t: 0, level: 3, heat: LEVELS[3], coins: 0, spawn: 1, event: 0, pressure: 0, capture: 0,
  chopper: null, freeze: false, end: null, cinema: false,
  p, players: [{car: {id: 1}, capture: 0}], foot: [], cars: [],
  world: {near: () => [], clear: () => false},
  hunt: newHunt(),
  awards: [], dispatches: [],
  award (n, why) { this.awards.push(why) },
  emit (k, v) { if (k === 'dispatch') this.dispatches.push(v.text) },
 }
 // straight into a search: they had you, and they have just lost sight of you
 g.hunt.phase = 'search'
 g.hunt.x = 0; g.hunt.y = 0; g.hunt.at = 0; g.hunt.since = 0
 g.hunt.radius = 34 + g.level * 4
 g.hunt.left = 6 + g.level * .85
 g.hunt.vehicle = 1
 return g
}

// run the hunt forward in sixtieths of a second
function run (g, seconds) {
 const h = 1 / 60
 for (let n = 0; n < seconds * 60; n++) { g.t += h; updateHunt(g, [], h, LEVELS) }
 return g
}

// 1. ON: the manhunt can be won.
setSwitch('escape', true)
{
 const g = makeGame()
 const star0 = g.level
 // 12 s, not 20: the clock starts at 6 + level*0.85 = 8.55 s, so it is won at about 8.6 s and the
 // 'free' phase lasts 10 s before dropping back to 'patrol'. Twenty seconds reads 'patrol' - which
 // is a WON hunt that has already finished, and asserting 'free' at that point fails on a perfectly
 // good escape. The first version of this check did exactly that.
 run(g, 12)
 assert.equal(g.hunt.phase, 'free',
  'with "Losing the cops" ON, twelve seconds of being unseen did not shake the police off - the '
  + 'hunt is still in phase "' + g.hunt.phase + '". That is the game as it ships, so this check is '
  + 'measuring the wrong thing or the escape is broken.')
 assert(g.level < star0, 'the manhunt was won and the wanted level did not come down ('
  + star0 + ' -> ' + g.level + ')')
 assert(g.hunt.wins > 0, 'the manhunt was won and nothing counted it')
}

// 2. OFF: the same manhunt, run ten times as long, is never won.
setSwitch('escape', false)
{
 const g = makeGame()
 const star0 = g.level, left0 = g.hunt.left
 run(g, 200)
 assert.notEqual(g.hunt.phase, 'free',
  'with "Losing the cops" OFF, the police were shaken off anyway after '
  + g.t.toFixed(0) + ' seconds. The switch is a tickbox wired to nothing.')
 assert.equal(g.level, star0,
  'with "Losing the cops" OFF, the wanted level came down from ' + star0 + ' to ' + g.level
  + ' without being busted')
 assert.equal(g.hunt.wins, 0, 'with the switch OFF, ' + g.hunt.wins + ' escapes were still counted')
 assert.equal(g.hunt.left, left0,
  'with the switch OFF the escape clock still ran down, from ' + left0 + ' to ' + g.hunt.left
  + ' - it just never reached zero. That is a meter counting toward something that cannot happen.')

 // 3. ...but the chase is still a chase.
 assert.equal(g.hunt.phase, 'search',
  'with the switch OFF the hunt never reached the search phase (it is "' + g.hunt.phase + '"), so '
  + 'the police never lose sight of you at all. The switch is meant to stop a search being WON, '
  + 'not to stop one happening.')
 assert(g.dispatches.some(t => /Lose them/.test(t)),
  'with the switch OFF the radio never told the player they were being searched for')

 // and the HUD does not count down to something that cannot happen
 const label = huntLabel(g.hunt, g.t)
 assert(label && !/\d+s$/.test(label),
  'with the switch OFF the HUD still shows a countdown ("' + label + '"), which is a meter that can '
  + 'never reach zero')
 assert(/not give up/i.test(label),
  'with the switch OFF the HUD says "' + label + '" - it should say the police will not give up')
}

setSwitch('escape', true)
assert.equal(SWITCH.escape, true, 'the check left the switch off')

console.log('escape switch: ON, a manhunt is won in under 12 s and takes a star off; OFF, 200 s of '
 + 'being unseen never wins it, the clock does not move, the search still runs and the HUD says so')
