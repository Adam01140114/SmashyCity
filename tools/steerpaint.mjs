// PRESSING A SIDE OF A PHONE SCREEN MUST NOT PAINT IT.
//
// Robert: "on mobile when I tap on the left or right side of the screen, that side of the screen gets
// a very light white overlay, which I think is it indicating that you're pressing that side of the
// screen but we don't want that."
//
// He was reading it right. `#tsteer .half.on` in city/city.css drew a radial white wash (#ffffff22,
// fading to nothing at 62%) centred on the thumb, every time either half was touched. Half the screen
// hazed over at the exact moment the player is trying to see where they are going, and it fired on
// taps that were not steering anything.
//
// WHY THIS IS A BROWSER TEST AND NOT A GREP. A grep for that one selector would pass the moment
// anybody spells the same paint a different way - a ::before, a child element, a box-shadow, an
// outline, a -webkit-tap-highlight-color, a different rule in style.css. AUDIT.md's "six ways a check
// goes blind" lists exactly this: testing the wiring while nobody tests the premise. So this presses
// the half the way a thumb does, and asks the BROWSER what changed.
//
// HOW IT CANNOT BE GREEN ABOUT NOTHING - four separate ways, each of which fails loudly:
//   1. The page must agree it is a phone before anything is measured (`pointer:coarse`, body.touch),
//      because a desktop page has no steering halves at all and every question below would be asked
//      of a screen that does not have the feature on it.
//   2. The two halves must exist and be hit-testable at the points this presses.
//   3. The press must REGISTER - the half must come up with the `on` class on it. A test that silently
//      failed to press anything would otherwise report "no paint appeared" for ever.
//   4. The instrument is proved on the spot: a known wash is injected onto the half, the same
//      comparison is run, and it MUST see it. If the comparison cannot see a paint that is definitely
//      there, it cannot be trusted when it says there is none.
//
// WHAT IT COMPARES. The same element, before the press and during it: every property a wash could
// arrive through, on the element and on both its pseudo-elements, plus its child count. And the other
// half, untouched, as a second control. A difference in any of them is the complaint.
import {open, serve, until} from './cdp.mjs'

const fail = m => { console.error('FAIL: ' + m); process.exit(1) }
let phase = 'starting'
const watchdog = setTimeout(() => fail('timed out in: ' + phase + ' - NOTHING WAS ASSERTED, which '
 + 'is not the same as finding a fault'), 300000)

// Everything a "light white overlay" could come through. background-color and background-image cover
// a flat tint and a gradient; box-shadow covers an inset glow; outline and -webkit-tap-highlight-color
// cover the browser's own press feedback; filter, backdrop-filter, mix-blend-mode and opacity cover
// the ways one can be composited rather than drawn.
const PROPS = ['background-color', 'background-image', 'box-shadow', 'outline-color', 'outline-width',
 'opacity', 'filter', 'backdrop-filter', 'mix-blend-mode', '-webkit-tap-highlight-color', 'border-top-color',
 'border-top-width', 'content']

const READ = `(el)=>{
 const out={}
 for(const pe of ['', '::before', '::after']){
  const cs=getComputedStyle(el, pe||null)
  for(const p of ${JSON.stringify(PROPS)}) out[pe+'|'+p]=cs.getPropertyValue(p)
 }
 out['children']=String(el.children.length)
 return out
}`

const s = await serve()
const b = await open('about:blank', {w: 390, h: 844})
try {
 phase = 'turning the browser into a phone'
 await b.send('Emulation.setDeviceMetricsOverride', {width: 390, height: 844, deviceScaleFactor: 2, mobile: true})
 await b.send('Emulation.setTouchEmulationEnabled', {enabled: true, maxTouchPoints: 5})
 await b.send('Emulation.setUserAgentOverride', {userAgent:
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) '
  + 'Version/17.5 Mobile/15E148 Safari/604.1', platform: 'iPhone'})
 if (!await b.eval(`return matchMedia('(pointer:coarse) and (hover:none)').matches`))
  fail('headless Chrome did not take the phone emulation, so this would be a DESKTOP page at phone '
   + 'dimensions, with no steering halves on it at all. NOTHING WAS ASSERTED.')

 phase = 'loading the page'
 await b.send('Page.navigate', {url: s.url + '/index.html?seed=413&dev=1'})
 const up = await until(() => b.probe('!!window.SC'), {ms: 150000, what: 'window.SC'})
 if (!up.ok) fail(up.explain())

 phase = 'starting the game'
 await b.eval(`if(window.SC&&typeof SC.crewGo==='function'){SC.crewGo();return 1}
  const e=[...document.querySelectorAll('button')].find(x=>x.textContent.trim().toLowerCase()==='play')
  if(e)e.click();return !!e`)
 const ran = await until(() => b.probe('!!(window.__dev&&__dev.g&&__dev.g.t>0.2)'),
  {ms: 60000, what: 'the game clock'})
 if (!ran.ok) fail(ran.explain())

 phase = 'checking the page decided for itself that it is a phone with steering halves'
 const mode = await b.eval(`return {cls:document.body.className,
  halves:[...document.querySelectorAll('#tsteer .half')].map(e=>({side:e.dataset.side,r:e.getBoundingClientRect().toJSON()}))}`)
 if (!/\btouch\b/.test(mode.cls))
  fail('the page did not put itself in touch mode (body.className "' + mode.cls + '"), so there are no '
   + 'steering halves to press. NOTHING WAS ASSERTED.')
 if (mode.halves.length !== 2)
  fail('found ' + mode.halves.length + ' steering halves, expected 2 (left and right). NOTHING WAS ASSERTED.')
 for (const h of mode.halves) {
  if (!(h.r.width > 80 && h.r.height > 80))
   fail('the ' + h.side + ' steering half is ' + h.r.width.toFixed(0) + 'x' + h.r.height.toFixed(0)
    + ' px - too small to be the half of a screen this test thinks it is pressing. NOTHING WAS ASSERTED.')
 }
 console.log('phone page up, both halves present: '
  + mode.halves.map(h => h.side + ' ' + h.r.width.toFixed(0) + 'x' + h.r.height.toFixed(0)).join(', '))

 // The point this presses, and the proof that the half is what is actually on top there. A press that
 // lands on the HUD instead would register nothing and this test would pass by pressing the sky.
 phase = 'finding a point on the left half that the left half actually owns'
 const pt = await b.eval(`const h=document.querySelector('#tsteer .half[data-side=l]')
  const r=h.getBoundingClientRect()
  const x=Math.round(r.left+r.width*0.5), y=Math.round(r.top+r.height*0.5)
  const top=document.elementFromPoint(x,y)
  return {x,y,hit:!!(top&&(top===h||h.contains(top))),what:top?(top.id||top.className||top.tagName):'nothing'}`)
 if (!pt.hit)
  fail('the middle of the left steering half is covered by "' + pt.what + '", so a press at ' + pt.x + ','
   + pt.y + ' would not reach the half and nothing below would be measuring the feature. NOTHING WAS ASSERTED.')

 phase = 'reading both halves at rest'
 const rest = await b.eval(`const read=${READ}
  return {l:read(document.querySelector('#tsteer .half[data-side=l]')),
          r:read(document.querySelector('#tsteer .half[data-side=r]'))}`)

 phase = 'pressing the left half, the way a thumb does'
 await b.send('Input.dispatchTouchEvent', {type: 'touchStart',
  touchPoints: [{x: pt.x, y: pt.y, id: 1}]})
 const held = await b.eval(`const read=${READ}
  const l=document.querySelector('#tsteer .half[data-side=l]')
  return {on:l.classList.contains('on'), cls:l.className,
          l:read(l), r:read(document.querySelector('#tsteer .half[data-side=r]'))}`)

 // 3. DID THE PRESS REGISTER? Before any judgement about paint.
 if (!held.on)
  fail('the touch at ' + pt.x + ',' + pt.y + ' did not put the `on` class on the left half (className "'
   + held.cls + '"), so the press never registered and "no paint appeared" would mean nothing. '
   + 'NOTHING WAS ASSERTED.')
 console.log('press registered: left half className "' + held.cls + '"')

 const diffs = []
 for (const k of Object.keys(rest.l)) if (rest.l[k] !== held.l[k])
  diffs.push('left ' + k + ': "' + rest.l[k] + '" -> "' + held.l[k] + '"')
 for (const k of Object.keys(rest.r)) if (rest.r[k] !== held.r[k])
  diffs.push('right (not even touched) ' + k + ': "' + rest.r[k] + '" -> "' + held.r[k] + '"')

 // AND THE SAME RULE ANYWHERE ELSE ON THE SCREEN, because the complaint was not really about one CSS
 // selector. It was "touching the screen should not put a haze over the game". Spelling that as a rule
 // about `#tsteer .half` guards the one place it happened and nowhere else - a future overlay on
 // #touch, on #game, on a new wrapper, would be the identical complaint and this file would pass.
 //
 // So: NOTHING THAT COVERS A LARGE PART OF THE VIEW MAY CHANGE HOW IT IS PAINTED WHEN THE SCREEN IS
 // TOUCHED. Large is BIG_SHARE of the viewport - a button highlighting under a thumb is feedback and
 // is none of this file's business; a quarter of the screen changing tone is. The threshold is stated
 // rather than tuned: a steering half is 25% of the screen (195x744 of 375x812), and that is the size
 // of thing this is about.
 const BIG_SHARE = .15
 const wide = await b.eval(`const read=${READ}
  const V=innerWidth*innerHeight
  const big=[...document.querySelectorAll('body *')].filter(e=>{
   const r=e.getBoundingClientRect()
   if(!(r.width>0&&r.height>0))return false
   const cs=getComputedStyle(e)
   if(cs.display==='none'||cs.visibility==='hidden')return false
   return (r.width*r.height)/V >= ${BIG_SHARE}
  })
  return big.map(e=>({id:e.id||'',cls:e.className&&e.className.toString?e.className.toString():'',
   tag:e.tagName, share:+((e.getBoundingClientRect().width*e.getBoundingClientRect().height)/V).toFixed(2),
   style:read(e)}))`)
 console.log('watching ' + wide.length + ' element(s) covering at least ' + (BIG_SHARE * 100)
  + '% of the view: ' + wide.map(e => (e.id ? '#' + e.id : e.tag.toLowerCase() + (e.cls ? '.' + e.cls.trim().split(/\s+/)[0] : ''))
   + ' (' + Math.round(e.share * 100) + '%)').join(', '))
 if (wide.length < 2)
  fail('only ' + wide.length + ' element(s) on this page cover ' + (BIG_SHARE * 100) + '% of the view, '
   + 'which cannot be right for a game that fills the screen - the selector found nothing and the '
   + 'comparison below would be about nothing. NOTHING WAS ASSERTED.')

 // 4. PROVE THE INSTRUMENT BEFORE TRUSTING ITS SILENCE. Put the old wash back, by hand, and require
 //    the same comparison to see it. This is the part that would have caught a test that compares two
 //    empty readings and calls it a pass.
 phase = 'proving the comparison can see a wash that is definitely there'
 await b.eval(`const st=document.createElement('style');st.id='__steerpaintProof'
  st.textContent='#tsteer .half.on{background:radial-gradient(circle at 50% 50%,#ffffff22,#ffffff00 62%)}'
  document.head.appendChild(st);return 1`)
 const proof = await b.eval(`const read=${READ}
  return read(document.querySelector('#tsteer .half[data-side=l]'))`)
 const sawProof = Object.keys(rest.l).some(k => rest.l[k] !== proof[k])
 await b.eval(`document.getElementById('__steerpaintProof').remove();return 1`)
 if (!sawProof)
  fail('the comparison could not see a radial white wash injected onto the pressed half on purpose, so '
   + 'it cannot be believed when it reports no wash. The instrument is broken, not the game. '
   + 'NOTHING WAS ASSERTED.')
 console.log('instrument proved: the injected wash was seen as '
  + Object.keys(rest.l).filter(k => rest.l[k] !== proof[k]).join(', '))

 // ONLY NOW IS THE TOUCH LET GO. Everything above had to happen with the screen still held: the proof
 // injects a rule on `.half.on`, and `on` is gone the instant the finger is. Releasing before the
 // proof made it read an unpressed element and fail honestly - which is the guard working, and the
 // reason the order here is not cosmetic.
 await b.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []})
 const calm = await b.eval(`const read=${READ}
  const V=innerWidth*innerHeight
  const big=[...document.querySelectorAll('body *')].filter(e=>{
   const r=e.getBoundingClientRect()
   if(!(r.width>0&&r.height>0))return false
   const cs=getComputedStyle(e)
   if(cs.display==='none'||cs.visibility==='hidden')return false
   return (r.width*r.height)/V >= ${BIG_SHARE}
  })
  return big.map(e=>read(e))`)
 for (let n = 0; n < Math.min(wide.length, calm.length); n++) {
  const name = wide[n].id ? '#' + wide[n].id : wide[n].tag.toLowerCase()
   + (wide[n].cls ? '.' + wide[n].cls.trim().split(/\s+/)[0] : '')
  for (const k of Object.keys(calm[n])) if (calm[n][k] !== wide[n].style[k])
   diffs.push(name + ' (' + Math.round(wide[n].share * 100) + '% of the screen) ' + k
    + ': untouched "' + calm[n][k] + '" -> pressed "' + wide[n].style[k] + '"')
 }


 if (diffs.length) fail('pressing a side of the screen changes how that side is PAINTED, which Robert '
  + 'asked to be rid of: a pressed half must look exactly like an unpressed one. ' + diffs.length
  + ' difference(s):\n  ' + diffs.join('\n  ')
  + '\nThe half is the steering wheel; the car turning is the indicator. Remove the paint, not the '
  + '`on` class - city/main.js uses that class to record which half is held.')

 console.log('\nOK - touching the screen changes nothing about how it is painted. '
  + Object.keys(rest.l).length + ' properties (element, ::before and ::after) compared on the pressed '
  + 'half, on the untouched half, and on all ' + wide.length + ' element(s) covering ' + (BIG_SHARE * 100)
  + '% or more of the view - each read held and released, in a real phone page, under a real touch.')
} finally {
 clearTimeout(watchdog)
 await b.close().catch(() => {})
 s.srv.close()
}
