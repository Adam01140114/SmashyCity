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

// 4. a ROOF over your head fades, while the ground under you never does.
//    Robert, with a screenshot of a helipad: "Why is the roof of the building not transparent here?"
//    The walls were fading and the roof was not. The walls are items; a roof deck is a `span`, drawn
//    with the GROUND'S material - and the fade was skipped for that material outright, with a sound
//    reason written beside it: the ground must never be holed under a building. But a roof sixty
//    metres up is not the ground. Measured before touching it: the renderer had already found the
//    deck and already had it inside a faded box (two occluders, box 59.9-60.5, deck at 60.5). It was
//    being asked to fade, and this one guard was refusing.
{
 const guard=src.match(/if\(uOccN>\.5&&\(([^)]*\)?[^)]*)\)\{float bx=/)
 assert(guard,'could not find the guard on the occluder fade')
 assert(/uLift<1\./.test(guard[1]),'the world\u2019s own things no longer fade at all')
 assert(/vWorld\.y>uFocus\.y/.test(guard[1]),'a deck or roof over your head still never fades, which '
  +'is why a building\u2019s walls went see-through while its roof stayed solid')
 // and it must stay keyed to being ABOVE you, or the ground under the car gets holed
 assert(!/uLift<1\.\|\|true/.test(guard[1])&&/uFocus\.y\+[\d.]+/.test(guard[1]),
  'ground-type surfaces fade regardless of where they are, so the road under you will be holed')
}

console.log('see-through: the scan gathers every box on the line to the camera (it used to stop at the '
 +'first), up to '+(src.match(/const OCCLUDERS=(\d+)/)[1])+' are faded, and each fades to '
 +(src.match(/OCC_FADE=([\d.]+)/)[1])+' - a ghost rather than a wall')
