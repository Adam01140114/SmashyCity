import {remains} from './aftermath.js'
import {steeringBias} from './physics.js'
// Run-local damage. Only lightweight scenery can propagate an impact.
const fragile=new Set(['fence','crate','glass','stall','hay','cone','barrel','bin','woodpile','sign','banner'])
const facades=new Set(['shop','diner','office'])
const palette={wood:'#c08957',metal:'#8396ac',glass:'#97ecf9',plastic:'#ff892e',leaves:'#84ab44'}
export function initDamage(g){
 g.debrisHits=[];g.scrap=[]
 g.slowUntil=-3
 g.smashRun={count:0,until:0,best:0,paid:0,seen:new Set()}
}
export function smashScore(g,o,secondary=false){
 const r=g.smashRun
 if(r.seen.has(o.id))return
 if(r.count&&g.t>r.until)r.count=0
 r.seen.add(o.id)
 r.count++;r.best=Math.max(r.count,r.best);r.until=g.t+5
 const prize={3:5,6:15,10:40}[r.count]
 const mult=Math.min(4,1+Math.floor(r.count/3))
 let label=secondary?'Chain reaction':facades.has(o.type)?'Storefront smash':'Smash'
 if(prize&&r.count>r.paid){
  r.paid=r.count;g.coins+=prize;label=r.count+' wrecks · $'+prize
 }
 g.smashed++
 g.award((secondary?65:40)*mult,label)
}
function scatter(g,o,x,y,depth,mine,ux,uy,speed){
 const col=palette[o.mat]||'#9ecadb'
 g.spray(x,y,col,8,.25)
 g.spray(x,y,'#ddcbb6',4,.42,true)
 if(mine)smashScore(g,o,depth>0)
 if(depth>=3||speed<5||g.debrisHits.length>=24||o.mobile)return
 g.spray(x,y,col,1,.36)
 const fx=g.fx.at(-1)
 Object.assign(fx,{vx:0,vy:0,vz:2,dur:1})
 g.debrisHits.push({source:o,x,y,ux,uy,speed,depth,mine,fx,t:g.t,until:g.t+.9})
}
// Sweep a fragment against solid footprints, including walls that stop it.
function firstHit(g,f,travel){
 let target=null
 for(const b of g.world.near(f.x,f.y,travel+2)){
  if(b===f.source||b.gone||!b.block||b.inner||b.z0>1)continue
  let enter=0,exit=travel
  for(const axis of ['x','y']){
   const d=b[axis]-f[axis],r=(axis==='x'?b.w:b.l)/2+.16,u=axis==='x'?f.ux:f.uy
   if(Math.abs(u)<1e-7){if(Math.abs(d)>r)exit=-1;continue}
   enter=Math.max(enter,d/u-r/Math.abs(u))
   exit=Math.min(exit,d/u+r/Math.abs(u))
  }
  if(enter<=exit){target=b;travel=enter}
 }
 return target
}
export function wreck(g,a,o,n){
 const front=facades.has(o.type)
 if(front){
  if(o.wreck||n.speed*Math.sqrt(a.p.mass)<15||a.z>2)return
  g.world.update(o,{wreck:true,siteDamage:remains(o,g.t)})
 }else if(!fragile.has(o.type)&&o.type!=='scaffold'){
  if(g.mine(a))smashScore(g,o)
  return
 }
 const x=front?n.x:o.x,y=front?n.y:o.y
 if(front||o.type==='scaffold'||o.type==='stall'){
  const width=front?o.w:Math.min(o.w,8)
  for(let i=0;i<8;i++){
   const u=front?o.x+width*(i-3.5)/8:x
   g.spray(u,front?o.y-o.l/2:y,i%2?'#cb5347':'#ffe7c0',1,.43,false,front?3.4:o.h*.72)
   const f=g.fx.at(-1)
   f.shape=[width*.13,.15,.68];f.vy=-2-g.decoration()*3;f.vz=1;f.dur=1.9
  }
  g.spray(x,y,'#c1e8ff',14,.16,false,1.6)
  if(front)g.emit('break')
 }
 if(n.speed>10){
  const angle=Math.atan2(a.vy,a.vx),sign=front?1:-1
  const ux=n.nx==null?Math.cos(angle):sign*n.nx,uy=n.ny==null?Math.sin(angle):sign*n.ny
  scatter(g,o,x,y,0,g.mine(a),ux,uy,Math.min(26,n.speed*.86))
 }
 else if(g.mine(a))smashScore(g,o)
}
export function pileup(g,a,b,speed){
 if(speed<8)return
 const direct=g.mine(a)||g.mine(b)
 if(!direct&&!(a.shunted>g.t||b.shunted>g.t))return
 for(const v of [a,b]){
  if(v.who!=='traffic'||v.shunted>g.t)continue
  v.shunted=g.t+1.6
  v.stagger=g.t+Math.min(.85,speed*.04)
  if(!direct&&!v.chainPaid){
   v.chainPaid=true
   g.award(90,'Pileup')
   g.spray(v.x,v.y,'#ffd986',6,.14,false,.6)
  }
 }
}
export function debrisStep(g){
 const r=g.response
 if(r&&!r.cleared&&g.t>=r.time+1.5+r.span/12+8){
  r.cleared=true
  const nearby=o=>(o.x-r.x)**2+(o.y-r.y)**2<16**2
  g.scrap=g.scrap.filter(o=>!nearby(o))
  for(const v of g.cars)if(v.who==='traffic'&&v.hp<=0&&!v.deck&&!v.shot&&!g.mine(v)&&nearby(v))v.remove=true
 }
 while(g.scrap.length&&g.scrap[0].until<=g.t)g.scrap.shift()
 for(let i=g.debrisHits.length-1;i>=0;i--){
  const f=g.debrisHits[i],dt=Math.min(f.until,g.t)-f.t,travel=f.speed*dt
  const b=firstHit(g,f,travel)
  if(!b&&g.t<f.until){
   f.t=g.t
   f.fx.x=f.x+=travel*f.ux;f.fx.y=f.y+=travel*f.uy
   continue
  }
  f.fx.dur=-1
  g.debrisHits.splice(i,1)
  if(!b||!fragile.has(b.type))continue
  g.world.break(b,g.t)
  scatter(g,b,b.x,b.y,f.depth+1,f.mine,f.ux,f.uy,f.speed*.72)
  if(f.mine)g.emit('break')
 }
}
export function shed(g,a,hp){
 if(a.p.kind==='tank')return
 const side=a.dent[0]==='L'?-1:1,end=a.dent[1]==='F'?1:-1
 const c=Math.cos(a.a),s=Math.sin(a.a)
 function eject(key,u,v,z,dims,col){
  a[key]=key==='lostWheel'?a.dent:key==='lostDoor'?side:end
  g.spray(a.x+c*u+s*v,a.y-s*u+c*v,col,1,.55,false,a.z+z)
  const f=g.fx.at(-1)
  f.shape=dims;f.dur=3.2;f.vx=a.vx*.36+c*side*4;f.vy=a.vy*.36-s*side*4;f.vz=4
 }
 if(hp>=68&&a.hp<68)eject('lostBumper',0,end*a.p.l*.5,.44,[a.p.w,.24,.2],'#303847')
 if(hp>=45&&a.hp<45)eject('lostDoor',side*a.p.w*.5,0,1,[.14,1.24,1.48],a.paint)
 if(hp>=18&&a.hp<18)eject('lostWheel',side*a.p.w*.5,end*a.p.l*.32,.5,[.4,.85,.85],'#1c2032')
}
export function damageLabel(a){
 const wheel=a.lostWheel||a.flat
 const tire=wheel?({LF:'Left front',RF:'Right front',LB:'Left rear',RB:'Right rear'})[wheel]+(a.lostWheel?' wheel lost':' flat'):''
 const bias=steeringBias(a)
 const rack=a.rackDamage&&Math.abs(bias)>.005?'Pulls '+(bias<0?'left':'right'):''
 return tire&&rack?tire+' · '+rack:tire||rack
}
export function restore(a){
 a.flat=null;a.rackDamage=0
 if(a.hp>=18)a.lostWheel=null
 if(a.hp>=45)a.lostDoor=0
 if(a.hp>=68){a.lostBumper=0;a.glass=0}
 if(a.hp>=80){a.dent=null;a.crush=null}
}

// ── A VEHICLE ON FIRE ────────────────────────────────────────────────────────────────────────────
// Robert: "if you shoot at a car for long enought then it should explode and cause an explosion."
//
// It did not, and none of the machinery was missing. The fuse worked (game.js blowAt / fuses) and the
// explosion worked (air.js boom). NOTHING LIT THE FUSE. A crash goes through game.js damage(), which
// sets blowAt. A SHOT goes through walker.js shoot(), which took the health off by hand and, at zero,
// sprayed some paint and awarded forty points. Measured in the game before the fix: eight shots took
// a saloon from 100 to 0 in 1.6 seconds, and then it sat there looking exactly as it had at full
// health. The tanker was the only vehicle in the game gunfire could blow up, and only because it has
// a leak path of its own.
//
// So the fuse lives here, in one place, and every path that can wreck a vehicle calls it: the crash,
// the shot, and another explosion going off beside it - which is what makes a chain.
export const FUSE={lit:.95,spread:.55,tanker:.5,chain:.3,chainSpread:.5,caught:1.1,caughtSpread:.9}
// WHAT CATCHES FIRE: anything with wheels or a hull. Not aircraft - city/air.js owns those, and it
// already smokes them, spins them down and blows them where they land; a fuse here would go off in
// mid-air underneath a helicopter that is still flying.
export const flammable=a=>!!a&&!!a.p&&a.p.cls!=='plane'&&a.p.cls!=='heli'&&a.who!=='air'&&a.who!=='ufo'
// How big the fireball is: the SIZE of the thing going up, not the kind of thing it is - a motorbike's
// tank is not a bus's, and neither needs a rule of its own. The tanker keeps the 2.6 it always had.
export function blastSize(a){
 const p=a.p||{}
 return p.tanker?2.6:Math.max(.55,Math.min(1.8,.52+(p.l||4.5)*.095))
}
// LIGHT THE FUSE. It catches first and goes a moment later: instantly would read as the explosion
// being the shot rather than its consequence, which is the same reason the crash path waits.
// Returns true only when this call is what lit it, so a caller can score it once. Every vehicle goes
// up at most once - `boomed` is set here and never cleared.
export function ignite(g,a,fuse){
 if(!flammable(a)||a.boomed||a.blowAt)return false
 a.boomed=true
 a.blowAt=g.t+(fuse??(a.p.tanker?FUSE.tanker:FUSE.lit+Math.random()*FUSE.spread))
 a.alight=g.t
 return true
}
// THE BUILD-UP. game.js fuses() runs this every step.
//
// Before this, a car at 12 health looked exactly like a car at 100: nothing about a vehicle showed
// how close it was to gone. You could not tell you were winning, and - now that they explode - you
// could not tell when to get clear. So the damage shows, in stages, a long way before the bang:
//
//   SMOKES  half gone     a thin pale wisp off the bonnet (pale, so it still reads under the night
//                         grade, which flattens anything dark into the road - see AUDIT.md)
//   FLAMES  two thirds    the smoke goes black and the first flames lick out
//   ALIGHT  seven eighths properly alight: fire you can see from across the street. One more shot.
//   a lit fuse            burning hard, whatever the health - this is the last second
//
// A hull that has already gone up smoulders for SMOULDER seconds and then stops: a city of
// permanently smoking wrecks is noise, not drama.
// CATCH is how much damage a single blast has to do to a vehicle to leave it burning: about an eighth
// of a car. air.js boom() uses it for the chain. The number was picked off the street rather than out
// of the air: city/curb.js parks cars 5.6-7.9 m apart along a kerb, and at 12 a car going up reaches
// 6.8 m - so the pairs genuinely parked close go one after the other and the roomier ones do not.
export const SMOKES=58,FLAMES=34,ALIGHT=16,SMOULDER=14,BURN_SEE=118,CATCH=12
export function burning(g,h){
 for(const a of g.cars){
  if(!flammable(a))continue
  const lit=a.blowAt>0
  const after=a.blewAt?g.t-a.blewAt:-1
  const cooling=after>=0&&after<SMOULDER
  // a wreck that never caught (drowned, burnt out on lava) is not on fire, and must not smoke for ever
  if(!lit&&!cooling&&!(a.hp>0&&a.hp<=SMOKES))continue
  const b=g.nearest(a)
  if(b&&(b.x-a.x)**2+(b.y-a.y)**2>BURN_SEE*BURN_SEE)continue   // the particle pool is shared: spend it on what is on screen
  const s=Math.sin(a.a||0),c=Math.cos(a.a||0),f=(a.p.l||4.4)*.33
  const bx=a.x+s*f,by=a.y+c*f,bz=(a.z||0)+.78                   // off the bonnet, not out of the road
  // SIZE, carefully. third.js grows a smoke particle to `size*(1+age*2.25)` over its life, so whatever
  // is written here is a QUARTER of the cube that ends up on screen - which is how the dust plume came
  // to draw a seven-metre box in front of the car (AUDIT.md). A tenth of a metre here is most of half
  // a metre there; .67 ends up about 2.1 m, which is a plume over a car rather than a wall beside it.
  if(cooling){
   const k=1-after/SMOULDER
   if(Math.random()<h*8*k)g.spray(a.x,a.y,'#4b4752',1,.45+k*.45,true,(a.z||0)+.55)
   if(k>.55&&Math.random()<h*6)g.spray(bx,by,'#ff8a2a',1,.2,false,bz-.2)
   continue
  }
  const k=lit?1:1-Math.max(0,a.hp)/SMOKES                       // 0 at the first wisp, 1 when it is gone
  if(Math.random()<h*(5+k*17))
   g.spray(bx,by,k<.42?'#dae2e9':k<.72?'#8d8a97':'#3c3944',1,.22+k*.45,true,bz)
  if((lit||a.hp<FLAMES)&&Math.random()<h*(lit?34:a.hp<ALIGHT?22:9))
   g.spray(bx,by,Math.random()<.5?'#ff9a3a':'#ffd24a',1,.22+(lit?.2:0),false,bz+.1)
  if((lit||a.hp<ALIGHT)&&Math.random()<h*(lit?17:6))
   g.spray(bx+(Math.random()-.5)*(a.p.w||2)*.7,by+(Math.random()-.5)*.9,'#fff0b0',1,.3,false,bz+.34)
 }
}
