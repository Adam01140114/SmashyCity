// THE BAND THE GROUND DRAWS, AGAINST A NUMBER WRITTEN DOWN HERE BY HAND.
//
// This file exists because folding five checks into one shared table made them 6x blunter, and the
// sharpness was worth getting back. The story is worth the paragraph.
//
// `city/channels.js CH` is now the one statement of where a channel is, and five zone checks used to
// carry their own copy of that band and assert the ground agreed. Those copies were rewritten into
// tests of BEHAVIOUR - a barge fits, a hut stands clear, a landing overhangs water - which is the
// right shape for a check and which this repo asks for everywhere. But measured against a deliberate
// 1 m narrowing of every band, the old assertions went red at **0.05 m** and four of the five new
// ones stayed **green**: behaviour questions only bite when the channel is too narrow for the thing
// floating on it, which takes 4-9 m. The resolution went 0.05 m to about 0.3 m and moved file.
//
// **A CHECK HOLDING ITS OWN COPY OF A NUMBER IS NOT DUPLICATION - IT IS THE TEST.** That is the
// distinction the rewrite lost and this file puts back. Duplication is a debt when two pieces of
// PRODUCTION code must agree and nothing makes them; it is the entire mechanism when a check says
// "the game should produce 15.0 and I, independently, say 15.0". Deriving the check's side from the
// game's side turns the only statement being tested into a tautology - five live guards disarmed,
// all of them staying green while it happened.
//
// So the numbers below are typed out by hand, ON PURPOSE, and they must NEVER be imported from
// `city/channels.js`. If this file and that table disagree, one of them is wrong and a person
// decides which - that disagreement is the whole product.
import assert from 'node:assert/strict'
globalThis.window = {THREE: {}}
const {chanEdgeOf} = await import('./channel.mjs').catch(() => ({}))
const {CH} = await import('../city/channels.js')

const fail = m => { console.error('FAIL: ' + m); process.exit(1) }

// Typed by hand from what the world is meant to be. NOT imported. NOT generated.
const BY_HAND = {
 'River':           {band: [15, 33], axis: 'u'},
 'Frozen river':    {band: [12, 36], axis: 'u'},
 'Chocolate river': {band: [15, 33], axis: 'u'},
 'Lava river':      {band: [15, 33], axis: 'u'},
 'Grand canal':     {band: [15, 33], axis: 'u'},
 'Canal town':      {band: [21, 27], axis: 'v'},
 // HOW THIS ONE WAS ARRIVED AT, because the rule above says type it from the world and I could not.
 // A sweep of 6,561 chunks on seed 413 found no Stone bridge river to measure, so this is reasoned
 // rather than observed: it is a COLUMN river - axis u, group 'flow', fill water, span true, the
 // same shape as River, Chocolate river, Lava river and Grand canal, all of which run [15,33] - and
 // city/acoustics.js describes it as "water between stone quays", which is a channel of that width
 // between two banks. If somebody finds one in the world and it is not 15 to 33, this line is the
 // one that is wrong, and that is exactly the disagreement this file is for.
 'Stone bridge river': {band: [15, 33], axis: 'u'},
}

const out = []
for (const [zone, want] of Object.entries(BY_HAND)) {
 const got = CH[zone]
 if (!got) fail('the world no longer has a channel zone called "' + zone + '". Either it was renamed '
  + '- in which case rename it here too, by hand, after checking the new one really is the same '
  + 'channel - or it was removed, and this entry should go.')
 if (got.axis !== want.axis) fail(zone + ' runs along ' + got.axis + ' in city/channels.js and this '
  + 'check says ' + want.axis + '. An axis disagreement moves the whole channel ninety degrees; one '
  + 'of the two is wrong and a person has to say which.')
 const d0 = Math.abs(got.band[0] - want.band[0]), d1 = Math.abs(got.band[1] - want.band[1])
 if (d0 > 1e-9 || d1 > 1e-9) fail(zone + "'s channel is [" + got.band + '] in city/channels.js and ['
  + want.band + '] here - ' + (d0 > d1 ? d0 : d1).toFixed(3) + ' m apart. This check exists to '
  + 'resolve 0.05 m, because the behaviour tests in tools/canal.mjs and its four siblings only bite '
  + 'at 4-9 m and tools/groundpaint.mjs at about 0.3. Do not "fix" this by copying the table: the '
  + 'two numbers are independent on purpose and their disagreement is the finding.')
 out.push(zone + ' [' + want.band + '] ' + want.axis)
}

// And no channel may exist that nobody here has looked at, or the next one added is unguarded.
const unseen = Object.keys(CH).filter(z => !BY_HAND[z])
if (unseen.length) fail(unseen.length + ' channel zone(s) are in city/channels.js that this check has '
 + 'never been told about: ' + unseen.join(', ') + '. Add each one here BY HAND - read the world, '
 + 'decide what the band ought to be, and type it. Copying the table would add a row that agrees '
 + 'with itself for ever.')

assert(out.length >= 7, 'only ' + out.length + ' channels checked; this file should cover them all')
console.log('chan band: ' + out.length + ' channels, each against a number typed here by hand · '
 + out.join(' · '))
