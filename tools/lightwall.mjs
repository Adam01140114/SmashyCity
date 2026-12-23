// Headlights through walls.
//
// Robert reported this twice: "theres a gltich where headlights and brake lights appear to go
// through the walls like i can see them even though im on the other side of the wall", and later,
// after a first fix, "headlights keep appearing to project throuhg solid materials".
//
// The second report is the interesting one. The occlusion HAD been written - glows are painted over
// the finished scene with no depth buffer to consult, so each light is ray-tested against the solid
// things nearby. But it walked the ray in six fixed steps, which leaves a sixth of the distance
// unexamined between one sample and the next: for a glow 40 m away that is 6.4 m of blind space, so
// a wall had to be 6.4 m THICK to be noticed. Buildings were hidden; walls, fences and billboards
// were not. The complaint was right both times.
//
// The exact slab test replaced it. These cases are the ones that matter, and the thin wall is the one
// that was shipping broken.
import assert from 'assert'
import {blocked} from '../city/occlude.js'

// The camera: forty back and 3.2 m up, which is where the chase camera actually sits.
//
// The first version of this file put it at 10 m and then asserted that a 2.2 m fence hides a brake
// light 20 m beyond it. That case failed, and the CODE WAS RIGHT: from 10 m up the sight line passes
// over the fence at 3.3 m, so the light really is visible and ought to be drawn. The assertion was
// describing a camera position nobody uses. A test that is wrong about the world will have you
// "fixing" code that works.
const CAM=[0,-40,3.2]
const at=(b,lx,ly,lz)=>blocked(b,lx,ly,lz,CAM[0],CAM[1],CAM[2])

// 1. NOTHING IN THE WAY
assert(!at([],0,20,1),'a light with no blockers at all came out hidden')

// 2. A BUILDING between the camera and the light
const building=[[-8,8,0,12,14]]
assert(at(building,0,30,1),'a headlight behind a 12 m deep building is still visible through it')

// 3. A THIN WALL - half a metre thick. This is the case the old sampling missed, and the whole
//    reason the complaint came back a second time.
const wall=[[-20,20,9.8,10.3,4]]
assert(at(wall,0,30,1),'a headlight behind a WALL half a metre thick shines straight through it - '
 +'this is the exact case that six-sample ray walking could not see')

// 4. A FENCE, thinner still
assert(at([[-20,20,9.95,10.1,2.2]],0,30,.6),'a brake light behind a 15 cm fence shines through it')

// 5. and a thin wall at a distance, where the old sampling gap was widest
assert(at([[-30,30,59.8,60.3,5]],0,90,1),'a light 90 m off, behind a thin wall, shines through: the '
 +'further the light the wider the gap between samples, which is where this failed worst')

// 6. NOT blocked when the wall is beside the ray rather than across it
assert(!at([[12,13,0,60,6]],0,30,1),'a wall running alongside the ray, never crossing it, hid the light')

// 7. NOT blocked when the light is ABOVE the roof - a lamp on top of a building is visible
assert(!at([[-8,8,0,12,4]],0,30,9),'a lamp standing above the roof of a 4 m building was hidden by it')

// 8. NOT blocked when the blocker is behind the light, further from the camera
assert(!at([[-8,8,40,52,14]],0,30,1),'something BEHIND the light, further from the camera than it is, '
 +'was treated as standing in front of it')

// 9. the test must be cheap: this runs for every light, every frame
const many=[]
for(let k=0;k<80;k++)many.push([k*3-120,k*3-118,20,22,6])
const t0=Date.now()
for(let k=0;k<20000;k++)at(many,(k%60)-30,30,1)
const ms=Date.now()-t0
assert(ms<900,'20000 light tests against 80 blockers took '+ms+' ms - too slow to run per light per frame')

console.log('lightwall: a building, a half-metre wall, a 15 cm fence and a wall at 90 m all hide a '
 +'light; a wall alongside, a lamp above a roof and a blocker behind the light do not. '
 +'20000 tests against 80 blockers in '+ms+' ms')
