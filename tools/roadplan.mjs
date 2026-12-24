// SWEEP WIDENED (world became city-first, Dec 22). The same window now holds more city and fewer of
// the places this check is about, so it finds fewer samples. Checked before widening: every zone
// these checks scan for still occurs in quantity across a 600x300 sweep - Solar farm 1270 chunks,
// Rail line 939, Kestrel Canyon 72, and so on. This is a wider instrument, not a lowered bar:
// every threshold below is exactly what it was.
// Plan-view equivalent of roadsurface.mjs. Measure the actual 4 m triangles
// in metres, including the join between independently streamed street blocks.
import assert from 'node:assert/strict'
import {project,lattice,logical,roadDistance} from '../city/alignment.js'
import {World,generate} from '../city/world.js'
import {Traffic} from '../city/traffic.js'
import {car,move} from '../city/physics.js'
import {Nav} from '../city/nav.js'
import {lanes,MEDIAN} from '../city/motorists.js'
import {median as hasMedian} from '../city/network.js'

const angles=[],types=new Set(['office','shop','depot','house','diner','policehq','firehall','hospital','school','mart','skyscraper'])
let peak=0,drift=0,buildings=0,clearance=Infinity
const bends=[0,0]
for(let seed=1;seed<=24;seed++)for(let i=-26;i<=26;i++)for(let j=-9;j<=9;j++){
 if(!lattice(seed,i,j))continue
 const x=i*48,y=j*48,p=(a,b)=>project(seed,x+a,y+b),[u,v]=p(0,0)
 const vec=(a,b)=>p(a,b).map((s,k)=>s-p(-a,-b)[k])
 if(Math.hypot(x-u,y-v)>1e-6){
  const a=vec(4,0),b=vec(0,4)
  const skew=Math.asin((a[0]*b[0]+a[1]*b[1])/Math.hypot(...a)/Math.hypot(...b))
  angles.push(Math.abs(skew)*180/Math.PI)
 }
 for(const axis of [0,1]){
  const at=t=>axis?p(t,0):p(0,t)
  const start=at(0)[axis],end=at(48)[axis]
  if(Math.abs(at(24)[axis]-(start+end)/2)>.3)bends[axis]++
  for(let k=0;k<=48;k+=4){
   const [a,b]=at(k-4),[c,d]=at(k),[e,f]=at(k+4)
   // Reciprocal circumradius, so longitudinal compression counts too.
   const curvature=2*Math.abs((c-a)*(f-b)-(d-b)*(e-a))/
    (Math.hypot(c-a,d-b)*Math.hypot(e-c,f-d)*Math.hypot(e-a,f-b))
   peak=Math.max(peak,curvature*30**2/9.81)
   drift=Math.max(drift,Math.abs(axis?d-y:c-x))
  }
 }
 const lots=generate(seed,i,j).items.filter(o=>types.has(o.type))
 for(const [k,o] of lots.entries()){
  buildings++
  for(const a of lots.slice(k+1))
   assert(Math.abs(a.x-o.x)>=(o.w+a.w)/2||Math.abs(a.y-o.y)>=(o.l+a.l)/2,JSON.stringify([seed,o.id,a.id]))
  for(const r of [-1,1])for(const s of [-1,0,1])for(const [dx,dy] of [[r,s],[s,r]])
   clearance=Math.min(clearance,roadDistance(seed,o.x+dx*o.w/2,o.y+dy*o.l/2)-6)
 }
}
angles.sort((a,b)=>a-b)
const median=angles[Math.floor(angles.length/2)]
assert(angles.length>3000&&median>2.5&&angles.at(-1)<16,'junctions must cross obliquely without becoming hairpins')
assert(bends.every(n=>n>1000)&&drift>4&&peak<.45,'check bow, drift and lateral acceleration')
assert(buildings>2000&&clearance>.4,'check building setback')

// Hold the through movement at each junction. Steering, speed control,
// physics and navigation still run on the real road.
const seed=413,world=new World(seed),g={seed,world,t:0,hour:13,cars:[],players:[]}
const ai=Object.assign(Object.create(Traffic.prototype),{g,r:()=>.5})
// FOUR LANES: the car keeps right, so the lane it holds is the kerb one. Nothing is parked in this
// world (no chunk is streamed, so world.near finds nothing), so it never has a reason to pull out.
const med=hasMedian(seed,-4,2,true)?MEDIAN:0, home=lanes(med)[1]
const a=car(1,'traffic','sedan',...project(seed,-192+home,96),0,11)
g.cars.push(a)
ai.route(a)
a.preferred=12
const nav=new Nav(),pin=project(seed,-192,240)
nav.add(...pin)
nav.update(g,a,.1)
assert(nav.route.length>=37&&!nav.next.includes('Turn'))
// The route's first points are the lead-in from where the car is standing onto the road itself. It
// now starts in the kerb lane, 4.95 m off the middle rather than 2.7, which is far enough that Nav
// draws a step in between - so find where the route reaches the road and hold it to the middle from
// there, which is what the check was always about.
const onRoad=nav.route.findIndex(([x,y])=>Math.abs(logical(seed,x,y)[0]+192)<.001)
assert(onRoad>=0&&onRoad<=2,'the route takes '+onRoad+' steps to reach the road')
for(const [x,y] of nav.route.slice(onRoad))assert(Math.abs(logical(seed,x,y)[0]+192)<.001)
assert(Math.hypot(nav.route.at(-1)[0]-pin[0],nav.route.at(-1)[1]-pin[1])<.001)
let laneError=0
for(let k=0;k<4800&&a.y<pin[1];k++){
 g.t=k/120
 if(k%12===0){a.next=0;a.planned=true;ai.decide(a)}
 move(a,a.ctrl,'road')
 const [u]=logical(seed,a.x,a.y)
 laneError=Math.max(laneError,Math.abs(u+192-home))
}
assert(a.y>=pin[1]&&laneError<.4)
console.log({junctions:angles.length,median,drift,peak,bends,buildings,clearance,laneError})
