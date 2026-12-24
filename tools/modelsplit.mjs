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
  assert(models.includes(fn[1]+'(m,o)'),'city/models.js never calls '+fn[1]+'() from '+f
   +'. The file would sit there looking renovated and nothing in the game would draw from it')
  assert(models.includes("from './"+f.replace(/\.js$/,'.js')+"'"),'models.js does not import '+f)
 }
 // and the chain call has to come BEFORE the tail, or the tail answers first and the category files
 // are dead code
 const call=models.indexOf('natureModel(m,o)')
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

const moved=FILES.reduce((n,f)=>n+[...read(f).matchAll(/t===['"][a-zA-Z]+['"]/g)].length,0)
const models=read('models.js')
const left=new Set([...models.slice(models.indexOf("const {type:t,w,l,h,style:s}=o"))
 .matchAll(/t===['"]([a-zA-Z]+)['"]/g)].map(m=>m[1])).size
console.log('model split: '+FILES.length+' category files in the chain, '+moved+' model(s) moved out '
 +'so far, '+left+' still in the else-if ladder at the end of models.js - none claimed in two places')
