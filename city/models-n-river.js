// The river itself - category "nature" in city/catalogue.js, rank 2 in the renovation order.
//
// The models this file is responsible for:
// cascadeStep plungePool riverRapids eddyPool logJam beaverDam cutBank gravelSpit millRace floodWrack
//
// WHY THIS FILE EXISTS. The medieval river (city/riverside.js) is 192 chunks of ONE SHAPE: road, grass
// bank, eighteen metres of flat teal, grass bank, road, repeated. It had a timber landing in one chunk
// in three, a rowing boat beside most of those, and a weir wherever city/hydrology.js takes the fall all
// at once - three man-made things and NOTHING THE RIVER ITSELF DOES. A river is the most legible thing
// in a landscape: it falls, it breaks white over rock, it eats one bank and builds the other, it piles
// timber against a snag, and it leaves a line of grass in a tree fork two metres above where it is
// today. None of that was in the game at all.
//
// WHAT EACH OF THE TEN IS FOR, because the ten had to be ten DIFFERENT READINGS and not ten pools:
//   cascadeStep  - bedrock across the channel with the water falling over it. The water above the lip
//                  stands HIGHER than the river, the white pours through two notches in the rock, and
//                  the tailwater below is back at river level. It is the one VERTICAL water here.
//   plungePool   - a rock bowl you look down into. A hole is dug downwards and a model is not, so the
//                  RIM carries the relief and the water stacks UP from a gravel floor inside it.
//   riverRapids  - a shoal of cobble with boulders standing out of it and a standing wave behind each
//                  one. Fast, flat and WHITE; nothing else in this game has broken water in open channel.
//   eddyPool     - the slack behind a point bar: still, nearly black water with a line of scum curling
//                  on it. The one piece of water here that is not moving.
//   logJam       - trunks crossed against a snag with a root plate on end. A TANGLE: boxes are axis
//                  aligned, so that is logs along x crossed by logs along y, which is what a jam is.
//   beaverDam    - sticks and mud across the channel with a pond behind it and a lodge on the bank.
//                  Architecture, built by something that is not a person - nothing else in the world is.
//   cutBank      - the outside of a bend, undercut: a WALL OF EARTH standing out of the water with
//                  tree roots hanging from its face. The only vertical earth on the river.
//   gravelSpit   - three shingle ridges with wet runnels braided between them, coarse at the root and
//                  sand at the tip. GROUND you drive over, graded along its own length.
//   millRace     - a stone leat with a sluice gate and its winding gear. Masonry and iron, worked by
//                  hand, where everything else here is rock, timber or water.
//   floodWrack   - a raft of grass and sticks jammed in a tree's fork, two metres up, with the silt
//                  line on the trunk below it. The only one of the ten that is ABOVE YOUR HEAD, and
//                  the only one that tells you what the river does in a year you are not watching.
//
// Read RENOVATION.md before you change a shape. The short version: "more cubey" means MORE BOXES,
// each one a part you can NAME, never a smoother curve. Five to ten colours. Nothing perfectly flat,
// straight or uniform - vary by a hash of the position, never Math.random(), because the chunk mesh
// is built once and kept.
//
// THE FIVE RULES THIS FILE WAS WRITTEN AGAINST. Four were paid for by other agents and are in
// RENOVATION.md; the fifth is this file's own and is the one that decides whether any of it is visible:
//
//  1. ON WATER, z = 0 IS THE WATER SURFACE, AND THERE IS NOTHING BELOW IT. Measured on seed 413 at
//     chunk -36,-20: across the channel surface() says 'water' and ground() returns exactly
//     hydrology's waterZ, to three decimals, at every u from 16 to 32. city/terrain.js brings the land
//     down to the water and the chunk's own ground mesh, painted '#3b8fb0' (city/ground.js), IS the
//     river. So a box drawn at a negative z on a water tile is inside an opaque mesh and can never be
//     seen - there is no "under the water" to draw in. Every box in every water model here starts at
//     z >= 0, deep water is a DARKER box standing proud of the river rather than a hole in it, and
//     a shallow is a lighter box standing on top of that. The bank, measured the same way, rises
//     0.30 m at u=15, 0.57 at 14, 1.09 at 12 and 1.15-1.35 at the field: so a bank model's own earth
//     face standing 1.4-1.6 m out of the water meets the field it belongs to.
//  2. A HOLE IS DUG DOWNWARDS AND A MODEL IS NOT. A chunk mesh has no subtraction, so a box sealed
//     inside another box is a draw call you paid for and can never see. The plunge pool is the case in
//     point: its water is not a dark box inside the rock, it stands on a gravel floor that is WIDER
//     than it, inside a rim that leaves the middle open. The beaver dam's spillway is not a notch
//     drawn into the crest - the crest courses STOP short of it and the white water stands in the gap
//     they leave. And a shallow drawn level with the water it lightens is buried in it.
//  3. A FLAT MODEL ON FLAT GROUND IS A DOORMAT. The camera looks DOWN, so what reaches the screen of
//     a low model is its PLAN - a salt marsh with 24 cm of relief read as an olive rectangle lying on
//     the sand. Every model here that is low carries real relief: the spit's ridges stand 0.5 m over
//     runnels at 0.16, the rapids' boulders stand 0.78 m off a 0.22 m shoal, the eddy's point bar
//     stands 0.64 m over water standing 0.12.
//  4. A PART BELONGS TO THE FACE IT SITS ON, not to a fraction of w. A seabird ledge rung round l*.5
//     stood 40 cm clear of a wall that had tapered in to l*.41. So every course below is placed off
//     the course under it, worked out first: the cut bank's roots hang off the x the middle course
//     actually reaches, and the rapids' weed sits on the apron's own top.
//  5. THE SILHOUETTE IS FIXED AND WHAT FILLS IT IS NOT. models.js measured() caches a model's drawn
//     top and spread per SHAPE - type, size, style, orientation - and a position is not in that key.
//     So in every model here the single tallest box (the crag cap, the rim cap, the lead boulder, the
//     crest cap, the turf tuft, the cobble ridge, the handwheel, the lead limb) is at a CONSTANT
//     height off the item's own h, and nothing is pushed further out by a hash - parts move AROUND a
//     fixed circle or are mirrored, never scattered wider.
import {mix} from './region.js'

// A THING'S OWN NUMBER, steady for the life of the world - the same idea as models-n-woodland.js
// seedOf. The chunk mesh is built once and kept, so anything that varies has to vary by WHERE a thing
// is and never by when it is drawn; and a position in metres has to go through mix() or the low bits
// never move, which is exactly what `&1` and `%3` read (AUDIT.md, "Hashing a position"). The style is
// folded in so the catalogue page - which builds every model at x:0, y:0 - shows the varieties apart.
const seedOf=(o,s)=>(mix(0,Math.round(o.x),Math.round(o.y))+(s|0)*7919)>>>0
// AND A FRESH HASH PER PART, which is the point of it rather than a convenience. vary(n,k) reads bit k
// of one 32-bit number and JavaScript shifts modulo 32, so a nine-part model asking for bit 35 gets
// bit 3 again and two parts move together for ever (RENOVATION.md). Every loop below re-mixes with
// its own index instead of shifting further, so there are no bits to run out of.
const H=(o,k)=>mix(k,Math.round((o.x||0)*4),Math.round((o.y||0)*4))>>>0
// EVERY FIELD IS PULLED OUT WITH >>>, NEVER A BARE >>. mix() ends in >>>0, so half of all positions
// come back above 2^31; `n>>3` reads that as a signed int32 and returns a NEGATIVE number, `%3` of
// which is 0, -1 or -2, and COLOURS[-1] is undefined - which box() quietly declines to draw.
const vary=(n,k,amp)=>((((n>>>k)&7)/7)-.5)*2*amp
const lift=(n,k,amp)=>(((n>>>k)&7)/7)*amp
const pick=(n,k,arr)=>arr[(n>>>k)%arr.length]

export function riverModel(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m)
 // WHICH WAY THE WATER IS GOING, and which side the land is on. Both are read off the item rather than
 // guessed: city/riverside.js works the flow out of the ground the same way it does for the weir (the
 // pool below a step is the lower one) and the bank out of which side of the channel the item sits on.
 // tools/typenames.mjs builds every model from a plain item with neither field, so both default.
 const dn=o.face?1:-1                       // +y is downstream when dn is 1
 const sd=o.side===-1?-1:1                  // the land is at +x when sd is 1

 if(t==='cascadeStep'){
  // A BEDROCK STEP. The river comes to a ledge of rock lying across the channel, is held up behind it,
  // pours through the two notches the rock leaves, and lands white in the tailrace. The whole step is
  // the model's own: the river it stands in is flat, so the water ABOVE the lip is a box standing
  // 0.90 m proud of the surface and the tailwater below is a box standing 0.15 m proud of it. That is
  // the only way round rule 1 - there is no digging the pool below a fall.
  //
  // Parts: three bedrock slabs across the channel at three heights, a worn pale lip course on each,
  // the held water behind them with its sunlit skin, two chutes of white standing in the notches, two
  // banks of broken white at the foot, the tailwater, three plumes of spray standing on the white,
  // two shoulder crags at the banks with their caps, two mats of weed on the wet stone, two boulders
  // wedged on the ledge, and two streamers of weed drawn over the lip.
  const n=seedOf(o,s),hw=w/2,hl=l/2
  const ROCK='#8d8470',ROCKL='#c6bb9c',ROCKD='#5c5546'
  const WAT='#2b93ad',SHAL='#59cdd4',FOAM='#e6f7fb',SPRAY='#bfeaf2',WEED='#3f7a3c'
  // the ledge: three slabs with 1.8 m notches between them, which is what the chutes stand in
  // x, HALF width, height. Found by tools/buried.mjs: this column held the FULL width, so the side
  // slabs spanned x -8.9 to -1.7 of a 15 m channel, the two notches the chutes stand in did not exist,
  // and both chutes were drawn inside solid rock. Box count, palette, height and piece count all green.
  const SLAB=[[-hw*.707,hw*.24,.82],[0,hw*.1133,.86],[hw*.707,hw*.24,.82]]
  SLAB.forEach(([sx,sh,sz],k)=>{
   const q=H(o,0x701+k)
   B(sx,dn*hl*.087,0,sh*2,hl*.87,sz+((q>>>7)%3)*.03,ROCK)        // the slab
   B(sx,-dn*hl*.27,sz,sh*1.86,hl*.2,.13,ROCKL)                   // its worn lip course, on the upstream face
  })
  B(0,-dn*hl*.674,0,hw*1.96,hl*.652,.90,WAT)                     // the water held up behind the lip
  B(vary(n,3,.3),-dn*hl*.652,.90,hw*1.3,hl*.42,.05,SHAL)        // its sunlit skin, ON it and not level with it
  for(const e of [-1,1]){
   B(e*hw*.347,dn*hl*.043,0,hw*.253,hl*.91,.95,FOAM)             // the chute, standing in the notch the rock left
   B(e*hw*.347,dn*hl*.748,0,hw*.307,hl*.478,.34,FOAM)            // the broken white where it lands
   B(e*hw*.56,dn*hl*.413,.82,hw*.16,hl*.217,.09,WEED)            // weed on the wet stone below the lip
   B(e*hw*.52,-dn*hl*.287,.95,hw*.12,hl*.174,.07,WEED)           // and a streamer drawn over the lip itself
   B(e*(hw-.85),0,0,1.9,hl*1.5,1.42,ROCKD)                       // the shoulder crag at the bank
   B(e*(hw-.85),dn*.15,1.42,1.5,hl*1.2,.13,ROCK)                 // its cap - the tallest box, CONSTANT at h
   B(e*hw*.347+vary(n,6+e,.3),dn*hl*.695,.34,.8,.8,.42+lift(n,9,.2),SPRAY)   // spray off the white
  }
  B(0,dn*hl*.774,0,hw*1.87,hl*.435,.15,SHAL)                     // the tailwater, back at river level
  B(0,dn*hl*.826,.15,.9,.9,.36,SPRAY)                            // the plume in the middle of it
  B(vary(n,12,.5),dn*hl*.152,.86,1.05,1.05,.52,ROCKD)            // a boulder wedged on the middle slab
  B(-hw*.667,-dn*hl*.043,.82,.86,.86,.44,ROCKL)                  //  ...and one on the west slab
  return true
 }

 if(t==='plungePool'){
  // A ROCK BOWL YOU LOOK DOWN INTO. The trap this model exists to avoid is the one RENOVATION.md names
  // outright - a hole is dug downwards and a model is not - so none of it is a hole: the RIM carries
  // the relief, standing 1.5 m out of the river on both sides and only 0.62 m on the downstream lip
  // the pool spills over, and the water STACKS UP from a gravel floor inside it. The floor is wider
  // than the water, so its edge reads as a shelf all round rather than vanishing under it.
  //
  // Parts: two upstream rim walls with a notch between them, the chute pouring through the notch, the
  // low downstream lip, two tall side rims with their pale caps, two bleached high-water bands standing
  // proud of them, the gravel floor, the deep water on it, the boil of upwelling on the water, the foam
  // collar where the chute lands, two fallen slabs standing up through the pool, an undercut ledge
  // jutting out over it, three boulders on the rim, and two tufts of weed in the crevices.
  const n=seedOf(o,s),hw=w/2,hl=l/2
  const ROCK='#8f8673',ROCKL='#c4b99d',ROCKD='#5d5747',GRAV='#a79d87'
  const DEEP='#17788f',SHAL='#59cdd4',FOAM='#e6f7fb',WEED='#3f7a3c',PALE='#d8d2bc'
  for(const e of [-1,1]){
   B(e*hw*.49,-dn*hl*.797,0,hw*.82,hl*.406,1.05,ROCK)            // the upstream rim, notched in the middle
   B(e*(hw-.7),dn*.0,0,1.4,hl*1.85,1.36,ROCK)                    // the side rim, the tall part of the bowl
   B(e*(hw-.7),dn*.3,1.36,1.15,hl*1.44,.14,ROCKL)                // its cap - the tallest box, CONSTANT at h
   B(e*(hw-.7+.82),dn*.3,.95,.3,hl*1.31,.14,PALE)                // the bleached high-water band on the outside
   B(e*hw*.49,-dn*hl*.68,1.05,.72,.72,.3+lift(n,3+e,.14),ROCKD)  // a boulder on the upstream rim
   B(e*hw*.72,-dn*hl*.85,1.05,.5,.5,.1,WEED)                     // weed in the crevice behind it
  }
  B(0,-dn*hl*.72,0,hw*.2,hl*.56,1.12,FOAM)                       // the chute, in the gap the rim left
  B(0,dn*hl*.86,0,hw*1.9,hl*.28,.62,ROCKD)                       // the lip the pool spills over
  B(0,dn*hl*.031,0,hw*1.48,hl*1.375,.10,GRAV)                    // the gravel floor of the bowl
  B(0,dn*hl*.031,.10,hw*1.32,hl*1.188,.52,DEEP)                  // the deep water, standing ON the floor
  B(vary(n,6,.5),-dn*hl*.19,.62,hw*.52,hl*.56,.06,SHAL)          // the boil of upwelling, ON the water
  B(0,-dn*hl*.47,.62,hw*.38,hl*.41,.22,FOAM)                     // the foam collar where the chute lands
  B(-hw*.38,dn*hl*.34,0,1.1,1.3,.92,ROCKD)                       // a fallen slab standing up through the pool
  B(hw*.32,-dn*hl*.16,0,.9,1.0,.78,ROCK)                         //  ...and a second one
  B(hw*.64,-dn*hl*.44,1.02,1.6,hl*.63,.26,ROCKD)                 // the undercut ledge, out over the water
  // NOTHING STANDS ON THE SIDE RIM'S CAP. The cap is this model's tallest box and is at a constant
  // height off h (rule 5), so a boulder on top of it leaves the item's own height - measured, 1.82 m
  // against a claim of 1.50 - and this one was not touching anything at all: 2 pieces, found by
  // tools/buried.mjs. The rim furniture stands on the upstream rim and on the spill lip instead.
  B(-hw*.38,dn*hl*.86,.62,.66,.66,.3,ROCKD)                      // the third boulder, on the spill lip
  // THE CORNER STONES STAND ON THE RIM, not beside it: at z 0 they were inside the course they were
  // meant to break the line of - 100% of one of them - which is this model's own trap for the third
  // time (tools/rivermodels.mjs). The two upstream sit on the upstream rim at 1.05 and the two
  // downstream on the spill lip at 0.62, and nothing reaches past the cap at h.
  for(let k=0;k<4;k++){
   const q=H(o,0x7e1+k),e=k&1?1:-1,up=k<2
   B(e*hw*.76,(up?-dn*hl*.78:dn*hl*.8),up?1.05:.62,hw*.26,hl*.28,(up?.3:.5)+((q>>>5)%3)*.05,ROCKL)
  }
  return true
 }

 if(t==='riverRapids'){
  // A SHOAL WITH THE RIVER BREAKING OVER IT. Everything here stands on a bed of cobble 0.22 m proud of
  // the river, which is both what makes rapids - shallow water over a bar - and what keeps every part
  // of the model OUTSIDE the thing under it: the glassy tongue, the boulders, the white crests and the
  // weed all sit on the bed's own top rather than level with the river they are in.
  //
  // Parts: three tiles of cobble bed, the glassy tongue of fast smooth water above the break, seven
  // boulders of four sizes with the lead one at the item's own height, a wet dark apron round each,
  // seven standing waves breaking behind them, two slack pockets of lighter water, two streamers of
  // weed, a bank of white at the tail, and the gravel bars against each bank.
  const n=seedOf(o,s),hw=w/2,hl=l/2
  const COB='#8a8270',GRAV='#aaa18a',STONE='#b7ad94',STONED='#665e4e'
  const GLASS='#2b93ad',SHAL='#59cdd4',FOAM='#eaf8fb',WEED='#3f7a3c'
  for(let k=-1;k<=1;k++){
   const q=H(o,0x711+k+1)
   B(k*hw*.627,dn*vary(q,5,hl*.07),0,hw*.72,hl*1.6,.20+((q>>>9)%3)*.02,COB)   // the bed, in three tiles
  }
  B(vary(n,2,.6),-dn*hl*.603,.22,hw*1.49,hl*.552,.09,GLASS)       // the tongue of fast smooth water
  const LEAD=h-.29                                               // the lead boulder alone reaches h - CONSTANT
  for(let k=0;k<7;k++){
   const q=H(o,0x721+k)
   const bx=(k-3)*hw*.273,by=dn*((q>>>5)%3-1)*hl*.28             // AROUND the bed, never pushed wider
   const sz=.72+((q>>>9)%4)*.19,ht=k===0?LEAD:LEAD*(.46+((q>>>13)%4)*.14)
   B(bx,by,.22,sz*1.6,sz*1.5,.07,STONED)                         // the wet apron at its waterline
   B(bx,by,.29,sz,sz*.9,ht,(q>>>17)&1?STONE:STONED)              // the boulder
   B(bx,by+dn*(sz*.45+.45),.22,sz*1.1,1.2,.26+((q>>>21)%3)*.06,FOAM)  // the standing wave behind it
   // THE WEED GOES ON THE MIDDLE BOULDERS. On the outer two it was 100% inside the gravel bar against
   // the bank, which no count could see - tools/buried.mjs found it.
   if(k===2||k===3)B(bx,by-dn*(sz*.55+.3),.29,.3,.8,.05,WEED)    // weed off a boulder's upstream face
  }
  for(const e of [-1,1]){
   B(e*hw*.42,dn*hl*.21,.22,hw*.3,hl*.34,.06,SHAL)               // a slack pocket of lighter water
   B(e*(hw-.85),dn*hl*.1,.22,1.7,hl*1.24,.14,GRAV)               // the gravel bar against the bank
  }
  B(0,dn*hl*.81,.22,hw*1.79,hl*.345,.20,FOAM)                    // the bank of white at the tail
  return true
 }

 if(t==='eddyPool'){
  // THE SLACK BEHIND A POINT BAR. Every other piece of water on this river is moving; this one is not,
  // and that is the whole reading - nearly black still water with a curl of scum on it, held in behind
  // a nose of shingle. Low, so it carries its relief the way RENOVATION.md insists a low model must:
  // the bar stands 0.64 m over water standing 0.12, and the reeds on its crest reach the item's height.
  //
  // Parts: the shingle bar and its pale crest, three cobble lumps on it, the slack water, the lighter
  // margin on top of it, three arcs of scum curling round, two rafts of floating leaves, a sunken
  // branch standing through the surface with two stubs, four clumps of reed on the crest, a tongue of
  // washed shingle at the foot of the bar, and two cobbles standing in the shallow.
  const n=seedOf(o,s),hw=w/2,hl=l/2
  const SHIN='#968d79',SHINL='#c2b89d',COB='#7d7564'
  const SLACK='#1b6f85',SHAL='#59cdd4',FOAM='#e6f7fb',LEAF='#6f9a3c',WOOD='#5a4a38',REED='#4f8a3c'
  B(-sd*hw*.5,dn*hl*.42,0,hw*1.0,hl*.86,.50,SHIN)                // the nose of shingle that makes the eddy
  B(-sd*hw*.44,dn*hl*.38,.50,hw*.76,hl*.66,.14,SHINL)            // its pale crest
  for(let k=0;k<3;k++){
   const q=H(o,0x731+k)
   B(-sd*hw*(.26+k*.2),dn*hl*(.25+((q>>>9)%3)*.22),.64,.42+lift(q,13,.2),.4,.22,COB)
  }
  B(sd*hw*.3,-dn*hl*.1,0,hw*1.28,hl*1.42,.12,SLACK)              // the slack water itself
  B(sd*hw*.42,-dn*hl*.26,.12,hw*.52,hl*.5,.05,SHAL)             // its lighter margin, ON it
  // THE WHOLE ARC IS MIRRORED, not just the centre it swings about. The curve used to add
  // cos(a)*hw*.52 to an x that sd had already flipped, so on the bank where sd is -1 the scum swung
  // the wrong way - into the shingle bar - and the first of the three arcs was 99% inside it. The
  // model measured perfectly on the other bank, which is how it got past tools/buried.mjs: that tool
  // builds the one example the even sweep finds, and this is a fault of ONE SIDE. tools/rivermodels.mjs
  // sweeps three seeds and found it.
  for(let k=0;k<3;k++){
   const a=k*1.15+.6                                             // the scum, curling ON the surface
   B(sd*(hw*.3+Math.cos(a)*hw*.52),dn*(Math.sin(a)*hl*.5-hl*.1),.12,.9,.34,.06,FOAM)
  }
  for(const e of [-1,1])B(sd*hw*(.2+e*.26),-dn*hl*(.3+e*.2),.17,.56,.5,.04,LEAF)   // rafts of floating leaves
  B(sd*hw*.12,dn*hl*.28,0,hw*.74,.34,.40,WOOD)                   // the sunken branch, through the surface
  B(sd*hw*.46,dn*hl*.28,.40,.26,.26,.46,WOOD)                    //  its two stubs, clear of the water
  B(sd*hw*.0,dn*hl*.4,.40,.24,.24,.3+lift(n,5,.14),WOOD)
  for(let k=0;k<4;k++){
   const q=H(o,0x741+k)                                          // reed on the crest - the lead one reaches h
   B(-sd*hw*(.18+k*.14),dn*hl*(.2+((q>>>9)%4)*.18),.64,.3,.28,k?(h-.64)*(.5+((q>>>13)%3)*.2):h-.64,REED)
  }
  // the washed shingle lies at the bar's DOWNSTREAM foot. Upstream it stopped 67 cm short of the bar
  // and was a second, floating object (tools/buried.mjs: 2 pieces).
  B(-sd*hw*.6,dn*hl*.92,0,hw*.5,hl*.4,.22,SHINL)                 // the tongue of washed shingle at its foot
  for(const e of [-1,1])B(sd*hw*(.62+e*.1),dn*hl*e*.64,.12,.34,.32,.24,COB)        // cobbles in the shallow
  return true
 }

 if(t==='logJam'){
  // TIMBER PILED AGAINST A SNAG. Boxes are axis aligned, so a tangle is logs along x crossed by logs
  // along y at different heights - which is both cubey and what a jam actually looks like from a car.
  // The river piles up against its upstream face, so there is a lip of water standing 0.62 m proud
  // there with foam on top of it, and slack dark water behind.
  //
  // Parts: the snag driven into the bed in two lengths, the root plate standing on end with two spokes,
  // four trunks - two along the channel and two across it - each with its pale sawn end, three branch
  // stubs woven between them, the mat of small debris caught at the face, the water piling against it,
  // the foam on that, the slack water below, two pads of foam in the gaps, a bundle of reed caught on
  // the snag, and a peeling of bark on the top trunk.
  const n=seedOf(o,s),hw=w/2,hl=l/2
  const SNAG='#6b5a42',LOG1='#8a7355',LOG2='#5e5042',PALE='#d8c49a'
  const DEBRIS='#8f7c56',WAT='#2b93ad',FOAM='#e6f7fb',DEEP='#17788f',REED='#4f8a3c'
  B(-hw*.2,-dn*hl*.17,0,.68,.68,h*.68,SNAG)                      // the snag, driven in
  B(-hw*.2+.25,-dn*hl*.17,h*.68,.56,.56,h*.32,SNAG)              //  and its broken top - CONSTANT at h
  B(-hw*.43,-dn*hl*.17,0,1.5,.5,h*.86,LOG1)                      // the root plate, standing on end
  B(-hw*.43,-dn*hl*.17,.25,1.9,.42,h*.59,LOG1)                   //  the wider disc of it
  for(const e of [-1,1])B(-hw*.43+e*.9,-dn*hl*.17,.2,.9,.3,.22,LOG2)    // two root spokes off it
  B(hw*.18,-dn*hl*.33,.10,hw*1.43,.72,.66,LOG1)                  // the long trunk along the channel
  B(hw*.9,-dn*hl*.33,.10,.12,.72,.66,PALE)                       //  its sawn end
  B(hw*.03,dn*hl*.2,.74,hw*1.23,.66,.60,LOG2)                    // the second one, laid over it
  B(-hw*.6,dn*hl*.2,.74,.12,.66,.60,PALE)                        //  and its sawn end
  B(hw*.48,dn*hl*.04,.2,.62,hl*.87,.58,LOG1)                     // a trunk across the channel
  B(-hw*.57,dn*hl*.11,.5,.58,hl*.74,.54,LOG2)                    //  and another
  for(let k=0;k<3;k++){
   const q=H(o,0x751+k)
   B(hw*(-.3+k*.3),dn*hl*.2+(k-1)*.22,1.34,.9+lift(q,13,.5),.22,.18,k&1?LOG1:PALE)
  }
  B(0,-dn*hl*.65,0,hw*1.57,.55,.46,DEBRIS)                       // the mat of small debris at the face
  B(0,-dn*hl*.87,0,hw*1.93,.7,.62,WAT)                           // the water piling against it
  B(0,-dn*hl*.85,.62,hw*1.3,.5,.12,FOAM)                        //  and the foam on top of that
  B(0,dn*hl*.8,0,hw*1.83,.9,.10,DEEP)                            // the slack water below the jam
  for(const e of [-1,1])B(e*hw*.72,dn*hl*.09,0,1.6,hl*1.13,.26,FOAM)   // foam in the gaps at each end
  B(-hw*.12,-dn*hl*.09,h*.46,.5,.5,h*.4,REED)                    // a bundle of reed caught on the snag
  return true
 }

 if(t==='beaverDam'){
  // STICKS AND MUD ACROSS THE CHANNEL. The only architecture on this river that was not built by a
  // person, and the only model here whose point is that it HOLDS WATER BACK: the pond behind it stands
  // 1.05 m proud of the river and the tailwater below is back at 0.12.
  //
  // THE SPILLWAY IS NOT A NOTCH DRAWN INTO THE CREST. A chunk mesh has no subtraction, so the two top
  // courses and the mud cap STOP SHORT of it and the white water stands in the gap they leave, which
  // is the same argument as the badger sett's throat (models-n-woodland.js) in water.
  //
  // Parts: three courses of stick, six sticks laid across them, the mud cap along the crest, the mud
  // plaster on the upstream face, the pond and its glassy skin, the spillway water standing in the gap,
  // the tailwater, the foam below the spill, the lodge with its mud cap and entrance, the haul-out
  // slide, two gnawed stumps, two peeled white sticks on the crest, a float of cut branches on the
  // pond, and a spray of green browse stuck into the plaster.
  const n=seedOf(o,s),hw=w/2,hl=l/2
  const STICK='#8a7355',STICKD='#5e4a33',MUD='#6b5841',PALE='#ddcba2'
  const WAT='#2b93ad',SHAL='#59cdd4',FOAM='#e6f7fb',TAIL='#1f84a0',LEAF='#5d8f3f'
  // THE NOTCH IS AT THE END OF THE DAM, not a third of the way along it. At hw*.56 the gap the top
  // courses leave was crossed by the stick row and roofed by the mud cap, so two of the six sticks were
  // drawn inside the white water standing in it - found by tools/buried.mjs, 100% of each.
  const NOTCH=hw*.72                                             // where the dam is left open
  B(0,-dn*hl*.038,0,hw*1.95,hl*.73,.70,STICK)                    // the bottom course, the full width
  B(vary(n,2,.3)-hw*.19,dn*hl*.019,.70,hw*1.46,hl*.615,.52,STICKD)   // the second, stopping short of the notch
  B(vary(n,5,.3)-hw*.19,-dn*hl*.019,1.22,hw*1.2,hl*.5,.36,STICK)     // the third
  B(-hw*.19,0,1.58,hw*1.07,hl*.385,h-1.58,MUD)                   // the mud cap on the crest - CONSTANT at h
  for(let k=0;k<6;k++){
   const q=H(o,0x761+k)
   B((k-2.5)*hw*.21,dn*hl*.115,((q>>>5)&1)?.70:1.22,.26,hl*.85,.22,(q>>>9)&1?STICKD:PALE)
  }
  // the plaster STOPS SHORT OF THE LODGE. Run the full width it swallowed the lodge's entrance tunnel
  // whole - 86% of it - which is the fault this model had three of (tools/buried.mjs).
  B(hw*.14,-dn*hl*.44,0,hw*1.72,.6,1.15,MUD)                     // the mud plaster on the upstream face
  B(hw*.15,-dn*hl*.77,0,hw*1.68,hl*.46,1.05,WAT)                 // the pond it holds back
  B(hw*.15+vary(n,8,.4),-dn*hl*.75,1.05,hw*1.0,hl*.3,.06,SHAL)  //  its glassy skin, ON it
  B(NOTCH,dn*hl*.115,.70,hw*.3,hl*.85,.48,FOAM)                  // the spill, standing in the gap
  // THE TAILWATER HAS TO TOUCH THE DAM. At hl*.73 it began 40 cm downstream of the dam's own face, so
  // it and the foam under the spill were a second, floating object.
  B(0,dn*hl*.6,0,hw*1.92,hl*.56,.12,TAIL)                        // the tailwater, against the dam's face
  B(NOTCH,dn*hl*.65,.12,hw*.35,hl*.54,.30,FOAM)                  //  and the foam under the spill
  B(-hw*.83,-dn*hl*.58,0,hw*.35,hl*.78,.95,STICK)                // the lodge, against the bank
  B(-hw*.83,-dn*hl*.58,.95,hw*.27,hl*.62,.42,MUD)                //  its mud cap
  // THE ENTRANCE REACHES FORWARD OF THE LODGE, INTO THE POND, which is the badger sett's argument in
  // water (models-n-woodland.js): a throat drawn inside the mound it belongs to is a part you paid for
  // and can never see. Downstream it was 100% inside the lodge, and moved clear of the lodge it was
  // 100% inside the dam's own bottom course instead - two different burials of one box.
  B(-hw*.83,-dn*hl*.92,0,hw*.19,.8,.5,STICKD)                    //  and the entrance out into the pond
  B(-hw*.71,-dn*hl*.35,0,hw*.21,hl*.54,.52,MUD)                  // the haul-out slide onto the dam
  for(const e of [-1,1]){
   // THE STUMPS ARE DOWNSTREAM. Upstream, one of them stood 91% inside the pond and the other was
   // wholly inside the lodge - both found by tools/buried.mjs.
   B(e*hw*.88,dn*hl*.6,0,.5,.5,.62,STICKD)                       // a gnawed stump on the bank below the dam
   B(e*hw*.88,dn*hl*.6,.62,.34,.34,.2,PALE)                      //  cut to a point
   // ...placed off the MUD CAP'S own edge, which is hash-free, and not off a fraction of w: at hw*.45 the
   // east stick depended on where the hash had put the course under it and came away at some positions.
   B(e>0?hw*.385:-hw*.76,dn*hl*.1,1.58,.9,.18,.14,PALE)          // a peeled stick, clear of the mud cap
  }
  B(hw*.32,-dn*hl*.81,1.11,hw*.29,.8,.18,PALE)                   // a float of cut branches on the pond
  B(-hw*.37,-dn*hl*.5,1.15,.7,.5,.5,LEAF)                        // green browse stuck into the plaster
  return true
 }

 if(t==='cutBank'){
  // THE OUTSIDE OF A BEND, UNDERCUT. The only vertical earth on the river: a wall standing 1.5 m out
  // of the water with the field's turf capping it and the roots of what grows up there hanging out of
  // its face. Measured against the real bank (rule 1): the grass is 0.57 m above the water at u=14 and
  // 1.09 at u=12, so a face this tall meets the field it has eaten into.
  //
  // THE UNDERCUT IS BUILT, NOT DUG. The foot course is set BACK and the middle course stands 0.94 m
  // proud of it, which is what an undercut is - you cannot subtract a bite out of a box.
  //
  // Parts: the recessed foot course, the overhanging middle course, the upper course, the turf cap and
  // the lip of turf hanging over the face, three root bundles off the middle course's own face, three
  // rootlets below them, three burrow mouths standing proud of it, three slumped blocks fallen against
  // the foot, the sand ledge the river has graded at the waterline, two cobbles on it, and three tufts
  // of grass on the cap - the lead one at the item's height.
  const n=seedOf(o,s),hw=w/2,hl=l/2
  const EARTH='#6e5a3f',EARTHD='#4a3a26',EARTHL='#8a734e'
  const TURF='#5c8b3c',GRASS='#79b04a',ROOT='#9c8460',ROOTD='#6b5a42',SAND='#bda97f',COB='#7c7a74'
  const FACE=-sd*hw*.29                                          // where the middle course actually reaches
  B(sd*hw*.57,0,0,hw*.86,hl*1.9,.62,EARTHD)                      // the foot course, set back
  B(sd*hw*.355,dn*hl*.03,.62,hw*1.29,hl*1.82,.72,EARTH)          // the middle course, standing proud of it
  B(sd*hw*.41,-dn*hl*.03,1.34,hw*1.18,hl*1.73,.50,EARTHL)        // the upper course
  B(sd*hw*.48,0,1.84,hw*1.05,hl*1.82,.20,TURF)                   // the turf cap
  B(-sd*hw*.19,dn*hl*.09,1.84,hw*.25,hl*1.39,.20,TURF)           //  and the lip of it over the face
  for(let k=0;k<3;k++){
   // A PART BELONGS TO THE FACE IT SITS ON (rule 4). The rootlet used to take its own z off its own
   // hash, so at 2 of the 16 positions tools/connected.mjs builds this at it drifted off the bundle it
   // hangs under and the model came apart. It is placed off the bundle's own z now.
   const q=H(o,0x771+k),yy=dn*(k-1)*hl*.52,zb=.7+lift(q,5,.42)
   B(FACE-sd*.3,yy,zb,.7,.34,.14,ROOT)             // a root bundle out of the face
   B(FACE-sd*.46,yy,zb-.12,.5,.24,.12,ROOTD)                     //  a rootlet hanging off the bundle itself
   B(FACE-sd*.14,yy-dn*hl*.14,zb+.3,.34,.3,.22,EARTHD)           // a burrow mouth, proud of the face
   B(sd*hw*(.05+((q>>>17)%3)*.06),dn*(k-1)*hl*.58,0,1.4,1.3,.3+lift(q,21,.14),EARTHD)   // a slumped block
  }
  B(-sd*hw*.45,dn*hl*.03,0,hw*.59,hl*1.52,.14,SAND)              // the sand ledge at the waterline
  for(const e of [-1,1])B(-sd*hw*(.4+e*.12),dn*e*hl*.5,.14,.4,.38,.26,COB)   // cobbles on it
  for(let k=0;k<3;k++){
   const q=H(o,0x781+k)                                          // grass on the cap - the lead tuft reaches h
   B(sd*hw*(.1+((q>>>5)%4)*.18),dn*(k-1)*hl*.56,2.04,.5,.6,k?(h-2.04)*(.45+((q>>>9)%3)*.22):h-2.04,GRASS)
  }
  return true
 }

 if(t==='gravelSpit'){
  // A TONGUE OF SHINGLE REACHING INTO THE CHANNEL, graded along its own length: coarse cobble at the
  // root where the river drops what it cannot carry, finer shingle in the middle, sand at the tip.
  //
  // THIS IS THE FLAT ONE, which is exactly the model RENOVATION.md says reads as a painted rectangle
  // from a car. So it is built as THREE RIDGES WITH WET RUNNELS BRAIDED BETWEEN THEM - the crests stand
  // 0.5 to 0.66 m and the runnels 0.16, which is a shadow you can see at speed - rather than as one
  // graded slab.
  //
  // Parts: three shingle ridges, two runnels of water braided between them with a streamer of weed in
  // each, a cobble cap on the first ridge and a pale one on the second, the cobble storm ridge at the
  // root standing at the item's height, the dark wet toe at the tip, a driftwood stick with its stub,
  // two big cobbles, and three pieces of pale shell litter on the sand.
  const n=seedOf(o,s),hw=w/2,hl=l/2
  const SHIN='#a1977f',SHINL='#cfc4a5',SHIND='#746c5a',SAND='#d6c79a'
  const COB='#7c7a74',WAT='#2b93ad',WOOD='#6b5a42',WEED='#3f7a3c',PALE='#e3dcc4'
  const q0=H(o,0x791)
  B(sd*hw*.25,-dn*hl*.645,0,hw*1.5,hl*.645,.52+((q0>>>5)%3)*.03,SHIN)    // the first ridge
  B(sd*hw*.1,-dn*hl*.242,0,hw*1.65,hl*.194,.16,WAT)                      // the runnel between them
  B(sd*hw*.1,dn*hl*.081,0,hw*1.6,hl*.452,.46+((q0>>>9)%3)*.03,SHIN)      // the second ridge
  B(sd*hw*.05,dn*hl*.403,0,hw*1.55,hl*.194,.16,WAT)                      // the second runnel
  // what the shell litter below sits ON. Laid at a flat .40 it was inside this ridge two thirds of the
  // time, because the hash lifts the ridge's own top to .43 or .46 (tools/buried.mjs: 100% of all three).
  const SANDTOP=.40+((q0>>>13)%3)*.03
  B(sd*hw*.2,dn*hl*.742,0,hw*1.4,hl*.516,SANDTOP,SAND)                   // the third, sand at the tip
  B(sd*hw*.3,-dn*hl*.645,.52,hw*1.2,hl*.5,.14,COB)                       // the cobble cap on the first
  B(sd*hw*.14,dn*hl*.081,.46,hw*1.25,hl*.35,.12,SHINL)                   //  and the pale cap on the second
  B(sd*(hw-.7),0,.52,1.4,hl*1.74,h-.52,COB)                              // the storm ridge - CONSTANT at h
  B(-sd*(hw-.6),dn*hl*.1,0,1.2,hl*1.42,.22,SHIND)                        // the dark wet toe at the tip
  B(sd*hw*.22,-dn*hl*.645,.66,hw*.6,.26,.20,WOOD)                        // a driftwood stick on the crest
  B(-sd*hw*.1,-dn*hl*.52,.66,.24,.6,.18,WOOD)                            //  and its broken stub
  for(const e of [-1,1])B(sd*hw*(.05+e*.3),dn*hl*(.081+e*.1),.58,.44,.4,.26,COB)   // two big cobbles
  for(let k=0;k<2;k++){
   const q=H(o,0x7a1+k)
   B(sd*hw*(.2+((q>>>5)%3)*.22-.2),dn*hl*(k?.403:-.242),.16,.7,.18,.05,WEED)       // weed in the runnel
  }
  B(sd*hw*.62,dn*hl*.62,SANDTOP,hw*.5,hl*.34,.24,WOOD)                   // a bleached root wad at the root
  B(sd*hw*.62,dn*hl*.62,SANDTOP+.24,hw*.3,hl*.2,.1,SHINL)                //  and the shingle piled against it
  B(-sd*hw*.2,-dn*hl*.9,0,hw*.8,hl*.2,.14,SHIND)                         // a wet mud lens in the lee
  for(let k=0;k<3;k++){
   const q=H(o,0x7b1+k)
   B(sd*hw*(.34-k*.26),dn*hl*(.56+((q>>>9)%3)*.12),SANDTOP,.26,.24,.06,PALE)   // shell litter on the sand
  }
  return true
 }

 if(t==='millRace'){
  // A STONE LEAT AND ITS SLUICE. The one worked thing on the river that is masonry and iron: everything
  // else here is rock, timber, earth or water. It stands on the bank, so z = 0 is the grass rather than
  // the water, and the leat's own water therefore has to stand ON A STONE FLOOR between its walls -
  // which is the same answer rule 2 forces everywhere else and is also, as it happens, how a leat is
  // actually built.
  //
  // Parts: two coursed side walls with their coping, the stone floor between them, the water on it and
  // its glassy skin, the moss line at the waterline on each wall, the head wall across the landward
  // end, the timber sluice gate standing proud of it, the lifting rod, two posts and the cross head of
  // the winding gear, the handwheel in two crossed spokes at the item's height, two wing walls flaring
  // to the river, the grating over the intake with three bars, the flagstone apron with two worn
  // stones on it, and the white of the overflow leaving the intake.
  const n=seedOf(o,s),hw=w/2,hl=l/2
  const STONE='#a79f8c',STONEL='#d2c9ae',STONED='#79715f',FLAG='#bcb199'
  const TIMB='#6f5538',IRON='#3c4450',WAT='#2b93ad',SHAL='#59cdd4',FOAM='#e6f7fb',MOSS='#4d7a3a'
  const GATE=sd*hw*.675                                          // where the gate and its gear stand
  for(const e of [-1,1]){
   B(0,e*dn*hl*.614,0,hw*1.92,hl*.25,1.05,STONE)                 // a side wall of the leat
   B(0,e*dn*hl*.614,1.05,hw*1.96,hl*.3,.16,STONEL)               //  its coping
   B(0,e*dn*hl*.464,.26,hw*1.67,.14,.12,MOSS)                    //  and the moss line at the waterline
   B(-sd*hw*.875,e*dn*hl*.795,0,.9,.9,.85,STONE)                 // a wing wall flaring to the river
  }
  B(0,0,0,hw*1.92,hl*.977,.26,STONED)                            // the stone floor between the walls
  B(0,0,.26,hw*1.75,hl*.864,.30,WAT)                             // the water, standing ON the floor
  B(vary(n,3,.4),dn*hl*.045,.56,hw*1.0,hl*.42,.05,SHAL)         //  and its glassy skin
  B(sd*hw*.812,0,0,.5,hl*1.41,1.75,STONE)                        // the head wall across the leat
  B(GATE,0,.26,.22,hl*.682,1.20,TIMB)                            // the timber sluice gate, proud of it
  B(GATE,0,1.46,.12,.12,.29,IRON)                                //  its lifting rod
  for(const e of [-1,1])B(GATE,e*dn*hl*.386,1.75,.18,.18,.55,IRON)    // the winding gear's two posts
  B(GATE,0,2.30,.22,hl*.91,.22,IRON)                             //  the cross head between them
  B(GATE,dn*hl*.5,2.52,.14,.9,h-2.52,IRON)                       // the handwheel - CONSTANT at h
  B(GATE,dn*hl*.5,2.52,.6,.14,h-2.52,IRON)                       //  in two crossed spokes
  // THE BARS STAND PROUD OF THE RAIL. Drawn inside a frame of the same iron they were 89% buried in it
  // and the grating read as a plain slab (tools/buried.mjs).
  B(-sd*hw*.958,0,.72,.26,hl*.95,.18,IRON)                       // the head rail of the grating
  for(let k=-1;k<=1;k++)B(-sd*(hw*.958+.1),dn*k*hl*.25,.26,.24,.16,.62,IRON)   // its three bars, proud of it
  B(sd*hw*.167,dn*hl*.886,0,hw*1.25,.9,.20,FLAG)                 // the flagstone apron beside the sluice
  for(let k=0;k<2;k++){
   const q=H(o,0x7c1+k)
   B(sd*hw*(.4-k*.5+vary(q,5,.2)),dn*hl*.886,.20,.8,.7,.07,STONEL)       // a worn stone on the apron
  }
  for(const e of [-1,1])B(sd*hw*.729,e*dn*hl*.705,0,.46,.5,1.3,STONED)   // a buttress at the head wall
  B(-sd*hw*1.04,0,.26,.5,hl*.727,.22,FOAM)                       // the overflow leaving the intake
  return true
 }

 if(t==='floodWrack'){
  // A RAFT OF GRASS AND STICKS JAMMED IN A TREE'S FORK. The only one of the ten that is above your
  // head, and the only one that says anything about a day you were not there: this is where the water
  // was in the last flood, two metres over where it is now, and the silt line on the trunk below the
  // raft says the same thing twice.
  //
  // Parts: the root flare and two exposed roots, the lower trunk with the silt band standing proud of
  // it, the kinked upper trunk, two limbs of the fork with the lead one reaching the item's height,
  // the wrack raft straddling the fork, three sticks poking out of it, a rag hanging clear below it,
  // two sprays of leaf, a side branch with a second thin collar of wrack on it, moss up the shaded
  // side, a skirt of silt beside the flare, and a bundle of reed caught at the foot.
  const n=seedOf(o,s)
  const BARK='#8a7355',BARKD='#5e4a33',SILT='#8d7a5c',WRACK='#c9b98c'
  const STICK='#a08a63',RAG='#4f7fa8',LEAF='#5d8f3f',MOSS='#4d7a3a'
  const kx=vary(n,9,.16),ky=vary(n,12,.16)                       // the kink: WHERE it leans, not how tall
  B(0,0,0,1.5,1.5,.34,BARKD)                                     // the root flare
  for(const e of [-1,1])B(e*.72,vary(n,2+e,.3),.02,.8,.3,.18,BARKD)   // two exposed roots
  B(0,0,.34,.78,.78,1.90,BARK)                                   // the lower trunk
  B(0,0,1.34,.90,.90,.42,SILT)                                   //  the silt line, standing proud of it
  B(kx,ky,2.24,.66,.66,1.30,BARK)                                // the upper trunk, above the kink
  B(kx-.42,ky,3.54,.46,.42,1.26,BARK)                            // the lead limb of the fork
  B(kx-.42,ky,4.80,.34,.34,h-4.80,BARK)                          //  which alone reaches h - CONSTANT
  B(kx+.40,ky+.1,3.54,.42,.46,1.00,BARK)                         // the second limb
  B(kx,ky+.05,3.32,1.90,1.50,.52,WRACK)                          // the wrack raft, straddling the fork
  // A STICK IS CENTRED ON THE RAFT'S RIM, so half of each one is in the open air - which is the whole
  // point of it. Inside the raft's own footprint all three were 100% buried (tools/buried.mjs).
  for(let k=0;k<3;k++){
   const q=H(o,0x7d1+k),out=k&1?1:-1
   if(k<2)B(kx+out*1.05,ky+.05+((q>>>9)%3-1)*.42,3.5+lift(q,13,.26),1.1+lift(q,17,.4),.16,.12,STICK)
   else   B(kx+((q>>>5)%3-1)*.5,ky+.85,3.5+lift(q,13,.26),.16,1.2+lift(q,17,.4),.12,STICK)
  }
  B(kx-1.0,ky-.78,2.86,.42,.12,.52,RAG)                          // a rag hanging clear below it
  B(kx-.42,ky,4.62,1.00,1.00,.44,LEAF)                           // a spray of leaf on the lead limb
  B(kx+.40,ky+.1,4.54,1.10,1.10,.50,LEAF)                        //  and one on the second
  B(.62,vary(n,15,.2),1.80,1.00,.22,.18,BARK)                    // a side branch
  B(.95,vary(n,15,.2),1.86,.50,.30,.14,WRACK)                    //  with a second thin collar of wrack on it
  B(-.42,vary(n,18,.2),.90,.08,.42,1.10,MOSS)                    // moss up the shaded side
  B(-.95,vary(n,21,.3),0,.9,1.2,.14,SILT)                        // a skirt of silt beside the flare
  B(.9,-.8,0,.7,.5,.30,WRACK)                                    // a bundle of reed caught at the foot
  return true
 }

 return false
}
