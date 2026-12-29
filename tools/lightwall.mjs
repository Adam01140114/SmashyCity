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

// =================================================================================================
// THE THIRD REPORT, and why everything above it passed while the complaint was still true.
//
// Robert, with a daytime fog screenshot of Old town: "i feel like there is still an issue in which
// when its foggy the headlights just start to appear through solid objects".
//
// EVERY ASSERTION ABOVE THIS LINE PASSES ON THE BUILD HE PHOTOGRAPHED. They test `blocked()` on its
// own, with a hand-written blocker list, at a camera 40 m from the light - and `blocked()` was not
// what was wrong either time. The two faults in that picture are both in the CALLER:
//
//   A. the glow was never fogged. Its alpha was `a*k`, no distance term of any kind, while the
//      scene behind it washes out completely by 103 m in thick fog. A headlight at 120 m was
//      painted at the strength of one at 20 m, over a world that was no longer there.
//   B. the blocker list was shorter than the glow list. Blockers within 90 m of the player; glows
//      drawn for every chunk within 170 m with no cap at all. Anything from 90 m out could only be
//      hidden by something inside 90 m, so a building at 100 m standing in front of a lamp at 140 m
//      blocked nothing - on seed 413, at the spot in the screenshots, that building is a 92 m
//      skyscraper 96 m away and the lamp behind it is at 172 m.
//
// A check that watches one function cannot see a fault in how that function is used, and that is
// why this has been "fixed" twice and come back twice. So the rest of this file reads the real
// numbers out of city/third.js and asserts about the GLOW, not only about the ray test.
import {readFileSync} from 'fs'
import {fogFade,blockerReach,CHUNK_SPAN} from '../city/occlude.js'

// third.js cannot be imported here - it reaches for THREE on window - so its numbers are read out of
// the source, the way tools/popin.mjs already reads this same pair. Read, never copied: change
// FOG_FAR and this check changes with it.
const third=readFileSync(new URL('../city/third.js',import.meta.url),'utf8')
const fm=third.match(/export const FOG_NEAR=([\d.]+),FOG_FAR=([\d.]+)/)
assert(fm,'third.js no longer declares FOG_NEAR/FOG_FAR as a plain pair, so this check cannot read '
 +'the numbers the scene actually fogs with and would be asserting about numbers of its own')
const FOG_NEAR=+fm[1],FOG_FAR=+fm[2]
// and how thick fog pulls them in: `f.near=FOG_NEAR-st.fog*48;f.far=FOG_FAR-st.fog*62`
const tm=third.match(/f\.near=FOG_NEAR-st\.fog\*([\d.]+);f\.far=FOG_FAR-st\.fog\*([\d.]+)/)
assert(tm,'third.js no longer pulls the fog in by a plain multiple of st.fog, so this check cannot '
 +'work out where the world washes out in thick fog')
const THICK_NEAR=FOG_NEAR-+tm[1], THICK_FAR=FOG_FAR-+tm[2]

// -------------------------------------------------------------------------------------------------
// 10. THE GLOW AND THE SCENE AGREE ABOUT FOG - the same curve, not a second opinion about it.
//
// three.js r128, fog_fragment.glsl, grepped out of the exact three.min.js index.html loads:
//     fogFactor = smoothstep( fogNear, fogFar, fogDepth )
//     gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor )
// so the share of a surface's own colour still reaching the eye is 1 - fogFactor. A glow painted
// over the top has to be scaled by that same number.
//
// `smoothstep` is spelled out here from the GLSL spec rather than taken from the code under test,
// because the whole point is to catch somebody replacing it with a straight ramp - which looks about
// right and is 14 points of fog out through the middle of the range.
const glslSmoothstep=(e0,e1,x)=>{const t=Math.min(1,Math.max(0,(x-e0)/(e1-e0)));return t*t*(3-2*t)}
let worst=0
for(const [near,far] of [[FOG_NEAR,FOG_FAR],[THICK_NEAR,THICK_FAR],[26,103]]){
 for(let i=0;i<=120;i++){
  const d=far*1.3*i/120
  const want=1-glslSmoothstep(near,far,d)
  worst=Math.max(worst,Math.abs(fogFade(d,near,far)-want))
 }
}
assert(worst<1e-12,'the glow is not faded by the curve the scene is fogged with - worst disagreement '
 +worst.toFixed(4)+' over the near..far range. three.js r128 uses smoothstep(near,far,depth); a '
 +'straight ramp is out by up to .096 of the picture at a fifth of the way in - nearly ten points '
 +'of fog - which is a glow that is still too bright exactly where Robert photographed it')

// 11. A GLOW AT OR PAST fog.far CONTRIBUTES NOTHING AT ALL.
//     Past the far plane the scene is pure fog colour: the world there is gone. A light painted over
//     it with `lighter` has to be gone as well, or it is a bright blob floating in front of a fog
//     bank with nothing behind it - which is exactly what "appearing through solid objects" looks
//     like, and is what the screenshot shows.
for(const [near,far,what] of [[FOG_NEAR,FOG_FAR,'clear weather'],[THICK_NEAR,THICK_FAR,'thick fog']]){
 assert(fogFade(far,near,far)===0,'a glow exactly at the fog far plane in '+what+' ('+far+' m) is '
  +'still painted at '+fogFade(far,near,far).toFixed(3)+' of full strength, over a world that has '
  +'washed out completely')
 for(const beyond of [1,10,60,200])assert(fogFade(far+beyond,near,far)===0,
  'a glow '+beyond+' m BEYOND the fog far plane in '+what+' is still painted')
 assert(fogFade(near,near,far)===1,'a glow at the fog NEAR plane is already being dimmed, so close '
  +'lights have gone dull to fix a fault about distant ones')
 // and it only ever goes one way
 let prev=1
 for(let d=near;d<=far;d+=.5){const f=fogFade(d,near,far);assert(f<=prev+1e-12,'the fog fade goes '
  +'back UP between '+(d-.5)+' and '+d+' m');prev=f}
 // the number that matters for the picture: where the scene keeps 1% of itself, so must the glow
 let agree=null
 for(let d=near;d<=far;d+=.1)if(1-glslSmoothstep(near,far,d)<=.01){agree=d;break}
 assert(agree!=null&&fogFade(agree,near,far)<=.01,'the scene is 99% fog by '+agree+' m in '+what
  +' and the glow is still at '+fogFade(agree,near,far).toFixed(3))
}
// ...and the one Robert is looking at: thick fog, daytime. The world is gone at 103 m.
assert(THICK_FAR===103&&THICK_NEAR===26,'thick fog no longer washes the world out between 26 and '
 +'103 m (it is '+THICK_NEAR+'..'+THICK_FAR+'). That is fine in itself - but the screenshots and the '
 +'numbers written into city/occlude.js and PROGRESS-LOOP.md are about 26..103, so update them')
assert(fogFade(120,THICK_NEAR,THICK_FAR)===0,'THE SCREENSHOT CASE: in thick fog the world is pure '
 +'fog colour by '+THICK_FAR+' m, and a headlight at 120 m is still being painted at '
 +fogFade(120,THICK_NEAR,THICK_FAR).toFixed(3)+' of full strength')

// -------------------------------------------------------------------------------------------------
// 12. THE BLOCKERS REACH AS FAR AS THE GLOWS DO. Fault B, stated as the case that was shipping:
//     a building at 100 m, a light at 140 m, the camera 11 m behind the player.
const CAM2=[0,-11,3.6]
const boxOf=o=>[o.x-o.w/2,o.x+o.w/2,o.y-o.l/2,o.y+o.l/2,o.h]
const tower={x:0,y:100,w:20,l:20,h:30}         // 100 m ahead of the player, 30 m tall
const farLamp=[0,140,5]                              // a street lamp 40 m behind it
const [chunkR,itemR]=blockerReach(FOG_FAR)
const gather=r=>[tower].filter(o=>Math.hypot(o.x,o.y)<=r).map(boxOf)
assert(itemR>=140,'the blockers are gathered to '+itemR+' m while a glow can be painted out to the '
 +'fog far plane at '+FOG_FAR+' m. Everything between the two can only be hidden by something '
 +'nearer than '+itemR+' m, which is Fault B exactly as it shipped')
assert(blocked(gather(itemR),...farLamp,...CAM2),'A BUILDING AT 100 m DOES NOT OCCLUDE A LIGHT AT '
 +'140 m. This is the case in Robert\'s third report: on seed 413 at the Old town spot it is a 92 m '
 +'skyscraper 96 m from the player standing squarely in front of a lamp at 172 m')
// the same building, the radius that shipped: not gathered, so not a blocker, so the lamp shines
// through it. This half is here so the assertion above cannot be satisfied by luck.
assert(gather(90).length===0,'the 90 m gather is suddenly finding a building at 100 m, so this '
 +'check has stopped describing the fault it was written for')
assert(!blocked(gather(90),...farLamp,...CAM2),'the old 90 m gather hides the lamp after all, so the '
 +'fault this check exists for was never what it says it was')
// a chunk is 48 m square, so an item sits up to 34 m from the middle of the chunk holding it: sweep
// chunks by their centres alone and items inside the radius are dropped for being in the wrong one.
assert(CHUNK_SPAN>=48/2*Math.SQRT2-.1,'CHUNK_SPAN ('+CHUNK_SPAN+' m) is less than the 33.9 m corner '
 +'of a 48 m chunk, so a blocker inside the radius can be dropped because its chunk centre is not')
assert(chunkR>=itemR+CHUNK_SPAN,'the chunk sweep ('+chunkR+' m) does not cover the item radius ('
 +itemR+' m) plus a chunk corner, so some blockers inside the radius are never looked at')
// thick fog pulls the far plane in, so bad weather makes this CHEAPER rather than dearer
assert(blockerReach(THICK_FAR)[1]<itemR,'thick fog no longer shortens the blocker gather, so the '
 +'weather that needs this most is also the most expensive')

// -------------------------------------------------------------------------------------------------
// 13. AND THAT THE RENDERER ACTUALLY USES ALL OF THAT.
//
// Everything above is about city/occlude.js, and city/occlude.js was never the fault. Both faults
// were in `lights()`, which is why two green suites shipped a bug Robert could see. These read
// city/third.js itself. They are spelling-pinned, which AUDIT.md is right to distrust - so each one
// says what to do rather than only that it failed, and each was mutation tested by putting the old
// code back.
const lights=third.slice(third.indexOf('\n lights(g,view,cam,focus){'))
 .slice(0,third.slice(third.indexOf('\n lights(g,view,cam,focus){')).indexOf('\n identify('))
assert(lights.length>2000&&lights.includes('globalCompositeOperation'),'lights() could not be sliced '
 +'out of third.js - it has been renamed or moved, and the four assertions below would otherwise '
 +'run against an empty string and pass while testing nothing (AUDIT.md: knockdown.mjs did exactly '
 +'that for an unknown length of time)')
assert(/fogFade\(/.test(third)&&/import\{?[^\n]*fogFade[^\n]*\}? from '\.\/occlude\.js'/.test(third)
 ||/import \{[^}]*fogFade[^}]*\} from '\.\/occlude\.js'/.test(third),
 'third.js does not import fogFade from city/occlude.js, so the glows are not being fogged with the '
 +'same curve as the scene')
// The WHOLE CHAIN, not just that the word appears. A fade that exists and returns 1 is the same
// bug with better spelling, and `const fade=` on its own would happily pass that.
assert(/const fade=[^\n]*fogFade\(/.test(lights),"lights() defines a `fade` that is not fogFade() - "
 +'a fade that does not come from the scene\'s own fog curve is a second opinion about the weather, '
 +'and the glow will not agree with the picture behind it')
assert(/const f=fade\(p\[3\]\)/.test(lights),'lights() does not fade each glow by the fog at its own '
 +'VIEW DEPTH. p[3] is the depth three.js fogs with (-mvPosition.z); p[2] is the straight-line '
 +'distance and is nearly 40% larger at the edge of the view')
assert(/const kf=k\*f/.test(lights)&&/a\*kf/.test(lights),'the fade is worked out and then not used: '
 +"the glow's alpha has to be the light's own alpha times k times the fade, or Fault A is back with "
 +'a fade sitting unused beside it')
assert(!/'rgba\('\+col\+','\+\(a\*k\)\.toFixed/.test(lights),"a glow's alpha is `a*k` again - no "
 +'distance term at all, which is Fault A verbatim: a headlight at 120 m painted as brightly as one '
 +'at 20 m')
assert(/blockerReach\(/.test(lights),'lights() gathers its blockers by a radius of its own again '
 +'instead of blockerReach() of the fog far plane. That is how the glow list and the blocker list '
 +'drifted apart in the first place')
assert(!/Math\.hypot\(o\.x-focus\.x,o\.y-focus\.y\)>90\)/.test(lights),'the 90 m blocker radius is '
 +'back in lights(), so anything past 90 m can only be hidden by something nearer than 90 m')
assert(/return P\.z>1\|\|P\.z<-1\?null:\[[^\]]*,depth\]/.test(lights),"at() no longer returns the "
 +'view depth as its fourth element, so there is nothing for the fog to be computed from')

// 14. STILL CHEAP WITH THE LONGER LIST. The gather went from 216 blockers to about 900 at the spot
//     in the screenshots, and that is the one thing that could get this reverted again.
//
//     MEASURED IN WORK DONE, NOT IN MILLISECONDS. The first version of this assertion compared the
//     time for 216 blockers against the time for 900 and asserted the ratio. On this machine, with
//     a swarm on it, the identical loop measured 0.78 ms and 1.03 ms on one run and 0.38 ms and
//     6.30 ms on the next - the ratio came out 1.3x and then 16.4x with NOTHING CHANGED, so the
//     assertion went red by luck. That is the districts.mjs incident in AUDIT.md over again: an
//     assertion on a noisy quantity fails for whoever runs it next, not for whoever broke it.
//
//     What is not noisy is how many blockers the test actually looks at. The slab test is meant to
//     be ONE pass over the list and stop at the first hit, so a sweep where nothing blocks must read
//     exactly as many entries as the list is long - no more, ever. Anything quadratic, any second
//     pass, any sort, any per-blocker copy shows up here exactly and identically on any machine.
const list=n=>{const a=[];for(let k=0;k<n;k++){const x=Math.sin(k*1.7)*600+900,y=Math.cos(k*2.3)*600+900
 a.push([x-5,x+5,y-5,y+5,4+k%9])}return a}
const counted=a=>{let n=0;return [new Proxy(a,{get(t,k){if(typeof k==='string'&&+k===+k)n++
 return t[k]}}),()=>n]}
const passes=[]
for(const N of [216,900]){
 const [spy,reads]=counted(list(N))
 let hit=0
 for(let n=0;n<240;n++)if(at(spy,Math.sin(n)*150,150,2))hit++
 assert(hit===0,'the no-blocker sweep is hitting something, so this is not measuring a full pass')
 passes.push(N+'->'+reads())
 assert(reads()===240*N,'240 lights read '+reads()+' blockers out of a list of '+N+' - a full pass '
  +'is exactly '+240*N+'. The ray test has stopped being one linear scan, and the gather this check '
  +'insists on (out to the fog far plane, four times the old list) only stays affordable while it is')
}
//     And one loose wall-clock backstop, taken as the BEST of seven runs because the minimum is the
//     one least contaminated by whatever else the machine is doing. Deliberately an order of
//     magnitude above what it costs on a quiet machine (about 0.4 ms): it is here to catch a
//     catastrophe, not to be a frame budget. The frame cost in the game is measured in the game.
const wideList=list(900)
let fastest=Infinity
for(let r=0;r<7;r++){const t=Date.now()
 for(let f=0;f<20;f++)for(let n=0;n<240;n++)at(wideList,Math.sin(n)*150,150,2)
 fastest=Math.min(fastest,(Date.now()-t)/20)}
assert(fastest<12,'240 lights against 900 blockers takes '+fastest.toFixed(1)+' ms a frame at its '
 +'fastest of seven runs. That is most of a frame on light occlusion alone')

console.log('lightwall: and the third report - the glow is faded by three.js r128\'s own '
 +'smoothstep(near,far,depth), agreeing with the scene to 1e-12 over three fog settings; nothing is '
 +'painted at or beyond fog.far ('+THICK_FAR+' m in thick fog, '+FOG_FAR+' m clear); blockers reach '
 +itemR+' m to the glows\' '+FOG_FAR+' m, so a building at 100 m hides a light at 140 m where the '
 +'90 m gather left it shining; lights() does all three; 240 lights read exactly '+passes.join(' and ')
 +' blockers (list length -> entries looked at), one linear pass each, the 900 case in '
 +fastest.toFixed(2)+' ms a frame at best of seven')

// =================================================================================================
// 15. AND THE FOG VEIL HAS TO BE ABLE TO REACH THE GLOWS.
//
// The third report had THREE faults in it, not two. The fade and the blocker gather above are the
// first two. The third is one line in third.js's constructor: the overlay layers were added as
// `this.canvas.after(this.gradeEl,this.veilEl,this.glow)`, and later siblings paint over earlier
// ones - so the glow canvas sat ON TOP of the fog veil. The veil is the wash that puts fog over the
// whole picture, `rgba(222,228,234,fog*.3)`, and it was underneath the lights. It washed the city
// and could not touch the lamps in it.
//
// That is not a tuning complaint, it is an inconsistency: every other thing in the view is behind
// the veil, so a light has to be behind it too. The glow is already faded by the scene's own fog
// curve at its own depth (section 10); the veil is a SECOND wash that the scene gets and the glow
// did not.
//
// MEASURED BEFORE IT WAS CHANGED, because the honest answer might have been "leave it". On the
// build that shipped in 543872e, seed 413, Old town at -744,-648, noon, thick fog, with the game
// frozen so that two screenshots differ by nothing but the glow layer: the glow lifts the finished
// frame by at most 20 of 255 anywhere in it, 3.4 on average, and only 0.12% of the frame by more
// than 8. The blobs were already gone. Putting the veil over the glows takes a further 19% of that
// light out (492 -> 399 summed lift) and 30% of the pixels it lifts by more than 8 (1050 -> 733),
// and - this is the point of doing it rather than touching `k` - it takes NOTHING out of a clear
// night, because in clear weather there is no veil at all.
//
// The two assertions below are deliberately different things, and that difference is the lesson
// from the first nine assertions in this file:
//   - the ORDER, which catches the change being put back;
//   - the CONSEQUENCE, which catches the order being kept and quietly made worthless. A z-index on
//     a sky layer, a blend mode on the veil, or a veil with no alpha in it all leave the order
//     exactly as written and stop it doing anything.

// The layers, and the names they are known by in the CSS: the order below is about `this.glow` and
// `this.veilEl`, and the compositing is about `#glow3d` and `#veil3d`. Tie the two together or the
// check is reading two unrelated things.
assert(/this\.glow=layer\('canvas','glow3d'\)/.test(third),"third.js's glow canvas is no longer the "
 +'element with id `glow3d`, so the CSS assertions below are about some other element')
assert(/this\.veilEl=layer\('div','veil3d'\)/.test(third),"third.js's fog veil is no longer the "
 +'element with id `veil3d`, so the CSS assertions below are about some other element')
const om=/this\.canvas\.after\(([^)]*this\.gradeEl[^)]*)\)/.exec(third)
assert(om,'third.js no longer adds the three sky layers with one `this.canvas.after(...)` naming '
 +'this.gradeEl, so the order they paint in cannot be read here. Whatever replaces it has to leave '
 +'the fog veil painting OVER the glow canvas')
const order=om[1].split(',').map(s=>s.trim())
const gi=order.indexOf('this.glow'),vi=order.indexOf('this.veilEl'),di=order.indexOf('this.gradeEl')
assert(gi>=0&&vi>=0&&di>=0,'the sky layers are no longer all three added in one call - got ['
 +order.join(', ')+'] - so which paints on top is decided somewhere this check cannot see')

// 15a. THE ORDER. `after(a,b,c)` puts a, b, c after the canvas in that order, and a later sibling
//      with no z-index paints on top of an earlier one.
assert(gi<vi,'THE GLOW CANVAS IS BACK ON TOP OF THE FOG VEIL. `this.canvas.after(this.gradeEl,'
 +'this.veilEl,this.glow)` paints the lights above the wash that puts fog over the picture, so the '
 +'veil washes the city and cannot touch the lamps standing in it - which is the structural half of '
 +'Robert\'s third report, the one that made the DAYTIME case the worst of them. Put '
 +'`this.canvas.after(this.gradeEl,this.glow,this.veilEl)` back')
assert(di<gi&&di<vi,'the grade layer is no longer underneath the other two. It is a multiply over '
 +'the finished view - the time of day - and both the veil and the glows belong above it')

// 15b. THE CONSEQUENCE. Each of these leaves the order above exactly as written and makes it mean
//      nothing, which is why the order on its own is not enough to assert.
// (read, never copied - and if the stylesheet moves, say so as an assertion rather than dying with
//  an ENOENT that reads like a broken check instead of a moved file)
let css=''
try{css=readFileSync(new URL('../city/city.css',import.meta.url),'utf8')}catch(e){}
assert(/\.sky3d\{/.test(css),'city/city.css no longer holds the .sky3d rules, so how the overlay '
 +'layers are composited cannot be read here and the layer order above is being asserted without '
 +'knowing whether it still decides anything')
assert(/#glow3d\{[^}]*mix-blend-mode:\s*screen/.test(css),'#glow3d is no longer composited with '
 +'mix-blend-mode:screen. The whole arithmetic below - and the measurement that decided this change '
 +'was worth making at all - is about a screen layer over an opaque backdrop')
const veilCss=/#veil3d\s*\{([^}]*)\}/.exec(css)
assert(!veilCss||!/mix-blend-mode/.test(veilCss[1]),'#veil3d has been given a blend mode of its own '
 +'('+(veilCss?veilCss[1]:'')+'). It is composited NORMALLY today, which is the only reason painting '
 +'it after the glow damps the glow: `screen` or `lighter` over the top would add light instead')
for(const sel of ['\\.sky3d','#glow3d','#veil3d','#grade3d']){
 const r=new RegExp(sel+'\\s*\\{([^}]*)\\}').exec(css)
 assert(!r||!/z-index/.test(r[1]),'a sky layer ('+sel.replace('\\','')+') has been given a z-index, '
  +'so the order they are added in no longer decides which paints on top and assertion 15a is '
  +'asserting about nothing')
}
const veilLine=/const veil=[^\n]*/.exec(third)
assert(veilLine&&/'transparent'/.test(veilLine[0]),'the fog veil no longer falls back to transparent '
 +'when there is no fog. It sits over the glows now, so a veil that is always there would dim a '
 +'CLEAR night - the one case this change was chosen precisely because it cannot touch')
const vm=/st\.fog>\.02\?'rgba\((\d+),(\d+),(\d+),'\+\(st\.fog\*([\d.]+)\)/.exec(third)
assert(vm,'third.js no longer builds the fog veil as rgba(r,g,b, st.fog*n), so how much of a glow '
 +'the veil can take is not readable here and the arithmetic below would be numbers of its own')
const VEIL=[+vm[1],+vm[2],+vm[3]].map(v=>v/255),VEIL_K=+vm[4]
const fogCol=/new T\.Fog\(0x([0-9a-fA-F]{6})/.exec(third)
assert(fogCol,'third.js no longer declares the scene fog with a plain 0xrrggbb colour, so what the '
 +'picture washes out TO cannot be read and the daytime case below cannot be stated')
const lumOf=c=>.2126*c[0]+.7152*c[1]+.0722*c[2]
const FOG_LUM=lumOf([0,2,4].map(i=>parseInt(fogCol[1].substr(i,2),16)/255)),VEIL_LUM=lumOf(VEIL)

// The CSS compositing arithmetic, written out from the spec rather than measured off a screenshot:
//   a `screen` layer, alpha a, colour Cs, over an OPAQUE backdrop Cb:  R = Cb + a*Cs*(1-Cb)
//   a normal layer, alpha av, colour Cv, over that:                    R = R*(1-av) + av*Cv
// so a glow's lift is a*Cs*(1-Cb) and the only questions are which backdrop it sees and what is
// done to it afterwards. Both of these are per unit of a*Cs, so the glow's own alpha cancels.
const underVeil=(scene,av)=>(1-av)*(1-scene)              // glow painted first, veil washing it
const overVeil=(scene,av)=>1-(scene*(1-av)+av*VEIL_LUM)   // what shipped: veil first, glow on top
const keeps=(scene,av)=>underVeil(scene,av)/overVeil(scene,av)

// THE DAYTIME CASE: thick fog with the sun up, where the picture has washed out to the fog colour.
// Swept over a range of backdrops rather than asserted at one number, so this is a claim about
// bright backdrops and not a constant somebody has to maintain.
let dayWorst=0
for(let s=FOG_LUM-.06;s<=Math.min(.97,FOG_LUM+.06);s+=.005)dayWorst=Math.max(dayWorst,keeps(s,VEIL_K))
assert(dayWorst<.85,'putting the veil over the glows takes almost nothing out of the daytime fog '
 +'case - a glow keeps '+(100*dayWorst).toFixed(1)+'% of its lift, against a picture washed out to '
 +'the fog colour (luminance '+FOG_LUM.toFixed(3)+'). If that is right then this change is not '
 +'worth its line and `k` was the thing to look at after all')
assert(dayWorst>.55,'the veil now takes nearly half of a daytime glow ('+(100*dayWorst).toFixed(1)
 +'% kept). That is a retune wearing a layer order, not a consistency fix, and headlights are most '
 +'needed in exactly this weather')

// AND IT MUST NOT DIM THE NIGHT. Same arithmetic, over every dark backdrop a night picture has.
let nightWorst=1
for(let s=0;s<=.3;s+=.005)nightWorst=Math.min(nightWorst,keeps(s,VEIL_K))
assert(nightWorst>.9,'the same change takes '+((1-nightWorst)*100).toFixed(1)+'% out of a glow on a '
 +'DARK backdrop, which is a night in fog. Lamps, shop fronts, lit tower windows, headlight pools '
 +'and wet-road streaks all have to still read at night - that is the bar this change was held to')
assert(nightWorst>dayWorst,'the veil over the glows does not hit the bright daytime picture harder '
 +'than the dark night one. It is supposed to: a screen layer has little headroom left over a '
 +'near-white fog bank and plenty over a dark street, which is why this helps the case Robert '
 +'photographed and barely touches the one he did not')

// CLEAR WEATHER IS UNTOUCHED, EXACTLY. No veil, no damping - not "almost none", none.
for(let s=0;s<=1.0001;s+=.05)assert(keeps(s,0)===1,'with no veil at all the glow is still being '
 +'changed by this (keeps '+keeps(s,0)+' at backdrop '+s.toFixed(2)+'). Clear weather has to be '
 +'bit-for-bit what it was, because that is the regression case')

// AND THE PREMISE OF THE COMPLAINT, which is about `k` and is deliberately NOT being retuned:
// a glow in daylight fog is painted at a fraction of its midnight strength on the canvas, before
// any of the compositing above. It must stay a fraction - and must not fall so far that headlights
// go out in the weather they exist for.
const km=/const k=Math\.max\(st\.night,st\.air\.gold\*[\d.]+,\(st\.fog\+st\.rain\)\*([\d.]+)\)/.exec(lights)
assert(km,'lights() no longer works its overall strength out as max(night, gold, (fog+rain)), so '
 +'how strong a headlight is in daylight fog relative to midnight cannot be read here')
const K_FOG=+km[1]
assert(K_FOG<=.5,'a headlight glow in thick daylight fog is painted at '+K_FOG+' of its midnight '
 +'strength on the glow canvas. A light in daylight should not be as strong as the same light at '
 +'midnight, which is the premise of the third report')
assert(K_FOG>=.2,'a headlight glow in thick daylight fog is down to '+K_FOG+' of its midnight '
 +'strength. Fog is the weather headlights exist for; turning them down until they are not there '
 +'fixes the screenshot by removing the feature')

// --- A TREE IS NOT A POLE -------------------------------------------------------------------
//
// Robert, after all of the above: "also lioght sources seem to still go throuigh objects look at my
// screenshot."
//
// The slab test was right; what it was being HANDED was not. A blocker's box came from the item's
// own w and l, and a tree's box is its TRUNK - a pine claims 0.65 m and DRAWS 7.55, so the canopy
// standing between you and the glow was not in the test at all. third.js papered over that with a
// guess for anything whose type name matched a tree pattern, max(w, min(6, h*0.38)), which gave a
// palm 0.76 m against the 4.98 m it draws and did nothing whatever for a signal (0.4 -> 12.2 m) or
// a crane (3 -> 34.9 m), neither of which is called a tree.
//
// The boxes are measured off the model now (models.js drawnSpread). This is the difference that
// makes, on the real numbers: a glow behind a pine canopy, 9 m the far side of the trunk.
{
 const [ground,treeH]=[0,13]
 // the light, the eye, and a pine between them
 const lx=0,ly=9,lz=1.2            // a brake light 9 m beyond the trunk
 const cx=0,cy=-9,cz=7             // the camera, 9 m this side of it
 const trunk=.65/2, canopy=7.55/2  // claimed half-width, drawn half-width (measured, seed 413)
 const asTrunk=[[-trunk,trunk,-trunk,trunk,ground+treeH]]
 const asDrawn=[[-canopy,canopy,-canopy,canopy,ground+treeH]]
 assert.equal(blocked(asTrunk,lx,ly,lz,cx,cy,cz),true,
  'even the trunk should block a light dead behind it - the fixture is wrong')
 // and off to the side, where the canopy is but the trunk is not: this is the case in the screenshot
 const offX=2.6
 assert.equal(blocked(asTrunk,offX,ly,lz,offX,cy,cz),false,
  'the trunk-sized box blocks a light 2.6 m off the trunk, so this fixture proves nothing')
 assert.equal(blocked(asDrawn,offX,ly,lz,offX,cy,cz),true,
  'a light behind the CANOPY, 2.6 m off the trunk, still shines through - the blocker box is the '
  +'trunk again rather than what the tree draws')
 // the old guess, for the record: a palm draws 4.98 m across and the guess gave it 0.76
 const palmGuess=Math.max(.33,Math.min(6,2*.38))/2, palmDrawn=4.98/2
 assert(palmDrawn>palmGuess*3,'the palm numbers in this note no longer hold')
 assert.equal(blocked([[-palmGuess,palmGuess,-palmGuess,palmGuess,4]],1.4,6,1.2,1.4,-6,5),false,
  'the old guess already covered a palm - then it was not the bug it is recorded as')
 assert.equal(blocked([[-palmDrawn,palmDrawn,-palmDrawn,palmDrawn,4]],1.4,6,1.2,1.4,-6,5),true,
  'the measured palm box does not block a light under its own fronds')
}

console.log('lightwall: a glow 2.6 m off a pine trunk is hidden by the 7.55 m canopy it actually '
 +'draws and was not by the 0.65 m trunk it claims; a palm blocks at its measured 4.98 m and did '
 +'not at the guessed 0.76')
console.log('lightwall: and the veil reaches the glows - the sky layers paint ['+order.join(' ')
 +'], so the fog veil washes the lights as it washes everything else; #glow3d screens, #veil3d '
 +'composites normally, none of them has a z-index, and the veil is transparent with no fog. A '
 +'glow keeps '+(100*dayWorst).toFixed(1)+'% of its lift against a daytime fog bank (luminance '
 +FOG_LUM.toFixed(3)+') and '+(100*nightWorst).toFixed(1)+'% against a dark night, and exactly '
 +'100% in clear weather. On the canvas, daylight fog paints a glow at '+K_FOG+' of midnight')
