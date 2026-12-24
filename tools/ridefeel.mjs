import assert from 'node:assert/strict'
import {car,move,step,axlePose,slopePush,crestLift,SEPARATE,CHORD} from '../city/physics.js'
import {ride} from '../city/dynamics.js'
// WHAT THE GEOGRAPHY FEELS LIKE FROM THE DRIVER'S SEAT. physics.js axlePose / slopePush / crestLift and
// dynamics.js ride(), driven over profiles written out here rather than over the world.
//
// Synthetic on purpose. tools/notflat.mjs is the check that the WORLD has shape and is still drivable;
// this one is about the CAR'S RESPONSE to a shape, and the two must not be able to break each other.
// A hill of a stated radius is a thing the car should behave a stated way on whatever terrain.js is
// doing this week.
//
// The faults it exists to hold shut, all three of them measured before they were fixed:
//
//  1. The ground is drawn and driven on as 4 m triangles, so its HEIGHT is continuous and its SLOPE
//     steps at every triangle edge. The launch rule used to read that step as a crest and threw the
//     car off the ground 3.9 times per kilometre of ordinary straight road at 30 m/s.
//  2. ...while a real crest never threw it at all: the rule needed a radius under 8 m, and a 40 m
//     crest taken at 94 mph did nothing. Backwards in both directions at once.
//  3. On tarmac the suspension had no excitation whatsoever - `loose` has no entry for a road - so the
//     body sat dead still on every paved surface in the game, measured at 0.000 g rms over 34 streets.
const H=step
// Drive a body along +y over a height profile, holding a target speed. Returns what it felt.
function along(profile,{speed=30,metres=200,model='sedan',surface='road',y0=0}={}){
 const a=car(1,'player',model,0,y0,0,speed)
 const gnd=(x,y)=>profile(y)
 let takeoffs=0,airtime=0,wasAir=false,vzOff=0,gradeOff=0,springPeak=0,springRms=0,n=0,travelled=0,py=a.y,guard=0
 while(travelled<metres&&guard++<200000){
  const land=move(a,{turn:0,gas:a.v<speed?1:0,brake:a.v>speed+1.5?.3:0},surface,H)
  // game.js Getaway.terrain(), the ordinary-ground path
  const G=gnd(a.x,a.y),fresh=a.gx===undefined,dG=fresh?0:G-(a.gh??G)
  a.gh=G;a.gx=a.x;a.gy=a.y
  if(!fresh){
   const pose=axlePose(a,gnd,G)
   a.tpitch=pose.pitch;a.troll=pose.roll;a.axleLift=pose.lift
   if(a.z>.02||a.vz>.01)a.z=Math.max(0,a.z-dG)
   else{
    const lift=crestLift(a,pose.grade,a.v,H)
    if(lift!==null){a.vz=lift;a.z=.03;a.air=0;if(!wasAir){vzOff=lift;gradeOff=pose.grade}}
    else slopePush(a,pose.grade,pose.cross,H)
   }
  }
  ride(a,H,land)
  if(a.air>0){airtime+=H;if(!wasAir)takeoffs++}
  wasAir=a.air>0
  springPeak=Math.max(springPeak,Math.abs(a.spring||0));springRms+=(a.spring||0)**2;n++
  travelled+=Math.abs(a.y-py);py=a.y
 }
 return {takeoffs,airtime,vzOff,gradeOff,springPeak,springRms:Math.sqrt(springRms/n),v:a.v,a}
}
// A HILL, the way a road engineer builds one: a climb at grade g, a crest of radius R over the top, and
// a descent at -g. The vertical curve itself is 2*g*R long, which is the part the car has to notice -
// and it is why a crest is not one number. A 60 m crest joining two 16% grades is 19 m of curve and a
// shove; the same 60 m joining two 6% grades is 7 m of it and barely a lift.
const hill=(R,g=.11)=>{const L=g*R;return y=>Math.abs(y)<=L?-(y*y)/(2*R):-(L*L)/(2*R)-g*(Math.abs(y)-L)}
// the speed at which a given hill first throws the car, or null
function launchSpeed(R,g){
 for(let v=8;v<=46;v++)if(along(hill(R,g),{speed:v,metres:120,y0:-60}).takeoffs)return v
 return null
}
// A single step in SLOPE, which is what a triangle edge is: level, then a constant grade.
const facetEdge=g=>y=>y<0?0:y*g
const constantGrade=g=>y=>y*g

// 1. A FACET EDGE IS NOT A CREST -------------------------------------------------------------------
// terrain.js samples on 4 m cells and interpolates each one as two triangles, so the ground's HEIGHT
// is continuous and its SLOPE steps at every triangle edge. The roll, heave, crown and ruts in ROAD
// differ by a few per cent of grade from one cell to the next, and none of that may put the car in the
// air. The test is not a yes/no on one number: it finds the SMALLEST single step in slope that still
// launches the car, at each speed, and holds it well clear of anything a road can produce. For scale,
// the rule this replaced launched on a step of 1/v - 3.3% at 30 m/s, 2.4% at 42.
const STEP_FLOOR=[[16,36],[22,20],[30,11],[36,8],[42,6]]
const thresholds=[]
for(const [speed,floor] of STEP_FLOOR){
 let th=null
 for(let g=1;g<=60;g++)if(along(facetEdge(-g/100),{speed,metres:130,y0:-45}).takeoffs){th=g;break}
 thresholds.push([speed,th])
 assert(th,'no step in slope up to 60% launches the car at '+speed+' m/s - nothing in the terrain can ever '
  +'throw it, which is a car glued to the ground')
 assert(th>=floor,'at '+speed+' m/s a single '+th+'% step in slope - one triangle edge - throws the car off the '
  +'ground, under the '+floor+'% floor. Every 4 m cell in the world is one of those edges.')
}

// 2. A REAL CREST IS, AND ONLY WHEN IT IS TAKEN FAST ------------------------------------------------
// The rule is v squared over the radius against gravity, so every crest has a speed at which you start
// to fly off it and below which you float over it. Both halves matter: a crest you can never leave is
// a hill the car is glued to, and one you always leave is a trampoline.
const float60=along(hill(60,.11),{speed:22,metres:120,y0:-60})
const fly60=along(hill(60,.11),{speed:40,metres:120,y0:-60})
assert.equal(float60.takeoffs,0,'a 60 m crest between two 11% grades threw the car in the air at 22 m/s. You are '
 +'meant to float over that one.')
assert(fly60.takeoffs>0,'the same crest kept every wheel on the ground at 40 m/s. Nothing in the terrain can '
 +'ever launch a car, so there are no jumps in the world that are not ramps.')
assert(fly60.airtime>.15&&fly60.airtime<3,'that crest gave '+fly60.airtime.toFixed(2)+'s of air - a hop or a '
 +'moon shot, not a jump')
// gentler crests take more speed, the order never inverts, and the published rule is the rule
let last=0
for(const R of [40,60,90]){
 const found=launchSpeed(R,.11)
 assert(found,'no speed up to 46 m/s ever leaves a '+R+' m crest between two 11% grades')
 assert(found>=last,'a '+R+' m crest launches the car at '+found+' m/s but the sharper one before it needed '
  +last+' - gentler crests must take more speed, not less')
 last=found
 const want=Math.sqrt(SEPARATE*R)
 assert(found>=want*.9&&found<=want*1.45,'a '+R+' m crest went at '+found+' m/s; v squared over R against '
  +SEPARATE+' says about '+want.toFixed(0)+'. The '+CHORD+' m filter is eating the crest, or the rule is not '
  +'the rule it says it is.')
}
// ...and a sweeping one is never a jump at any speed the game allows
assert.equal(launchSpeed(260,.11),null,'a 260 m crest - a broad swell of a hill - throws the car off the ground '
 +'somewhere under 46 m/s. A highway can climb a mountain and still be glass smooth.')
// steeper approaches lower the speed, because the vertical curve they need is longer
assert(launchSpeed(60,.16)<launchSpeed(60,.06),'a 60 m crest joining two 16% grades needs as much speed as one '
 +'joining two 6% grades, so the length of the vertical curve is doing nothing')

// 3. AND IT LEAVES AS AN ARC, NOT A PUNCH -----------------------------------------------------------
// A car coming off a crest keeps the vertical speed it already had - its speed times the grade - and
// arcs. The old rule handed it the SIZE of the slope step instead, which punched it upward off a crest
// it should have flown off the top of.
assert(fly60.vzOff>=0,'the car left the crest with downward speed')
assert(fly60.vzOff<=40*.11+.01,'the car left a crest between two 11% grades at '+fly60.vzOff.toFixed(2)+' m/s '
 +'upward - more than 40 m/s times the steepest grade anywhere on it. It was punched off, not launched.')

// 4. UPHILL AND DOWNHILL ARE DIFFERENT --------------------------------------------------------------
const flat=along(constantGrade(0),{speed:99,metres:420})
const up=along(constantGrade(.1),{speed:99,metres:420})
const down=along(constantGrade(-.1),{speed:99,metres:420})
assert(up.v<flat.v-1,'a 10% climb costs only '+(flat.v-up.v).toFixed(2)+' m/s at full throttle: the hill is '
 +'scenery, not a hill')
assert(down.v>flat.v+1,'a 10% descent gains only '+(down.v-flat.v).toFixed(2)+' m/s')
assert(down.v-up.v>4.5,'the whole difference between climbing a 10% grade and descending it is '
 +(down.v-up.v).toFixed(2)+' m/s. Driving uphill has to feel different from driving downhill.')
// ...and the car sits back on its springs climbing and forward descending, on top of the tilt it
// already takes from the road.
//
// Measured with the throttle SHUT, and that is the whole point of this one. The first version drove
// each grade at a held speed and compared the result, which passed with the feature deleted: climbing
// needs more throttle, more throttle pitches the nose up by itself, and the check was reading the
// cruise control. With gas and brake at zero nothing else writes the pitch target at all.
function sagAt(grade){
 const a=car(20,'player','sedan',0,0,0,20)
 for(let i=0;i<300;i++){a.tgrade=grade;move(a,{turn:0,gas:0,brake:0},'road',H)}
 return a.pitch
}
const sagUp=sagAt(.1),sagDown=sagAt(-.1),sagLevel=sagAt(0)
assert(Math.abs(sagLevel)<1e-6,'a car on level ground sits '+sagLevel.toFixed(5)+' rad off its springs with no '
 +'throttle and no grade')
assert(sagUp>sagLevel+.004,'on a 10% climb, with the throttle shut, the car sits '+sagUp.toFixed(5)+' rad on its '
 +'springs against '+sagLevel.toFixed(5)+' on the level. The hill is not reaching the suspension.')
assert(sagDown<sagLevel-.004,'on a 10% descent it sits '+sagDown.toFixed(5)+' rad against '+sagLevel.toFixed(5))
assert(Math.abs(sagUp)<.055&&Math.abs(sagDown)<.055,'the hill tips the body by '
 +(Math.max(Math.abs(sagUp),Math.abs(sagDown))*57.3).toFixed(1)+' degrees on its springs alone. The road already '
 +'tilts the whole car; this is only the suspension\'s share of it.')

// a cross slope must stay the gentler of the two: a road you have to fight is the one thing ordinary
// driving must never become (GEOGRAPHY.md), and the camber is what you fight
const side=car(9,'player','sedan',0,0,0,30),straight=car(10,'player','sedan',0,0,0,30)
for(let i=0;i<120;i++){slopePush(side,0,.1,H);slopePush(straight,.1,0,H)}
assert(Math.hypot(side.vx,side.vy)-30<Math.abs(Math.hypot(straight.vx,straight.vy)-30),
 'the sideways push of a 10% camber is as strong as the pull of a 10% climb. The climb is free to steer '
 +'against and the camber is not, which is why they are not the same number.')

// 5. THE SUSPENSION BREATHES ON TARMAC, AND NEVER BOUNCES -------------------------------------------
// A rolling paved road - no facets, nothing loose underfoot, just the chord across the wheelbase
// rising and falling the way a crowned, rutted, undulating road makes it.
const rolling=y=>.09*Math.sin(y*2*Math.PI/26)+.04*Math.sin(y*2*Math.PI/9+1)
const alive=along(rolling,{speed:30,metres:300})
assert(alive.springRms>.0015,'on a rolling paved road the body moved '+alive.springRms.toFixed(5)+' m rms - '
 +'that is dead still. The car has to breathe with the road.')
assert(alive.springPeak<.075,'the body swung '+alive.springPeak.toFixed(3)+' m on a paved road: that is a bounce')
assert.equal(alive.takeoffs,0,'a rolling paved road threw the car off the ground')
// ...and a car standing still on it is perfectly still
const parked=car(11,'player','sedan',0,0,0,0)
parked.surface='road';parked.axleLift=.03;parked.forward=0
for(let i=0;i<900;i++)ride(parked,H,0)
assert(Math.abs(parked.spring)<.003,'a parked car sits '+parked.spring.toFixed(4)+' m off its springs: a steady '
 +'camber is something to lean on, not a bump, and the slow mean has to come out of it')

// 6. OFF THE TARMAC IT IS IRREGULAR, AND TARMAC IS NOT ----------------------------------------------
const paved=[],loosed=[]
for(const [surface,into] of [['road',paved],['bridge',paved],['stone',paved],['dirt',loosed],['gravel',loosed],['rock',loosed],['sand',loosed],['snow',loosed]]){
 const b=car(12,'player','pickup',0,0,0,22);b.surface=surface;b.forward=22;b.v=22
 let rms=0,n=0
 for(let i=0;i<1200;i++){b.x+=22*H*.7;b.y+=22*H*.7;ride(b,H,0);rms+=(b.spring||0)**2;n++}
 into.push([surface,Math.sqrt(rms/n)])
}
for(const [s,v] of paved)assert(v<1e-9,'a '+s+' surface shook the suspension by itself ('+v.toExponential(1)
 +' m rms) with no terrain under it at all. Paved roughness has to come from the road, not from a table.')
for(const [s,v] of loosed)assert(v>.0015,s+' gives the suspension '+v.toFixed(5)+' m rms - off-road has to feel '
 +'noticeably irregular')
const rough=Object.fromEntries(loosed)
assert(rough.rock>rough.sand*1.5,'rock rattles no harder than sand ('+rough.rock.toFixed(4)+' vs '
 +rough.sand.toFixed(4)+'): every loose surface is still one surface')

console.log('ride: the smallest facet-edge slope step that launches is '+thresholds.map(([v,g])=>g+'% at '+v).join(', ')
 +' m/s · a 60 m crest floats at 22 and flies at 40 for '
 +fly60.airtime.toFixed(2)+'s, 260 m never does · 40/60/90 m crests go at the speeds v2/R predicts, in order'
 +' · 10% grade is '+up.v.toFixed(1)+' up against '+down.v.toFixed(1)+' down m/s (flat '+flat.v.toFixed(1)+')'
 +' · a rolling paved road breathes '+(alive.springRms*1000).toFixed(1)+' mm rms and peaks at '
 +(alive.springPeak*1000).toFixed(0)+' mm, parked it is still'
 +' · rock '+(rough.rock*1000).toFixed(1)+' mm against sand '+(rough.sand*1000).toFixed(1)+', tarmac exactly 0'
 +' · throttle shut, a 10% hill tips the body '+((sagUp-sagDown)*57.3).toFixed(2)+' degrees nose-up to nose-down on its springs')
