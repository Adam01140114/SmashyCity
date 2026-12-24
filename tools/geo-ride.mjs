// TOOL, not a check - the suite skips it (it takes arguments / is an instrument).
// TOOL. notflat.mjs's ride half on its own - the same roads, the same quarter car, the same rules out of
// game.js - so a profile can be tuned against the ride without waiting for the 1,587-patch flatness
// survey that is the slow part of that check.
const R=process.env.R||'..'
const T=await import(R+'/city/'+(process.env.TERRAIN||'terrain.js'))
const {ground,slope}=T
const W=await import(R+'/city/world.js')
const {B,World}=W
const SEEDS=[413,4242], SPEED=30, FRAME=1/60, SUB=1/240
function straightRoads(limit){
 const out=[]
 for(const seed of SEEDS){
  const w=new World(seed)
  for(let ci=-10;ci<=40&&out.length<limit;ci+=3)for(let cj=-20;cj<=40;cj+=7){
   const x=ci*B,y=cj*B+4
   let road=true
   for(let d=0;d<300;d+=30){w.stream(x,y+d,1);if(w.surface(x,y+d)!=='road')road=false}
   if(!road)continue
   out.push([seed,x,y]);break
  }
 }
 return out
}
function drive(seed,x,y,metres){
 let pg=null,launches=0
 const G=[];for(let d=0;d<=metres;d+=SPEED*FRAME)G.push(ground(seed,x,y+d))
 for(let i=1;i<G.length;i++){const gv=(G[i]-G[i-1])/FRAME;if(pg!==null&&pg-gv>1)launches++;pg=gv}
 const wn=2*Math.PI*1.4,Z=.5
 let z=0,v=0,sum=0,n=0;const sx=[]
 for(let d=0;d<=metres;d+=SPEED*SUB){
  const g=ground(seed,x,y+d),a=-wn*wn*(z-g)-2*Z*wn*v
  v+=a*SUB;z+=v*SUB
  if(d>20){sum+=(a/9.81)**2;n++}
  sx.push(slope(seed,x,y+d)[0])
 }
 const mean=sx.reduce((p,q)=>p+q,0)/sx.length
 let vx=0,drift=0
 for(const s of sx){vx-=(s-mean)*9*SUB;drift+=vx*SUB}
 return {launches,rms:Math.sqrt(sum/n),drift:Math.abs(drift),relief:Math.max(...G)-Math.min(...G)}
}
const runs=straightRoads(40).map(([seed,x,y])=>({seed,x,y,...drive(seed,x,y,300)}))
const km=runs.length*.3, gentle=runs.filter(r=>r.relief<4)
const rms=runs.map(r=>r.rms).sort((a,b)=>a-b), dr=runs.map(r=>r.drift).sort((a,b)=>a-b)
for(const r of runs)if(r.relief<4&&r.launches)console.log('  GENTLE ROAD LAUNCH at '+r.x+','+r.y+' seed '+r.seed+' relief '+r.relief.toFixed(2)+' launches '+r.launches)
console.log((process.env.LABEL||'').padEnd(12)+runs.length+' roads  take-offs/km '+(runs.reduce((n,r)=>n+r.launches,0)/km).toFixed(2)
 +'  gentle roads '+gentle.length+' (launches '+gentle.reduce((n,r)=>n+r.launches,0)+')'
 +'  body '+rms[rms.length>>1].toFixed(3)+'g rms (smoothest '+rms[0].toFixed(3)+')  wander '+dr[dr.length>>1].toFixed(1)+' m')
