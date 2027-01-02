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
 // RE-BASELINED when .exec and matchAll stopped being invisible to the detector above. NONE of
 // these checks started grepping more; the detector started SEEING what they already did - nine
 // files, 19 sites that had been reading source text in a spelling this ledger could not
 // read. That is the exact failure the ledger exists to prevent, committed by the ledger itself, and
 // it is why the numbers below jumped in one commit rather than drifting: a ledger is only a ledger
 // of the spellings its author happened to think of, until somebody checks.
 // ADDED when .exec stopped being invisible to this ledger. All five of these READ A VALUE out of
 // another module rather than asserting how it is written - the export names, the vehicle list, the
 // camera list, the height the kerb parks a car at - which is the discipline the repo wants, since
 // the alternative is the same number written down twice and drifting apart. They are grep-shaped
 // only because JavaScript has no other way to ask a module for a literal without importing it, and
 // these five cannot import what they read: exports.mjs and vehicles.mjs are looking for things that
 // may not exist yet, which is the fault they are there to catch.
 //
 // AND THEY ALL FAIL LOUDLY, which is the property that makes them tolerable and which was worth
 // checking rather than assuming - the first draft of this comment said vehicles.mjs would "go
 // quiet" if the naming convention moved, and it would not: every one of these sites asserts on a
 // miss ("exports no *Vehicle painter", "no longer declares its step tolerance where this check can
 // read it"), so a rename takes the check RED and names what it could not find. A grep that cannot
 // find its subject and says nothing is the dangerous shape; a grep that stops the run is a grep
 // with a bad spelling, which somebody fixes in a minute. There are none of the first kind here.
 // THE ONE ENTRY HERE THAT IS NOT A COMPROMISE. Every other name in this table is a check that
 // SHOULD be testing behaviour and is testing text instead, and the file's rule is that the total
 // may only shrink. placeholder.mjs is the exception the rule needs: its whole subject IS the text
 // the game ships - a bare X where a count belongs, a TODO, a lorem ipsum - and there is no
 // behaviour to test instead, because a placeholder behaves perfectly. It reads index.html, which
 // is markup rather than code, and it will never shrink to nothing. It is here so the ledger stays
 // honest about what it contains, not as a debt.
 'placeholder.mjs': 1,
 // alias.mjs is the second such exception, and the same argument: its subject IS source text. It
 // hunts for chunk sweeps whose STRIDE can hide part of the world - and a stride is a number written
 // in a `for` loop, not a behaviour. There is nothing to run: 3 either shares a factor with 9 or it
 // does not. It reads city/ for the periods the world declares and tools/ for the loops that step
 // over them, which is five sites, and its own header argues the point at length. It also holds
 // three self-tests that fail if the patterns stop matching, so it cannot rot into reading nothing.
 // Here to keep the ledger honest, not as a debt.
 'alias.mjs': 5,
 'abutment.mjs': 1,
 'copdot.mjs': 1,
 'exports.mjs': 2,
 'seesolid.mjs': 2,
 'stuntshots.mjs': 1,
 'vehicles.mjs': 2,
 'canopy.mjs': 3,
 'cartune.mjs': 4,
 'discovered.mjs': 11,
 'doorway.mjs': 3,
 'drowning.mjs': 1,
 'explosions.mjs': 24,
 'fourplayer.mjs': 15,
 'knockdown.mjs': 5,
 'landing.mjs': 3,
 'lightwall.mjs': 10,
 'mapheight.mjs': 1,
 'mines.mjs': 6,
 'minimaps.mjs': 4,
 'missiles.mjs': 2,
 'modelcards.mjs': 3,
 'onfoot.mjs': 2,
 'popin.mjs': 4,
 'prompts.mjs': 4,
 'ramps.mjs': 6,
 'reef.mjs': 5,
 'roadblock.mjs': 2,
 'roadmarks.mjs': 3,
 'roofcut.mjs': 5,
 'seethrough.mjs': 10,
 'shooting.mjs': 14,
 'stuntcam.mjs': 22,
 'swimming.mjs': 7,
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
   // /.../.test(SRC) and /.../.exec(SRC), or SRC.includes(...) / .match(...) / .search(...)
   //
   // .exec WAS MISSING, AND THE LEDGER WAS QUIETLY SHORT BECAUSE OF IT. A regex on the left with the
   // source as its argument is the single most natural way to pull a value out of another file, and
   // it was the one form that could be written freely without this check ever noticing - a check
   // could add two source dependencies and the total would not move. A ledger with a spelling it
   // cannot see is not a ledger; it is a ledger of the spellings somebody happened to think of.
   if (line.includes('.test(' + v) || line.includes('.test( ' + v)) hit = true
   if (line.includes('.exec(' + v) || line.includes('.exec( ' + v)) hit = true
   if (new RegExp('\\b' + v.replace(/[$]/g, '\\$') + '\\s*\\.(includes|match|search|matchAll)\\s*\\(').test(line)) hit = true
  }
  // and the inline form, with no variable in between
  if (/\.(test|exec)\(\s*readFileSync/.test(line)) hit = true
  if (/readFileSync\([^)]*\)\s*\.(includes|match|search|matchAll)\(/.test(line)) hit = true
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
