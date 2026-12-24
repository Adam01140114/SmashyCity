import assert from 'node:assert/strict'
import {ground,slope,ROAD,TERRAIN} from '../city/terrain.js'
import {B,World,zone} from '../city/world.js'
import {axlePose,crestLift} from '../city/physics.js'
import {flatAt} from '../city/flats.js'
// Nothing in the terrain is perfectly flat - Robert's rule, and the two ways of getting it wrong.
//
// "in real life you would never see perfectly straight ground like this". He was right, and the screenshot that
// proved it was 200 m of road at x = -576 running from y = 888 to 1088 at height 0.000 with a dead-level beach
// beside it: the shore mask (terrain.js under) multiplied the hills, the off-road detail AND the road's own crown
// and roll down to nothing wherever a chunk touched water, and a third of the city touches water.
//
// So this file checks BOTH halves, and the second half matters as much as the first. The cheap way to pass the
// flatness half is to turn the amplitude up until the car is bucking over the ground, which would trade a look
// nobody likes for a game nobody can drive. The ride numbers below are measured with game.js's own rules - the
// ones in Getaway.terrain - so they are what the car actually gets, not a guess:
//
//   vertical acceleration   the car follows the ground, so d2G/dt2 along the path, in g
//   leaving the ground      physics.js crestLift: the ground curving away faster than gravity can hold the wheels
//                           on it. On an ordinary straight road that must never happen
//   steering wander         the cross slope pushes the car sideways (vx -= sx*9*h). A road is crowned, so some
//                           drift toward the kerb is real; a lot of it is a road you have to fight
const SEEDS=[413,4242]
const EXEMPT=new Set(['water','bridge','ice'])   // water is not ground; a bridge deck is a structure, not terrain
const PATCH=40, FLOOR=.03                // a patch the size of a city block must wander at least 3 cm off a plane

// how far a patch of ground departs from the best-fit plane through it (metres)
function outOfPlane(seed,x0,y0,size,n){
 const pts=[]
 for(let a=0;a<=n;a++)for(let b=0;b<=n;b++){const x=x0+b*size/n,y=y0+a*size/n;pts.push([x,y,ground(seed,x,y)])}
 let sx=0,sy=0,sz=0,sxx=0,sxy=0,syy=0,sxz=0,syz=0
 for(const [x,y,z] of pts){sx+=x;sy+=y;sz+=z;sxx+=x*x;sxy+=x*y;syy+=y*y;sxz+=x*z;syz+=y*z}
 const N=pts.length,A=[[sxx,sxy,sx],[sxy,syy,sy],[sx,sy,N]],bv=[sxz,syz,sz]
 for(let i=0;i<3;i++){
  let p=i;for(let k=i+1;k<3;k++)if(Math.abs(A[k][i])>Math.abs(A[p][i]))p=k
  ;[A[i],A[p]]=[A[p],A[i]];[bv[i],bv[p]]=[bv[p],bv[i]]
  for(let k=i+1;k<3;k++){const f=A[k][i]/A[i][i];for(let j=i;j<3;j++)A[k][j]-=f*A[i][j];bv[k]-=f*bv[i]}
 }
 const s=[0,0,0]
 for(let i=2;i>=0;i--){let t=bv[i];for(let j=i+1;j<3;j++)t-=A[i][j]*s[j];s[i]=t/A[i][i]}
 let lo=1/0,hi=-1/0
 for(const [x,y,z] of pts){const r=z-(s[0]*x+s[1]*y+s[2]);if(r<lo)lo=r;if(r>hi)hi=r}
 return hi-lo
}

// 1. NOTHING IS FLAT. Blocks, roads, the middle of a junction, across the whole map and both kinds of terrain
//    generator - the procedural one and the hand-built coast town you start in.
//
//    THE STEP IS PART OF THE ASSERTION. This sweep used to be a lattice alone, one chunk in seven each
//    way - 2% of the chunks it ran over, 98% of the world never looked at. That is the same shape as the
//    bug AUDIT.md records three times (catalogue.mjs and models.html stepping two chunks at a time,
//    breakwater.mjs comparing every other point), and it is worse here than it looks, because this test
//    is a search for the FLATTEST patch: a coarse step cannot report a flat it never stood on. A
//    localised shore flat - which is precisely what Robert photographed - fits between the teeth of a
//    336 m comb. So the sweep is now two sweeps with different jobs, and says which is which:
//
//      the core      every chunk within CORE of the origin, step 1, nothing skipped. This is the city
//                    the player starts in and drives most, and no flat patch in it can hide.
//      the lattice   the old wide comb, kept, because the map is 6,700 km2 and the far biomes have to be
//                    reached somehow. It is a sample of the far world and is not claimed to be more.
//
//    AND WHAT IT MUST HAVE EXAMINED IS NAMED BEFORE IT LOOKS. A count of patches says nothing about
//    WHERE they were: the flat that started all this was on the shore, under the water mask, and a
//    survey that never left the dry middle of the city would have reported a confident green. So the
//    surfaces and the two generators below have to turn up in the sample, and the run fails listing
//    whichever did not.
const CORE=8
const MUST_SURFACE=['road','grass','sand','gravel','stone','snow']
const MUST_PLACE=['the hand-built coast town','the procedural city','ground beside water']
let worst=null,patches=0
// Keep the whole distribution, not only the minimum. AUDIT.md: when a check fails by millimetres the
// first thing to know is the margin on the patches that still PASS - if they are all on a knife edge
// then the clearance is the fault, and if one place is an outlier then that place is. Printing the six
// flattest and the low percentiles tells those two apart without running another survey, and it is how
// anyone can see at a glance whether the declared-flat list below is doing real work or hiding a trend.
const flats=[]
const excused=new Map()
const sawSurface=new Set(),sawPlace=new Set(),sawZone=new Set()
for(const seed of SEEDS){
 const w=new World(seed)
 const chunks=[]
 if(seed===SEEDS[0])for(let ci=-CORE;ci<=CORE;ci++)for(let cj=-CORE;cj<=CORE;cj++)chunks.push([ci,cj])
 for(let ci=-20;ci<=120;ci+=seed===SEEDS[0]?7:29)for(let cj=-24;cj<=120;cj+=seed===SEEDS[0]?7:29)
  if(!(seed===SEEDS[0]&&Math.abs(ci)<=CORE&&Math.abs(cj)<=CORE))chunks.push([ci,cj])
 for(const [ci,cj] of chunks){
  const z=zone(seed,ci,cj)
  for(const [ox,oy,what] of [[24,24,'a block'],[0,24,'a road'],[24,0,'a road'],[0,0,'a junction']]){
   const x=ci*B+ox,y=cj*B+oy
   w.stream(x,y,2)
   const sf=w.surface(x,y)
   if(EXEMPT.has(sf))continue
   patches++
   sawSurface.add(sf);sawZone.add(z)
   if(z==='Breakwater')sawPlace.add('the hand-built coast town')
   if(z==='Downtown'||z==='Sunset Strip'||z==='Old town')sawPlace.add('the procedural city')
   // the shore mask is the thing that ironed the world flat, so the survey has to stand on ground that
   // the mask reaches: a patch whose own 40 m square contains water at all
   for(const [dx,dy] of [[-PATCH/2,0],[PATCH/2,0],[0,-PATCH/2],[0,PATCH/2]])
    if(w.surface(x+dx,y+dy)==='water')sawPlace.add('ground beside water')
   const r=outOfPlane(seed,x-PATCH/2,y-PATCH/2,PATCH,9)
   // A DECLARED FLAT IS NOT A FAILURE. city/flats.js carries FLAT_BY_DECISION - the places the
   // project has decided are deliberately level, each with its reason and its measured footprint:
   // an airfield pavement (a runway on rolling ground is a crash), a parking deck, an interior.
   // Without this, the first thing this check finds is an airport apron, and the only ways to make
   // it green are to delete the exemption or to make a runway bumpy. Both are wrong.
   //
   // The entry is kept and PRINTED rather than silently skipped, so the exemption list stays visible
   // and someone has to justify any growth in it. flats.js also publishes how far each exemption's
   // flattening may extend past the thing that needs it, which tools/flatbydecision.mjs holds it to -
   // so the escape hatch here cannot be widened without that check going red.
   const declared=flatAt(seed,x,y)
   if(declared){excused.set(declared.what||'flat by decision',
    (excused.get(declared.what||'flat by decision')||0)+1);continue}
   flats.push({r,x,y,what,seed,zone:z,surface:sf})
   if(!worst||r<worst.r)worst={r,x,y,what,seed,zone:z,surface:sf}
  }
 }
}
assert(patches>1100,'only looked at '+patches+' patches of ground - that is not a survey')
{
 const missS=MUST_SURFACE.filter(k=>!sawSurface.has(k)),missP=MUST_PLACE.filter(k=>!sawPlace.has(k))
 assert(!missS.length&&!missP.length,'the survey measured '+patches+' patches and still never stood on '
  +[...missS,...missP].join(', ')+'. A patch count is not coverage: the flat ground that started this rule '
  +'was on the shore, under the water mask, and a survey that stays in the dry middle of the city reports a '
  +'confident green about it. Saw surfaces: '+[...sawSurface].sort().join(' ')+'; places: '
  +[...sawPlace].join(', ')+'.')
}
flats.sort((a,b)=>a.r-b.r)
const flatPc=q=>flats.length?flats[Math.min(flats.length-1,Math.floor(q*flats.length))].r:NaN
console.log('Flattest ground ('+PATCH+' m square, metres off its own best-fit plane, floor '+FLOOR+'):')
for(const f of flats.slice(0,6))
 console.log('   '+f.r.toFixed(4)+'  '+f.what+' at '+f.x+','+f.y+'  '+f.zone+'/'+f.surface+', seed '+f.seed)
console.log('   and the distribution: 1% '+flatPc(.01).toFixed(3)+'  5% '+flatPc(.05).toFixed(3)
 +'  median '+flatPc(.5).toFixed(2)+'  over '+flats.length+' patches judged')
assert(worst.r>=FLOOR,'the flattest ground in the world is '+worst.what+' at '+worst.x+','+worst.y+' ('
 +worst.zone+', '+worst.surface+', seed '+worst.seed+'): it departs from a plane by '+worst.r.toFixed(4)
 +' m over '+PATCH+' m, under the '+FLOOR+' m floor. Terrain is not allowed to be a sheet of glass.')

// 2. ...AND IT STILL DRIVES, which is the half that stops anyone passing the first half by cranking the amplitude.
//    Three numbers, measured along real straight roads at 30 m/s:
//
//    a) leaving the ground. game.js (Getaway.terrain) asks physics.js crestLift, which launches a car when the
//       ground curves away from under it faster than gravity can hold it there - v squared over the radius of the
//       crest, against gravity. On a road over hilly ground that is the game working as intended - the
//       Heights has a crest you are meant to fly off - so the test is that it never happens on a road whose ground
//       is gentle. A road across level ground that throws the car in the air is a road nobody can drive.
//    b) what the body feels: a quarter car, 1.4 Hz, half damped, on the ground profile. The rigid second difference
//       of the ground is NOT this number - the mesh is 4 m facets, so it reads tens of g at every facet edge and
//       says the same about the terrain this file never touched. The spring is what a passenger gets.
//    c) wander: the cross slope pushes the car sideways with no hand on the wheel (game.js: vx -= sx*9*h). A steady
//       cross slope is a hillside you lean against; what makes a road tiring is the slope CHANGING, so the steady
//       part is taken out before the drift is integrated.
const SPEED=30, FRAME=1/60, SUB=1/240, PHYS=1/120  // 108 km/h, one frame, a finer step for the spring,
                                                   // and the step game.js runs the launch rule at
function straightRoads(limit){
 const out=[]
 for(const seed of SEEDS){
  const w=new World(seed)
  for(let ci=-10;ci<=40&&out.length<limit;ci+=3)for(let cj=-20;cj<=40;cj+=7){
   const x=ci*B,y=cj*B+4
   // EVERY 4 m, not every 30. A rail is a straight line in world coordinates and the street under it is
   // displaced by alignment.js, so a ten-point check over 300 m leaves 29 m between samples for the road
   // to end - and then the ride numbers below are measured over a field. AUDIT.md's note on curb.mjs is
   // the same mistake: assert the surface under every sample, and throw the run away if it leaves.
   let road=true
   for(let d=0;d<=300&&road;d+=4){w.stream(x,y+d,2);if(w.surface(x,y+d)!=='road')road=false}
   if(!road)continue
   out.push([seed,x,y]);break
  }
 }
 return out
}
function drive(seed,x,y,metres){
 // (a) the launch rule. THE REAL ONE: physics.js crestLift, called at the step game.js calls it at,
 // with the axle grade game.js feeds it. This file used to hold a second copy of the rule written out
 // longhand, and when the rule was replaced the copy went on measuring a game that no longer existed -
 // the exact failure AUDIT.md calls "two lists of the same numbers in two files". There is one copy now.
 let launches=0,was=false
 const body={age:0,a:0,x,y,p:{l:4.49,w:2.14}}
 const G=[];for(let d=0;d<=metres;d+=SPEED*FRAME)G.push(ground(seed,x,y+d))
 for(let d=0;d<=metres;d+=SPEED*PHYS){
  body.x=x;body.y=y+d;body.age=d/SPEED
  const pose=axlePose(body,(px,py)=>ground(seed,px,py),ground(seed,x,y+d))
  const off=crestLift(body,pose.grade,SPEED,PHYS)!==null
  if(off&&!was)launches++                      // one take-off, not one frame of one take-off
  was=off
 }
 // (b) the body on its spring, and (c) the sideways push
 const wn=2*Math.PI*1.4,Z=.5
 let z=0,v=0,sum=0,n=0;const sx=[]
 for(let d=0;d<=metres;d+=SPEED*SUB){
  const g=ground(seed,x,y+d),a=-wn*wn*(z-g)-2*Z*wn*v
  v+=a*SUB;z+=v*SUB
  if(d>20){sum+=(a/9.81)**2;n++}
  sx.push(slope(seed,x,y+d)[0])
 }
 const mean=sx.reduce((p,q)=>p+q,0)/sx.length
 let vx=0,drift=0
 for(const s of sx){vx-=(s-mean)*9*SUB;drift+=vx*SUB}
 const relief=Math.max(...G)-Math.min(...G)
 return {launches,rms:Math.sqrt(sum/n),drift:Math.abs(drift),relief}
}
const runs=straightRoads(40).map(([seed,x,y])=>({seed,x,y,...drive(seed,x,y,300)}))
assert(runs.length>=20,'only found '+runs.length+' straight roads 300 m long to drive')
const km=runs.length*.3
const gentle=runs.filter(r=>r.relief<4)
assert(gentle.length>=6,'no gentle roads in the sample - the launch test has nothing to stand on')
const flung=gentle.reduce((n,r)=>n+r.launches,0)
assert.equal(flung,0,'a car at '+SPEED+' m/s left the ground '+flung+' times on roads laid over gentle ground. '
 +'The surface is a ramp: '+gentle.filter(r=>r.launches).map(r=>r.x+','+r.y).join(' '))
const perKm=runs.reduce((n,r)=>n+r.launches,0)/km
assert(perKm<2.5,'a car is thrown off the ground '+perKm.toFixed(2)+' times per km of straight road (the terrain '
 +'on its own did 1.3): the roll is fighting the car')
const rms=[...runs.map(r=>r.rms)].sort((a,b)=>a-b)
const med=rms[rms.length>>1],smoothest=rms[0]
assert(med<.6,'the body of the car sees '+med.toFixed(3)+'g rms on a typical road - that is a judder, not a ride')
assert(smoothest>.08,'the smoothest road in the game gives the car '+smoothest.toFixed(3)+'g rms. The surface is '
 +'not reaching it: this is the glass road again, and the flatness test above missed it')
const drifts=[...runs.map(r=>r.drift)].sort((a,b)=>a-b)
assert(drifts[drifts.length>>1]<12,'with no hand on the wheel the changing cross slope carries the car '
 +drifts[drifts.length>>1].toFixed(1)+' m sideways over 300 m: a road you have to fight')
assert(drifts[drifts.length>>1]>.3,'the cross slope does nothing at all - the crown is not reaching the ground')

// 3. the knobs that keep both halves true
assert(ROAD.floor>0,'ROAD.floor is what stops a flat biome having a flat road')
assert(ROAD.dip>0&&ROAD.cross>8,'the junction dip is what stops a crossroads being a plane')
assert(ROAD.settle>0,'the wheel tracks are what stop the lane being a plane')
assert(ROAD.crown>0,'the crown is what stops the road being level across')
assert(ROAD.dip<.2&&ROAD.settle<.1,'the junction dip or the wheel settle is deep enough to be a pothole')
assert(ROAD.gate[1]-ROAD.gate[0]>2,'the grid gate got narrow again - it steps the ground and launches the car')
assert(TERRAIN.cells>=12,'the sample grid got coarser - the crown and the settle are 4 m shapes already')

console.log('Not flat: '+patches+' patches of ground ('+((2*CORE+1)**2)+' chunks of the core at step 1, plus '
 +'the wide lattice), '+sawZone.size+' districts, surfaces '+[...sawSurface].sort().join('/')+' - flattest '+worst.r.toFixed(3)+' m off a plane over '+PATCH
 +' m ('+worst.what+' in '+worst.zone+', seed '+worst.seed+')'
 +(excused.size?' · excused as flat by decision: '+[...excused].map(([k,n])=>k+' x'+n).join(', '):''))
console.log('Still drives: '+runs.length+' straight roads at '+SPEED+' m/s - '+perKm.toFixed(2)+' take-offs per km '
 +'and none on gentle ground, body '+med.toFixed(3)+'g rms (smoothest road '+smoothest.toFixed(3)+'g), '
 +'wander '+drifts[drifts.length>>1].toFixed(1)+' m over 300 m')
