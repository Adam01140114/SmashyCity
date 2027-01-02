import {ROAD_EDGE} from './roadwidth.js'
// Airports (PLAN-WORLD.md: "airports" off the Smashy Road list): half the city's dry-lake areas (3 x 3 chunks) are an
// airfield - a runway down the middle of it (long enough to take off in the planes parked there - APT_CLEAR below says how
// long, and why that is worked out from the width of the street beside it), a taxiway to an
// apron with the terminal and the control tower, hangars, a windsock, an access road in off the south street. Only
// the streets round its edge stay; the ones that would cross the runway are gone.
//
// world.js makes it an 'Airport' zone and asks here for its chunk's things (airportIn), what's underfoot
// (aptRoad) and which edges are streets; roads.js paints the runway (paintOver: L.runway);
// terrain.js asks aptGround() for the earthworks the whole field is cut and filled into.
import {B,mod,zone} from './world.js'
// =================================================================================================
// WHERE THE PAVEMENT STOPS, AND WHY THAT IS DERIVED RATHER THAN TYPED.
//
// The runway's two ends used to be written out as x0+10 and x0+134 - 10 m in from a 144 m area. When
// those numbers were chosen a road's half width was 6.6 m, so the perimeter street's carriageway
// reached 6.6 m in and the threshold had 3.4 m of ground in front of it. tools/flatbydecision.mjs
// still says so in as many words ("the perimeter road that runs 3.4 m beyond the threshold").
//
// ROAD_EDGE WENT TO 9.9 ON 2026-12-30 (city/roadwidth.js, Robert: "make the lanes wider") AND THESE
// TWO NUMBERS DID NOT COME WITH IT. 144 - 2 x 9.9 is 124.2 and the runway is 124: the threshold and
// the carriageway now touch, to a tenth of a metre. That is not a cosmetic overlap - it is what
// broke the runway:
//
//   `room` below caps the platform's deviation by the ground between the point and the perimeter
//   street, so that the cut face has somewhere to land. With the threshold ON the street there is
//   nothing to land in, room falls to 0.93 m, and the formation the rest of the strip is graded to
//   is dragged down to the lakebed over the runway's own last 16 m. Measured over 44 airfields on
//   seeds 413, 7 and 4242: the worst step along a runway was a median 38.2%, 19 of 44 over 40% and
//   8 of 44 over the 58% `roadworthy()` ceiling, the worst 72.5%. A car driving the length of a
//   runway left the ground at the far end.
//
// So the pavement's ends are worked out from the street that is actually there, plus the earthwork
// that has to land in front of them. Nothing else in this file moves; the field keeps its shape and
// its layout, and the strip is as long as the area can carry a LEVEL strip.
//
// THE COST, AND THE THREE CHEAPER THINGS THAT WERE MEASURED AND DO NOT WORK (all on the same 44
// fields; "collateral" is road samples that `roadworthy()` rejects on or within 6 m of the pavement):
//
//   threshold clearance      runway     worst step along a runway        collateral
//   10 m (as it shipped)      124 m     median 38.2%, max 72.5%         78 on / 8 near
//   22 m                      100 m     median  2.3%, max 16.9%         46 on /  0 near  (the painted cap)
//   25 m                       94 m     median  1.4%, max  8.2%          0 on /  0 near
//   26 m (this)                92 m     median  1.4%, max  8.0%          0 on /  0 near
//   27 m                       90 m     median  1.4%, max  6.3%          0 on /  0 near
//   30 m                       84 m     median  1.4%, max  4.7%          0 on /  0 near
//
// (The first row is the tree as it shipped, so it also carries the stale FIELD.road below; every row
//  under it has both. The two were one fault and they are fixed as one.)
//
//   * exempting the pavement from `room` altogether: the strip comes out perfect (max 7.2%) and the
//     earthwork then has nowhere to land, so the wall moves to the pavement's EDGE and onto the
//     perimeter street - 358 rejected samples on the pavement (was 78) and 583 beside it (was 8),
//     worst 152%. A runway with a cliff down its side is not a better runway.
//   * relaxing `room` smoothly near the pavement (an extra 4-8 m of deviation fading over 34-48 m):
//     the strip comes good (max 17-38%) and the same wall appears, smaller - 77-92 on the pavement,
//     50-228 beside it, worst 114-143%, and 65-175 on the perimeter streets, which had none.
//   * siting the field only where it can be built - the fix city/world.js `airfieldSite` already is,
//     and which this file's own note above asks for. Refusing every area whose pavement is inside
//     the shore mask's reach of a channel takes 676 of seed 413's 1,018 airfields and puts
//     tools/composition.mjs RED: 49.8% cities -> 47.5% against its 48% floor, and the margin over
//     countryside 12.8 -> 8.3 against a bar of 12. Refusing fields adjacent to another airfield
//     takes 1,005 of 1,018. Neither is affordable, which is the same answer world.js already
//     measured for the relief test.
//
// (The trade is 24 m of strip. A plane lifts off at 26 m/s - city/physics.js plane() - which it
//  reaches in about 38 m of ground roll from a standing start, so 100 m is still a runway with more
//  than twice the room it needs, and tools/runway.mjs measures the roll rather than believing this.)
const BATTER=2.8                      // the cut face and the embankment, 1 in this
const SHOULDER=.8                     // ...and the perimeter street's shoulder outside its carriageway
const PERIM=ROAD_EDGE+SHOULDER        // how far the perimeter street reaches in from the area's edge
const STRIP=16                        // the runway's width
const HOLD=2.5                        // metres of formation the pavement's OUTERMOST point must still hold
// ...so the pavement's centre line stops this far in from the area's edge. Three terms, and the
// middle one is the one the first version of this got wrong: the painted surface is a capsule, so it
// reaches STRIP/2 PAST the end of its own centre line (city/roads.js overAt strokes every overlay
// line with round ends), and it is the tip of that cap the wheel meets, not the threshold. Set for
// the threshold alone, at 22 m, the strip came good along its length and 46 samples of painted
// runway were left hanging on the batter 6 m past it, the worst a 69% facet. Measured over the same
// 44 fields: at 25 m and beyond, nothing on or beside the pavement is refused at all.
// Rounded to the metre, because a layout written in tenths reads as a measurement of something it is not.
// (APT_CLEAR rather than a plain CLEAR: city/icefishing.js already exports that name, and
//  tools/exports.mjs's rule is that no name may JOIN the list of two files exporting one thing -
//  import both into one module and every module dies on "Identifier has already been declared".)
export const APT_CLEAR=Math.round(PERIM+STRIP/2+BATTER*HOLD)
// the airport's area holding chunk (i, j) (zone 'Airport' is decided in world.js): its corner and its pavements
export function airport(i,j){
 const ai=Math.floor(i/3),aj=Math.floor(j/3),x0=ai*3*B,y0=aj*3*B
 const a=x0+APT_CLEAR,b=x0+3*B-APT_CLEAR,t=a+6,u=b-6     // the runway's thresholds, and the taxiway 6 m inside them
 return {x0,y0,ai,aj,
  // (world coordinates) runway, taxiway, the apron, the access road
  lines:[{pts:[[a,y0+80],[b,y0+80]],w:STRIP,runway:true},{pts:[[t,y0+62],[u,y0+62]],w:7},{pts:[[t,y0+62],[t,y0+80]],w:7},{pts:[[u,y0+62],[u,y0+80]],w:7},
   {pts:[[x0+26,y0+30],[x0+70,y0+30]],w:24,apron:true},{pts:[[x0+48,y0+42],[x0+48,y0+62]],w:7},{pts:[[x0+96,y0+3],[x0+96,y0+24],[x0+70,y0+30]],w:7,road:true}]}
  // (`road` marks the access road rather than a movement surface: it joins the public street at
  //  whatever height the street is, so it is allowed a road's gradient and not a runway's. The
  //  grading and tools/flatbydecision.mjs both read this instead of guessing from the line's length.)
}
// which of chunk (i, j)'s edges are still streets: the area's outside ones
export function aptStreets(i,j){
 const ci=mod(i,3),cj=mod(j,3),out=[]
 if(cj===0)out.push('s');if(cj===2)out.push('n');if(ci===0)out.push('w');if(ci===2)out.push('e')
 return out
}
export function aptRoad(i,j,u,v){
 const s=aptStreets(i,j)
 const E=ROAD_EDGE,F=48-E   // the apron roads are as wide as every other road (city/alignment.js)
 return v<E&&s.includes('s')||v>F&&s.includes('n')||u<E&&s.includes('w')||u>F&&s.includes('e')
}
// ---------------------------------------------------------------------------------------------------
// THE EARTHWORKS. Flat, because somebody decided it would be - which is the whole of GEOGRAPHY.md's
// "Flat is allowed when it is a decision" applied to the largest deliberately flat thing in any
// landscape.
//
// WHAT WAS WRONG. The runway was a painted stripe. `airport()` hands roads.js a 124 m line and roads.js
// paints it on whatever the height field happens to be doing there, and once the rest of the world
// gained real elevation the height field started doing a great deal. Measured over the 124 m of strip,
// seed 413: 25 of 27 airfields fell more than 2.5 m end to end, the median 14.2 m and the worst 35.6 m
// - a 29% average gradient. Seed 4242: 13 of 14, worst 41.5 m. A runway on rolling ground is a crash.
//
// WHAT AN AIRFIELD IS. It is not a flat platform dropped on the landscape; it is a piece of landscape
// that had a great deal of earth moved to make it flat, and the moving of it SHOWS. So:
//
//   formation   a PLANE, not a level sheet. Real runways are allowed a gradient (ICAO Annex 14: 1.25%
//               average along, up to 1.5% transverse), so the plane is least-squares fitted to the
//               natural ground across the whole field and then its gradients are clamped to those
//               figures. Fitting first means the earth moved is the least that will do the job; the
//               clamp is what stops the "plane" simply being the hillside again.
//   dev         formation minus natural: fill where positive, cut where negative. Soft-capped (tanh)
//               so the worst sites get most of the correction and none of them get a vertical wall.
//   the batter  the cut face or the embankment that carries the formation back down to the land, 1 in
//               BATTER, so a 1 m earthwork tapers out in 4 m and a 10 m one in 28. It scales with the
//               earthwork, which is the ONLY honest way to answer "how far does the flattening reach":
//               as far as the slope needs and not a metre further.
//   the crown   the pavement's own cross-fall, off each centreline. A graded plane IS a plane, and
//               nothing in this world is allowed to be one (tools/notflat.mjs). A runway sheds water
//               off its centreline at about 1.5% in real life, so this costs nothing and is true.
//
// LOCAL, AND MEASURED. The brief's prohibition is that one flat construction requirement must not
// propagate across a district. The flat part is the field's own pavement and the graded grass between
// the strips - nothing outside the capsules in PAD below is ever levelled. Past the pavement the
// ground is a SLOPE, not a flat, and it is back to the untouched height field within the batter.
// tools/flatbydecision.mjs measures both halves: that the strips are level, and how far from them the
// levelling reaches.
//
// NOTHING HERE IS A HARD-CODED HEIGHT - every number comes out of the ground query terrain.js hands
// in, which is how this keeps working while the height field under it is being rewritten, and it is
// handed `base` rather than calling the height field itself so it cannot recurse into its own caller
// (the arrangement rail.js and breakwater.js already use).
export const FIELD={
 grade:.0125,     // the most the formation may fall along the runway, ICAO's average limit
 cross:.015,      // ...and across it
 cap:14,          // the most earth the field will move, up or down, in metres (soft)
 batter:BATTER,   // the cut face and the embankment, 1 in this
 toe:2.2,         // the shoulder outside the pavement even where there is no earth to hold up
 crown:.075,      // the pavement's cross-fall at the centreline, metres
 fit:9,           // the plane is fitted on a fit x fit grid over the field
 // THE LAKEBED. The zone these replace is called 'Dry lake', and that is not decoration: a playa is
 // a basin, and desert airfields are built on playas BECAUSE a lakebed is already the flattest ground
 // for miles. So the field does not fight the hillside with a platform - it sits in a shallow basin,
 // and the basin is a landform rather than a construction flat. The rim is a SLOPE and it carries
 // most of the height difference; the platform inside it then has very little earth left to move.
 //
 // IT DOES REACH PAST THE AREA, and that is not a loophole - it is the arithmetic. The strip fills its
 // 144 m area bar the APT_CLEAR metres at each end, and the city's own perimeter street is inside those, so
 // there is no bowl contained in the area that has anywhere to put its rim. The bowl is 272 m across: full over the
 // field, nothing 60 m past the area's edge, drawn to zero weight AND zero slope there (a smoothstep
 // ends flat) so it cannot step into the district next door.
 //
 // What reaches past the area is a SLOPE, not a flat, and that is the distinction the brief's "one
 // flat construction requirement must never propagate across a district" is actually about. The rim
 // of a lakebed is a hillside in the country round it. tools/flatbydecision.mjs part 2 proves it:
 // 40 m patches of ground past the earthworks still wander off a plane like ordinary terrain, and it
 // goes red if they stop doing so.
 pull:.94,         // how much of the height difference the basin takes out over the field itself
 floor:72,        // the basin's middle, metres from the field's centre - the field fills its area,
                  // so the middle has to cover the whole of it or the runway's ends sit on the rim
 rim:136,         // ...and where it has faded to nothing, with zero slope (a smoothstep ends flat).
                  // That is 60 m past the area's own edge: the BOWL is the airfield's district, and
                  // its rim is a hillside in the district next door, which is what the rim of a
                  // lakebed is. Nothing out there is levelled - the rim is a slope - and
                  // tools/flatbydecision.mjs measures the ground past it to prove the flat stopped.
 // AND A LONGER RIM IS NOT THE ANSWER, WHICH IS NOW MEASURED RATHER THAN BELIEVED. The obvious cure
 // for a steep rim is region.js's own - `join(drop,run)`, a handover as long as the height it hands
 // back - and this file's fade is a fixed 64 m carrying up to FIELD.cap of drop, which is exactly the
 // shape of fault GEOGRAPHY.md lists seven earlier sites of. It was tried, as an in/out diff over
 // every road sample in and around the airfields of tools/roadgrade's boxes on seeds 413, 7 and 4242:
 //
 //                       Airport samples over 40%     the NEIGHBOURHOOD, any zone
 //     rim 136 (shipped)                      214                            402
 //     rim 182                                198                            403
 //     rim 240                                163                            412
 //
 // The airfield's own number falls and THE WORLD'S DOES NOT. A longer fade cuts the handover's own
 // gradient and exposes more of the ground it fades into, so the cliff moves into the district next
 // door rather than leaving; region.js's own note says so in as many words ("it is not a cure for a
 // steep NEIGHBOUR"). Weakening the bowl was tried too and is worse in both columns - the bowl is what
 // FLATTENS the site, and less of it is more hillside (floor 72 -> 56: 236 and 426; the shore gate
 // raised to a power: up to 737 and 936). The honest statement is that no fade length fixes a level
 // plane with a sea-level channel beside it, and the thing to change is where the field goes - which
 // is city/world.js `airfieldSite`, and what it can and cannot afford is written down there.
 bed:.055,        // the cracked playa's own roll, metres - a lakebed is not a billiard table either
 // THE BOWL YIELDS TO A LANDFORM. The rim reaches 60 m past the area, which is the arithmetic above
 // and still right - but what it reaches INTO is the district next door, and a district next door may
 // be a mountain. A playa's basin is a landform, and one landform does not excavate another: a
 // lakebed's rim ends where the hillside begins, it does not continue up it and take the hillside's
 // ground with it. Without this gate the bowl cut 11.42 m out of a benched mountain road on seed 32
 // (tools/cloudcap.mjs) - see the incident in AUDIT.md for 2026-12-31. Measured in the LANDFORM
 // standing at the point, terrain.js's `lift`, which is the same number formedAt hands the water
 // hold and is zero over nearly all of the world, so nearly all of the world is untouched by this.
 // The PAVEMENT is not gated, the same distinction `lay` draws: a runway stays level whatever is
 // beside it, and the platform simply has more of the difference left to make up.
 firm:[3,11],     // the landform height, in metres, over which the basin gives way: all of it at 3 m
                  // (ordinary country relief, which a lakebed does seat itself into), none of it at
                  // 11 m (a hillside, which it does not)
 // THE ROOM. A perimeter road runs along all four edges of the area and the player drives those, so
 // the earthworks are not allowed to put a step in one. The deviation at any point is capped by the
 // room between that point and the nearest perimeter road, at the same batter - so the cut face
 // always has somewhere to land. This is a hard geometric guarantee rather than a tuned number, and
 // tools/flatbydecision.mjs measures the result on the roads themselves.
 road:PERIM,      // the perimeter road's half width plus its shoulder - READ OFF city/roadwidth.js, because
                  // this was typed as 7.4 when a road's half width was 6.6 and stayed 7.4 when it became 9.9.
                  // A guarantee about where a cut face may land, measured against a street 2.5 m narrower
                  // than the street that is there, is not a guarantee.
 hold:HOLD,       // ...and the deviation the pavement's ends must still be able to hold, which with `road`
                  // and `batter` is what fixes APT_CLEAR above. These three are one statement, not three.
}
const BEDW=[37,41,23]   // the playa's wavelengths, metres
const sstep=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
const soft=(d,L)=>L*Math.tanh(d/L)
// The graded footprint, as capsules (a segment and a half-width) in area-local metres. Taken from the
// same lines airport() hands roads.js, widened to the shoulder the pavement is built on, plus the pads
// the buildings and the fuel farm stand on. Derived rather than written out, so a change to the
// layout moves the earthworks with it instead of leaving them behind.
function padsOf(A){
 const out=[]
 for(const L of A.lines)for(let k=1;k<L.pts.length;k++)
  out.push([L.pts[k-1][0],L.pts[k-1][1],L.pts[k][0],L.pts[k][1],L.w/2+(L.runway?6:4)])
 // the terminal forecourt, the hangar standings, the fuel bund - airportIn puts these here
 out.push([A.x0+36,A.y0+12.5,A.x0+60,A.y0+12.5,12])
 out.push([A.x0+112,A.y0+16,A.x0+112,A.y0+34,12])
 out.push([A.x0+126,A.y0+20,A.x0+126,A.y0+34,6])
 return out
}
// how far outside the graded footprint a point is (0 on it), and how far from the nearest centreline
function padAt(pads,x,y){
 let d=1/0,c=1/0
 for(const [ax,ay,bx,by,r] of pads){
  const ux=bx-ax,uy=by-ay,L2=ux*ux+uy*uy
  const t=L2?Math.min(1,Math.max(0,((x-ax)*ux+(y-ay)*uy)/L2)):0
  const e=Math.hypot(x-ax-t*ux,y-ay-t*uy)
  if(e-r<d)d=e-r
  if(e<c)c=e
 }
 return [Math.max(0,d),c]
}
// Which airfield, if any, reaches this chunk. An area is an airfield when its middle chunk is one -
// world.js decides that per 3 x 3 area, so the middle chunk is the area's own answer even where the
// bay's column has taken one of the outer chunks back. (world.js no longer sites one of those.)
const fields=new Map
function fieldOf(seed,ai,aj){
 const k=seed+':'+ai+','+aj
 let v=fields.get(k)
 if(v!==undefined)return v
 // ALL NINE CHUNKS, and the reason cost a measurement. An area's middle chunk being an airfield is
 // not the same as the area BEING one: the hand-authored districts round the origin (city/hills.js and
 // the rest) take whole columns of chunks back, and 8 of seed 413's 19 airfields have at least one
 // chunk that belongs to somebody else. world.js does not call airportIn() for those chunks, so there
 // is no pavement on them - and city/terrain.js height() returns through the foreign district's own
 // relief function long before it gets here, so grading the rest of the area put a 3.7 m STEP down
 // the chunk boundary at x = -624 on seed 413, measured on the perimeter road as a 160% gradient.
 //
 // An airfield needs its whole site. Where it has not got one it is already a part-built airfield -
 // the runway paint stops at the district boundary too - and it is left on natural ground rather than
 // graded into a seam.
 //
 // AND NOW NOTHING IS EVER SITED WITHOUT ONE, which is the half of this that was outside this file.
 // city/world.js `airfieldSite` asks the same nine chunks BEFORE it names an airfield, so this test
 // can no longer come out false in a world that has already been built: an aerodrome painted up a
 // hillside with no formation under it ran at 13 to 43 times the road-cliff rate of the same ground
 // with no airfield on it, and carried three quarters of every over-ceiling Airport road sample in
 // the game. The test stays here because it is this file's own guarantee - an earthwork that stops
 // at a boundary is a step whoever sited it - and tools/flatbydecision.mjs now asserts it never fires.
 let all=true
 for(let a=0;a<3&&all;a++)for(let b=0;b<3;b++)if(zone(seed,ai*3+a,aj*3+b)!=='Airport'){all=false;break}
 v=all?airport(ai*3,aj*3):null
 if(v){
  v.pads=padsOf(v);v.cx=v.x0+72;v.cy=v.y0+72
  // the pavement's bounding box, radii included, so a point far outside it can skip padAt() entirely.
  // height() asks for this 169 times per chunk plus once per physics query, and padAt walks ten
  // capsules: worth one rectangle test.
  let x0=1/0,y0=1/0,x1=-1/0,y1=-1/0
  for(const [ax,ay,bx,by,r] of v.pads){
   x0=Math.min(x0,ax-r,bx-r);x1=Math.max(x1,ax+r,bx+r)
   y0=Math.min(y0,ay-r,by-r);y1=Math.max(y1,ay+r,by+r)
  }
  v.bb=[x0,y0,x1,y1]
 }
 if(fields.size>20000)fields.clear()
 fields.set(k,v)
 return v
}
// THE BASIN REACHES PAST THE AREA, so a point has to be able to see the airfield next door or the
// bowl would be cut off flat at the boundary and a cut-off bowl is a step. The eight areas round this
// one are enough: the rim never reaches further than one of them. Nearest centre wins, measured the
// square way the areas are laid out - the tie line between two ADJACENT airfields is the only place
// this is arbitrary, and there both bowls are pulling toward much the same level anyway.
// A STRING KEY ON THE HOT PATH COSTS EVERYBODY. This is asked 169 times per chunk plus once per
// physics query, EVERYWHERE in the world - not only near an airfield - so the lookup that says "no
// airfield here" has to be nearly free. Measured, 200k ground() calls in ordinary city 1,000 m from
// any airfield: `seed+':'+ai+','+aj` into one Map cost 28% on top of the whole height field, all of
// it building and hashing a string. A per-seed Map on a packed integer key, plus a one-entry memo
// for the area asked about last (consecutive samples are almost always in the same chunk), takes it
// to the noise. The pack is exact rather than a hash: a hash collision here would hand a chunk some
// other airfield's earthworks.
const byseed=new Map
let lastSeed=NaN,lastAi=NaN,lastAj=NaN,lastVal=null
export function aptField(seed,ci,cj){
 const ai=Math.floor(ci/3),aj=Math.floor(cj/3)
 if(seed===lastSeed&&ai===lastAi&&aj===lastAj)return lastVal
 let m=byseed.get(seed)
 if(!m){if(byseed.size>8)byseed.clear();byseed.set(seed,m=new Map)}
 const k=(ai+524288)*1048576+(aj+524288)
 let v=m.get(k)
 if(v===undefined){
  v=[]
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const F=fieldOf(seed,ai+a,aj+b);if(F)v.push(F)}
  if(!v.length)v=null
  if(m.size>20000)m.clear()
  m.set(k,v)
 }
 lastSeed=seed;lastAi=ai;lastAj=aj;lastVal=v
 return v
}
const planes=new Map
function planeOf(seed,A,base){
 const k=seed+':'+A.ai+','+A.aj
 let p=planes.get(k)
 if(p)return p
 const n=FIELD.fit,cx=A.x0+72,cy=A.y0+72
 let sw=0,sx=0,sy=0,sz=0,sxx=0,sxy=0,syy=0,sxz=0,syz=0
 for(let a=0;a<=n;a++)for(let b=0;b<=n;b++){
  const x=A.x0+4+b*136/n,y=A.y0+4+a*136/n
  const [d]=padAt(A.pads,x,y)
  const wgt=1-sstep(0,10,d)                   // the fit is of the PAVEMENT, not of the whole area
  if(wgt<=0)continue
  const u=x-cx,v=y-cy,z=base(seed,x,y)
  sw+=wgt;sx+=wgt*u;sy+=wgt*v;sz+=wgt*z
  sxx+=wgt*u*u;sxy+=wgt*u*v;syy+=wgt*v*v;sxz+=wgt*u*z;syz+=wgt*v*z
 }
 let gx=0,gy=0,z0=sw?sz/sw:0
 if(sw>3){
  // the normal equations about the weighted mean, so the constant and the gradients separate
  const mx=sx/sw,my=sy/sw
  const axx=sxx-sw*mx*mx,axy=sxy-sw*mx*my,ayy=syy-sw*my*my
  const bx=sxz-sw*mx*(sz/sw),by=syz-sw*my*(sz/sw)
  const det=axx*ayy-axy*axy
  if(Math.abs(det)>1e-6){gx=(bx*ayy-by*axy)/det;gy=(by*axx-bx*axy)/det}
  // AN AIRFIELD'S GRADIENTS, not the hillside's. The runway runs along x, so x gets the longitudinal
  // limit and y the transverse one.
  gx=Math.max(-FIELD.grade,Math.min(FIELD.grade,gx))
  gy=Math.max(-FIELD.cross,Math.min(FIELD.cross,gy))
  // ...and with the gradients clamped the old constant no longer balances the earth moved, so take
  // the mean of what the clamped plane leaves behind. Cut and fill come out even.
  let s=0,c=0
  for(let a=0;a<=n;a++)for(let b=0;b<=n;b++){
   const x=A.x0+4+b*136/n,y=A.y0+4+a*136/n
   const [d]=padAt(A.pads,x,y)
   const wgt=1-sstep(0,10,d)
   if(wgt<=0)continue
   s+=wgt*(base(seed,x,y)-gx*(x-cx)-gy*(y-cy));c+=wgt
  }
  z0=s/c
 }
 p={cx,cy,z0,gx,gy}
 if(planes.size>400)planes.clear()
 planes.set(k,p)
 return p
}
// Is (x, y) on an airfield's graded pavement, and if not how far outside it - or null where there is
// no airfield in reach. Exported so city/flats.js can answer "is this flat on purpose" without a
// second idea of where the pavement is.
export function aptPad(seed,x,y){
 const list=aptField(seed,Math.floor(x/B),Math.floor(y/B))
 if(!list)return null
 let best=null
 for(const F of list){
  const [d]=padAt(F.pads,x,y)
  if(best==null||d<best)best=d
 }
 return best
}
// =================================================================================================
// IS THIS POINT AN AIRFIELD MOVEMENT SURFACE? - the one place that answers it, for the checks.
//
// `World.surface()` calls the runway, the taxiway and the apron 'road', because city/roads.js
// overAt() returns `L.surface||'road'` for every overlay line and these carry no surface of their
// own. THAT IS RIGHT AND IT MUST STAY RIGHT: 'road' is what city/physics.js move() reads for full
// grip, and a runway a car slides off is worse than a runway it cannot reach. The pavement is not
// reclassified in the WORLD; what changes is what the street checks count.
//
// Robert: "an airfield surface is not a street... pavement should be judged as pavement". So the
// checks that ask whether ORDINARY ROAD is drivable take their population from here - the street
// budget in tools/geography.mjs and the cliff bar in tools/roadgrade.mjs were written for a
// carriageway laid along a 48 m lattice through a landscape, and a runway is none of those things.
// In exchange the pavement is held to a STRICTER standard of its own, by tools/runway.mjs: every
// sample of it drivable by terrain.js roadworthy(), and the whole length of the strip driven with
// the game's own physics. An exclusion that hands the ground to nobody is a hole; this one names
// its new owner.
//
// THE ACCESS ROAD IS NOT IN IT. city/airport.js has always marked that line `road:true` - "it joins
// the public street at whatever height the street is, so it is allowed a road's gradient and not a
// runway's" - and tools/flatbydecision.mjs already honours it. It is a street, it is measured as
// one, and so are all four perimeter streets, which `overAt` never claims in the first place.
//
// WIDTH, NOT FOOTPRINT. This is the PAINTED surface - inside `L.w/2`, the same capsule overAt
// strokes - and not the graded pad `aptPad` answers for, which is 4 to 6 m wider and is grass. The
// grass beside a runway is ground, it is held to roadworthy() like all other ground, and the only
// reason it is not in this population is that the world never calls it road.
const seg2=(px,py,a,b)=>{
 const ux=b[0]-a[0],uy=b[1]-a[1],L2=ux*ux+uy*uy
 const t=L2?Math.min(1,Math.max(0,((px-a[0])*ux+(py-a[1])*uy)/L2)):0
 return Math.hypot(px-a[0]-t*ux,py-a[1]-t*uy)
}
export function aptPave(seed,x,y){
 const list=aptField(seed,Math.floor(x/B),Math.floor(y/B))
 if(!list)return false
 for(const F of list)for(const L of F.lines){
  if(L.road)continue
  for(let k=1;k<L.pts.length;k++)if(seg2(x,y,L.pts[k-1],L.pts[k])<=L.w/2)return true
 }
 return false
}
// THE GROUND, with the airfield cut into it. `h` is what the terrain would otherwise have returned and
// `base` is its own natural height, handed in so nothing here recurses into the field it is called
// from. Every term is a smoothstep or a tanh and none of them is a branch on position: game.js
// launches a car when the ground's rate of climb drops by more than a metre a second in a frame, so a
// boolean anywhere in here is a step in the ground and a step is a ramp.
// HOW MUCH OF THE LAST aptGround() WAS THE BASIN RATHER THAN THE PLATFORM. The bowl is a LANDFORM -
// city/flats.js says so in as many words, "a playa is a basin, and a basin is a LANDFORM, not a
// construction flat" - and the platform's cut and fill is an earthwork. city/hydrology.js's
// still-water hold has to be able to tell them apart, the same way GEOGRAPHY.md says it has to tell a
// mountain from an embankment, and it could not: handed the bowl as if it were fill, it read an
// airfield holding the land 3.9 m up to a lakeshore as made-up ground on a beach and took the lot off
// over the six metres its own 0.6 m height window spans - a 71% drop between two road samples 2 m
// apart at 1152,574 on seed 413 (tools/geography.mjs). One slot, the same hand-over terrain.js's
// formedAt uses and for the same reason: this is the only place that has the number.
let bSeed=NaN,bX=NaN,bY=NaN,bV=0
const basin=(seed,x,y,v)=>{bSeed=seed;bX=x;bY=y;bV=v}
// (0 where no airfield reaches, which is nearly all of the world - there the hold's reference is
//  exactly the natural ground it has always been handed.)
export const aptBasinAt=(seed,x,y)=>(seed===bSeed&&x===bX&&y===bY)?bV:0
// `lay` is city/terrain.js's shore mask at this point, 0 at the water's edge and 1 clear of it. THE
// BASIN IS A LANDFORM AND A LANDFORM COMES DOWN TO THE WATER: under() multiplies everything it builds -
// the macro landform included - by that mask, and this is applied after it, so without the gate the bowl
// held the land at the field's own level right up to a lakeshore. The PAVEMENT is not gated, and that is
// the distinction: a runway has to be level (city/flats.js, 'airfield-pavement'), so the platform below
// simply has more of the difference left to make up - capped, as it always was, by `room`.
export function aptGround(seed,x,y,h,base,lay=1,lift=0){
 const list=aptField(seed,Math.floor(x/B),Math.floor(y/B))
 if(!list){basin(seed,x,y,0);return h}
 // the landform gate (FIELD.firm): 1 on ground with nothing on it, 0 where geography stands. A cut
 // and a fill are both excavation, so it is the SIZE of the landform that counts, not its sign.
 const firm=lay*(1-sstep(FIELD.firm[0],FIELD.firm[1],Math.abs(lift)))
 // 1. THE BASIN, and every field whose bowl reaches here contributes to it. Two adjacent airfields
 //    used to be resolved by taking the nearer one, and that put a seam down the line where they
 //    changed over: 176% gradients on the perimeter roads, measured. A seam is not a cosmetic fault -
 //    game.js launches a car when the ground's rate of climb drops by a metre a second in a frame, so
 //    a change of SLOPE is as bad as a step. So the bowls are unioned the way rail.js unions its
 //    reaches, 1-(1-a)(1-b), which has no kink anywhere, and the level they pull toward is their
 //    weighted average.
 //
 //    The radius is a rounded square, |u|^8+|v|^8, and not max(|u|,|v|): the square metric creases
 //    along the area's diagonals and the crease is the same slope discontinuity. The eighth power is
 //    smooth everywhere, fits the square area it is shaped to, and costs two pow calls.
 let keep=1,tz=0,tw=0,near=null,nd=1/0,nc=0
 const far=FIELD.toe+FIELD.batter*FIELD.cap
 for(const F of list){
  const u=x-F.cx,v=y-F.cy
  const q=(Math.abs(u)**8+Math.abs(v)**8)**.125
  if(q>=FIELD.rim)continue
  const P=planeOf(seed,F,base)
  const bw=FIELD.pull*(1-sstep(FIELD.floor,FIELD.rim,q))*firm
  keep*=1-bw;tz+=bw*(P.z0+P.gx*u+P.gy*v);tw+=bw
  // the batter never reaches further than this past the pavement, so outside the box by that much
  // the field has no say in the surface and only its bowl matters
  if(x>F.bb[0]-far&&x<F.bb[2]+far&&y>F.bb[1]-far&&y<F.bb[3]+far){
   const [d,c]=padAt(F.pads,x,y)
   if(d<nd){nd=d;nc=c;near=F}
  }else if(!near){near=F}
 }
 if(!near){basin(seed,x,y,0);return h}
 const W=1-keep
 // the playa's own surface: long, low, and never on the pavement, because the pavement is written
 // over the top of it below. A lakebed cracks and settles; it is not a plane either.
 const ph=(seed&255)*.0245
 const roll=FIELD.bed*(Math.sin(x/BEDW[0]+ph)*Math.cos(y/BEDW[1]-ph)+.6*Math.sin((x+y)/BEDW[2]-ph))
 const lake=tw>1e-9?h+(tz/tw-h)*W+roll*W:h
 basin(seed,x,y,lake-h)   // the landform, handed over before the platform goes on it (see above)
 // 2. THE PLATFORM: what is left of the difference between the formation and the lakebed, after the
 //    basin has taken nearly all of it. Soft-capped so no site gets a vertical wall, and capped again
 //    by the room there is before the perimeter road - the cut face has to land somewhere and it may
 //    not land on a street the city drives on.
 const P=planeOf(seed,near,base)
 const u=x-near.cx,v=y-near.cy
 const plane=P.z0+P.gx*u+P.gy*v
 const room=Math.max(0,72-(Math.abs(u)**8+Math.abs(v)**8)**.125-FIELD.road)/FIELD.batter
 // soft(d,L) is L*tanh(d/L), and at L=0 AND d=0 that is 0*tanh(NaN) = NaN - a NaN in the height
 // field is a hole in the world, not a wrong height. room reaches zero on every airfield (it is zero
 // everywhere within 7.4 m of a perimeter road), so this is one unlucky floating-point equality away
 // rather than hypothetical.
 const L=Math.min(FIELD.cap,room)
 const dev=L>0?soft(plane-lake,L):0
 const f=1-sstep(0,FIELD.toe+FIELD.batter*Math.abs(dev),nd)
 if(!f)return lake
 // 3. THE CROWN. A graded plane is still a plane and nothing here is allowed to be one, so the
 //    pavement sheds off its own centreline at about 1.5%, exactly as a road does.
 return lake+(dev+FIELD.crown*(1-Math.min(1,nc/8)**2))*f
}
// the chunk's part of it: its pavements (an overlay - roads.js), the buildings, the planes
export function airportIn(i,j,b,add){
 const A=airport(i,j),x=i*B,y=j*B
 b.apt={edges:aptStreets(i,j)}
 b.over={lines:A.lines.map(L=>({...L,pts:L.pts.map(([px,py])=>[px-x,py-y])})),rb:[],sig:'|apt'+mod(i,3)+mod(j,3)}
 b.key=(b.key||b.zone)+b.over.sig
 const at=(px,py)=>px>=x&&px<x+B&&py>=y&&py<y+B
 const put=(type,px,py,extra={})=>{if(!at(px,py))return null;const o=add(type,px-x,py-y,extra.style??0);Object.assign(o,extra);return o}
 // the terminal and its car park, the control tower, the hangars
 put('terminal',A.x0+48,A.y0+12.5,{dir:0});put('atctower',A.x0+82,A.y0+40)
 put('hangar',A.x0+112,A.y0+34);put('hangar',A.x0+112,A.y0+16)
 // (both windsocks stand off the END OF THE STRIP, wherever APT_CLEAR has put it - at x0+136 the far one
 //  was already standing in the perimeter carriageway.)
 put('windsock',A.lines[0].pts[1][0]+2,A.y0+92)
 // planes on the apron (take one: the runway's right there), a fuel truck
 for(const [px,py,dir] of [[A.x0+34,A.y0+31,Math.PI/2],[A.x0+58,A.y0+31,Math.PI/2]])if(at(px,py)){const o=add('vehicle',px-x,py-y);Object.assign(o,{model:'plane',dir})}
 if(at(A.x0+46,A.y0+34)){const o=add('vehicle',A.x0+46-x,A.y0+34-y);Object.assign(o,{model:'van',dir:0})}
 // runway edge lights, spaced along the strip THE LINE SAYS IS THERE. Written out as
 // `A.x0+10+k*124/12` they were 166 lamps standing on the perimeter street the moment APT_CLEAR moved.
 {const [[lx],[rx]]=A.lines[0].pts
  for(let k=0;k<=12;k++)for(const s of [-1,1])put('rlight',lx+k*(rx-lx)/12,A.y0+80+s*8.6)}
 // grass on the rest, a few cones by the apron
 for(let k=0;k<3;k++)put('cone',A.x0+74+k*1.6,A.y0+20)

 // THE APRON HAD NOTHING ON IT.
 //
 // Ranking every zone by items per chunk put the airport third from the bottom: 57 chunks - one of
 // the largest driveable areas in the game - averaging 4.2 items, and 166 of those were runway edge
 // lights. A terminal, a tower, two hangars, a windsock and two planes, spread over 140 by 100
 // metres, is a field with a shed in it.
 //
 // Everything below is a type that already exists, placed where it would really stand. No new
 // models: an airport is not short of IDEAS, it was short of things put on the ground.
 //
 // Nothing goes near the runway. The strip runs along A.y0+80 with its lights at +-8.6, so the
 // whole band from y0+66 to y0+94 is left clear, and so are the chunk-edge roads that aptRoad()
 // owns - a container parked across either would be a wall you hit at speed.
 // FUEL TANKS, AND THE NAME THAT WAS ALREADY TAKEN.
 //
 // These three were placed as type 'tank'. 'tank' is the MILITARY tank - physics.js lists it in
 // PROP_VEHICLES, so game.js parkTick() deletes the scenery and parks a drivable tank where it
 // stood. The airport therefore had three army tanks on its apron and no fuel installation at all,
 // and nothing said so: tools/typenames.mjs guards the MODEL chain, and only one model function
 // claims 'tank', so the clash was invisible to it. Two unrelated things sharing a name is the fault
 // AGENTS.md warns about; PROP_VEHICLES is simply a second place a name can be claimed.
 //
 // So the fuel farm has its own name. The items are pushed straight onto the block rather than going
 // through add(), because add() reads world.js's `sizes` table and a bulk tank is nothing like the
 // sizes any existing type carries (city/garage.js builds its decks the same way).
 //
 // Laid out as a real fuel farm is: a row of vertical bulk tanks on one bund, hard against the
 // hangars' end of the field and 46 to 60 m clear of the runway centreline, where the bowsers that
 // serve the apron can reach them without crossing the strip.
 let nt=0
 for(const v of [20,27,34]){
  const px=A.x0+126,py=A.y0+v
  if(!at(px,py))continue
  b.items.push({id:(i+','+j)+'/fuel'+(nt++),owner:i+','+j,type:'fueltank',x:px,y:py,
   w:4.6,l:4.6,h:7.2,mat:'metal',block:true,style:nt})
 }
 // Drums by the hangar doors, where the ground crew would leave them.
 for(let k=0;k<6;k++)put('barrel',A.x0+104+(k%3)*1.5,A.y0+(k<3?28:22)+Math.floor(k/3)*1.4)
 // Freight waiting to be loaded: containers along the back of the apron, squared up in a row
 // because that is how they are stacked, not scattered like litter.
 for(let k=0;k<5;k++)put('container',A.x0+20+k*9,A.y0+46,{dir:0})
 // Apron floodlights down the terminal frontage, and the beacon by the tower.
 for(let k=0;k<4;k++)put('lamp',A.x0+26+k*16,A.y0+6)
 // An airfield beacon by the tower would belong here and there is no 'beacon' to put: the name is
 // claimed by TWO model functions, landmark() and the main body of prop(), and landmark() returns
 // first - so whichever you meant, you get its lighthouse. tools/typenames.mjs caught this the
 // moment something was placed under that name, which is what it is for. Left out rather than
 // drawn wrong; fixing the duplicate name is its own job, not a line in the airport.
 // A second windsock at the far end - a pilot needs one visible from either approach, and it tells
 // a driver which way the wind is blowing too.
 put('windsock',A.lines[0].pts[0][0]-2,A.y0+92)
 // The perimeter: a fence along the field's outer edge, well clear of the runway and the roads.
 for(let k=0;k<9;k++)put('fence',A.x0+12+k*15,A.y0+104,{dir:0})
 // Ground vehicles that belong to an airfield: a baggage tug and a second bowser, parked nose-in
 // to the terminal rather than abandoned mid-apron.
 for(const [u,v,model] of [[38,36,'van'],[54,36,'pickup']])if(at(A.x0+u,A.y0+v)){
  const o=add('vehicle',A.x0+u-x,A.y0+v-y);Object.assign(o,{model,dir:0})
 }
}
