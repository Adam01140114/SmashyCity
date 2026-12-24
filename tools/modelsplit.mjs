// SPLITTING THE PROPS SO THE RENOVATION CAN BE WORKED IN PARALLEL.
//
// Robert approved the renovation order and asked for it to be swarmed. It could not be: every prop
// in the game was drawn by one 1,434-line function in city/models.js, so "one agent per category"
// meant six agents editing one file - which is slower than one agent editing it, and can lose work
// outright when two of them write at once.
//
// So the props move out by category into city/models-*.js, one file per category in
// city/catalogue.js, each joining the same dispatch chain every other model file already uses.
//
// THE DANGER THIS CHECK EXISTS FOR. The chain asks each model function in turn and the FIRST one to
// say yes wins; the rest are never asked. So a branch that is COPIED rather than CUT does not throw,
// does not warn, and does not look wrong in a diff - one of the two copies simply never draws again,
// and which one depends on the order of a line nobody reads. Renovate the dead copy and your work
// vanishes with no error anywhere.
//
// tools/typenames.mjs already catches two chain FUNCTIONS claiming one name, and the category files
// are registered with it. What it cannot see is the tail of prop() inside models.js, which is not a
// chain function - it is the `else if` ladder at the end. That is the gap, and it is exactly where a
// half-finished move leaves its copy. This check closes it.
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'fs'

const dir=new URL('../city/',import.meta.url)
const read=f=>readFileSync(new URL(f,dir),'utf8')
const FILES=readdirSync(dir).filter(f=>/^models-.*\.js$/.test(f))

// 1. the files exist and are wired in. A category file nobody calls is a renovation nobody sees.
{
 assert(FILES.length>=4,'only '+FILES.length+' category file(s) under city/models-*.js - the props '
  +'have not been split, so the renovation is still one agent at a time')
 const models=read('models.js')
 for(const f of FILES){
  const fn=read(f).match(/export function (\w+)\s*\(/)
  assert(fn,f+' exports no model function')
  const list=models.match(/const CATEGORY=\[([^\]]*)\]/)
  assert(list,'city/models.js no longer has the CATEGORY list - nothing says which category files '
   +'the chain asks, so a file can be added and never drawn from')
  assert(list[1].split(',').map(x=>x.trim()).includes(fn[1]),
   'city/models.js never asks '+fn[1]+'() from '+f+'. The file would sit there looking renovated and '
   +'nothing in the game would draw from it')
  assert(models.includes("from './"+f.replace(/\.js$/,'.js')+"'"),'models.js does not import '+f)
 }
 // and the chain has to be asked BEFORE the tail, or the tail answers first and the files are dead
 const call=models.indexOf('CATEGORY.some')
 const tail=models.indexOf("const {type:t,w,l,h,style:s}=o")
 assert(call>0&&tail>0&&call<tail,'the category files are asked AFTER the old ladder in prop(), so '
  +'every type still in the ladder wins and the new files never draw')
}

// 2. NOTHING IS CLAIMED TWICE. This is the whole point.
{
 const models=read('models.js')
 const tail=models.slice(models.indexOf("const {type:t,w,l,h,style:s}=o"))
 const ladder=new Set([...tail.matchAll(/t===['"]([a-zA-Z]+)['"]/g)].map(m=>m[1]))
 assert(ladder.size>20,'the check can no longer tell which types the tail of prop() draws - it found '
  +ladder.size+', and it must not pass by finding nothing')
 for(const f of FILES){
  const mine=[...read(f).matchAll(/t===['"]([a-zA-Z]+)['"]/g)].map(m=>m[1])
  for(const t of mine)
   assert(!ladder.has(t),"'"+t+"' is claimed by "+f+" AND still in the else-if ladder at the end of "
    +'models.js. It was COPIED, not cut. One of the two will never draw again, nothing will throw, '
    +'and renovating the dead one loses the work silently')
 }
}

// 3. and no two category files claim the same name either - typenames.mjs covers this, but it only
//    sweeps the types the WORLD currently makes, and a renovation can land before its placement does
{
 const seen=new Map()
 for(const f of FILES)for(const m of read(f).matchAll(/t===['"]([a-zA-Z]+)['"]/g)){
  const t=m[1]
  assert(!seen.has(t),"'"+t+"' is claimed by both "+seen.get(t)+' and '+f)
  seen.set(t,f)
 }
}

// 4. every category file names its category and points at the standard, because six agents given
//    "make it more detailed" with nothing written down return six house styles
for(const f of FILES){
 const src=read(f)
 assert(/RENOVATION\.md/.test(src),f+' does not point at RENOVATION.md, which is the only thing '
  +'making several agents\u2019 work look like one game')
 assert(/catalogue\.js/.test(src),f+' does not say which category in city/catalogue.js it is')
}

// 5. THE PALETTE. Robert set it at five to ten colours per model: below five a renovated model comes
//    out as one colour with detail scratched into it, above ten it stops reading as one object.
//    Counted by actually BUILDING each model rather than by reading its source, because a colour in
//    a list is not a colour on screen - a box with a zero width draws nothing, and a branch behind a
//    condition that never fires is a palette that does not exist.
{
 class Shape{scale(){return this}translate(){return this}}
 globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
  Color:class{setStyle(){return this}convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
 const {prop}=await import('../city/models.js')
 const {World}=await import('../city/world.js')
 // real placed items, so each model is built at the size and style the world actually gives it
 const B=48,w=new World(413),eg=new Map()
 for(let i=-20;i<=20&&eg.size<400;i+=2)for(let j=-20;j<=20;j+=2){
  let c;try{w.stream(i*B,j*B,0);c=w.at(i*B,j*B)}catch(e){continue}
  if(c)for(const o of c.items||[])if(o.type&&!eg.has(o.type))eg.set(o.type,{...o})
 }
 const rec=()=>{const m={ox:0,oy:0,oz:0,n:0,cols:new Set(),
  box(x,y,z,bw,bl,bh,col){if(col&&bw>0&&bl>0){m.n++;m.cols.add(String(col).slice(0,7))}},
  line(col){if(col)m.cols.add(String(col).slice(0,7))},poly(col){if(col)m.cols.add(String(col).slice(0,7))},
  text(){},pose(){},tri(){},quad(){},cyl(){},geometry(){return null},texts:[]};return m}
 const thin=[]
 for(const f of FILES)for(const m2 of read(f).matchAll(/t===['"]([a-zA-Z]+)['"]/g)){
  const t=m2[1],o=eg.get(t)
  if(!o)continue                      // not placed in the swept area; nothing honest to measure
  const r=rec();prop(r,{...o,x:0,y:0,z0:0,g:0,base:0})
  assert(r.n>0,t+' is claimed by a category file and draws nothing at all')
  thin.push([t,r.cols.size,r.n])
  assert(r.cols.size>=5,t+' is renovated into a category file but uses only '+r.cols.size+' colour(s) '
   +'across '+r.n+' boxes. Robert set the palette at five to ten: below five it reads as one colour '
   +'with detail scratched into it (RENOVATION.md)')
  assert(r.cols.size<=10,t+' uses '+r.cols.size+' colours. Above ten it stops reading as one object. '
   +'If this model genuinely wants more - a market stall, a fairground - say so where you write it')
 }
 globalThis.__palette=thin
}

const moved=FILES.reduce((n,f)=>n+[...read(f).matchAll(/t===['"][a-zA-Z]+['"]/g)].length,0)
const models=read('models.js')
const left=new Set([...models.slice(models.indexOf("const {type:t,w,l,h,style:s}=o"))
 .matchAll(/t===['"]([a-zA-Z]+)['"]/g)].map(m=>m[1])).size
const pal=globalThis.__palette||[]
console.log('model split: '+FILES.length+' category files in the chain, '+moved+' model(s) moved out '
 +'so far, '+left+' still in the else-if ladder at the end of models.js - none claimed in two places'
 +(pal.length?' · renovated so far: '+pal.map(([t,c,n])=>t+' '+n+' boxes/'+c+' colours').join(', '):''))
