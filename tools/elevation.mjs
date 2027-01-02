#!/usr/bin/env node
// TOOL, not a check - the suite does not run this one (it takes arguments and does work).
// LOOKING AT A SHAPE WITHOUT A BROWSER.
//
// Project every box a model draws onto a plane and print the silhouette as text. It is not a
// substitute for a screenshot and it says nothing about colour or light. What it answers is "is this
// the shape I think it is" - and that is the question the lollipop failed.
//
// THE LOLLIPOP IS WHY THIS EXISTS. An agent rebuilt it from a curve into steps, never photographed
// the result, and shipped five nested SQUARES in a bright gold frame - a framed picture on a post,
// not a sweet. It had seen the same thing in an earlier screenshot and not named it. The fault was
// not carelessness; it was that looking cost a browser, the machine had fifty agents queueing for
// Chrome, and so nobody looked. This costs a second and no browser at all.
//
//   node tools/elevation.mjs lollipop          side on
//   node tools/elevation.mjs barn --from y     the other way
//   node tools/elevation.mjs oak --style 2     a particular variant
//
// It builds the model through the REAL prop() chain, on a REAL item taken from a streamed world, so
// what it draws is what the game draws - not a guess at the arguments.
import {readFileSync} from 'fs'
class Shape{scale(){return this}translate(){return this}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{setStyle(){return this}convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {prop}=await import('../city/models.js')
const {World}=await import('../city/world.js')

const A=process.argv.slice(2)
const type=A.find(a=>!a.startsWith('--'))
const opt=(k,d)=>{const i=A.indexOf('--'+k);return i<0?d:A[i+1]}
if(!type){console.error('node tools/elevation.mjs <type> [--from x|y] [--style N] [--wide N]');process.exit(2)}
const axis=opt('from','x'),cols=+opt('wide',58),rows=+opt('tall',28)

// a real placed one, so the size and style are the ones the world actually gives it
const B=48,w=new World(413);let item=null
// STRIDE 1 ON BOTH AXES (was i+=2, j+=2, both from -24). This looks for one real placed example of the
// type named on the command line, and on an even stride from an even start it could never find one that
// only exists at a road row - a side street is mod(j,4)===1, an intersection mod(j,6)===3, a level
// crossing mod(j,18)===13 (city/roads.js), all odd - so it would report the type as unplaced instead.
// 1 shares no factor with any period this world declares (2,3,4,6,9,13,18,40), so it can be neither
// blind nor biased to any of them. tools/alias.mjs is what checks that.
for(let i=-24;i<=24&&!item;i+=1)for(let j=-24;j<=24;j+=1){
 let c;try{w.stream(i*B,j*B,0);c=w.at(i*B,j*B)}catch(e){continue}
 if(c)for(const o of c.items||[])if(o.type===type){item={...o};break}
}
if(!item){console.error('no "'+type+'" placed anywhere in the swept world - it may be built inside a '
 +'building, or drawn by something other than prop()');process.exit(1)}
if(opt('style')!=null)item.style=+opt('style')

const rec=[]
const m={ox:0,oy:0,oz:0,
 box:(x,y,z,bw,bl,bh,c)=>{if(c&&bw>0&&bl>0)rec.push({x,y,z,w:bw,l:bl,h:bh,c})},
 line(){},poly(){},text(){},pose(){},tri(){},quad(){},cyl(){},geometry(){return null},texts:[]}
prop(m,{...item,x:0,y:0,z0:0,g:0,base:0})
if(!rec.length){console.error(type+' drew no boxes at all');process.exit(1)}

const across=b=>axis==='x'?[b.x,b.w]:[b.y,b.l]
const lo=Math.min(...rec.map(b=>across(b)[0]-across(b)[1]/2))
const hi=Math.max(...rec.map(b=>across(b)[0]+across(b)[1]/2))
const zlo=Math.min(...rec.map(b=>b.z)),zhi=Math.max(...rec.map(b=>b.z+b.h))
// one character per colour, so you can see WHICH part is where rather than one flat blob
const pal=[...new Set(rec.map(b=>b.c))]
const ch='#%@*+=o:.~^&$'
const grid=Array.from({length:rows},()=>Array(cols).fill(' '))
// back to front along the other axis, so the near face wins - a painter's sort, which is what the
// game's own 2D view does too
for(const b of [...rec].sort((p,q)=>axis==='x'?q.y-p.y:p.x-q.x)){
 const [a,aw]=across(b)
 const c0=Math.round((a-aw/2-lo)/(hi-lo||1)*(cols-1)),c1=Math.round((a+aw/2-lo)/(hi-lo||1)*(cols-1))
 const r1=rows-1-Math.round((b.z-zlo)/(zhi-zlo||1)*(rows-1))
 const r0=rows-1-Math.round((b.z+b.h-zlo)/(zhi-zlo||1)*(rows-1))
 const g=ch[pal.indexOf(b.c)%ch.length]
 for(let r=Math.max(0,r0);r<=Math.min(rows-1,r1);r++)
  for(let c=Math.max(0,c0);c<=Math.min(cols-1,c1);c++)grid[r][c]=g
}
console.log(type+'  —  '+rec.length+' boxes, '+pal.length+' colours, seen along '
 +(axis==='x'?'y (so you are looking at its x/z face)':'x (its y/z face)'))
console.log('  '+(hi-lo).toFixed(2)+' m across, '+(zhi-zlo).toFixed(2)+' m tall'
 +(item.h?'  (declared h '+(+item.h).toFixed(2)+')':''))
console.log('+'+'-'.repeat(cols)+'+')
for(const r of grid)console.log('|'+r.join('')+'|')
console.log('+'+'-'.repeat(cols)+'+')
console.log(pal.map((c,i)=>ch[i%ch.length]+' '+c).join('   '))
