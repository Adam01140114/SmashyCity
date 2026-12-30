// TOOL, not a check - WHAT A CHANGE TO city/ground.js COSTS TO PAINT, measured honestly.
//
// Six agents share this Mac and the load moves under you: Polder farm measured 1.0 ms and 3.9 ms
// on the same unchanged code, twenty minutes apart. Two runs of a timing tool are therefore not
// comparable with each other, and a before/after taken that way says nothing. So this loads BOTH
// painters into ONE browser and alternates them paint by paint on the same canvas: whatever the
// machine is doing, it is doing it to both.
//
// The old painter is written out of git rather than copied by hand - a hand copy is a file someone
// forgets to delete and a comparison against whatever was in it.
//
//   node tools/paintab.mjs [ref]       ref defaults to the merge base with main
//   PLACES=Downtown,Lake node tools/paintab.mjs
//
// It paints at both resolutions the game paints at: city/third.js groundOf() caches a 672x672 tile
// per zone key for ever, and city/scene.js street() paints a bigger one through the isometric
// transform into a cache ten deep that churns on an ordinary drive. A change that is free in one
// is not automatically free in the other.
//
// For the ABSOLUTE cost of every zone in the world, and the count of fill operations behind it,
// use tools/paintcost.mjs. This one answers "what did my change cost", and nothing else.
import {open,serve,until} from './cdp.mjs'
import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
const ROOT=path.join(path.dirname(new URL(import.meta.url).pathname),'..')
const REF=process.argv[2]||execFileSync('git',['merge-base','HEAD','main'],{cwd:ROOT,encoding:'utf8'}).trim()
const BASE=path.join(ROOT,'city/ground-was.js')
fs.writeFileSync(BASE,execFileSync('git',['show',REF+':city/ground.js'],{cwd:ROOT,encoding:'utf8',maxBuffer:1<<24}))
process.on('exit',()=>{try{fs.unlinkSync(BASE)}catch{}})
console.log('against '+REF.slice(0,8)+' · '+execFileSync('git',['log','-1','--format=%s',REF],{cwd:ROOT,encoding:'utf8'}).trim())
const REPS=Number(process.env.REPS||25)
const page=`<!doctype html><meta charset=utf8><body><script type=module>
import {ground as NEW} from '/city/ground.js'
import {ground as OLD} from '/city/ground-was.js'
import {World,B,zone} from '/city/world.js'
import {U,V} from '/city/models.js'
const w=new World(413)
const WANT=${JSON.stringify(process.env.PLACES? process.env.PLACES.split(',') : ['Downtown','Old town','Pine forest','Orchards','Lollipop forest','Lava fields','Ash plains','Dune sea','Snowy pines','Tulip fields','Fields','Bamboo grove','Army base','Oak wood','The Heights','Freight yards','Dry lake','Misty terraces','Canyon','Volcano'])}
const seen=new Map()
for(let j=-70;j<=70;j++)for(let i=-70;i<=70;i++){const z=zone(413,i,j),d=i*i+j*j
 if(!seen.has(z)||seen.get(z)[2]>d)seen.set(z,[i,j,d])}
const lots=new Map(),lakes=[]
for(const n of WANT){const e=seen.get(n);if(!e)continue;w.stream(e[0]*B,e[1]*B,0);const b=w.at(e[0]*B,e[1]*B);if(b)lots.set(n,b)}
// one lake edge too, for the shoreline's own cost
const WET=['Lake','The Sound','Open ocean']
for(const z of WET){const e=seen.get(z);if(!e)continue
 for(let dj=-3;dj<=3;dj++)for(let di=-3;di<=3;di++){w.stream((e[0]+di)*B,(e[1]+dj)*B,0);const b=w.at((e[0]+di)*B,(e[1]+dj)*B)
  if(b&&b.lake&&!lots.has(z+' edge')&&(b.lake.ci!==1||b.lake.cj!==1))lots.set(z+' edge',b)}}
window.__places=[...lots.keys()]
const make=mode=>{
 const el=document.createElement('canvas'),c=el.getContext('2d')
 if(mode==='3d'){const r=14;el.width=el.height=48*r;c.setTransform(r,0,0,r,0,0)}
 else{const r=20,k=.666,extent=(U+V)*48;el.width=Math.round(extent*r);el.height=Math.round(extent*k*r)
  c.setTransform(U*r,V*k*r,V*r,-U*k*r,0,U*k*48*r)}
 return c
}
window.__ab=(name,mode,reps)=>{
 const b=lots.get(name);if(!b)return null
 const t={old:[],new:[]}
 for(let n=0;n<reps;n++)for(const [k,fn] of [['old',OLD],['new',NEW]]){
  const c=make(mode)
  const t0=performance.now();fn(c,b,true);c.getImageData(0,0,1,1)
  t[k].push(performance.now()-t0)
 }
 const med=a=>{a=a.slice().sort((x,y)=>x-y);return a[a.length>>1]}
 return {name,mode,old:med(t.old),new:med(t.new)}
}
window.__ready=1
</script>`
fs.writeFileSync(path.join(ROOT,'tools/.out/paintab.html'),page)
const {srv,url}=await serve()
const b=await open(url+'/tools/.out/paintab.html')
const ok=await until(()=>b.probe('!!window.__ready'),{what:'the A/B page'})
if(!ok.ok)throw new Error(ok.explain()+' '+b.errors.join(' | '))
const places=await b.eval('window.__places')
console.log('median of '+REPS+' paints each, alternating, one process\n')
console.log('place'.padEnd(22)+'3D old'.padStart(9)+'3D new'.padStart(9)+'  Δ'.padStart(8)+'2D old'.padStart(10)+'2D new'.padStart(9)+'  Δ'.padStart(8))
let o3=0,n3=0,o2=0,n2=0
for(const p of places){
 const a=await b.eval(`window.__ab(${JSON.stringify(p)},'3d',${REPS})`)
 const d=await b.eval(`window.__ab(${JSON.stringify(p)},'2d',${REPS})`)
 o3+=a.old;n3+=a.new;o2+=d.old;n2+=d.new
 const pc=(x,y)=>((y-x)/Math.max(x,.05)*100).toFixed(0)+'%'
 console.log(p.padEnd(22)+a.old.toFixed(2).padStart(9)+a.new.toFixed(2).padStart(9)+pc(a.old,a.new).padStart(8)
  +d.old.toFixed(2).padStart(10)+d.new.toFixed(2).padStart(9)+pc(d.old,d.new).padStart(8))
}
console.log('\nTOTAL'.padEnd(22)+o3.toFixed(2).padStart(9)+n3.toFixed(2).padStart(9)+(((n3-o3)/o3*100).toFixed(0)+'%').padStart(8)
 +o2.toFixed(2).padStart(10)+n2.toFixed(2).padStart(9)+(((n2-o2)/o2*100).toFixed(0)+'%').padStart(8))
console.log('(ms per tile. 3D = city/third.js groundOf, 672x672. 2D = city/scene.js street, isometric at r=20.)')
if(b.errors.length)console.log('page errors: '+b.errors.join(' | '))
await b.close();srv.close()
