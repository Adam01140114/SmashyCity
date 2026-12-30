// EXAMPLE SWEEP WIDENED to +-56 (30 Dec). This gathers one placed example of each model, and at
// +-20 it reached neither the desert nor the valley woods of seed 413 - so every model in those
// places was SKIPPED. Not failed: skipped, silently, with the run green and the only trace being a
// name absent from a list. Two agents hit it on the same afternoon and both correctly declined to
// widen a shared instrument mid-flight, so it is done here, once.
//
// The step stays 2. It is the REACH that was wrong, not the resolution.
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
import {SWEEP} from './sweep.mjs'

const dir=new URL('../city/',import.meta.url)
const raw=f=>readFileSync(new URL(f,dir),'utf8')
// COMMENTS ARE NOT CODE. Every pattern below hunts for `t==='something'`, and the agents working in
// these files write good comments - which means they quote the very code this check is looking for.
// One of them explained in prose why `t==='house'` is safe to claim, and this check reported house as
// claimed twice in one file. Punishing a comment for describing the code is the fastest way to teach
// everybody to stop writing them, so: strip them first, and read only what runs.
const strip=src=>src.replace(/\/\*[\s\S]*?\*\//g,'').split('\n')
 .map(l=>{const i=l.indexOf('//');return i<0?l:l.slice(0,i)}).join('\n')
const read=f=>strip(raw(f))
// Two kinds of file match models-*.js and they join DIFFERENT dispatch lists, so asking the same
// question of both is how this check started failing on perfectly good work: the vehicle files were
// reported as "never asked" because the check looked for them in CATEGORY, which is for props.
//   models-v-*.js  -> vehicles, asked from the VEHICLE list inside auto()
//   models-*.js    -> props,    asked from the CATEGORY list inside prop()
const ALL=readdirSync(dir).filter(f=>/^models-.*\.js$/.test(f))
const VFILES=ALL.filter(f=>/^models-v-/.test(f))
const FILES=ALL.filter(f=>!/^models-v-/.test(f))

// 1. the files exist and are wired in. A category file nobody calls is a renovation nobody sees.
{
 assert(FILES.length>=4,'only '+FILES.length+' category file(s) under city/models-*.js - the props '
  +'have not been split, so the renovation is still one agent at a time')
 const models=read('models.js')
 for(const f of FILES){
  const names=[...read(f).matchAll(/export function (\w+)\s*\(/g)].map(m=>m[1])
  assert(names.length,f+' exports no function at all')
  const list=models.match(/const CATEGORY=\[([^\]]*)\]/)
  assert(list,'city/models.js no longer has the CATEGORY list - nothing says which category files '
   +'the chain asks, so a file can be added and never drawn from')
  const want=new Set(list[1].split(',').map(x=>x.trim()))
  assert(names.some(n=>want.has(n)),'city/models.js never asks any of '+names.join(', ')+' from '+f
   +'. The file would sit there looking renovated and nothing in the game would draw from it')
  assert(models.includes("from './"+f.replace(/\.js$/,'.js')+"'"),'models.js does not import '+f)
 }
 // and the chain has to be asked BEFORE the tail, or the tail answers first and the files are dead
 const call=models.indexOf('CATEGORY.some')
 const tail=models.indexOf("const {type:t,w,l,h,style:s}=o")
 assert(call>0&&tail>0&&call<tail,'the category files are asked AFTER the old ladder in prop(), so '
  +'every type still in the ladder wins and the new files never draw')
}

// 1b. the vehicle files, held to their own list for the same reasons
{
 const models=read('models.js')
 const list=models.match(/const VEHICLE=\[([^\]]*)\]/)
 assert(list,'city/models.js no longer has the VEHICLE list, so nothing says which vehicle files '
  +'auto() asks - a file can be added and never drawn from')
 // ANY export of the file may be the one in the list, not just the first. A file is free to export a
 // helper above its model function - models-v-cars.js exports carShape() before carsVehicle() - and
 // reading only the first export reported a perfectly wired file as "never asked".
 const asked=new Set(list[1].split(',').map(x=>x.trim()))
 for(const f of VFILES){
  const names=[...read(f).matchAll(/export function (\w+)\s*\(/g)].map(m=>m[1])
  assert(names.length,f+' exports no function at all')
  assert(names.some(n=>asked.has(n)),'city/models.js never asks any of '+names.join(', ')+' from '+f
   +'. The file would sit there looking renovated and nothing in the game would draw from it')
  assert(models.includes("from './"+f+"'"),'models.js does not import '+f)
 }
 // The chain must be the FIRST thing auto() does, or anything auto() still handles itself wins and
 // the new files never draw. Measured inside auto()'s own body - looking for the old class dispatch
 // anywhere in models.js was wrong twice over: it can appear in a comment, and once every vehicle
 // has moved out the dispatch is GONE, which is the work finishing, not the check's premise failing.
 //
 // AND IT FOLLOWS A DELEGATION, because this check went red for hours without the game being wrong.
 // `auto()` was wrapped - `return this.wrecked(a,()=>this.autoDraw(a,t,detail))`, which is how a
 // destroyed vehicle stopped being served its showroom mesh - and the dispatch moved into
 // `autoDraw`. The check was still reading `auto()`, found a body with no chain in it, and reported
 // "auto() does not ask the VEHICLE chain at all" about a game that asks it on the next line down.
 // A red light nobody can act on is worse than no light: the thing this actually guarantees - that
 // the chain is asked BEFORE anything handles a class itself - went unchecked the whole time.
 //
 // So: when a method's whole body is one `return`, follow EVERY method of this class it names and
 // measure in whichever one does the dispatch. Every one, not the first - the real wrapper is
 // `return this.wrecked(a,()=>this.autoDraw(a,t,detail))`, where the work is handed over as a
 // callback and the first name in the line is the wrapper, not the worker. Following only the
 // first lands in `wrecked()` and reports a fault there instead.
 //
 // This does not make the check tautological. Finding the chain is not the thing being asserted -
 // the ORDER is, and that runs on whichever body is landed in. If no path reaches the chain the
 // failure names every method that was searched, which is the message that would have saved the
 // hours this cost.
 const bodyOf=name=>{
  const at=models.indexOf(' '+name+'(')
  if(at<0)return null
  const b=models.slice(at),e=b.indexOf('\n }\n')
  return b.slice(0,e<0?2000:e)
 }
 const CHAIN=/for\(const f of VEHICLE\)/
 const seen=[]
 const follow=(name,hop)=>{
  const body=bodyOf(name)
  if(!body||seen.includes(name)||hop>3)return null
  seen.push(name)
  if(CHAIN.test(body))return body
  // a wrapper: one statement, a return, naming other methods of this class
  const one=body.replace(/^[^\n]*\n/,'').trim()
  if(!/^return\b/.test(one))return null
  for(const m of one.matchAll(/this\.(\w+)\s*\(/g)){
   const got=follow(m[1],hop+1)
   if(got)return got
  }
  return null
 }
 assert(bodyOf('auto'),'city/models.js has no auto() at all')
 const inside=follow('auto',0)
 assert(inside,'none of '+seen.map(n=>n+'()').join(', ')+' asks the VEHICLE chain. auto() was '
  +'followed through every method it hands off to and the dispatch is in none of them, so a vehicle '
  +'file could claim a class and never draw')
 const chain=inside.indexOf('for(const f of VEHICLE)')
 const own=inside.search(/if\((?:cls|a\.p\.(?:cls|kind))===/)
 assert(own<0||chain<own,'auto() handles a vehicle class itself BEFORE asking the VEHICLE chain, so '
  +'that class wins and the file that claims it never draws')
}

// 2. NOTHING IS CLAIMED TWICE. This is the whole point.
{
 const models=read('models.js')
 const tail=models.slice(models.indexOf("const {type:t,w,l,h,style:s}=o"))
 const ladder=new Set([...tail.matchAll(/t===['"]([a-zA-Z]+)['"]/g)].map(m=>m[1]))
 // REBASED, for the same reason typenames.mjs's guard had to be. This used to insist the ladder held
 // more than twenty names, on the grounds that a check finding nothing passes at nothing. But the
 // ladder DRAINING is the work succeeding - it is down to single figures now - so that guard was
 // guaranteed to fire the moment the split finished, and a guard that fires on success is a guard
 // somebody deletes. What it was protecting is "this check can still see the models": count them
 // wherever they live.
 const claimed=new Set()
 for(const f of FILES)for(const m2 of read(f).matchAll(/t===['"]([a-zA-Z]+)['"]/g))claimed.add(m2[1])
 const visible=ladder.size+claimed.size
 assert(visible>100,'only '+visible+' model types visible in total - '+ladder.size+' left in the '
  +'ladder and '+claimed.size+' across '+FILES.length+' category files. The patterns have stopped '
  +'matching how models are declared, so this check would find no duplicates because it can see no '
  +'models, which is the one way it fails silently')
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
 // TWO FILES, not two branches. A file is free to claim one type several times with different
 // guards - models-trees.js has `t==='pine'&&o.grove==='redwood'`, then amber, then plain pine
 // falling through - and that is ordinary code whose author can see all three at once. The danger
 // this check exists for is two SEPARATE files claiming a name: the chain picks whichever it asks
 // first and the other silently never draws, and nobody reading either file can tell.
 const seen=new Map()
 for(const f of FILES)for(const m of read(f).matchAll(/t===['"]([a-zA-Z]+)['"]/g)){
  const t=m[1]
  assert(!seen.has(t)||seen.get(t)===f,"'"+t+"' is claimed by both "+seen.get(t)+' and '+f
   +'. One of them will never draw, and which one depends on the order of a line nobody reads')
  seen.set(t,f)
 }
}

// 4. every category file names its category and points at the standard, because six agents given
//    "make it more detailed" with nothing written down return six house styles
for(const f of FILES){
 assert(/RENOVATION\.md/.test(raw(f)),f+' does not point at RENOVATION.md, which is the only thing '
  +'making several agents\u2019 work look like one game')
 assert(/catalogue\.js/.test(raw(f)),f+' does not say which category in city/catalogue.js it is')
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
 const {streetProp}=await import('../city/curb.js')
 const {World}=await import('../city/world.js')
 // real placed items, so each model is built at the size and style the world actually gives it
 const B=48,w=new World(413),eg=new Map()
 // STEP 1, NOT 2 - A TYPE THIS SWEEP NEVER MEETS IS A TYPE THIS CHECK SILENTLY SKIPS.
 // The ten river models land in columns the even/even sweep stepped straight over: cascadeStep is
 // placed 21 times in seed 413 and appeared in NONE of the sampled chunks, so this check and
 // modelsplit.mjs both passed on it by never seeing it. tools/rivermodels.mjs is what noticed, by
 // asserting that its own types are reachable BY THE SHARED INSTRUMENTS - which is a pattern worth
 // copying. Stepping 1 finds all ten. Four times the chunks, and worth it: a check that quietly
 // omits a type is worse than no check, because it reports green over the gap.
 for(let i=SWEEP.lo;i<=SWEEP.hi&&eg.size<400;i+=SWEEP.step)for(let j=SWEEP.lo;j<=SWEEP.hi;j+=SWEEP.step){
  let c;try{w.stream(i*B,j*B,0);c=w.at(i*B,j*B)}catch(e){continue}
  if(c)for(const o of c.items||[])if(o.type&&!eg.has(o.type))eg.set(o.type,{...o})
 }
 // the draw calls IN ORDER, because which came first is what separates the model from the mural
 // somebody else painted on it - see the note above the sweep below
 const rec=()=>{const m={ox:0,oy:0,oz:0,n:0,seq:[],
  box(x,y,z,bw,bl,bh,col){if(col&&bw>0&&bl>0){m.n++;m.seq.push(String(col).slice(0,7))}},
  line(col){if(col)m.seq.push(String(col).slice(0,7))},poly(col){if(col)m.seq.push(String(col).slice(0,7))},
  text(){},pose(){},tri(){},quad(){},cyl(){},geometry(){return null},texts:[]};return m}
 // WHAT THE MODEL DRAWS, AND WHAT IS PAINTED ONTO IT BY SOMEBODY ELSE.
 //
 // models.js prop() asks curb.js streetProp() FIRST. For a kerb run, a verge bank, an adboard or a
 // pile of scraps that IS the item, and streetProp returns true. But for ANY item carrying a `tag` it
 // paints a small pixel-art mural on the blank side wall - eighteen boxes in three colours - and then
 // returns FALSE, and the model draws itself on top. The mural goes into the same chunk mesh, so this
 // check used to count those three colours against the building underneath.
 //
 // THAT IS THE WRONG QUESTION, and it had already cost one model real detail. RENOVATION.md's ceiling
 // asks whether ONE MODEL reads as one object. A mural the street-dressing code paints on a third of
 // all tagged buildings is not part of the model's design, its author can neither spend it nor save
 // it, and the same model measures three colours lower on a plot where no mural landed. Measured:
 // house 12 of which 9 are its own, depot 11 of which 9 are its own. BOTH WERE INSIDE ROBERT'S FIVE
 // TO TEN ALL ALONG. The only ways past the check were to fold real detail out of the model to make
 // room for the mural - the check making the model worse, which is what happened to the depot's brick
 // scuff course - or to write a per-model declaration, which is a rule for one thing and would have
 // been needed again for every tagged model after it.
 //
 // So the dressing is measured separately. prop() calls streetProp first, so the mural's draw calls
 // are the FIRST ones recorded: run streetProp alone on the same item to learn how many there are,
 // then skip that many. The model's own palette is held to five to ten exactly as before, and the two
 // TOGETHER are held to a hard stop, so splitting the bill cannot turn a building into a riot.
 const dressed=o=>{const d=rec()
  try{if(streetProp(d,o))return 0}catch(e){return 0}   // it claimed the item: those colours ARE the model
  return d.seq.length}
 const thin=[]
 for(const f of FILES)for(const m2 of read(f).matchAll(/t===['"]([a-zA-Z]+)['"]/g)){
  const t=m2[1],o=eg.get(t)
  if(!o)continue                      // not placed in the swept area; nothing honest to measure
  const built={...o,x:0,y:0,z0:0,g:0,base:0}
  const r=rec();prop(r,built)
  assert(r.n>0,t+' is claimed by a category file and draws nothing at all')
  const k=dressed(built)                              // draw calls made by curb.js before the model ran
  const cols=new Set(r.seq.slice(k))                  // the model's OWN palette
  const everything=new Set(r.seq)                     // and the wall as the player sees it, mural included
  thin.push([t,cols.size,r.n])
  assert(cols.size>=5,t+' is renovated into a category file but uses only '+cols.size+' colour(s) '
   +'across '+r.n+' boxes. Robert set the palette at five to ten: below five it reads as one colour '
   +'with detail scratched into it (RENOVATION.md)')
  // THE CEILING, AND THE ESCAPE HATCH RENOVATION.md ALREADY PROMISED. The standard says five to ten,
  // and then: "If a model genuinely wants more than ten - a market stall, a fairground - say so where
  // you write it rather than quietly going over." This check had no way to honour that, so the only
  // way past it was to fold colours together - and the first thing that pressure does is delete real
  // detail. A 116-box depot lost a brick scuff course at lorry height to get under the line, which is
  // the check making the model worse.
  //
  // So a file may declare it, in the file, next to the model, in a form that cannot be written by
  // accident:   // PALETTE depot 11 - the brick scuff course at lorry height
  // The number is a ceiling of its own: going over what you declared still fails, so a declaration
  // is a commitment rather than a blank cheque. Fourteen is the hard stop; past that nothing reads
  // as one object whatever the reason.
  const owner=FILES.find(f=>new RegExp("t===['\"]"+t+"['\"]").test(read(f)))
  const dec=owner&&new RegExp('//\\s*PALETTE\\s+'+t+'\\s+(\\d+)\\s*-\\s*(\\S.*)').exec(raw(owner))
  const cap=dec?Math.min(14,+dec[1]):10
  assert(cols.size<=cap,t+' uses '+cols.size+' colours of its own against a ceiling of '+cap+'. '
   +(dec?'It declares '+dec[1]+' ("'+dec[2].trim()+'") and has gone past its own declaration.'
       :'Above ten it stops reading as one object. If it genuinely wants more, say so where you '
       +'write it: a line `// PALETTE '+t+' '+cols.size+' - <why>` in '+(owner||'its file')+'.'))
  // AND THE WALL AS THE PLAYER ACTUALLY SEES IT. Splitting the model from the mural must not become a
  // way of smuggling colour past the standard: a building wearing one is still a building wearing one,
  // and fourteen is where RENOVATION.md says nothing reads as one object whatever the reason.
  assert(everything.size<=14,t+' and the street dressing painted on it come to '+everything.size+
   ' colours on one wall ('+cols.size+' of them the model\u2019s own). Past fourteen nothing reads as one '
   +'object whatever the reason - take it up with the mural in city/curb.js streetProp(), not with '+t)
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
