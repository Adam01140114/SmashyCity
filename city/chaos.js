// The last wanted levels (the owner's ask, Dec 15: "at the very last levels it gets crazy") - city/game.js runs chaos()
// every step, before the vehicles move.
//  - 4 stars and up: the army lays MINES across the road ahead of you - a few at a time, blinking red; drive (or
//    run) over one and it goes up, throwing you in the air. Police cars set them off too.
//  - 5 stars and up: TANKS join the chase (police units - traffic.js drives them): slow, heavy, they shove cars
//    aside; when you're in front of one it fires a shell that comes down in a big explosion.
//  - 6 stars: a UFO comes down over the city. It hovers over you; its tractor beam lifts whatever car is under it -
//    yours too - and drops it; its laser zaps police cars. Shoot it down from a plane or a helicopter (fire button).
import {car,clamp,distance} from './physics.js'
import {switchOf} from './tune.js'
import {boom} from './air.js'
import {nearest} from './world.js'
const TAU=Math.PI*2,turnTo=(a,b)=>((b-a+Math.PI)%TAU+TAU)%TAU-Math.PI
// what a mine takes off a car it goes off directly under: see the note at the detonation below
export const MINE_HURT=31
// How far apart two mines must be, and how long a run they are strung along. A pair closer than this
// is one obstacle with two bangs in it rather than two you can drive between.
export const MINE_APART=17, MINE_RUN=84

export const CHAOS={
 // SPREAD OVER TEN STARS, with the top half getting its own escalation rather than more of the same.
 // Robert: "think of ways to make the gameplay even more intense and crazy as you go past 5 stars
 // and into 10 stars." Six used to be the ceiling and the UFO arrived there; holding it back to nine
 // leaves somewhere to go, and the three steps before it are each a different KIND of pressure
 // rather than a bigger number of the last one:
 //
 //   7  the mines come twice as fast and in twice the number - the road ahead stops being safe
 //   8  two tanks at once, and they reload half a second quicker
 //   9  the aliens
 //  10  everything at once, and the mines are laid almost continuously
 mine:{from:4,every:[7,11],count:[3,6],ahead:[55,85],life:75,r:1.8,arm:.6,
       // at these stars the gap between one laying and the next is multiplied by this
       press:[1,1,1,1,1,1,.92,.6,.52,.44,.34]},
 tank:{from:5,max:[0,0,0,0,0,1,2,2,3,3,4],every:[10,16],range:80,reload:3.8,speed:36,
       quick:[1,1,1,1,1,1,1,.92,.86,.8,.72]},
 ufo:{from:9,first:5,stay:45,gap:28,hp:320,z:15,beam:2.8,reach:13,zap:[1.5,2.6]},
}
export function chaos(g,h){
 g.mines??=[];g.shells??=[]
 const lost=g.hunt?.phase==='search'||g.hunt?.phase==='free'
 const lvl=lost?0:g.level||0,bodies=g.players.filter(q=>!q.out).map(q=>q.car||q.walker).filter(Boolean)
 if(!bodies.length)return
 // mines ahead of you
 if(lvl>=CHAOS.mine.from){
  g.mineT=(g.mineT??3)-h
  if(g.mineT<=0){const M=CHAOS.mine,k=M.press[Math.min(M.press.length-1,lvl)]
   // the top stars lay them faster and in greater number: at ten the road ahead is barely ever clear
   g.mineT=(M.every[0]+Math.random()*(M.every[1]-M.every[0]))*k;if(layMines(g,bodies[Math.floor(Math.random()*bodies.length)])){g.emit('chaos',{what:g.minesSeen?'minefield':'mines'});g.minesSeen=true}}
 }
 for(const m of g.mines){
  m.age+=h
  if(m.age<CHAOS.mine.arm)continue
  const hit=g.cars.find(a=>a.hp>0&&a.who!=='air'&&a.who!=='ufo'&&(a.z||0)<.8&&distance(a,m)<CHAOS.mine.r+a.p.w*.3)||g.players.map(q=>!q.out&&q.walker).find(w=>w&&w.z<.5&&distance(w,m)<1.1)
  if(hit){
   m.gone=true;boom(g,m.x,m.y,0,1.6,MINE_HURT)
   if(hit.p){
    hit.vz=Math.max(hit.vz||0,7.5)
    // thrown hard enough to leave the ground, and about a third of the time hard enough to turn over
    const r=Math.random()
    if(r<.34&&hit.p.cls==='car'){
     hit.air=Math.max(hit.air||0,.05)
     hit.jump={x:hit.x,y:hit.y,a:hit.a,turn:0,
      rollDir:r<.17?1:-1,elapsed:0,
      // a whole turn lands on the wheels; the odd half-turn does not, which is the "almost"
      duration:.78,turns:r<.038?.5:1}
    }
   }
   continue
  }
  if(m.age>CHAOS.mine.life||bodies.every(b=>distance(b,m)>260))m.gone=true
 }
 if(g.mines.some(m=>m.gone))g.mines=g.mines.filter(m=>!m.gone)
 // tanks
 // (ARMY tanks only. A tank standing at the base is scenery with tracks until somebody gets in it, and one the
 //  player is driving must not shell the player - which is what the unfiltered list did to both.)
 const T=CHAOS.tank,tanks=g.cars.filter(a=>a.model==='tank'&&a.hp>0&&a.who==='police')
 if(lvl>=T.from){
  g.tankT=(g.tankT??2)-h
  if(g.tankT<=0&&tanks.length<T.max[Math.min(T.max.length-1,lvl)]){g.tankT=(T.every[0]+Math.random()*(T.every[1]-T.every[0]))*T.quick[Math.min(T.quick.length-1,lvl)];if(g.traffic.spawn('tank')&&!g.tanksSeen){g.tanksSeen=true;g.emit('chaos',{what:'tanks'})}}
 }
 if(!lost)for(const a of tanks)tankGun(g,a,bodies,h)

 // the UFO
 ufo(g,lvl,bodies,h)
}
// a few mines across the road 55-85 m ahead of b, where it's going: on the street it's on (or the nearest), spread
// over its lanes - none right under anyone
function layMines(g,b){
 const M=CHAOS.mine,v=Math.hypot(b.vx||0,b.vy||0),a=v>2?Math.atan2(b.vx,b.vy):(b.a||0),d=M.ahead[0]+Math.random()*(M.ahead[1]-M.ahead[0])
 let x=b.x+Math.sin(a)*d,y=b.y+Math.cos(a)*d
 // (on a street: along whichever runs the way you're going)
 const ns=Math.abs(Math.sin(a))<Math.abs(Math.cos(a));if(ns)x=nearest(x);else y=nearest(y)
 if(g.world.surface(x,y)!=='road')return false
 const n=M.count[0]+Math.floor(Math.random()*(M.count[1]-M.count[0]+1))
 for(let k=0;k<n;k++){
  // Strung out DOWN the road, not across it. The k-th mine used to step evenly across ten metres with
  // the jitter running along - which laid a wall in front of you, and the only choice left was which
  // mine to hit. Spread along instead, about fourteen metres apart, each sitting somewhere across its
  // own width: they arrive one at a time and every one can be steered round.
  // ...AND NEVER TWO TOGETHER. Robert: "i notice mines are clustered close together, lets prevent
  // this mines should be far apart." The run was 56 m with 9 m of jitter on each, so at six mines
  // the nominal gap was 11 m and two could land two metres apart - which is not two mines you steer
  // between, it is one wider mine. The run is longer now, the jitter smaller, and anything that
  // still lands within MINE_APART of a mine ALREADY DOWN (this batch or an older one) is not laid:
  // better five spread out than six with a pair in them.
  const along=(k/(n-1||1)-.5)*MINE_RUN+(Math.random()-.5)*5,across=(Math.random()-.5)*7.5
  const mx=ns?x+across:x+along,my=ns?y+along:y+across
  if(g.players.some(q=>{const o=q.car||q.walker;return o&&distance(o,{x:mx,y:my})<6}))continue
  if(g.mines.some(m=>!m.gone&&distance(m,{x:mx,y:my})<MINE_APART))continue
  g.mines.push({x:mx,y:my,age:0,id:(g.mineId=(g.mineId||0)+1)})
 }
 return true
}
// a tank: when one of you is in front of it and in range, a shell (aimed with a lead, an arc that comes down there)
function tankGun(g,a,bodies,h){
 a.reload=(a.reload??2)-h
 let t=null,bd=CHAOS.tank.range
 for(const b of bodies){const d=distance(a,b);if(d<bd&&Math.abs(turnTo(a.a,Math.atan2(b.x-a.x,b.y-a.y)))<.32){bd=d;t=b}}
 if(!t||a.reload>0)return
 a.reload=CHAOS.tank.reload+Math.random()
 const S=CHAOS.tank.speed,T=bd/S,lx=t.x+(t.vx||0)*T*.8,ly=t.y+(t.vy||0)*T*.8,dx=lx-a.x,dy=ly-a.y,d=Math.hypot(dx,dy)||1,tt=d/S
 const s=Math.sin(a.a),c=Math.cos(a.a),z0=2.1
 g.shells.push({x:a.x+s*3.4,y:a.y+c*3.4,z:z0,vx:dx/d*S,vy:dy/d*S,vz:(9.8*tt/2)-(z0-.6)/tt,age:0,from:a})
 g.spray(a.x+s*3.8,a.y+c*3.8,'#ffd46a',6,.3,false,z0);g.spray(a.x+s*3.8,a.y+c*3.8,'#6b6774',6,.9,true,z0)
 g.emit('tankfire',{})
}
// THE SAME GUN, FIRED BY A PERSON. Robert, of the tank at the army base: "if youre gonna put it in the military
// base then you might as well consider it a vehicle". A tank you can drive and cannot shoot is half a tank, so the
// fire button lays a shell exactly as the army's does - straight down the barrel at a fixed elevation, because the
// turret is drawn pointing forward and nothing turns it: you aim a tank by pointing the tank. Slower to reload
// than the army's, and it does not lead a target for you. Anything else with a GUN figure gets this for free.
export const GUNS={tank:{reload:2.6,speed:CHAOS.tank.speed,lift:.055,muzzle:3.4,z:2.1}}
export function mainGun(g,a,h){
 const G=GUNS[a.model]
 if(!G||a.hp<=0||a.flip>0)return
 a.gunT=(a.gunT??0)-h
 if(a.gunT>0)return
 a.gunT=G.reload
 g.shells??=[]
 const s=Math.sin(a.a),c=Math.cos(a.a),S=G.speed
 g.shells.push({x:a.x+s*G.muzzle,y:a.y+c*G.muzzle,z:(a.z||0)+G.z,vx:s*S+(a.vx||0),vy:c*S+(a.vy||0),vz:S*G.lift,age:0,from:a})
 g.spray(a.x+s*(G.muzzle+.4),a.y+c*(G.muzzle+.4),'#ffd46a',6,.3,false,(a.z||0)+G.z)
 g.spray(a.x+s*(G.muzzle+.4),a.y+c*(G.muzzle+.4),'#6b6774',6,.9,true,(a.z||0)+G.z)
 // the recoil: six tonnes shoved back a little on its tracks
 a.vx-=s*1.4;a.vy-=c*1.4;g.shake=Math.max(g.shake||0,.22)
 g.emit('tankfire',{})
}
// the UFO (a 'car' that flies itself - who:'ufo'): down over you at 6 stars, gone again after a while
function ufo(g,lvl,bodies,h){
 // SWITCHED OFF MEANS IT NEVER COMES. Robert: "make the aliens optional too using a checkmark in the
 // develop options menu." Off, one already over the city leaves rather than hanging there forever -
 // a switch that only stops the NEXT one is a switch that does nothing for the next forty seconds.
 if(!switchOf('aliens')){
  // one already over the city goes with it - a switch that only stops the NEXT one does nothing for
  // the forty seconds this one has left to hover
  for(const a of g.cars)if(a.who==='ufo'){if(a.held){drop(a)}a.remove=true}
  return
 }
 const U=CHAOS.ufo
 let u=g.cars.find(a=>a.who==='ufo')
 if(!u){
  if(lvl<U.from){g.ufoT=Math.max(g.ufoT??U.first,U.first);return}
  g.ufoT=(g.ufoT??U.first)-h
  if(g.ufoT>0)return
  const b=bodies[0],ang=Math.random()*TAU
  u=car(97000+(g.ufoId=(g.ufoId||0)+1),'ufo','ufo',b.x+Math.sin(ang)*120,b.y+Math.cos(ang)*120,0,0)
  Object.assign(u,{z:40,hp:U.hp,stay:U.stay,beam:0,held:null,zap:2,pick:3,rot:0});g.cars.push(u);g.emit('chaos',{what:'ufo'})
 }
 u.rot=(u.rot||0)+h*1.6;u.a=u.rot;u.hit=Math.max(0,(u.hit||0)-h)
 // shot down: it falls, spinning, and goes up where it lands
 if(u.hp<=0){
  drop(u);u.vz=(u.vz||0)-12*h;u.z+=u.vz*h;u.x+=u.vx*h;u.y+=u.vy*h;u.rot+=h*6
  if(u.z<=.5&&!u.boomed){u.boomed=true;boom(g,u.x,u.y,0,1.6);g.award(2500,'UFO down!');u.remove=true;g.ufoT=U.gap*2}
  return
 }
 u.stay-=h
 const leaving=u.stay<=0||lvl<U.from
 // where: over you (a little ahead), its beam's car under it; leaving - up and away, gone once well out of sight
 let tx,ty,tz=U.z
 const b=bodies.reduce((m,o)=>distance(o,u)<distance(m,u)?o:m,bodies[0])
 if(leaving){drop(u);tx=u.x+(u.x-b.x)*3;ty=u.y+(u.y-b.y)*3;tz=60;if(distance(u,b)>260){u.remove=true;g.ufoT=U.gap}}
 else if(u.held){tx=u.held.x;ty=u.held.y}
 else{tx=b.x+(b.vx||0)*.9;ty=b.y+(b.vy||0)*.9}
 const dx=tx-u.x,dy=ty-u.y,d=Math.hypot(dx,dy)||1,sp=Math.min(leaving?40:34,d*1.6)
 u.vx=dx/d*sp;u.vy=dy/d*sp;u.x+=u.vx*h;u.y+=u.vy*h;u.z+=clamp((tz-u.z)*1.4,-14,14)*h;u.v=Math.hypot(u.vx,u.vy)
 if(leaving)return
 // the beam: every few seconds it takes the car under it (any - police, traffic, yours) up, then lets it fall
 u.pick-=h
 if(!u.held&&u.pick<=0){
  let best=null,bd=U.reach
  for(const a of g.cars){if(a===u||a.hp<=0||a.who==='air'||a.p.cls==='plane'||a.p.cls==='heli'||(a.z||0)>2)continue;const dd=distance(a,u);if(dd<bd){bd=dd;best=a}}
  if(best){u.held=best;u.beam=U.beam;best.abducted=true}
  u.pick=4+Math.random()*3
 }
 if(u.held){
  const a=u.held;u.beam-=h
  if(a.hp<=0||a.remove||u.beam<=0)drop(u)
  else{a.z=Math.min(u.z-3,(a.z||0)+3.6*h);a.vz=0;a.vx*=1-h*3;a.vy*=1-h*3}
 }
 // the plasma: lobbed at whatever it is hunting, and at you first. Green, slow enough to see coming,
 // and it goes off where it lands - the one weapon in the game you can out-drive rather than out-run.
 u.zap-=h
 if(u.zap<=0){
  const prey=bodies.reduce((m,o)=>distance(o,u)<distance(m,u)?o:m,bodies[0])
  const cop=g.cars.find(a=>a.who==='police'&&a.hp>0&&distance(a,u)<30&&a!==u.held)
  // you, unless you are out of range and a police car is not: an alien is not fussy, only nearer
  const t=prey&&distance(prey,u)<44?prey:cop
  if(t){
   u.zap=U.zap[0]+Math.random()*(U.zap[1]-U.zap[0])
   plasma(g,u,t)
  }else u.zap=.6
 }
}

// One bolt of plasma, led a little so it lands where you are going rather than where you were. Slow on
// purpose: a weapon you cannot see coming is just damage, and a weapon you CAN is a thing to drive
// around. It joins the shells (flying) rather than inventing a third kind of projectile.
export const PLASMA=38            // metres a second
function plasma(g,u,t){
 const lead=distance(t,u)/PLASMA*.7
 const tx=t.x+(t.vx||0)*lead, ty=t.y+(t.vy||0)*lead
 const dx=tx-u.x, dy=ty-u.y, d=Math.hypot(dx,dy)||1
 const fall=Math.max(.4,d/PLASMA)
 g.shells.push({
  x:u.x,y:u.y,z:u.z-1.1,
  vx:dx/d*PLASMA, vy:dy/d*PLASMA,
  vz:-(u.z-1.1)/fall+2.6*fall/2,        // arced so it arrives at the ground about when it arrives there
  age:0,from:u,plasma:true
 })
 g.spray(u.x,u.y,'#9bff6e',6,.34,false,u.z-1.1)
 g.emit('airshot',{})
}
// let go of the car in the beam: it falls (physics.js), flipping
function drop(u){if(u.held){u.held.abducted=false;u.held.vz=-1;u.held=null}u.beam=0}

// Everything in flight: a tank's shells and a helicopter's missiles. Stepped from game.js every
// mode, because the player's own missiles are in here (see the note where this came from).
export function flying(g,h){
 g.shells??=[]
 for(const s of g.shells){
  s.vz-=(s.plasma?2.6:s.missile?2.6:9.8)*h;s.x+=s.vx*h;s.y+=s.vy*h;s.z+=s.vz*h;s.age+=h
  if(s.plasma){
   // it glows rather than smokes: a bright core and a green haze falling behind it
   g.spray(s.x,s.y,'#9bff6e',1,.5,false,s.z)
   if(Math.random()<h*26)g.spray(s.x,s.y,'#3ddc4a',1,.72,true,s.z)
  }
  else if(s.missile){
   // the trail, which is most of what a missile looks like
   g.spray(s.x,s.y,'#cdc6d4',1,.42,true,s.z)
   if(Math.random()<h*22)g.spray(s.x,s.y,'#ffb765',1,.26,false,s.z)
  }
  else if(Math.random()<h*30)g.spray(s.x,s.y,'#5d5866',1,.45,true,s.z)
  const near=s.plasma?3.1:s.missile?2.8:2.2, tall=s.plasma?2.6:s.missile?2.4:1.6
  const car=g.cars.find(a=>a!==s.from&&(s.missile||s.plasma&&a.who!=='ufo'||a.who!=='air'&&a.who!=='ufo')&&distance(a,s)<near&&Math.abs((a.z||0)+.8-s.z)<tall)
  const wall=g.world.near(s.x,s.y,1).some(o=>o.block&&s.z<o.h&&Math.abs(s.x-o.x)<o.w/2&&Math.abs(s.y-o.y)<o.l/2)
  if(s.z<=0||car||wall||s.age>(s.plasma?5:s.missile?4.5:6)){
   s.gone=true
   boom(g,s.x,s.y,Math.max(0,s.z),s.plasma?1.1:s.missile?1.35:.95,s.plasma?34:60,s.plasma?'alien':'')
  }
 }
 if(g.shells.some(s=>s.gone))g.shells=g.shells.filter(s=>!s.gone)
 if(g.shells.some(s=>s.gone))g.shells=g.shells.filter(s=>!s.gone)
}
