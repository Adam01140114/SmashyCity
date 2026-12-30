#!/usr/bin/env node
// TOOL - the buried-box detector for the two TREE model files, variant-complete and line-numbered.
//
// WHY A SECOND ONE. tools/buried.mjs is the shared detector and its measurement is what
// PERFORMANCE.md quotes, but it keeps ONE example per type, and its own header says that a detector
// which builds one variant of a model proves nothing about the rest. `pine` has three completely
// different bodies in city/models-trees.js - redwood, amber and fir - and buried.mjs measures
// whichever of the three the sweep met first. `willowrow` has a snow variant. So this builds EVERY
// variant of every type the two tree files claim, keyed on the fields those files actually read
// (grove, snow, rise), and it counts how many of each the world places so the waste can be weighted.
//
// It also says WHICH LINE drew the buried box, by capturing a stack trace at each box() call. That
// is the whole difference between "oak has fifteen" and "oak line 121 is one of them", and it is why
// this exists as well as the shared tool rather than instead of it.
//
//   node tools/buriedtrees.mjs              every variant of every tree type, with line numbers
//   node tools/buriedtrees.mjs oak pine     just these types
//   node tools/buriedtrees.mjs --quiet      the per-type totals only
//
// The geometry test is buried.mjs's, deliberately unchanged: sample a grid just outside each of a
// box's five visible faces (the floor is left out - nothing here is looked at from below ground) and
// ask whether each sample sits inside another box. Over 97% covered and the box can never be seen.
import {readFileSync,readdirSync} from 'fs'
class Shape{scale(){return this}translate(){return this}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{setStyle(){return this}convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {prop}=await import('../city/models.js')
const {World,B}=await import('../city/world.js')

const args=process.argv.slice(2)
const quiet=args.includes('--quiet')
const want=args.filter(a=>!a.startsWith('--'))

// the types the two tree files claim, read out of the files themselves so a new branch is covered
// without anybody remembering to add it here
const dir=new URL('../city/',import.meta.url)
const MINE=new Set()
for(const f of ['models-trees.js','models-trees2.js'])
 for(const m of readFileSync(new URL(f,dir),'utf8')
  .replace(/\/\*[\s\S]*?\*\//g,'').split('\n').map(l=>{const i=l.indexOf('//');return i<0?l:l.slice(0,i)}).join('\n')
  .matchAll(/t===['"]([a-zA-Z]+)['"]/g))MINE.add(m[1])
const types=want.length?want.filter(t=>MINE.has(t)):[...MINE]
if(want.length)for(const t of want)if(!MINE.has(t))console.log('not a tree-file type: '+t)

// EVERY VARIANT THE WORLD PLACES, with how many of each. The key is the fields the two files branch
// on, plus the rounded size, because a 50 m redwood and a 12 m one are different shapes.
const w=new World(413),variants=new Map(),placed=new Map()
const STEP=+(process.env.BT_STEP||2),SPAN=+(process.env.BT_SPAN||56)
for(let i=-SPAN;i<=SPAN;i+=STEP)for(let j=-SPAN;j<=SPAN;j+=STEP){
 let c;try{w.stream(i*B,j*B,0);c=w.at(i*B,j*B)}catch(e){continue}
 if(!c)continue
 for(const o of c.items||[]){
  if(!o.type||!MINE.has(o.type))continue
  placed.set(o.type,(placed.get(o.type)||0)+1)
  const k=[o.type,o.grove||'',o.snow?1:0,Math.round(o.h),Math.round((o.w||0)*10),o.style|0].join('/')
  if(!variants.has(k))variants.set(k,{...o,__k:k})
 }
}

// the recorder, with a stack trace per box so the report can name the line that drew it
const rec=()=>({ox:0,oy:0,oz:0,c:0,ax:0,ay:0,out:[],
 box(x,y,z,bw,bl,bh,col){if(col&&bw>0&&bl>0){
  const st=(new Error().stack||'').split('\n').slice(2).map(s=>{
   const m=/models-trees2?\.js:(\d+):/.exec(s);return m?('models-trees'+(s.includes('trees2')?'2':'')+'.js:'+m[1]):null
  }).find(Boolean)
  this.out.push([x,y,z,bw,bl,bh,String(col),st||'?'])}},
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
  const at=(x,y,z)=>{n++;for(let j=0;j<list.length;j++)if(j!==i&&inside(list[j],x,y,z)){cov++;return}}
  for(let a=0;a<N;a++)for(let b=0;b<N;b++){
   const u=(a+.5)/N,v=(b+.5)/N
   at(x0-E,y0+q[4]*u,z0+hgt*v);at(x0+q[3]+E,y0+q[4]*u,z0+hgt*v)
   at(x0+q[3]*u,y0-E,z0+hgt*v);at(x0+q[3]*u,y0+q[4]+E,z0+hgt*v)
   at(x0+q[3]*u,y0+q[4]*v,z0+hgt+E)
  }
  if(cov/n>.97)out.push({col:q[6],at:q[7],i,box:q.slice(0,6).map(v=>+v.toFixed(2))})
 })
 return out
}

// PER LINE, OVER EVERY VARIANT AND EVERY POSITION - the number the decision actually turns on.
// A box that is buried at the worst position of the worst variant may be perfectly visible on the
// next tree along, and deleting that one takes a box off a silhouette somebody can see. So --lines
// tallies, for each source line, how many of all (variant x position) builds draw it and how many
// bury it: 100% is a box that is never visible anywhere and can be deleted, anything less is a box
// whose placement is wrong rather than whose existence is.
const lines=new Map()
const byType=new Map()
for(const [k,o] of variants){
 if(!types.includes(o.type))continue
 let worst=[],boxes=0,where=null
 for(let g=0;g<16;g++){
  const r=rec(),at={...o,x:g*3.25+.25,y:(g%4)*5.5+.5,z0:0,g:0,base:0}
  try{prop(r,at)}catch(e){continue}
  if(!r.out.length)continue
  boxes=Math.max(boxes,r.out.length)
  const b=hidden(r.out)
  const bi=new Set(b.map(h=>h.i))
  r.out.forEach((q,i)=>{
   const key=o.type+'  '+q[7]
   let e=lines.get(key);if(!e)lines.set(key,e={drawn:0,buried:0})
   e.drawn++;if(bi.has(i))e.buried++
  })
  if(b.length>worst.length){worst=b;where=[at.x,at.y]}
 }
 if(!boxes)continue
 if(!byType.has(o.type))byType.set(o.type,[])
 byType.get(o.type).push({k,boxes,worst,where,o})
}
if(args.includes('--lines')){
 const rows=[...lines].filter(([,e])=>e.buried).sort((a,b)=>b[1].buried/b[1].drawn-a[1].buried/a[1].drawn)
 console.log('line                                 builds   buried   share')
 for(const [key,e] of rows)
  console.log(key.padEnd(38)+String(e.drawn).padStart(6)+String(e.buried).padStart(9)
   +(100*e.buried/e.drawn).toFixed(1).padStart(8)+'%')
 console.log('')
}

let totalWorst=0,totalWeighted=0
const names=[...byType.keys()].sort((a,b)=>{
 const m=v=>Math.max(...byType.get(v).map(r=>r.worst.length));return m(b)-m(a)})
for(const t of names){
 const rows=byType.get(t).sort((a,b)=>b.worst.length-a.worst.length)
 const peak=rows[0].worst.length
 const n=placed.get(t)||0
 console.log('\n'+t+'  ('+rows.length+' variant'+(rows.length===1?'':'s')+' placed, '+n+' in the swept area)'
  +'  worst variant draws '+rows[0].boxes+' boxes, '+peak+' never visible')
 totalWorst+=peak;totalWeighted+=peak*n
 if(quiet)continue
 for(const r of rows){
  if(!r.worst.length){console.log('  '+r.k.padEnd(26)+r.boxes+' boxes  clean');continue}
  console.log('  '+r.k.padEnd(26)+r.boxes+' boxes  '+r.worst.length+' buried  (built at '
   +r.where.map(v=>v.toFixed(2)).join(',')+')')
  for(const h of r.worst)
   console.log('      #'+String(h.i).padStart(3)+'  '+h.at.padEnd(22)+h.col
    +'  x,y,z '+h.box.slice(0,3).join(' ')+'   w,l,h '+h.box.slice(3).join(' '))
 }
}
console.log('\nburiedtrees: '+variants.size+' variant(s) of '+byType.size+' tree type(s), each built at 16 positions, '
 +N+'x'+N+' samples a face · '+totalWorst+' buried boxes across the worst variant of each type · '
 +totalWeighted+' drawn per sweep of the world at the placement counts above.')
