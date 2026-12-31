import {tires} from './tires.js'
import {roadLimit} from './physics.js'
import {clamp,smooth,WET} from './physics.js'
import {SPARK_CUBE} from './blast.js'
import {TUNE} from './tune.js'

// How many live particles the effect pool holds. third.js draws them from ONE instanced mesh of this
// many slots, so a bigger pool costs the compose loop rather than draw calls - but the pool is SHARED
// by dust, sparks, smoke and explosions and the oldest is dropped first, so anything that emits faster
// than its own effect is meant to last quietly evicts its own tail. tools/dustplume.mjs holds that
// arithmetic for the dust.
export const FX_POOL=240
// How often the wheel effects are asked for anything, in seconds. game.js runs that whole loop on its
// own interval rather than every frame, so a plume tuned "per frame" comes out three times thinner
// than it looks on paper at 60 fps. Anything reasoning about emission RATE has to read this, and
// tools/dustplume.mjs does - the first version of that check called wheelSpray 60 times and called it
// a second, which made every rate in it wrong by exactly this factor.
export const FX_TICK=.05

export const loose={rock:'#cfe2ea',ford:'#cefbff',dirt:'#e0a978',gravel:'#d6c4a6',sand:'#fff6e0',grass:'#d9caa0',mud:'#9c6540',snow:'#ffffff'}
// How hard each of those rattles the suspension, over the one figure they all used to share. Stone
// rattles, sand and snow swallow it, mud is a wallow. Only surfaces named in `loose` get any of it,
// which is what keeps a paved road at exactly nothing.
export const GRIT={rock:1.5,gravel:1.25,dirt:1,grass:.8,sand:.62,snow:.55,mud:.5,ford:.7}
// ONE colour is why the plume read as a single tan lump stuck to the back of the car: every puff the
// same value, overlapping into one silhouette with no edges anywhere inside it, so it hid the car
// instead of trailing off it. Dust is not one colour - the soil thrown off the tyre is the darkest of
// it and what hangs in the air is pale and catches the light - so each puff takes a SHADE of the
// surface. The shades are cut once per surface and kept: this runs twenty times a second.
// Each shade LIFTS toward the light and tilts a little warm or cool. Lifting only upward is not
// timidity: dust is paler than every ground it comes off (check 6 in tools/dustplume.mjs measures
// exactly that, ground colour by ground colour), and a shade darker than the surface vanishes into
// it - mud is the tight one, its dust only 69 apart from the mud it is thrown off. The warm/cool
// tilt is what carries the variety where the colour is already pale and lifting it runs into white.
const tint=(hex,lift,warm)=>'#'+[1,3,5].map((i,c)=>{
 const v=parseInt(hex.slice(i,i+2),16)/255,k=lift+(c===0?warm:c===2?-warm:0)
 return Math.round(clamp(k>0?v+(1-v)*k:v*(1+k),0,1)*255).toString(16).padStart(2,'0')
}).join('')
// WHICH WAY TO SHADE. Lifting works for a tan or a brown and does nothing at all for sand, whose
// dust is #fff6e0 - five lifts of that are five all but identical near-whites, which is how the first
// version of this passed its own colour check on grass and still drew sand as one flat lump. So the
// shades run away from whichever end the colour is already against: pale dust takes shadow, and
// everything else takes light. Darkening is the stronger of the two by eye, so it goes half as far.
const LIFT=[[0,0],[.11,.05],[.21,-.06],[.32,.06],[.44,-.05]]
const SHADES=new Map()
export function shades(col){
 let s=SHADES.get(col)
 if(!s){
  const lum=[1,3,5].reduce((m,i)=>m+parseInt(col.slice(i,i+2),16),0)/765
  // Shading downward also tilts COOL rather than warm, which is both what a shadow does and what
  // keeps a pale dust away from the warm sand or snow it is being thrown off - tilting it warm sent
  // sand's shades straight toward the ground colour, 34 apart from it.
  const k=lum>.85?-.5:1
  s=LIFT.map(([l,w])=>l||w?tint(col,l*k,k<0?-Math.abs(w):w):col)
  SHADES.set(col,s)
 }
 return s
}
// `rate` scales how much this car emits: 1 for the player, less for traffic, so the shared
// effect pool is not emptied by cars you are barely looking at.
// ===================================================================================== SPARKS
// WHAT A CAR THROWS WHEN IT GRINDS ALONG SOMETHING.
//
// Robert's reference, off a video of what makes a blocky driving game look real: "sparks, smoke,
// spray". Two of the three were here. Sparks were not, and the reason is worth keeping: the only
// thing in the game that threw anything on contact was game.js damage(), which ignores a hit under
// 7.25 m/s of CLOSING speed - and a scrape, by definition, has almost none. You could hold a car
// against a crash barrier at 70 mph down a whole street and the game drew nothing whatever.
//
// physics.js impulse() leaves the rub on the car (`a.rub`: where, how hard, 0..1). This empties it.
// Emptying rather than decaying is what keeps a scrape looking continuous and a single clout looking
// like one event: the contact is re-made every physics step while the two things are touching, so a
// real grind refills it twenty times a second and a glance refills it once.
//
// The sparks are CUBES, like everything else that burns in this world (city/blast.js): a handful of
// small bright ones thrown low and backwards off the contact, cooling through SPARK_CUBE as they go,
// with a short life so the shower reads as one thing rather than a trail. They carry no smoke flag,
// so third.js draws them at a fixed size instead of growing them - a spark that swells is a flare.
export const SPARK_FLOOR=.08
export function scrape(g,a,rate=1){
 const r=a.rub
 if(!r)return 0
 a.rub=null
 if(r.k<SPARK_FLOOR||a.hp<=0)return 0
 // the budget is applied BEFORE any floor: a dial at 0 has to mean none, and a Math.max(1,...)
 // wrapped round it quietly makes the lowest setting "one spark" instead
 const n=Math.round(r.k*8*rate*sparkBudget(TUNE.sparks))
 if(n<1)return 0
 const rnd=g.decoration
 for(let i=0;i<n;i++){
  // hottest first, cooling down the list, so one shower is a gradient and not a mixture
  const col=SPARK_CUBE[Math.min(SPARK_CUBE.length-1,(i*SPARK_CUBE.length/n)|0)]
  g.spray(r.x,r.y,col,1,.085+.075*r.k,false,r.z+.3)
  const f=g.fx.at(-1)
  // thrown back along the car's own travel, fanned, and only just off the ground
  f.vx=-a.vx*(.18+rnd()*.3)+(rnd()-.5)*5
  f.vy=-a.vy*(.18+rnd()*.3)+(rnd()-.5)*5
  f.vz=.6+rnd()*2.6
  f.dur=.16+rnd()*.26
 }
 return n
}
// The developer's knob on all three of these, read where they are counted. Written the way
// blast.js cubeBudget is, so that a tune.js without the entry leaves them exactly as shipped.
export const sparkBudget=v=>v==null?1:Math.max(0,v)
export function wheelSpray(g,a,rate=1){
 const wet=a.rainGrip??WET
 // the sparks come first: a car grinding down a barrier is doing it whatever its wheels are on, and
 // every branch below this line returns early for one surface or another
 scrape(g,a,rate)
 if(rate<1&&g.decoration()>rate)return
 // STANDING WATER THROWN OFF THE TYRES, which is the third of Robert's three and the one the game
 // had no version of at all: the wet branch below only ever fired when the car was already SLIDING,
 // so driving through a rainstorm in a straight line threw nothing. Four wheels rolling fast on a
 // wet road push a sheet of water out sideways and a fine mist up behind, and it is the strongest
 // single cue that the road is wet rather than merely dark.
 if(wet>.2&&!a.air&&!a.flip&&a.v>8&&['road','bridge','stone'].includes(a.surface)){
  const s=Math.sin(a.a),c=Math.cos(a.a),hard=Math.min(1,(a.v-8)/20)*wet
  const r=g.decoration
  if(r()<(.35+.6*hard)*sparkBudget(TUNE.sparks)){
   const side=r()<.5?-1:1
   const u=side*a.p.w*.44,v=-a.p.l*.36
   g.spray(a.x+c*u+s*v,a.y-s*u+c*v,hard>.6?'#dff0f8':'#c6dde9',1,.14+.2*hard,true,a.z+.12)
   const f=g.fx.at(-1)
   // out of the arch sideways and dragged along behind, not up: a sheet, not a plume
   f.vx=a.vx*.2+side*c*(1.4+r()*1.4);f.vy=a.vy*.2-side*s*(1.4+r()*1.4)
   f.vz=.3+r()*.7
   f.dur=.3+r()*.45
  }
 }
 if(a.slip>.38&&!a.air&&!a.flip&&['road','stone','bridge'].includes(a.surface)){
  const s=Math.sin(a.a),c=Math.cos(a.a),v=-a.p.l*.32
  for(const sign of [-1,1]){
   const u=sign*a.p.w*.39
   g.spray(a.x+c*u+s*v,a.y-s*u+c*v,wet>.4?'#a6c5d4':'#e9e7ef',1,.15+.26*a.slip,true,a.z+.15)
   const f=g.fx.at(-1)
   f.vx+=a.vx*.12+sign*c*.58;f.vy+=a.vy*.12-sign*s*.58
   f.dur=(.29+.45*a.slip)*(1-.45*wet)
   f.vz*=.65
  }
  // AND THE CLOUD LEFT STANDING IN THE ROAD. Everything above dies in under three quarters of a
  // second and goes with the car, so a long drift left a thin white dash on the tarmac and nothing
  // behind it - "smoke that lingers" was the one word of Robert's three that nothing in the game
  // did. This is the dust plume's own trick (further down this file) applied to tyre smoke: one fat
  // slow puff dropped a car's length BACK, barely moving, living four times as long. Far back on
  // purpose, because third.js grows a smoke particle as it ages and one dropped at the bumper ends
  // up a cube wider than the road between the camera and the car.
  //
  // Rain puts it out: a wet road makes spray, not smoke.
  if(a.slip>.62&&wet<.5&&g.decoration()<(.3+.5*a.slip)*sparkBudget(TUNE.sparks)){
   const r=g.decoration
   g.spray(a.x-s*a.p.l*1.15,a.y-c*a.p.l*1.15,'#dcd9e4',1,.42+.3*a.slip,true,a.z+.3+.3*r())
   const f=g.fx.at(-1)
   f.vx=a.vx*.06+(r()-.5)*1.3;f.vy=a.vy*.06+(r()-.5)*1.3
   f.vz=.18+r()*.4
   f.dur=(1.5+r()*.9)*(1-.6*wet)
  }
  return
 }
 const col=loose[a.surface]
 const floor=a.surface==='ford'?2:6
 if(!col||a.air||a.v<floor||a.flip)return
 const s=Math.sin(a.a),c=Math.cos(a.a),r=g.decoration
 const mud=a.surface==='mud',dust=!mud&&!['gravel','ford','rock'].includes(a.surface)
 const pal=shades(col)
 // 0 at the speed the plume starts, 1 by 26 m/s - and a slide throws far more than rolling does
 const hard=Math.min(1,(a.v-floor)/20)*(1+Math.min(1.1,(a.slip||0)*1.5))
 const back=-a.forward*.18
 for(const side of [-1,1]){
  const u=side*a.p.w*.43,v=-Math.sign(a.forward)*a.p.l*.34
  const x=a.x+c*u+s*v,y=a.y-s*u+c*v
  // the grit off the tyre itself: fast, low, thrown sideways out of the arch
  if(r()<.6+.4*hard){
   g.spray(x,y,pal[r()<.6?0:1],1,(dust?.2:.11)*(1+.8*hard),dust,a.z+.14)
   const f=g.fx.at(-1),kick=side*(1+r()*2)*(1+hard)
   f.vx=c*kick+s*back;f.vy=-s*kick+c*back;f.vz=1+r()*(dust?1.3:3)
   f.dur=.28+r()*.35
  }
  // the body of the plume: bigger, slower, rising - this is the part you actually read as a cloud
  if(dust&&hard>.3&&r()<.5*hard){
   g.spray(x-s*.9,y-c*.9,pal[1+((r()*3)|0)],1,.3+.34*hard,true,a.z+.26+.26*r())
   const f=g.fx.at(-1)
   f.vx=a.vx*.16+(r()-.5)*2.2;f.vy=a.vy*.16+(r()-.5)*2.2
   f.vz=.5+r()*1.1
   f.dur=.72+r()*.78*hard
  }
 }
 // and the cloud left hanging in the air behind you, which is what makes a dust trail a trail
 if(dust&&hard>.5&&r()<.38*hard){
  // further back than the body, because a smoke particle GROWS as it ages (third.js: size*(1+age*2.25))
  // and this is the one with the life to grow. At the old 3.3 m it passed 7 m across halfway through
  // its two and a half seconds, which put a cube wider than the road between the chase camera and the
  // car - the plume was not drawn too often, it was drawn far too big.
  g.spray(a.x-s*a.p.l*1.08,a.y-c*a.p.l*1.08,pal[2+((r()*3)|0)],1,.5+.48*hard,true,a.z+.4+.34*r())
  const f=g.fx.at(-1)
  f.vx=(r()-.5)*1.5;f.vy=(r()-.5)*1.5;f.vz=.22+r()*.5
  f.dur=1.25+r()*.85
 }
}
// Spring travel is relative to the wheels. Ground contact stays with the physics body.
export function ride(a,h,land){
 a.travel=((a.travel||0)+a.forward*h)
 const soft=(a.hd?.sway||1)*(tires[a.model]?.travel||1)
 // WHAT THE ROAD GIVES THE SUSPENSION TO BREATHE ON. On tarmac the spring had nothing to do at all -
 // `loose` has no entry for a road, so the only excitation in here was a sine on dirt, and measured
 // over 34 real streets at 30 m/s the body saw 0.000 g: it sat dead still, uphill, downhill and over
 // every crest in the game. What a car on a crowned, rutted, rolling road actually feels is its AXLES
 // rising and falling against the point under its middle, and physics.js axlePose() measures exactly
 // that, in metres, as `a.axleLift`.
 //
 // Only the CHANGE in it is ride. A steady offset is a camber you lean on, not a bump, so the slow
 // mean comes out - and what is left is millimetres on a downtown street and centimetres on a rolling
 // country road, which is how the same five lines make the countryside livelier than the city without
 // anything in them knowing which is which. Capped at 2 cm so no amount of terrain can turn this into
 // a bounce: GEOGRAPHY.md's rule is that elevation is not roughness, and this is where a car would
 // break it.
 const chord=a.air===0?(a.axleLift||0):0
 a.chordMean=(a.chordMean??chord)+(chord-(a.chordMean??chord))*Math.min(1,h*1.4)
 const breathe=clamp(chord-a.chordMean,-.02,.02)
 // OFF THE TARMAC it is meant to be irregular, and how irregular depends on what you are on: rock and
 // gravel rattle, sand and snow swallow it. Paved surfaces are not in `loose` at all, so every one of
 // them gets exactly nothing from this line - which is what keeps the two halves separate.
 const rough=loose[a.surface]&&a.air===0?Math.min(1,a.v/15)*(GRIT[a.surface]||1):0
 const road=breathe+rough*(.023*Math.sin(a.x*1.4+a.y*1.8)+.017*Math.cos(a.y*3-a.x))
 const k=225/soft
 let vel=(a.springV||0)-(land?Math.min(3.4,land*4):0)
 const y=a.spring||0
 vel+=((road+(a.air>.04?.08:0)-y)*k-vel*1.25*Math.sqrt(k))*h
 a.spring=clamp(y+vel*h,-.14,.11);a.springV=vel
 // One committed roll per jump, sized to the remaining flight time.
 if(!a.air||a.flip||a.hp<=0){a.roll=0;return}
 const j=a.jump
 if(!j||a.ramped)return
 const remaining=(a.vz+Math.sqrt(a.vz*a.vz+36*Math.max(0,a.z-(a.floor||0))))/18
 if(!j.rollDir&&a.ctrl.hand&&Math.abs(a.ctrl.turn)>.45&&remaining>.46&&a.v>9){
  j.rollDir=-Math.sign(a.ctrl.turn);j.elapsed=0;j.duration=Math.min(.76,remaining*.87)
 }
 if(j.rollDir){
  j.elapsed+=h
  const t=Math.min(1,j.elapsed/j.duration)
  a.roll=j.rollDir*Math.PI*2*(j.turns??1)*t*t*(3-2*t)
  j.rolled=t===1
  // a roll that does not come back to upright puts the car on its roof when it lands
  if(j.rolled&&(j.turns??1)%1!==0)a.flip=Math.max(a.flip||0,1.6)
 }
}
export function gearbox(g,p,h){
 if(!p.p||!['car','bike'].includes(p.p.cls)){g.transmission=null;g.shift=0;g.gear=1;g.rpm=900;return}
 if(g.transmission!==p||g.transmissionModel!==p.model){
  g.transmission=p;g.transmissionModel=p.model;g.shift=0
  g.gear=1+ [.26,.42,.6,.8].filter(r=>p.forward>roadLimit(p.p)*r).length
  g.rpm=900
 }
 const v=Math.abs(p.forward),fast=p.p.speed>=37,red=fast?8050:p.p.mass>2?4950:6600
 const ratios=[.27,.44,.62,.81,1.04],speed=roadLimit(p.p)
 let next=g.gear
 if(v>speed*ratios[next-1]*.94&&next<5)next++
 else if(next>1&&v<speed*ratios[next-2]*.76)next--
 if(p.forward<0)next=1
 if(g.shift<=0&&next!==g.gear&&!p.air&&(p.slip||0)<.63){
  const up=next>g.gear
  g.gear=next;g.shift=fast?.135:.21
  p.shiftLength=g.shift;p.clutch=g.shift;p.upshift=up
  g.emit('shift',{up})
 }
 p.clutch=Math.max(0,g.shift)
 const blip=p.clutch&&!p.upshift?540*Math.sin(Math.PI*p.clutch/p.shiftLength):0
 const rpm=900+blip+(red-900)*v/(speed*ratios[g.gear-1])+p.gas*320+(p.slip||0)*780
 g.rpm=smooth(g.rpm,clamp(rpm,850,red),h*15)
 p.driveGear=g.gear;p.rev=g.rpm/red
}
export function impact(g,a,n,hp,deltaV=0){
 const dx=n.x-a.x,dy=n.y-a.y,s=Math.sin(a.a),c=Math.cos(a.a)
 a.dent=(dx*c-dy*s<0?'L':'R')+(dx*s+dy*c>0?'F':'B')
 // Only a strike near an axle loads the steering or sidewall. Use the
 // change in speed from the impulse so glancing at speed is survivable.
 const side=(dx*c-dy*s)*2/a.p.w,end=(dx*s+dy*c)*2/a.p.l
 if(a.hp>0&&a.p.kind!=='tank'&&Math.abs(end)>.34&&Math.abs(side)>.25){
  const load=deltaV*Math.min(1,Math.abs(side)*1.35)/Math.sqrt(a.p.armor)
  if(end>0&&load>8){
   // Opposing knocks push back against the bend. A small hit must
   // never reverse the entire accumulated offset.
   const bend=(a.rackDamage||0)+Math.sign(side)*Math.min(1,(load-8)/12)
   a.rackDamage=clamp(bend,-1,1)
  }
  if(load>=14&&!a.flat)a.flat=a.dent
 }
 const dents=a.crush??={}
 dents[a.dent]=Math.min(3,(dents[a.dent]||0)+(hp-a.hp>=25?2:1))
 if(a.hp<68)a.glass=Math.max(a.glass||0,1-a.hp/100)
 if(hp>=45&&a.hp<45){
  g.spray(n.x,n.y,'#46505c',1,.26,false,a.z+.8)
  const part=g.fx.at(-1)
  part.panel=true;part.dur=2.4;part.vx+=a.vx*.36;part.vy+=a.vy*.36
  g.spray(n.x,n.y,'#bde7fb',9,.13,false,a.z+1)
 }
}
