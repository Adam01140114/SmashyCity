// TOOL, not a check - it launches a browser, takes minutes and prints a table.
//
// WHAT ONE GROUND TILE COSTS TO PAINT, in the two places the game paints one.
//
// city/ground.js ground() is called from exactly two painters, at two different resolutions:
//   3D  city/third.js groundOf()  - 48 m at r=14, so a 672x672 canvas, cached by zone key for ever
//   2D  city/scene.js street()    - 48 m through the isometric transform at r=20, cached 10 deep
// The 2D tile is the bigger of the two and its cache churns on an ordinary drive, so a change that
// is free in the 3D view is not automatically free in the classic one. Both are measured here, in a
// real Chrome canvas, because the cost of a fillRect against the cost of a path fill is the
// browser's business and not something to estimate.
//
//   node tools/paintcost.mjs            every sampled zone
//   node tools/paintcost.mjs Lake       only zones whose name matches
//
// For a BEFORE AND AFTER of a change, use tools/paintab.mjs instead: it loads both painters into
// one browser and alternates them, which is the only honest way to compare on a machine six agents
// share. This one measures the absolute cost of every zone in the world, and counts the fill
// operations behind it - what you want when you are looking for an outlier rather than a delta.
import {open,serve} from './cdp.mjs'
import fs from 'node:fs'
import path from 'node:path'
const ROOT=path.join(path.dirname(new URL(import.meta.url).pathname),'..')
const PICK=process.argv[2]||''
const REPS=Number(process.env.REPS||12)

// one lot per place worth measuring, found by walking the world rather than by inventing a lot:
// a hand-made lot would be a lot this game never paints.
const page=`<!doctype html><meta charset=utf8><body><script type=module>
import {ground} from '/city/ground.js'
import {World,B,zone} from '/city/world.js'
import {U,V} from '/city/models.js'
const w=new World(413)
const found=new Map()
// zone() is cheap and stream() is not, so the names are found first and only one chunk of each is
// ever built. WANT lists the places the report has to cover whatever the sweep order happens to be.
const WANT=['Lake','Open ocean','Bluewater Bay','Downtown','Old town','Pine forest','Lollipop forest',
 'Lava fields','Ash plains','Volcano','Dune sea','Snowy pines','Tulip fields','Fields','Bamboo grove',
 'Misty terraces','Army base','Breakwater','Oak wood','Cupcake hills','Frozen lake','Canyon']
const seen=new Map()
for(let j=-90;j<=90;j++)for(let i=-90;i<=90;i++){
 const z=zone(413,i,j);if(!z||seen.has(z))continue
 seen.set(z,[i,j])
}
const order=[...WANT.filter(n=>seen.has(n)),...[...seen.keys()].filter(n=>!WANT.includes(n))]
for(const z of order){
 const [i,j]=seen.get(z)
 w.stream(i*B,j*B,0);const b=w.at(i*B,j*B);if(!b)continue
 const name=(b.lake?(b.lake.ocean?'Ocean':'Lake')+(b.cliffs?' cliff':'')+' edge':b.zone)
 if(!found.has(name))found.set(name,b)
 // a lake's edge chunks are the ones worth seeing, not its middle: look round it for one
 if(b.lake||b.zone==='Open ocean'||b.zone==='Lake')for(const [di,dj] of [[1,0],[0,1],[-1,0],[0,-1],[1,1],[2,0],[0,2]]){
  w.stream((i+di)*B,(j+dj)*B,0);const e=w.at((i+di)*B,(j+dj)*B)
  if(!e||!e.lake)continue
  const n2=(e.lake.ocean?'Ocean':'Lake')+(e.cliffs?' cliff':'')+' edge'
  if(!found.has(n2))found.set(n2,e)
 }
}
window.__lots=[...found.keys()]
window.__paint=(name,mode,reps)=>{
 const b=found.get(name);if(!b)return null
 const t=[]
 let w0,h0
 for(let n=0;n<reps;n++){
  const el=document.createElement('canvas'),c=el.getContext('2d',{willReadFrequently:false})
  if(mode==='3d'){const r=b.valley||b.north?8:14;el.width=el.height=48*r;c.setTransform(r,0,0,r,0,0)}
  else{const r=20,k=.666,extent=(U+V)*48;el.width=Math.round(extent*r);el.height=Math.round(extent*k*r)
   c.setTransform(U*r,V*k*r,V*r,-U*k*r,0,U*k*48*r)}
  w0=el.width;h0=el.height
  const t0=performance.now()
  ground(c,b,true)
  // the browser defers rasterising until something reads the bitmap, so the cost is only real
  // once it has been read back. One pixel is enough to force it.
  c.getImageData(0,0,1,1)
  t.push(performance.now()-t0)
 }
 t.sort((a,b)=>a-b)
 return {name,mode,w:w0,h:h0,med:t[t.length>>1],lo:t[0],hi:t[t.length-1]}
}
// how many fill operations the painter issues, and of what kind - the thing that explains the cost
window.__ops=name=>{
 const b=found.get(name);if(!b)return null
 const el=document.createElement('canvas');el.width=el.height=672
 const c=el.getContext('2d');c.setTransform(14,0,0,14,0,0)
 let rects=0,fills=0,strokes=0,pts=0
 const fr=c.fillRect.bind(c),fl=c.fill.bind(c),st=c.stroke.bind(c),lt=c.lineTo.bind(c)
 c.fillRect=(...a)=>{rects++;return fr(...a)}
 c.fill=(...a)=>{fills++;return fl(...a)}
 c.stroke=(...a)=>{strokes++;return st(...a)}
 c.lineTo=(...a)=>{pts++;return lt(...a)}
 ground(c,b,true)
 return {rects,fills,strokes,pts}
}
window.__ready=1
</script>`
fs.mkdirSync(path.join(ROOT,'tools/.out'),{recursive:true})
fs.writeFileSync(path.join(ROOT,'tools/.out/paintlab.html'),page)
const {srv,url}=await serve()
const b=await open(url+'/tools/.out/paintlab.html')
for(const end=Date.now()+60000;Date.now()<end;){if(await b.eval('!!window.__ready').catch(()=>false))break;await new Promise(r=>setTimeout(r,200))}
if(!await b.eval('!!window.__ready'))throw new Error('the lab page never became ready: '+b.errors.join(' | '))
const lots=(await b.eval('window.__lots')).filter(n=>!PICK||n.toLowerCase().includes(PICK.toLowerCase()))
console.log('seed 413 · median of '+REPS+' paints · '+lots.length+' places\n')
console.log('place'.padEnd(24)+'3D 672px'.padStart(10)+'2D iso'.padStart(10)+'  fillRect  fill  stroke')
const rows=[]
for(const n of lots){
 const a=await b.eval(`window.__paint(${JSON.stringify(n)},'3d',${REPS})`)
 const d=await b.eval(`window.__paint(${JSON.stringify(n)},'2d',${REPS})`)
 const o=await b.eval(`window.__ops(${JSON.stringify(n)})`)
 rows.push({n,a,d,o})
 console.log(n.padEnd(24)+(a.med.toFixed(2)+' ms').padStart(10)+(d.med.toFixed(2)+' ms').padStart(10)
  +String(o.rects).padStart(10)+String(o.fills).padStart(6)+String(o.strokes).padStart(8))
}
const sum=k=>rows.reduce((s,r)=>s+r[k].med,0)
console.log('\n'+'TOTAL / WORST'.padEnd(24)+(sum('a').toFixed(2)+' ms').padStart(10)+(sum('d').toFixed(2)+' ms').padStart(10))
console.log('worst 3D: '+rows.slice().sort((x,y)=>y.a.med-x.a.med).slice(0,3).map(r=>r.n+' '+r.a.med.toFixed(2)).join(' · '))
console.log('worst 2D: '+rows.slice().sort((x,y)=>y.d.med-x.d.med).slice(0,3).map(r=>r.n+' '+r.d.med.toFixed(2)).join(' · '))
console.log('2D canvas '+rows[0].d.w+'x'+rows[0].d.h+' px · 3D canvas '+rows[0].a.w+'x'+rows[0].a.h+' px')
if(process.env.JSON)fs.writeFileSync(process.env.JSON,JSON.stringify(rows,null,1))
if(b.errors.length)console.log('page errors: '+b.errors.join(' | '))
await b.close();srv.close()
