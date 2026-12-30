// The police on foot (PLAN-WORLD stage 2): when you're on foot and wanted, the police cars that catch up with you
// let out officers - they run after you, follow you in through a building's door and room to room inside (inside.js),
// grab you and, if you stand there, bust you; a shot knocks one down for a while. K9 cars let out a dog too: faster
// than you can run (sprint to get away, or get in a car), it follows you in, and when it reaches you it knocks you
// over; shoot near it and it runs off scared for a bit (the dogs are never hurt).
//
// g.foot: [{kind:'cop'|'dog', x,y,z, vx,vy,vz, a, hp, down, inside, door, ...}] - moved here each step, after the
// crew; drawn by third.js (and scene.js in the classic view).
import {deckFloor} from './roads.js'
import {shoot} from './walker.js'
import {ground as groundAt} from './terrain.js'
import {roomAt,via,build,floorsOf} from './inside.js'
// (one gradient model for everything on legs: walker.js slopePace, so the officer chasing you up a
//  hill and you running up it are slowed by the same hill. walker.js imports this file as well; the
//  cycle resolves because neither side reads the other at module level, only inside its functions.)
import {slopePace,grade,apart} from './walker.js'
// (an officer a little slower than you run; a dog faster - but not than you sprint: walker.js RUN, SPRINT_X)
export const COP=7.4,DOG=12.6
// An officer on foot firing at a car: from this many stars, no closer than this, no further than
// that, this long between shots, and this much scatter so a chase stays winnable.
export const GUN_FROM=2,GUN_NEAR=4,GUN_FAR=42,GUN_RELOAD=1.15,GUN_SPREAD=.085
// A DOG TAKES A HILL BETTER THAN A MAN DOES. Four legs, a low centre of mass and a third of the mass
// to lift: a gradient costs a dog roughly half what it costs the officer beside it. So the dog's own
// gradient is softened before the same curve is asked about it, rather than the dog getting a curve
// of its own - one model, one place, and the difference stated where the animal is.
export const DOG_LEGS=.5
// DEEP WATER. Robert, with a screenshot of four officers standing upright in the open sea: "also the
// cops dont even swim they just walk on water". They had no notion of water at all - `footStep` asked
// the world for the ground only to find a deck under them, so the sea was a floor like any other.
//
// They SWIM, rather than turning back at the shoreline, and that was a choice worth stating. Turning
// back is less work and it looks fine from the beach - but it would make every stretch of water in the
// world a place the police cannot follow you to, which is to say a free parking space two steps from
// any chase. The player can already swim; making the water a one-sided sanctuary would be the bigger
// break in the fiction than a dog paddling. So: in the water they slow right down (a swimming officer
// is no faster than a swimming player, and markedly slower than one running), they sit low in it with
// only head and shoulders out, and they use the same crawl and tread as the crew (city/crew.js).
// Walking on open sea is impossible: f.swim is read by third.js and by nothing else that walks.
export const SWIM=.42
let ids=0
const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
// one of them, out of a police car (side: which side of it)
function out(g,a,kind){
 const s=Math.sin(a.a),c=Math.cos(a.a),side=(kind==='dog'?-1:1)*(a.p.w/2+.9)
 const f={id:++ids,kind,x:a.x-c*side,y:a.y+s*side,z:a.z||0,vx:a.vx*.3,vy:a.vy*.3,vz:0,a:a.a,hp:kind==='dog'?1:100,down:0,inside:null,door:null,
  phase:0,moving:false,cool:0,scared:0,wait:0,car:a.id,r:kind==='dog'?.35:.42,floor:a.floor||0,deck:null,born:g.t,
  surface:'road',swim:false}
 g.foot.push(f);return f
}
// who they're after: the nearest of the crew (on foot or not)
function quarry(g,f){
 let best=null,bd=1e9
 for(const q of g.players){if(q.out)continue;const b=q.car||q.walker;if(!b)continue;const d=near(b,f)+((b.inside||null)===(f.inside||null)?0:30);if(d<bd){bd=d;best=q}}
 return best
}
// a step toward (x, y) round what's in the way (outside: like the traffic's look-ahead; inside, the rooms do it)
function steer(g,f,x,y,speed,h){
 let ang=Math.atan2(x-f.x,y-f.y)
 // (inside: a shorter look - furniture, doorways)
 const look=Math.min(f.inside?1.5:2.6,Math.hypot(x-f.x,y-f.y))
 if(look>.3)for(const off of [0,.45,-.45,.9,-.9,1.5,-1.5]){const b={x:f.x+Math.sin(ang+off)*look,y:f.y+Math.cos(ang+off)*look};if(g.world.clear(f,b,f.r)){ang+=off;break}}
 // the hill, measured along the way they have actually decided to go rather than along the straight
 // line to you - so an officer who has just stepped round a wall is charged for the ground he is on
 const dx=Math.sin(ang),dy=Math.cos(ang)
 // (f.grade is the ground's real gradient; the dog's easier time of it is applied to what is ASKED of
 //  the curve, not written back, so anything else reading f.grade reads the hill and not the animal)
 f.grade=f.swim?0:grade(f,dx,dy)
 const pace=f.swim?1:slopePace(f.grade*(f.kind==='dog'?DOG_LEGS:1))
 const tx=dx*speed*pace,ty=dy*speed*pace,k=Math.min(1,h*9)
 f.vx+=(tx-f.vx)*k;f.vy+=(ty-f.vy)*k
}
// walls, posts, furniture at their own height: step round them (as the crew do: walker.js)
function slide(g,f){
 for(const o of g.world.near(f.x,f.y,2.5)){
  // TWO GROUNDS, NOT ONE - see the same note in city/walker.js. `o.g` is set by a handful of
  // generators and missing from boulders, crags and trees, so in the hills an officer was stopped by
  // rock that was not there and walked through rock that was.
  if(!o.block||!g.world.inWay(o,f.z,f.G,1.6))continue
  const dx=f.x-Math.max(o.x-o.w/2,Math.min(o.x+o.w/2,f.x)),dy=f.y-Math.max(o.y-o.l/2,Math.min(o.y+o.l/2,f.y)),d=Math.hypot(dx,dy)
  if(d<f.r){if(d>1e-4){f.x+=dx/d*(f.r-d);f.y+=dy/d*(f.r-d)}else{const ex=o.w/2-Math.abs(f.x-o.x),ey=o.l/2-Math.abs(f.y-o.y);if(ex<ey)f.x+=Math.sign(f.x-o.x||1)*(ex+f.r);else f.y+=Math.sign(f.y-o.y||1)*(ey+f.r)}}
 }
}
export function footStep(g,h){
 const foot=g.foot||(g.foot=[])
 // out of the police cars that have caught up with one of you on foot (a building you're in: its door)
 const walkers=g.players.filter(q=>!q.out&&q.walker)
 const lost=g.hunt?.phase==='search'||g.hunt?.phase==='free'
 if(!lost&&g.level>0&&walkers.length){
  const cops=foot.filter(f=>f.kind==='cop').length,dogs=foot.filter(f=>f.kind==='dog').length
  for(const a of g.cars){
   if(a.who!=='police'||a.hp<=0||a.dropped)continue
   // WHO THEY GET OUT FOR. This used to be a player ON FOOT only, so in a car chase the officers
   // never left their cars and the only thing that ever happened on the pavement was you. Robert:
   // "make it so that police officers on foot try to shoot your car and deal damage to it" - which
   // first needs an officer standing there at all. A cruiser that has stopped beside you, whichever
   // you are in, puts one out.
   const w=walkers.map(q=>q.walker).find(w=>near(w.door||w,a)<24&&(w.door?Math.abs(a.z||0)<3:apart(w,a,g)<3))
   const drv=!w&&g.level>=GUN_FROM&&(g.players||[]).map(q=>q.car).find(c=>c&&c.hp>0&&near(c,a)<26)
   if(!w&&!drv)continue
   if(a.v>8)continue
   a.dropped=true
   if(cops<Math.min(6,1+g.level))out(g,a,'cop')
   if(a.k9&&dogs<Math.min(2,g.level-1))out(g,a,'dog')
  }
 }
 for(let i=foot.length-1;i>=0;i--){
  const f=foot[i],q=quarry(g,f),p=q&&(q.car||q.walker)
  // (gone when there's no one about to chase - or the wanted level's gone)
  if(!p||near(p.door||p,f.door||f)>110||g.level===0&&g.t-f.born>4){foot.splice(i,1);continue}
  f.cool=Math.max(0,f.cool-h);f.scared=Math.max(0,f.scared-h)
  if(f.down>0){f.down-=h;f.vx*=1-h*5;f.vy*=1-h*5;if(f.down<=0)f.hp=60}
  else{
   // where to: you, through the door you went in by, out by the way out, room to room, floor to floor (inside.js)
   let gx=p.x,gy=p.y,speed=(f.kind==='dog'?DOG:COP)*(f.swim?SWIM:1)
   const goal=lost?{x:g.hunt.x,y:g.hunt.y}:route(g,f,p,h);if(goal){gx=goal.x;gy=goal.y}
   const d=near(f,{x:gx,y:gy})
   if(f.kind==='dog'&&f.scared>0){gx=f.x*2-p.x;gy=f.y*2-p.y;speed=12}
   else if(d<2.2&&gx===p.x)speed*=Math.max(.25,d/2.2)
   steer(g,f,gx,gy,speed,h)
   // up close: an officer grabs you (you can't run while held: stand still and you're busted - game.js);
   // a dog knocks you over
   // (nobody cuffs anybody in open water: in it they follow and herd you, and it is the breath you are
   //  running out of that is the danger - walker.js. Out of the water the grab and the dog work as before.)
   const dry=!f.swim&&!p.swim
   const same=dry&&g.hunt?.phase!=='free'&&p===q.walker&&(f.inside||null)===(p.inside||null)&&apart(p,f,g)<1.5
   if(same&&near(f,p)<1.35&&f.kind==='cop'){const k=Math.exp(-h*5);p.vx*=k;p.vy*=k;f.grab=true}else f.grab=false
   // ...AND AN OFFICER ON FOOT SHOOTS AT A CAR. He cannot grab one and he will not outrun it, so
   // standing in the road waving was the whole of his repertoire. Through the same shoot() the
   // player's own gun uses, so the shot traces the same way, sparks the same way and takes hull off
   // through the same code - there is no second kind of bullet with its own rules.
   //
   // Not at point-blank range and not across the city: GUN_NEAR..GUN_FAR, with a reload, and only
   // when he is actually facing it. A dog does not shoot.
   if(f.kind==='cop'&&!f.down&&!f.scared&&p===q.car&&!p.swim){
    f.gun=Math.max(0,(f.gun||0)-h)
    const gap=near(f,p)
    if(gap>GUN_NEAR&&gap<GUN_FAR&&f.gun<=0&&g.level>=GUN_FROM){
     const aim=Math.atan2(p.x-f.x,p.y-f.y)
     // facing it, roughly - an officer does not fire over his shoulder
     if(Math.abs(((aim-f.a+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI)<.9){
      f.gun=GUN_RELOAD*(.8+Math.random()*.5)
      // aimed a shade high or low rather than dead on, so a chase is a running fight and not a
      // guaranteed drain: a standing officer who never missed would make a car chase unwinnable
      shoot(g,f,aim+(Math.random()-.5)*GUN_SPREAD,0,((p.z||0)-(f.z||0))*.04)
     }
    }
   }
   if(same&&near(f,p)<1.15&&f.kind==='dog'&&f.cool<=0&&f.scared<=0&&!p.down&&!(p.inv>0)){
    p.down=.9;p.hp=Math.max(1,p.hp-6);p.hit=.5;p.inv=1.6;f.cool=2.6;p.vx+=f.vx*.4;p.vy+=f.vy*.4;f.vx*=-.5;f.vy*=-.5
    g.emit('hit',{force:.3,who:p})
   }
  }
  // (a car coming through: an officer's knocked flat, a dog leaps clear)
  for(const a of g.cars){
   if(a.v<7||a.who==='police'||a.who==='air'||a.who==='ufo'||near(a,f)>a.p.l/2+.6||f.inside||apart(a,f,g)>1.2)continue
   const s=Math.sin(a.a),c=Math.cos(a.a),lx=(f.x-a.x)*c-(f.y-a.y)*s,ly=(f.x-a.x)*s+(f.y-a.y)*c
   if(Math.abs(lx)>a.p.w/2+f.r||Math.abs(ly)>a.p.l/2+f.r)continue
   if(f.kind==='cop'&&f.down<=0){f.down=6;f.vx=a.vx*.6;f.vy=a.vy*.6;g.spray(f.x,f.y,'#ffcb3c',6,.2)}
   const push=(a.p.w/2+f.r-Math.abs(lx))*Math.sign(lx||1);f.x+=c*push*1.1;f.y-=s*push*1.1
  }
  f.x+=f.vx*h;f.y+=f.vy*h;f.G=groundAt(g.world.seed,f.x,f.y)
  // (beside you, not on top of you; and not on top of each other)
  for(const o of [p,...foot]){
   if(o===f||(o.inside||null)!==(f.inside||null)||apart(o,f,g)>1.5)continue
   const want=o===p?(o.r||.5)+f.r+.15:o.r+f.r,d=near(f,o)
   if(d<want){const k=(want-d)/(d||1)*(o===p?1:.5);f.x+=(f.x-o.x||.01)*k;f.y+=(f.y-o.y)*k}
  }
  slide(g,f)
  // what's underfoot: a deck, an inside's floor, or the ground
  const G=f.G=groundAt(g.world.seed,f.x,f.y);[f.floor,f.deck]=deckFloor(g.world.near(f.x,f.y,1),f,G,.6)
  f.vz-=20*h;f.z+=f.vz*h;if(f.z<=f.floor||f.deck&&f.z<=f.floor+.3&&f.vz<.5){f.z=f.floor;f.vz=0}
  // what they are standing in, if anything (inside a building: a floor, as the crew have it)
  const wasWet=f.swim
  f.surface=f.inside?'road':g.world.surface(f.x,f.y)
  f.swim=!f.inside&&f.surface==='water'&&f.z<=f.floor+.3&&!f.deck
  if(f.swim&&!wasWet)g.spray(f.x,f.y,'#eafcff',7,.18,false,.3)
  if(f.swim&&f.moving&&Math.random()<h*5)g.spray(f.x-Math.sin(f.a)*.7,f.y-Math.cos(f.a)*.7,'#eafcff',1,.1,true,.2)
  g.terrain(f,h,true)
  f.v=Math.hypot(f.vx,f.vy);f.moving=f.v>.8;if(f.moving)f.a=Math.atan2(f.vx,f.vy);f.phase+=h*f.v*(f.kind==='dog'?1.1:1.6)
 }
}
// the way to p for one of them: a point to make for (null: straight at p); and through the doors when it's at them
function route(g,f,p,h){
 const pin=p.inside||null,fin=f.inside||null,seed=g.world.seed
 const at=(r,pt)=>{f.inside=r;Object.assign(f,{x:pt.x+(Math.random()-.5)*.6,y:pt.y-1,vx:0,vy:0,vz:0,gx:undefined,deck:null});f.G=groundAt(seed,f.x,f.y);f.z=f.floor=r.FA-f.G}
 // (a point inside: by way of the doorways between the rooms, if it's in another room)
 const toward=(r,pt)=>{const ra=roomAt(r,f.x,f.y),rb=roomAt(r,pt.x,pt.y),k=via(r,ra,rb);return k&&near(f,k)>.9?k:pt}
 const door=(d,go)=>{if(near(f,d)<1.7){if((f.wait+=h)>.6){f.wait=0;go()}}return fin?toward(fin,d):d}
 // (up on a skyscraper's roof: its tower)
 const roof=!pin&&p.deck?.roof?g.world.at(p.x,p.y)?.items.find(k=>k.id===p.deck.roof):null
 const tower=pin?.tower?.o||roof
 // in the same tower as you (or yours, you on its roof): floor to floor - the lift if it's the whole way, else the stairs
 if(fin?.tower&&tower&&fin.tower.o===tower){
  const {level,top}=fin.tower,want=pin?pin.tower.level:top+1
  if(want!==level){
   const lift=want>=top&&level===0||want===0&&level===top,k=lift?'lift':want>level?'up':'down',d=fin[k]
   return door(d,()=>{
    if(k==='up'&&level===top){const hut=g.world.at(tower.x,tower.y)?.items.find(o=>o.type==='roofdoor'&&o.tower===tower.id);if(hut){const x=hut.x,y=hut.y-hut.l/2-1.3;f.inside=null;Object.assign(f,{x,y,vx:0,vy:0,vz:0,gx:undefined});f.G=groundAt(seed,x,y);f.z=f.floor=hut.g+tower.h+.1-f.G}return}
    const n=lift?(level<top?top:0):k==='up'?level+1:level-1,r=build(g.world,tower,n);if(r)at(r,lift?r.lift:k==='up'?r.down:r.up)
   })
  }
 }
 if(pin&&fin===pin){
  const ra=roomAt(pin,f.x,f.y),rb=roomAt(pin,p.x,p.y),k=via(pin,ra,rb)
  if(k){const r=pin.rooms[rb];return near(f,k)<.9?{x:(r.x0+r.x1)/2,y:(r.y0+r.y1)/2}:k}
  return null
 }
 // inside somewhere else: out (from a tower's upper floor, down to the lobby first)
 if(fin&&!(fin.tower&&tower&&fin.tower.o===tower)){
  if(fin.exit)return door(fin.exit,()=>leave(g,f))
  const d=fin.lift;return door(d,()=>{const r=build(g.world,fin.tower.o,0);if(r)at(r,r.lift)})
 }
 // outside, you inside (or up on a roof): in at its door - a tower's lobby
 if(!fin&&(pin||roof)&&apart(p,f,g)>3||!fin&&pin){
  const o=tower||pin.o,d=pin&&!pin.tower?(p.door||{x:o.x,y:o.y-o.l/2-1.2}):{x:o.x,y:o.y-o.l/2-1.2}
  return door(d,()=>{const r=tower?build(g.world,tower,0):pin;if(r){f.door={x:d.x,y:d.y};at(r,r.entry)}})
 }
 return null
}
function leave(g,f){
 const r=f.inside,d=f.door||{x:r.o.x,y:r.o.y-r.o.l/2-1.5}
 f.inside=null;f.door=null;Object.assign(f,{x:d.x,y:d.y,z:0,vx:0,vy:0,vz:0,floor:0,deck:null,gx:undefined})
}
// a shot along (x0,y0)->(sx,sy) from a body at height z, up to `best` metres: the first of them it meets
export function shotFoot(g,x0,y0,sx,sy,z,best){
 let hit=null
 for(const f of g.foot||[]){
  if(Math.abs(f.z-z)>2)continue
  const dx=f.x-x0,dy=f.y-y0,along=dx*sx+dy*sy
  if(along<0||along>best)continue
  if(Math.abs(dx*sy-dy*sx)<.6){best=along;hit=f}
 }
 return [best,hit]
}
// hit by a shot (or one went right by a dog): an officer goes down a while; a dog runs off scared
export function hurtFoot(g,f){
 if(f.kind==='dog'){f.scared=4.5;return}
 f.hp-=40;f.vx*=.2;f.vy*=.2
 if(f.hp<=0&&f.down<=0){f.down=7;g.award(60,'Officer down')}
}
export function scareDogs(g,x,y,z){for(const f of g.foot||[])if(f.kind==='dog'&&Math.abs(f.z-z)<2&&Math.hypot(f.x-x,f.y-y)<3)f.scared=4.5}
