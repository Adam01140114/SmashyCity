// Local visual state only. Never advance physics or consume the world's RNG.
const clamp=x=>Math.max(0,Math.min(1,x))
export function prepare(s,g,focus){
 if(!s.frights||s.session!==g.life){
  s.session=g.life
  s.frights=new Map()
 }
 for(const [id,r] of s.frights)if(g.t-r.last>1)s.frights.delete(id)
 s.threats=[]
 for(const a of g.cars){
  if(a.parked||a.deck||a.z>1.7||a.hp<=0||Math.abs(a.x-focus.x)>65||Math.abs(a.y-focus.y)>65)continue
  const speed=Math.hypot(a.vx,a.vy)
  if(!(speed>6))continue
  s.threats.push({a,speed,x:a.vx/speed,y:a.vy/speed})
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
  const side=Math.abs(lateral)<.22?(n%2?1:-1):Math.sign(lateral)
  const reach=margin<.9?1.78-margin*.69+.15*(n%4):.35+.13*(n%4)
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
   const delay=Math.min(.025*(n%5),Math.max(0,a.eta*.25))
   r={x,y,dx,dy,at:g.t+delay,last:g.t,near:a.near,hold:1.25+(n%7)*.095}
   s.frights.set(n,r)
   const distance=Math.hypot(x-s.focus.x,y-s.focus.y)
   if(a.near&&distance<26&&g.t>=(g.life.nextCry??0)){
    g.life.nextCry=g.t+1.35+(n%6)*.16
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
