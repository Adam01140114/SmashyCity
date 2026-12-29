import {remains} from './aftermath.js'
import {steeringBias} from './physics.js'
import {mix} from './region.js'
import {shrubPalette} from './models-planting.js'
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
 // A PLANT COMES APART INTO ITS OWN FOLIAGE, wherever it stands. This is at the top of wreck()
 // rather than down in the branch that handles bushes because every kind of plant takes a different
 // way out of this function - a hedge is not `fragile`, so it returns three lines below - and the
 // rule is the same for all of them. The road divider you can drive through (happenings.js
 // brushThrough) calls exactly this, which is the point: one burst, one look, two ways to earn it.
 if(leafy.has(o.type))leafBurst(g,o,a.vx,a.vy,Math.hypot(a.vx,a.vy))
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
// ---------------------------------------------------------------------------------------------
// DRIVING THROUGH A BUSH, AND THE BUSH GOING EVERYWHERE
//
// Robert: "the green nature road dividers should be bushes that you can drive through and it would
// have a cool visual effect as you drive through it showing that the bush went everywhere after
// being collided".
//
// WHY THE BUSH IS STILL STANDING AFTERWARDS, which is the one decision here worth arguing about.
// A bush is BAKED INTO ITS CHUNK'S MESH (AUDIT.md, "What a chunk mesh can and cannot do"): what a
// static thing looks like may depend on WHERE it is, never on WHEN, because the mesh is built once
// and kept. So a bush in that mesh cannot be flattened and cannot regrow. The alternative is to draw
// the divider's plants per frame instead of baking them, and the reason that is not what happened is
// a number: on seed 413 there are 45 divider bushes within the 125 m the street painter reaches, 81
// at the worst spot, and the shrub was 13 boxes then - 585 boxes a frame typically, over a thousand
// at worst, out of the 4,100 the whole of street life is allowed, paid every frame forever so that
// the one you actually hit can lie down. The shrub is 17 boxes now (it was redrawn so it stops
// reading as a stack of banknotes), which only makes that arithmetic worse: 765 typically and 1,377
// at the worst spot. The decision stands, and the burst below is what has to carry the look.
//
// So the burst is purely ADDITIVE. The bush shrugs the hit off and keeps standing, and a bush's
// worth of it goes flying - which has a second virtue that matters more than a flattened bush:
// it is REPEATABLE. Come back down the same divider and you can do it again, which is the whole
// point of something a player aims at.
//
// WHAT IT MUST NOT LOOK LIKE is the dust plume, which was once a seven-metre cube of one colour in
// front of the car. So: no particle is bigger than a hand's breadth except three clumps of bush, and
// the colours are not a colour of mine at all - leafBurst asks the shrub model for the palette THAT
// BUSH is drawn in (models-planting.js shrubPalette), so the leaves in the air are the greens, the
// bloom and the twig brown of the thing they came off.
//
// WHAT IT MUST NOT FEEL LIKE is a collision, and that is settled in city/curb.js, not here: a
// divider bed does not block, so no code path in game.js ever resolves a contact against it. There
// is no speed loss, no push-out, no yaw, no camera shake, because there is no collision at all.
//
// NOTHING IS STEPPED. Each piece is a closed form of its own age, so this costs nothing per frame
// beyond the boxes, nothing can drift, and it does not matter that the painter runs once per chunk.
// HOW BIG THE BURST IS, AND WHY IT GREW. Robert: "my car can be seen phasing through a bush ... have
// them kinda explode on impact and send leaves everywhere so that way it looks like my car is plowing
// through them instead of glitching through them."
//
// The clipping cannot be removed - the bush is in the chunk mesh and stays standing, see above - so
// the burst has to be what the eye lands on instead, and at 30 pieces it was not. It is 46 now, and
// city/happenings.js fires it a tenth of a second BEFORE the nose arrives rather than once the car is
// already inside the bush, so the leaves are rising through the windscreen during the pass instead of
// appearing behind the back bumper after it.
//
// THE BUDGET. These are boxes the street painter draws every frame it draws them, out of the 4,100
// the whole of street life is allowed (city/streets.js: `if(d<125&&this.count<4100)eventArt(...)`).
// Worst case is BURSTS x PIECES = 10 x 46 = 460 boxes, 11% of the budget, and only for the 2.4 s a
// burst lives; it was 9 x 30 = 270. The STANDING bushes are not in this budget at all - they are
// baked into their chunk's mesh and cost nothing per frame, which is the whole reason they cannot
// lie down.
const leafy=new Set(['shrub','hedgewreck','tumbleweed'])
export const LEAF_BURSTS=10       // at most this many bushes in the air at once: 10 x 46 = 460 boxes
export const LEAF_PIECES=46       // what one bush comes apart into
export const LEAF_LIFE=2.4        // seconds from the hit to the last piece gone
export const LEAF_G=17            // gravity on a piece: heavier than real, so leaves fall rather than float
const LEAF_FADE=.42               // the last of its life, spent shrinking to nothing where it lies
// How long before the same bush can be burst again. Short enough that a second pass down the divider
// is a second burst, long enough that one car's nose and tail are one event rather than two.
export const LEAF_AGAIN=.55
// What is left on a bush that has already been flattened: a bit over a third of a burst. Not zero -
// a divider you have been down once is still worth going down again - and visibly less, because the
// first pass took most of it.
export const LEAF_AGAIN_SCALE=.42
// the drag on a piece, by what it is: a leaf stops in a metre, a branch carries, a clump of bush flies
const DRAG={leaf:2.9,twig:1.9,clump:1.2,bloom:3.2}
// Everything about the SHAPE of a burst is hashed off the bush's own position, so one bush always
// comes apart into the same leaves - a before/after on it is honest, and two bushes on one divider
// come apart differently. Only the THROW comes from the car, which is what varies in play.
export function leafBurst(g,o,vx,vy,speed){
 const list=g.leaves??=[]
 while(list.length&&g.t-list[0].t0>LEAF_LIFE)list.shift()
 if(list.length>=LEAF_BURSTS)list.shift()
 const pal=shrubPalette(o.x,o.y),w=o.w||1.3,l=o.l||1.1,h=o.h||1.1
 const v=Math.hypot(vx,vy)||1
 const ux=vx/v,uy=vy/v
 // HOW HARD IT IS THROWN, from how fast you came. The ceiling used to be 13 m/s, which is half the
 // speed of a car at full tilt - so everything the bush threw fell behind the back bumper and the
 // pass itself was never covered. 20 m/s is still slower than the car (leaves do not keep up with a
 // car; they should not) but it is close enough that the first half-second of the throw travels WITH
 // the windscreen rather than away from it.
 const drive=Math.min(20,2.4+speed*.72)
 // A BUSH'S WORTH OF LEAVES COMES OFF A BUSH. The same burst off the half-metre bed of flowers
 // between the bushes would be more foliage than the bed contains, so the count comes down with the
 // volume - never below ten, which is the fewest that still reads as bursting rather than as losing
 // a few leaves.
 const scale=Math.min(1,(w*l*h)/1.573)
 // AND A BUSH THAT IS ALREADY A PILE HAS LESS LEFT TO THROW. Hitting one again still does
 // something - the divider stays worth driving down, which is the whole reason the burst is
 // repeatable - but the second pass is visibly the smaller one, because the first took the bush.
 const again=o.squash?LEAF_AGAIN_SCALE:1
 const count=Math.max(10,Math.round(LEAF_PIECES*(.35+.65*scale)*again))
 const sz=.62+.38*scale                          // and the pieces themselves come down with it
 const pieces=[]
 for(let k=0;k<count;k++){
  const n=mix(pal.n^0x1eaf,k,k*7+1)
  // the mix of a burst, as fractions rather than counts, so a smaller plant still throws some of
  // each: twenty-eight leaves, nine twigs, six clumps of bush and three flower heads out of forty-six
  const f=k/count
  const kind=f<.6?'leaf':f<.8?'twig':f<.933?'clump':'bloom'
  // A THIRD OF THE BURST GOES UP AND FORWARD INTO WHERE THE CAR IS ABOUT TO BE, and the rest goes
  // out of the bush the way it always did. That split is what fills a windscreen: a burst thrown
  // evenly in every direction is a ring the car drives through the middle of, and the middle is the
  // one place it leaves empty. These are the pieces that are still in front of your eyes at the
  // moment the standing bush is scraping down the bonnet, which is the frame Robert was looking at.
  const ahead=(n>>>29)%3===0
  const ang=((n>>>3)%628)/100, co=Math.cos(ang), si=Math.sin(ang)
  const reach=.3+((n>>>13)%7)/9                  // how far out of the bush this piece started
  let pw,pl,ph,col
  // THE SIZES ARE WHAT THE FIRST VERSION GOT WRONG, in the direction nobody expects. Leaves of 13 to
  // 26 cm are the right size for leaves and they photographed as CONFETTI: at the distance a divider
  // is seen from, past a car that is 2.1 m wide, a hand-sized fleck is three pixels. A quarter of a
  // bush is 0.46 m, and a bush coming apart into quarters is what "the bush went everywhere" looks
  // like from a car. The ceiling on this is tools/bushburst.mjs: nothing here may be a slab or have
  // any bulk to it, because that is the road the dust plume went down.
  if(kind==='leaf'){const s=.17+((n>>>5)%9)*.019;pw=s;pl=s*.82;ph=.05;col=pal.greens[k&3]}
  else if(kind==='twig'){const s=.34+((n>>>5)%7)*.05;pw=s;pl=.06;ph=.055;col=pal.twig}
  else if(kind==='clump'){const s=.3+((n>>>5)%5)*.04;pw=s;pl=s*.9;ph=s*.8;col=pal.greens[(n>>>9)%4]}
  else{pw=pl=ph=.17;col=pal.bloom}
  pieces.push({
   ox:co*w*.36*reach, oy:si*l*.36*reach, oz:h*(.2+((n>>>17)%8)/10),
   vx:ux*drive*((ahead?1:.55)+((n>>>19)%9)/11)+co*(1.2+((n>>>21)%7)*.45)*(ahead?.35:1),
   vy:uy*drive*((ahead?1:.55)+((n>>>19)%9)/11)+si*(1.2+((n>>>21)%7)*.45)*(ahead?.35:1),
   vz:(kind==='clump'?2.4:4)+((n>>>25)%9)*.5+(ahead?1.8:0),
   dg:DRAG[kind], w:pw*sz, l:pl*sz, h:ph*sz, col,
   sp:(n&1?1:-1)*(3+((n>>>11)%9)*.9),            // how fast it tumbles, and which way
   ph:((n>>>7)%628)/100,                         // and where in the tumble it started
   fl:kind==='leaf'||kind==='bloom'               // a flake flips over; a twig and a clump just turn
  })
 }
 // `own` is which chunk draws it, and it is the item's owner rather than the square the burst's
 // coordinates fall in. THE TWO ARE NOT THE SAME THING: where the street lattice bends a road
 // (city/alignment.js project) a divider bed sits up to a couple of metres OUTSIDE its own chunk's
 // nominal 48 m square, and on the first version of this, every burst on every aligned chunk - which
 // is most of the city - was drawn by nobody at all. The item knows who owns it; ask it.
 list.push({x:o.x,y:o.y,z:g.world.base(o),t0:g.t,own:o.owner??null,pieces})
}
// WHERE ONE PIECE IS, AND WHAT SHAPE IT IS IN, at age u. Called by the painter (happenings.js) and by
// tools/bushburst.mjs, so the check measures the same flight the game draws rather than its own idea
// of one. Returns null once the piece is gone.
// Horizontal: exponential drag, so it goes out hard and settles rather than sliding for ever.
// Vertical: ballistic to the ground, then two quick hops that die away - it lands, it does not float.
export function leafAt(b,p,u){
 if(u<0||u>LEAF_LIFE)return null
 const s=(1-Math.exp(-p.dg*u))/p.dg
 const x=b.x+p.ox+p.vx*s, y=b.y+p.oy+p.vy*s
 const rest=b.z+p.h*.3                            // lying on the ground, not sunk into it
 const top=p.oz+p.vz*u-.5*LEAF_G*u*u              // height above rest while it is still in the air
 const land=(p.vz+Math.sqrt(p.vz*p.vz+2*LEAF_G*p.oz))/LEAF_G
 let z=rest,air=1
 if(u<land)z=rest+top
 else{
  const d=u-land, hit=p.vz-LEAF_G*land             // how fast it was coming down (negative)
  z=rest+Math.abs(Math.sin(d*9))*Math.abs(hit)*.085*Math.exp(-d*4.4)
  air=Math.max(0,1-d*2.6)                          // the tumble stops: a leaf on the ground lies flat
 }
 // the last of its life it shrinks away where it lies, so nothing ever pops out of existence
 const fade=u>LEAF_LIFE-LEAF_FADE?Math.max(0,(LEAF_LIFE-u)/LEAF_FADE):1
 const turn=p.ph+p.sp*Math.min(u,land+.4)
 // The tumble, cubey: a flake rotating about a horizontal axis is thin side-on and tall edge-on, so
 // its silhouette changes without needing a rotation the painter does not have (it yaws only).
 const flip=p.fl?Math.abs(Math.sin(turn))*air:0
 const sw=p.w*(1-.62*flip)*fade, sl=p.l*fade, sh=(p.h+(p.fl?p.w*.66*flip:0))*fade
 return {x,y,z,w:Math.max(.02,sw),l:Math.max(.02,sl),h:Math.max(.02,sh),yaw:turn*.7,col:p.col}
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
 // the bushes that have been driven through (leafBurst): nothing to step, only to let go of
 while(g.leaves?.length&&g.t-g.leaves[0].t0>LEAF_LIFE)g.leaves.shift()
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
