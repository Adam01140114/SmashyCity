// On foot: a crew member out of the car (city/game.js makes one when you get out, or walk away from a wreck).
// They run where you push (relative to the screen), face the way they aim, and shoot the Acorn Blaster: a hit
// dents a car (a police car wrecks at 0, its crew bails), breaks light things, scares traffic. Cars hurt them
// (a hit at speed knocks them flying); deep water drowns them; coins and repair kits work on foot too.
import {autos,clamp,distance,smooth} from './physics.js'
import {shotFoot,hurtFoot,scareDogs} from './foot.js'
import {U,V} from './models.js'
import {CHARS} from '../characters.js'
const TAU=Math.PI*2
// Base walking speed, before terrain and character modifiers.
export const RUN=12.75,SHOT=.17,RANGE=34,DAMAGE=9
// How far a shot reaches a thing that FLIES. This is the real reason Robert could not shoot a plane
// down even after the aim became three-dimensional: a shot reached 34 m, a police helicopter cruises
// at 14 m and is usually further than that away across the ground, so the bullet stopped short of it
// however well he aimed. Pointing the shot at the thing was necessary and not sufficient.
//
// Ground range stays 34 m - through a street, with walls and traffic in the way, that is a deliberate
// limit and changing it would change every fight on foot. This applies only to things in open sky.
export const AIR_RANGE=110   // see the note above: the police helicopter's own gun reaches 115 m
// sprint: 1.7 times a run, off a stamina bar that holds SPRINT seconds of it; the moment you stop sprinting it
// starts filling again (full in 12 s: REFILL a second); run it dry and you're out of breath till there's a little
// back (BREATH seconds' worth)
export const SPRINT=30,SPRINT_X=1.7,REFILL=2.5,BREATH=3
// what each fighter is good at (characters.js CHARS[].power)
export const perks=ch=>({hp:ch===1?250:100,run:ch===3?1.3:1,guns:ch===2?2:1,coins:ch===0?2:1,bust:ch===4?.5:1,lives:ch===5?1:0,hop:ch===6})
export function walker(id,x,y,a,ch,pal=0){
 const k=perks(ch)
 return {id,who:'player',walker:true,ch,pal,x,y,z:0,vx:0,vy:0,vz:0,a,aim:a,v:0,forward:0,r:.42,ext:0,hp:k.hp,maxHp:k.hp,hit:0,
  p:{mass:85,w:.8,l:.8,armor:1,name:CHARS[ch]?.name||'On foot',speed:RUN*k.run},phase:0,moving:false,cool:0,surface:'road',wet:0,inv:0,
  drift:0,age:0,flip:0,down:0,ctrl:{},perk:k,stam:SPRINT,sprint:false,tired:false}
}
// the screen's directions on the ground: right is (U, V), up the screen is (-V, U) (models.js)
export const screenDir=(right,up)=>({x:U*right-V*up,y:V*right+U*up})
export function step(g,w,cmd,h){
 w.age+=h;w.hit=Math.max(0,w.hit-h);w.cool-=h;w.down=Math.max(0,w.down-h);w.inv=Math.max(0,w.inv-h)
 if(w.downed){cmd={};w.down=Math.max(w.down,1);w.inv=Math.max(w.inv,1)}     // (downed: lying there, nothing touches you)
 // (inside a building: a floor - inside.js)
 const ground=w.inside?'road':g.world.surface(w.x,w.y);w.surface=ground
 // in deep water you swim: slower, head and shoulders above it, the gun kept dry (no drowning: swim to the shore,
 // or to a boat or a jet ski and climb aboard)
 w.swim=ground==='water'&&w.z<.3
 // lava burns: you don't last long in it
 if(ground==='lava'&&w.z<.3&&!w.downed){w.hp=Math.max(0,w.hp-h*70);w.hit=.3;if(Math.random()<h*25)g.spray(w.x,w.y,'#ff7a2a',1,.35,true,.6)}
 // moving: the stick (or keys) in screen terms; knocked down, you lie there a moment
 // (the 3D view sends where to go on the ground already - mx, my - relative to its camera; the 2D one, screen terms)
 let mx=0,my=0
 if(!w.down){if(cmd.mx!=null){mx=cmd.mx;my=cmd.my}else{const d=screenDir(cmd.turn||0,(cmd.gas||0)-(cmd.brake||0));mx=d.x;my=d.y}}
 const n=Math.hypot(mx,my);if(n>1){mx/=n;my/=n}
 // sprinting: while you run (not swimming, not knocked down), as long as there's breath left
 if(w.stam==null)w.stam=SPRINT
 if(cmd.sprint&&n>.15&&!w.down&&!w.swim&&!w.tired&&!w.chute&&w.stam>0){w.sprint=true;w.stam=Math.max(0,w.stam-h);if(w.stam<=0)w.tired=true}
 else{w.sprint=false;w.stam=Math.min(SPRINT,w.stam+h*REFILL);if(w.tired&&w.stam>=BREATH)w.tired=false}
 // (under a parachute you steer it gently, at half a run)
 const speed=w.p.speed*(w.swim?.55:ground==='sand'||ground==='mud'||ground==='snow'?.8:1)*(w.sprint?SPRINT_X:1)*(w.chute&&w.z>0?.5:1)
 // (on ice your feet slide: slow to get going, slow to stop)
 const grip=w.z>(w.floor||0)+.05?.6:ground==='ice'?2.2:14
 w.vx=smooth(w.vx,mx*speed,h*grip);w.vy=smooth(w.vy,my*speed,h*grip)
 w.moving=n>.15&&!w.down
 if(cmd.face&&cmd.aim!=null&&!w.down)w.a=cmd.aim
 else if(w.moving)w.a=Math.atan2(mx,my)
 // facing: where you aim if you are aiming, else where you run
 w.aim=cmd.aim!=null?cmd.aim:w.a
 w.lift=cmd.lift!=null?cmd.lift:0
 if(cmd.aim!=null&&!w.moving)w.a=cmd.aim
 w.phase+=h*Math.hypot(w.vx,w.vy)*1.6
 // One jump per press. The duck keeps the higher leap.
 // (w.floor: a deck under you - roads.js - or 0, the ground)
 const fl=w.floor||0
 if(cmd.hand&&!w.jumpHeld&&w.z<=fl+.04&&!w.down&&!w.downed&&!w.swim&&!w.chute){w.vz=w.perk.hop?7.2:6;w.z=fl+.01}
 w.jumpHeld=!!cmd.hand
 w.x+=w.vx*h;w.y+=w.vy*h;w.vz-=20*h
 // a parachute (out of an aircraft up high: city/game.js eject): down at 3.5 m/s at most, and no hard landing
 if(!w.chute&&!w.inside&&w.vz<-6&&w.z-fl>9)w.chute=true
 if(w.chute)w.vz=Math.max(w.vz,-3.5)
 w.z+=w.vz*h
 if(w.chute&&w.z<=fl){w.chute=false;g.spray(w.x,w.y,'#d9c7a6',6,.25)}
 // landing: a long fall hurts (from about 6 m up), a very long one can kill you; deep water breaks the fall
 if(w.z<=fl||w.deck&&w.z<=fl+.3&&w.vz<.5){
  if(w.vz<-14&&(ground!=='water'||fl>0)&&!w.downed){
   const dmg=(-w.vz-14)*6.5;w.hp=Math.max(0,w.hp-dmg);w.hit=.6;w.down=Math.max(w.down,.6+Math.min(1,dmg*.012));w.inv=Math.max(w.inv,1.5)
   w.vx*=.3;w.vy*=.3;g.spray(w.x,w.y,'#c9b18c',10,.3);g.emit('hit',{force:clamp(dmg*.02,.2,.8),who:w})
  }
  w.z=fl;w.vz=0
 }
 w.v=Math.hypot(w.vx,w.vy);w.forward=w.v
 // walls, trees, posts: step round them
 for(let o of g.world.near(w.x,w.y,2.5)){
  const dz=o.g!=null&&w.G!=null?o.g-w.G:0
  if(!o.block||w.z>o.h+dz||w.z+1.7<(o.z0||0)+dz)continue
  const dx=w.x-clamp(w.x,o.x-o.w/2,o.x+o.w/2),dy=w.y-clamp(w.y,o.y-o.l/2,o.y+o.l/2),d=Math.hypot(dx,dy)
  if(d<w.r){
   if(d>1e-4){w.x+=dx/d*(w.r-d);w.y+=dy/d*(w.r-d)}
   else{const ex=o.w/2-Math.abs(w.x-o.x),ey=o.l/2-Math.abs(w.y-o.y);if(ex<ey)w.x+=Math.sign(w.x-o.x||1)*(ex+w.r);else w.y+=Math.sign(w.y-o.y||1)*(ey+w.r)}
  }
 }
 // deep water: you can swim a little, not for long
 w.wet=0
 if(w.swim&&w.moving&&Math.random()<h*6)g.spray(w.x-Math.sin(w.a)*.6,w.y-Math.cos(w.a)*.6,'#eafcff',1,.3,true)
 // cars: a slow one pushes you aside, a fast one runs you over
 // (invulnerable after a hit: cars - parked or moving - pass straight through you)
 if(w.inv<=0&&w.z-fl<1.5)for(let a of g.cars){     // (up in the air - a parachute, a jump - cars pass under you)
  if(a.hp<=0&&a.v<1)continue
  if(Math.abs(a.x-w.x)>4||Math.abs(a.y-w.y)>4||Math.abs(a.z-w.z)>1.2)continue
  const s=Math.sin(a.a),c=Math.cos(a.a),lx=(w.x-a.x)*c-(w.y-a.y)*s,ly=(w.x-a.x)*s+(w.y-a.y)*c
  const hx=a.p.w/2+w.r,hy=a.p.l/2+w.r
  if(Math.abs(lx)>=hx||Math.abs(ly)>=hy)continue
  // (run over: only by a car that is itself moving, toward you - walking into a parked car doesn't knock you down)
  const dd=Math.hypot(w.x-a.x,w.y-a.y)||1,closing=(a.vx*(w.x-a.x)+a.vy*(w.y-a.y))/dd,rel=Math.max(0,closing)+a.v*.25
  // (after a hit you can't be hit again for a while - 2.5 s, flickering: time to get up and get away)
  if(a.v>5.5&&closing>3&&!w.down&&w.inv<=0){
   // (it hurts, but you can take several: at most 18 a hit - five or six from police cars at full speed)
   const dmg=clamp((rel-4)*1.1,2,18);w.hp=Math.max(0,w.hp-dmg);w.hit=.6;w.down=.9;w.inv=2.5
   w.vx=a.vx*.8+(w.x-a.x)*2;w.vy=a.vy*.8+(w.y-a.y)*2;w.vz=4+rel*.12;w.z=fl+.05
   g.spray(w.x,w.y,'#ffcb3c',10);g.emit('hit',{force:clamp(dmg*.02,.2,.8),who:w})
   if(a.who==='police'&&g.level)g.heat+=.4
  }
  // out of its way: along whichever side is nearer
  if(Math.abs(lx)/hx>Math.abs(ly)/hy){const push=(hx-Math.abs(lx))*Math.sign(lx||1);w.x+=c*push;w.y-=s*push}
  else{const push=(hy-Math.abs(ly))*Math.sign(ly||1);w.x+=s*push;w.y+=c*push}
 }
 // coins and repair kits
 for(let o of g.world.near(w.x,w.y,1.6)){
  if(o.type==='coin'&&Math.abs(w.z-(o.z||0))<1.9){g.world.break(o);g.coins+=w.perk.coins;g.score+=50*w.perk.coins;g.spray(o.x,o.y,'#8dff9e',7,.14);g.emit('coin')}
  else if(o.type==='repair'&&w.hp<w.maxHp&&Math.abs(w.z-(o.z||0))<1.9){g.world.break(o);w.hp=Math.min(w.maxHp,w.hp+40);g.award(50,'Patched up');g.emit('repair');g.healed?.(w)}
 }
 // the Acorn Blaster
 if(cmd.fire&&w.cool<=0&&!w.down&&!w.swim){
  w.cool=SHOT
  for(let gun=0;gun<w.perk.guns;gun++)shoot(g,w,w.aim+(gun?.06:0)+(w.perk.guns>1?-.03:0),gun,w.lift||0)
 }
}
// one shot: along the aim from the gun, to the first car, thing or wall it meets
export function shoot(g,w,aim,gun=0,lift=0){
 // A shot goes where the CROSSHAIR points, up as well as along. `aim` is only a compass direction; the
 // camera's pitch used to be thrown away here, so every bullet left flat and a police helicopter
 // directly overhead was literally unhittable - you could put the crosshair dead on it and the shot
 // would leave horizontally.
 //
 // The lift is clamped: looking straight down should not put a bullet through your own feet.
 const up=Math.max(-.9,Math.min(1.35,lift))
 const ch=Math.cos(up),sh=Math.sin(up)
 const sx=Math.sin(aim)*ch,sy=Math.cos(aim)*ch,side=gun?-1:1
 const x0=w.x+sx*.7+Math.cos(aim)*.25*side,y0=w.y+sy*.7-Math.sin(aim)*.25*side
 const z0=(w.z||0)+1.05
 let best=AIR_RANGE,hit=null,kind=''
 for(let a of g.cars){
  if(a.who==='player'&&!a.parked)continue
  const dx=a.x-x0,dy=a.y-y0,dz=(a.z||0)+ (a.who==='air'?1.6:.6) - z0
  // how far along the shot this thing lies, and how far off the line it sits - in THREE dimensions, so
  // something above you is found by looking up at it rather than ignored
  const along=dx*sx+dy*sy+dz*sh
  if(along<0||along>best)continue
  const ox=dx-sx*along, oy=dy-sy*along, oz=dz-sh*along
  const off=Math.hypot(ox,oy,oz)
  // an aircraft is a big target and a long way off, so it gets a little help; a car on the road does not
  const flies=a.p.cls==='plane'||a.p.cls==='heli'||a.who==='air'
  if(!flies&&along>RANGE)continue                       // ground targets keep the old 34 m
  // a plane's `w` is 1.9 m - the FUSELAGE, not the wingspan. Its length is the honest measure of how
  // big a thing it is to hit while it crosses the sky.
  const room=flies?Math.max(a.p.l*.55,5):a.p.w*.55+.3
  if(off<room){best=along;hit=a;kind='car'}
 }
 // (the police on foot: foot.js)
 {const [b,f]=shotFoot(g,x0,y0,sx,sy,w.z,best);if(f){best=b;hit=f;kind='foot'}}
 // walls and things, now walked in three dimensions as well: a shot angled up over a fence clears it
 // instead of stopping dead against it, which is what you expect when you are aiming over something.
 // walls only ever need checking over the ground range: a shot into open sky meets nothing
 for(let d=1;d<Math.min(best,RANGE);d+=.6){
  const x=x0+sx*d,y=y0+sy*d,z=z0+sh*d
  const o=g.world.near(x,y,.8).find(o=>o.block&&o.type!=='ramp'&&Math.abs(x-o.x)<o.w/2+.15&&Math.abs(y-o.y)<o.l/2+.15&&(o.z0||0)+o.h>z&&(o.z0||0)<z)
  if(o){best=d;hit=o;kind='thing';break}
 }
 const x1=x0+sx*best,y1=y0+sy*best,z1=z0+sh*best
 // THE SHOT ITSELF. It used to be one thin line and nothing else, which is why it read as cheap.
 // Now: a bright core with a wider warm halo behind it, a muzzle flash at the barrel, and sparks and
 // smoke thrown out of the ejection port - the things you actually see when a rifle goes off.
 g.fx.push({x:x0,y:y0,z:z0,x1,y1,z1,tracer:true,air:true,age:0,dur:.055,col:'#ffffff',wide:true})
 g.fx.push({x:x0,y:y0,z:z0,x1,y1,z1,tracer:true,air:true,age:0,dur:.11,col:'#ffd27a'})
 // the flash: a short, fat stub of light right at the muzzle
 g.fx.push({x:x0,y:y0,z:z0,x1:x0+sx*1.5,y1:y0+sy*1.5,z1:z0+sh*1.5,tracer:true,air:true,age:0,dur:.045,col:'#fff6d0',wide:true})
 // sparks out of the barrel and the port, and a wisp of smoke after them
 for(let k=0;k<4;k++)g.spray(x0+sx*.5+(Math.random()-.5)*.3,y0+sy*.5+(Math.random()-.5)*.3,
  Math.random()<.5?'#ffd24a':'#ff8a2a',1,.1,false,z0+sh*.5)
 if(Math.random()<.5)g.spray(x0+sx*.3,y0+sy*.3,'#b9b4ac',1,.3,true,z0+.1)
 g.emit('shot',{who:w})
 scareDogs(g,x1,y1,w.z)
 if(kind==='foot'){hurtFoot(g,hit);g.spray(x1,y1,'#ffcb3c',4,.12,false,z1)}
 if(kind==='car'){
  const a=hit
  // sparks AT the hit, not on the ground under it. An aircraft gets more of them, and brighter: it is
  // further away, and a hit you cannot see is a hit that did not happen as far as the player knows.
  const air=a.p.cls==='plane'||a.p.cls==='heli'||a.who==='air'
  g.spray(x1,y1,'#ffcb3c',air?9:4,air?.2:.12,false,z1)
  if(air){
   g.spray(x1,y1,'#fff3c4',4,.16,false,z1)
   g.spray(x1,y1,'#8d8a92',3,.4,true,z1)      // a puff of smoke off the panel
  }
  // through the glass: a car's cabin (near the middle of it, as the shot sees it) - the windscreen cracks, and the
  // driver may be hit: twice, and they're down (the car swerves off and rolls to a stop, empty: easy to take)
  if(a.p.cls==='car'&&a.hp>0){
   const off=Math.abs((a.x-x0)*sy-(a.y-y0)*sx),front=(Math.sin(a.a)*(x0-a.x)+Math.cos(a.a)*(y0-a.y))/(Math.hypot(x0-a.x,y0-a.y)||1)
   if(off<a.p.w*.36){
    const face=front>.45?'front':front<-.45?'back':'side'
    a.glass=Math.min(1,(a.glass||0)+(face==='front'?.34:.22));g.spray(x1,y1,'#d8f4ff',6,.12)
    if((a.who==='traffic'||a.who==='police')&&Math.random()<(face==='front'?.6:face==='side'?.4:.15)){a.driver=(a.driver??100)-55;if(a.driver<=0)driverDown(g,a)}
   }
  }
  if(a.hp>0&&a.p.tanker&&!a.blowAt){
   // a hit on the tank: fuel out, and a short fuse. Shooting it again shortens it.
   a.leak=(a.leak||0)+1
   g.spray(x1,y1,'#e8e2c8',5,.2,false,(a.z||0)+.7)
   if(a.leak>=2)a.blowAt=g.t+Math.max(.35,1.4-a.leak*.3)
  }
  if(a.hp>0){
   a.hp=Math.max(0,a.hp-DAMAGE*(a.who==='police'?1:1.4));a.hit=.2
   if(a.who==='traffic'){a.scared=g.t;a.preferred=24}
   if(g.level&&a.who!=='police')g.heat+=.15
   if(!a.hp){
    g.spray(a.x,a.y,a.paint,8,.48);g.spray(a.x,a.y,'#626478',6,.6,true)
    if(a.who==='police'){g.award(150,'Cop car down');g.heat+=1.2}else g.award(40,'Wrecked it')
   }
  }
 }else if(kind==='thing'){
  const o=hit
  if(o.mat&&o.mat!=='stone'&&(o.mobile||['glass','plastic','leaves'].includes(o.mat)||(o.hp??99)<12)){
   g.world.break(o,g.t);g.spray(o.x,o.y,'#cb844f',8,.22);g.smashed++;g.award(10,'Shot it')
  }else{g.spray(x1,y1,'#d8d0bc',3,.1);if(o.mat&&o.mat!=='stone')g.world.update(o,{hp:(o.hp??30)-6})}
 }
}
// a driver shot: the car's theirs no more - it swerves off (a dead foot on the gas a moment), then rolls to a stop
export function driverDown(g,a){
 const was=a.who
 Object.assign(a,{driver:100,who:'parked',parked:true,coast:2.4,coastTurn:(Math.random()<.5?-1:1)*(.35+Math.random()*.4),coastGas:a.v>4?.3:0,goal:null})
 g.award(was==='police'?150:40,was==='police'?'Cop down':'Driver down');if(g.level)g.heat+=was==='police'?1.2:.6
 g.emit('driverdown',{was})
}
// the nearest car a crew member on foot could get into (and its driver kicked out)
export function carNear(g,w){
 let best=null,bd=1e9
 for(let a of g.cars){
  if(a.who==='legend'||a.hp<=0||(a.who==='player'&&!a.parked)||Math.abs(a.z-w.z)>.9||a.z-(a.floor||0)>.5)continue
  const d=distance(a,w);if(d<a.p.l/2+1.9&&d<bd){bd=d;best=a}
 }
 if(!w.inside&&Math.abs(w.z||0)<.9)for(const o of g.world?.near?.(w.x,w.y,5)||[]){
  if(o.type!=='curbCar'||o.gone)continue
  const p=autos[o.model],d=distance(o,w)
  if(d<p.l/2+1.9&&d<bd){bd=d;best={...o,p,z:0,parked:true,who:'parked',source:o}}
 }
 return best
}
