import assert from 'node:assert/strict'
import {atmosphere,skyState,ride} from '../city/sky.js'
const sky=(tod,weather='clear',time=0)=>skyState(413,time,{tod,weather})
const noon=atmosphere(sky('noon'),'city')
const evening=atmosphere(sky('golden'),'city')
assert(evening.gold>.95&&evening.sunHeight<noon.sunHeight)
assert(atmosphere(sky('golden','storm'),'coast').gold<.05)
assert.equal(sky('night','rain').rain,1)
assert.equal(sky('noon','fog').fog,1)
assert.equal(sky('noon').rain,0)
const hues=new Set()
for(const region of ['city','snow','forest','military','medieval','candy','windmill','desert','volcano','coast']){
 const goal=atmosphere(sky('noon'),region)
 hues.add(goal.hue.join())
 let fade=noon
 for(let i=1;i<=240;i++){
  const st=atmosphere(sky('noon','clear',i/60),region,fade)
  assert(st.haze.every((v,k)=>Math.abs(v-fade.haze[k])<.025))
  fade=st
 }
 assert(fade.hue.every((v,k)=>Math.abs(v-goal.hue[k])<.001))
}
assert.equal(hues.size,10)
for(let seed=1;seed<=24;seed++){
 let prev=0
 for(let i=0;i<1920;i++){
  const s=skyState(seed,i*.5)
  assert(Math.abs(prev-s.rain)<.05)
  assert(atmosphere(s,'city').haze.every(v=>v>=0&&v<=1))
  prev=s.rain
 }
}
for(const fps of [15,30,60,120]){
 const S={},a={spring:.13,pitch:.06}
 for(let i=0;i<=fps;i++)ride(S,a,14*i/fps,1/fps,false)
 assert(S.surge>.98&&S.surge<=1&&S.bob>0&&S.bob<=.18)
 for(let i=0;i<=fps;i++)ride(S,a,14-14*i/fps,1/fps,false)
 assert(S.surge<-.98)
 ride(S,a,40,1/fps,true)
 assert.equal(S.surge,0);assert.equal(S.bob,0)
}
console.log('Cinematic lighting, 10 palettes, weather transitions and camera response passed')
