// Does a district have a road signature of its own?
//
// The plan's Stage D: "Districts already exist (Downtown, Old town, Sunset Strip, The Heights) but
// read similarly at speed. Each needs a distinct ROAD signature, not just distinct buildings."
//
// Measured, over 1183 city chunks:
//
//   district          chunks   road%   carriageway half-width   blocks merged
//   Downtown            405     46%          7.11 m                 44%
//   Freight yards       237     46%          6.71 m                 41%
//   Sunset Strip        205     49%          7.32 m                 31%
//   Old town            187     51%          7.35 m                 26%
//   The Heights         139     50%          7.12 m                 32%
//
// So the plan is right, and the numbers say exactly HOW right: the carriageway is the same width
// everywhere to within 0.6 m, and the share of a chunk that is road is the same to within 5 points.
// Driving from Downtown into the Old town, the road itself does not change at all.
//
// One thing already does differ, and it is worth not throwing away: how often neighbouring blocks
// merge into a bigger one - 44% downtown against 26% in the old town, which is a real difference in
// block size. Downtown has the bigger blocks and the old town the smaller ones, which is the right
// way round.
//
// This check does not pretend Stage D is done. It pins the baseline so that when a district is given
// its own road - a narrower old-town street, a boulevard downtown - the change is provably real and
// not a story about a screenshot. It also holds the one difference that already exists.
import assert from 'assert'
import {World} from '../city/world.js'
import {ground} from '../city/ground.js'

const B=48,SEED=413
const CITY=['Downtown','Old town','Sunset Strip','The Heights','Freight yards']
const w=new World(SEED)
const acc=new Map()
for(let i=-30;i<=30;i++)for(let j=-30;j<=30;j++){
 let c;try{w.stream(i*B,j*B,0);c=w.at(i*B,j*B)}catch(e){continue}
 if(!c||!CITY.includes(c.zone))continue
 const e=acc.get(c.zone)||{n:0,road:0,pts:0,halfw:[],merged:0}
 e.n++
 for(const along of [12,24,36]){
  let d=0
  for(;d<20;d+=.25)if(w.surface(i*B+d,j*B+along)!=='road')break
  if(d>0)e.halfw.push(d)
 }
 for(let a=2;a<48;a+=4)for(let b2=2;b2<48;b2+=4){e.pts++;if(w.surface(i*B+a,j*B+b2)==='road')e.road++}
 if(c.merge)e.merged++
 acc.set(c.zone,e)
}
const rows=[...acc].filter(([,e])=>e.n>=40).map(([z,e])=>({z,n:e.n,
 road:100*e.road/e.pts, w:e.halfw.reduce((a,b2)=>a+b2,0)/Math.max(1,e.halfw.length), merged:100*e.merged/e.n}))
assert(rows.length>=4,'only '+rows.length+' districts found with enough chunks - the sweep is wrong')

// 1. block size still differs between districts: downtown blocks are bigger than old-town ones
const merged=rows.map(r=>r.merged)
assert(Math.max(...merged)-Math.min(...merged)>8,'every district now merges its blocks at the same '
 +'rate ('+merged.map(m=>m.toFixed(0)+'%').join(', ')+') - the one way the districts differ on the '
 +'ground has been flattened')
const down=rows.find(r=>r.z==='Downtown'), old=rows.find(r=>r.z==='Old town')
if(down&&old)assert(down.merged>old.merged,'Downtown now has SMALLER blocks than the Old town '
 +'('+down.merged.toFixed(0)+'% against '+old.merged.toFixed(0)+'%), which is the wrong way round')

// 2. the carriageway is the same everywhere - recorded, not asserted as good. When a district is
//    given a road of its own this bound is what proves it happened.
const widths=rows.map(r=>r.w)
const spread=Math.max(...widths)-Math.min(...widths)
assert(spread<3,'the carriageway width now varies by '+spread.toFixed(2)+' m between districts. That '
 +'is Stage D being done - which is good - so this bound has served its purpose and should be '
 +'rewritten as the new signature rather than deleted')

console.log('districts: '+rows.length+' sampled; carriageway '+Math.min(...widths).toFixed(2)+'-'
 +Math.max(...widths).toFixed(2)+' m (spread '+spread.toFixed(2)+'), road '
 +Math.min(...rows.map(r=>r.road)).toFixed(0)+'-'+Math.max(...rows.map(r=>r.road)).toFixed(0)+'%, '
 +'blocks merged '+Math.min(...merged).toFixed(0)+'-'+Math.max(...merged).toFixed(0)+'%')
for(const r of rows.sort((a,b)=>b.n-a.n))console.log('       '+r.z.padEnd(15)+String(r.n).padStart(5)
 +'  road '+r.road.toFixed(0)+'%  width '+r.w.toFixed(2)+' m  merged '+r.merged.toFixed(0)+'%')

// --- AND NOW THE ROAD ITSELF DIFFERS -------------------------------------------------------------
//
// The width could not be changed in a tick - TERRAIN.roadEdge has about seventy literal uses across
// eight files - but the SURFACE could, and it is what you actually look at. An old town is cobbled,
// a downtown avenue carries a painted median, a beachfront strip is bleached pale. Measured the only
// honest way: paint each district's tile into a counting canvas and compare what came out.
{
 // A COUNT OF MARKS IS A PROXY, and it is worth saying so rather than letting the number stand in
 // for the thing. Freight yards paints only 36 marks more than a district with no signature at all,
 // and yet its road reads clearly, because what it draws is four long dark ruts down the lanes - a
 // handful of fills that cover a lot of road. Old town paints a thousand extra and each one is a
 // cobble the size of your hand. So this check can tell you that a signature is PRESENT and that no
 // two have collapsed into one; it cannot tell you whether one looks good. Looking is for looking:
 // the cobbles and the concrete joints were both checked from the chase camera at ground level.
 const paint=zone=>{
  let fills=0; const colours=new Map()
  const c={fillStyle:'#000',strokeStyle:'#000',lineWidth:1,font:'',textAlign:'',textBaseline:'',
   save(){},restore(){},beginPath(){},closePath(){},moveTo(){},lineTo(){},arc(){},rect(){},
   roundRect(){},clip(){},fill(){fills++;colours.set(this.fillStyle,(colours.get(this.fillStyle)||0)+1)},
   stroke(){},setLineDash(){},translate(){},rotate(){},scale(){},fillText(){},
   createLinearGradient(){return {addColorStop(){}}},createPattern(){return null},
   fillRect(){fills++;colours.set(this.fillStyle,(colours.get(this.fillStyle)||0)+1)},
   drawImage(){},measureText(){return {width:1}},getTransform(){return {a:1,b:0,c:0,d:1,e:0,f:0}},
   resetTransform(){},setTransform(){},putImageData(){},createImageData(){return {data:[]}}}
  try{ground(c,{zone,coast:false,rural:false,wear:0,i:3,j:5,x:144,y:240,items:[]},true)}catch(e){return null}
  return {fills,colours:colours.size}
 }
 // The Heights was the "plain" control in the first version of this check. It has a road of its own
 // now - poured concrete with a joint between the slabs - so the control had to become a district
 // that has NOT been given one, or the check would be comparing two signatures and calling one of
 // them nothing.
 const SIGNED=['Old town','Downtown','Sunset Strip','The Heights','Freight yards']
 const CONTROL='Crown Heights'
 const plain=paint(CONTROL)
 assert(plain,'painting the control district ('+CONTROL+') threw - the check cannot see a road at all')
 const got=new Map()
 for(const z of SIGNED){
  const v=paint(z)
  assert(v,'painting a '+z+' tile threw - the check cannot see the road at all')
  assert(v.fills>plain.fills,'a '+z+' street paints no more than a district with no signature at all '
   +'('+v.fills+' against '+plain.fills+') - its road is missing and it reads like everywhere else')
  got.set(z,v.fills)
 }
 // and they must differ from EACH OTHER, not merely from the control
 assert(new Set(got.values()).size===SIGNED.length,'two districts paint exactly the same number of '
  +'marks ('+[...got].map(([z,n])=>z+' '+n).join(', ')+') - that is not '+SIGNED.length+' signatures, '
  +'it is fewer, repeated')
 console.log('       road surfaces: '+[...got].sort((a,b)=>b[1]-a[1]).map(([z,n])=>z+' '+n).join(', ')
  +'  (no signature: '+CONTROL+' '+plain.fills+')')
}
