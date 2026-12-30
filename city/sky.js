// Light and weather (driving.md: "light, weather and a performance budget"): the time of day and the weather, worked
// out from the seed and the run's clock alone - the same on every screen of an online game - and what they do to the
// picture (third.js lays a colour over the view, a veil for fog and lightning, and draws the lights at night).
//
//   the day    a run starts at four in the afternoon; an hour passes every 40 seconds (a day in 16 minutes):
//              golden hour about 17:30-19:00, dusk, night 21:00-05:00 (street lamps, windows, headlights lit),
//              dawn. Or pinned: noon, golden hour, night (prefs.tod)
//   weather    every 2.5 minutes it may change, fading over ~20 s: mostly clear; fog (more often on the coast
//              south of the start - breakwater.js); rain (wet roads: a little less grip on the tarmac - physics.js
//              - with runoff on trails too); a thunderstorm (rain, lightning, thunder). Or always clear (prefs.weather)
const HOUR=40,SEG=150
const sm=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
const hash=(s,n)=>{let h=Math.imul(s^Math.imul(n+7,2654435761),1274126177);h^=h>>>15;h=Math.imul(h,2246822519);return((h^h>>>13)>>>0)/4294967296}
const mixC=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t)
const hex=h=>[parseInt(h.slice(1,3),16)/255,parseInt(h.slice(3,5),16)/255,parseInt(h.slice(5,7),16)/255]
// the colour laid over the view through the day (multiplied: white leaves it as it is)
const DAY=[[0,'#6378b2'],[5,'#6378b2'],[6.2,'#e6c2c8'],[7.6,'#ffffff'],[16.6,'#ffffff'],[17.6,'#ffe2b8'],[18.6,'#ffc790'],[19.5,'#b98ea6'],[20.6,'#6378b2'],[24,'#6378b2']].map(([h,c])=>[h,hex(c)])
export const KINDS=['clear','fog','rain','storm']
export function hourOf(t,pin){return pin==='noon'?13:pin==='golden'?18.4:pin==='night'?23:(16+t/HOUR)%24}
// the weather at time t (and, near the coast, more fog): its kind and how strongly it's in (0..1)
export function weatherAt(seed,t,pin,coast=false){
 if(pin==='clear')return {kind:'clear',k:0}
 if(KINDS.includes(pin)&&pin!=='clear')return {kind:pin,k:1}
 const n=Math.floor(t/SEG),u=(t-n*SEG)/SEG,r=hash(seed^0x5ea7,n)
 // (the first stretch of every run clear)
 let kind=n===0?'clear':r<.58?'clear':r<.72?'fog':r<.88?'rain':'storm'
 if(kind==='clear'&&coast&&r>.48)kind='fog'
 return {kind,k:kind==='clear'?0:sm(Math.min(u,1-u)/.12)}
}
// Sample rain at a fixed patch of terrain, even when the patch was unloaded.
// The moving front is continuous through changes in the regional forecast.
export function localWeather(seed,t,pin,x,y,coast=false){
 const W=weatherAt(seed,t,pin,coast)
 if(pin==='changing'&&t>20){
  const cell=Math.sin(x/190+t/31+seed%91)+Math.cos(y/230-t/42)
  const k=sm((cell-1.24)/.62)*sm((t-20)/10)
  if(k>W.k)return {kind:'storm',k}
 }
 return W
}

// Triangular rainfall history. Water accumulates over a minute, with
// recent rain weighted most. A drizzle cannot fill the banks like a storm.
export function saturation(seed,t,pin,x,y){
 if(!pin||pin==='clear'||pin==='fog'||t<=0)return 0
 let total=0
 for(let i=0;i<12;i++){
  const age=i*5
  if(age>=t)break
  const w=localWeather(seed,t-age,pin,x,y)
  const rate=w.kind==='storm'?1:w.kind==='rain'?.65:0
  total+=rate*w.k*(23-i*2)*Math.min(1,(t-age)/5)
 }
 return total/144
}

export function mountainMist(seed,t,x,y,rain){
 const band=Math.sin(x/28+y/56+t*.094+seed%31)+.38*Math.cos(y/17-t*.13)
 return Math.min(.95,.13+sm((band+1.2)/2.4)*.58+.28*rain)
}

// everything the view needs at time t: the hour, the colour over it, how dark it is (night: 0..1, for the lights),
// the fog, the rain, a lightning flash
export function skyState(seed,t,prefs={},coast=false,location){
 const h=hourOf(t,prefs.tod),W=location?localWeather(seed,t,prefs.weather,location.x,location.y,coast):weatherAt(seed,t,prefs.weather,coast)
 const wet=location?saturation(seed,t,prefs.weather,location.x,location.y):0
 let i=0;while(i<DAY.length-2&&DAY[i+1][0]<=h)i++
 const [h0,c0]=DAY[i],[h1,c1]=DAY[i+1]
 let grade=mixC(c0,c1,sm((h-h0)/(h1-h0||1)))
 const night=h>=20.6||h<5?1:h<6.6?1-sm((h-5)/1.6):h>19.2?sm((h-19.2)/1.4):0
 const fog=W.kind==='fog'?W.k:W.kind==='storm'||W.kind==='rain'?W.k*.35:0
 const rain=W.kind==='rain'?W.k:W.kind==='storm'?W.k:0
 if(rain)grade=mixC(grade,grade.map(v=>v*.78),rain)
 if(fog)grade=mixC(grade,grade.map(v=>Math.min(1,v*.94+.04)),fog)
 // lightning: a few times a minute in a storm, two quick flashes
 let flash=0
 if(W.kind==='storm'&&W.k>.5){const s=Math.floor(t/7),f=t-s*7-hash(seed^0x7b1d,s)*5;if(hash(seed^0x11d,s)<.6&&f>0&&f<.5)flash=(f<.08||f>.18&&f<.28)?.85:0}
 return {time:t,hour:h,grade,night,fog,rain,wet,flash,kind:W.kind,k:W.k,thunder:flash>0}
}

// Horizon colours in linear light. Interpolate as the camera crosses a district boundary.
const air={
 city:[.66,.82,.93],coast:[.45,.88,.95],snow:[.81,.92,1],desert:[1,.71,.42],
 volcano:[.93,.44,.31],windmill:[.72,.9,.67],medieval:[.74,.68,.91],
 candy:[1,.67,.86],military:[.74,.78,.62],forest:[.53,.76,.68],
 // The bamboo forest: a monsoon haze, which is the one thing every photograph of this country has in
 // it - green-grey and bright rather than blue, because the air itself is full of water.
 bamboo:[.69,.84,.74]
}
export function atmosphere(st,region,previous){
 const h=st.hour,low=sm(1-Math.min(Math.abs(h-18.45)/1.85,Math.abs(h-6)/1.55))
 const cover=Math.min(1,st.rain*.86+st.fog*.37)
 const tint=air[region]||air.city
 const fade=previous?1-Math.exp(-Math.max(0,Math.min(.25,st.time-previous.time))*1.8):1
 const hue=previous?mixC(previous.hue,tint,fade):tint
 const gold=low*(1-cover)
 // Which golden hour this is. Dawn and dusk are not the same colour and never have been: the morning
 // one is cool and pink because the air is clean and the ground is cold, the evening one is orange
 // because the day's dust is still up in it. One number, 1 at dawn and 0 at dusk, so the sky can tell
 // them apart; it only matters where gold is non-zero, which is the two hours it describes.
 const dawn=sm((Math.abs(h-18.45)/1.85-Math.abs(h-6)/1.55)*1.4+.5)
 // The warm band thrown back down off the underside of the air by a city's own lights, after dark.
 // Nothing to do with the sun: it is strongest when the sky is darkest, and cloud cover makes it
 // worse rather than better, because the light has something low to bounce off.
 const glow=st.night*(.52+.48*cover)
 const horizon=mixC(mixC(hue,[1,.47,.25],gold),[.12,.16,.32],st.night)
 const haze=mixC(mixC(horizon,[.42,.51,.61],cover*(1-st.night*.8)),[.28,.16,.1],glow*.3)
 return {time:st.time,hue,gold,dawn,glow,cover,haze,sunHeight:.206+.73*sm(1-Math.abs(h-12.25)/6.5)}
}

// Where the moon is, as a direction. The sun's own arc (finish.js sunlight) half a day later, so the
// two are never in the same part of the sky and the moon is actually up when it is dark: low in the
// east at nine, overhead near midnight, sinking west before dawn. A moon pinned to one spot - which
// is what this sky had - is a lamp, not a moon, and you notice within a minute of driving.
export function moonlight(hour){
 const m=(hour+12)%24,a=Math.PI*Math.max(0,Math.min(1,(m-5.5)/14))
 return [Math.cos(a)*.42-.03,.07+Math.sin(a)*.92,-.9]
}
// How full it is: a quarter of a lunar month per in-game day, from the seed, so a world's moon is its
// own and it changes shape over a run rather than being the same disc every night. 0 is full.
export function moonPhase(seed,t){
 return Math.sin((seed%997)/997*Math.PI*2+t/(HOUR*24)*1.63)*1.45
}

// Camera response is based on measured motion, independent of throttle bindings.
export function ride(state,a,speed,dt,reduce){
 const prev=state.velocity??speed
 state.velocity=speed
 if(reduce){state.surge=state.bob=0;return}
 const accel=dt>0?(speed-prev)/dt:0
 const ease=1-Math.exp(-dt*6)
 const target=Math.max(-1,Math.min(1,accel/14))
 state.surge=(state.surge||0)+(target-(state.surge||0))*ease
 const spring=Math.max(-.18,Math.min(.18,(a.spring||0)*.85+(a.pitch||0)*.35))
 state.bob=(state.bob||0)+(spring-(state.bob||0))*(1-Math.exp(-dt*11))
}
