#!/usr/bin/env node
// NO CHECK IN THIS REPOSITORY MAY STEP OVER THE WORLD IN A STRIDE THAT CAN HIDE PART OF IT.
//
// WHAT THIS IS FOR, in one paragraph, because it is not an abstract worry.
//
// city/world.js builds the world out of PERIODS. A Bluewater Bay column is `mod(i,9)===0`. So is a Dry
// wash, a Grand canal and the Rail line. A River, a Frozen river, a Lava river, a Chocolate river and a
// Stone bridge river are `mod(i,18)===0`. An expressway is `mod(i,18)===4`. tools/composition.mjs swept
// `i+=3` from -260, which means every column it ever looked at was congruent to 1 mod 3 - and every one
// of those features lives at 0 mod 3. IT NEVER SAMPLED ONE. Not once, on any seed, in any run, since the
// day it was written. Ten of the world's 86 zones, six per cent of the map, were invisible to the check
// whose entire job is to say what the world is made of, and two of its three rules were broken while it
// reported green. tools/groundcover.mjs had the identical fault one file over and was hiding a real
// defect with it: `ford`, the creek bed a car wades through, had no ground cover drawn on it at all.
//
// Neither was caught by anything. Both were found by hand, by one person who happened to notice that a
// water tally did not mention the bay. That is not a way to find this class of fault, so this file
// exists to find it mechanically instead.
//
// THE RULE. A stride S over chunk indices samples only the residues S*k + start (mod P) for a feature of
// period P. If gcd(S,P) > 1 the sweep reaches only gcd(S,P) of the P residues - and if the start lands
// in the wrong coset, it reaches NONE of the feature. So a stride is safe only when it is coprime with
// every period the world declares. Here that is 1, 5, 7, 11, 13, ... - and in practice: use 1.
//
// THE PERIODS ARE READ OUT OF THE WORLD, NOT TYPED HERE. Add a feature on a period of 7 tomorrow and
// this file knows about it the next time it runs, rather than quietly going on protecting against 36.
//
// WHY THIS ONE IS ALLOWED TO BE A TEXT CHECK, when so much in this repository insists on behaviour. The
// fault is not in what any sweep computes - each of them computes its own stride perfectly. The fault is
// IN THE STRIDE ITSELF, which is a piece of source text. There is nothing to run: the number either
// shares a factor with a period or it does not. Where it is a textual property, grep is the instrument.
//
// HOW IT AVOIDS CRYING WOLF. Most `i+=3` in tools/ walks a flat array of x,y,z triples and has nothing
// to do with the map. Those loops are bounded by something`.length`; a chunk sweep is bounded by a
// NUMBER. That is the discriminator, and it is checked both ways below: the file fails if it cannot find
// the sweeps it already knows are there.
import assert from 'node:assert/strict'
import {readFileSync, readdirSync} from 'node:fs'
import {join, dirname} from 'node:path'
import {fileURLToPath} from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const fail = [], note = []

// ---- 1. WHAT PERIODS DOES THE WORLD ACTUALLY HAVE? ------------------------------------------------
// Every `mod(i,N)` and `mod(j,N)` in city/, which is how this game spells "every Nth chunk".
//
// AXIS AND RESIDUE, NOT JUST THE PERIOD - and getting this wrong was this file's second blind spot. The
// first version collected bare periods and assumed every feature sat at residue 0 on both axes. Neither
// holds: the expressway is `mod(i,18)===4`, a level crossing is `mod(j,18)===13`, an oasis is
// `mod(i,3)===1 && mod(j,3)===1`. Judged that way it reported distance.mjs "blind to period 3" for a
// sweep over j when the thing on period 3 it was supposedly missing is on i. A check that names the
// wrong file is worse than no check: it is a check people learn to scroll past.
const periods = new Map()            // "axis:N:R" -> the files that declare it
const unparsed = new Set()
for (const f of readdirSync(join(ROOT, 'city')).filter(n => n.endsWith('.js'))) {
 const src = readFileSync(join(ROOT, 'city', f), 'utf8')
 for (const m of src.matchAll(/\bmod\(\s*([ij])\s*,\s*(\d+)\s*\)\s*===?\s*(\d+)\b/g)) {
  const [, axis, n, r] = m
  if (+n < 2) continue
  const k = axis + ':' + n + ':' + r
  if (!periods.has(k)) periods.set(k, new Set())
  periods.get(k).add(f)
 }
 // Anything periodic this file cannot read is NAMED, never dropped. `mod(i+j,2)`, `mod(j+d,18)===13`
 // and `mod(i,3)===(side>0?1:0)` all exist in city/ and none of them fits the shape above. They are
 // reported at the end so that "no problems" never quietly means "I could not read half of it".
 // ...but only where the thing being tested is a CHUNK INDEX. `mod(n,16)` in fauna-sea.js counts fish
 // and `mod(h,13)` in fauna-sky.js counts hours; listing those as unchecked world periods would be a
 // report that is not true, and a noisy report is how a real line in it gets scrolled past.
 for (const m of src.matchAll(/\bmod\(([^,)]*)\s*,\s*\d+\s*\)\s*===?[^;,)]*/g)) {
  if (!/\b[ij]\b/.test(m[1])) continue
  if (/^mod\(\s*[ij]\s*,\s*\d+\s*\)\s*===?\s*\d+/.test(m[0])) continue   // already read above
  unparsed.add(f + '  ' + m[0].trim().replace(/\s+/g, ' '))
 }
}
assert(periods.size >= 3, 'found only ' + periods.size + ' periodic chunk feature(s) in city/ - this file reads them '
 + 'with a regex over `mod(i,N)` and `mod(j,N)`, and finding almost none means the spelling changed and '
 + 'this check is now protecting against nothing. NOTHING WAS ASSERTED.')
const gcd = (a, b) => b ? gcd(b, a % b) : a
const FEATURES = [...periods.keys()].map(k => {
 const [axis, n, r] = k.split(':')
 return {axis, n: +n, r: +r, files: [...periods.get(k)].sort()}
}).sort((a, b) => a.axis.localeCompare(b.axis) || a.n - b.n || a.r - b.r)
console.log('the world declares ' + FEATURES.length + ' periodic chunk feature(s):')
for (const p of FEATURES)
 console.log('    ' + p.axis + ' = ' + p.r + ' (mod ' + p.n + ')' + '   ' + p.files.join(', '))
if (unparsed.size) {
 console.log('  ...and ' + unparsed.size + ' periodic test(s) this file cannot read, so no sweep is '
  + 'checked against them. Reported, not hidden:')
 for (const u of [...unparsed].sort()) console.log('      ' + u)
}

// ---- 2. EVERY CHUNK SWEEP IN tools/ ----------------------------------------------------------------
// `for(let i=-260;i<=260;i+=3)` and friends. The bound must be a NUMBER: a loop bounded by `p.length` is
// walking a vertex buffer, not the map.
//
// THE INCREMENT MAY BE A NAMED CONSTANT, and leaving that out was this file's own first blind spot - it
// reported "0 sweeps in composition.mjs" on its very first run, because that file had just been changed
// to `i+=STEP`. The self-check below caught it within a second of being written, which is the only
// reason it is not still wrong. A number or a bare identifier, then; an identifier is resolved against
// `const NAME=<number>` in the same file, and one that cannot be resolved is reported rather than
// skipped, because a stride this file cannot read is a stride nobody is checking.
const SWEEP = /for\s*\(\s*(?:let|var)\s+([ij])\s*=\s*(-?\d+)\s*;\s*\1\s*[<>]=?\s*-?\d+\s*(?:&&[^;]*)?;\s*\1\s*\+=\s*(\d+|[A-Za-z_$][\w$]*)\s*\)/g
const constIn = (src, name) => {
 const m = src.match(new RegExp('\\bconst\\s+' + name.replace(/[$]/g, '\\$') + '\\s*=\\s*(-?\\d+)\\b'))
 return m ? +m[1] : null
}

// A STRIDE THAT SHARES A FACTOR MAY STILL BE DELIBERATE - but it has to say so here, with its reasoning,
// and it only covers the file and stride named. An entry is not a way to make a complaint go away; it is
// a claim that the sweep wants exactly the residues the stride selects.
const DELIBERATE = [
 {file: 'rail.mjs', axis: 'i', step: 9, why:
  'The railway IS mod(i,9)===0 (city/world.js milZone). Stepping 9 from -36 selects exactly the multiples '
  + 'of 9, which is every rail column and nothing else. Here the stride is not sampling the world, it is '
  + 'enumerating the feature - a stride of 1 would do the same work nine times over and find nothing more.'},
]

let swept = 0, files = 0
for (const f of readdirSync(join(ROOT, 'tools')).filter(n => n.endsWith('.mjs'))) {
 if (f === 'alias.mjs') continue
 const src = readFileSync(join(ROOT, 'tools', f), 'utf8')
 let hit = false
 for (const m of src.matchAll(SWEEP)) {
  const [, axis, start, stepS] = m
  const step = /^\d+$/.test(stepS) ? +stepS : constIn(src, stepS)
  swept++; hit = true
  const lineNo = () => src.slice(0, m.index).split('\n').length
  if (step === null) {
   fail.push(f + ':' + lineNo() + '  `' + axis + '+=' + stepS + '` - this file could not work out what '
    + stepS + ' is, so nothing checked whether that stride can hide part of the world. Make it a literal, '
    + 'or a `const ' + stepS + '=<number>` in the same file.')
   continue
  }
  if (DELIBERATE.find(d => d.file === f && d.axis === axis && d.step === step)) continue
  // ON THIS AXIS ONLY. A stride over rows cannot hide a feature that varies by column, and saying it
  // does is how this file cried wolf on its first run.
  const mine = FEATURES.filter(p => p.axis === axis)
  const reach = n => {                       // residues this sweep actually lands on, mod n
   const res = new Set()
   for (let k = 0; k < n; k++) res.add(((((+start) + step * k) % n) + n) % n)
   return res
  }
  // BLIND is a fault: the sweep can never land on the residue the feature lives at, so the feature is
  // not in its sample at all, on any seed, in any run. BIASED is a fact: it lands on that residue but
  // over- or under-represents it, which matters for a census and not for "does one of these exist".
  // Only blindness fails. A check that fails on everything it can measure is a check people turn off.
  const blind = mine.filter(p => !reach(p.n).has(p.r))
  const biased = mine.filter(p => gcd(step, p.n) > 1 && reach(p.n).has(p.r))
  if (blind.length) fail.push(f + ':' + lineNo() + '  `' + axis + '+=' + step + '` from ' + start
   + ' samples ' + axis + ' = ' + start + ' + ' + step + 'k and so CAN NEVER LAND ON '
   + blind.map(p => axis + ' = ' + p.r + ' (mod ' + p.n + ') [' + p.files.join(', ') + ']').join(', ')
   + ' - those features are absent from every run this sweep has ever made')
  else if (biased.length) note.push(f + ':' + lineNo() + '  `' + axis + '+=' + step + '` from ' + start
   + ' reaches ' + biased.map(p => p.axis + ' = ' + p.r + ' (mod ' + p.n + ') at ' + gcd(step, p.n)
     + '/' + p.n + ' of its true rate').join(', ')
   + ' - fine for "does one exist", wrong for "how much of the world is this"')
 }
 if (hit) files++
}
console.log('read ' + swept + ' chunk sweep(s) across ' + files + ' file(s) in tools/')

// ---- 3. CAN THIS FILE STILL SEE ANYTHING? ----------------------------------------------------------
// The regex above is the whole instrument, and a regex that stops matching fails silently and for ever.
// So: the known sweeps must still be found, by name. These are not a sample - they are the proof that
// the pattern still matches the code it was written against.
for (const [f, want] of [['composition.mjs', 1], ['groundcover.mjs', 2], ['rail.mjs', 2]]) {
 const src = readFileSync(join(ROOT, 'tools', f), 'utf8')
 const n = [...src.matchAll(SWEEP)].length
 assert(n >= want, 'the sweep pattern no longer matches ' + f + ' (found ' + n + ', expected at least '
  + want + '). This file finds chunk sweeps with one regex; if it stops matching, it reports "no problems" '
  + 'for ever while finding nothing. Fix the pattern. NOTHING WAS ASSERTED.')
}
// And it must be able to CALL a bad stride bad: the fault that started this file, run through the judge.
{
 const p = 9, start = -260, step = 3
 const res = new Set()
 for (let k = 0; k < p; k++) res.add((((start + step * k) % p) + p) % p)
 assert(!res.has(0), 'the judgement below cannot reproduce the fault it was written for: stepping 3 from '
  + '-260 over a period of 9 must reach no multiple of 9, and this says it does. NOTHING WAS ASSERTED.')
}

if (note.length) {
 console.log('\n' + note.length + ' sweep(s) are BIASED but not blind. Not a failure - printed so that '
  + 'anyone using one of them for a proportion knows what they are holding:')
 for (const n of note) console.log('  ' + n)
}
assert(fail.length === 0, fail.length + ' sweep(s) step over this world in a stride that can hide part of '
 + 'it:\n  ' + fail.join('\n  ') + '\n\nUse a stride of 1. It is the only value coprime with every period '
 + 'here, it cannot be biased by anything, and in the two cases this was found in it cost under 20 '
 + 'seconds. If a stride really is meant to enumerate a feature rather than sample the world, add it to '
 + 'DELIBERATE at the top of this file with the reasoning - but read it twice first, because that is '
 + 'exactly what the broken ones looked like.')

console.log('\nOK - no chunk sweep in tools/ is blind to any of the ' + FEATURES.length + ' periodic '
 + 'features the world declares' + (note.length ? ' (' + note.length + ' biased, listed above)' : '') + '.')
