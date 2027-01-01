// DOES THE WATER RUN DOWNHILL?
//
// Nothing in this repository ever asked. `city/terrain.js` said "water sits at 0" and meant it literally,
// so every river, canal and lake in the world stood at the same height and a river had no downstream end
// at all - and because the off-road roll went on over the water as well, its surface wandered by half a
// metre at random along its own length. Measured on seed 413 before any of this: the medieval river's
// surface ran between -0.445 m and +0.508 m and CLIMBED 6.96 m in total over its 1,152 m length.
//
// A river that climbs is the most obvious possible failure a landscape can have, and it is also the one
// no screenshot will show you: from a car, half a metre of water the wrong way up looks like water. So it
// is measured here, off the ground the game really draws and really drives on - terrain.ground(), the
// 4 m sample grid - and not off the field that decides it. An instrument that reads the same source as
// the thing it measures agrees with it by construction (AUDIT.md).
//
// Five things, and the first is the one that matters:
//   1. every watercourse falls, continuously, from its divide or its head to its mouth;
//   2. its surface is LEVEL across its width, because water is;
//   3. its surface is smooth along its length - no roll on open water;
//   4. it arrives at still water AT still water's level;
//   5. the shore is a slope the land comes down, not a clip at a height - measured as a distribution.
import assert from 'node:assert/strict'
import {B,zone} from '../city/world.js'
import {ground} from '../city/terrain.js'
import {STILL,reachAt,stepAt,hydro,RISE_MAX,WATER_STEP} from '../city/hydrology.js'
import {CH} from '../city/channels.js'

const SEEDS=[413,7,2]
const fix=(v,n=3)=>(v>=0?' ':'')+v.toFixed(n)

// WHAT A WATERCOURSE'S PROFILE HAS TO BE, said without reference to anything the water itself decides.
//
// The first version of this file asked city/hydrology.js which way the water was running, and hydrology
// answers that by reading its own levels. So a mutation that flipped a river's falls and ran it uphill
// stayed green: the check turned round and walked the other way, and the river fell away in front of it
// the whole time. That is the instrument reading the thing it is measuring (AUDIT.md), and it is the exact
// failure this check exists to catch.
//
// The second version derived downstream from the zone map - how many chunks to the nearest MOUTH, a chunk
// of the column adjoining still water - which is independent, and still wrong: on a reach with a mouth at
// each end the water parts at whichever point is equally far from both IN FALL, and that is not the chunk
// half way along. Between the two the check and the water disagreed about which way was down.
//
// So the shape is asserted instead of the direction, and the shape is the whole of it: a watercourse is a
// TENT. It rises from each of its mouths, without ever turning back, to one high point, and that high
// point is the divide or the head. Unimodal, plus "level 0 where it meets still water" (measured further
// down), is precisely "every part of it runs downhill to a sea", and neither statement needs to be told
// which way that is. A second hump anywhere in it is water flowing uphill into the first one.
function mouths(seed,r){
 const m=[]
 for(let k=0;k<r.n;k++){
  const j=r.j0+k
  if(STILL.has(zone(seed,r.i,j-1))||STILL.has(zone(seed,r.i,j+1))
   ||STILL.has(zone(seed,r.i-1,j))||STILL.has(zone(seed,r.i+1,j)))m.push(k)
 }
 return m
}

// every reach of every watercourse within `R` chunks of the start, by walking the corridor columns
function reaches(seed,R=72){
 const out=[],seen=new Set()
 for(let i=-R;i<=R;i++){
  if(((i%9)+9)%9)continue                       // the corridors are every ninth chunk column
  for(let j=-R;j<=R;j++){
   const r=reachAt(seed,i,j)
   if(!r)continue
   const k=i+':'+r.j0
   if(seen.has(k))continue
   seen.add(k);out.push(r)
  }
 }
 return out
}

let courses=0,climbTotal=0,worstClimb=0,worstWhere='',falls=0,flatReach=0
let acrossWorst=0,acrossWhere='',roughWorst=0,roughWhere='',mouthWorst=0,mouthWhere=''
let arriveWorst=0,arriveWhere=''
const drops=[],grades=[],shore=[],steps=[]
let shoreWorst=-Infinity,shoreWhere=''
for(const seed of SEEDS){
 for(const r of reaches(seed)){
  // A reach can run out of one biome and into the next - a River becoming a Chocolate river - and the two
  // do not have to have the same channel width. So the band is read PER CHUNK, never off the reach's first
  // one: taking it off the first chunk measured a frozen river's 24 m band across a chocolate river's 18 m
  // one and reported 1.6 m of water out of level, which was the bank.
  const band=j=>CH[zone(seed,r.i,j)]?.band
  const C=CH[zone(seed,r.i,r.j0)]
  if(!C||C.axis!=='u')continue
  courses++
  const cx=r.i*B+B/2
  // 1 and 3: along the channel's centre line, at the 4 m the ground is actually sampled on
  let climb=0,fall=0,lo=1e9,hi=-1e9
  // the surface down the centre line, at the 4 m the ground is really sampled on, and then the tent test
  const line=[],ys=[]
  for(let j=r.j0;j<=r.j1;j++)for(let o=0;o<B;o+=4){
   const y=j*B+o, z=ground(seed,cx,y)
   line.push(z);ys.push(y)
   lo=Math.min(lo,z);hi=Math.max(hi,z)
   // 2: level across the width. The channel is CH.band wide; water that is not level across it is not water.
   if(o===24){
    const bd=band(j);if(!bd)continue
    let a=1e9,b=-1e9
    for(let u=bd[0]+1;u<=bd[1]-1;u+=2){const w=ground(seed,r.i*B+u,y);a=Math.min(a,w);b=Math.max(b,w)}
    if(b-a>acrossWorst){acrossWorst=b-a;acrossWhere='seed '+seed+' col '+r.i+' y='+y}
   }
  }
  // The tent - but one tent BETWEEN MOUTHS, not one tent for the whole reach. Still water alongside the
  // middle of a reach is a mouth too (a river that touches a lake drains into the lake), and then the reach
  // genuinely holds two watercourses with a low point between them rather than a high one. Testing the
  // whole run as a single tent called that second river an uphill flow, by 8 cm.
  // WHERE THE MOUTHS ARE, as sample indices. A mouth chunk is 48 m long and the water climbs across it,
  // so the mouth is not "somewhere in that chunk" - it is the END of it that touches the still water, and
  // comparing against the wrong end reported a canal 2.2 m below its own mouth, which was one lock.
  const per=B/4, anchors=new Set()
  for(const k of mouths(seed,r)){
   const j=r.j0+k, i0=k*per, i1=i0+per-1
   if(STILL.has(zone(seed,r.i,j-1)))anchors.add(i0)
   else if(STILL.has(zone(seed,r.i,j+1)))anchors.add(i1)
   else {anchors.add(i0);anchors.add(i1)}      // still water alongside: both ends open onto it
  }
  const cut=[...new Set([0,...anchors,line.length-1])].sort((p,q)=>p-q)
  for(let c=0;c+1<cut.length;c++){
   const i0=cut[c],i1=cut[c+1]
   if(i1-i0<2)continue
   // A MOUTH IS THE BOTTOM OF ITS SEGMENT. Shape alone cannot tell a river from the same river running
   // backwards: turn every fall in the world upside down and the profile is still one smooth hump, just
   // hanging below the sea instead of standing above it, and a unimodality test passes it. So the ends
   // that ARE mouths - which the zone map says, not the water - have to be the lowest water in the
   // segment. Rising from a mouth to one high point and back down to the next mouth is the whole of
   // "every part of this watercourse runs downhill to a sea".
   // (a chunk with still water ALONGSIDE it opens onto the sea at both its ends, and its own water still
   //  climbs across it, so the sea's level is the LOWER of the two - taking either indiscriminately
   //  reported a 9.5 mm dip that was the chunk's own gradient)
   let base=Infinity
   for(const end of [i0,i1])if(anchors.has(end))base=Math.min(base,line[end])
   if(base<Infinity)for(let k=i0;k<=i1;k++){
    const dip=base-line[k]
    if(dip<=1e-6)continue
    climb+=dip/(i1-i0)                         // spread over the segment: it is one fault, not many
    if(dip>worstClimb){worstClimb=dip;worstWhere='seed '+seed+' col '+r.i+' below its mouth at y='+ys[k]}
   }
   // the tent: up to the high point, then down, and any step the other way is water running uphill
   let top=i0
   for(let k=i0+1;k<=i1;k++)if(line[k]>line[top])top=k
   for(let k=i0;k<i1;k++){
    const d=line[k+1]-line[k], up=k<top?d:-d    // + is with the flow's climb, - is against it
    if(up>=0){fall+=up;continue}
    climb-=up
    if(-up>worstClimb){worstClimb=-up;worstWhere='seed '+seed+' col '+r.i+' at y='+ys[k+1]}
   }
  }
  climbTotal+=climb;falls+=fall
  if(hi-lo<.05)flatReach++
  drops.push(hi-lo)
  grades.push((hi-lo)/((r.n*B)||1))
  // 3: smoothness. A step between neighbouring 4 m samples of OPEN WATER is roll that should not be there.
  for(let j=r.j0;j<=r.j1;j++){
   // A lock or a weir is a step and is MEANT to be: it gives up its whole head over WATER_STEP metres, which is
   // steeper than any gradient. Those chunks are counted and measured separately; everywhere else, open
   // water must be glassy.
   const head=stepAt(seed,r.i,j)
   if(head){steps.push(head);continue}
   for(let o=0;o<B;o+=4){
    const y=j*B+o
    // both samples must BE open water: the drop from the last of the water to the dry head of the reach is
    // a bank, not roll, and measuring it reported a 16 m ripple.
    if(hydro(seed,cx,y).wet<.95||hydro(seed,cx,y+4).wet<.95)continue
    const g=Math.abs(ground(seed,cx,y+4)-ground(seed,cx,y))
    if(g>roughWorst){roughWorst=g;roughWhere='seed '+seed+' col '+r.i+' y='+y}
   }
  }
  // 4: THE MOUTH, and it is two questions with two different owners.
  //
  //   Does the watercourse arrive at the datum? That is hydrology's own guarantee and is asserted hard.
  //   Is the still water it arrives at AT the datum? That is not. Measured on seed 413 the bay beside the
  //     chocolate river at column 18 stands 3.8 m up, of which 1.46 m is coast.js's cliff term lifting it
  //     before anything else runs and the rest is the earthworks on top. Asserting one number over both
  //     would be this check claiming authority over two other subsystems' ground, so the still-water side
  //     is MEASURED and printed with its worst offender named, under a tripwire loose enough not to be
  //     about them and tight enough to catch a bay being filled in wholesale.
  for(const [end,j,last] of [['head',r.j0-1,r.j0*B+4],['foot',r.j1+1,(r.j1+1)*B-4]]){
   if(!STILL.has(zone(seed,r.i,j)))continue
   const arrive=Math.abs(hydro(seed,cx,last).z)
   if(arrive>arriveWorst){arriveWorst=arrive;arriveWhere='seed '+seed+' col '+r.i+' '+end}
   const y=j*B+24, z=ground(seed,cx,y)
   if(Math.abs(z)>mouthWorst){mouthWorst=Math.abs(z);mouthWhere='seed '+seed+' col '+r.i+' '+end+' y='+y}
  }
  // 5: the shore. Out from the water's edge to the far side of the bank, how steeply does the land rise?
  for(let j=r.j0;j<=r.j1;j+=3){
   const y=j*B+24
   const bd=band(j);if(!bd)continue
   for(const [u0,dir] of [[bd[0],-1],[bd[1],1]]){
    const a=ground(seed,r.i*B+u0,y), b=ground(seed,r.i*B+u0+dir*4,y)
    const g=(b-a)/4
    shore.push(g)
    // WHERE, not just how much. The assertion below used to report a number with no place in it, which
    // is a check that hands the next person the measurement and keeps the location to itself.
    if(g>shoreWorst){shoreWorst=g;shoreWhere='seed '+seed+' at '+(r.i*B+u0)+','+y+' ('+zone(seed,r.i,j)+'), '
     +(dir<0?'west':'east')+' bank, '+a.toFixed(2)+' m -> '+b.toFixed(2)+' m 4 m out'}
   }
  }
 }
}
assert(courses>=12,'only '+courses+' watercourses were measured, so none of this is really tested')

// ======================================================================= 1. DOWNHILL, ALL THE WAY DOWN
// Not "mostly downhill" and not "downhill on average": every 4 m step, in the direction the water is
// running, must be a step down or level. A single centimetre the wrong way is a river flowing uphill.
console.log('flowline: '+courses+' watercourses over seeds '+SEEDS.join(', '))
console.log('  fall downstream   '+falls.toFixed(2)+' m in total')
console.log('  CLIMB downstream  '+climbTotal.toFixed(3)+' m in total, worst single 4 m step '+worstClimb.toFixed(4)+' m'+(worstWhere?' ('+worstWhere+')':''))
assert(worstClimb<.004,'water runs UPHILL by '+worstClimb.toFixed(4)+' m in one 4 m step: '+worstWhere)
assert(climbTotal<.4,'the world\'s watercourses climb '+climbTotal.toFixed(2)+' m in total going downstream')
assert(falls>60,'only '+falls.toFixed(1)+' m of fall in '+courses+' watercourses - the water is still a plate')

// ======================================================================= 2. LEVEL ACROSS, GLASSY ALONG
console.log('  across the channel  worst '+acrossWorst.toFixed(4)+' m out of level'+(acrossWhere?' ('+acrossWhere+')':''))
assert(acrossWorst<.08,'the water is '+acrossWorst.toFixed(3)+' m out of level across its own width: '+acrossWhere)
console.log('  along the channel   worst 4 m step off a lock or weir '+roughWorst.toFixed(4)+' m'+(roughWhere?' ('+roughWhere+')':''))
assert(roughWorst<.2,'open water rolls by '+roughWorst.toFixed(3)+' m between neighbouring samples: '+roughWhere)
steps.sort((a,b)=>a-b)
console.log('  locks and weirs     '+steps.length+', heads '+(steps.length?steps[0].toFixed(2)+' to '+steps.at(-1).toFixed(2)+' m over '+WATER_STEP+' m':'-'))
assert(steps.length>=8,'only '+steps.length+' locks or weirs in '+courses+' watercourses, so a canal holding a level has nothing explaining it')
assert(steps.at(-1)<3.2,'a lock gives up '+steps.at(-1).toFixed(1)+' m at once, which is a waterfall')

// ======================================================================= 3. IT ARRIVES AT THE SEA
console.log('  arriving at the sea worst '+arriveWorst.toFixed(4)+' m off the datum'+(arriveWhere?' ('+arriveWhere+')':''))
assert(arriveWorst<.02,'a watercourse arrives at still water '+arriveWorst.toFixed(3)+' m off the datum: '+arriveWhere)
// NOT this file's to assert - see above. The number is printed so a regression in it is visible, and the
// bound is a tripwire for a bay being filled in, not a standard for coast.js or for the earthworks.
console.log('  the still water it arrives at stands '+mouthWorst.toFixed(3)+' m off the datum'
 +(mouthWhere?' at its worst ('+mouthWhere+')':'')+' - coast.js and the earthworks, not hydrology')
assert(mouthWorst<6,'still water stands '+mouthWorst.toFixed(1)+' m off the datum at '+mouthWhere
 +' - something is filling a bay in')

// ======================================================================= 4. THE WATER IS NOT ONE HEIGHT
drops.sort((a,b)=>a-b);grades.sort((a,b)=>a-b)
const med=a=>a[a.length>>1]
console.log('  fall per reach      min '+drops[0].toFixed(2)+' m, median '+med(drops).toFixed(2)+' m, max '+drops.at(-1).toFixed(2)+' m')
console.log('  gradient            median '+(med(grades)*100).toFixed(3)+'%, max '+(grades.at(-1)*100).toFixed(3)+'%')
assert(drops.at(-1)<=RISE_MAX+1,'a watercourse stands '+drops.at(-1).toFixed(1)+' m above the sea it runs to')
assert(grades.at(-1)<.03,'a watercourse falls at '+(grades.at(-1)*100).toFixed(2)+'%, which is a waterfall, not a river')
assert(med(drops)>1.5,'the median watercourse falls only '+med(drops).toFixed(2)+' m over its whole length')
// Some reaches are level on purpose - a canal's pound, a short tidal arm - but not most of them.
assert(flatReach<courses*.4,flatReach+' of '+courses+' watercourses are dead level end to end')

// ======================================================================= 5. THE SHORE IS A SLOPE
shore.sort((a,b)=>a-b)
const up=shore.filter(s=>s>.02).length, flat=shore.filter(s=>Math.abs(s)<=.02).length
console.log('  shoreline, '+shore.length+' banks measured, slope out of the water over the first 4 m:')
console.log('    rising '+up+' ('+(100*up/shore.length).toFixed(0)+'%), level '+flat+' ('+(100*flat/shore.length).toFixed(0)+'%), falling '+(shore.length-up-flat))
console.log('    10th '+fix(shore[Math.floor(shore.length*.1)])+'  median '+fix(med(shore))+'  90th '+fix(shore[Math.floor(shore.length*.9)])+'  max '+fix(shore.at(-1)))
assert(up>shore.length*.9,'only '+up+' of '+shore.length+' shorelines rise out of the water: the land is being clipped at the water\'s height, not meeting it')
assert(med(shore)>.04,'the median shoreline rises at '+(med(shore)*100).toFixed(1)+'% out of the water, which is a puddle edge')
assert(shore.at(-1)<1.2,'a shoreline rises at '+(shore.at(-1)*100).toFixed(0)+'% out of the water, which is a '
 +'wall: '+shoreWhere)

// ======================================================================= 6. BOTH SIDES OF A CHUNK EDGE
// The whole height field exists to be computable twice, from either neighbour, with the same answer. The
// water is the part of it with a cache and a column walk behind it, which is the part that could stop
// being a pure function of (seed, x, y) without anybody noticing.
//
// THIS SECTION LOOKED ONLY WHERE A SEAM OUGHT TO BE AND MISSED THE SEAM (AUDIT.md has that heading
// already, about a different field). It walks the chunk edges ALONG A REACH, in y, because that is
// where a column's own level changes - and a canal town has no reach at all, so the one boundary in
// this world where two DIFFERENT waters meet was never sampled. Section 6b below sweeps every chunk
// edge in a window instead, on both axes, with no idea what is on either side of it.
{
 let worst=0
 for(const seed of SEEDS)for(const r of reaches(seed,40).slice(0,8)){
  for(let j=r.j0;j<=r.j1+1;j++){
   const y=j*B
   for(const u of [10,16,24,32,40]){
    const x=r.i*B+u
    const a=hydro(seed,x,y-.001).z, b=hydro(seed,x,y+.001).z
    worst=Math.max(worst,Math.abs(a-b))
   }
  }
 }
 console.log('  chunk seams         worst disagreement across a shared edge '+worst.toFixed(6)+' m')
 assert(worst<.002,'the water level disagrees by '+worst.toFixed(4)+' m across a chunk edge, so two neighbours draw different water')
}
// =============================================== 6b. AND THE LEVEL MAY NOT STEP AT ANY CHUNK EDGE
//
// The land is brought down to the water (terrain.js under(): the mask ends at `W.z + W.bank`), so the
// water's level is read PER POINT by a per-point mask. Anything that steps in it is a wall in the
// ground, exactly as a crease in the distance field is - GEOGRAPHY.md's breakwater section says the
// same thing about `sea()` and ends "do not hand an analytic shoreline straight to a per-point mask".
//
// What this found, before the short circuit in hydroOf() was taken out: a canal town's ditch returned
// `z: 0` and never reached the corridor blend, so wherever a canal town met a Grand canal or a river
// corridor the level changed hands by the whole of the corridor's height. 230 chunk edges on seed 4242
// alone carried a jump over 25 cm, the worst 14.90 m, and the ground at 48,-2856 fell 16.16 m to 0.00
// across four metres of road: 403.95% between two samples 2 m apart, worse than anything
// tools/geography.mjs has ever reported, on a road its sweep window does not reach.
//
// Sampled a tenth of a metre apart on purpose: a lock or a weir legitimately drops its whole head over
// WATER_STEP metres, which at the biggest declared head is 0.25 m per metre, so at this spacing a
// declared ramp contributes 2.5 cm and a step contributes all of itself. Measured after the fix: 0.005,
// 0.017, 0.017 and 0.025 m on seeds 413, 7, 2 and 4242, every one of them a lock.
{
 let worst=0,at='',over=0
 for(const seed of SEEDS)for(let ci=-30;ci<=30;ci++)for(let cj=-80;cj<=80;cj++){
  for(const ax of [0,1]){
   const x0=ax?ci*B+B/2:ci*B, y0=ax?cj*B:cj*B+B/2
   const a=hydro(seed,ax?x0:x0-.05,ax?y0-.05:y0).z
   const b=hydro(seed,ax?x0:x0+.05,ax?y0+.05:y0).z
   const d=Math.abs(a-b)
   if(d>.05)over++
   if(d>worst){worst=d;at='seed '+seed+' '+(ax?'y':'x')+' edge at '+x0+','+y0+': '+a.toFixed(3)+' -> '
    +b.toFixed(3)+' m ['+zone(seed,ax?ci:ci-1,ax?cj-1:cj)+' | '+zone(seed,ci,cj)+']'}
  }
 }
 console.log('  level at chunk edges  '+(61*161*2*SEEDS.length).toLocaleString('en-US')+' edges swept, '
  +'worst change over 0.1 m '+worst.toFixed(4)+' m ('+at+')')
 assert.equal(over,0,over+' chunk edge(s) change the water level by more than 5 cm in a tenth of a '
  +'metre. The land is brought down to this level by a per-point mask, so a step in it is a wall in '
  +'the ground: '+at)
}
console.log('flowline - ok')
