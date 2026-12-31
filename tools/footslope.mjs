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
// drive the body for `secs` in one direction and hand back the ground speed it settles at
const runFor=(s,mx,my,secs=1.4)=>{
 put(s.x,s.y)
 let v=0,k=0
 for(let i=0;i<Math.round(secs/H);i++){
  g.step([{mx,my}],H)
  if(i>Math.round(secs/H)*.45){v+=Math.hypot(w.vx,w.vy);k++}
 }
 return v/Math.max(1,k)
}
{
 let uphill=0,contour=0,downhill=0,worstPair=null
 for(const s of steep){
  const n=s.grade||1,ux=s.sx/n,uy=s.sy/n
  const up=runFor(s,ux,uy),across=runFor(s,-uy,ux),down=runFor(s,-ux,-uy)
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
 // and the flat is untouched: whatever this does to a hill, a level street still runs at a full pace
 // AND A LEVEL STREET IS A STREET. This took the six flattest points in the square and called them
 // "a level street" - they are the flattest GROUND, and whether any of them is a street is up to where
 // the world happens to be flat. Widening the carriageway re-shaped the ground, the six came out
 // somewhere else, and TWO OF THEM LANDED IN SHALLOW WATER with the walker swimming at 8.52 m/s and a
 // third in deep snow at 7.30, which dragged the average to 10.73 against a bar of 11.95 and read as
 // "the gradient model has leaked onto flat ground". Nothing had leaked anywhere: the three spots that
 // really were street ran at 9.01, 15.64 and 15.40. Asking World.surface() what is underfoot is the
 // sentence this check was already written to mean, and it is the same question city/foot.js asks
 // before it decides how fast she goes, so the two cannot drift apart.
 const flat=spots.filter(s=>s.grade<.015&&['road','stone','bridge'].includes(g.world.surface(s.x,s.y))).slice(0,6)
 assert(flat.length>=4,'only '+flat.length+' level STREET spots in this square - the sample this '
  +'compares against is too small to mean anything')
 if(flat.length){
  let lvl=0;for(const s of flat)lvl+=runFor(s,1,0)
  assert(lvl/flat.length>contour/k*.92,'a level street now runs at '+(lvl/flat.length).toFixed(2)
   +' m/s - the gradient model has leaked onto flat ground')
 }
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
