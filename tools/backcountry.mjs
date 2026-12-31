// Only the character module's static mesh declarations need a renderer.
import assert from 'node:assert/strict'
class Shape {scale(){}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {Getaway}=await import('../city/game.js')
const {expedition,freightStep,freightHint}=await import('../city/freight.js')
const {massif}=await import('../city/mountain.js')
const {ridgeI}=await import('../city/outdoors.js')
const {ground}=await import('../city/terrain.js')
const {car,move,step,resolve}=await import('../city/physics.js')
function trial(model,surface){
 const a=car(1,'player',model,0,0)
 for(let k=0;k<360;k++)move(a,{gas:1,turn:0,brake:0},surface)
 const b=car(2,'player',model,0,0,0,15)
 for(let k=0;k<1200&&b.v>.3;k++)move(b,{gas:0,turn:0,brake:1,lock:true},surface)
 const c=car(3,'player',model,0,0,0,15)
 for(let k=0;k<90;k++)move(c,{gas:1,turn:.45,brake:0},surface)
 return {mph:Math.round(a.v*2.237),stop:+b.y.toFixed(2),slide:+c.drift.toFixed(2)}
}
for(const model of ['sport','pickup']){
 const data=Object.fromEntries(['road','gravel','mud','rock','dirt','ford'].map(s=>[s,trial(model,s)]))
 console.log(model,data)
 assert(data.rock.stop>data.gravel.stop&&data.gravel.stop>data.road.stop)
 assert(data.dirt.slide>data.gravel.slide&&data.mud.mph<data.dirt.mph)
 assert(data.ford.mph<data.gravel.mph)
}
assert(trial('pickup','mud').mph>trial('sport','mud').mph*1.5)
const {Nav}=await import('../city/nav.js')
// THE CONTACT TEST HAS TO BE EXERCISED. A route that reaches nothing passes the loop below by doing
// nothing at all, and would look exactly like a route that was proved clear (AUDIT.md). Counted, and
// asserted after the seeds, so the day the route stops meeting anything says so instead of going
// quietly green.
let met=0
// EVERY SEED GETS MEASURED, not just the ones before the first bad one. A stall used to throw where
// it happened, so a world that failed on seed 2 said nothing at all about seeds 3 and beyond - and
// whether a fault is ONE seed's land or every seed's road is the first thing anybody fixing it needs
// to know. They are collected and reported together.
const stalls=[]
for(const seed of [413,1,2,3])checkRoute(seed)
// The contact test reports BEFORE the stall assertion, so that a red about the land does not hide
// whether the part about the props ran at all.
assert(met>0,'the truck reached no blocking prop anywhere on either expedition route on any of the '
 +'four seeds, so the contact test above asserted nothing. Either the route has moved or '
 +'physics.js resolve() has stopped answering - find out which before trusting this run')
console.log('backcountry: '+met+' blocking contact(s) on the expedition routes, none of which held '
 +'the truck up for as much as a second')
assert.equal(stalls.length,0,stalls.length+' of 8 expedition runs (4 seeds x 2 routes) could not be '
 +'finished:\n  '+stalls.join('\n  '))
function checkRoute(seed){
 const g=new Getaway(()=>{},{seed}),i=ridgeI(g.seed),M=massif(g.seed,i,6)
 g.world.stream(i*48+72,288,4)
 const surf=(x,y)=>g.world.surface(x,y)
 assert.deepEqual(new Set(M.pts.map(([x,y])=>surf(x,y))),new Set(['rock','gravel','dirt']))
 for(const peak of [false,true]){
  expedition(g,peak)
  const j=g.life.job
  const before=g.coins
  if(!peak)assert.deepEqual(j.points.slice(0,4).map(p=>surf(p.x,p.y)),['gravel','mud','ford','dirt'])
  for(const p of j.points){
   Object.assign(g.p,{x:p.x,y:p.y,v:0})
   if(!j.index||j.index===j.points.length-1){
    g.p.v=8;const at=j.index
    freightStep(g,j,g.p);assert.equal(j.index,at);assert.equal(g.life.job,j)
    g.p.v=0
   }
   freightStep(g,j,g.p)
   if(j.index===1){
    const nav=new Nav(),q=j.points[1]
    nav.add(q.x,q.y,q.name);nav.update(g,g.p,1)
    assert.equal(nav.next,'');assert(nav.route.length>=2)
    g.t+=600;g.p.hp-=10
    freightStep(g,j,g.p);g.p.hp+=10;freightStep(g,j,g.p)
    assert.equal(j.health,80);assert(freightHint(g,j).includes('$'))
   }
  }
  assert.equal(g.life.job,null)
  assert.equal(g.coins-before,peak?236:95)
 }
 // CAN A BACKCOUNTRY TRUCK GET UP A STEEP BACKCOUNTRY TRACK?
 //
 // That is the question, and for most of this file's life it was not the question being asked. The
 // old version took the steepest consecutive pair on the whole route, whatever it was made of,
 // launched a pickup up it from rest and demanded 4 m/s. WHICH PAIR THAT IS DEPENDS ON THE TERRAIN
 // TO THE FOURTH DECIMAL PLACE: on seed 3 the steepest was a gravel pair at k=49 reading 0.1862 and
 // the runner-up was a rock hairpin at k=22 reading 0.1849 - thirteen ten-thousandths apart. The
 // world-geography overhaul took that gravel pair to 0.1584, the argmax moved thirteen points down
 // the route onto the rock, and a check that had been green for weeks went red without anything
 // being wrong with it. Measured on both trees, launched at the SAME rock pair, with the same truck:
 //
 //     seed 3, k=22, rock, grade 0.1849       pre-overhaul 3.142 m/s    now 2.464 m/s
 //     seed 3, k=49, gravel, grade 0.1862/0.1584  pre-overhaul 6.118    now 5.451
 //
 // So the 4 m/s bar was NEVER met on rock, on either tree - the difference between the two is the
 // tyre model in city/physics.js, not the land - and the check only ever passed because the argmax
 // happened to land on gravel. That is the same family as the six other checks caught this week that
 // passed on luck (AUDIT.md), and lowering the bar to 2.4 would be the other way of lying about it.
 //
 // So the segment is chosen by SURFACE AND DECLARED STEEPNESS instead of by argmax, and the 4 m/s
 // bar is kept exactly where it was and pointed at the thing it was always really measuring: the
 // graded track. Bare rock is a scramble, not a track - this file's own trial() above asserts rock
 // is the loosest surface in the game (data.rock.stop > data.gravel.stop), and that is asserted
 // again below so that TRACK cannot quietly stop matching what the physics says. Rock is not let off
 // either: the truck still has to be CLIMBING it rather than stalled on it, which is a different
 // question with its own number (1.5 m/s against the 2.46-3.44 measured over four seeds and two
 // trees), named as such rather than hidden in a relaxed threshold.
 const TRACK=new Set(['gravel','dirt','mud','ford'])
 const climb=(x,y,u,v)=>{
  const t=car(4,'player','pickup',x,y,Math.atan2(u-x,v-y))
  for(let n=0;n<120;n++){move(t,{gas:1,turn:0,brake:0},surf(t.x,t.y));g.terrain(t,step)}
  return {forward:t.forward,advance:Math.hypot(t.x-x,t.y-y)}
 }
 // THREE OF THE ROUTE'S PAIRS ARE THE SAME POINT TWICE - the waypoints, at k=26, 51 and 76 - so dL
 // is 0 and the grade comes out 0/0. `if(grade>steep)` quietly ignored a NaN; anything that SORTS on
 // it does not, and V8's sort with a NaN comparator returns an arbitrary order, which cost an hour
 // of believing a probe that had the argmax on the wrong segment. Drop them here, once.
 const pairs=[]
 for(let k=1;k<M.pts.length;k++){
  const [x,y]=M.pts[k-1],[u,v]=M.pts[k],dL=M.L[k]-M.L[k-1]
  if(!(dL>0))continue
  const grade=(ground(g.seed,u,v)-ground(g.seed,x,y))/dL
  if(!Number.isFinite(grade))continue
  pairs.push({k,grade,x,y,u,v,on:surf(x,y)===surf(u,v)?surf(x,y):null})
 }
 assert(pairs.length>60,'only '+pairs.length+' usable pair(s) on the expedition route, seed '+seed)
 const steepest=(filter)=>pairs.filter(filter).reduce((a,b)=>b.grade>a.grade?b:a,{grade:-Infinity})
 const track=steepest(p=>TRACK.has(p.on)), bare=steepest(p=>p.on&&!TRACK.has(p.on))
 // A CHECK THAT FINDS NOTHING MUST NOT LOOK LIKE A CHECK THAT FOUND NOTHING WRONG (AUDIT.md): if the
 // route has no steep graded track on it, this section proves nothing and says so by name.
 assert(track.grade>.15,'seed '+seed+': the steepest graded track on the expedition route is '
  +(track.grade*100).toFixed(2)+'%, which is not a steep track at all. GEOGRAPHY.md puts an '
  +'exceptional climb at 12-20%; under 15% this section is measuring an easy hill and proves '
  +'nothing about traction')
 assert(bare.grade>.1,'seed '+seed+': no bare-rock pair steeper than 10% on the route, so the '
  +'no-stall half examined nothing')
 const up=climb(track.x,track.y,track.u,track.v)
 const scramble=climb(bare.x,bare.y,bare.u,bare.v)
 assert(up.forward>4,'seed '+seed+': a pickup launched up the steepest graded track on the '
  +'expedition route - '+(track.grade*100).toFixed(2)+'% of '+track.on+' at '+track.x.toFixed(0)+','
  +track.y.toFixed(0)+' - reaches only '+up.forward.toFixed(3)+' m/s in two seconds of full throttle. '
  +'A backcountry truck that cannot climb a backcountry track is the whole of what this check is for')
 assert(scramble.forward>1.5&&scramble.advance>.5,'seed '+seed+': a pickup is stalled on '
  +(bare.grade*100).toFixed(2)+'% of '+bare.on+' at '+bare.x.toFixed(0)+','+bare.y.toFixed(0)+' - '
  +scramble.forward.toFixed(3)+' m/s and '+scramble.advance.toFixed(2)+' m of advance. Rock is a '
  +'scramble rather than a track and 4 m/s is not asked of it, but a vehicle that cannot move at all '
  +'is a trap the player cannot drive out of')
 assert(bare.on&&trial('pickup',bare.on).stop>trial('pickup','gravel').stop,'seed '+seed+': '
  +bare.on+' is no longer looser than gravel, so TRACK above no longer says what the physics says - '
  +'re-decide which surfaces are a graded track before trusting the two bars')
 console.log({track:{on:track.on,grade:+track.grade.toFixed(4),v:+up.forward.toFixed(3),advance:+up.advance.toFixed(2)},
  scramble:{on:bare.on,grade:+bare.grade.toFixed(4),v:+scramble.forward.toFixed(3),advance:+scramble.advance.toFixed(2)}})
 // Drive between markers using the live terrain, steering and tyre model.
 for(const peak of [false,true]){
  expedition(g,peak)
  const j=g.life.job,p=j.points[0],a=car(9,'player','pickup',p.x,p.y,peak?Math.PI/2:0)
  const held=new Map()
  g.cars.push(a)
  for(let tick=0;tick<24000&&g.life.job;tick++){
   const q=j.points[j.index],dx=q.x-a.x,dy=q.y-a.y,d=Math.hypot(dx,dy)
   const delta=Math.atan2(dx,dy)-a.a,err=Math.atan2(Math.sin(delta),Math.cos(delta))
   const target=!j.index?0:j.index===j.points.length-1?Math.min(6,d*.86):Math.max(3.8,10-6*Math.abs(err))
   const cmd={gas:Math.min(1,Math.max(0,(target-a.v)*.45)),turn:Math.max(-1,Math.min(1,err*1.8)),brake:a.v>target+.25?.53:0,lock:true}
   move(a,cmd,surf(a.x,a.y));g.terrain(a,step)
   // IS ANYTHING STANDING IN THE ROUTE THAT THE TRUCK CANNOT GET THROUGH?
   //
   // This line used to assert that NO blocking prop came within the truck's box plus a metre,
   // anywhere on either route, and it reported `fieldGate near gate 3`. The gate was exactly where
   // it is meant to be. city/outdoors.js stands a field gate ON the fern trail - "that is where a
   // boundary crosses a footpath" - and tools/cloudcap.mjs asserts that it is there (gates>=32)
   // while forbidding everything else in the bed: "only the gate you walk through belongs in the
   // middle of a footpath". Two files had already decided this, and a third was failing the build
   // over it. A PROXIMITY TEST IS A PROXY FOR "THE PLAYER IS STUCK", and like every proxy in
   // AGENTS.md's list it stopped being true of the thing it stood for.
   //
   // Censused over four seeds and both routes, the truck reaches three kinds of thing and no
   // others: the field gate on the fern trail at v=40 (non-peak route, 0.89 to 1.22 m inside the
   // old margin, arriving at 9.4-10.0 m/s), the stile beside it at v=41 (peak route, 1.26 to
   // 1.44 m inside, at 9.9-10.2 m/s), and the serpentine's marker posts at gates 20 and 21, which
   // it clears by 0.87 m or more and never touches.
   //
   // So ASK THE GAME, not the geometry. A wooden gate across a track is something a pickup goes
   // through: game.js collide() breaks any non-stone prop whose material cannot absorb the impact,
   // and 14 hp of wood against a pickup at 9 m/s is not close. The contact is resolved here with
   // physics.js resolve() - the game's own contact test, so there is no second copy of the window
   // or of the material table to drift - handed to g.collide(), and then the thing is asked whether
   // it is still standing. Anything the truck merely bounces off (stone, a crag, a wall, a prop too
   // heavy for the speed it is met at) survives and fails below BY NAME with the speed in it, which
   // is the real trap this check is for. A gate is smashed and the run carries on, which is what a
   // player does. And because the truck now really hits things, the route has to be completable
   // THROUGH them, which assert.equal(g.life.job,null) below has been saying all along.
   // AND IT IS BEING STOPPED THAT MATTERS, NOT BEING TOUCHED. The first draft failed the moment a
   // contact left the prop standing, and that is not the same thing: collide() only breaks something
   // when the CLOSING speed along the contact normal is high enough, so a truck brushing past a
   // stile at 10 m/s leaves it there and is not stopped by it for a moment. Mutation-tested into
   // existence - narrowing the search window turned a passing run into a red about a stile the truck
   // drove straight past. So a prop is a trap when the truck is STILL in contact with it a second
   // later, which is a sentence about the player's experience and not about one frame's geometry.
   if(tick%12===0)for(const o of g.world.near(a.x,a.y,5)){
    if(!o.block||o.gone)continue
    const n=resolve(a,o);if(!n)continue
    g.collide(a,o)
    met++
    if(o.gone){held.delete(o.id);continue}
    // contact has to be CONTINUOUS to count: a prop met again a minute later starts its clock afresh
    const was=held.get(o.id)
    const since=was&&tick-was.last<=24?was.since:tick
    held.set(o.id,{since,last:tick})
    assert(tick-since<120,'a '+o.type+' ('+o.w+' x '+o.l+' m of '+(o.mat||'nothing')+') is standing '
     +'in the expedition route at gate '+j.index+' on seed '+seed+', and the truck has been pressed '
     +'against it for '+((tick-since)/120).toFixed(1)+' s at '+a.v.toFixed(2)+' m/s without shifting '
     +'it. A gate you smash is fine - that is the game - but something the truck bounces off and '
     +'cannot pass is a trap the player cannot drive out of')
   }
   g.t+=step
   freightStep(g,j,a)
  }
  console.log({peak,index:j.index,x:a.x,y:a.y,health:j.health})
  // DID THE TRUCK GET ROUND? This used to be a bare assert.equal(g.life.job,null), which on a stall
  // printed five hundred lines of car state and not one word about where or why. What it has to be
  // true of is that the job can be finished, so it says which marker the truck stopped at, how far
  // short, how fast it was still going and how steep the leg it was on is - the three numbers
  // anybody diagnosing it would measure first.
  if(g.life.job){
   const q=j.points[j.index],prev=j.points[Math.max(0,j.index-1)]
   const n=44,dL=Math.hypot(q.x-prev.x,q.y-prev.y)/n
   let steep=0,prevH=ground(g.seed,prev.x,prev.y)
   for(let k=1;k<=n;k++){const t=k/n,h=ground(g.seed,prev.x+(q.x-prev.x)*t,prev.y+(q.y-prev.y)*t)
    steep=Math.max(steep,Math.abs(h-prevH)/dL);prevH=h}
   stalls.push('seed '+seed+', the '+(peak?'peak':'valley')+' expedition: the truck never reached '
    +'marker '+j.index+' ('+q.name+') in 200 s of driving. It stopped '
    +Math.hypot(q.x-a.x,q.y-a.y).toFixed(1)+' m short at '+a.x.toFixed(1)+','+a.y.toFixed(1)
    +' doing '+a.v.toFixed(2)+' m/s on '+surf(a.x,a.y)+' with '+a.hp.toFixed(0)+' hp, and the leg it '
    +'was on - '+prev.name+' to '+q.name+' - has a steepest metre of '+(steep*100).toFixed(1)+'%. '
    +'GEOGRAPHY.md puts an exceptional climb at 12-20%: past about 60% a pickup at full throttle '
    +'does not move, so a leg steeper than that is a marker pointing at a wall')
   g.life.job=null                 // so the remaining seeds are measured too - see `stalls` below
  }
  assert.equal(g.life.job,null)
 }
}
