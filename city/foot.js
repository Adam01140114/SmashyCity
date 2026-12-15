// The police on foot (PLAN-WORLD stage 2): when you're on foot and wanted, the police cars that catch up with you
// let out officers - they run after you, follow you in through a building's door and room to room inside (inside.js),
// grab you and, if you stand there, bust you; a shot knocks one down for a while. K9 cars let out a dog too: faster
// than you can run (sprint to get away, or get in a car), it follows you in, and when it reaches you it knocks you
// over; shoot near it and it runs off scared for a bit (the dogs are never hurt).
//
// g.foot: [{kind:'cop'|'dog', x,y,z, vx,vy,vz, a, hp, down, inside, door, ...}] - moved here each step, after the
// crew; drawn by third.js (and scene.js in the classic view).
import {deckFloor} from './roads.js'
import {ground as groundAt} from './terrain.js'
import {roomAt,via} from './inside.js'
const COP=8.6,DOG=13.8
let ids=0
const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
// one of them, out of a police car (side: which side of it)
function out(g,a,kind){
 const s=Math.sin(a.a),c=Math.cos(a.a),side=(kind==='dog'?-1:1)*(a.p.w/2+.9)
 const f={id:++ids,kind,x:a.x-c*side,y:a.y+s*side,z:a.z||0,vx:a.vx*.3,vy:a.vy*.3,vz:0,a:a.a,hp:kind==='dog'?1:100,down:0,inside:null,door:null,
  phase:0,moving:false,cool:0,scared:0,wait:0,car:a.id,r:kind==='dog'?.35:.42,floor:a.floor||0,deck:null,born:g.t}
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
 if(!f.inside){
  const look=2.6
  for(const off of [0,.45,-.45,.9,-.9,1.5,-1.5]){const b={x:f.x+Math.sin(ang+off)*look,y:f.y+Math.cos(ang+off)*look};if(g.world.clear(f,b,f.r)){ang+=off;break}}
 }
 const tx=Math.sin(ang)*speed,ty=Math.cos(ang)*speed,k=Math.min(1,h*9)
 f.vx+=(tx-f.vx)*k;f.vy+=(ty-f.vy)*k
}
// walls, posts, furniture at their own height: step round them (as the crew do: walker.js)
function slide(g,f){
 for(const o of g.world.near(f.x,f.y,2.5)){
  if(!o.block||f.z>o.h||f.z+1.6<(o.z0||0))continue
  const dx=f.x-Math.max(o.x-o.w/2,Math.min(o.x+o.w/2,f.x)),dy=f.y-Math.max(o.y-o.l/2,Math.min(o.y+o.l/2,f.y)),d=Math.hypot(dx,dy)
  if(d<f.r){if(d>1e-4){f.x+=dx/d*(f.r-d);f.y+=dy/d*(f.r-d)}else{const ex=o.w/2-Math.abs(f.x-o.x),ey=o.l/2-Math.abs(f.y-o.y);if(ex<ey)f.x+=Math.sign(f.x-o.x||1)*(ex+f.r);else f.y+=Math.sign(f.y-o.y||1)*(ey+f.r)}}
 }
}
export function footStep(g,h){
 const foot=g.foot||(g.foot=[])
 // out of the police cars that have caught up with one of you on foot (a building you're in: its door)
 const walkers=g.players.filter(q=>!q.out&&q.walker)
 if(g.level>0&&walkers.length){
  const cops=foot.filter(f=>f.kind==='cop').length,dogs=foot.filter(f=>f.kind==='dog').length
  for(const a of g.cars){
   if(a.who!=='police'||a.hp<=0||a.dropped)continue
   const w=walkers.map(q=>q.walker).find(w=>near(w.door||w,a)<24&&Math.abs((w.door?0:w.z)-(a.z||0))<3)
   if(!w||a.v>8)continue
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
   // where to: you, through the door you went in by, out by the way out, or room to room to you
   let gx=p.x,gy=p.y,speed=f.kind==='dog'?DOG:COP
   const pin=p.inside||null
   if(pin&&f.inside!==pin){
    const d=f.inside?f.inside.exit:(p.door||{x:pin.o.x,y:pin.o.y-pin.o.l/2-1.2})
    gx=d.x;gy=d.y
    if(near(f,d)<1.7){
     if(f.inside){leave(g,f)}
     else if((f.wait+=h)>.5){f.wait=0;f.door={x:d.x,y:d.y};f.inside=pin;Object.assign(f,{x:pin.entry.x+(Math.random()-.5),y:pin.entry.y,vx:0,vy:0,vz:0,gx:undefined});f.z=f.floor=pin.FA-groundAt(g.world.seed,f.x,f.y)}
    }
   }else if(!pin&&f.inside){
    const d=f.inside.exit;gx=d.x;gy=d.y
    if(near(f,d)<1.5)leave(g,f)
   }else if(pin){
    const ra=roomAt(pin,f.x,f.y),rb=roomAt(pin,p.x,p.y),k=via(pin,ra,rb)
    if(k){gx=k.x;gy=k.y;const r=pin.rooms[rb];if(near(f,k)<.9){gx=(r.x0+r.x1)/2;gy=(r.y0+r.y1)/2}}
   }
   const d=near(f,{x:gx,y:gy})
   if(f.kind==='dog'&&f.scared>0){gx=f.x*2-p.x;gy=f.y*2-p.y;speed=12}
   else if(d<2.2&&gx===p.x)speed*=Math.max(.25,d/2.2)
   steer(g,f,gx,gy,speed,h)
   // up close: an officer grabs you (you can't run while held: stand still and you're busted - game.js);
   // a dog knocks you over
   const same=p===q.walker&&(f.inside||null)===(p.inside||null)&&Math.abs(p.z-f.z)<1.5
   if(same&&near(f,p)<1.35&&f.kind==='cop'){const k=Math.exp(-h*5);p.vx*=k;p.vy*=k;f.grab=true}else f.grab=false
   if(same&&near(f,p)<1.15&&f.kind==='dog'&&f.cool<=0&&f.scared<=0&&!p.down&&!(p.inv>0)){
    p.down=.9;p.hp=Math.max(1,p.hp-6);p.hit=.5;p.inv=1.6;f.cool=2.6;p.vx+=f.vx*.4;p.vy+=f.vy*.4;f.vx*=-.5;f.vy*=-.5
    g.emit('hit',{force:.3,who:p})
   }
  }
  // (a car coming through: an officer's knocked flat, a dog leaps clear)
  for(const a of g.cars){
   if(a.v<7||a.who==='police'||a.who==='air'||Math.abs((a.z||0)-f.z)>1.2||near(a,f)>a.p.l/2+.6||f.inside)continue
   const s=Math.sin(a.a),c=Math.cos(a.a),lx=(f.x-a.x)*c-(f.y-a.y)*s,ly=(f.x-a.x)*s+(f.y-a.y)*c
   if(Math.abs(lx)>a.p.w/2+f.r||Math.abs(ly)>a.p.l/2+f.r)continue
   if(f.kind==='cop'&&f.down<=0){f.down=6;f.vx=a.vx*.6;f.vy=a.vy*.6;g.spray(f.x,f.y,'#ffcb3c',6,.2)}
   const push=(a.p.w/2+f.r-Math.abs(lx))*Math.sign(lx||1);f.x+=c*push*1.1;f.y-=s*push*1.1
  }
  f.x+=f.vx*h;f.y+=f.vy*h
  // (beside you, not on top of you; and not on top of each other)
  for(const o of [p,...foot]){
   if(o===f||(o.inside||null)!==(f.inside||null)||Math.abs((o.z||0)-f.z)>1.5)continue
   const want=o===p?(o.r||.5)+f.r+.15:o.r+f.r,d=near(f,o)
   if(d<want){const k=(want-d)/(d||1)*(o===p?1:.5);f.x+=(f.x-o.x||.01)*k;f.y+=(f.y-o.y)*k}
  }
  slide(g,f)
  // what's underfoot: a deck, an inside's floor, or the ground
  const G=groundAt(g.world.seed,f.x,f.y);[f.floor,f.deck]=deckFloor(g.world.near(f.x,f.y,1),f,G,.6)
  f.vz-=20*h;f.z+=f.vz*h;if(f.z<=f.floor||f.deck&&f.z<=f.floor+.3&&f.vz<.5){f.z=f.floor;f.vz=0}
  g.terrain(f,h,true)
  f.v=Math.hypot(f.vx,f.vy);f.moving=f.v>.8;if(f.moving)f.a=Math.atan2(f.vx,f.vy);f.phase+=h*f.v*(f.kind==='dog'?1.1:1.6)
 }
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
