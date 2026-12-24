// TOOL, not a check - the suite skips it (it takes arguments / is an instrument).
// TOOL. WHERE ON THE ROAD THE ENERGY IS, by wavelength. notflat's body-g is a 1.4 Hz spring run over
// the raw height field, so at 30 m/s it is most excited by about 21 m of wavelength. This takes the
// height profile along the same straight roads notflat drives, detrends it, and reports how many
// millimetres rms sit in each wavelength band - with this agent's layers ON and OFF in the same tree,
// so the question "is the 20 m content mine" gets an answer instead of an argument.
// AFTER is this tree; BEFORE is any other tree to compare against (env BEFORE=/path/to/copy)
const AFTER=await import('../city/terrain.js')
const BEFORE=await import((process.env.BEFORE||'..')+'/city/terrain.js')
const W=await import('../city/world.js')
const {B,World}=W
const SEEDS=[413,4242]
function roads(limit){
 const out=[]
 for(const seed of SEEDS){const w=new World(seed)
  for(let ci=-10;ci<=40&&out.length<limit;ci+=3)for(let cj=-20;cj<=40;cj+=7){
   const x=ci*B,y=cj*B+4;let road=true
   for(let d=0;d<300;d+=30){w.stream(x,y+d,1);if(w.surface(x,y+d)!=='road')road=false}
   if(!road)continue
   out.push([seed,x,y]);break}}
 return out
}
const RS=roads(40)
const BANDS=[[4,12],[12,30],[30,60],[60,140],[140,400]]
function spec(m){
 const N=600,DX=0.5                      // 300 m at 0.5 m
 const acc=BANDS.map(()=>0);let n=0
 for(const [seed,x,y] of RS){
  const h=[];for(let k=0;k<N;k++)h.push(m.ground(seed,x,y+k*DX))
  // detrend: take out the straight line, which is GRADE, not roughness
  let sx=0,sy=0,sxx=0,sxy=0
  for(let k=0;k<N;k++){sx+=k;sy+=h[k];sxx+=k*k;sxy+=k*h[k]}
  const b=(N*sxy-sx*sy)/(N*sxx-sx*sx),a=(sy-b*sx)/N
  const r=h.map((v,k)=>v-(a+b*k))
  for(let bi=0;bi<BANDS.length;bi++){
   const [lo,hi]=BANDS[bi];let e=0
   for(let f=Math.ceil(N*DX/hi);f<=Math.floor(N*DX/lo)&&f<N/2;f++){
    let re=0,im=0
    for(let k=0;k<N;k++){const t=2*Math.PI*f*k/N;re+=r[k]*Math.cos(t);im+=r[k]*Math.sin(t)}
    e+=(re*re+im*im)*2/(N*N)
   }
   acc[bi]+=e
  }
  n++
 }
 return acc.map(v=>Math.sqrt(v/n)*1000)   // mm rms per band
}
const bb=spec(BEFORE),aa=spec(AFTER)
console.log(RS.length+' straight roads, 300 m each, height detrended (grade removed)')
console.log('wavelength band        before      after     change')
for(let i=0;i<BANDS.length;i++)
 console.log((BANDS[i][0]+'-'+BANDS[i][1]+' m').padEnd(22)+bb[i].toFixed(1).padStart(8)+' mm'
  +aa[i].toFixed(1).padStart(9)+' mm'+((aa[i]-bb[i])>=0?'   +':'   ')+(aa[i]-bb[i]).toFixed(1)+' mm')
