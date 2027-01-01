// WHERE THE WATER STANDS, AND WHICH WAY IT IS RUNNING
// ---------------------------------------------------------------------------------------------------
// The world used to answer that question with a constant. `city/terrain.js` says "water sits at 0", and
// it means it literally: near any chunk with water in it the land is pulled down to zero and the chunk's
// own ground mesh, painted blue, IS the water. So every river, canal and lake in the world stood at
// exactly the same height, and a river's surface was whatever the off-road noise happened to do to it -
// measured on seed 413, the medieval river's surface wandered between -0.445 m and +0.508 m and CLIMBED
// 6.96 m in total over its 1,152 m length. It had no downstream end at all.
//
// That is backwards from how a landscape forms. Water is the thing a landscape is legible BY: rivers run
// downhill, they collect in basins, and everything built afterwards is a response to where the water
// already was. So this file decides the water first, and terrain.js brings the land to meet it.
//
// Three numbers come out of here, for any point in the world:
//
//   z     the height of the surface of the waterway at or nearest this point, metres above still water.
//         Still water - the ocean, the sound, the bay, the lakes, an oasis - is the datum, 0. Everything
//         that FLOWS is above it, and runs down to it.
//   wet   0..1, how much this point is open channel rather than bank. The water surface is level across
//         its whole width and glassy: terrain.js switches its off-road roll off by this.
//   bank  how far the ground beside the channel stands above the water: the foreshore. Without it the
//         grass is awash and the shoreline reads as the land being clipped at a height rather than as
//         the land coming down to meet the water.
//
// THE ONE WATER LEVEL. AUDIT.md, "Water is in two places at once", is the trap this file is one step
// away from at all times: a swimmer floated on a swell sheet that the painted water did not agree with
// stood 1.4 m clear of the sea. So nothing here is a second water level. terrain.js adds `z` into the
// ground itself, the painted water moves with it, and everything downstream - the mesh, what the car
// drives on, what a boat floats on, the swell in swell.js - reads the one ground and therefore agrees.
//
// DETERMINISM. Every answer is a pure function of (seed, x, y). The profile of a watercourse is worked
// out by walking its own column of chunks from its mouth, which any point along it can do for itself, so
// two neighbouring chunks produce the same water at their shared edge without talking.
import {B,zone,mod} from './world.js'

// Still water: the datum. These are at 0 and this file leaves them exactly where they were.
export const STILL=new Set(['Open ocean','The Sound','Bluewater Bay','Lake','Frozen lake','Oasis'])

// The watercourses, and what each one's channel is. `band` is the wet width across the corridor, in the
// chunk's own coordinates. `axis` is which way the corridor lies: 'u' for the north-south columns (water
// across u, flow along y), 'v' for a canal town's ditch (water across v, the street along it).
//
// THIS COMMENT USED TO SAY THE BAND WAS "read straight off world.js surface() - the one place that
// decides what is water", AND THAT IS THE FAULT IT DESCRIBES RATHER THAN A SOURCE. Nothing read it off
// anything: somebody looked at surface(), wrote 15 and 33 down here, and three other files wrote the
// same two numbers down with the same sentence above them (canal.js WATER, chocolate.js WATER,
// riverside.js WATER, lavabank.js LAVA, icefishing.js ICE - "measured out of surface()", every one).
// surface() could not be asked, because the arithmetic was spelled out inside it, per zone, six times
// over, where nothing could call it. So the widening that moved TERRAIN.platform and every waterline in
// the world with it would have moved one of seven copies.
//
// The arrow is the other way round now. `channelAt` below IS the statement, CH is the one table behind
// it, and world.js groundSurface() - the thing that decides what a wheel is on - calls it rather than
// restating it. What surface() needed and this table never said is the last three fields:
//
//   fill   what the channel holds where it is open: water, lava off a volcano, ice on a frozen river.
//   span   whether the carriageway round the chunk's rim crosses it on a BRIDGE. A river has a bridge;
//          a lava river and a frozen river do not, and a canal town's street runs beside its ditch
//          rather than over it.
//   foot   half the width of a footbridge ACROSS the channel at the middle of the chunk, where one
//          stands. Canal town alone has one (city/world.js adds the `footbridge` model at 24,24), and
//          until this was a field it was a hand-written `Math.abs(u-24)<1.5` in two places.
//
// `weir` is on the medieval river alone, and deliberately: a weir is a step, and a step in open water with
// nothing standing in it is exactly the unexplained flatness-and-cliff this update is about. riverside.js
// builds a timber weir in every chunk hydrology marks, so every step on that river has one. A chocolate
// river gets a gradient and no steps rather than steps with nothing in them.
//
// `grade` is the average fall, as a fraction - the thing that makes a river a river. Tuning references,
// after GEOGRAPHY.md's gradient budget: a river is gentler than any road beside it. A lava river is the
// steepest because it is pouring off a volcano; a canal has no grade at all, because a canal does not
// flow - it holds a level between locks, which is the one deliberate flatness this file allows itself.
//
// `g` is which watercourse a chunk belongs to, and every corridor shares one - 'flow'. That is not
// carelessness about what is in them: the corridors are continuous, and where a region of candy land
// meets one of volcano land the chocolate river runs straight on into the lava river down the same
// channel. Giving them separate groups broke the reach at that seam and left each half to find its own
// mouth, which put an 8 m cliff of standing water across it (seed 2, column -36, y=0). One channel is one
// watercourse, whatever is flowing down it. A canal town's ditch is the exception and really is separate:
// it lies across its own chunk rather than along a column, and it holds a level.
export const CH={
 'River':            {band:[15,33],axis:'u',g:'flow',grade:.0060,weir:.0078,fill:'water',span:true},
 'Frozen river':     {band:[12,36],axis:'u',g:'flow',grade:.0085,fill:'ice'},
 'Chocolate river':  {band:[15,33],axis:'u',g:'flow',grade:.0060,fill:'water',span:true},
 'Lava river':       {band:[15,33],axis:'u',g:'flow',grade:.0110,fill:'lava'},
 'Grand canal':      {band:[15,33],axis:'u',g:'flow',grade:0,lock:2.2,fill:'water',span:true},
 'Canal town':       {band:[21,27],axis:'v',g:'town',grade:0,keep:[24,2.6],fill:'water',foot:1.5},
 // The bamboo forest's channel. Same band and the same 'flow' group as every other column river, so
 // where a bamboo region meets a medieval or a candy one the water runs straight on down the same
 // channel rather than each half hunting for its own mouth - see the note above about the 8 m cliff
 // of standing water that giving them separate groups produced. A touch steeper than the medieval
 // river (0.0072 against 0.0060) because this is hill country draining off terraced slopes, and no
 // weir: like the chocolate river it gets a gradient and no steps, because a step in open water with
 // nothing standing in it is the unexplained cliff this file exists to stop.
 'Stone bridge river':{band:[15,33],axis:'u',g:'flow',grade:.0072,fill:'water',span:true},
}
// WHAT A CHANNEL ZONE HAS UNDER THIS POINT, in the chunk's own coordinates: its `fill` where the channel
// is open, 'bridge' where something crosses it, or null on the banks and in every zone that has no
// channel at all. This is the ONE statement of where a river, a canal or a flow is, and everything that
// needs to know calls it: world.js groundSurface(), which decides what a wheel is on and what the ground
// is painted; world.js park(), which slides a moored hull until its whole footprint is afloat; and
// terrain.js, which brings the land down to the water's own edge rather than to the chunk it is in.
//
// `edge` is whether the point is on the carriageway that runs round the chunk's rim, and the caller
// passes it because the caller is the one that knows how wide its road is (TERRAIN.roadEdge). The rim
// comes first everywhere: a road over a river is a bridge, and a road over a bank is a road.
//
// (A FUNCTION DECLARATION, not a const arrow, and the reason is the cycle this file sits in - world.js,
//  terrain.js and this file import each other, so whichever of the three is entered first runs the other
//  two's bodies while its own bindings are still in their temporal dead zone. A declaration is hoisted
//  and can be imported across that; a const cannot. Nothing calls this during a module body, which is
//  the other half of the same rule - `CH` itself is a const and reading it at module-body time is the
//  trap world.js's SHORE getters and alignment.js's `var natural` both record.)
//
// WHAT IT COSTS, BECAUSE groundSurface() ASKS IT OF EVERY SAMPLE IT TAKES IN SIX OF THE WORLD'S
// BIOMES AND A REFACTOR THAT COSTS FRAME TIME IS NOT WORTH HAVING. Measured, not assumed:
//
//   * the lookup is the whole of it. Asked 4,000,000 times over the zone names these biomes actually
//     contain: the old inline `z==='River'&&u>15&&u<33` chain 7.2 ns a call, this 14.9 ns, and
//     `CH[z]` ALONE with no band test at all 13.5 ns. The band arithmetic is 1.4 ns; the dictionary
//     lookup on a zone name is +6.4. (A Map.get index over the same table reads 11.5 ns and would
//     halve the difference. It is deliberately not here - see below.)
//   * end to end that is +11 ns a groundSurface call: 1,327,104 samples over 144 channel chunks of
//     three seeds, alternating between two worktrees in one process, 177 ns -> 193 ns, the refactored
//     half slower in 9 of 9 and then 9 of 11 pairs. The same harness's NULL - both halves on the same
//     tree - read -2.9% with the "after" faster in 5 of 9, so the difference is real.
//   * AND IT IS 1.7 MICROSECONDS A FRAME. tools/simbudget.mjs in the Grand canal, 55 bodies, 1,200
//     steps over 10 s: groundSurface is asked 74.4 times a STEP, against lattice's 501 and shiftTo's
//     804. At 120 steps a second that is 155 calls in a 17.4 ms frame, so +11 ns a call is 1.7 us -
//     ONE TEN-THOUSANDTH of a frame, and nothing in the city pays any of it, because a city chunk
//     never reaches the six blocks that ask.
//
// So the Map index is not here. It would buy 0.5 us a frame that nobody can feel, at the price of a
// second thing derived from CH that has to stay in step with it - which is the exact shape of the
// fault this whole function exists to remove.
export function channelAt(z,u,v,edge=false){
 const c=CH[z]
 if(!c)return null
 // (The rim road leaves first where it crosses nothing: a lava river and a frozen river have no
 //  bridge over them, so on their rim there is nothing left to work out. Moving this line ABOVE the
 //  band test did not show up in the sweep above - 5.9% one way and 9.4% the other on two runs whose
 //  own "before" medians differ by more than that. It is here because it is the clearer statement,
 //  not because it was measured to be faster, and saying so is the point: an unmeasured speed claim
 //  in a comment is the thing the next person believes.)
 if(edge&&!c.span)return null
 const across=c.axis==='v'?v:u
 if(!(across>c.band[0]&&across<c.band[1]))return null
 if(edge)return 'bridge'
 const along=c.axis==='v'?u:v
 return c.foot&&Math.abs(along-B/2)<c.foot?'bridge':c.fill
}
export const RISE_MAX=16        // no watercourse stands more than this above the sea it runs to
// (WATER_BANK and WATER_STEP, not BANK and STEP: canal.js exports a BANK and glasswater.js a STEP, and
//  two files exporting one name is a duplicate binding the moment anything imports both - a blank page
//  and a dead game, which has happened here before. tools/exports.mjs is what catches it.)
export const WATER_BANK=1.15    // the foreshore: how far the grass stands above the water beside it
export const WATER_STEP=11      // a lock or a weir drops its whole head over this many metres
export const SCAN=72            // how far along a column a reach is followed before its level saturates

const smooth01=t=>{const u=t<0?0:t>1?1:t;return u*u*(3-2*u)}
const hash=(s,i,j)=>{let h=Math.imul(s^Math.imul(i,374761393)^Math.imul(j,668265263),1274126177)
 h^=h>>>13;h=Math.imul(h,1103515245);return (h^h>>>16)>>>0}
const unit=(s,i,j)=>hash(s,i,j)/4294967296

// what a chunk is, hydraulically: a watercourse's group name, 'still', or null for dry land
const kinds=new Map
export function kindAt(seed,i,j){
 const k=seed+':'+i+','+j;let v=kinds.get(k)
 if(v===undefined){
  const z=zone(seed,i,j)
  v=CH[z]?CH[z].g:STILL.has(z)?'still':null
  if(kinds.size>60000)kinds.clear()
  kinds.set(k,v)
 }
 return v
}
const chans=new Map
export function chanAt(seed,i,j){
 // Cached, and that is not a micro-optimisation: this is called for every height sample in the world,
 // zone() is not cheap, and leaving it uncached doubled the cost of generating a cold chunk
 // (tools/perf.mjs, load-normalised perChunk 3.26 against 1.47 with this file stubbed out).
 const k=seed+':'+i+','+j;let v=chans.get(k)
 if(v===undefined){
  v=CH[zone(seed,i,j)]||null
  if(chans.size>60000)chans.clear()
  chans.set(k,v)
 }
 return v
}

// THE REACH: one continuous run of watercourse down a column, with its mouth found.
//
// A reach ends where the column stops being water - and in this world it very often stops at a tidal
// arm of the bay, because the corridors are shared: every ninth chunk column is a waterway, and which
// kind depends on the biome it is crossing. Measured on seed 413, every run of River, canal, frozen and
// chocolate river within 80 chunks of the start was 24 chunks or shorter and ended either on the bay or
// on dry land (a rail line, a dry wash). So a reach is small enough to walk end to end, and SCAN is
// several times longer than the longest one that exists.
//
// Which end is downstream is decided by the world, not by the seed: the end that opens onto still water
// is the mouth, because that is where the water can get to. A reach open at BOTH ends is tidal - it
// connects two arms of the same sea, so it lies at sea level along its whole length, which is a flatness
// with a reason. A reach open at neither end drains to whichever end the seed picks: it is a watercourse
// that sinks into its own bed, and the desert has those.
const reaches=new Map
export function reachAt(seed,i,j){
 const key=seed+':'+i+','+j;let r=reaches.get(key)
 if(r!==undefined)return r
 const g=kindAt(seed,i,j)
 if(g!=='flow'){r=null;if(reaches.size>40000)reaches.clear();reaches.set(key,r);return r}
 let j0=j,j1=j
 while(j0>j-SCAN&&kindAt(seed,i,j0-1)===g)j0--
 while(j1<j+SCAN&&kindAt(seed,i,j1+1)===g)j1++
 const lo=kindAt(seed,i,j0-1)==='still',hi=kindAt(seed,i,j1+1)==='still'
 const n=j1-j0+1
 // THE FALL ACROSS EVERY SEGMENT, each one positive, each one the business of the chunk it crosses.
 const falls=new Float64Array(n),step=new Uint8Array(n)
 for(let k=0;k<n;k++){
  const C=chanAt(seed,i,j0+k)||{grade:.006}
  if(C.lock){
   // a canal does not flow: it holds a level, and gives up its whole head at one lock. One chunk in six
   // carries one, so a pound is five or six chunks - 250 to 300 m of water you can SEE is level, and then
   // the reason why, standing in it. (GEOGRAPHY.md: flat is allowed when it is a decision.)
   if(hash(seed^0x10c4,i,j0+k)%6===0){falls[k]=C.lock;step[k]=1}
  }else{
   // a river: pools and riffles. The fall per chunk runs from a quarter of the average to one and three
   // quarters of it, so some reaches lie almost still and others run - but never, anywhere, uphill.
   falls[k]=B*C.grade*(.25+1.5*unit(seed^0x31f7,i,j0+k))
   // ...and about one chunk in seven takes its fall at a weir instead of spread along the reach
   if(C.weir&&hash(seed^0x5e18,i,j0+k)%7===0){falls[k]=B*C.weir*1.9;step[k]=1}
  }
 }
 // THE LEVEL AT EVERY NODE: how far it is, in fall, from the nearest mouth. One rule, and every case
 // falls out of it.
 //
 //   One mouth, and the water climbs away from it the whole length of the reach: a river.
 //   Two mouths, and the two climbs meet. Where they cross is a DIVIDE - and that is not a fudge, it is
 //     what a corridor crossing a watershed really holds: two rivers, running opposite ways to two
 //     different seas, with a col between them. Driving along one you watch it flow, cross a marshy flat,
 //     and watch the next one flow the other way.
 //   Two mouths and a canal, whose falls are all at locks: the same shape becomes a staircase of level
 //     pounds climbing to a summit pound, which is exactly how a canal crosses a watershed.
 //   No mouth at all - a watercourse that sinks into its own bed, as the desert's do - and the seed picks
 //     which end it drains to.
 //
 // Because every fall is positive, the level away from a mouth can only increase, and the minimum of two
 // such climbs can only be a tent. There is no arrangement of the seed that makes water run uphill.
 // THE MOUTHS. A node is one wherever the water can get OUT: the ends of the run where the column opens
 // onto still water, and anywhere along it where still water lies alongside - a river that touches a lake
 // drains into the lake, wherever along its length it touches it.
 //
 // The first version scaled the whole profile down near still water instead, which is the obvious fix and
 // is wrong in the one way that matters: scaling a climb is not a climb any more, and tools/flowline.mjs
 // measured the canal at column -72 of seed 2 running 0.81 m uphill in a single 4 m step because the fade
 // was pulling it down faster than the locks were lifting it. A mouth is a fact about the world; a fade is
 // a number multiplied into one.
 const mouth=k=>{
  if(k===0&&lo)return true
  if(k===n&&hi)return true
  for(const c of [j0+k-1,j0+k]){
   if(c<j0||c>j1)continue
   if(kindAt(seed,i-1,c)==='still'||kindAt(seed,i+1,c)==='still')return true
  }
  return false
 }
 const N=new Float64Array(n+1).fill(RISE_MAX)
 let any=false
 for(let k=0;k<=n;k++)if(mouth(k)){N[k]=0;any=true}
 // nothing drains anywhere - a watercourse that sinks into its own bed, as the desert's washes do. The
 // seed picks which end it goes to.
 if(!any)N[hash(seed^0x7a7e,i,j0)&1?n:0]=0
 // how far every node is, in fall, from the nearest mouth. Two passes, and because every fall is positive
 // the answer can only rise away from a mouth: there is no arrangement of the seed that runs water uphill.
 for(let k=1;k<=n;k++)N[k]=Math.min(N[k],N[k-1]+falls[k-1])
 for(let k=n-1;k>=0;k--)N[k]=Math.min(N[k],N[k+1]+falls[k])
 // where two climbs met, if they did: the node the water parts at
 let divide=-1,best=-1
 for(let k=0;k<=n;k++)if(N[k]>best){best=N[k];divide=k}
 if(best<=0)divide=-1
 const dir=N[n]>N[0]?-1:N[0]>N[n]?1:0
 const canal=(()=>{for(let k=j0;k<=j1;k++)if(!chanAt(seed,i,k)?.lock)return false;return true})()
 r={i,j0,j1,n,dir,divide,canal,N,step,g}
 if(reaches.size>40000)reaches.clear()
 reaches.set(key,r)
 return r
}

// The surface along a reach, from its nodes. Monotone cubic Hermite (Fritsch-Carlson) between them, so
// the profile is smooth - no terrace every 48 m where one chunk hands over to the next - and still cannot
// turn back uphill, which a plain cubic through the same points can and does. A lock or a weir is the
// exception: it is not a gradient at all, it is a step, so it takes its whole head over WATER_STEP metres and
// the pound above and below it is dead level at its ends.
function along(r,y){
 const {j0,n,N,step}=r
 const t=y/B-j0
 if(t<=0)return N[0]
 if(t>=n)return N[n]
 const k=Math.floor(t),f=t-k
 if(step[k]){
  const w=WATER_STEP/B
  return N[k]+(N[k+1]-N[k])*smooth01((f-.5+w/2)/w)
 }
 const d=i=>(i<0||i>=n)?0:N[i+1]-N[i]
 const tan=i=>{
  if(i<=0||i>=n)return 0
  if(step[i-1]||step[i])return 0             // level into a lock, level out of it
  const a=d(i-1),b=d(i)
  if(a*b<=0)return 0
  const m=(a+b)/2
  return Math.sign(a)*Math.min(Math.abs(m),3*Math.min(Math.abs(a),Math.abs(b)))
 }
 const m0=tan(k),m1=tan(k+1),h=N[k+1]-N[k]
 const f2=f*f,f3=f2*f
 return N[k]+h*(-2*f3+3*f2)+m0*(f3-2*f2+f)+m1*(f3-f2)
}

// THE CHANNEL AND ITS FORESHORE, across one corridor. Two different widths, because they answer two
// different questions and the first version conflated them into one and put a 60% wall at the water's
// edge:
//   wet   is the open channel - crisp, because a water's edge IS crisp, and because this is what stops
//         the road surface, the off-road roll and the earthworks from being applied to a water surface.
//   fore  is how far the land has come up out of the water: 0 at the edge, all of WATER_BANK by FORE metres
//         back. This is the shoreline, and it is the whole difference between land MEETING water and
//         land being clipped at the water's height.
const EASE=1.2, FORE=4
function across(C,u,v){
 const q=C.axis==='u'?u:v,[a,b]=C.band
 let wet=smooth01((q-a+EASE)/EASE)*smooth01((b+EASE-q)/EASE)
 let fore=1-smooth01((q-a+FORE)/FORE)*smooth01((b+FORE-q)/FORE)
 // a canal town's footbridge crosses its own ditch: the channel stops under it, so the bridge keeps the
 // quay's level instead of diving to the water (world.js paints 'bridge' there)
 if(C.keep){
  const [c,h]=C.keep, g=smooth01((Math.abs((C.axis==='u'?v:u)-c)-h)/1.4)
  wet*=g;fore=1-(1-fore)*g
 }
 return {wet,fore}
}

// WHERE THE WATER IS, at any point in the world. The corridors sit every ninth chunk column, so a point
// has two of them within reach at most; both are asked and the answer is blended by how near each is,
// which keeps the valley floor continuous where one watercourse hands over to the next.
// THE LEVEL DOWN ONE CORRIDOR at a point, including just past the end of a reach. That last part is not a
// nicety: a reach's head is dry land, and the first version simply had no water level there, so the level
// fell from a 16 m headwater to 0 across one chunk boundary - a 16 m cliff with the river on top of it,
// which tools/flowline.mjs caught by evaluating the field a millimetre either side of every shared edge.
// Past the head the level holds the headwater and eases out over two chunks, which is the land climbing
// away from the river rather than the river falling off the end of the world.
const OUT=2
// Resolving WHICH watercourse a column holds at a chunk is per chunk; working out how high it is at a
// point is per point. They were one function, so every height sample walked the reach cache three or
// four times over. Split, the per-chunk half is cached and the per-point half is arithmetic.
function colAt(seed,c,cj){
 const r=reachAt(seed,c,cj)
 if(r)return {r}
 for(let d=1;d<=OUT+1;d++){
  const up=reachAt(seed,c,cj-d), dn=reachAt(seed,c,cj+d)
  if(!up&&!dn)continue
  return {up:up?{v:up.N[up.n],y0:(up.j1+1)*B}:null, dn:dn?{v:dn.N[0],y0:dn.j0*B}:null}
 }
 return null
}
function colZ(L,y){
 if(!L)return 0
 if(L.r)return along(L.r,y)
 let z=0
 if(L.up){const t=y-L.up.y0;if(t>=0)z=Math.max(z,L.up.v*(1-smooth01(t/(OUT*B))))}
 if(L.dn){const t=L.dn.y0-y;if(t>=0)z=Math.max(z,L.dn.v*(1-smooth01(t/(OUT*B))))}
 return z
}

const COL=9                     // the corridors: every ninth chunk column, whatever biome it crosses
const FLAT=.062                 // the level is held exactly across the channel itself (about 27 m of it)
// One point is asked for three times over - terrain.js's under() reads it, under() hands its answer to
// holdWater, and height() hands the finished ground to holdWater again - so the last answer is kept.
// That is not a cache of the world (the answer is a pure function of the arguments); it is three calls
// at one coordinate collapsed into one.
let lsd=NaN,lsx=NaN,lsy=NaN,lastV=null
export function hydro(seed,x,y){
 if(seed===lsd&&x===lsx&&y===lsy)return lastV
 const out=hydroOf(seed,x,y)
 lsd=seed;lsx=x;lsy=y;lastV=out
 return out
}
// EVERYTHING ABOUT A CHUNK THAT A POINT INSIDE IT DOES NOT CHANGE, worked out once. terrain.js walks a
// chunk's 13x13 grid in order, so a one-slot memo on the chunk hits 168 times in 169 - and what it saves
// is the whole expensive half of this file: which watercourse each of the three nearest columns holds,
// and how near still water each of the chunk's four corners is.
let mSeed=NaN,mCi=NaN,mCj=NaN,mV=null
function chunkOf(seed,ci,cj){
 if(seed===mSeed&&ci===mCi&&cj===mCj)return mV
 const c0=COL*Math.round(ci/COL)
 mSeed=seed;mCi=ci;mCj=cj
 mV={own:chanAt(seed,ci,cj),c0,
  lo:colAt(seed,c0-COL,cj), mid:colAt(seed,c0,cj), hi:colAt(seed,c0+COL,cj),
  r00:stillRing(seed,ci,cj),r10:stillRing(seed,ci+1,cj),
  r01:stillRing(seed,ci,cj+1),r11:stillRing(seed,ci+1,cj+1)}
 return mV
}
function hydroOf(seed,x,y){
 const ci=Math.floor(x/B),cj=Math.floor(y/B),M=chunkOf(seed,ci,cj)
 // the chunk itself: a canal town's ditch is not on a column at all
 const own=M.own
 // The two corridors this point lies between. Their weights add to exactly one at every x - a smoothstep
 // is symmetric, s(t)+s(1-t)=1 - so there is no x anywhere at which the valley floor steps, and none at
 // which it dips between two watercourses of the same height. A corridor with no watercourse in it
 // contributes a level of 0, which is the old sea-level behaviour and is still continuous.
 const P=COL*B, c0=M.c0, up=x>=c0*B+B/2
 const t=Math.abs(x-(c0*B+B/2))/P
 const w0=smooth01((1-t-FLAT)/(1-2*FLAT)), wn=1-w0
 const Ln=up?M.hi:M.lo
 let z=0,near=0
 if(w0>0){z+=colZ(M.mid,y)*w0;if(M.mid)near=w0}
 if(wn>0&&Ln){z+=colZ(Ln,y)*wn;if(wn>near)near=wn}
 // A CANAL TOWN'S DITCH IS NOT ON A COLUMN - BUT ITS LEVEL STILL IS, and the short circuit that said
 // otherwise put the worst step in the world under a road.
 //
 // This used to be the FIRST thing this function did: a chunk with its own ditch returned `z: 0` and
 // never reached the blend above, whose whole point is the sentence in its comment - "there is no x
 // anywhere at which the valley floor steps". So at the one place in the world where it matters, the
 // boundary between a canal town and the country beside it, the level stepped by the whole of the
 // corridor's height. Measured, seed 4242 at the Tulip fields / Canal town boundary: hydro().z read
 // 6.201 m at x=1007 and 0.000 m at x=1008, the land is brought down to z + bank, and the ground fell
 // 5.60 m in the four metres across the chunk edge - 139.95% between two road samples 2 m apart, the
 // second worst step in tools/geography.mjs's whole sweep and the worst that is not a bridge deck.
 //
 // It is the same mistake as the breakwater's, written down in GEOGRAPHY.md as "the declared distance
 // goes in AFTER the ring search, never before it - a short circuit that is also a guard will bite".
 // That one was a distance field; this is a level field; both are read per point by a mask that turns
 // any step in them into a wall. So the ditch's own business - how much of this point is open water,
 // and the foreshore beside it - is still decided here and only here, and its LEVEL comes from the
 // same continuous blend as everything else's. Where a canal town sits ON a waterway column the
 // column's kind is 'town', which has no reach, so colZ is 0 and the level is the sea's exactly as
 // before; where it sits beside one it now stands in the same valley as its neighbour.
 if(own&&own.axis==='v'){
  const a=across(own,mod(x,B),mod(y,B))
  return {z,wet:a.wet,bank:WATER_BANK*a.fore}
 }
 const a=own&&own.axis==='u'?across(own,mod(x,B),mod(y,B)):NOCH
 // The bank stops at still water. An estuary has no bank: the river's foreshore flattens out into the
 // beach it arrives at. Leaving it standing there put 1.15 m of bank on the bay itself, which lifted the
 // ground above the level at which holdWater recognises a shore at all, which let a railway embankment
 // back in on top of it - 5.9 m of fill at a river mouth, out of one missing factor.
 const u=x/B-ci,v=y/B-cj
 const d=M.r00*(1-u)*(1-v)+M.r10*u*(1-v)+M.r01*(1-u)*v+M.r11*u*v
 // smooth01(d/RING) IS (1 - stillness): stillness is 1 next to still water and 0 away from it, and the
 // bank wants the other way round. Inlining it with one negation too few took the bank off every river in
 // the world - tools/flowline.mjs went from 686 of 708 shorelines rising to 396, which is the whole
 // reason that check counts them rather than spot-checking one.
 return {z,wet:a.wet,bank:WATER_BANK*near*a.fore*smooth01(d/RING)}
}
const NOCH={wet:0,fore:1}

// HOW NEAR STILL WATER IS, in chunks out from a chunk corner, 0..RING. A watercourse that meets the sea
// has to arrive at sea level, and so does the land around their junction. Per chunk corner and cached,
// the way terrain.js builds its shore mask, so it is continuous and costs one lookup.
const RING=2
const rings2=new Map
function stillRing(seed,ci,cj){
 const k=seed+':'+ci+','+cj;let v=rings2.get(k)
 if(v===undefined){
  v=RING
  for(let r=0;r<RING&&v===RING;r++)for(let a=-1-r;a<=r&&v===RING;a++)for(let b=-1-r;b<=r;b++)
   if((Math.max(-1-a,a)===r||Math.max(-1-b,b)===r)&&kindAt(seed,ci+a,cj+b)==='still'){v=r;break}
  if(rings2.size>40000)rings2.clear()
  rings2.set(k,v)
 }
 return v
}
export function stillness(seed,x,y){
 const ci=Math.floor(x/B),cj=Math.floor(y/B),u=x/B-ci,v=y/B-cj
 const d=stillRing(seed,ci,cj)*(1-u)*(1-v)+stillRing(seed,ci+1,cj)*u*(1-v)
  +stillRing(seed,ci,cj+1)*(1-u)*v+stillRing(seed,ci+1,cj+1)*u*v
 return 1-smooth01(d/RING)
}

// HOLD THE WATER. Given whatever the land machinery has worked out for a point, give back the same number
// everywhere except on water, where the water decides.
//
// Called twice: once inside terrain.js's under(), so a mountain or a gorge is measured against the right
// ground, and once at the very end of height(), AFTER the railway's and the airfield's earthworks. That
// second call is the point of it, and it does two things there.
//
//   A watercourse keeps its own surface. Those earthworks grade the ground to a surveyed line and knew
//   nothing about water; they were filling a chocolate river in by 2.4 m where a line crossed it, which
//   does not merely look wrong, it DAMS it - tools/flowline.mjs measured the river climbing out of the
//   fill. A railway crosses water on a bridge. It does not get to raise the river.
//
//   STILL WATER IS THE DATUM AND NOTHING MAY FILL IT. Measured over three seeds before this went in, one
//   still-water sample in eight stood more than a metre off sea level and the worst lake in the world was
//   tilted 7.7 m up at one end - a lake with a gradient. Which chunks of a lake are water and which are
//   beach is world.js's business and duplicating it here would be two sources of truth for one shoreline,
//   so this asks a different question that needs no geometry: is the ground here, BEFORE the earthworks,
//   already down at the shore's own level? If it is, and still water is near, it stays there. That holds
//   the beach as well as the water, which is right - you do not fill a beach in either.
// The ground at a point BEFORE anything graded it - terrain.js hands this over from inside under(), one
// point at a time, because it is the only place that still has it. holdWater needs it and cannot use the
// finished height: the earthworks now reach into the bays themselves, so by the time height() is done
// the "is this ground already down at the shore's own level?" question has been answered by the fill it
// is trying to detect. A bay stood 3.81 m proud at the mouth of a chocolate river that way.
// One slot, and it has to be READ AT ONCE: height() goes on to hand baseHeight to the railway's and the
// airfield's earthworks, which probe the natural ground at OTHER points along their line and overwrite
// this between the two calls. So height() takes its copy the moment baseHeight returns.
let nSeed=NaN,nX=NaN,nY=NaN,nV=0
export function natural(seed,x,y,v){nSeed=seed;nX=x;nY=y;nV=v;return v}
export const naturalAt=(seed,x,y)=>(seed===nSeed&&x===nX&&y===nY)?nV:NaN
export function holdWater(seed,x,y,g,pre=g){
 const W=hydro(seed,x,y)
 const out=W.wet<=0?g:g*(1-W.wet)+W.z*W.wet
 // (and the two must not fight: on a watercourse's own channel its surface wins outright, or the shore
 //  protection drags the last few metres of a river back up to the land it was cut out of - which flowed
 //  it uphill by 26 cm at its mouth, which is exactly the failure this whole file exists to prevent)
 const s=stillness(seed,x,y)*(1-smooth01((pre-.35)/.6))*(1-W.wet)
 return s<=0?out:out*(1-s)+pre*s
}
// the surface of the waterway at a point, on its own: what a check measures and what swell.js rides
export const waterZ=(seed,x,y)=>hydro(seed,x,y).z
// which way the water at this column is running, +1 or -1 along y, or 0 if it is not running at all
// does this chunk of the column carry a lock or a weir - a drop the water takes all at once, over WATER_STEP
// metres, rather than as a gradient? A check has to know, because a step IS a step and everything else on
// open water has to be glassy.
export function stepAt(seed,i,j){
 const r=reachAt(seed,i,j)
 if(!r||j<r.j0||j>r.j1)return 0
 const k=j-r.j0
 return r.step[k]?Math.abs(r.N[k+1]-r.N[k]):0
}
// which way the water is running across chunk j of this column: +1 along y, -1 against it, 0 where it is
// held level (a canal's pound, the flat at a divide). Read off the levels themselves, so it cannot
// disagree with them.
export function flowDir(seed,i,j){
 const r=reachAt(seed,i,j);if(!r)return 0
 const k=j-r.j0;if(k<0||k>=r.n)return 0
 const d=r.N[k+1]-r.N[k]
 return Math.abs(d)<1e-9?0:d<0?1:-1
}
