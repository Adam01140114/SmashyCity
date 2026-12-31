// A CHECK MUST NOT BE PINNED TO THE SPELLING OF AN EXPRESSION.
//
// On 2026-12-30 five checks went red on CORRECT code in a single day, all the same way: each one
// read a source file and matched a regular expression against the TEXT of a line, so a change that
// kept the behaviour and reworded the line turned the check red. Every one of them accused the game
// of a fault it did not have, and each cost an agent most of an hour to clear.
//
//   tools/missiles.mjs   grepped `missile(g,a)`; the call grew a third argument for the helicopter
//   tools/prompts.mjs    matched the exact words of a prompt; the words were reworded on purpose
//   tools/roofcut.mjs    matched the literal `uFocus.y-.6`; the floor was derived instead
//   tools/aliens.mjs     grepped a palette that had moved to city/blast.js
//   tools/turbo.mjs      wanted `mouse.fire&&walking`; Robert asked to shoot from a plane, so it
//                        became `mouse.fire&&(walking||airborne)` - right behaviour, wrong spelling
//
// A sixth, tools/lookstick.mjs, asked for a BUTTON BY ID that a design change Robert kept had
// deliberately replaced with a tap on the pad. Same fault, one layer up.
//
// The rule is in AGENTS.md: ask what the line has to be TRUE OF, and test that instead - drive the
// thing, read the value, compare the behaviour. A source grep is allowed only where there is
// genuinely nothing to run: a rule about how code must be WRITTEN rather than what it must DO
// (nothing may import this file; no backticks in this emitted string; this name may not appear).
//
// SO THIS IS A LEDGER, NOT A BAN. It lists every place a check matches against the text of a source
// file, with how many sites. The list is what exists today. The rule is that a file may not JOIN it
// and no file may grow MORE sites than it has here - the same shape as tools/exports.mjs's known
// collisions and tools/planted.mjs's KNOWN table, and for the same reason: you cannot fix 36 files
// in one go, but you can stop the pile growing while they are fixed one at a time.
//
// WHEN YOU FIX ONE, take its line out of KNOWN. When a count drops, this check says so and asks you
// to lower it, so the ledger can never quietly drift upward behind a stale number.
import {readFileSync, readdirSync} from 'fs'

// file -> how many source-text assertions it is allowed, and why it is still allowed any.
// Anything not on this list is allowed none at all.
const KNOWN = {
 // Generated from what the repo actually contains, not from anyone's idea of what it should.
 // Two of these are the RIGHT kind of grep and will stay: tools/typenames.mjs is a rule about
 // NAMES, which are spellings by nature, and tools/cdpguard.mjs is a rule about how the browser
 // harness must be written. tools/beams.mjs tests what is EMITTED into a template literal, which
 // nothing can run. The rest are candidates to be rewritten as tests of behaviour, one at a time.
 'beams.mjs': 8,
 'bearing.mjs': 4,
 'bentpaint.mjs': 2,
 'camclear.mjs': 3,
 'canopy.mjs': 3,
 'cartune.mjs': 4,
 'discovered.mjs': 11,
 'doorway.mjs': 3,
 'drowning.mjs': 1,
 'explosions.mjs': 24,
 'fourplayer.mjs': 15,
 'knockdown.mjs': 5,
 'landing.mjs': 2,
 'lightwall.mjs': 6,
 'mapheight.mjs': 1,
 'mines.mjs': 6,
 'minimaps.mjs': 4,
 'missiles.mjs': 2,
 'modelcards.mjs': 3,
 'onfoot.mjs': 2,
 'popin.mjs': 4,
 'prompts.mjs': 4,
 'ramps.mjs': 5,
 'reef.mjs': 5,
 'roadblock.mjs': 1,
 'roadmarks.mjs': 2,
 'roofcut.mjs': 4,
 'seethrough.mjs': 8,
 'shooting.mjs': 14,
 'stuntcam.mjs': 15,
 'swimming.mjs': 6,
 'teammate.mjs': 3,
 'touch.mjs': 3,
 'tune.mjs': 10,
}

const fail = m => { console.error('FAIL: ' + m); process.exit(1) }

// Find, in one check file, every assertion made against the text of a source file.
function sites (src) {
 // the variables that hold a source file's text
 const vars = new Set()
 for (const m of src.matchAll(/(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*readFileSync\s*\(/g)) vars.add(m[1])
 const lines = src.split('\n')
 const out = []
 lines.forEach((line, i) => {
  if (/^\s*\/\//.test(line)) return                         // a comment is not an assertion
  let hit = false
  for (const v of vars) {
   // /.../.test(SRC)  or  SRC.includes(...) / .match(...) / .search(...)
   if (line.includes('.test(' + v) || line.includes('.test( ' + v)) hit = true
   if (new RegExp('\\b' + v.replace(/[$]/g, '\\$') + '\\s*\\.(includes|match|search)\\s*\\(').test(line)) hit = true
  }
  // and the inline form, with no variable in between
  if (/\.test\(\s*readFileSync/.test(line)) hit = true
  if (/readFileSync\([^)]*\)\s*\.(includes|match|search)\(/.test(line)) hit = true
  if (hit) out.push(i + 1)
 })
 return out
}

const found = {}
for (const f of readdirSync('tools').filter(f => f.endsWith('.mjs'))) {
 if (f === 'spellbound.mjs') continue
 const src = readFileSync('tools/' + f, 'utf8')
 if (!src.includes('readFileSync')) continue
 const s = sites(src)
 if (s.length) found[f] = s
}

const joined = [], grown = [], shrunk = []
for (const [f, s] of Object.entries(found)) {
 const allowed = KNOWN[f]
 if (allowed === undefined) joined.push(f + ' (' + s.length + ' site(s), line(s) ' + s.join(', ') + ')')
 else if (s.length > allowed) grown.push(f + ' has ' + s.length + ' against ' + allowed + ' allowed, line(s) ' + s.join(', '))
 else if (s.length < allowed) shrunk.push(f + ': ' + allowed + ' -> ' + s.length)
}
for (const f of Object.keys(KNOWN)) if (!found[f]) shrunk.push(f + ': ' + KNOWN[f] + ' -> 0 (take it out of KNOWN)')

if (joined.length) fail(joined.length + ' check(s) have started matching against the text of a '
 + 'source file:\n  ' + joined.join('\n  ') + '\n\nFive checks went red on CORRECT code in one day '
 + 'this way - see the head of this file. Ask what the line has to be TRUE OF and test that: drive '
 + 'it, read the value, compare the behaviour. If it really is a rule about how code must be '
 + 'WRITTEN rather than what it must DO, add it to KNOWN here with the reason.')

if (grown.length) fail(grown.length + ' check(s) now match MORE of a source file\'s text than they '
 + 'did:\n  ' + grown.join('\n  ') + '\n\nThe ledger is meant to shrink. Test the behaviour instead.')

if (shrunk.length) fail('good news, and it still needs a hand: ' + shrunk.length + ' entr(y/ies) in '
 + 'KNOWN are now too generous, so they would hide a new one:\n  ' + shrunk.join('\n  ')
 + '\n\nLower them (or delete the line) at the top of this file.')

const total = Object.values(found).reduce((a, s) => a + s.length, 0)
console.log('spellbound: ' + Object.keys(found).length + ' check(s) still match against the text of '
 + 'a source file, ' + total + ' site(s) in all, every one of them on the ledger - and no new ones. '
 + 'Six were rewritten to test behaviour on 2026-12-30 - missiles, prompts, roofcut, aliens, turbo \n  and lookstick - and the greps some of them still carry are counted here like any other.')
