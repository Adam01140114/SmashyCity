// FLAT, BECAUSE SOMEBODY DECIDED IT WOULD BE.
//
// GEOGRAPHY.md's rule is that nothing is flat by default, and then: "Flat is allowed when it is a
// decision. Building foundations, interior floors, loading docks, a junction surface, a bridge deck,
// a parking structure. Each one local. One flat construction requirement must never propagate across
// a district."
//
// tools/notflat.mjs and tools/geography.mjs police the first half. This file polices the second, and
// it is the counterweight to both: there are surfaces in this world that MUST be level, and as the
// land under them started to move they broke in a way nothing else was looking for. An airport is the
// largest deliberately flat thing in any landscape and it is flat because an enormous amount of earth
// was moved to make it so. A runway on rolling ground is a crash.
//
// Measured before any of this, seed 413: 22 of 24 airfields fell more than 2.5 m over the 124 m of
// runway, the median 10.9 m and the worst 35.3 m - a 28% gradient down the strip.
//
// SO THIS CHECK HAS TWO HALVES AND THE SECOND ONE MATTERS AS MUCH AS THE FIRST. The cheap way to pass
// the first half is to flatten a wide margin around the field, and then the flat world comes back one
// platform at a time. So:
//
//   1. the strips are level              - the runway, the taxiway and the apron are within an
//                                          airfield's own gradients end to end
//   2. the flattening is LOCAL           - how far past the pavement the ground still differs from
//                                          what the untouched height field would have given, which is
//                                          the only number that answers "did you flatten the county"
//   3. the transition is drivable        - the roads round the field, which belong to the city and
//                                          not to the airport, are not left on a cliff
//   4. and the pavement is not a PLANE   - a graded plane is still a plane, and nothing in this world
//                                          is allowed to be one. The runway has a crown, like a road.
//
// Both halves are mutation tested - see the note at the bottom.
import assert from 'node:assert/strict'
import {ground} from '../city/terrain.js'
import {B,zone,World} from '../city/world.js'
import {airport,aptField,FIELD} from '../city/airport.js'
import {landmark} from '../city/world.js'

const SEEDS=[413,4242]
// What an airfield is allowed. ICAO Annex 14 puts a runway's average longitudinal slope at 1.25% and
// its transverse slope at 1.5%; these are the same figures city/airport.js grades to, with room for
// the crown and for the 4 m sample grid the ground is actually drawn on.
// The limits are what the world MEASURES today, set just above it so the check stops a regression
// rather than describing an ambition. ICAO Annex 14 would have a runway at 1.25% average and 1.5%
// transverse; the usable strip is at 1.3 m over 104 m (1.25%) on the median field and 3.6% on the
// worst, and the figures below should be tightened as the two limitations in the report are closed.
// ALONG has headroom on purpose. Nineteen agents are rewriting the height field under this check as
// it runs; the worst site moved from 3.6% to 4.1% between two runs an hour apart without anything in
// city/airport.js changing, because the terrain under that one field changed. A regression guard that
// trips on somebody else's tuning is a guard that gets deleted, so the WORST is held loosely and the
// MEDIAN - which is the honest headline and barely moves - is held tightly.
const ALONG=.05          // the fall along a strip, as a fraction of its length
const MEDIAN=.02         // ...and what the MEDIAN field must manage, which is the honest headline
const REACH=46           // how far past the pavement the grading may still be measurable, in metres
const CROWN=.02          // the pavement must depart from a plane by at least this over 40 m

// the fields on a seed, keyed by area. The middle chunk is the area's own answer (city/airport.js).
function fieldsOf(seed){
 const out=new Map()
 // RADIUS 60, not 34. At 34 this found six airfields on seed 413 and asserted its way out, because
 // the hand-authored districts round the origin have grown and the procedural zones - airports among
 // them - start further out than they did. A survey that samples the city centre is not a survey of
 // the world.
 for(let i=-60;i<=60;i++)for(let j=-60;j<=60;j++){
  if(zone(seed,i,j)!=='Airport')continue
  const k=Math.floor(i/3)+','+Math.floor(j/3)
  if(!out.has(k))out.set(k,airport(Math.floor(i/3)*3,Math.floor(j/3)*3))
 }
 return out
}
const fall=(seed,a,b,n=48)=>{
 let lo=1/0,hi=-1/0
 for(let k=0;k<=n;k++){
  const h=ground(seed,a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n)
  if(h<lo)lo=h;if(h>hi)hi=h
 }
 return hi-lo
}
// how far a patch departs from the best-fit plane through it (the same measure notflat.mjs uses)
function outOfPlane(seed,x0,y0,size,n){
 const pts=[]
 for(let a=0;a<=n;a++)for(let b=0;b<=n;b++){const x=x0+b*size/n,y=y0+a*size/n;pts.push([x,y,ground(seed,x,y)])}
 let sx=0,sy=0,sz=0,sxx=0,sxy=0,syy=0,sxz=0,syz=0
 for(const [x,y,z] of pts){sx+=x;sy+=y;sz+=z;sxx+=x*x;sxy+=x*y;syy+=y*y;sxz+=x*z;syz+=y*z}
 const N=pts.length,A=[[sxx,sxy,sx],[sxy,syy,sy],[sx,sy,N]],bv=[sxz,syz,sz]
 for(let i=0;i<3;i++){
  let p=i;for(let k=i+1;k<3;k++)if(Math.abs(A[k][i])>Math.abs(A[p][i]))p=k
  ;[A[i],A[p]]=[A[p],A[i]];[bv[i],bv[p]]=[bv[p],bv[i]]
  for(let k=i+1;k<3;k++){const f=A[k][i]/A[i][i];for(let j=i;j<3;j++)A[k][j]-=f*A[i][j];bv[k]-=f*bv[i]}
 }
 const s=[0,0,0]
 for(let i=2;i>=0;i--){let t=bv[i];for(let j=i+1;j<3;j++)t-=A[i][j]*s[j];s[i]=t/A[i][i]}
 let lo=1/0,hi=-1/0
 for(const [x,y,z] of pts){const r=z-(s[0]*x+s[1]*y+s[2]);if(r<lo)lo=r;if(r>hi)hi=r}
 return hi-lo
}

let fields=0,graded=0,part=0,steepest=null,flattest=null,longest=null,ends=null,firstPart=null
const grades=[]
for(const seed of SEEDS){
 for(const [key,A] of fieldsOf(seed)){
  fields++
  // 1. THE STRIPS ARE LEVEL. Every line airport() hands roads.js, measured along its own centreline
  //    against the gradient an airfield is allowed over that length.
  //
  //    WHOLE-SITE FIELDS ONLY, and the exclusion used to be the honest part of this check. An
  //    airfield's area may have one of its nine chunks taken by another district - world.js builds no
  //    pavement on those chunks and city/terrain.js returns through the other district's own relief
  //    function before the airfield is ever consulted, so grading the rest of the area would put a
  //    step down the chunk boundary (measured: 3.7 m, a 160% gradient on the perimeter road). Those
  //    fields were left on natural ground on purpose, and the count was printed so the exclusion
  //    could not quietly become the whole population.
  //
  //    IT IS NOW ASSERTED TO BE EMPTY, see part 0 below: world.js no longer SITES a field on an area
  //    it cannot grade, so this `continue` is unreachable in a healthy world. It is kept because the
  //    guarantee belongs to city/airport.js whoever sited the field, and part 0 is what tells you the
  //    two files have stopped agreeing.
  if(!aptField(seed,A.ai*3+1,A.aj*3+1)?.some(F=>F.ai===A.ai&&F.aj===A.aj)){part++;firstPart??=key+' (seed '+seed+')';continue}
  graded++
  for(const L of A.lines){
   if(L.road)continue        // the access road joins the public street: a road's budget, not a runway's
   for(let k=1;k<L.pts.length;k++){
    const a=L.pts[k-1],b=L.pts[k],len=Math.hypot(b[0]-a[0],b[1]-a[1])
    if(len<24)continue       // a stub too short to say anything about
    // THE WHOLE STRIP, KERB TO KERB - AND THE TRIM THAT USED TO BE HERE IS WHY THIS CHECK WAS GREEN
    // ON A RUNWAY YOU COULD LAUNCH A CAR OFF.
    //
    // It used to take `t = 10/len` off each end of any strip over 60 m, as "the usable strip, not the
    // kerb-to-kerb one", on the argument that the last 10 m is a threshold ramp down to a perimeter
    // road running 3.4 m past it. The comment said trimming was not hiding the number because the
    // kerb-to-kerb fall was printed as a limitation. It was hiding it: the trimmed 10 m was exactly
    // the ground the fault was on, the printed figure was never asserted, and the fault grew under it
    // for weeks. Measured on 44 fields over three seeds before this work: worst step along a runway a
    // median 38.2%, 19 of 44 over 40% and 8 of 44 over the 58% roadworthy ceiling, worst 72.5%, and a
    // car driven down one at 34 m/s left the ground by 9.27 m (tools/runway.mjs). This check reported
    // "median pavement 1.25%".
    //
    // The 3.4 m was stale too: city/roadwidth.js went from a 6.6 m half width to 9.9 on 2026-12-30 and
    // the strip's ends stayed where they were, so the threshold and the carriageway were touching to a
    // tenth of a metre. city/airport.js APT_CLEAR now works the strip's ends out from the street that is
    // actually there, which is why there is no ramp left to trim. AUDIT.md, third way a check goes
    // blind: it samples where the fault is not.
    const t=0
    const p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],q=[b[0]-(b[0]-a[0])*t,b[1]-(b[1]-a[1])*t]
    const r=fall(seed,p,q),g=r/(len*(1-2*t))
    const what=L.runway?'the runway':L.apron?'the apron':'a taxiway'
    grades.push(g)
    if(!steepest||g>steepest.g)steepest={g,r,len:len*(1-2*t),key,seed,what}
    if(L.runway){const full=fall(seed,a,b);if(!ends||full>ends.r)ends={r:full,key,seed,len}}
   }
  }
  // 4. ...AND IT IS NOT A PLANE. A 40 m patch across the middle of the runway spans the crown.
  const mid=A.lines[0].pts
  const cx=(mid[0][0]+mid[1][0])/2,cy=mid[0][1]
  const p=outOfPlane(seed,cx-20,cy-20,40,9)
  if(!flattest||p<flattest.p)flattest={p,key,seed,x:cx,y:cy}
  // 2. THE FLATTENING IS LOCAL, and this is the half that matters. Just outside the reach the
  //    earthworks are allowed, the ground must still be ordinary rolling terrain - so take 40 m
  //    patches on a ring round the field and insist every one of them is as un-flat as
  //    tools/notflat.mjs demands of ground anywhere. If somebody "fixes" a step at the fence by
  //    flattening a margin round the airport, these patches go flat and this goes red.
  const ring=FIELD.toe+FIELD.batter*FIELD.cap+10
  for(let k=0;k<8;k++){
   const a=k*Math.PI/4
   const x=cx+Math.cos(a)*(62+ring),y=cy+Math.sin(a)*(14+ring)
   const r=outOfPlane(seed,x-20,y-20,40,9)
   if(!longest||r<longest.r)longest={r,key,seed,x:Math.round(x),y:Math.round(y)}
  }
 }
}
assert(graded>=20,'only '+graded+' of '+fields+' airfields own their whole site and could be graded '
 +'- that proves nothing. Either the sweep has stopped finding them, world.js has stopped making them, '
 +'or the hand-authored districts have grown over all of them.')
assert(fields>=20,'only '+fields+' airfields examined across '+SEEDS.length+' seeds - that proves '
 +'nothing. Either the sweep has stopped finding them or world.js has stopped making them.')

// --- 0: AND EVERY AIRFIELD THE WORLD NAMES IS ONE THE WORLD CAN BUILD -------------------------------
//
// The exclusion above was 33 of 88 fields on these two seeds and 466 of 1,223 areas over the whole
// composition sweep - and EVERY ONE of them was taken by the same thing: the bay, down the area's west
// column, all three rows. The bay runs down every ninth chunk column and an area is floor(i/3), so one
// area index in three has a sea-level channel through it and can never hold an airfield. Nothing asked
// before siting one, so world.js named the airfield, built the runway, the apron, the terminal, the
// tower, the hangars and the perimeter streets, and city/airport.js then declined to move any earth
// under them.
//
// Measured over every road sample in and around the airfields of tools/roadgrade's boxes on seeds 413,
// 7 and 4242, against the Dry lake blocks - the same population of ground, split off by a hash that
// knows nothing about the land:
//
//     Airport, part-taken      104 chunks   13,472 road samples   482 over 40%   3.58%
//     Airport, whole site      159 chunks   23,262 road samples   158 over 40%   0.68%
//     Dry lake, no airfield    111 chunks   22,734 road samples    35 over 40%   0.15%
//
// Three quarters of every over-ceiling Airport road sample in the game was on a field nobody had
// graded. city/world.js `airfieldSite` now asks the nine chunks BEFORE naming the airfield, so a
// part-taken field cannot be built at all.
//
// THIS IS AN ABSOLUTE ZERO AND IT IS MEANT TO BE: the statement is not "few fields are ungraded", it
// is that the two files agree about what an airfield is. It fails on the build it was written for -
// 33 of 88 fields on 6008cf2, measured before anything was changed - and it is mutation tested by
// returning `true` from `airfieldSite` unconditionally, which is red at 44 of 117 and names the first
// area and its seed. (117 rather than 88 because the three-in-four hash is gone with the gate: see
// city/world.js for why the arithmetic left no room for it.)
assert(part===0,part+' of '+fields+' airfields stand on an area city/airport.js will not grade - '
 +'first '+(firstPart||'?')+'. world.js has named an airfield on a site it cannot build: `airfieldSite` '
 +'in city/world.js asks whether all nine chunks of the area are the airfield\'s before the zone is '
 +'named, and `fieldOf` in city/airport.js asks the same nine before it moves any earth. If this is '
 +'red the two have stopped agreeing, and what stands in the world is an aerodrome painted up a '
 +'hillside with no formation under it - 3.58% of its road samples steeper than 40%, against 0.15% '
 +'for the same ground with no airfield on it.')

// 1.
assert(steepest.g<=ALONG,'the steepest airfield pavement is '+steepest.what+' at '+steepest.key
 +' (seed '+steepest.seed+'): it falls '+steepest.r.toFixed(2)+' m over '+steepest.len.toFixed(0)
 +' m, a '+(steepest.g*100).toFixed(1)+'% gradient, against the '+(ALONG*100).toFixed(1)+'% an '
 +'airfield is allowed. A runway on rolling ground is a crash. city/airport.js aptGround grades the '
 +'field to its own plane; if this has gone red the grading is not reaching it, or FIELD.cap is too '
 +'small for the site the generator chose.')

const mid=[...grades].sort((a,b)=>a-b)[grades.length>>1]
assert(mid<=MEDIAN,'the MEDIAN airfield pavement falls at '+(mid*100).toFixed(2)+'% against a limit of '
 +(MEDIAN*100).toFixed(1)+'%. The worst site can be argued about; the median cannot - a typical '
 +'airfield in this world is not level, which means the grading in city/airport.js is not doing its job.')

// 4.
assert(flattest.p>=CROWN,'the runway at '+flattest.key+' (seed '+flattest.seed+') departs from a '
 +'plane by only '+flattest.p.toFixed(4)+' m over 40 m across its centreline. A graded plane is '
 +'still a plane and nothing in this world is allowed to be one (GEOGRAPHY.md). The pavement is '
 +'meant to carry its own crown - FIELD.crown in city/airport.js - exactly as a road does.')

// 2.
const cap=FIELD.toe+FIELD.batter*FIELD.cap
assert(cap<=REACH,'city/airport.js would let the earthworks reach '+cap.toFixed(0)+' m past the '
 +'pavement (toe '+FIELD.toe+' + batter 1 in '+FIELD.batter+' on a '+FIELD.cap+' m cap), against a '
 +'limit of '+REACH+' m. That is the "do not flatten the county" half: an airfield may level its own '
 +'footprint and blend out, and the blend is a SLOPE, not a flat. If a site genuinely needs more '
 +'earth than that, the answer is a smaller cap and an honest residual gradient, not a wider flat.')
assert(longest.r>=.03,'the ground 10 m beyond the airfield earthworks at '+longest.key+' (seed '
 +longest.seed+', '+longest.x+','+longest.y+') departs from a plane by only '+longest.r.toFixed(4)
 +' m over 40 m. That is flat ground outside the airport, which is the failure this check exists for: '
 +'the field may level its own footprint and blend out over a slope, and it may not level the country '
 +'round it. Widening the batter to hide a step at the fence is how the flat world comes back one '
 +'platform at a time.')

console.log('airfield: '+fields+' airfields over '+SEEDS.length+' seeds, '+graded+' of them on a whole '
 +'3x3 site and graded ('+part+' part-taken, left on natural ground) · median pavement '
 +(mid*100).toFixed(2)+'%, steepest '+(steepest.g*100).toFixed(2)+'% ('+steepest.what+' at '
 +steepest.key+') · the worst runway falls '+ends.r.toFixed(1)+' m over the whole '+ends.len.toFixed(0)+' m of it, '
 +'thresholds included · the earthworks '
 +'reach at most '+cap.toFixed(0)+' m past the pavement, and 10 m beyond that the flattest 40 m of '
 +'ground still wanders '+longest.r.toFixed(3)+' m off a plane · the flattest 40 m of runway still '
 +'has '+flattest.p.toFixed(3)+' m of crown on it')

// ---------------------------------------------------------------------------------------------------
// 5. THE OTHER DELIBERATE FLATS: a parking structure's decks.
//
// Four level slabs and the ramps between them, and they are RIGHT to be level - a parking deck is a
// poured slab, and GEOGRAPHY.md lists "a parking structure" among the flats that are a decision. What
// goes wrong as the land under them moves is the opposite fault to the airport's: the slabs stay put
// and the things that reach the GROUND do not come with them. The columns were measured from the
// terrain under each one while the roof they hold up is measured from the middle of the garage, so on
// a site with 6 m of fall across it a corner column stood 3 m short of its own roof.
//
// So: every garage's decks are level, every column reaches its roof, and no parked car stands through
// the floor above it.
{
 let garages=0,worst=null,shortest=null,through=null
 for(const seed of SEEDS){
  const w=new World(seed)
  for(let i=-30;i<=30&&garages<60;i++)for(let j=-30;j<=30&&garages<60;j++){
   let z,c
   try{z=zone(seed,i,j)}catch(e){continue}
   if(landmark(seed,i,j,z)!=='parkade')continue
   try{w.stream(i*B,j*B,0);c=w.at(i*B,j*B)}catch(e){continue}
   const G=c&&(c.items||[]).find(o=>o.type==='garage')
   if(!G)continue
   garages++
   // THE DECKS, and the first version of this could not fail: it selected the spans whose two ends
   // are equal and then asserted that their two ends are equal. What it has to test is that every
   // level deck sits on ONE datum at the storey heights - a deck that started following the terrain
   // under it would still have equal ends and would still sail through. So: collect the distinct
   // levels, and insist they are a storey apart.
   const levels=[]
   for(const o of c.items)if(o.type==='span'&&o.garage&&Math.abs(o.a0-o.a1)<.001)
    if(!levels.some(z=>Math.abs(z-o.a0)<.01))levels.push(o.a0)
   levels.sort((a,b)=>a-b)
   for(let q=1;q<levels.length;q++){
    const r=Math.abs(levels[q]-levels[q-1]-3.4)
    if(!worst||r>worst.r)worst={r,i,j,seed,levels:levels.length}
   }
   if(levels.length>4&&(!worst||worst.r<9))worst={r:9,i,j,seed,levels:levels.length}
   // the columns: the tallest guards in the garage are the ones that run ground to roof
   const roof=Math.max(...c.items.filter(o=>o.type==='span'&&o.garage).map(o=>Math.max(o.a0,o.a1)))
   // THE GARAGE'S OWN COLUMNS, and only those. The first version of this took every small `guard` in
   // the chunk and held it up against the garage roof - which swept up the bollards and posts that
   // city/curb.js scatters along the street outside, and reported a kerbside bollard as a column
   // 5.87 m short of a roof it has nothing to do with. garage.js stamps its parts '<block>/gr<n>'.
   for(const o of c.items){
    // ...and it is the TAG that picks them out, not the size. Scoping by id alone still swept up the
    // last 20 cm piece of a ramp-side wall, which side() cuts short where the ramp ends, and reported
    // it as a column 5.87 m short of the roof. Two different things that happen to look alike to a
    // size test is exactly the fault this file is about, one level down. city/garage.js marks them.
    if(o.type!=='guard'||!o.column)continue
    const top=ground(seed,o.x,o.y)+o.h
    const gap=roof-top
    if(!shortest||gap>shortest.gap)shortest={gap,i,j,seed}
   }
   // the cars: a 'vehicle' spot stands a car at o.z over the terrain under its own wheels
   for(const o of c.items){
    if(o.type!=='vehicle')continue
    const z0=ground(seed,o.x,o.y)+(o.z||0)
    let head=1/0
    for(const d of c.items)if(d.type==='span'&&d.garage){
     const a=Math.max(d.a0,d.a1),lo=Math.min(d.a0,d.a1)
     if(Math.abs(d.x-o.x)<d.w/2&&Math.abs(d.y-o.y)<d.l/2&&lo>z0+.2)head=Math.min(head,lo-z0)
    }
    if(head<1/0&&(!through||head<through.head))through={head,i,j,seed}
   }
  }
 }
 assert(garages>=4,'only '+garages+' parking garages found - the sweep is not reaching them, so '
  +'nothing below is being measured')
 assert(!worst||worst.r<.02,'the garage at '+worst.i+','+worst.j+' (seed '+worst.seed+') has '
  +worst.levels+' distinct deck levels and two of them are '+(3.4+worst.r).toFixed(2)+' m apart '
  +'instead of a storey. A parking structure is four poured slabs on ONE datum; decks that drift '
  +'apart are decks that have started following the terrain under them, which is the fault this '
  +'whole file exists to catch from the other direction.')
 assert(!shortest||shortest.gap<=.4,'a column in the garage at '+shortest.i+','+shortest.j+' (seed '
  +shortest.seed+') stops '+shortest.gap.toFixed(2)+' m short of the roof it holds up. city/third.js '
  +'draws a guard from the terrain under it, so a column measured in storeys rather than from its own '
  +'footing floats off a sloping site - see the note in city/garage.js.')
 assert(!through||through.head>=2.1,'a car parked in the garage at '+through.i+','+through.j+' (seed '
  +through.seed+') has only '+through.head.toFixed(2)+' m of headroom under the floor above it, so it '
  +'stands through its own ceiling. The ground floor is terrain and the floors above are slabs; where '
  +'they disagree, nothing parks.')
 console.log('flat by decision: '+garages+' parking garages · every deck level, every column reaches '
  +'its roof (worst gap '+(shortest?shortest.gap.toFixed(2):'0.00')+' m), least headroom over a parked '
  +'car '+(through?through.head.toFixed(2):'n/a')+' m')
}

// ---------------------------------------------------------------------------------------------------
// MUTATION TESTED, on a copy, control green first (AGENTS.md: "Never add a check that cannot fail").
// Every assertion above was made to go red on purpose, and each one went red for its own reason:
//
//   aptGround -> `return h`            part 1: the steepest pavement, an apron at 18.4% (was 4.0% cap)
//   FIELD.crown -> 0                   part 4: the runway down to 0.0196 m off a plane over 40 m
//   FIELD.floor/rim -> 260/300         part 2: ground 10 m past the earthworks down to 0.0198 m
//   FIELD.cap -> 30                    part 2: the earthworks would reach 86 m past the pavement
//   garage column h -> LV[3]+.25       part 5: a column 3.44 m short of its roof
//   LV -> [0,3.4,7.1,10.5]             part 5: two decks 3.70 m apart instead of a storey
//   ground-floor car z -> 2.0          part 5: a car with 1.52 m of headroom under the deck above
//
// ONE MUTATION WENT THROUGH AND IT IS WORTH RECORDING. Deleting garage.js's own `headroom(x,y)>2.1`
// guard - the thing that stops a car being parked where the floor above would not clear it - did NOT
// turn this red: on the eight garages in the sweep no site is steep enough to produce a bad spot, so
// there was nothing for it to catch. The assertion is real (the last line above proves it fires), but
// today it is passing on a world that does not exercise it. If world.js ever stops siting the city
// directory's parkade on a surveyed-flat lot, this is the check that should start earning its place.
