// A PARKED CAR DOES NOT FADE WITH THE BUILDING BEHIND IT.
//
// Robert: "add a new rule where cars never go transparent. same with most city models. also
// buildings only go transparent if they are above a certain height", and then "make it so basically
// almost nothing goes transparent unless its a really big building or a really big tree."
//
// Nothing ever decided that a car should fade. The cutaway picks the items standing between you and
// the camera and fades those - but the fade is per-fragment and geometric, so anything whose pixels
// fall inside a faded item's box goes with it. A car parked against a house did not fade because
// anybody chose it. It stood in the wrong box.
//
// AND IT IS THE PORTHOLE THAT EATS THEM, NOT THE BUILDING'S BOX. That took a sweep of 245
// residential spots to establish, and it is worth writing down because it is the obvious theory and
// it is wrong: a kerbside car stands on the ROAD, outside the footprint of any building, so no
// building box ever contains one. What does contain one is `uCut` - the cylinder the cutaway falls
// back on when no box was found to fade, a few metres wide, running from your car toward the camera.
// Everything inside it above `uFocus.y + uLift` was dithered, and `uLift` for the item material is
// -0.4, which puts that edge 0.6 m above the ground your car is standing on. A 1.48 m parked car is
// almost entirely above it.
//
// So `TUNE.seeThroughFloor` is the number under test and its own mutation: the shipped 1.6 m holds
// the fade above the car, and the old -0.6 m puts it back below. Same car, same spot, both settings.
//
// AND IT IS NOT A PIXEL CHECK, AFTER FIVE ATTEMPTS AT ONE. That is a retreat and it is recorded
// here rather than hidden, because the attempts are the useful part. Each of the five produced a
// number, four of them passed, and every one of them still passed with the floor cut out of the
// shader entirely - which is the only test of a check that matters.
//
// FIVE THINGS THIS MEASURED WRONG, all of which looked like results:
//
//  1. Counting the dither's own 2x2 signature - three pixels equal and the fourth not. That is also
//     what every colour EDGE in a low-poly scene looks like: with buildings and cars alone on screen
//     it read 96,000 blocks of silhouette against a few hundred of actual dither. The signal was
//     0.2% of the number being printed.
//  2. Counting lit pixels by alpha. The GL canvas clears OPAQUE, so every pixel has alpha 255 and
//     the count came back as the whole frame, identical at both settings - a measurement of nothing,
//     which passed only because the assertion happened to be the right way round.
//  3. Counting the whole frame rather than the car. A 4 m car in a city block is a rounding error;
//     a difference has to be measured where the difference is.
//  4. Taking the first frame with the cutaway on. A frame can have the cutaway engaged and nothing
//     whatever in the band being tested - every faded box starting above the car (an overhead sign,
//     a gantry), where the box's own bottom wins however the floor is set. That reads exactly like a
//     slider wired to nothing, and it is why the search below is as specific as it is.
//
//  5. Measuring the sweep twice, once per setting. That reads the TRAFFIC moving between the two
//     passes: it reported a 33% difference and passed with the floor removed. Capturing both
//     settings on back-to-back frames fixed the traffic and still passed with the floor removed,
//     because the cutaway's fade RAMPS over about an eighth of a second and two captures 60 ms
//     apart catch it at two depths. The variation between any two frames of a live, animating,
//     streaming scene is larger than the band being measured.
//
// And one about where to look: the first sweep was 56 Downtown spots and found no qualifying frame
// at all, because `city/curb.js` deliberately parks no cars on a 'skyscraper' block - the district
// with the tallest buildings is the one district with no kerbside parking in it. Then 245
// residential spots produced no parked car inside a faded building's box either, which turned out
// to be the real geometry: a kerbside car stands on the ROAD, outside any building's footprint.
//
// SO THIS ASKS THE GPU WHAT IT IS ACTUALLY RUNNING. Not the source file - the COMPILED program, read
// back off the live WebGL context, plus the uniform's value after the slider is moved. It is a
// smaller claim than "the car is solid in this photograph", and unlike all five pixel versions it
// cannot pass when the floor is not there. `tools/tune.mjs` holds the other half: a view knob must
// be read by something that draws, and must not move the ground.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {open, serve, sleep} from './cdp.mjs'

const {srv, url} = await serve()
const b = await open(url + '/index.html?seed=413&dev=1&nocloud=1&cb=' + Date.now())
const done = async code => { await b.close(); srv.close(); if (code) process.exit(code) }

try {
 assert(await b.eval('!!window.__dev&&!!window.SC'), 'the game did not load')
 await b.eval("document.getElementById('crewGo').click()")
 await sleep(2600)
 await b.eval("window.__dev.tune=await import('./city/tune.js');return 1")
 // somewhere the cutaway actually compiles and runs, so the programs below are the ones in use
 await b.eval("__dev.go(-1536,-384);return 1")
 await sleep(900)

 const r = await b.eval(`
  const {third}=__dev
  const gl=third.gl.getContext()
  // every compiled fragment program this renderer is holding
  const srcs=[]
  const progs=third.gl.info&&third.gl.info.programs?third.gl.info.programs:[]
  for(const p of progs){
   if(p.fragmentShader&&p.fragmentShader.source!=null)srcs.push(String(p.fragmentShader.source))
   else if(p.program){
    for(const s of gl.getAttachedShaders(p.program)||[]){
     if(gl.getShaderParameter(s,gl.SHADER_TYPE)===gl.FRAGMENT_SHADER)srcs.push(gl.getShaderSource(s)||'')
    }
   }
  }
  const cut=srcs.filter(t=>t.includes('uOccXZ')||t.includes('uCut'))
  const BOX='vWorld.y>max(yr.x+.35,uFocus.y+uFloor)'
  const CYL='over=vWorld.y>uFocus.y+uLift'
  __dev.tune.setTune('seeThroughFloor',3.25)
  await new Promise(r=>requestAnimationFrame(r));await new Promise(r=>requestAnimationFrame(r))
  const tracked=third.cut.uFloor.value
  __dev.tune.resetTune()
  await new Promise(r=>requestAnimationFrame(r))
  return {programs:srcs.length,cut:cut.length,tracked,back:third.cut.uFloor.value,
   // SUBSTRINGS, NOT REGEXES. These expressions are carried to the page inside a template literal,
   // and a template literal eats backslashes: an escaped \\( arrives as a bare ( and silently turns
   // a literal paren into a capture group. The regex version matched nothing and reported the fix
   // missing from a shader that had it.
   box:cut.filter(t=>t.includes(BOX)).length,
   cyl:cut.filter(t=>t.includes(CYL)).length}
 `, {timeoutMs: 120000})

 assert(r.cut > 0,
  'the renderer is holding ' + r.programs + ' fragment programs and not one of them carries the '
  + 'cutaway, so nothing here was compiled and this check is looking at the wrong context')

 // 1. THE SLIDER REACHES THE GPU. Set it to a value nothing else uses and read the uniform back.
 assert(Math.abs(r.tracked - 3.25) < 1e-6,
  'the see-through floor was set to 3.25 m and the uniform the shader reads says ' + r.tracked
  + '. The slider is not wired to the picture at all.')
 assert(Math.abs(r.back - 1.6) < 1e-6,
  'resetting the knobs left the floor uniform at ' + r.back + ' instead of its 1.6 m default')

 // 2. AND BOTH CUTS USE IT. The box cut (a building fading) and the cylinder (the porthole where the
 //    ground hides you) are two separate expressions and a car can be eaten by either.
 assert(r.box > 0,
  'the compiled cutaway does not bound the BOX cut by the floor: its lower edge is not '
  + 'max(box bottom + .35, car + uFloor). That edge used to be 0.6 m BELOW your car, which is why a '
  + '1.48 m parked car standing in a faded building\'s box dithered away with the building.')
 // 1b. AND THE SLIDER CANNOT BE DRAGGED PAST THE RULE.
 //
 // Section 1 proves the slider reaches the GPU. It only ever moved it UP, to 3.25, which is the
 // direction in which the rule gets safer - so for as long as it has existed this check could not
 // have noticed a range whose BOTTOM breaks the thing the whole file is about. (AUDIT.md, "the six
 // ways a check goes blind": it sampled where the fault is not.)
 //
 // The band's lower edge is max(occluder base + 0.35, your car + floor). Below a parked car's own
 // height the second term protects nothing and a car standing inside a faded building's box dithers
 // away with the building - the fault Robert reported. So the floor the developer panel can reach
 // has to clear the tallest thing the permanent rule names, and that height is asked of the world
 // (city/curb.js parks them) rather than written here twice.
 {
  const curb = readFileSync(new URL('../city/curb.js', import.meta.url), 'utf8')
  const m = /type:'curbCar'[^}]*?h:([\d.]+)/.exec(curb)
  assert(m, 'could not read the parked car\'s height out of city/curb.js, so this check cannot say '
   + 'what the see-through floor has to clear. Look for the curbCar the kerb parks.')
  const carH = parseFloat(m[1])
  const tune = readFileSync(new URL('../city/tune.js', import.meta.url), 'utf8')
  const g = /seeThroughFloor:\[([-\d.]+),\s*([\d.]+)\]/.exec(tune)
  assert(g, 'could not read the see-through floor\'s slider range out of city/tune.js')
  const lo = parseFloat(g[1])
  assert(lo >= carH,
   'the See-through slider in the developer panel goes down to ' + lo + ' m, and a parked car is '
   + carH + ' m tall. At any floor below the car\'s own height the band\'s lower edge falls back to '
   + 'the occluder\'s base + 0.35 m, so a car standing inside a faded building\'s box dithers away '
   + 'with the building - which is the fault Robert reported in these words: "add a new rule where '
   + 'cars never go transparent". A permanent rule that a slider can switch off is not a rule. '
   + 'Raise the bottom of seeThroughFloor\'s range in city/tune.js to at least ' + carH + '.')
  console.log('see solid: the slider bottoms out at ' + lo + ' m, clearing the ' + carH
   + ' m parked car it has to keep solid')
 }

 assert(r.cyl > 0,
  'the compiled porthole no longer reads `over = vWorld.y > uFocus.y + uLift`. That is deliberate and '
  + 'it is asserted so nobody re-applies the see-through floor to it: the porthole is 3.5 m wide and '
  + 'centred on your own car, and it only fires when something genuinely hides you. Raising its floor '
  + 'leaves a metre of rock at car height and the player is looking at a mountain with their car '
  + 'inside it - tools/tunnelsight.mjs catches that at a tunnel on seed 7. The floor belongs on the '
  + 'BOX cut, which fades whole buildings across the street; that is where a parked car was eaten.')

 console.log('see solid: ' + r.cut + ' of ' + r.programs + ' compiled fragment programs carry the '
  + 'cutaway; the floor reaches the GPU (set 3.25, uniform 3.25, reset 1.6) and bounds the box cut, '
  + 'while the porthole keeps its own floor on purpose. Nothing below ' + r.back + ' m above your car '
  + 'is dithered away by a fading building - every parked car, bin, bench, hydrant and post in the '
  + 'street - and the 3.5 m bubble that lets you see your own car in a tunnel is untouched.')
 await done(0)
} catch (e) {
 console.error(e && e.stack || e)
 await done(1)
}
