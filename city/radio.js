// The car radio. Five stations with their own music, the old adaptive score, and silence - the dial is yours,
// and it stays where you left it between runs.
//
// Every station is synthesised through the same note() the rest of the game's sound uses, so a station costs
// nothing to ship and never waits on a download. More to the point, a station here is a pure function of the
// beat: hand it a beat number and a note sink and it tells you exactly what it would play, which is how the
// whole dial gets tested without a speaker (tools/radio.mjs).
//
// main.js ticks us four times a second, so eight beats is a two-second bar and a four-chord progression comes
// round every eight seconds - long enough not to nag on a long drive.

const BAR = 8

// Chords as semitones above their root. Enough colour to tell soul from country without a sampler.
const CHORD = {
 min: [0, 3, 7, 12], maj: [0, 4, 7, 12],
 min7: [0, 3, 7, 10], dom7: [0, 4, 7, 10], maj7: [0, 4, 7, 11],
}
const step = (hz, semis) => hz * Math.pow(2, semis / 12)
const FIFTH = 1.4983                       // a perfect fifth, for power chords and walking basses

// The dial, in order. 'off' and 'score' are stations like any other so that one control covers everything.
export const STATIONS = [
 { id: 'off',   name: 'Radio off',      tag: '' },
 { id: 'neon',  name: 'NEON 103',       tag: 'midnight synthwave' },
 { id: 'dust',  name: 'DUSTBOWL 88',    tag: 'back-road country' },
 { id: 'crush', name: 'CRUSHER FM',     tag: 'all riffs, all day' },
 { id: 'gold',  name: 'GOLDEN HOUR',    tag: 'soul and slow funk' },
 { id: 'cube',  name: 'CUBE CLASSICAL', tag: 'strings for the drive home' },
 { id: 'score', name: 'SMASHY SCORE',   tag: 'the chase, scored' },
]

// Am - F - C - G, the four chords every night-drive record is built on. Saw bass on the root, an arpeggio
// climbing two octaves above it, and a kick on the even beats.
function neon(beat, note) {
 const [root, q] = [[55, 'min'], [43.65, 'maj'], [65.41, 'maj'], [49, 'maj']][Math.floor(beat / BAR) % 4]
 const iv = CHORD[q]
 note(root, .22, .13, 0, 'sawtooth')
 note(step(root * 4, iv[beat % 4]), .2, .055, .03, 'triangle')
 if (beat % 2) note(step(root * 8, iv[(beat + 2) % 4]), .12, .022, .12, 'triangle')
 if (!(beat % 2)) note(90, .16, .2, 0, 'sine', 38)
}

// G - C - D - G with an alternating root-and-fifth bass under a major pentatonic line: the gait of a country
// record, which is what you want on an hour of back road.
function dust(beat, note) {
 const root = [49, 65.41, 73.42, 49][Math.floor(beat / BAR) % 4]
 note(beat % 2 ? root * FIFTH : root, beat % 2 ? .26 : .3, beat % 2 ? .09 : .12, 0, 'triangle')
 note(step(root * 4, [0, 2, 4, 7, 9, 12, 9, 7][beat % 8]), .26, .05, .04, 'triangle')
 if (beat % 4 === 2) note(1600, .06, .02, 0, 'sawtooth', 420)
}

// One riff in E, palm-muted eighths, root and fifth together so it reads as a power chord rather than a note.
// The riff itself walks E - E - G - D across the cycle and a lead fill lands on the last bar; without that
// movement it is one bar repeating forever, which is a drone rather than a record.
function crush(beat, note) {
 const r = step(41.2, [0, 0, 3, 0, 0, 5, 3, -2][beat % 8] + [0, 0, 3, -2][Math.floor(beat / BAR) % 4])
 note(r, .14, .17, 0, 'sawtooth')
 note(r * FIFTH, .14, .11, 0, 'sawtooth')
 note(r * 2, .12, .06, .01, 'sawtooth')
 if (!(beat % 2)) note(98, .13, .22, 0, 'sine', 40)
 if (beat % 4 === 2) note(2100, .05, .035, 0, 'sawtooth', 500)
 if (Math.floor(beat / BAR) % 4 === 3 && beat % 8 >= 6) note(step(41.2 * 8, beat % 2 ? 10 : 12), .2, .05, .05, 'sawtooth')
}

// Dm7 - G7 - Cmaj7 - A7, sevenths throughout. The bass skips two beats of every eight and the keys answer off
// the beat, which is the whole trick: the gaps are what make it swing.
function gold(beat, note) {
 const [root, q] = [[73.42, 'min7'], [49, 'dom7'], [65.41, 'maj7'], [55, 'dom7']][Math.floor(beat / BAR) % 4]
 const iv = CHORD[q]
 if ([1, 0, 1, 1, 0, 1, 0, 1][beat % 8]) note(root, .2, .12, 0, 'sine')
 if (beat % 2) iv.forEach((s, i) => note(step(root * 2, s), .3, .028, .06 + i * .012, 'triangle'))
 note(7000, .03, .012, beat % 2 ? .12 : 0, 'sawtooth', 3000)
}

// Long bowed triads, one a bar, with a falling line over them. Quiet on purpose: it is the station you leave on
// when you want the city's own noise to come through.
function cube(beat, note) {
 const [root, q] = [[110, 'maj'], [82.41, 'maj'], [92.5, 'min'], [73.42, 'maj']][Math.floor(beat / BAR) % 4]
 if (beat % BAR === 0) CHORD[q].forEach((s, i) => note(step(root * 2, s), 2.1, .035, i * .05, 'sine'))
 if (beat % BAR === 4) note(root * 4, 1.1, .028, 0, 'triangle')
 if (!(beat % 2)) note(step(root * 4, [12, 11, 9, 7, 9, 7, 5, 4][beat % 8]), .8, .03, .05, 'sine')
}

const TUNES = { neon, dust, crush, gold, cube }

// Play one beat of a station. Returns false for anything that is not a tuned station ('off' and 'score', which
// main.js handles itself), so the caller can tell "played nothing" from "not mine".
export function radio(id, beat, note) {
 const tune = TUNES[id]
 if (!tune) return false
 tune(beat, note)
 return true
}

export const tuned = id => !!TUNES[id]
export const stationOf = id => STATIONS.find(s => s.id === id) || STATIONS[0]

// What should be sounding right now. The rule the whole feature rests on lives here rather than in a branch
// buried in the frame loop: the radio belongs to the car, so stepping out leaves it behind with the car, which
// is the one thing that makes it read as a radio instead of a soundtrack. The chase score is yours and follows
// you on foot. Keeping it a pure function means the rule is covered by the suite instead of only by playing.
//   -> 'radio' tune this station | 'score' the adaptive chase music | null silence
export function playing(station, inCar, chaseMusic = false) {
 if (inCar && tuned(station)) return 'radio'
 if (station === 'score' || chaseMusic) return 'score'
 return null
}
// Turning the dial wraps both ways, so holding one button gets you round the whole band.
export function turn(id, step = 1) {
 const n = STATIONS.length, i = Math.max(0, STATIONS.findIndex(s => s.id === id))
 return STATIONS[((i + step) % n + n) % n].id
}
