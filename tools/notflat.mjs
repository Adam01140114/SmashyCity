import assert from 'node:assert/strict'
import {ground,slope,ROAD,TERRAIN} from '../city/terrain.js'
import {B,World,zone} from '../city/world.js'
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
//   leaving the ground      game.js launches a car when the ground's rate of climb drops by more than 1 m/s in a
//                           frame at over 9 m/s - a crest. On an ordinary straight road that must never happen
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
let worst=null,patches=0
for(const seed of SEEDS){
 const w=new World(seed)
 for(let ci=-20;ci<=120;ci+=seed===SEEDS[0]?7:29)for(let cj=-24;cj<=120;cj+=seed===SEEDS[0]?7:29){
  for(const [ox,oy,what] of [[24,24,'a block'],[0,24,'a road'],[24,0,'a road'],[0,0,'a junction']]){
   const x=ci*B+ox,y=cj*B+oy
   w.stream(x,y,1)
   if(EXEMPT.has(w.surface(x,y)))continue
   patches++
   const r=outOfPlane(seed,x-PATCH/2,y-PATCH/2,PATCH,9)
   if(!worst||r<worst.r)worst={r,x,y,what,seed,zone:zone(seed,ci,cj),surface:w.surface(x,y)}
  }
 }
}
assert(patches>1100,'only looked at '+patches+' patches of ground - that is not a survey')
assert(worst.r>=FLOOR,'the flattest ground in the world is '+worst.what+' at '+worst.x+','+worst.y+' ('
 +worst.zone+', '+worst.surface+', seed '+worst.seed+'): it departs from a plane by '+worst.r.toFixed(4)
 +' m over '+PATCH+' m, under the '+FLOOR+' m floor. Terrain is not allowed to be a sheet of glass.')

// 2. ...AND IT STILL DRIVES, which is the half that stops anyone passing the first half by cranking the amplitude.
//    Three numbers, measured along real straight roads at 30 m/s:
//
//    a) leaving the ground. game.js (Getaway.terrain) launches a car when the ground's rate of climb drops by more
//       than 1 m/s in a frame at over 9 m/s. On a road over hilly ground that is the game working as intended - the
//       Heights has a crest you are meant to fly off - so the test is that it never happens on a road whose ground
//       is gentle. A road across level ground that throws the car in the air is a road nobody can drive.
//    b) what the body feels: a quarter car, 1.4 Hz, half damped, on the ground profile. The rigid second difference
//       of the ground is NOT this number - the mesh is 4 m facets, so it reads tens of g at every facet edge and
//       says the same about the terrain this file never touched. The spring is what a passenger gets.
//    c) wander: the cross slope pushes the car sideways with no hand on the wheel (game.js: vx -= sx*9*h). A steady
//       cross slope is a hillside you lean against; what makes a road tiring is the slope CHANGING, so the steady
//       part is taken out before the drift is integrated.
const SPEED=30, FRAME=1/60, SUB=1/240    // 108 km/h, one frame, and a finer step for the spring
function straightRoads(limit){
 const out=[]
 for(const seed of SEEDS){
  const w=new World(seed)
  for(let ci=-10;ci<=40&&out.length<limit;ci+=3)for(let cj=-20;cj<=40;cj+=7){
   const x=ci*B,y=cj*B+4
   let road=true
   for(let d=0;d<300;d+=30){w.stream(x,y+d,1);if(w.surface(x,y+d)!=='road')road=false}
   if(!road)continue
   out.push([seed,x,y]);break
  }
 }
 return out
}
function drive(seed,x,y,metres){
 // (a) the launch rule, at the frame rate game.js runs the rule at
 let pg=null,launches=0
 const G=[];for(let d=0;d<=metres;d+=SPEED*FRAME)G.push(ground(seed,x,y+d))
 for(let i=1;i<G.length;i++){const gv=(G[i]-G[i-1])/FRAME;if(pg!==null&&pg-gv>1)launches++;pg=gv}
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

console.log('Not flat: '+patches+' patches of ground, flattest '+worst.r.toFixed(3)+' m off a plane over '+PATCH
 +' m ('+worst.what+' in '+worst.zone+', seed '+worst.seed+')')
console.log('Still drives: '+runs.length+' straight roads at '+SPEED+' m/s - '+perKm.toFixed(2)+' take-offs per km '
 +'and none on gentle ground, body '+med.toFixed(3)+'g rms (smoothest road '+smoothest.toFixed(3)+'g), '
 +'wander '+drifts[drifts.length>>1].toFixed(1)+' m over 300 m')
