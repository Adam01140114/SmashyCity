#!/usr/bin/env node
// TOOL - not a check. `node tools/buried.mjs [type ...]` (no argument: every type a category file claims).
//
// A BOX SEALED INSIDE A BIGGER BOX IS A PART YOU PAID FOR AND CANNOT SEE, and no count can see it.
// RENOVATION.md records four of these in one model (the lava tube's shaft, its glowing floor and its
// white, all drawn exactly where they belong geometrically and all inside the courses around them),
// plus a wallow's wet floor, a trough's water, a fountain's pool and a roundabout's sprinkles. Every
// one of them had a right box count, a right colour count, a right height and a perfect photograph.
// One agent found 28 of a model's 43 boxes buried inside the course above them with every count green.
//
// So this builds a model and asks, of every box, what fraction of its volume lies inside ONE other box
// of the same model. 1.0 is a part that can never be seen from any angle; anything over 0.9 is a part
// whose visible sliver is thinner than the edge shading, which reads as nothing. It also prints the
// three things that go wrong beside it - how many separate pieces the boxes make (the union-find
// tools/connected.mjs uses), whether the model reaches its own declared height, and how far it is drawn
// outside the footprint it claims - so one run answers "is this model actually there".
//
// It is a TOOL and not a check on purpose: it has no threshold of its own to assert, because what
// counts as acceptable burial is a judgement about the part (the moss line on a leat wall is MEANT to
// be mostly in the wall it grows on). Point it at what you are writing and read what it says.
import {readFileSync,readdirSync} from 'fs'
class Shape{scale(){return this}translate(){return this}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{setStyle(){return this}convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {prop}=await import('../city/models.js')
const {World}=await import('../city/world.js')

const dir=new URL('../city/',import.meta.url)
const strip=s=>s.replace(/\/\*[\s\S]*?\*\//g,'').split('\n')
 .map(l=>{const i=l.indexOf('//');return i<0?l:l.slice(0,i)}).join('\n')
const FILES=readdirSync(dir).filter(f=>/^models-.*\.js$/.test(f)&&!/^models-v-/.test(f))
const owner=new Map()
for(const f of FILES)for(const m of strip(readFileSync(new URL(f,dir),'utf8')).matchAll(/t===['"]([a-zA-Z]+)['"]/g))
 if(!owner.has(m[1]))owner.set(m[1],f)

// one real placed example of each type, over the same ground tools/connected.mjs walks
const B=48,w=new World(+(process.env.SEED||413)),eg=new Map()
for(let i=-56;i<=56;i+=2)for(let j=-56;j<=56;j+=2){
 let c;try{w.stream(i*B,j*B,0);c=w.at(i*B,j*B)}catch(e){continue}
 if(c)for(const o of c.items||[])if(o.type&&!eg.has(o.type))eg.set(o.type,{...o})
}
const span=pts=>{const xs=[],ys=[],zs=[]
 for(let i=0;i<pts.length;i+=3){xs.push(pts[i]);ys.push(pts[i+1]);zs.push(pts[i+2])}
 const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys)
 return [(x0+x1)/2,(y0+y1)/2,Math.min(...zs),Math.max(x1-x0,.02),Math.max(y1-y0,.02),Math.max(Math.max(...zs)-Math.min(...zs),.02)]}
const rec=()=>({ox:0,oy:0,oz:0,out:[],col:[],
 box(x,y,z,bw,bl,bh,c){if(c&&bw>0&&bl>0){this.out.push([x,y,z,bw,bl,bh]);this.col.push(String(c).slice(0,7))}},
 line(c,wd,x,y,z,a,b,d){if(c){this.out.push(span([x,y,z,a,b,d]));this.col.push(String(c).slice(0,7))}},
 poly(c,...p){if(c&&p.length>=9){this.out.push(span(p));this.col.push(String(c).slice(0,7))}},
 text(){},pose(){},tri(){},quad(){},cyl(){},geometry(){return null},texts:[]})

// how much of box A lies inside box B, as a fraction of A's volume
const inside=(A,C)=>{
 const ov=(ac,as,bc,bs)=>Math.max(0,Math.min(ac+as/2,bc+bs/2)-Math.max(ac-as/2,bc-bs/2))
 const v=ov(A[0],A[3],C[0],C[3])*ov(A[1],A[4],C[1],C[4])*ov(A[2]+A[5]/2,A[5],C[2]+C[5]/2,C[5])
 return v/Math.max(A[3]*A[4]*A[5],1e-9)}

const want=process.argv.slice(2).filter(a=>!a.startsWith('-'))
const DUMP=process.argv.includes('--dump')   // every box of every type asked for, with its index
const types=(want.length?want:[...owner.keys()]).filter(t=>{
 if(!eg.has(t)){console.log(t.padEnd(16)+'NOT PLACED in the swept area - nothing honest to measure');return false}
 return true})
let worstAll=0
for(const t of types){
 const o=eg.get(t)
 let worst=[],pieces=0,top=0,sw=0,sl=0,boxes=0,cols=new Set()
 for(let gx=0;gx<4;gx++)for(let gy=0;gy<4;gy++){
  const r=rec();try{prop(r,{...o,x:gx*3+.25,y:gy*5+.5,z0:0,g:0,base:0})}catch(e){continue}
  if(!r.out.length)continue
  boxes=r.out.length;for(const c of r.col)cols.add(c)
  top=Math.max(top,...r.out.map(b=>b[2]+b[5]))
  sw=Math.max(sw,...r.out.map(b=>Math.abs(b[0])+b[3]/2))
  sl=Math.max(sl,...r.out.map(b=>Math.abs(b[1])+b[4]/2))
  // every box against every other box, one at a time: a part half in each of two neighbours is a
  // seam and is fine, a part inside ONE of them is gone
  for(let a=0;a<r.out.length;a++){
   let f=0,who=-1
   for(let b=0;b<r.out.length;b++){if(a===b)continue;const q=inside(r.out[a],r.out[b]);if(q>f){f=q;who=b}}
   if(f>.85&&!worst.some(e=>e[0]===a))worst.push([a,f,who,r.col[a],r.col[who]])
  }
  // and how many separate pieces they make - the same union-find tools/connected.mjs runs
  const par=r.out.map((_,i)=>i),find=i=>{while(par[i]!==i){par[i]=par[par[i]];i=par[i]}return i},pad=.12
  for(let a=0;a<r.out.length;a++)for(let b=a+1;b<r.out.length;b++){
   const A=r.out[a],C=r.out[b]
   if(Math.abs(A[0]-C[0])<=(A[3]+C[3])/2+pad&&Math.abs(A[1]-C[1])<=(A[4]+C[4])/2+pad
    &&A[2]<=C[2]+C[5]+pad&&C[2]<=A[2]+A[5]+pad){const ra=find(a),rb=find(b);if(ra!==rb)par[ra]=rb}
  }
  const roots=new Set();for(let i=0;i<r.out.length;i++)roots.add(find(i))
  if(roots.size>pieces){pieces=roots.size
   if(DUMP){const g=new Map();for(let i=0;i<r.out.length;i++){const k=find(i);(g.get(k)||g.set(k,[]).get(k)).push(i)}
    console.log(' '+t+' at '+(gx*3+.25)+','+(gy*5+.5)+' -> '+roots.size+' piece(s): '
     +[...g.values()].map(v=>'['+v.join(' ')+']').join(' '))}}
  if(DUMP&&gx===0&&gy===0)r.out.forEach((B2,i)=>console.log('   #'+String(i).padStart(2)+' '+r.col[i]
   +' x['+(B2[0]-B2[3]/2).toFixed(2)+','+(B2[0]+B2[3]/2).toFixed(2)+'] y['+(B2[1]-B2[4]/2).toFixed(2)+','
   +(B2[1]+B2[4]/2).toFixed(2)+'] z['+B2[2].toFixed(2)+','+(B2[2]+B2[5]).toFixed(2)+']'))
 }
 const mx=worst.reduce((a,e)=>Math.max(a,e[1]),0);worstAll=Math.max(worstAll,mx)
 console.log(t.padEnd(14)+String(boxes).padStart(3)+' boxes '+String(cols.size).padStart(2)+' colours  '
  +'top '+top.toFixed(2)+'/'+(o.h||0).toFixed(2)+' ('+Math.round(top/(o.h||1)*100)+'%)  '
  +'spread '+(sw*2).toFixed(1)+'x'+(sl*2).toFixed(1)+' claims '+(o.w||0).toFixed(1)+'x'+(o.l||0).toFixed(1)+'  '
  +pieces+' piece'+(pieces===1?' ':'s')+'  '
  +(worst.length?'BURIED '+worst.length+': '+worst.sort((a,b)=>b[1]-a[1]).slice(0,6)
    .map(e=>'#'+e[0]+' '+e[3]+' '+Math.round(e[1]*100)+'% in #'+e[2]+' '+e[4]).join(', '):'no buried box'))
}
console.log('\nburied: '+types.length+' type(s); worst single box '+Math.round(worstAll*100)+'% inside another')
