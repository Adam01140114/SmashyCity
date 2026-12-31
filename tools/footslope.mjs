// WALKING A HILL.
//
// The world gained real elevation and nothing on two legs noticed it. Measured on seed 413 over the
// forty steepest spots in a 1 km square, an officer on foot ran:
//
//   up a gradient over 15%   7.13 m/s
//   up 5-15%                 7.13 m/s
//   on the level             6.99 m/s
//   down 5-15%               7.15 m/s
//   down over 15%            7.18 m/s
//
// Uphill was FASTER than level, by the rounding. The player on foot was the same - 11.74 m/s up a
// slope between 20% and 40%, against 10.17 on the flat. A hillside that a car labours up and a person
// strolls up at a constant speed is a painted hill, and no amount of terrain work fixes that.
//
// So this holds two things, and they are different kinds of claim:
//
//   1. THE CURVE. walker.js slopePace is Tobler's hiking function: a gentle downhill optimum, falling
//      off exponentially either side, dearer up than down. Held as arithmetic, with no world.
//   2. THE GAME. A body driven straight up the fall line is slower than the same body at the same
//      place driven along the contour - for the player on foot AND for the police on foot, because
//      they are the same hill and a chase up it must stay a chase.
//   3. AND THEY STILL STAND ON IT. The gradient must not have been bought with a body that floats or
//      sinks: over the steepest ground in the world, a pedestrian's feet stay on the surface under
//      them. This is the regression lock on AUDIT.md's "two grounds, not one" for people on foot -
//      an item's h is measured above the ground under ITSELF, a body's z above the ground under IT,
//      and the day those are confused again is the day everyone wades through the hills to the knee.
import assert from 'node:assert/strict'
class Shape {scale(){}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {slopePace,grade,groundSlope,high,apart,SLOPE_BEST,SLOPE_MIN,SLOPE_MAX}=await import('../city/walker.js')
const {DOG_LEGS}=await import('../city/foot.js')
const {ground,slope}=await import('../city/terrain.js')

// HOW MANY HILLSIDES. Ten was too few to measure a physical property with: this asks whether running
// DOWN a slope is quicker than running UP it, which is a fact about city/walker.js and not about any
// particular hill - and at ten spots, changing the shape of ONE region (city/pass.js handover) moved
// the average from 1.19 to 1.07 and turned the check red without a line of walking code changing.
const SLOPES=28
const SEED=413,H=1/60

// ---------------------------------------------------------------- 1. the curve
{
 assert.equal(slopePace(0),1,'a level walk is not exactly full speed - slopePace('+0+') = '
  +slopePace(0)+', so every flat street in the world has been quietly re-timed')
 // strictly slower the steeper the climb, all the way to the floor
 let last=slopePace(0)
 for(let s=.01;s<=.9;s+=.01){
  const now=slopePace(s)
  assert(now<last+1e-12,'a climb of '+(s*100).toFixed(0)+'% is no slower than a climb of '
   +((s-.01)*100).toFixed(0)+'% ('+now.toFixed(3)+' vs '+last.toFixed(3)+')')
  last=now
 }
 // and the cost is a real cost, not a rounding: the gradient budget in GEOGRAPHY.md, street by street
 const cost=s=>1-slopePace(s)
 assert(cost(.04)>.04&&cost(.04)<.16,'downtown\'s steepest (4%) costs '+(cost(.04)*100).toFixed(0)
  +'% of a walk - it should be felt and should not be punishing')
 assert(cost(.12)>.15,'a hillside street (12%) costs only '+(cost(.12)*100).toFixed(0)+'% of a walk')
 assert(cost(.2)>.25,'an exceptional steep street (20%) costs only '+(cost(.2)*100).toFixed(0)+'%')
 assert(cost(1)>.8,'a 45 degree cliff face costs only '+(cost(1)*100).toFixed(0)+'% - a cliff a '
  +'person strolls up is not a cliff')
 // never nothing, so nothing is ever STUCK on a cliff, and never more than the floor
 for(let s=-6;s<=6;s+=.013)assert(slopePace(s)>=SLOPE_MIN-1e-12&&slopePace(s)<=SLOPE_MAX+1e-12,
  'slopePace('+s.toFixed(3)+') = '+slopePace(s)+' is outside ['+SLOPE_MIN+', '+SLOPE_MAX+']')
 assert(SLOPE_MIN>0,'the floor is zero: a body on ground steeper than this can never leave it')
 // downhill: a gentle one is the fastest thing a person does, and the gain is small
 assert(slopePace(SLOPE_BEST)>slopePace(0),'a gentle downhill is no quicker than the flat')
 assert(slopePace(SLOPE_BEST)<1.25,'a gentle downhill is '+slopePace(SLOPE_BEST).toFixed(2)
  +' times a flat walk - that is a speed boost, not a hill')
 let top=0,topAt=0
 for(let s=-1.5;s<=1.5;s+=.005)if(slopePace(s)>top){top=slopePace(s);topAt=s}
 assert(Math.abs(topAt-SLOPE_BEST)<.02,'the fastest gradient to walk on is '+(topAt*100).toFixed(0)
  +'%, not the gentle downhill it is meant to be')
 // ...and a steep descent costs, because you brake against it
 assert(slopePace(-.4)<slopePace(0),'a 40% descent is no slower than the flat')
 assert(slopePace(-.4)>slopePace(.4),'a descent costs as much as the climb of the same angle')
 // a dog takes a hill better than a man (foot.js DOG_LEGS softens its gradient, same curve)
 assert(DOG_LEGS>0&&DOG_LEGS<1,'DOG_LEGS = '+DOG_LEGS+': a dog must take a hill better than an '
  +'officer, and still be slowed by one')
 assert(slopePace(.3*DOG_LEGS)>slopePace(.3),'a dog is no better up a 30% bank than the officer')
 assert(slopePace(.3*DOG_LEGS)<1,'a dog is not slowed by a 30% bank at all')
}

// ---------------------------------------------------------------- 2. the gradient, off the body
// grade() reads the hill back out of the pitch and roll game.js already measured, rather than taking
// another terrain sample. If that algebra is wrong the whole thing reads the wrong hill, silently.
{
 let worst=0,n=0
 for(let x=-400;x<=400;x+=70)for(let y=-400;y<=400;y+=70){
  const [sx,sy]=slope(SEED,x,y)
  for(const a of [0,.7,1.9,3.4,5.1]){
   const s=Math.sin(a),c=Math.cos(a)
   // exactly what city/game.js terrain() writes onto a body
   const b={a,tpitch:Math.atan(sx*s+sy*c),troll:Math.atan(sx*c-sy*s)}
   const [gx,gy]=groundSlope(b)
   worst=Math.max(worst,Math.hypot(gx-sx,gy-sy));n++
   // straight up the fall line is the full gradient; along the contour is none of it
   const up=grade(b,sx,sy),across=grade(b,-sy,sx)
   assert(Math.abs(up-Math.hypot(sx,sy))<1e-6,'walking up the fall line at '+x+','+y+' reads a '
    +'gradient of '+up.toFixed(4)+' where the ground\'s is '+Math.hypot(sx,sy).toFixed(4))
   assert(Math.abs(across)<1e-6,'walking along the contour at '+x+','+y+' reads a gradient of '
    +across.toFixed(4)+' - a hillside would tax every direction equally and have no easy way up it')
  }
 }
 assert(worst<1e-6,'groundSlope is '+worst.toExponential(2)+' out over '+n+' bodies: the pitch/roll '
  +'inversion is wrong, so every pedestrian is being charged for the wrong hill')
}

// ---------------------------------------------------------------- 3 and 4. in the game
const {Getaway}=await import('../city/game.js')
const {footStep}=await import('../city/foot.js')
const g=new Getaway(()=>{},{mode:'Classic',seed:SEED,start:{x:0,y:-12}})
const q=g.players[0];q.car.v=0;g.eject(q,false)
const w=q.walker
// the steepest places in a 1 km square - which is where a hill is a hill
const spots=[]
for(let x=-500;x<=500;x+=50)for(let y=-500;y<=500;y+=50){
 const [sx,sy]=slope(SEED,x,y);spots.push({x,y,sx,sy,grade:Math.hypot(sx,sy)})
}
spots.sort((a,b)=>b.grade-a.grade)
const steep=spots.filter(s=>s.grade>.18).slice(0,SLOPES)
assert(steep.length>=6,'only '+steep.length+' spots steeper than 18% in a 1 km square of seed '+SEED
 +' - either the world went flat or this check is looking in the wrong place')

const put=(x,y)=>{
 g.world.stream(x,y,2)
 Object.assign(w,{x,y,vx:0,vy:0,vz:0,z:0,down:0,inv:0,deck:null,inside:null,gx:undefined,
  stam:30,tired:false,hp:w.maxHp,tpitch:0,troll:0})
 w.G=ground(SEED,x,y);w.floor=0
}
// DRIVE THE BODY, AND HOLD IT ON THE SPOT WHILE YOU DO (2026-12-31).
//
// This used to let the body run free for 1.4 s and average `hypot(vx,vy)` over the back half of it.
// Two things were wrong with that and they pulled in different directions:
//
//  - `hypot(vx,vy)` IS NOT A SPEED. It is the velocity the integrator is holding, and the collision
//    pass that steps a body round a wall runs AFTER it. At (200,250) - a level street in the city -
//    the body travelled 2.08 m in 1.4 s, which is 1.5 m/s, and this reported 15.40.
//  - 1.4 s AT 15 m/s IS TWENTY METRES. The spot was level or steep; 20 m downrange is a fifth of a
//    kilometre of whatever else the world has. Four of the six "level streets" read a MEAN GRADIENT
//    of 0.31 to 0.35 over the stretch this measured them on, against the 0.013 of the point it had
//    picked - and ended on grass. A hill was being measured and called a level street.
//
// Together they produced the red that brought me here: the six level spots averaged 13.31 m/s at
// aed9381 and 12.63 at 3006bce, and the whole difference was that one spot's own gradient crossed
// the 0.015 line (0.0142 -> 0.0191) so a 16.13 left the sample and an 11.56 came in. The ground at
// every spot both commits agreed on was BIT-IDENTICAL. Nothing had leaked onto flat ground; the
// instrument was reading 20 m of other ground and the bar it was compared against was the mean of
// 28 more samples picked off the same world. (AUDIT.md, "A sweep that picks its sites off the world
// cannot tell you the world got better" - and "--at is not a place: a car SLIDES during the settle".
// A walker runs.)
//
// So the body is PINNED: put back on its own spot after every frame. The hill it is charged for is
// then the hill at that spot, the collision pass has nothing to step round, and the number is the
// pace the game applies rather than an obstacle course. That is what both claims below are about -
// up the fall line against along the contour is slopePace with the sign the game gave it - and the
// officers below are left running free, because adherence and a chase are about real motion.
//
// Measured on the pinned instrument: 6.08 m/s up, 14.74 along the contour, 9.35 down (it was 9.20 /
// 13.61 / 12.45 free-running, with the downhill flattered by bodies pinned against things). Both
// bounds below are the ones this check already had, and both now pass with far more room: up is 41%
// of the contour against a bound of 82%, and down is 1.54x up against 1.1.
const held=(s,mx,my,secs=.7)=>{
 put(s.x,s.y)
 w.a=Math.atan2(mx,my)             // already facing the way it is told to go, so gait() is not the subject
 let v=0,gr=0,k=0
 const n=Math.round(secs/H)
 for(let i=0;i<n;i++){
  g.step([{mx,my}],H)
  w.x=s.x;w.y=s.y;w.z=0;w.vz=0
  if(i>n*.5){v+=Math.hypot(w.vx,w.vy);gr+=w.grade||0;k++}
 }
 return {v:v/Math.max(1,k),grade:gr/Math.max(1,k)}
}
{
 let uphill=0,contour=0,downhill=0,worstPair=null
 for(const s of steep){
  const n=s.grade||1,ux=s.sx/n,uy=s.sy/n
  const up=held(s,ux,uy).v,across=held(s,-uy,ux).v,down=held(s,-ux,-uy).v
  uphill+=up;contour+=across;downhill+=down
  const ratio=up/(across||1)
  if(!worstPair||ratio>worstPair.ratio)worstPair={x:s.x,y:s.y,grade:+s.grade.toFixed(2),
   up:+up.toFixed(2),across:+across.toFixed(2),ratio:+ratio.toFixed(2)}
 }
 const k=steep.length
 assert(uphill/k<contour/k*.82,'on foot, straight up a slope of 18% or more averages '
  +(uphill/k).toFixed(2)+' m/s and along the same contour '+(contour/k).toFixed(2)
  +' - the hill is costing the player nothing. Worst place: '+JSON.stringify(worstPair))
 assert(downhill/k>uphill/k*1.1,'running down these slopes ('+(downhill/k).toFixed(2)+' m/s) is no '
  +'quicker than running up them ('+(uphill/k).toFixed(2)+') - up and down feel the same')
 // AND THE FLAT IS UNTOUCHED: A LEVEL STREET STILL RUNS AT A FULL PACE.
 //
 // Asked of EVERY level street in the square and in all four directions - 27 spots, 108 runs - and
 // not of six of them averaged against a bar made of 28 more world-picked samples. A share of the
 // sample dropping out then moves nothing, which is the whole fault this is a fix for.
 //
 // AND A LEVEL STREET IS A STREET. Before that, this took the six flattest points in the square and
 // called them "a level street": they are the flattest GROUND, and whether any of them is a street is
 // up to where the world happens to be flat. Widening the carriageway re-shaped the ground, the six
 // came out somewhere else, and TWO OF THEM LANDED IN SHALLOW WATER with the walker swimming at 8.52
 // m/s and a third in deep snow at 7.30. World.surface() is the same question city/foot.js asks
 // before it decides how fast she goes, so the two cannot drift apart - and it has to stay, because
 // the surface multiplier (0.8 on sand, mud and snow) is the reason the identity below holds on a
 // street and nowhere else.
 //
 // TWO CLAIMS, BOTH EXACT, BOTH AT THE SPOT:
 //  1. The hill the body reads on a level street is the hill that is there. Any leak of a gradient
 //     onto flat ground shows here at any size, with no threshold to argue about.
 //  2. The speed it settles at is its own top speed times the pace the curve gives for that hill -
 //     so the model is wired through to the body and nothing else is secretly scaling it. 2% of
 //     slack for where smooth() has got to in 0.7 s; measured, the worst is well inside that.
 const flat=spots.filter(s=>s.grade<.015&&['road','stone','bridge'].includes(g.world.surface(s.x,s.y)))
 assert(flat.length>=10,'only '+flat.length+' level STREET spots in this square - the sample this '
  +'measures the flat on is too small to mean anything')
 let worstLeak=0,leakAt=null,worstPace=2,paceAt=null,worstGap=0,gapAt=null,runs=0
 for(const s of flat)for(const [mx,my] of [[1,0],[-1,0],[0,1],[0,-1]]){
  const r=held(s,mx,my)
  runs++
  const truth=s.sx*mx+s.sy*my                       // the ground's own gradient that way, from slope()
  const leak=Math.abs(r.grade-truth)
  if(leak>worstLeak){worstLeak=leak;leakAt={x:s.x,y:s.y,read:+r.grade.toFixed(5),ground:+truth.toFixed(5)}}
  const pace=slopePace(r.grade)
  if(pace<worstPace){worstPace=pace;paceAt={x:s.x,y:s.y,grade:+r.grade.toFixed(4),pace:+pace.toFixed(4)}}
  const want=w.p.speed*pace, gap=Math.abs(r.v-want)/want
  if(gap>worstGap){worstGap=gap;gapAt={x:s.x,y:s.y,got:+r.v.toFixed(2),want:+want.toFixed(2)}}
 }
 assert(worstLeak<.02,'on a level street the body reads a gradient '+worstLeak.toFixed(4)+' away from '
  +'the one the ground has there, at '+JSON.stringify(leakAt)+' - the gradient model has leaked onto '
  +'flat ground, or it is reading the hill under somewhere else')
 // the floor is the curve's own answer for the steepest thing this sample calls level (1.5%), not a
 // tolerance: slopePace(.015) = 0.9675, so a level street may cost 3% of a walk and no more.
 assert(worstPace>slopePace(.015)-1e-9,'the gradient model charges a level street '
  +((1-worstPace)*100).toFixed(1)+'% of a walk at '+JSON.stringify(paceAt)+' - more than the '
  +((1-slopePace(.015))*100).toFixed(1)+'% the curve gives for the 1.5% that is the steepest ground '
  +'this sample calls level')
 assert(worstGap<.02,'on a level street the body settles at a speed '+(worstGap*100).toFixed(1)
  +'% away from its own top speed times the pace the curve gives for the hill it is reading, at '
  +JSON.stringify(gapAt)+' - something between walker.js slopePace and the body is scaling the pace')
 console.log('footslope: pinned on the spot, '+steep.length+' hillsides of 18% or more run at '
  +(uphill/k).toFixed(2)+' m/s up, '+(contour/k).toFixed(2)+' along the contour and '
  +(downhill/k).toFixed(2)+' down; '+flat.length+' level streets over '+runs+' runs cost at most '
  +((1-worstPace)*100).toFixed(1)+'% of a walk and read the ground\u2019s own gradient to '
  +worstLeak.toFixed(4))
}
// the police on foot, up the same hills: the chase has to stay a chase
{
 let ids=0
 const officer=(x,y,kind)=>({id:++ids,kind,x,y,z:0,vx:0,vy:0,vz:0,a:0,hp:kind==='dog'?1:100,down:0,
  inside:null,door:null,phase:0,moving:false,cool:0,scared:0,wait:0,car:1,r:kind==='dog'?.35:.42,
  floor:0,deck:null,born:g.t,surface:'road',swim:false,G:ground(SEED,x,y),probe:true})
 // ONLY THE OFFICER THIS PUT THERE COUNTS TOWARD THE SPEED. footStep also lets officers out of any
 // police car that has caught up with the player, and those arrive wherever their car is - standing
 // still, a long way off, on quite different ground. Averaging them in reads as 3.15 m/s in every
 // direction, which looks exactly like a gradient model that does nothing. (It cost a measurement:
 // this check passed, then failed on an unchanged tree, because a patrol car happened to be nearby.)
 // Their FEET still count: more officers on more ground is more of what the adherence half wants.
 let up=0,across=0,k=0,sink=0,worstSink=null,frames=0
 for(const s of steep){
  const n=s.grade||1,ux=s.sx/n,uy=s.sy/n
  for(const [dx,dy,bin] of [[ux,uy,'up'],[-uy,ux,'across']]){
   // the quarry stands 30 m away in that direction, so the officer runs that way across this ground
   put(s.x,s.y)
   w.x=s.x+dx*30;w.y=s.y+dy*30;w.G=ground(SEED,w.x,w.y)
   g.world.stream(w.x,w.y,2)
   g.foot=[officer(s.x,s.y,'cop')]
   // AND THEY HAVE TO BE CHASING HER. In 'search' or 'free' the hunt sends every officer to one
   // remembered point instead (foot.js `lost`), which is the same direction whichever way the player
   // was put - so uphill and along the contour come back identical and the check reads as a gradient
   // model that does nothing. The pursuit drifts into 'search' during part 3's driving, so say it.
   if(g.hunt)g.hunt.phase='chase'
   if(!g.level)g.level=1
   let v=0,c=0
   for(let i=0;i<Math.round(1.6/H);i++){
    g.t+=H;footStep(g,H)
    for(const f of g.foot){
     if(f.inside||f.deck||f.swim||f.down>0)continue
     frames++
     const off=Math.abs(f.z-(f.floor||0))
     if(off>sink){sink=off;worstSink={x:+f.x.toFixed(1),y:+f.y.toFixed(1),z:+f.z.toFixed(3)}}
     if(i>20&&f.probe){v+=Math.hypot(f.vx,f.vy);c++}
    }
   }
   assert(c>50,'only '+c+' frames of the probe officer on his feet at '+s.x+','+s.y+' going '+bin
    +' - an empty measurement averages to nothing and nothing passes every comparison')
   if(bin==='up')up+=v/c;else across+=v/c
  }
  k++
 }
 assert(up/k<across/k*.85,'the police on foot run up a slope of 18% or more at '+(up/k).toFixed(2)
  +' m/s and along the same contour at '+(across/k).toFixed(2)+' - the hill costs them nothing, so a '
  +'chase up a hillside is the same chase as one across a car park')
 // TWO GROUNDS, NOT ONE: nobody's feet left the surface under them while all that was going on
 assert(frames>1500,'only '+frames+' frames of officers on their feet - the adherence half of this '
  +'check measured almost nothing')
 assert(sink<.02,'an officer on foot was '+sink.toFixed(3)+' m off the floor beneath him on the '
  +'steepest ground in the world, at '+JSON.stringify(worstSink)+'. A body\'s z is its height above '
  +'the ground under IT; floating and sinking on a hillside is what happens when that is confused '
  +'with the ground under something else (AUDIT.md, "two grounds, not one")')
 console.log('footslope: '+frames+' officer-frames on the steepest ground, worst '
  +sink.toFixed(4)+' m off the floor; officers '+(up/k).toFixed(2)+' m/s up against '
  +(across/k).toFixed(2)+' along the contour')
}
// ---------------------------------------------------------------- 5. two grounds, between two bodies
// A body's z is its height above the ground under THAT body, so two people either side of a bank both
// read z = 0 and a test on z alone calls them level. On the flat that is right and nothing shows.
{
 // the arithmetic first, where the fault is plain
 const low={G:4,z:0},up={G:7,z:0}
 assert.equal(apart(low,up),3,'two bodies standing on grounds 3 m apart are '+apart(low,up)
  +' m apart by this measure')
 assert.equal(Math.abs(low.z-up.z),0,'...and 0 m apart by the z-against-z test this replaced, which '
  +'is the whole fault')
 assert.equal(high({G:12,z:1.4}),13.4,'high() is not a body\'s height above sea level')

 // ...and then in the game. The officer stands within arm's reach of the player and a couple of
 // metres above her, and must not have hold of her; the same officer on the same ground as her must.
 //
 // The RAISE is set on the officer's own `G` - which is exactly where game.js and foot.js put it,
 // one terrain sample a frame - rather than hunting the terrain for a bank steep enough to do it.
 // That was the first version and it is not a test, it is a bet on the height field: another agent
 // was reshaping the terrain while this was being written, the steepest gradient in a 1 km square
 // went from 1.6 to 0.9 between two runs, and the check started failing on a tree nobody had
 // touched. What is being held here is how the game compares two bodies, so that is what is set.
 // The real terrain is checked too, where it happens to have a bank - see below.
 const GAP=1.2       // inside the 1.35 m an officer can reach, outside the 0.99 m they shove each other out of
 const RAISE=2.2     // more than the 1.5 m of real height that separates two people
 const reach=(x,y,rise,dx=GAP,dy=0)=>{
  put(x,y);w.swim=false
  g.foot=[{id:1,kind:'cop',x:x+dx,y:y+dy,z:0,vx:0,vy:0,vz:0,a:0,hp:100,down:0,
   inside:null,door:null,phase:0,moving:false,cool:0,scared:0,wait:0,car:1,r:.42,floor:0,deck:null,
   born:g.t,surface:'road',swim:false,G:ground(SEED,x+dx,y+dy)+rise,grab:false,probe:true}]
  g.world.stream(x,y,2)
  if(g.hunt)g.hunt.phase='chase'
  if(!g.level)g.level=1
  g.t+=H;footStep(g,H)
  // (the probe officer, not whoever footStep let out of a patrol car this frame - see the note above)
  return !!g.foot.find(f=>f.probe)?.grab
 }
 // level ground to stand them both on, and DRY: the flattest thing near a cliff is the sea, and a
 // swimming officer grabs nobody (foot.js `dry`), so a control picked on height alone fails for a
 // reason that has nothing to do with what is being tested.
 let level=null
 for(const s of [...spots].reverse()){                    // flattest first
  if(Math.abs(ground(SEED,s.x+GAP,s.y)-ground(SEED,s.x,s.y))>=.05)continue
  g.world.stream(s.x,s.y,1)
  if(g.world.surface(s.x,s.y)==='water'||g.world.surface(s.x+GAP,s.y)==='water')continue
  level={x:s.x,y:s.y};break
 }
 assert(level,'no dry level pair of points in a 1 km square of seed '+SEED+' to stand the control on')
 assert.equal(reach(level.x,level.y,0),true,'the control failed: an officer '+GAP+' m away on the '
  +'same ground as the player did not get hold of her, so the test below proves nothing')
 assert.equal(reach(level.x,level.y,RAISE),false,'an officer '+GAP+' m away but '+RAISE+' m above the '
  +'player has hold of her. Each body\'s z is measured from the ground under ITSELF, so both read 0 '
  +'and a test on z alone calls them level - which on a hillside is an arm reaching through an '
  +'embankment (AUDIT.md, "two grounds, not one")')
 assert.equal(reach(level.x,level.y,-RAISE),false,'an officer '+RAISE+' m BELOW the player has hold '
  +'of her: the same fault, the other way up')
 // and on the real ground, where it has a bank steep enough. Opportunistic on purpose: whether seed
 // 413 holds a 1.9 m rise inside 1.2 m is the terrain's business and changes as the terrain does.
 let found=null
 for(const s of spots){
  const n=s.grade||1,dx=GAP*s.sx/n,dy=GAP*s.sy/n
  const rise=ground(SEED,s.x+dx,s.y+dy)-ground(SEED,s.x,s.y)
  if(rise>1.9){found={x:s.x,y:s.y,dx,dy,rise};break}
 }
 if(found){
  assert.equal(reach(found.x,found.y,0,found.dx,found.dy),false,'an officer '+GAP+' m away up a real '
   +found.rise.toFixed(2)+' m bank at '+found.x+','+found.y+' has hold of the player')
  console.log('footslope: on seed '+SEED+'\'s own ground, an officer '+GAP+' m away up a '
   +found.rise.toFixed(2)+' m bank cannot reach the player')
 }else console.log('footslope: no real bank of 1.9 m inside '+GAP+' m in this square of seed '+SEED
  +' right now - the height comparison was held on a set ground height instead')
 console.log('footslope: an officer '+RAISE+' m above or below the player, '+GAP+' m away, cannot '
  +'reach her; one on her own level can')
}
console.log('footslope: on foot, a 12% hillside street costs '+((1-slopePace(.12))*100).toFixed(0)
 +'% of a walk, 20% costs '+((1-slopePace(.2))*100).toFixed(0)+'%, a 45 degree face '
 +((1-slopePace(1))*100).toFixed(0)+'%; a gentle downhill pays back '
 +((slopePace(SLOPE_BEST)-1)*100).toFixed(0)+'%')
