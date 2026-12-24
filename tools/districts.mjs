// Does a district have a road signature of its own?
//
// The plan's Stage D: "Districts already exist (Downtown, Old town, Sunset Strip, The Heights) but
// read similarly at speed. Each needs a distinct ROAD signature, not just distinct buildings" -
// verified by "a check that samples road geometry per district and asserts they differ measurably -
// width, block size, junction spacing - rather than trusting that they look different."
//
// BLOCK SIZE IS NOW A PROPERTY OF THE DISTRICT, AND THIS CHECKS THAT IT IS.
//
// It used to check something else, and the difference is the whole point of this file. The old
// version measured the spread in how often the boulevard planner merged each district's blocks and
// asserted it was more than 8 points. Nothing decided that quantity: `network.js plan()` had no
// per-district term at all, so Downtown and the Old town were planned by identical code and what
// differed was only which landmarks happened to fall where. Measured over six seeds the spread was
// 5.1, 10.0, 17.7, 28.0, 20.2, 18.5 points - five seeds passed and the one the check pinned (413)
// failed, which is what a single-seed assertion on a noisy quantity does: it goes red by luck, for
// whoever next moves a landmark. AUDIT.md has the full account.
//
// So `city/world.js GRAIN` now declares one number per district - how coarse its street grain is -
// and `city/network.js` works its three levers out of it (how long a through block may run, how
// willing the district is to carry a through road, and how often a cross street between two blocks
// is never cut). This check asserts THE MECHANISM: that the grain a district declares is the grain
// that comes out on the ground, over six seeds, which is true however the landmarks fall.
//
// Measured, pooled over the six seeds below - 6,400 city blocks:
//
//   district        grain   blocks joined   mean block        what it reads as
//   Old town         0.12        16%        1.27 chunks (61 m)  small irregular blocks, junctions everywhere
//   Downtown         0.22        30%        1.71       (82 m)   a tight dense grid
//   Sunset Strip     0.38        34%        1.69       (81 m)   frontage, a little longer between the lights
//   The Heights      0.47        50%        2.59      (124 m)   suburban, long lazy blocks
//   Freight yards    0.76        54%        2.41      (115 m)   huge: a yard is one block
//
// The share joined follows the declared grain along one line, rate = 14 + 59 x grain, to within
// about nine points. The residual is real and worth knowing rather than tuning away: a district's
// blocks also have to fit between the water, the highway rows and the landmarks, the freight yards
// are cut up by the bay, and The Heights sits on the most unbroken ground in the city - so the same
// grain buys a different number of joined blocks in each of them. That is why the line is the SLACK
// guard here and the order and the per-seed spread are the mechanism test.
//
// WHAT IS MEASURED IS THE GROUND, not the planner. Every number below is read back off the streamed
// chunks' own merge bits - the same bits `city/roads.js` paints the street from and the car drives
// on - and the block each chunk belongs to is walked out of them, south while the street behind is
// joined and north while the street ahead is. Nothing here asks `network.js` what it meant to do.
import assert from 'assert'
import {World,grain} from '../city/world.js'
import {ground} from '../city/ground.js'

const B=48,SEEDS=[413,4242,7,99,2024,31337],R=25,WIDTH_SEED=413
const CITY=['Downtown','Old town','Sunset Strip','The Heights','Freight yards']
// A district needs this many chunks in a seed's window before that seed may speak about it - under
// that, one band's through road is most of the sample (seed 7's Heights is 29 chunks, and a single
// long block there would read as a grain the district never declared).
const ENOUGH=40

const pool=new Map(),seeds=[],wide=new Map()
for(const seed of SEEDS){
 const w=new World(seed),mg=new Map(),zn=new Map()
 for(let i=-R;i<=R;i++)for(let j=-R;j<=R;j++){
  let c;try{w.stream(i*B,j*B,0);c=w.at(i*B,j*B)}catch(e){continue}
  if(!c)continue
  zn.set(i+','+j,c.zone);mg.set(i+','+j,c.merge||0)
  if(seed!==WIDTH_SEED||!CITY.includes(c.zone))continue
  // The carriageway and the share of the chunk that is road, recorded on one seed as they always
  // were (see the bound at the bottom of this section).
  const e=wide.get(c.zone)||{n:0,road:0,pts:0,halfw:[]}
  e.n++
  for(const along of [12,24,36]){
   let d=0
   for(;d<20;d+=.25)if(w.surface(i*B+d,j*B+along)!=='road')break
   if(d>0)e.halfw.push(d)
  }
  for(let a=2;a<48;a+=4)for(let b2=2;b2<48;b2+=4){e.pts++;if(w.surface(i*B+a,j*B+b2)==='road')e.road++}
  wide.set(c.zone,e)
 }
 // The block each chunk stands in, walked out of the merge bits: bit 1 says the street on its south
 // side was never cut, bit 2 the street on its north side. An unjoined chunk is a block of one.
 const bit=(i,j)=>mg.get(i+','+j)||0
 const acc=new Map()
 for(const [key,z] of zn){
  if(!CITY.includes(z))continue
  const [i,j]=key.split(',').map(Number)
  let a=j;while(bit(i,a)&1)a--
  let b2=j;while(bit(i,b2)&2)b2++
  for(const m of [acc,pool]){
   const e=m.get(z)||{n:0,joined:0,len:0}
   e.n++;e.len+=b2-a+1;if(bit(i,j))e.joined++
   m.set(z,e)
  }
 }
 seeds.push({seed,rows:[...acc].filter(([,e])=>e.n>=ENOUGH)
  .map(([z,e])=>({z,n:e.n,rate:100*e.joined/e.n,len:e.len/e.n,g:grain(z)}))})
}
const rows=[...pool].map(([z,e])=>({z,n:e.n,rate:100*e.joined/e.n,len:e.len/e.n,g:grain(z)}))
 .sort((a,b)=>a.g-b.g)
assert(rows.length>=5,'only '+rows.length+' city districts found in the sweep - the sweep is wrong, '
 +'not the city')
console.log('districts: '+SEEDS.length+' seeds, '+rows.reduce((n,r)=>n+r.n,0)+' city blocks')
for(const r of rows)console.log('       '+r.z.padEnd(15)+'grain '+r.g.toFixed(2)+'  joined '
 +r.rate.toFixed(1).padStart(5)+'%  mean block '+r.len.toFixed(2)+' chunks ('+(48*r.len).toFixed(0)
 +' m)  n='+r.n)

// 1. EVERY SEED, not a lucky one. The old check asserted a spread on seed 413 alone, which was the
//    one seed of six where the spread was small. A mechanism holds on all of them: the districts
//    rank by their grain (Spearman, ties shared) and the coarsest is well clear of the finest.
const rank=v=>{const s=[...v].sort((a,b2)=>a-b2)
 return v.map(x=>{const f=s.indexOf(x);return (f+s.lastIndexOf(x))/2+1})}
for(const {seed,rows:rs} of seeds){
 assert(rs.length>=4,'seed '+seed+' found only '+rs.length+' districts with '+ENOUGH+'+ blocks')
 rs.sort((a,b2)=>a.g-b2.g)
 const rg=rank(rs.map(r=>r.g)),rr=rank(rs.map(r=>r.rate)),n=rs.length
 const d=rg.reduce((s,x,k)=>s+(x-rr[k])**2,0)
 const rho=1-6*d/(n*(n*n-1))
 assert(rho>=.7,'on seed '+seed+' the districts do not rank by their declared grain (Spearman '
  +rho.toFixed(2)+'): '+rs.map(r=>r.z+' '+r.g.toFixed(2)+'->'+r.rate.toFixed(0)+'%').join(', '))
 const spread=Math.max(...rs.map(r=>r.rate))-Math.min(...rs.map(r=>r.rate))
 assert(spread>=25,'on seed '+seed+' the districts merge their blocks at nearly the same rate '
  +'(spread '+spread.toFixed(1)+' points, '+rs.map(r=>r.rate.toFixed(0)+'%').join(', ')+') - the one '
  +'way the districts differ on the ground has been flattened')
 console.log('       seed '+String(seed).padStart(5)+'  Spearman '+rho.toFixed(2)+'  spread '
  +spread.toFixed(0)+' points  '+rs.map(r=>r.z.split(' ')[0]+' '+r.rate.toFixed(0)+'%').join(', '))
}

// 2. AND THEY COME OUT IN THE DECLARED ORDER, pooled - which is the part a player reads: drive out
//    of the old town into the freight yards and the blocks get bigger.
//
//    IN TWO CLAIMS, AND THE SHAPE OF THEM IS DELIBERATE. The whole order is claimed by the rank
//    correlation, which is the strong statement; the WIDE MARGIN is claimed between the two
//    coarsest-declared districts and the two finest, which are 12 points apart with nothing in
//    between them. Adjacent pairs are NOT asserted one by one, and that is not laziness: Downtown
//    (0.22) and Sunset Strip (0.38) come out 3.6 points apart, which is barely more than the
//    pooling noise, because the same grain buys different numbers of joined blocks on different
//    ground (see the line below). A bound of three points on that pair would be exactly the fault
//    this file was rewritten to stop repeating - a margin smaller than the thing it measures.
const rg=rank(rows.map(r=>r.g)),rr=rank(rows.map(r=>r.rate)),n=rows.length
const rho=1-6*rg.reduce((s,x,k)=>s+(x-rr[k])**2,0)/(n*(n*n-1))
assert(rho>=.9,'pooled over all '+SEEDS.length+' seeds the districts still do not come out in the '
 +'order they declare (Spearman '+rho.toFixed(2)+'): '
 +rows.map(r=>r.z+' '+r.g.toFixed(2)+'->'+r.rate.toFixed(1)+'%').join(', '))
const fine=rows.slice(0,2),coarse=rows.slice(-2)
const gap=Math.min(...coarse.map(r=>r.rate))-Math.max(...fine.map(r=>r.rate))
assert(gap>=8,'the two districts that declare the coarsest grain ('+coarse.map(r=>r.z).join(' and ')
 +') are not clear of the two that declare the finest ('+fine.map(r=>r.z).join(' and ')+') - '
 +rows.map(r=>r.z+' '+r.rate.toFixed(0)+'%').join(', ')+', a gap of '+gap.toFixed(1)+' points')

// 3. AND THE SCALE HAS NOT DRIFTED. One line through the lot: a district that declares a coarser
//    grain gets more of its blocks joined, by this much. This is the calibration guard rather than
//    the mechanism test - it is deliberately slack, because the residual against it is the real
//    structural difference between districts (the freight yards are cut up by the bay) and a tight
//    bound here would be another margin smaller than the thing it measures, which is the fault this
//    file was rewritten to stop repeating. 1 and 2 above are what prove the mechanism; this says
//    the numbers in world.js GRAIN still mean what the table says they mean.
const LINE=g=>14+59*g, SLACK=12
for(const r of rows)assert(Math.abs(r.rate-LINE(r.g))<=SLACK,r.z+' declares a street grain of '
 +r.g.toFixed(2)+', which this planner builds as '+LINE(r.g).toFixed(0)+'% of its blocks joined to '
 +'the next, and '+r.rate.toFixed(1)+'% came out on the ground - '+Math.abs(r.rate-LINE(r.g)).toFixed(1)
 +' points off, more than the '+SLACK+' this allows. Either the planner has stopped reading '
 +'world.js GRAIN, or the table has been changed without re-measuring the line.')

// 4. The two readings that were in this file before the mechanism existed, kept because they are
//    what a person would notice first.
const down=rows.find(r=>r.z==='Downtown'),old=rows.find(r=>r.z==='Old town')
assert(down.rate>old.rate,'Downtown now has SMALLER blocks than the Old town ('+down.rate.toFixed(0)
 +'% joined against '+old.rate.toFixed(0)+'%), which is the wrong way round')
const big=rows.at(-1),small=rows[0]
assert(big.len>=1.4*small.len,'the coarsest district ('+big.z+', '+big.len.toFixed(2)+' chunks a '
 +'block) is not meaningfully bigger-blocked than the finest ('+small.z+', '+small.len.toFixed(2)
 +') - block SIZE is what Stage D asks for, and a share of blocks joined can move without it')

// 5. the carriageway is the same everywhere - recorded, not asserted as good. When a district is
//    given a road of its own this bound is what proves it happened.
const widths=[...wide].filter(([,e])=>e.n>=ENOUGH)
 .map(([z,e])=>({z,w:e.halfw.reduce((a,b2)=>a+b2,0)/Math.max(1,e.halfw.length),road:100*e.road/e.pts}))
const spread=Math.max(...widths.map(r=>r.w))-Math.min(...widths.map(r=>r.w))
assert(spread<3,'the carriageway width now varies by '+spread.toFixed(2)+' m between districts. That '
 +'is Stage D being done - which is good - so this bound has served its purpose and should be '
 +'rewritten as the new signature rather than deleted')
console.log('       carriageway '+Math.min(...widths.map(r=>r.w)).toFixed(2)+'-'
 +Math.max(...widths.map(r=>r.w)).toFixed(2)+' m (spread '+spread.toFixed(2)+'), road '
 +Math.min(...widths.map(r=>r.road)).toFixed(0)+'-'+Math.max(...widths.map(r=>r.road)).toFixed(0)
 +'% of a chunk, on seed '+WIDTH_SEED)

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
