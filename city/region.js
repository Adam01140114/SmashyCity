// District decisions use world coordinates only. No dependency on the streaming order.
const names = ['Beacon Bluffs', 'Summit Market', 'Foundry Valley']
const layouts = [
  ['Sunset Strip','Old town','The Heights','Pine forest','Orchards'],
  ['Old town','The Heights','Downtown','Orchards','Sunset Strip'],
  ['Freight yards','Downtown','Freight yards','Dry lake','Old town']
]
export function mix(seed,i,j) {
  let n = seed ^ Math.imul(i,374761393) ^ Math.imul(j,668265263)
  n = Math.imul(n ^ n >>> 13,1274126177)
  return (n ^ n >>> 16) >>> 0
}
const plans = new Map()
export function region(seed) {
  if (!plans.has(seed)) {
    const n = mix(seed,13,51), kind = n%3
    if (plans.size > 64) plans.clear()
    plans.set(seed,{kind,name:names[kind],side:n&16?1:-1,crest:148+(n>>>8)%68,phase:(n>>>16)%5})
  }
  return plans.get(seed)
}
export const tutorial = (i,j) => (i===-1||i===0)&&(j===-1||j===0)

// ===========================================================================
// THE MACRO SCALE: the land a city is built on (GEOGRAPHY.md, 800-3000 m, 20-120 m)
//
// The measured problem this answers (seed 413, mean base elevation of a district over a 57 x 57
// chunk square):
//
//   Pine forest 4.5 · Downtown 4.6 · Freight yards 4.6 · Airport 4.6 · Sunset Strip 4.8 ·
//   Old town 5.2 · The Heights 7.1 · West End 7.1
//
// Two and a half metres between the lowest district and the highest. A city was a flat plate with
// different buildings on different parts of it: you could not tell, standing anywhere in it, that
// one neighbourhood was above another, because none of them was.
//
// WHY IT GOES HERE AND NOT IN terrain.js. `relief(seed,x,y)` is already the one term terrain.js
// adds to every point of the world before the shore mask, the mountains and the gorges go on
// (`under()`: `(h+relief(seed,x,y))*k+cl`). So this file already owns the district scale of the
// height field - it just only used it for one hand-placed ridge in the starting region. Putting the
// macro landform in the same function means the ground the districts are chosen from and the ground
// the car drives on are the same number by construction, and terrain.js needed no change at all.
//
// THE ORDER MATTERS, and it is the whole idea. The land is worked out FIRST, from the seed alone;
// the districts are then chosen to suit the land it found (`land()` below, read by world.js). Not
// the other way round. Nothing is offset by a constant, because a district offset by a constant is
// a plateau with vertical sides, which is not geography - the land flows between them and the
// district boundary is invisible in the ground.
//
// WHAT KEEPS IT DRIVABLE. Three octaves, the shortest 620 m, so the steepest the field can ever be
// is amp * 0.225% - about 9% at the hilliest, 3-4% typically, inside the 4-12% hillside-street
// budget with room left for the intermediate scale on top of it. Every term is C1 continuous in x
// and y, including the saturation at the top and bottom (`soft`): game.js launches a car when the
// ground's rate of climb drops by more than 1 m/s in a frame, so a KINK in the gradient of a couple
// of percent is a kerb the car takes off over, and a hard clamp on the band would have been one
// 9% kink along every basin floor in the world. `soft` reaches its floor with zero slope instead.
// ===========================================================================
const rnd=(s,i,j)=>{let h=Math.imul(s^Math.imul(i,374761393)^Math.imul(j,668265263),1274126177);h^=h>>>13;h=Math.imul(h,1103515245);return((h^h>>>16)>>>0)/4294967296}
// smooth value noise, -1..1, one random value per whole-number lattice point (terrain.js has the
// same four lines; it cannot be shared because terrain.js imports THIS file, and a cycle here would
// read an undefined export at module load)
function vn(s,x,y){
 const i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy)
 const a=rnd(s,i,j),b=rnd(s,i+1,j),c=rnd(s,i,j+1),d=rnd(s,i+1,j+1)
 return (a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v)*2-1
}
// saturates smoothly at +-1 with ZERO slope at the ends: basin floors and ridge tops come out flat
// without a kink in the ground where they begin. (A clamp is the same shape with a kink.)
const soft=u=>{const a=Math.max(-1,Math.min(1,u));return a*(1.5-.5*a*a)}
const smoothstep=t=>{const a=Math.max(0,Math.min(1,t));return a*a*(3-2*a)}
export const MACRO={
 waves:[[2400,.60],[1150,.28],[620,.12]],  // metres, share of the swell: the macro band of GEOGRAPHY.md
 amp:[16,60],                              // how high this part of the world stands up, metres
 ampWave:4800,                             // ...and over how far that changes. Long: its own slope counts too
 span:1.45,                                // stretch before saturating - how much of the land is floor or top
 rise:.10,                                 // how fast the land may climb away from the water
 quay:104,                                 // ...after this many metres of level foreshore
 reach:14,                                 // ...and how far out it is worth looking for water, in cells
                                           //    (quay + amp/rise = 664 m, which is 14 chunks)
 block:1,                                  // ...and how many chunks a cell is
 step:30,                                  // how far apart the samples that measure the local steepness are
 steep:.07,                                // a slope of this much reads as "a hillside" to the district picker
}
// the swell, -1..1 before saturation: three octaves, each on its own sub-seed so they cannot line up
function swell(seed,x,y){
 const s=seed^0x6d0a
 let t=0
 for(const [w,g] of MACRO.waves)t+=vn(s^Math.imul(w,2654435761),x/w,y/w)*g
 return t
}
// how tall the land stands up here: a very slow sweep between the two ends of MACRO.amp, so some
// parts of the world are rolling and others nearly level - the variation has to itself be varied
function amplitude(seed,x,y){
 const [lo,hi]=MACRO.amp
 return lo+(hi-lo)*(.5+.5*soft(vn(seed^0x4a11,x/MACRO.ampWave,y/MACRO.ampWave)*1.2))
}

// --- The water, and why the macro scale cannot ignore it --------------------------------------
// terrain.js multiplies everything this file returns by its shore mask - the land is brought down to
// sea level over 3 chunks wherever a chunk touching it has water in it. MEASURED, with a 40 m
// landform and no fade of its own: the median city road gained 0.44% of grade and the 90th
// percentile gained 14.3%, because a 16 m hill being multiplied to nothing over 144 m is a wall.
// City road grade went from p90 10.9% / p99 21.8% to p90 24.0% / p99 34.8%.
//
// So the landform grows from nothing AT the water over MACRO.shore chunks of its own - twice the
// mask's reach - and the two fades multiply into one long bank instead of a cliff. This is also the
// right geography: the bay runs down every ninth column of the map, so a city district is a strip of
// land between two inlets, and the land in it should rise away from the water and fall back to it.
//
// IT IS ALSO WHAT CAPS THE AMPLITUDE, and the number is worth writing down: between two inlets 432 m
// apart the land is never more than 4 chunks from water, so a landform that must reach sea level at
// both ends has about 192 m to climb in. At the 10% a hillside street can take, and with the 1.5x
// that any smooth (C1) curve costs over a straight ramp, that is 13 m - which is why the outer city
// gets about 15 m of district-scale relief and the starting city, which has no inlets through it,
// gets the full 54. Going further means widening terrain.js's shore mask for the city, which is not
// this file's to widen.
let water=null
export const useWater=f=>{water=f}
// ...and WHERE IN A CHUNK that water is, for the waters that declare a shape rather than a band
// (world.js SHORE, waterNear). The cell search below asks only "does this cell hold water", and for a
// cell that is mostly dry land the answer "yes" puts the shore up to a cell and a half closer than it
// is. city/terrain.js's own ring field has carried that correction since the bay's channel was
// measured; this is the same correction on this side of the fence, and it is injected rather than
// imported for the same reason `water` is - world.js imports this file, so this file cannot import it.
let edge=null
export const useEdge=f=>{edge=f}
// BREAKING THE CIRCLE, because this is the one thing here that can hang the game. Asking where the
// water is means asking world.js's zone(), and zone() asks the district picker, and the district
// picker asks how high the land is, which is this question again - for a hundred and forty-four
// neighbouring chunks, each of which would ask for its own hundred and forty-four.
//
// The way out is that NO DISTRICT PICK CAN EVER NAME WATER. The eight city districts and the five in
// every starting layout are all dry land; the water in a city comes from the bay column, a lake, the
// ocean and the sound, every one of which zone() answers before it ever reaches a picker. So while we
// are only asking "is this chunk water", any answer at all from the picker is as good as the right
// one - `probing()` lets the pickers return their cheap blind answer and, crucially, NOT CACHE IT.
let probe=0
export const probing=()=>probe>0
// One Map per seed, keyed by a NUMBER, and the four corners of a block fetched in ONE lookup. That is
// not premature tidying: the first version built four strings per height sample - `seed+':'+bi+','+bj`
// - and the ground is sampled a few hundred thousand times while the world streams, so it doubled the
// streaming time (7.2 s -> 14.6 s over 169 chunks) on garbage alone. Same answers, a tenth of the
// allocation.
const caches=new Map()
function cacheFor(seed){
 let c=caches.get(seed)
 if(!c){if(caches.size>24)caches.clear();c={wet:new Map(),block:new Map(),ring:new Map()};caches.set(seed,c)}
 return c
}
const KEY=(i,j)=>(i+1048576)*2097152+(j+1048576)
const isWet=(seed,i,j)=>{
 if(!water)return false
 const c=cacheFor(seed).wet,k=KEY(i,j);let v=c.get(k)
 if(v===undefined){v=!!water(seed,i,j);if(c.size>200000)c.clear();c.set(k,v)}
 return v
}
// THE SEARCH IS DONE IN 3 x 3 BLOCKS, not in chunks, and that is a measurement rather than a
// shortcut. A chunk-by-chunk ring search out to 12 chunks is 576 cells per chunk corner and cost
// several times the streaming budget of the whole world - which is pop-in, not geography. On the
// 144 m block grid the same reach is 16 cells. It is also SMOOTHER: the distance field steps by
// 144 m instead of 48 m, so its slope where it is interpolated is a third of what it was, and the
// slope of the fade is what decides whether the bank beside an inlet is a hillside or a wall. The
// cost is that one chunk of water makes its block count as water, which puts the fade a block
// further out than it strictly needs to be. Erring that way is free; erring the other way is a cliff.
function wetBlock(seed,bi,bj){
 const c=cacheFor(seed).block,k=KEY(bi,bj);let v=c.get(k)
 if(v===undefined){
  v=false
  const W=MACRO.block
  for(let a=0;a<W&&!v;a++)for(let b=0;b<W;b++)if(isWet(seed,bi*W+a,bj*W+b)){v=true;break}
  if(c.size>60000)c.clear();c.set(k,v)
 }
 return v
}
// blocks from the block corner (bi, bj) to the nearest one with water in it, 0..MACRO.shore
function ring(seed,bi,bj){
 const S=MACRO.reach,W=48*MACRO.block
 let v=S
 for(let r=0;r<S&&v===S;r++)for(let a=-1-r;a<=r&&v===S;a++)for(let b=-1-r;b<=r;b++)
  if((Math.max(-1-a,a)===r||Math.max(-1-b,b)===r)&&wetBlock(seed,bi+a,bj+b)){v=r;break}
 // a water that knows its own shape answers in metres, from this corner, and the two agree at the
 // cell edge by construction - both are a distance to the same water in units of a cell
 if(edge){const q=edge(seed,bi*W,bj*W)/W;if(q<v)v=q}
 return v
}
// the 3 x 3 neighbourhood of cell (bi, bj), in one cached entry - the B-spline below reads nine
const neigh=new Map()
function patch(seed,bi,bj){
 const c=cacheFor(seed).ring,k=KEY(bi,bj);let v=c.get(k)
 if(v===undefined){
  v=[];for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)v.push(ring(seed,bi+a,bj+b))
  if(c.size>60000)c.clear();c.set(k,v)
 }
 return v
}
// metres to the nearest water - a QUADRATIC B-SPLINE over the cell grid, not a smoothstepped bilinear,
// and that is the difference between a drivable hill and a trampoline. Measured on the macro term
// alone, over 250 km of straight line at 30 m/s with game.js's own launch rule: smoothstepped bilinear
// on 48 m cells threw the car 2.96 times a km (the terrain before any of this did 1.3). The cause is
// not the slope, it is the CURVATURE: a smoothstep turns a one-cell step in the distance field into a
// second derivative of 6/cell^2, the ground mesh reads one height every 4 m, and 5% of grade appearing
// between one facet and the next is a kerb at 108 km/h. A quadratic B-spline spreads the same step
// over two cells with a second derivative of 2/cell^2 - a third as much - and it is still C1 across
// every boundary. 0.06 launches a km, at full 48 m resolution.
const bspline=t=>[.5*(1-t)*(1-t),.5+t-t*t,.5*t*t]
function reach(seed,x,y){
 const BLOCK=48*MACRO.block
 const px=x/BLOCK-.5,py=y/BLOCK-.5
 const bi=Math.floor(px),bj=Math.floor(py),r=patch(seed,bi,bj)
 const wx=bspline(px-bi),wy=bspline(py-bj)
 let d=0
 for(let a=0;a<3;a++)for(let b=0;b<3;b++)d+=wx[a]*wy[b]*r[a*3+b]
 return d*BLOCK
}
// HOW MUCH OF ITS HILL THIS POINT IS ALLOWED, 0..1 - a cone, not a fixed-length fade, and the
// difference is the whole result. A fixed fade long enough to be safe under a 60 m hill left the
// outer city with 0.9 m of relief at the median, because the bay runs down every ninth column and
// almost nowhere is more than two chunks from water. A cone instead CLIMBS AT A FIXED GRADE away
// from the water and stops when it reaches the hill's full height: near an inlet the land rises as
// steeply as a hillside street may, which is as much as it can have; far inland it simply arrives at
// the top. Low country reaches its full height a few chunks from the shore; a 60 m massif takes most
// of a kilometre, which is also how real ground behaves.
// ...and it starts AFTER a strip of level foreshore (MACRO.quay). terrain.js's own shore mask
// multiplies this whole file's answer down to nothing over its first three chunks, and the steepest
// part of that mask is about a chunk and a half out - so a hill that has already got off the ground
// by then is multiplied into a wall there however gently it climbs. Holding it at nothing until the
// mask has mostly finished is worth more than any amount of care with the slope afterwards. It is
// also what a waterfront looks like: a flat quay, a flat first street, and then the ground starts
// to go up.
// `soften` is that start with the corner taken off. A plain max(0, d-quay) is a kink of 1.5*rise in
// the ground - 9% at rise 6% - and game.js launches a car over a kink of 3.3%.
const soften=(w,e)=>w<=0?0:w*smoothstep(w/e)
const cone=(seed,x,y,amp)=>soft(MACRO.rise*soften(reach(seed,x,y)-MACRO.quay,96)/amp)
// The same cone WITHOUT its floor, so it goes negative out over the foreshore. Nothing is built from
// this - it is what the district picker sorts by, and it exists because the real height cannot sort
// the foreshore at all: four city blocks in five come out at exactly 0 m of macro hill (the bay runs
// down every ninth column and the level quay is 104 m wide), so a picker reading height alone has no
// opinion about four fifths of the city. This number keeps going down as the water gets closer, so a
// waterfront block, a block one street back and a block at the top of the rise are three different
// places to it. Where the land does stand up, it is the height, to the centimetre.
const slant=(seed,x,y,amp)=>soft(MACRO.rise*(reach(seed,x,y)-MACRO.quay)/amp)
function slantProbe(seed,x,y,amp){probe++;try{return slant(seed,x,y,amp)}finally{probe--}}

// THE LAND, 0..1: 0 is a valley floor, 1 is the top of a ridge.
export function level(seed,x,y){return .5+.5*soft(swell(seed,x,y)*MACRO.span)}
// the hill, in metres, before the water is allowed to take it down again
export function swellHeight(seed,x,y){return amplitude(seed,x,y)*level(seed,x,y)}
// the macro landform in metres, as the ground really is. Never negative: terrain.js multiplies this
// by its shore mask and adds it to a height measured up from sea level, so a negative term would
// drown the land.
export function landform(seed,x,y){const a=amplitude(seed,x,y);return a*level(seed,x,y)*cone(seed,x,y,a)}
// ===========================================================================
// A HANDOVER WHOSE RUN FOLLOWS THE DROP (GEOGRAPHY.md, the gradient budget)
//
// Every hand-authored region in this world - the pass, the divide, the mesa, the frontier road, the
// valley - ends by fading its own profile into whatever the field around it says, over a FIXED
// distance: 36 m at the pass's gates, 90 m at the divide's, 85 m at the frontier's ends, 38 and 80 m
// at terrain.js's own seam flattens. A fade is a gradient. A smoothstep's steepest point is 1.5 times
// its average, so a fade covers `drop` metres over `run` at 1.5*drop/run at its worst, and while the
// country outside a region stood at 2-5 m and the region's own road at 12, every one of those runs
// was right.
//
// The macro landform above left 15-40 m of country standing outside the same seams and did not touch
// one of those numbers, so every one of those fades became a wall. It is the same fault earth.js
// valleyHeight() already had and already fixed - a 52 m ease that was correct until 15-19 m of
// country appeared outside the valley mouth and drove the road in at 46% of grade - and it wants the
// same answer wherever it occurs rather than one more special case.
//
//   join(drop,run)   how long that fade has to be for this drop: never shorter than it was, so a
//                    region over gentle country is EXACTLY the region that has always shipped, and
//                    one that now has a mountain outside its gate takes as long to come down as the
//                    gradient budget allows.
//
// LEAN is the gradient a handover itself is allowed to reach. It sits at the top of GEOGRAPHY.md's
// "exceptional steep street" band (12-20%) and not in the middle of it on purpose: these are mountain
// passes and mesa roads, a gentler lean would flatten hundreds of metres of country on both sides of
// every seam to buy margin no check asks for, and a pass that tops out at 19% is a better road than
// one at 8%. Raise the drama by raising the land, never by shortening a handover.
//
// TWO THINGS IT IS NOT, both measured the hard way (see the account in GEOGRAPHY.md):
//
//  - It is not a cure for a steep NEIGHBOUR. Lengthening a fade cuts the handover's own gradient and
//    at the same time exposes more of the ground it fades into; where that ground is itself steep (a
//    shore bank out of a bay at a region's gate) a longer run is WORSE, and a shorter one buys the
//    centre line at the price of a step on the boundary street beside it.
//  - It needs a drop that varies SLOWLY with position. `run` appears inside the fade, so the fade
//    carries a term in d(run)/dx; hand it a drop built from 19-76 m peaks and the fade swings by
//    hundreds of metres inside one hillside. city/divide.js is that case and does not use this.
export const LEAN=.19
export const join=(drop,run)=>{const r=1.5*Math.abs(drop)/LEAN;return r>run?r:run}
// What the land is like here, for whoever is deciding what to build on it:
//   t      metres: the hill under this point, going NEGATIVE out across the level foreshore so that
//          the flats can still be told apart (see `slant`). -10 is a quayside, +25 is well up a hill
//   grade  the hill's own gradient, as a fraction (0.06 = 6%) - a road straight up it climbs this
//   s      0..1, how much of a hillside that is (1 at MACRO.steep and above)
//   h      the hill in metres, never negative - the ground as it is really built
// It reads the ground AS IT WILL BE BUILT, water fade included, which is why `probing` above exists.
// The first version read the hill before the fade and the districts came out in the wrong order -
// a block picked for high ground next to an inlet is not high ground, it is a beach.
// Sampled on MACRO.step rather than differentiated at a point: the district picker wants the slope
// of the HILL, not of whatever the ground is doing in the last few metres.
export function land(seed,x,y){
 const d=MACRO.step,at=(px,py)=>{const a=amplitude(seed,px,py);return a*level(seed,px,py)*slantProbe(seed,px,py,a)}
 const t=at(x,y),up=v=>Math.max(0,v)
 // the slope of the GROUND, which is the clamped one: out on the level foreshore `t` is still
 // sliding downwards towards the water, and a quay is not a hillside however fast the number falls
 const gx=(up(at(x+d,y))-up(at(x-d,y)))/(2*d),gy=(up(at(x,y+d))-up(at(x,y-d)))/(2*d)
 const grade=Math.hypot(gx,gy)
 return {t,grade,s:Math.min(1,grade/MACRO.steep),h:up(t)}
}
// ===========================================================================

export function district(seed,i,j) {
  if (skyBlock(seed,i,j))return "Pine forest"
  if (tutorial(i,j)) return i===0?'Bluewater Bay':'Sunset Strip'
  if (Math.max(Math.abs(i+.5),Math.abs(j+.5))>9) return null
  const {kind,side,phase}=region(seed)
  const across=side===1?i:-1-i
  if (kind===0 && i===0) return 'Bluewater Bay'
  if (j>=1 && j<=3 && (i===0||i===-1)) {
    if (kind===0) return 'Sunset Strip'
    return kind===1 ? (j===2||across===0?'Old town':'The Heights') : 'Freight yards'
  }
  const row=Math.floor((j+phase)/3)
  const col=Math.floor((across+Math.round(Math.sin(row+phase)*1.6))/3)
  // The land first, then what gets built on it (`suit`, world.js): the layout still decides WHICH
  // five districts this region is made of and the seed still decides the mix, but which of the five
  // lands on this block is decided by whether the block is a valley floor, a hillside or a ridge.
  return pick(layouts[kind],seed,i,j,mix(seed,col,row))
}
// (set by world.js, which owns what belongs on what kind of ground. region.js must not import it:
//  world.js imports region.js, and the cycle would read this before it existed.)
let suit=null
export const useSuit=f=>{suit=f}
export function pick(options,seed,i,j,h){
  return suit&&!probing()?suit(options,seed,i,j,h):options[h%options.length]
}

export function relief(seed,x,y) {
  // the hand-placed ridge behind the starting town, as it was
  let r=0
  if (Math.abs(x)<=425 && Math.abs(y)<=440) {
    const {kind,side,crest}=region(seed)
    const ridge=(center,width)=>Math.max(0,1-((x-center)/width)**2)**2
    const rise=Math.max(0,1-((Math.abs(y)-crest)/Math.min(crest-48,130))**2)**2
    if (kind===0) r=14*ridge(-114,126)*rise
    else if (kind===1) r=13*ridge(38*side,228)*rise
    else r=11*(ridge(132,130)+ridge(-132,130))*rise
  }
  return r+landform(seed,x,y)
}
// A two-way winding avenue leaving the first junction. Both ends meet real crossroads.
export function bypass(seed,i,j) {
  if (j<1 || j>7 || Math.abs(i)>2) return 0
  const {side,phase,kind}=region(seed)
  let column=0
  for(let row=1;row<=j;row++){
    const dir=(kind===0?-1:side)*(((row-1+(kind===0?0:phase%2))%4)<2?1:-1)
    if(row===j)return i===Math.min(column,column+dir)?dir:0
    column+=dir
  }
}

// Reserve the corridor opposite the winding starter avenue.
export function skyColumn(seed){
  const p=region(seed)
  return p.kind===0||p.side<0?1:-2
}
export const skyBlock=(seed,i,j)=>j>=1&&j<=8&&(i===1||i===-2)&&i===skyColumn(seed)
export function skyX(seed,y){
  const t=Math.max(0,Math.min(1,(y-56)/368)),p=region(seed)
  return skyColumn(seed)*48+24+p.side*(7+p.phase*.65)*Math.sin(Math.PI*t)**2*Math.sin(Math.PI*4*t+p.phase)
}
