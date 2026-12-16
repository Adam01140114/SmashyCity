import assert from 'node:assert/strict'
import {sunlight,tiers,reflection,verge} from '../city/finish.js'
import {skyState,atmosphere} from '../city/sky.js'
for(let i=0;i<24*60;i++){
 const s=sunlight(i/60)
 assert(s.every(Number.isFinite)&&s[1]>0)
}
assert(sunlight(7)[0]>0&&sunlight(18)[0]<0)
assert(sunlight(12)[1]>sunlight(18)[1])
const painted=[]
const ctx={createLinearGradient:()=>({addColorStop(){}}),fillRect(...rect){assert(rect.every(Number.isFinite));painted.push(rect)}}
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const probe=reflection({CanvasTexture:class {},Vector3:class {fromArray(v){this.v=v;return this} normalize(){}}})
const f={x:0,y:0}
const o={x:3,y:11,type:'shop',block:true,w:10,l:9,h:6,style:1}
const b={...f,items:[o],rural:true}
const g={t:1,seed:413,world:{chunks:new Map([[1,b]]),surface:()=> 'grass'}}
for(const graphics of ['high','balanced','low']){
 const st=skyState(413,g.t,{tod:'night',weather:'rain'})
 st.graphics=graphics;st.air=atmosphere(st,'city')
 painted.length=0
 probe.refresh(g,f,st)
 assert.equal(probe.uniforms.uTier.value,tiers[graphics])
 const count=painted.length
 assert(graphics==='low'?count===0:count>3)
 probe.refresh(g,f,st)
 assert.equal(painted.length,count)
 let blades=0
 verge({sky:st,count:0,box(...args){assert(args.every(Number.isFinite));blades++}},g,b,123,24,()=>1)
 assert.equal(blades===0,graphics==='low')
}
console.log('Sun cycle, nearby reflection map, update throttling and graphics presets passed')
