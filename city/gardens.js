// WHERE THE CULTIVATED PLANTING STANDS.
//
// The ten models in city/models-n-garden.js - vineyard rows, a laid hedge, a clipped yew, a formal
// bed, an allotment, a greenhouse, a polytunnel, an espaliered apple, a pleached avenue and a
// nursery of young trees in tubes - are put down from here, in the four zones of this world where
// somebody actually tends the ground:
//
//   Orchards      the fruit slopes above the starting city. A barn, a tower, hay, a scarecrow and
//                 six oaks in a grid, and otherwise thirty metres of empty field per chunk.
//   The Heights   the hillside smallholdings. The steepest ground any of this stands on - 0.42 m of
//                 fall in six metres on average - which is exactly where a dead straight row is
//                 worth having, because the straight line is what tells you the hill is a hill.
//   Fields        the medieval farmland, which until now held three haystacks and five fence panels.
//   Polder farm   windmill country's farmsteads.
//
// WHY A PASS OF ITS OWN RATHER THAN A FEW LINES IN world.js make(). Four zones in three different
// biome families are four separate branches of a 500-line function, and the rule each of them needs
// is the same rule: find ground that is flat enough to lay a row on, clear of everything already
// standing there, and hand the model the fall it will have to follow. Written four times that is
// four chances to get it wrong; written here it is one rule (AGENTS.md: never write a rule for one
// thing).
//
// WHY THIS RUNS AFTER city/verge.js. The roadside kit - the telegraph poles at u 9.2, the fence line
// at u 15, the lay-bys, the boundary signs - is placed by vergeIn, and vergeIn SKIPS a pole whose
// spot is already taken: enough skipped poles and tools/verge.mjs fails with "the lines are too
// short". Running after it means the verge gets every spot it wants and the GARDEN moves instead,
// which is the right way round - a telegraph line is infrastructure and a flower bed is not.
// Measured on three worlds after this landed: every pole, fence section, marker post, bus stop, post
// box, lay-by and boundary sign unchanged.
//
// WHY A CHUNK STEPS THROUGH THE TEN KINDS RATHER THAN DRAWING THEM INDEPENDENTLY. RENOVATION.md,
// "A model placed too thinly is a model no check ever measures": tools/connected.mjs,
// tools/modelsplit.mjs and tools/modelcards.mjs all begin by sweeping for ONE PLACED EXAMPLE of each
// type and SKIP a type they cannot find, silently, with the run green. Ten independent draws of a
// tenth each is how a ford got into the valley woods and out of every instrument. So the kind comes
// off an index that advances within the chunk, offset once per chunk from the chunk's own hash: a
// chunk gets several DIFFERENT kinds rather than a random handful of one, and no kind can be
// systematically absent from a sample of chunks.
import {mix} from './region.js'
import {overAt} from './roads.js'
import {logical} from './alignment.js'
// the street section - kerb, footway, verge - from the file that decides it, so a garden knows where the
// pavement ends without keeping a second copy of the number
import {TERRAIN} from './terrain.js'

// The four zones. Nothing else in this world is tended: the city is paved, the desert, the lava and
// the snow grow nothing, the candy land is not a plant, and the valleys and the preserve are wild on
// purpose - that contrast between the wild growth and the ordered growth is what makes both read.
const ZONES=new Set(['Orchards','The Heights','Fields','Polder farm'])

// THE TEN, with the box the world reserves for each and what it is made of. A size table in the file
// that places the model and nowhere else, so the two cannot drift apart - world.js keeps its own for
// the types IT places and this is the same arrangement one level down.
//
// ONLY FOUR OF THEM BLOCK, and each for a reason you can state: a greenhouse and a polytunnel are
// structures, an espaliered apple is a brick wall with a tree on it, and a pleached lime is a tree
// you hit the trunk of. You drive THROUGH a vine row, a laid hedge, a clipped yew, a bed, an
// allotment and a nursery, which is what this game does with planting (the bulb fields, the gorse,
// the hedge wreck) and what makes ploughing straight down a vineyard worth doing at all.
const KINDS=[
 {type:'vineRow',      w:2.2, l:5.9, h:1.85, mat:'leaves'},
 {type:'laidHedge',    w:1.4, l:5.8, h:1.6,  mat:'leaves'},
 {type:'topiaryYew',   w:1.7, l:1.7, h:2.7,  mat:'leaves'},
 {type:'formalBed',    w:4.2, l:3.8, h:.7},
 {type:'allotmentPlot',w:4.6, l:4.2, h:1.85},
 {type:'glassHouse',   w:3,   l:4.6, h:2.8,  mat:'glass'},
 {type:'polyTunnel',   w:3.6, l:6.6, h:2.5,  mat:'plastic'},
 {type:'espalierWall', w:.8,  l:4.6, h:2.1,  mat:'stone'},
 {type:'pleachedLimes',w:1.6, l:3.6, h:4.2,  mat:'wood'},
 {type:'nurseryRows',  w:4.4, l:4,   h:1.55},
]
export const GARDEN_TYPES=KINDS.map(k=>k.type)

// HOW STEEP IS TOO STEEP. A row is laid along the contour or straight up the fall, and either way
// the model cuts itself into courses that meet the field at both ends of every course
// (models-n-garden.js `bed()`), so a normal field is no trouble at all. What IS trouble is the
// hillside: The Heights falls 3.87 m in six metres at its worst, and a vineyard laid down that is
// a flight of stairs with grapes on it. One in five across the item's own long axis is the line -
// steep enough to be interesting, shallow enough to still be a row - and never more than 1.3 m
// whatever the length, because past that the courses stop overlapping each other and the model
// comes apart into separate pieces (tools/connected.mjs).
const steepest=k=>Math.min(1.3,Math.max(k.w,k.l)*.2)

export function gardensIn(seed,b,groundAt){
 if(!b||!ZONES.has(b.zone)||b.landmark||b.secret||b.lake||b.site)return b
 const turn=mix(seed^0x9a4d,b.i*3+1,b.j*5+2)>>>0
 const G=(x,y)=>groundAt(seed,x,y)

 // WHAT IS ALREADY STANDING HERE, and how far a garden has to keep off it. This function does no
 // generating of its own - it is handed the finished chunk - so it can see the farm buildings, the
 // oaks, the hay, the kerb runs, the telegraph poles and the fence line all at once, which is more
 // than any of the branches in world.js make() can see about itself.
 //
 // A BUILDING NEEDS MORE ROOM THAN ITS OWN FOOTPRINT. city/inside.js stoopsIn() runs after this and
 // puts a step, a landing or a ramp in front of every enterable building's door, and city/civic.js
 // groundworks() lays masonry courses standing proud all round one on sloping ground. Clearing the
 // footprint by 30 cm put an allotment on a farmhouse's doorstep; anything big and solid is kept off
 // by 2.6 m, which is past the deepest stoop and the widest foundation both.
 const room=q=>(q.block&&q.w*q.l>20?2.6:q.block?.9:.55)
 const hits=o=>b.items.find(q=>q!==o&&q.w&&q.l&&
  Math.abs(o.x-q.x)<(o.w+q.w)/2+room(q)&&Math.abs(o.y-q.y)<(o.l+q.l)/2+room(q))

 // THE FALL ACROSS A FOOTPRINT, WALKED RATHER THAN SAMPLED AT THE CORNERS. The drawn ground is a
 // mesh of 4 m triangles, so a dip between two corners is lower than either of them - the sampling
 // bug RENOVATION.md records five times over. Walked at about a metre and a half it lands inside
 // every triangle.
 const fallOver=(x,y,w,l)=>{
  let lo=Infinity,hi=-Infinity
  const nx=Math.max(2,Math.ceil(w/1.5)),ny=Math.max(2,Math.ceil(l/1.5))
  for(let p=0;p<=nx;p++)for(let q=0;q<=ny;q++){
   const g=G(x-w/2+w*p/nx,y-l/2+l*q/ny)
   if(g<lo)lo=g;if(g>hi)hi=g
  }
  return hi-lo
 }

 // WHAT THE GROUND DOES THERE, asked rather than assumed.
 //
 // This was the one fault in this file that nothing in the model files could have shown, and it was
 // found by LOOKING: a car teleported to an Orchards garden was parked on a carriageway with the
 // bedding beside it. Measured afterwards with World.surface() over a 41 x 41 chunk sweep, 93 of 266
 // gardens on seed 413 - 35% of them - had road, bridge or ford under some part of them.
 //
 // The reason is worth writing down, because the next pass to go in here will hit it. A ROAD IS NOT
 // AN ITEM. The kerb runs city/curb.js lays along one are items and this pass could see them, which
 // is why it looked as though it was keeping clear; the carriageway itself is terrain, and the only
 // record of where it goes in a chunk is `b.over`, the overlay city/roads.js built. So ask the same
 // two questions World.groundSurface() asks, with the same functions, rather than keeping a second
 // copy of where the roads are:
 //
 //   overAt(b.over,u,v,pad)  every avenue, crescent, bend, bypass and roundabout through the chunk.
 //                           city/roads.js patternsIn() already clears items off these with a pad of
 //                           2.2 + half the item, and that is the pad used here.
 //   the 48 m grid           the roads at the chunk edges. How far in they reach is READ OFF
 //                           city/terrain.js, not typed: it was a literal 9 - 6.6 m of carriageway and
 //                           2.4 m of kerb and footway, the street section of a 13.2 m road - and the
 //                           19.8 m carriageway alone reaches 9.9 m, so every bound in this file was
 //                           inside the street. A pleached lime row and a poly tunnel were standing on
 //                           the pavement (tools/footway.mjs), and the row bounds below (10.2, 38.4,
 //                           9.6, 38.6) were the same numbers from the same road. On an ALIGNED chunk
 //                           the grid is warped,
 //                           so the test goes through logical(), which is the function world.js
 //                           itself uses for it. That one case is 1 of the 93: real, and invisible
 //                           to any amount of reading.
 // how far in from a chunk edge is street rather than field: carriageway, kerb stone and footway. The
 // planted verge behind it is field as far as a garden is concerned - it is planting either way.
 // TWO PADS, BECAUSE THE TWO TESTS ARE TWO DIFFERENT QUESTIONS and one number for both was costing
 // the gardens their field. `pad` is roads.js patternsIn()'s own clearance from an AVENUE or a
 // crescent - 2.2 m plus half the item - and that is roads.js's rule, kept. The grid street at the
 // chunk edge needs no 2.2 m on top: the item simply must not overlap it, so the second test asks for
 // the item's OWN half extent. Asking the grid for 2.2 + half as well put the field's edge at the
 // building line, which left 14 m of a 48 m chunk and lost five garden models outright
 // (tools/catalogue.mjs: allotmentPlot, formalBed, nurseryRows, polyTunnel, vineRow).
 const PAVED=TERRAIN.kerb+TERRAIN.footway
 const paved=(x,y,pad,half=pad)=>{
  if(b.over&&overAt(b.over,x-b.x,y-b.y,pad))return true
  const [sx,sy]=b.aligned?logical(seed,x,y):[x,y]
  const u=((sx%48)+48)%48,v=((sy%48)+48)%48
  return Math.min(u,v,48-u,48-v)<PAVED+half
 }

 let put=0
 const place=(K,u,v)=>{
  if(u-K.w/2<PAVED||u+K.w/2>48-PAVED||v-K.l/2<PAVED||v+K.l/2>48-PAVED)return 0
  const x=b.x+u,y=b.y+v
  const pad=2.2+Math.max(K.w,K.l)/2
  if(paved(x,y,pad,Math.max(K.w,K.l)/2))return 0
  if(fallOver(x,y,K.w,K.l)>steepest(K))return 0
  const o={id:b.id+'/g'+b.items.length,owner:b.id,type:K.type,x,y,
   w:K.w,l:K.l,h:K.h,mat:K.mat,block:!!K.mat,
   style:(Math.round(u*3)+Math.round(v*7))%11}
  // PUSHED CLEAR OF WHATEVER IT IS STANDING IN, along whichever axis needs the least, repeatedly -
  // the same rule city/outdoors.js put() uses, because pushing out of the obstacle itself always
  // converges on the smallest move that clears it, where a fixed step in a fixed direction walks
  // straight into the next thing and then gives up silently.
  for(let k=0;k<12;k++){
   const q=hits(o);if(!q)break
   const dx=(o.w+q.w)/2+room(q)-Math.abs(o.x-q.x),dy=(o.l+q.l)/2+room(q)-Math.abs(o.y-q.y)
   if(dx<dy)o.x+=(o.x>=q.x?1:-1)*dx; else o.y+=(o.y>=q.y?1:-1)*dy
  }
  if(hits(o))return 0                                    // nowhere in this chunk it fits
  const nu=o.x-b.x,nv=o.y-b.y
  if(nu-K.w/2<10.2||nu+K.w/2>38.4||nv-K.l/2<9.6||nv+K.l/2>38.6)return 0
  if(paved(o.x,o.y,pad,Math.max(K.w,K.l)/2))return 0      // it was pushed onto a road
  if(fallOver(o.x,o.y,K.w,K.l)>steepest(K))return 0      //   or onto steeper ground
  // THE FALL THE MODEL WILL HAVE TO FOLLOW: five samples along its own long axis, as metres above or
  // below the ground at its middle, which is the height the renderer stands it at. Without this a
  // row is a flat slab laid across a field that is not - the fault tulipbed had down 33 m of bulb
  // bed, where the planting followed the ground and the bed it grew out of did not.
  const g0=G(o.x,o.y)
  o.g=g0
  o.fall=[0,1,2,3,4].map(t=>+(G(o.x,o.y+(t-2)*(K.l/4))-g0).toFixed(3))
  b.items.push(o)
  put++
  return 1
 }

 // TWO ROWS OF PLOTS DOWN THE CHUNK, both parallel, both starting at the same end - because ORDER is
 // what this whole group of models is about and a garden scattered at random over a field is the one
 // arrangement that throws it away. What varies between chunks is where the first row stands, which
 // kinds come up, and how far down the field each row starts; never whether there are rows.
 let idx=(turn>>>5)%KINDS.length
 // AND THE LANES ARE CHOSEN, NOT ASSUMED. The hash picks where a chunk would LIKE its first row to
 // stand; a crescent or a bypass through the middle of the chunk can put that row on the tarmac, and
 // with a fixed lane the whole chunk then came up empty - the road test cost 54% of all placements
 // before this was added, and the ones it cost were concentrated in the chunks with the most road,
 // which is also where a garden is most worth seeing. So each lane is walked outward from the hash's
 // own preference until it finds one with open ground down most of its length. The chunk still gets
 // two parallel rows; where they stand is decided by what is already there.
 const clear=u=>{let n=0;for(let v=12;v<=36;v+=4)if(!paved(b.x+u,b.y+v,2.6,1.8))n++;return n}
 const want=12.4+((turn>>>3)%6)*1.4
 const lanes=[]
 for(const base of [want,want+9.4+((turn>>>11)%3)*.9]){
  let best=null,bestN=-1
  for(let k=0;k<6;k++){
   const u=base+(k%2?1:-1)*Math.ceil(k/2)*2.8
   if(u<11.5||u>37)continue
   if(lanes.some(L=>Math.abs(L-u)<6))continue
   const n=clear(u)
   if(n>bestN){bestN=n;best=u}
   if(n>=6)break
  }
  if(best!=null&&bestN>=4)lanes.push(best)
 }
 for(let c=0;c<lanes.length;c++){
  const u=lanes[c]
  let v=11.4+((turn>>>(15+c*3))%4)*1.3
  for(let g=0;g<4&&v<37;g++){
   const K=KINDS[idx++%KINDS.length]
   if(place(K,u,v+K.l/2))v+=K.l+1.3
   else v+=2.6
  }
 }
 return b
}
