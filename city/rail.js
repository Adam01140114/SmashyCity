// The Rail line
// ---------------------------------------------------------------------------------------------------
// Every ninth column of the military country is called 'Rail line', and the ground has always known it:
// `surface` returns gravel across u 16..32, a sixteen-metre ballast bed running the whole length of the
// column. Nothing was ever laid on it. 114 chunks named after a railway, holding nothing but the same
// farm fence and marker posts as the fields either side - and world.js's own comment promises "a rail
// line with a passing freight train".
//
// This lays the track: sleepers and two rails down the middle of the ballast, following the fall of the
// ground under them. One item a chunk rather than one a sleeper, because a 48 m run is one continuous
// thing to look at and twenty separate items a chunk would be twenty times the bookkeeping for nothing.
// It does not block: you drive over a railway at a crossing, and a track you cannot cross would cut the
// world in half down every ninth column.
// B comes from world.js, which imports this module back - the same cycle verge.js already lives in, and
// safe for the same reason: B is only ever read inside a function, long after both modules have loaded.
import {B,zone} from './world.js'
import {mix,LEAN} from './region.js'
// (city/roadwidth.js imports nothing, so it is loaded before anything that asks for it and may be
//  read here at the top - which is the whole reason that file exists. See its own note.)
import {ROAD_EDGE} from './roadwidth.js'

export const BED=[16,32]        // the gravel band, as surface() draws it
export const CENTRE=24          // the middle of the bed, which is the middle of the chunk
export const GAUGE=1.52         // between the two rails
export const TIES=21            // sleepers in a 48 m chunk, one every 2.4 m
export const SPANS=10           // how many pieces each rail is cut into to follow the ground
export const RAILTOP=.2         // the height of the rail head over the ballast

// ---------------------------------------------------------------------------------------------------
// THE CORRIDOR: the earthworks the line is carried on.
//
// Robert's complaint about the reference shot was that the railway "lacks meaningful geographical
// integration" - it lay on the land like a decal, because it did. `fallAlong` sampled the ground and
// the track followed it, which is the one thing a railway never does. A road is laid ON the country; a
// railway RESHAPES it. It cuts through the high ground and fills across the low, and the thing that
// forces all of that is the ruling gradient: a loaded freight cannot pull much over one in fifty, so
// the vertical alignment is decided first and the earth is moved to meet it.
//
// So the line gets its own longitudinal profile, and the ground is cut and filled to it:
//
//   natural(y)     the land along the centre line, as the terrain would have it with no railway
//   formation(y)   natural, surveyed through a 140 m window - a low-pass filter is exactly what a
//                  surveyor's ruling gradient IS - plus FORM, so the formation stands proud of the
//                  land even where the land is level. A railway is always built up on something.
//   dev(y)         formation - natural: fill where positive (an embankment), cut where negative
//
// Nothing here is a hard-coded height. Every number comes out of the ground query the terrain hands
// in, which is why this keeps working while the height field underneath it is being rewritten.
//
// GENTLER THAN ANY ROAD, which is the whole point and the thing to measure. Smoothing a sinusoid of
// wavelength L with a Gaussian of sigma s multiplies it by exp(-2*PI^2*s^2/L^2): military country
// rolls over a 600 m wave, so a 140 m window keeps 29% of it and divides the gradient by three and a
// half. Measured on seed 413: the four corridors come out at 1.0-2.4% worst case where the roads
// crossing them run to 7-14%.
//
// WHY THE CAP. The cut and the fill cannot grow without limit, because a road crosses this line every
// 48 m and every one of those crossings has to stay drivable. A real railway answers that with a
// bridge or an underpass; this one has neither yet (see the report), so the deviation is soft-capped
// and the crossing road is carried up onto the formation on a ramp of its own fill - which is what you
// see at a level crossing on an embankment anyway: a ridge of road fill running up to the track at
// right angles to the line.
// EXPORTED so the checks can derive their own window from the corridor's real geometry rather than
// typing a distance into themselves: tools/rail.mjs reads halfBed+ramp to say whether a launch happened
// on the hump the corridor built or out on the crossing road, where nothing in here reaches.
export const CORR={
 sigma:140,       // the window the ruling gradient is surveyed over
 step:8,          // how finely the profile is sampled before smoothing
 cap:2.2,         // the most earth the line will move, up or down, in metres (soft)
 halfBed:5.6,     // the formation is 11.2 m across the top - a double-track bed, not the whole 16 m
                  // gravel band: the outer 2.4 m each side is ballast spilling down the batter, which
                  // is what a ballast shoulder IS
 form:.55,        // the formation stands this proud of level ground: there is no 'at grade' railway
 batter:2.8,      // the fill side, 1 in this - loose stone will not stand steeper than about this
 batterCut:1.5,   // the cut side is steeper, as a real cutting is: you are digging, not tipping
 toe:1.5,         // the shoulder outside the ballast even where there is nothing to hold up
 ramp:32,         // a crossing road climbs onto the formation over this many metres
 // THE CROSSING'S RAMP OF FILL, AND BOTH OF ITS NUMBERS USED TO BE WRITTEN IN METRES.
 //
 // A road crosses the line on the level, so the ground beside the road is filled up to the formation
 // to let it climb on - CORR.ramp out to the side, faded out ALONG the line by `near` in railGround.
 // `roadHalf` was 7 and `roadOut` 13: the carriageway's half width plus 0.4 of shoulder, and six
 // metres to fade in. Both were right on the day they were written and neither was ever true of
 // anything but a 6.6 m half-width carriageway.
 //
 //  1. ROBERT WIDENED THE LANES (city/roadwidth.js, Dec 30: 6.6 -> 9.9). A literal 7 is now INSIDE
 //     the carriageway, so the fade - the steepest part of the whole earthwork - was happening on the
 //     road surface itself rather than off the edge of it. Derived from ROAD_EDGE it follows the road
 //     the next time somebody moves it, which is the rule city/roadwidth.js's own note is about and
 //     the one tools/groundpaint.mjs was red over the same week.
 //  2. SIX METRES IS A FIXED-LENGTH HANDOVER, which GEOGRAPHY.md lists seven earlier sites of. The
 //     fade carries however much fill the crossing needed - measured, up to 5.3 m - and a smoothstep's
 //     steepest point is 1.5x its average, so 1.2 m over 6 m is a 30% wall across the carriageway on
 //     top of whatever the land is doing. It is the step tools/geography.mjs reports at 1296,2074 on
 //     seed 4242 (the railway's western shoulder closing from -1.20 m to nothing over six metres).
 //
 // So the run follows the drop, off the SAME quantity the batter is already sized from - the larger
 // of the earth moved on the centre line and the drop to the country beside it - at region.js's own
 // LEAN, the gradient a handover in this world is allowed to reach. Measured over every level
 // crossing in the world (446 Rail line chunks, seeds 413/7/4242, 107,040 road samples): road samples
 // steeper than 40% went 1,394 -> 618 and p99 went 45.5% -> 32.3%.
 roadHalf:ROAD_EDGE+.4,   // the ramp of fill is the carriageway and a shoulder - DERIVED, not 7
 roadRun:6,       // ...fading to nothing over at least this far along the line (what it always was)
 // ...and never over more than this share of a chunk. A crossing sits on every chunk edge, so two of
 // them are B apart; a run that reached half of B would meet its neighbour and the line would stop
 // being a line with crossings on it and become one continuously widened embankment. Three eighths
 // leaves a quarter of every span as plain formation. It costs nothing measurable - the sweep above
 // reads 618 over at this cap, 618 at 30 m and 622 with no cap at all - so what it buys is the shape.
 roadCapOfB:3/8,
 taper:72,        // the line comes out of the land over this at each end of a run
 crown:.075,      // the ballast's own cross-fall, so the bed is not a plane either
 ditch:.34,       // the cess drain at the toe
 sideAt:15,       // where the country beside the line is FIRST read, to size the batter...
 toeIter:3,       // ...and how many times that read is moved out to where the batter really lands
 round:3,         // the crest and the toe of a bank are rounded over this: a bank meets the ground on
                  // a curve, and the rounding only ever makes the face gentler than CORR.batter
 ditchW:2.1,
 // THE FILL-SIDE RETAINING WALL, and the two numbers it needs.
 //
 // `batterOf`'s own note already named this situation: "where the land falls faster than 1 in
 // CORR.batter, no bank at that slope ever reaches it, which is a retaining-wall or a viaduct
 // question". Measured, it is not a curiosity - 55 of the 1,054 fill faces tools/railbatter.mjs finds
 // standing proud of the ground have no room for the declared batter inside the corridor, and the
 // worst of them needs 1 in 2.40 for a 12.7 m drop. What the code did there was simply tip the whole
 // face steeper, so the declared "loose stone will not stand steeper than about this" quietly became
 // 1 in 2.40 at exactly the places where it matters most.
 //
 // A wall is the answer Robert chose. It holds the fill the batter cannot shed, and the face below it
 // then stands at the slope the constant declares instead of the slope the room forces.
 //
 // THE RUN THE FACE REALLY HAS IS NOT CORR.ramp AND IS NOT bat - CORR.toe. It is
 // CORR.ramp - 2*CORR.round: `out` is hinged in CORR.round from the crest and dip() only reaches zero
 // CORR.round past where the straight part would have met the ground, so the rounding is taken off
 // both ends. That is the very run the face's own landing floor below divides by, and sizing the wall
 // from anything else leaves the floor tipping the face steeper than the batter again - which is how
 // the first version of this measured 377 wall sites where there are 66, 311 of them floating-point
 // noise on faces whose batter reaches exactly.
 wallFace:.12,    // the wall's own face, 1 in this: masonry stands near-vertical, with a little batter
 course:.6,       // and it is built in courses about this deep, which is what railModel draws
 wallMin:.3,      // and the drop over which a wall fades in as a side becomes a bank at all. The
                  // height itself needs no minimum: it is the fill the batter cannot shed, which
                  // passes smoothly through zero on its own, and railModel draws whatever it comes to
                  // - a ten-centimetre one is a concrete edging, which is what a wall that size IS.
                  // A FLOOR UNDER IT WAS TRIED AND IS WRONG: held off until 0.3 m, the wall delivers
                  // none of the first 0.6 m of fill and the face's landing floor takes it up instead,
                  // which read 39.07% against 35.71% declared at seed 413 -1244.9,-1364. A threshold
                  // on the thing that makes the face honest is a threshold on the face.
                  // This gate is different: `ed` need not be zero where a side stops being a bank, so
                  // without a ramp in `d` a wall would step as the cut side took over.
 reach:3,         // chunks either side of the line that its earthworks can touch
 maxRun:64,       // how far a run of Rail line chunks is followed before giving up
}
const sstep=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
// A soft cap, so that the gradient it reintroduces arrives gradually rather than as a kink in the
// profile. tanh is monotone, smooth everywhere and never reaches its limit.
const soft=(d,L)=>L*Math.tanh(d/L)
// A bump that is flat-topped at the middle and meets zero with zero slope at the edges. Used for the
// cess drain and for the crossing road's ramp, both of which must not step the ground anywhere.
const bump=(d,w)=>d>=w?0:.5*(1+Math.cos(Math.PI*d/w))
// A SOFT HINGE: max(0, v) with its corner rounded over k, which is what turns the crest and the toe of a
// bank from a kink into a curve. Exactly 0 at and below -k, exactly v at and above +k, and a parabola
// between, so it meets both straight parts with their own slope: no step and no kink anywhere, and its
// slope never leaves 0..1 - a face built from it is therefore never steeper than the slope it was given.
// The three branches are not the branch railGround's note forbids: they agree in value AND in slope at
// both joins, which is the property that matters, where a boolean on the ground would not.
//
// THE OBVIOUS ONE-LINER IS WRONG AND IT COST A MEASUREMENT TO SEE IT. `.5*(v+hypot(v,k))` never reaches
// zero - it decays as k^2/4|v| - so the bank keeps a tail of fill a hundred metres out, and subtracting
// k/2 to make it zero at the origin makes it NEGATIVE below that, which digs a trench. Measured: that
// version put the earthwork out at dx=42 on seed 7 at 498,-1416, on top of a natural 131% cliff, and
// took the finished ground there to 150.7%. A hinge that is meant to be max(0,v) must BE zero.
const dip=(v,k)=>v<=-k?0:v>=k?v:(v+k)*(v+k)/(4*k)
// HOW TALL THE RETAINING WALL AT THIS STATION IS: the fill the declared batter cannot shed inside the
// room the corridor leaves it, and nothing anywhere else.
//
// `ed` IS THE DROP AT THE CORRIDOR'S DECLARED EDGE, and it has to be that and not the drop at the toe
// the batter was surveyed to. The face's landing floor reaches every point out to CORR.ramp, so the
// fill it has to shed is the fill at the OUTSIDE of the reach; the surveyed toe can be well inside
// that, and the land goes on falling past it. Sized from the toe instead - which is what the first
// version did, because that is the number the face is sized from - the wall came out 0.13 m short of
// what a bank at seed 413 -1272,-1364 needed, the floor took up the difference, and the finished face
// read 40.2% against 35.7% declared: the same fault, four points of it, at two samples in ten thousand.
// `d` is the drop a short way out, which is what decides whether this side is a bank at all: on the cut
// side the model already draws a wall of its own and this one must never appear, so it is faded out
// over CORR.wallMin of drop rather than switched off at zero, because a switch is a step in the ground
// and a step is a ramp (railGround's own note).
// It is ZERO wherever the batter reaches, which is 99.3% of the world's station-sides, and that is the
// whole of the rule: a wall appears only where the batter genuinely cannot reach. The cutting wall in
// railModel was once "in the air on every slope in the world" and this is the same mistake's other half.
const wallOf=(d,ed)=>Math.max(0,ed-(CORR.ramp-2*CORR.round)/CORR.batter)*sstep(0,CORR.wallMin,d)

// Which line, if any, reaches this chunk - and how far its run of Rail line chunks goes. The run's
// extent is found by walking the column, so every point in a run agrees about where that run ends
// whichever chunk streamed first. Cached, because the walk is the expensive part.
const lines=new Map
export function railLine(seed,ci,cj){
 const k=seed+':'+ci+','+cj;let v=lines.get(k)
 if(v!==undefined)return v
 v=null
 // The line runs down every ninth column, so there is at most one near any chunk: find it by
 // arithmetic rather than by asking the zone of every column in reach.
 const c=9*Math.round(ci/9)
 if(Math.abs(c-ci)<=CORR.reach&&zone(seed,c,cj)==='Rail line'){
  let j0=cj,j1=cj
  while(cj-j0<CORR.maxRun&&zone(seed,c,j0-1)==='Rail line')j0--
  while(j1-cj<CORR.maxRun&&zone(seed,c,j1+1)==='Rail line')j1++
  v={c,x:c*B+CENTRE,y0:j0*B,y1:(j1+1)*B}
 }
 if(lines.size>40000)lines.clear()
 lines.set(k,v)
 return v
}

// The surveyed profile of one run: the land along the centre line, low-passed. Sampled once for the
// whole run and interpolated after, so a 1.15 km corridor costs a few hundred ground queries in total
// rather than a hundred per point.
const profiles=new Map
function profileOf(seed,L,base){
 const k=seed+':'+L.c+','+L.y0;let p=profiles.get(k)
 if(p)return p
 const {step,sigma}=CORR,pad=Math.ceil(3*sigma/step)*step
 const a=L.y0-pad,n=Math.round((L.y1-L.y0+2*pad)/step)+1
 const raw=new Float64Array(n)
 for(let i=0;i<n;i++)raw[i]=base(seed,L.x,a+i*step)
 const R=Math.round(pad/step),w=new Float64Array(2*R+1)
 for(let d=-R;d<=R;d++)w[d+R]=Math.exp(-.5*(d*step/sigma)**2)
 const sm=new Float64Array(n)
 for(let i=0;i<n;i++){
  let s=0,t=0
  for(let d=-R;d<=R;d++){const m=Math.min(n-1,Math.max(0,i+d));s+=w[d+R]*raw[m];t+=w[d+R]}
  sm[i]=s/t
 }
 p={a,n,sm}
 if(profiles.size>400)profiles.clear()
 profiles.set(k,p)
 return p
}
// the surveyed formation level at a point along the line (linear between samples: the profile is
// already smooth on a 140 m scale, so 8 m straights in it are far below anything a car can feel)
function formationAt(p,y){
 const t=(y-p.a)/CORR.step,i=Math.min(p.n-2,Math.max(0,Math.floor(t))),f=t-i
 return p.sm[i]+(p.sm[i+1]-p.sm[i])*f
}

// How much earth the line moves at this point along it, metres: positive is fill, negative is cut.
// Exported because the model and the checks both need to know whether they are standing on an
// embankment or in a cutting, and neither should work it out a second way.
// The land under the centre line, cached by the y it was asked for. This is the one thing in here that
// costs anything: the ground mesh reads 13 x 13 samples a chunk and every one of the thirteen in a row
// shares a y, so without this the terrain pays for the same query thirteen times. Measured on seed 413:
// 708 ms a rail chunk without the cache against 133 ms for the same chunk before any of this existed,
// and 149 ms with it. Interpolating it from the profile's own samples instead would have been cheaper
// still and was thrown away: linear interpolation of the RAW ground has a kink at every sample, and a
// kink in the ground wherever the cut or the fill is at its limit is a car leaving the road.
const nats=new Map
function natural(seed,L,y,base,off=0){
 const k=seed+':'+L.c+':'+off+':'+y;let v=nats.get(k)
 if(v===undefined){v=base(seed,L.x+off,y);if(nats.size>60000)nats.clear();nats.set(k,v)}
 return v
}
// HOW WIDE THE BATTER IS, ASKED OF THE GROUND INSTEAD OF CLIPPED TO A CONSTANT.
//
// The run used to be `CORR.toe + CORR.batter * min(CORR.dropCap, |drop|)`, and BOTH halves of that were
// numbers that were only ever right for a bank about five metres high. `drop` is read at a fixed
// CORR.sideAt = 15 m out, and `dropCap` = 5.5 m then clipped it. So a 9.5 m fill was given the run of a
// 5.5 m one and the face came out at about 1 in 1 where CORR.batter declares 1 in 2.8: measured, the
// finished ground reaches 76.08% at seed 413 -1257.6,-1560, on ground World.surface() calls road, with
// the shore mask at exactly 1.000 there so no gate had any part in it. Over three seeds, 770 of the
// 4,277 built fill faces in the world had the clip biting and between them it removed 4.7 km of batter.
// That is not a preference about how a railway should look; it is the code building something other
// than the constant beside it says it builds.
//
// A BATTER LANDS WHERE IT MEETS THE COUNTRY, SO THE COUNTRY IS ASKED WHERE THAT IS. The probe starts at
// CORR.sideAt, exactly where it always did, and is then moved out to the toe the last answer implies.
// The drop is therefore measured at the foot of the bank rather than at a distance chosen before anyone
// knew how tall the bank would be - GEOGRAPHY.md's rule about fixed-length handovers, applied to a
// fixed-length batter.
//
// A FIXED NUMBER OF PASSES, NEVER "UNTIL IT CONVERGES". An `if` that stops early returns a different
// width on either side of its own condition, and a step in the width is a step in the ground - the one
// thing railGround's note says there is no branch in here allowed to be. It does not always converge and
// it is not meant to: where the land falls faster than 1 in CORR.batter, no bank at that slope ever
// reaches it, which is a retaining-wall or a viaduct question and DECISIONS.md item 3 records it as
// Robert's. The reach is held instead to the corridor's OWN declared width, CORR.halfBed + CORR.ramp -
// the distance tools/rail.mjs already reads as "further out than this the corridor moves no ground" - so
// the earthwork never grows past the reach every other part of this file and its checks assume.
const batterOf=(seed,L,y,base,F,dev,d0,sgn)=>{
 const wide=d=>Math.min(CORR.ramp,CORR.toe+(d<0?CORR.batterCut:CORR.batter)*Math.max(Math.abs(dev),Math.abs(d)))
 let w=wide(d0),d=d0              // the first pass is the read railEarth has already paid for
 for(let i=1;i<CORR.toeIter;i++){d=F-natural(seed,L,y,base,sgn*(CORR.halfBed+w));w=wide(d)}
 // BOTH numbers, because the face needs them together: the run, and the drop that run has to cover.
 // One without the other is how the old code got a 1-in-1 bank out of a 1-in-2.8 constant.
 return [w,d]
}
export function railEarth(seed,y,L,base){
 const nat=natural(seed,L,y,base)
 const dev=soft(formationAt(profileOf(seed,L,base),y)+CORR.form-nat,CORR.cap)
 // How far the country stands below (or above) the finished formation a short way out to each side.
 // THE BATTER IS SIZED OFF THIS, not off the cut and fill at the centre line, and that distinction was
 // worth a measurement: on a hillside the line benches in, so the formation can be only two metres above
 // the ground on its own centre line and seven above the ground fifteen metres downhill. Sizing the side
 // slope off the two metres gave a 1 in 1.1 wall of ballast on the low side - steeper than the hill it
 // was built into. Sized off the drop it comes out at about one in three, which is a bank you can look
 // at and, at a push, drive down.
 const F=nat+dev
 const drop=[F-natural(seed,L,y,base,-CORR.sideAt),F-natural(seed,L,y,base,CORR.sideAt)]
 const b0=batterOf(seed,L,y,base,F,dev,drop[0],-1),b1=batterOf(seed,L,y,base,F,dev,drop[1],1)
 // ...and the drop at the OUTSIDE of the reach the corridor declares, which is the one the retaining
 // wall is sized from (wallOf's note). It is at a fixed offset, so the two extra ground queries a
 // station are shared by every point in the chunk row through `natural`'s cache.
 const R=CORR.halfBed+CORR.ramp
 const edge=[F-natural(seed,L,y,base,-R),F-natural(seed,L,y,base,R)]
 // the crossing: the roads run along every chunk edge, so the nearest one is at the nearest multiple
 // of B. |dv| has a kink at nought, which is harmless only because the ramp is flat-topped there.
 const dv=Math.abs(y-B*Math.round(y/B))
 // HOW NEAR THE LEVEL CROSSING IS, one number a side. The crossing's ramp of fill fades ALONG the line
 // over a run as long as the height it hands back, so it differs left from right wherever the drops do.
 // It is worked out here, not in railGround, because the cess drain, the face and the retaining wall all
 // read the same fade and three copies of one definition is how two of them come to disagree - and
 // because railIn has to hand the model the wall the ground really built, crossings and all, or the
 // model draws a wall across a level crossing where the ground has none.
 const near=drop.map(d=>1-sstep(CORR.roadHalf,CORR.roadHalf+Math.min(B*CORR.roadCapOfB,
  Math.max(CORR.roadRun,1.5*Math.max(Math.abs(dev),Math.abs(d))/LEAN)),dv))
 // AND NO WALL ACROSS A LEVEL CROSSING, because the formation IS the road surface there and a wall six
 // metres from the centre line would be a three-metre step in a carriageway. It is gated off the
 // CARRIAGEWAY, not off `near`: `near`'s run is the crossing's ramp of FILL, which reaches
 // CORR.roadHalf + 18 m along the line wherever the drop is over 2.3 m - and since the crossings are
 // only B apart, gating the wall on `near` left it at zero in the entire world - measured, not one wall
 // on four seeds, against 49 station-sides with this gate. The road is ROAD_EDGE wide and no wider, so
 // the wall stands clear of it over
 // CORR.roadRun, the shortest fade this file declares - a wing wall returning into the bank, which is
 // what a retaining wall does where it meets a crossing.
 const onRoad=1-sstep(CORR.roadHalf,CORR.roadHalf+CORR.roadRun,dv)
 return {nat,dev,F,drop,near,
  bat:[b0[0],b1[0]],toeDrop:[b0[1],b1[1]],
  edge,wall:[0,1].map(s=>wallOf(drop[s],edge[s])*(1-onRoad)),
  taper:sstep(0,CORR.taper,y-L.y0)*sstep(0,CORR.taper,L.y1-y)}
}

// THE GROUND, with the railway in it. `h` is what the terrain would have returned; `base` is the
// terrain's own natural height, handed in so that nothing here can recurse into the height field it is
// being called from (the same arrangement breakwater.js has used for the coast town).
//
// Every term is continuous in x and y, and that is not a style note: game.js launches a car when the
// ground's rate of climb drops by more than a metre a second in a frame, so a boolean anywhere in here
// is a step in the ground and a step is a ramp. There is no branch below that is not a smoothstep.
//
// `lay` IS THE SHORE GATE, and until it was passed in there was none: the airfield's earthwork has had
// one since the day its basin was found holding the land at the field's own level up to a lakeshore
// (city/airport.js aptGround, city/terrain.js `lay`), and the railway's had nothing at all. A landform
// comes down to the water and so does anything built on it - `under()` multiplies everything it builds
// by the mask that brings the land down to the sea, and this runs AFTER that mask, so without the gate
// the formation simply stood at its own height right up to the waterline.
//
// MEASURED, seed 7 at y=-1432 crossing the line (x=456) where The Sound reaches x=430: the ground ran
// 0.00, 0.03, 0.06, 0.17, 0.28 m out of the water and then went 0.28 -> 2.68 -> 5.08 in four metres -
// 120.0% twice, on ground `World.surface()` calls road, against a 40% ceiling. The formation was 5.3 m
// of fill standing twelve metres from the sea with nothing bringing it down. That is 144 of the 1,989
// over-ceiling road samples in the world, every one of them within 48 m of a channel column, and the
// worst rail figures in the game.
//
// It gates `f` - the whole formation, its batters and its crossing ramps - and the cess drain with it,
// because a ditch cut into a foreshore is the same fault with the sign flipped. There is no exemption
// for the bed the way the airfield's pavement is exempt: a runway has to be level (city/flats.js
// 'airfield-pavement') and a railway does not have to be anything at the point where it runs into the
// sea. Whether the line should be there at all is a viaduct-or-tunnel question and DECISIONS.md item 3
// records it as Robert's; this is only about the ground not being a wall.
export function railGround(seed,x,y,h,base,lay=1){
 const ci=Math.floor(x/B),cj=Math.floor(y/B)
 const L=railLine(seed,ci,cj)
 if(!L)return h
 const {nat,dev,drop,bat:bats,toeDrop,near:nears,wall:walls,taper}=railEarth(seed,y,L,base)
 if(!taper)return h
 const dx=Math.abs(x-L.x)
 const HB=CORR.halfBed
 // the side slope, sized off whichever is larger: the earth moved on the centre line, or the drop to the
 // country beside it. Both sides agree wherever |dx| < halfBed, so a batter that differs left from right
 // puts no step down the middle of the bed.
 // ...and how wide it is comes back from railEarth by name (batterOf above), which asks the ground where
 // the bank lands instead of clipping the drop it is sized from at a constant.
 const side=x<L.x?0:1
 const d=drop[side],bat=bats[side]
 const slope=1/(d<0?CORR.batterCut:CORR.batter)
 // how near the level crossing is, and how much fill a retaining wall holds up here: both worked out
 // once per station in railEarth, where the model reads them from too (see its note)
 const near=nears[side],wall=walls[side]
 // the fade is as long as the height it hands back (CORR above), off the same drop the batter is
 // sized from. It is a function of the station along the line and of which side of the bed this is,
 // never of dx, so no term in d(run)/dx is carried across the ramp - and the sides can differ only
 // where onBed is already 1 and flat-topped, which is the guarantee the batter's own note makes.
 // the ballast's cross-fall: highest on the centre line, shedding to the shoulders. A formation that
 // is level across is a plane, and nothing in this world is a plane.
 const crown=CORR.crown*(1-Math.min(1,dx/HB)**2)
 // THE FACE IS A PLANE AT THE DECLARED SLOPE, NOT A BLEND TOWARDS THE GROUND UNDER IT.
 //
 // `onBed` fades the formation's own level towards `h`, so the finished face's steepness is the HILL'S
 // slope PLUS the batter's, and `CORR.batter` is only the batter's share of it. Measured on the brief's
 // own site, seed 413 -1257.6,-1560: widening the run until the blend's average matched 1 in 2.8 took
 // the railway's own added slope from 79.6% to 57.5% and left the finished ground at 75.0%, because the
 // hillside beside it falls at 29-44% on its own and the two add. Worse, it moved the steep part 12 m
 // further out, onto the lattice road that runs 24 m from every rail line, and road samples the railway
 // makes unroadworthy went 71 -> 186 over three seeds. That is the cliff moving, not the cliff going.
 //
 // A tipped bank is a straight face at the angle of repose that runs until it MEETS the ground, which is
 // what "loose stone will not stand steeper than about this" says. Written as the remaining fill rather
 // than as a weight, that is one line and no division: the railway makes up `D` metres here and gives
 // `slope` of it back for every metre out from the crest, and what is left is the bank.
 //
 // `dip` rounds the crest and the toe, because a bank meets the ground on a curve and a kink in the
 // ground is a ramp (railGround's own note). It is a soft hinge, not a branch: sign(D) may flip, and at
 // D = 0 both sides hand back 0, so the cut side and the fill side meet without a step.
 //
 // AND IT MUST LAND INSIDE THE CORRIDOR. Where the country falls faster than 1 in CORR.batter, a bank at
 // that slope never meets it - it is still above the ground a hundred metres out, and the line would go
 // on tipping earth until railLine stopped finding it, which is a cliff at a chunk boundary. So the face
 // is held to whatever is steeper: the declared slope, or the one that puts the toe at the batter's own
 // declared reach (batterOf, which is itself capped at the corridor's width). Where the second wins, the
 // bank is as gentle as the room allows and no gentler, and tools/railbatter.mjs counts those separately
 // rather than averaging them into the ones that had room - a retaining wall or a viaduct is the real
 // answer there and DECISIONS.md item 3 records that as Robert's.
 const D=nat+dev+crown-h
 // The rounding is taken from OUTSIDE the bed, never out of it: dip() is 0 at and below -k, so offsetting
 // by CORR.round makes the face start exactly at the edge of the formation instead of a quarter of the
 // rounding inside it. Measured, eating into the bed put 43 new over-ceiling points at dx 4-7 on stations
 // where the natural ground is a cliff right at the ballast shoulder.
 const out=dip(dx-HB-CORR.round,CORR.round)
 // ONE SLOPE FOR THE WHOLE FACE, worked out at the station and not at the point. Taking it from the
 // LOCAL drop instead makes the slope grow as the hill falls away, so the bank starts gentle and
 // steepens as it goes - measured on seed 413 at -1272,-1588 it ran 17% at the crest and 76% at the toe,
 // which is a 1-in-2.8 constant producing a 1-in-1.3 face all over again, 14 m further out.
 const span=Math.max(CORR.round,bat-CORR.toe)
 // AND THE WALL COMES OFF THE DROP BEFORE THE FACE IS SIZED FROM IT. This is the half of a retaining
 // wall that is not a model: where one stands, the batter is left only the fill the wall does not
 // hold, and `faceSlope` falls back to exactly the slope CORR.batter declares. Where no wall stands
 // `wall` is 0 and this is the line it has always been. Without it the face would be tipped to the
 // slope the room forces AND a wall drawn on top of it, which is a wall standing on a cliff.
 const faceSlope=Math.max(slope,(Math.abs(toeDrop[side])-wall)/span)
 // AND A CROSSING ROAD CLIMBS ON AT A SLOPE TOO, over the longer run the corridor gives it.
 //
 // The ramp of fill a level crossing stands on used to be a smoothstep in dx over a FIXED CORR.ramp = 32
 // m, unioned with the bank. A smoothstep's steepest point is 1.5x its average, so what the road really
 // climbed was never the lift divided by 32: measured, 9.8 m of fill at seed 413 -1272,-1620 climbed at
 // 46%, and that is a ROAD - a fixed-length handover, which GEOGRAPHY.md lists eight earlier sites of,
 // in the one place in this corridor a car is meant to go. CORR.roadRun, the fade ALONG the line, was
 // taken off a fixed length for exactly this reason in December; the reach ACROSS it was left.
 //
 // So the crossing is not a second earthwork unioned with the bank any more. It is the SAME face at a
 // gentler slope, because it has the corridor's whole width to come down over instead of the bank's own:
 // faceSlope sheds the drop over `span`, climb sheds the same drop over CORR.ramp. `near` mixes the two,
 // so the fill is widest and flattest across the road and tightens to the bank's own batter clear of it -
 // with no union, and therefore nowhere for two reaches to cross and leave a kink.
 const climb=faceSlope*span/CORR.ramp
 // THE ROUNDING CANNOT BE BIGGER THAN THE BANK IT IS ROUNDING. dip() hands back MORE than max(0,v) while
 // |v| is inside its own radius, and on the bed `out` is 0 and v is the whole fill - so a full-radius
 // hinge lifted the formation itself by up to a quarter of the radius, by an amount that varies with
 // faceSlope from station to station. That is roughness in the line's own profile, and tools/rail.mjs
 // caught it at once: the line read 1.74% median against country at 2.33%, where it is meant to be three
 // and a half times gentler. Capped at the bank's own height the hinge is exact on the bed (v >= k there,
 // where dip returns v untouched) and full-sized only where there is a toe to round.
 // ...AND NEITHER FACE MAY RUN OUT OF THE CORRIDOR, whichever of them is acting. `climb` is gentler than
 // the bank by design, and a gentle face on ground that keeps falling (or keeps rising, in a cutting)
 // does not land: measured, a 1-in-1.5 cutting at seed 7 493.6,-1392 was still 6.79 m deep at the
 // corridor's declared edge and 5.78 m deep SIXTY metres out, because the hill went on rising past the
 // point the toe was surveyed at. So whatever the mixed slope comes to, the face is at least steep enough
 // to shed the fill that is actually left here within the reach the corridor declares. It is the only
 // term in the face that is read at the point rather than at the station, and it is a FLOOR - it binds
 // only where the alternative is an earthwork with no end, and tools/railbatter.mjs holds the edge of the
 // corridor to 0.5 m so that CORR.ramp goes on meaning what tools/rail.mjs reads it as.
 // The run in that floor is the reach less TWICE the rounding, because the rounding is taken off both
 // ends: dip() starts the face CORR.round out from the crest and only reaches zero CORR.round past where
 // the straight part would have met the ground. Dividing by the bare reach instead left 1.19 m standing
 // at the edge at seed 413 -1234.4,-1588 - which is exactly those two radii, and is how this was found.
 // ...and the landing floor is what is LEFT to land, for the same reason: a wall that took 3 m off the
 // top and a floor still dividing the whole fill by the room would put the face back over the batter.
 const lean=Math.max(faceSlope+(climb-faceSlope)*near,(Math.abs(D)-wall)/(CORR.ramp-2*CORR.round))
 // THE FACE IS NOW TWO PLANES AND THE GROUND IS THE UPPER OF THEM: the wall's own near-vertical face,
 // and the batter starting `wall` metres lower. Written as the fill that is LEFT, exactly as the single
 // plane was, so there is no weight, no division and nothing in it that can carry the hill's own
 // gradient: the finished ground is the formation less whatever has been shed, and `h` cancels.
 //
 // A max of two straights is continuous everywhere and kinks only where they cross, which is the foot
 // of the wall - the one place a retaining wall really does have a kink in it. With `wall` at 0 the
 // second plane is below the first at every `out` (CORR.wallFace is far steeper than any batter) and
 // this is the single plane it has always been, to the bit.
 //
 // WHERE THE WALL STANDS, measured rather than chosen: `out` is hinged over CORR.round, so the 3.09 m
 // wall at seed 413 -1272,-1584 comes down between dx 5.6 and dx 7.7 - inside the crest's own rounding
 // and exactly where railModel has drawn the cutting wall since the day it was moved there, 5.93 m out.
 // The two halves of this feature are at the same place because they are sized from the same number.
 const lift=Math.sign(D)*dip(Math.max(Math.abs(D)-wall-lean*out,Math.abs(D)-out/CORR.wallFace),
  Math.min(CORR.round*lean,Math.abs(D)))
 // THE CESS DRAIN AT THE TOE OF THE BATTER, culverted away under each crossing - and AT THE TOE is the
 // whole of where it goes. It used to be clamped to a flat CORR.ditchAt = 14 m, which was the same number
 // as the reach the old batter could have: toe + batter * dropCap + halfBed came to 22.5 m, so 14 m was
 // always out on the lower part of the face. Now that the bank is sized from the drop it really covers
 // and can run to thirty metres, a clamp at 14 m puts a 0.34 m ditch with 2.1 m sides - 25% of its own,
 // by construction - halfway DOWN the bank, where it adds to the face instead of collecting off the foot
 // of it. That was 286 samples of 68,510 over the declared batter in tools/railbatter.mjs, worst 37.33%
 // against 35.82% allowed at seed 413 -1256.4,-1560: a small number, and a ditch cut across a bank.
 const toe=HB+bat+1.4
 const drain=CORR.ditch*bump(Math.abs(dx-toe),CORR.ditchW)*(1-near)*taper*lay
 return h+lift*taper*lay-drain
}

// The track's own name for the fall of the ground along it, sampled where the sleepers sit so a sleeper
// and the rail over it always agree. Relative to the middle of the chunk, which is where the item sits.
export function fallAlong(seed,x,y0,groundAt,n=TIES){
 const mid=groundAt(seed,x,y0+CENTRE),out=new Array(n)
 for(let k=0;k<n;k++)out[k]=+(groundAt(seed,x,y0+k*(B/(n-1)))-mid).toFixed(3)
 return out
}

// How far the natural country stands above or below the formation, measured OUT TO THE SIDE at each of
// SIDES stations down the chunk - the one thing the model cannot work out for itself, because a model is
// handed an item and no way to ask the terrain anything. Sampled through the same ground query as
// everything else, so a retaining wall appears where the cut is really tight and nowhere else, and it
// keeps being right when the height field under it changes.
//
// Both numbers are relative to the item's base, exactly as `fall` is - see AUDIT.md, "two grounds, not
// one": an item's heights are above the ground under its OWN middle, and getting that wrong here would
// put a wall in the air on every slope in the world.
export const SIDES=9
export const SIDEAT=15          // where the country is read: clear of the batter, clear of the roads
// READING ONE OF THOSE ARRAYS AT ANY POINT DOWN THE CHUNK, not just at a station. `fall`, `side` and
// `wall` are all n values spread evenly across B, measured from the middle of the chunk, and all three
// were being interpolated by hand - twice in railModel with the same four lines, which is two places
// for the stations to be counted wrong. It is exported because tools/railwall.mjs reads the same
// arrays: a check that interpolates them its own way is a second definition of where a station is.
export const atStation=(a,v)=>{
 if(!a||!a.length)return 0
 const t=Math.min(a.length-1.0001,Math.max(0,(v+B/2)/B*(a.length-1))),i=Math.floor(t)
 return a[i]+(a[i+1]-a[i])*(t-i)
}
// (each number is the country's height MINUS the formation's at the same station, so it needs no datum
//  of its own: positive is a cutting, negative is an embankment, whatever the chunk's own base is)
export function sideAlong(seed,x,y0,groundAt,n=SIDES){
 const out=[[],[]]
 for(let k=0;k<n;k++){
  const v=y0+k*(B/(n-1)),rail=groundAt(seed,x,v)
  for(const [i,s] of [[0,-1],[1,1]])out[i].push(+(groundAt(seed,x+s*SIDEAT,v)-rail).toFixed(3))
 }
 return out
}

// AND HOW MUCH FILL A RETAINING WALL HOLDS UP at each of those stations - the second thing a model
// cannot work out for itself, and the one that decides whether a wall is drawn at all.
//
// IT IS THE WALL THE GROUND REALLY BUILT, not the one railEarth wants. `side` above is read through the
// FINISHED ground, so it carries the taper at the ends of a run and the shore gate at the water without
// asking; railEarth carries neither, because railGround applies both to the whole earthwork afterwards
// (`lift*taper*lay`). So both are applied here. Without them a wall would stand at the waterline and at
// the last station of every run on ground that has been brought back down to the country - which is
// precisely the "wall in the air" this file's other wall was once guilty of, in a new place.
export function wallAlong(seed,x,y0,base,lay,n=SIDES){
 const L=railLine(seed,Math.floor(x/B),Math.floor(y0/B)),out=[[],[]]
 for(let k=0;k<n;k++){
  const v=y0+k*(B/(n-1)),E=L?railEarth(seed,v,L,base):null
  // the shore gate read AT THE WALL, which stands at the edge of the formation - CORR.halfBed out, the
  // same place railGround was asked for the ground the wall's own courses are drawn against. Read on
  // the centre line instead it would differ from what the ground did by the width of the bed.
  for(const i of [0,1])out[i].push(+((E?E.wall[i]*E.taper
   *lay(seed,x+(i?1:-1)*CORR.halfBed,v):0)).toFixed(3))
 }
 return out
}

// WHERE EACH LENGTH OF THE FORMATION IS DRAWN. The formation's parts - cess, cable route, drainage,
// kerb and both retaining walls - are drawn in SPANS lengths, each cut at a sleeper station so that a
// sleeper falls at its middle (the long note above DEEP says why that is structural). This is the
// middle of each length.
//
// It is exported because tools/railwall.mjs has to know where a length of wall WOULD be drawn in order
// to notice one that is NOT there. That check first walked the boxes the model had drawn, and when the
// wall was switched off on purpose it found nothing to compare and said nothing about it - "finding
// nothing must never look like finding nothing wrong" (AUDIT.md), caught by mutation and not by
// reading. railModel reads vm from here too, so there is one definition of where a length is.
export const spanMids=()=>{
 const per=(TIES-1)/SPANS,step=B/(TIES-1),out=[]
 for(let p=0;p<SPANS;p++)out.push(-B/2+(Math.round(p*per)+Math.round((p+1)*per))*step/2)
 return out
}

export function railIn(seed,b,groundAt,base,lay){
 if(b.zone!=='Rail line')return b
 const x=b.x+CENTRE,y=b.y+CENTRE
 const side=sideAlong(seed,x,b.y,groundAt)
 const wall=wallAlong(seed,x,b.y,base,lay)
 // w is what the model really draws at car height, which is the whole formation width, not the gauge:
 // tools/sizes.mjs compares the two and a 3.6 m box round an 11 m thing is a lie about where the
 // railway is.
 b.items.push({type:'railtrack',owner:b.id,id:b.id+'/rail',x,y,w:11.2,l:B,h:RAILTOP,
  g:groundAt(seed,x,y),block:false,mat:'metal',
  fall:fallAlong(seed,x,b.y,groundAt),side,wall})
 return b
}

// The track and everything that is built with it. RENOVATION.md: more boxes, each one a part you can
// name, nine colours, and nothing perfectly uniform - two chunks of this line are not the same chunk.
//
// WHAT CHANGED AND WHY. The sleepers used to sit ON the ground with the rail above them, so the whole
// assembly stood 26 cm proud of the gravel: a model-railway ladder laid on a board. Ballasted track is
// not laid on the ballast, it is laid IN it - the stone is packed up to the sleeper tops and only the
// rail stands clear. That one change is also what makes a level crossing work: the formation IS the
// road surface at a crossing, so there is nothing for the road to step up onto.
//
// The cess, the cable troughs, the drain and the retaining wall are drawn in one unbroken chain out
// from the sleepers - cess overlaps sleeper, trough overlaps cess, channel overlaps trough, wall
// overlaps channel - because a model has to be ONE object (AUDIT.md, "a model can draw, count right,
// and still be a pile of floating parts") and a wall five metres from the nearest other box is the
// textbook way to fail that.
export function railModel(m,o){
 if(o.type!=='railtrack')return false
 const tie='#4c3c2e',steel='#9fa6ae',chair='#6b5a49',ballast='#7e7466',shoulder='#645c50',
  concrete='#9ba1a4',drain='#454f58',timber='#6e5a42',rust='#8f5c3a'
 const f=o.fall||[],step=B/(TIES-1),half=B/2
 const at=k=>f[k]||0
 // the fall at ANY point down the chunk, not just at a sleeper. The crossing panels sit 3.3 m in from
 // the chunk end and the lineside furniture lands wherever its hash puts it; reading the end station's
 // height for either put them 3.3 m of gradient out of place - which at a crossing is the one thing
 // this whole file exists to prevent, a lip at the rails.
 const fz=v=>atStation(f,v)
 // the position hash, through mix() - world coordinates in metres multiplied by large constants leave
 // their low bits unmixed, and every field below is read out with >>> because mix returns unsigned
 const n=mix(0x5a11,Math.round((o.x||0)*4),Math.round((o.y||0)*4))
 // which side the cable route runs down, and which the drain: a railway picks one and keeps it, and
 // two chunks that chose differently is what makes a line read as a line
 const cable=(n>>>3&1)?1:-1
 // the country beside the formation, station by station: positive is a cutting wall, negative is the
 // drop off an embankment. Read at the item's own stations and interpolated, never guessed.
 // ...and how much fill a retaining wall holds up at the same stations, read the same way: atStation
 // above, which fz uses too - one definition of where a station is, for all three arrays.
 const sd=o.side||[[],[]],wl=o.wall||[[],[]]
 const sideAt=(s,v)=>atStation(sd[s>0?1:0],v)
 const wallAt=(s,v)=>atStation(wl[s>0?1:0],v)
 // how near this point is to the level crossing at each end of the chunk, 0 to 1
 const cross=v=>Math.max(0,Math.min(1,(6.9-(half-Math.abs(v)))/2.2))
 // EVERYTHING BURIED IS BURIED DEEP, and that is a connectivity fix, not a drawing one. Each of these
 // parts is drawn in lengths that each sit at their own height, so on a gradient one length's top is
 // below the next one's bottom and the model comes apart into a pile - which is exactly what it did:
 // eleven separate pieces on the steepest chunk of seed 413, with the right box count and the right
 // palette (AUDIT.md, "a model can draw, count right, and still be a pile of floating parts"). Giving
 // every buried part a skirt costs nothing to look at, because none of it is above the ballast.
 //
 // AND THREE QUARTERS OF A METRE OF IT WAS NOT ENOUGH, WHICH IS THE FAULT THIS FILE WAS CARRYING.
 // "Holds the model together up to about one in five - steeper than any railway" was true of the line's
 // SURVEYED gradient and wrong about the line. tools/rail.mjs section 3 measures the body of each run at
 // a median 1.47% and skips the last 200 m at either end, where the run meets the water and the corridor
 // cannot lift the land: it says so in its own comment, and that carve-out is right. Section 5 does not
 // skip it - it builds the model at positions all down the line, including those ends - and the ends are
 // where the ground really is one in one. Measured over three seeds: 348 rail chunks, median worst
 // gradient 3.83%, but 56 of them steeper than 20%, 20 steeper than 50%, the worst 100.2%, and 90% of
 // the steep ones within one chunk of a run end. At 104% a 4.8 m length of rail sits 2.49 m above or
 // below the sleeper at its end and nothing reaches anything: six pieces on seed 7 chunk 18,-25.
 //
 // So two things, and they do different jobs:
 //
 // THE SKIRT IS DERIVED, NOT CHOSEN. Two consecutive lengths of one part differ in height by the fall
 // over one length, and they are joined while that is less than how deep the part reaches - its own
 // thickness plus the skirt. So the skirt IS the fall over a length: the overlap is then the part's own
 // thickness, which is positive at every gradient the world can produce, 104% included. Nothing below is
 // tuned until a run goes green; it is the arithmetic of two boxes meeting, and .75 stays as the floor
 // because that is the right skirt for a line at its surveyed 1.5% and costs nothing there.
 //
 // AND THE LENGTHS ARE NOT CUT FINER, WHICH WAS TRIED FIRST AND IS WRONG. Shorter treads is the obvious
 // answer to a staircase and it takes the model APART rather than putting it together: a length of rail
 // is held by the sleeper AT ITS MIDDLE and by nothing else - the rails are at x = +- .76 and the only
 // other box that reaches there is the baseplate on a sleeper - and the sleepers stand at TIES fixed
 // stations 2.4 m apart. A length must therefore be an EVEN number of sleeper bays, so that a station
 // falls at its middle where its height is taken; (TIES-1)/SPANS is 2, which is already the finest
 // even division there is. Cut to 2.67 m instead and the rail at -6.67 on seed 4242 chunk -36,24 came
 // out 24 cm ABOVE the top of the only sleeper in it and floated clear in three pieces - at 27%, a
 // gentler chunk than the one the fix was for. Finer lengths need more sleepers, and the sleeper pitch
 // is a design choice (RENOVATION.md), not something to change while fixing a connectivity fault.
 const grade=(()=>{let worst=0;for(let k=1;k<f.length;k++)worst=Math.max(worst,Math.abs(at(k)-at(k-1)));
  return worst/step})()
 const runLen=B/SPANS
 const DEEP=Math.max(.75,grade*runLen)
 // sunk(x, along, TOP, w, l, thickness, colour) - the one place in this model where z is a top rather
 // than the underside Model.box wants, because every one of these is dug in and only its face shows.
 const sunk=(x,v,top,w,l,t,col)=>m.box(x,v,top-t-DEEP,w,l,t+DEEP,col)

 // ---- THE TRACK ---------------------------------------------------------------------------------
 // sleepers, set into the ballast: 3 cm of them stands proud and the rest is buried, which is what you
 // see walking up to real track. Length and spacing wander a little - no two sleepers in a mile are the
 // same length and a perfectly even ladder is the giveaway that something was drawn rather than built.
 for(let k=0;k<TIES;k++){
  const v=-half+k*step+((mix(0x11,k,n>>>7)>>>5)%9-4)*.012
  const len=2.64+((mix(0x12,k,n>>>9)>>>5)%7)*.025
  sunk(0,v,at(k)+.03,len,.26,.15,tie)
  // the baseplate under each rail, and the clip that holds it: the parts that stop the track reading
  // as two stripes painted on wood
  for(const t of [-1,1]){
   m.box(t*GAUGE/2,v,at(k)+.015,.34,.3,.055,chair)
   m.box(t*(GAUGE/2+.14),v,at(k)+.05,.07,.12,.05,rust)
  }
 }
 // the rails, cut into pieces so they follow the ground instead of hanging in the air over a dip, with
 // a fishplate over every joint - the thing that makes a rail read as rail rather than as a wire
 // THE LENGTHS ARE CUT AT SLEEPER STATIONS, and the long note above DEEP says why that is structural
 // rather than tidy: two bays to a length, so a sleeper falls at the middle of each one, which is where
 // the length's height is taken and the one place it is held.
 const per=(TIES-1)/SPANS
 for(let p=0;p<SPANS;p++){
  const k0=Math.round(p*per),k1=Math.round((p+1)*per)
  const v0=-half+k0*step,v1=-half+k1*step
  const z=(at(k0)+at(k1))/2
  for(const t of [-1,1]){
   m.box(t*GAUGE/2,(v0+v1)/2,z+.07,.072,v1-v0,.05,rust)        // the web, rusty down the side
   m.box(t*GAUGE/2,(v0+v1)/2,z+.115,.1,v1-v0,.055,steel)       // the head, polished
   m.box(t*GAUGE/2,v1,z+.065,.13,.34,.08,chair)                // the fishplate at the joint
  }
 }

 // ---- THE FORMATION: cess, cable route, drainage, retaining wall --------------------------------
 // Drawn in SPANS lengths like the rails, so every one of them follows the fall of the line.
 const mids=spanMids()
 for(let p=0;p<SPANS;p++){
  const k0=Math.round(p*per),k1=Math.round((p+1)*per)
  const v0=-half+k0*step,v1=-half+k1*step,vm=mids[p],len=v1-v0
  const z=(at(k0)+at(k1))/2
  const open=1-cross(vm)                                        // nothing stands up across a crossing
  for(const t of [-1,1]){
   // the cess: the walking strip beside the track, a hand's breadth below the sleeper tops
   sunk(t*2.05,vm,z+.02,1.5,len,.12,(mix(0x21,p,n>>>11)>>>4&1)?ballast:shoulder)
   if(!open)continue
   if(t===cable){
    // the cable route: concrete troughs with their lids on, the most recognisable thing beside a line
    sunk(t*3.1,vm,z+.16,.84,len,.32,shoulder)
    m.box(t*3.1,vm,z+.14,.92,len*.96,.07,concrete)
   }else{
    // and the other side gets the shoulder kerb that holds the ballast in
    sunk(t*3.05,vm,z+.09,.92,len,.17,shoulder)
   }
   // the drainage channel at the back of the cess, running to the culvert under each crossing
   sunk(t*4.2,vm,z,1.5,len,.16,drain)
   // and the kerb along the back of it, which is where the formation ends and the batter begins
   sunk(t*5.1,vm,z+.14,1.3,len,.2,shoulder)
   // A retaining wall where the cutting is tight. It stands AT THE EDGE OF THE FORMATION, with the cut
   // face behind it - the first version put it 4.6 m out on the flat of the bed, where there is nothing
   // to retain, and the picture showed exactly that: a row of concrete slabs standing in the six-foot
   // for no reason. A wall belongs at the toe of the slope it holds up, partly buried in it.
   const cut=sideAt(t,vm)
   if(cut>.9){
    const hgt=Math.min(2.4,cut*.8),courses=Math.max(2,Math.round(hgt/.6))
    for(let c=0;c<courses;c++){
     const ch=hgt/courses
     const cw=.66+((mix(0x31,p,c)>>>6)%5)*.012
     if(c)m.box(t*(5.93-c*.06),vm,z+.02+c*ch,cw,len*.98,ch*.94,concrete)
     else sunk(t*5.93,vm,z+.02+ch,cw,len*.98,ch,concrete)
    }
   }
   // AND A RETAINING WALL ON THE FILL SIDE, where the batter has no room to reach the country inside
   // the corridor. The same vocabulary in the same place, with the courses going the other way: this
   // one holds an embankment up instead of holding a cutting back, so it is built DOWN from the edge of
   // the formation and each course steps a little further out, as a gravity wall does.
   //
   // ITS HEIGHT IS THE ONE THE GROUND BUILT - city/rail.js wallOf, handed in by wallAlong - and never a
   // guess taken off `side`. The two halves of this feature have to agree: a wall drawn where the
   // ground still runs out to a toe is a row of slabs standing in the air, and ground shaped for a wall
   // with nothing drawn on it is a bare cliff. Both are the same bug and only the number decides.
   //
   // AND IT IS DRAWN SO THAT IT CAN BE MEASURED. The top course's top is the formation edge itself and
   // the courses run down from it on a footing, so the TOPS of the concrete span exactly the height
   // `held` - which is how tools/railwall.mjs compares the wall the model draws with the wall the
   // ground built and needs no tolerance to do it. Drawing them from `z+.02` like the cutting wall
   // would have left the two numbers two centimetres apart and the check carrying a budget for it.
   // The datum is fz(vm) and NOT the span's own `z`: `z` is the mean of the span's two end stations,
   // fz(vm) is the station at its middle, and those are the same number only where the fall is straight
   // across the span. The check reads the same `fall` array through the same atStation, so taking the
   // mean here would put the two a curvature apart - millimetres at the line's surveyed gradient and
   // centimetres on the one-in-one chunks at the ends of a run, which is where every other fault in
   // this model has lived.
   const held=wallAt(t,vm)
   if(held>0){
    const courses=Math.max(1,Math.round(held/CORR.course)),ch=held/courses,top=fz(vm)
    for(let c=0;c<=courses;c++){
     const cw=.66+((mix(0x32,p,c)>>>6)%5)*.012
     sunk(t*(5.93+c*.05),vm,top-c*ch,cw,len*.98,ch,concrete)
    }
   }
  }
 }

 // ---- THE LEVEL CROSSING ------------------------------------------------------------------------
 // Half of one at each end of the chunk, so the two halves the neighbouring chunks draw make one 13.2 m
 // crossing over the road that runs down the chunk edge. The panels are surfacing, not structure: their
 // tops sit 1.5 cm over the formation, which is the road, so a car crossing meets the road it was
 // already on and nothing else. The only thing standing proud of a crossing on this railway is 12 cm of
 // railhead, exactly as it is on a real one.
 for(const e of [-1,1]){
  const v=e*(half-3.3),z=fz(v)
  sunk(0,v,z+.015,1.36,6.8,.125,timber)                         // between the rails
  for(const t of [-1,1])sunk(t*1.62,v,z+.015,1.36,6.8,.125,timber)
  // the check rail inside each running rail, which is the detail that says 'crossing' at ten metres
  for(const t of [-1,1])m.box(t*(GAUGE/2-.22),v,z+.03,.07,6.6,.1,rust)
  // the timber edge beam that holds the panels in, and the approach kerb
  for(const t of [-1,1])sunk(t*2.42,v,z+.04,.26,6.8,.14,timber)
 }

 // ---- LINESIDE ----------------------------------------------------------------------------------
 // A milepost on one chunk, a gradient post on the next, a relay cabinet on the one after: one small
 // thing a chunk, so a drive down the line passes something every forty-eight metres rather than the
 // same three things every forty-eight metres. Each stands on the drainage channel, which is what keeps
 // the model one object.
 {
  const t=-cable,v=(((n>>>13)%9)-4)*3.1
  const plinth=z0=>sunk(t*4.85,v,z0+.08,.72,.72,.2,concrete)
  const z=fz(v)
  plinth(z)
  const which=(n>>>17)%3
  if(which===0){                                                 // a milepost
   m.box(t*4.85,v,z+.08,.16,.16,.86,concrete)
   m.box(t*4.85,v,z+.94,.5,.1,.3,concrete)
  }else if(which===1){                                           // a gradient post
   m.box(t*4.85,v,z+.08,.14,.14,1.22,steel)
   m.box(t*4.85,v-.02,z+1.3,.9,.08,.16,concrete)
   m.box(t*4.85,v+.02,z+1.12,.66,.08,.14,concrete)
  }else{                                                         // a relay cabinet
   m.box(t*4.85,v,z+.08,.74,.56,.92,shoulder)
   m.box(t*4.85,v,z+1,.82,.64,.09,concrete)
   m.box(t*(4.85+.3),v,z+.5,.14,.3,.24,rust)
  }
 }
 return true
}
