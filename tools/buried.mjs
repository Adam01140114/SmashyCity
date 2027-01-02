#!/usr/bin/env node
// WRITTEN TWICE, INDEPENDENTLY, ON THE SAME AFTERNOON. The rock-formation agent and the alpine
// agent each built this detector from scratch without knowing the other was doing it, because
// RENOVATION.md had told four agents in a row to write one themselves. Two people solving the
// same problem the same day is the repository telling you the tool should have existed already.
// This is the rock agent's version, kept because it was in main first and because its measurement
// (15.6% of every box this world draws is never visible - see PERFORMANCE.md) is already relied on.
// THREE AGENTS WROTE THIS FILE INDEPENDENTLY, ON THE SAME AFTERNOON, WITHOUT KNOWING.
// The rock agent (this one), the alpine agent and the river agent each hit buried boxes in their
// own models, each concluded no instrument existed, and each built one. That is not three agents
// being wasteful; it is the repository saying this check should have existed already, and it is
// the strongest argument there is for putting it in the shared suite. It is marked TOOL and so
// the suite skips it, because it has unfixed findings it would go red on - 11+ pre-existing rock
// models have buried boxes. Clearing those is what it would take to promote it, and until somebody
// does, every new agent pays the cost of discovering the need again.
//
// NONE OF THE THREE IS VARIANT-COMPLETE, AND THAT MATTERS MORE THAN WHICH ONE WE KEPT. The river
// agent found an eddy whose scum arc was 99% buried on ONE BANK and perfect on the other: this
// file built the good side and reported no buried box. A model with a mirrored branch, a flow
// direction or a style index has variants, and a detector that builds one of them proves nothing
// about the rest. tools/rivermodels.mjs builds every variant of its ten and is the pattern to copy.
//
// The alpine version, on branch agent-alpine2, samples six faces at nine positions rather than five
// faces at sixteen; if this one ever misses something, that is the first place to look.
// TOOL - the buried-box detector. Not a check, deliberately: it currently reports hidden boxes in
// models nobody has fixed yet, and a red suite that everybody learns to read past is worse than no
// light at all. Run it on what you are working on.
//
//   node tools/buried.mjs                 every type the world places
//   node tools/buried.mjs tor boulder     just these
//   node tools/buried.mjs --all           list every hidden box, not just the first few
//
// WHAT IT IS FOR. A chunk mesh has no subtraction, so a box drawn inside another box is a draw call
// you paid for and can never see from any angle - and nothing else here can tell you. The box count
// is right, the colour count is right, the height is right, and the model photographs perfectly.
// RENOVATION.md records this fault five times over: the lava tube's collapsed skylight drawn entirely
// inside the courses around it, a crust plate's shadow gap inside the plate, a sulphur seep's gas hole
// inside its own terrace, the wet floor of a wallow, the water in a trough. Writing this found
// another twenty-six in one afternoon, in ten models whose every count was green.
//
// IT HAS TO BE ABOUT FACES, NOT VOLUME, and the first version got that wrong at a cost of an hour.
// Asking what fraction of a box's volume lies inside other boxes condemns every band and vein in the
// game: a quartz seam 20 cm wider than the block it crosses is 95% inside that block by volume and is
// a line you can read from a moving car. What you SEE of a box is its surface. So: sample a grid just
// outside each of its five visible faces - the floor is left out, because nothing in this game is
// looked at from below ground - and ask whether that point is inside another box. A box whose every
// face sample is covered cannot be seen from anywhere.
//
// MUTATION TESTED, which is the rule for anything that reports a fault (AGENTS.md: never add a check
// that cannot fail). Sinking a dolmen's capstone skin into the capstone turns it red by name; putting
// it back turns it green. Build at MANY positions, as below: the fault is usually in one branch of a
// position hash, so a model can be clean at the origin and hollow a metre away.
import {readFileSync,readdirSync} from 'fs'
class Shape{scale(){return this}translate(){return this}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{setStyle(){return this}convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {prop}=await import('../city/models.js')
const {World,B}=await import('../city/world.js')

const args=process.argv.slice(2)
const all=args.includes('--all')
const want=args.filter(a=>!a.startsWith('--'))

// which file claims which name, so the report says where to go
const dir=new URL('../city/',import.meta.url)
const owner=new Map()
for(const f of readdirSync(dir).filter(f=>/^models-.*\.js$/.test(f)&&!/^models-v-/.test(f)))
 for(const m of readFileSync(new URL(f,dir),'utf8')
  .replace(/\/\*[\s\S]*?\*\//g,'').split('\n').map(l=>{const i=l.indexOf('//');return i<0?l:l.slice(0,i)}).join('\n')
  .matchAll(/t===['"]([a-zA-Z]+)['"]/g))if(!owner.has(m[1]))owner.set(m[1],f)

// one real placed example of each type, so every model is built at the size and style the world gives it
const w=new World(413),eg=new Map()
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

const rec=()=>({ox:0,oy:0,oz:0,c:0,ax:0,ay:0,out:[],
 box(x,y,z,bw,bl,bh,col){if(col&&bw>0&&bl>0)this.out.push([x,y,z,bw,bl,bh,String(col)])},
 line(){},poly(){},text(){},pose(){},tri(){},quad(){},cyl(){},geometry(){return null},texts:[]})

const inside=(q,x,y,z)=>{const e=1e-4
 return x>=q[0]-q[3]/2-e&&x<=q[0]+q[3]/2+e&&y>=q[1]-q[4]/2-e&&y<=q[1]+q[4]/2+e
  &&z>=q[2]-e&&z<=q[2]+Math.max(q[5],0)+e}
// N is the grid per face. 4 is enough to find a box sealed inside another; 12 is what to use before
// you believe a box is hidden that you think is proud, because a rim standing a few centimetres out
// of a four-metre face has no sample on it at N=4.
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
  if(cov/n>.97)out.push({col:q[6],box:q.slice(0,6).map(v=>+v.toFixed(2))})
 })
 return out
}

const rows=[]
for(const [type,o] of eg){
 if(want.length&&!want.includes(type))continue
 let worst=[],boxes=0,where=null
 for(let g=0;g<16;g++){
  const r=rec(),at={...o,x:g*3.25+.25,y:(g%4)*5.5+.5,z0:0,g:0,base:0}
  try{prop(r,at)}catch(e){continue}
  if(!r.out.length)continue
  boxes=Math.max(boxes,r.out.length)
  const b=hidden(r.out)
  if(b.length>worst.length){worst=b;where=[at.x,at.y]}
 }
 if(boxes)rows.push({type,boxes,worst,where})
}
if(want.length){
 const missed=want.filter(t=>!rows.some(r=>r.type===t))
 if(missed.length)console.log('not placed in the swept area, so nothing honest to measure: '+missed.join(', '))
}
rows.sort((a,b)=>b.worst.length-a.worst.length)
let bad=0
for(const r of rows){
 if(!r.worst.length)continue
 bad++
 console.log(r.type.padEnd(16)+String(r.boxes).padStart(3)+' boxes · '+r.worst.length
  +' never visible from any angle · '+(owner.get(r.type)||'city/models.js')
  +'  (worst at '+r.where.map(v=>v.toFixed(2)).join(',')+')')
 for(const h of (all?r.worst:r.worst.slice(0,3)))
  console.log('    '+h.col+'  x,y,z '+h.box.slice(0,3).join(' ')+'   w,l,h '+h.box.slice(3).join(' '))
 if(!all&&r.worst.length>3)console.log('    ... and '+(r.worst.length-3)+' more (--all)')
}
console.log('\nburied: '+rows.length+' model(s) built at 16 positions each, '+N+'x'+N+' samples a face · '
 +bad+' of them draw at least one box that is sealed inside another and can never be seen. '
 +'A box count, a colour count and a photograph all agree with a model that is hollow '
 +'(RENOVATION.md, "a box sealed inside a bigger box is a part you paid for and cannot see").')
