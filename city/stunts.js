import {ROAD_EDGE} from './roadwidth.js'
// WHERE THE JUMPS ARE.
//
// Robert: "Add in a lot more opportunities for stunt jumps."
//
// The SHAPE of a ramp is finished work and none of it is here: physics.js rampTop/rampClimb/rampRide/
// rampOff make the four-sided mound, game.js scores the air, and tools/ramps.mjs holds all of that
// shut. What was missing is OPPORTUNITY. A ramp used to be a coin flip on a typed-in spot, one line
// per zone - `if(r()<.115)add('ramp',2.72,24)` and nine more like it - so the land a ramp stood on
// had no say in whether a jump was there, or whether it was any good.
//
// Opportunity is a property of the GROUND, not of a list of coordinates. So this file asks one
// question of every chunk in the world - where would a jump work HERE? - and answers it by reading
// the land. Four things are read at every candidate site:
//
//   the fall       how far the ground drops away over the next 14 m, in whichever of the four
//                  directions drops fastest. A road that crests a ridge, a bench cut into a
//                  hillside, a riverbank, a quarry lip, the top of an embankment: the land is the
//                  kicker and the ramp only has to stand at the top of it. GEOGRAPHY.md paid for
//                  that relief; these jumps spend it, and they cost nothing to build.
//   the landing    the whole 42 m of the flight, sampled on the real height field. A ramp that
//                  throws you into a hillside or into water is a crash, not a stunt, so a site whose
//                  downrange ground climbs back above the lip - or drops to the water - is refused
//                  outright however good the take-off is.
//   the run-up     clear ground behind the lip, because a jump you cannot reach at speed is scenery.
//   the sight line how far it is to the nearest street. A jump you can SEE before you reach it is
//                  worth ten you find by accident, so being near a road is worth points, and
//                  whatever stands beside the ramp is chosen by how close that road is.
//
// The ZONE only sets an appetite - how many jumps a place of that character would have at all - and
// the LAND decides how many of them exist and where they stand. Hilly country ends up full of them;
// a flat industrial yard gets the kind somebody welded together out of scrap, because the second
// acceptance below is for flat open ground with nothing downrange; a castle ward or a runway gets
// none. There is no coordinate anywhere in this file (rule `no-hard-coding`).
//
// What stands beside one, and why it is not decorative:
//   off the road   a tyre wall each side of the approach, and on the best of them a flagpole, which
//                  is 8 m tall with cloth that moves (happenings.js) and is therefore the only thing
//                  in the catalogue you can pick out from a street away.
//   on the road    traffic cones. NOT tyres: `tires` is metal and blocking, and world.clear() - what
//                  traffic and the police navigate with - refuses a route through anything blocking
//                  and made of stone or metal. A cone is plastic and knocks over, so a street kicker
//                  is marked by exactly the thing a street kicker is marked by in life, and the nav
//                  graph never sees it. tools/traffic.mjs, localtraffic.mjs, connected.mjs and
//                  lanes.mjs all read that same graph.
//
// Two rules elsewhere that this file has to keep, because both were written for ramps and both run
// BEFORE it in the chain:
//   roads.js ~242  strips ramps, cones and vehicles off the fast side of a boulevard and off the
//                  carriageway at a merge. It runs inside build(); these ramps are added after it,
//                  so the same test is applied here (`onTravel`) rather than relied on.
//   world.js 703   deletes anything solid standing inside a ramp's own footprint. It runs AFTER
//                  this, so a marker is placed clear of the footprint or it is simply eaten.
import {project,roadDistance} from './alignment.js'
import {diag,expressway,expresswayEW,bridgeRow} from './roads.js'
import {gorge} from './canyon.js'
import {mix} from './region.js'
import {hydro} from './hydrology.js'

// ONE LATTICE FOR EVERYTHING, and that is a performance decision rather than a tidy one. The first
// version read the fall on a 14 m arm, the landing every 6 m and the run-up every 6 m, each off its
// own lattice, and generating a chunk went up 20%: about 750 height samples per chunk against the 169
// the ground mesh itself takes. Every reading here is taken at a multiple of STEP from the chunk's
// own corner, so a candidate site, the run-up behind it and the whole of the flight in front of it
// all land on points the scan has already paid for, and `at` memoises them.
const B=48
const STEP=8                     // the candidate lattice's spacing
// ...and WHICH of its points are candidates: 8, 16, 32 and 40 m in from each edge. Not 24 as well -
// that is a 4 x 4 lattice rather than 5 x 5, two candidates in each 24 m cell along each axis instead
// of two, two and one, and it is a THIRD of the height samples. `ground()` here is the real one, which
// runs the street warp's fixed-point solve, and a chunk generated on its own pays for nine of these
// scans (its own and its eight neighbours', for the spacing rule below), so the count matters: it is
// most of what world generation got dearer by.
const COLS=[1,2,4,5]
const REACH=2                    // how far ahead the fall is read, in lattice steps: 16 m
const OUT=7                      // the flight: 56 m, past where a car off a lip at 22 m/s comes down
                                 // (measured: median 40 m, and it is still climbing on the throttle)
const BACK=2                     // the run-up: 16 m of clear ground behind the lip
const CELL=24                    // THE JUMP GRID: at most one jump in each 16 m cell of the world
const PERCHUNK=B/CELL            // how many of those cells a chunk is (CELL must divide B)
const APART=20                   // and two jumps closer than this, inside one chunk, are one jump
const PAVED=8.6                  // carriageway plus kerb
const CARRIAGEWAY=5.5            // ...and the running surface inside it. A town flight has to stay
                                 // in HERE, not merely near a street: the kerb line is where the
                                 // parked cars, the lamp posts and the hydrants are, and five of 70
                                 // test flights down a street at PAVED+3 hit one
const LANE=ROAD_EDGE             // the travel lane a stunt keeps clear of, read off the road itself
const RISE=1.1                   // ground this far above the lip, anywhere downrange, is a hillside
const CLIFF=9                    // and this far below it is a cliff: a jump, not a fall
const BANK=.18                   // ground climbing this fast where the car comes down is a bank
const STEEP=3.5                  // and ground falling this far in one STEP is an edge, not a slope
const PROBE=2.8                  // the width a car needs through the run-up and the near air
const WAYS=[[1,0],[-1,0],[0,1],[0,-1]]
const near48=u=>Math.min(u,B-u)   // how far a lattice offset is from the nearest grid street

// How many jumps a place of this CHARACTER would have, before the land gets a say. Nothing here is a
// position: every test is about what the chunk is.
const YARDS=new Set(['construction','terminal','parkade','gas','market'])
// HOW RARE A JUMP IS, AND HOW FAR THE NEXT ONE IS.
//
// Robert: "im noticing there are areas that are packed with ramps, we cant have that ramps should be
// rare and spaced apart." He was right and the reason is in the two numbers below: APART is 20 m and
// it only ever looked at THIS chunk's items, and appetite gave open country two. So a run of rural
// chunks got two jumps every 48 m with nothing at all stopping one landing a metre over the edge from
// its neighbour, and a drive through the hills was a slalom of them.
//
// Spacing cannot be measured against the neighbours' ramps without generating the neighbours, and a
// chunk generating its eight neighbours to decide one prop is how a world stops streaming. So it is
// decided from a pure draw instead: every chunk draws a number, and a chunk may hold a jump only if
// nothing in its own 3 x 3 holds a higher one. That is a LOCAL MAXIMUM of a hash - no generation, no
// items, nothing but the seed - and it guarantees what the eye actually wants:
//
//   at most one jump per chunk, and never two inside the same 3 x 3 block of chunks,
//   so no two jumps in the world are closer than about 50 m and most are far further.
//
// tools/ramps.mjs holds both halves, and it fails on the build this was written against.
// Of 10000: how many chunks are in the running at all, and a HIGHER bar in a built-up block.
//
// `appetite` used to give open country and yards two jumps and a street one, so the world's jumps
// were mostly in the open. One per chunk everywhere kept the count down but changed the MIX - the
// share of jumps taken in among buildings went up, and the cinematic camera felt it: its eye was
// inside a building on 5.88% of its placements against the chase camera's 0.43%
// (tools/stuntcam.mjs), because a shot that pulls back half the chase distance and swings as it goes
// needs room that a street does not have. Rare was the request; rare and in the wrong places was not.
const RAMP_GATE=5600, RAMP_GATE_BUILT=8600
const rampDraw=(seed,i,j)=>mix(seed^0x5a3b17,i,j)%10000
export function rampChunk(seed,i,j,built){
 const me=rampDraw(seed,i,j)
 if(me<(built?RAMP_GATE_BUILT:RAMP_GATE))return false
 for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
  if(!a&&!b)continue
  const o=rampDraw(seed,i+a,j+b)
  // ties broken by position, so the two chunks never both think they won
  if(o>=RAMP_GATE&&(o>me||(o===me&&(a<0||(a===0&&b<0)))))return false
 }
 return true
}
function appetite(seed,b){
 // water, a staged discovery trial with gates of its own, a kart track, a live runway
 if(b.lake||b.secret||b.pond||b.canal||b.zone==='Airport'||b.landmark==='racetrack')return 0
 // ...and a PEDESTRIAN WAY. The alley landmark's whole point is the lit alley down the middle of the
 // block - city/metro.js sends you through it on foot and on wheels, and tools/metro.mjs walks it and
 // refuses ANY blocking prop whose x is within about a metre and a half of its centre line, anywhere
 // in the chunk. A ramp is not blocking, but the tyre wall, the cone and the flagpole that mark one
 // all are, and one of them standing in Lantern Alley turned that check red. AUDIT.md says it in a
 // heading: a prop that blocks the centre line is a wall across every way the game lays on it.
 if(b.landmark==='alley')return 0
 // One, and only where this chunk won its 3 x 3. Two in a chunk is what packed the hills.
 if(!rampChunk(seed,b.i,b.j,!b.rural&&!YARDS.has(b.landmark)))return 0
 return 1
}

// Is anything already in the way? The same shape of test curb.js uses on street furniture: a parked
// vehicle claims more than its box, and painted ground (`pave`) and wreckage claim nothing.
const hits=(o,x,y,w,l,pad)=>!o.gone&&!o.pave&&
 Math.abs(x-o.x)<(w+(o.type==='vehicle'?5.4:o.w))/2+pad&&
 Math.abs(y-o.y)<(l+(o.type==='vehicle'?6:o.l))/2+pad
const clearOf=(b,x,y,w,l,pad)=>!b.items.some(o=>hits(o,x,y,w,l,pad))

// ...and what actually STOPS a car, which is the question the run-up and the near air ask. It is
// world.clear()'s own test - the thing traffic and the police navigate with - plus a parked car:
// stone and metal stop you, and wood, leaves and plastic are a pine, a fence, a barrel or a cone, all
// of which this game knocks flat (city/destruction.js). Vetoing a jump over a sapling cost 357 of 970
// candidate flights, measured, and almost all of them were one tree in a forest a car drives through.
const stops=o=>!o.gone&&(o.type==='vehicle'||o.block&&(o.mat==='stone'||o.mat==='metal'))
const runClear=(b,x,y)=>!b.items.some(o=>stops(o)&&hits(o,x,y,PROBE,PROBE,.2))
// how wide the shot needs either side of the flight, and how tall a thing has to be before an eye can
// end up inside it rather than over it
const CAM_ROOM=9.5, CAM_TALL=4
const cameraRoom=(b,s,w)=>{
 for(let d=-BACK;d<=OUT;d++){
  const x=s.x+w.dx*d*STEP,y=s.y+w.dy*d*STEP
  if(b.items.some(o=>(o.h||0)>=CAM_TALL&&hits(o,x,y,CAM_ROOM,CAM_ROOM,.2)))return false
 }
 return true
}

// A SITE IS NOT A SITE IF TAKING IT WOULD DELETE SOMETHING.
//
// `world.js clearRamps()` removes anything solid that FITS inside a ramp. That rule exists so a ramp
// is not a climb with a pine halfway up it, and this file leaned on it: a site was refused only for
// something that would NOT fit and so would stay standing. One sapling is nothing, the reasoning
// went, and it bought back half the jumps in the world.
//
// It is nothing right up until the thing standing there is a WATCHTOWER - every army base chunk has
// one at its north-east corner, 3.2 m square, and a 5.9 m ramp swallows it whole - or a LAY-BY
// TELESCOPE on a verge. Both fit. Both were eaten in silence: the ramp measures perfectly, and the
// chunk simply no longer contains the thing its builder put there. `tools/searchlight.mjs` and
// `tools/verge.mjs` both went red naming a chunk, and THEY ARE ONLY THE TWO THAT NOTICED - anything
// else a ramp can swallow goes with nothing to show for it at all.
//
// So the rule is not a list of types to protect (`no-hard-coding`), it is the general one: NOTHING
// SOLID MAY STAND IN A JUMP'S FOOTPRINT. The world is entitled to keep what it put there, and a jump
// is the one thing here that is optional. clearRamps stays exactly as it is, as the safety net for
// the ten hand-placed ramps that were there before this file.
const inFootprint=(b,x,y)=>b.items.some(o=>hits(o,x,y,5.9,5.9,.3)&&
 (o.block||o.type==='vehicle'||o.type==='span'||o.top!=null))

// roads.js keeps the fast side of a boulevard and the joined ends of one clear of ramps. These ramps
// arrive after that filter has run, so they ask the same question of themselves.
function onTravel(b,x,y){
 const u=x-b.x,v=y-b.y
 if(b.fastSide!=null&&Math.abs(u-b.fastSide)<LANE)return true
 return !!((b.merge&1&&v<LANE)||(b.merge&2&&v>B-LANE))
}

// Water, or the foreshore beside it. terrain.js brings the land DOWN to the water's own surface
// (hydrology.js owns where that is), so a point standing level with it is in it.
const wet=(seed,x,y,g)=>g<=hydro(seed,x,y).z+.35

// A chunk whose BUILDER stands railings: the expressway, the east-west expressway, an ocean bridge
// (roads.js) or a gorge (canyon.js). Every one of those lines a hundred metres of stone guard rail
// through the chunk, and a guard rail is the thing most likely to be downrange of a jump without this
// file knowing, because it belongs to a chunk this one cannot see. All four tests are pure functions
// of (seed, i, j), so a flight can be refused for crossing one without generating anything. The sea
// cliffs (coast.js) and the retaining walls are not asked - they stand on a sudden edge, and the
// STEEP rule below refuses the shape of the land they are built on.
const rails=new Map()
function railed(seed,i,j){
 const k=seed+'/'+i+','+j
 let r=rails.get(k)
 if(r===undefined){
  if(rails.size>8192)rails.clear()
  rails.set(k,r=!!(expressway(seed,i,j)||expresswayEW(seed,i,j)||bridgeRow(seed,i,j)||gorge(seed,i,j)))
 }
 return r
}

// Does this flight run ALONG a street for the whole of its length? Asked only of the handful of sites
// a built-up block actually considers, because `roadDistance` runs the street warp's fixed-point solve
// and is the hottest function in world generation - this is not a test to put inside a lattice scan.
const alongStreet=(seed,s,w)=>{
 for(let d=1;d<=OUT;d++)
  if(roadDistance(seed,s.x+w.dx*d*STEP,s.y+w.dy*d*STEP,diag)>CARRIAGEWAY)return false
 return true
}

// ---------------------------------------------------------------- where the land will carry a jump
// THE SITES A CHUNK'S LAND OFFERS, and nothing about what is standing on it. That split is the whole
// design. A site read from the LAND ALONE is a pure function of the seed and the chunk, so it can be
// memoised and - this is the point - a chunk can ask its NEIGHBOURS the same question and get the
// same answer they will, without generating them and without the answer depending on who generated
// first. That is what makes the spacing below possible at all: a chunk that could only see its own
// sites put jumps 18 m apart across its own edges, measured, because each side of the edge thought
// it was the only one there.
const memo=new Map()
function landSites(seed,i,j,ground){
 const key=seed+':'+i+','+j
 let found=memo.get(key)
 if(found)return found
 if(memo.size>2048)memo.clear()
 // the memoised height lattice: (a, c) steps of STEP from the chunk's corner, far enough outside it
 // to carry the whole flight and the run-up
 const OFF=6,SPAN=18,cache=new Array(SPAN*SPAN).fill(null),x0=i*B,y0=j*B
 const at=(a,c)=>{
  const k=(a+OFF)*SPAN+(c+OFF)
  let e=cache[k]
  if(!e){
   const [x,y]=project(seed,x0+a*STEP,y0+c*STEP)
   const g=ground(seed,x,y)
   // the water test is memoised with the height, because `hydro` is as dear as `ground` and the
   // corridor scan asked it up to 700 times a chunk before this tuple had a fourth slot
   e=cache[k]=[x,y,g,wet(seed,x,y,g)]
  }
  return e
 }
 found=[]
 for(const a of COLS)for(const c of COLS){
  const [x,y,g0,sunk]=at(a,c)
  if(sunk)continue
  const ways=[]
  for(const [dx,dy] of WAYS){
   // THE LANDING, sampled the whole flight. The ground may not climb back above the lip - that is a
   // hillside, and meeting one at 20 m/s is a crash dressed up as a jump - it may not be water, and
   // it may not fall away past CLIFF, because a jump off a cliff is a fall with a ramp on top of it.
   let ok=true,low=0,prev=g0
   for(let d=1;d<=OUT;d++){
    const [px,py,g,swamp]=at(a+dx*d,c+dy*d)
    // A SUDDEN EDGE, and not only a deep one. Anywhere the ground falls STEEP metres in a single
    // stride is a gorge rim, a sea cliff, a quarry face or the top of a retaining wall - and every
    // one of those has a STONE GUARD RAIL along it (canyon.js, coast.js, hills.js, breakwater.js,
    // garage.js, roads.js). A railing in the next chunk is the one obstacle this file cannot see, so
    // the shape of the land it always stands on is refused instead. 14 of 186 test flights ended in a
    // guard rail before this line existed.
    if(g>g0+RISE||g<g0-CLIFF||prev-g>STEEP||swamp){ok=false;break}
    // ...and over the far half, where the car actually comes down, the ground may not be CLIMBING. A
    // rise spread over the whole corridor is a hill you fly up and over; a rise in one stride under
    // the landing is a bank you drive into at 20 m/s, which was the commonest fault this check found.
    if(d>2&&(g-prev)/STEP>BANK){ok=false;break}
    low=Math.min(low,g-g0);prev=g
   }
   if(!ok)continue
   // the run-up, and the far side of the flight: neither may cross a chunk the expressway or an
   // ocean bridge runs through, because those carry a hundred metres of stone guard rail
   let fenced=false
   for(let d=-BACK;d<=OUT;d++){
    const [px,py]=at(a+dx*d,c+dy*d)
    if(railed(seed,Math.floor(px/B),Math.floor(py/B))){fenced=true;break}
   }
   if(fenced)continue
   ways.push({dx,dy,low,fall:g0-at(a+dx*REACH,c+dy*REACH)[2]})
  }
  if(!ways.length)continue
  const best=Math.max(...ways.map(w=>w.fall))
  // The score, and the order the suppression below works in. The fall is the thing; being where a
  // driver will drive past it is worth about a metre of fall; and a dead level site scores nothing,
  // so on flat ground only the appetite of the place can put a ramp there.
  //
  // THE SIGHT LINE IS READ OFF THE LATTICE, not off `roadDistance`. The streets of this world are the
  // 48 m grid, warped - and a candidate's distance to that grid is just its own lattice index, which
  // costs nothing. `roadDistance` is the true answer, knows the diagonal avenues and the crescents
  // too, and runs the street warp's fixed-point solve: it is the hottest function in world generation
  // and asking it 17 times per chunk inside this scan made `tools/metro.mjs`, which generates 2500
  // ISOLATED chunks, pay for 380,000 of them. It is still asked - once per jump that gets built, in
  // stuntsIn below, where it decides whether a flight stays on the carriageway and whether the marker
  // beside it may be a blocking one.
  const grid=Math.min(near48(a*STEP),near48(c*STEP))
  found.push({a,c,x,y,g:g0,ways,fall:best,
   score:Math.max(0,best)*2.2+(grid<26?1.6:0)-Math.min(...ways.map(w=>w.low))*.1})
 }
 memo.set(key,found)
 return found
}
// SPACING. The world is divided into CELL-metre cells and AT MOST ONE JUMP STANDS IN EACH: the best
// site the land offers inside it. That is the whole of it, and both the shape of the rule and its
// SCOPE are measurements rather than taste.
//
// A CELL, AND NOT A LOCAL MAXIMUM. The first version kept a site only if no better site stood within
// APART of it. That reads as a spacing rule and is not one: the score is a smooth function of the
// land, so its local maxima are spaced by the LAND's own correlation length and not by APART at all.
// Measured on seed 413 it left 0.32 jumps per chunk - about 145 per km2, barely more than the sparse
// world this replaced - and raising the appetite or shrinking the radius each moved that by under 2%,
// because neither was the lever holding it. A cell asks a question with a known answer: one per cell,
// however smooth the land is.
//
// AND THE SUPPRESSION BELOW LOOKS ONLY INSIDE THIS CHUNK, which is the part worth defending. It used
// to compare against the eight cells around each one wherever they fell, which is correct and costs a
// LOT: a cell on a chunk's border reaches into its neighbours, so generating a single chunk meant
// scanning the land of all nine, and `ground()` here is the real height field with the street warp's
// solve inside it. Measured interleaved against HEAD: a chunk generated ON ITS OWN went from +30% to
// +134%, which is the shape `tools/metro.mjs` generates 2500 chunks in. And what it bought was
// nothing - the median distance from one jump to the next is 25 m either way, because the cell grid
// was already doing the spacing and the cross-chunk pass only ever caught a pair at a shared edge.
// So: a pair of jumps a little close together at a chunk edge is the price, and it is a far better
// buy than a world that generates at a third of the speed.
const cellOf=(i,a)=>i*PERCHUNK+((a*STEP/CELL)|0)   // which cell a lattice index falls in, globally
const stronger=(q,s)=>q.score>s.score||q.score===s.score&&(q.x>s.x||q.x===s.x&&q.y>s.y)
const cells=new Map()
function cellBest(seed,ci,cj,ground){
 const key=seed+'#'+ci+','+cj
 if(cells.has(key))return cells.get(key)
 if(cells.size>8192)cells.clear()
 const i=Math.floor(ci/PERCHUNK),j=Math.floor(cj/PERCHUNK)
 let top=null
 for(const s of landSites(seed,i,j,ground))
  if(cellOf(i,s.a)===ci&&cellOf(j,s.c)===cj&&(!top||stronger(s,top)))top=s
 cells.set(key,top)
 return top
}
function spaced(seed,i,j,ground){
 const out=[]
 for(let k=0;k<PERCHUNK;k++)for(let m=0;m<PERCHUNK;m++){
  const ci=i*PERCHUNK+k,cj=j*PERCHUNK+m,s=cellBest(seed,ci,cj,ground)
  if(!s)continue
  let beaten=false
  for(let dx=-1;dx<=1&&!beaten;dx++)for(let dy=-1;dy<=1&&!beaten;dy++){
   if(!dx&&!dy)continue
   // only this chunk's own cells: see the note above about what looking further costs and buys
   if(Math.floor((ci+dx)/PERCHUNK)!==i||Math.floor((cj+dy)/PERCHUNK)!==j)continue
   const q=cellBest(seed,ci+dx,cj+dy,ground)
   if(q&&stronger(q,s)&&Math.hypot(q.x-s.x,q.y-s.y)<APART)beaten=true
  }
  if(!beaten)out.push(s)
 }
 return out
}
// ---------------------------------------------------------------- and what gets built
export function stuntsIn(seed,b,groundAt,put){
 const want=appetite(seed,b)
 if(!want)return b
 const standing=b.items.filter(o=>o.type==='ramp').map(o=>[o.x,o.y])
 const open=b.rural||YARDS.has(b.landmark)
 // A BUILT-UP BLOCK - and `rural` is world.js's own word for the other kind, so this asks the
 // question with the flag the generator already answered it with rather than keeping a second list of
 // which zones have buildings in them. It matters because the buildings in the NEXT block are the one
 // obstacle this file cannot see: a flight is 48 m and a chunk is 48 m, so most landings are in
 // somebody else's chunk, and generating that chunk to look would mean generating all nine of them
 // for every chunk in the world. Town blocks come in runs, so the answer in one is the answer a street
 // racer would give anyway - launch ALONG the street, which is the clear run.
 const built=!b.rural
 let made=0
 for(const s of spaced(seed,b.i,b.j,groundAt).sort((p,q)=>q.score-p.score)){
  if(made>=want)break
  if(standing.some(([x,y])=>Math.hypot(s.x-x,s.y-y)<APART))continue
  if(onTravel(b,s.x,s.y))continue
  if(inFootprint(b,s.x,s.y))continue
  // TWO WAYS A SITE IS TAKEN, and both of them are about the land:
  //   a kicker the land makes - the ground falls away in front of the lip, so the car flies out over
  //     falling ground and stays up for it. Anywhere the land offers one.
  //   a kicker somebody built - level open ground with nothing downrange for the whole flight, which
  //     is a yard, a lot, a dry lake or waste ground, and is where a ramp gets welded up out of scrap
  const land=s.fall>=.9
  if(!land&&!(open&&Math.abs(s.fall)<.55))continue
  // WHICH WAY IT IS MEANT TO BE TAKEN: the way the land falls fastest, of those whose run-up and near
  // half of the flight are clear of what is standing here - and in a built-up block, only a way that
  // runs along a street for the whole flight.
  let way=null
  for(const w of [...s.ways].sort((p,q)=>q.fall-p.fall)){
   let blocked=false
   for(let d=1;d<=OUT&&!blocked;d++)
    if(!runClear(b,s.x+w.dx*d*STEP,s.y+w.dy*d*STEP))blocked=true
   for(let d=1;d<=BACK&&!blocked;d++)
    if(!runClear(b,s.x-w.dx*d*STEP,s.y-w.dy*d*STEP))blocked=true
   if(blocked)continue
   if(built&&!alongStreet(seed,s,w))continue
   way=w;break
  }
  if(!way)continue
  // AND THE CAMERA NEEDS ROOM TOO, not just the car.
  //
  // PROBE is 2.8 m, the width a CAR needs through its run-up and the near air. The cinematic eye goes
  // a great deal wider than that - it pulls back almost half the chase distance and swings round as
  // it goes - and a corridor that is clear for the car is not clear for the shot. It did not show
  // while jumps were everywhere, because a bad site was one of many; now that they are rare and
  // spaced (above), the one site a chunk gets IS the shot, and tools/stuntcam.mjs went from passing
  // to 5.88% of the cinematic's eye placements inside a building against the chase camera's 0.43%.
  //
  // So a site also has to have CAM_ROOM of clear air either side of the first part of its flight,
  // counting only things tall enough for an eye to end up inside - a wall is not a problem, a tower
  // block is. Measured against the eye the camera actually uses, in tools/stuntcam.mjs.
  if(!cameraRoom(b,s,way))continue
  standing.push([s.x,s.y]);made++
  const o=put(b,'ramp',s.x,s.y)
  o.stunt=1;o.jx=way.dx;o.jy=way.dy
  // WHAT STANDS BESIDE IT. Across the approach and BEHIND the lip: that is where a driver coming up
  // to it sees it from, and it is also out of the way of a car taking the ramp from any of its other
  // three sides, which drive through the CENTRE and so pass a marker set back from it. (Clear of the
  // footprint world.js clears out, too, or it is simply eaten.) Four of 188 test flights hit a tyre
  // wall of this file's own when they stood 4.3 m out and 1.1 m back; at 5.4 and 2.6 none do.
  //
  // AND A MARKER NEVER BLOCKS ANYTHING - `mark()` below clears `block` on every one of them, and that
  // is the single most important line in this file. A ramp itself is not blocking (the size table
  // gives it no material), so several hundred more of them can never close a route. The tyre wall,
  // the cone and the flagpole that make one VISIBLE all are blocking by type, and that is a different
  // thing entirely: six checks in this repository forbid a blocking prop near a line something runs
  // along - tools/network.mjs a street's centre line, breakwater.mjs the coast town's roads,
  // divide.mjs the Divide spine, earth.mjs the valley bend, cloudcap.mjs the fern trail,
  // backcountry.mjs a freight route, metro.mjs the lit alley - and this file knows where ONE of those
  // seven kinds of running line is. `roadDistance` has never known about the hand-authored corridors,
  // and a second list of them here would be a second answer to a question world.js already answers.
  //
  // So the marker stops being an obstacle instead. It is furniture to look at, the way curb.js's
  // `scraps` is: it draws, it reads as a jump from a street away, and nothing routes around it. A car
  // that clips a tyre wall on its way up a ramp drives through it, which is both what an arcade stunt
  // looks like and what destruction.js already does to a cone the moment you touch one.
  const ax=-way.dy,ay=way.dx
  const mark=(type,mx,my,style)=>{const q=put(b,type,mx,my,style);q.block=false;q.mark=1;return q}
  const near=roadDistance(seed,s.x,s.y,diag)<PAVED+2.4  // on the carriageway: cones rather than tyres
  for(const side of [-1,1]){
   const mx=s.x+ax*side*5.4-way.dx*2.6,my=s.y+ay*side*5.4-way.dy*2.6
   if(!clearOf(b,mx,my,1.4,1.4,.3))continue
   if(near)mark('cone',mx,my,mix(seed^0x3c1,Math.round(mx),Math.round(my))%6)
   else mark('tires',mx,my,0)
  }
  // ...and on the ones worth crossing a district for, the one thing in the catalogue you can pick out
  // from a street away: an 8 m flagpole whose cloth moves (happenings.js). Diagonally behind the lip,
  // because a pole square across the approach is a pole a car coming from the side flies into.
  if(!near&&s.fall>=1.8){
   const fx=s.x+ax*7.4-way.dx*7.4,fy=s.y+ay*7.4-way.dy*7.4
   if(clearOf(b,fx,fy,1.2,1.2,.6)&&!wet(seed,fx,fy,groundAt(seed,fx,fy)))
    mark('flag',fx,fy,mix(seed^0x7b2,Math.round(fx),Math.round(fy))%4)
  }
 }
 return b
}
