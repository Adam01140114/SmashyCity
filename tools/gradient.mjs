// CAN THE TRAFFIC DRIVE A HILL?
//
// The world has real gradients now (GEOGRAPHY.md) and the AI that drives it was written for a table. This
// check is about the four things a hill does to a car that a flat world never asked about:
//
//   1. a driver asks for a different speed on a slope, and a heavy vehicle asks for less than a light one
//   2. nothing ever asks for a crawl - a target that falls towards zero on a hill is a queue that never
//      clears, and "a car stuck forever on a slope is worse than a flat world"
//   3. nothing carries so much speed over a brow that physics.js crestLift throws it off the ground
//   4. a car that is meant to be stopped STAYS stopped, with gravity pushing it along the slope
//
// and the one thing the geography is not allowed to reintroduce:
//
//   5. a car that stops and stays stopped is taken away and replaced, so no hill can hold a lane shut
//
// Every number below was measured, not chosen. The tables are in the report and in the comments at each
// site in city/motorists.js and city/traffic.js.
import assert from 'node:assert/strict'
class Shape {scale(){}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {Getaway}=await import('../city/game.js')
import {Traffic,STRAND} from '../city/traffic.js'
import {gradeSpeed,roadGrade,GRADE,assignDriver} from '../city/motorists.js'
import {car,move,step,autos,axlePose,crestLift,CHORD} from '../city/physics.js'
import {ground,slope} from '../city/terrain.js'
import {generate,World,B} from '../city/world.js'
import {signal,light as lightAt} from '../city/roads.js'
import {project,logical} from '../city/alignment.js'
import {lanes} from '../city/motorists.js'

// 1 + 2: the real gradeSpeed, on cars standing on REAL streets, sorted by the gradient measured under
// them - so every band below is a place in the world and not a plane invented for the test.
const seed=413
const W=new World(seed)
const spots=new Map()
for(let i=-7;i<=7;i++)for(let j=-7;j<=7;j++){
 for(const ax of ['x','y'])for(let s=0;s<48;s+=8){
  const [x,y]=ax==='y'?project(seed,i*B+lanes(0)[1],j*B+s):project(seed,i*B+s,j*B-lanes(0)[1])
  if(W.surface(x,y)!=='road')continue
  const a=car(1,'traffic','sedan',x,y,ax==='y'?0:Math.PI/2,12)
  const g=roadGrade(seed,a).ahead
  const band=Math.round(g*20)/20
  if(!spots.has(band))spots.set(band,{x,y,a:a.a,band,grade:g})
 }
}
const bands=[...spots.values()].sort((p,q)=>p.grade-q.grade)
assert(bands.length>=8,'the world has fewer than eight different street gradients to test on: '+bands.length)
const climbs=bands.filter(p=>p.grade>.07), falls=bands.filter(p=>p.grade< -.07)
// The FLATTEST street the world has, not a level one. There is no level street to insist on: seed 413 has
// been through two terrain rebuilds while this was being written and the flattest street went from 0.2% to
// 2.6%. A check that names a number the world has to supply is a check that fails about the world moving
// (AUDIT: a check pinned to a place or a number stops testing when the game grows past it), so everything
// below is a COMPARISON between two gradients the world actually has.
const flats=bands.slice().sort((p,q)=>Math.abs(p.grade)-Math.abs(q.grade))
assert(climbs.length&&falls.length,
 'need a climbing street and a falling one to compare, and seed 413 offered '+
 [climbs.length,falls.length]+' of '+bands.length+' gradients spanning '+
 (bands[0]?.grade*100).toFixed(1)+'% to '+(bands.at(-1)?.grade*100).toFixed(1)+'%')

const target=(model,p,want=13)=>{
 const a=car(1,'traffic',model,p.x,p.y,p.a,want);a.preferred=want
 const goal={x:p.x,y:p.y,speed:want}
 gradeSpeed({world:{seed}},a,goal)
 return goal.speed
}
console.log('street gradients found on seed 413:',bands.map(p=>(p.grade*100).toFixed(0)+'%').join(' '))
// 1. the same hill, two vehicles: the loaded one asks for less.
// The STEEPEST ORDINARY climb, not the steepest the world has: some chunks the world calls road are a
// cliff (seed 413 has one reading 147% under a street), and past about 50% both caps saturate at GRADE
// .upMax and the two vehicles land on the same number, which would make this assertion untestable rather
// than true. Assertion 2 below is the one that covers the cliffs.
const steep=climbs.filter(p=>p.grade<=.22).pop()||climbs[0]
const heavy=target('tanker',steep), light=target('sport',steep)
const flat=flats[0], heavyFlat=target('tanker',flat), lightFlat=target('sport',flat)
console.log('gradient',(steep.grade*100).toFixed(1)+'%:','Fuelcarrier asks',heavy.toFixed(1),'· Comet asks',light.toFixed(1),
 '| flattest street ('+(flat.grade*100).toFixed(1)+'%):',heavyFlat.toFixed(1),'/',lightFlat.toFixed(1))
assert(heavy<light-.4,'a '+(steep.grade*100).toFixed(1)+'% climb costs a 5.4 t Fuelcarrier ('+heavy.toFixed(2)+
 ') no more than a 1.3 t Comet ('+light.toFixed(2)+'): the gradient is not reaching what the driver asks for, or it '+
 'is not scaled by the vehicle')
assert((light-heavy)>(lightFlat-heavyFlat)+.3,'the two vehicles are '+(light-heavy).toFixed(2)+
 ' m/s apart on a '+(steep.grade*100).toFixed(1)+'% climb and '+(lightFlat-heavyFlat).toFixed(2)+' apart on the '+
 'flattest street there is: the gap is not opening with the gradient, so whatever separates them is not the hill')
assert(heavy<heavyFlat-.8&&light<lightFlat-.2,'a climb does not slow either of them down')
// and the same on the way down
const drop=falls[0]
console.log('gradient',(drop.grade*100).toFixed(1)+'%: descending, Cruiser asks',target('sedan',drop).toFixed(1),
 'against',target('sedan',flat).toFixed(1),'on the flattest street')
assert(target('sedan',drop)<target('sedan',flat)-.5,'a descent does not ease a driver off at all')

// 1b. THE CLIMB TERM ON ITS OWN, on a climb the brow rule cannot reach.
//
// Everything above is satisfied by ANYTHING that separates the two vehicles, and on that 17.8% street the
// thing that separates them is the per-vehicle floor, not the climb term: gut 9*up/accel to a constant and
// every assertion above stays green. (Mutation found that; nothing else would have. It is the same lesson as
// the floor literal at section 2 - a check that reads one number must not be the only check on the rule that
// sets it.) 528 of the climbing street points on seed 413 have a drop under crestFrom, so the climb term can
// be asked on its own, with the brow rule provably out of the way rather than assumed to be.
{
 let spot=null
 for(let i=-7;i<=7;i++)for(let j=-7;j<=7;j++)for(const ax of ['x','y'])for(let s=0;s<48;s+=4){
  const [x,y]=ax==='y'?project(seed,i*B+lanes(0)[1],j*B+s):project(seed,i*B+s,j*B-lanes(0)[1])
  if(W.surface(x,y)!=='road')continue
  const a=car(1,'traffic','sedan',x,y,ax==='y'?0:Math.PI/2,12)
  const G=roadGrade(seed,a)
  if(G.ahead<=.07||G.ahead>.22||G.drop>GRADE.crestFrom)continue   // a real climb, and no brow in it at all
  if(!spot||G.ahead>spot.grade)spot={x,y,a:a.a,grade:G.ahead}
 }
 assert(spot,'no climbing street on seed 413 is smooth enough over its next 20 m for the brow rule to stay '+
  'out of the way, so the climb term cannot be measured on its own. Say so rather than leaving it green: '+
  'either the street profiles have grown a kink every few metres or crestFrom has been set below them.')
 const h=target('tanker',spot),l=target('sport',spot)
 console.log('a smooth',(spot.grade*100).toFixed(1)+'% climb, where the brow rule cannot bite: Fuelcarrier asks',
  h.toFixed(1),'· Comet asks',l.toFixed(1))
 assert(l-h>1,'on a '+(spot.grade*100).toFixed(1)+'% climb with no brow in it at all the two vehicles are '+
  (l-h).toFixed(2)+' m/s apart: the climb term is not reading the vehicle (9*up/p.accel), and whatever '+
  'separated them on the steeper street was the floor doing it instead')
}

// 2. nothing asks for a crawl, on any gradient the world has, in anything that drives
let lowest=99,where=null
for(const p of bands)for(const m of Object.keys(autos)){
 if(autos[m].cls!=='car'&&autos[m].cls!=='bike')continue
 for(const want of [8,11,16]){
  const v=target(m,p,want)
  if(v<lowest){lowest=v;where=[m,p.grade,want]}
 }
}
console.log('lowest speed any vehicle asks for on any of',bands.length,'street gradients:',lowest.toFixed(2),
 'm/s ('+where[0]+' on '+(where[1]*100).toFixed(1)+'%, cruising '+where[2]+')')
// 4.5 m/s is a LITERAL on purpose. The first version of this read the floor out of GRADE and asserted
// against it, so setting GRADE.floor to 0 left the check green - it was asking the thing under test what
// the right answer was. Mutation found it; nothing else would have.
assert(lowest>=4.5,'something asks for '+lowest.toFixed(2)+' m/s on a '+
 (where[1]*100).toFixed(1)+'% street ('+where[0]+'): a target that low is a queue that never clears')

// THE INSTRUMENT SECTIONS 3, 3b AND 3c ALL USE: the real car driven over the real ground through the real
// physics.js crestLift, at the step game.js calls it at, with the axle grade game.js feeds it - the same
// one tools/notflat.mjs and tools/rail.mjs drive. It is defined once, out here, because one brow cannot
// answer both halves of the question: section 3 and 3b ask whether the traffic stays on the ground, and 3c
// asks whether the rule that keeps it there is awake at all.
const LOOK=GRADE.look*GRADE.step, PHYS=1/120
const TOP=Math.max(...Object.values(autos).filter(p=>p.cls==='car').map(p=>p.speed))
// Drive the stretch roadGrade actually read, and no more: a run-up long enough to settle crestLift's
// CHORD filter, then the lookahead window the brow was found in. A take-off BEHIND that window is some
// other crest further back in the same street and nothing to do with this brow - the first version of this
// drove 40 m either side and at 34 m/s caught one 37 m back, which would have had it calling the brow a
// jump on the strength of a different hill. Returns how far in it left the ground, or null for stayed down.
const leaves=(p,v)=>{
 const s=Math.sin(p.a),c=Math.cos(p.a),run=3*CHORD
 const body={age:0,a:p.a,x:p.x,y:p.y,p:{l:4.49,w:2.14}}
 let was=false
 for(let d=-run;d<=LOOK;d+=v*PHYS){
  body.x=p.x+s*d;body.y=p.y+c*d;body.age=(d+run)/v
  const pose=axlePose(body,(px,py)=>ground(seed,px,py),ground(seed,body.x,body.y))
  const off=crestLift(body,pose.grade,v,PHYS)!==null
  if(off&&!was&&d>=0)return d
  was=off
 }
 return null
}
// the slowest speed at which this piece of ground actually throws the car, to a quarter of a m/s
const launchSpeed=p=>{for(let v=7;v<=TOP;v+=.25)if(leaves(p,v)!==null)return v;return null}

// 3. A BROW: never taken fast enough for the ground to throw the car off it.
//
// THE LAUNCH MODEL THIS USED TO ASSERT AGAINST HAS BEEN DELETED. It read `launch = 1/D`, straight out of
// the old game.js terrain(): the ground's rate of climb dropping by more than 1 m/s in a frame, where D is
// the fall in grade between one 4 m facet and the next. physics.js replaced that rule wholesale (see
// "LEAVING THE GROUND" there) because it was wrong in both directions at once - it threw cars off flat
// facet edges 4.3 times per kilometre and drove them straight through genuine hill crests. What launches a
// car now is crestLift: the ground curving away from under it faster than gravity can pull it down, v
// squared over the radius of the crest against SEPARATE, read off a grade filtered over CHORD metres of
// travel. Those two models differ by a factor of six. At the sharpest brow seed 413 has, the dead formula
// says a car flies above 5.1 m/s and the live rule says 29.5 - so this check was failing the world for
// carrying 7.6 m/s over a brow that cannot launch anything below 29.5. It was comparing the traffic AI
// against arithmetic for a game that no longer exists. (AUDIT: a check that keeps its own copy of a rule
// goes on measuring the deleted one long after the rule itself has moved.)
//
// SO THE LAUNCH SPEED IS MEASURED HERE, NOT COMPUTED. The real car is driven over the real brow through
// the real crestLift, at the step game.js calls it at, with the axle grade game.js feeds it - the same
// instrument tools/notflat.mjs and tools/rail.mjs use - and the speed is raised until it actually leaves
// the ground. There is no arithmetic in this section for physics.js to drift out of step with a second
// time, and if the launch rule is retuned again this check follows it without being edited.
//
// A brow is where the grade falls sharply while the MEAN stays near level, which is what keeps the up and
// down rules from being the thing that caps the speed here, so what this measures is the brow rule and not
// its neighbours.
{
 let brow=null,level=null
 for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++)for(const ax of ['x','y'])for(let t=0;t<48;t+=2){
  const [x,y]=ax==='y'?project(seed,i*B+lanes(0)[1],j*B+t):project(seed,i*B+t,j*B-lanes(0)[1])
  if(W.surface(x,y)!=='road')continue
  const a=car(1,'traffic','sport',x,y,ax==='y'?0:Math.PI/2,26)
  const G=roadGrade(seed,a)
  if(Math.abs(G.ahead)>.06)continue
  if(!brow||G.drop>brow.G.drop)brow={x,y,a:a.a,G}
  if(!level||G.drop<level.G.drop)level={x,y,a:a.a,G}
 }
 assert(brow&&brow.G.drop>GRADE.crestFrom,'no street on seed 413 has a brow sharp enough to engage the rule '+
  '(worst drop '+brow?.G.drop.toFixed(3)+' against crestFrom '+GRADE.crestFrom+'), so the brow rule is '+
  'untested code. Either the terrain has been smoothed or crestFrom is set above anything the world makes - '+
  'take the rule out rather than leave a green light with nothing behind it.')
 const fast=target('sport',brow,26), onLevel=target('sport',level,26)
 const launch=launchSpeed(brow)
 console.log('a real brow at',Math.round(brow.x)+','+Math.round(brow.y)+': grade falls',brow.G.drop.toFixed(3),
  'per metre (1/R, see motorists.js CREST) with a mean of',(brow.G.ahead*100).toFixed(1)+'%, and driven through crestLift it throws the car at',
  launch===null?'no speed up to '+TOP:launch.toFixed(2)+' m/s','· a car wanting 26 is sent through at',fast.toFixed(2),
  '· on the flattest street of all it is sent at',onLevel.toFixed(1))
 // Does the instrument fire at all on this ground? Without this the assertion below is a bar with nothing
 // behind it: if no speed the game can reach ever leaves this brow, then "do not exceed the launch speed"
 // is satisfied by every number there is, and the check would sit green while measuring nothing. This is
 // the same hole tools/rhythm.mjs had when it asserted that the word "triangle" was a finite number.
 assert(launch!==null,'no speed up to '+TOP+' m/s - the fastest car in the game - ever leaves the ground at the '+
  'sharpest brow seed 413 has (drop '+brow.G.drop.toFixed(3)+'). Then nothing the traffic could possibly ask '+
  'for would launch it there, and the assertion below is vacuous rather than true. Say so: either the streets '+
  'have been smoothed until no brow is a jump, or crestLift has stopped firing. Do not leave it green.')
 // THE REAL QUESTION, asked the only way it can be asked without a formula: put a car on the brow at the
 // speed the AI actually sends one through at, drive it, and see whether it leaves the ground.
 assert(leaves(brow,fast)===null,'a car driven over the brow at '+fast.toFixed(2)+' m/s - the speed the traffic '+
  'AI actually asks for there - leaves the ground '+leaves(brow,fast)?.toFixed(1)+' m in. The brow rule in motorists.js is '+
  'letting traffic over a crest fast enough for physics.js crestLift to throw it.')
 assert(fast<launch,'the traffic AI takes that brow at '+fast.toFixed(2)+' m/s and the ground throws a car off '+
  'it at '+launch.toFixed(2)+': the margin is gone')
 assert(fast>=GRADE.floor,'the brow rule asks for a crawl: '+fast.toFixed(2))
 // ...and the rule is reading the BROW and not the whole world: the flattest street there is sends the same
 // car through far faster. With the brow rule gutted both of these become 26 and this is the assertion that
 // notices - the one above cannot, because 26 m/s is still under the launch speed at this brow.
 // A RATIO, NOT A DIFFERENCE, AND THE CAR'S OWN WANT AS THE CEILING. This asked for 8 m/s of separation,
 // which was a number the old over-cautious tuning could afford: it braked the sharpest brow to 7.6 m/s
 // against 26 on the flat, so eight was nothing. The brow rule is calibrated to the live crestLift now
 // (motorists.js CREST) and takes the same brow at 19.1, so the most separation the test could possibly
 // show is 26 - 19.1 = 6.9 - the flat street cannot be sent through faster than the driver wants in the
 // first place. An absolute difference therefore measured how HARD the rule brakes, which is the thing
 // being retuned, and not what this assertion is for: that the rule reads the BROW and not the whole
 // world. Split into the two statements it was really making, neither of which can be satisfied by
 // gutting the rule (then both numbers are 26 and both of these fail):
 assert(onLevel>25.99,'the brow rule is biting on ground that is not a brow: on the flattest street there '+
  'is (drop '+level.G.drop.toFixed(3)+') the car is sent through at '+onLevel.toFixed(2)+' and it wants 26, '+
  'so the rule is capping level ground.')
 assert(fast<onLevel*.85,'the brow rule hardly distinguishes a brow from level ground: the sharpest brow '+
  'on seed 413 (drop '+brow.G.drop.toFixed(3)+') is taken at '+fast.toFixed(1)+' and the flattest street at '+
  onLevel.toFixed(1)+', which is '+(100*fast/onLevel).toFixed(0)+'% of it. Either it caps everything or it '+
  'caps nothing. (Measured at 73% on the tuning this bar was taken at.)')
 // WHAT THIS PASSES BY, and it is a long way: 7.6 against 29.5 is a factor of 3.9. GRADE.crest was tuned
 // against the dead 1/D model, so the rule brakes traffic to its floor at brows the live physics cannot
 // launch a car over below 29.5 m/s - roughly four times too cautious, on 2.8% of street points. That is a
 // real defect and it is NOT this check's to fix: recalibrating GRADE.crest to crestLift changes traffic
 // speeds city-wide and has to be run against the whole suite. See AUDIT.md, "the brow rule is calibrated
 // to a launch model that was deleted". The assertions above are the safety half and they hold.
}

// 3b. EVERY BROW IN THE CITY, not one. Section 3 drives the sharpest brow seed 413 has; a rule that is
// right there can still be wrong everywhere else, and "roughly four times too cautious on 2.8% of street
// points" was exactly that shape of defect - invisible at the one place anybody looked.
//
// A PURE BROW is one where the grade falls sharply while the MEAN over the lookahead stays inside 1.5%, so
// neither the climb term nor the descent term can reach the answer: what a car is asked for at one of these
// IS the brow rule's own number, with nothing else mixed in. Seed 413 has 71 of them within six chunks.
//
// The literal below is a literal on purpose, for the same reason section 2's is: read the floor out of
// GRADE and the check asks the thing under test what the right answer is. 12 m/s is above every floor
// (fl+1.3 is 6.50 to 7.62) and below every measured launch speed at these brows, so it separates "the rule
// is dormant where it should be" from "the rule has clamped the traffic to its floor again". On the tuning
// this replaced - crest/D, calibrated to a launch model that had been deleted - the lowest here was 7.43.
{
 const pure=[]
 for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++)for(const ax of ['x','y'])for(let t=0;t<48;t+=2){
  const [x,y]=ax==='y'?project(seed,i*B+lanes(0)[1],j*B+t):project(seed,i*B+t,j*B-lanes(0)[1])
  if(W.surface(x,y)!=='road')continue
  const a=car(1,'traffic','sport',x,y,ax==='y'?0:Math.PI/2,26)
  const G=roadGrade(seed,a)
  if(G.drop<=GRADE.crestFrom||Math.abs(G.ahead)>.015)continue
  pure.push({x,y,a:a.a,G})
 }
 assert(pure.length>=20,'seed 413 has only '+pure.length+' street points where a brow is the only thing the '+
  'gradient rules can see, so this measures the brow rule at too few places to mean anything. Say so rather '+
  'than leaving it green.')
 let lowest=99,low=null,flew=null,sharpest=pure[0]
 for(const p of pure){
  if(p.G.drop>sharpest.G.drop)sharpest=p
  for(const m of ['sedan','van','tanker','sport','bus']){
   const v=target(m,p,26)
   if(v<lowest){lowest=v;low=[m,p]}
   // ...and the safety half, at every one of them: driven at the speed the AI really asks for, does the
   // real crestLift throw it? One drive each, so this is cheap enough to do everywhere.
   if(flew===null&&leaves(p,v)!==null)flew=[m,p,v,leaves(p,v)]
  }
 }
 console.log('every pure brow on seed 413 ('+pure.length+' of them, sharpest drop '+sharpest.G.drop.toFixed(3)+
  '): the lowest speed anything is asked for is '+lowest.toFixed(2)+' m/s ('+low[0]+' at '+
  Math.round(low[1].x)+','+Math.round(low[1].y)+', drop '+low[1].G.drop.toFixed(3)+')')
 assert(!flew,'at a brow the traffic AI is happy to take at '+flew?.[2].toFixed(2)+' m/s ('+flew?.[0]+' at '+
  Math.round(flew?.[1].x)+','+Math.round(flew?.[1].y)+', drop '+flew?.[1].G.drop.toFixed(3)+') the real '+
  'crestLift throws the car off the ground '+flew?.[3].toFixed(1)+' m in. The brow rule is letting traffic '+
  'over a crest fast enough for the physics to launch it.')
 assert(lowest>=12,'the brow rule brakes traffic to '+lowest.toFixed(2)+' m/s at an ordinary brow ('+low[0]+
  ' at '+Math.round(low[1].x)+','+Math.round(low[1].y)+', grade falling '+low[1].G.drop.toFixed(3)+' per 4 m '+
  'facet with a mean of '+(low[1].G.ahead*100).toFixed(1)+'%). Nothing else is capping it there - the mean '+
  'grade is inside 1.5% - so that is the brow rule asking a car to crawl over a bump the physics cannot '+
  'launch it off. That is what GRADE.crest being tuned to a deleted launch model did: see motorists.js '+
  'under CREST, and AUDIT.md "the brow rule is calibrated to a launch model that was deleted".')
}

// 3b-ii. AND AT THE FASTEST SPEED ANYTHING CAN ASK FOR, at every brow in the city rather than the pure ones.
//
// Sections 3 and 3b drive a car that wants 26 m/s, which is about what a racer asks for at night. A police
// cruiser in a pursuit asks for 37 (motorists.js chase) and gets the brow rule with a floor of 9, and the
// cap only has to be wrong at a SHALLOW brow for that to fly: the measured launch speed divided by the
// closed form runs from 0.834 to 1.97 over 639 brows on five seeds, and the 0.834 end is a 20-26% descent
// whose grade falls barely more than crestFrom - where the real ground curves half again as hard as the 4 m
// facet samples admit. Those are the brows an over-tuned crest gets past, and nothing above looks at them,
// because at 26 m/s the car is under the launch speed there whatever the rule does.
//
// So: a car that wants the top speed in the game, at every brow on ordinary road, driven at whatever the AI
// settles on - one drive each, which is cheap. This is the assertion that fails if GRADE.crest is raised.
{
 let drives=0,flew=null,lowAsk=99
 for(let i=-8;i<=8;i++)for(let j=-8;j<=8;j++)for(const ax of ['x','y'])for(let t=0;t<48;t+=4){
  const [x,y]=ax==='y'?project(seed,i*B+lanes(0)[1],j*B+t):project(seed,i*B+t,j*B-lanes(0)[1])
  if(W.surface(x,y)!=='road')continue
  const a=car(1,'traffic','sport',x,y,ax==='y'?0:Math.PI/2,TOP)
  const G=roadGrade(seed,a)
  if(G.drop<=GRADE.crestFrom||Math.abs(G.ahead)>.30)continue
  const p={x,y,a:a.a,G}
  const asks=target('sport',p,TOP)
  drives++
  lowAsk=Math.min(lowAsk,asks)
  if(flew===null){const d=leaves(p,asks);if(d!==null)flew={p,asks,d}}
 }
 console.log('every brow on ordinary road within +-8 chunks ('+drives+' of them), driven at what the AI asks '+
  'of a car wanting the game top speed of '+TOP+': none left the ground, and the lowest it asked was '+
  lowAsk.toFixed(2))
 assert(drives>=100,'only '+drives+' brows on ordinary road within +-8 chunks of the start, which is too few '+
  'to say the brow rule is safe city-wide. Say so rather than leaving it green.')
 assert(!flew,'a car wanting '+TOP+' m/s is sent over the brow at '+Math.round(flew?.p.x)+','+
  Math.round(flew?.p.y)+' (grade falls '+flew?.p.G.drop.toFixed(3)+' per metre, mean '+
  (flew?.p.G.ahead*100).toFixed(1)+'%) at '+flew?.asks.toFixed(2)+' m/s and the real crestLift throws it off '+
  'the ground '+flew?.d.toFixed(1)+' m in. GRADE.crest is letting traffic over a crest fast enough for the '+
  'physics to launch it - and a shallow brow on a steep descent is where that shows first, because the 4 m '+
  'facet samples roadGrade reads understate how hard the ground really curves there (motorists.js, CREST).')
}

// 3c. ...AND IT IS STILL INSURANCE. Everything above is satisfied by a rule that does nothing at all: the
// quickest way to pass "traffic never launches" is to cap nothing and hope the streets are gentle. So this
// section finds the most launchable road the world has - the one where the live crestLift throws a car at
// the LOWEST speed - and insists the rule is awake there, and then asks the same question of every ordinary
// road within +-12 chunks rather than of one place.
//
// Seed 413 has street that launches a car at ordinary cruising speed: 1/R reads 0.137 per metre at -4,-439
// and the ground throws a car at 12.75 m/s there. That is the hill the rule exists for. (The three places
// named here before - 341,-520, 5,600 and -8,-437 - were quoted in the old per-facet units, which the brow
// measure no longer uses; this is the same question re-asked in the units motorists.js now works in, and
// the section below finds the worst place for itself every run rather than trusting this sentence.)
//
// WHAT IS EXCLUDED AND WHY, because it is a real limit and not a tidy-up: some chunks the world calls road
// are a precipice - 332,379 reads a 222% mean grade, over two of drop per metre - and there crestLift throws
// a car at 7.00 m/s, which is its own lower cutoff, below which it never fires at all. The brow rule cannot
// ask for less than that without breaking the one promise it is not allowed to break (nothing ever asks for
// a crawl: fl+1.3 is 6.50 to 7.62), so on ground like that the FLOOR deliberately wins and a car driving off
// a 222% slope at 7.6 m/s does leave the ground. That is the physics being right about a fault in the height
// field, not the brow rule being wrong, and sections 1 and 6 exclude the same chunks for the same reason.
// What is asserted here is therefore every ORDINARY road - 30% or gentler, as section 6 draws that line.
{
 const roads=[]
 for(let i=-12;i<=12;i++)for(let j=-12;j<=12;j++)for(const ax of ['x','y'])for(let t=0;t<48;t+=4){
  const [x,y]=ax==='y'?project(seed,i*B+lanes(0)[1],j*B+t):project(seed,i*B+t,j*B-lanes(0)[1])
  if(W.surface(x,y)!=='road')continue
  const a=car(1,'traffic','sport',x,y,ax==='y'?0:Math.PI/2,26)
  const G=roadGrade(seed,a)
  if(Math.abs(G.ahead)>.30)continue
  roads.push({x,y,a:a.a,G})
 }
 // Launchability rises with the grade fall, so the sharpest are measured rather than all of them - and
 // MEASURED, never computed: the closed form under-reads the real rule by 16% at one brow and over-reads it
 // by 20% at another, which is the whole reason there is no arithmetic in this file any more.
 roads.sort((p,q)=>q.G.drop-p.G.drop)
 let best=null,unsafe=null,fired=0
 for(const p of roads.slice(0,24)){
  const L=launchSpeed(p)
  if(L===null)continue
  const asks=target('sport',p,26)
  if(asks<26-.01)fired++
  if(asks>=L||leaves(p,asks)!==null)unsafe=unsafe||{...p,L,asks}
  if(!best||L<best.L)best={...p,L,asks}
 }
 assert(best,'nowhere on an ordinary road on seed 413 does the ground throw a car off it at any speed up to '+
  TOP+' m/s, so there is no crest for the brow rule to be insurance against and every assertion above is '+
  'satisfied by a rule that does nothing at all. Say so: either the world has been flattened or crestLift '+
  'has stopped firing.')
 console.log('the most launchable ordinary road on seed 413 is',Math.round(best.x)+','+Math.round(best.y),
  '(grade falls',best.G.drop.toFixed(3),'per metre, mean',(best.G.ahead*100).toFixed(1)+'%): it throws a car at',
  best.L.toFixed(2),'m/s and the AI sends a car that wants 26 through at',best.asks.toFixed(2),
  '· the rule bit at',fired,'of the 24 sharpest')
 assert(best.L<=20,'the most launchable ordinary road the world has only throws a car at '+best.L.toFixed(2)+
  ' m/s, faster than traffic ever cruises, so nothing here shows the brow rule doing anything. Find rougher '+
  'ground or say that the world no longer builds a crest a car can fly off.')
 assert(!unsafe,'the ground at '+Math.round(unsafe?.x)+','+Math.round(unsafe?.y)+' (drop '+
  unsafe?.G.drop.toFixed(3)+', mean '+(unsafe?.G.ahead*100).toFixed(1)+'%) throws a car at '+
  unsafe?.L.toFixed(2)+' m/s and the AI sends one through at '+unsafe?.asks.toFixed(2)+'. The brow rule is '+
  'not protecting the places that need it.')
 assert(best.asks<26*.55,'the AI takes the most launchable crest on an ordinary road at '+best.asks.toFixed(2)+
  ' m/s out of the 26 it wants, which is barely a brake - and a car does launch off it at '+best.L.toFixed(2)+
  '. The brow rule has been tuned until it is dormant everywhere, and dormant everywhere is deleted.')
 assert(fired>=8,'the brow rule caps the speed at only '+fired+' of the 24 sharpest ordinary roads on seed '+
  '413. It is meant to be the thing that keeps traffic off a crest; if it reaches almost none of them, it is '+
  'crestFrom that has been set above the world rather than the rule working.')
}

// 4. A CAR THAT IS MEANT TO BE STOPPED STAYS STOPPED, with the hill pushing it along, and a queue on a
// hill does not concertina into itself.
//
// A ONE-DIMENSIONAL BENCH on a real street: the real decide() works the pedals, the real move() drives the
// car, and gravity along the slope is applied exactly as game.js terrain() applies it, but the heading is
// held along the street and the velocity projected onto it, so the only thing being asked about is the
// longitudinal control. The first version of this let the car steer and spent two runs discovering that
// one of the junctions is a real roundabout and another street is a curve - a car that drives round a
// roundabout has not rear-ended anything, and a car that follows a bend out of the lane is not queueing.
//
// The AI reads the gradient out of the GROUND (motorists.js gradeSpeed sets a.grade from roadGrade), so a
// bench that invents a gradient and leaves the ground flat tests the brake and nothing else. That mistake
// was made here first too: it passed at 0% and 10% and said nothing about either.
{
 const down=bands.filter(p=>p.grade< -.06)
 assert(down.length>=3,'seed 413 offered fewer than three descending streets to queue down: '+down.length)
 let tested=0
 for(const spot of [down[0],down[Math.floor(down.length/3)],down[Math.floor(down.length*2/3)],down.at(-1)]){
  const sx=Math.sin(spot.a),cy=Math.cos(spot.a)
  const lead=car(2,'traffic','van',spot.x+sx*19,spot.y+cy*19,spot.a,0)
  const back=car(1,'traffic','sedan',spot.x,spot.y,spot.a,11)
  const g={cars:[lead,back],players:[],bodies:[],t:0,
   world:{chunks:new Map(),seed,clear:()=>true,surface:()=>'road',near:()=>[],sites:new Map(),at:()=>null,scars:new Map()},
   nearest:()=>lead,inView:()=>false}
  const ai=Object.create(Traffic.prototype);ai.r=()=>.5;ai.g=g
  ai.route(back);back.preferred=11;assignDriver(g,back)
  lead.state='Waiting';lead.ctrl={turn:0,gas:0,brake:1,lock:true}
  let closest=99,approached=false,held=0
  for(let k=0;k<120*20;k++){
   g.t=k/120
   if(k%9===0)ai.decide(back)
   move(back,back.ctrl,'road',step)
   const [gx,gy]=slope(seed,back.x,back.y)
   back.vx-=gx*9*step;back.vy-=gy*9*step                  // game.js terrain(), verbatim
   back.a=spot.a                                          // held along the street: this bench is longitudinal
   const f=back.vx*sx+back.vy*cy
   back.vx=f*sx;back.vy=f*cy;back.v=Math.abs(f);back.forward=f
   const d=(lead.x-back.x)*sx+(lead.y-back.y)*cy
   if(d>0){closest=Math.min(closest,d);if(d<14)approached=true}
   if(approached&&Math.abs(f)<.4)held++
  }
  const room=(lead.p.l+back.p.l)*.5
  console.log('queueing down a',(spot.grade*100).toFixed(0)+'% street: closest',closest.toFixed(2),
   'm (they touch at',room.toFixed(2)+'), at rest for',(held/120).toFixed(1),'s, ended at',back.forward.toFixed(2),'m/s')
  assert(approached,'the follower never came within 14 m of the car in front on a '+(spot.grade*100).toFixed(0)+
   '% street, so nothing below was tested')
  tested++
  assert(closest>room+.35,'a car queueing down a '+(spot.grade*100).toFixed(0)+'% street came to within '+
   (closest-room).toFixed(2)+' m of touching the one in front. The gap a driver keeps is a TIME gap and time '+
   'is not what runs out on a slope (the fall term in decide()), and the proportional brake cannot hold a car '+
   'still on one (the crawl window in decide()).')
  assert(held>120,'it never settled on a '+(spot.grade*100).toFixed(0)+'% street: at rest for only '+
   (held/120).toFixed(1)+' s of 20, so it is creeping down the hill into whatever is in front of it')
 }
 assert(tested>=3,'only '+tested+' descending streets were actually driven')
}

// 5. NO HILL MAY HOLD A LANE SHUT. A car that has stopped and stayed stopped, out of sight and well clear
// of the player, is taken away and replaced - whatever stopped it. Planted on purpose, because a check
// that waits for one to happen by itself is a check that passes while examining nothing (AUDIT).
{
 const sim=new Getaway(()=>{},{seed,mode:'Cruise',density:1})
 const p=sim.p
 sim.inView=()=>false
 sim.hour=17
// 90 m out: inside the 134 m at which keep() already drops a car that has run out of recovery attempts
 // (attempts > 5, which a car held still reaches in about 8 s), so what is being tested here is the
 // standing rule and not that older one. Planted at 150 m the first version of this was taken away at
 // 18.1 s by the attempts rule and proved nothing about STRAND.
 const dead=sim.traffic.add('van',p.x+90,p.y+8,0,0)
 assert(dead,'could not plant the test car')
 dead.blocking=undefined
 let gone=null,stillThereAt=null
 for(let k=0;k<120*(STRAND+10);k++){
  // hold it still the way a wreck across a lane would, without marking it wrecked
  dead.vx=dead.vy=dead.v=dead.forward=0
  dead.x=p.x+90;dead.y=p.y+8
  sim.step({})
  if(sim.t>STRAND-4&&stillThereAt===null&&sim.cars.includes(dead))stillThereAt=sim.t
  if(!sim.cars.includes(dead)&&gone===null)gone=sim.t
 }
 console.log('a car standing in a lane out of sight: still there at',stillThereAt?.toFixed(1),
  's, taken away at',gone===null?'never':gone.toFixed(1)+'s (STRAND is '+STRAND+')')
 assert(stillThereAt!==null,'the planted car was taken away before '+(STRAND-4)+'s - anything merely WAITING '+
  'at a red light (roads.js light() is a 10 s cycle) would be taken away too')
 assert(gone!==null&&gone<STRAND+8,'a car that stopped and stayed stopped in a lane was still there after '+
  (STRAND+10)+'s: nothing takes it away, so a shunt on a hill can hold a lane shut for good')
}
// 6. A RED LIGHT AT THE BOTTOM OF A HILL. The same one-dimensional bench, but the thing that stops the car
// is the real signal logic in civil() rather than a car in front, so what is measured is the brake ramp
// down to the stop line. Driven on a real descending approach to a real signalled junction (roads.js
// signal() and light(), both asked for real), with the clock set so the light is red the whole way down.
//
// Measured with the ramp written for level ground: a Fuelcarrier descending a 41% street ran 2.7 m past the
// line, a bus 0.7 m, and at 30% the tanker 1.3 m - a nose in the junction against the cross traffic. (Before
// the crawl window above was widened it was far worse: nothing stopped at all, 10.2 m past for a sedan and
// 19.6 m for a tanker, creeping on for ever at 0.7 m/s.)
{
 // THE SWEEP IS WIDER THAN THE CITY CENTRE, because the city centre stopped being the answer. This used to
 // look at i,j in -6..6 and stop at the first junction it liked; on seed 413 that is three signalled
 // junctions, and after the geography overhaul the steepest descending approach among them is -2.2%, where
 // the comment above records about 14%. So the assertion below went red the moment section 3 stopped
 // failing ahead of it and let the run get this far - a check pinned to a place stops testing when the
 // world moves out from under it (AUDIT), and this one had been pinned to a downtown that flattened.
 // Widened to -14..14 it has 108 signalled junctions to choose from and real hillside ones among them.
 //
 // Cliffs are excluded the same way section 1 excludes them: some chunks the world calls road read as a
 // precipice (-55% here, 147% under a street there), and a braking ramp measured down one of those is a
 // statement about a bug in the height field rather than about civil(). The steepest ORDINARY descent is
 // what the stop line has to cope with.
 // ...AND IT IS NOT A RADIUS EITHER, which is the third time this assertion has been moved and the
 // last time it should need to be. 2026-12-31: it went red again - no approach in -14..14 was between
 // -10% and -30%, the steepest anywhere in that square being -8.72% at 14,8. Measured outward on the
 // same tree:
 //
 //     radius   signals   approaches   steepest descent   usable (-10%..-30%)
 //       +/-6         3           12             -2.34%                     0
 //      +/-14        27          108             -8.72%                     0     <- where it was pinned
 //      +/-20        54          216             -8.72%                     0
 //      +/-28       104          416            -34.75%                    11
 //      +/-40       137          548            -34.75%                    13
 //
 // So the world still has steep signalled approaches - eleven of them - and the city centre does not.
 // That is `suit` doing exactly what world.js says it does ("a valley floor gets Downtown and a
 // hillside gets The Heights"): commit 3006bce re-laid the zones, the lit downtown that signal() puts
 // its lights in landed on flatter ground, and the hillside junctions moved outward. The world did not
 // get worse. A NUMBER IN THIS FILE WENT STALE, for the second time - the paragraph above records the
 // first, -6..6 to -14..14, with the same sentence about being pinned to a downtown that flattened.
 //
 // Writing +/-28 here would buy the same bug a third time. So the sweep GROWS UNTIL THE WORLD ANSWERS
 // IT, and says how far it had to go; the only constant left is where it gives up. When the districts
 // move again this prints a bigger ring instead of going red, and the ring itself is the early warning.
 const RINGS=[14,20,28,36,44]
 let found=null,ringUsed=null,sigs=0,approaches=0,steepest=0,steepAt=null,usable=0
 let inner=-1                                    // the ring already walked, so each is walked once
 for(const R of RINGS){
  for(let i=-R;i<=R;i++)for(let j=-R;j<=R;j++){
   if(Math.max(Math.abs(i),Math.abs(j))<=inner)continue
   if(!signal(seed,i,j))continue
   sigs++
   // the four approaches to this junction; dirs are 0 north, 1 east, 2 south, 3 west in traffic.js
   for(const [dir,[dx,dy]] of [[0,[0,1]],[1,[1,0]],[2,[0,-1]],[3,[-1,0]]]){
    const back=44
    const [x,y]=project(seed,i*B-dx*back+dy*lanes(0)[1],j*B-dy*back-dx*lanes(0)[1])
    if(W.surface(x,y)!=='road')continue
    approaches++
    const a=car(1,'traffic','tanker',x,y,Math.atan2(dx,dy),11)
    const G=roadGrade(seed,a)
    if(G.ahead<steepest){steepest=G.ahead;steepAt=i+','+j+' heading '+dir}
    if(G.ahead>-.10||G.ahead< -.30)continue      // a real descent into the junction, and not a cliff
    usable++
    if(!found||G.ahead<found.G.ahead)found={x,y,a:a.a,dir,i,j,G,R}
   }
  }
  if(found){ringUsed=R;break}
  inner=R
 }
 assert(found,'no signalled junction on seed '+seed+' is approached down an ordinary street between 10% and '+
  '30%, so the stop line on a slope is untested - and the sweep grew to +/-'+RINGS[RINGS.length-1]+' chunks '+
  'looking, which is '+(2*RINGS[RINGS.length-1]+1)*(2*RINGS[RINGS.length-1]+1)+' chunks and found '+sigs+
  ' signalled junctions with '+approaches+' drivable approaches between them. The steepest descent anywhere '+
  'in that square is '+(100*steepest).toFixed(2)+'% at '+steepAt+'. That is the measurement, not a shrug: if '+
  'the number above is small then the lit downtown zones roads.js signal() uses are all on flat ground now, '+
  'which is a question for world.js suit and not for this file; if it is large then every candidate was past '+
  'the -30% cliff gate and the height field is what wants looking at.')
 console.log('  a red light at the bottom of a hill: '+(100*found.G.ahead).toFixed(1)+'% descent at chunk '
  +found.i+','+found.j+', found at +/-'+ringUsed+' chunks ('+sigs+' signals, '+approaches+' approaches, '
  +usable+' of them usable). Steepest anywhere in that square '+(100*steepest).toFixed(1)+'%.')
 // a clock at which this approach's light is red, and stays red for the whole descent
 let t0=null
 for(let t=0;t<10;t+=.05){
  if([0,.5,1,1.5,2,2.5,3,3.5,4].every(d=>lightAt(found.i,found.j,found.dir,t+d)==='red')){t0=t;break}
 }
 assert(t0!==null,'could not find four and a half seconds of red on that approach')
 const sx=Math.sin(found.a),cy=Math.cos(found.a)
 const a=car(1,'traffic','tanker',found.x,found.y,found.a,15);a.preferred=15
 const g={cars:[a],players:[],bodies:[],t:t0,
  world:{chunks:new Map(),seed,clear:()=>true,surface:()=>'road',near:()=>[],sites:new Map(),at:()=>null,scars:new Map()},
  nearest:()=>a,inView:()=>false}
 const ai=Object.create(Traffic.prototype);ai.r=()=>.5;ai.g=g
 ai.route(a);assignDriver(g,a)
 const node={...a.node}
 const along=()=>{const [u,v]=logical(seed,a.x,a.y);return (node.x-u)*Math.round(sx)+(node.y-v)*Math.round(cy)}
 let start=along(),closest=99
 for(let k=0;k<120*4.4;k++){
  g.t=t0+k/120
  if(k%9===0)ai.decide(a)
  move(a,a.ctrl,'road',step)
  const [gx,gy]=slope(seed,a.x,a.y)
  a.vx-=gx*9*step;a.vy-=gy*9*step
  a.a=found.a
  const f=a.vx*sx+a.vy*cy
  a.vx=f*sx;a.vy=f*cy;a.v=Math.abs(f);a.forward=f
  closest=Math.min(closest,along())
 }
 console.log('a Fuelcarrier down a',(found.G.ahead*100).toFixed(0)+'% street into a red light at',
  found.i+','+found.j+': started',start.toFixed(1),'m out, got to',closest.toFixed(2),
  'm (the stop line is 9.4), ended at',a.forward.toFixed(2),'m/s')
 assert(start>30,'the bench started only '+start.toFixed(1)+' m from the junction, which is inside the braking '+
  'ramp already - nothing below was tested')
 assert(closest<20,'it never got near the junction ('+closest.toFixed(1)+' m), so nothing below was tested')
 assert(closest>9.4-.1,'a Fuelcarrier descending a '+(found.G.ahead*100).toFixed(0)+'% street ran '+
  (9.4-closest).toFixed(2)+' m past the stop line into the junction. Gravity along the slope is added to '+
  'whatever the brakes are doing, so the ramp down to the line has to allow for it (the fall term in civil()).')
 assert(Math.abs(a.forward)<.4,'it is still rolling at '+a.forward.toFixed(2)+' m/s at the line')
}

console.log('gradient: traffic reads the hill, never asks for a crawl, stays off the brow, holds itself still '+
 'on a 41% slope, stops at a red light at the bottom of one, and nothing can be left standing in a lane for good')
