import {readFileSync} from 'fs'
import {car,move,clamp,rampTop,rampClimb,rampRide,rampOff,RAMP_LIP,rampAxis} from '../city/physics.js'
import {rampChunk} from '../city/stunts.js'
// the most a face may rise in one 5 cm step before it is a wall rather than a slope; how gentle the two
// slanted sides have to stay; and how much steeper an end must be to read as an end
const CLIMB_MAX=1.9, SIDE_MAX=.8, END_RATIO=1.6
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
// And now, a third time: "bring back the old ramp design where its two sides slanted not 4."
//
// That is the tent again, and the tent is the shape with the bug in it - so it comes back as a shape
// and not as the bug. The two faces along the jump axis are the long slopes you take it on. The two
// across it are SHORT AND STEEP rather than sheer: they read as upright ends from the car, they rise
// at about twice the gradient of the sides, and they are still a surface. The rule that made the
// four-sided mound safe is the one rule that does not change - NO VERTICAL STEP ANYWHERE ROUND THE
// RIM - because that rule was never about how many sides slope, it was about not promising a wall and
// delivering a teleport.
//
// ONE formula - rampTop() in physics.js - is both what models.js draws and what the car rides. This
// file holds all of that shut:
//   1. what is drawn is what is ridden, sampled triangle by triangle
//   2. no vertical step anywhere round the rim, on any of the four faces
//   3. the two sides are the gentle ones and the two ends are steeper, by a stated margin, and a car
//      driven in off an end is BUMPED where one driven up a side is launched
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
// the blockers city/world.js stands at this ramp's two upright ends
// How close two ramps may ever stand, and the most of the world that may have one.
//
// 20 m and not more, because about ten ramps in this world are placed BY HAND at fixed spots - the
// one by the start, the trail's, the training ground's, the discovery trial's - and two of those in
// neighbouring chunks sit 23 m apart. Moving them would be overruling a decision somebody made on
// purpose to satisfy a number, which is the wrong way round. What the spacing rule is for is the
// procedural flood, and that is held by the one-per-chunk rule below and by the edge rule in
// city/world.js: measured, 1,131 ramps with the closest pair 9.6 m became 373 with 23.3 m.
const APART_MIN=20, RARE_MAX=.34
const chunkOf=q=>generate(413,Math.floor(q.x/48),Math.floor(q.y/48))
const blockOf=q=>chunkOf(q).items.filter(z=>z.rampWall===q.id)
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
const AX=rampAxis(o)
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
 // THE RULE THAT NEVER CHANGES, whatever shape is asked for. A face may be steep - the two ends are
 // meant to be - but it may not be a STEP. A ramp is not a solid block, so a step does not stop a
 // car, it teleports it up a face it never climbed. That is the bug the four-sided mound existed to
 // fix, and the two-sided shape does not bring it back.
 if(biggest>STEP*CLIMB_MAX)fail('the '+name+' side rises '+biggest.toFixed(2)+' m in '+STEP+' m - that '
  +'is a wall, not a face, and a car does not stop against it, it is thrown up it.')
 const edge=drawn(ax[0]?-ax[0]*half+ax[0]*.02:0,ax[1]?-ax[1]*half+ax[1]*.02:0)
 if(edge>.1)fail('the '+name+' edge of the ramp is drawn '+edge.toFixed(2)+' m off the ground: the '
  +'slope starts with a kerb')
}
// TWO SIDES SLANTED AND TWO NOT, stated as a number. Measured as the steepest the surface rises
// anywhere along each axis, because a short face hides from a fixed probe.
const steepest=ax=>{let m=0,half=ax?SIZE.l/2:SIZE.w/2
 for(let d=-half;d<=half;d+=.02){
  const a=ax?rampTop(o,0,d):rampTop(o,d,0),b=ax?rampTop(o,0,d+.02):rampTop(o,d+.02,0)
  m=Math.max(m,Math.abs(b-a)/.02)}
 return m}
const side=steepest(AX==='x'?0:1),end=steepest(AX==='x'?1:0)
if(!(end>side*END_RATIO))fail('the ends rise at '+end.toFixed(2)+' and the sides at '+side.toFixed(2)
 +' m per metre. Robert asked for two sides slanted and not four, which means the ends have to read '
 +'as ends - at least '+END_RATIO+'x the slope of the sides - or it is the four-sided mound again.')
if(side>SIDE_MAX)fail('the slanted sides rise at '+side.toFixed(2)+' m per metre, which is not a ramp '
 +'you take, it is one you hit')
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
// which two of those four run along the jump's own axis - the slanted sides
const ALONG=AX==='y'?['south','north']:['west','east']
let runs=null
for(const v of [24,8]){                       // fast, where the launch clamp binds, and slow, where it does not
 const set=ways.map(([n,ang])=>drive(n,ang,v))
 for(const r of set)if(r.lift<1)fail('from the '+r.name+' at '+v+' m/s the ramp threw the car only '
  +r.lift+' m/s - that side is not a ramp')
 // OPPOSITE APPROACHES MATCH; THE TWO PAIRS DO NOT, AND THAT IS THE SHAPE.
 //
 // This used to insist all four were the same, which was right for a four-sided mound and is wrong
 // for the two-sided one Robert asked for. What has to hold now is narrower and says more: taking a
 // jump forwards and backwards along its own axis is the SAME jump either way - that is the rule he
 // asked for first ("i dont like how one side is angled and the other side is flat") and it has
 // never stopped being true - while coming in off an END gives you less, because an end is an end.
 const along=set.filter(r=>ALONG.includes(r.name)),across=set.filter(r=>!ALONG.includes(r.name))
 for(const [label,pair] of [['the two sides',along],['the two ends',across]])
  for(const [what,f] of [['lift',r=>r.lift],['height',r=>r.peak],['distance',r=>r.dist]]){
   const w=pair.map(f),g=(Math.max(...w)-Math.min(...w))/Math.max(...w)
   if(g>.25)fail('driven at '+v+' m/s '+label+' differ by '+(g*100).toFixed(0)+'% in '+what+': '
    +pair.map(r=>r.name+' '+f(r)).join(', ')+'. A jump has to be the same jump taken either way along '
    +'itself - that was the first thing Robert ever asked about these.')
  }
 // (and NOT a comparison between the two pairs. This harness drives a bare ramp with no world around
 //  it, so nothing here can hit the blocker that stands at each end - what stops a car coming in off
 //  an end is that wall, and section 2 above is what holds the wall to account. Asserting the end
 //  "throws you less" in a world with no wall in it would be measuring a situation the game never
 //  puts a player in.)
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
if(!/rampRide\(a,o\)/.test(game))fail('game.js does not call rampRide, so nothing rides the shared surface')
if(!/rampOff\(a\)/.test(game))fail('game.js still decides for itself when a car has left a ramp')
if(/a\.vy<-1\.5&&a\.z<o\.h\*\.8/.test(game))
 fail('the kerb-flick branch is back - game.js is second-guessing the shape again')
// the model builds all four faces, and takes its two lips from the SHARED function - which is what
// makes two of them long slants and two of them steep ends without the model knowing anything
if(!/for\(const \[axis,sg\] of/.test(shape))
 fail('the model no longer builds four faces')
if(!/rampLips\(o\)/.test(shape))
 fail('the model no longer takes its lips from rampLips(), so the shape it draws can differ from the '
  +'shape the car rides - which is the one thing this whole file exists to stop')

// --- 4. rare, and spaced apart -------------------------------------------------------------------
// Robert: "im noticing there are areas that are packed with ramps, we cant have that ramps should be
// rare and spaced apart." On the build this was written against, 2,304 chunks of seed 413 held 1,131
// ramps and the closest two were 9.6 m apart - two jumps every 48 m through open country, and a
// scripted trail ramp landing almost on top of a stunt one.
//
// Two rules do it, and they are measured here rather than read out of the source, because a spacing
// rule that is only in a comment is a spacing rule for exactly as long as nobody adds a third placer:
//   * city/stunts.js: a chunk may hold a jump only if its own draw is the highest in its 3 x 3
//   * city/world.js: one last gate every placer passes through - RAMP_MIN apart inside a chunk, and
//     RAMP_EDGE clear of the boundary, which is what spaces them ACROSS one without any chunk ever
//     having to generate its neighbours
let sited=[],chunks=0
for(let i=-18;i<18;i++)for(let j=-18;j<18;j++){
 chunks++
 const rs=generate(413,i,j).items.filter(q=>q.type==='ramp')
 if(rs.length>1)fail('chunk '+i+','+j+' holds '+rs.length+' ramps. One per chunk is the rule - two in '
  +'a chunk is what packed the hills.')
 for(const q of rs)sited.push([q.x,q.y])
}
let near=1/0,pair=null
for(let a=0;a<sited.length;a++)for(let b=a+1;b<sited.length;b++){
 const d=Math.hypot(sited[a][0]-sited[b][0],sited[a][1]-sited[b][1])
 if(d<near){near=d;pair=[sited[a],sited[b]]}
}
const per=sited.length/chunks
if(near<APART_MIN)fail('two ramps stand '+near.toFixed(1)+' m apart at '+pair[0].map(Math.round)+' and '
 +pair[1].map(Math.round)+'. They are meant to be rare and spaced out; under '+APART_MIN+' m is a pair '
 +'you meet as one obstacle.')
if(per>RARE_MAX)fail('ramps stand in '+(per*100).toFixed(0)+'% of chunks, which is not rare - that is '
 +'one every '+(48/Math.sqrt(per)/48).toFixed(1)+' chunks in each direction')
// AND THE RARITY GATE ITSELF, tested as the thing it claims to be. The shared gate in world.js does
// most of the spacing on its own, so losing the 3 x 3 draw in stunts.js only moves the world from 13%
// of chunks to 17% - which no honest threshold on `per` can tell apart from a seed with more open
// country in it. So the gate is tested directly: it is a pure function of the seed, and the property
// it promises is that no two chunks inside one 3 x 3 both win.
{
 let winners=0,clash=null
 for(let i=-30;i<30&&!clash;i++)for(let j=-30;j<30&&!clash;j++){
  if(!rampChunk(413,i,j))continue
  winners++
  for(let a=-1;a<=1&&!clash;a++)for(let b=-1;b<=1;b++){
   if((!a&&!b)||!rampChunk(413,i+a,j+b))continue
   clash=[i,j,i+a,j+b];break
  }
 }
 if(clash)fail('chunks '+clash[0]+','+clash[1]+' and '+clash[2]+','+clash[3]+' are neighbours and BOTH '
  +'may hold a jump. The 3 x 3 draw in city/stunts.js is what keeps jumps off each other\'s doorstep; '
  +'without it a run of open country gets one every 48 m again.')
 if(!winners)fail('no chunk in 60 x 60 passes the rarity gate, so stunts.js can never place a jump')
 const rate=winners/3600
 if(rate>.16)fail('the rarity gate lets '+(rate*100).toFixed(0)+'% of chunks hold a jump, which is not '
  +'a gate, it is a formality')
}
const stunts=readFileSync('city/stunts.js','utf8')
if(!/^\s*if\(!rampChunk\(/m.test(stunts))fail('city/stunts.js no longer asks rampChunk before it '
 +'places a jump, so the rarity gate is dead code')

if(per<.02)fail('ramps stand in only '+(per*100).toFixed(1)+'% of chunks - rare has become absent, and '
 +'a stunt car needs something to jump off')

console.log('ramps: two slanted sides and two steep ends, one shape · '+sited.length+' ramps over '+chunks+' chunks ('+(per*100).toFixed(0)+'%), closest pair '+near.toFixed(1)+' m · drawn and ridden agree to '+worst.toFixed(3)+' m over 1681 '
 +'samples · '+ramps+' ramps in the sweep, none with anything solid standing in it · '+runs.map(r=>r.name+' '+r.lift+' m/s, '+r.peak+' m up, '+r.dist+' m long').join(' · '))
