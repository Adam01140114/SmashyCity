// The woodland floor - category "nature" in city/catalogue.js, rank 2 in the renovation order.
//
// The models this file is responsible for:
// coppiceStool hollyBush nurseLog bluebellCarpet charcoalStack badgerSett streamCrossing ivyTrunk
// mossBoulder toadstoolRing
//
// WHY THIS FILE EXISTS. city/earth.js's three valley woods - Redwood Hollow, Amber Falls and Lupine
// Valley - were ranked by how many KINDS of thing they hold and came out with two each: a conifer and
// a verge flower. One in five of the trees was already turned into something off the forest floor
// (deadtree, woodpile, fernClump, bramble, shrub), and that is the same answer again at the same
// height: a short green mass under a tall green mass. What a wood driven through at 40 m/s actually
// lacks is THE GROUND - colour on it, water across it, and holes dug into it.
//
// WHAT EACH OF THE TEN IS FOR, because "pick what reads best at 40 m/s" is the whole brief and the
// reasoning is the part a box count cannot carry:
//   coppiceStool   - a cut hazel stool: NINE poles rising from one knuckle with no canopy over them.
//                    A sheaf, not a tree. It is the one silhouette in a wood that is all trunk and no
//                    crown, so it reads against oak and pine instantly and at any distance.
//   hollyBush      - the one EVERGREEN that is dark rather than bright, browsed bare to deer height
//                    on a clear bole, with red berries. `shrub` is a bright rounded dome; this is an
//                    upright near-black cone on a stem, which is why it was worth the eleventh bush.
//   nurseLog       - a fallen redwood with an UPTURNED ROOT PLATE standing on end and a row of
//                    seedlings along its mossy spine. `fallenlog` is a bare cylinder; what carries
//                    this one is the vertical disc at the end and the comb of saplings on top.
//   bluebellCarpet - violet on the forest floor. There is no blue in these woods at all, and a drift
//                    of it under the trees is the single biggest colour event a driver passes.
//   charcoalStack  - a burner's earth clamp: cordwood stacked round a flue and sealed under turf. A
//                    dark dome with a chimney, man-made, in a wood with nothing man-made in it.
//   badgerSett     - a bank with its holes dug INTO it and pale spoil fanning out below. The pale
//                    fans against dark earth are what the eye catches; the holes are what it reads as.
//   streamCrossing - a ford. Water, white water and wet stone, in three zones that hold none.
//   ivyTrunk       - a dead trunk smothered to the top in ivy: a column that is GREEN TO THE GROUND,
//                    where every other tree here is bare below and green above.
//   mossBoulder    - grey stone with a thick green cap. One hard edge in a wood of soft ones.
//   toadstoolRing  - a fairy ring: a dark arc of lush grass with red caps standing round it.
//
// Read RENOVATION.md before you change a shape. The short version: "more cubey" means MORE BOXES,
// each one a part you can NAME, never a smoother curve. Five to ten colours. Nothing perfectly flat,
// straight or uniform - vary by a hash of the position, never Math.random(), because the chunk mesh
// is built once and kept.
//
// THE THREE RULES THIS FILE WAS WRITTEN AGAINST, all of them already paid for by somebody else:
//
//  1. A HASH MAY PICK WHICH PART GOES WHERE. IT MAY NOT PICK HOW FAR OUT, and it may not pick how
//     TALL the tallest part is either. models.js measured() caches a model's drawn footprint and its
//     overhang per SHAPE - type, size, style, orientation - and a position is not in that key, so two
//     of these at identical size that reach different distances differ from their own cached
//     footprint (tools/roofcut.mjs measures that residual). So every pole, lobe, frond and cap below
//     is moved AROUND a circle of FIXED radius or mirrored by j, never pushed further out, and in
//     every model the single tallest box - the lead pole, the root plate, the flue, the broken top -
//     is at a CONSTANT height off the item's own h. What fills the silhouette changes from one to the
//     next; the silhouette does not.
//
//  2. A HOLE IS DUG DOWNWARDS AND A MODEL IS NOT. A chunk mesh has no subtraction, so a box sealed
//     inside another box is a draw call you paid for and can never see. The badger sett's two
//     entrances are the case in point: the throat is NOT a dark box inside the bank, it stands in a
//     gap the two mounds deliberately leave and reaches FORWARD of their faces, with a root lintel
//     over it carrying the relief. The ford is the same argument in water - the bed is sunk, and the
//     water sits ON the bed with its foam ON the water, never level with either.
//
//  3. A FLAT PAD ACROSS FALLING GROUND. A tulip bed was once one 33 m slab of earth laid over ground
//     that falls a metre. Every ground patch here - the carpet, the ring, the pitstead, the spoil -
//     is several SMALL overlapping tiles rather than one slab, each one sunk so its underside is
//     below the ground it stands on: on a slope a small sunk tile is buried at the uphill edge, where
//     a wide one hangs in daylight at the downhill edge.
import {mix} from './region.js'

// A THING'S OWN NUMBER, steady for the life of the world - the same idea, and the same two reasons, as
// city/models-trees.js seedOf. The chunk mesh is built once and kept, so anything that varies has to
// vary by WHERE a thing is and never by when it is drawn (AUDIT.md, "What a chunk mesh can and cannot
// do"); and a position in metres has to go through mix() or the low bits never move, which is exactly
// what `&1` and `%3` read (AUDIT.md, "Hashing a position"). The style is folded in so the catalogue
// page - which builds every model at x:0, y:0 - still shows the varieties apart from each other.
const seedOf=(o,s)=>(mix(0,Math.round(o.x),Math.round(o.y))+(s|0)*7919)>>>0
// AND A FRESH HASH PER PART, which is the point of it rather than a convenience. vary(n,k) reads bit k
// of one 32-bit number and JavaScript shifts modulo 32, so a nine-pole stool asking for bit 35 gets
// bit 3 again and two poles move together for ever (RENOVATION.md). Every loop below re-mixes with its
// own index instead of shifting further, so there are no bits to run out of.
const H=(o,k)=>mix(k,Math.round((o.x||0)*4),Math.round((o.y||0)*4))>>>0
// EVERY FIELD IS PULLED OUT WITH >>>, NEVER A BARE >>. mix() ends in >>>0, so half of all positions
// come back above 2^31; `n>>3` reads that as a signed int32 and returns a NEGATIVE number, `%3` of
// which is 0, -1 or -2, and COLOURS[-1] is undefined - which box() quietly declines to draw.
const pick=(n,k,arr)=>arr[(n>>>k)%arr.length]

export function woodlandModel(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m)

 if(t==='coppiceStool'){
  // A HAZEL STOOL CUT ON ITS ROTATION. Coppicing is why it looks like that - cut to the ground every
  // seven years for centuries, so the stool spreads into a low knuckle of old wood and the crop comes
  // up as a sheaf of straight poles from the RIM of it, never from the middle. That is the silhouette
  // worth having: all stem and no crown, which no other model in the woods draws.
  //
  // Parts you can name: the soil the stool has grown out over, two slabs of old wood laid across each
  // other, the knuckle rim they are cut back to, three pale faces where last rotation's poles came
  // off, NINE poles of four lengths in two barks, a leaf spray on the end of every one, the dead stub
  // of a pole that was broken rather than cut, moss up the shaded side, two drifts of leaf litter, and
  // the brash - the thin offcuts - left lying where it was trimmed.
  //
  // THE LEAD POLE IS THE ONLY ONE WHOSE HEIGHT IS FIXED, and it is fixed at exactly h so the model
  // reaches its own declared height at every position (tools/connected.mjs) without the hash ever
  // deciding how tall the tallest thing is (rule 1 in the header). The other eight are fractions of it.
  const n=seedOf(o,s)
  const SOIL='#584a35',OLD='#6b5a42',BARK=['#8a7355','#9c8460'],CUT='#d8c49a'
  const LEAF=['#6f9a3c','#89b24a'],MOSS='#4d7a3a',LIT='#7d6446'
  const r=w*.30,rim=.36,spray=.3                       // the circle the poles stand on - FIXED
  B(0,0,-.18,w*.86,l*.82,.28,SOIL)                     // the soil it has grown out over
  B(-w*.06,l*.05,-.04,w*.78,l*.74,.3,OLD)              // the stool: two slabs, one across the other
  B(w*.08,-l*.07,-.04,w*.7,l*.66,.34,OLD)
  B(0,0,.26,w*.58,l*.54,.1,BARK[n&1])                  // the knuckle rim it is cut back to
  for(let k=0;k<3;k++){                                // the pale faces last rotation's poles left
   const q=H(o,0x311+k),a=k*2.1+((q>>>5)%5)*.12
   B(Math.cos(a)*r*.62,Math.sin(a)*r*.62,rim,.19,.19,.05,CUT)
  }
  const lead=h-rim-spray
  for(let k=0;k<9;k++){
   const q=H(o,0x327+k),a=k*.698+((q>>>7)%5)*.05      // around a FIXED circle, never further out
   const dx=Math.cos(a)*r,dy=Math.sin(a)*r
   const len=k===0?lead:lead*(.5+((q>>>11)%4)*.13)    // the lead pole alone reaches h
   B(dx,dy,.3,.13,.13,len,pick(q,13,BARK))            // the pole
   B(dx,dy,.3+len,.34,.34,spray,pick(q,17,LEAF))      // and the spray of leaf on the end of it
  }
  B(Math.cos(1.4)*r,Math.sin(1.4)*r,.3,.15,.15,.34,OLD)            // a pole broken off rather than cut
  B(-w*.27,l*.04,.0,.06,l*.4,.3,MOSS)                              // moss up the shaded side
  B(-w*.42,-l*.3,-.04,w*.3,l*.26,.1,LIT)                           // leaf litter drifted round the foot
  B(w*.4,l*.32,-.04,w*.26,l*.24,.09,LIT)
  B(w*.34,-l*.36,.02,w*.44,.1,.08,BARK[1])                         // the brash trimmed off the poles
  B(-w*.3,l*.38,.02,.09,l*.34,.07,BARK[0])
  return true
 }

 if(t==='hollyBush'){
  // HOLLY, AND WHY IT IS NOT ANOTHER SHRUB. Two things make a holly read from a car: it is nearly
  // BLACK against every other green in the wood, and deer browse it bare as high as they can reach,
  // so it stands on a clear bole with the mass starting at chest height - an upright cone on a stem
  // where `shrub` is a rounded dome sitting on the ground. The berries are the third thing, and they
  // are the only red in a redwood valley.
  //
  // Parts: the leaf mat of its own shed leaves (holly leaves do not rot for years), two segments of
  // crooked bole, three lower limbs left below the browse line, FIVE crown lobes in two darks, three
  // sprays caught by the light, four pale flecks where a spiny leaf turns edge-on, EIGHT berry
  // clusters, a dead branch the crown has grown round, moss on the bole, and a seedling at the foot
  // from a berry a thrush dropped.
  const n=seedOf(o,s),j=n&2?1:-1
  const DK=['#14401f','#1b4f26'],MD='#28662e',LT='#3f8536',SPK='#bcd49a'
  const BER='#d6242a',BRK='#5f5a4e',LIT='#7a6244',MOSS='#4f7a3c'
  const browse=h*.34,r=w*.3                            // the browse line, and a FIXED lobe circle
  B(0,0,-.04,w*.84,l*.8,.1,LIT)                        // the mat of its own shed leaves
  B(j*w*.08,-l*.06,-.02,w*.3,l*.28,.08,LIT)
  B(0,0,0,.2,.2,browse,BRK)                            // the bole, browsed bare
  B(j*.05,.03,browse*.6,.17,.17,browse*.6,BRK)
  for(let k=0;k<3;k++){                                // the limbs left under the browse line
   const q=H(o,0x401+k),a=k*2.09+((q>>>5)%4)*.1
   // A LIMB BELONGS TO THE BOLE IT GROWS OUT OF, not to a fraction of w. Rung at r*.7 with a 30 cm
   // slab, two of these three stood 7 cm clear of a 20 cm bole and the bush was THREE separate objects
   // (tools/connected.mjs; RENOVATION.md, "parts pinned to the claimed box rather than to the wall
   // they sit on"). They start inside the bole and reach out from it now.
   B(Math.cos(a)*r*.5,Math.sin(a)*r*.5,browse*.5+k*.06,.52,.52,.1,pick(q,9,DK))
  }
  const topLobe=h-browse-.5                            // CONSTANT: the crown reaches exactly h
  const lobe=[]                                        // each lobe's angle AND its own height, for
  for(let k=0;k<5;k++){                                // the parts that hang on it (skin(), below)
   const q=H(o,0x419+k),a=k*1.257+((q>>>7)%5)*.07
   const up=browse+topLobe*(.1+k*.17)
   lobe.push({a,up})
   B(Math.cos(a)*r,Math.sin(a)*r,up,w*.5,l*.48,.46,pick(q,11,DK))
  }
  B(0,0,browse,w*.46,l*.44,topLobe,DK[n&1])            // the heart of the crown, bole to tip
  B(0,0,browse+topLobe,w*.34,l*.32,.5,MD)              // and the leader on top of it, at h
  // WHAT HANGS ON THE OUTSIDE OF THE CROWN GOES ON ITS FACE, NOT ON THE LOBE CIRCLE. The five lobes
  // above are w*.5 across standing on a circle of only w*.3, so between them they fill one solid
  // blob reaching w*.55 - and a berry put on that same circle is a berry inside the blob. Nine of
  // this model's thirty-four boxes were sealed in (tools/buried.mjs): a spray, ALL FOUR pale flecks
  // and four of the eight berry clusters - which is to say the red and the pale, the two things
  // besides its blackness that make a holly a holly, were bought and never shown.
  //
  // A SMALL BOX ONLY SHOWS OUTSIDE AN AXIS-ALIGNED BOX BY BEATING IT IN X OR IN Y - never by being
  // further out along a diagonal, where the blob is widest. And it has to BE ON A LOBE, in x, y AND
  // z, which is the half of this that cost two tries. A part set on the blob's own outside face at an
  // angle no lobe points at touches nothing; and a part on the right lobe's FACE but at a height of
  // its own touches nothing either, because outside the crown there is nothing at that height to
  // touch. Both came back from tools/connected.mjs as "hollyBush is 5 separate pieces".
  //
  // So every one of these takes a lobe and belongs to it completely: the lobe's own angle decides
  // which of the four faces it lands on, the lobe's own height decides where up the bush it is, and
  // its clearance is set back by its own half-depth so it overlaps the leaf it grows out of. The
  // hash still picks where on the lobe, so no two hollies carry their berries in the same places. A
  // berry stands further clear than a spray on purpose: the sprays are the crown's own surface and
  // the berries hang on the outside of them.
  const skin=(i,hx,hy,g,dz)=>{const {a,up}=lobe[i%5],c=Math.cos(a),si=Math.sin(a)
   return Math.abs(c)>=Math.abs(si)?[c*r+(c<0?-1:1)*(w*.25+g-hx),si*r,up+dz]
                                   :[c*r,si*r+(si<0?-1:1)*(l*.24+g-hy),up+dz]}
  for(let k=0;k<3;k++){                                // the sprays the light gets at
   const q=H(o,0x431+k)
   const [sx,sy,sz]=skin(k*2+(q>>>5)%2,w*.15,l*.14,w*.02,.10)
   B(sx,sy,sz,w*.3,l*.28,.24,LT)
  }
  for(let k=0;k<4;k++){                                // a spiny leaf turning edge-on to the light
   const q=H(o,0x443+k)
   const [sx,sy,sz]=skin(k*2+1,.08,.08,w*.05,.06+((q>>>7)%2)*.3)
   B(sx,sy,sz,.16,.16,.07,SPK)
  }
  for(let k=0;k<8;k++){                                // the berry clusters
   const q=H(o,0x457+k)
   const [sx,sy,sz]=skin(k,.065,.065,w*.05,(k<5?.14:.3)+((q>>>9)%2)*.08)
   B(sx,sy,sz,.13,.13,.12,BER)
  }
  B(-j*r*1.1,l*.1,browse*.9,.4,.1,.1,BRK)              // the dead branch the crown grew round
  B(j*.11,0,browse*.25,.05,.17,browse*.5,MOSS)         // moss up the shaded side of the bole
  B(j*w*.4,-l*.34,.03,.08,.08,.26,BRK)                 // a seedling from a dropped berry
  B(j*w*.4,-l*.34,.26,.22,.2,.12,DK[0])
  B(j*w*.4+.1,-l*.34+.08,.2,.14,.13,.08,MD)
  return true
 }

 if(t==='nurseLog'){
  // A NURSE LOG. When a redwood goes over it takes a disc of earth and root up with it, and for the
  // next century the trunk is the best seedbed in the wood: the line of young trees standing along its
  // spine all germinated in the moss on top of it, which is why they are evenly spaced and all the
  // same age. Two things carry it past `fallenlog` at speed - the ROOT PLATE standing on end like a
  // wall at one end, and the comb of saplings along the top.
  //
  // Parts: three barrel segments tapering along the trunk, the split down the spine showing
  // heartwood, the shattered end where it snapped, the root plate in three slabs with two roots out of
  // it, the lip of the pit it tore out of the ground, three courses of moss along the spine, FOUR
  // seedlings of three heights in two greens, two shelves of bracket fungus on the flank, the litter
  // banked against the downhill side, and the bark flakes shed round it.
  //
  // THE ROOT PLATE IS THE TALLEST PART AND ITS HEIGHT IS CONSTANT - the seedlings vary, the plate does
  // not, so the model reaches h wherever it stands (header, rule 1).
  const n=seedOf(o,s),j=n&4?1:-1
  const BK=['#6a5543','#7b6450'],HRT='#b49a74',MOS='#5f9b3f'
  const SDL=['#2f6b3f','#44864a'],SOIL='#4f4234',FUN='#d9c9a4',LIT='#7d6446'
  B(-w*.22,0,.04,w*.42,l*.78,.74,BK[n&1])              // the barrel, three segments, tapering
  B(w*.14,j*.03,.04,w*.36,l*.72,.68,BK[(n>>>3)&1])
  B(w*.4,j*.05,.04,w*.22,l*.6,.58,BK[n&1])
  B(0,-j*.26,.76,w*.5,l*.18,.16,HRT)                   // the split down the spine, proud of the top
  B(w*.51,j*.05,.08,.3,l*.5,.46,HRT)                   // the shattered end
  for(let k=0;k<3;k++){                                // moss along the spine
   const q=H(o,0x501+k)
   B(-w*.3+k*w*.3,j*.06,.76,w*.26,l*.34,.14,q&1?MOS:'#6fae46')
  }
  for(let k=0;k<4;k++){                                // the seedlings rooted in the moss
   const q=H(o,0x517+k),up=.6+((q>>>7)%4)*.26          // height varies, position does not
   const sx=-w*.3+k*w*.2
   B(sx,j*.06,.86,.1,.1,up,SDL[0])                     // the stem
   B(sx,j*.06,.86+up*.45,.3,.3,up*.34,pick(q,11,SDL))  // and two tiers of needle
   B(sx,j*.06,.86+up*.74,.21,.21,up*.3,pick(q,15,SDL))
  }
  const plate=h-.1                                     // CONSTANT: the plate reaches exactly h
  B(-w*.5,0,-.1,.4,l*1.3,plate*.74,SOIL)               // the root plate, torn up on end
  B(-w*.47,j*.12,plate*.5,.32,l*1.04,plate*.5,SOIL)
  B(-w*.5,-j*.1,plate*.72,.26,l*.66,h-plate*.72,BK[1]) //   with the stump's own wood in it, at h
  B(-w*.42,j*l*.44,plate*.3,.5,.22,.16,BK[0])          // two roots sticking out of it
  B(-w*.44,-j*l*.38,plate*.56,.42,.18,.14,BK[1])
  B(-w*.33,0,-.12,.42,l*1.1,.2,SOIL)                   // the lip of the pit it tore out
  B(w*.08,-j*l*.42,.3,.24,.1,.1,FUN)                   // bracket fungus on the flank
  B(w*.1,-j*l*.46,.38,.34,.16,.06,FUN)
  B(w*.1,j*l*.46,-.04,w*.5,l*.3,.1,LIT)                // litter banked on the downhill side
  B(-w*.1,-j*l*.5,-.04,w*.36,l*.24,.08,LIT)
  B(w*.3,-j*l*.4,.0,.22,.16,.05,BK[1])                 // bark flakes shed round it
  B(-w*.16,j*l*.52,.0,.18,.2,.05,BK[0])
  return true
 }

 if(t==='bluebellCarpet'){
  // THE ONE BLUE THING IN THE WOOD. Bluebells come up through last year's leaf litter in April before
  // the canopy closes, in drifts that follow the hollows, and nothing else on this map is violet. At
  // 40 m/s a driver does not see flowers, they see a COLOUR EVENT on the ground, which is why the
  // spikes are big boxes in two violets rather than many small ones.
  //
  // Parts: five sunk tiles of litter, moss and bare soil that give the drift its hummocks, three
  // clumps of strap leaf, TWELVE flower spikes in two violets,
  // three wood anemones gone over to white, a fallen twig, and two drifts of beech litter.
  //
  // SMALL SUNK TILES, NOT ONE SLAB (header, rule 3). Each tile is under a metre across and its
  // underside sits 18 cm below the item's base, so on a hillside the uphill edge buries itself
  // instead of the downhill edge hanging in daylight.
  const n=seedOf(o,s)
  const LIT='#6f5a3e',SOIL='#4a3d2d',MOSS='#5f8f3a',LEAF='#4f8a3c'
  const BL=['#4b3fa8','#6f5fd0'],WHT='#f2f0e2',BRK='#6b5a45'
  B(0,0,-.18,w*.55,l*.58,.3,MOSS)                      // the heart of the drift
  for(let k=0;k<4;k++){                                // and the hummocks round it
   const q=H(o,0x601+k),a=k*1.571,dx=Math.cos(a)*w*.23,dy=Math.sin(a)*l*.24
   B(dx,dy,-.18+((q>>>5)%3)*.03,w*.45,l*.46,.3,[LIT,MOSS,SOIL][(q>>>9)%3])
  }
  for(let k=0;k<3;k++){                                // the strap leaves
   const q=H(o,0x613+k),a=k*2.09+((q>>>5)%4)*.1
   B(Math.cos(a)*w*.26,Math.sin(a)*l*.27,.1,.3,.12,.16,LEAF)
  }
  const tall=h-.12                                     // CONSTANT: spike k=0 reaches exactly h
  for(let k=0;k<12;k++){
   const q=H(o,0x623+k),a=k*.524+((q>>>7)%5)*.06
   const dx=Math.cos(a)*w*.3,dy=Math.sin(a)*l*.31      // a FIXED circle; the hash turns it, not widens it
   const up=k===0?tall:tall*(.46+((q>>>11)%4)*.16)
   B(dx,dy,.12,.17,.17,up,pick(q,15,BL))               // the spike
  }
  // THE FOUR STALKS ARE GONE. A 6 cm stalk drawn at the SAME CENTRE as the 17 cm spike above it, two
  // centimetres lower, is a box inside a box: tools/buried.mjs found all four on every one of the
  // sixteen positions it builds. "Four stalks showing under them" was showing nothing - the spike is
  // the whole plant here, flowers and stem in one box, which is what makes the drift a colour event
  // rather than a thicket. The strap leaves below carry the green.
  for(let k=0;k<3;k++){                                // wood anemones among them
   const q=H(o,0x643+k),a=k*2.09+.7
   B(Math.cos(a)*w*.22,Math.sin(a)*l*.23,.12,.14,.14,.1,WHT)
  }
  B(w*.24,-l*.22,.1,w*.4,.08,.06,BRK)                  // a fallen twig across the drift
  B(-w*.3,l*.26,.1,w*.3,l*.2,.07,LIT)                  // beech litter drifted over the edge
  B(w*.3,l*.24,.1,w*.24,l*.18,.06,LIT)
  return true
 }

 if(t==='charcoalStack'){
  // A CHARCOAL BURNER'S EARTH CLAMP, which is what a wood was FOR before it was scenery. Cordwood is
  // stacked on end round a central flue, sealed under turf and earth, and burned slowly for three
  // days; the burner lives beside it the whole time. It reads at any distance because it is the one
  // dark dome in a wood of green cones, and because a chimney on a mound is unmistakably somebody's
  // work rather than something that grew.
  //
  // Parts: two tiles of the pitstead - the beaten ash floor it is built on, used for generations -
  // FOUR stepped tiers of earth cover, three turf sods holding the cover down, two stones weighting
  // them, four butts of cordwood showing where the cover has slipped, the flue in two courses, the
  // cap stone over it, the heap of finished charcoal raked out beside it, the rake and the turf spade
  // leaning on the clamp, and the scorch ring round the foot.
  //
  // IT IS BLOCKING AND ITS FOOTPRINT IS UNDER 6 m2 ON PURPOSE. city/civic.js groundworks() lays a
  // masonry pad under any blocking item over 6 m2 standing on a slope, and a charcoal clamp on a
  // concrete standing is absurd - 2.4 x 2.4 claims an honest footprint and stays under the line.
  const n=seedOf(o,s),j=n&2?1:-1
  const ERT=['#5a4634','#6d563f'],TRF='#5c8b3c',WOOD='#c2a878'
  const CHAR='#2a2724',ASH='#b9b2a4',IRON='#6e7278',HAFT='#8a6f4a'
  B(-w*.12,j*l*.1,-.14,w*1.1,l*1.0,.18,ASH)            // the beaten pitstead it stands on
  B(w*.3,-j*l*.24,-.14,w*.66,l*.6,.17,ASH)
  B(0,0,0,w*.98,l*.96,.52,ERT[n&1])                    // the cover, four stepped tiers
  B(0,0,.5,w*.84,l*.82,.46,ERT[(n>>>3)&1])
  B(0,0,.94,w*.64,l*.62,.42,ERT[n&1])
  B(0,0,1.34,w*.42,l*.4,.34,ERT[(n>>>5)&1])
  for(let k=0;k<3;k++){                                // turf sods holding the cover down
   const q=H(o,0x701+k),a=k*2.09+((q>>>5)%5)*.1
   B(Math.cos(a)*w*.3,Math.sin(a)*l*.3,.88+((q>>>9)%3)*.12,w*.34,l*.32,.14,TRF)
  }
  for(let k=0;k<2;k++){                                // stones weighting the sods
   const q=H(o,0x711+k),a=k*2.4+1.1
   B(Math.cos(a)*w*.26,Math.sin(a)*l*.26,1.3,.2,.19,.14,ASH)
  }
  // THE BUTTS SHOW WHERE THE COVER HAS SLIPPED, so they have to be OUTSIDE the cover. On a circle of
  // w*.45 the two that the hash sent to a diagonal were inside the bottom tier, which reaches w*.49
  // in x and l*.48 in y and is widest exactly on the diagonal a circle puts a part on
  // (tools/buried.mjs). A box only shows outside an axis-aligned box by beating it in x or in y, so
  // each butt keeps the angle the hash picked and lands on whichever face that angle points at, set
  // back from its clearance by its own half-depth. Nothing moves outwards: the beaten pitstead below
  // already reaches w*.67, so the clamp's drawn footprint is the same as it was.
  const face=(a,hx,hy,g)=>{const c=Math.cos(a),si=Math.sin(a)
   return Math.abs(c)>=Math.abs(si)?[(c<0?-1:1)*(w*.49+g-hx),si*l*.45]
                                   :[c*w*.45,(si<0?-1:1)*(l*.48+g-hy)]}
  for(let k=0;k<4;k++){                                // cordwood butts where the cover slipped
   const q=H(o,0x719+k),a=k*1.571+((q>>>7)%4)*.09
   const [bx,by]=face(a,.11,.105,.06)
   B(bx,by,.1+((q>>>11)%3)*.14,.22,.21,.24,WOOD)
  }
  const flue=h-.1-1.62                                 // the flue SPANS dome to cap, whatever h is -
  B(0,0,1.62,.36,.36,flue*.74,CHAR)                     // pinned to a constant it springs from nothing
  B(0,0,1.62+flue*.68,.3,.3,flue*.32,CHAR)              // on a tall clamp (RENOVATION.md)
  B(0,0,h-.1,.44,.44,.1,ASH)                           // CONSTANT: the cap stone sits at exactly h
  B(j*w*.52,l*.3,-.08,w*.4,l*.34,.26,CHAR)             // the charcoal raked out beside it
  B(j*w*.56,l*.38,.16,w*.26,l*.22,.14,CHAR)
  B(-j*w*.4,-l*.3,.1,.07,.07,1.3,HAFT)                 // the rake leaning on the clamp
  B(-j*w*.4,-l*.3,1.36,.3,.1,.07,IRON)
  B(-j*w*.3,l*.42,.1,.07,.07,1.1,HAFT)                 // and the turf spade beside it
  B(-j*w*.3,l*.42,1.16,.2,.08,.18,IRON)
  B(0,-j*l*.5,-.1,w*.7,.22,.12,CHAR)                   // the scorch ring round the foot
  return true
 }

 if(t==='badgerSett'){
  // A SETT IS A BANK WITH HOLES IN IT, and the holes are the hard part. A chunk mesh has no
  // subtraction, so a dark box pushed into the bank is a box nobody will ever see (RENOVATION.md, and
  // the header above). What is drawn instead: the bank is TWO MOUNDS WITH A GAP LEFT BETWEEN THEM, the
  // throat stands in that gap and reaches forward past their faces, and an arch of tree root over it
  // carries the relief. That is how a hole is made here - by not drawing the bank where the hole is.
  //
  // The pale SPOIL is what actually reads from a car: a badger digs out tonnes of subsoil and fans it
  // downhill below every entrance, so a sett is a dark bank with three pale deltas under it, which is
  // a pattern no tree makes.
  //
  // Parts: the bank with its turf cap, two mounds flanking the main entrance, the throat and the root
  // lintel over it, a second smaller hole with its own mound, four fans of pale spoil, two roots
  // arching over, the worn path trodden to bare earth, the bedding dragged out to air, two stones
  // turned out of the digging, and the scratching post with its claw marks.
  const n=seedOf(o,s),j=n&2?1:-1
  const BANK=['#6b5841','#7d6a4c'],SPOIL='#a99474',DARK='#211c18'
  const ROOT='#5e4e3a',TRF='#5e8b3b',LIT='#7d6446',STN='#8e8c84'
  B(0,l*.3,0,w*.9,l*.36,h-.12,BANK[n&1])               // the bank itself
  B(0,l*.3,h-.12,w*.86,l*.34,.12,TRF)                  //   turfed over the top, reaching exactly h
  B(-w*.22,l*.06,0,w*.26,l*.3,h*.72,BANK[(n>>>3)&1])   // the two mounds, with a GAP left between them
  B(w*.22,l*.06,0,w*.26,l*.3,h*.66,BANK[n&1])
  B(0,-l*.14,0,.5,l*.26,h*.5,DARK)                     // the throat, standing IN the gap, proud of it
  B(0,-l*.08,h*.48,w*.34,l*.3,.16,ROOT)                // the root lintel bridging the gap over it
  B(-j*w*.38,l*.16,0,w*.2,l*.22,h*.5,BANK[(n>>>5)&1])  // a second hole, with its own mound
  B(-j*w*.32,-l*.04,0,.32,l*.18,h*.34,DARK)
  for(let k=0;k<4;k++){                                // the spoil fanned out below the holes
   const q=H(o,0x801+k),fx=(k-1.5)*w*.2
   B(fx,-l*.22-((q>>>7)%3)*.03,-.1,w*.3,l*.36,.16+((q>>>11)%3)*.04,SPOIL)
  }
  B(j*w*.2,-l*.22,h*.42,.3,.26,.12,ROOT)               // roots arching over the digging
  B(-j*w*.1,-l*.3,h*.2,.24,.3,.1,ROOT)
  B(0,-l*.44,-.06,w*.44,l*.22,.1,LIT)                  // the path trodden to bare earth
  B(j*w*.26,-l*.4,-.06,w*.26,l*.18,.09,LIT)
  B(-j*w*.22,-l*.26,.04,w*.22,l*.16,.1,'#b8a97e')      // bedding dragged out to air
  // THE TURNED-OUT STONES LIE BEYOND THE SPOIL, not in it. At -l*.30 and -l*.36 both of them were
  // inside the fans - which run out to -l*.43 and stand taller than a stone is - so the two boxes
  // that say somebody dug here were sunk in the thing they were dug out of (tools/buried.mjs). They
  // sit on the trodden path now, past the toe of the spoil, which is also where a badger's spoil
  // stones actually end up. ON the path, not merely beyond the fans: moved straight out they touched
  // nothing at all and tools/connected.mjs found the sett in two pieces.
  B(j*w*.3,-l*.48,-.04,.24,.22,.16,STN)                // stones turned out of the digging
  B(-j*w*.14,-l*.48,-.04,.2,.18,.13,STN)
  B(j*w*.4,l*.02,0,.18,.18,h*.8,ROOT)                  // the scratching post, against the near mound
  B(j*w*.4-.1,l*.02,h*.5,.06,.14,.22,SPOIL)            //   and the claw marks down it
  return true
 }

 if(t==='streamCrossing'){
  // A FORD. Three wooded zones and not one of them has water in it; a stream you drive THROUGH is the
  // one woodland feature a driver interacts with rather than passes, and wet stone reads at any speed
  // because it is the only thing in a wood that is not matt.
  //
  // THE WATER IS NOT BURIED, which is the whole trap (AUDIT.md, and the header). The bed is sunk below
  // the item's base, the water sits ON the bed and stands proud of it, the foam sits ON the water, and
  // the stepping stones rise through all three. A wet floor drawn level with its water, or a shallow
  // drawn at the same z as the river, is a part you paid for and will never see.
  //
  // Parts: three sunk tiles of gravel bed, three lengths of water over them, two breaks of white water
  // where it drops, both banks with turf caps, FOUR stepping stones, the plank on its two log bearers,
  // the handrail post and rail, three clumps of iris and reed, the wet mud fringe, and two cobbles
  // washed out of the bed.
  const n=seedOf(o,s),j=n&2?1:-1
  // THE WATER IS THE GAME'S WATER. This was '#3f7fa8', a reasonable blue picked in isolation, and
  // under a closed redwood canopy it read as a flat navy mat from the road - every other body of
  // water in this game is a bright teal (tidePool '#2b93ad' and '#59cdd4', the cascade in
  // city/earth.js 0x52bace and 0x72d5da), so the ford was the one piece of water that did not look
  // like water. Found by looking at it in the game, which no count could have told me.
  const GRV='#7c7a74',WAT='#2b93ad',SHAL='#59cdd4',FOAM='#dff0f4',ERT='#6b5841'
  const TRF='#5c8b3c',STN='#9a978e',PLK='#a3835a',REED='#4f8a3c'
  for(let k=0;k<3;k++){                                // the gravel bed, sunk under its own water
   const q=H(o,0x901+k)
   B(0,(k-1)*l*.32,-.3,w*.38,l*.34,.34+((q>>>7)%3)*.02,GRV)
  }
  // THE SURFACE OF A STREAM IS LEVEL. These three lengths each took their own height off the hash -
  // .16, .18 or .20 - so the water stood at three different levels down one ford, and the shallows
  // that are supposed to sit ON it were pinned to .18: on the deepest length the shallow was INSIDE
  // the water and the white water on top of it with it (tools/buried.mjs). The roughness belongs to
  // the BED, which still takes its own two centimetres per tile above, and the surface is one height
  // all the way across, which is both what water does and what lets everything above it be placed.
  for(let k=0;k<3;k++)                                 // the water, standing ON the bed
   B(0,(k-1)*l*.32,.04,w*.34,l*.33,.18,WAT)
  // THE SHALLOWS STAND ON THE WATER, NEVER LEVEL WITH IT. A shallow lightening a body of water at
  // the same z is buried in it - the box is drawn, paid for, and invisible from every angle
  // (RENOVATION.md). These sit on the surface, and the white water sits on them.
  B(-j*w*.06,l*.24,.22,w*.26,l*.3,.05,SHAL)            // the shallow over the gravel bar, on the surface
  B(j*w*.08,-l*.26,.22,w*.22,l*.26,.05,SHAL)
  B(-j*.2,l*.18,.27,w*.18,l*.14,.09,FOAM)              // and the white water, standing ON the shallow
  B(j*.24,-l*.2,.27,w*.14,l*.12,.08,FOAM)
  for(const side of [-1,1]){                           // the banks either side of the channel
   B(side*w*.3,0,-.1,w*.24,l*.9,.56,ERT)
   B(side*w*.3,0,.46,w*.22,l*.86,.14,TRF)
  }
  for(let k=0;k<4;k++){                                // the stepping stones, rising through the water
   const q=H(o,0x921+k),dx=(k-1.5)*w*.13
   B(dx,((q>>>7)%3-1)*l*.08,.0,.26,.26,.34+((q>>>11)%3)*.04,STN)
  }
  // THE BEARERS STAND AT THE CHANNEL EDGE, not inside the bank. At w*.24 both of them were buried in
  // the earth bank, which runs from w*.18 to w*.42 and is taller than they are - so the two logs the
  // plank rests on, and the whole reason the plank is not floating, were drawn inside the ground
  // (tools/buried.mjs). At w*.16 each one stands just proud of its bank's inner face, over the water,
  // with the plank on top of it, which is how a ford's footbridge is actually built.
  B(0,l*.3,.46,w*.6,.3,.1,PLK)                         // the plank, on two log bearers
  B(-w*.16,l*.3,.3,.24,.26,.18,PLK)
  B(w*.16,l*.3,.3,.24,.26,.18,PLK)
  B(j*w*.26,l*.3,.5,.14,.14,h-.58,PLK)                 // the handrail post - CONSTANT, its rail at h
  B(j*w*.1,l*.3,h-.16,w*.34,.1,.16,PLK)                //   and the rail along it
  // THE WET MARGIN IS THE CHANNEL, NOT THE BANK. On a circle of w*.26 the clumps the hash pointed
  // across the ford landed in the earth bank, which starts at w*.18 and stands 56 cm tall against a
  // reed 30 cm tall - buried, and in the one place a reed cannot grow (tools/buried.mjs). w*.16 keeps
  // every clump in the water it is named for, where its top stands clear of the surface.
  for(let k=0;k<3;k++){                                // iris and reed on the wet margin
   const q=H(o,0x931+k),a=k*2.09+((q>>>5)%4)*.1
   B(Math.cos(a)*w*.16,Math.sin(a)*l*.34,.04,.16,.16,.3+((q>>>9)%3)*.08,REED)
  }
  B(0,-l*.42,-.06,w*.5,l*.14,.12,ERT)                  // the mud fringe the cars have churned
  // and a cobble in the channel has to break the SURFACE, not sit under it: 10 cm of stone on a bed
  // the water covers to 22 cm is a stone at the bottom of a stream, which from a car is a stone that
  // is not there - and 22 cm is not enough either, because a shallow stands on the water to 27. The
  // second one is 30 cm off the bed, which clears the water, the shallow over it and the foam.
  B(-j*w*.16,l*.4,.0,.2,.18,.12,STN)                   // cobbles washed out of the bed
  B(j*w*.12,-l*.34,.04,.17,.16,.3,STN)                 //   the second stands out of the water, in the ford
  return true
 }

 if(t==='ivyTrunk'){
  // A TRUNK SMOTHERED IN IVY. The host died years ago and the ivy kept its shape, so what is left is a
  // COLUMN THAT IS GREEN TO THE GROUND - every other tree in this wood is bare bark below and canopy
  // above, and that inversion is what makes it read in half a second from a moving car.
  //
  // Parts: two root flares, three trunk segments with the bark showing between the ivy, SIX tiers of
  // ivy in two greens, four curtains hanging off them, three pale sprays of new growth, four woody
  // ivy stems climbing the trunk, two bare dead limbs out of the top, the splintered break where the
  // top went, three heads of ivy flower - which only come out above the canopy - moss at the foot, a
  // strip of loose bark, and the litter round the base.
  //
  // EVERY TIER AND CURTAIN IS AT A FIXED RADIUS. A hash that pushed one further out would make this
  // model reach a different distance at every position, and models.js caches the footprint per SHAPE
  // with position deliberately not in the key (header, rule 1).
  const n=seedOf(o,s),j=n&2?1:-1
  const BRK='#6b6158',WD='#473f39',IV=['#1d4a28','#2f6d36'],IV3='#5f9a45'
  const SPL='#c3b08a',MOSS='#4f7a3c',LIT='#7a6244',FLW='#c9cf8e'
  const tw=Math.max(.34,w*.42),r=Math.max(.6,w*.62)    // the FIXED circle the ivy hangs on
  B(j*.1*w,-.08*w,-.22,w*.92,l*.86,.42,WD)             // root flare, two slabs across each other
  B(-j*.09*w,.12*w,-.18,w*.8,l*.9,.36,BRK)
  // WHAT THE IVY COVERS IS NOT DRAWN. The six tiers below are r*1.5 across and stand on a circle of
  // only r*.4, so between them they seal the trunk from z .3 to the break at h-.3 - the column is a
  // solid block of leaf and anything inside it is a part paid for and never seen. This model drew
  // THIRTEEN such boxes, more than a third of itself (tools/buried.mjs): two more trunk segments
  // above the first, three of the four climbing stems, a 7 cm moss strip, a strip of loose bark, the
  // new growth, the ivy flower and one of the two dead limbs. The structural ones are gone and the
  // parts that carry the model's character have been moved out where they read. The one trunk
  // segment left is the one you can actually see, at the foot below the ivy's bottom edge.
  B(0,0,.1,tw,tw,h*.46,BRK)                            // the trunk, bare at the foot under the ivy
  for(let k=0;k<6;k++){                                // the ivy, six tiers up the trunk
   const q=H(o,0xa01+k),a=k*1.047+((q>>>7)%5)*.07
   B(Math.cos(a)*r*.4,Math.sin(a)*r*.4,.3+k*(h-.9)/6,r*1.5,r*1.45,(h-.9)/6+.3,pick(q,11,IV))
  }
  for(let k=0;k<4;k++){                                // curtains hanging off the tiers
   const q=H(o,0xa11+k),a=k*1.571+((q>>>5)%4)*.12
   B(Math.cos(a)*r,Math.sin(a)*r,h*(.3+(k%3)*.16),.3,.29,h*.2,IV[0])
  }
  // THE NEW GROWTH GROWS ON THE OUTSIDE, AND ON A FACE. Two tries went into this one part and both
  // are worth writing down. On a circle of r*.9 all three sprays were inside the leaf; pushed out to
  // a circle of r*1.18 they cleared the ivy altogether and tools/connected.mjs found the trunk in two
  // pieces; on a circle of r*1.05 the two sprays the hash sent along an axis read and the one it sent
  // to a DIAGONAL was still inside, because the tiers are axis-aligned boxes and a diagonal is where
  // they are widest. A box only shows outside an axis-aligned box by beating it in x or in y. So the
  // spray keeps the angle the hash gave it, lands on whichever of the ivy column's four faces that
  // angle points at - r*1.15 across, r*1.085 deep, which is as far as six tiers on a circle of r*.4
  // can reach - and is set back from its 6 cm of clearance by its own half-depth, so it overlaps the
  // leaf it grows out of. The dead limb still reaches r*1.35, so the trunk's footprint has not moved.
  const skin=(a,hx,hy,g)=>{const c=Math.cos(a),si=Math.sin(a)
   return Math.abs(c)>=Math.abs(si)?[(c<0?-1:1)*(r*1.15+g-hx),si*r*.4]
                                   :[c*r*.4,(si<0?-1:1)*(r*1.085+g-hy)]}
  for(let k=0;k<3;k++){                                // new growth, paler than the rest
   const q=H(o,0xa21+k),a=k*2.09+.5+((q>>>7)%4)*.1
   const [sx,sy]=skin(a,.13,.125,.06)
   B(sx,sy,h*(.26+k*.2),.26,.25,.3,IV3)
  }
  B(-j*tw*.56,j*.04,-.02,.12,.12,.44,WD)               // the woody ivy stem, out of the ground into the leaf
  B(-j*tw*.58,0,.2,.07,tw*.6,.3,MOSS)                  // moss up the shaded side of the bole, under the ivy
  B(j*r*.8,.05,h*.78,r*1.1,.16,.14,WD)                 // two bare dead limbs out of the top
  B(-j*r*.5,-r*.75,h*.86,.16,r*1.1,.13,WD)             //   the second reaching as far clear as the first
  B(0,0,h-.3,tw*.86,tw*.84,.3,SPL)                     // CONSTANT: the splintered break, capping it at h
  // the ivy flower only comes out above the canopy, and that is where it is drawn now: on the crown,
  // clear of the top tier, rather than four fifths of the way up inside it
  // ...and pinned to the splintered break, which is the only thing up there to stand on. On a circle
  // of r*.7 a flower head was up to 30 cm clear of the break on a big trunk and tools/connected.mjs
  // found the model in two pieces; off the BREAK'S OWN half-width plus 7 cm it overlaps the break at
  // every size the world builds this at, which is the rule RENOVATION.md states as "if you ring a
  // part, pass the part's centre".
  for(let k=0;k<3;k++){
   const q=H(o,0xa41+k),a=k*2.09+((q>>>7)%4)*.1,fr=tw*.43+.07
   B(Math.cos(a)*fr,Math.sin(a)*fr,h-.26+k*.05,.18,.18,.14,FLW)
  }
  B(-j*w*.4,l*.36,-.04,w*.4,l*.3,.1,LIT)               // litter round the base
  B(j*w*.36,-l*.38,-.04,w*.34,l*.26,.09,LIT)
  return true
 }

 if(t==='mossBoulder'){
  // ONE HARD EDGE IN A WOOD OF SOFT ONES. A boulder under a closed canopy does not weather like a
  // boulder in a desert - it keeps a thick wet cap of moss on top and bare grey on the underside, so
  // what the eye gets is a GREY BLOCK WITH A GREEN LID, which is a two-tone silhouette nothing else in
  // the valley draws.
  //
  // Parts: the soil apron it has settled into, three tiers of unequal stone in two greys, the split
  // down the face with a fern growing out of it, two lobes of moss cap, the moss skirt down the shaded
  // side, three patches of lichen, three polypody fronds rooted on top, the litter banked against the
  // uphill face, two stones calved off the foot, and the twig lying across the cap.
  const n=seedOf(o,s),j=n&2?1:-1
  const STN=['#6e6c68','#817f78'],MOS='#4e8a35',MOS2='#6fae46'
  const FRN='#3c7a3a',LCH='#b9c2a8',LIT='#7a6244',SOIL='#4f4234'
  B(0,0,-.2,w*.92,l*.9,.26,SOIL)                       // the soil it has settled into
  B(0,0,-.1,w*.86,l*.84,h*.55,STN[n&1])                // three tiers of unequal stone
  B(j*.06,-.05,h*.42,w*.72,l*.7,h*.32,STN[(n>>>3)&1])
  B(-j*.04,.04,h*.68,w*.52,l*.5,h*.15,STN[n&1])
  B(j*w*.4,0,.1,.1,l*.4,h*.45,'#55534f')               // the split down the face
  B(j*w*.42,.02,h*.3,.2,.2,h*.2,FRN)                   //   with a fern growing out of it
  B(-j*.05,.03,h*.8,w*.56,l*.54,h*.2,MOS)              // the moss cap - CONSTANT, its top at exactly h
  B(j*w*.18,-l*.16,h*.76,w*.34,l*.32,h*.18,MOS2)       //   and its second lobe
  B(-j*w*.44,.02,.0,.08,l*.44,h*.56,MOS)               // the moss skirt down the shaded side
  // LICHEN GOES ON A FACE OF THE STONE, NOT ON A CIRCLE ROUND IT. The bottom tier is w*.86 across,
  // so it reaches w*.43 on the axes and further than that on the diagonal - and a crust set on a
  // circle of w*.42 is inside the block wherever the hash points it off an axis (tools/buried.mjs
  // found one of the three). Each crust keeps the angle the hash gave it and lands on whichever of
  // the four faces that angle points at, set back from its clearance by its own half-depth. Its two
  // stations are both on the bottom tier on purpose: bare grey stone low down is where a lichen is
  // and where the moss has not taken yet, and a crust pinned to a tier it is not standing on floats.
  // The clearance is 10 cm rather than 5 because the moss skirt stands 4 cm off the same face, and a
  // crust between the stone and the skirt is a crust nobody sees either - which is the second thing
  // tools/buried.mjs said about this part after the first fix.
  const face=(a,hx,hy,g)=>{const c=Math.cos(a),si=Math.sin(a)
   return Math.abs(c)>=Math.abs(si)?[(c<0?-1:1)*(w*.43+g-hx),si*l*.42]
                                   :[c*w*.42,(si<0?-1:1)*(l*.42+g-hy)]}
  for(let k=0;k<3;k++){                                // lichen, which the moss has not taken yet
   const q=H(o,0xb01+k),a=k*2.09+((q>>>5)%4)*.11
   const [cx,cy]=face(a,.11,.105,.1)                   // .1 clear, which is past the moss skirt too
   B(cx,cy,h*(.2+((q>>>9)%2)*.2),.22,.21,.16,LCH)
  }
  // THE POLYPODY STANDS ON THE CAP RATHER THAN IN IT. At h*.92 with a frond 10 cm tall the moss cap
  // - h*.8 to exactly h - closed over two of the three, so the ferns that are the whole reason the
  // cap is worth looking at twice were drawn inside it. Rooted at h*.98 they are two centimetres
  // into the moss and the rest of the way out of it, which is what a fern on a mossy boulder is.
  for(let k=0;k<3;k++){                                // polypody rooted in the cap
   const q=H(o,0xb11+k),a=k*2.09+.6+((q>>>7)%4)*.1
   B(Math.cos(a)*w*.2,Math.sin(a)*l*.2,h*.98,.2,.19,.1+((q>>>11)%3)*.04,FRN)
  }
  B(-j*w*.38,l*.36,-.04,w*.34,l*.26,.14,LIT)           // litter banked against the uphill face
  B(j*w*.3,l*.4,-.04,w*.26,l*.2,.1,LIT)
  B(j*w*.46,-l*.34,-.06,.26,.24,.2,STN[1])             // two stones calved off the foot
  B(-j*w*.42,-l*.3,-.06,.2,.19,.15,STN[0])
  B(0,-l*.2,h*.94,w*.8,.08,.05,'#6b5a45')              // a twig lying ACROSS the cap, out both ends of it
  return true
 }

 if(t==='toadstoolRing'){
  // A FAIRY RING. The mycelium grows outward from one spore as a circle and fruits at its edge, and
  // the grass just inside that edge is darker and ranker than anything round it because the fungus is
  // feeding it. So the thing that reads from a car is not the toadstools - it is the DARK ARC in the
  // sward, with red caps standing along it.
  //
  // Parts: the moss inside the ring, EIGHT sods of the dark lush arc, seven toadstools - a stalk and a
  // cap each, three of them gone brown with age - three white flecks on the young caps, two buttons
  // just breaking the moss, one cap knocked over on its side, and two drifts of leaf litter over the
  // arc.
  //
  // EVERY SOD AND CAP IS ON A FIXED CIRCLE, and the sward is EIGHT SMALL SUNK TILES rather than one
  // pad, for the two reasons in the header: a hash may choose which cap is old, never how far out the
  // ring sits, and a small sunk tile buries its uphill edge where a wide flat one hangs in daylight.
  const n=seedOf(o,s)
  const MOS='#56863a',RNG='#3f6f2c',LIT='#71593c',STK='#e4dcc2'
  const CAP='#d2342c',SPT='#f6f1e4',OLD='#9c7a46',SOIL='#4a3d2d'
  const r=w*.34                                        // the ring's radius - FIXED
  B(0,0,-.2,w*.47,l*.5,.3,MOS)                         // the moss inside the ring
  B(0,0,-.22,w*.3,l*.32,.28,SOIL)                      //   over bare soil in the middle of it
  for(let k=0;k<8;k++){                                // the dark arc the mycelium feeds
   const q=H(o,0xc01+k),a=k*.785
   B(Math.cos(a)*r,Math.sin(a)*r,-.2+((q>>>7)%3)*.02,w*.32,l*.34,.3,q&1?RNG:MOS)
  }
  for(let k=0;k<7;k++){                                // the toadstools, on the same circle
   const q=H(o,0xc11+k),a=k*.898+((q>>>5)%5)*.04
   const dx=Math.cos(a)*r,dy=Math.sin(a)*r
   const up=k===0?h-.17:(h-.17)*(.5+((q>>>9)%4)*.14)   // CONSTANT: cap k=0 stands at exactly h
   B(dx,dy,.1,.08,.08,up,STK)                          // the stalk
   B(dx,dy,.1+up,.26,.25,.17,(q>>>13)%3===2?OLD:CAP)   //   and the cap on top of it
   if(k<3)B(dx+.05,dy-.04,.1+up+.15,.1,.1,.04,SPT)     // white flecks on the young ones
  }
  for(let k=0;k<2;k++){                                // buttons just breaking the moss
   const q=H(o,0xc31+k),a=k*2.4+1.2
   B(Math.cos(a)*r*.7,Math.sin(a)*r*.7,.1,.15,.15,.12,STK)
  }
  B(Math.cos(3.9)*r,Math.sin(3.9)*r,.1,.28,.26,.1,OLD) // one knocked over on its side
  B(-w*.24,l*.26,.1,w*.3,l*.2,.07,LIT)                 // litter drifted over the arc
  B(w*.28,-l*.22,.1,w*.26,l*.18,.06,LIT)
  return true
 }

 return false
}
