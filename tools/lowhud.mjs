// NOTHING LIVES IN THE BOTTOM 60% OF A PHONE.
//
// Robert, with a photograph of his own screen: "there should be no UI elements toward the bottom 60%
// of the screen, all that speed and vehicle damage sruff should be towards the top".
//
// He is right for a reason the layout never accounted for. The whole screen is the control now - two
// halves that steer a car or turn a walker - so the bottom of it is where his thumbs are, and
// everything down there was either under a hand or about to be: the speedometer, the damage bar, the
// turbo strip, the In/Out button, the Jump button and the steering hint.
//
// THE SECOND HALF OF THE RULE MATTERS AS MUCH AS THE FIRST. Moving a control out of the way is easy;
// moving it somewhere it cannot be found is the failure mode, and it is exactly what happened on the
// first attempt - In/Out and the hint went to a row whose measurement had not been taken yet and left
// the screen entirely. So this checks BOTH: nothing below the line, and every control still on the
// screen, the right way up, not sitting on top of anything else.
//
// Measured at four sizes, driving and on foot, because the rows are stacked by measurement and a
// constant that fits one iPhone puts a button through a speedometer on another.
import {open, serve, sleep} from './cdp.mjs'

const fail = m => { console.error('FAIL: ' + m); process.exit(1) }
const LINE = .40                       // nothing may start below this fraction of the height

const {srv, url} = await serve()
const b = await open(url + '/index.html?seed=413&dev=1&nocloud=1&cb=' + Date.now(), {w: 440, h: 900})
const done = async code => { await b.close(); srv.close(); if (code) process.exit(code) }
const rows = []
try {
 await b.send('Emulation.setEmitTouchEventsForMouse', {enabled: true, configuration: 'mobile'})
 await b.send('Emulation.setTouchEmulationEnabled', {enabled: true, maxTouchPoints: 5})

 for (const [w, h, name] of [[390, 844, 'a modern phone'], [375, 667, 'an older phone'],
                             [844, 390, 'a modern phone, sideways'], [667, 375, 'an older phone, sideways']]) {
  await b.send('Emulation.setDeviceMetricsOverride', {width: w, height: h, deviceScaleFactor: 2, mobile: true})
  await b.eval('location.reload();1').catch(() => {})
  await sleep(3200)
  await b.eval("document.getElementById('crewGo').click()")
  await sleep(2400)

  for (const state of ['driving', 'on foot']) {
   if (state === 'on foot') {
    await b.eval("for(const t of [window,document])t.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',bubbles:true}));1")
    await sleep(280)
    await b.eval("for(const t of [window,document])t.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyE',bubbles:true}));1")
    await sleep(2600)
   }
   const r = await b.eval(`
    const out=[],H=innerHeight,W=innerWidth
    const seen=new Set()
    const name=e=>e.id?'#'+e.id:(e.getAttribute('data-control')?'[data-control='+e.getAttribute('data-control')+']':
      (e.className&&typeof e.className==='string'?'.'+e.className.trim().split(/\\s+/).join('.'):e.tagName.toLowerCase()))
    // Everything the player can SEE or TOUCH, which is not the same as everything in #hud: the
    // steering halves are deliberately invisible and cover the screen by design, so they are the one
    // thing excluded - and tools/thumbreach.mjs is what guards their size instead.
    const roots=['#hud','#touch','#points','#heat','#status','.radarWrap','.phud','#tsteerHint']
    for(const sel of roots)for(const el of document.querySelectorAll(sel+', '+sel+' *')){
     if(!(el instanceof Element))continue
     if(el.closest('#tsteer'))continue
     if(el.hidden||el.closest('[hidden]'))continue
     const st=getComputedStyle(el)
     if(st.display==='none'||st.visibility==='hidden'||+st.opacity<.05)continue
     const r=el.getBoundingClientRect()
     if(r.width<6||r.height<6)continue
     if(r.bottom<0||r.top>H||r.right<0||r.left>W)
      {out.push({n:name(el),x:Math.round(r.left),y:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height),off:true});continue}
     // only the outermost box of a nest - a label inside a button is the button
     let dup=false
     for(const p of seen)if(p.contains&&p.contains(el)){dup=true;break}
     if(dup)continue
     seen.add(el)
     out.push({n:name(el),x:Math.round(r.left),y:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height),
      touch:st.pointerEvents!=='none'})
    }
    return {H,W,out,
     act:!!document.querySelector('#touch .act'),
     actBox:(()=>{const e=document.querySelector('#touch .act');if(!e)return null
      const r=e.getBoundingClientRect();return {x:Math.round(r.left),y:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height)}})(),
     jumpBox:(()=>{const e=document.querySelector('#touch .jump');if(!e||e.hidden)return null
      const r=e.getBoundingClientRect();return {x:Math.round(r.left),y:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height)}})(),
     hintBox:(()=>{const e=document.getElementById('tsteerHint');if(!e)return null
      const r=e.getBoundingClientRect();return {x:Math.round(r.left),y:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height)}})()}
   `, {timeoutMs: 60000})

   const where = name + ' (' + w + 'x' + h + '), ' + state
   const limit = Math.round(r.H * LINE)

   // 1. NOTHING OFF THE SCREEN. This is the failure the first attempt actually produced.
   const gone = r.out.filter(o => o.off)
   if (gone.length) fail('at ' + where + ', ' + gone.length + ' piece(s) of HUD are off the screen '
    + 'altogether: ' + JSON.stringify(gone.slice(0, 4)) + '. Moving a control out of the bottom of '
    + 'the screen is not the same as moving it off the screen.')

   // 2. NOTHING BELOW THE LINE - except the one control Robert asked to be put there.
   //
   // "the get in and get out button should be in the bottom right corner and it should be an icon
   // like my screenshot". That is a direct instruction about one named control, and it beats the
   // rule in this file, which is itself his earlier instruction about everything else.
   //
   // THE EXEMPTION IS NAMED, NOT A WEAKENED LINE. Lowering LINE, or dropping the rule for the
   // bottom-right corner generally, would quietly let the speedometer and the damage bar drift back
   // down there, which is the thing the file was written to stop. So exactly one selector is
   // excused, and the next two assertions below still hold it to being on screen and touchable -
   // moving a control out of the way is easy, moving it somewhere it cannot be found is the failure.
   //
   // AND IT MUST ACTUALLY BE IN THE CORNER. An exemption that only says "you may be low" would pass
   // a button that had escaped to the bottom LEFT, or drifted up into the middle. The whole point of
   // the instruction is the corner, so the corner is checked.
   // The sweep names an element by its data-control where it has one, so the In/Out button is
   // `[data-control=KeyE]` in `out` - NOT the CSS selector. Getting that wrong would have excused
   // nothing and failed on the button it was written to allow, which is why the next block insists
   // the exemption actually matched something.
   const EXEMPT = '[data-control=KeyE]'
   const low = r.out.filter(o => o.y > limit && o.n !== EXEMPT)
   if (low.length) fail('at ' + where + ', ' + low.length + ' piece(s) of HUD start below '
    + Math.round(LINE * 100) + '% of the height (y > ' + limit + ' of ' + r.H + '): '
    + JSON.stringify(low.slice(0, 5)) + '. The bottom of a phone is where the thumbs are. (The one '
    + 'control allowed down there is ' + EXEMPT + ', the In/Out button, which Robert asked to be put '
    + 'in the bottom-right corner.)')
   {
    const act = r.out.find(o => o.n === EXEMPT) || r.actBox
    if (!act) fail('at ' + where + ' the sweep did not find ' + EXEMPT + ' at all, so the exemption '
     + 'above excused something that is not there and nothing checked where the In/Out button is. '
     + 'NOTHING WAS ASSERTED about it.')
    // bottom-right: its right edge within a thumb's width of the screen's, and low.
    const rightGap = r.W - (act.x + act.w), bottomGap = r.H - (act.y + act.h)
    if (rightGap > r.W * .10 || bottomGap > r.H * .14 || act.y < limit)
     fail('at ' + where + ' the In/Out button is not in the bottom-right corner: it sits ' 
      + Math.round(rightGap) + ' px from the right edge and ' + Math.round(bottomGap) + ' px from the '
      + 'bottom of a ' + r.W + 'x' + r.H + ' screen, top at ' + Math.round(act.y) + '. Robert asked '
      + 'for that corner by name; this is the only reason it is allowed below the ' 
      + Math.round(LINE * 100) + '% line at all.')
   }

   // 3. AND THE CONTROLS ARE STILL THERE AND STILL TOUCHABLE
   if (!r.actBox || r.actBox.w < 30 || r.actBox.h < 20)
    fail('at ' + where + ' the In/Out button is ' + JSON.stringify(r.actBox) + ' - there is no way '
     + 'to get into or out of a car')
   if (state === 'on foot' && (!r.jumpBox || r.jumpBox.h < 20))
    fail('at ' + where + ' the Jump button is ' + JSON.stringify(r.jumpBox))
   if (!r.hintBox || r.hintBox.h < 8)
    fail('at ' + where + ' the control hint is ' + JSON.stringify(r.hintBox) + ' - it is the only '
     + 'thing that tells a new player what the two halves do')

   // 4. AND THEY DO NOT SIT ON EACH OTHER
   const touchable = r.out.filter(o => o.touch)
   for (let i = 0; i < touchable.length; i++) for (let j = i + 1; j < touchable.length; j++) {
    const a = touchable[i], c = touchable[j]
    const ox = Math.min(a.x + a.w, c.x + c.w) - Math.max(a.x, c.x)
    const oy = Math.min(a.y + a.h, c.y + c.h) - Math.max(a.y, c.y)
    if (ox > 4 && oy > 4) fail('at ' + where + ' two touchable controls overlap by ' + ox + 'x' + oy
     + ' px: ' + a.n + ' at ' + a.x + ',' + a.y + ' and ' + c.n + ' at ' + c.x + ',' + c.y
     + '. Whichever is on top takes both taps.')
   }

   const lowest = r.out.reduce((m, o) => Math.max(m, o.y + o.h), 0)
   rows.push('  ' + where + ': ' + r.out.length + ' pieces, all above ' + limit + ' px of ' + r.H
    + ' (lowest edge ' + lowest + ')')
  }
 }
 console.log('low HUD: nothing in the bottom ' + Math.round((1 - LINE) * 100) + '% at any of four '
  + 'phone sizes, driving or on foot, and every control still on screen and clear of the others')
 console.log(rows.join('\n'))
 await done(0)
} catch (e) {
 console.error(e && e.stack || e)
 await done(1)
}
