// Road records (driving.md: "reward curiosity without interrupting a drive"). Signed roads you can time yourself on
// from either end. Drive in past the sign at one end and the clock starts; come off the far end and you get one small
// result: your time, your best, whether you kept it clean. No race and no menu, and you can leave it any time.
//
// Bests are kept per world (seed), road (with its revision), way round, and kind of car: a motorbike's time never sits
// beside a lorry's. They live in g.roads (main.js keeps them in prefs.stats.roads, so the cloud save carries them
// too); a new best emits 'record' for main.js to save it.
//
// The roads:
//   Breakwater Run   the coast road, the north edge street to the east one (breakwater.js)
//   Headland Ridge   the road over the headland, the tunnel's mouth to the clifftop (breakwater.js)
//   Bluffs Avenue    the winding avenue north of the start, corner to corner (region.js bypass, roads.js overlays)
//   Summit Climb     a snow mountain's serpentine, its foot to the lookout on top (mountain.js)
import {bwRoad} from './breakwater.js'
import {bypass} from './region.js'
import {overlays} from './roads.js'
import {massif} from './mountain.js'
import {autos} from './physics.js'
const B=48,{hypot,atan2,cos,floor,min}=Math
export const clock=s=>floor(s/60)+':'+(s%60).toFixed(1).padStart(4,'0')
const cache=new Map
// the winding avenue as one line: each chunk's bend (an overlay from corner to corner), joined end to end
function avenue(seed){
 const pts=[];let at=null
 for(let j=1;j<=7;j++)for(let i=-2;i<=2;i++){
  if(!bypass(seed,i,j))continue
  const L=overlays(seed,i,j)?.lines?.[0];if(!L)continue
  let p=L.pts.map(([u,v])=>[i*B+u,j*B+v])
  if(at&&hypot(p[0][0]-at[0],p[0][1]-at[1])>1)p.reverse()
  if(at&&hypot(p[0][0]-at[0],p[0][1]-at[1])>1)return null
  pts.push(...(pts.length?p.slice(1):p));at=pts.at(-1)
 }
 return pts.length>8?pts:null
}
// the signed roads within reach of (x, y)
export function roadsNear(seed,x,y){
 let fixed=cache.get(seed)
 if(!fixed){
  fixed=[{id:'breakwater',rev:1,name:'Breakwater Run',pts:bwRoad(seed).map(p=>[p[0],p[1]])},{id:'ridge',rev:1,name:'Headland Ridge',pts:bwRoad(seed,'ridge').map(p=>[p[0],p[1]])}]
  const av=avenue(seed);if(av)fixed.push({id:'avenue',rev:1,name:'Bluffs Avenue',pts:av})
  for(const r of fixed){let n=0;for(let k=1;k<r.pts.length;k++)n+=hypot(r.pts[k][0]-r.pts[k-1][0],r.pts[k][1]-r.pts[k-1][1]);r.len=n}
  if(cache.size>8)cache.clear();cache.set(seed,fixed)
 }
 const out=fixed.filter(r=>r.pts.some((p,k)=>k%8===0&&hypot(p[0]-x,p[1]-y)<300))
 // (a mountain's serpentine where you are)
 const M=massif(seed,floor(x/B),floor(y/B))
 if(M){let n=0;for(let k=1;k<M.pts.length;k++)n+=hypot(M.pts[k][0]-M.pts[k-1][0],M.pts[k][1]-M.pts[k-1][1]);out.push({id:'summit'+M.ai+'_'+M.aj,rev:1,name:'Summit Climb',pts:M.pts,len:n})}
 return out
}
// the kind of car, for keeping like with like
const kindOf=a=>autos[a.model]?.kind||a.p.cls
export const recordKey=(seed,road,dir,a)=>seed+'|'+road.id+'.'+road.rev+'|'+(dir>0?'fwd':'back')+'|'+kindOf(a)
// how far (x, y) is from the road, and how far along it (metres)
function along(r,x,y){
 let bd=1e9,bs=0,s=0
 for(let k=1;k<r.pts.length;k++){
  const [ax,ay]=r.pts[k-1],[bx,by]=r.pts[k],dx=bx-ax,dy=by-ay,l=hypot(dx,dy)||1,t=Math.max(0,min(1,((x-ax)*dx+(y-ay)*dy)/(l*l))),d=hypot(x-ax-t*dx,y-ay-t*dy)
  if(d<bd){bd=d;bs=s+t*l}
  s+=l
 }
 return [bd,bs]
}
// each step (streets.js streetStep): start, follow and finish each player's run
export function recordsStep(g){
 if(g.end)return
 g.roads??={}
 for(const q of g.players){
  const a=q.car,run=q.road
  if(!a||q.out||!['car','bike'].includes(a.p.cls)){if(run)q.road=null;continue}
  if(run){
   // off the road (more than 30 m from it), or an hour on it: called off, quietly
   if((q.roadCheck=(q.roadCheck||0)+1)%30===0){const [d,s]=along(run.r,a.x,a.y);run.s=s;if(d>30||g.t-run.t0>3600){q.road=null;continue}}
   run.hp=Math.min(run.hp,a.hp);run.top=Math.max(run.top,a.v)
   const end=run.dir>0?run.r.pts.at(-1):run.r.pts[0]
   if(hypot(a.x-end[0],a.y-end[1])<11&&g.t-run.t0>run.r.len/90){
    const time=g.t-run.t0,key=recordKey(g.seed,run.r,run.dir,a),was=g.roads[key],best=!was||time<was,clean=run.hp>=run.hp0-.5
    if(best){g.roads[key]=+time.toFixed(2);const cash=Math.round(Math.min(60,10+run.r.len/40));g.coins+=cash;g.award(Math.round(run.r.len),run.r.name+' best · $'+cash);g.emit('record',{key,time})}
    g.emit('dispatch',{text:run.r.name+' · '+clock(time)+(best?was?' · New best (was '+clock(was)+')':' · First time':' · Best '+clock(was))+(clean?' · Clean':'')})
    q.road=null;q.roadDone=g.t
   }
   continue
  }
  if(a.v<3||g.t-(q.roadDone||-9)<4)continue
  // in past the sign at either end, going along the road
  for(const r of roadsNear(g.seed,a.x,a.y)){
   for(const dir of [1,-1]){
    const p=dir>0?r.pts[0]:r.pts.at(-1),n=dir>0?r.pts[Math.min(r.pts.length-1,6)]:r.pts[Math.max(0,r.pts.length-7)]
    if(hypot(a.x-p[0],a.y-p[1])>11)continue
    if(cos(atan2(n[0]-p[0],n[1]-p[1])-a.a)<.5)continue
    q.road={r,dir,t0:g.t,hp0:a.hp,hp:a.hp,top:a.v,s:0}
    const key=recordKey(g.seed,r,dir,a),best=g.roads[key]
    g.emit('dispatch',{text:r.name+' · Go'+(best?' · Best '+clock(best):'')})
    break
   }
   if(q.road)break
  }
 }
}
// the card on screen while you're on a run (main.js)
export function roadCard(g,q){
 const run=q?.road;if(!run||!q.car)return ''
 const best=g.roads?.[recordKey(g.seed,run.r,run.dir,q.car)]
 return run.r.name+'  ·  '+clock(g.t-run.t0)+(best?'  ·  Best '+clock(best):'')
}
// the start posts at the roads' ends (streets.js draws them: chequered posts each side, no collision): [x, y, yaw]
export function postsNear(seed,x,y){
 const out=[]
 for(const r of roadsNear(seed,x,y))for(const [p,n] of [[r.pts[0],r.pts[Math.min(4,r.pts.length-1)]],[r.pts.at(-1),r.pts[Math.max(0,r.pts.length-5)]]]){
  if(hypot(p[0]-x,p[1]-y)>170)continue
  const dx=n[0]-p[0],dy=n[1]-p[1],l=hypot(dx,dy)||1,ux=dx/l,uy=dy/l,w=r.id==='breakwater'?5.6:r.id.startsWith('summit')?4:4.6
  for(const s of [-1,1])out.push([p[0]+ux*3+uy*w*s,p[1]+uy*3-ux*w*s,atan2(ux,uy)])
 }
 return out
}
