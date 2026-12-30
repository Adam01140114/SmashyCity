// Seeing your own car through what is in front of it.
//
// Robert, twice: "the trees dont go fully transparent so i cant see myself or the surrounding cops",
// and before that "we are still having that gltich where the player is using the chase camera and
// they drive into the forrest and the car cannot be seen because the trees are blocking it".
//
// I "fixed" this twice without ever finding it. Both earlier fixes were real and both were useless:
// widening how much of a tree counts as an obstacle, and giving the shader more slots to fade. Neither
// mattered, because of one line in the occluder scan:
//
//     if(r[0]<=r[1]){found.add(k);return true}
//
// The scan RETURNED ON THE FIRST BOX the ray met. So `found` never held more than one thing, however
// many were in the way and however many slots were waiting for them. Drive into a wood: one trunk
// faded and the canopy over you - a dozen more boxes on the same line - stayed solid, which looks
// precisely like the fade not working at all.
//
// The lesson is the one this repo keeps writing down: a measurement would have found it in a minute.
// Reading `uOccN` in the running game shows 1, every time, everywhere, which no amount of widening
// boxes or adding slots was ever going to change.
import assert from 'assert'
import {readFileSync} from 'fs'

const src=readFileSync(new URL('../city/third.js',import.meta.url),'utf8')

// 1. the scan collects every box on the line, not just the first
{
 const scan=src.slice(src.indexOf('const blocked=(px,py,pz)=>{'),src.indexOf('const keep=()=>{'))
 assert(scan,'the occluder scan is gone')
 assert(/found\.add\(k\);any=true/.test(scan),'the scan does not gather the boxes it finds')
 assert(!/found\.add\(k\);return true/.test(scan),'the scan returns on the FIRST box it meets, so only '
  +'ever one thing is faded however many are in the way - this is the bug, twice reported')
 // it must still answer the question it was asked
 assert(/if\(any\)return true/.test(scan),'the scan no longer reports whether anything was in the way')
}

// 2. one number for how many can be faded, read by the scan, the uniforms and the shader alike
{
 const m=src.match(/const OCCLUDERS=(\d+), OCC_FADE=([\d.]+)/)
 assert(m,'there is no single constant for how many occluders fade, so the scan, the uniform arrays '
  +'and the shader can each have their own idea - which is exactly how a SECOND hard-coded 4 survived '
  +'in keep() after the first was fixed')
 const n=+m[1], fade=+m[2]
 assert(n>=6,'only '+n+' things can be faded at once; a wood puts more than that between you and the camera')
 assert(/if\(m>=OCCLUDERS\)break/.test(src),'keep() still has its own limit typed in')
 assert(/Array\.from\(\{length:8\},\(\)=>new T\.Vector4\)/.test(src)||/length:OCCLUDERS/.test(src),
  'the uniform arrays are not sized to match')
 const tests=[...src.matchAll(/uOccN>[\d.]+&&IN_OCC\(uOccXZ\[(\d)\]/g)].map(x=>+x[1])
 assert(tests.length===n,'the shader tests '+tests.length+' slots but '+n+' are filled, so '
  +(n-tests.length)+' of them are set and never looked at')
 // 3. and the fade actually takes the tree away
 assert(fade>.8,'an occluder fades to '+fade+', so '+Math.round((1-fade)*100)+'% of every trunk is '
  +'still drawn - which is a tree you can see perfectly well')
 assert(fade<1,'an occluder vanishes completely at '+fade+', so you cannot tell there is a tree there')
}

// 4. A BOX FADES THE WORLD'S THINGS. IT DOES NOT HOLE THE GROUND.
//
//    This assertion used to say the opposite, and the account of why is worth more than the line.
//    Robert, with a screenshot of a helipad: "Why is the roof of the building not transparent here?"
//    The walls faded and the roof did not, and the diagnosis was that "a roof deck is a span, drawn
//    with the GROUND'S material", so the `uLift<1.` guard skipped it; the remedy was a second arm,
//    `||vWorld.y>uFocus.y+1.`, to let ground-type surfaces above you fade too. It was checked here,
//    by reading this file for that arm.
//
//    THE PREMISE WAS WRONG. `cutaway()` is what compiles this shader with a lift over 1, and it is
//    called in exactly one place in city/third.js - groundOf(), on the terrain mesh - and it was
//    already the only one when that arm was written. A roof deck is an item like any other, drawn
//    with itemMat at lift -0.4, and the FIRST arm had always faded it. So the second arm never
//    reached a roof; the only surface it could reach was the terrain. What it did there is Robert's
//    next report but one, with a Canyon screenshot: "why do we get gltichy terrain like this" - a
//    bridge's arch, measured as an occluder, has a box 17.2 m by 35.7 m by 26.3 m tall, and every
//    scrap of gorge wall and rim inside it from the car's height upward was stippled out.
//
//    A source-shaped assertion about a wrongly-diagnosed fix is how that shipped, so the two halves
//    are pinned separately now: the arithmetic here, and the pixels in tools/throughground.mjs,
//    which photographs the terrain on its own under a canyon bridge and counts the holes in it.
{
 const guard=src.match(/if\(uOccN>\.5&&(.*?)\)\{float bx=/)
 assert(guard,'could not find the guard on the occluder fade')
 assert(/uLift<1\./.test(guard[1]),'the world\u2019s own things no longer fade at all, so a wall '
  +'between you and the camera stays solid - which is the whole feature')
 assert(!/vWorld\.y>uFocus\.y/.test(guard[1]),'ground-type surfaces are holed by an occluder\u2019s '
  +'BOX again. A box is a fine stand-in for the thing that fills it and a terrible one for the '
  +'ground: a bridge arch\u2019s box is 26 m tall and takes a whole hillside with it. The ground has '
  +'its own cut, the bounded cylinder uCut, which hidden() earns by walking the line to the camera. '
  +'tools/throughground.mjs measures this one in pixels.')
 // and the premise the line above rests on: nothing but the terrain is drawn with the lifted material
 const lifted=[...src.matchAll(/this\.cutaway\(/g)].length
 assert(lifted===1,'city/third.js now applies cutaway() - the material whose uLift is over 1 - in '
  +lifted+' places instead of one. Everything it is applied to is treated as GROUND by the guard '
  +'above and will never fade when it stands between you and the camera. If that is a deck or a '
  +'roof, this is the helipad report coming back; give it itemMat instead.')
 assert(/this\.cutaway=mat=>\{mat\.onBeforeCompile=sh=>this\.cutShader\(sh,2\.5\)/.test(src),
  'cutaway() no longer declares the lift this check reasons about')
}

// 5. and nothing BELOW you is holed, whatever the box says. Robert: "theres a gltich where the road
//    can become transparent even though youre driving on it." The band starts at the car, not at the
//    box's base, because the boxes are widened to what a model DRAWS and a crane's is 34.9 m across.
{
 assert(/#define IN_OCC\(q,yr\).*vWorld\.y>max\(yr\.x\+[\d.]+,uFocus\.y-[\d.]+\)/.test(src),
  'IN_OCC no longer starts its band at the car, so every fragment inside a widened footprint - the '
  +'road under you, its kerbs and its markings - is dithered away from the ground up')
}

console.log('see-through: the scan gathers every box on the line to the camera (it used to stop at the '
 +'first), up to '+(src.match(/const OCCLUDERS=(\d+)/)[1])+' are faded, and each fades to '
 +(src.match(/OCC_FADE=([\d.]+)/)[1])+' - a ghost rather than a wall')
