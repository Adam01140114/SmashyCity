// TOOL, not a check - the suite skips it (it takes arguments / is an instrument).
// TOOL, not a check. Measures the world's GEOGRAPHY: how much a 480 m straight run of road climbs,
// by zone; the distribution of road gradient against GEOGRAPHY.md's budget; how far a driver can see
// along the road before a car on it is hidden; and how many crests a kilometre of road has.
//
// Honesty rules it follows, from AUDIT.md:
//  - every sample's surface is asserted to be road, and a run that leaves the road is thrown away
//    (a rail is a straight line in logical space; the street under it ends);
//  - roads are displaced off the chunk grid by alignment.js, so the run is walked in LOGICAL space
//    and projected out - sampling world x = ci*48 would drift off the carriageway, the run would be
//    discarded, and the sample would be biased to unwarped chunks;
//  - the step is part of the measurement: 4 m, the sample grid's own spacing. Nothing is skipped.
//  - "hidden" means hidden by something you would notice. Bare occlusion reads the road's own 10 cm
//    roll as a hill: the first version of this reported a 136 m horizon on a world nobody would call
//    hilly. A car (1.5 m) has to be out of sight for it to count.
import {ground} from '../city/terrain.js'
import {B,World,zone} from '../city/world.js'
import {project} from '../city/alignment.js'

const SEED=+(process.env.SEED||413)
const HALF=+(process.env.HALF||24)        // 49 x 49 chunks
const RUN=480, STEP=4, GRADE=20           // the run, the sample step, the window a grade is read over
const ONLY=process.env.ZONE||''

const w=new World(SEED)
const runs=[];let tried=0,left=0

for(let ci=-HALF;ci<=HALF;ci++)for(let cj=-HALF;cj<=HALF;cj++){
 const z=zone(SEED,ci,cj)
 if(ONLY&&z!==ONLY)continue
 for(const vertical of [true,false]){
  tried++
  const hs=[];const n=RUN/STEP
  let ok=true
  for(let k=0;k<=n;k++){
   const lx=vertical?ci*B:ci*B+k*STEP, ly=vertical?cj*B+k*STEP:cj*B
   const [x,y]=project(SEED,lx,ly)
   if(w.surface(x,y)!=='road'){ok=false;break}
   hs.push(ground(SEED,x,y))
  }
  if(!ok){left++;continue}
  const grades=[],g=GRADE/STEP
  for(let k=0;k+g<hs.length;k++)grades.push((hs[k+g]-hs[k])/GRADE)
  runs.push({zone:z,hs,grades,range:Math.max(...hs)-Math.min(...hs)})
 }
}
const pct=(a,q)=>a[Math.min(a.length-1,Math.floor(a.length*q))]

// how far before a car on the road ahead is out of sight
function horizon(hs){
 const CAR=1.5,eye=hs[0]+1.5;let worst=-1e9
 for(let k=1;k<hs.length;k++){
  const d=k*STEP
  if(worst*d+eye-hs[k]>CAR)return d
  worst=Math.max(worst,(hs[k]-eye)/d)
 }
 return RUN+1                             // nothing on the whole run is ever hidden
}
// crests of the 20 m-smoothed profile with at least a metre of prominence either side
function crests(hs){
 const s=[];for(let k=0;k<hs.length;k++){let a=0,n=0;for(let d=-2;d<=2;d++){const i=k+d;if(i>=0&&i<hs.length){a+=hs[i];n++}}s.push(a/n)}
 const out=[]
 for(let k=1;k<s.length-1;k++)if(s[k]>s[k-1]&&s[k]>=s[k+1]){
  const prom=Math.min(s[k]-Math.min(...s.slice(Math.max(0,k-20),k)),s[k]-Math.min(...s.slice(k+1,k+21)))
  if(prom>=1)out.push([k*STEP,prom])
 }
 return out
}
for(const r of runs){r.hz=horizon(r.hs);r.cr=crests(r.hs)}

// ---- 1. the zone table -------------------------------------------------------------------------
const byZone=new Map()
for(const r of runs){const a=byZone.get(r.zone)||[];a.push(r);byZone.set(r.zone,a)}
const km=runs.length*RUN/1000
console.log('\n=== seed '+SEED+', '+(HALF*2+1)+'x'+(HALF*2+1)+' chunks: '+runs.length+' straight '+RUN+' m runs of road ('
 +km.toFixed(0)+' km), '+left+' of '+tried+' discarded for leaving the road ===')
console.log('                       runs   |---- rise+fall over '+RUN+' m ----|  |- grade -|  hidden   crests')
console.log('zone                          median    mean     p90     max   median   p99    at (m)   per km')
const rows=[...byZone].filter(([,a])=>a.length>=8).map(([z,a])=>{
 const rg=a.map(r=>r.range).sort((p,q)=>p-q),gr=a.flatMap(r=>r.grades.map(Math.abs)).sort((p,q)=>p-q)
 const hz=a.map(r=>r.hz).sort((p,q)=>p-q)
 return {z,n:a.length,med:pct(rg,.5),mean:rg.reduce((p,q)=>p+q,0)/rg.length,p90:pct(rg,.9),max:rg[rg.length-1],
  g50:pct(gr,.5),g99:pct(gr,.99),hz:pct(hz,.5),cr:a.reduce((n,r)=>n+r.cr.length,0)/(a.length*RUN/1000)}
}).sort((p,q)=>q.med-p.med)
const line=r=>r.z.padEnd(22)+String(r.n).padStart(5)+r.med.toFixed(1).padStart(8)+r.mean.toFixed(1).padStart(8)
 +r.p90.toFixed(1).padStart(8)+r.max.toFixed(1).padStart(8)+(100*r.g50).toFixed(2).padStart(8)+'%'
 +(100*r.g99).toFixed(1).padStart(7)+'%'+String(r.hz>RUN?'none':r.hz).padStart(8)+r.cr.toFixed(2).padStart(9)
for(const r of rows)console.log(line(r))
{const rg=runs.map(r=>r.range).sort((p,q)=>p-q),gr=runs.flatMap(r=>r.grades.map(Math.abs)).sort((p,q)=>p-q)
 const hz=runs.map(r=>r.hz).sort((p,q)=>p-q)
 console.log(line({z:'ALL',n:runs.length,med:pct(rg,.5),mean:rg.reduce((p,q)=>p+q,0)/rg.length,p90:pct(rg,.9),
  max:rg[rg.length-1],g50:pct(gr,.5),g99:pct(gr,.99),hz:pct(hz,.5),cr:runs.reduce((n,r)=>n+r.cr.length,0)/km}))}

// ---- 1b. ORDINARY INLAND STREETS, which is what this update is about. The all-runs table above mixes
// three different things: hand-built mountain and gorge districts that were never flat, shore blocks the
// water mask irons down to sea level, and the ordinary streets of the city. Averaged together they hide
// each other. A run counts as inland here if no part of it is within 4 m of the water.
const HANDBUILT=new Set(['Cathedral Woods','Crown Heights','Pacific Steps','Fernwood','Oak wood','Fields',
 'Ribbon Street','Snowcap Divide','Copper Gorge','Cedar Pass','Pelican Bluffs','Breakwater','The Sound'])
for(const [what,pick] of [['INLAND STREETS ONLY',r=>Math.min(...r.hs)>4],
  ['ORDINARY CITY STREETS (inland, and not a hand-built landform district)',r=>Math.min(...r.hs)>4&&!HANDBUILT.has(r.zone)]])
{const inland=runs.filter(pick)
 const rg=inland.map(r=>r.range).sort((p,q)=>p-q),gr2=inland.flatMap(r=>r.grades.map(Math.abs)).sort((p,q)=>p-q)
 const hz2=inland.map(r=>r.hz).sort((p,q)=>p-q)
 console.log('\n'+what+' - '+inland.length+' runs, '+(inland.length*RUN/1000).toFixed(0)+' km')
 console.log(line({z:'  inland',n:inland.length,med:pct(rg,.5),mean:rg.reduce((p,q)=>p+q,0)/rg.length,p90:pct(rg,.9),
  max:rg[rg.length-1],g50:pct(gr2,.5),g99:pct(gr2,.99),hz:pct(hz2,.5),cr:inland.reduce((n,r)=>n+r.cr.length,0)/(inland.length*RUN/1000)}))
 console.log('  nothing ever hidden on '+(100*inland.filter(r=>r.hz>RUN).length/inland.length).toFixed(1)
  +'% of them; over 20% grade on '+(100*gr2.filter(g=>g>.2).length/gr2.length).toFixed(2)+'% of samples')}

// ---- 2. the gradient distribution, against GEOGRAPHY.md's budget -------------------------------
const BANDS=[[0,.005,'dead level   <0.5%'],[.005,.04,'downtown    0.5-4%'],[.04,.06,'suburban      4-6%'],
 [.06,.12,'hillside     6-12%'],[.12,.20,'exceptional 12-20%'],[.20,1e9,'over budget   >20%']]
const hist=BANDS.map(()=>0);let tot=0
for(const r of runs)for(const g of r.grades){const a=Math.abs(g);tot++
 for(let k=0;k<BANDS.length;k++)if(a>=BANDS[k][0]&&a<BANDS[k][1]){hist[k]++;break}}
console.log('\n=== road gradient ('+GRADE+' m window, every '+STEP+' m), '+tot.toLocaleString()+' samples ===')
for(let k=0;k<BANDS.length;k++)console.log(BANDS[k][2].padEnd(22)+(100*hist[k]/tot).toFixed(1).padStart(7)+'%  '+'#'.repeat(Math.round(55*hist[k]/tot)))
const gr=runs.flatMap(r=>r.grades.map(Math.abs)).sort((p,q)=>p-q)
console.log('median '+(100*pct(gr,.5)).toFixed(2)+'%  p90 '+(100*pct(gr,.9)).toFixed(2)+'%  p99 '+(100*pct(gr,.99)).toFixed(2)
 +'%  max '+(100*gr[gr.length-1]).toFixed(1)+'%')

// ---- 3. level stretches, and the pool notflat's launch test stands on --------------------------
let best=0,bestAt=null,levelM=0,totM=0
for(const r of runs){let run=0
 for(const g of r.grades){totM+=STEP
  if(Math.abs(g)<.005){run+=STEP;levelM+=STEP;if(run>best){best=run;bestAt=r.zone}}else run=0}}
console.log('\nlongest continuously level stretch (<0.5% grade): '+best+' m, in '+bestAt
 +'   |  share of road dead level: '+(100*levelM/totM).toFixed(1)+'%')
const gentle=runs.filter(r=>{const h=r.hs.slice(0,76);return Math.max(...h)-Math.min(...h)<4}).length
console.log('runs with under 4 m of relief over their first 300 m (notflat needs a pool of these): '+gentle
 +' of '+runs.length+' ('+(100*gentle/runs.length).toFixed(1)+'%)')

// ---- 4. what the driver sees ------------------------------------------------------------------
const hz=runs.map(r=>r.hz).sort((p,q)=>p-q)
console.log('\n=== sight line: how far before a car on the road ahead is hidden (eye 1.5 m) ===')
console.log('median '+(pct(hz,.5)>RUN?'never':pct(hz,.5)+' m')+'   p25 '+pct(hz,.25)+' m   p75 '+(pct(hz,.75)>RUN?'never':pct(hz,.75)+' m'))
console.log('runs where nothing is EVER hidden over '+RUN+' m: '+runs.filter(r=>r.hz>RUN).length+' of '+runs.length
 +' ('+(100*runs.filter(r=>r.hz>RUN).length/runs.length).toFixed(1)+'%)')
console.log('runs that hide the road inside 300 m: '+(100*runs.filter(r=>r.hz<=300).length/runs.length).toFixed(1)+'%')

// ---- 5. are the hills all the same hill? -------------------------------------------------------
const gaps=[],proms=[]
for(const r of runs){for(const [,p] of r.cr)proms.push(p)
 for(let k=1;k<r.cr.length;k++)gaps.push(r.cr[k][0]-r.cr[k-1][0])}
const gm=gaps.length?gaps.reduce((p,q)=>p+q,0)/gaps.length:0
const gsd=gaps.length?Math.sqrt(gaps.reduce((p,q)=>p+(q-gm)**2,0)/gaps.length):0
console.log('\n=== crests (prominence >= 1 m over a 80 m window) ===')
console.log(proms.length+' crests over '+km.toFixed(0)+' km = '+(proms.length/km).toFixed(2)+' per km; mean prominence '
 +(proms.reduce((p,q)=>p+q,0)/proms.length).toFixed(2)+' m, biggest '+Math.max(...proms).toFixed(1)+' m')
console.log('spacing between consecutive crests: mean '+gm.toFixed(0)+' m, sd '+gsd.toFixed(0)+' m, spread (sd/mean) '+(gsd/gm).toFixed(2))
