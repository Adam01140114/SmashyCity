#!/usr/bin/env node
// TOOL, not a check - it takes arguments, so the suite does not run it (tools/suite.sh).
//
// A BOX SEALED INSIDE OTHER BOXES IS A DRAW CALL NOBODY EVER SEES.
//
// RENOVATION.md has said for a week that this is twenty lines and that it has paid for itself three
// times - and every agent that needed it wrote it again from scratch, in its own scratch directory,
// and threw it away. So here it is once. A chunk mesh has no subtraction: there is no drilling a
// hole, no cutting a recess, no "it is inside, the engine will sort it out". Anything you draw where
// another box already is, is paid for on every frame and seen from no angle at all - and the box
// count, the colour count, the height, the connectivity check and the photograph are all perfectly
// happy about it. This is the only instrument that can see it.
//
// WHAT IT DOES. For every box a model draws, it samples that box's six faces just outside the
// surface and asks whether each sample point falls inside some OTHER box of the same model. A box
// with no visible sample point is buried. It also prints the least-visible box, which is the early
// warning: a part down at 4% is a part about to disappear when the hash moves it.
//
// WHY SAMPLES AND NOT CONTAINMENT. The naive test - "is box A entirely inside box B" - catches the
// textbook case and misses the common one, which is a part sealed by the UNION of two or three
// courses that each cover a piece of it. Measured on ten new alpine models: strict containment found
// nine buried boxes and the face sampling found sixty-two, every one of them real.
//
// WHAT IT CANNOT SEE. 3x3 samples a face, so a sliver of exposure narrower than a third of the box
// can be missed - it reports BURIED when the truth is "two centimetres of it show", which for a
// model is the same answer. And it says nothing about a box buried inside a DIFFERENT item standing
// on the same spot; that is tools/groundworks.mjs's question.
//
// USE IT LIKE THIS:
//   node tools/buried.mjs                       every type claimed by a city/models-*.js file
//   node tools/buried.mjs iceFall krummholz      just these
//   node tools/buried.mjs models-n-alpine.js     every type that file claims
//   node tools/buried.mjs --seed 1               a different world
//   node tools/buried.mjs --verbose              list every box, not only the buried ones
//
// It exits non-zero when anything is buried, so it can be put behind a commit if you want it there.
import {readFileSync,readdirSync} from 'fs'
class Shape{scale(){return this}translate(){return this}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{setStyle(){return this}convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}

const A=process.argv.slice(2)
const flag=k=>{const i=A.indexOf('--'+k);return i<0?null:(A[i+1]&&!A[i+1].startsWith('--')?A[i+1]:true)}
const seed=Number(flag('seed')||413),verbose=!!flag('verbose')
const names=A.filter((a,i)=>!a.startsWith('--')&&!(i>0&&A[i-1].startsWith('--')&&A[i-1]!=='--verbose'))

// which file claims which type - read the same way tools/connected.mjs and tools/modelsplit.mjs do
const dir=new URL('../city/',import.meta.url)
const strip=src=>src.replace(/\/\*[\s\S]*?\*\//g,'').split('\n')
 .map(l=>{const i=l.indexOf('//');return i<0?l:l.slice(0,i)}).join('\n')
const FILES=readdirSync(dir).filter(f=>/^models-.*\.js$/.test(f)&&!/^models-v-/.test(f))
const owner=new Map()
for(const f of FILES)for(const m of strip(readFileSync(new URL(f,dir),'utf8')).matchAll(/t===['"]([a-zA-Z]+)['"]/g))
 if(!owner.has(m[1]))owner.set(m[1],f)

let want=[...owner.keys()]
if(names.length){
 const files=names.filter(n=>n.endsWith('.js'))
 const types=names.filter(n=>!n.endsWith('.js'))
 want=want.filter(t=>types.includes(t)||files.includes(owner.get(t)))
 const unknown=types.filter(t=>!owner.has(t))
 if(unknown.length)console.error('not claimed by any city/models-*.js: '+unknown.join(', '))
 if(!want.length){console.error('nothing to look at');process.exit(2)}
}

const {prop}=await import('../city/models.js')
const {World}=await import('../city/world.js')
const B=48,w=new World(seed),eg=new Map()
for(let i=-56;i<=56;i+=2)for(let j=-56;j<=56;j+=2){
 if(eg.size>=want.length)break
 let c;try{w.stream(i*B,j*B,0);c=w.at(i*B,j*B)}catch(e){continue}
 if(c)for(const o of c.items||[])if(o.type&&want.includes(o.type)&&!eg.has(o.type))eg.set(o.type,{...o})
}

const span=pts=>{const xs=[],ys=[],zs=[]
 for(let i=0;i<pts.length;i+=3){xs.push(pts[i]);ys.push(pts[i+1]);zs.push(pts[i+2])}
 return [(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...ys)+Math.max(...ys))/2,Math.min(...zs),
  Math.max(Math.max(...xs)-Math.min(...xs),.02),Math.max(Math.max(...ys)-Math.min(...ys),.02),
  Math.max(Math.max(...zs)-Math.min(...zs),.02)]}
const rec=()=>({ox:0,oy:0,oz:0,out:[],c:null,ax:0,ay:1,u:1,v:0,lift:1,
 box(x,y,z,bw,bl,bh,col){if(col&&bw>0&&bl>0)this.out.push([x,y,z,bw,bl,bh,String(col)])},
 line(col,wd,x,y,z,a,b,c){if(col)this.out.push([...span([x,y,z,a,b,c]),String(col)])},
 poly(col,...pts){if(col&&pts.length>=9)this.out.push([...span(pts),String(col)])},
 text(){},pose(){},tri(){},quad(){},cyl(){},geometry(){return null},texts:[]})

// a point is hidden if it falls strictly inside any other box
const E=.004
const inside=(p,b)=>p[0]>b[0]-b[3]/2+1e-9&&p[0]<b[0]+b[3]/2-1e-9
 &&p[1]>b[1]-b[4]/2+1e-9&&p[1]<b[1]+b[4]/2-1e-9&&p[2]>b[2]+1e-9&&p[2]<b[2]+b[5]-1e-9

let worstAll=null,buriedTypes=0,looked=0
const skipped=[]
for(const t of want){
 const o=eg.get(t)
 if(!o){skipped.push(t);continue}
 looked++
 const hidden=new Map()
 let boxes=0,worst=null
 // SEVERAL POSITIONS, because everything in this game varies on a hash of WHERE it stands: a part
 // that is clear of the course above it at one position is inside it at the next, and one position
 // is a sample of one.
 for(let gx=0;gx<3;gx++)for(let gy=0;gy<3;gy++){
  const r=rec()
  try{prop(r,{...o,x:gx*3.25+.5,y:gy*4.75+.25,z0:0,g:0,base:0})}catch(e){continue}
  if(!r.out.length)continue
  boxes=r.out.length
  for(let a=0;a<r.out.length;a++){
   const A2=r.out[a],sz=[A2[3],A2[4],A2[5]]
   let vis=0,n=0
   for(const [axis,sgn] of [[0,-1],[0,1],[1,-1],[1,1],[2,-1],[2,1]])
    for(let s=1;s<=3;s++)for(let u=1;u<=3;u++){
     const p=[A2[0],A2[1],A2[2]+sz[2]/2],o1=(axis+1)%3,o2=(axis+2)%3
     p[o1]+=(s/4-.5)*sz[o1];p[o2]+=(u/4-.5)*sz[o2];p[axis]+=sgn*(sz[axis]/2+E)
     n++
     if(!r.out.some((C,ci)=>ci!==a&&inside(p,C)))vis++
    }
   const f=vis/n
   if(!worst||f<worst.f)worst={f,i:a,col:A2[6]}
   if(f===0){const key='box '+a+' '+A2[6]+' '+sz.map(v=>v.toFixed(2)).join('x')
    hidden.set(key,(hidden.get(key)||0)+1)}
   if(verbose&&!gx&&!gy)console.log('   '+String(a).padStart(3)+' '+A2[6]+' '+(f*100).toFixed(0)+'% visible')
  }
 }
 if(hidden.size)buriedTypes++
 if(!worstAll||(worst&&worst.f<worstAll.f))worstAll={...worst,type:t}
 console.log(t.padEnd(16)+'('+owner.get(t)+') '+String(boxes).padStart(3)+' boxes · '
  +(hidden.size?hidden.size+' BURIED':'none buried')
  +' · least visible '+(worst?(worst.f*100).toFixed(0):'?')+'%')
 for(const [k,v] of hidden)console.log('    '+k+'   (hidden at '+v+' of 9 positions)')
}
if(skipped.length)console.log('\n'+skipped.length+' type(s) have no placed example in the sweep, so nothing honest '
 +'could be measured for them: '+skipped.join(', '))
console.log('\nburied: '+looked+' model(s) built at 9 positions each on seed '+seed+'; '
 +buriedTypes+' have a box no angle can see'
 +(worstAll?' · least visible anywhere: '+worstAll.type+' at '+(worstAll.f*100).toFixed(0)+'%':''))
process.exit(buriedTypes?1:0)
