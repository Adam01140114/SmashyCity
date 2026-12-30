// NOTHING THROWS ON A PAGE THAT OPENS.
//
// models.html ran `requestAnimationFrame(tick)` as its last line for weeks. `tick` had stopped
// existing when the per-frame redraw became a queue, so every single load threw
// "ReferenceError: tick is not defined" - and because the line sits AFTER show(), the page drew
// its cards and looked perfectly healthy. Nobody saw it, because no check in this repository ever
// LOADED the page: tools/modelcards.mjs reads models.html as text and calls the model code itself,
// which is exactly the kind of check that passes on a page that is broken.
//
// So this one opens each page in a real browser and reads the console. An uncaught exception or a
// console.error on a page that opens at all is a bug by definition - the page is telling you so.
//
// Not a smoke test: it does not assert the pages work. It asserts they do not complain. Those are
// different, and the second one is cheap enough to run every time.
import assert from 'node:assert/strict'
import {open, serve, sleep, until} from './cdp.mjs'

// Each page, and how to know it has finished putting itself up. The wait matters: a page that
// throws during setup would otherwise be read before it got to the throw, and the check would pass
// on it. highway.html is a standalone toy with no loading state of its own.
const PAGES = [
 {url: 'models.html#importance', ready: 'document.querySelectorAll("canvas").length>8',
  what: 'the model catalogue, every category tab built'},
 {url: 'index.html?seed=413', ready: '!!document.getElementById("play")',
  what: 'the game, as far as its start screen (no run started)'},
 {url: 'highway.html', ready: 'document.readyState==="complete"',
  what: 'the highway toy'},
]

// Chrome says these whatever we do, and none of them is the page's own code failing.
const IGNORE = [
 /favicon/i,                 // no favicon in the repo
 /Download the React DevTools/i,
 /WebGL.*deprecated/i,
 /AudioContext.*user gesture/i,  // no click in a headless load, so the audio context stays suspended
]
const mine = m => m && !IGNORE.some(r => r.test(m))

const {srv, url: base} = await serve()
let bad = []
try {
 for (const p of PAGES) {
  const b = await open(base + '/' + p.url)
  try {
   // give the page its own chance to finish, then a beat more for anything deferred to a frame
   try { await until(() => b.probe(p.ready), {ms: 20000, what: p.url + ' ready'}) } catch {}
   await sleep(600)
   const thrown = b.errors.filter(mine)
   // console.error only - a console.warn is a page being chatty, not a page failing
   const logged = b.logs.filter(l => mine(l) && /^\s*(Uncaught|ReferenceError|TypeError|SyntaxError)/.test(l))
   for (const m of thrown.concat(logged)) bad.push(p.url + '  ' + String(m).split('\n')[0])
   console.log((thrown.length + logged.length ? 'THREW  ' : 'quiet  ') + p.url.padEnd(26) + ' · ' + p.what)
  } finally { await b.close() }
 }
} finally { srv.close() }

assert.equal(bad.length, 0, bad.length + ' page(s) threw on load:\n  ' + bad.join('\n  ')
 + '\nA page that throws while opening is broken even when it still draws. Fix the page.')
console.log('\nAll ' + PAGES.length + ' pages opened without throwing.')
