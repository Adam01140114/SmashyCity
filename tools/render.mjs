#!/usr/bin/env node
// TOOL, not a check - the suite does not run this one (it takes arguments and does work).
// LOOKING AT A MODEL WITHOUT A BROWSER - the full-colour one.
//
// (tools/elevation.mjs is the quick text silhouette for "is this the shape I think it is". This is
//  the picture: a real z-buffered render of the game's own models, straight to a PNG, with --old to
//  reproduce the pre-renovation drawing so a before/after pair can be made from one checkout.)
//
// Written by the agent that renovated the interiors, which waited forty minutes for a browser slot
// and built this instead. It kept it in a scratchpad and ASKED before adding a file to a checkout
// somebody else was staging a commit from, which was the right instinct - so this is me landing it,
// because a scratchpad is cleared and this is worth keeping.
//
// Thirty agents share six headless Chromes and mine waited forty minutes for one, so this draws the
// game's own models - real placed items, real prop() - straight to a PNG with node and nothing else.
//
// It is a Z-BUFFER, not a painter. Sorting boxes does not work here and the reason is worth writing
// down: a dado rail glued to a wall is INSIDE the wall's own bounding box, so whichever way you sort
// whole boxes the 4.2 m wall has a corner nearer the camera than any corner of the rail, the wall
// paints last, and the rail vanishes. That looks exactly like "my model is not drawing" and it is
// not - it is the viewer. Per-pixel depth has no such failure.
//
// It reproduces Model.box exactly: the +x face, the -y face (whichever of each pair faces the
// camera) and the top, with the same shade() the game darkens sides by. It is the model in
// isolation, so it answers "is this drawn, and does it read as parts" - never "does it look right in
// the game", which only the game can answer.
import fs from 'node:fs'
import zlib from 'node:zlib'
class Shape{scale(){return this}translate(){return this}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{setStyle(){return this}convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {prop,U,V}=await import('../city/models.js')
const {World}=await import('../city/world.js')
const {build,ENTER}=await import('../city/inside.js')

const argv=process.argv.slice(2),arg=(k,d)=>{const i=argv.indexOf('--'+k);return i<0?d:argv[i+1]}
const kindWant=arg('kind','tower'),only=arg('only',null),skip=(arg('skip','')||'').split(',').filter(Boolean)
const pick=arg('pick',null),turn=Number(arg('turn',0)),flip=argv.includes('--flip')
const S=Number(arg('scale',40)),W=Number(arg('w',1400)),H=Number(arg('h',900))
const cx=Number(arg('cx','NaN')),cy=Number(arg('cy','NaN')),rad=Number(arg('rad',14))
// (defaults into tools/.out/ beside every other picture, rather than one agent's scratchpad, which
//  is cleared - that is why this file had to be rescued to be kept at all)
const out=arg('out',new URL('.out/'+arg('name','render')+'.png',import.meta.url).pathname)
// --old draws these five types the way the else-if ladder in models.js did before the renovation,
// so a before/after pair can be made from one checkout. It is a verbatim copy of the branch that
// was cut, kept here and nowhere in the game.
const useOld=argv.includes('--old')
const oldShades=new Map()
const oldShade=(col,k)=>{const key=col+k;if(!oldShades.has(key)){const n=parseInt(col.slice(1),16)
 oldShades.set(key,'#'+[16,8,0].map(i=>Math.floor((n>>i&255)*k+(i?3:10)).toString(16).padStart(2,'0')).join(''))}
 return oldShades.get(key)}
function oldProp(m,o){
 const {type:t,w,l,h}=o,Bx=m.box.bind(m)
 if(t==='iwall'||t==='idoor'||t==='iceil'){
  const z0=o.z0||0,col=t==='idoor'?'#6b4a33':o.col||'#eeeeee'
  Bx(0,0,z0,w,l,h-z0,col)
  if(t==='iwall')Bx(0,0,z0,w+.02,l+.02,.14,oldShade(col,.7))
  if(t==='idoor'){Bx(0,.12,z0+1.2,.12,.06,.12,'#e2b13c');Bx(0,.14,z0+2.75,.9,.08,.32,'#2f9e44')}
  return true
 }
 if(t==='ifurn'){for(const p of o.parts)Bx(p[0],p[1],o.base+p[2],p[3],p[4],p[5],p[6]);return true}
 return true
}

const shades=new Map()
const shade=(col,k)=>{const key=col+k;if(!shades.has(key)){const n=parseInt(col.slice(1),16)
 shades.set(key,'#'+[16,8,0].map(i=>Math.min(255,Math.floor((n>>i&255)*k+(i?3:10))).toString(16).padStart(2,'0')).join(''))}
 return shades.get(key)}
const rgb=c=>{const n=parseInt(c.slice(1),16);return [n>>16&255,n>>8&255,n&255]}

// --- the interior to look at
const B=48,w=new World(413);let rec=null
outer: for(let j=-18;j<=18;j++)for(let i=-18;i<=18;i++){
 try{w.stream(i*B,j*B,0)}catch(e){continue}
 const b=w.at(i*B,j*B);if(!b)continue
 for(const o of b.items||[]){ if(!ENTER[o.type])continue
  const k=o.shop?(['food','coffee'].includes(o.shop.kind)?'diner':'shop'):ENTER[o.type]
  if(k!==kindWant)continue
  const r=build(w,o,k==='tower'?2:0);if(r){rec=r;break outer}}}
if(!rec)throw new Error('no '+kindWant)
const MINE=['iwall','iceil','idoor','ifurn','iglow']
let items=rec.items.filter(o=>(only?o.type===only:MINE.includes(o.type)||o.type==='span')&&!skip.includes(o.type))
if(pick!=null){ // one item: the nth biggest of its type
 items.sort((a,b)=>(b.w*b.l*(b.h-(b.z0||0)))-(a.w*a.l*(a.h-(a.z0||0))))
 items=[items[Number(pick)]]
}
const boxes=[]
for(const o of items){
 const g=o.g!==undefined?o.g:0
 const m={ox:o.x,oy:o.y,oz:g,texts:[],pose(){},
  box(x,y,z,bw,bl,bh,col){if(col&&bw>0&&bl>0&&bh>0)boxes.push([o.x+x,o.y+y,g+z,bw,bl,bh,col])},
  line(){},poly(){},text(){},tri(){},quad(){},cyl(){},geometry(){return null}}
 if(o.type==='span')m.box(0,0,o.a0-g-.12,o.w,o.l,.12,o.floor||'#b9bec6')
 else if(useOld)oldProp(m,o)
 else prop(m,o)
}
let mx,my
if(Number.isFinite(cx)){mx=cx;my=cy}
else if(pick!=null){mx=items[0].x;my=items[0].y}
else{const r0=rec.rooms[0];mx=(r0.x0+r0.x1)/2;my=(r0.y0+r0.y1)/2}
let keep=boxes.filter(b=>Math.hypot(b[0]-mx,b[1]-my)<rad)
if(flip)keep=keep.map(b=>[b[0],b[1],-b[2]-b[5],b[3],b[4],b[5],b[6]])
let mz=1e9;for(const b of keep)mz=Math.min(mz,b[2])

// --- Model's projection, and its view direction (a point P and P + t*(lift*v/k, -lift*u/k, 1) land
//     on the same pixel), which is where the per-pixel depth comes from
const k=.666,lift=Math.sqrt(1-k*k)
const u=U*Math.cos(turn)-V*Math.sin(turn), v=V*Math.cos(turn)+U*Math.sin(turn)
const ax=v*k, ay=-u*k, f=lift/k
const sx=(x,y)=>(x*u+y*v)*S+W/2, sy=(x,y,z)=>(x*ax+y*ay-z*lift)*S+H*(pick!=null?.62:.72)
const dep=(x,y,z)=>f*(x*v-y*u)+z

const img=Buffer.alloc(W*H*3),zb=new Float64Array(W*H).fill(-1e30)
{const [r,g,b]=rgb('#11161c');for(let i=0;i<W*H;i++){img[i*3]=r;img[i*3+1]=g;img[i*3+2]=b}}
function quad(p,col){                       // p: four [x,y,z] world corners, in order round the face
 const [r,g,b]=rgb(col)
 const S2=p.map(q=>[sx(q[0],q[1]),sy(q[0],q[1],q[2]),dep(q[0],q[1],q[2])])
 // depth is affine in screen space on a plane: fit d = A*px + B*py + C from three corners
 const [x1,y1,d1]=S2[0],[x2,y2,d2]=S2[1],[x3,y3,d3]=S2[2]
 const det=(x2-x1)*(y3-y1)-(x3-x1)*(y2-y1)
 let A=0,Bc=0,C=d1
 if(Math.abs(det)>1e-9){
  A=((d2-d1)*(y3-y1)-(d3-d1)*(y2-y1))/det
  Bc=((d3-d1)*(x2-x1)-(d2-d1)*(x3-x1))/det
  C=d1-A*x1-Bc*y1
 }
 let y0=1e9,y9=-1e9;for(const q of S2){y0=Math.min(y0,q[1]);y9=Math.max(y9,q[1])}
 for(let py=Math.max(0,Math.ceil(y0));py<=Math.min(H-1,Math.floor(y9));py++){
  const xs=[]
  for(let i=0,j=3;i<4;j=i++){const [axx,ayy]=S2[j],[bxx,byy]=S2[i]
   if((ayy<=py&&byy>py)||(byy<=py&&ayy>py))xs.push(axx+(py-ayy)/(byy-ayy)*(bxx-axx))}
  xs.sort((a,b)=>a-b)
  for(let t=0;t+1<xs.length;t+=2)
   for(let px=Math.max(0,Math.ceil(xs[t]));px<=Math.min(W-1,Math.floor(xs[t+1]));px++){
    const d=A*px+Bc*py+C,i=py*W+px
    if(d>zb[i]){zb[i]=d;img[i*3]=r;img[i*3+1]=g;img[i*3+2]=b}
   }
 }
}
for(const [X,Y,Z,bw,bl,bh,col] of keep){
 const x=X-mx,y=Y-my,z=Z-mz,hw=bw/2,hl=bl/2
 const C=(sx1,sy1,z1)=>[x+sx1*hw,y+sy1*hl,z+z1*bh]
 if(bh>.002){
  if(v>0)quad([C(1,-1,0),C(1,1,0),C(1,1,1),C(1,-1,1)],shade(col,.66))
  else    quad([C(-1,-1,0),C(-1,1,0),C(-1,1,1),C(-1,-1,1)],shade(col,.66))
  if(u>0) quad([C(-1,-1,0),C(1,-1,0),C(1,-1,1),C(-1,-1,1)],shade(col,.84))
  else    quad([C(-1,1,0),C(1,1,0),C(1,1,1),C(-1,1,1)],shade(col,.84))
 }
 quad([C(-1,-1,1),C(1,-1,1),C(1,1,1),C(-1,1,1)],col)
}
// --- PNG
let T=null
const crc32=buf=>{if(!T){T=new Int32Array(256);for(let n=0;n<256;n++){let c=n;for(let q=0;q<8;q++)c=c&1?0xedb88320^(c>>>1):c>>>1;T[n]=c}}
 let c=-1;for(let i=0;i<buf.length;i++)c=T[(c^buf[i])&255]^(c>>>8);return (c^-1)>>>0}
const raw=Buffer.alloc((W*3+1)*H)
for(let y=0;y<H;y++){raw[y*(W*3+1)]=0;img.copy(raw,y*(W*3+1)+1,y*W*3,(y+1)*W*3)}
const chunk=(t,d)=>{const L=Buffer.alloc(4);L.writeUInt32BE(d.length);const td=Buffer.concat([Buffer.from(t),d])
 const c=Buffer.alloc(4);c.writeUInt32BE(crc32(td));return Buffer.concat([L,td,c])}
const ih=Buffer.alloc(13);ih.writeUInt32BE(W,0);ih.writeUInt32BE(H,4);ih[8]=8;ih[9]=2
fs.writeFileSync(out,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ih),
 chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]))
const cols=new Set(keep.map(b=>b[6]))
console.log(kindWant+(only?' / '+only:'')+(pick!=null?' #'+pick:'')+': '+keep.length+' boxes, '+cols.size+' colours -> '+out)
