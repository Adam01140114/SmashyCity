// YOU CANNOT DRIVE THROUGH AN AMBULANCE.
//
// Robert: "my car can still go right through certain objects like an ambulance for example, that
// cannot happen."
//
// He was right, and the cause was not a collision bug - there was no collision at all. The
// ambulance is drawn by rhythm.js emergencyArt straight out of `g.response`. It is not a car in
// g.cars and it is not an item in the world, so NO code path in the game had anything to resolve
// against: it was scenery that happened to be car-shaped, exactly as solid as a painted line.
//
// So the test is not "does the push-out work". It is "is there anything there at all", asked of
// the world the way the game asks it - world.near(), the same call city/physics.js and every
// walker use - and asked again once the scene is over, because a solid left behind is an invisible
// wall in the middle of a street.
import assert from 'node:assert/strict'
import {ambulance,ambulanceSolid,AMBULANCE_BOX,respond} from '../city/rhythm.js'

// a stub world that records what is placed, and answers near() out of it - the same shape of
// harness tools/bushburst.mjs uses, for the same reason: drive the real entry point
function stubWorld(){
 const items=new Set()
 return {
  items,
  place(o,remove=false){remove?items.delete(o):items.add(o)},
  near(x,y,r){return [...items].filter(o=>Math.abs(o.x-x)<r+o.w&&Math.abs(o.y-y)<r+o.l)},
  base:o=>0, surface:()=>'road', at:()=>({items:[]})
 }
}
const game=(resp,t)=>({t,seed:413,response:resp,world:stubWorld(),cars:[],players:[],emit(){},spray(){}})

// a scene on an east-west street: dx=1, dy=0, long enough to run its full course
const SPAN=48, R={x:400,y:200,dx:1,dy:0,time:0,span:SPAN}
const dur=SPAN/12

// 1. WHILE IT IS PARKED THERE IS SOMETHING THERE. Walk the whole scene and find the parked window.
let parkedFrames=0, solidFrames=0, box=null, placedAt=null
const g=game(R,0)
for(let t=0;t<dur+40;t+=.25){
 g.t=t
 const r=ambulance(g)
 const o=ambulanceSolid(g)
 if(r&&r.parked){
  parkedFrames++
  if(o)solidFrames++
  if(o){box=o;placedAt={x:r.x,y:r.y}}
  // and the world agrees: asking it the way the game does finds a blocker right there
  const found=g.world.near(r.x,r.y,2).filter(q=>q.block)
  assert(found.length>0,'the ambulance is parked at '+r.x.toFixed(0)+','+r.y.toFixed(0)+
   ' and world.near() finds nothing solid there - you drive straight through it')
 }
}
assert(parkedFrames>20,'the scene never parked ('+parkedFrames+' frames) - the fixture is wrong, not the game')
assert.equal(solidFrames,parkedFrames,'the ambulance was parked for '+parkedFrames+' samples and solid for '+solidFrames)

// 2. IT IS AMBULANCE-SHAPED, not a point and not a building. Across the street it is its width;
//    along it, its length - and the art draws a 5.4 m body, so a 2 m box would let you clip the nose.
assert(box,'nothing was ever placed')
assert(box.block===true,'the ambulance item does not block')
assert(Math.abs(box.w-AMBULANCE_BOX.l)<.01&&Math.abs(box.l-AMBULANCE_BOX.w)<.01,
 'an ambulance lying east-west measures '+box.w.toFixed(2)+' x '+box.l.toFixed(2)+
 ' - it should be '+AMBULANCE_BOX.l+' along the street by '+AMBULANCE_BOX.w+' across')
assert(box.h>1.9,'the ambulance box is '+box.h+' m tall; the art draws a light bar at 2.4')

// 3. AND IT IS TAKEN AWAY. A solid left behind is worse than no solid: an invisible wall in a
//    street, with nothing drawn where it is.
g.t=0; ambulanceSolid(g)                      // (place one again)
g.t=dur+60                                    // past the end of the scene
ambulanceSolid(g)
assert.equal([...g.world.items].filter(o=>o.block).length,0,
 'the ambulance scene is over and its solid is still in the world - an invisible wall in the street')

// 4. IT BLOCKS WHILE IT IS MOVING TOO, AND THE BOX GOES WITH IT.
//
//    THIS ASSERTION USED TO SAY THE OPPOSITE, and that is the whole lesson. It read
//    `assert.equal(movingWithSolid,0,'the ambulance is solid ... while it is still moving')` - it
//    guarded the bug. The reasoning was "a wall that slides down the road would shunt anyone beside
//    it", which sounds right until you count what it leaves: ambulance() has three phases, driving in
//    over span/APPROACH seconds, 14 parked, then the same run out again. At MIN_RUN 56-96 m and
//    APPROACH 12 m/s that is a third to a half of every ambulance's life on screen with no collision
//    on it at all - and those are precisely the seconds it is moving, which is when a player aims at
//    one. Robert reported driving through ambulances twice; the second time, this line was why.
//
//    A check can be green, deliberate, well argued and wrong about what it wants. Re-read the ones
//    that assert an ABSENCE hardest: this one had a comment explaining why the hole was correct.
{
 const g2=game(R,0)
 let moving=0, movingWithSolid=0, followed=0, drift=0
 let last=null
 for(let t=0;t<dur+40;t+=.25){
  g2.t=t
  const r=ambulance(g2), o=ambulanceSolid(g2)
  if(!r)continue
  if(!r.parked){moving++;if(o)movingWithSolid++}
  if(o){
   // THE BOX MUST BE WHERE THE AMBULANCE IS, not where it was. A solid that lags is a solid in the
   // wrong place, which is the same fault one level down.
   const d=Math.hypot(o.x-r.x,o.y-r.y)
   if(d>drift)drift=d
   if(last&&(Math.abs(o.x-last.x)>.001||Math.abs(o.y-last.y)>.001))followed++
   last={x:o.x,y:o.y}
  }
 }
 assert(moving>0,'no sample caught the ambulance moving, so this section asserted nothing at all')
 assert.equal(movingWithSolid,moving,'the ambulance has no collision on it for '+(moving-movingWithSolid)
  +' of the '+moving+' samples where it is moving - you can drive through it while it arrives and '
  +'while it leaves, which is a third to a half of the time it is on screen')
 assert(drift<.01,'the solid lagged the ambulance by up to '+drift.toFixed(2)+' m - the box is not '
  +'where the vehicle is drawn')
 assert(followed>4,'the solid never moved across '+moving+' moving samples ('+followed+' moves seen), '
  +'so it is pinned somewhere and only looks attached')
 console.log('          solid for all '+moving+' moving samples too, box following within '
  +drift.toFixed(3)+' m across '+followed+' moves')
}

// 5. AND THE GAME CALLS IT. All of the above is a function nobody runs unless the step does.
{
 const {readFileSync}=await import('node:fs')
 const src=readFileSync(new URL('../city/game.js',import.meta.url),'utf8')
 // a LIVE call, not a commented-out one: /ambulanceSolid\(this\)/ matches "//ambulanceSolid(this)"
 // just as happily, and a check that passes on commented-out code is not checking anything
 const live=src.split('\n').some(L=>/ambulanceSolid\(this\)/.test(L)&&!/^\s*\/\//.test(L))
 assert(live,'city/game.js never calls ambulanceSolid - the ambulance is scenery again')
}

console.log('ambulance: solid for all '+parkedFrames+' parked samples ('+box.w.toFixed(2)+' x '+box.l.toFixed(2)
 +' x '+box.h+' m), solid while it drives in and out as well, and gone from the world when the scene ends')

// AN AMBULANCE HAS TO ARRIVE, NOT APPEAR. Robert: "ambulances still spawn like right next to me
// sometimes." They parked 6 m from the wreck - under a car and a half - so whatever the approach
// did, what you ended up looking at was an ambulance beside your window that had not been there a
// moment ago. Nothing checked either distance, so nothing noticed.
//
// Measured against the real world rather than the fixture above, because what matters is the
// distances a player actually gets, and those depend on how much clear road a street has.
{
 const {World,B}=await import('../city/world.js')
 const {respond,ambulance}=await import('../city/rhythm.js')
 const w=new World(413)
 let tried=0,found=0,park=1e9,first=1e9
 for(let i=-14;i<=14;i++)for(let j=-14;j<=14;j++)for(const [ox,oy] of [[24,0],[0,24]]){
  const x=i*B+ox,y=j*B+oy
  w.stream(x,y,0)
  if(w.surface(x,y)!=='road')continue
  tried++
  const g={t:100,world:w,response:null}
  respond(g,{x,y,z:0,deck:false,p:{cls:'car'}})
  if(!g.response)continue
  found++
  park=Math.min(park,Math.hypot(g.response.x-x,g.response.y-y))
  const a=ambulance({t:101.5,response:g.response,world:w})
  if(a)first=Math.min(first,Math.hypot(a.x-x,a.y-y))
 }
 assert(tried>400,'only '+tried+' road points found, so this measures almost nothing')
 assert(found/tried>.5,'only '+(found/tried*100).toFixed(0)+'% of road crashes get an ambulance at all '
  +'('+found+' of '+tried+') - the run-up it demands has been raised too far, and an ambulance that '
  +'never comes is a worse answer than one that comes too close')
 assert(park>12,'the ambulance parks '+park.toFixed(1)+' m from the wreck, which is close enough to '
  +'read as appearing beside you rather than pulling up at the scene')
 assert(first>50,'the ambulance is first drawn '+first.toFixed(1)+' m from the wreck - too close to '
  +'be seen coming, so it reads as a spawn rather than an arrival')
 console.log('          responds to '+(found/tried*100).toFixed(0)+'% of road crashes; parks no closer '
  +'than '+park.toFixed(1)+' m; first drawn no closer than '+first.toFixed(1)+' m')
}
