#!/usr/bin/env node
// DOES THE GAME GROW WITHOUT BOUND WHILE YOU PLAY IT?
//
// Robert, on the published site: "it keeps reloading the page randomly why is this".
//
// Nothing in this repository reloads the page. There is no location.reload(), no meta refresh, no
// service worker, no manifest - grepped. So the page is not reloading itself: it is being KILLED AND
// RESTARTED, and on a phone that means the browser reclaimed it. Safari and Chrome on a phone discard
// a tab that costs too much and re-run it from scratch when you look at it again, which from the
// player's side is indistinguishable from a random reload.
//
// That is a hypothesis, and the difference between a hypothesis and a diagnosis is a measurement. So
// this drives the world for a long time and watches what the page is holding.
//
// WHAT IT TRUSTS AND WHAT IT DOES NOT. PERFORMANCE.md is explicit that JS heap on this machine varies
// by 45-59% between repeats of the same scenario, so a heap figure is reported here and NEVER asserted
// on. What is asserted is three.js's own renderer.info: geometries, textures and programs are EXACT
// INTEGER COUNTS of live GPU resources, not samples. They do not vary with machine load, they do not
// need a quiet Mac, and an upward trend in them is a leak with no interpretation required.
//
// WHY A TREND AND NOT A CEILING. A streaming world is supposed to hold a lot - chunk meshes, ground
// textures, the horizon. A big number is not a fault. A number that keeps climbing while the player
// goes back and forth over ground they have already seen IS one, because the second visit should be
// re-using or re-creating, never accumulating. So the route below goes OUT AND BACK, twice, and the
// judgement is made on the last lap against the first.
import {open, serve, until, sleep} from './cdp.mjs'

const fail = m => { console.error('FAIL: ' + m); process.exit(1) }
let phase = 'starting'
const MINUTES = Number(process.env.SOAK_MIN || 4)
const watchdog = setTimeout(() => fail('timed out in: ' + phase + ' - NOTHING WAS ASSERTED'),
 (MINUTES + 6) * 60000)

// OUT AND BACK, TWICE, over ground the world has already streamed once. Far enough apart that every
// chunk is evicted and rebuilt between visits (the world keeps 3 chunks each way; these are 30+ apart).
const LEG = 1440          // metres, 30 chunks
const ROUTE = []
for (let lap = 0; lap < 4; lap++)
 for (let k = 0; k <= 6; k++) ROUTE.push(lap % 2 ? [LEG * (6 - k), LEG * ((6 - k) % 3)] : [LEG * k, LEG * (k % 3)])

const s = await serve()
const b = await open('about:blank', {w: 390, h: 844})
try {
 phase = 'turning the browser into a phone'
 await b.send('Emulation.setDeviceMetricsOverride', {width: 390, height: 844, deviceScaleFactor: 2, mobile: true})
 await b.send('Emulation.setTouchEmulationEnabled', {enabled: true, maxTouchPoints: 5})
 if (!await b.eval(`return matchMedia('(pointer:coarse)').matches`))
  fail('the browser did not take the phone emulation, so this would be measuring a desktop page. '
   + 'NOTHING WAS ASSERTED.')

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

 // THE INSTRUMENT MUST EXIST BEFORE ANYTHING IS BELIEVED ABOUT IT.
 phase = 'finding the renderer'
 // `gl` is the three.js WebGLRenderer (city/third.js line 288: `this.gl=new T.WebGLRenderer(...)`).
 // Named from the code, not guessed - a probe that reads an undefined property returns null, and a
 // file that treats null as "nothing to report" passes for ever.
 const probe = `const d=window.__dev, t=d&&d.third, r=t&&t.gl
  if(!r||!r.info)return null
  const m=r.info.memory, p=r.info.render
  return {geometries:m.geometries, textures:m.textures, programs:(r.info.programs||[]).length,
   calls:p.calls, triangles:p.triangles,
   heapMB: performance.memory? +(performance.memory.usedJSHeapSize/1048576).toFixed(1) : -1,
   chunks: d.g&&d.g.world&&d.g.world.chunks? d.g.world.chunks.size : -1,
   gridCells: d.g&&d.g.world&&d.g.world.grid? d.g.world.grid.size : -1,
   cars: d.g&&d.g.cars? d.g.cars.length : -1}`
 const first = await b.eval(probe)
 if (!first) fail('could not reach the three.js renderer through __dev.third, so there is nothing to '
  + 'count. Every number below would be undefined and this file would pass by measuring nothing. '
  + 'NOTHING WAS ASSERTED.')
 if (!(first.geometries > 0))
  fail('the renderer reports ' + first.geometries + ' live geometries, which cannot be right for a '
   + 'game that is drawing. The instrument is not reading anything. NOTHING WAS ASSERTED.')
 console.log('renderer found: ' + first.geometries + ' geometries, ' + first.textures + ' textures, '
  + first.chunks + ' chunks live')

 phase = 'driving the world, out and back, twice'
 const samples = []
 const t0 = Date.now()
 let n = 0
 while (Date.now() - t0 < MINUTES * 60000) {
  const [x, y] = ROUTE[n % ROUTE.length]; n++
  await b.eval(`window.__dev.go(${x},${y});return 1`).catch(() => {})
  await sleep(2500)                       // let it stream, build and draw where it landed
  const v = await b.eval(probe)
  if (!v) continue
  v.lap = Math.floor((n - 1) / 7)
  v.at = x + ',' + y
  v.s = +((Date.now() - t0) / 1000).toFixed(0)
  samples.push(v)
  console.log('  ' + String(v.s).padStart(4) + 's  lap ' + v.lap + '  at ' + v.at.padEnd(12)
   + 'geom ' + String(v.geometries).padStart(6) + '  tex ' + String(v.textures).padStart(4)
   + '  prog ' + String(v.programs).padStart(3) + '  chunks ' + String(v.chunks).padStart(3)
   + '  grid ' + String(v.gridCells).padStart(6) + '  heap ' + v.heapMB + ' MB')
 }
 if (samples.length < 14)
  fail('only ' + samples.length + ' samples in ' + MINUTES + ' minutes - not enough to see a trend. '
   + 'NOTHING WAS ASSERTED.')

 // THE JUDGEMENT: the last lap against the first, over ground already visited once.
 // THE FIRST LAP IS THE CACHES FILLING, NOT A LEAK, and judging against it is wrong in the worst
 // direction: it reports a fault that is not there. The page starts with 15 live textures and ends lap
 // 0 with 146 as it meets each district for the first time and paints its ground tile; from lap 1 on it
 // sits at 173-187 and never moves. Measured against lap 0 that reads "+101%, a leak"; measured against
 // lap 1 it reads "+3%, a cache". This file got that wrong on its first real run and said so here
 // rather than quietly widening the limit, which would have hidden a real leak later.
 //
 // So lap 0 is DISCARDED and the judgement is the last lap against the SECOND - both warm, both over
 // ground already streamed and thrown away. That is the comparison the out-and-back route was for.
 const laps = [...new Set(samples.map(v => v.lap))]
 if (laps.length < 3) fail('only ' + laps.length + ' lap(s) completed, and the first is discarded as '
  + 'warm-up - there is nothing to compare. Give it more minutes. NOTHING WAS ASSERTED.')
 const byLap = k => samples.filter(v => v.lap === k)
 const med = a => { const q = a.slice().sort((x, y) => x - y); return q[q.length >> 1] }
 const firstLap = byLap(laps[1]), lastLap = byLap(laps[laps.length - 1])
 console.log('  (lap ' + laps[0] + ' discarded as warm-up; judging lap ' + laps[laps.length - 1]
  + ' against lap ' + laps[1] + ', both warm)')
 console.log('')
 const rows = []
 for (const k of ['geometries', 'textures', 'programs', 'chunks', 'gridCells', 'heapMB']) {
  const a = med(firstLap.map(v => v[k])), z = med(lastLap.map(v => v[k]))
  const pc = a > 0 ? (z - a) / a * 100 : 0
  rows.push({k, a, z, pc})
  console.log('  ' + k.padEnd(10) + ' lap ' + String(laps[1]).padEnd(3) + String(a).padStart(8) + '   last lap '
   + String(z).padStart(8) + '   ' + (pc >= 0 ? '+' : '') + pc.toFixed(1) + '%')
 }
 console.log('\n  (heap is REPORTED, never asserted: PERFORMANCE.md measured it varying 45-59% between '
  + 'repeats of one scenario on this machine. The GPU counts are exact integers and are the judgement.)')

 const GROW = 25            // per cent a GPU resource count may rise over ground already driven
 const bad = rows.filter(r => ['geometries', 'textures', 'programs'].includes(r.k) && r.pc > GROW)
 if (bad.length) fail('the page is holding more GPU resources on the last lap than the first, over '
  + 'ground it has already streamed and thrown away once:\n  '
  + bad.map(r => r.k + ' ' + r.a + ' -> ' + r.z + ' (+' + r.pc.toFixed(1) + '%, limit +' + GROW + '%)').join('\n  ')
  + '\n\nThat is the shape of a leak, and a leak is what gets a tab discarded and silently reloaded on '
  + 'a phone. Find what is created per chunk and never disposed: city/third.js is where chunk meshes, '
  + 'ground textures and their materials are made and released.')

 console.log('\nOK - over ' + MINUTES + ' minutes and ' + samples.length + ' samples across '
  + laps.length + ' laps of the same ground, live GPU resources did not grow more than ' + GROW + '%.')
} finally {
 clearTimeout(watchdog)
 await b.close().catch(() => {})
 s.srv.close()
}
