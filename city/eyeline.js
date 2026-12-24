// WHERE THE DRIVE VIEW'S EYE SITS - as a number anything can ask for, rather than a side effect
// inside a render method that needs a browser to run.
//
// The drive views (Chase, Close, Wide, Overhead - city/scene.js POVS) are ORTHOGRAPHIC: the picture
// is decided entirely by the view's direction and its frustum rectangle, and sliding the eye along
// its own line of sight moves nothing at all. Measured: 350 m back along the axis shifts forty world
// points by 7e-13 of a pixel.
//
// That freedom is the whole point of this file. The eye used to sit a fixed 400 m back, which put it
// 400*sin(el) above SEA LEVEL - 266 m in Chase, 240 in Close - and the world has summits at 250 m
// (seed 413, Twin Forks, measured). Drive onto one of those and the eye is INSIDE the mountain: the
// near plane takes the hill away and the view fills with the inside of the ground. So the eye is put
// back far enough to clear whatever it would otherwise be buried in, and because the move is along
// the axis the picture - and its pixel-for-pixel agreement with the 2D view, which draws the same
// frame - is untouched.
//
// Raising the TARGET instead would NOT be free: a metre of world height is cos(el) metres of screen
// (Model.lift), so the 2D and 3D views would part company by exactly that much.
//
// tools/camclear.mjs sweeps the world through these functions and fails if the eye ends up under the
// ground anywhere, at any of the views' angles.
import {U,V} from './models.js'

// metres back along the line of sight, at the least; metres of air the eye keeps over the highest
// ground beneath it; how many points of that ground are looked at; and how many times the answer is
// allowed to feed back into itself.
export const EYE_BACK=400, EYE_SKY=40, EYE_SAMPLES=8, EYE_PASSES=3

// the highest ground between (x, y) and a point `span` metres away up the line of sight - to the
// south-west. `r` is anything with a gnd(x, y): the renderer in the game, the height field in a check.
// (span is the HORIZONTAL distance out, so the step here is the unit heading (V, -U) and nothing
//  else: folding cos(el) in again put the last sample at cos squared of the way to the eye, which on
//  seed 4242 left it 2.2 m underground - the fault surviving its own fix by a factor the eye cannot
//  see and the arithmetic can.)
function skyline(r,x,y,el,span){
 const dx=V,dy=-U,stride=span/EYE_SAMPLES
 let h=r.gnd(x,y)
 for(let k=1;k<=EYE_SAMPLES;k++)h=Math.max(h,r.gnd(x+dx*stride*k,y+dy*stride*k))
 return h
}
// How far back the eye sits when the view is looking down at asin(k) = el and following (x, y).
//
// IT HAS TO BE SOLVED, NOT JUST CALCULATED: how far out the ground must be looked at depends on how
// far back the eye goes, and how far back the eye goes depends on that ground. A single pass over a
// fixed 300 m missed the peak the eye was actually standing on - tools/camclear.mjs found the eye 18 m
// underground at 1392,432 on seed 413 with exactly that version, which is the whole fault over again
// in a shorter form. So push out, look again, and stop when looking again does not move it. Each pass
// can only lengthen it, so it converges, and over ordinary ground it ends on the first pass.
//
// Below 226 m of terrain in Chase this is still exactly 400 and nothing whatever changes.
export function eyeBack(r,x,y,el){
 const s=Math.sin(el),c=Math.cos(el)
 let back=EYE_BACK
 for(let pass=0;pass<EYE_PASSES;pass++){
  const want=Math.max(EYE_BACK,(skyline(r,x,y,el,c*back)+EYE_SKY)/s)
  if(want<=back+.001)break
  back=want
 }
 return back
}
// and where that puts it, in the game's own terms: [x, y, height]
export function eyeAt(x,y,el,back){
 const c=Math.cos(el)
 return [x+V*c*back,y-U*c*back,Math.sin(el)*back]
}
