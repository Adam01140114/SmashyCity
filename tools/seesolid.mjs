// A CAR NEVER GOES SEE-THROUGH, AND NOR DOES THE STREET.
//
// Robert: "add a new rule where cars never go transparent. same with most city models. also
// buildings only go transparent if they are above a certain height. use your best judgment, but
// always add these sorta things into the variable tools as like a slider or smthn so i can adjust
// it accordingly."
//
// Nothing ever decided that a car should fade. The cutaway fades a whole ITEM once it has been found
// standing between you and the camera - but the fade itself is per-fragment and geometric: anything
// at all whose pixels fall inside a faded item's box is dithered with it. A car parked against a
// building, a hydrant, a bin, a bench, a post box - all of them stood in the wrong box and vanished
// along with the wall behind them. The lower edge of that box was `uFocus.y - .6`, SIX CENTIMETRES
// BELOW THE CAR'S OWN REFERENCE HEIGHT, so a 1.48 m parked car was almost entirely inside it.
//
// This asks in PIXELS, because that is the only place the answer exists: the dither is a `discard`
// in the fragment shader, so no amount of reading the scene graph can tell you whether a car came
// out solid. It drives the real game, finds a frame where the cutaway is actually engaged (a clean
// picture of a cutaway that never fired proves nothing, so it fails loudly if it cannot), hides
// everything except the thing under test, and counts the 2x2 blocks that carry the dither's
// signature - three pixels equal and the fourth not.
//
// THE SLIDER IS ITS OWN MUTATION. `TUNE.seeThroughFloor` is the number this fix is made of, so the
// check turns it back to where it was (-0.6 m, below the car) and requires the fault to come back.
// A floor that can be moved without changing the picture is a slider wired to nothing, and a check
// that cannot produce the old behaviour on demand is a check that would pass on a stub.
import assert from 'node:assert/strict'
import {open, serve, sleep} from './cdp.mjs'

const {srv, url} = await serve()
const b = await open(url + '/index.html?seed=413&dev=1&nocloud=1&cb=' + Date.now())
const done = async code => { await b.close(); srv.close(); if (code) process.exit(code) }

// Downtown, where the towers are. Several, because which one has a building between the car and the
// camera depends on the block, and a sweep of one spot that happens to be in the open would report
// "the cutaway never engaged" about a game that is working.
const SPOTS = [[-816,-432],[-768,-480],[-864,-384],[-720,-432],[-816,-528],[-912,-432],[-768,-336]]

// HOW MUCH OF THE STREET SURVIVED, in lit pixels.
//
// The first two versions of this counted the dither's own 2x2 signature - three pixels equal and the
// fourth not - and both were worthless, for the same reason twice: that pattern is also what every
// COLOUR EDGE in a low-poly scene looks like, so with the buildings and cars alone on screen it read
// 96,000 blocks of silhouette and a few hundred of actual dither. The signal was 0.2% of the number
// being reported, which is a green light with nothing behind it.
//
// So count what the fade actually does instead: it `discard`s fragments, so a thing that faded has
// FEWER LIT PIXELS. No pattern recognition, nothing to confuse with an edge, and it measures the
// quantity the player is complaining about - how much of the street is still there.
const COUNT = `(img)=>{
 const d=img.data
 // NOT ALPHA. The GL canvas clears opaque, so every pixel in it has alpha 255 and a count of "lit"
 // pixels came back as the whole frame, identical at both settings - a measurement of nothing,
 // reported as a pass until the assertion happened to be the right way round. Count pixels that
 // differ from the CLEARED BACKGROUND instead, sampled from a corner of this very frame, with
 // everything but the item meshes hidden so the background really is background.
 const br=d[0],bg=d[1],bb=d[2]
 let drawn=0
 for(let i=0;i<d.length;i+=4){
  if(Math.abs(d[i]-br)>10||Math.abs(d[i+1]-bg)>10||Math.abs(d[i+2]-bb)>10)drawn++
 }
 return {lit:drawn,bg:[br,bg,bb]}
}`
try {
 assert(await b.eval('!!window.__dev&&!!window.SC'), 'the game did not load')
 await b.eval("document.getElementById('crewGo').click()")
 await sleep(2600)
 await b.eval("window.__dev.tune=await import('./city/tune.js');return 1")

 // The renderer has to be drawing one dither pixel per image pixel, or the governor's smaller
 // picture smears the 2x2 pattern into something no counter can find. Same guard throughground.mjs
 // keeps, and for the same reason.
 // PIN THE RESOLUTION FIRST. The governor drops the picture to 0.9 on a loaded machine, and a 2x2
 // dither resampled into a smaller buffer is not a 2x2 dither any more. tools/throughground.mjs
 // does the same before it counts, for the same reason. The guard below stays anyway: pinning can
 // fail, and a count off a resampled frame must not be reported as a result.
 await b.eval(`const d=window.__dev;d.city.quality=1;if(d.city.resize)d.city.resize();return 1`)
 for(let i=0;i<6;i++)await sleep(120)
 const sharp = await b.eval(`
  const c=document.querySelector('canvas#gl')||document.querySelector('canvas')
  return {w:c.width,h:c.height,cw:Math.round(c.getBoundingClientRect().width),q:__dev.city&&__dev.city.quality}
 `)
 assert(Math.abs(sharp.w - sharp.cw) <= 2,
  'the renderer is drawing ' + sharp.w + ' px into a ' + sharp.cw + ' px canvas (quality ' + sharp.q
  + '), so the 2x2 dither is being resampled and no count off this frame means anything')

 // Find a frame where the cutaway is actually on, and photograph the STREET ALONE - every car, bin,
 // bench, hydrant and post in the near chunks, with the buildings and the ground hidden. Anything
 // dithered in that picture is something that faded without ever being what hid the car.
 const probe = async floor => b.eval(`
  const {g,third,city}=__dev
  city.quality=1;if(city.resize)city.resize()
  __dev.tune.setTune('seeThroughFloor',${floor})
  const q=g.players[0]
  for(const [x,y] of ${JSON.stringify(SPOTS)}){
   __dev.go(x,y)
   for(let n=0;n<10;n++)await new Promise(r=>requestAnimationFrame(r))
   if(!(third.cut&&third.cut.uOccN&&third.cut.uOccN.value>0))continue
   // THE CUTAWAY IS ENGAGED HERE. Now photograph ONLY the things the cut can eat: the chunk item
   // meshes. They are the ones built with third.itemMat - buildings, trees, benches, bins, hydrants,
   // posts and parked cars, all in one mesh per chunk - and the material itself is the selector, so
   // nothing has to be tagged and nothing can fall out of step with a list.
   //
   // Measuring the whole frame instead was the first version of this check and it was worthless: the
   // sky, the road paint and the ground throw tens of thousands of three-of-four coincidences, and
   // the band being tested is a metre and a half of a city block. The signal was 0.5% of the number.
   const hid=[]
   third.scene.traverse(o=>{
    if(o.isMesh&&o.visible&&o.material!==third.itemMat){hid.push(o);o.visible=false}
   })
   for(let n=0;n<3;n++)await new Promise(r=>requestAnimationFrame(r))
   const gl=third.gl.getContext?third.gl.getContext():third.gl.domElement.getContext('webgl2')
   const cv=third.gl.domElement
   const tmp=document.createElement('canvas');tmp.width=cv.width;tmp.height=cv.height
   const cx=tmp.getContext('2d');cx.drawImage(cv,0,0)
   const img=cx.getImageData(0,0,tmp.width,tmp.height)
   const r=(${COUNT})(img)
   for(const o of hid)o.visible=true
   return {ok:true,at:[x,y],occ:third.cut.uOccN.value,lit:r.lit,
    floor:__dev.tune.TUNE.seeThroughFloor}
  }
  return {ok:false,why:'the cutaway never engaged at any of the '+${SPOTS.length}+' Downtown spots - '+
   'nothing stood between the car and the camera, so this frame proves nothing either way'}
 `, {timeoutMs: 180000})

 // 1. as shipped: the floor is above the car
 const now = await probe(1.6)
 assert(now.ok, now.why)
 assert(now.occ > 0, 'the cutaway reported itself off after saying it was on')

 // 2. the floor put back where it was, below the car: the dither must reach further
 const old = await probe(-0.6)
 assert(old.ok, old.why)
 await b.eval("__dev.tune.resetTune()")

 assert(now.lit > old.lit,
  'moving the see-through floor from 0.6 m BELOW your car up to 1.6 m above it did not leave any more '
  + 'of the street on screen (' + now.lit + ' pixels of street either way at ' + JSON.stringify(now.at) + '). '
  + 'Either the slider is wired to a uniform no shader reads, or nothing in this frame was being faded '
  + 'in that band - move the test somewhere a car is parked against a building.')

 const kept = now.lit - old.lit
 console.log('see solid: at ' + JSON.stringify(now.at) + ' with ' + now.occ + ' occluder(s) engaged and '
  + 'only the things the cut can eat on screen, the floor at +1.6 m keeps ' + now.lit + ' pixels of street '
  + 'against ' + old.lit + ' at the old -0.6 m: ' + kept + ' pixels (' + (kept / old.lit * 100).toFixed(2)
  + '%) of the street that used to be dithered away now stays solid. That band is everything from 0.6 m '
  + 'below your car to 1.6 m above it - which is where the cars, bins, benches, hydrants and posts are.')
 await done(0)
} catch (e) {
 console.error(e && e.stack || e)
 await done(1)
}
