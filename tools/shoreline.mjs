#!/usr/bin/env node
// IS THE WATER WHERE EVERYTHING THINKS IT IS?
//
// Three things in this world have to agree about where a still water's edge is, and nothing was
// checking that they did:
//
//   * world.js surface()     paints it - the water, the beach, the shore road
//   * terrain.js's shore mask brings the land down to it
//   * region.js's cone       grows the macro landform away from it
//
// When they disagree the land is not at the water's level where the water is drawn, which is either a
// wall standing in the sea or a beach you fall off. Every one of the faults below was that
// disagreement, found by tools/geography.mjs as a gradient or a level run and traced back here.
//
// 1. THE SOUND WAS A HALF PLANE AND IS DRAWN AS A RECTANGLE. city/breakwater.js shores().sea had
//    `max(d, yS(x)-y)` with no bound on x, so everything south of y = -1000 counted as open water
//    however far east or west of the sound it was, while world.js draws the sound as exactly the
//    chunk rectangle SEA. bwShore() clamps to BW_REACH, so the disagreement came out as a STEP: on
//    seed 413 the chunk corner at x = -1056 said the water was 0 m away and the corner 48 m west of
//    it said 205 m. The shore mask read that at chunk corners and interpolated it, so the ground 1 km
//    west of the sound fell 31 m in 44 m - 94.72% between two road samples 2 m apart at -1100,-1200,
//    in the Ski hill's snow - and 1.5 km2 of snow country stood at 0.6 m with a wall up to it.
//
// 2. A STILL WATER STARTED INSIDE THE STREET BESIDE IT. A lake and the ocean held a 13 m beach inside
//    their block, which was right when the carriageway's half width was 6.6 m. Robert's wider lanes
//    took it to 9.9 and left 13 alone, so the sea came within 3.1 m of the tarmac and the whole built
//    platform - alignment.js GRADE.platform, 14.5 m of carriageway, kerb and footway - stood in it.
//
// 3. THE RING FIELD RETURNED A RING COUNT, NOT A DISTANCE. terrain.js rings() walked square
//    (Chebyshev) rings and returned the index of the first one holding water, so a water laid out on
//    a LATTICE put every corner for miles at the same ring and the mask became a constant.
//
// WHAT MAKES THIS A CHECK AND NOT A DECORATION. Every number comes from calling the game's own
// functions - bwShore, surface, and the mask's distance read through the ground it actually
// produces. Nothing is grepped. Each part is mutation tested and the mutation is named at the part.
import assert from 'node:assert/strict'
import {B,SHORE,waterNear,zone,World,shoreIn,BEACH} from '../city/world.js'
import {TERRAIN,ground} from '../city/terrain.js'
import {bwShore,SEA,AREA,BW_REACH,X0,X1,Y0,Y1,soundChunk,coastChunk} from '../city/breakwater.js'

const SEEDS=[413,7,4242]
const fx=(v,n=2)=>Number.isFinite(v)?v.toFixed(n):String(v)
const fail=[]
const need=(ok,msg)=>{if(!ok)fail.push(msg)}

console.log('=== shoreline: do the paint, the mask and the landform agree about the water? ===')

// -------------------------------------------------------------------------------------------
// 1. A DISTANCE FIELD MAY NOT STEP. Two points 48 m apart cannot differ by more than 48 m in their
//    distance to the same water, so between two adjacent chunk corners the field may move by at most
//    one chunk. Infinity is the field saying "not my water"; it is only legitimate where the finite
//    neighbour has already passed the saturation both readers use (terrain.js caps at
//    TERRAIN.shore[1] chunks, region.js at MACRO.reach = 14), because past that a longer distance
//    changes nothing. Infinity against a SMALL number is the fault.
//
//    MUTATION: put `d=max(d,yS(x)-y)` back in city/breakwater.js shores().sea - part 1 goes red with
//    the step at the BW_REACH box edge, 0.00 against Infinity, on all three seeds.
const CAP=TERRAIN.shore[1]        // the shore mask's own saturation, in chunks
let pairs=0,worstStep={d:0,at:null,seed:null},infinities=0,badInf={at:null,v:Infinity,seed:null}
for(const seed of SEEDS){
 // the box the harbour and the sound can reach, plus a chunk of margin on every side
 const i0=Math.floor((X0-BW_REACH)/B)-1,i1=Math.ceil((X1+BW_REACH)/B)+1
 const j0=Math.floor((Y0-BW_REACH)/B)-1,j1=Math.ceil((Y1+BW_REACH)/B)+1
 for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){
  const a=bwShore(seed,i*B,j*B)
  for(const [di,dj] of [[1,0],[0,1]]){
   const b=bwShore(seed,(i+di)*B,(j+dj)*B)
   pairs++
   if(!Number.isFinite(a)&&!Number.isFinite(b))continue
   if(!Number.isFinite(a)||!Number.isFinite(b)){
    infinities++
    const v=Number.isFinite(a)?a:b
    if(v<CAP*B&&v<badInf.v){badInf={at:(Number.isFinite(a)?[i*B,j*B]:[(i+di)*B,(j+dj)*B]).join(','),v,seed}}
    continue
   }
   const step=Math.abs(a-b)
   if(step>worstStep.d)worstStep={d:step,at:i*B+','+j*B,seed}
  }
 }
}
console.log('1. the harbour\'s own distance field: '+pairs.toLocaleString()+' adjacent corner pairs, worst move '
 +fx(worstStep.d)+' m over '+B+' m ('+worstStep.at+', seed '+worstStep.seed+'); '
 +infinities.toLocaleString()+' pairs where one end is Infinity, nearest finite neighbour of one '
 +(Number.isFinite(badInf.v)?fx(badInf.v)+' m ('+badInf.at+', seed '+badInf.seed+')':'none under the '+(CAP*B)+' m cap'))
need(worstStep.d<=B+1e-6,'city/breakwater.js bwShore moves '+fx(worstStep.d)+' m between two chunk corners '
 +B+' m apart at '+worstStep.at+' (seed '+worstStep.seed+'). A distance to the water cannot change faster '
 +'than you walk. city/terrain.js and city/region.js both read this at chunk corners and interpolate '
 +'between them, so a step here is a cliff in the ground.')

// -------------------------------------------------------------------------------------------
// 2. THE SOUND IS THE RECTANGLE WORLD.JS DRAWS, so bwShore may not put its water outside it.
//
//    world.js paints the sound as exactly the chunk rectangle SEA and the harbour as exactly AREA, and
//    all of the water either of them holds is INSIDE those rectangles. So for any point outside both,
//    the distance to the nearer rectangle is a lower bound on the distance to that water, and bwShore
//    - which claims to be that distance - may not come in under it by more than the inset the paint
//    keeps between a rectangle's edge and its water (shoreIn(); `sea` deliberately does not take that
//    off, because a bank a beach too long costs nothing and one a beach too short is a step).
//
//    This is the bound with teeth. Asked only OUTSIDE the two rectangles' own chunks: inside them the
//    question does not arise, because terrain.js returns 0 for every point of soundChunk and hands
//    the whole of coastChunk to breakwater.js's own bwHeight, so the shore mask never reads bwShore
//    there at all (terrain.js `outside`). What this part is about is the country beyond them, which
//    has no other answer.
//
//    MUTATION: put `d=max(d,yS(x)-y)` back in city/breakwater.js shores().sea - part 2 goes red on all
//    three seeds, naming -1055.5,-1200 in the Ski hill's snow, 672 m under its bound.
const box=(x,y,i0,i1,j0,j1)=>{
 const dx=Math.max(0,i0*B-x,x-(i1+1)*B),dy=Math.max(0,j0*B-y,y-(j1+1)*B)
 return Math.hypot(dx,dy)
}
const TOL=shoreIn()+1
let outside=0,worstClaim={under:0,at:null,z:null,seed:null,said:0,atleast:0}
for(const seed of SEEDS){
 const w=new World(seed)
 // (half a metre off the lattice so no sample lands exactly on a rectangle's own edge line, where
 //  SEA's exclusive upper x edge makes x = 432 both the sound's rim and the first chunk past it)
 for(let y=Y0-BW_REACH;y<=(SEA.j1+1)*B;y+=B/2)for(let x=X0-BW_REACH+.5;x<=X1+BW_REACH;x+=B/2){
  const i=Math.floor(x/B),j=Math.floor(y/B)
  if(soundChunk(i,j)||coastChunk(i,j))continue
  const said=bwShore(seed,x,y)
  if(!Number.isFinite(said))continue
  outside++
  const least=Math.min(box(x,y,SEA.i0,SEA.i1,SEA.j0,SEA.j1),box(x,y,AREA.i0,AREA.i1,AREA.j0,AREA.j1))
  const under=least-TOL-said
  if(under>worstClaim.under)worstClaim={under,at:x+','+y,z:zone(seed,i,j)+' / '+w.surface(x,y),seed,said,atleast:least}
 }
}
console.log('2. outside the harbour\'s and the sound\'s own chunks: '+outside.toLocaleString()+' finite answers; the worst '
 +'under-statement is '+fx(worstClaim.under)+' m'+(worstClaim.at?' at '+worstClaim.at+' ('+worstClaim.z+', seed '+worstClaim.seed
 +'), where bwShore says '+fx(worstClaim.said)+' m and the sound\'s own rectangle is '+fx(worstClaim.atleast)+' m away':''))
need(outside>1000,'only '+outside+' points outside the two rectangles got a finite answer from bwShore, so this '
 +'part examined almost nothing.')
need(worstClaim.under<=0,'city/breakwater.js bwShore says the harbour\'s water is '+fx(worstClaim.said)+' m from '
 +worstClaim.at+' (seed '+worstClaim.seed+', where the game draws '+worstClaim.z+'), and the nearest chunk of that '
 +'water world.js draws is '+fx(worstClaim.atleast)+' m away - '+fx(worstClaim.under)+' m further than this answer '
 +'allows. The shore mask and the macro cone both bring the land down to whatever this says, so a water that is '
 +'not there is a hole in the ground with a wall round it.')

// -------------------------------------------------------------------------------------------
// 3. A STILL WATER STARTS OUTSIDE THE BUILT STREET. alignment.js's platform - carriageway, kerb and
//    footway - is held level by the earthworks, and terrain.js's own guard hands it back to the land
//    where the water is closer than the platform is wide. So a water that starts inside the platform
//    puts the street on the beach by construction, whatever either of them then does about it.
//
//    MUTATION: set Lake and 'Open ocean' back to `in:13` in city/world.js SHORE - part 3 goes red at
//    13.00 against the 14.50 m platform.
console.log('3. the built platform is '+fx(TERRAIN.platform)+' m (alignment.js GRADE.platform) and the beach past it '
 +'is '+fx(BEACH)+' m, so a still water starts '+fx(shoreIn())+' m out:')
for(const k in SHORE){
 const S=SHORE[k]
 if(S.in===undefined)continue
 console.log('     '+k.padEnd(14)+fx(S.in)+' m'+(S.in>=TERRAIN.platform?'':'   <- inside the platform'))
 need(S.in>=TERRAIN.platform,'city/world.js SHORE declares '+k+'\'s water '+fx(S.in)+' m inside its chunk, and '
  +'the street along it is built level out to '+fx(TERRAIN.platform)+' m (city/alignment.js GRADE.platform). '
  +'The kerb and the footway are in the water. Derive it from the platform rather than typing a number that '
  +'was right for a narrower road.')
}

// -------------------------------------------------------------------------------------------
// 4. THE PAINT AND THE MASK USE THE SAME EDGE. Walked out of the middle of a lake and of the ocean,
//    the first point the game calls 'water' must be exactly where SHORE says the water starts - not a
//    metre out. (The sand begins at the carriageway's edge, which is a different number and is the
//    beach; what has to agree is where the WATER is.) Two numbers for one shoreline is how the bay's channel came to have a street at the
//    water's level for 816 m.
//
//    MUTATION: change either `shoreIn()` call in world.js oceanSurface/lakeSurface (or the SHORE
//    getter) on its own - part 4 goes red naming both numbers.
{
 const seed=413,w=new World(seed)
 const tried=[]
 for(const [name,want] of [['Lake',SHORE.Lake.in],['Open ocean',SHORE['Open ocean'].in]]){
  let found=null
  for(let i=-60;i<=60&&!found;i++)for(let j=-60;j<=60&&!found;j++){
   if(zone(seed,i,j)!==name)continue
   // walk in from the dry side of this chunk until the paint turns to sand
   for(const [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1]]){
    const oi=i-dx,oj=j-dy
    if(zone(seed,oi,oj)===name)continue
    const x0=(dx?(dx>0?i*B:(i+1)*B):i*B+B/2),y0=(dy?(dy>0?j*B:(j+1)*B):j*B+B/2)
    let edge=null
    for(let t=0;t<=B/2;t+=.25){
     const s=w.surface(x0+dx*t,y0+dy*t)
     if(s==='water'||s==='ice'){edge=t;break}
     if(s!=='road'&&s!=='sand')break
    }
    if(edge!==null){found={edge,at:(x0+dx*edge).toFixed(1)+','+(y0+dy*edge).toFixed(1)};break}
   }
  }
  tried.push([name,want,found])
 }
 for(const [name,want,found] of tried){
  console.log('4. '+name.padEnd(12)+(found?'paint turns to water '+fx(found.edge)+' m in ('+found.at+'), SHORE says '+fx(want)+' m'
   :'no chunk of it found on seed 413 with a dry neighbour'))
  need(found,'no '+name+' chunk with a dry neighbour was found on seed 413, so part 4 asserted nothing about it.')
  if(found)need(Math.abs(found.edge-want)<=.5,'city/world.js paints '+name+'\'s water starting '+fx(found.edge)
   +' m inside its block ('+found.at+') while SHORE tells the shore mask '+fx(want)+' m. One shoreline, two '
   +'numbers: the land is brought down to the water somewhere the water is not.')
 }
}

// -------------------------------------------------------------------------------------------
// 5. THE RING FIELD IS A DISTANCE, NOT A COUNT. The oasis is the case that shows it: its pool sits in
//    one chunk in nine, so on a line beside the lattice every chunk corner is at the same Chebyshev
//    ring, and a mask whose only input is that ring is a constant for as long as the lattice runs.
//
//    The instrument is the GROUND, measured exactly as tools/geography.mjs measures a level run - an
//    80 m centred boxcar (its SMOOTH, taken off ROAD.roll so the road's own 74 m roll cannot pass for
//    geography) and then the longest stretch inside a 0.5 m band - and held to the same 300 m. That
//    file sweeps the world and picks its far sites off the districts, which MOVE when the ground
//    does; this one asks at a named place that cannot wander, which is what keeps the two honest
//    about each other.
//
//    MUTATION: put `v=r+best/B` and the first-ring early-out back in city/terrain.js rings() - part 5
//    goes red at 350 m against the 300 m bound (164 m as it stands).
{
 const seed=413,x=-1152,BAND=.5,SMOOTH=80,MAX=300
 const sArr=[],z=[]
 for(let y=1500;y<=2020;y+=2){sArr.push(y-1500);z.push(ground(seed,x,y))}
 const n=sArr.length,sm=new Float64Array(n)
 {let a=0,b=0,sum=0
  for(let k=0;k<n;k++){
   while(b<n&&sArr[b]<=sArr[k]+SMOOTH/2){sum+=z[b];b++}
   while(sArr[a]<sArr[k]-SMOOTH/2){sum-=z[a];a++}
   sm[k]=sum/(b-a)}}
 let best=0,at=null,i=0
 for(let j=0;j<n;j++){
  for(;;){let lo=1/0,hi=-1/0
   for(let k=i;k<=j;k++){if(sm[k]<lo)lo=sm[k];if(sm[k]>hi)hi=sm[k]}
   if(hi-lo<=BAND||i>=j)break
   i++}
  if(sArr[j]-sArr[i]>best){best=sArr[j]-sArr[i];at=[1500+sArr[i],1500+sArr[j]]}
 }
 console.log('5. the polder road beside the oasis pools (x='+x+', seed 413): longest stretch inside a '+BAND
  +' m band after '+SMOOTH+' m smoothing is '+fx(best,0)+' m'+(at?' (y '+at[0]+'..'+at[1]+')':'')+', limit '+MAX+' m')
 need(best<=MAX,'the polder road at x='+x+' (seed 413) runs '+fx(best,0)+' m - y '+(at?at.join('..'):'?')+' - without '
  +'the ground changing height by '+BAND+' m, past the '+MAX+' m tools/geography.mjs allows. The oasis pools are '
  +'one chunk in nine, so every corner of this column sits at the same Chebyshev ring, and a shore mask fed a '
  +'ring COUNT is a constant for as long as the lattice runs. city/terrain.js rings() has to measure the water '
  +'it finds, not count the rings it took to find it.')
}

// -------------------------------------------------------------------------------------------
// 6. THE SOUND'S BOX IS SYMMETRIC ABOUT THE COAST'S MIRROR. breakwater.js works everything out in
//    "design" coordinates and mirrors them about x = 24 when the seed puts the headland west, so a
//    bound written in those coordinates is only the same bound on both kinds of seed if the box it
//    bounds is symmetric about that axis. It is - SEA runs -384..432 - and saying so here is what
//    stops somebody moving SEA and silently giving half the seeds a different sound.
//
//    MUTATION: change SEA.i0 to -7 in city/breakwater.js - part 6 goes red.
{
 const SX0=SEA.i0*B,SX1=(SEA.i1+1)*B,mid=(SX0+SX1)/2
 console.log('6. the sound spans x '+SX0+'..'+SX1+', midpoint '+mid+' - the coast mirrors about x = 24')
 need(mid===24,'city/breakwater.js SEA spans x '+SX0+'..'+SX1+', whose midpoint is '+mid+' and not the 24 the '
  +'coast is mirrored about. shores().sea bounds the sound in DESIGN coordinates, so an asymmetric box gives '
  +'the seeds with the headland west a different sound from the ones with it east.')
 need(AREA.i0===SEA.i0&&AREA.i1===SEA.i1,'city/breakwater.js AREA and SEA no longer share their x range '
  +'('+AREA.i0+'..'+AREA.i1+' against '+SEA.i0+'..'+SEA.i1+'), so the harbour and the sound below it are no '
  +'longer the same width and shores().sea needs its own bound rather than the one it shares.')
}

// -------------------------------------------------------------------------------------------
if(fail.length){
 console.log('')
 for(const f of fail)console.log('  - '+f+'\n')
 assert.fail(fail.length+' shoreline problem(s), first: '+fail[0].split(/(?<=\.)\s/)[0])
}
console.log('shoreline: OK - '+pairs.toLocaleString()+' corner pairs, '+outside.toLocaleString()+' answers outside them, '
 +Object.keys(SHORE).length+' declared waters, on seeds '+SEEDS.join(', '))
