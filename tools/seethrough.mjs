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
// the slider's real default and real range, from the table the developer panel builds itself from
import {TUNE,TUNE_RANGE} from '../city/tune.js'
let band5=''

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

// 5. NOTHING AT OR BELOW YOUR CAR IS HOLED, whatever the box says. Robert: "theres a gltich where
//    the road can become transparent even though youre driving on it." The band starts at the car,
//    not at the box's base, because the boxes are widened to what a model DRAWS and a crane's is
//    34.9 m across: a crane stands ON the road, so a band from its box base up takes the road, its
//    kerbs and its markings with it.
//
//    THIS ASKED FOR THE LITERAL `uFocus.y-.6` AND WAS RED FOR A DAY ON CORRECT CODE. The floor
//    became a developer slider two and a half hours after this line was written - 8d50a37 turned it
//    into `uFocus.y+uFloor`, reading TUNE.seeThroughFloor - and the band was still tied to the car,
//    which is the whole point of the assertion. tools/roofcut.mjs had the same grep and was rewritten
//    the same day (d004d8c); this copy was missed, which is the argument against keeping one
//    assertion in two files. AGENTS.md and tools/spellbound.mjs: a test pinned to the punctuation of
//    an expression fails on every improvement to it, and teaches the next person to stop reading it.
//
//    SO THE EXPRESSION IS DRIVEN, NOT SPELLED. It is lifted out of the shader and evaluated - with
//    the slider's real default and real range read from city/tune.js - and what is asserted is what
//    comes out of it. Any rewrite that keeps the arithmetic keeps passing; one that unties the band
//    from the car goes red whatever it is called.
{
 const m=src.match(/#define IN_OCC\(q,yr\)[^\n]*?vWorld\.y>(.+?)&&vWorld\.y<yr\.y/)
 assert(m,'the cutaway band no longer reads \"vWorld.y > <lower edge> && vWorld.y < yr.y\", so '
  +'nothing here can tell where it starts')
 const expr=m[1]
 // GLSL that is also arithmetic. If a rewrite reaches for something only a GPU has, this says so
 // rather than quietly passing - a check that cannot evaluate its subject has asserted nothing.
 let edge
 try{
  const f=new Function('max','min','abs','clamp','step','uFocus','uFloor','yr','vWorld',
   'return ('+expr+')')
  edge=(boxBase,carY,floor)=>f(Math.max,Math.min,Math.abs,
   (x,a,b)=>Math.min(Math.max(x,a),b),(e,x)=>x<e?0:1,
   {x:0,y:carY,z:0},floor,{x:boxBase,y:boxBase+50},{x:0,y:0,z:0})
  const probe=edge(0,0,0)
  assert(Number.isFinite(probe),'gave '+probe)
 }catch(e){assert(false,'the cutaway band\'s lower edge is \"'+expr+'\", which this check could '
  +'not evaluate as arithmetic ('+(e.message||e)+'). It has therefore asserted NOTHING about where '
  +'the band starts. Either keep the edge to plain arithmetic or teach this the function it needs.')}

 // (a) IT FOLLOWS THE CAR. Ask it twice with the car at two heights over the same box - the way
 //     tools/roadmarks.mjs asks the stop bar for two different whites - so no spelling is named.
 const BOX=-30   // a gorge bridge's arch: its box base is far below the car on the gorge floor
 const lo=edge(BOX,0,TUNE.seeThroughFloor), hi=edge(BOX,10,TUNE.seeThroughFloor)
 assert(Math.abs((hi-lo)-10)<1e-9,'lifting the car 10 m moved the cutaway band\'s lower edge by '
  +(hi-lo).toFixed(3)+' m, so the band is no longer tied to the car ("'+expr+'"). It starts at the '
  +'occluder box instead - and the boxes are widened to what a model DRAWS: a crane measures 34.9 m '
  +'across, a skyway arch 35.2, a signal gantry 12.2, and all three stand on the ground. Every '
  +'fragment inside that footprint from the box base up - the road under you, its kerbs and its '
  +'markings - is dithered away from the ground up.')

 // (b) AND THE CAR-SIDE TERM ITSELF STARTS ABOVE YOU. The edge is the greater of two things: a
 //     safety net just above the occluder's own base, and a term tied to the car. Ask for the
 //     car-side term ALONE, by putting the box base far below where it cannot win the max - which
 //     is also the real case, a gorge bridge's arch measured from the gorge floor. If that term
 //     sits at or below the car then the only thing left holding the band off the road, the kerbs,
 //     the bins and your own car is the box's base, and a crane's base IS the road. The old -0.6 m
 //     floor is the mutation, and it goes red here.
 const DEEP=-1e6
 const here=edge(DEEP,0,TUNE.seeThroughFloor)
 assert(here>0,'with a '+TUNE.seeThroughFloor+' m see-through floor the cutaway band\'s car-side '
  +'edge sits '+here.toFixed(2)+' m from the car\'s own reference point - at or below it. '
  +'Everything from there up inside a widened footprint goes, your own car included. '
  +'AGENTS.md: cars never fade.')

 // What the slider can reach is Robert's to decide, so it is reported rather than asserted - but it
 // is reported, because this term is what holds the band off the street furniture.
 const [rlo,rhi]=TUNE_RANGE.seeThroughFloor
 band5='band\u2019s car-side edge is '+here.toFixed(2)+' m above the car at the shipped '
  +TUNE.seeThroughFloor+' m floor (the slider\u2019s '+rlo+' to '+rhi+' m reaches '
  +edge(DEEP,0,rlo).toFixed(2)+' to '+edge(DEEP,0,rhi).toFixed(2)+' m)'
}

console.log('see-through: the scan gathers every box on the line to the camera (it used to stop at the '
 +'first), up to '+(src.match(/const OCCLUDERS=(\d+)/)[1])+' are faded, and each fades to '
 +(src.match(/OCC_FADE=([\d.]+)/)[1])+' - a ghost rather than a wall')
console.log('  '+band5+', and it follows the car rather than the box it is fading')
