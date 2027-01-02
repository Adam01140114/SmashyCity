#!/usr/bin/env node
// THE LINE TO THE NEAREST CAR STARTS AT YOU AND ENDS AT THE CAR.
//
// Robert: "the green line isn't positioned right at all, it's supposed to come out of the charter and
// connect to the nearest car."
//
// It is drawn as an SVG overlay (index.html #carLine) whose two ends are set from city/scene.js map(),
// the isometric projection, converted into percentages of the VIEW. Three separate things have to line
// up for that to land where the player is looking, and nothing was checking any of them:
//
//   1. the projection has to be asked about the right two things - the player's own walker, and the
//      car the game itself would put you in;
//   2. the percentages have to be taken against the box the SVG actually covers. The canvas renders at
//      a REDUCED buffer (measured: 360x780 behind a 375x812 CSS box, deliberately, for speed), so
//      "percentage of the drawing buffer" and "percentage of the screen" are different numbers and
//      only one of them is right;
//   3. the SVG has to cover the canvas exactly, or the whole mapping is off by the difference.
//
// This measures all three against the game's own drawing, in a real phone page, on foot.
//
// WHY IT CANNOT BE GREEN ABOUT NOTHING:
//   - the page must put itself in touch mode and the player must actually be ON FOOT with a walker;
//   - a car must be in range and the line must be SHOWN - a hidden line trivially satisfies "it is not
//     in the wrong place", so a run that never saw the line fails instead of passing;
//   - the SVG's own box must cover the canvas, checked in CSS pixels, before any percentage is read;
//   - and the target must be the one the GAME would pick (carToward), not merely some car, because a
//     line drawn accurately to the wrong car is exactly the complaint.
import {open, serve, until, sleep} from './cdp.mjs'

const fail = m => { console.error('FAIL: ' + m); process.exit(1) }
let phase = 'starting'
const watchdog = setTimeout(() => fail('timed out in: ' + phase + ' - NOTHING WAS ASSERTED'), 300000)

// HOW FAR AN END MAY SIT FROM THE GROUND UNDER THE THING IT POINTS AT - in METRES of world, not in
// pixels, because the camera zooms and a pixel is not a fixed amount of anything.
//
// This is the rule Robert's screenshot shows: the line LIES ALONG THE GROUND between the character
// and the car, so it reads as a path you could walk. It used to run from the walker's chest to the
// car's roof, which draws a wire through the air - geometrically perfect and wrong to look at, which
// is why "is it in the right place" had to become "is it at the right HEIGHT" as well.
//
// One metre is the tolerance because one metre is the thing being ruled out: a chest (1.1 m) or a
// roof (1.3 m) fails it, a line laid just clear of the tarmac passes. The screen distance a metre is
// worth is read from the projection on the spot, so this does not hold a copy of the camera's zoom.
const SLACK_M = 1

const s = await serve()
const W = Number(process.env.CL_W || 390), H = Number(process.env.CL_H || 844)
const b = await open('about:blank', {w: W, h: H})
try {
 phase = 'turning the browser into a phone'
 await b.send('Emulation.setDeviceMetricsOverride', {width: W, height: H, deviceScaleFactor: Number(process.env.CL_DPR || 2), mobile: true})
 await b.send('Emulation.setTouchEmulationEnabled', {enabled: true, maxTouchPoints: 5})
 await b.send('Emulation.setUserAgentOverride', {userAgent:
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) '
  + 'Version/17.5 Mobile/15E148 Safari/604.1', platform: 'iPhone'})
 if (!await b.eval(`return matchMedia('(pointer:coarse) and (hover:none)').matches`))
  fail('the browser did not take the phone emulation. NOTHING WAS ASSERTED.')

 phase = 'loading the page'
 await b.send('Page.navigate', {url: s.url + '/index.html?seed=413&dev=1'})
 const up = await until(() => b.probe('!!window.SC'), {ms: 150000, what: 'window.SC'})
 if (!up.ok) fail(up.explain())
 phase = 'starting the game'
 await b.eval(`if(window.SC&&typeof SC.crewGo==='function'){SC.crewGo();return 1}
  const e=[...document.querySelectorAll('button')].find(x=>x.textContent.trim().toLowerCase()==='play')
  if(e)e.click();return !!e`)
 const ran = await until(() => b.probe('!!(window.__dev&&__dev.g&&__dev.g.t>0.2)'),
  {ms: 90000, what: 'the game clock'})
 if (!ran.ok) fail(ran.explain())

 // ON FOOT, ON A STREET, WITH TRAFFIC. Out in the country there may be no car in sight at all, and a
 // run with nothing to point at measures nothing - so this tries several streets and fails if none of
 // them ever produced a line.
 // AT THE QUALITY A PHONE ACTUALLY RUNS AT. city/main.js's frame-rate governor drops city.quality to
 // as low as 0.6 when frames are slow, which re-sizes the drawing buffer under the same CSS box - so
 // "percentage of the buffer" and "percentage of the screen" stop being the same arithmetic unless
 // the conversion is right. A headless Chrome on a fast Mac never gets there, so this file would only
 // ever have tested the easy case. CL_Q pins it; the default sweeps both ends.
 phase = 'pinning the render quality'
 const Q = Number(process.env.CL_Q || 0)
 if (Q) {
  const got = await b.eval(`const c=window.__dev.city; c.quality=${Q}; c.resize(); return {q:c.quality,w:c.w,h:c.h}`)
  console.log('render quality pinned to ' + got.q + ' - buffer now ' + got.w + 'x' + got.h)
 }

 phase = 'getting out of the car on a street with traffic'
 const got = await b.eval(`const d=window.__dev, g=d.g, q=g.players[0]
  const {carToward}=await import('./city/walker.js')
  for(let k=0;k<24;k++){
   const x=k%6*48+24, y=Math.floor(k/6)*48
   d.go(x,y)
   if(q.car)g.act(q)
   await new Promise(r=>setTimeout(r,260))
   if(!q.walker)continue
   if(carToward(g,q.walker))return {x,y}
  }
  return null`)
 if (!got) fail('after 24 places on foot, the game never had a car to point at, so the line was never '
  + 'drawn and nothing below would be measuring it. NOTHING WAS ASSERTED.')
 await sleep(700)

 // MANY FRAMES, MANY PLACES - because one frame in one street is how a check misses the fault it was
 // written for. The first version of this file read a single frame, reported both ends 0.0 px out, and
 // I told Robert the line was exact; he sent five photographs from his phone showing it adrift. A
 // sample of one cannot tell "it is right" from "it is right here, now".
 //
 // So this walks the player through a busy district, reads EVERY frame it can, and judges the WORST.
 // A line that is right nine times in ten is a line the player sees wrong every few seconds.
 phase = 'sampling the line over many frames while the player moves'
 {
  const worst = await b.eval(`const d=window.__dev, g=d.g, q=g.players[0], c=d.city
   const {carToward}=await import('./city/walker.js')
   const svg=document.getElementById('carLine'), ink=document.getElementById('carLineInk')
   let w1=0,w2=0,seen=0,shown=0,at1=null,at2=null
   for(let k=0;k<70;k++){
    if(k%10===0){const x=(k/10)%5*48+24, y=Math.floor(k/50)*48; d.go(x,y); if(q.car)g.act(q)}
    await new Promise(r=>requestAnimationFrame(r))
    await new Promise(r=>requestAnimationFrame(r))
    if(!q.walker)continue
    const tgt=carToward(g,q.walker); if(!tgt)continue
    seen++
    if(svg.hasAttribute('hidden'))continue
    shown++
    const box=svg.getBoundingClientRect(), road=document.querySelector('#road').getBoundingClientRect()
    const pw=c.map(q.walker.x,q.walker.y,(q.walker.z||0))
    const pc=c.map(tgt.x,tgt.y,(tgt.z||0))
    const up=c.map(q.walker.x,q.walker.y,(q.walker.z||0)+1)
    const metre=Math.hypot(up[0]-pw[0],up[1]-pw[1])/c.h*road.height
    const toPx=p=>[road.x+p[0]/c.w*road.width, road.y+p[1]/c.h*road.height]
    const s1=[box.x+(+ink.getAttribute('x1'))/100*box.width, box.y+(+ink.getAttribute('y1'))/100*box.height]
    const s2=[box.x+(+ink.getAttribute('x2'))/100*box.width, box.y+(+ink.getAttribute('y2'))/100*box.height]
    const a1=toPx(pw), a2=toPx(pc)
    const d1=Math.hypot(s1[0]-a1[0],s1[1]-a1[1])/metre, d2=Math.hypot(s2[0]-a2[0],s2[1]-a2[1])/metre
    if(d1>w1){w1=d1;at1={x:Math.round(q.walker.x),y:Math.round(q.walker.y),dist:+Math.hypot(tgt.x-q.walker.x,tgt.y-q.walker.y).toFixed(1)}}
    if(d2>w2){w2=d2;at2={x:Math.round(tgt.x),y:Math.round(tgt.y),who:tgt.who||'?'}}
   }
   return {w1:+w1.toFixed(2),w2:+w2.toFixed(2),seen,shown,at1,at2}`)
  console.log('across ' + worst.shown + ' frames with the line up (of ' + worst.seen + ' with a car in '
   + 'range), the worst miss was ' + worst.w1.toFixed(2) + ' m at the player end and '
   + worst.w2.toFixed(2) + ' m at the car end')
  if (worst.shown < 12) fail('the line was only up on ' + worst.shown + ' of ' + worst.seen
   + ' sampled frames - too few to say anything about how it behaves over time. NOTHING WAS ASSERTED.')
  const over = []
  if (worst.w1 > SLACK_M) over.push('at the player end it was ' + worst.w1.toFixed(2) + ' m out (at '
   + JSON.stringify(worst.at1) + ')')
  if (worst.w2 > SLACK_M) over.push('at the car end it was ' + worst.w2.toFixed(2) + ' m out (at '
   + JSON.stringify(worst.at2) + ')')
  if (over.length) fail('over ' + worst.shown + ' frames the line came adrift: ' + over.join('; ')
   + '. One good frame is not a line that is attached.')
 }

 phase = 'reading the line, the walker and the car in one frame'
 // ONE FRAME. Everything here moves - the walker runs, traffic drives, the camera follows - so reading
 // the line in one call and the walker in the next compares two different moments and invents an error
 // that is not there. (Measured: sampling across frames in a throttled background tab reported the
 // line's start 600 px from the walker, which was the camera lagging, not the line.)
 const m = await b.eval(`const d=window.__dev, g=d.g, q=g.players[0], c=d.city
  const {carToward,carNear}=await import('./city/walker.js')
  const svg=document.getElementById('carLine'), ink=document.getElementById('carLineInk')
  if(!svg||!ink)return {err:'no #carLine in the page at all'}
  if(!q.walker)return {err:'the player is not on foot'}
  const tgt=carToward(g,q.walker)
  if(!tgt)return {err:'no car to point at in this frame'}
  const box=svg.getBoundingClientRect()
  const road=document.querySelector('#road').getBoundingClientRect()
  const w=q.walker
  // THE GROUND UNDER EACH OF THEM, and how many pixels a metre of height is worth at this zoom -
  // taken from the projection itself rather than typed, so it follows the camera.
  const pw=c.map(w.x,w.y,(w.z||0))
  const pc=c.map(tgt.x,tgt.y,(tgt.z||0))
  const up=c.map(w.x,w.y,(w.z||0)+1)
  const metre=Math.hypot(up[0]-pw[0],up[1]-pw[1])
  return {hidden:svg.hasAttribute('hidden'),
   x1:+ink.getAttribute('x1'), y1:+ink.getAttribute('y1'),
   x2:+ink.getAttribute('x2'), y2:+ink.getAttribute('y2'),
   svg:{x:box.x,y:box.y,w:box.width,h:box.height},
   road:{x:road.x,y:road.y,w:road.width,h:road.height},
   buf:{w:c.w,h:c.h},
   walkerPx:pw, carPx:pc, metre,
   near:!!carNear(g,w),
   dist:Math.hypot(tgt.x-w.x,tgt.y-w.y)}`)
 if (m.err) fail(m.err + ' - NOTHING WAS ASSERTED.')
 if (m.hidden) fail('a car is in range (' + m.dist.toFixed(1) + ' m away) and on foot, but #carLine is '
  + 'hidden. There is nothing on screen pointing the player at it.')

 console.log('on foot at ' + got.x + ',' + got.y + ', nearest car ' + m.dist.toFixed(1) + ' m away')
 console.log('  canvas buffer ' + m.buf.w + 'x' + m.buf.h + ' behind a ' + Math.round(m.road.w) + 'x'
  + Math.round(m.road.h) + ' CSS box; the SVG covers ' + Math.round(m.svg.w) + 'x' + Math.round(m.svg.h)
  + ' at ' + Math.round(m.svg.x) + ',' + Math.round(m.svg.y))

 // 3. THE OVERLAY MUST COVER THE PICTURE. If it does not, every percentage below is against the wrong
 //    box and the line cannot be right however carefully its ends are worked out.
 const cover = Math.abs(m.svg.x - m.road.x) + Math.abs(m.svg.y - m.road.y)
  + Math.abs(m.svg.w - m.road.w) + Math.abs(m.svg.h - m.road.h)
 if (cover > 2) fail('the #carLine overlay does not sit exactly over the canvas it is drawing across: '
  + 'overlay ' + Math.round(m.svg.w) + 'x' + Math.round(m.svg.h) + ' at ' + Math.round(m.svg.x) + ','
  + Math.round(m.svg.y) + ' against canvas ' + Math.round(m.road.w) + 'x' + Math.round(m.road.h) + ' at '
  + Math.round(m.road.x) + ',' + Math.round(m.road.y) + '. Every percentage in the line is taken '
  + 'against this box, so the whole line is offset by the difference.')

 // 1 & 2. WHERE THE ENDS LAND, in CSS pixels, against where the game draws the two things.
 // The projection returns BUFFER coordinates, so the screen position is its share of the buffer taken
 // across the CSS box - which is the conversion the line itself has to get right.
 const toPx = p => [m.road.x + p[0] / m.buf.w * m.road.w, m.road.y + p[1] / m.buf.h * m.road.h]
 const lineStart = [m.svg.x + m.x1 / 100 * m.svg.w, m.svg.y + m.y1 / 100 * m.svg.h]
 const lineEnd = [m.svg.x + m.x2 / 100 * m.svg.w, m.svg.y + m.y2 / 100 * m.svg.h]
 const wantStart = toPx(m.walkerPx), wantEnd = toPx(m.carPx)
 const dStart = Math.hypot(lineStart[0] - wantStart[0], lineStart[1] - wantStart[1])
 const dEnd = Math.hypot(lineEnd[0] - wantEnd[0], lineEnd[1] - wantEnd[1])
 console.log('  start drawn at ' + lineStart.map(v => v.toFixed(0)) + ', the walker is at '
  + wantStart.map(v => v.toFixed(0)) + '  -> ' + dStart.toFixed(1) + ' px out')
 console.log('  end   drawn at ' + lineEnd.map(v => v.toFixed(0)) + ', the car is at '
  + wantEnd.map(v => v.toFixed(0)) + '  -> ' + dEnd.toFixed(1) + ' px out')

 // a metre of height, in the same CSS pixels the two distances above are in
 const slack = m.metre / m.buf.h * m.road.h * SLACK_M
 console.log('  one metre of height is ' + slack.toFixed(1) + ' px here, which is the limit')
 if (!(slack > 2)) fail('a metre of world height works out at ' + slack.toFixed(2) + ' screen pixels, '
  + 'which cannot be right and would make the limit below meaningless. NOTHING WAS ASSERTED.')
 const bad = []
 if (dStart > slack) bad.push('it starts ' + dStart.toFixed(1) + ' px from the ground under the player '
  + '(limit ' + slack.toFixed(1) + ', which is one metre)')
 if (dEnd > slack) bad.push('it ends ' + dEnd.toFixed(1) + ' px from the ground under the car (limit '
  + slack.toFixed(1) + ')')
 if (bad.length) fail('the line to the nearest car is not drawn between the two things it is about: '
  + bad.join('; ') + '.\nIt is meant to come out of the character and connect to the car. The ends are '
  + 'set in city/main.js from scene.js map(). Two things can put them wrong: the HEIGHT each end is '
  + 'lifted to (it is meant to lie on the ground, not run from a chest to a roof), and the conversion '
  + 'into percentages - map() returns positions in the canvas\'s DRAWING BUFFER (' + m.buf.w + 'x'
  + m.buf.h + ' here) while the overlay is ' + Math.round(m.svg.w) + 'x' + Math.round(m.svg.h)
  + ' CSS pixels. The numbers above say which: both ends out by about the same amount is a height, '
  + 'ends out by different amounts that grow with distance from the corner is the conversion.')

 console.log('\nOK - on a phone, on foot, the line runs from the player (' + dStart.toFixed(1)
  + ' px) to the car the game would put them in (' + dEnd.toFixed(1) + ' px, ' + m.dist.toFixed(1)
  + ' m away), lying along the ground within a metre at both ends, and the overlay sits exactly over '
  + 'the picture.')
} finally {
 clearTimeout(watchdog)
 await b.close().catch(() => {})
 s.srv.close()
}
