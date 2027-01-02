import {atLip} from './hills.js'
import {startSpot,LANE} from './start.js'
import {contactWeather,runoff} from './runoff.js'
import {roaming} from './legends.js'
import {claimed} from './chop.js'
import {ringStep} from './phone.js'
import {rollOver} from './aftermath.js'
import {openAt,closedText} from './shops.js'
import {sideways,policeGearbox,captureDelta} from './pursuit.js'
import {newHunt,updateHunt,CHOPPER_SPEED} from './escape.js'
import {closePass} from './motorists.js'
import {sceneCollision} from './happenings.js'
import {respond,ambulanceSolid} from './rhythm.js'
import {pileup,initDamage,smashScore,wreck,debrisStep,shed,restore,ignite,burning,blastSize} from './destruction.js'
import {initLife,lifeStep} from './living.js'
import {gearbox,ride,wheelSpray,impact,FX_POOL,FX_TICK} from './dynamics.js'
import {launch,flight,explore} from './discovery.js'
import {stuntArm,stuntTick} from './stuntcam.js'
import {tourStep} from './tours.js'
import {stretch} from './breakwater.js'
import {record,life} from './rubber.js'
import {streetStep} from './streets.js'
import {step,move,heli,plane,resolve,impulse,car,rng,units,clamp,smooth,distance,PROP_VEHICLES,rampRide,rampOff,axlePoseTo,POSE,slopePush,crestLift} from './physics.js'
import {World,B} from './world.js'
import {Traffic,levels,pace,costs,budget,caps,gate,roadblock,STARS} from './traffic.js'
import {walker,step as walk,carNear,perks,SPRINT} from './walker.js'
import {air,boom,flewInto,crashInto} from './air.js'
import {sea} from './sea.js'
import {chaos,flying,mainGun,GUNS} from './chaos.js'
import {deckFloor,deckAt} from './roads.js'
import {doorNear,exitNear,towerNear,floorsOf,build as buildInside} from './inside.js'
import {liftUse} from './interiors.js'
import {footStep} from './foot.js'
import {ground as groundAt,slope as slopeAt} from './terrain.js'
// THE GROUND UNDER A BODY, WITHOUT ASKING FOR A POINT WE HAVE ALREADY BEEN TOLD.
//
// `ground()` is the single most expensive thing the simulation does. Counted in a running game at a
// phone viewport under a 6x CPU throttle (tools/simcost.mjs, tools/phonecost.mjs), one player parked
// in Old town with 48 cars about: 358 calls to `ground()` EVERY STEP, 43,000 a second, and 84% of
// every call to `logical()` - the most expensive function in the game - comes down this pipe. Six of
// those calls belong to each car: one here, one at the top of `terrain()`, and four under the wheels
// in `axlePose`.
//
// THE FIRST OF THE SIX IS A QUESTION ALREADY ANSWERED. `terrain()` ends every step by writing down
// the ground it read and the point it read it at (`gh`, `gx`, `gy`), and after that almost nothing
// moves a body again: only a collision, a shunt or the sandstorm's wind, which between them touch a
// handful of bodies a step. Measured over 720 real steps and 33,555 body-steps in that same game,
// 86.9% of bodies arrived at the top of the next step at EXACTLY the position their last reading was
// taken at - so 86.9% of the time this asked the height field for a number it was already holding.
//
// IT IS NOT AN APPROXIMATION, by the same argument `alignment.js logical()` makes about its memo:
// `ground` is a pure function of (seed, x, y) - that is precisely what tools/determinism.mjs asserts,
// 3,675 points asked twice - so when the seed and both coordinates compare EQUAL the remembered
// answer is the answer, bit for bit. Anything else falls through to the real call exactly as before.
// The seed is in the test rather than assumed, because `reset()` can build a different world under
// bodies that outlive it; a teleport clears `gx`, which also falls through (terrain()'s `fresh`).
const groundUnder=(seed,a)=>a.gx===a.x&&a.gy===a.y&&a.gs===seed?a.gh:groundAt(seed,a.x,a.y)
// How often the phone's "who would ring you right now" state machine is re-asked, in seconds of game
// time. Eight times a second: far finer than anything a player can tell a ring apart by, and fifteen
// times cheaper than asking it on every one of the 120 simulation steps a second.
const RING_POLL=1/8
const materials={wood:[.18,14,'#cb844f'],plastic:[.045,4,'#ff7825'],metal:[.65,58,'#8197ae'],glass:[.17,8,'#acf7ff'],leaves:[.067,6,'#78b743'],stone:[Infinity,Infinity,'#ddd4bc'],drystone:[.5,22,'#b9b3a2']}
export class Getaway{
 constructor(emit=()=>{},opts={}){this.emit=emit;this.reset(opts)}
 // crew: who plays, [{ch: their fighter (characters.js), model: their car}] - one for solo, two for co-op
 reset({mode='Classic',model='sport',seed=413,density=1,crew=[{ch:0}],start=null}={}){
  Object.assign(this,{seed,mode,model,density,t:0,s:0,peak:0,score:0,coins:0,smashed:0,jumps:0,near:0,level:mode==='Cruise'?0:1,
   heat:0,pressure:0,capture:0,shake:0,freeze:false,spawn:4,event:8,round:0,barrier:null,chopper:null,breath:0,used:0,end:'',lastLevel:0,
   response:null,chatterAt:0,sirenAt:0,hour:13,chain:0,combo:1,gear:1,rpm:2400,shift:0,fx:[],loose:[],tracks:[],hits:new Map,contacts:0,interval:0,transitions:[],region:'Bluewater Bay'})
  this.legend=null;this.legendAt=0;this.reputation=null
  this.phone=null
  this.hunt=newHunt();this.tour=null;this.cards=new Set()
  this.hour=16;initLife(this);initDamage(this)
  this.nextScene=0;this.skyAlert=0;this.midnight=null;this.night=0;this.race={done:true,index:0}
  this.skyRun={index:0,best:0,until:0,dir:0,driver:null}
  this.found=new Set()
  this.skills=new Map()
  this.nextBreak=26
  // the stunt cinematic (city/stuntcam.js): never carried over from the last run
  this.stunt=null;this.stuntOver=null;this.stuntOK=false
  this.world=new World(seed);this.cars=[];this.players=[];this.crew=crew;this.spawned=new Set;this.vid=0;this.gen=-1
  // Where the run begins - a different road in a different place for every seed (city/start.js).
  // It used to be the same hard-coded spot every time, which is why the world looked identical run
  // after run even though the seed was always fresh.
  // `start` may be given outright, which is for the checks that are about something else entirely -
  // a race line, a crowd on a pavement, a parked car - and want the same neighbourhood every run
  // rather than a different one each seed. Nothing in the game passes it.
  this.start=start||startSpot(this.world,seed)
  if(start)this.world.stream(this.start.x,this.start.y)
  crew.forEach((c,i)=>{
   // player 1 in the right-hand lane, player 2 in the car beside them
   const a=car(1000+i,'player',c.model||model,this.start.x+(i?-LANE:LANE),this.start.y,0,11,i?'#31a5ee':undefined)
   this.cars.push(a)
   this.players.push({idx:i,ch:c.ch||0,pal:c.pal??i,car:a,walker:null,out:'',lives:perks(c.ch||0).lives,capture:0,cmd:{},act:false})
  })
  this.traffic=new Traffic(this);this.random=rng(seed+259);this.decoration=rng(seed+411)
 }
 // the crew's bodies: a car, or a fighter on foot
 get p(){const q=this.players.find(q=>!q.out)||this.players[0];return q.car||q.walker}
 // (who the police and traffic care about: not anyone lying downed, waiting for their friend)
 get bodies(){const out=[];for(const q of this.players)if(!q.out&&!q.down)out.push(q.car||q.walker);return out}
 nearest(o){
  let b=null,bd=Infinity
  for(const q of this.players)if(!q.down&&!q.out){
   const x=q.car||q.walker,d=(x.x-o.x)**2+(x.y-o.y)**2
   if(d<bd){bd=d;b=x}
  }
  return b||this.p
 }
 mine(a){return a.who==='player'&&!a.parked}
 // the vehicles waiting round the world (world.js 'vehicle' spots: boats, helicopters, planes, motorcycles)
 parkTick(){
  // Check again as the car moves even inside a loaded chunk. Distant parked
  // vehicles need no simulation until they enter the visible approach.
  const w=this.world
  if(this.gen===w.generated&&this.t<this.nextPark)return
  this.gen=w.generated;this.nextPark=this.t+.5
  for(const b of w.chunks.values())for(const o of b.items){
   // A 'vehicle' spot is an invisible marker that says "a vehicle waits here". A PROP_VEHICLE (physics.js) is
   // scenery that IS a vehicle - the tanks at the army base - and it gets the same treatment, except that the
   // prop has to give up its place to the real thing, or the base would hold two tanks in one spot.
   const prop=PROP_VEHICLES[o.type]
   if(o.type!=='vehicle'&&!prop)continue
   // Its car was taken away again for being far off (traffic.js forgets the spot when it culls one), so the
   // scenery comes back and stands there until somebody is near enough for the real thing again. Without this
   // the army base would be short a tank from the first time you drove past it.
   if(prop&&o.gone&&!this.spawned.has(o.id)&&!this.cars.some(c=>c.home===o.id)){w.update(o,{gone:false});w.place(o)}
   if(o.gone||this.spawned.has(o.id))continue
   if(distance(o,this.nearest(o))>211)continue
   this.spawned.add(o.id)
   // (a prop drawn broadside - the tank model lies along x - starts pointing the way it was drawn)
   const dir=(o.dir||0)+(prop&&!o.dir&&o.w>o.l?Math.PI/2:0)
   const a=car(5000+(++this.vid),'parked',o.model||prop,o.x,o.y,dir,0)
   a.z=o.z||0     // (a helicopter on a skyscraper's roof: up there - inside.js roofOf)
   if(o.find){a.find=true;a.hp=56;a.paint='#945a3e';a.glass=.48;a.dent='LF'}
   if(units.includes(a.model))a.cop=true     // (a police car parked at the station: still a police car)
   Object.assign(a,{parked:true,home:o.id,ctrl:{turn:0,gas:0,brake:1,lock:true}});this.cars.push(a)
   if(prop){a.prop=o.id;w.place(o,true);w.update(o,{gone:true})}
  }
 }
 // Mark where the crew has been, for the map. A set of chunk keys, nothing more - it is read by the
 // map to decide what it may draw, and by nothing else.
 //
 // The ring is 2 chunks (about 96 m) rather than 1: you see further than the square you are standing
 // on, and a map drawn from single squares would be a thread through the world rather than a region
 // you have explored.
 discover(bodies){
  const seen=this.seen||(this.seen=new Set())
  for(const b of bodies){
   if(!b)continue
   const i0=Math.floor(b.x/B),j0=Math.floor(b.y/B)
   for(let i=i0-2;i<=i0+2;i++)for(let j=j0-2;j<=j0+2;j++){
    const k=i+','+j
    if(!seen.has(k)){seen.add(k);this.seenAt=(this.seenAt||0)+1}
   }
  }
 }
 // E: out of the car (at any speed on the ground - you tumble out and it rolls on), or into the nearest one
 act(q){
  if(q.down)return
  if(q.car)this.eject(q,false)     // (at any speed, even in the air: you dive, or jump and fall - see eject)
  else if(q.walker){
   const w=q.walker,a=carNear(this,w)
   if(a)this.board(q,a)
   else if(exitNear(this,w))this.leave(q)
   else if(towerNear(this,w))this.climb(q,...towerNear(this,w))
   else{const o=doorNear(this,w);if(o)this.enter(q,o)}
  }
 }
 // in through a building's door (inside.js: its inside is built the first time): you're just inside the door,
 // facing in; out again where you went in
 enter(q,o){
  if(!openAt(o,this.hour)){this.emit('dispatch',{text:closedText(o)});return}
  // (a skyscraper's roof door: down into its top floor, by the stairs)
  if(o.type==='roofdoor'){const t=this.world.at(o.x,o.y)?.items.find(k=>k.id===o.tower);if(t){const r=buildInside(this.world,t,floorsOf(t));if(r)this.place(q.walker,r,r.up);this.emit('door',{q,inside:r})}return}
  const w=q.walker,r=buildInside(this.world,o);if(!r)return
  w.door={x:w.x,y:w.y};w.inside=r
  Object.assign(w,{x:r.entry.x,y:r.entry.y,vx:0,vy:0,vz:0,a:0,gx:undefined,deck:null})
  w.z=w.floor=r.FA-groundAt(this.world.seed,w.x,w.y)
  this.emit('door',{q,inside:r})
 }
 // you, somewhere in an inside (at a point of it)
 place(w,r,p){
  w.inside=r;Object.assign(w,{x:p.x+(p===r.up?-1.2:p===r.down?1.2:0),y:p.y-1.2,vx:0,vy:0,vz:0,gx:undefined,deck:null})
  w.G=groundAt(this.world.seed,w.x,w.y);w.z=w.floor=r.FA-w.G
 }
 // in a skyscraper (inside.js): the lift - a cab you ride, which is interiors.js's business now (it
 // closes its doors, travels and carries you) - and from the top floor, the stairs on up onto the roof
 climb(q,how,r){
  const w=q.walker,{o,level,top}=r.tower
  if(how==='lift'){liftUse(this,q,r);return}
  else if(how==='down'){const r2=buildInside(this.world,o,level-1);if(r2)this.place(w,r2,r2.up)}
  else if(level<top){const r2=buildInside(this.world,o,level+1);if(r2)this.place(w,r2,r2.down)}
  else{
   // out onto the roof, by the stair hut's door
   const hut=this.world.at(o.x,o.y)?.items.find(k=>k.type==='roofdoor'&&k.tower===o.id);if(!hut)return
   const x=hut.x,y=hut.y-hut.l/2-1.3,G=groundAt(this.world.seed,x,y)
   w.inside=null;w.door=null;Object.assign(w,{x,y,vx:0,vy:0,vz:0,gx:undefined,deck:null,a:Math.PI})
   w.z=w.floor=hut.g+o.h+.1-G;w.G=G
  }
  this.emit('door',{q,inside:w.inside})
 }
 leave(q){
  const w=q.walker,r=w.inside;if(!r)return
  const p=w.door||{x:r.o.x,y:r.o.y-r.o.l/2-1.5}
  w.inside=null;w.door=null
  Object.assign(w,{x:p.x,y:p.y,z:0,vx:0,vy:0,vz:0,floor:0,deck:null,gx:undefined,a:Math.atan2(p.x-r.o.x,p.y-r.o.y)})
  this.emit('door',{q,inside:null})
 }
 eject(q,wreck){
  q.car.roll=0;q.car.spring=0;q.car.springV=0
  const a=q.car,s=Math.sin(a.a),c=Math.cos(a.a),side=a.p.w/2+.95
  const w=walker(2000+q.idx,a.x-c*side,a.y+s*side,a.a,q.ch,q.pal),fl=a.floor||0;w.z=fl
  // (your sprint left from last time on foot, filled up some while you drove: getting in and out doesn't refill it)
  const br=q.breath;if(br){w.stam=Math.min(SPRINT,br.stam+(this.t-br.t)*.5);w.tired=br.tired&&w.stam<SPRINT/4}
  // Boarding protects the driver, but neither hopping out nor wrecking heals them.
  w.hp=br?.hp??w.maxHp
  if(wreck){w.hp=Math.min(w.hp,Math.round(w.maxHp*.65));w.vx=a.vx*.45;w.vy=a.vy*.45;w.z=fl+.05;w.vz=4.2;w.down=.8}
  else if(a.z-fl>=.3){
   // a jump from the air (a helicopter, a plane, a car off a ramp): you fall from where it was, with some of its
   // speed; the landing hurts by how far you fell (walker.js; water breaks your fall). It flies on without you.
   w.z=a.z;w.vx=a.vx*.6;w.vy=a.vy*.6;w.vz=Math.max(1.5,(a.vz||0)*.5)
   if(a.p.cls==='car'||a.p.cls==='bike'){a.coast=2.5;a.coastTurn=a.coastGas=0}
   // out of a plane or a helicopter high enough up: your parachute opens (city/walker.js) - you float down
   if((a.p.cls==='plane'||a.p.cls==='heli')&&a.z>=5){w.chute=true;w.vz=Math.min(w.vz,0)}
  }
  else if(a.v>9.5){
   // a dive out at speed: you go tumbling with some of its speed (and some scrapes); it rolls on without you
   w.vx=a.vx*.5;w.vy=a.vy*.5;w.z=fl+.05;w.vz=2.5+a.v*.05;w.down=.5+Math.min(.9,a.v*.025);w.inv=1.5
   w.hp=Math.max(1,w.hp-Math.max(0,(a.v-12)*1.2));a.coast=2.5;a.coastTurn=a.coastGas=0
  }
  a.who='parked';a.parked=true;a.ctrl={turn:0,gas:0,brake:1,lock:true};a.rider=null
  q.car=null;q.walker=w;q.capture=0
  this.emit(wreck?'bail':'exit',{q})
 }
 unpark(o){
  const a=car(5000+(++this.vid),'parked',o.model,o.x,o.y,o.dir,0,o.paint)
  a.parked=true;a.ctrl={turn:0,gas:0,brake:1,lock:true}
  this.world.break(o);this.cars.push(a)
  return a
 }
 board(q,a){
  if(a.source?.type==='curbCar')a=this.unpark(a.source)
  claimed(this,a)
  const was=a.who
  if(was==='traffic'){this.award(60,'Carjacked');if(this.level)this.heat+=2}
  else if(was==='police'){this.award(250,'Stole a cop car');if(this.level)this.heat+=8}
  Object.assign(a,{who:'player',parked:false,goal:null,reverse:0,stuck:0,ctrl:{turn:0,gas:0,brake:0}})
  if(q.walker)q.breath={hp:q.walker.hp,stam:q.walker.stam,tired:q.walker.tired,t:this.t}
  a.passUntil=0;q.boarded=this.t;q.car=a;q.walker=null;q.capture=0;a.rider={ch:q.ch,pal:q.pal}
  this.emit('enter',{q,was,cls:a.p.cls})
 }
 lose(q,why){
  if(why==='Busted'&&q.lives>0){q.lives--;q.capture=0;this.award(100,'Broke free');for(const a of this.traffic.cops)if(distance(a,this.nearest(a))<9)a.reverse=1.2;return}
  // with a friend still up: downed, not out - they have 45 s to reach you and pick you up (hold still beside you)
  if(this.players.some(o=>o!==q&&!o.out&&!o.down)){
   if(q.car)this.eject(q,true)
   const w=q.walker;Object.assign(w,{downed:true,down:99,inv:99,vx:w.vx*.3,vy:w.vy*.3,wet:0})
   q.down={why,left:45,rev:0};q.capture=0;this.emit('down',{q,why});return
  }
  // Whatever took you out, you are not driving any more. A player's car keeps the controls it was handed on the
  // last step it was theirs (the loop below skips an out player before it hands them over), so without this the
  // throttle stays where your thumb left it and the car drives itself off under the ending's camera - which is
  // most obvious in an arrest, where the car is meant to be standing still with the cruisers around it.
  if(q.car)q.car.ctrl={turn:0,gas:0,brake:1,lock:true}
  if(q.walker){q.walker.vx*=.2;q.walker.vy*=.2}
  q.out=why;q.down=null;this.emit('out',{q,why})
 }
 // a friend beside a downed player (on foot, or stopped in a car right by them) picks them up
 revive(h){
  for(const q of this.players){
   if(!q.down)continue
   const w=q.walker
   const helper=this.players.find(o=>o!==q&&!o.out&&!o.down&&(o.walker?distance(o.walker,w)<3.4:o.car&&o.car.v<3&&distance(o.car,w)<4.8))
   q.down.rev=helper?q.down.rev+h:Math.max(0,q.down.rev-h*2);q.down.helper=helper?helper.idx:-1
   q.down.left-=h
   if(q.down.rev>=2.5){
    Object.assign(w,{downed:false,down:0,inv:2.5,hp:Math.round(w.maxHp*.5)});q.down=null
    this.award(300,'Revived!');this.emit('revive',{q,by:helper});this.healed(w,q)
   }else if(q.down.left<=0){const why=q.down.why;q.down=null;q.out=why;this.emit('out',{q,why})}
  }
  // (player 2 the computer - main.js cpu: once you're out, that's the end of it, whatever it's doing)
  if(this.cpu&&this.players[0]?.out&&this.players[1]&&!this.players[1].out){this.players[1].out=this.players[0].out;this.players[1].down=null}
  // everyone still in it down at once: that's the end of it
  if(this.players.some(q=>q.down)&&!this.players.some(q=>!q.out&&!q.down))for(const q of this.players)if(q.down){q.out=q.down.why;q.down=null}
 }
 // healed (a repair kit, a friend picking you up): a quick green glow on you (b.healed, scene.js) and your view's
 // edges flash green (main.js)
 healed(b,q){b.healed=1;this.spray(b.x,b.y,'#6dff95',10,.16);this.emit('heal',{q:q||this.players.find(o=>o.car===b||o.walker===b)})}
 // the terrain (terrain.js): z is the height above the ground under you. On the ground, gravity along the slope (you
 // gather speed downhill, lose it uphill, drift down a side slope); over a crest too fast for gravity to keep you
 // on it, you leave the ground - a jump - with the vertical speed you had; in the air, the ground passing under you
 // changes z. (Walkers: just the last.) tpitch/troll: how it sits on the slope, for drawing (third.js).
 terrain(a,h,walker=false){
  // (moved there in one go - a test, a respawn, a door - not driven: no slope speed to carry, no launch. Whoever moves
  //  a body that way clears its gx; a steep drop under a deck or off a cliff is real, and followed)
  const sd=this.world.seed,G=groundUnder(sd,a),fresh=a.gx===undefined,dG=fresh?0:G-(a.gh??G),jump=fresh?0:Math.hypot(a.x-a.gx,a.y-a.gy);a.gh=G;a.gx=a.x;a.gy=a.y;a.gs=sd
  if(fresh||jump>Math.max(3,Math.hypot(a.vx||0,a.vy||0)*h*2.5)){a.gv=0;return}
  // (a floor and a bridge deck are flat BY DECISION - GEOGRAPHY.md - so neither gives the suspension
  //  anything to breathe on, and the terrain's last reading must not go on doing it from under them)
  if(a.inside){a.z-=dG;a.gv=0;a.tpitch=a.troll=0;a.axleLift=0;a.tgrade=0;return}
  // The floor was queried before the move. Catch a tyre crossing the
  // lip this step before the grade detector sees the trench beneath it.
  if(!a.deck&&a.z<=.02&&atLip(a.x,a.y)){
   const [lift,entry]=deckFloor(this.world.near(a.x,a.y,1),a,G)
   if(entry?.hill){a.deck=entry;a.floor=lift}
  }
  const s=Math.sin(a.a),c=Math.cos(a.a)
  // (on a deck - roads.js: it sits on the deck's slope, rolls down it; the ground passing under changes z)
  if(a.deck&&a.z-a.floor<.3){
   const d=a.deck,k=(d.a1-d.a0)/(d.ax==='x'?d.w:d.l),sx=d.ax==='x'?k:0,sy=d.ax==='x'?0:k
   a.tpitch=Math.atan(sx*s+sy*c);a.troll=Math.atan(sx*c-sy*s);a.z=Math.max(0,a.z-dG);a.axleLift=0
   // the deck's own grade, so the car sags on its springs climbing a bridge too - and not on the grade
   // of the hill it drove on from. crestLift re-seeds from the terrain on the far side by itself.
   a.tgrade=sx*s+sy*c
   if(d.hill)a.z=a.x<=d.start||a.x>=d.end?0:Math.max(0,deckAt(d,a.x,a.y)-G)
   // Sample a new grade on leaving the deck. The ground below it
   // is not the grade the tyres were following.
   a.gv=d.hill?undefined:0
   if(!walker){a.vx-=sx*9*h;a.vy-=sy*9*h}
   return
  }
  // The pose, the gravity and the launch all read the ground under the WHEELS now, not one sample
  // under the middle - physics.js axlePose/slopePush/crestLift, which is where the reasoning lives.
  // ONE CLOSURE PER WORLD, NOT ONE PER BODY PER STEP. `axlePoseTo` takes a function because
  // tools/ridefeel.mjs, tools/notflat.mjs and tools/rail.mjs each hand it a different ground, and
  // physics.js must not import terrain.js (terrain.js already records why: a cycle between the two
  // puts one of them in its temporal dead zone). Built inline it was a fresh closure for every car on
  // every step - about 6,000 a second at a phone viewport - so it is built once and kept against the
  // seed it closes over, and rebuilt if reset() ever puts a different world under these bodies.
  if(this.gndSeed!==sd){this.gndSeed=sd;this.gndAt=(x,y)=>groundAt(sd,x,y)}
  axlePoseTo(a,this.gndAt,G)
  a.tpitch=POSE.pitch;a.troll=POSE.roll;a.axleLift=POSE.lift
  if(a.z>.02||a.vz>.01){a.z=Math.max(0,a.z-dG);a.gv=0;return}
  if(walker)return
  a.gv=dG/h
  const lift=crestLift(a,POSE.grade,a.v,h)
  if(lift!==null){a.vz=lift;a.z=.03;a.air=0;return}
  slopePush(a,POSE.grade,POSE.cross,h)
 }
 award(points,label){
  if(['Clean landing','Close pass','Drift'].includes(label)){
   for(const [skill,at] of this.skills)if(this.t-at>9)this.skills.delete(skill)
   this.skills.set(label,this.t)
   if(this.skills.size===3){
    points+=850;this.coins+=20;label='Triple threat · $20'
    this.skills.clear()
   }
  }
  this.combo=this.chain>0?Math.min(5,this.combo+.25):1;this.chain=3.5
  const value=Math.round(points*this.combo);this.score+=value
  if(this.level&&!this.freeze)this.heat+=.37
  this.emit('award',{value,label})
 }
 escalate(value){
  if(!this.level)return
  this.heat=value
  const previous=this.level
  while(this.level<STARS&&value>=levels[this.level+1]){
   this.level++;this.score+=this.level*100;this.lastLevel=this.t;this.transitions.push([this.t,this.level])
  }
  if(this.level!==previous){this.spawn=Math.min(this.spawn,.65);this.emit('level')}
 }
 pursuit(h){
  if(!this.level)return
  const p=this.p
  const cops=this.traffic.cops
  updateHunt(this,cops,h,levels)
  const search=this.hunt.phase==='search',free=this.hunt.phase==='free',active=!search&&!free
  // A MANHUNT WITH NO POLICE IN IT. Robert, at four stars on a frozen lake: "I've seen no cops
  // spawn and I've just stood here for 5 mins straight." Reproduced exactly: three minutes, four
  // stars, standing still - ZERO police, the whole time, phase stuck in `search`.
  //
  // `active` is false during a SEARCH, and it gated three different things: how fast the heat
  // climbs, when an event fires, and - this is the fault - whether any police are dispatched at
  // all. Lose them once with nobody left nearby and it deadlocks: no cops exist, so none can see
  // you, so the phase never leaves `search`, so none are ever sent. With the "Losing the cops"
  // switch off it cannot end any other way either, because city/escape.js deliberately never lets
  // a search complete. Four stars over an empty city, for as long as you care to wait.
  //
  // It hides whenever one cop happens to be in sight: that one spots you, the phase flips back to
  // `chase`, and the force reappears. That is why it survived - and why my own first check passed
  // on the broken build, because it left the existing cops on the street.
  //
  // A search IS the hunt - it is the half where they are looking for you - so they keep coming.
  // What stays off during a search is the ESCALATION: the heat must not climb while nobody can see
  // you, or hiding would make things worse, and that is the half `active` should always have meant.
  const hunting=!free
  if(active&&!this.freeze)this.escalate(this.heat+h*pace[this.mode]*(1+p.v*.008))
  const n=this.level,r=this.random
  let near=0,close=0;this.used=0
  for(const a of cops){const d=distance(this.nearest(a),a);if(d<16)near++;if(d<5.6)close++;this.used+=costs[units.indexOf(a.model)]}
  this.pressure=smooth(this.pressure,clamp(near*.115+close*.23+p.hit*.75+(p.hp<25?.14:0),0,1),h*1.7)
  this.breath-=h;this.spawn-=h;this.event-=h
  if(active&&this.t>this.nextBreak&&this.pressure<.48&&p.v>13){
   this.nextBreak=this.t+25+r()*13
   this.breath=6
   this.spawn=5
   this.emit('dispatch',{text:'Patrol gap · 6 seconds'})
  }
  if(this.pressure>.77&&this.breath<=0)this.breath=4.6
  if(hunting&&this.breath<=0&&this.spawn<=0&&near<6&&cops.length<caps[n]){
   // sooner at every level: see the note on caps/budget in traffic.js
   // and how often another one joins. 2.35 s at one star was long enough to be clear of the first
   // before the second existed; the low stars are nearer the high ones now.
   this.spawn=[0,1.6,1.5,1.4,1.32,1.24,1.16,1.08,1,.92,.84][n]
   const options=units.slice(0,n).filter((k,i)=>costs[i]+this.used<=budget[n]&&cops.filter(a=>a.model===k).length<(i>=4?1:4))
   let k=options.includes(units[n-1])&&!cops.some(a=>a.model===units[n-1])?units[n-1]:options[~~(r()*options.length)]
   if(k&&this.traffic.spawn(k))this.used+=costs[units.indexOf(k)]
  }
  if(active&&this.event<=0&&this.breath<=0){
   // FROM THREE STARS, not four. Robert asked for police barricades - "like 3-4 cop cars park in a
   // way to try and block a road" - and they were built, and then gated behind four stars and a coin
   // flip, so he asked for them again having never seen one. A feature nobody meets is a feature
   // nobody has. Three stars is where the chase is a chase; the odds still climb with the stars.
   const block=n>=3&&r()<(n>=5?.66:n>=4?.5:.34)&&this.cars.filter(a=>a.who==='police').length+4<=caps[n]+3
   this.event=(block?roadblock(this):gate(this))?19+r()*12:1.5
  }
  if(this.barrier){
   let {parts,tile,at}=this.barrier
   if(parts.every(o=>o.gone)||this.t-at>12&&distance(parts[0],p)>63){
    for(let o of parts){this.world.place(o,true);tile.items.splice(tile.items.indexOf(o),1)}
    this.barrier=null
   }
  }
  if(free)return
  if(n>=4){
   // THE HELICOPTER FOLLOWS YOU, AND IT FLIES AT A SPEED.
   //
   // It used to follow `search?this.hunt:p` - during a search, the stale block you were last seen on
   // - and it was glued to whatever it followed, closing at smooth(h*2.9) with no speed at all, which
   // is a time constant of a third of a second. So it was both in the wrong place and impossible to
   // leave: it hovered over the hunt centre while the player waited out the clock elsewhere, and
   // city/escape.js never asked it anything, so four stars' worth of air support changed nothing
   // about a getaway. It was drawn in both views the whole time (city/scene.js, city/third.js).
   //
   // Now it comes after the player wherever they are, and CHOPPER_SPEED is what it will do - a shade
   // over what the quickest car in the game manages on a road, so it closes on most cars, is held off
   // by the fastest, and is beaten properly by getting under something (city/escape.js reads it, and
   // cover defeats it there). A spotter you cannot ever shake would be a leash, not a chase.
   let a=this.chopper??={x:p.x-42,y:p.y+22,tx:p.x,ty:p.y,radio:0}
   const wx=p.x-9+10*Math.cos(this.t*.6),wy=p.y+9*Math.sin(this.t*.6)
   let nx=smooth(a.x,wx,h*2.9),ny=smooth(a.y,wy,h*2.9)
   const dx=nx-a.x,dy=ny-a.y,m=Math.hypot(dx,dy),cap=CHOPPER_SPEED*h
   if(m>cap){nx=a.x+dx/m*cap;ny=a.y+dy/m*cap}
   a.x=nx;a.y=ny
   if((a.radio-=h)<=0){a.radio=1.1;a.tx=p.x;a.ty=p.y}
  }
  // busted, one by one: a police car right there while you're stopped (on foot: standing still) fills the bar
  for(const q of this.players){
   if(q.out||q.down)continue
   const b=q.car||q.walker;let c=0
   for(const a of cops)if(!sideways(a)&&distance(a,b)<5.6&&Math.abs((a.z||0)-(b.z||0))<2.5)c++
   // (an officer holding you, on foot - foot.js)
   if(q.walker)for(const f of this.foot||[])if(f.kind==='cop'&&f.grab&&f.down<=0)c++
   const boxed=b.z<.05&&this.t>3.5?c:0
   q.capture=clamp(q.capture+captureDelta(boxed,b.v,!!q.walker,perks(q.ch).bust)*h,0,1)
  }
  this.capture=Math.max(0,...this.players.filter(q=>!q.out).map(q=>q.capture))
 }
 spray(x,y,col,count,size=.2,smoke=false,z=.37){
  const r=this.decoration
  for(let i=0;i<count;i++){
   if(this.fx.length>=FX_POOL)this.fx.shift()
   const s=smoke?1:13
   this.fx.push({x,y,z,col,size,smoke,age:0,dur:.45+r()*.87,vx:(r()-.5)*s,vy:(r()-.5)*s,vz:1+r()*(smoke?1.7:6)})
  }
 }
 damage(a,v,n){
  if(v<7.25||a.hit>0||a.hp<=0)return
  let force=(v-6.3)/a.p.armor*(this.mine(a)?.87:2.04);a.hit=.39
  const hp=a.hp
  if(this.mine(a)&&a.p.cls==='car')force=Math.min(force,45)
  a.hp=Math.max(0,hp-force)
  const job=this.life.job
  if(job?.kind==='chop'&&job.car===a)job.floor=Math.min(job.floor,a.hp)
  this.spray(n.x,n.y,'#ffcb3c',Math.min(14,Math.ceil(force*.8)))
  if(a.p.cls==='car'){impact(this,a,n,hp,v);shed(this,a,hp)}
  if(a.p.cls==='bike'&&a.who==='traffic'&&!a.ejected&&(v>11||!a.hp))
   a.ejected={at:this.t,hard:Math.min(1,(v-9)/18),spin:(a.id%2?1:-1)*(1.1+(a.id%5)*.3)}
  if(hp>=55&&a.hp<55||!a.hp)this.spray(n.x,n.y,a.paint,6,.48)
  if(this.mine(a)){this.shake=clamp(force*.042,.1,.82);this.emit('hit',{force:this.shake,who:a})}
  if(!a.hp&&a.who==='police'&&distance(a,this.nearest(a))<12)this.award(175,'Wipeout')
  // wrecked: it catches, and goes up a moment later. You see the car crumple, THEN it goes - instantly
  // would read as the explosion being the crash rather than its consequence.
  // The fuse itself lives in destruction.js (ignite), because the gun (walker.js shoot) and a blast
  // going off alongside (air.js boom) light exactly the same one. It covers every vehicle, not just
  // cars: a motorbike and a speedboat have a tank too.
  if(!a.hp&&hp>0)ignite(this,a)
  // AND A TANKER HIT HARD. It does not have to be wrecked: several tonnes of fuel rammed at speed is
  // its own argument. Under that it only springs a leak, which is the warning.
  if(a.p.tanker&&a.hp>0&&!a.blowAt){
   if(v>13)ignite(this,a,.45)
   else if(v>8){a.leak=(a.leak||0)+1;this.spray(n.x,n.y,'#e8e2c8',6,.22,false,(a.z||0)+.7)
    if(a.leak>=3)ignite(this,a,1.1)}
  }
 }
 // the wrecks that are about to go up - checked each step, so one can be set off by anything
 fuses(h){
  for(const a of this.cars){
   if(!a.blowAt||this.t<a.blowAt)continue
   // `blewAt` is when it went: the hull smoulders from here (burning), and ignite will never light
   // this one again - `boomed` stays set, so nothing can blow the same vehicle twice.
   a.blowAt=0;a.blewAt=this.t
   // out of the body of the thing rather than from under it, sized by what is going up, and with
   // fire: a vehicle exploding sets alight the vehicles parked against it, which a mine does not
   boom(this,a.x,a.y,(a.z||0)+.35,blastSize(a),60,'',1)
  }
  // smoke, then fire, then a vehicle properly alight: the warning that one of these is coming
  burning(this,h)
 }
 // IS THIS SOMETHING THE PLAYER CANNOT GET PAST? Asked by city/freight.js when it places an
 // expedition marker, so that a leg is only offered where the truck can actually drive it - and asked
 // HERE, off the one material table, rather than by a second copy of it somewhere else. `collide`
 // below breaks a prop when the closing speed beats its material's hp; stone's is Infinity, so
 // nothing shifts it at any speed. An item whose material this table has never heard of is treated as
 // unshiftable too: that is the conservative direction (a marker moves that need not have), and in
 // this world the only items without a material are the ones that do not block anyway.
 unshiftable(o){return !!o.block&&!o.gone&&!(materials[o.mat]?.[1]<Infinity)}
 collide(a,o){
  const n=resolve(a,o)
  if(!n)return
  if(o.type==='curbCar'&&!o.gone)o=this.unpark(o)
  const key=a.id+'|'+o.id,fresh=(this.hits.get(key)||0)<=this.t&&n.speed>.55
  if(fresh){this.contacts++;this.hits.set(key,this.t+.23)}
  if(!o.p&&fresh&&(o.type==='shop'||o.type==='diner'||o.type==='office'))wreck(this,a,o,n)
  // `noBreak`: A COLLISION BOX THAT STANDS FOR SOMETHING STILL BEING DRAWN MUST NOT BE SMASHED AWAY.
  //
  // Robert, twice: "I can still drive right through ambulances." The first time the ambulance had no
  // collision at all. The second time it had one and this line took it off again - at any real speed.
  // Everything here that is not stone and not a vehicle has an hp read from its material, and a hit
  // takes `speed * mass * 1.36` off it; at 30 m/s that is past the ceiling for metal, so the box was
  // broken and removed from the world. The AMBULANCE ITSELF IS NOT REMOVED - it is drawn out of
  // g.response by rhythm.js emergencyArt and carries on sitting there - so the car took its damage,
  // the box vanished, and the player drove through the vehicle still on the screen in front of them.
  // Measured: a car doing 30 m/s took 30.5 damage and ended 40.7 m past the ambulance's centre.
  //
  // So the flag is about what the box IS, not about ambulances: a stand-in for something the world
  // goes on drawing cannot be destroyed on its own, because there is nothing for its destruction to
  // show. The police roadblock is the other user of that pattern and the one to look at next.
  if(!o.p&&!o.noBreak&&fresh&&o.mat!=='stone'&&n.speed>1.3){
   const [mass,max,tint]=materials[o.mat],hp=(o.hp??({signal:23,lamp:24,hydrant:22}[o.type]??max))-n.speed*Math.min(3,a.p.mass*1.36)
   if(hp<=0||o.mobile){
    const j=impulse(a,o,n,mass,true)
    this.world.break(o,this.t)
    wreck(this,a,o,n)
    if(o.type==='pump')boom(this,o.x,o.y,0,.8)     // (a gas pump smashed: it goes up)
    if(o.mobile&&this.loose.length<36)this.loose.push({...o,base:o,byPlayer:this.mine(a),hp,z:0,age:0,vx:-n.nx*j/mass,vy:-n.ny*j/mass,vz:Math.min(5,n.speed*.29)})
    this.spray(o.x,o.y,tint,10,.26)
    if(this.mine(a)){this.emit('break');this.damage(a,j/a.p.mass,n)}
    return
   }
   this.world.update(o,{hp})
  }
  const j=impulse(a,o,n)
  if(fresh){
   if(this.mine(a))a.passUntil=0
   if(o.p&&this.mine(o))o.passUntil=0
   if(a.who==='traffic'&&n.speed>4){a.hazardUntil=this.t+2;a.collision=this.t}
   this.damage(a,j/a.p.mass,n)
   if(o.p){
    this.damage(o,j/o.p.mass,n);o.collision=this.t
    if(a.p.cls==='car'&&o.p.cls==='car')pileup(this,a,o,n.speed)
    if(n.speed>12&&a.p.cls==='car'&&o.p.cls==='car')respond(this,a)
    if(this.mine(a)&&n.speed>13)this.award(o.who==='police'?85:30,o.who==='police'?'Shunt':'Fender bender')
   }
  }
 }
 // A ramp rises along +y, its low end at y-l/2. A car rides up its surface from the moment its front wheels reach it
 // (its height follows the slope, climbing at the slope's rate) and leaves the lip with that lift (step: the kick).
 // Coming at the high end, it's bumped up onto the top instead of driving through it.
 // A ramp slopes up from ALL FOUR of its edges to a flat lip on top (Robert: "lets make the ramps
 // have diagnol walls on all 4 sides not just the 2"). A car rides up whichever face it meets and
 // leaves by whichever lip it reaches, with the lift that face's climb was worth.
 //
 // This used to describe a TENT - up along y, sheer walls along x - in an expression of its own, and
 // models.js drew a tent in a second expression, and nothing compared the two. They are one shape in
 // one place now: rampTop/rampRide in city/physics.js, which models.js reads to draw from.
 //
 // Worth knowing what the sheer walls actually did, because it was worse than it looks. A ramp has no
 // material, so world.js never made it block: driving at one of those walls did not stop you, it
 // planted the car on the height under its nose - already the full 1.55 m - and teleported it
 // straight up in a single tick, with no jump at the end of it.
 ramp(a,o){rampRide(a,o)}
 animate(h){
  for(const list of [this.fx,this.loose])for(let i=list.length-1;i>=0;i--){
   let o=list[i];o.age+=h
   if(o.tracer||o.boom){if(o.age>o.dur)list.splice(i,1);continue}
   o.x+=o.vx*h;o.y+=o.vy*h;o.z+=o.vz*h
   if(!o.smoke){o.vz-=18*h;if(o.z<0){o.z=0;o.vz*=-.35}}
   // (debris on a slope rolls and slides down it - terrain.js; a car's parts down a hillside)
   if(o.base&&o.z<=.02){const [sx,sy]=slopeAt(this.world.seed,o.x,o.y);if(Math.abs(sx)+Math.abs(sy)>.06){o.vx-=sx*7*h;o.vy-=sy*7*h}}
   if(o.base){
    o.vx*=1-h*2.8;o.vy*=1-h*2.8
    if(o.age<.6&&Math.hypot(o.vx,o.vy)>7)for(let b of this.world.near(o.x,o.y,2)){
     if(!b.block||Math.abs(o.x-b.x)>b.w/2+.3||Math.abs(o.y-b.y)>b.l/2+.3)continue
     if(materials[b.mat][1]<Math.hypot(o.vx,o.vy)*materials[o.mat][0]){
      this.world.break(b,this.t);this.spray(b.x,b.y,materials[b.mat][2],8)
      if(o.byPlayer)smashScore(this,b,true)
     }
     o.vx*=-.24;o.vy*=-.24;break
    }
    if(o.age>1.7&&o.hp>0&&o.mat==='metal'&&this.world.surface(o.x,o.y)!=='water'&&!this.world.near(o.x,o.y,3).some(b=>b.block&&Math.abs(b.x-o.x)<(b.w+o.w)/2&&Math.abs(b.y-o.y)<(b.l+o.l)/2)){
     this.world.update(o.base,{gone:false,x:o.x,y:o.y,hp:o.hp});this.world.place(o.base)
    }
   }
   if(o.age>(o.dur||1.7)){
    if(o.shape&&o.z<.3&&this.world.surface(o.x,o.y)!=='water'){
     if(this.scrap.length>=44)this.scrap.shift()
     this.scrap.push({...o,until:this.t+60})
    }
    list.splice(i,1)
   }
  }
  if((this.interval-=h)<=0){
   this.interval=FX_TICK
   for(let [key,t] of this.hits)if(t<this.t)this.hits.delete(key)
   for(let a of this.cars)if(distance(this.nearest(a),a)<50){
    record(this,a)
    if(a.p.cls==='boat'){if(a.v>3&&a.surface==='water'){const s=Math.sin(a.a),c=Math.cos(a.a);this.spray(a.x-s*2.6,a.y-c*2.6,'#eafcff',1,.5,true)}continue}
    if(a.p.cls==='heli'||a.p.cls==='plane')continue
    // (tyre smoke off the tarmac, and the off-road dust plume, both live in dynamics.js)
    if(a.p.cls==='car')wheelSpray(this,a,this.mine(a)?1:.4)
    else if(a.slip>.45&&['road','bridge','stone'].includes(a.surface)&&!a.flip){const s=Math.sin(a.a),c=Math.cos(a.a);this.spray(a.x-s*a.p.l*.35,a.y-c*a.p.l*.35,'#e9e7ef',1,.3,true,(a.z||0)+.1)}
    if(a.hp<41||a.surface==='water'&&a.v>7||a.p.cls!=='car'&&(a.drift>4||a.v>7&&['grass','sand','water','mud','snow'].includes(a.surface)))
     this.spray(a.x,a.y,a.hp<41?'#626478':a.surface==='water'?'#bffaff':a.surface==='snow'?'#ffffff':'#f2dfbf',1,.38,true)
   }
   while(this.tracks.length&&this.t-this.tracks[0].t>life)this.tracks.shift()
  }
 }
 // cmds: each player's controls, in order (one object for a solo game)
 step(cmds,h=step){
  // (over - but in the death camera, main.js wasted: the world goes on, in slow motion, round your body)
  if(this.end&&!this.cinema)return
  if(!Array.isArray(cmds))cmds=[cmds]
  let w=this.world
  this.t+=h;runoff(this);debrisStep(this);this.shake*=Math.exp(-h*6);this.chain-=h
  for(const a of this.cars)if(a.healed>0)a.healed-=h
  for(const q of this.players)if(q.walker&&q.walker.healed>0)q.walker.healed-=h
  if(this.chain<=0)this.combo=1
  const near=this.players.filter(q=>!q.out).map(q=>q.car||q.walker)
  // (as far out as the views see: viewReach, metres - third.js; 3 chunks at least, 7 at most)
  w.stream(near.length?near:[this.p],Math.min(7,Math.max(3,Math.ceil((this.viewReach||0)/B)+1)))
  this.discover(near.length?near:[this.p])
  let p=this.p;this.region=p.deck?.sound?(p.deck.low?'Tidepool Drive':'Twin Tides Bridge'):p.deck?.sky?'Skyway':w.at(p.x,p.y)?.zone||this.region;if(this.region==='Breakwater')this.region=stretch(w.seed,p.x,p.y)||this.region
  this.parkTick()
  this.traffic.step(h)
  roaming(this,h)
  for(const q of this.players){
   // (always numbers: an online guest's controls may not have arrived yet)
   const c=cmds[q.idx]||{},num=v=>v==null||!isFinite(v)?null:+v,cmd=q.cmd={turn:+c.turn||0,gas:+c.gas||0,brake:+c.brake||0,hand:!!c.hand,act:!!c.act,fire:!!c.fire,aim:num(c.aim),lift:num(c.lift),lock:!!c.lock,mx:num(c.mx),my:num(c.my),face:!!c.face,sprint:!!c.sprint,boost:!!c.boost}
   if(q.out)continue
   if(cmd.act&&!q.act)this.act(q)
   q.act=!!cmd.act
   if(q.car)q.car.ctrl=cmd
   // THE MAIN GUN. Anything whose gun chaos.js knows how to lay (a tank) fires it for whoever is driving, on the
   // fire button, straight down the barrel - the turret is drawn pointing forward and nothing here turns it, so
   // the aim is where the hull is aimed. The shell is the same one the army fires at you (chaos.js flying()).
   if(q.car&&cmd.fire)mainGun(this,q.car,h)
  }
  // the police boats after anyone afloat: their controls for this step (city/sea.js)
  sea(this,h)
  // the last wanted levels: mines, tanks' shells, the UFO (city/chaos.js)
  if(this.mode!=='Cruise')chaos(this,h)
  flying(this,h)   // shells and the player's missiles fly in every mode (chaos.js)
  for(let a of this.cars){
   if(a.who==='air'||a.who==='ufo')continue     // (police helicopters and the UFO fly themselves: air.js, chaos.js)
   // TRAFFIC NOBODY CAN SEE. `this.traffic.step(h)` ran twenty lines above, in this same step, and it
   // has already advanced this car along its own route on the cheap kinematic update - its lane, its
   // junction, its red light, its acceleration, the gap to the car in front (traffic.js coastStep()).
   // What is skipped here is the rest of a full body step: the ground under its middle, the four
   // ground samples under its wheels, the suspension pose, the deck search, the weather contact and
   // the two collision sweeps. None of those decides where a car off every screen ends up.
   //
   // `coasting` is written and cleared in exactly one place - Traffic.step, once per car per step -
   // so it cannot be stale here, and it is only ever true while the car is beyond every live view's
   // own reach (city/third.js publishes the radius as g.coastFrom; TUNE.farCoast turns it off).
   if(a.coasting)continue
   if(a.parked&&a.coast>0){a.coast-=h;a.ctrl={turn:a.coastTurn||0,gas:a.coast>1.6?a.coastGas||0:0,brake:0}}
   else if(a.parked||a.hp<=0&&a.who!=='player')a.ctrl={turn:0,gas:0,brake:1,lock:true}
   if(a.who==='traffic'&&a.stagger>this.t)a.ctrl={turn:0,gas:0,brake:0,lock:true}
   const cls=a.p.cls
   a.G=groundUnder(w.seed,a)
   if(cls==='plane'){a.floor=0;a.deck=null}else[a.floor,a.deck]=deckFloor(w.near(a.x,a.y,1),a,a.G)
   contactWeather(this,a)
   const ground=a.deck&&a.z-a.floor<.3?'road':w.surface(a.x,a.y)
   // a boat goes on water (and under the bridges); aground it barely moves; aircraft fly (physics.js)
   let land=cls==='heli'?heli(a,a.ctrl,h):cls==='plane'?plane(a,a.ctrl,h):
    move(a,a.ctrl,cls==='boat'?(ground==='water'||ground==='bridge'?'road':'mud'):ground,h)
   // FLOWN INTO A BUILDING. Asked here, right after the flight step moved it, so the aircraft is
   // tested where it actually is this frame - and asked of the WHOLE aircraft, wings and rotor disc
   // included, which the `o.block` loop below cannot do because an aircraft's collision body is its
   // fuselage and nothing else (city/air.js flewInto).
   if(cls==='heli'||cls==='plane'){const into=flewInto(this,a);if(into)crashInto(this,a,into)}
   else this.terrain(a,h)
   if(cls==='boat'){a.surface=ground;if(ground!=='water'&&ground!=='bridge'){const k=Math.exp(-3.2*h);a.vx*=k;a.vy*=k}}
   // (landing from a jump: a puff of dust, or spray off water)
   if(land&&a.p.cls!=='boat'){const wet=!a.deck&&w.surface(a.x,a.y)==='water';this.spray(a.x,a.y,wet?'#eafcff':a.surface==='snow'?'#ffffff':'#d9c7a6',Math.min(12,4+Math.round(land*8)),.45,true)}
   // stunts (PLAN-TERRAIN.md): a jump's air, its length, spins in the air, a clean landing - each scored
   if(a.air>0&&!a.jump)a.jump={x:a.x,y:a.y,a:a.a,turn:0}
   if(a.jump&&a.air>0){const d=Math.atan2(Math.sin(a.a-a.jump.a),Math.cos(a.a-a.jump.a));a.jump.turn+=Math.abs(d);a.jump.a=a.a}
   if(cls==='car'&&(this.mine(a)||a.who==='police')){rollOver(this,a);ride(a,h,land)}
   if(land&&this.mine(a)){
    this.jumps++;this.award(Math.round(land*215),'Big air');this.shake=.16;this.emit('hit',{force:.19,who:a})
    const j=a.jump,len=j?Math.hypot(a.x-j.x,a.y-j.y):0,spins=j?Math.floor(j.turn/(Math.PI*1.8)):0
    if(len>22)this.award(Math.round(len*7),'Long jump '+Math.round(len)+' m')
    if(spins)this.award(450*spins*spins,spins>1?spins+' x 360':'360 spin')
    const slip=Math.abs(Math.atan2(Math.sin(Math.atan2(a.vx,a.vy)-a.a),Math.cos(Math.atan2(a.vx,a.vy)-a.a)))
    const clean=land>.45&&a.v>8&&slip<.32&&!a.flip&&a.hp>30&&!a.hit&&!a.wet
    if(a.trial)flight(this,a,land,clean)
    if(clean)this.award(150,'Clean landing')
    if(j?.rolled&&clean){
     a.rollChain=this.t-(a.lastRoll??-10)<8?Math.min(4,a.rollChain+1):1
     a.lastRoll=this.t
     this.award(600*a.rollChain,a.rollChain>1?'Barrel roll ×'+a.rollChain:'Barrel roll')
    }
   }
   if(a.trial&&!land)flight(this,a,0,false)
   if(land||!(a.air>0))a.jump=null
   // DROWNING. A car used to go into deep water, slow down, and then you were simply ejected - the
   // only sign anything had happened was the words "Deep water!". Now it goes under.
   //
   // The sinking is done by dropping the car's FLOOR rather than its height: the physics already
   // settles a car onto its floor, so lowering the floor lets it sink at its own rate and keeps the
   // suspension and the body roll working the whole way down. The test is `a.z<=.02` and not `!a.z`
   // for exactly that reason - once it starts sinking z is negative, and `!a.z` would be false, which
   // would stop the sinking on its second frame.
   if(a.z<=.02&&a.surface==='water'&&cls!=='boat'){
    const was=a.wet
    a.wet+=h;a.vx*=1-1.6*h;a.vy*=1-1.6*h
    // the moment it goes in: a sheet of water thrown up, once, off the nose
    if(was<=.03&&a.wet>.03){
     const sa=Math.sin(a.a),ca=Math.cos(a.a),nose=(a.p.l||4)*.45
     for(let k=0;k<14;k++)this.spray(a.x+sa*nose+(Math.random()-.5)*2.4,a.y+ca*nose+(Math.random()-.5)*2.4,
      Math.random()<.45?'#eaf7ff':'#9fd8ef',1,.5,false,.35)
     this.emit('splash')
    }
    // then down it goes, nose first, and under in about two seconds
    const deep=Math.min(2.4,a.wet*1.35)
    a.sunk=deep
    a.pitch=(a.pitch||0)-Math.min(.26,a.wet*.2)*h*6
    // bubbles and the last of the air coming up
    if(Math.random()<h*22)this.spray(a.x+(Math.random()-.5)*1.8,a.y+(Math.random()-.5)*1.8,'#dff2fb',1,.22,true,.12)
   }
   else{a.wet=Math.max(0,a.wet-h*3);if(a.sunk)a.sunk=Math.max(0,a.sunk-h*2.2)}
   if(!this.mine(a)&&a.wet>1)a.hp=0
   // lava (volcano land): it burns - a car on it catches fire and is soon a wreck
   if(!a.z&&a.surface==='lava'&&a.hp>0){a.hp=Math.max(0,a.hp-h*42);a.hit=.1;if(Math.random()<h*24)this.spray(a.x,a.y,Math.random()<.5?'#ff7a2a':'#ffc04a',1,.45,true,.8)}
   if(cls==='car'||cls==='bike'){
    sceneCollision(this,a)
    // (a rockslide's boulders - runoff.js - are not world items, so they are not in the grid: same test, own list)
    for(const o of w.rocks)if(o.block&&!a.deck&&w.inWay(o,a.z,a.G)&&Math.abs(o.x-a.x)<o.w/2+a.p.l*.5&&Math.abs(o.y-a.y)<o.l/2+a.p.l*.5)this.collide(a,o)
   }
   for(let o of w.near(a.x,a.y,Math.max(3.7,a.p.l*.5+.5))){
    // (a boat goes under a bridge: its railings are up on the deck)
    // Is it in the way? w.inWay() compares the item's height to the car's, each above its OWN ground - see the
    // note on it in world.js. The reach is the car's own half-length, not a fixed 3.4 m: a bus and a tanker are
    // over eight metres long and their noses used to reach past the window this check looked through.
    if(o.block){if(cls==='boat'&&o.type==='rail'&&ground!=='road')continue;const reach=Math.max(3.4,a.p.l*.5+.2);if(w.inWay(o,a.z,a.G)&&Math.abs(o.x-a.x)<o.w/2+reach&&Math.abs(o.y-a.y)<o.l/2+reach)this.collide(a,o);continue}
    if(Math.abs(a.x-o.x)>o.w/2+a.r||Math.abs(a.y-o.y)>o.l/2+a.r)continue
    if(o.type==='ramp'){if(cls==='car'||cls==='bike')this.ramp(a,o);continue}
    const mine=this.mine(a),q=mine&&this.players.find(q=>q.car===a)
    if(mine&&Math.abs(a.z-(o.z||0))<1.9&&o.type==='coin'){
     const n=q?perks(q.ch).coins:1
     w.break(o);this.coins+=n;this.score+=50*n;this.spray(o.x,o.y,'#8dff9e',7,.14);this.emit('coin')
    }else if(mine&&Math.abs(a.z-(o.z||0))<2&&o.type==='repair'&&a.hp<99){
     w.break(o);a.hp=Math.min(100,a.hp+36);restore(a);this.award(50,'Repaired');this.emit('repair');this.healed(a,q)
    }
   }
  }
  // a race track (world.js): a lap round its oval, timed - each one scored, the quicker the more
  for(const q of this.players){
   const a=q.car;if(!a||q.out)continue
   const b=w.at(a.x,a.y),u=a.x-(b?.x||0),v=a.y-(b?.y||0)
   if(b?.landmark==='racetrack'&&a.z<.5&&Math.hypot(u-24,v-24)<22){
    const ang=Math.atan2(v-24,u-24)
    if(!a.lap)a.lap={ang,sum:0,t0:this.t}
    else{let d=ang-a.lap.ang;d=Math.atan2(Math.sin(d),Math.cos(d));a.lap.sum+=d;a.lap.ang=ang
     if(Math.abs(a.lap.sum)>=Math.PI*2){const t=this.t-a.lap.t0;this.award(Math.max(100,Math.round(1600-t*70)),'Lap '+t.toFixed(1)+' s');if(!this.bestLap||t<this.bestLap)this.bestLap=t;a.lap={ang,sum:0,t0:this.t}}}
   }else a.lap=null
  }
  // off the top of a ramp: the lift the slope gave it (the same air as before, now from the lip, not the middle)
  // (off a lip, any of the four - rampOff. The old test was y-only, so it fired on ARRIVING at the
  //  north edge and handed you lift for touching it, and it never let go of a ramp you drove past)
  for(let a of this.cars)if(rampOff(a)){
   launch(this,a,a.ramped)
   a.vz=clamp(a.vz,3,10.2);a.ramped=null;a.nextJump=a.age+.4
   if(this.mine(a))this.emit('jump')
   // ...and if it left fast enough, and is going to be up there long enough, the stunt cinematic
   // (city/stuntcam.js): the world drops to .45 speed and the camera swings out wide and low for the
   // arc. Armed HERE, at the lip, because a cinematic that starts half a second into the jump has
   // missed the jump - and armed with the lift already clamped, which is the lift it will really fly
   // with. Everything that decides and everything that ends it is in that one module.
   stuntArm(this,a,true)
  }
  // the air war: police helicopters after anyone flying, your guns, things shot down (city/air.js)
  air(this,h)
  // volcano land: smoke off the volcanoes' craters, steam off the vents, embers rising off the lava near you
  // sandstorms (PLAN-WORLD desert): now and then, out in the desert, ~20 s of blowing sand - the air thick with it
  // (scene.js / third.js), a wind shoving cars and people along
  const desert=near.some(b=>w.at(b.x,b.y)?.desert)
  if(desert&&!(this.storm>0)&&(this.stormIn=(this.stormIn??50+Math.random()*40)-h)<=0){this.storm=20;this.windA=Math.random()*Math.PI*2;this.emit('storm')}
  this.stormK=0
  if(this.storm>0){
   this.storm-=h;if(this.storm<=0){this.storm=0;this.stormIn=80+Math.random()*100}
   const k=this.stormK=desert?Math.min(1,this.storm/2.5,(20-this.storm)/2.5):0,wx=Math.sin(this.windA)*k,wy=Math.cos(this.windA)*k
   for(const a of this.cars)if((a.z||0)<2&&a.p.cls!=='boat'){a.vx+=wx*2.4*h;a.vy+=wy*2.4*h}
   for(const q of this.players)if(q.walker&&!q.walker.inside){q.walker.x+=wx*1.6*h;q.walker.y+=wy*1.6*h}
  }
  // TURBO: fire out of the back while it is lit. Placed along the car's OWN axis - forward here is
  // (sin a, cos a), so the back is the other way and the two pipes sit either side of that - which
  // means the flames trail correctly whichever way you are pointing, and swing round with a slide.
  //
  // Tied to `boost` rather than to the button, and boost eases in and out, so the flame grows and
  // dies away with the shove instead of snapping on and off with your thumb.
  for(const q of this.players){
   const b=q.car;if(!b||!(b.boost>.1))continue
   const sa=Math.sin(b.a),ca=Math.cos(b.a),back=(b.p.l||4)*.52,half=(b.p.w||1.8)*.29
   for(let k=0;k<2;k++){
    const off=k?half:-half,r=Math.random()
    this.spray(b.x-sa*back+ca*off,b.y-ca*back-sa*off,
     r<.42?'#eaf7ff':r<.76?'#ffd23a':'#ff7a1a',1,.2+.3*b.boost,true,.3)
   }
  }
  if((this.smokeT=(this.smokeT??0)-h)<=0){
   this.smokeT=.12;const p=this.p,rnd=Math.random
   if(w.at(p.x,p.y)?.volc){
    for(const o of w.near(p.x,p.y,90))if(o.type==='volcano')this.spray(o.x+(rnd()-.5)*5,o.y+(rnd()-.5)*5,rnd()<.25?'#ff9a3a':'#4b4652',1,1.7,true,o.h-.4)
     else if(o.type==='vent'&&rnd()<.5)this.spray(o.x,o.y,'#e8eef2',1,.75,true,.3)
    for(let k=0;k<3;k++){const x=p.x+(rnd()-.5)*60,y=p.y+(rnd()-.5)*60;if(w.surface(x,y)==='lava')this.spray(x,y,'#ffb03a',1,.16,true,.2)}
   }
   // Snow country: smoke off the cabins' chimneys. All 319 of them are modelled with a stone chimney
   // and not one was lit - and the whole point of a cabin in the snow is that somebody is inside it
   // keeping warm, which from a road you can only tell by the smoke. Thinner and slower than the
   // volcano's: a hearth is not a vent. The chimney sits at the back corner of the roof, so the plume
   // starts there rather than over the middle of the cabin.
   else for(const o of w.near(p.x,p.y,85)){
    if(o.type!=='cabin'||o.gone||rnd()>.34)continue
    this.spray(o.x-o.w*.28,o.y+o.l*.3,'#e4ebf0',1,.5,true,o.h+.5)
   }
  }
  // the crew on foot
  for(const q of this.players)if(!q.out&&q.walker){
   const p=q.walker;p.G=groundUnder(w.seed,p);[p.floor,p.deck]=deckFloor(w.near(p.x,p.y,1),p,p.G,.6)
   walk(this,p,q.cmd,h);this.terrain(p,h,true)
   // a hospital's beds (inside.js): stand by one and you mend
   const r=p.inside;if(r?.kind==='hospital'&&p.hp<p.maxHp&&r.beds.some(b=>Math.hypot(b.x-p.x,b.y-p.y)<2)){p.hp=Math.min(p.maxHp,p.hp+h*22);if((p.healed||0)<=0)this.healed(p,q)}
  }
  // the police on foot: officers and dogs out of the police cars (foot.js)
  footStep(this,h)
  // EVERY CAR AGAINST EVERY OTHER CAR, REJECTED ON A CONSTANT BEFORE ANYTHING IS COMPUTED.
  //
  // This is the one O(n-squared) sweep in the simulation: with the 48 to 61 cars a district carries it
  // is 1,100 to 1,800 pairs a step and 130,000 to 220,000 pair tests a second, and measured by line
  // (V8 position ticks, phone viewport, 6x throttle) the four lines of it came to 1.6% of ALL the CPU
  // in the game - more than `collide` itself, which is the work it exists to find.
  //
  // Nearly every pair is far apart, and the old first test spent a property load, an add, a multiply
  // and a Math.max working out the exact reach before it could say so. `reach` can never exceed
  // max(5.65, (this body + the LONGEST body in the world)/2), so that bound rejects the distant pairs
  // on one subtraction and one compare, and only a survivor pays for the exact figure.
  //
  // IT IS THE SAME PAIRS IN THE SAME ORDER. The bound is a strict over-estimate of `reach`, so
  // anything it drops the exact test would have dropped too; the exact test is still made, on the same
  // expression, for everything that gets past it; and the i/k loops are untouched, which matters
  // because `collide` changes both bodies' velocities and the order it sees them in is part of the
  // answer. The longest body is taken from the fleet rather than written down, so a longer vehicle
  // added tomorrow widens it by itself (rule: never write a rule for one thing).
  const cars=this.cars,n=cars.length
  let longest=0
  for(let i=0;i<n;i++){const l=cars[i].p.l;if(l>longest)longest=l}
  for(let i=0;i<n;i++){
   const a=cars[i],ax=a.x,ay=a.y,al=a.p.l,bound=Math.max(5.65,(al+longest)*.5)
   for(let k=i+1;k<n;k++){
    const b=cars[k]
    if(ax-b.x>bound||b.x-ax>bound||ay-b.y>bound||b.y-ay>bound)continue
    const reach=Math.max(5.65,(al+b.p.l)*.5)
    if(Math.abs(a.x-b.x)>reach||Math.abs(a.y-b.y)>reach||Math.abs(a.z-b.z)>1.42||a.who==='air'||b.who==='air'||a.who==='ufo'||b.who==='ufo')continue
    // (boats and jet skis meet only each other: a car up on a bridge is over the one going under it)
    if((a.p.cls==='boat')!==(b.p.cls==='boat'))continue
    this.collide(a,b)
    const m=this.mine(a)?a:this.mine(b)?b:null
    if(m&&m.v>14&&!m.hit){
     const o=m===a?b:a
     if(o.who==='traffic'&&!o.passed&&!o.collision&&o.hp>0)closePass(this,m,o)
    }
   }
  }
  // A CAR TAKEN TO ZERO GOES UP, AND YOU GO WITH IT.
  //
  // Robert: "if youre in your car and it get damanged down to zero health then it should blow up and
  // consider you wasted". It used to tip you out of the wreck on foot, hurt but alive, which made a
  // hull bar something you could spend down to nothing and walk away from. The threshold has not
  // moved - zero was already where the car was finished - only what happens there.
  //
  // Deep water is still a swim: drowning is its own ending and the car is not exploding, it is
  // sinking.
  for(const q of this.players){
   if(q.out||!q.car)continue
   if(q.car.hp<=0&&q.car.z<.3){
    const a=q.car
    if(!a.blewAt){a.blewAt=this.t;boom(this,a.x,a.y,(a.z||0)+.35,blastSize(a),60,'',1)}
    this.lose(q,'Wasted')
    continue
   }
   if(q.car.wet>1.12)this.eject(q,true)
  }
  if(p.deck?.sound&&p.deck.low&&Math.abs(p.x-24)<18&&!this.found.has('tidepool')){
   this.found.add('tidepool');this.coins+=35;this.award(900,'Secret · Tidepool Drive · $35')
  }
  explore(this)
  lifeStep(this)
  // THE PHONE RINGS IN THE STREET, NOT IN A MENU: whoever can help with what is wrong right now.
  //
  // ASKED EIGHT TIMES A SECOND, NOT A HUNDRED AND TWENTY. This is a state machine with a 45-second
  // cooldown between calls and a 13-second window to answer one, and it was being re-evaluated on
  // every simulation step. Normally that is four cheap predicates - but when the phone IS ringing,
  // `phone.js ringStep` re-quotes the caller to see whether they would still pick up, and Hale the
  // tow truck's quote runs `kerb()`, a search of up to fifteen rings of thirty-two points for a road
  // to drop you on, each point a `world.surface` call and so a `logical` solve. Profiled at a phone
  // viewport under a 6x throttle with the car stopped off the tarmac - which is exactly when Hale
  // rings - that came to 2.1% of ALL the CPU in the game, and it fell hardest on a player who is
  // already stuck, which is the worst moment to take frames away from them.
  //
  // WHAT IT COSTS THE PLAYER: a call can start, or stop being offered, up to an eighth of a second
  // later than it would have. Nothing else changes - the cooldowns, the windows and the order the
  // contacts are asked in are phone.js's and are untouched. It is a POLL RATE, not a rule: a ring is
  // still decided by exactly the same code on exactly the same state.
  if(this.players.length===1&&this.t>=(this.ringAt??0)){this.ringAt=this.t+RING_POLL;ringStep(this)}
  streetStep(this,h)
  if(this.tour)tourStep(this)
  this.animate(h);this.pursuit(h);this.fuses(h)
  p=this.p
  this.s+=p.v*h;this.peak=Math.max(this.peak,p.v);this.score+=h*(p.v*.64+(this.level?1.3:0))
  this.shift-=h
  gearbox(this,p,h)
  for(const a of this.cars)if(a.who==='police'&&a.hp>0)policeGearbox(a,h)
  // THE AMBULANCE IS SOMETHING TO HIT. It is drawn out of `g.response` and was never a car or an
  // item, so nothing in the game had anything to resolve a collision against and you drove through
  // it. rhythm.js puts a real blocking item where it parks and takes it away again, the same way
  // the police roadblock does - so it blocks cars and people and is visible to every sweep.
  ambulanceSolid(this)
  for(const q of this.players)if(q.car&&q.car!==p){
   const box=q.box??={gear:1,rpm:900,shift:0,emit(){}}
   box.shift-=h;gearbox(box,q.car,h)
  }
  this.revive(h)
  for(const q of this.players){
   if(q.out||q.down)continue
   const b=q.car||q.walker
   if(q.walker&&b.hp<=0)this.lose(q,'Wasted')
   else if(q.capture>=1)this.lose(q,'Busted')
  }
  if(this.players.every(q=>q.out))this.end=this.players.length>1?'Game over':this.players[0].out
  // THE STUNT CINEMATIC, ended (or armed for a jump that came off something other than a ramp) -
  // city/stuntcam.js. Last thing in the step, so it sees the landing, the crash, the water and the
  // end of the run that this very step decided on, and so there is exactly one place that can stop
  // it. A slow motion that gets stuck is the worst thing this feature could do.
  stuntTick(this,h)
 }
}
