#!/usr/bin/env node
// TOOL - buried boxes, reported by the SOURCE LINE that drew them. Same detector as tools/buried.mjs
// (same sampling, same 0.97 threshold, same world examples), with two things added, because
// "#6e6367 at x,y,z 11.51 0 4.49" does not tell you which `B(...)` to go and look at:
//
//   1. every box carries the city/models-*.js line that drew it, taken from a stack trace, so a
//      finding reads "models-volcanic.js:214  buried at 16 of 16 positions, 8 boxes a build";
//   2. the world sweep that finds one real placed example of each type is CACHED, because it is
//      100 seconds of the 103 this takes and it does not change between runs.
//
//   node tools/buriedrock.mjs volcano glassflow      the lines that drew the buried boxes
//   node tools/buriedrock.mjs --sum volcano          one line per model: buried / total
//   node tools/buriedrock.mjs --why volcano          and WHICH lines' boxes are covering them
//   node tools/buriedrock.mjs --fresh ...            re-sweep the world instead of using the cache
//
// It is a TOOL and not a check for the same reason buried.mjs is: it reports faults that predate it.
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'fs'
import {tmpdir} from 'os'
class Shape{scale(){return this}translate(){return this}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{setStyle(){return this}convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {prop}=await import('../city/models.js')

const args=process.argv.slice(2)
const sum=args.includes('--sum'),fresh=args.includes('--fresh'),why=args.includes('--why')
const want=args.filter(a=>!a.startsWith('--'))

// in the OS temp directory, not in the repository: a cache that lives in the tree is a thing every
// agent has to remember not to commit
const cacheDir=new URL('file://'+tmpdir()+'/smashy-buriedrock/')
// THE NAME CARRIES THE SWEEP. The examples below are whatever the sweep found, so a cache written by
// the old every-other-chunk sweep is a different answer to the same question - and on a machine that
// already had one, widening the sweep would have changed nothing at all. Change the sweep, change this
// name.
const cacheFile=new URL('buried-examples-413-stride1.json',cacheDir)
let eg
if(!fresh&&existsSync(cacheFile)){eg=new Map(Object.entries(JSON.parse(readFileSync(cacheFile,'utf8'))))}
else{
 const {World,B}=await import('../city/world.js')
 const w=new World(413);eg=new Map()
 // STRIDE 1 ON BOTH AXES (was i+=2, j+=2, both from -56 - the same mistake copied by hand into
 // buried.mjs, buriedbuilt.mjs, buriedfarm.mjs and buriedrock.mjs, which share no helper). This sweep
 // exists to hold ONE REAL PLACED EXAMPLE OF EVERY TYPE, and an even stride from an even start never
 // visited a road row: a side street is mod(j,4)===1, an intersection mod(j,6)===3, a level crossing
 // mod(j,18)===13 (city/roads.js), all odd. Anything placed only at a crossing was therefore missing
 // from the list of types this file checks, and a model that is never built is never found broken.
 // 1 shares no factor with any period this world declares (2,3,4,6,9,13,18,40), so it can be neither
 // blind nor biased to any of them. tools/alias.mjs is what checks that.
 for(let i=-56;i<=56;i+=1)for(let j=-56;j<=56;j+=1){
  let c;try{w.stream(i*B,j*B,0);c=w.at(i*B,j*B)}catch(e){continue}
  if(c)for(const o of c.items||[])if(o.type&&!eg.has(o.type))eg.set(o.type,{...o})
 }
 try{mkdirSync(cacheDir,{recursive:true});writeFileSync(cacheFile,JSON.stringify(Object.fromEntries(eg)))}catch(e){}
}

// the recorder, plus the stack frame of whoever called box()
const siteOf=()=>{
 const st=(new Error()).stack.split('\n')
 for(const ln of st){const m=/(city\/models[^:)]*\.js):(\d+)/.exec(ln);if(m)return m[1].split('/').pop()+':'+m[2]}
 return '?'
}
const rec=()=>({ox:0,oy:0,oz:0,c:0,ax:0,ay:0,out:[],
 box(x,y,z,bw,bl,bh,col){if(col&&bw>0&&bl>0){const q=[x,y,z,bw,bl,bh,String(col)];q.site=siteOf();this.out.push(q)}},
 line(){},poly(){},text(){},pose(){},tri(){},quad(){},cyl(){},geometry(){return null},texts:[]})

const inside=(q,x,y,z)=>{const e=1e-4
 return x>=q[0]-q[3]/2-e&&x<=q[0]+q[3]/2+e&&y>=q[1]-q[4]/2-e&&y<=q[1]+q[4]/2+e
  &&z>=q[2]-e&&z<=q[2]+Math.max(q[5],0)+e}
const N=+(process.env.BURIED_N||12)
function hidden(list){
 const out=[],E=.004
 list.forEach((q,i)=>{
  if(q[3]<=0||q[4]<=0||q[5]<=0)return
  const x0=q[0]-q[3]/2,y0=q[1]-q[4]/2,z0=q[2],hgt=Math.max(q[5],0)
  let n=0,cov=0
  const by=new Map()
  const at=(x,y,z)=>{n++;for(let j=0;j<list.length;j++)if(j!==i&&inside(list[j],x,y,z)){
   cov++;by.set(list[j].site,(by.get(list[j].site)||0)+1);return}}
  for(let a=0;a<N;a++)for(let b=0;b<N;b++){
   const u=(a+.5)/N,v=(b+.5)/N
   at(x0-E,y0+q[4]*u,z0+hgt*v);at(x0+q[3]+E,y0+q[4]*u,z0+hgt*v)
   at(x0+q[3]*u,y0-E,z0+hgt*v);at(x0+q[3]*u,y0+q[4]+E,z0+hgt*v)
   at(x0+q[3]*u,y0+q[4]*v,z0+hgt+E)
  }
  if(cov/n>.97){q.by=[...by].sort((a,b)=>b[1]-a[1]).map(([s,c])=>s+' x'+c).join(', ');out.push(q)}
 })
 return out
}

let totalBuried=0,totalBoxes=0
for(const [type,o] of eg){
 if(want.length&&!want.includes(type))continue
 const bySite=new Map();let worst=0,boxes=0,built=0
 for(let g=0;g<16;g++){
  const r=rec(),at={...o,x:g*3.25+.25,y:(g%4)*5.5+.5,z0:0,g:0,base:0}
  try{prop(r,at)}catch(e){continue}
  if(!r.out.length)continue
  built++;boxes=Math.max(boxes,r.out.length)
  const b=hidden(r.out);worst=Math.max(worst,b.length)
  for(const q of b){
   const k=q.site
   if(!bySite.has(k))bySite.set(k,{n:0,pos:0,ex:null})
   const e=bySite.get(k);e.n++;if(!e.ex)e.ex=q
  }
  for(const k of new Set(b.map(q=>q.site)))bySite.get(k).pos++
 }
 totalBuried+=worst;totalBoxes+=boxes
 // a model asked for by name is always reported, buried or clean, so the box count can be read off a
 // before and an after. Without a name it lists only the ones with something wrong.
 if(!worst){if(want.length)console.log(type.padEnd(14)+String(boxes).padStart(3)+' boxes · clean');continue}
 console.log(type.padEnd(14)+String(boxes).padStart(3)+' boxes · worst '+worst+' buried')
 if(sum)continue
 for(const [site,e] of [...bySite].sort((a,b)=>b[1].n-a[1].n))
  console.log('   '+site.padEnd(26)+'buried at '+String(e.pos).padStart(2)+'/'+built+' positions, '
   +(e.n/Math.max(1,e.pos)).toFixed(1)+' boxes a build   eg '+e.ex[6]+' w,l,h '+e.ex.slice(3,6).map(v=>+v.toFixed(2)).join(' ')
   +(why?'\n      covered by '+e.ex.by:''))
}
console.log('\nworst-position buried boxes across the models asked for: '+totalBuried+' of '+totalBoxes)
