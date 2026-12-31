import {ROAD_EDGE} from './roadwidth.js'
import {rng} from './physics.js'
import {placeOf} from './places.js'
import {mix} from './region.js'
import {project} from './alignment.js'
import {standing,snowAt} from './alpine.js'
import {SNOWS,DESERTS,VOLCS,CANDIES,MILS,MEDS,WINDS} from './world.js'
// whether this chunk's streets carry a kerb - asked of the file that builds it, so there is one
// answer to that question in the project rather than two (city/curb.js kerbed)
import {kerbed} from './curb.js'
// the height of standing water at a point, from the file that decides it - the same authority
// city/riverside.js asks, so the bank and the verge cannot disagree about where the water is
import {hydro} from './hydrology.js'
const B=48

// The side of a country road.
//
// Towns got kerbs, bins, parked cars and street furniture (city/curb.js). Out of town the verge was
// bare: tarmac, then grass, then whatever the region grows, for mile after mile. Nothing marked the
// road as a made thing that somebody built and maintains, and nothing led the eye along it.
//
// So: a line of poles carrying wire down one side, and marker posts down the other. Both are what you
// actually look at from a car for most of a drive - the poles give the road a spine and a sense of
// speed as they go by, and they carry on over the hill, which is the whole point of them.
//
// Where the road is: rural chunks that are on the road grid have one down their west edge - checked
// against the world, 21 of 21 once the lakes, landmarks, overlays and highways are left out. The
// carriageway is 6.6 m either side of the chunk edge (TERRAIN.roadEdge), so the verge is just past it.
// Two poles a chunk, twelve metres in from each end: the span is twenty-four metres whether the next
// pole is in this chunk or the next one, and both stand well clear of the cross street that runs along
// the chunk's other edge. (The first attempt put one at six metres, which is inside that road - the
// check caught it standing in the carriageway of an Orchards lane.)
const EDGE=ROAD_EDGE, SPAN=24    // metres: half the carriageway (city/alignment.js), and the gap between poles
// WHERE THE TELEGRAPH LINE RUNS, AND HOW MUCH ROOM A BUILDING NEEDS TO KEEP OFF IT. The line is 2.6 m
// behind the kerb (`u` below, which reads this), a pole is 0.46 m across and clear() keeps 0.7 m round
// one. A hand-composed village layout that wants to leave the line alone needs its CENTRE this far in
// from the chunk edge, and it is exported so city/world.js can ask rather than guess: a house typed as
// a chunk coordinate is a house that walks onto the wire the next time the carriageway moves, which is
// exactly what happened on Dec 30 2026 and what the bound below was lowered for.
export const POLE_BACK=2.6, POLE_W=.46, POLE_PAD=.7
export const offPoleLine=w=>ROAD_EDGE+POLE_BACK+(POLE_W+w)/2+POLE_PAD
const POLES=[12,36]
// A viewpoint needs a view. Measured against the world, then tuned by counting what came out: at 18 m
// of fall there were two lay-bys in three worlds, which is not worth the code; at 13 there are fifteen,
// about five a world. Below 11 the number stops moving, because what limits it then is finding a clear
// spot rather than finding a view.
export const VIEW=13
// Whether the chunk at (i, j) is one of the spots a lay-by goes: it has the view, and it is every
// other chunk of however far the view runs back down the road. Pure, and taking the chunk rather than
// a block, so a chunk can ask the same question about its neighbours.
// (BACK is how far down the road this walk is willing to look, and it is a cost limit: every step
//  is a vista(), which is seven ground samples. The parity below is what thins a row of viewpoints
//  to every other chunk, and while the walk finds the start of the run it does that exactly - `back`
//  is j minus the run's first chunk, so it alternates with j. STOPPING AT THE LIMIT MAKES IT STOP
//  ALTERNATING: every chunk of a run longer than BACK reports the same number, so every chunk of it
//  is "even" and takes a lay-by, which is a row of them 48 m apart - a car park, which is exactly
//  what tools/verge.mjs calls it. It only showed once the land started rolling far enough for a view
//  to run twelve chunks (seed 9001, column 6, j 27 to 34: eight chunks in a row all wanting one).
//  Past the limit the run's start is not known, so the parity falls back to the chunk's own, which
//  alternates by construction however long the run is. The two rules meet safely: the chunk below a
//  capped one reports BACK-1, which is odd, so it never takes one either way.)
const BACK=12
export function wants(seed,i,j,groundAt){
 const spot=(a,b)=>project(seed,a*B+EDGE+5.2,b*B+24)
 const [vx,vy]=spot(i,j)
 if(vista(seed,vx,vy,groundAt)<VIEW)return false
 let back=0
 while(back<BACK){
  const [px,py]=spot(i,j-back-1)
  if(vista(seed,px,py,groundAt)<VIEW)break
  back++
 }
 return back<BACK?back%2===0:((j%2)+2)%2===0
}
export function vista(seed,x,y,groundAt){
 const h=groundAt(seed,x,y)
 let low=h
 for(let d=40;d<=220;d+=30)low=Math.min(low,groundAt(seed,x+d,y))
 return h-low
}

// project() of an absolute point - and never the chunk's own `aligned` flag, which is what city/curb.js
// branches on. project() consults the street lattice at the point it is given and returns the point
// unchanged where there is none, so it is already the identity on an unaligned chunk; branching on the
// *asking* chunk's flag instead is what put an 18 cm kink in the wire where an aligned chunk met an
// unaligned one. Asked this way both poles work out the same point and the line joins with no seam.
const at=(seed,b,u,v)=>project(seed,b.x+u,b.y+v)
// Room for a thing of this size at this spot. The first version took only a pad and measured against
// the *other* item's half width, the way city/curb.js does for parked cars - which is fine for a bin
// and wrong for a six-metre fence section, because the section can clear the other item's centre by a
// metre and still have three metres of itself inside a barn. One did. Both sizes go in now.
// ...and the KERB is not something to make room for. city/curb.js now lays a kerb, a gutter channel
// and a retaining wall down the roadside as long thin items flagged `pave`, and this test is
// axis-aligned: a 17 m run beside a road refuses everything in a band as wide as the run is long.
// The zone sign is 5.4 m across and stands 3.4 m behind the kerb line - it does not touch the kerb
// by 40 cm, and the half-widths plus this pad refused it anyway, so 13 of 14 district signs in a
// 361-chunk sweep stopped being placed. They are flat strips at known lines that nothing on the
// verge stands in; skipping them puts every one of those props back.
const clear=(b,x,y,w,l,pad=0)=>!b.items.some(o=>!o.gone&&!o.pave&&
 Math.abs(x-o.x)<(w+o.w)/2+pad&&Math.abs(y-o.y)<(l+o.l)/2+pad)
// NOTHING THIS FILE PLACES MAY STAND IN A JUNCTION, and the junction at each end of a chunk is as deep
// as the road is wide. Everything here is positioned (u across the road, v along it) in chunk
// coordinates: the ACROSS offsets were all written as EDGE + something and widened by themselves, but
// the ALONG ones are bare numbers - a zone sign at 7, bus stops tried at 30, 20 and 40, roadside
// buildings at 30, 14, 40, 22, 36 and 9. On a 19.8 m carriageway the mouths reach 9.9 m and 38.1 m, so
// the 7, the 9 and the 40 are all inside one. One guard at the one door rather than six edited lists,
// and it is the item's CENTRE that has to clear the mouth - which keeps every candidate in every list
// at the old 6.6 m half width, so this filters nothing that used to be placed.
const offJunction=along=>along>EDGE+.4&&along<48-EDGE-.4
// AND FOR A SET-PIECE, THE WHOLE THING CLEAR OF THE TWO CROSS STREETS, not just the point it is
// pinned to. The SETBACK below is bounded by the room that really exists (`maxBack`, and the account
// there of a barn whose far wall ended up in the road on the other side); the position ALONG the road
// never was, so a 5.6 m log stack offered at along = 36 put 0.7 m of itself over the far kerb, and
// then at 14 lay across the cross street's pavement. tools/footway.mjs found exactly one, which is
// how a fault one number wide usually presents.
// The clearance is the piece's OWN setback - `EDGE + 6`, from the line below - so a thing stands the
// same distance back from all four of its chunk's roads instead of from one of them. 24 joins the
// list because that leaves a 16.2 m window for the centre and a roadbarn is 13.2 m long: without it
// the biggest set-piece in the countryside could not be placed anywhere at all. It is appended, so
// every piece that already had somewhere to stand still stands there.
const SET_BACK=EDGE+6
const roomAlong=(along,len)=>along-len/2>SET_BACK&&along+len/2<48-SET_BACK

export const roadside=b=>!!b.rural&&!b.lake&&!b.landmark&&!b.over&&!b.secret&&!b.hw&&!b.hw2&&!b.bw&&
 !b.merge&&!b.trail&&!b.vines&&b.pass==null&&!b.neighborhood

export function vergeIn(seed,b,groundAt,zoneAt){
 if(!roadside(b))return b
 // Snow lies on what is standing in it, not only on the ground round it. A region that is snowy at any
 // height (SNOWS - the snowfields have their own white ground whatever the altitude) or a spot above
 // the snow line (city/alpine.js) gets a cap on everything put down here.
 const snowy=SNOWS.includes(b.zone)||snowAt(groundAt(seed,b.x+24,b.y+24),b.x+24,b.y+24)>.35
 // Nothing in dry country is baled, because nothing in dry country grows enough to bale. The gate and
 // its post box stay - a desert ranch has both - but the stack of hay beside them was the farmland
 // default turning up in the Dune sea, the Pyramids and the dry washes, which is the same mistake as
 // songbirds over a lava field.
 const volc=VOLCS.includes(b.zone),desert=DESERTS.includes(b.zone),dry=volc||desert
 const candy=CANDIES.includes(b.zone)
 const mil=MILS.includes(b.zone)
 // Castle, Village, Fields, Oak wood - 1,206 chunks of it, edged with 4,888 sections of modern wooden
 // field fencing, because every country that is not desert, lava, sweets or army inherits the farmland
 // default. Same for the 928 chunks of Dutch polder: tulip fields, windmills and canal towns behind a
 // fence that belongs in a different country.
 const med=MEDS.includes(b.zone)
 const wind=WINDS.includes(b.zone)
 // Where the country changes its name, say so. The world is full of good names - Vermilion Narrows,
 // Glasswater Falls, Cathedral Woods - and every one of them only ever appeared in the corner of the
 // screen. On a sign at the edge of the road they become somewhere you arrived at, and the name of the
 // place beyond the next hill is a reason to keep going. The zone is a pure function of the chunk, so
 // the boundary is simply where this chunk's name differs from the one behind it; one post carries the
 // name ahead on the face you meet and the name behind on the other, like the gantries on the
 // expressway (city/roads.js).
 // NOTHING THIS FILE PUTS ON THE VERGE STANDS IN WATER - one guard at the one door, the way offJunction
 // above is one guard for the junction mouths. Everything here is positioned ACROSS the road off EDGE,
 // so widening the carriageway marched the whole file 3.3 m outward on both sides, and on the chunks
 // where the water is a fixed band that was 3.3 m INTO IT:
 //   - the field boundary runs at EDGE + 8.4, which was 15.0 m - exactly the waterline of a River or
 //     Frozen river chunk, whose channel is the band 15 to 33 m (city/riverside.js WATER) - and is now
 //     18.3 m, three metres out in the river. 1,411 sections of dry stone wall down the middle of the
 //     water, eleven of them inside the weir and more inside an ice hut and a boardwalk
 //     (tools/planted.mjs); and because nothing placed later may overlap them, they are also what
 //     stopped the river's own rapids and mill race from EVER being placed (tools/catalogue.mjs).
 //   - the marker-post line runs at 48 - EDGE - 1.5, which was 39.9 m and is now 36.6 m. The canal
 //     town's canal runs the other way - east-west, centred on v 24 - so the post at v 24 went into
 //     the water, and a 7 m cruiser will not berth within reach of it: 82 of the 321 canal-town chunks
 //     lost their boat and tools/canal.mjs read 49 where it wants more than 64.
 // Probed across the item's own box and not only at the point it is pinned to, which is the rule
 // city/riverside.js's marsh planting already follows, and against hydrology.js - the file that decides
 // where the water is - so the verge and the bank cannot hold two opinions about it.
 // `wet` first, THEN the level. A point with no watercourse under it reports a surface of 0, so testing
 // the level alone calls any ground at or below zero "water" - which made a flat synthetic chunk at
 // height 0 (tools/verge.mjs's own unit probe) come out as a chunk entirely under water and take
 // nothing at all.
 const dry0=(x,y)=>{const W=hydro(seed,x,y);return !(W.wet>0)||groundAt(seed,x,y)>W.z+.15}
 const free=(x,y,w,l,pad=0)=>clear(b,x,y,w,l,pad)&&dry0(x,y)&&
  [-1,1].every(k=>dry0(x+k*Math.max(0,w/2-.3),y)&&dry0(x,y+k*Math.max(0,l/2-.3)))
 const here=zoneAt&&zoneAt(seed,b.i,b.j),back=zoneAt&&zoneAt(seed,b.i,b.j-1)
 if(here&&back&&here!==back){
  const [sx,sy]=at(seed,b,EDGE+3.4,EDGE+.4)
  if(free(sx,sy,5.4,.5,.6))
   b.items.push({type:'zonesign',snow:snowy,owner:b.id,id:b.id+'/z'+b.items.length,x:sx,y:sy,w:5.4,l:.5,h:4.2,
    g:groundAt(seed,sx,sy),block:true,mat:'metal',txt:[here,back]})
 }
 const r=rng(mix(seed^0x7e46,b.i,b.j))
 // One side carries the wire, the other the posts, and which is which is settled per chunk column so
 // the line does not hop across the road halfway along it.
 const side=mix(seed^0x15e,b.i,0)&1?1:-1
 const u=EDGE+POLE_BACK
 for(const v of POLES){
  const [x,y]=at(seed,b,u,v)
  const g=groundAt(seed,x,y)
  if(!free(x,y,.46,.46,.7))continue
  // Each pole carries half a span each way, ending at the true midpoint - which both poles can work
  // out, because everything here is a function of position. Where the line goes on, the two halves meet
  // exactly; where the run ends, the wire stops in mid-span and reads as a line going out of sight,
  // rather than as a cut cable hanging off the last pole.
  const [nx,ny]=at(seed,b,u,v+SPAN),[bx,by]=at(seed,b,u,v-SPAN)
  b.items.push({type:'linepole',snow:snowy,owner:b.id,id:b.id+'/w'+b.items.length,x,y,w:.46,l:.46,h:8.4,
   g,block:true,mat:'wood',side,style:r()<.22?1:0,
   nx:nx-x,ny:ny-y,nz:groundAt(seed,nx,ny)-g,
   px:bx-x,py:by-y,pz:groundAt(seed,bx,by)-g})
 }
 // Somewhere to pull over where the road has earned it: a wall to lean on, a bench, and one of the
 // coin telescopes from the headlands. The point of a view is that somebody built a place to look at
 // it from - an empty verge over a drop is just a verge.
 // A LAY-BY IS WHERE YOU PULL OFF A COUNTRY ROAD, AND A KERBED STREET HAS NOWHERE TO PULL OFF.
 //
 // `b.rural` reads like "country" and is not: world.js sets it for The Heights, the Orchards, the
 // Pine forest and the Dry lake as well as for the themed biomes - and those four have a city street
 // grid with a kerb, a gutter and two car widths of pavement down every edge (city/curb.js). The
 // lay-by stands 11.8 m out from the chunk edge, which on such a street is the planted verge, and it
 // is 2.2 m wide, so it lapped over the back of the footway: tools/footway.mjs found a 9.4 m stone
 // wall and a coin telescope standing on the pavement of a Heights street. Nothing else this file
 // puts down is in that position - a pole, a sign or a post box ON a pavement is street furniture
 // and belongs there - but a lay-by is a piece of road, and a piece of road across the footway is
 // not furniture, it is an obstruction.
 //
 // The test is `kerbed()`, imported from the file that BUILDS the kerb, so there is one answer to
 // "does this street have a kerb" rather than two that can drift apart. On seed 413 it takes the
 // lay-bys off the 118 Heights chunks, the 96 Pine forest, the 10 Orchards and the 9 Dry lake, and
 // leaves every one in the open country the feature was written for.
 if(!kerbed(b)){
  let vx,vy,room=false,spot=24
  // the lay-by is 9 m long, so with both sizes measured honestly it often does not fit at the middle
  // of the chunk; it tries either side of that before giving up
  for(const along of [24,17,31].filter(offJunction)){
   ;[vx,vy]=at(seed,b,EDGE+5.2,along)
   if(free(vx,vy,2.2,9.4,1.1)){room=true;spot=along;break}
  }
  // A ridge runs both ways. Thinning only along the road left three lay-bys 48 m apart across three
  // neighbouring columns of the same escarpment, which is the same car park turned sideways: the
  // westernmost of a row takes it.
  if(room&&wants(seed,b.i,b.j,groundAt)&&!wants(seed,b.i-1,b.j,groundAt)){
   b.items.push({type:'vista',snow:snowy,owner:b.id,id:b.id+'/v'+b.items.length,x:vx,y:vy,w:2.2,l:9.4,h:.95,
    g:groundAt(seed,vx,vy),block:true,mat:'stone'})
   let scope=null
   // THE TELESCOPE STANDS BESIDE THE LAY-BY IT BELONGS TO. These three offsets used to be absolute
   // positions along the chunk - 19.5, 28.5, 16 - while the lay-by itself had moved to 17 or 31 to
   // find room. A lay-by at 31 with its telescope at 19.5 is 11.5 m away, which is across the next
   // two parking bays and out of sight of the view it is pointed at; tools/verge.mjs measures the
   // gap at 9 m and found ten of them in three worlds. Offsets from the lay-by's OWN position
   // cannot come apart from it however far it had to move.
   // A TELESCOPE IS 0.8 m ACROSS AND HAS NOWHERE IT MUST BE, so it looks harder than it used to before
   // giving up. It tried three spots at one distance back from the kerb, which was enough while that
   // distance was 10.2 m; the carriageway widening moved it to 13.5 m, into ground the biome layouts
   // have already furnished, and the count over three worlds fell from 9 to 5. It is the same squeeze
   // the telegraph poles take - but a pole is pinned to the wire's lattice and this is not, so this
   // one can simply be looked for properly.
   for(const back of [3.6,5.4,2.4]){
    for(const d of [-4.5,4.5,-8,8,-2,2,-11]){
     const along=Math.min(48-EDGE-.4,Math.max(EDGE+.4,spot+d))
     const [tx,ty]=at(seed,b,EDGE+back,along)
     if(free(tx,ty,.8,.8,.6)){scope=[tx,ty];break}
    }
    if(scope)break
   }
   if(scope)b.items.push({type:'viewer',owner:b.id,id:b.id+'/t'+b.items.length,x:scope[0],y:scope[1],w:.8,l:.8,h:1.7,
    g:groundAt(seed,scope[0],scope[1]),block:true,mat:'metal'})
   else b.items.pop()   // no room for the telescope: a lay-by with nothing to look through is not one
  }
 }
 // ROADSIDE SET-PIECES - the plan's Stage C.
 //
 // Measured before writing any of it: an Old town chunk carries 30.3 items across 32 kinds, a
 // Cathedral Woods chunk 6.3 across 2, and Twin Forks 1.5 across 2. The countryside is not empty -
 // it has pines, posts, drystone, fences - but almost nothing in it was PUT there by anyone. A road
 // through farmland with no barn on it is scenery; a road with a barn, a stack of logs and somebody's
 // dead car in the hedge is a place where people live.
 //
 // One per chunk at most, well back from the carriageway, and only where the country suits it: a barn
 // and a produce stall belong on farmland, a log stack and a fire lookout in the woods, and a car
 // nobody came back for can rust almost anywhere that is not desert or lava.
 // NAMES. Every one of these is prefixed or compounded, and that is not decoration. The first
 // version called them barn, logpile, lookout, stall and wreck - and FOUR of those five already
 // existed elsewhere in the world: 'barn' in eight files, 'stall' in twelve, 'lookout' in three,
 // 'wreck' in one. The sweep said 175 stalls where only 53 had been placed, which is how it was
 // caught: the count included every market stall in every city. Taking a name that is already in use
 // does not error - it quietly means something else, somewhere you are not looking. The warning is
 // forty lines below this one, about 'fence', and I walked straight into it anyway.
 if(!mil&&!candy){
  const wooded=/forest|wood|pines|cedar|redwood|cypress|hollow/i.test(b.zone||'')
  // FARM MEANS FARM. The first version read it as "not desert and not wooded", which is most of the
  // world: looked at one of the new windpumps and found it standing on a MOUNTAIN, with others in a
  // snow village. city/places.js already answers this question precisely and is used by the traffic
  // and the clothing, so it answers it here too.
  const farm=placeOf(b.zone)==='farm'
  const pick=[]
  if(farm){pick.push('roadbarn','roadbarn','farmstall','silo','windpump')}
  if(wooded){pick.push('logstack','logstack','firetower')}
  // MOST COUNTRY ROADS ARE NEITHER - 1060 of 1639, once farm means farm and wood means wood. They
  // were left with nothing but the rusting car, which came out as 62% of every set-piece in the
  // world: the countryside would have been one thing repeated. Cut wood and a roadside stall are
  // plausible on any country road, so they fill it without needing anything new drawn.
  if(!farm&&!wooded)pick.push('logstack','farmstall')
  if(!dry)pick.push('hedgewreck')
  if(pick.length){
   const q=rng(mix(seed^0x5ce9,b.i,b.j))
   // sparse on purpose: about one roadside piece every four or five chunks, so meeting one is an
   // event rather than wallpaper
   if(q()<.22){
    const kind=pick[(q()*pick.length)|0]
    const size={roadbarn:[9.4,13.2,6.6],farmstall:[3.2,2.4,2.6],logstack:[2.4,5.6,1.9],
     firetower:[3.2,3.2,9.4],hedgewreck:[2.1,4.4,1.3],silo:[3.6,3.6,12],windpump:[2.8,2.8,8.6]}[kind]
    // Set back from the road - a barn does not stand on the verge - and tried at several points
    // along it AND at several distances back. The first version tried three points at one distance
    // and placed only 16% of what it chose: a barn is 9.4 by 13.2 m and simply did not fit beside a
    // road already carrying poles, fences and marker posts. Big things need somewhere to stand, and
    // the field behind the verge is where it is.
    // HOW FAR BACK IT MAY STAND. A chunk is 48 m with a carriageway down each edge, so the field
    // between them is only B - 2*EDGE wide. The first version tried setbacks up to 24 m regardless of
    // the thing's own size, which for a 9.4 m barn put its far wall 41 m across the chunk - INSIDE
    // the road on the other side. network.mjs caught it by name: a point that must be drivable had
    // "-9,-7/s27" standing on it. So the setback is bounded by the room that actually exists.
    const maxBack=B-2*EDGE-size[0]-7.5
    let done=false
    for(const back of [0,7,15,24].filter(v=>v<=maxBack)){
     for(const along of [30,14,40,22,36,9,24].filter(a=>roomAlong(a,size[1]))){
      const [sx,sy]=at(seed,b,SET_BACK+size[0]*.5+back,along)
      if(!free(sx,sy,size[0],size[1],1.4))continue
      b.items.push({type:kind,snow:snowy,owner:b.id,id:b.id+'/s'+b.items.length,x:sx,y:sy,
       w:size[0],l:size[1],h:size[2],g:groundAt(seed,sx,sy),style:(q()*3)|0,
       block:kind!=='hedgewreck',mat:kind==='logstack'||kind==='roadbarn'?'wood':kind==='silo'?'stone':kind==='hedgewreck'||kind==='windpump'?'metal':'wood'})
      done=true;break
     }
     if(done)break
    }
   }
  }
 }
 // The field boundary (fieldfence, not fence: this world already has a 'fence' in the orchards and
 // the old town, and taking that name quietly replaced every one of them with a 48 m field boundary).
 // After the poles, a fence is the other line a road in open country is drawn
 // with, and this world had nothing at all between the verge and the horizon. One run a chunk, laid on
 // the plain grid rather than on the bent street line, because a road wanders and a field boundary does
 // not - which is exactly how the two look beside each other in real country.
 //
 // In eight six-metre sections rather than one long item, so each is a solid wooden thing in its own
 // right: wood in game.js's materials table has 14 points of strength, which means you go through a
 // fence at speed and leave a hole in it. The first version was a single 48 m item - cheaper, but a
 // box that long cannot be solid without being a wall, so you passed through it as though it were
 // painted on. In a game called Smashy City that was the wrong trade.
 {
  // WHERE THE RUN STARTS AND HOW MANY SECTIONS FIT IN IT, both measured off the carriageway. The run
  // began at a literal 10.5 m along the chunk and was always five sections - 30 m, ending at 40.5,
  // which cleared the far junction mouth at 41.4 by 0.9 m. Those are the numbers of a 13.2 m
  // carriageway: 10.5 is EDGE + 3.9, and the 0.9 m of clearance at the far end is all the room the
  // fifth section had. On the 19.8 m carriageway the mouths are 9.9 m deep at both ends, so a run that
  // still started at 10.5 would begin 0.6 m inside the junction and still end at 40.5, which is 2.4 m
  // INSIDE the far one - five fence sections standing across a junction at both ends of every rural
  // chunk. tools/verge.mjs measures the first of those and caught it.
  // The run is CENTRED between the two junction mouths and holds as many whole 6 m sections as fit.
  // It used to start at a literal 10.5 and always lay five, which left 3.9 m of slack at the near end
  // and 0.9 m at the far one - it was packed from one end, and that asymmetry is what cost a section
  // when the mouths got deeper (five sections from EDGE+3.9 is 13.8 to 43.8 on a 19.8 m carriageway,
  // and the far mouth starts at 38.1). Centred, the old width still lays its five.
  const ROOM=48-2*(EDGE+.9), SECTS=Math.max(1,Math.floor(ROOM/6)), START=(48-SECTS*6)/2
  const gate=volc?-1:mix(seed^0x3fe,b.i,b.j)%7===0?mix(seed^0x11,b.i,b.j)%5:-1
  for(let k=0;k<SECTS;k++){
   const fx=b.x+EDGE+8.4,fy=b.y+START+k*6
   // What the road is edged with depends on the country, because a wooden field boundary in the Dune sea
   // or across a lava river is the farmland default turning up where there is no field to bound - the
   // same mistake as the hay, and 2,478 sections of it. A desert road gets a slatted sand fence, which is
   // what really holds drifting sand off the tarmac: mostly gaps, lower than a field fence. A road over a
   // lava field gets a low steel guard rail with a reflector on each post. The gate section stays a wooden
   // gate whatever the country, because a gate in a sand fence or a rail is a normal thing and the
   // smallholding at it - the post box - should keep working.
   // Old country keeps its fields in with a dry stone wall - lower than a fence and much heavier to
   // look at, which is most of what tells you at speed that you have crossed into it. In the polder
   // the boundary is a line of pollarded willows: the one thing that says Netherlands from a moving
   // car, and taller than anything else edging a road here.
   const edging=k===gate?['fieldfence',.34,1.3,'wood']
    :volc?['hazardrail',.3,.92,'metal']
    :desert?['sandfence',.26,1.04,'wood']
    :candy?['candyfence',.3,1.15,'wood']
    :mil?['wirefence',.22,1.98,'metal']
    :med?['drystone',.52,.94,'drystone']
    :wind?['willowrow',.44,2.42,'wood']
    :['fieldfence',.34,1.3,'wood']
   if(!free(fx,fy,edging[1],6,0))continue
   b.items.push({type:edging[0],snow:snowy,owner:b.id,id:b.id+'/f'+b.items.length,x:fx,y:fy,w:edging[1],l:6,h:edging[2],
    g:groundAt(seed,fx,fy),block:true,mat:edging[3],style:k===gate?1:0,
    rise:groundAt(seed,fx,fy+3)-groundAt(seed,fx,fy-3)})
   // A gate is a gate to somewhere. Whoever opens it has a post box out at the road and leaves their
   // bales by it, so the one chunk in seven that has one gets the rest of the smallholding too - and
   // all of it is wood and plastic, which is to say all of it comes apart when you hit it.
   if(k!==gate)continue
   const kit=[['postbox',-7.4,-1.6,.42,.3,1.35,'wood']]
   // (the bale is still PLACED here and still given `snow:snowy` below; it is DRAWN in
   //  city/models-farm.js, cut out of vergeModel - the CATEGORY chain is asked first, so a copy
   //  left here would never have drawn again)
   if(!dry&&!candy&&!mil)kit.push(['bale',2.6,-2.4,1.5,1.5,1.2,'wood'],
    ['bale',3.1,.9,1.5,1.5,1.2,'wood'],['bale',1.1,2.6,1.5,1.5,1.2,'wood'])
   for(const [type,du,dv,w,l,h,mat] of kit){
    const [ix,iy]=[fx+du,fy+dv]
    // the kit is placed off the GATE's section, so an offset along the road can carry it into the
    // junction at either end - a bale at 9.6 m on a carriageway 9.9 m deep is a bale in the road
    if(!offJunction(iy-b.y)||!offJunction(ix-b.x))continue
    if(!free(ix,iy,w,l,.4))continue
    b.items.push({type,snow:snowy,owner:b.id,id:b.id+'/g'+b.items.length,x:ix,y:iy,w,l,h,
     g:groundAt(seed,ix,iy),block:true,mat,style:mix(seed^0x8a,b.i,b.j+k)%3})
   }
  }
 }
 // A stop. The country road has poles, fences and a gate to somebody's field, and nothing at all that
 // says people live along it and wait here. One chunk in nine gets a shelter and a flag on a pole, set
 // back on the near verge - and because it is wood and plastic it comes apart like everything else.
 if(!volc&&mix(seed^0x5b0,b.i,b.j)%5===0){
  for(const along of [30,20,40].filter(offJunction)){
   const [sx,sy]=at(seed,b,EDGE+4.4,along)
   if(!free(sx,sy,1.9,3.4,.6))continue
   b.items.push({type:'busstop',snow:snowy,owner:b.id,id:b.id+'/b'+b.items.length,x:sx,y:sy,w:1.9,l:3.4,h:2.5,
    g:groundAt(seed,sx,sy),block:true,mat:'wood',style:mix(seed^0x1b,b.i,b.j)%3})
   break
  }
 }
 // Marker posts on the far verge, closer together on the bends - they are there to show you the edge.
 for(let k=0;k<5;k++){
  const v=10+k*7
  const [x,y]=at(seed,b,48-u+1.1,v)
  if(!free(x,y,.22,.22,.5))continue
  const pole=SNOWS.includes(b.zone)
  b.items.push({type:pole?'snowpole':'markerpost',snow:snowy,owner:b.id,id:b.id+'/m'+b.items.length,
   x,y,w:.22,l:.22,h:pole?2.35:1.05,
   g:groundAt(seed,x,y),block:false,mat:null,style:k&1})
 }
 return b
}

const SNOWCAP='#eef3f8'
// A NUMBER FROM WHERE A THING STANDS, so that two of the same model beside each other are not the
// same model twice (RENOVATION.md rule 4). This is the whole job for the country road: 808 marker
// posts, 427 fence sections, 316 poles and 83 walls in 2,401 chunks of seed 413, and before this
// every one of them was drawn from one recipe with no difference at all - which is exactly what
// makes a world read as generated.
//
// Through mix(), because a world coordinate in metres hand-hashed with a multiply leaves the low
// bits unmixed and every point lands in one bucket (AUDIT.md, "Hashing a position"); on a quarter
// metre grid, so the three posts of one fence section still differ from the next section's. And
// never Math.random(): the chunk mesh is built once and kept, so appearance that depends on WHERE
// works and appearance that depends on WHEN does not.
//
// EVERY FIELD IS PULLED OUT OF IT WITH >>>, NEVER A BARE >>. mix() ends in >>>0, so half of all
// positions come back above 2^31; `n>>3` reads that as a signed int32 and returns a NEGATIVE number,
// `%3` of which is 0, -1 or -2, and `PALETTE[-1]` is undefined - which box() quietly declines to
// draw. Nothing throws and the part is simply absent on half the world. That has cost two agents
// here half their work (AUDIT.md, "And then shift it with >>>, not >>").
const H=(o,k)=>mix(k,Math.round((o.x||0)*4),Math.round((o.y||0)*4))
// Drawn in the same model space as everything else: the item's own foot at the origin.
export function vergeModel(m,o){
 const B=m.box.bind(m)
 // A SILO. The tallest thing for a mile and the reason you can see a farm before you reach it - a
 // pale cylinder, which at this scale is a stepped column, with a domed cap and a ladder up one side.
 if(o.type==='silo'){
  // It was NINETEEN BOXES IN THREE COLOURS and every silo in the world was the same silo: five
  // courses, a three-tier cap, a ladder and a chute, with nothing to say what it is or whose it is.
  // Parts: the concrete pad it is cast on, five stepped courses, the banding hoop at each joint
  // between them - which is what a real stave silo is held together by - the three-tier cap, the
  // filling hatch on it with its handle, the vent, the filler pipe running up the side, the ladder
  // with its safety hoops, the chute at the foot and the discharge door in it, the rust streak under
  // the hatch, and the painted name band round the middle that tells you whose farm it is.
  const PALE=['#d8d2c2','#cdc6b4','#e2ddcd'], cap='#8d8d92', rust='#8a6a52', n=H(o,0x1e7)
  const pale=PALE[(n>>>3)%3], hoop='#b9b2a0', pipe='#7d848c'
  const cz=(o.h-1.4)/5
  B(0,0,-.12,o.w+.5,o.w+.5,.2,cap)                          // the concrete pad it is cast on
  // the stepping is what turns a box into something round at a distance
  for(let k=0;k<5;k++){const w2=o.w*(k===0?1:k===4?.86:.94)
   B(0,0,k*cz,w2,w2,cz+.02,k===((n>>>5)%5)?PALE[(n>>>7)%3]:pale)   // one course repainted
   if(k)B(0,0,k*cz-.07,w2+.07,w2+.07,.14,hoop)}             // the banding hoop at each joint
  B(0,0,o.h-1.4,o.w*.92,o.w*.92,.5,cap)
  B(0,0,o.h-.9,o.w*.62,o.w*.62,.5,cap)
  B(0,0,o.h-.4,o.w*.3,o.w*.3,.4,cap)
  // EVERY FITTING HAS TO STAND PROUD OF THE COURSE IT IS ON or it is inside the silo and invisible.
  // The body is o.w*.94 wide (half 1.69 m on a 3.6 m silo) and the cap's first tier o.w*.92, so the
  // hatch, the streak, the pipe and the ladder are all placed off o.w rather than typed in.
  B(o.w*.44,0,o.h-1.1,.42,.42,.16,'#4a4c52')                // the filling hatch
  B(o.w*.44,.26,o.h-.95,.1,.1,.18,hoop)                     // and its handle
  B(0,0,o.h,.16,.16,.34,pipe)                               // the vent out of the top
  B(-o.w*.46,0,.3,.22,.22,o.h-1.8,pipe)                     // the filler pipe up the side
  const rungs=Math.floor(o.h/1.1)
  for(let k=0;k<rungs;k++)B(o.w*.52,0,.5+k*1.1,.1,.46,.1,rust)      // the ladder
  for(let k=2;k<rungs;k+=3)B(o.w*.56,0,.5+k*1.1,.26,.62,.08,hoop)   // its safety hoops
  B(0,-o.w*.5,.4,o.w*.5,.2,1.9,rust)                        // the chute at the foot
  B(0,-o.w*.56,.5,o.w*.3,.1,.8,'#4a4c52')                   // the discharge door in it
  B(o.w*.45,.03,o.h*.46,.12,o.w*.14,o.h*.24,rust)           // the rust streak washed down the side
  B(0,0,o.h*.42,o.w*1.01,o.w*1.01,.7,'#2f6f84')             // the painted name band
  if(o.snow)B(0,0,o.h+.34,o.w*.34,o.w*.34,.12,SNOWCAP)
  return true
 }
 // A WINDPUMP - the skeleton tower and the fan on top, which is the most recognisable thing in open
 // farmland and costs about a dozen boxes.
 if(o.type==='windpump'){
  // It was TWENTY-ONE BOXES IN TWO COLOURS - one steel and one white - so the whole thing read as a
  // single grey scribble against the sky with a white smudge on top.
  // Parts: a concrete footing under each leg, four legs, girts at two heights round all four sides,
  // the gearbox housing on top, twelve vanes in two whites rather than six in one, the hub, the tail
  // boom and the vane on the end of it with the farm's initial on, the pump rod running down the
  // middle of the tower, and the galvanised stock tank at the foot with water in it and the mud the
  // cattle have made round the edge - which is what a windpump is FOR and the thing that was missing.
  const steel='#8d8d92', VANE=['#dfe4e8','#c7ced6'], top=o.h*.78, n=H(o,0x1c1)
  for(const dx of [-1,1])for(const dy of [-1,1])
   B(dx*o.w*.3,dy*o.w*.3,-.14,.4,.4,.2,'#9a948a')          // the concrete footings
  for(const dx of [-1,1])for(const dy of [-1,1])
   B(dx*o.w*.3,dy*o.w*.3,0,.12,.12,top,steel)
  for(const zg of [o.h*.33,o.h*.58])for(const dx of [-1,1]){
   B(dx*o.w*.3,0,zg,.08,o.w*.56,.08,steel)                 // the girts round all four sides
   B(0,dx*o.w*.3,zg,o.w*.56,.08,.08,steel)
  }
  B(0,0,.3,.09,.09,top-.3,'#6e747c')                       // the pump rod down the middle of the tower
  B(0,0,top,.5,.5,.44,steel)                               // the gearbox housing
  // the fan: TWELVE vanes round the hub rather than six, in two whites so the wheel reads as a wheel
  for(let k=0;k<12;k++){const a2=k/12*Math.PI*2
   B(Math.cos(a2)*.76,.12,top+.22+Math.sin(a2)*.76,.34,.07,.34,VANE[k%2])}
  B(0,.3,top+.22,.26,.5,.26,steel)                         // the hub
  B(0,-.5,top+.2,.07,.9,.07,steel)                         // the tail boom
  B(0,-1.1,top+.1,.1,.9,.62,VANE[(n>>>3)&1])               // and the vane on the end of it
  B(0,-1.08,top+.26,.11,.34,.26,'#c8453c')                 // the farm's initial painted on it
  // The stock tank sits at the EDGE of the tower's own box rather than out in the field: a solid
  // looking thing two metres clear of what you actually collide with is a thing you drive through.
  {const q=(n>>>5)%4, tx=(q<2?1:-1)*o.w*.5, ty=((q%2)?1:-1)*o.w*.45
   B(tx,ty,-.1,1.7,1.7,.16,'#7a6a52')                      // the mud the cattle have made
   B(tx,ty,0,1.3,1.3,.54,steel)                            // the galvanised stock tank
   B(tx,ty,.42,1.14,1.14,.1,'#4e7a86')}                    // the water in it
  if(o.snow)B(0,0,top+.44,.48,.48,.1,SNOWCAP)
  return true
 }
 // A BARN. The silhouette is the whole thing at the distance you pass one: a long gabled shed with
 // big doors in the end, standing in its own yard. Red where the farm is tidy, grey where it is not.
 if(o.type==='roadbarn'){
  // It was ELEVEN BOXES IN THREE COLOURS - a red shed, a stepped roof and three pieces of white trim -
  // which from the road is a red brick with a hat on.
  // Parts: the stone plinth course it stands on (every barn has one: timber off the wet ground), the
  // body, the five-step gable, the big sliding doors with their centre join and the diagonal brace
  // across each leaf, the rail they run on, the hay door above with its hoist beam, a window with a
  // dark pane each side of the doors, a rail down each long side, the ridge cap, a patch where the
  // roof has rusted through, the lean-to along one side with its own roof, an oil drum at the corner
  // and the mud of the yard in front of the doors.
  const RED=['#9c4038','#8a3a33','#6e5a4a'], roof='#4a4c52', trim='#e4ddc8', n=H(o,0x1d3)
  const red=RED[(n>>>3)%3], stone='#5e6168', pane='#2a2530'
  B(0,0,-.1,o.w+.3,o.l+.3,.42,stone)                       // the stone plinth course
  B(0,0,.3,o.w,o.l,3.9,red)
  // The gable. Three steps read as a ziggurat when you stand next to one - looked at it, and the
  // layers were separately visible. Five thinner ones read as a pitch at the distance you pass a
  // barn and still as a roof when you are beside it.
  for(let k=0;k<5;k++)B(0,0,4.2+k*.42,o.w*(1-k*.15),o.l+.5,.42,roof)
  B(0,0,6.3,o.w*.3,o.l+.6,.2,stone)                        // the ridge cap along the top
  // A patch rusted through - and not under snow, which is both true and what keeps a snowy barn at
  // nine colours rather than ten.
  if(!o.snow&&((n>>>5)&1))B(o.w*.26,o.l*.2,4.6,o.w*.2,2.2,.44,'#8a5a3c')
  B(0,o.l*.5,.3,o.w*.46,.2,3.2,trim)                       // the big doors in the end
  B(0,o.l*.5,.3,.14,.24,3.2,red)                           // their centre join
  for(const d of [-1,1])                                   // the diagonal brace across each leaf
   m.poly(red,d*.1,o.l*.5+.11,.4,d*o.w*.22,o.l*.5+.11,3.4,d*o.w*.22,o.l*.5+.11,3.2,d*.1,o.l*.5+.11,.3)
  B(0,o.l*.5,3.52,o.w*.5,.26,.16,trim)                     // the rail the doors run on
  B(0,o.l*.5,3.7,.9,.3,.9,trim)                            // the hay door above them
  B(0,o.l*.5+.3,4.66,.22,.7,.22,'#6b5238')                 // the hoist beam out over it
  for(const d of [-1,1]){
   B(d*o.w*.3,o.l*.5,1.5,.9,.14,1,trim)                    // a window each side of the doors
   B(d*o.w*.3,o.l*.5+.03,1.6,.72,.12,.8,pane)
   B(d*o.w*.5,0,1.4,.16,o.l*.8,.2,trim)                    // a rail down each long side
  }
  {const d=((n>>>7)&1)?1:-1                                // the lean-to along one side
   B(d*(o.w*.5+.9),0,.3,1.8,o.l*.6,2.3,RED[(n>>>9)%3])
   B(d*(o.w*.5+.9),0,2.6,2.1,o.l*.62,.24,roof)
   B(d*(o.w*.5+1.3),o.l*.34,.3,.6,.6,.9,stone)}            // an oil drum at its corner
  B(0,o.l*.5+2.2,-.12,o.w*.8,4,.14,'#7a6a52')              // the mud of the yard in front of the doors
  if(o.snow)for(let k=0;k<5;k++)B(0,0,4.62+k*.42,o.w*(1-k*.15)-.1,o.l+.4,.1,SNOWCAP)
  return true
 }
 // A STACK OF LOGS at the roadside, cut and waiting for the lorry. Two courses of trunks end-on,
 // which is how a stack actually looks, with a post at each end holding them in.
 if(o.type==='logstack'){
  // It was TWENTY BOXES IN TWO COLOURS: nine identical logs of one bark with nine identical pale ends,
  // and all 18 stacks in the world the same stack.
  // Parts: the bed of bark chips and sawdust the stack was built on, nine logs in three barks at three
  // diameters, their sawn ends - two of them showing the darker heartwood ring - the forester's paint
  // mark sprayed on one end, the two uprights holding the stack in, and the odd log that rolled off
  // and is lying in the grass beside it.
  const BARK=['#6b543c','#7a6145','#5d4a35'], cut='#c8a877', n=H(o,0x163)
  B(0,.33,-.06,2.5,2.9,.12,'#c0ab82')                       // the bed of chips and sawdust under it
  for(let row=0;row<3;row++)for(let k=0;k<4-row;k++){
   const q=H(o,0x169+row*5+k)
   const z=.3+row*.62, y=(k-(3-row)/2)*.66+.33, d=.54+(q%4)*.03
   B(((q>>>5)%5-2)*.03,y,z,2.2,d+.06,d,BARK[(q>>>7)%3])
   B(1.1,y,z,.04,d+.02,d-.02,cut)                           // the sawn end, pale against the bark
   if((q&3)===0)B(1.13,y,z+d*.3,.03,d*.4,d*.4,'#a07a4e')    // the heartwood ring in a couple of them
  }
  {const q=H(o,0x17f),row=q%3,k=(q>>>3)%(4-row)             // the forester's paint mark on one end
   B(1.14,(k-(3-row)/2)*.66+.33,.42+row*.62,.03,.2,.2,((q>>>5)&1)?'#ff6d27':'#2f6f84')}
  for(const d of [-1,1])B(d*1.25,0,0,.16,.16,2.1,BARK[(n>>>3)%3])   // the uprights
  B(-1.55,.1+((n>>>5)%3)*.9,.02,.5,2,.5,BARK[(n>>>7)%3])    // the one that rolled off
  B(-1.3,.1+((n>>>5)%3)*.9,.02,.04,.46,.46,cut)             // and its end
  if(o.snow)B(0,.33,2.16,2.1,1.4,.12,SNOWCAP)
  return true
 }
 // A FIRE LOOKOUT on the ridge - four legs, a cabin and a rail. Tall enough to see over the trees,
 // which is the point of it and the reason it reads from a long way off.
 if(o.type==='firetower'){
  // It was FIFTEEN BOXES IN THREE COLOURS and one tier of bracing, which reads as a table with a shed
  // on it rather than as a tower.
  // Parts: a concrete footing under each leg, four legs, bracing at THREE heights rather than one, a
  // ladder up one leg with seven rungs, the deck, the cabin, its band of windows - which is what a
  // lookout is FOR - the door, the roof, the rail round all four sides, the stove flue out of the roof
  // and the lightning rod above it.
  const leg='#6b5238', cab='#8a7a5e', roof='#55504a', n=H(o,0x191)
  for(const dx of [-1,1])for(const dy of [-1,1]){
   B(dx*1.2,dy*1.2,-.12,.42,.42,.18,'#9a948a')             // the concrete footing
   B(dx*1.2,dy*1.2,0,.2,.2,7,leg)
  }
  // Bracing at three heights rather than one. It hangs off dx alone, so it is drawn OUTSIDE the dy
  // loop: the old version had it inside, which drew each brace twice in the same place.
  for(const dx of [-1,1])for(const zb of [1.9,3.9,5.8]){
   B(dx*1.2,0,zb+((n>>>3)&3)*.06,.16,2.4,.12,leg)
   B(0,dx*1.2,zb+((n>>>5)&3)*.06,2.4,.16,.12,leg)             // and on the other two faces
  }
  for(let k=0;k<7;k++)B(-1.42,1.2,.5+k*.9,.34,.08,.08,'#7a6145')    // the ladder up one leg
  B(0,0,7,3.2,3.2,.16,cab)                                 // the deck
  B(0,0,7.16,2.4,2.4,1.5,cab)                              // the cabin
  B(0,0,7.74,2.46,2.46,.56,'#3f4c55')                      // the band of windows it is all for
  B(-1.23,.6,7.16,.08,.8,1.4,'#6e5f45')                    // the door
  B(0,0,8.66,3.4,3.4,.3,roof)
  for(const d of [-1,1]){B(d*1.55,0,7.16,.08,3.1,.7,leg);B(0,d*1.55,7.16,3.1,.08,.7,leg)}
  B(.7,-.7,8.96,.22,.22,.9,'#9aa3ae')                      // the stove flue
  B(-.6,.6,8.96,.07,.07,1.2,'#9aa3ae')                     // the lightning rod
  if(o.snow)B(0,0,8.96,3.3,3.3,.12,SNOWCAP)
  return true
 }
 // A ROADSIDE STALL - a trestle under an awning with the day's produce on it. The awning stripe is
 // what you see; the fruit is what tells you it is a stall and not a bus shelter.
 if(o.type==='farmstall'){
  // NINE COLOURS ALREADY, so the palette was the one thing here that did not need touching - and at
  // nine there is room for exactly one more and no more. What it did need: every stall in the world
  // laid out the same six fruit in the same order, and nothing held the awning up but four sticks.
  // Added, inside the one spare colour: the trestle's legs, the awning's valance, a hand-chalked
  // price board, and a sack leaning against the crates - and the produce now runs in a different
  // order, at different heights, with one gap where something has been sold, per position.
  const stripe=['#c8453c','#2f6f84','#4a7a3c'][o.style||0], n=H(o,0x1a7)
  const cream='#efe6d2'
  for(const dx of [-1,1])for(const dy of [-1,1])B(dx*1.4,dy*1,0,.1,.1,2.1,'#7a6448')
  B(0,0,2.1,3.2,2.3,.12,cream)
  for(let k=-2;k<=2;k++)B(k*.62,0,2.22,.4,2.4,.08,(k+((n>>>3)&1))%2?stripe:cream)
  B(0,-1.14,1.86,3.1,.1,.3,stripe)                         // the valance along the front of the awning
  B(0,-.2,.9,2.8,1.1,.12,'#9a7a4c')                        // the trestle
  for(const dx of [-1,1])B(dx*1.2,-.2,0,.1,.9,.9,'#7a6448')// its legs
  const fruit=['#d8622c','#c8a82c','#7a9a3c','#b43c4c']
  const gap=(n>>>5)%7
  for(let k=0;k<6;k++){if(k===gap)continue                 // one tray sold out
   B(-1.1+k*.44,-.2,1.02,.3,.5,.22+((n>>>(7+k))&3)*.04,fruit[(k+((n>>>19)%4))%4])}
  B(-1.3,-.78,1.02,.5,.06,.4,'#7a6448')                    // the chalked price board
  B(0,.9,0,2.4,.18,1.1,'#8a7458')                          // crates stacked behind
  B(1.1,.62,0,.44,.3,.7,'#9a7a4c')                         // a sack leaning against them
  return true
 }
 // THE RUSTING CAR IS NOT DRAWN HERE ANY MORE. 'hedgewreck' moved to city/models-garden.js with the
 // rest of the roadside planting, and the branch was CUT rather than copied: the model chain asks
 // each function in turn and the FIRST to say yes wins, so leaving a copy here would mean one of the
 // two silently never draws again and renovating the dead one loses the work (tools/modelsplit.mjs,
 // tools/typenames.mjs). This file still PLACES it, a few lines up, with its snow flag.
 if(o.type==='busstop'){
  // THE COUNTRY BUS SHELTER - 36 of them, one road in five, and the thing on a country road that says
  // people live along it and wait here. It was NINE boxes: two posts, a flat back panel, a flat roof,
  // a bench and a flag, and every one of the thirty-six identical.
  // Parts: a concrete pad under each post, the two posts, the back panel with its timber frame - two
  // stiles and a mid rail - the roof, the fascia board along its front edge, the bench with its two
  // legs and a back slat, a kerb slab at the front where you step off, the timetable case with its
  // sheet, a crate somebody left in the corner, and the flag on its pole out at the road with STOP on
  // it. Nothing says a shelter has been used for thirty years like the crate and the moss.
  const n=H(o,0x8b)
  const post='#53606f', panel=['#dfe3e6','#e8dfcc','#d9e6e2'][o.style||0]
  const roof='#6c7784', pad='#9a948a', timber='#8a6a4e', dark='#6b5238'
  const lean=(((n>>>3)%5)-2)*.012
  for(const d of [-1,1]){
   B(.78,d*1.5,-.07,.4,.42,.1,pad)                            // the concrete pad
   B(.78+lean*d,d*1.5,0,.14,.14,2.3,post)                     // the post
  }
  B(.84,0,0,.1,3.2,2.1,panel)                                 // the back panel
  for(const d of [-1,1])B(.8,d*1.56,0,.13,.14,2.12,dark)      // the stiles that frame it
  B(.79,0,1.02+((n>>>5)%4)*.04,.13,3.2,.1,dark)               // and the mid rail across it
  B(.55,0,2.3,1.9,3.5,.14,roof)                               // the roof
  B(-.33,0,2.16,.14,3.5,.18,post)                             // the fascia along its front edge
  if(((n>>>7)&3)===0)B(.55,1.6,2.44,1.86,.3,.05,'#5f7a46')    // moss along one end of the roof
  if(o.snow)B(.55,0,2.44,1.86,3.44,.1,SNOWCAP)
  B(.62,0,.42,.5,2.7,.12,timber)                              // the bench
  for(const d of [-1,1])B(.62,d*1.1,0,.12,.12,.42,dark)       // its legs
  B(.79,0,.6,.09,2.6,.22,timber)                              // the slat you lean back on
  B(-.18,0,-.06,.34,3.3,.11,pad)                              // the kerb slab you step off onto
  B(.76,-1.02,1.3,.08,.62,.46,panel)                          // the timetable case
  B(.72,-1.02,1.36,.03,.5,.34,roof)                           // the sheet behind its glass
  if(((n>>>9)%3)===0)B(.56,1.18,.54,.42,.44,.4,timber)        // a crate left in the corner
  B(-.95,0,0,.12,.12,2.2,post)                                // the flag pole out at the road
  B(-.95,0,1.72,.09,.62,.44,'#2f6f54')
  m.text('STOP',-1.02,0,1.94,.2,'#f4f7fb',.56)
  return true
 }
 if(o.type==='postbox'){
  // THE SMALLHOLDING'S POST BOX out at the road - 29 of them, one at every field gate. It was FOUR
  // boxes: a stake, a box, a white blob for the door and a red flag.
  // Parts: the stone the stake is wedged into, the stake itself (leaning, because every one of them
  // does), the box, its lid standing a little proud, the door with its latch knob, the flag on its arm
  // - up on one box in three, which is how you know somebody has post waiting - the name plate screwed
  // to the side, and the newspaper tube slung underneath it.
  const n=H(o,0x9d)
  const lean=(((n>>>3)%5)-2)*.035
  const body=o.style===1?'#2f6f54':o.style===2?'#8d3b35':'#49566a'
  const stake=((n>>>5)&1)?'#6b5238':'#5c452c'
  const up=((n>>>7)%3)===0
  B(0,0,-.08,.3,.32,.12,'#8d8775')                             // the stone the stake is wedged into
  B(0,0,-.02,.13,.13,1.06,stake)                               // the stake
  B(lean,lean*.6,1.04,.42,.3,.28,body)                         // the box
  B(lean,lean*.6,1.32,.44,.32,.05,'#2f3138')                   // its lid, standing proud
  B(lean+.22,lean*.6,1.09,.06,.2,.19,'#d8d2c4')                // the door
  B(lean+.26,lean*.6,1.16,.04,.05,.05,'#2f3138')               // its latch knob
  B(lean-.2,.11,up?1.2:1.04,.05,.05,.3,'#c8302c')              // the flag, up or down
  B(lean-.2,.11,up?1.5:1.34,.09,.03,.14,'#c8302c')             // its blade
  B(lean,lean*.6-.16,1.1,.2,.03,.08,'#d8d2c4')                 // the name plate on the side
  if(((n>>>11)&1))B(lean,lean*.6,.86,.14,.3,.14,'#6f7a84')     // the newspaper tube slung under it
  return true
 }
 if(o.type==='wirefence'){
  // THE ARMY-BASE PERIMETER on a country road - chain link on steel posts, 1.98 m, taller than the
  // 1.7 m player, which is the point of it. The mesh stays as STRANDS rather than a solid panel: at
  // this scale a panel reads as a wall.
  //
  // IT WAS DRAWN FLOATING. Every post was `box(0,t,z(t)+.95,.13,.13,1.9)` - and z is the BOTTOM of a
  // box in this engine, not its middle (city/third.js Mesher.box, city/models.js Model.box), so the
  // posts ran from 0.95 m to 2.85 m: a metre of daylight under every one of them, with the mesh
  // strands drawn at the right heights beside them. Nothing caught it, because tools/sizes.mjs only
  // measures WIDTH against the item's box and tools/verge.mjs only reads the item.
  //
  // Parts: a concrete footing at each post, three posts, their caps, the cranked arm leaning out over
  // the verge with two barbed strands on it, three line wires and two of the mesh's own verticals, the
  // yellow warning tag, rust creeping up one post's foot, grass grown through the bottom of the mesh,
  // and - on one fence in four - the flap where somebody has cut their way in at the bottom.
  const post='#8e9298',wire='#a9aeb4',cap='#5e6770',rise=o.rise||0,n=H(o,0xc1)
  const z=t=>rise*(t/6)
  for(const t of [-3,0,3]){
   const q=H(o,0xc7+t), lean=((q%5)-2)*.014
   B(0,t,z(t)-.12,.34,.36,.16,'#9a948a')                       // the concrete footing
   B(lean,t,z(t),.13,.13,1.9+((q>>>5)&3)*.02,post)             // the post, standing on the ground
   B(lean,t,z(t)+1.9+((q>>>5)&3)*.02,.17,.17,.07,cap)          // its cap
   B(lean+.07,t,z(t)+1.96,.18,.1,.34,post)                     // the cranked arm, leaning out
  }
  for(const h of [.14,.94,1.78])m.poly(wire,0,-3,z(-3)+h,0,3,z(3)+h,0,3,z(3)+h+.05,0,-3,z(-3)+h+.05)
  for(const k of [-1.5,1.5])B(0,k,z(k)+.02,.04,.04,1.74,wire)  // two of the mesh's own verticals
  for(const h of [2.04,2.16])m.poly(wire,.13,-3,z(-3)+h,.13,3,z(3)+h,.13,3,z(3)+h+.04,.13,-3,z(-3)+h+.04)
  B(-.08,-1.1+((n>>>3)%4)*.9,z(0)+.86,.05,.34,.26,'#ffae32')   // the warning tag
  B(0,3,z(3),.17,.18,.3+((n>>>7)&3)*.08,'#7a5a44')             // rust creeping up a post foot
  B(.06,-.6+((n>>>11)%5)*1.1,z(0)-.02,.2,.4,.22+((n>>>15)&3)*.06,'#6f8a46')   // grass through the mesh
  if(((n>>>19)&3)===0)B(-.1,1.9,z(1.9)+.02,.12,.5,.44,wire)    // the flap somebody cut their way in by
  if(o.snow){
   m.poly(SNOWCAP,0,-3,z(-3)+1.83,0,3,z(3)+1.83,0,3,z(3)+1.9,0,-3,z(-3)+1.9)
   for(const t of [-3,0,3])B(0,t,z(t)+1.99,.19,.19,.06,SNOWCAP)
  }
  return true
 }
 if(o.type==='candyfence'){
  // Barley-sugar posts - white with a red twist - and a liquorice rail between them. The twist is three
  // short bands rather than a spiral, because a spiral on a 15 cm post is invisible from a car and three
  // bands read as one from any distance.
  // 75 sections in 2,401 chunks, and it was FIFTEEN BOXES IN THREE COLOURS - the same three sweets
  // over and over, which in candy country is the one thing that must not happen.
  // Parts: the icing the post is bedded in, four twist bands up each post, the collar, the gumdrop
  // finial - a DIFFERENT sweet on each of the three posts, picked off the position - two liquorice
  // rails, and the hundreds-and-thousands spilt along the foot.
  const white='#f6eee4',red='#d8402f',liq='#3a2b31',ice='#f9d9e4',rise=o.rise||0,n=H(o,0xd7)
  const SWEET=['#ffb347','#7ad6c0','#c77dff']
  const z=t=>rise*(t/6)
  for(const t of [-3,0,3]){
   const q=H(o,0xdd+t)
   B(0,t,z(t)-.07,.28,.3,.1,ice)                               // the icing it is bedded in
   for(let k=0;k<4;k++)B(((q>>>(3+k))&1)*.012,t,z(t)+k*.29,.15,.15,.29,(k+(q>>>7&1))%2?red:white)
   B(0,t,z(t)+1.16,.21,.21,.08,red)                            // the collar
   B(0,t,z(t)+1.24,.17,.17,.15+((q>>>9)&3)*.02,SWEET[q%3])     // the gumdrop finial on top
  }
  for(const h of [.44,.92])m.poly(liq,0,-3,z(-3)+h,0,3,z(3)+h,0,3,z(3)+h+.1,0,-3,z(-3)+h+.1)
  // the hundreds-and-thousands spilt along the foot, in whichever two sweets this stretch of fence is
  for(const k of [0,1])B(.08,-1.9+((n>>>(3+k*4))%5)*1.2,-.05,.22,.3,.06,SWEET[(n>>>(11+k*3))%3])
  if(o.snow){
   m.poly(SNOWCAP,0,-3,z(-3)+1.02,0,3,z(3)+1.02,0,3,z(3)+1.09,0,-3,z(-3)+1.09)
   for(const t of [-3,0,3])B(0,t,z(t)+1.4,.19,.19,.07,SNOWCAP)
  }
  return true
 }
 if(o.type==='sandfence'){
  // A desert road is edged with a slatted sand fence, not a field boundary: upright slats with daylight
  // between them, which is what lets it slow the wind and drop the sand instead of being buried by it.
  // Pale and sun-bleached, and lower than a fence meant to hold stock in.
  // It was SIXTEEN BOXES IN TWO COLOURS: three posts and thirteen identical slats at identical
  // spacing, which is a comb, not a fence that has stood in a sandstorm.
  // Parts: the drift the fence has done its job and caught on the windward side, with its own shadowed
  // step; three posts, each leaning its own way, one of them weathered to bone; thirteen slats of three
  // timbers at three heights, one in eight missing altogether and the rest knocked out of plumb; the
  // wire lacing them; and a clump of desert grass growing in the drift.
  const post='#b49c76',BONE='#cbb998',rise=o.rise||0,n=H(o,0xe9)
  const SLAT=['#d9c7a0','#c8b58d','#e3d3ae']
  const z=t=>rise*(t/6)
  // The drift stays within 3.6x the item's own 26 cm width, which is what tools/sizes.mjs allows a
  // model to overhang the box you collide with before you start driving through the thing.
  B(.12,0,-.06,.38+((n>>>3)&3)*.03,6,.2+((n>>>5)&3)*.05,'#e2cfa4')    // the drift it has caught
  B(.26,.6,-.06,.14,4.4,.1,'#cdb787')                                 // and the shadowed step off it
  for(const t of [-3,0,3]){
   const q=H(o,0xef+t), lean=((q%5)-2)*.02
   B(lean,t,z(t),.13,.13,1.04+((q>>>5)&3)*.03,((q>>>9)&3)?post:BONE)
  }
  let si=0
  for(let v=-2.72;v<=2.72;v+=.44){
   const q=H(o,0xf7+(si++))
   if((q&7)===0)continue                                              // one slat in eight is gone
   B(((q>>>3)%5-2)*.014,v,z(v)+.08+((q>>>7)&3)*.015,.07,.19,.76+((q>>>11)&3)*.05,SLAT[q%3])
  }
  for(const h of [.34,.9])m.poly('#8d8575',0,-3,z(-3)+h,0,3,z(3)+h,0,3,z(3)+h+.05,0,-3,z(-3)+h+.05)
  if(!o.snow)B(.2,-2+((n>>>7)%5)*1.1,-.02,.26,.34,.3+((n>>>11)&3)*.08,'#9aa05e')   // grass in the drift
  if(o.snow){
   m.poly(SNOWCAP,0,-3,z(-3)+.98,0,3,z(3)+.98,0,3,z(3)+1.05,0,-3,z(-3)+1.05)
   for(const t of [-3,0,3])B(0,t,z(t)+1.14,.17,.17,.07,SNOWCAP)
  }
  return true
 }
 if(o.type==='hazardrail'){
  // A road across a lava field is edged with a low steel guard rail, with a reflector on each post -
  // the one thing that is actually there on a road over cooled lava, and the only warning you get at
  // night. Metal, so it takes more than a fence post to flatten, but it still goes.
  // It was SIX BOXES IN THREE COLOURS - three posts, three reflectors and a flat beam - and every rail
  // over every lava field in the world was the same six.
  // Parts: a bolted base plate and a post at each end and the middle, the yellow bolt cap on each, the
  // beam with a bright line along its top edge, the lower rail under it that gives the silhouette
  // something to read at speed, the orange reflector on each post, the basalt grit heaped at one foot,
  // and the band where the rail has been heat-blued by what it stands over.
  const post='#6b7380',rail='#9fa8b4',rise=o.rise||0,n=H(o,0x10b)
  const z=t=>rise*(t/6)
  for(const t of [-3,0,3]){
   const q=H(o,0x113+t), lean=((q%5)-2)*.013
   B(0,t,z(t)-.05,.3,.32,.08,'#4e555f')                        // the base plate, bolted down
   B(lean,t,z(t),.12,.12,.92+((q>>>5)&3)*.02,post)             // the post
   B(lean,t,z(t)+.94+((q>>>5)&3)*.02,.16,.16,.05,'#ffd34d')    // its bolt cap
   // The reflector stands OUT of the post's road face: at -.06 it was inside the 12 cm post and
   // invisible, which is the "drawn and invisible" half of AUDIT.md's pair.
   B(lean-.1,t,z(t)+.84,.06,.15,.11,'#ff8f3c')                 // the reflector facing the road
  }
  m.poly(rail,0,-3,z(-3)+.5,0,3,z(3)+.5,0,3,z(3)+.78,0,-3,z(-3)+.78)
  m.poly('#dfe4ea',0,-3,z(-3)+.78,0,3,z(3)+.78,0,3,z(3)+.81,0,-3,z(-3)+.81)   // the bright top edge
  m.poly(post,0,-3,z(-3)+.3,0,3,z(3)+.3,0,3,z(3)+.4,0,-3,z(-3)+.4)            // the lower rail
  B(0,((n>>>3)&1)?2.4:-2.4,z(0)-.05,.34,1,.22+((n>>>5)&3)*.05,'#3a3338')      // basalt grit at a foot
  B(-.02,-1.2+((n>>>7)%4)*.9,z(0)+.52,.06,1.1,.24,'#5a6a86')   // where the beam has been heat-blued
  if(o.snow){
   m.poly(SNOWCAP,0,-3,z(-3)+.81,0,3,z(3)+.81,0,3,z(3)+.88,0,-3,z(-3)+.88)
   for(const t of [-3,0,3])B(0,t,z(t)+1.01,.17,.17,.06,SNOWCAP)
  }
  return true
 }
 if(o.type==='drystone'){
  // One six-metre run of dry wall, laid as fourteen stones of three heights in two courses, each one a
  // little proud or shy of the line and shaded from one of three greys - which is the whole trick, since
  // a wall built of one box at one colour reads as a kerb. Follows the fall of the ground like the fence.
  // THIRTY BOXES AND FIVE COLOURS ALREADY, which is the standard met - and yet all 83 walls in the
  // world were THE SAME WALL. Every stone's grey, height and offset came off `k`, its index in the
  // run, so stone 7 of every wall in the game was the same grey at the same height proud of the same
  // line. A wall built of thirty boxes repeated 83 times reads as generated exactly as hard as one
  // built of three. So the only thing changed here is that `k` is now H(o, 101+k) - the stone's grey,
  // height, thickness and how far it stands proud come off WHERE THE WALL IS - plus three parts a dry
  // waller would name: a THROUGH STONE laid across the width to tie the two faces together, the GAP
  // where a stone has come out with the stone itself lying in the grass at the foot, and the moss on
  // the shaded side.
  const rise=o.rise||0,z=t=>rise*(t/6),n=H(o,0x12d)
  const GREY=['#b4ae9d','#a9a392','#bdb7a6']
  const hole=(n>>>3)%17                                        // which stone has come out, if any
  for(let k=0;k<14;k++){
   const q=H(o,101+k)
   const t=-3+k*(6/14)+.21, hi=.4+(q%4)*.09
   if(k===hole)continue                                        // the gap where one has come out
   B(((q>>>5)&1?.055:-.055)+((q>>>7)%3-1)*.015,t,z(t),.5+((q>>>9)&3)*.02,6/14*.94,hi,GREY[(q>>>11)%3])
  }
  for(let k=0;k<9;k++){
   const q=H(o,151+k)
   const t=-3+k*(6/9)+.33
   B(((q>>>5)&1?-.05:.05),t,z(t)+.5+(q%3)*.02,.46,6/9*.9,.28+(q%3)*.03,GREY[(q>>>11)%3])
  }
  // A THROUGH STONE, laid right across the wall to tie its two faces together - the one stone in a dry
  // wall that sticks out of both sides, and the reason the thing stands up at all.
  {const q=H(o,0x139),t=-3+(q%5)*1.2+.6
   B(0,t,z(t)+.5,.68,.42,.22,'#9e9887')}
  // The capstones, set on edge across the top - one of them a little thicker, one knocked askew.
  for(let k=0;k<7;k++){const q=H(o,181+k),t=-3+k*(6/7)+.43
   B(((q>>>3)%3-1)*.02,t,z(t)+.82,.54+((q>>>5)&3)*.02,6/7*.8,.1+((q>>>7)&3)*.015,(q&1)?'#c3bcab':'#b8b1a0')}
  B(((n>>>7)&1?.3:-.3),-2.2+((n>>>9)%4)*1.4,-.04,.34,.44,.18,GREY[(n>>>11)%3])   // the fallen stone
  B(((n>>>13)&1?.27:-.27),-1.6+((n>>>15)%4)*1.1,z(0)+.18,.06,.7,.3,'#5f7a46')    // moss on the shaded side
  if(o.snow)for(let k=0;k<7;k++){const t=-3+k*(6/7)+.43
   B(0,t,z(t)+.94,.6,6/7*.82,.07,SNOWCAP)}
  return true
 }
 // ('willowrow' is in city/models-trees2.js now - two pollarded willows and the stump of a third,
 //  with nine shoots out of each knuckle, a bundle of cut withies on the bank and nettles at the ends.
 //  It was CUT, not copied: the CATEGORY chain in models.js is asked BEFORE vergeModel, so a branch
 //  left here would never draw again. It still reads the `rise` this file gives the item.)
 if(o.type==='fieldfence'){
  // THE FIELD BOUNDARY - 427 sections in 2,401 chunks of seed 413, the longest line in the
  // countryside, and the thing the eye follows out of the windscreen for whole minutes at a time. It
  // was THREE BOXES IN ONE TIMBER: three identical posts and two flat rails, repeated without a
  // single difference for as far as the road ran.
  //
  // WHY THE HORIZONTALS ARE POLYGONS AND THE REST ARE BOXES. A box in this engine is axis aligned and
  // cannot tilt, and a fence has to follow the fall of the ground across its six metres (`rise`) or it
  // floats at one end and is buried at the other. So the strands and the top rail are sloping quads -
  // which are a sixth of a box each in triangles - and every part that stands UP is a real box.
  //
  // THE BOX BUDGET. Twelve a section, 5,100 over the sweep. models-barriers.js spent six on each of
  // 3,493 parapets and twenty-six on each of 130 railings; a fence at 427 can carry twelve, and the
  // half of them that are droppers are what let a stock fence read as wire rather than as a plank.
  //
  // Parts: the soil mounded round the end post, the post - one section in six is a STRAINING post,
  // thicker and braced back on the diagonal - the frost-split head of it in two halves, the galvanised
  // staple the top wire is nailed through, the mid post and its sawn cap, four droppers holding the
  // strands apart, three wire strands with a sag between the posts, the top rail, a tuft of grass the
  // mower missed and - on one fence in five - the tuft of wool a sheep left on the top wire.
  const rise=o.rise||0, z=t=>rise*(t/6), gate=o.style===1, n=H(o,0x3f)
  const WOOD=['#7d6248','#8a6b4c','#6e563f'], PALE='#9c8362', STEEL='#9aa3ae'
  const soil=((n>>>21)&1)?'#6e5f45':'#7a6a4e', rail=((n>>>23)&1)?'#8f7357':'#a8906e'
  const post=WOOD[n%3]
  if(gate){
   // THE FIVE-BAR GATE, one chunk in seven, and the way into somebody's field. It was TWO boxes - a
   // heavy post at each end and nothing hung between them, which is a gateway, not a gate.
   // Parts: the two hanging posts with their sawn caps and the soil rammed round them, the hanging
   // stile and the shutting stile, three bars and the diagonal brace that stops a gate dropping, two
   // hinge straps, the latch, and the chain looped over the shutting post.
   const sag=((n>>>3)%4)*.02                                  // a gate that has been hung a while drops
   for(const d of [-1,1]){
    B(0,d*3,z(d*3)-.12,.46,.5,.16,soil)                       // the soil rammed round the post
    B(0,d*3,z(d*3),.26,.26,1.52,'#6b5238')                    // the heavy post
    B(0,d*3,z(d*3)+1.52,.31,.31,.08,PALE)                     // its sawn cap
   }
   B(0,-2.7,z(-2.7)+.3,.11,.12,1.1,'#8a6b4c')                 // the hanging stile
   B(0,2.6,z(2.6)+.3-sag,.11,.12,1.08,'#8a6b4c')              // the shutting stile
   for(const h of [.42,.88,1.34])
    m.poly(rail,0,-2.7,z(-2.7)+h,0,2.6,z(2.6)+h-sag,0,2.6,z(2.6)+h-sag+.09,0,-2.7,z(-2.7)+h+.09)
   m.poly(rail,0,-2.7,z(-2.7)+.42,0,2.6,z(2.6)+1.34-sag,0,2.6,z(2.6)+1.26-sag,0,-2.7,z(-2.7)+.34)  // the brace
   for(const h of [.5,1.22])B(0,-2.86,z(-2.86)+h,.06,.44,.1,'#6e7883')     // the hinge straps
   B(0,2.76,z(2.76)+.92,.07,.3,.13,STEEL)                     // the latch
   B(.08,2.9,z(2.9)+1.1,.06,.14,.3,'#c9ced6')                 // the chain looped over the post
   if(o.snow){
    m.poly(SNOWCAP,0,-2.7,z(-2.7)+1.43,0,2.6,z(2.6)+1.43-sag,0,2.6,z(2.6)+1.43-sag+.07,0,-2.7,z(-2.7)+1.5)
    for(const d of [-1,1])B(0,d*3,z(d*3)+1.6,.32,.32,.07,SNOWCAP)
   }
   return true
  }
  const strain=((n>>>5)%6)===0                                // one section in six strains the wire
  const pw=strain?.21:.14
  const lean=(((n>>>7)%5)-2)*.022
  const top=1.26+((n>>>9)%4)*.035                             // no two posts the same height
  const mid=1.18+((n>>>11)%4)*.04
  B(0,-3,z(-3)-.11,pw+.24,.36,.15,soil)                       // the soil mounded round the end post
  B(0,-3,z(-3),pw,pw,top,post)                                // the post itself
  // its head, split in two by fifty winters of frost - pale where the sapwood is open to the weather
  B(-.036+lean,-3,z(-3)+top,pw*.44,pw,.18+((n>>>13)%3)*.03,PALE)
  B(.036+lean*1.5,-3,z(-3)+top,pw*.44,pw,.13+((n>>>15)%3)*.03,PALE)
  B(-.075,-3,z(-3)+top*.63,.05,.07,.1,STEEL)                  // the staple the top wire is nailed through
  // The diagonal brace. A strainer braces back ALONG the fence line into the last span, not out
  // across the verge - which is what a real one does, and also what keeps the model inside the box the
  // car collides with (tools/sizes.mjs allows 3.6x the item's 34 cm width).
  if(strain)
   m.poly('#6e563f',.05,-2.94,z(-2.94)+top*.76,.05,-1.65,z(-1.65),.05,-1.5,z(-1.5),.05,-2.94,z(-2.94)+top*.68)
  B(lean*.6,0,z(0),.12,.12,mid,post)                          // the mid post, leaning its own way
  B(lean*.6,0,z(0)+mid,.15,.15,.055,PALE)                     // its sawn cap
  for(const k of [-2,-1,1,2]){                                // the droppers, keeping the strands apart
   const q=(n>>>(17+k+2))&3
   B(lean*.3,k*1.02,z(k*1.02)+.3+q*.02,.05,.05,top-.42,'#5e4a35')
  }
  for(const h of [.42+((n>>>25)%3)*.02,.78,top-.1]){           // the strands, sagging between the posts
   const d0=z(-3)+h, d1=z(3)+h, dm=(d0+d1)/2-.055
   m.poly(STEEL,0,-3,d0,0,0,dm,0,0,dm+.04,0,-3,d0+.04)
   m.poly(STEEL,0,0,dm,0,3,d1,0,3,d1+.04,0,0,dm+.04)
  }
  m.poly(rail,0,-3,z(-3)+top-.06,0,3,z(3)+top-.06,0,3,z(3)+top+.05,0,-3,z(-3)+top+.05)   // the top rail
  B(.1,-2.1+((n>>>27)%4)*1.4,-.04,.2,.3,.2+((n>>>29)%3)*.07,'#6f8a46')   // a tuft the mower missed
  // The tuft of wool a sheep left on the top wire, on one fence in five - and not under snow, which is
  // both true and what keeps a snowy section at nine colours rather than ten.
  if(!o.snow&&((n>>>19)%5)===0)B(-.06,1.2,z(1.2)+top*.62,.1,.17,.12,'#efeade')
  if(o.snow){
   m.poly(SNOWCAP,0,-3,z(-3)+top+.05,0,3,z(3)+top+.05,0,3,z(3)+top+.12,0,-3,z(-3)+top+.12)
   B(0,-3,z(-3)+top+.19,.22,.22,.07,SNOWCAP)
   B(lean*.6,0,z(0)+mid+.055,.18,.18,.07,SNOWCAP)
  }
  return true
 }
 if(o.type==='vista'){
  // THE LAY-BY somebody built because the land falls away here - 14 of them in the world, which is few
  // enough to buy twenty-eight boxes. It was SIXTEEN: a wall of seven stones, a coping, two piers and
  // a plank bench.
  // Parts: the wall along the lip, laid as seven stones whose grey, height and set-back come off where
  // the lay-by IS rather than off the stone's number in the run; the coping over them; a pier at each
  // end with its cap; the bench - two legs, a seat of three separate planks and a back, with the worn
  // patch in the middle of the seat where everybody sits; the cast plaque on the wall naming what you
  // are looking at; and the moss down the shaded side of one pier.
  const GREY=['#8d8779','#9b9487','#948d80'], n=H(o,0x203)
  for(let k=0;k<7;k++){const q=H(o,211+k),t=-4.2+k*1.4
   B(.7+((q>>>3)%3-1)*.03,t,0,1.1,1.36,.74+(q%4)*.07,GREY[(q>>>7)%3])}
  B(.7,0,.87,1.24,9.3,.16,'#a9a295')                        // the coping over them
  for(const d of [-1,1]){B(.7,d*4.7,0,1.2,1.2,1.15,GREY[2]);B(.7,d*4.7,1.15,1.3,1.3,.18,'#b3ab9d')}
  B(.14,((n>>>3)&1)?4.7:-4.7,.1,.1,1.1,.9,'#5f7a46')        // moss down the shaded side of a pier
  B(.07,-1.2+((n>>>5)%3)*1.2,.4,.07,.5,.34,'#6d5340')       // the cast plaque naming the view
  for(const d of [-1,1])B(-1.1,d*1.05,0,.16,.16,.45,'#6d5340')         // the bench legs
  for(const k of [-1,0,1])                                  // the seat, three planks with gaps
   B(-1.1+k*.42,0,.45,.38,2.5,.11+((n>>>(9+k+1))&1)*.02,'#8a6a4e')
  B(-1.1,((n>>>13)%3-1)*.5,.56,1.1,.8,.03,'#9c7a56')        // worn pale where everybody sits
  B(-1.55,0,.58,.16,2.5,.46,'#8a6a4e')                      // the back
  return true
 }
 if(o.type==='zonesign'){
  // The board faces the driver, so it is wide across x and thin along y - the way city/models.js draws
  // a street sign's blade. Built the other way round first, which left the lettering on a 30 cm edge
  // nobody can see: a sign the width of the road with nothing on it.
  // 83 of them in the world, naming the country ahead and the country behind, and it was FOUR BOXES:
  // two legs, a green board and a slightly greener board on it.
  // Parts: a concrete footing and the mud splashed up each leg, two legs with bolt caps, the board,
  // the lighter inner panel with a white border round it, two fixing bolts, the county crest plate at
  // the top, and the strip of white reflective tape low on each leg that is the only thing you see of
  // a sign like this at night.
  const white='#f4f7fb', frame='#4b5361', n=H(o,0x1f3)
  const lean=(((n>>>3)%5)-2)*.012
  for(const d of [-1,1]){
   B(d*2.3,0,-.12,.5,.52,.18,'#9a948a')                     // the concrete footing
   B(d*2.3+lean*d,0,0,.2,.2,2.7,frame)                      // the leg
   B(d*2.3,0,0,.22,.22,.26+((n>>>(7+d))&3)*.05,'#6e5f45')   // mud splashed up it
   B(d*2.3,-.11,.9,.16,.04,.22,white)                       // the reflective tape
   B(d*2.3+lean*d,0,2.7,.25,.25,.08,'#6e7883')              // its bolt cap
  }
  if(o.snow)B(0,0,4.05,5.3,.3,.08,SNOWCAP)
  B(lean,0,2.55,5.4,.26,1.5,'#1b6b53')                      // the board
  B(lean,0,2.6,5.16,.3,1.4,white)                           // the white border round the panel
  B(lean,0,2.63,5.08,.32,1.3,'#2a8566')                     // and the panel itself
  for(const d of [-1,1])B(lean+d*2.3,-.14,2.9,.12,.04,.12,'#6e7883')   // the fixing bolts
  B(lean,-.15,4.05,.6,.06,.34,'#d8ae4e')                    // the county crest plate on top
  m.text(o.txt[0],0,-.19,3.3,.6,white,4.7)
  m.pose(Math.PI);m.text(o.txt[1],0,-.19,3.3,.6,white,4.7);m.pose(0)
  return true
 }
 const pole='#6b4a32',dark='#4e3523',steel='#9aa3ae'
 // THE SNOW POLE WAS NOT BEING DRAWN AT ALL, and nothing said so. This branch used to sit BELOW a
 // `if(o.type!=='linepole'&&o.type!=='markerpost')return false` guard, so vergeModel() answered no to
 // every snow pole in the world and the chain fell through to the generic `else` at the end of
 // models.js prop() - which paints an unclaimed item as a plain box in '#c48744' with two stripes.
 // Every snow pole in the game was a brown-orange post. Nothing threw, nothing warned, tools/verge.mjs
 // was green because it checks the ITEM (its height, its zone, its snow flag) and never the model, and
 // a screenshot of a wrong post looks exactly like a screenshot of a right one unless you know what it
 // should be. The branch is now ABOVE the guard, and the type it claims is its own.
 // (AUDIT.md, "When you cannot see the thing you just added" - this was the first case, not drawn at
 // all, and the thing that found it was counting the boxes a built model actually emits.)
 if(o.type==='snowpole'){
  // THE SNOW POLE - the 2.35 m banded pole that marks the verge where a plough has buried it. Tall
  // enough to stand clear of a ploughed bank, banded so it reads against white rather than
  // disappearing into it. Parts: the driven foot and the grit rammed round it, seven to nine bands
  // (never the same number twice running, and never starting on the same colour), the steel ferrule
  // that stops the head splitting, a black collar, the orange reflector near the top and the painted
  // tip above it.
  const n=H(o,0x5c)
  const bands=7+((n>>>3)&1)*2, bz=(o.h-.3)/bands, first=(n>>>5)&1
  const lean=(((n>>>7)%5)-2)*.01
  B(0,0,-.06,.34,.34,.1,((n>>>9)&1)?'#9a9382':'#8d8775')            // the grit rammed round the foot
  B(0,0,0,.17,.17,.16,'#4a4e55')                                    // the driven steel foot
  for(let k=0;k<bands;k++)
   B(lean*k/bands,0,.16+k*bz,.14,.14,bz+.01,(k+first)%2?'#d94f3a':'#f3f1ea')
  B(lean,0,o.h-.14,.17,.17,.05,steel)                               // the ferrule round the head
  B(lean,0,o.h-.32,.16,.16,.07,'#2f3138')                           // the collar under the reflector
  B(lean,0,o.h-.25,.19,.19,.14,'#ff8a3c')                           // the reflector
  B(lean,0,o.h-.09,.13,.13,.1,'#ffe14d')                            // the painted tip
  if(o.snow){
   B(lean,0,o.h,.16,.16,.07,SNOWCAP)
   B(0,0,-.06,.46,.46,.22+((n>>>11)&3)*.05,SNOWCAP)                 // the bank ploughed up against it
  }
  return true
 }
 if(o.type==='markerpost'){
  // THE ROADSIDE DELINEATOR - 808 of them in 2,401 chunks of seed 413, five to every country road,
  // and the most numerous thing this file puts down. It was TWO boxes in two near-identical whites: a
  // white stick with a slightly whiter stick on top, and eight hundred of them identical to the
  // centimetre down every road in the world. That is the repetition problem in its purest form.
  //
  // THE BOX BUDGET, and it is the same arithmetic models-barriers.js did for the parapet. That file
  // gave 3,493 concrete parapets SIX boxes and 130 graveyard railings TWENTY-SIX, on the grounds that
  // a flat wall at speed shows nothing a driver sees. A marker post sits between the two at 808 - but
  // unlike a parapet it is the thing the car passes WITHIN A METRE of, at eye level, five times a
  // chunk, so it gets eight: 6,464 boxes over the sweep, against the parapets' 20,958. What fixes a
  // thousand identical posts is not the eighth box, it is that no two of them are the same eight.
  //
  // Parts: the grit it is driven into, the post leaning a degree off true, the mud traffic has thrown
  // up its foot, the black collar, the reflector on the road face and the one on the back, the cap -
  // greyed off on one post in four and chipped on another - and the grass grown up against it.
  const n=H(o,0x6d)
  const lean=(((n>>>3)%5)-2)*.013
  const body=((n>>>7)&3)?'#eceadf':'#dad5c6'                        // one post in four has greyed off
  const top=o.h-.05-((n>>>11)&3)*.025
  B(0,0,-.07,.28+((n>>>13)&3)*.03,.3,.11,((n>>>17)&1)?'#9a9382':'#8d8775')  // the grit round its foot
  B(0,0,-.02,.14,.14,top,body)                                      // the post
  B(lean,lean,-.02,.145,.145,.16+((n>>>19)&3)*.035,'#86764f')       // mud thrown up the foot
  B(lean,lean,top*.72,.16,.16,.09,'#2f3138')                        // the black collar
  B(lean,-.085,top*.72+.09,.12,.03,.21,o.style?'#d94f3a':'#f7f3e4') // the reflector, road face
  B(lean,.085,top*.72+.09,.12,.03,.21,o.style?'#f7f3e4':'#d94f3a')  // and the one facing back
  B(lean*1.7,lean*1.7,top,.17,.17,.055,((n>>>23)&3)?'#c9c5b6':'#a79e8c')   // the cap
  B(.09,-.07,-.05,.19,.23,.16+((n>>>27)&3)*.05,'#6f8a46')           // grass grown up against it
  if(o.snow)B(lean*1.7,lean*1.7,top+.055,.19,.19,.06,SNOWCAP)
  return true
 }
 if(o.type!=='linepole')return false
 if(o.snow)B(0,0,7.24,.16,2.6,.09,SNOWCAP)
 // THE POWER POLE - 316 of them, two to a country road, and the thing that gives the road its spine
 // and its sense of speed. It was FOUR boxes: one 8.4 m stick, a crossarm and two insulators, every
 // pole in the world the same stick.
 // Parts: the earth mounded round the foot, the creosoted lower third (which is why the bottom of a
 // real pole is almost black), the splice collar, the shaft above it, the crossarm with a timber brace
 // under each end, four insulators on their steel pins, the pole's number plate at eye height, two
 // step bolts, and - where the line steps down to a farm - the transformer can and its second arm.
 const n=H(o,0x77)
 const lean=(((n>>>3)%5)-2)*.02, tar=2.1+((n>>>5)%4)*.18, splice=5.2+((n>>>7)%4)*.22
 B(0,0,-.1,.72,.72,.14,((n>>>9)&1)?'#7a6a4e':'#6e5f45')          // the earth mounded round the foot
 B(0,0,0,.3,.3,tar,'#3f2d1f')                                    // the creosoted butt
 B(0,0,tar,.28,.28,splice-tar,pole)                              // the shaft
 B(lean*.4,lean*.4,splice,.3,.3,.08,steel)                       // the splice collar
 B(lean,lean,splice+.08,.24,.24,8.4-splice-.08,pole)             // and the top section, narrower
 B(lean,lean,7.1,.1,2.5,.14,dark)                                // the crossarm, turned across the road
 for(const d of [-1,1]){
  m.poly(dark,lean,d*.3,6.68,lean,d*1.05,7.1,lean,d*1.05,7.16,lean,d*.3,6.74)   // its timber brace
  B(lean,d*.92,7.24,.13,.13,.3,steel)                            // the insulator pin
  B(lean,d*.92,7.44,.17,.17,.12,'#d8d2c4')                       // the porcelain insulator on it
  if(o.style){                                                   // the step down to a farm
   B(lean,d*.42,6.2,.5,.12,.5,'#3d4654')                         // the transformer can
   B(lean,d*.42,6.7,.14,.14,.1,steel)                            // its bushing
  }
 }
 B(.16,0,1.52+((n>>>11)%5)*.12,.05,.3,.22,'#d8d2c4')             // the pole's number plate, at eye height
 for(const k of [0,1])B(-.16,0,.95+k*.52,.07,.16,.05,steel)      // the step bolts
 // Nettles at the foot of one pole in four - and only where there is no snow, which is both true of
 // nettles and what keeps a snowy transformer pole at nine colours rather than eleven.
 if(!o.snow&&((n>>>13)&3)===0)B(.1,.1,0,.34,.34,.5+((n>>>17)%4)*.14,'#6f8a46')
 // Half a span each way. Sag is a fraction of the span, so the wire hangs the same whatever the poles
 // are standing on, and the half stops at the midpoint with the dip a full span would have there.
 const half=(dx,dy,dz)=>{
  if(!dx&&!dy)return
  const span=Math.hypot(dx,dy),sag=span*.055
  for(const d of [-1,1]){
   const ox=-dy/span*d*.92,oy=dx/span*d*.92
   let ax=ox,ay=oy,az=7.3
   for(let k=1;k<=4;k++){
    const t=k/8                      // only as far as the midpoint
    const qx=ox+dx*t,qy=oy+dy*t,qz=7.3+dz*t-sag*4*t*(1-t)
    m.poly('#2b2f38',ax,ay,az,qx,qy,qz,qx,qy,qz-.09,ax,ay,az-.09)
    ax=qx;ay=qy;az=qz
   }
  }
 }
 half(o.nx||0,o.ny||0,o.nz||0)
 half(o.px||0,o.py||0,o.pz||0)
 return true
}
