import assert from 'node:assert/strict'
import {STATIONS, radio, tuned, turn, stationOf} from '../city/radio.js'

// A station is a pure function of the beat, so the whole dial can be played into an array and inspected.
const CYCLE = 32                                   // four bars of eight: one full chord progression
const capture = (id, beats = CYCLE) => {
 const out = []
 for (let b = 0; b < beats; b++) radio(id, b, (hz, len, gain, delay = 0, type = 'sine', end = hz) =>
  out.push({b, hz, len, gain, delay, type, end}))
 return out
}
const tunedIds = STATIONS.filter(s => tuned(s.id)).map(s => s.id)
assert.ok(tunedIds.length >= 5, 'the dial should carry at least five stations of its own')

for (const id of tunedIds) {
 const notes = capture(id)
 assert.ok(notes.length > CYCLE, `${id} is too sparse to be music`)

 // The station must never fall silent mid-drive. Counting onsets per beat would be wrong - a legato station
 // holds one bowed note across four of them - so this asks whether anything is still ringing, which is what a
 // listener actually hears. A note starting on beat b sounds from b/4 + delay until that plus its length.
 const BEAT = .25, span = CYCLE * BEAT
 const ring = notes.map(n => [n.b * BEAT + n.delay, n.b * BEAT + n.delay + n.len]).sort((a, c) => a[0] - c[0])
 let reach = 0, gap = 0
 for (const [from, to] of ring) {
  if (from > reach) gap = Math.max(gap, from - reach)
  reach = Math.max(reach, to)
 }
 if (reach < span) gap = Math.max(gap, span - reach)
 assert.ok(gap <= .3, `${id} falls silent for ${gap.toFixed(2)}s`)
 const beats = new Set(notes.map(n => n.b))

 // Audible, and quiet enough that a full beat of them cannot clip the mix.
 for (const n of notes) {
  assert.ok(n.hz > 20 && n.hz < 20000, `${id} plays ${n.hz.toFixed(1)} Hz, outside hearing`)
  assert.ok(n.end > 20 && n.end < 20000, `${id} ramps to ${n.end.toFixed(1)} Hz, outside hearing`)
  assert.ok(n.gain > 0 && n.gain <= .25, `${id} has a note at gain ${n.gain}`)
  assert.ok(n.len > 0 && n.len <= 4, `${id} has a note ${n.len}s long`)
  assert.ok(n.delay >= 0 && n.delay < 1, `${id} delays a note by ${n.delay}s`)
 }
 const loudest = Math.max(...Array.from(beats, b =>
  notes.filter(n => n.b === b).reduce((s, n) => s + n.gain, 0)))
 assert.ok(loudest <= .75, `${id} stacks ${loudest.toFixed(2)} of gain on one beat`)

 // It has to go somewhere: a station that repeats one bar forever is a drone, not a record.
 const bar = b => notes.filter(n => n.b >= b * 8 && n.b < b * 8 + 8).map(n => n.hz.toFixed(1)).join(',')
 assert.ok(new Set([0, 1, 2, 3].map(bar)).size >= 3, `${id} plays the same bar over and over`)

 // And it has to come round, or the loop seam will click.
 assert.equal(capture(id, CYCLE).map(n => n.hz.toFixed(2)).join('|'),
  (() => { const o = []; for (let b = CYCLE; b < CYCLE * 2; b++) radio(id, b, hz => o.push(hz.toFixed(2))); return o.join('|') })(),
  `${id} does not repeat after ${CYCLE} beats`)
}

// The stations have to sound like different stations, not one preset with the tempo changed.
const fingerprint = id => {
 const n = capture(id)
 return [new Set(n.map(x => x.type)).size, new Set(n.map(x => Math.round(x.hz))).size, n.length].join('/')
}
assert.equal(new Set(tunedIds.map(fingerprint)).size, tunedIds.length, 'two stations are built the same way')
// Pitch ranges should differ too: metal lives low, classical sits high.
const low = id => Math.min(...capture(id).map(n => n.hz))
assert.ok(low('crush') < low('cube'), 'CRUSHER FM should sit below CUBE CLASSICAL')

// 'off' and 'score' are not ours to play, and must say so rather than quietly doing nothing.
for (const id of ['off', 'score', 'nonsense']) {
 assert.equal(tuned(id), false, `${id} should not be a tuned station`)
 assert.equal(radio(id, 0, () => assert.fail(`${id} played a note`)), false)
}

// The dial wraps both ways and gets round the whole band.
assert.equal(turn(STATIONS.at(-1).id), STATIONS[0].id, 'the dial does not wrap forwards')
assert.equal(turn(STATIONS[0].id, -1), STATIONS.at(-1).id, 'the dial does not wrap backwards')
let at = STATIONS[0].id
const seen = new Set([at])
for (let i = 0; i < STATIONS.length - 1; i++) { at = turn(at); seen.add(at) }
assert.equal(seen.size, STATIONS.length, 'turning the dial misses a station')
assert.equal(turn(at), STATIONS[0].id, 'a full turn does not come home')
assert.equal(turn('nonsense'), STATIONS[1].id, 'an unknown station should fall back to the start of the dial')

// What plays when. The radio is the car's; the score is yours.
{
 const {playing} = await import('../city/radio.js')
 // in a car, a tuned station plays
 for (const id of tunedIds) assert.equal(playing(id, true), 'radio', `${id} should play in a car`)
 // step out and the radio stays with the car - silence on foot, not a soundtrack
 for (const id of tunedIds) assert.equal(playing(id, false), null, `${id} should not follow you out of the car`)
 // 'off' is silence wherever you are
 assert.equal(playing('off', true), null)
 assert.equal(playing('off', false), null)
 // the score follows you on foot and in the car
 assert.equal(playing('score', true), 'score')
 assert.equal(playing('score', false), 'score')
 // the old chase-music setting still works for anyone who had it on, on foot or driving
 assert.equal(playing('off', false, true), 'score', 'chase music should still play with the radio off')
 assert.equal(playing('off', true, true), 'score')
 // but a tuned station in a car wins over it - you chose that station
 assert.equal(playing('neon', true, true), 'radio', 'a tuned station should beat the chase music in a car')
 // an unknown station is silence, never a crash
 assert.equal(playing('nonsense', true), null)
}

// Every station needs a name to show when you tune to it.
for (const s of STATIONS) assert.ok(s.name && s.name.length > 2, `${s.id} has no name`)
assert.equal(new Set(STATIONS.map(s => s.name)).size, STATIONS.length, 'two stations share a name')
assert.equal(stationOf('neon').name, 'NEON 103')
assert.equal(stationOf('nonsense').id, 'off', 'an unknown id should read as off')

console.log(`radio: ${tunedIds.length} stations, ${STATIONS.length} dial positions, ${CYCLE}-beat cycle - ok`)
