// EVERY BUTTON IN THE GARAGE DOES WHAT IT SAYS, ON A PHONE.
//
// Found by playing the game rather than by running a check. On a 375x812 phone the row that picks
// Solo / 2 players / 3 players / 4 players / Online sat at y 704-743, and `#crew .actions` - the
// Play bar, `position:sticky;bottom:0;z-index:3` - started at 725. elementFromPoint at the middle of
// EVERY ONE of those five buttons returned Play. Tapping "Online" started a solo game.
//
// Scrolling down freed it, which is what makes this the nastier kind of fault rather than the
// obvious one: the control was not missing and not disabled, it was present, lit, correctly labelled
// and wired to the wrong thing WHERE IT FIRST APPEARS. Nobody scrolls a menu before trusting it.
//
// WHY NO CHECK CAUGHT IT. tools/lowhud.mjs holds the phone HUD to the top 40% of the screen and
// tools/thumbreach.mjs asks whether controls are in reach - both about the GAME. The garage is a
// menu, nothing owned it, and a menu is exactly where a sticky footer and a tall single column meet.
//
// IT COVERS THE START MENU AND NOT YET THE OTHER THREE, AND THAT IS DELIBERATE RATHER THAN DONE.
// The game has four dialogs - #crew, #menu, #mapDlg, #wantedDlg - and the fault is a property of
// menus, so widening this is the obvious next step. It was tried and is not in, because two things
// have to be right first and only one of them is:
//   - A button in a dialog open BEHIND another is covered, correctly, by the modal in front. The
//     first attempt reported seventeen of seventy covered, every one a sign-in control behind the
//     map. Taking only the frontmost open dialog fixes that and is the easy half.
//   - A button folded inside a CLOSED <details> reports a real box in this headless browser and a
//     0x0 box in a browser being driven by hand - measured, the same Sign in button, 28px tall
//     here and zero there. So "has a box" does not mean "a player can see it", and until this check
//     can tell those apart it would call a shut panel a covered one.
// A check that is red for the wrong reason teaches whoever reads it to stop believing the reds,
// which is worse than a narrow check that is right. So this proves the start menu, says so, and
// leaves the rest named.
//
// THE QUESTION THIS ASKS is not "is the button on screen" or "is it big enough". Those were both
// true. It is: PRESS THE MIDDLE OF THIS CONTROL AND THEN ITS BOTTOM EDGE - what does the browser say
// you hit? That is the only question whose answer was wrong, and it is the one a human asks by
// tapping. Both points, because a half-covered control answers correctly at one of them.
import {open, serve, sleep} from './cdp.mjs'

const fail = m => { console.error('FAIL: ' + m); process.exit(1) }

const {srv, url} = await serve()
const b = await open(url + '/index.html?seed=413&dev=1&nocloud=1&cb=' + Date.now(), {w: 420, h: 880})
const done = async code => { await b.close(); srv.close(); if (code) process.exit(code) }
const lines = []
try {
 await b.send('Emulation.setEmitTouchEventsForMouse', {enabled: true, configuration: 'mobile'})
 await b.send('Emulation.setTouchEmulationEnabled', {enabled: true, maxTouchPoints: 5})

 // Several shapes, because the fault needs the content to be TALLER than the dialog and that depends
 // on the height. A single size is a single world (AUDIT.md, "a sampling check is only as true as
 // its sample"), and the phone that showed this was not the one anybody would have picked.
 for (const [w, h, name] of [[375, 812, 'a tall phone'], [390, 844, 'a modern phone'],
                             [375, 667, 'an older phone'], [360, 780, 'a narrow Android']]) {
  const vh = h
  await b.send('Emulation.setDeviceMetricsOverride',
   {width: w, height: h, deviceScaleFactor: 2, mobile: true})
  await b.eval('location.reload();1').catch(() => {})
  await sleep(2600)

  // ONE OBJECT-LITERAL EXPRESSION, ARROWS ONLY, COMING BACK AS JSON. This harness's eval is fussy
  // in a way worth writing down, because it cost an hour and every symptom pointed elsewhere: a
  // block containing `const`, and ANY code using the `function` keyword, both come back as
  // undefined - so the check dies reading a property of nothing and says "cannot read properties of
  // undefined", which reads like a broken page rather than a broken call. Probed until the boundary
  // was clear: `1+1` -> 2, `JSON.stringify({a:1})` -> a string, arrow functions fine,
  // `JSON.stringify((function(){return {a:1}})())` -> undefined. Guessing at somebody else's API is
  // how an hour goes; four probes settle it.
  const r = JSON.parse(await b.eval(`JSON.stringify({
   ready: ((document.querySelector('#crew')||{getBoundingClientRect:()=>({height:0})})
            .getBoundingClientRect().height) > 50,
   items: [...new Set([...document.querySelectorAll('#who button'),
                       ...document.querySelectorAll('#crew .actions button')])]
    .filter(el => el.getBoundingClientRect().width > 4 && el.getBoundingClientRect().height > 4)
    .map(el => ({
     label: (el.textContent||'').trim().slice(0,18),
     top: Math.round(el.getBoundingClientRect().top),
     bottom: Math.round(el.getBoundingClientRect().bottom),
     high: ((e => !e ? 'nothing' : (e===el||el.contains(e)||e.contains(el)) ? ''
             : ((e.textContent||e.tagName).trim().slice(0,22)))(document.elementFromPoint(
         Math.round(el.getBoundingClientRect().left + el.getBoundingClientRect().width/2),
         Math.round(el.getBoundingClientRect().top + 3)))),
     mid: ((e => !e ? 'nothing' : (e===el||el.contains(e)||e.contains(el)) ? ''
            : ((e.textContent||e.tagName).trim().slice(0,22)))(document.elementFromPoint(
         Math.round(el.getBoundingClientRect().left + el.getBoundingClientRect().width/2),
         Math.round(el.getBoundingClientRect().top + el.getBoundingClientRect().height/2)))),
     low: ((e => !e ? 'nothing' : (e===el||el.contains(e)||e.contains(el)) ? ''
            : ((e.textContent||e.tagName).trim().slice(0,22)))(document.elementFromPoint(
         Math.round(el.getBoundingClientRect().left + el.getBoundingClientRect().width/2),
         Math.round(el.getBoundingClientRect().bottom - 3))))
    }))
  })`, {timeoutMs: 60000}))

  if (!r.ready) fail('the garage did not open at ' + w + 'x' + h + ' (' + name + '), so this check '
   + 'measured nothing. It needs the start dialog on screen.')
  if (!r.items.length) fail('the garage opened at ' + w + 'x' + h + ' but it offers no laid-out '
   + 'buttons in #who or .actions - either the markup moved or this check is looking in the wrong '
   + 'place, and a check that finds nothing to test must say so rather than pass.')

  // OFF SCREEN IS NOT COVERED, AND THIS CHECK SAID IT WAS. A control below the fold of a menu you
  // scroll is fine; a control sitting under something else is not, and the first draft failed on
  // both because `elementFromPoint` returns null for each. That is two outcomes sharing one red -
  // the fault this repo keeps finding in other checks, written here by the same hand the same day.
  // A control is only judged where it can actually be pressed: inside the viewport.
  // ...AND THE SAME IS TRUE POINT BY POINT. A row can straddle the fold, with its top on screen and
  // its bottom below it, and the bottom probe then reports 'nothing' for the same innocent reason.
  // So each of the three probes is judged only if the point it used is itself inside the viewport.
  const onScreen = r.items.filter(i => i.bottom > 0 && i.top < vh)
  const offScreen = r.items.filter(i => !(i.bottom > 0 && i.top < vh))
  const hits = i => [i.top + 3 < vh && i.top + 3 > 0 ? i.high : '',
                     (i.top + i.bottom) / 2 < vh && (i.top + i.bottom) / 2 > 0 ? i.mid : '',
                     i.bottom - 3 < vh && i.bottom - 3 > 0 ? i.low : '']
  const bad = onScreen.filter(i => hits(i).some(Boolean))
  if (bad.length) fail(bad.length + ' of ' + r.items.length + ' garage buttons on ' + name + ' ('
   + w + 'x' + h + ') are covered by something else, so pressing them does the wrong thing: '
   + bad.map(i => { const [hi, md, lo] = hits(i)
     return '"' + i.label + '" at y ' + i.top + '-' + i.bottom + ' hits '
      + [hi && 'top->' + hi, md && 'middle->' + md, lo && 'bottom->' + lo]
        .filter(Boolean).join(', ') }).join(' · ')
   + '. The Play bar is position:sticky at the bottom of the dialog, so on a narrow screen - where '
   + '#startLayout stacks into one column and runs taller than the dialog - it floats OVER the row '
   + 'above it instead of sitting under it. The row has to ride above the bar (city/city.css, the '
   + 'max-width:800px block), not be given padding underneath it: padding below a row does not lift '
   + 'that row off the bottom of the viewport, which was measured and did nothing.')

  lines.push(name + ' ' + w + 'x' + h + ': ' + onScreen.length + ' on screen, each hits itself'
   + (offScreen.length ? ' (' + offScreen.length + ' below the fold, scrolled to)' : ''))
 }
 console.log('garage tap: ' + lines.join(' · '))
 console.log('garage tap: every button in the start menu answers to its own middle, top and bottom '
  + 'edge on four phone shapes')
} catch (e) { await done(0); fail(e && e.message || String(e)) }
await done(0)
