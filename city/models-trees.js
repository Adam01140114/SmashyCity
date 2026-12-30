// Trees - rank 2 in the renovation order (city/catalogue.js, category "nature").
//
// The models this file is responsible for:
// oak pine palm snowpine birchstand fallenlog
//
// WHY THIS FILE EXISTS. Every prop in the game used to be drawn by one 1,434-line function in
// models.js, so the visual renovation could only ever be done by one agent at a time - several
// agents in one file is slower than one agent in it, and it can lose work outright. The props are
// moving out one group at a time so the renovation can be worked in parallel, one agent per file.
//
// HOW TO MOVE ONE IN. CUT the branch out of wherever it is drawn now (usually the else-if ladder at
// the end of models.js) and write the better version here. Do NOT copy it: the model chain asks each
// function in turn and the FIRST to say yes wins, so a branch claimed in two places means one of
// them silently never draws again - no error, nothing wrong-looking in the diff - and renovating the
// dead one loses the work. tools/modelsplit.mjs is what catches that; tools/typenames.mjs catches
// two chain functions claiming one name.
//
// Read RENOVATION.md before you change a shape. The short version: "more cubey" means MORE BOXES,
// each one a part you can NAME, never a smoother curve. Five to ten colours. Nothing perfectly flat,
// straight or uniform - vary by a hash of the position, never Math.random(), because the chunk mesh
// is built once and kept.
//
// THE DEAD AND WEATHERED GROWTH IS city/models-trees2.js - willowrow, deadtree, cypressHill,
// canopy, splitTrunk and fungusStump. It is a second file rather than more of this one so the two
// can be worked in parallel; its header says where each of its branches was cut from, including the
// two that used to be named here as staying put (willowrow in city/verge.js, cypressHill in
// city/hills.js). Both were CUT, so do not claim either name here - you would not move it back, you
// would break it.
//
// TWO THINGS THE SECOND PASS OVER THESE MODELS LEARNED, so the third does not learn them again:
//
//  1. THE PALETTE IN HERE IS FULL. oak, pine, palm, snowpine and birchstand all sit at exactly ten
//     colours of their own, which is the ceiling tools/modelsplit.mjs holds them to. There is no room
//     left for "just one more" - adding a colour means folding two together first, or declaring the
//     model's own ceiling in the form that check reads (`// PALETTE <type> <n> - <why>`), which is a
//     commitment rather than a blank cheque. Fourteen is the hard stop whatever the reason.
//
//  2. A HASH MAY PICK WHICH PART GOES WHERE. IT MAY NOT PICK HOW FAR OUT. models.js measured() caches
//     a model's drawn footprint per SHAPE - type, size, style, orientation - and a position is not in
//     that key, so two trees of identical size that reach different distances differ from their own
//     cached footprint. tools/roofcut.mjs measures exactly that residual and fails when it passes
//     half of SPREAD_MARGIN, which is 0.75 m. So every lobe, spray, sprig and frond the hash moves in
//     here is moved AROUND a circle of fixed radius, or mirrored by j, and never pushed further out:
//     the silhouette stays the same width while what fills it changes from tree to tree, which is
//     also what makes two of them read apart (RENOVATION.md rule 4).
import {mix} from './region.js'

// A TREE'S OWN NUMBER, steady for the life of the world. The chunk mesh is built once and kept, so
// anything that varies has to vary by WHERE a tree is and never by when it is drawn (AUDIT.md, "What
// a chunk mesh can and cannot do"); and a position in metres has to go through mix() or the low bits
// never move, which is exactly what `&1` and `%3` read (AUDIT.md, "Hashing a position"). The style is
// folded in so the catalogue page - which builds every model at x:0, y:0 - still shows the varieties
// apart from each other.
const seedOf=(o,s)=>(mix(0,Math.round(o.x),Math.round(o.y))+(s|0)*7919)>>>0

// NOTHING WIDE BELOW CAR HEIGHT. tools/sizes.mjs measures what a model draws under 1.6 m against the
// box its item claims, and a tree claims its TRUNK - 0.65 m for a 13 m pine. So every skirt, bough
// and leaf mass in this file starts at or above SKIRT, and the only things below it are the trunk and
// its root flare, both sized from the claimed box rather than from a constant. That last part
// matters: near the treeline alpine.js shrinks a tree to 45% of its height and 60% of its width, so a
// hard-coded "1.8 m up" is not safe and a hard-coded "1 m wide" is not either.
const SKIRT=1.66

// A RING ROUND AN AXIS-ALIGNED MODEL IS A SQUARE, NOT A CIRCLE, and getting that wrong is what made
// a third of this file's sprigs invisible. A chunk mesh draws axis-aligned boxes, so the rim a part
// has to stand proud of is a SQUARE of half-width r - but a part placed at radius r on a CIRCLE sits
// only r*cos45 = 0.71r from that rim on the diagonals. So the ones the hash turned onto the axes
// poked out and the ones it turned onto the diagonals were swallowed: the same model, the same box
// count, half of them visible and half of them not, depending on which way the ring happened to be
// turned. rim() keeps the bearing the hash chose and puts the part on the SQUARE rim at that
// bearing, so every one of them stands the same distance out of the mass it belongs to - which also
// means the footprint no longer changes with the hash, the thing tools/roofcut.mjs measures.
const rim=(a,r)=>{const dx=Math.cos(a),dy=Math.sin(a),m=Math.max(Math.abs(dx),Math.abs(dy))
 return [dx/m*r,dy/m*r]}

export function treesModel(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m)

 if(t==='oak'){
  // A broadleaf in SIX canopy tiers with three lobes and three sprays pushed out of the silhouette,
  // on a trunk that kinks where it forks. Parts you can name: three root flares, the leaf litter
  // drifted round them, two bark slabs that give the trunk a lobed section rather than a square one,
  // the lower trunk, the moss band on its shaded side, the ivy strip climbing it, the burl at the
  // fork, the upper trunk, the main bough reaching out past the canopy, a second bough the other
  // way, six canopy tiers, three outer lobes, three sprays between them, three clumps hanging off
  // the skirt, an acorn cluster at the rim, the bare dead branch out of the crown and the two masses
  // the sun gets to. 1,013 of these in the world, so the boxes go on the silhouette, the tiers and
  // the boughs - what reads at distance - and the only close-range detail is at the foot, where you
  // walk, and at the skirt's edge, which is what is over your head when you are under it.
  const n=seedOf(o,s),j=n&2?1:-1
  const LEAF=n&1?['#4e8a39','#6faa3e','#83be42','#a3d34a','#bfe063']
                :['#44803a','#639f3d','#7cb641','#9ccb47','#b9de5c']
  const bk='#9a6343',dk='#7a4d31',lm='#8a5a3c',mos='#5c7a3a',ac='#c8a24a'
  const fw=Math.max(.5,w*1.3),tw=Math.max(.38,w*.92)
  B(j*.14*w,-.1*w,-.24,fw,fw*.78,.5,dk)                        // root flare, three slabs across each
  B(-j*.1*w,.16*w,-.2,fw*.74,fw,.42,bk)                        // other, all sized off the claimed box
  B(j*.3*w,.26*w,-.18,fw*.5,fw*.52,.34,lm)                     // because alpine.js stunts a tree
  B(-j*.34*w,-.3*w,-.14,fw*.92,fw*.88,.16,LEAF[0])             // the leaf litter drifted round the foot
  B(j*.42*w,.3*w,-.12,fw*.6,fw*.66,.14,ac)
  B(0,0,.18,tw,tw*1.03,h*.36,bk)                               // the trunk up to the fork
  B(j*tw*.56,0,.3,tw*.3,tw*.72,h*.3,dk)                        // two bark slabs: a lobed trunk section
  B(-j*tw*.54,tw*.1,.26,tw*.28,tw*.68,h*.26,lm)
  B(-j*tw*.26,-tw*.5,.22,tw*.58,tw*.22,h*.16,mos)              // the moss band on the shaded side
  B(j*tw*.2,tw*.5,.5,tw*.3,tw*.2,h*.26,mos)                    // and the ivy strip climbing it
  B(j*.1,-.05,h*.3,tw*1.14,tw*1.1,.34,lm)                      // the burl swollen round the fork
  B(j*.13,-.07,h*.33,tw*.8,tw*.82,h*.3,dk)                     // and on past it, kinked
  const base=Math.max(SKIRT,h*.28),top=h*.97,sp=Math.max(1.4,top-base),th=sp*.3,gap=(sp-th)/5
  const R=Math.min(2.5,.9+h*.19)
  // THE SIX TIERS ARE ONE CLOSED MASS, which is the thing to know before moving anything in here.
  // Each is th=.3*sp deep and they are set gap=.14*sp apart, so consecutive tiers overlap by more
  // than half their depth and the canopy is solid from `base` to `top`. ANY BOX DRAWN INSIDE R OF
  // THE TRUNK AT A HEIGHT INSIDE THAT MASS CANNOT BE SEEN FROM ANYWHERE - measured, not guessed:
  // sixteen of this model's thirty-eight boxes were in there, at every variant the world places and
  // at every position (tools/buriedtrees.mjs). 862-959 oaks a world, so that was the single biggest
  // pile of invisible geometry in the game. So: the parts that are the oak - its two boughs, its
  // sprays, its under-skirt clumps, its acorns and the dead branch in its crown - are pushed OUT
  // past the tier that covers them, and the four that had nowhere to go are gone. Nothing below
  // moves with the hash: the hash still picks WHICH part goes where, never how far out (roofcut).
  B(j*R*.5,.12,Math.max(SKIRT,h*.4),R*1.5,.3,.26,lm)           // the main bough out of the fork, its
                                                               // tip R*1.25 out, clear of tier 0 at R
  B(-j*R*.52,.5,Math.max(SKIRT,h*.47),R*1.4,.28,.24,lm)        // the second bough, the other way
  // GONE, and what they were: a branchlet turning up off the main bough, one turning out of it, the
  // leaf clump on its end and the stub of a bough that broke. All four were drawn between R*.4 and
  // R*.54 of the trunk, inside tiers that are R wide - never visible, at any distance, from any
  // angle. There is no small move that shows a 26 cm branchlet inside a four-metre canopy, so they
  // are not moved, they are deleted: four boxes off every oak in the world.
  for(let i=0;i<6;i++){
   const d=2*R*[1,.97,.9,.8,.66,.46][i]
   B(j*i*.05,-i*.04,base+i*gap,d,d*.95,th,LEAF[i%5])           // six tiers, each set off the last
  }
  // Three lobes pushed out of the silhouette, each on its own side and in its own order, and three
  // sprays filling the gaps between the tiers - this is the part that tells two oaks on one street
  // apart from twenty metres away. The hash picks WHICH lobe goes where, never how far out it sits:
  // every one of them is inside R, so the footprint models.js drawnSpread() caches does not move
  // from tree to tree (tools/roofcut.mjs measures that residual and fails on it).
  const dirs=[[1,.35],[-.5,-.9],[.2,.95]]
  for(let i=0;i<3;i++){
   const [ax,ay]=dirs[(i+(n>>>3&3))%3]
   B(j*ax*R*.62,ay*R*.62,base+(i+.4)*gap,R*.95,R*.9,th*.8,LEAF[(i+1)%5])
  }
  for(let i=0;i<3;i++){
   const [ax,ay]=dirs[(i+1+(n>>>5&3))%3]
   B(-j*ax*R*.78,-ay*R*.78,base+(i+1.6)*gap,R*.78,R*.74,th*.7,LEAF[(i+3)%5])
  }
  B(j*R*.78,-R*.3,Math.max(SKIRT,base-.36),R*.8,R*.75,.5,LEAF[0])  // three clumps under the skirt, so
  B(-j*R*.72,R*.4,Math.max(SKIRT,base-.3),R*.7,R*.7,.46,LEAF[1])   // the underside is not a flat disc
  B(j*R*.1,-R*.78,Math.max(SKIRT,base-.24),R*.6,R*.58,.42,LEAF[2]) // - and now not a flat edge either
  B(j*R*1.02,R*.26,Math.max(SKIRT,base-.2),.3,.3,.3,ac)            // ONE acorn cluster, moved out to
  // the canopy's rim and dropped under the lowest tier, where it hangs at head height on the path
  // you walk under the tree. It was two, at R*.34 and R*.4 of the trunk, 30 cm each, inside four
  // metres of leaf: a photograph could not have found either of them from any distance. One of them
  // in a place you can see it is worth more than two you cannot, and it is a box cheaper.
  B(j*R*.72,-R*.22,Math.max(SKIRT,base+gap*3.4),R*1.1,.22,.2,dk)   // the bare dead branch in the crown
  B(j*.18,-.14,Math.max(SKIRT,top-.2),R*.8,R*.75,.42,LEAF[4])      // the two masses the sun gets to
  B(-j*.26,.2,Math.max(SKIRT,top-.54),R*.62,R*.6,.38,LEAF[3])
  return true
 }

 if(t==='pine'&&o.grove==='redwood'){
  // The giants - 12 to 50 m, and the one tree in the game you have to look up at. Parts: three
  // buttress slabs at the foot, the trunk below the first tier, two strips of the fibrous bark a
  // redwood is known for, seven foliage tiers, two boughs held out of the column, a crown cap.
  const n=seedOf(o,s),j=n&2?1:-1
  const NDL=n&1?['#17463f','#1d5345','#205e4b','#307655','#508c55']
                :['#154840','#1b5748','#24654e','#347a57','#558f58']
  const bk='#733f30',dk='#59352c',lt='#8a4d38'
  // The buttress is the one thing here that is wide at car height, so it is sized from the box the
  // item claims and from the tree's height, never from a constant: alpine.js stunts a redwood to 45%
  // of its height and 60% of its width, and a flat 1.3 m slab on a 0.37 m box is the kind of overhang
  // tools/sizes.mjs is there to catch.
  const bw=Math.min(1.9,Math.max(w*1.6,Math.min(1.28,h*.045,w*2.1)))
  B(0,0,-.6,bw,bw,2.2,dk)                                      // the buttress, three slabs of it
  B(j*bw*.21,-bw*.14,-.5,bw*.72,bw*.8,3.3,bk)
  B(-j*bw*.18,bw*.21,-.4,bw*.66,bw*.6,2.6,lt)
  // THE TRUNK IS ONE SEGMENT, NOT THREE, and the two that went are the clearest case in this file.
  // The foliage starts at h*.3 and the segment below runs to 1.4+h*.42, so everything above that is
  // inside a column of needles six metres across: segments two and three (h*.4 to h*.7, h*.68 to
  // h*.98) were sealed inside it in 100% of builds at every size the world places, 12 to 50 m
  // (tools/buriedtrees.mjs). What you look up at from the road is this segment and the bark strips
  // on it, all of it below the first tier, and that is untouched.
  B(0,0,1.4,bw*.62,bw*.64,h*.42,bk)                            // the trunk, below the first tier
  B(j*bw*.3,0,2.2,.14,bw*.5,h*.3,lt)                           // two strips of the fibrous bark
  B(-j*bw*.28,.1,3.1,.14,bw*.44,h*.24,dk)
  const base=Math.max(2.6,h*.3),top=h*.95,sp=top-base,sh=sp*.22,gap=(sp-sh)/6
  const rd=Math.min(6.4,2*(1.4+h*.055))
  for(let i=0;i<7;i++)
   B(j*(i%2?.5:-.4),(i%3-1)*.4,base+i*gap,rd*(1-i*.1),rd*(1-i*.1)*.95,sh,NDL[i%5])
  B(j*rd*.34,.4,base+gap*1.4,rd*.5,rd*.17,sh*.7,NDL[1])        // two boughs out of the lower tiers
  B(-j*rd*.3,-rd*.19,base+gap*3.2,rd*.4,rd*.18,sh*.6,NDL[3])
  B(0,0,top,rd*.3,rd*.29,sp*.1,NDL[4])                         // the cap on the crown
  return true
 }

 if(t==='pine'&&o.grove==='amber'){
  // The autumn grove - a broad crown in five staggered masses rather than a cone, because what makes
  // an amber grove read is the colour and the mass, not the conifer shape. Parts: two root flares, the
  // trunk, three bare boughs showing through the leaves, five leaf masses, two sunlit caps
  // and the drift of fallen leaves round the foot.
  const n=seedOf(o,s),j=n&2?1:-1
  const L=[['#9b3a2b','#c0452a','#e0652c','#ff8440','#ffb45e'],
           ['#8d4a1c','#c66a1c','#ec9821','#ffce43','#ffe69a'],
           ['#8a2f2c','#b23a28','#d9512c','#f65d31','#ff9a5c']][n%3]
  const bk='#643e31',dk='#4d3027'
  const fw=Math.max(.5,w*1.34),tw=Math.max(.4,w)
  B(j*.14*w,-.1*w,-.22,fw,fw*.8,.48,dk)
  B(-j*.1*w,.16*w,-.18,fw*.76,fw,.4,bk)
  B(0,0,.2,tw,tw*1.04,h*.4,bk)                                 // the trunk, to where the leaves start
  const base=Math.max(SKIRT,h*.3),top=h*.96,sp=Math.max(1.5,top-base),mh=sp*.4,gap=(sp-mh)/4
  const R=Math.min(2.4,.95+h*.2)
  // THE FIVE MASSES ARE mh=.4*sp DEEP AND SET gap=.15*sp APART, so like the oak's tiers they are one
  // closed body of leaf, and the upper trunk segment that used to run h*.37 to h*.67 was inside it
  // in 99% of builds. It is gone. The three bare boughs are the model's whole point - a bough you
  // can SEE through autumn leaves - and they were inside it too, at R*.3 to R*.52 of a mass R wide,
  // so each one now reaches past the mass that covers it rather than stopping short of it.
  B(j*R*.62,.25,Math.max(SKIRT,h*.42),R*1.5,.32,.28,dk)        // three bare boughs through the leaves
  B(-j*R*.3,-R*.62,Math.max(SKIRT,h*.55),.26,R*1.4,.24,dk)
  B(j*R*.68,-R*.34,Math.max(SKIRT,h*.66),R*1.2,.24,.22,bk)
  B(-j*.3*w,-.34*w,-.12,fw*.9,fw*.86,.16,L[1])                 // the leaves that have come down already
  B(j*.5*w,.3*w,-.1,fw*.6,fw*.7,.14,L[3])
  for(let i=0;i<5;i++){
   const a=i*1.8+(n>>>4&3)*.5,d=2*R*(1-i*.14)
   B(Math.cos(a)*R*.28,Math.sin(a)*R*.28,base+i*gap,d,d*.95,mh,L[i])
  }
  B(j*.3,-.2,Math.max(SKIRT,top-.3),R*.9,R*.85,.5,L[4])        // the two masses the sun gets to
  B(-j*.4,.3,Math.max(SKIRT,top-.7),R*.7,R*.66,.44,L[3])
  return true
 }

 if(t==='pine'){
  // The ordinary conifer, and the 'fir' grove with it: SEVEN needle skirts narrowing to a bare leader
  // with a lit tip. Parts: three root flares and the needle litter drifted round them, the trunk
  // below the skirts, two plates of bark off the side of it, the moss collar on its shaded side,
  // two bare dead branches hanging below the skirt, seven skirts, four sprigs on the rim between
  // them, four boughs pushed out of the lower skirts, the snag of one that broke, the leader,
  // the spray under it, its lit tip and two cones. 848 in the world - the skirts, the
  // boughs and the leader are the silhouette, and that is where most of the boxes went.
  const n=seedOf(o,s),j=n&2?1:-1
  const NDL=n&1?['#1f5a46','#235549','#276c51','#348359','#5da65d']
                :['#1d5750','#225857','#277163','#368c71','#63a878']
  const bk='#795441',dk='#5b3e2f',cone='#6b4a2f',mos='#55713c',dead='#8c7b63'
  const fw=Math.max(.46,w*1.32),tw=Math.max(.34,w*.95)
  B(j*.13*w,-.1*w,-.22,fw,fw*.8,.46,dk)                        // root flare, three slabs, every one of
  B(-j*.12*w,.14*w,-.18,fw*.78,fw,.38,bk)                      // them sized off the box the item claims
  B(j*.3*w,.28*w,-.16,fw*.48,fw*.5,.3,dk)
  B(-j*.36*w,-.3*w,-.12,fw*.9,fw*.86,.14,cone)                 // the needle litter drifted round them
  B(0,0,.16,tw,tw*1.04,h*.46,bk)                               // the trunk, two segments
  B(j*tw*.56,0,.24,tw*.28,tw*.7,h*.34,dk)                      // two plates of bark off the side of it
  B(-j*tw*.52,tw*.12,.2,tw*.26,tw*.66,h*.2,bk)
  B(-j*tw*.26,-tw*.5,.18,tw*.56,tw*.2,.9,mos)                  // the moss collar on the shaded side
  // THE UPPER TRUNK IS GONE. It ran h*.44 to h*.78, and the needle skirts are a closed column from
  // h*.24 to h*.93 that is never narrower than half a metre across - so it was sealed inside them in
  // 100% of builds, at every one of the 463 size-and-grove variants the world places. What you see
  // of a pine's trunk is the two metres below the lowest skirt, and that is the segment above.
  const base=Math.max(SKIRT,h*.24),top=h*.93,sp=Math.max(1.6,top-base),sh=sp*.22,gap=(sp-sh)/6
  const R=Math.min(2.45,.6+h*.19)
  B(j*R*.56,-R*.24,Math.max(SKIRT,base-.5),R*1,.2,.18,dead)    // two bare dead branches below the skirt
  B(-j*R*.26,R*.66,Math.max(SKIRT,base-.34),.2,R*.9,.16,dead)  // - each now reaching past the skirt
  // rather than stopping under it. On a stunted tree the skirt comes down to SKIRT and swallowed
  // both of them; at R*1.06 and R*1.11 they clear it at every size the world places.
  for(let i=0;i<7;i++)B(j*i*.04,-i*.03,base+i*gap,2*R*(1-i*.125),2*R*(1-i*.125)*.96,sh,NDL[i%5])
  for(let i=0;i<4;i++){                                        // sprigs filling the gaps between the
   const a=i*1.57+(n>>>4&3)*.4                                 // skirts. The hash turns them, it never
   const [dx,dy]=rim(a,R*.78)                                  // pushes them further out than R*.78 -
   B(dx,dy,base+(i+.6)*gap,R*.6,R*.58,sh*.8,NDL[(i+2)%5])      // and rim() means the ones it turns
  }                                                            // diagonally stand as proud as the rest
  B(j*R*.6,.2,Math.max(SKIRT,base+gap*.5),R*1.15,R*.5,sh*.6,NDL[1])      // a bough out of the second
  B(-j*R*.5,-R*.55,Math.max(SKIRT,base+gap*1.6),R*.8,R*.7,sh*.55,NDL[2]) // skirt, one out of the third,
  B(j*R*.44,R*.5,Math.max(SKIRT,base+gap*3),R*.66,R*.6,sh*.5,NDL[3])     // one out of the fifth and one
  B(-j*R*.4,-R*.36,Math.max(SKIRT,base+gap*4.4),R*.52,R*.5,sh*.45,NDL[0])// out of the sixth
  B(j*R*.78,-R*.3,Math.max(SKIRT,base+gap*2.4),R*.8,.18,.16,dead)        // the snag of one that broke,
  B(j*.04,-.02,top,tw*.62,tw*.6,h*.05,dk)                      // now standing out of the needles
  B(j*.04,-.02,top-h*.02,R*.44,R*.42,h*.04,NDL[3])             // the bare leader, the last spray
  B(j*.04,-.02,top+h*.045,R*.3,R*.3,h*.05,NDL[4])              // under it, and the lit tip on it
  // TWO CONES, HUNG WHERE THEY CAN BE SEEN. There were four, in two clumps, at R*.28 to R*.4 of the
  // trunk - inside skirts that are R across, so all four were sealed in needles in 100% of builds.
  // A 30 cm box has no small move that rescues it inside a canopy, so the two satellites are gone
  // and the two that are left hang at the skirt's rim: one below the lowest skirt, where you see it
  // against the sky from a car, and one out of the middle of the tree.
  // Both hang BELOW the lowest skirt rather than beside an upper one: a 28 cm box can only ever be
  // 28 cm proud of anything before it stops touching it, which is not enough clearance against a
  // skirt that widens with the tree - but under the skirt every face of it is in the open.
  B(j*R*.94,R*.3,Math.max(SKIRT,base-.2),.3,.3,.34,cone)
  B(-j*R,-R*.3,Math.max(SKIRT,base-.14),.28,.28,.3,cone)
  return true
 }

 if(t==='palm'){
  // A fan palm: a leaning trunk of stacked ring segments, a three-course fibrous boot at the foot,
  // two scar rings where a frond came away, a crown boss in two courses with the shag of old frond
  // bases round it, eight fronds that each step out and DOWN in FOUR cubes, the flower spathe hanging
  // off the crown, three dead fronds still hanging and four coconuts. The fronds used to be 48 quads
  // and 48 strokes - eight stepped chains of cubes are boxes, so this is both FEWER draws and more
  // cubey (RENOVATION.md). The trunk follows the item's own height: it was fixed at 5.7 m whatever
  // the item claimed, so a 12 m palm on the Strip drew six. EVERY height in the crown is measured off
  // cz rather than off a number that happened to suit one palm, because the shortest palm the world
  // places has its crown at 2.8 m and the fourth frond step hangs below it.
  const n=seedOf(o,s),j=n&2?1:-1
  const FR=n&1?['#2c935d','#36ab64','#76c747','#a8d14a']
               :['#27865a','#2f9d60','#69bd43','#9ac948']
  const tl='#ad7751',td='#986343',bo='#7c5234',dead='#9c7a3e',nut='#5e421f',sp='#efe3b4'
  const H=Math.max(2.2,h-1.4),segs=Math.max(5,Math.min(13,Math.round(H/.76))),sg=H/segs
  const lean=((n>>>3)%3-1)*.4,tw=Math.max(.34,w*.82)
  B(lean*.1,0,-.2,w*1.35,w*1.3,.5,bo)                          // the fibrous boot round the foot, in
  B(lean*.2,0,.28,w*1.1,w*1.05,.44,td)                         // three courses
  B(lean*.26,0,.66,w*.92,w*.88,.3,bo)
  for(let i=0;i<segs;i++)
   B(lean*i*.14,0,.6+i*sg,tw*(1-i*.012),tw*1.04*(1-i*.012),sg,i%2?td:tl)  // ring segments, two tones
  const cx=lean*segs*.14,cz=.6+segs*sg
  B(lean*segs*.07,0,.6+segs*sg*.42,tw*1.12,tw*1.1,.18,bo)      // two scar rings up the trunk, where an
  B(lean*segs*.1,0,.6+segs*sg*.68,tw*1.08,tw*1.06,.16,bo)      // old frond came away
  B(cx,0,cz,tw*1.3,tw*1.25,.4,bo)                              // the crown boss they all come out of
  B(cx,0,cz+.36,tw*1.05,tw,.3,td)
  for(let k=0;k<4;k++){                                        // the shag of old frond bases round it
   const a=k*1.57+((n>>>9)&3)*.4
   B(cx+Math.cos(a)*tw*.8,Math.sin(a)*tw*.8,cz+.08,.5,.5,.44,dead)
  }
  for(let f=0;f<8;f++){
   const a=f*Math.PI/4+((n>>>5)&7)*.19,dx=Math.cos(a),dy=Math.sin(a)
   for(let k=0;k<4;k++){
    const r=.58+k*.6,d=.78-k*.17
    B(cx+dx*r,dy*r,cz+.5-k*k*.14,d,d,d*.52,FR[(f+k)%4])        // out and down: the droop, in four steps
   }
  }
  B(cx+j*tw*.9,.3,cz-.2,.3,.3,.9,sp)                           // the flower spathe hung off the crown
  B(cx+j*tw*1.1,.34,cz-.86,.5,.44,.3,sp)
  B(cx+j,-.5,cz-.5,.5,.5,.8,dead)                              // three dead fronds, not yet fallen
  B(cx-j*.8,.6,cz-.7,.46,.46,.9,dead)
  B(cx-j*.3,-.9,cz-.62,.44,.5,.82,dead)
  B(cx+.34,.2,cz-.1,.34,.34,.3,nut)                            // four coconuts under the crown
  B(cx-.3,-.26,cz-.12,.3,.3,.28,nut)
  B(cx+.1,-.4,cz-.16,.28,.28,.26,nut)
  B(cx-.38,.3,cz-.14,.26,.26,.24,nut)
  return true
 }

 if(t==='snowpine'){
  // A conifer under snow load. Parts: three root flares and the drift banked round them in three,
  // deepest on the lee side, the trunk and a plate of bark off the side of it,
  // FIVE needle skirts each with its own cap of snow, two boughs bent down with the weight with the
  // snow sitting on them, two icicles hung off their ends, the bare dead branch under the skirt,
  // a cone below the snow line, the bare leader, its lit
  // tip, the cap of snow on that and the clump that has slid off the skirt onto the ground. It
  // follows the item's own height - every snowpine used to draw 6.4 m tall, so a 13 m one up the
  // mountain was half the size of the box it claimed.
  const n=seedOf(o,s),j=n&2?1:-1
  const NDL=n&1?['#17564a','#1f6b50','#2a7a55','#3a8c5e']
                :['#1a5244','#24684e','#307f58','#429162']
  const bk='#7b5236',dk='#5e3d26',sn='#f4f8fc',sh='#dbe8f5',cone='#6b4a2f',dead='#8c7b63'
  const fw=Math.max(.5,w*1.35),tw=Math.max(.36,w*.95)
  B(j*.13*w,-.1*w,-.2,fw,fw*.8,.42,dk)                         // root flare, three slabs, all sized off
  B(-j*.12*w,.15*w,-.16,fw*.76,fw,.34,bk)                      // the box the item claims
  B(j*.3*w,.26*w,-.14,fw*.5,fw*.52,.28,dk)
  B(j*.04*w,0,.2,fw*.8,fw*.78,.14,sn)                          // the drift settled round the foot, in
  B(-j*.4*w,-.3*w,.16,fw*.74,fw*.7,.22,sh)                     // three banks, deepest on the lee side
  B(j*.46*w,.34*w,.14,fw*.56,fw*.6,.18,sn)
  B(0,0,.24,tw,tw*1.04,h*.4,bk)
  B(j*tw*.56,0,.3,tw*.28,tw*.7,h*.28,dk)                       // a plate of bark off the side of it
  // The upper trunk segment went the way the pine's did, and for the same measured reason: h*.38 to
  // h*.68 is inside five snow-laden skirts that start at h*.22, so it was never visible on any of
  // the forty sizes the world places (tools/buriedtrees.mjs, 98% of builds).
  const base=Math.max(SKIRT,h*.22),top=h*.86,sp=Math.max(1.7,top-base),sk=sp*.28,gap=(sp-sk)/4
  const R=Math.min(2.3,.55+h*.2)
  for(let i=0;i<5;i++){
   const d=2*R*(1-i*.16)
   B(j*i*.05,-i*.04,base+i*gap,d,d*.96,sk,NDL[i%4])
   B(j*i*.05,-i*.04,base+i*gap+sk,d*.84,d*.8,.2+(4-i)*.035,i%2?sn:sh)   // and the snow lying on it
  }
  const bz=Math.max(SKIRT,base+gap*.6)
  B(j*R*.6,.22,bz,R*1.1,R*.5,sk*.5,NDL[1])                     // the bough the load has bent down, and
  B(j*R*.6,.22,bz+sk*.5,R*.95,R*.44,.16,sn)                    // the snow sitting on it
  B(-j*R*.5,-R*.5,bz+gap*1.8,R*.8,R*.6,sk*.45,NDL[2])          // a second one, the other way
  B(-j*R*.5,-R*.5,bz+gap*1.8+sk*.45,R*.68,R*.52,.14,sh)
  // THE ICICLES HANG OFF THE ENDS OF THE BOUGHS, which is where they were meant to be and were not:
  // at R*.74 and R*.9 they were inside the boughs themselves, which reach R*1.15 and R*.9. An icicle
  // is 16 cm wide and its whole job is to catch the light at the tip of a loaded branch.
  B(j*R*1.12,.22,bz-.3,.16,.16,.34,sh)                         // two icicles off the ends of them
  B(-j*R*.86,-R*.5,bz+gap*1.8-.26,.14,.14,.3,sh)
  B(j*R*.62,-R*.3,Math.max(SKIRT,base-.3),R*.9,.18,.16,dead)   // the bare dead branch under the skirt,
  // out to R*1.07 so it clears it. At R*.67 it was inside the skirt on two snowpines in five.
  // The snow shoulder where a branch came away was drawn against the trunk at h*.36, inside the
  // skirts - 92% of builds, and the 8% were the stunted ones. One cone of the pair goes with it: the
  // other moves out to the skirt's rim, where a cone on a snowy tree is a dark note you can see.
  B(-j*R*.82,R*.34,base+gap*2.4,.28,.28,.3,cone)               // the cone, below the snow line
  B(j*.03,0,top,tw*.6,tw*.6,h*.07,dk)                          // the bare leader
  B(j*.03,0,top+h*.06,R*.34,R*.34,h*.05,NDL[3])
  B(j*.03,0,top+h*.11,R*.26,R*.26,.22,sn)                      // the snow that caps it
  B(-j*fw*.6,fw*.5,-.08,fw*.5,fw*.46,.3,sn)                    // the clump that has slid off the skirt
  return true
 }

 // ('deadtree' and 'canopy' are in city/models-trees2.js now, with the dead and weathered
 //  growth: a dead tree with four splintered limbs and a bracket fungus up it, and a forecourt
 //  roof with gutters, downpipes, a vent box and the board hung off the side that faces the road)

 if(t==='birchstand'){
  // A STAND OF BIRCHES, not one tree - three white trunks and a leaning sapling off one root plate,
  // which is how birch actually grows, and it is the one silhouette a conifer wood here did not have:
  // pale vertical bars against the dark green. Parts: the mound of root and earth in two steps, two
  // drifts of fallen gold leaves on it, three trunks of two segments each (pale below the first fork, greyer
  // above), nine black scars up the white bark, three crowns of three tiers with a lit cap on each,
  // the leaning sapling and its crown, a bracket fungus on the thickest trunk, two fern clumps at the
  // foot. THE STAND CLAIMS ONE BOX, so every trunk is placed off w and never off a constant - this is
  // the only model in the file whose claimed box is the whole group rather than one trunk. The mound
  // underneath is TWO STEPS sunk to 14 cm above the grass, because one 60 cm slab sitting proud of
  // the ground read as a plinth with trees on it - looked at in the game, which is the only way that
  // shows up (the silhouette and every check were happy with it).
  const n=seedOf(o,s),j=n&2?1:-1
  const LEAF=n&1?['#8fc24a','#b2d95a','#d8e86a']:['#7db84a','#a5d152','#cfe46a']
  const pale='#eef1e8',grey='#c6cdc0',scar='#36363a',gold='#c8a24a',fun='#bfae86',fern='#4e7a3c',
   plate='#6d5b45'
  const pw=Math.max(.8,w*.95),R=Math.min(1.7,.55+h*.1)
  B(0,0,-.52,pw,pw*.92,.66,plate)                              // the mound of root and earth they all
  B(j*.1*w,-.12*w,-.3,pw*.72,pw*.7,.4,plate)                   // stand on - two steps, not a plinth:
  B(-j*.26*w,.3*w,-.14,pw*.44,pw*.5,.22,gold)                  // 14 cm of it shows above the grass
  B(j*.34*w,-.3*w,-.12,pw*.38,pw*.42,.18,gold)                 // and two drifts of gold leaves on it
  for(let k=0;k<3;k++){
   const dx=j*[.42,-.38,.02][k]*w,dy=[.14,-.34,.42][k]*w
   const th=h*[1,.86,.72][k],tk=Math.max(.24,w*[.2,.17,.15][k])
   B(dx,dy,.2,tk,tk*1.04,th*.52,pale)                          // the trunk, pale below the first fork
   B(dx+j*.06,dy-.04,.2+th*.5,tk*.84,tk*.86,th*.4,grey)        // and greyer above it
   for(let q=0;q<3;q++)                                        // the black scars up the white bark.
    B(dx+j*tk*.64,dy,.5+q*th*.22,tk*.3,tk*.7,.2,scar)          // At tk*.54 the topmost one on the
   // tallest trunk stood only tk*.19 out of bark that the next trunk's crown reaches across, and it
   // was swallowed on one stand in nine. tk*.64 puts it tk*.29 clear and still cuts into the trunk.
   for(let i=0;i<3;i++){
    const d=2*R*[1,.8,.56][i]*[1,.9,.8][k]
    B(dx+j*i*.06,dy-i*.05,Math.max(SKIRT,th*.6)+i*R*.5,d,d*.94,R*.5,LEAF[i])
   }
   B(dx,dy,Math.max(SKIRT,th*.6)+R*1.6,R*.7,R*.66,R*.3,LEAF[2])// the lit cap on each crown
  }
  // THE SAPLING GROWS OUT OF SOMETHING. At -.62*w it stood 10 cm clear of the mound (half-width
  // pw*.5 = .475*w) and was a SECOND OBJECT at every position - right box count, right colours,
  // right height, perfect photograph. Rather than drag it in against the trunk beside it, which is
  // what makes it read as a sapling at all, it gets the root lobe it should always have had.
  B(-j*.5*w,-.3*w,-.12,pw*.34,pw*.3,.28,plate)                 // the root lobe it stands on
  B(-j*.62*w,-.3*w,.1,.26,.26,h*.4,pale)                       // the sapling leaning out of the stand,
  B(-j*.62*w,-.3*w,Math.max(SKIRT,h*.42),R*.8,R*.76,R*.4,LEAF[1])  // clear of the trunk beside it
  B(j*(.42*w+.28),.14*w,1.1,.3,.24,.08,fun)                    // a bracket fungus standing PROUD of the
  // thickest trunk - at .3*w it was inside the trunk's own box and nobody would ever have seen it
  B(j*.34*w,-.34*w,.22,.56,.5,.5,fern)                         // two fern clumps at the foot
  B(-j*.36*w,.38*w,.2,.5,.46,.44,fern)
  return true
 }

 if(t==='fallenlog'){
  // A WIND-THROWN TRUNK with its root plate torn up on end. A wood is not only trees (city/scenic.js
  // says so where it places this), and this is the piece of forest floor the game had no model for -
  // the one thing in this file you drive INTO rather than past, so it blocks and it is low enough to
  // see over. The log lies along the item's own length and the plate tore up at whichever end the
  // position hash picks, so two of them never lie the same way round. Parts: three log segments, two
  // plates of bark lifting off them, the branch still attached, the root plate standing on end with
  // three root fingers and the clod of soil still gripped in it, the snapped stump it came off with
  // two splinters standing out of it, two beds of moss along the top, three bracket fungi off the
  // side, four mushrooms in the litter, two saplings rooted in the rotten wood, and the leaf litter
  // at either end. Everything is measured off L and d - the log's own length and girth - because the
  // world places this at more than one size, and nothing reaches far enough sideways to break the
  // narrow box it claims - which it claims so civic.js groundworks() leaves it alone (city/scenic.js).
  const n=seedOf(o,s),j=n&2?1:-1
  const bk='#5a4634',hrt='#9c8468',wea='#7c7a70',mos='#4e7a3c',fun='#cbbb92',cap='#b4553a',
   sap='#6faa3e',lit='#8a6a3a',soil='#4a3a2c'
  const L=Math.max(3.4,l||4),d=Math.max(.7,Math.min(1.25,h*.5)),st=j*L*.42
  B(0,0,.1,d*.92,L*.56,d,bk)                                   // the log itself, three segments
  B(0,j*L*.3,.14,d*.86,L*.3,d*.9,wea)
  B(-d*.08,-j*L*.3,.08,d*.8,L*.26,d*.84,bk)
  B(d*.5,j*L*.06,.3,.18,L*.34,d*.5,hrt)                        // two plates of bark lifting off it
  B(-d*.46,-j*L*.14,.26,.16,L*.22,d*.44,hrt)
  B(j*d*.6,-j*L*.1,.1,d*.8,.2,.18,bk)                          // the branch still attached to it
  B(0,st,0,d*2,d*.46,d*2.1,bk)                                 // the root plate, standing on end
  B(0,st,d*1.9,d*1.4,d*.4,d*.4,wea)
  for(let q=0;q<3;q++)                                         // three root fingers out of the plate
   B([-1,0,1][q]*d*.7,st+j*d*.3,d*(.3+q*.5),d*.34,d*.5,d*.3,bk)
  B(0,st-j*d*.2,.05,d*1.3,d*.9,d*.5,soil)                      // the clod of soil still gripped in it
  B(0,-j*L*.44,.05,d*.8,d*.8,d*.8,wea)                         // the snapped stump it came off
  B(j*d*.2,-j*L*.44+d*.2,d*.75,.22,.2,d*.5,hrt)                // and two splinters standing out of it
  B(-j*d*.1,-j*L*.44-d*.24,d*.72,.18,.18,d*.42,hrt)
  B(j*d*.1,j*L*.1,.1+d,d*.7,L*.3,.12,mos)                      // two beds of moss along the top
  B(-j*d*.14,-j*L*.2,.08+d*.84,d*.6,L*.2,.1,mos)
  for(let q=0;q<3;q++)                                         // three bracket fungi off the side
   B(j*d*.52,(q-1)*L*.17,.3+q*.16,d*.4,d*.36,.08,fun)
  for(let q=0;q<4;q++){                                        // four mushrooms in the leaf litter. The
   const a=q*1.57+((n>>>4)&3)*.4                               // hash turns the ring, never widens it
   // THE RING IS PINNED TO THE LOG'S OWN HALF-EXTENT (d*.46), not to a radius of its own. At d*.9 a
   // mushroom stood 43 cm clear of a log 1.1 m wide and the model was three pieces - the two
   // mushrooms the ring threw out along x were each an object on their own. The log's three segments
   // cover the whole y range, so only x had to come in.
   //
   // BUT A CIRCLE PUT TWO OF THE FOUR UNDERNEATH IT. At a bearing near the log's own axis, cos(a) is
   // small and the mushroom stood at x~0 - sealed between the log above it and the leaf litter
   // below, 58% of builds, never visible from any angle (tools/buriedtrees.mjs). A mushroom grows
   // BESIDE a fallen log. So the bearing still says which way round the log each one sits and which
   // way along it; the distance from the flank is now fixed, at d*.5 - 14 cm clear of the log's own
   // side and still biting into it, so the piece stays attached (tools/connected.mjs).
   B((Math.cos(a)>=0?1:-1)*d*.5,Math.sin(a)*L*.3,0,.2,.2,.16,cap)
  }
  B(j*d*.06,j*L*.04,.1+d,.18,.18,.9,sap)                       // two saplings rooted in the rotten wood
  B(j*d*.06,j*L*.04,.1+d+.8,.9,.86,.5,sap)
  B(-j*d*.1,-j*L*.22,.08+d*.84,.16,.16,.7,sap)
  B(-j*d*.1,-j*L*.22,.08+d*.84+.6,.7,.66,.42,sap)
  B(0,st*.55,-.02,d*1.6,L*.2,.12,lit)                          // the leaf litter at either end
  B(0,-st*.6,-.02,d*1.4,L*.16,.1,lit)
  return true
 }

 return false
}
