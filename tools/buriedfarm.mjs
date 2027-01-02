#!/usr/bin/env node
// TOOL - what the buried-box work on the farm, garden, sweets and campfire models actually saved,
// in boxes drawn per sweep of the world rather than in boxes per model. tools/buried.mjs says how
// many of a MODEL's boxes can never be seen; this says how many the WORLD draws, which is the number
// that costs a phone anything: a model placed 226 times is worth eight of a model placed twice.
//
//   node tools/buriedfarm.mjs                 the models this file was written for
//   node tools/buriedfarm.mjs hay cupcake     any list of types
//
// It counts what seed 413 places over the same +-56 chunk sweep buried.mjs uses, and multiplies by
// the box count the model draws, so the two can be read side by side. It asserts nothing and goes
// red on nothing: it is a measuring stick, which is why it is a TOOL and not a check.
import {readFileSync,readdirSync} from 'fs'
class Shape{scale(){return this}translate(){return this}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{setStyle(){return this}convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {prop}=await import('../city/models.js')
const {World,B}=await import('../city/world.js')

const MINE=['hay','cow','cotton','scarecrow','trough','bale','cupcake','gumdrop','candycane',
 'icecream','lollipop','tulipbed','vergeBloom','gardenBed','hedgewreck','roseArch','planterRow',
 'tires','sled','bench','pylon','campfire']
const want=process.argv.slice(2).filter(a=>!a.startsWith('--'))
const types=new Set(want.length?want:MINE)

const w=new World(413),eg=new Map(),count=new Map()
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
 if(!c)continue
 for(const o of c.items||[]){
  if(!o.type||!types.has(o.type))continue
  count.set(o.type,(count.get(o.type)||0)+1)
  if(!eg.has(o.type))eg.set(o.type,{...o})
 }
}

const rec=()=>({ox:0,oy:0,oz:0,c:0,ax:0,ay:0,out:[],
 box(x,y,z,bw,bl,bh,col){if(col&&bw>0&&bl>0)this.out.push(1)},
 line(){},poly(){},text(){},pose(){},tri(){},quad(){},cyl(){},geometry(){return null},texts:[]})

const rows=[]
for(const [type,o] of eg){
 let boxes=0
 for(let g=0;g<16;g++){
  const r=rec()
  try{prop(r,{...o,x:g*3.25+.25,y:(g%4)*5.5+.5,z0:0,g:0,base:0})}catch(e){continue}
  boxes=Math.max(boxes,r.out.length)
 }
 if(boxes)rows.push({type,boxes,placed:count.get(type)||0})
}
rows.sort((a,b)=>b.boxes*b.placed-a.boxes*a.placed)
let drawn=0
console.log('model            boxes   placed        drawn')
for(const r of rows){
 drawn+=r.boxes*r.placed
 console.log(r.type.padEnd(16)+String(r.boxes).padStart(5)+String(r.placed).padStart(9)
  +String(r.boxes*r.placed).padStart(13))
}
for(const t of types)if(!eg.has(t))console.log(t.padEnd(16)+'    -        0            0   (not placed in the sweep)')
console.log('\n'+rows.length+' type(s) placed, '+drawn+' boxes drawn per sweep of seed 413.')
