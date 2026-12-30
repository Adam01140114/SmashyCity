// Trees, the second file - rank 2 in the renovation order (city/catalogue.js, category "nature").
//
// The models this file is responsible for:
// willowrow deadtree cypressHill canopy splitTrunk fungusStump
//
// WHY THIS FILE EXISTS. city/models-trees.js was one agent's worth of work and the nature category is
// bigger than that, so the dead, weathered and overhanging growth is split off here and the two files
// are worked in parallel. Everything city/models-trees.js's header says about the split applies word
// for word to this one: the chain asks each model function in turn and the FIRST to say yes wins, so a
// branch that is COPIED rather than CUT means one of the two copies silently never draws again - no
// error, nothing wrong-looking in the diff - and renovating the dead one loses the work.
// tools/modelsplit.mjs is what catches that; tools/typenames.mjs catches two chain functions claiming
// one name, and this file is registered with it.
//
// WHERE THESE FOUR CAME FROM, because two of them did NOT come out of models.js's ladder and the next
// agent will go looking in the wrong place:
//   willowrow   - CUT out of city/verge.js vergeModel(). vergeModel is asked AFTER the CATEGORY list,
//                 so claiming it here wins; it was cut rather than copied, and the `rise` the verge
//                 gives the item is still read here, which is how the two trees keep following the
//                 fall of the ditch bank along their six-metre run.
//   cypressHill - CUT out of city/hills.js prop() (the `case 'cypressHill'` in its switch).
//                 heights.prop() is asked BEFORE this chain, so this only works because the case was
//                 REMOVED and the switch's `default: return false` now lets the item fall through.
//                 Putting a cypress back in hills.js would make this branch dead code, not a duplicate.
//   deadtree, canopy - cut out of city/models-trees.js, where they were the last two branches.
//
// Read RENOVATION.md before you change a shape. The short version: "more cubey" means MORE BOXES,
// each one a part you can NAME, never a smoother curve. Five to ten colours. Nothing perfectly flat,
// straight or uniform - vary by a hash of the position, never Math.random(), because the chunk mesh
// is built once and kept.
import {mix} from './region.js'

// A THING'S OWN NUMBER, steady for the life of the world - the same idea as city/models-trees.js's
// seedOf, and the same two reasons. The chunk mesh is built once and kept, so anything that varies has
// to vary by WHERE a thing is and never by when it is drawn (AUDIT.md, "What a chunk mesh can and
// cannot do"); and a position in metres has to go through mix() or the low bits never move, which is
// exactly what `&1` and `%3` read (AUDIT.md, "Hashing a position").
//
// EVERY FIELD IS PULLED OUT WITH >>>, NEVER A BARE >>. mix() ends in >>>0, so half of all positions
// come back above 2^31; `n>>3` reads that as a signed int32 and returns a NEGATIVE number, `%3` of
// which is 0, -1 or -2, and `COLOURS[-1]` is undefined - which box() quietly declines to draw.
const seedOf=(o,s)=>(mix(0,Math.round(o.x),Math.round(o.y))+(s|0)*7919)>>>0
// and the quarter-metre version, for a model whose parts differ ALONG one item - a six-metre run of
// willows wants its two trees to differ from each other, not only from the next run's.
const H=(o,k)=>mix(k,Math.round((o.x||0)*4),Math.round((o.y||0)*4))

// NOTHING WIDE BELOW CAR HEIGHT. tools/sizes.mjs measures what a model draws under 1.6 m against the
// box its item claims, and a dead tree claims its TRUNK - 0.6 m for a 4.6 m one in the volcano fields.
// So every limb, tier and fungus shelf that reaches sideways starts at or above SKIRT, and the only
// things below it - the root flare and the litter round the foot - are sized from the claimed box
// rather than from a constant. That last part matters twice over: city/alpine.js shrinks a tree near
// the treeline to 45% of its height and 60% of its width, so neither "1.8 m up" nor "1 m wide" is safe.
const SKIRT=1.66
const SNOWCAP='#eef3f8'

export function trees2Model(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m)

 if(t==='willowrow'){
  // TWO POLLARDED WILLOWS IN A SIX-METRE RUN, and a third cut right down to a stump between them.
  // Pollarding is why they look like that - cut back to the same knuckle for fifty years - and why two
  // of them beside a road is unmistakably the Low Countries. 427 sections of roadside boundary in
  // 2,401 chunks of seed 413 and this is the polder's one, so it is looked at from a moving car for
  // whole minutes at a time: the boxes go on the knuckle and the crown of shoots, which is the shape
  // that reads, and on the ditch bank, which is what says the road is up on a dyke.
  //
  // It was 28 boxes. Parts per tree now: the ditch bank it stands on and the turf over it, two root
  // flares laid across each other, the trunk in two tones of bark with a fissure down it, the knuckle
  // and the second lobe of it, two pale scars where the last crop of poles came off, NINE shoots of
  // five lengths in two greens, the crown over them, a clump that has flopped lower than the rest, and
  // the moss up the shaded side. Between the two: the stump of a third willow with its pale cut face,
  // a bundle of cut withies lying on the bank, and nettles at each end of the run.
  //
  // THE BANK FOLLOWS THE GROUND. `o.rise` is the fall of the land across the item's six metres, and
  // every z below is measured off z(t) rather than off zero - a part pinned to a constant on a thing
  // whose shape varies eventually springs from nothing (RENOVATION.md).
  const rise=o.rise||0,z=u=>rise*(u/6)
  const SOIL='#6b5f44',GRN='#5f7a46',BARK=['#6f6350','#776a55'],KNUCK='#5e5342'
  const SCAR='#a99a7c',SHOOT=['#8fa84e','#7d9a45']
  for(const u of [-1.5,1.5]){
   const q=H(o,0x14b+(u>0?1:0)),b0=z(u)
   const lean=((q%5)-2)*.02,trunk=1.16+((q>>>5)&3)*.07
   B(0,u,b0-.12,.74,.8,.14,SOIL)                               // the ditch bank it stands on
   B(0,u,b0-.02,.62,.72,.08,GRN)                               // turfed over
   B(lean*3,u-.26,b0-.01,.5,.3,.18,SOIL)                       // two root flares, one across the other
   B(-lean*3,u+.24,b0-.01,.42,.34,.15,BARK[0])
   B(0,u,b0+.08,.44,.44,trunk*.55,BARK[(q>>>7)&1])             // the trunk
   B(lean,u,b0+.08+trunk*.55,.4,.4,trunk*.45,BARK[(q>>>9)&1])  // and its upper half, a touch off true
   B(lean-.2,u,b0+.3,.07,.26,trunk*.5,KNUCK)                   // a fissure down the bark
   B(lean,u,b0+trunk+.06,.62,.62,.3,KNUCK)                     // the knuckle it is cut back to
   B(lean+.15,u+.19,b0+trunk+.13,.36,.34,.2,KNUCK)             // and the second lobe of it
   B(lean+.3,u,b0+trunk+.16,.06,.3,.16,SCAR)                   // the scars where the poles came off
   B(lean-.25,u+.15,b0+trunk+.2,.06,.2,.13,SCAR)
   for(let k=0;k<9;k++){
    const r=H(o,0x157+k+(u>0?11:0))
    const a=k*.7+((r>>>3)%5)*.06,dx=Math.cos(a)*.22,dy=Math.sin(a)*.22
    B(lean+dx,u+dy,b0+trunk+.3,.1,.1,.5+((r>>>7)%5)*.13,SHOOT[(r>>>11)&1])
   }
   B(lean,u,b0+trunk+.92,.78,.78,.24,SHOOT[(q>>>11)&1])        // the crown over them
   B(lean+.2,u-.22,b0+trunk+.7,.42,.4,.2,SHOOT[(q>>>13)&1])    // a clump flopped lower than the rest
   B(-.21,u,b0+.18,.05,.3,trunk*.45,GRN)                       // moss up the shaded side
  }
  const g=seedOf(o,s)
  B(.2,(g&1?1:-1)*.5,z(.5)-.06,.3,.3,.4,BARK[1])               // the stump of a third, cut right down
  B(.2,(g&1?1:-1)*.5,z(.5)+.34,.34,.34,.06,SCAR)               // and its pale cut face
  B(-.2,-.6,z(-.6)-.04,.26,1.4,.14,SCAR)                       // the bundle of cut withies on the bank
  B(-.2,-.6,z(-.6)+.1,.2,1.3,.11,BARK[0])
  B(.3,2.6,z(2.6)-.02,.3,.5,.3,GRN)                            // nettles at each end of the run
  B(-.28,-2.5,z(-2.5)-.02,.26,.44,.26,GRN)
  if(o.snow)for(const u of [-1.5,1.5])B(0,u,z(u)+1.58,.66,.66,.07,SNOWCAP)
  return true
 }

 if(t==='deadtree'){
  // A STANDING DEAD TRUNK. One tree in five in the woods is something off the forest floor instead
  // (city/scenic.js, city/earth.js) and this is the tallest of the three, so it is the one that breaks
  // the repetition at eye level - and it is the volcano fields' only tree, where it stands alone
  // against the ash and gets looked at properly.
  //
  // It was 10 boxes. Parts now: two root flares, three trunk segments tapering to the snap, the pale
  // strip where the bark has gone, a crack down the sapwood, a strip of bark still hanging off it, a
  // woodpecker hole, FOUR limbs each with the splintered end where it broke, the snapped top in two
  // shards, a bracket fungus in three shelves, moss at the foot, a branch that came down years ago,
  // and the flakes of bark shed round the base.
  //
  // EVERY LIMB STARTS AT OR ABOVE SKIRT and the ground clutter is sized off the claimed box, because
  // this item is 0.6 m wide and 4.6 m tall in the volcano fields, 1.1 x 7-11 in the woods, and 45% of
  // either up at the treeline (city/alpine.js).
  const n=seedOf(o,s),j=n&2?1:-1
  const GRY=['#6b6461','#746c67'][n&1],PAL='#8a817b',DRK='#534c49',SPL='#c3b49a'
  const FG1='#b9a882',FG2='#8f8468',MOSS='#5a6b4a',HOL='#342f2d'
  const tw=Math.max(.3,w*.42),fw=Math.max(.5,w*.95)
  B(j*.12*w,-.1*w,-.24,fw,fw*.82,.46,DRK)                      // root flare, two slabs across each other
  B(-j*.1*w,.14*w,-.2,fw*.78,fw*.94,.38,GRY)
  B(0,0,.08,tw,tw*1.05,h*.42,GRY)                              // the trunk, three segments to the snap
  B(j*.04,-.03,h*.4,tw*.88,tw*.9,h*.3,PAL)                     // the pale strip where the bark has gone
  B(j*.02,.03,h*.68,tw*.72,tw*.74,h*.34,GRY)
  B(j*tw*.52,0,h*.16,.07,tw*.68,h*.3,DRK)                      // a crack down the sapwood
  B(-j*tw*.5,.04,h*.46,.08,tw*.6,h*.2,PAL)                     // a strip of bark still hanging off it
  B(j*tw*.44,-tw*.34,h*.3,.15,.15,.19,HOL)                     // a woodpecker hole
  // Four limbs, each with the splintered end where it broke. Off the trunk's own width, not off a
  // constant - the barn's hoist beam was pinned at wh+2.3 and sprang from mid-air (RENOVATION.md).
  const L1=Math.max(SKIRT,h*.5),L2=Math.max(SKIRT+.4,h*.7),L3=Math.max(SKIRT,h*.36),L4=Math.max(SKIRT+.8,h*.88)
  B(j*.58,0,L1,1.1,.18,.18,GRY);B(j*1.08,0,L1,.18,.2,.95,GRY)
  B(j*1.08,0,L1+.95,.22,.22,.13,SPL)                           // the splintered end of the broken limb
  B(-j*.36,.02,L2,.18,.95,.18,DRK);B(-j*.36,-.42,L2,.16,.16,.8,GRY)
  B(-j*.36,-.42,L2+.8,.2,.2,.12,SPL)
  B(j*.3,j*.46,L3,.16,.74,.15,DRK);B(j*.3,j*.84,L3,.14,.14,.38,GRY)
  B(j*.3,j*.84,L3+.38,.18,.18,.1,SPL)
  B(-j*.46,-.18,L4,.66,.15,.14,GRY);B(-j*.82,-.18,L4,.15,.15,.46,DRK)
  B(0,0,h,tw*.62,tw*.64,.28,SPL)                               // the snapped top, in two shards
  B(j*.07,.05,h+.24,.18,.17,.22,SPL)
  B(.26*w,.2*w,Math.max(SKIRT,h*.3),.4,.3,.08,FG1)             // the bracket fungus, three shelves
  B(.26*w,.2*w,Math.max(SKIRT,h*.3)+.08,.3,.24,.06,FG2)
  B(.18*w,.28*w,Math.max(SKIRT,h*.3)+.44,.3,.24,.07,FG1)
  B(-.2*w,.2*w,.06,.46*w,.4*w,.12,MOSS)                        // moss at the foot
  B(j*.3*w,-.26*w,.04,.2*w,.8*w,.13,GRY)                       // a branch that came down years ago
  B(j*.44*w,-.62*w,.03,.17*w,.28*w,.1,DRK)
  B(-j*.36*w,.44*w,.02,.3*w,.26*w,.05,PAL)                     // bark flakes shed round the base
  B(j*.5*w,.36*w,.02,.24*w,.2*w,.05,GRY)
  return true
 }

 if(t==='cypressHill'){
  // THE MEDITERRANEAN CYPRESS on the hill roads - a dark green exclamation mark, and the one tree in
  // the game that is taller than it is anything else. It was SIX BOXES IN THREE COLOURS: a trunk and
  // five square tiers alternating between two greens, identical on every hillside in the game, and the
  // lowest tier was 2.8 m across starting a metre off the ground, which is why tools/sizes.mjs names it
  // as one of the worst overhangs in the world.
  //
  // Parts now: two root flares, the trunk in two segments with a fissure up it, SEVEN foliage tiers
  // narrowing to the top, three sprigs pushed out of the silhouette on their own sides, a dead bare
  // spur, the sunlit face the afternoon gets to, the cap on the crown, two cones, and the dry needle
  // litter the tree has dropped round its own foot.
  //
  // THE FOLIAGE STARTS AT SKIRT and its width comes off the claimed box as well as the height, so the
  // column stays a column whether it is the 9 m one on Crown Point or 45% of that up at the treeline.
  const n=seedOf(o,s),j=n&2?1:-1
  const F=n&1?['#20543c','#2a6a49','#368157','#469a64']:['#1e5742','#276b50','#33845c','#43996a']
  const BK='#6b5a44',DK='#54452f',LIT='#6cb972',CONE='#7a6a3f',LIT2='#8a7a55'
  const fw=Math.max(.5,w*.9),tw=Math.max(.3,w*.5)
  B(j*.12*w,-.1*w,-.22,fw,fw*.8,.46,DK)                        // two root flares
  B(-j*.1*w,.14*w,-.18,fw*.76,fw*.92,.38,BK)
  B(0,0,.1,tw,tw*1.04,h*.5,BK)                                 // the trunk, in two segments
  B(j*.04,-.02,h*.46,tw*.84,tw*.86,h*.4,DK)
  B(j*tw*.5,0,.4,.06,tw*.6,h*.3,DK)                            // a fissure up the bark
  const base=Math.max(SKIRT,h*.2),top=h*.96,sp=Math.max(2.2,top-base),th=sp*.26,gap=(sp-th)/6
  const R=Math.min(w*1.06,.36+h*.062)
  for(let i=0;i<7;i++){
   const d=2*R*(i===6?.52:1-i*.055)
   B(j*((i&1)?.06:-.05),(i%3-1)*.05,base+i*gap,d,d*.96,th,F[i%4])   // seven tiers, each set off the last
  }
  // Three sprigs out of the silhouette, each on its own side and in its own order - this is the part
  // that tells two cypresses on one hill road apart from thirty metres away.
  const dirs=[[1,.3],[-.4,-.9],[.15,.95]]
  for(let i=0;i<3;i++){
   const [ax,ay]=dirs[(i+(n>>>3&3))%3]
   B(j*ax*R*.72,ay*R*.72,base+(i+.8)*gap*1.6,R*.72,R*.68,th*.8,F[(i+2)%4])
  }
  B(-j*R*.6,.2,base+gap*4.4,.12,.12,.9,DK)                     // a dead bare spur sticking out of it
  B(j*R*.3,-R*.24,base+gap*2.6,R*.5,R*.44,th*1.3,LIT)          // the face the afternoon sun gets to
  B(j*.06,-.04,Math.max(SKIRT,top-.3),R*.72,R*.68,.5,F[3])     // the cap on the crown
  B(j*.06,-.04,Math.max(SKIRT,top+.15),R*.4,R*.38,.26,LIT)
  B(-j*R*.4,R*.3,base+gap*1.8,.24,.24,.3,CONE)                 // two cones under the lower tiers
  B(-j*R*.3,R*.42,base+gap*1.8+.08,.2,.2,.24,CONE)
  B(j*.1*w,-.12*w,-.03,fw*1.5,fw*1.4,.1,LIT2)                  // the needle litter round its own foot
  B(-j*.3*w,.26*w,-.02,fw*.9,fw*.8,.08,CONE)
  return true
 }

 if(t==='canopy'){
  // THE FORECOURT ROOF over the pumps - 14 x 9 and 5 m to the deck, and the one model in this file you
  // drive UNDER, so nothing on it hangs below 4.2 m and everything bolted to a column stays inside the
  // column's own footprint. One of these at every gas station in the game, which is the landmark you
  // stop at rather than pass, so it carries detail a roadside tree could not.
  //
  // It was 30 boxes. Parts now: four base plates with a bolt pad on each, four columns with the red
  // guard sleeve a car bumps and a hazard band above it, a capital where each column meets the deck,
  // the soffit, a fascia band and a white stripe on all four sides, the cap on the roof edge, a gutter
  // along both long sides with two downpipes strapped to columns, six light panels recessed under the
  // deck, two conduit runs feeding them, a vent box and a service walkway rail on the roof, a camera on
  // one corner, the extinguisher cabinet on another, and the board hung off whichever side faces out.
  // TEN COLOURS, which is the ceiling, and they are spent on the things a driver actually reads: the
  // red fascia and its white stripe, the hazard yellow on the column guards and the roof rail, the lit
  // panels, and the grey ironmongery of gutter and downpipe. The camera's lens takes the navy of the
  // roof edge rather than a glass blue of its own - one box did not justify an eleventh colour.
  const n=seedOf(o,s)
  const pale='#d8d4ca',grey='#b0aa9e',cream='#f2efe6',red='#e03a3a',dred='#b8291f'
  const cap='#3a4a66',lit='#fff6cf',haz='#f2b705',iron='#6d6a63',dark='#3f3c38'
  const px=w/2-1.2,py=l/2-1.2,deck=h-.7
  for(const x of [-px,px])for(const y of [-py,py]){
   B(x,y,0,.9,.9,.18,grey)                                     // the plate it is bolted down to
   B(x,y,.12,.74,.74,.08,dark)                                 // and the bolt pad on top of it
   B(x,y,.16,.5,.5,deck-.16,pale)                              // the column
   B(x,y,.16,.62,.62,1.1,red)                                  // the guard sleeve round its foot
   B(x,y,1.22,.6,.6,.14,haz)                                   // a hazard band above the guard
   B(x,y,deck-.3,.68,.68,.34,grey)                             // the capital under the deck
  }
  B(0,0,deck,w,l,.46,cream)                                    // the soffit
  for(const d of [-1,1]){
   B(0,d*(l/2-.14),deck,w,.28,.62,red)                         // the fascia, on all four sides
   B(d*(w/2-.14),0,deck,.28,l,.62,red)
   B(0,d*(l/2-.17),deck+.2,w*.99,.28,.16,cream)                // and the stripe round it
   B(d*(w/2-.17),0,deck+.2,.28,l*.99,.16,cream)
   B(0,d*(l/2+.06),deck+.46,w*.9,.2,.2,iron)                   // a gutter along both long sides
  }
  B(0,0,deck+.62,w+.2,l+.2,.22,cap)                            // the cap on the roof edge
  for(const y of [-l*.22,l*.22])for(const x of [-w*.26,0,w*.26])
   B(x,y,deck-.1,2.2,1.1,.12,lit)                              // six light panels under the deck
  for(const y of [-l*.22,l*.22])B(0,y,deck+.02,w*.86,.14,.12,iron)   // the conduit feeding them
  // THE RAINWATER, and it is three parts because a downpipe that starts at the gutter and ends in
  // mid-air is the fault RENOVATION.md names: anything bolted to a wall is placed off the thing that
  // drew the wall. So the hopper arm reaches from the gutter back over the column, the pipe runs down
  // the column it is strapped to, and the shoe stands on the ground.
  for(const x of [-px,px]){
   const y0=py+.25,y1=l/2+.06
   B(x,(y0+y1)/2,deck+.4,.22,y1-y0+.2,.2,iron)                 // the hopper arm off the gutter
   B(x,y0,.14,.2,.2,deck+.26,iron)                             // the downpipe, strapped to the column
   B(x,y0,0,.32,.32,.14,iron)                                  // and the shoe at its foot
  }
  B(-w*.2,0,deck+.8,1.6,1.2,.5,grey)                           // a vent box on the roof
  B(-w*.2,0,deck+1.26,1.7,1.3,.1,dark)
  for(const d of [-1,1])B(w*.28,d*(l/2-.5),deck+.8,.1,.1,.62,haz)    // the service walkway rail
  B(w*.28,0,deck+1.36,.1,l-1,.08,haz)
  B(px-.3,-py+.3,deck-.62,.34,.34,.3,dark)                     // a camera watching the forecourt
  B(px-.3,-py+.3,deck-.62,.4,.16,.16,cap)
  B(-px,-py-.3,1.5,.44,.3,.6,dred)                             // the extinguisher cabinet on a column
  B(-px,-py-.3,1.5,.46,.08,.4,cream)
  B(n&1?2.2:-2.2,-l/2-.2,deck-1.5,3.4,.2,1.1,dred)             // the board, on whichever side faces out
  B(n&1?2.2:-2.2,-l/2-.2,deck-1.62,3.6,.26,.14,grey)
  B(n&1?2.2:-2.2,-l/2-.26,deck-1.36,2.8,.1,.5,cream)           // and the price panel on it
  return true
 }

 if(t==='splitTrunk'){
  // A LIGHTNING-SPLIT TRUNK, new with this file. What is left when a strike runs down the wet sapwood
  // of a big tree and the steam blows it open: the trunk stands to about head height and then parts
  // into two halves leaning away from each other, charcoal black on the inside faces and silver-grey
  // weathered bark outside, with the bark it threw lying where it fell.
  //
  // Parts: the scorched ring of earth round it, two root flares, the intact lower trunk in two tones,
  // the scorch scar running down the bark in two steps, the split itself - three stepped segments of
  // the left half leaning out and three of the right - the charred inner face of each half, four
  // splinters standing up out of the break, the slab of bark it blew off lying on the ground with a
  // second piece behind it, a strip still hanging on, the shoots coming up out of the live root, and
  // the moss that has got into the shaded side.
  //
  // THE SPLIT STARTS AT OR ABOVE SKIRT, so the two halves never reach sideways at car height
  // (tools/sizes.mjs), and everything on the ground is sized off the claimed box.
  const n=seedOf(o,s),j=n&2?1:-1
  const BARK=n&1?'#6f635a':'#766a5f',PAL='#9b9287',CHAR='#2e2a27',CBRN='#4a3b31'
  const SPL='#cfc0a4',EARTH='#4a4238',SHOOT='#6f9440',MOSS='#5a6b4a'
  const tw=Math.max(.36,w*.5),fw=Math.max(.6,w*1.05)
  B(j*.16*w,.1*w,-.06,fw*1.5,fw*1.35,.08,EARTH)                // the scorch on the ground, two patches
  B(-j*.26*w,-.3*w,-.05,fw*1.15,fw*1.05,.07,CHAR)
  B(j*.13*w,-.1*w,-.26,fw,fw*.82,.5,CBRN)                      // two root flares
  B(-j*.11*w,.15*w,-.22,fw*.78,fw*.94,.42,BARK)
  const brk=Math.max(SKIRT,h*.42)                              // where the trunk gives way
  B(0,0,.14,tw,tw*1.04,brk*.6,BARK)                            // the intact lower trunk, two tones
  B(j*.03,-.02,.14+brk*.6,tw*.94,tw*.96,brk*.42,PAL)
  B(j*tw*.52,.02,.5,.08,tw*.5,brk*.45,CHAR)                    // the scorch scar down the bark
  B(j*tw*.4,-tw*.4,.5+brk*.45,.08,.08,brk*.4,CHAR)
  // The two halves. Each steps outward and keeps a charred face on the inside, and each step is taken
  // off the height of the break rather than off a constant, so a 6 m and an 11 m trunk both split.
  const sp=Math.max(1.2,(h-brk)/3)
  for(const d of [-1,1]){
   for(let k=0;k<3;k++){
    const off=d*(.1+k*.17)
    B(off,d*k*.05,brk+k*sp,tw*(.52-k*.06),tw*(.56-k*.06),sp*1.08,k===1?PAL:BARK)
    B(off-d*tw*.2,d*k*.05,brk+k*sp,tw*.16,tw*.5,sp,CHAR)       // the charred inner face
   }
   B(d*.12,0,brk-.1,tw*.3,tw*.4,.5,SPL)                        // splinters standing out of the break
   B(d*.3,d*.12,brk-.26,tw*.2,tw*.22,.66,SPL)
  }
  B(j*.9*w,-.2*w,.02,.44*w,1.1*w,.16,BARK)                     // the slab of bark it blew off
  B(j*.9*w,-.2*w,.18,.34*w,.92*w,.07,CBRN)                     //   charred on the face that was inside
  B(-j*.8*w,.5*w,.02,.4*w,.7*w,.12,PAL)                        // a second piece behind it
  B(-j*tw*.5,-.1,brk*.5,.1,tw*.44,brk*.5,PAL)                  // a strip still hanging on
  B(j*.5*w,.5*w,.02,.34*w,.3*w,.5,SHOOT)                       // shoots out of the live root
  B(j*.62*w,.4*w,.02,.22*w,.24*w,.36,SHOOT)
  B(-j*.25*w,.22*w,.04,.44*w,.38*w,.12,MOSS)                   // moss in the shaded side
  B(-j*tw*.48,.1,.3,.06,tw*.4,.7,MOSS)
  return true
 }

 if(t==='fungusStump'){
  // A STUMP WITH FUNGUS ON IT, new with this file. The forest floor's low note: what is left of a tree
  // that came down years ago, hollow with heart rot, with a staircase of brackets up the shaded side
  // and toadstools in the litter round it. It stands about a metre, which is bonnet height on the
  // player's car and knee height on foot, so this is a model you get RIGHT up to and it is worth the
  // boxes (RENOVATION.md rule 2).
  //
  // Parts: three root buttresses radiating out of it, the stump in two tiers set off each other, the
  // ragged top with the pale sapwood ring, the heart-rot hollow down the middle, a shard of the trunk
  // still standing where the rest tore off, five bracket fungi in a staircase up two sides, three
  // toadstools in the litter, moss over the shaded buttress and up the side, the chips and sawdust
  // left where it came down, a seedling that has taken root in the top, and the leaf litter ring.
  const n=seedOf(o,s),j=n&2?1:-1
  const BARK='#6d5d4c',SAP='#b5a184',HEART='#4a3d30',ROT='#2f2823'
  const FGC='#e2d3ab',FGT='#b9a882',TOAD='#c6503c',MOSS='#5a6b4a',SHOOT='#6f9440'
  const r=Math.max(.5,w*.34),top=Math.max(.5,h*.72)
  // Three buttresses, each on its own bearing - the order is hashed so two stumps in one wood are not
  // the same stump twice. Each is two boxes: the haunch against the stump and the root running out of
  // it, and both are sized off r so they stay attached whatever box the item claims.
  for(let k=0;k<3;k++){
   const a=k*2.1+((n>>>3)%5)*.3
   B(Math.cos(a)*r*1.05,Math.sin(a)*r*1.05,-.1,r*.8,r*.72,.34+(k&1?.08:0),BARK)
   B(Math.cos(a)*r*1.5,Math.sin(a)*r*1.5,-.08,r*.5,r*.46,.16,HEART)
  }
  B(0,0,-.1,r*1.5,r*1.45,top*.7,BARK)                          // the stump, two tiers set off each other
  B(j*.06,-.05,top*.4,r*1.34,r*1.3,top*.62,HEART)
  // THE TOP IS A RIM, NOT A LID. A single slab across the top hid the heart rot under it and the
  // stump came out as a table: four pale sapwood pieces round the edge leave the middle open, and one
  // of the four is broken down lower than the rest so no two edges read the same.
  const rw=r*1.4,rl=r*1.36,rim=r*.34
  for(const d of [-1,1]){
   B(j*.06,-.05+d*(rl-rim)/2,top-.02-(d<0?.08:0),rw,rim,.12+(d<0?.04:0),SAP)
   B(j*.06+d*(rw-rim)/2,-.05,top-.02,rim,rl,d>0?.14:.12,SAP)
  }
  B(j*.06,-.05,top-.1,r*.9,r*.86,.12,ROT)                      // the heart rot open in the middle of it
  B(j*.06,-.05,top-.34,r*.5,r*.46,.34,ROT)
  B(-j*r*.6,r*.4,top-.06,r*.46,r*.4,.56,SAP)                   // a shard still standing where it tore
  B(-j*r*.6,r*.4,top+.46,r*.34,r*.3,.14,FGC)
  // The staircase of brackets. Five of them, two sizes, up the two shaded sides - a bracket fungus
  // grows on the side that stays wet, which is why they are not all the way round. Held in at r*.85
  // so the shelf still bites into the stump: RENOVATION.md's floating band, in fungus form.
  for(let k=0;k<5;k++){
   const a=2.2+k*.42+((n>>>7)%4)*.2,z=.18+k*(top-.3)/5,d=.54-k*.04
   B(Math.cos(a)*r*.95,Math.sin(a)*r*.95,z,d,d*.86,.1,k&1?FGC:FGT)
   B(Math.cos(a)*r*.75,Math.sin(a)*r*.75,z-.05,d*.7,d*.6,.05,HEART)   // the dark gills underneath
  }
  for(let k=0;k<3;k++){                                        // toadstools in the litter round it
   const a=k*2.4+((n>>>11)%6)*.4,rr=r*(1.2+(k&1?.22:0))
   B(Math.cos(a)*rr,Math.sin(a)*rr,0,.1,.1,.18+k*.04,FGC)
   B(Math.cos(a)*rr,Math.sin(a)*rr,.18+k*.04,.26,.24,.08,TOAD)
  }
  B(-j*r*.9,-r*.5,0,r*.7,r*.6,.3,MOSS)                         // moss over the shaded buttress
  B(-j*r*1.1,-r*.2,.1,.06,r*.7,top*.5,MOSS)                    // and up the side above it
  // THE CHIPS LIE IN THE LITTER. At r*1.7 and r*2.1 they fell 13 cm beyond the litter drift's own
  // half-extent (r*1.15) and the pair were a SECOND OBJECT at every position: 40 boxes, 9 colours,
  // the right height, and two of them hanging in the air beside the stump.
  B(j*r*1.4,-r*1.25,-.02,r*.6,r*.5,.1,SAP)                     // the chips left where it came down
  B(j*r*1.78,-r*1,-.02,r*.34,r*.3,.07,BARK)
  B(j*.1,.08,top+.08,.1,.1,.34,SHOOT)                          // a seedling rooted in the top
  B(j*.1,.08,top+.38,.36,.34,.14,SHOOT)
  B(j*.08*r,-.06*r,-.07,r*2.3,r*2.2,.06,HEART)                 // the leaf litter, in two drifts
  B(-j*.5*r,.44*r,-.06,r*1.5,r*1.4,.05,BARK)
  return true
 }
 return false
}
