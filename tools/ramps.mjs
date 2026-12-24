import {readFileSync} from 'fs'
import {car,move,clamp,rampTop,rampClimb,rampRide,rampOff,RAMP_LIP} from '../city/physics.js'
globalThis.window={THREE:{}}
const {prop}=await import('../city/models.js')

// Robert, twice. First: "make all ramps go both ways, i dont like how one side is angled and the other
// side is flat" - it was a wedge, a slope up one face and a sheer wall on the other, and hitting that
// wall was running into a brick. It became a tent: up from both ends to a ridge in the middle.
//
// Then: "lets make the ramps have diagnol walls on all 4 sides not just the 2." The tent still had two
// sheer triangular walls, along x. A ramp is not a solid block, so driving at one of those did not stop
// the car - it snapped it a metre and a half into the air with no climb at all, which is worse than a
// wall, because the shape promises a wall and the physics gives you a teleport.
//
// It is a low four-sided mound now: it slopes up from EVERY edge to a small flat lip, the box is square
// so the gradient is the same whichever way you come at it, and ONE formula - rampTop() in physics.js -
// is both what models.js draws and what the car rides. This file holds all of that shut:
//   1. what is drawn is what is ridden, sampled triangle by triangle
//   2. all four sides really do slope - no vertical step anywhere round the rim
//   3. a car driven at it from each of the four directions gets the same jump
//   4. game.js actually calls the shared code, instead of keeping a second shape of its own
const fail=m=>{console.error('FAIL: '+m);process.exit(1)}
const models=readFileSync('city/models.js','utf8')
const game=readFileSync('city/game.js','utf8')
// the ramp branch, from its own `else if` to whichever branch follows it - the branch after it keeps
// changing as props are split out into city/models-*.js, so do not name it
// Found by REGEX rather than by a literal, and that is not fussiness. The branch used to read
// `}else if(t==='ramp'){`; another agent cut the branch above it and left ` else if(t==='ramp'){` on
// its own line, and this check reported "the ramp model is gone" about a model that was right there.
// With a swarm moving branches out of this ladder all day, the brace in front is not part of the
// thing being looked for.
const found=/(^|\})\s*else if\(t===['"]ramp['"]\)\{/m.exec(models)
if(!found)fail('the ramp model is gone - no `else if` branch in city/models.js claims the type. If it '
 +'moved into one of the city/models-*.js category files, this check has to follow it there')
const start=found.index
const after=models.indexOf("\n }else",start+8)      // the next branch at the same level, whatever it is
const shape=models.slice(start,after<0?models.length:after)
if(shape.length<400)fail('the ramp branch is '+shape.length+' characters: that is not a four-sided model')

// --- 1. the shape that is drawn IS the surface that is ridden ------------------------------------
// Paint the model into a recorder, turn what it painted into a height field, and compare that field
// with rampTop(). A regex can only say the right words appear in the file; this says the triangles
// are where the physics thinks they are.
// a REAL ramp out of a REAL chunk, so this measures the ramp the game places and not one invented here
const {generate}=await import('../city/world.js')
let o=null
for(let j=0;!o&&j<40;j++)for(let i=-6;!o&&i<=6;i++)o=generate(413,i,j).items.find(q=>q.type==='ramp')||null
if(!o)fail('no chunk in 13 x 40 contains a ramp, so there is nothing to measure')
const SIZE={w:o.w,l:o.l,h:o.h}
const tri=[],box=[]
const m={
 poly:(c,...p)=>{const v=[];for(let k=0;k<p.length;k+=3)v.push([p[k],p[k+1],p[k+2]])
  for(let k=1;k+1<v.length;k++)tri.push([v[0],v[k],v[k+1]])},
 box:(x,y,z,w,l,h)=>box.push({x,y,z,w,l,h:h||0}),
 line:()=>{},text:()=>{},lift:()=>{},building:()=>{},pose(){},
 c:0,noSails:true,ax:0,ay:0,ox:0,oy:0,oz:0}
prop(m,o)
if(tri.length<24)fail('the ramp drew only '+tri.length+' triangles: a four-sided slope cannot be that cheap')
// the highest thing drawn over a point
const drawn=(x,y)=>{
 let z=-9
 for(const [A,B,C] of tri){
  const d=(B[1]-C[1])*(A[0]-C[0])+(C[0]-B[0])*(A[1]-C[1])
  if(!d)continue
  const u=((B[1]-C[1])*(x-C[0])+(C[0]-B[0])*(y-C[1]))/d
  const v=((C[1]-A[1])*(x-C[0])+(A[0]-C[0])*(y-C[1]))/d
  if(u<-1e-6||v<-1e-6||u+v>1+1e-6)continue
  z=Math.max(z,u*A[2]+v*B[2]+(1-u-v)*C[2])
 }
 for(const b of box)if(Math.abs(x-b.x)<=b.w/2&&Math.abs(y-b.y)<=b.l/2)z=Math.max(z,b.z+b.h)
 return z
}
let worst=0,worstAt=null
for(let i=0;i<=40;i++)for(let j=0;j<=40;j++){
 const x=-SIZE.w/2+i*SIZE.w/40,y=-SIZE.l/2+j*SIZE.l/40
 const d=drawn(x,y),want=rampTop(o,x,y)
 if(d<-1)fail('nothing is drawn over ('+x.toFixed(2)+', '+y.toFixed(2)+'), inside the ramp\'s own box: '
  +'the car would ride a surface with a hole in it')
 if(Math.abs(d-want)>worst){worst=Math.abs(d-want);worstAt=[x,y,d,want]}
}
if(worst>.06)fail('what models.js DRAWS and what physics.js RIDES differ by '+worst.toFixed(2)+' m at ('
 +worstAt[0].toFixed(2)+', '+worstAt[1].toFixed(2)+'): drawn '+worstAt[2].toFixed(2)+' m, ridden '
 +worstAt[3].toFixed(2)+' m. That is a ramp lying to the player about where its surface is.')

// --- 2. all four sides slope, and none of them is a step ------------------------------------------
// Walk in from the middle of each of the four edges and watch the height climb. A sheer wall shows up
// as one big jump between two samples a few centimetres apart; a slope never does.
const STEP=.05
for(const [name,ax] of [['south',[0,1]],['north',[0,-1]],['west',[1,0]],['east',[-1,0]]]){
 const half=ax[0]?SIZE.w/2:SIZE.l/2
 let prev=0,biggest=0,rise=0
 for(let d=0;d<=half;d+=STEP){
  const x=ax[0]?-ax[0]*(half-d):0,y=ax[1]?-ax[1]*(half-d):0
  const z=rampTop(o,x,y)
  biggest=Math.max(biggest,z-prev);rise=Math.max(rise,z);prev=z
 }
 if(rise<SIZE.h*.98)fail('coming in from the '+name+' the surface only ever reaches '+rise.toFixed(2)
  +' m of the ramp\'s '+SIZE.h+' m: that side does not go all the way up')
 if(biggest>STEP*1.2)fail('the '+name+' side rises '+biggest.toFixed(2)+' m in '+STEP+' m - that is a '
  +'vertical wall, not a diagonal. This is exactly what Robert was complaining about.')
 // and the drawn geometry has to agree about it, not just the formula
 const edge=drawn(ax[0]?-ax[0]*half+ax[0]*.02:0,ax[1]?-ax[1]*half+ax[1]*.02:0)
 if(edge>.1)fail('the '+name+' edge of the ramp is drawn '+edge.toFixed(2)+' m off the ground: the '
  +'slope starts with a kerb')
}
// the four gradients have to MATCH, or the box is not square: a car coming from the side would be
// thrown harder than one coming up the end. The launch clamps lift into 3..10.2 m/s and at speed that
// hides it, so measure the slope itself rather than only the jump.
const grad=ax=>{const d=.35,half=ax?SIZE.l/2:SIZE.w/2
 return (rampTop(o,ax?0:-(half-d),ax?-(half-d):0)-0)/d}
const grads=[grad(0),grad(1)]
if(Math.abs(grads[0]-grads[1])/Math.max(...grads)>.05)
 fail('the sides rise at '+grads[0].toFixed(2)+' and the ends at '+grads[1].toFixed(2)+' m per metre: a '
  +'ramp you can take from any direction has to be the same climb from any direction, which means a '
  +'square box (city/world.js). This one is '+SIZE.w+' x '+SIZE.l+'.')
// the lip: a flat top you can aim at, and not so big the thing reads as a plinth
if(rampTop(o,0,0)!==SIZE.h)fail('the middle of the ramp is not its full height')
if(!(RAMP_LIP>.05&&RAMP_LIP<.4))fail('the flat lip is '+(RAMP_LIP*100).toFixed(0)+'% of the ramp: either '
 +'a spike you cannot land on or a plinth')

// --- 3. the same jump from all four directions ----------------------------------------------------
// A real car, driven at a real ramp, through the real code - rampRide and rampOff from physics.js, in
// the order game.js applies them (move, then the ramp, then the check for having left a lip).
const H=1/120
const drive=(name,ang,v)=>{
 const sx=Math.sin(ang),sy=Math.cos(ang)
 const a=car(1,'player','sedan',o.x-sx*14,o.y-sy*14,ang,v)
 a.vx=sx*v;a.vy=sy*v
 let lift=0,peak=0,liftAt=null,land=null
 for(let k=0;k<420;k++){
  move(a,{turn:0,gas:v>20?1:0,brake:0},'road',H)
  rampRide(a,o)
  if(rampOff(a)){
   a.vz=clamp(a.vz,3,10.2);a.ramped=null;a.nextJump=a.age+.4
   if(!liftAt){lift=a.vz;liftAt=[a.x,a.y]}
  }
  peak=Math.max(peak,a.z)
  if(liftAt&&!land&&a.z<=.01&&k>2)land=[a.x,a.y]
  if(land)break
 }
 if(!liftAt)fail('driven at the ramp from the '+name+' at '+v+' m/s the car never left a lip at all')
 if(!land)fail('driven at the ramp from the '+name+' the car never came down')
 return {name,lift:+lift.toFixed(2),peak:+peak.toFixed(2),
  dist:+Math.hypot(land[0]-liftAt[0],land[1]-liftAt[1]).toFixed(2)}
}
const ways=[['south',0],['north',Math.PI],['west',Math.PI/2],['east',-Math.PI/2]]
let runs=null
for(const v of [24,8]){                       // fast, where the launch clamp binds, and slow, where it does not
 const set=ways.map(([n,ang])=>drive(n,ang,v))
 for(const r of set)if(r.lift<1)fail('from the '+r.name+' at '+v+' m/s the ramp threw the car only '
  +r.lift+' m/s - that side is not a ramp')
 for(const [what,f] of [['lift',r=>r.lift],['height',r=>r.peak],['distance',r=>r.dist]]){
  const w=set.map(f),g=(Math.max(...w)-Math.min(...w))/Math.max(...w)
  if(g>.25)fail('driven at '+v+' m/s the four approaches differ by '+(g*100).toFixed(0)+'% in '+what+': '
   +set.map(r=>r.name+' '+f(r)).join(', ')+'. A ramp with four sides has to work the SAME on all four.')
 }
 if(!runs)runs=set
}

// --- 3b. and nothing solid is standing in one ------------------------------------------------------
// A four-sided ramp is only four-sided if you can reach all four sides. A pine in the middle of one is
// a post you hit halfway up, and squaring the box off made it more likely, not less.
let ramps=0,blocked=0,inside=null
for(let j=-4;j<40;j++)for(let i=-8;i<=8;i++){
 const b=generate(413,i,j),rs=b.items.filter(q=>q.type==='ramp')
 ramps+=rs.length
 if(!rs.length)continue
 for(const q of b.items){
  if(q.type==='ramp'||!q.block||q.w>rs[0].w||q.l>rs[0].l)continue
  const r=rs.find(r=>Math.abs(q.x-r.x)<r.w/2&&Math.abs(q.y-r.y)<r.l/2)
  if(r){blocked++;if(!inside)inside=q.type+' at ('+q.x.toFixed(1)+', '+q.y.toFixed(1)+')'}
 }
}
if(ramps<40)fail('only '+ramps+' ramps in a 17 x 44 chunk sweep, so this proves little')
if(blocked)fail(blocked+' solid props stand inside a ramp, the first a '+inside+' - that is a post you '
 +'hit halfway up the climb. city/world.js clears a ramp\'s own footprint of anything that fits in it.')

// --- 4. and game.js has to be riding THIS shape, not keeping one of its own -------------------------
if(/const at=y=>o\.h\*Math\.max\(0,1-Math\.abs\(y\)\/hl\)/.test(game))
 fail('game.js still rides a TENT: it has its own y-only surface, so a ramp that is drawn sloped on '
  +'four sides still snaps the car up a sheer wall from the east and the west. Wire it to the shared '
  +'code - three lines:\n'
  +"   import ... ,rampRide,rampOff from './physics.js'\n"
  +'   ramp(a,o){rampRide(a,o)}\n'
  +'   for(let a of this.cars)if(rampOff(a)){ ... }')
if(!/rampRide\(a,o\)/.test(game))fail('game.js does not call rampRide, so nothing rides the four-sided surface')
if(!/rampOff\(a\)/.test(game))fail('game.js still decides for itself when a car has left a ramp, so it '
 +'can only launch off one of the four lips')
if(/a\.vy<-1\.5&&a\.z<o\.h\*\.8/.test(game))
 fail('the kerb-flick branch is back - that only existed because a side of the ramp was a wall')
if(!/for\(const \[axis,sg\] of/.test(shape))
 fail('the model no longer builds four faces, so two of its sides are flat again')

console.log('ramps: four sides, one shape · drawn and ridden agree to '+worst.toFixed(3)+' m over 1681 '
 +'samples · '+ramps+' ramps in the sweep, none with anything solid standing in it · '+runs.map(r=>r.name+' '+r.lift+' m/s, '+r.peak+' m up, '+r.dist+' m long').join(' · '))
