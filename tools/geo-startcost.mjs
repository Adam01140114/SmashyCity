// TOOL, not a check - the suite skips it (it takes arguments / is an instrument).
// TOOL. What freshstart.mjs actually times - startSpot() - with THIS agent's terrain layers in and out,
// in the same process, alternating, on two trees that differ in city/terrain.js and nothing else.
// Cold every time: a fresh module graph per call, because terrain.js memoises grids and corners and a
// second run over the same chunks is ~35x cheaper (PERFORMANCE.md).
const A=process.env.A||'..'   // the tree to compare against (a copy with the old terrain.js in it)
const Bq=process.env.B||'..'  // this tree
async function once(root,seed){
 const c='?cold='+Math.random()
 const W=await import(root+'/city/world.js'+c), S=await import(root+'/city/start.js'+c)
 const t=process.hrtime.bigint()
 const w=new W.World(seed); S.startSpot(w,seed)
 return Number(process.hrtime.bigint()-t)/1e6
}
const SEEDS=[413,8490804,99991]
const ta=[],tb=[]
for(const seed of SEEDS)for(let r=0;r<3;r++){ta.push(await once(A,seed));tb.push(await once(Bq,seed))}
let z=0;const c0=process.hrtime.bigint()
for(let k=0;k<20000000;k++)z+=Math.sqrt(k%977)
const cpu=Number(process.hrtime.bigint()-c0)/1e6
const med=a=>{a=a.slice().sort((p,q)=>p-q);return a[a.length>>1]}
const f=a=>a.map(v=>Math.round(v)).join(' ')
console.log('startSpot(), cold, 3 seeds x 3:')
console.log('  before this agent\'s layers: median '+med(ta).toFixed(0)+' ms  min '+Math.min(...ta).toFixed(0)+'  ('+f(ta)+')')
console.log('  as shipped (memoised):      median '+med(tb).toFixed(0)+' ms  min '+Math.min(...tb).toFixed(0)+'  ('+f(tb)+')')
console.log('  ratio of medians '+(med(tb)/med(ta)).toFixed(2)+'x,  of minima '+(Math.min(...tb)/Math.min(...ta)).toFixed(2)+'x')
console.log('  cpu probe '+cpu.toFixed(0)+' ms (a fixed arithmetic loop: if this is huge the Mac is busy, not the code)')
