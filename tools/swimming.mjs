// WATER, as a body meets it: the pose, the police, and drowning.
//
// Robert, with two screenshots: "i dont like how even if they are in the water and not moving they
// just stay in this stupid pose with their arms out. also the cops dont even swim they just walk on
// water ... what means drowning if you dont swim".
//
// Three separate faults, and each gets a test that fails on the old build:
//
//  1. THE TREADING POSE. The arms were set to a fixed Euler that put both HANDS ABOVE THE SHOULDER -
//     a T, not a scull - and the body never moved at all (m.body.position.y=0 every frame), so it
//     read as frozen. Checked by working out where the hand actually ends up from the Euler, over a
//     whole sweep, and by insisting something on the body moves.
//  2. THE BLEND. There was none: `moving` picked one pose or the other, so the body snapped from
//     upright to a racing dive between two frames. swimPose now returns 0..1 and travels.
//  3. THE POLICE, and DROWNING, which are both the same bug in different files: nothing outside
//     walker.js knew what water was, and `w.wet` - the number main.js already draws a red
//     "Deep water!" bar from - was assigned 0 and never read.
import assert from 'node:assert/strict'
import {readFileSync} from 'fs'
const fail=m=>{console.error('FAIL: '+m);process.exit(1)}

// ---------------------------------------------------------------- 1 and 2: the pose, with a stub three
class Vec3{constructor(){this.x=this.y=this.z=0}set(x,y,z){this.x=x;this.y=y;this.z=z;return this}}
class Obj{constructor(){this.position=new Vec3;this.rotation=new Vec3;this.scale=new Vec3;this.children=[];this.visible=true}
 add(...k){this.children.push(...k)}}
class Geo{constructor(){this.type='SphereGeometry'}translate(){return this}scale(){return this}rotateX(){return this}}
globalThis.window={THREE:{Group:Obj,Mesh:class extends Obj{constructor(g,m){super();this.isMesh=true;this.geometry=g;this.material=m}},
 CylinderGeometry:class extends Geo{constructor(){super();this.type='CylinderGeometry'}},
 SphereGeometry:Geo,BoxGeometry:Geo,ConeGeometry:Geo,TorusGeometry:Geo,
 MeshStandardMaterial:class{},Color:class{convertSRGBToLinear(){return this}}}}
const {swimPose,unswim,swimK}=await import('../city/crew.js')

// a stand-in for a fighter: the parts swimPose touches, nothing else
const model=()=>{const T=window.THREE,body=new T.Group,m={body,head:new T.Group,tail:new T.Group,
 gunRig:new T.Group,feet:[new T.Group,new T.Group]}
 m.feet.forEach((f,i)=>{f.position.set(0,.09,0)});m.base=[0,0];return m}

// where an arm actually points, given the Euler three will apply (order XYZ: R = Rx.Ry.Rz on +Y)
function armTip(r){
 const {x,y,z}=r,sz=Math.sin(z),cz=Math.cos(z),sy=Math.sin(y),cy=Math.cos(y),sx=Math.sin(x),cx=Math.cos(x)
 return {x:-sz*cy, y:cz*cx-sz*sy*sx, z:cz*sx+sz*sy*cx}
}
{
 const m=model()
 // a whole sculling cycle, standing still
 let lowest=9,highest=-9,bobMin=9,bobMax=-9,widest=0
 for(let i=0;i<=120;i++){
  const t=i*.05
  const k=swimPose(m,false,t)
  assert(typeof k==='number','swimPose must return how far into the crawl the body is (0..1) - the renderer reads it to tip and sink the body')
  if(i>20){                       // (past the blend settling)
   if(k>.02)fail('standing still, the blend is '+k.toFixed(2)+' and should be 0 - that is the crawl pose')
   for(const g of m.swimArms){const v=armTip(g.rotation);lowest=Math.min(lowest,v.y);highest=Math.max(highest,v.y);widest=Math.max(widest,Math.abs(v.x))}
   bobMin=Math.min(bobMin,m.body.position.y);bobMax=Math.max(bobMax,m.body.position.y)
  }
 }
 // THE ARMS-OUT POSE. Every hand, at every point of the sweep, must be below the shoulder it hangs
 // from: that is what sculling is. The old pose reached y +0.58, a hand held above the head.
 if(highest>-.05)fail('treading water, a hand reaches '+highest.toFixed(2)+' above its shoulder (1 = straight up): '
  +'that is the arms-out pose, not a scull - every hand must stay at or below the shoulder')
 if(lowest<-.95)fail('treading water, an arm points almost straight down ('+lowest.toFixed(2)+'): it is not sculling at all')
 if(widest<.25)fail('the hands never sweep out from the body (widest '+widest.toFixed(2)+'): there is no scull')
 // NOTHING IS FROZEN. The body has to rise and fall on the swell.
 if(bobMax-bobMin<.04)fail('treading water, the body rises and falls by only '+((bobMax-bobMin)*100).toFixed(1)
  +' cm over six seconds - it reads as frozen, which is exactly what Robert complained of')
 const bob=bobMax-bobMin
 // THE BLEND, into the crawl and back out of it
 // (stepped at 60 a second, as the renderer calls it: swimPose clamps a long gap so that one late
 //  frame cannot jump the whole blend)
 const frames=(moving,from,secs)=>{let k=0;for(let i=1;i<=secs*60;i++)k=swimPose(m,moving,from+i/60);return k}
 const k1=frames(true,6.0,.1), k2=frames(true,6.1,.9)
 if(!(k1<.6))fail('a tenth of a second after the stick goes forward the body is already '+k1.toFixed(2)+' into the crawl - it snaps')
 if(!(k2>.85))fail('nearly a second after the stick goes forward the body is only '+k2.toFixed(2)+' into the crawl - it never gets there')
 const back=frames(false,7.0,.3)
 if(!(back<k2-.2))fail('letting go of the stick does not bring the body back up out of the crawl')
 assert(swimK(m)===back,'swimK must report the same blend swimPose returned')
 unswim(m)
 assert(swimK(m)===0&&m.body.position.y===0,'unswim must put the body back where it was')
 console.log('  pose: hands stay '+(-highest*100).toFixed(0)+'-'+(-lowest*100).toFixed(0)+'% below the shoulder and sweep '
  +(widest*100).toFixed(0)+'% out · the body bobs '+(bob*100).toFixed(1)+' cm · crawl blend 0 -> '+k2.toFixed(2)+' in a second')
}

// ---------------------------------------------------------------- 3: drowning, on its own clock
// water() is exported from walker.js precisely so this can run a whole lungful in microseconds. A
// full Getaway stepping 35 seconds at 120 Hz takes minutes and would make this check too slow to run.
const {walker,water,AIR,DROWN,WET_FULL}=await import('../city/walker.js')
{
 const said=[]
 const fakeG={emit:(k,d)=>{if(k==='dispatch')said.push(d.text)},spray(){}}
 const w=walker(2000,0,0,0,0)
 w.swim=true
 const H=1/120
 let warnedAt=null,firstHurtAt=null,worstStep=0,prev=w.hp,diedAt=null
 for(let i=0;i<90/H;i++){
  const t=i*H
  water(fakeG,w,{},H)   // (water() drains the health itself once the breath is gone)
  if(warnedAt==null&&said.length)warnedAt=t
  if(w.hp<prev){if(firstHurtAt==null)firstHurtAt=t;worstStep=Math.max(worstStep,prev-w.hp)}
  prev=w.hp
  if(w.hp<=0){diedAt=t;break}
 }
 if(warnedAt==null)fail('the player swam until they drowned and the game never said a word')
 if(diedAt==null)fail('ninety seconds in deep water and the player is still on '+w.hp.toFixed(0)+' hp - there is no drowning at all')
 if(!(warnedAt<firstHurtAt))fail('the warning ('+warnedAt.toFixed(1)+' s) arrives at or after the damage starts')
 if(!(firstHurtAt-warnedAt>6))fail('only '+(firstHurtAt-warnedAt).toFixed(1)+' s between the warning and the first damage - not enough to reach a shore')
 if(!(firstHurtAt>12))fail('drowning starts after only '+firstHurtAt.toFixed(1)+' s in the water: that is a trap, not a swim')
 if(!(diedAt-firstHurtAt>6))fail('only '+(diedAt-firstHurtAt).toFixed(1)+' s from the first harm to dead - there is no time to swim out of it')
 if(worstStep>2)fail('one step took '+worstStep.toFixed(2)+' hp: drowning is a drain you can swim out of, not a hit')
 if(said.length<2)fail('only one thing was said in a whole lungful: there is a warning and there is "you are drowning"')
 // the HUD bar main.js already draws: it has to fill, and it has to be empty for the first few strokes
 const b=walker(2001,0,0,0,0);b.swim=true
 water(fakeG,b,{},1.5)
 if(b.wet>.01)fail('a second and a half of swimming already shows the red "Deep water!" bar - it cries wolf')
 for(let i=0;i<AIR/H;i++)water(fakeG,b,{},H)
 if(!(b.wet>WET_FULL*.98))fail('with the breath gone the "Deep water!" bar is only '+(b.wet/WET_FULL*100).toFixed(0)+'% full')
 // diving costs more, and the body actually goes under
 const d=walker(2002,0,0,0,0);d.swim=true;d.moving=true
 for(let i=0;i<2/H;i++)water(fakeG,d,{hand:true},H)
 if(!(d.dive>.8))fail('two seconds of holding the dive key put the body only '+d.dive.toFixed(2)+' m under')
 if(!d.under)fail('a metre under the surface and the body does not count as underwater')
 const spent=AIR-d.air
 if(!(spent>2.2))fail('two seconds under the water cost '+spent.toFixed(1)+' s of breath - diving is meant to be dearer than floating')
 for(let i=0;i<3/H;i++)water(fakeG,d,{},H)
 if(d.dive>.05)fail('letting go of the dive key does not bring the body back up ('+d.dive.toFixed(2)+' m under)')
 // and out of the water the breath comes back
 const r=walker(2003,0,0,0,0);r.swim=true
 for(let i=0;i<10/H;i++)water(fakeG,r,{},H)
 const low=r.air;r.swim=false
 for(let i=0;i<3/H;i++)water(fakeG,r,{},H)
 if(!(r.air>low+2))fail('three seconds out of the water gave back only '+(r.air-low).toFixed(1)+' s of breath')
 if((r.wet||0)>.05)fail('out of the water the "Deep water!" bar is still showing')
 var warned=warnedAt,hurt=firstHurtAt,dead=diedAt
 console.log('  drowning: '+AIR+' s of breath · warned at '+warnedAt.toFixed(1)+' s · first harm at '+firstHurtAt.toFixed(1)
  +' s · dead at '+diedAt.toFixed(1)+' s · worst single step '+worstStep.toFixed(2)+' hp')
}

// ---------------------------------------------------------------- 4: in the world - the player and the police
// Short on purpose: the long clock is tested above. What this adds is that the WORLD agrees - that
// deep water really does set w.swim and f.swim through the real step, and that an officer dropped in
// the sea swims instead of walking across it.
const {Getaway}=await import('../city/game.js')
const g=new Getaway(()=>{},{seed:413,mode:'Cruise'})
g.world.stream(0,0)
const q=g.players[0]
const here=q.car||q.walker
let wx=null
for(let r=12;r<400&&!wx;r+=6)for(let t=0;t<32;t++){
 const x=here.x+Math.cos(t/32*6.283)*r,y=here.y+Math.sin(t/32*6.283)*r
 if(g.world.surface(x,y)==='water'&&[[20,0],[-20,0],[0,20],[0,-20],[14,14],[-14,-14]].every(([u,v])=>g.world.surface(x+u,y+v)==='water')){wx=[x,y];break}
}
if(!wx)fail('no open water within 400 m of the start - cannot test swimming')
let land=null
for(let r=6;r<400&&!land;r+=6)for(let t=0;t<32;t++){
 const x=wx[0]+Math.cos(t/32*6.283)*r,y=wx[1]+Math.sin(t/32*6.283)*r
 const s=g.world.surface(x,y)
 if(s!=='water'&&s!=='lava'){land=[x,y];break}
}
if(!land)fail('no dry land near the water')
q.car=null;q.walker=walker(2000,wx[0],wx[1],0,0)
const w=q.walker
const H=1/120,still=[{turn:0,gas:0,brake:0}]
const run=s=>{for(let i=0;i<s/H;i++)g.step(still)}
run(1.2)
if(!w.swim)fail('standing in open water, the player is not swimming (surface "'+w.surface+'")')
if(!(w.air<AIR))fail('a second of swimming cost no breath at all')
Object.assign(w,{x:land[0],y:land[1],gx:undefined})
run(.6)
if(w.swim)fail('standing on "'+w.surface+'" the player is still swimming')

// an officer in open water swims; one on the road does not
g.level=3;g.foot=[]
const mk=(x,y)=>{const f={id:9100+g.foot.length,kind:'cop',x,y,z:0,vx:0,vy:0,vz:0,a:0,hp:100,down:0,inside:null,door:null,
 phase:0,moving:false,cool:0,scared:0,wait:0,car:-1,r:.42,floor:0,deck:null,born:g.t,surface:'road',swim:false}
 g.foot.push(f);return f}
Object.assign(w,{x:wx[0],y:wx[1],air:AIR,gx:undefined})
const {COP}=await import('../city/foot.js')
const far=16/Math.SQRT2
const sea=mk(wx[0]+far,wx[1]+far),dry=mk(land[0]+1,land[1])
run(1.2)
if(!sea.swim)fail('an officer in open water is on surface "'+sea.surface+'" with swim='+sea.swim+' - they are walking on the sea')
if(dry.swim)fail('an officer on "'+dry.surface+'" is swimming')
const wet=Math.hypot(sea.vx,sea.vy)
if(!(wet>.2))fail('the swimming officer is not moving at all')
// (measured against what an officer does on dry land - COP - and not against a number of its own,
// which would simply move with the constant if someone turned the swimming speed up)
if(!(wet<COP*.6))fail('the swimming officer is doing '+wet.toFixed(1)+' m/s, against '+COP+' on land - that is a run, not a swim')

// --- the renderer has to read all of it
const third=readFileSync('city/third.js','utf8')
if(!/if\(f\.swim\)\{[\s\S]{0,400}?swimPose\(m,f\.moving,t\)/.test(third))
 fail('third.js does not pose a swimming officer: f.swim is set and nothing draws it, so they still stand on the water')
if(!/swimTop\(f\.x,f\.y,t\)/.test(third))fail('a swimming officer is not put on the water surface')
if(!/const k=swimPose\(f,w\.moving,t\)/.test(third))
 fail('third.js throws away the blend swimPose returns, so the swimmer still snaps between the two poses')
if(!/-\(w\.dive\|\|0\)/.test(third))fail('third.js does not sink the swimmer by w.dive, so diving moves nothing')
if(!/this\.foam\(b\.x,b\.y,top,t/.test(third))
 fail('nothing draws the ring of foam at the swimmer\'s waterline - this water is clear enough to see a body through, and without the ring a swimmer reads as hovering over it')
// HOW DEEP THE BODY FLOATS, in numbers rather than by eye. The fighter model (characters.js) puts the
// feet at y 0.09, the top of the body sphere at 1.12 and the bottom of the head at 0.85, and third.js
// draws it at 1.15 scale - so the waterline is at the shoulders when the model is sunk by about
// 0.85..1.12 x 1.15 = 0.98 to 1.29 m. The old .88 left the chest, the hips and both feet in the air,
// which with water you can see through is what "they just stay in this stupid pose" was a picture of.
const SH=/const SHOULDER=([\d.]+),CRAWL=([\d.]+)/.exec(third)
if(!SH)fail('cannot find how deep third.js floats a swimmer')
const shoulder=+SH[1],crawl=+SH[2]
if(shoulder<.95)fail('treading water, the body is sunk only '+shoulder+' m: on a 1.15-scale fighter that leaves the chest and the hips above the water, which reads as standing on the sea')
if(shoulder>1.35)fail('treading water, the body is sunk '+shoulder+' m, which puts the head under')
if(!(crawl<shoulder-.3))fail('the crawl floats the body at '+crawl+' and treading water at '+shoulder+' - swimming along should bring you up and forward, not leave you at the same depth')
const walkerSrc=readFileSync('city/walker.js','utf8')
if(/^\s*w\.wet=0\s*$/m.test(walkerSrc))fail('walker.js still assigns w.wet=0 - the HUD "Deep water!" bar reads that and will always be empty')

console.log('swimming: '+AIR+' s of breath, warned at '+warned.toFixed(1)+' s, first harm at '+hurt.toFixed(1)
 +' s, dead at '+dead.toFixed(1)+' s · the pose sculls and bobs and blends into the crawl · '
 +'an officer in the sea swims at '+wet.toFixed(1)+' m/s and one on the road does not · the renderer reads all of it')
