// Solo manhunts. Only a confirmed sighting can move the center of a search.
import {switchOf} from './tune.js'
export function shelter(world,p){
 if(p.inside)return 'Indoors'
 if(p.z>12)return ''
 for(const o of world.near(p.x,p.y,1)){
  if(Math.abs(p.x-o.x)>o.w/2||Math.abs(p.y-o.y)>o.l/2)continue
  if(o.type==='troof'&&p.z<o.z0)return 'Tunnel'
  if(o.type==='garage'&&(p.G??o.g)+p.z<o.g+9.6)return 'Garage'
 }
 return ''
}
export function sees(g,a,p,cover){
 if((p.inside||null)!==(a.inside||null)||Math.abs((a.z||0)-(p.z||0))>3)return false
 const d=Math.hypot(a.x-p.x,a.y-p.y)
 if(d>(cover?17:74))return false
 return d<3||g.world.clear(a,p,.24)
}
export function newHunt(){
 return {phase:'patrol',check:0,clearAt:0,cover:'',wins:0,missAt:0}
}

// ======================= HOW HARD IT IS TO GET AWAY =======================
//
// Robert: "also make it harder to get away from the cops, idk what you gotta do but these cops are
// just too easy right now". Measured before changing anything (tools/getaway.mjs), the getaway was
// easy for a reason that had nothing to do with how many police there were or how fast they drove -
// both of which had already been raised twice, and the complaint had survived both:
//
//   A four-star search was over in 9.4 seconds and asked NOTHING of the player. Lose the line of
//   sight for 1.45 s, and then wait. Not hide, not swap cars, not even leave the circle - the
//   measured getaways came back with style "lost", meaning no cover, no swap, and still inside the
//   circle. The three things the HUD celebrates were garnish worth 1.4x to 2.5x on a clock that ran
//   out on its own.
//
// And the circle you are told to leave (34 + 4*level = 50 m at four stars) was SMALLER than the
// distance at which an officer can see you (sees(): 74 m). "Leave the circle" therefore asked less
// than "stay out of sight", which you had already done to get here.
//
// So the clock is longer, the circle is bigger than eyesight at every star, and the three ways out
// are now ordered by how much they ask of you rather than all landing within a whisker of each
// other. The numbers are measured, in the table in tools/getaway.mjs, and none of them may move
// without a measurement beside it.
//
//   SEARCH_BASE/STEP   how long they look for you. 6 + .85*level -> 11 + 2.1*level: nine seconds
//                      at four stars becomes nineteen and a half.
//   RING_BASE/STEP     the circle. 34 + 4*level -> 68 + 9*level, so it is 77 m at one star and
//                      104 m at four - always clear of sees()'s 74 m, so crossing it is a real
//                      drive away from where you were last seen rather than a formality.
//   HIDE/OUT/OPEN/SWAP what each way out is worth. Deliberate play is now the FAST way and waiting
//                      is the slow one, which is the opposite of how it was: parked in the open on
//                      the same block they are combing barely counts (.55), driving clear of the
//                      circle is steady (1.25), a garage or a tunnel is quick (2.3) and changing
//                      cars is worth most of another one of those (+.9).
//
// WHAT THIS MUST NOT BECOME. Every one of the three is still winnable by itself, at every star: at
// four stars (19.4 s on the clock) a garage takes 8.4 s, a garage you swapped cars to get to 6.1,
// driving clear of the circle 15.5, a car swap on its own 13.4, and sitting unseen in the open on
// the block they are combing 35.3. Being hunted for ever with nothing to do about it is not
// difficulty, so there is no star at which the answer is "you cannot" - tools/escape.mjs asserts
// every one of those, for all ten stars.
export const SEARCH_BASE=11, SEARCH_STEP=2.1
export const RING_BASE=68, RING_STEP=9
export const HIDE_RATE=2.3, OUT_RATE=1.25, OPEN_RATE=.55, SWAP_RATE=.9
// Read by the checks, so that none of them has to write these numbers down a second time - which is
// exactly how tools/noescape.mjs came to be holding its own copy of the old pair.
export const searchPlan=level=>({radius:RING_BASE+RING_STEP*level,left:SEARCH_BASE+SEARCH_STEP*level})

// HOW LONG THEY HOLD YOU AFTER THEY LOSE THE LINE OF SIGHT, and this is the half of "too easy" that
// a longer clock cannot fix. It was a flat 1.45 s: a cruiser eight metres off your bumper lost you
// behind one street tree and, a second and a half later, was officially LOOKING for you. At 48 m/s
// one corner buys 70 m and a building, which is the whole of what a getaway used to take.
//
// A sighting now decays with DISTANCE - of the officer who actually had you, measured LIVE, every
// check, for as long as that car is still on the street. Somebody right behind you knows which way
// you went and holds you for HOLD_NEAR; past HOLD_RANGE they are too far to have followed it and
// lose you in HOLD_FAR, which is exactly what it always was.
//
// Live rather than frozen at the moment of the sighting, and that is the difference between a
// difficulty and a leash. Frozen, breaking the line of sight with a cruiser on your bumper could not
// be done at all, whatever you did next, and the standard driver went from winning two getaways in
// three at one star to none in three (tools/getaway.mjs). Live, the play is the one the whole chase
// should be about: break the line of sight AND keep going, and as the car that had you falls behind,
// its hold on you falls with it. If it is wrecked or culled, it has no hold at all.
//
// HOLD_NEAR is two corners, not three. At 48 m/s one corner buys about a second and a half, which is
// what the old flat fuse was worth and why a getaway was one corner. Five seconds was measured and it
// was unbeatable with company; 3.2 is a real gap to have to open and is beatable by driving.
// ...AND IT CLIMBS WITH THE STARS, like everything else here. One star has to stay the level you can
// get out of: the first cut of this gave a one-star cruiser the full hold and the standard driver
// spent 79 seconds unable to break contact and was arrested, at ONE star, which is not what the
// bottom of the ladder is for. HOLD_BY_STAR is the same shape as traffic.js's caps and budget and
// pursuit.js's PURSUIT_PACE - the low stars get a share of it and the top half gets all of it.
export const HOLD_NEAR=3.2, HOLD_FAR=1.45, HOLD_RANGE=52
export const HOLD_BY_STAR=[0,.55,.66,.76,.85,.93,1,1,1,1,1]
export function graceOf(gap,level=10){
 if(!(gap<HOLD_RANGE))return HOLD_FAR
 const k=HOLD_BY_STAR[Math.max(0,Math.min(HOLD_BY_STAR.length-1,level|0))]??1
 const near=HOLD_FAR+(HOLD_NEAR-HOLD_FAR)*k
 return HOLD_FAR+(near-HOLD_FAR)*Math.max(0,Math.min(1,(HOLD_RANGE-gap)/HOLD_RANGE))
}

// THE HELICOPTER: how far it can see from overhead, and how fast it flies (city/game.js moves it).
//
// 57 m/s is chosen against the cars rather than against a real machine: an ordinary saloon does 49.8
// on a road and the quickest thing in the game, a Nova, does 57.9 (city/pursuit.js's note has the
// measurements). So a helicopter closes on almost everything, is pulled away from by the very
// fastest, and is beaten outright by getting under a roof. That makes which car you are in matter
// to a getaway, which is the kind of difficulty worth having.
export const CHOPPER_EYE=132, CHOPPER_SPEED=57

function sighting(g,s,p){
 s.phase='chase';s.x=p.x;s.y=p.y;s.at=g.t
 const plan=searchPlan(g.level)
 s.radius=plan.radius;s.left=plan.left
 s.vehicle=g.players[0].car?.id??s.vehicle
 s.swap=false;s.hidden='';s.outside=false;s.air=false
}
export function updateHunt(g,cops,h,levels){
 const s=g.hunt,p=g.p
 if(!s||g.players.length!==1||!g.level||g.freeze||g.end||g.cinema)return
 if(s.phase==='free'){
  if(g.t<s.clearAt)return
  s.phase='patrol';s.vehicle=null;s.cover=''
 }
 if(g.t>=s.check){
  s.check=g.t+.18
  s.cover=shelter(g.world,p)
  // HOW CLOSE THEY WERE WHEN THEY LOST YOU - which is a question about the officer who actually HAD
  // you, and not about whoever happens to be nearby now. The first cut asked for the nearest cruiser
  // of any kind, and measured, that was unfair in a way the arithmetic hides: police spawn AHEAD of
  // you as well as behind (city/traffic.js), so with a dozen of them on the street somebody is always
  // inside the range, and a car that never saw you at all was extending a sighting made by a car
  // that was two streets away and gone. The standard driver could then not break contact at ONE STAR
  // in 120 s with a cruiser inside 12 m for 75 of them (tools/getaway.mjs), which is not difficulty,
  // it is a leash.
  //
  // So the gap is recorded at the last CONFIRMED sighting and left alone after it. Breaking the line
  // of sight of the car that has you is the counterplay; other cars turning up does not take it away.
  let witness=Infinity,eye=null
  for(const a of cops){
   if(!(a.hp>0)||!sees(g,a,p,s.cover))continue
   const d=Math.hypot(a.x-p.x,a.y-p.y);if(d<witness){witness=d;eye=a}
  }
  if(eye)s.eyeId=eye.id
  // ...and if nobody can see you, how far away the one who last could has got to. A car that is gone
  // from the street - wrecked, culled, left behind - holds nothing.
  const held=cops.find(a=>a.id===s.eyeId&&a.hp>0)
  s.gap=witness<Infinity?witness:held?Math.hypot(held.x-p.x,held.y-p.y):Infinity
  const seen=witness<Infinity||
   (g.foot||[]).some(f=>f.down<=0&&sees(g,f,p,s.cover))||
   g.cars.some(a=>(a.who==='air'||a.who==='sea')&&a.hp>0&&!s.cover&&Math.hypot(a.x-p.x,a.y-p.y)<64)
  if(seen){
   if(s.phase==='search'&&s.announced){
    g.emit('dispatch',{text:'Spotted again'});s.radioAfter=g.t+4
   }
   sighting(g,s,p)
  }else if(s.phase==='chase'&&g.t-s.at>graceOf(s.gap??Infinity,g.level)){
   s.phase='search';s.since=g.t;s.announced=false
  }
 }
 if(s.phase!=='search')return
 // A momentary obstruction still counts toward escape, but keep the
 // radio quiet until the search lasts long enough to act on.
 if(!s.announced&&g.t-s.since>=1&&g.t>=(s.radioAfter||0)){
  s.announced=true;g.emit('dispatch',{text:'Lose them · Leave the circle or hide'})
 }
 // THE HELICOPTER IS A SPOTTER, NOT SCENERY. From four stars city/game.js keeps a `g.chopper`, it is
 // drawn in both the flat view and the 3D one, and until now it did NOTHING to a manhunt: it never
 // produced a sighting, and during a SEARCH its own target was the hunt centre - the stale block you
 // were last seen on - rather than you. So the picture was a police helicopter hovering over the
 // wrong street while the player waited out a clock a hundred metres away.
 //
 // It does the job it is drawn doing now: while it is overhead and you are not under cover, it keeps
 // radioing your position in, and the search re-centres on what it radioed. That takes "drive out of
 // the circle" off the table at four stars and up, which is the lazy way out, and leaves every
 // deliberate one working - a garage or a tunnel is cover, and shelter() is what the air units
 // already had to respect in sees(). The radio says so, because a player has a right to know why
 // their getaway stopped working.
 //
 // It is not a leash: game.js flies it at a real speed, so a long run at the top of a quick car does
 // pull away from it, and `tx,ty` is where it last called in rather than where you are now.
 const eye=g.chopper
 if(eye&&!s.cover&&Math.hypot(eye.x-p.x,eye.y-p.y)<CHOPPER_EYE){
  s.x=eye.tx;s.y=eye.ty
  if(!s.air){s.air=true;g.emit('dispatch',{text:'Air support overhead · get out of sight'})}
 }else s.air=false
 s.outside=Math.hypot(p.x-s.x,p.y-s.y)>s.radius
 const car=g.players[0].car
 if(car&&s.vehicle!=null&&car.id!==s.vehicle)s.swap=true
 if(s.cover&&p.v<5)s.hidden=s.cover
 s.rate=(s.cover&&p.v<5?HIDE_RATE:s.outside?OUT_RATE:OPEN_RATE)+(s.swap?SWAP_RATE:0)
 // CAN A MANHUNT BE WON AT ALL? Robert: "i dont know if i really want the ability to lose the cops,
 // lets make it a checkmark in the develope options" (city/tune.js SWITCH.escape).
 //
 // With it off the search still RUNS - they lose sight of you, the circle goes up, hiding and
 // swapping cars still matter to whether they find you again - because that is the chase, and
 // taking it out would leave the police simply knowing where you are at all times, which is a worse
 // game than either option. What it stops is the search ever COMPLETING: the clock does not run
 // down, so the wanted level never comes off by getting away with it. You get out by being busted,
 // by dying, or by ending the run. city/escape.js huntLabel says so on the HUD rather than
 // counting down to something that cannot happen, which would be a lying meter.
 if(!switchOf('escape'))return
 s.left-=h*s.rate
 if(s.left>0)return
 s.wins++;s.phase='free';s.clearAt=g.t+10
 const level=g.level,cash=10+level*5+(s.hidden?10:0)+(s.swap?15:0)+(s.outside?5:0)
 g.coins+=cash;g.award(250*level,'Escape · +$'+cash)
 const style=[s.hidden,s.swap?'Car swap':'',s.outside?'Outran patrol':''].filter(Boolean).join(' + ')
 g.emit('dispatch',{text:(style||'Lost them')+' · 10s clear'})
 g.level=Math.max(1,level-1);g.heat=level===1?g.heat:levels[g.level];g.chopper=null
 g.spawn=1;g.event=Math.max(5,g.event);g.pressure=0
 for(const q of g.players)q.capture=0
 g.capture=0
}
export function huntLabel(s,t){
 if(s?.phase==='free')return 'Clear · '+Math.max(0,Math.ceil(s.clearAt-t))+'s'
 if(s?.phase!=='search')return ''
 // (air support overhead says so BEFORE "Searching": a player whose getaway has just stopped working
 //  is owed the reason, and the reason is the helicopter they can hear)
 const where=s.swap?'Car swap':s.cover||(s.outside?'Losing them':s.air?'Spotted from the air':'Searching')
 // No countdown when the search cannot be won - a meter that never reaches zero is a lie, and the
 // player has a right to know the rules they are playing under.
 if(!switchOf('escape'))return where+' · they will not give up'
 return where+' · '+Math.max(1,Math.ceil(s.left/s.rate))+'s'
}
// Search different streets around the last report. Do not consult the current car.
export function sweep(s,a,t){
 const free=s.phase==='free',angle=a.id*2.4+Math.floor((t-s.at)/3)*1.45
 const r=free?140:s.radius*(a.role==='Lead'?.33:.92)
 const x=s.x+r*Math.sin(angle),y=s.y+r*Math.cos(angle)
 return {x:Math.round(x/48)*48,y:Math.round(y/48)*48,speed:free?15:19}
}
export function intercept(g,a,p){
 if(p.v<12||p.deck||p.walker||a.deck||g.level<2)return
 const barrier=g.barrier?.parts.find(o=>!o.gone)
 if(barrier&&a.role==='Wing'&&Math.hypot(barrier.x-p.x,barrier.y-p.y)>22)
  return {x:barrier.x-p.vx*.33,y:barrier.y-p.vy*.33}
 if(a.role!=='Flank'&&a.role!=='Shadow')return
 const lead=a.role==='Flank'?2.3:1.4
 const x=Math.round((p.x+p.vx*lead)/48)*48,y=Math.round((p.y+p.vy*lead)/48)*48
 if((x-p.x)*p.vx+(y-p.y)*p.vy>0&&g.world.surface(x,y)==='road')return {x,y}
}

export function drawHunt(c,g,p){
 const s=g.hunt
 if(!s||!g.level||g.players.length!==1)return
 c.save()
 if(s.phase==='search'){
  c.beginPath();c.arc(s.x,s.y,s.radius,0,Math.PI*2)
  c.fillStyle='#ff923732';c.fill()
  c.strokeStyle='#ffba54';c.lineWidth=1.35;c.setLineDash([4,2]);c.stroke();c.setLineDash([])
  c.fillStyle='#ffbd55';c.fillRect(s.x-2,s.y-2,4,4)
 }
 if(s.phase==='search'||s.phase==='chase'){
  for(const b of g.world.chunks.values()){
   if(Math.abs(b.x+24-p.x)>100||Math.abs(b.y+24-p.y)>100)continue
   for(const o of b.items){
    if(o.type!=='tportal'&&o.type!=='garage')continue
    const x=o.x+(o.type==='garage'?12:0),y=o.y-(o.type==='garage'?15:0)
    c.strokeStyle='#102439';c.lineWidth=4;c.beginPath()
    c.moveTo(x-3,y-2);c.lineTo(x-3,y+2);c.lineTo(x+3,y+2);c.lineTo(x+3,y-2);c.stroke()
    c.strokeStyle='#50ffdc';c.lineWidth=2;c.stroke()
   }
  }
 }
 if(g.barrier){
  c.fillStyle='#ff5353'
  for(const o of g.barrier.parts)if(!o.gone)c.fillRect(o.x-o.w/2-1,o.y-o.l/2-1,o.w+2,o.l+2)
 }
 c.restore()
}

export function pursuitMusic(s,beat,level,note){
 const key=[73.42,73.42,87.31,65.41][Math.floor(beat/8)%4]
 if(s.phase==='search'){
  if(beat%4===0){note(key,.43,.1);note(key*2,.28,.04,.18,'triangle')}
  if(s.left<3&&beat%2===1)note(key*4,.09,.04)
 }else if(s.phase==='chase'){
  note(key*(beat%4===3?1.5:1),.18,.15,0,'triangle')
  if(beat%2===0)note(125,.19,.21,0,'sine',34)
  if(beat%4===2)note(235,.075,.034,0,'sawtooth',80)
  if(level>=2)note(key*[4,3,6,4][beat%4],.12,.04,.12,'triangle')
  if(level>=4)note(key*8,.055,.022,.05)
 }else if(s.phase==='free'){
  if(beat%8===0)for(const [i,f] of [146.83,220,293.66,349.23].entries())note(f,.76,.05,i*.17)
 }else return false
 return true
}
