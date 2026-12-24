import assert from 'node:assert/strict'
import {readFileSync} from 'fs'

// Robert: "no matter what i do i cant shoot the police helicopter right above me, im aiming my cross
// hair right at it and yet the bullets dont go there."
//
// He could not, and no amount of aiming would have helped. `aim` is a COMPASS DIRECTION and nothing
// more: the camera's pitch - where the crosshair actually points - was computed, drawn on screen, and
// then thrown away before the shot was fired. Every bullet left horizontally. On top of that the shot
// only considered targets within 2.5 m of the shooter's own height, so a helicopter at fourteen metres
// was not even a candidate.
//
// And: "it looks cheap cause its just a straight line coming out" - one thin pale line, because the
// renderer read neither the colour nor the width of a tracer.
const walker=readFileSync('city/walker.js','utf8')
const main=readFileSync('city/main.js','utf8')
const game=readFileSync('city/game.js','utf8')
const third=readFileSync('city/third.js','utf8')
const fail=m=>{console.error('FAIL: '+m);process.exit(1)}

// --- the pitch has to survive the whole way to the shot -------------------------------------------------
if(!/lift:LK\.pitch/.test(main))
 fail('the camera pitch is not put into the command, so the shot cannot know you are looking up')
if(!/lift:num\(c\.lift\)/.test(game))
 fail('game.js drops `lift` from the command whitelist - the aim would be wired end to end and still '
  +'fire flat, which is the same trap `boost` fell into')
if(!/w\.lift=cmd\.lift/.test(walker))fail('the walker never reads the lift')
if(!/shoot\(g,w,[\s\S]{0,60}gun,w\.lift\|\|0\)/.test(walker))fail('the lift is not passed to shoot()')
if(!/export function shoot\(g,w,aim,gun=0,lift=0\)/.test(walker))fail('shoot() does not take a lift')

// --- the shot must actually leave at an angle --------------------------------------------------------------
// (from trace(), not shoot(): the hit search the shot runs is shared with the one run down the
// camera's centre line to find what the crosshair is on - see the parallax check at the end)
const body=walker.slice(walker.indexOf('function trace('),walker.indexOf('g.emit(\'shot\''))
if(!/const ch=Math\.cos\(up\)\n/.test(body)||!/sh=Math\.sin\(up\)/.test(body))
 fail('the lift is taken and never turned into a direction')
if(!/sx=Math\.sin\(aim\)\*ch/.test(body))
 fail('the horizontal part of the shot is not scaled by the pitch, so aiming up would not shorten the reach')
if(!/dz=\(a\.z\|\|0\)/.test(body))fail('targets are still compared without their height')
if(/Math\.abs\(a\.z-w\.z\)<2\.5/.test(body))
 fail('the shot still ignores anything more than 2.5 m above the shooter - a helicopter at 14 m cannot be hit')
if(!/a\.who==='air'/.test(body))fail('nothing treats an aircraft as a target worth hitting')
if(!/Math\.max\(-\.9,Math\.min\(1\.35,lift\)\)/.test(body))
 fail('the lift is unclamped - looking straight down would put a bullet through your own feet')

// --- the walls have to be walked in 3D too, or a shot over a fence stops dead against it -------------------
if(!/const x=x0\+sx\*d,y=y0\+sy\*d,z=z0\+sh\*d/.test(walker))
 fail('the wall march ignores height, so a shot aimed over a fence still stops at it')

// --- and the shot has to look like a shot --------------------------------------------------------------------
for(const [re,what] of [
 [/wide:true/,'a wider core'],
 [/muzzle|flash/i,'a muzzle flash'],
 [/'#ffd24a':'#ff8a2a'/,'sparks out of the barrel'],
]) if(!re.test(walker))fail('the shot has no '+what)
const flashes=(walker.match(/g\.fx\.push\(\{x:x0,y:y0,z:z0/g)||[]).length
if(flashes<3)fail('only '+flashes+' piece(s) of the shot are drawn: a core, a halo and a muzzle flash is three')

// --- the renderer has to honour what the shot asks for ----------------------------------------------------------
if(!/const key=f\.col\|\|'#fff2a8'/.test(third))
 fail('tracers are all drawn in one colour again, so a muzzle flash looks like a bullet')
if(!/const fat=f\.wide\?/.test(third))fail('tracers are all drawn at one width')
if(/if\(f\.tracer&&nt<80\)/.test(third))
 fail('the tracer pool is still 80 - a shot is three tracers now and a burst would run out mid-air')

// --- and the thing itself: can a shot reach a helicopter overhead? -----------------------------------------
// Everything above reads the source. This fires a real shot at a real helicopter, which is the only
// claim that actually matters.
class Shape {scale(){}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {Getaway}=await import('../city/game.js')
const {shoot}=await import('../city/walker.js')
const g=new Getaway(()=>{},{seed:413,mode:'Cruise'})
g.world.stream(0,0)
const me=g.players[0].walker||{x:0,y:0,z:0,a:0,perk:{guns:1},hp:100}
const heli={x:me.x+1,y:me.y+1,z:14,a:0,who:'air',hp:100,p:{w:3.4,l:9,cls:'heli'}}
g.cars.push(heli)
const aim=Math.atan2(heli.x-me.x,heli.y-me.y)
const up=Math.atan2(heli.z-(me.z||0)-1.05,Math.hypot(heli.x-me.x,heli.y-me.y))
shoot(g,me,aim,0,0)
const flat=heli.hp
if(flat<100)fail('a flat shot hit a helicopter 14 m overhead - this test is not testing what it thinks')
shoot(g,me,aim,0,up)
if(!(heli.hp<flat))fail('aiming the crosshair straight at a helicopter 14 m overhead ('+(up*57.3).toFixed(0)
 +' degrees up) still does not hit it - which is exactly what Robert reported')
const damage=(flat-heli.hp).toFixed(1)

// A helicopter is normally not overhead but away across the city, and it is a moving target you are
// tracking by eye. Aim that is a degree or two off has to still connect, or shooting one down is a
// matter of luck - which is why an aircraft gets a more generous target box than a car on the road.
const far={x:me.x+26,y:me.y+14,z:16,a:0,who:'air',hp:100,p:{w:3.4,l:9,cls:'heli'}}
g.cars.push(far)
const fAim=Math.atan2(far.x-me.x,far.y-me.y)
const fUp=Math.atan2(far.z-(me.z||0)-1.05,Math.hypot(far.x-me.x,far.y-me.y))
shoot(g,me,fAim+0.075,0,fUp+0.05)       // about five degrees off, which a car's box would not forgive
if(far.hp>=100)fail('a helicopter 30 m away, aimed at within five degrees, was missed entirely - an '
 +'aircraft needs a more generous target box than a car, or hitting one is luck')

// AND IT HAS TO REACH. Robert on v218, after the aim became three-dimensional: "i still cant shoot
// down a plan even in version 218 nothing happens when i shoot seveeral shots it it". He was right,
// and the aim was no longer the problem - a shot reached 34 METRES. A police helicopter cruises at
// 14 m and is usually further than that away across the ground; a plane is higher still. The bullet
// stopped short however well he aimed. Pointing it at the thing was necessary and not sufficient.
const {autos}=await import('../city/physics.js')
for(const [what,away,alt] of [['a plane 40 m off',34,22],['a helicopter 60 m off',58,16],['one overhead',4,14]]){
 const t={x:me.x+away,y:me.y+8,z:alt,a:0,who:'traffic',hp:100,p:autos.plane}
 g.cars.push(t)
 const aa=Math.atan2(t.x-me.x,t.y-me.y),uu=Math.atan2(t.z-1.05,Math.hypot(t.x-me.x,t.y-me.y))
 shoot(g,me,aa+0.07,0,uu+0.05)      // five degrees out, as tracking something moving by eye is
 if(t.hp>=100)fail(what+' was missed entirely with aim five degrees out - either the shot cannot reach '
  +'it or an aircraft is still given a car\u2019s target box')
}
// and the GROUND range must not have come up with it: 34 m through a street, with walls and traffic in
// the way, is deliberate, and every fight on foot is balanced around it
if(!/RANGE=34/.test(walker))fail('the ground range has changed - that rebalances every fight on foot')
const {AIR_RANGE}=await import('../city/walker.js')
const {AIR}=await import('../city/air.js')
if(!(AIR_RANGE>AIR.gun*.8))fail('your gun reaches '+AIR_RANGE+' m and the police helicopter\u2019s reaches '
 +AIR.gun+' m. It can shoot you from far outside the range you can shoot back, which is exactly what '
 +'Robert described - he was being fired on by something he could not reach.')
if(AIR_RANGE>AIR.gun)fail('your gun now outranges the helicopter\u2019s ('+AIR_RANGE+' vs '+AIR.gun
 +' m) - it should still have the edge; the point was to be able to fight back, not to win from safety')
if(!/if\(!flies&&along>RANGE\)continue/.test(walker))
 fail('ground targets are no longer held to 34 m, so the air reach leaks into street fighting')
if(!/a\.p\.l\*\.55/.test(walker))fail('an aircraft is sized by its width again - a plane\u2019s w is 1.9 m, '
 +'which is its fuselage and not its wingspan')

// and a shot aimed at the sky must not hit a car at your feet
const car={x:me.x+3,y:me.y,z:0,a:0,who:'traffic',hp:100,p:{w:1.8,l:4.4,cls:'car'}}
g.cars.push(car)
shoot(g,me,Math.atan2(car.x-me.x,car.y-me.y),0,1.2)
if(car.hp<100)fail('a shot aimed 69 degrees up still hit a car on the ground 3 m away')

// --- THE PARALLAX ------------------------------------------------------------------------------
// Robert, on the chase camera: "theres a gltich where the place im aiming and the place the bullet
// is landing is not the same, its like the bullet isnt going dirtectly where the crosshair is".
//
// Nothing about the heading was wrong, which is why every angle check above passed while he was
// watching his shots land beside what he was pointing at. The crosshair is the centre line of a
// camera 4.4 m BEHIND his shoulder and 1.25 m to the RIGHT of it; the gun is at the shoulder. Two
// parallel lines a metre apart never meet, so the miss was the same metre at every range.
//
// This fires at a target sitting exactly on the camera's line and nowhere near the gun's heading.
{
 const eye={x:me.x-1.0,y:me.y-4.3,z:(me.z||0)+1.9,t:g.t}
 // a car straight out in front of the EYE, 20 m along its line - which the old code, firing that
 // heading from the muzzle, would have passed a metre to the side of
 const look=Math.atan2(0,1)
 const aimA=0                              // due north, in this game's atan2(x,y) terms
 const tgt={x:eye.x,y:eye.y+20,z:0,a:0,who:'traffic',hp:100,p:{w:1.8,l:4.4,cls:'car'}}
 g.cars.push(tgt)
 g.eye={[me.id]:eye}
 shoot(g,me,aimA,0,0)
 if(tgt.hp>=100)fail('a car dead on the crosshair\u2019s line was missed: the shot is still fired along '
  +'the heading from the muzzle, which runs parallel to that line about a metre to its left')
 const withEye=100-tgt.hp
 // and with no eye - a flat view, the crew, these tests - it must behave exactly as it always did
 tgt.hp=100;delete g.eye
 shoot(g,me,aimA,0,0)
 if(tgt.hp<100)fail('this test proves nothing: the gun\u2019s own heading already hit the target, so the '
  +'parallax it is meant to measure is not there')
 // a stale eye is worse than none: in a flat view there is no shoulder camera at all
 tgt.hp=100;g.eye={[me.id]:{...eye,t:g.t-5}}
 shoot(g,me,aimA,0,0)
 if(tgt.hp<100)fail('a five-second-old camera position is still being aimed through')
 delete g.eye
 var parallax=withEye.toFixed(0)
}

console.log('shooting: a helicopter 14 m up takes '+damage+' damage when aimed at and nothing when aimed '
 +'flat; a shot aimed at the sky misses a car at your feet · the crosshair pitch reaches the shot through the whitelist, the shot leaves at '
 +'an angle and tests targets in 3D with aircraft as targets, walls are walked in 3D, the gun fires at '
 +'the point under the crosshair rather than along its heading (a car on that line 20 m out takes '
 +parallax+' damage where the bare heading misses it), and the shot is '
 +flashes+' pieces with sparks and a flash · the renderer reads colour and width')
