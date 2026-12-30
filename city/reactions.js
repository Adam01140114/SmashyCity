// Local visual state only. Never advance physics or consume the world's RNG.
const clamp=x=>Math.max(0,Math.min(1,x))
export function prepare(s,g,focus){
 if(!s.frights||s.session!==g.life){
  s.session=g.life
  s.frights=new Map()
  s.struck=new Map()
 }
 for(const [id,r] of s.frights)if(g.t-r.last>1)s.frights.delete(id)
 for(const [id,k] of s.struck)if(g.t-k.at>DOWN+UP)s.struck.delete(id)
 s.threats=[]
 for(const a of g.cars){
  if(a.parked||a.deck||a.z>1.7||a.hp<=0||Math.abs(a.x-focus.x)>65||Math.abs(a.y-focus.y)>65)continue
  const speed=Math.hypot(a.vx,a.vy)
  if(!(speed>6))continue
  s.threats.push({a,speed,x:a.vx/speed,y:a.vy/speed})
 }
}

// Being hit by a car.
//
// Robert: "ALSO YOU SHOULD BE ABLE TO RUN OVER NPC'S AND WILDLIFE AND SEE THEM FALL OVER/RAG DOLL".
// Until now you could not: a figure on a pavement would DODGE a car (alarm/react above) but nothing
// could ever touch it, because the crowds are drawn rather than simulated - there is no entity to
// knock over, only an index `n` and a position handed to the renderer each frame.
//
// So a knock-down is kept the same way a flinch is: a small record keyed by that index, holding when
// it was hit and which way, and the renderer topples the figure out of it. Same rule as the top of
// this file - LOCAL VISUAL STATE ONLY. Nothing here moves a car, scores a point or consumes the
// world's RNG, so a second viewport in split screen recomputes exactly the same fall rather than
// disagreeing with the first.
export const DOWN=1.5      // seconds spent toppling and sliding
export const UP=2.6        // and lying there afterwards before the figure is let go
// A strike needs real speed behind it: at a crawl a car NUDGES somebody, and a figure that falls over
// every time a taxi rolls past at walking pace makes the street look broken rather than dangerous.
const KILL=7
// WHO IS BEING HIT, AS A NUMBER.
//
// Two agents found this independently, an hour apart, and it is worth the space.
//
// The jitter below - how far this particular body is thrown, and which way it spins - is a modulo of
// the knock-down's key, so that two people caught by one car do not land in identical poses. A crowd
// figure keys on its INDEX, which is a number, and that worked. An ANIMAL keys on a NAME, because a
// drawn animal has no index to use - '3,4/deer0', from knocked() in city/happenings.js.
//
// `'3,4/deer0' % 4` is NaN. So `push` was NaN and dx/dy came back NaN, and a NaN box is not dropped
// on the way out: streets.js guards the instance count and third.js guards `w<=0`, which NaN is not.
// It reaches the InstancedMesh as a NaN matrix and rasterises nothing.
//
// Which is the exact opposite of what was asked for. Run over a deer and it did not fall over - it
// DISAPPEARED. Every animal in the game blinked out of existence the moment a car touched it: deer,
// sheep, camels, reindeer and cattle, for as long as any of them have been in the world.
// tools/knockdown.mjs could not see it, because it reads the source for the wiring rather than
// driving a car through one.
//
// So the key is reduced to a number here, once, rather than every caller being asked to pass one.
// A number passes through untouched, so no pedestrian moves by a millimetre.
const vary=n=>{
 if(typeof n==='number')return n
 let h=0
 for(let q=0;q<n.length;q++)h=(Math.imul(h,31)+n.charCodeAt(q))>>>0
 return h
}
export function struck(s,g,x,y,n){
 const was=s.struck.get(n)
 if(!was){
  for(const v of s.threats){
   const a=v.a
   if(v.speed<KILL)continue
   const dx=x-a.x,dy=y-a.y
   if(Math.abs(dx)>6||Math.abs(dy)>6)continue
   // the car's own box, not a circle round it: a long car clips people its centre is nowhere near
   const c=Math.cos(a.a),si=Math.sin(a.a)
   const lx=dx*c-dy*si, ly=dx*si+dy*c
   if(Math.abs(lx)>a.p.w/2+.34||Math.abs(ly)>a.p.l/2+.34)continue
   // thrown the way the car was going, a little outward from where it struck, and spun by which
   // side of the bonnet caught them
   const side=Math.sign(lx||1)
   const who=vary(n)
   const push=v.speed*(.09+.02*(who%4))
   s.struck.set(n,{at:g.t,ux:v.x,uy:v.y,sx:-si*side,sy:-c*side,push,
    spin:side*(1.6+(who%5)*.5),hard:Math.min(1,(v.speed-KILL)/16)})
   break
  }
 }
 const k=s.struck.get(n)
 if(!k)return
 const age=g.t-k.at
 if(age<0||age>DOWN+UP){s.struck.delete(n);return}
 // the topple: upright to flat over the first third of a second, then sliding to a stop
 const tilt=Math.min(1,age/.34)
 const slide=1-Math.exp(-age*3.1)
 const d=k.push*slide*(1+.6*k.hard)
 // a short hop off the bonnet before gravity takes over, bigger the harder they were hit
 const hop=Math.max(0,Math.sin(Math.min(1,age/.42)*Math.PI))*.55*k.hard
 const fade=age>DOWN+UP-.6?Math.max(0,(DOWN+UP-age)/.6):1
 return {
  dx:k.ux*d+k.sx*d*.28, dy:k.uy*d+k.sy*d*.28,
  tilt:tilt*Math.PI*.5,            // 0 upright, PI/2 flat on the ground
  ux:k.ux, uy:k.uy,                // the direction they go down in
  z:hop, spin:k.spin*slide, age, fade, hard:k.hard
 }
}
function alarm(s,g,x,y,n){
 if(Math.abs(x-s.focus.x)>44||Math.abs(y-s.focus.y)>44)return
 let best=0,escape
 for(const v of s.threats){
  const dx=x-v.a.x,dy=y-v.a.y
  if(Math.abs(dx)>27||Math.abs(dy)>27)continue
  const forward=dx*v.x+dy*v.y,lateral=dx*v.y-dy*v.x
  const eta=(forward-v.a.p.l*.5)/v.speed
  if(forward<-.4||eta>.85)continue
  const margin=Math.abs(lateral)-v.a.p.w*.5
  if(margin>1.85)continue
  const urgency=(2-margin)/(1+Math.max(0,eta))
  if(urgency<=best)continue
  best=urgency
  const side=Math.abs(lateral)<.22?(vary(n)%2?1:-1):Math.sign(lateral)
  const reach=margin<.9?1.78-margin*.69+.15*(vary(n)%4):.35+.13*(vary(n)%4)
  escape={x:side*v.y*reach,y:-side*v.x*reach,near:margin<.9,eta,driver:v.a.who==='player'}
 }
 return escape
}
export function react(s,g,x,y,n){
 let r=s.frights.get(n)
 if(r&&Math.hypot(r.x-x,r.y-y)>5)r=null
 if(!r||g.t-r.at>1.7){
  const a=alarm(s,g,x,y,n)
  if(a){
   // Try the pavement in either direction before settling for a flinch.
   let dx=0,dy=0
   for(const j of [0,.58,-.58]){
    const u=a.x+j*a.y,v=a.y-j*a.x
    for(const k of [1,.62,.3]){
     if(Math.hypot(u*k,v*k)<=Math.hypot(dx,dy))break
     if(g.world.clear({x,y},{x:x+u*k,y:y+v*k},.29)){
      dx=u*k;dy=v*k;break
     }
    }
    if(dx===a.x&&dy===a.y)break
   }
   const delay=Math.min(.025*(vary(n)%5),Math.max(0,a.eta*.25))
   r={x,y,dx,dy,at:g.t+delay,last:g.t,near:a.near,hold:1.25+(vary(n)%7)*.095}
   s.frights.set(n,r)
   const distance=Math.hypot(x-s.focus.x,y-s.focus.y)
   if(a.near&&distance<26&&g.t>=(g.life.nextCry??0)){
    g.life.nextCry=g.t+1.35+(vary(n)%6)*.16
    g.emit('startle',{dx:x-s.focus.x,dy:y-s.focus.y,n,gain:(1-distance/34)*(a.driver?1:.58)})
   }
  }
 }
 if(!r)return
 r.last=g.t;r.x=x;r.y=y
 const age=g.t-r.at
 if(age<0)return
 if(age>r.hold&&g.cars.some(a=>!a.deck&&a.z<2&&Math.abs(x-a.x)<2.4&&Math.abs(y-a.y)<2.4))r.hold=age+.15
 const out=clamp(age/(r.near?.39:.26)),back=clamp((age-r.hold)/1.1)
 if(back===1){s.frights.delete(n);return}
 const k=(1-(1-out)**2)*(1-back*back*(3-2*back))
 return {dx:r.dx*k,dy:r.dy*k,arms:clamp(age*12)*clamp((.97-age)*2),run:out<1||back>0,turn:back>0?-1:1}
}

// Voiced onset and two moving vowel resonances for a short spatial "hey!".
export function cry(audio,d,pan){
 const c=audio.ctx,t=c.currentTime,v=c.createOscillator(),amp=c.createGain(),p=c.createStereoPanner()
 p.pan.value=pan
 amp.connect(p).connect(audio.master)
 const pitch=175+d.n%119,len=.31+.04*(d.n%4)
 v.type='sawtooth'
 v.frequency.setValueAtTime(pitch,t)
 v.frequency.exponentialRampToValueAtTime(pitch*1.48,t+.085)
 v.frequency.exponentialRampToValueAtTime(pitch*.86,t+len)
 for(const [f,end] of [[720,390],[1660,2230],[2850,2960]]){
  const b=c.createBiquadFilter()
  b.type='bandpass';b.Q.value=5
  b.frequency.setValueAtTime(f,t+.09)
  b.frequency.linearRampToValueAtTime(end,t+len)
  v.connect(b).connect(amp)
 }
 amp.gain.setValueAtTime(0,t)
 amp.gain.linearRampToValueAtTime(.48*d.gain,t+.04)
 amp.gain.linearRampToValueAtTime(.36*d.gain,t+len*.65)
 amp.gain.linearRampToValueAtTime(0,t+len)
 v.start(t);v.stop(t+len+.01)
}
