// Light and weather (driving.md: "light, weather and a performance budget"): the time of day and the weather, worked
// out from the seed and the run's clock alone - the same on every screen of an online game - and what they do to the
// picture (third.js lays a colour over the view, a veil for fog and lightning, and draws the lights at night).
//
//   the day    a run starts at four in the afternoon; an hour passes every 40 seconds (a day in 16 minutes):
//              golden hour about 17:30-19:00, dusk, night 21:00-05:00 (street lamps, windows, headlights lit),
//              dawn. Or pinned: noon, golden hour, night (prefs.tod)
//   weather    every 2.5 minutes it may change, fading over ~20 s: mostly clear; fog (more often on the coast
//              south of the start - breakwater.js); rain (wet roads: a little less grip on the tarmac - physics.js
//              - only there, not off it); a thunderstorm (rain, lightning, thunder). Or always clear (prefs.weather)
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
// everything the view needs at time t: the hour, the colour over it, how dark it is (night: 0..1, for the lights),
// the fog, the rain, a lightning flash
export function skyState(seed,t,prefs={},coast=false){
 const h=hourOf(t,prefs.tod),W=weatherAt(seed,t,prefs.weather,coast)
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
 return {hour:h,grade,night,fog,rain,flash,kind:W.kind,k:W.k,thunder:flash>0}
}
