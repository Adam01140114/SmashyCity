// Police boats (city/game.js runs sea() every tick, before the vehicles move: it sets their controls, and physics.js
// moves them like any boat - so they ram, and you can ram them).
// When you take to the water in a boat or on a jet ski with the police after you, police boats come out after you:
// the first SEA.first seconds after you're afloat, then another every 14-22 s, up to one (1-2 stars), two (3-4) or
// three (5-6). They keep to the water: of the ways each could go, it takes the one nearest straight at you that's water
// for 24 m ahead. They come at you to ram, and the officer aboard fires bursts at your boat - tracers, and each hit a
// dent (your boat shot to nothing: it's wrecked and you're in the water). Get off the water, or lose the stars, and
// they turn back, gone once they're out of sight. Ram one hard (or shoot it from the shore) and it's dead in the water:
// it smokes and sinks.
import {car,clamp,distance} from './physics.js'
const TAU=Math.PI*2
export const SEA={first:5,every:[14,22],range:42,burst:.8,pause:2,rate:.16,dmg:3.2,spawnR:[58,82],look:[8,16,24]}
const onBoat=q=>!q.out&&q.car&&q.car.p.cls==='boat'&&q.car.hp>0
const turnTo=(a,b)=>((b-a+Math.PI)%TAU+TAU)%TAU-Math.PI
export function sea(g,h){
 const w=g.world,wet=(x,y)=>{const s=w.surface(x,y);return s==='water'||s==='bridge'}
 const afloat=g.hunt?.phase==='free'?[]:g.players.filter(q=>onBoat(q)&&wet(q.car.x,q.car.y))
 if(afloat.length&&g.level>0){
  g.seaT=(g.seaT??SEA.first)-h
  const max=g.level>=5?3:g.level>=3?2:1,alive=g.cars.filter(a=>a.who==='sea'&&a.hp>0).length
  if(g.seaT<=0&&alive<max){const t=afloat[Math.floor(Math.random()*afloat.length)].car;g.seaT=spawn(g,t,wet)?SEA.every[0]+Math.random()*(SEA.every[1]-SEA.every[0]):1}
 }else g.seaT=Math.max(g.seaT??SEA.first,SEA.first)
 for(const a of g.cars)if(a.who==='sea')drive(g,a,afloat,h,wet)
 if(g.cars.some(a=>a.remove))g.cars=g.cars.filter(a=>!a.remove)
}
// out on the water round you, 58-82 m off (out of sight), behind you or to a side if it can: open water there
function spawn(g,t,wet){
 const back=t.a+Math.PI
 for(let k=0;k<24;k++){
  const ang=back+(k%2?1:-1)*Math.ceil(k/2)*.27,r=SEA.spawnR[0]+Math.random()*(SEA.spawnR[1]-SEA.spawnR[0])
  const x=t.x+Math.sin(ang)*r,y=t.y+Math.cos(ang)*r
  if(![[0,0],[5,0],[-5,0],[0,5],[0,-5]].every(([u,v])=>wet(x+u,y+v)))continue
  const id=95000+(g.seaId=(g.seaId||0)+1),a=car(id,'sea','copboat',x,y,Math.atan2(t.x-x,t.y-y),0)
  Object.assign(a,{cop:true,cool:2,burst:0,shotT:0,pick:0,course:a.a,gone:0})
  g.cars.push(a);g.emit('sea',{});return true
 }
 return false
}
function drive(g,a,afloat,h,wet){
 a.hit=Math.max(0,(a.hit||0)-h)
 // dead in the water: smoke, then it goes down
 if(a.hp<=0){
  if(!a.sunk){a.sunk=0;g.award(400,'Police boat sunk');g.spray(a.x,a.y,'#ffcb3c',8,.2)}
  a.sunk+=h;a.ctrl={turn:0,gas:0,brake:1};if(Math.random()<h*10)g.spray(a.x,a.y,'#57535f',1,.7,true,.6)
  if(a.sunk>2.5)a.z=-(a.sunk-2.5)*.7
  if(a.sunk>6)a.remove=true
  return
 }
 // its target: the nearest of you afloat; nobody, it heads off and is gone once well out of sight
 let t=null,bd=1e9;for(const q of afloat){const d=distance(q.car,a);if(d<bd){bd=d;t=q.car}}
 let gx,gy
 if(t&&g.level>0){gx=t.x+t.vx*Math.min(1.2,bd/30);gy=t.y+t.vy*Math.min(1.2,bd/30);a.gone=0}
 else{const p=g.nearest(a),d=distance(a,p)||1;gx=a.x+(a.x-p.x)/d*60;gy=a.y+(a.y-p.y)/d*60;a.gone+=h;if(a.gone>4&&d>140||a.gone>30){a.remove=true;return}}
 // aground (it slid onto the bank): it works itself off - the hull slides back to the nearest water, the bow swinging
 // round toward where it's going (a boat on sand barely moves under power: physics.js)
 if(!wet(a.x,a.y)){
  a.aground=(a.aground||0)+h;let to=null
  for(let r=1;r<=10&&to==null;r++)for(let k=0;k<16;k++){const ang=k/16*TAU;if(wet(a.x+Math.sin(ang)*r,a.y+Math.cos(ang)*r)){to=ang;break}}
  if(to!=null&&a.aground>.4){a.vx=Math.sin(to)*3.5;a.vy=Math.cos(to)*3.5}
  a.ctrl={turn:0,gas:0,brake:0};a.pick=0;return
 }
 a.aground=0
 // the way to go: straight at it if that's water far enough ahead, else the nearest way round that is (a few times a
 // second); none at all - back off, turning
 a.pick-=h
 if(a.pick<=0){
  a.pick=.22;const want=Math.atan2(gx-a.x,gy-a.y);a.course=null
  // (round other boats in the way, and a bridge's piers - an expressway's column in the bay's channel stopped it dead)
  const boats=g.cars.filter(b=>b!==a&&b.p.cls==='boat'&&b.hp>0&&!g.players.some(q=>q.car===b)&&Math.hypot(b.x-a.x,b.y-a.y)<40),open=(x,y)=>wet(x,y)&&!boats.some(b=>Math.hypot(b.x-x,b.y-y)<3.4)&&!g.world.near(x,y,3).some(o=>o.block&&!o.gone&&o.type!=='rail'&&(o.z0||0)<1.5&&Math.abs(o.x-x)<o.w/2+1.8&&Math.abs(o.y-y)<o.l/2+1.8)
  for(let k=0;k<19&&a.course==null;k++){
   const ang=want+(k%2?1:-1)*Math.ceil(k/2)*.33
   if(SEA.look.every(r=>open(a.x+Math.sin(ang)*r,a.y+Math.cos(ang)*r)))a.course=ang
  }
 }
 if(a.course==null){a.ctrl={turn:1,gas:0,brake:1};return}
 const da=turnTo(a.a,a.course),f=a.forward||0
 // a U-turn: narrow water won't take a wide one - stop, then back round (a three-point turn: astern, the wheel the
 // other way) till it's pointing nearly the right way; a sharp turn: slow right down for it first
 if(Math.abs(da)>1.9||a.backing&&Math.abs(da)>1.1){a.backing=true;a.ctrl=f>1.5?{turn:Math.sign(da),gas:0,brake:1}:{turn:-Math.sign(da),gas:0,brake:1}}
 else{a.backing=false;const sharp=Math.abs(da)>.9;a.ctrl={turn:clamp(da*2.2,-1,1),gas:sharp?(a.v>5?0:.55):1,brake:sharp&&a.v>7?.5:0}}
 // the officer's bursts at you: in range, and you're off its bow or its side (not right behind it)
 a.cool-=h
 if(t&&g.level>0&&bd<SEA.range&&Math.abs(turnTo(a.a,Math.atan2(t.x-a.x,t.y-a.y)))<2.2){
  if(a.cool<=0){a.burst=SEA.burst;a.cool=SEA.burst+SEA.pause+Math.random()*1.2}
  if(a.burst>0){a.burst-=h;a.shotT-=h;if(a.shotT<=0){a.shotT=SEA.rate;fire(g,a,t,bd)}}
 }
}
// one round at your boat: a hit more often the closer it is and the slower you go
function fire(g,a,t,d){
 a.shots=(a.shots||0)+1
 const hit=Math.random()<clamp(.7-d/110-t.v/140,.15,.62),sp=hit?.9:6
 const x1=t.x+(Math.random()-.5)*sp,y1=t.y+(Math.random()-.5)*sp
 g.fx.push({x:a.x,y:a.y,z:(a.z||0)+1.5,x1,y1,z1:(t.z||0)+(hit?.7:.1),tracer:true,air:true,age:0,dur:.1,col:'#ff9a52'})
 g.emit('airshot',{})
 if(!hit){if(Math.random()<.5)g.spray(x1,y1,'#eafcff',2,.18,true,.2);return}
 if(t.hp<=0)return
 t.hp=Math.max(0,t.hp-SEA.dmg);t.hit=.12;g.spray(t.x,t.y,'#ffcb3c',2,.12,false,(t.z||0)+.7)
 if(g.mine(t)){g.shake=Math.max(g.shake||0,.12);g.emit('hit',{force:.12,who:t})}
}

// ======================================================================================= THE REEF
// What is under the water when you dive. Robert: "being able to swim under water and see fish and
// coral and stuff like that. i want the water sections to be 3dimensial and filled with life."
//
// There is no sea bed in the world's terrain: "water sits at 0" (city/terrain.js), so the painted
// water and the ground under it are the same surface. Nothing can be placed below it by the ordinary
// chunk machinery, and nothing is. So the reef is worked out HERE from the seed and the position
// alone - no chunk, no streaming, no world items - and third.js draws it round whoever is under the
// water. That also means every check of it can run without a renderer: tools/reef.mjs.
//
// The hash goes through `mix` and not a hand-rolled multiply. AUDIT.md: a position in metres fed to
// `a*K1 + b*K2` lands every sample in ONE bucket of four, because the low bits cancel and `%` reads
// exactly those bits. That cost a session once already; it is not costing another.
import {mix} from './region.js'

export const REEF_CELL=5        // metres between one thing on the bed and the next
export const REEF_DEPTH=8.2     // how far the bed lies below the surface
export const REEF_KINDS=['brain','fan','pillar','weed','rock','star']
// vivid, and each kind its own family of colours - this is a cartoon reef, not a documentary
const REEF_COL={
 brain:[0xff7a9e,0xff5c7a,0xff9ec2],
 fan:[0xffb13a,0xff7f3a,0xffd45e],
 pillar:[0x8d6cff,0xc06cff,0x6c8dff],
 weed:[0x3fd98a,0x2fae6b,0x7ae8a6],
 rock:[0x7c8794,0x5f6a77,0x93a0ad],
 star:[0xff4d4d,0xffd23f,0xff8a3a]
}
export const reefColours=k=>REEF_COL[k]

// The one hash the reef is built on, exported so tools/reef.mjs can bucket it directly. Everything
// below reads bits out of this, including the LOW bits (whether a cell has anything in it at all),
// which is exactly where a hand-rolled multiply hash goes wrong - see AUDIT.md.
export const reefHash=(seed,i,j)=>mix(seed,i*2+1,j*2+1)
// one cell of the bed: nothing, or one thing standing on it. Deterministic in (seed, cell).
export function reefAt(seed,i,j){
 const n=reefHash(seed,i,j)
 // two in five cells are bare: a reef with something in every square is a carpet, not a reef
 if(n%7<2)return null
 const kind=REEF_KINDS[(n>>>3)%REEF_KINDS.length]
 const cols=REEF_COL[kind]
 const r=(s,m)=>((n>>>s)&1023)/1023*m
 return {kind,
  x:i*REEF_CELL+REEF_CELL*.5+(r(13,1)-.5)*REEF_CELL*.72,
  y:j*REEF_CELL+REEF_CELL*.5+(r(17,1)-.5)*REEF_CELL*.72,
  // SIZE, AGAINST THE PLAYER. A fighter stands about 1.9 m; the first pass had sea fans four metres
  // across, which read as scenery flats rather than as coral. Nothing here is taller than a diver
  // except the odd pillar, which is what makes the diver look the size they are.
  w:kind==='weed'?.34+r(21,.4):kind==='pillar'?.42+r(21,.5):.55+r(21,.95),
  h:kind==='weed'?1.3+r(25,2.1):kind==='pillar'?1.2+r(25,1.9):kind==='star'?.22+r(25,.2):.6+r(25,1.1),
  turn:r(5,6.283),
  col:cols[(n>>>11)%cols.length],
  // how far it stands off the bed's own level: a reef is lumpy, never a tabletop
  lift:(r(27,1)-.5)*1.1,
  sway:.4+r(23,.8)}
}
// every cell within `reach` metres of a point, nearest first - what third.js builds round a diver
export function reefNear(seed,x,y,reach=34){
 const out=[],c=REEF_CELL,i0=Math.floor((x-reach)/c),i1=Math.floor((x+reach)/c),j0=Math.floor((y-reach)/c),j1=Math.floor((y+reach)/c)
 for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){
  const o=reefAt(seed,i,j);if(!o)continue
  const d=Math.hypot(o.x-x,o.y-y);if(d>reach)continue
  o.d=d;out.push(o)
 }
 return out.sort((a,b)=>a.d-b.d)
}

// FISH. Shoals, not individuals: a shoal is one slow circle of water with a dozen fish around it, so
// a hundred fish cost a dozen decisions. Pure in (seed, cell, t): the same fish at the same moment
// however you got there, which is what lets a check watch them swim.
export const SHOAL_CELL=19, SHOAL_R=[3,7.5], FISH_PER=[7,18]
export function shoalAt(seed,i,j){
 const n=mix(seed,i*2,j*2+7)
 if(n%3===0)return null                       // two shoals in three cells
 const r=(s,m)=>((n>>>s)&1023)/1023*m
 return {x:i*SHOAL_CELL+SHOAL_CELL*.5+(r(13,1)-.5)*SHOAL_CELL*.7,
  y:j*SHOAL_CELL+SHOAL_CELL*.5+(r(17,1)-.5)*SHOAL_CELL*.7,
  n:Math.round(FISH_PER[0]+r(3,FISH_PER[1]-FISH_PER[0])),
  r:SHOAL_R[0]+r(7,SHOAL_R[1]-SHOAL_R[0]),
  z:-1.6-r(21,REEF_DEPTH-3),                  // under the surface, above the bed
  spin:(n&1?1:-1)*(.17+r(25,.3)),             // radians a second round the ring
  col:[0xffc93a,0xff7a3a,0x3ad7ff,0x7affd0,0xff5ca8,0xe8f0ff][(n>>>11)%6],
  size:.3+r(27,.4),
  rise:.5+r(19,1.1)}
}
// every fish near a point at time t, as {x,y,z,a,size,col}
export function fishNear(seed,x,y,t,reach=30){
 const out=[],c=SHOAL_CELL
 for(let i=Math.floor((x-reach)/c);i<=Math.floor((x+reach)/c);i++)
 for(let j=Math.floor((y-reach)/c);j<=Math.floor((y+reach)/c);j++){
  const s=shoalAt(seed,i,j);if(!s)continue
  if(Math.hypot(s.x-x,s.y-y)>reach+s.r)continue
  for(let k=0;k<s.n;k++){
   // each fish keeps its own place in the ring and its own wobble, so the shoal is a crowd
   const ph=k/s.n*6.283+k*.37, a=s.spin*t+ph
   const rr=s.r*(.72+.28*Math.sin(ph*3+t*.6))
   out.push({x:s.x+Math.cos(a)*rr, y:s.y+Math.sin(a)*rr,
    z:s.z+Math.sin(t*s.rise+ph)*.65,
    a:a+(s.spin>0?Math.PI/2:-Math.PI/2),     // nose along the ring
    size:s.size*(.8+.4*((k*7)%5)/4), col:s.col})
  }
 }
 return out
}
