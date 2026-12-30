// Planting and farmland - rank 2 in the renovation order (city/catalogue.js, category "nature").
//
// The models this file is responsible for:
// shrub cactus tumbleweed fernClump bramble
//
// All five are DRAWN HERE. The rest of what used to be on this list has moved to a file of its own,
// one per agent, so several of these can be worked at once:
//   hay, cotton, cow                          -> city/models-farm.js
//   tulipbed, vergeBloom, gardenBed, hedgewreck -> city/models-garden.js
//   bale                                      -> city/models-farm.js (city/verge.js still places it)
// fernClump and bramble were added by the second renovation: the forest-floor planting that
// city/earth.js puts under the redwoods and the maples. Ask models-garden.js about a flower bed.
//
// HAY, COTTON, COW AND BALE ARE NOT HERE ANY MORE: they are the farm half of this category and they
// are drawn in city/models-farm.js, cut out of here and out of city/verge.js. Do not write a branch
// for one of them in this file - the chain asks each model function in turn and the first to say yes
// wins, so the second copy would silently never draw (tools/modelsplit.mjs, tools/typenames.mjs).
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
import {mix} from './region.js'

// WHY mix() AND NOT A HASH WRITTEN HERE. Everything below varies by WHERE the plant stands. The
// chunk mesh is built once and kept, so a Math.random() drawn at build time freezes into one
// arrangement anyway - and a different one on every reload, which makes a before/after dishonest
// (AUDIT.md, "Looking at a change"). And the hash has to be mix(): world coordinates here are
// multiples of a metre grid, so two of them multiplied by large constants share factors, the low
// bits cancel, and `% 4` reads exactly those bits. That cost a session once - chimney smoke on 0 of
// 76 cabins, because cabins sit on a grid. mix() ends with two xor-shifts, which carry the high bits
// back down. x and y go in at quarter-metre resolution so two plants a foot apart differ.
const seedAt=o=>mix(7,Math.round((o.x||0)*4),Math.round((o.y||0)*4))
// one hash, many independent decisions: each reads a different slice of its bits
const wob=(n,k,amp)=>(((n>>>k)%17)/8-1)*amp     // -amp..+amp in sixteenths, for nudging a part off true

// The palettes. Four sets of four greens for the shrubs, so a verge is not one green; six blooms so
// two bushes beside each other flower differently. Every set keeps the same NUMBER of colours,
// because the five-to-ten rule is counted on the model that gets built, not on the list.
const SOIL='#584433',TWIG='#7b6246'
const SHRUB_GREENS=[
 ['#2f6b33','#3f8a3c','#56a844','#7cc252'],
 ['#356b2c','#4c8c34','#69a83e','#93c552'],
 ['#2b6141','#3c824e','#58a05b','#86bd68'],
 ['#44702c','#5c9134','#7aad3e','#a6c858']]
const SHRUB_BLOOM=['#f2d44a','#e86a8f','#c8d9f2','#f5f0d8','#e8894a','#b47ae0']
// WHAT A BUSH IS MADE OF, FOR WHOEVER TAKES ONE APART. Driving through a bush throws its own leaves
// and twigs everywhere (city/destruction.js leafBurst, drawn by city/happenings.js), and the one
// thing that would make that read as a dust plume rather than as a bush is the debris being a colour
// the bush is not. So the burst does not carry a palette of its own: it asks here, with the bush's
// own position, and gets back exactly the four greens, the bloom, the twig brown and the soil that
// the shrub above is drawn in - which is why the hash is the same seedAt() the model uses.
// It is a function rather than four exported arrays because the caller must not have to know how a
// bush picks its set; change the hash here and the leaves follow it.
export const shrubPalette=(x,y)=>{
 const n=seedAt({x,y})
 return {greens:SHRUB_GREENS[n%4],bloom:SHRUB_BLOOM[(n>>>3)%6],twig:TWIG,soil:SOIL,n}
}
export function plantingModel(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m)

 // SHRUB. The catalogue counts 1,040 in the world and nothing in this file is placed more often.
 // They are what fills the ground between the bigger things, so a verge of identical bushes is the
 // single loudest "this world was generated" there is.
 //
 // WHY THIS WAS REDRAWN: "the bushes look like stacks of money from far away" (Robert, on the road
 // dividers). He was describing the model exactly. It was four WIDE FLAT layers - each one about
 // half as tall as it was across - piled up in a neat gradient of greens, light at the top. Four
 // flat slabs of slightly different green in a pile is a bundle of banknotes, and no amount of
 // horizontal jitter fixes it, because the thing the eye reads is the FLATNESS and the GRADIENT,
 // not where the layers sit.
 //
 // So three rules now hold this shape, and tools/notmoney.mjs measures all three on the model that
 // actually gets BUILT:
 //  1. NO CLUMP IS A SLAB. Every clump is at least as tall as it is wide (0.72 x its own footprint
 //     is the bar), so the silhouette is made of lumps rather than of layers.
 //  2. THE BUSH FILLS ITS BOX UPWARDS, not outwards: it draws to the top of h and reaches no more
 //     than half of w to either side, where it used to draw 1.4 box-widths across and one box-height
 //     tall. That ratio is what "a bush, not a pancake" means at the 25 m a divider is seen from.
 //  3. THE GREENS DO NOT RUN IN A GRADIENT UP THE BUSH. A light clump sits low, a dark one sits in
 //     the middle, another dark sprig sits near the crown. Reading the clumps bottom to top the
 //     shade goes down three separate times, which is what stops the pile reading as a stack of
 //     anything. Keep that when you move a colour: the check counts the descents.
 //
 // Everything is still keyed on where the plant stands (seedAt), still boxes only, and still the
 // same nine colours - the four greens, the twig brown, the soil, the dry patch, the bloom and the
 // berry - because the leaf burst is drawn out of exactly this palette (shrubPalette, above).
 if(t==='shrub'){
  const n=seedAt(o),g=SHRUB_GREENS[n%4],bloom=SHRUB_BLOOM[(n>>>3)%6]
  // the jitter is smaller than it was ON PURPOSE: the clumps are offset by design now, and the
  // budget for how far anything may stick out sideways is spent on those offsets rather than on a
  // wobble. Nothing below reaches past w*.5 from the middle, which is what keeps a bed of this size
  // inside the 1.1 m kerbed strip a divided road gives it (city/roads.js MEDIAN).
  const jx=wob(n,6,.06)*w,jy=wob(n,10,.06)*l,lean=wob(n,14,.06)*w
  // FLATTENED, once something has driven over it. Robert: "when i hit a bush that bush should turn
  // into a squshied pile of sticks/leaves, right now the bush just stays."
  //
  // The leaf burst that fires on impact is thrown by happenings.js and lives 2.4 seconds; what was
  // missing is that the bush it came off was untouched a moment later, so ploughing a whole divider
  // left it exactly as it was found. This is the other half: the same greens, the same bloom and
  // the same twig brown as the standing bush, laid out WIDE AND LOW instead of tall - a fifth of
  // the height, spread past where it stood, with the twigs lying ACROSS the pile rather than
  // standing up through it. Twenty boxes against the standing bush's twenty-six, so a crushed
  // divider is not a more expensive divider - tools/bushburst.mjs asserts that relationship, and it
  // is the reason the second renovation gave this state six new parts and the standing bush eleven,
  // of which the two that could never be seen have since been taken out again (see below).
  //
  // A chunk mesh cannot animate - but it IS rebuilt when an item's state changes, and third.js
  // ver() has counted `gone` and `wreck` since long before this; that is how a smashed fence works.
  // The squash flag joins them, so a crushed bush is re-drawn flat ONCE and then costs nothing,
  // rather than being drawn every frame the way the flying leaves are.
  if(o.squash){
   const flat=Math.max(.16,h*.19)
   B(0,0,-.1,w*.56,l*.56,.2,SOIL)                                  // the mound, scuffed wider
   B(jx*.3,jy*.3,0,w*.78,l*.72,flat*.5,g[0])                       // the crushed heart, spread out
   B(-w*.3+jx,-l*.22+jy,0,w*.56,l*.5,flat*.8,g[1])                 // the clumps, pressed outward
   B(w*.32-jx,l*.26+jy,0,w*.52,l*.48,flat*.7,g[2])
   B(-w*.26+lean,l*.3-jy,0,w*.5,l*.46,flat*.62,g[0])
   B(w*.28+lean,-l*.3+jy,0,w*.48,l*.44,flat*.74,g[3])
   B(jx,jy,flat*.7,w*.42,l*.4,flat*.5,g[1])                        // what is left of the crown
   // the sticks, lying across the pile now rather than standing up through it
   B(-w*.1+jx,l*.16,flat*.5,w*.9,.09,.09,TWIG)
   B(w*.2,-l*.1+jy,flat*.34,.1,l*.86,.1,TWIG)
   B(-w*.24+lean,-l*.2,flat*.66,w*.5,.08,.08,TWIG)
   B(w*.1-jx,-l*.28+jy,flat*.3,w*.2,l*.18,flat*.4,'#b3923f')       // the dry patch, torn open
   B(-w*.3-jx,-l*.3,0,w*.26,l*.24,flat*.3,'#b3923f')               // the straw of it, shredded out one corner
   for(let k=0;k<2;k++)                                            // a couple of blooms shaken loose
    B(((n>>>(16+k*2))%7-3)*w*.14,((n>>>(22+k))%5-2)*l*.14,flat*.8,.14,.14,.1,bloom)
   B(-w*.34,l*.3,flat*.4,.12,.12,.09,'#c8402f')                    // the berry, knocked off to one side
   B(w*.36,-l*.26,flat*.3,.11,.11,.08,'#c8402f')                   //   and the one that rolled the other way
   // THE SIX PARTS ADDED IN THE SECOND RENOVATION, and why a flattened bush is allowed any of them:
   // a crushed divider is a thing you are LOOKING AT, head on, a metre away, for as long as it takes
   // to reverse off it - which is closer than a standing bush is ever seen. The budget rule still
   // holds the other way round, though: this state must never cost MORE than the standing one
   // (tools/bushburst.mjs asserts it), which is why it gets six and the standing bush got eleven.
   B(jx*.2,-l*.1,0,w*.9,l*.2,.12,SOIL)                             // the rut a tyre gouged through it
   B(-w*.08,-l*.36+jy,0,w*.44,l*.4,flat*.55,g[2])                  // a clump pushed out ahead of the wheel
   B(w*.06,l*.38-jy,0,w*.42,l*.38,flat*.5,g[3])                    //   and one out the back of it
   B(w*.2-jx,-l*.22,flat*.5,.1,.1,flat*1.3,TWIG)                   // the one stub left standing, snapped off short
   return true
  }
  B(0,0,-.1,w*.5,l*.5,.2,SOIL)                                     // the earth mound it grows out of
  // the dark heart of the bush: a tall narrow mass the clumps grow out of, which is what gives the
  // silhouette its height. Dark, because almost none of it is ever lit - it is inside the foliage.
  B(jx*.4,jy*.4,.02,w*.34,l*.32,h*.78,g[0])                        // the woody heart
  // the MID green goes on the biggest clump, not the darkest: seen from a car the main clump is
  // most of the silhouette, and a dark one reads as a hole in the verge rather than as a bush
  B(-w*.17+jx,-l*.13+jy,h*.02,w*.52,l*.5,h*.44,g[1])               // the main clump, low and to one side
  B(w*.18-jx,l*.16+jy,h*.1,w*.48,l*.46,h*.42,g[2])                 // a LIGHT clump low down, out the other way
  B(-w*.16+lean,l*.19-jy,h*.34,w*.46,l*.44,h*.46,g[0])             // a dark one in the middle, in the shade
  B(w*.16+lean,-l*.17+jy,h*.42,w*.44,l*.42,h*.44,g[3])             // the brightest one mid-height, catching the sun
  B(-w*.1+lean*2,-l*.06,h*.62,w*.42,l*.4,h*.4,g[1])                // the upper clump
  B(w*.17-jx,l*.12,h*.68,w*.3,l*.28,h*.3,g[0])                     // a dark sprig up by the crown
  B(jx+lean,jy,h*.84,w*.34,l*.32,h*.2,g[3])                        // the crown
  B(w*.26,-l*.24,h*.06,w*.24,l*.22,h*.3,g[2])                      // a low side shoot
  B(-w*.22+jx,l*.2,h*.06,.08,.08,h*.86,TWIG)                       // a bare twig up through the leaves
  B(-w*.08+jx,l*.2,h*.74,.3,.07,.07,TWIG)                          //   and the fork off it
  B(w*.18-jx,-l*.24+jy,h*.3,w*.22,l*.2,h*.14,'#b3923f')            // the patch that has gone dry
  // THE FLOWERS SIT ON THE OUTSIDE OF THE BUSH, and that is now arithmetic rather than a hope. The
  // comment under this loop used to say they sit ON the clumps and the loop dropped them at a hashed
  // offset within a third of w of the middle, which is INSIDE the clumps: tools/buried.mjs found two
  // of the three sealed in the foliage at the worst position, drawn and paid for on every one of the
  // 6,990 shrubs the world places. The hash still picks which way each flower faces - what it may not
  // pick is how far out, so they ride a FIXED circle at the clumps' own flank (the same rule every
  // other model in this renovation keeps: a hash turns a part round a circle, it never widens it).
  for(let k=0;k<3;k++){
   const a=k*2.094+((n>>>(16+k*2))%7)*.19
   B(Math.cos(a)*w*.45,Math.sin(a)*l*.45,h*(.62+k*.17),.15,.15,.12,bloom)
  }
  B(w*.3,l*.26,h*.5,.12,.12,.1,'#c8402f')                          // one berry on the side
  // THE NINE PARTS LEFT OF THE ELEVEN ADDED IN THE SECOND RENOVATION. "More detailed" here is NAMEABLE
  // parts in the nine colours the bush already had - the palette is spent (the leaf burst is drawn
  // out of seven of them, shrubPalette above, and nine of ten is the ceiling), so detail had to come
  // from parts rather than from colour.
  //
  // WHY ELEVEN AND NOT THIRTY (and why nine now). Rule 2 of RENOVATION.md measured, not guessed:
  // a 7x7 chunk window - what is streamed at once - holds a MEAN of 52 shrubs and a WORST of 156 (measured on seed 413
  // over a 41x41 grid of windows). Eleven boxes is 12 triangles each, so the worst window gains
  // about 21k triangles against the ~580k a scene draws (PERFORMANCE.md) - near 3.5%, which is
  // visible to the instrument and invisible to the frame rate, and the chunk mesh is merged so the
  // draw-call count does not move at all. Thirty would have been 9%, on the model that is drawn more
  // often than anything else in this file, for parts nobody would see past the first metre.
  //
  // So every one of these reads at the 25 m a road divider is seen from, or sits where a garden bed
  // is walked up to: the roots that flare out of the mound, the tuft of leaves out on the flank, the
  // litter the bush has dropped, a second berry and a seed head going over.
  // Nothing reaches past w*.52 from the middle - the whole point of the first renovation was that
  // the bush grows UP out of its box rather than out sideways, and tools/notmoney.mjs counts it as a
  // ratio of height to spread, which is what leaves the flowers room to sit on the clumps' flank.
  B(-w*.26+jx,-l*.08,-.02,w*.26,.1,.16,TWIG)                       // a root flaring out of the mound
  B(w*.24,l*.16,-.02,.09,l*.3,.14,TWIG)                            //   and another the other side
  B(-w*.02+jx,-l*.22+jy,h*.5,w*.4,l*.34,h*.4,g[2])                 // the clump round the back
  B(w*.3-jx,-l*.04,h*.2,w*.3,l*.3,h*.34,g[1])                      // the shoulder clump, low on the flank
  B(-w*.3+lean,-l*.22,h*.26,w*.2,l*.2,h*.22,g[3])                  // a tuft of leaves out on the flank
  // TWO PARTS OF THE ELEVEN ARE GONE, and they were the two that could never be seen. A branch at
  // -w*.22 ran from -w*.33 to -w*.11, which is the whole length of it inside the main clump, and the
  // "green sucker shooting up through it" was shooting up through the middle of the foliage - 10 cm
  // square and two thirds of the bush tall, sealed in from every angle. tools/buried.mjs reports both;
  // on 6,990 shrubs that is about 14,000 boxes a sweep bought and never looked at. The tuft the branch
  // carried stays, and reads as leaves on the flank, which is all the branch ever showed anybody.
  B(-w*.26+jx,-l*.3,-.04,w*.2,l*.16,.06,'#b3923f')                 // the leaves it has dropped
  B(w*.26,l*.28+jy,-.04,w*.18,l*.14,.05,'#b3923f')                 //   trodden into the other side
  B(-w*.28,-l*.3,h*.42,.11,.11,.09,'#c8402f')                      // a second berry, round the back
  B(w*.42,-l*.26,h*.52,.13,.13,.14,bloom)                          // a flower head gone over to seed, on the flank
  return true
 }

 // CACTUS. A saguaro: the trunk in two segments with its ribs showing, one arm always and a second
 // two times in three, spine clusters down the front, a flower on the crown and a young barrel
 // cactus at its foot. Placed 2 m to 5 m tall, so everything scales off h.
 //
 // RENOVATED: 17 boxes (20 with the second arm) -> 35 (41). A saguaro is the tallest thing for a
 // hundred metres in a dune sea and the only vertical in frame, so unlike the shrub it is looked AT
 // rather than driven past - and there are a few hundred of them, not twelve thousand, so the box
 // budget is spent here rather than there. What the extra sixteen are, and why each one reads:
 //   - THE RIBS GO ALL THE WAY ROUND. It had two down its sides and one on the front, so from behind
 //     it was a plain green slab. There is a rib on the back now and two more up the upper segment,
 //     which is where the silhouette actually breaks against the sky.
 //   - THE NEST HOLE. A gila woodpecker's hole is THE thing that tells you a saguaro from a green
 //     post, and it is one dark box on the front of the upper trunk, proud of the face so the
 //     renderer actually shows it (the cow's spots taught this file that a flush box is no box).
 //   - THE ARMS GET SPINES AND A BUD, so an arm is not a smooth pipe; the barrel cactus at its foot
 //     gets ribs, a crown of spines and a bud of its own instead of being one rounded lump.
 //   - THE GROUND IT STANDS IN: two pebbles and the dead ribs of a saguaro that fell years ago,
 //     which is the one thing that says this is a place where these grow and die.
 // Nine colours, one more than it had: the bark brown of the dead wood and the near-black of the
 // nest hole are new, and everything else is the palette it already carried.
 if(t==='cactus'){
  const n=seedAt(o),bloom=['#f0547c','#f5c242','#f07a3c','#e86ad0'][(n>>>5)%4]
  const dk='#2f6b3f',md='#3d8a4c',lt='#57a85c',tip='#6fba63'
  const bark='#8a6b45',hole='#24331e',spine='#e8e0b8'
  const off=wob(n,2,.06)                                           // which way the trunk leans off true
  B(0,0,-.08,w*1.5,l*1.7,.16,'#a8906a')                            // the gravel it stands in
  B(-w*.55,-l*.45,-.02,w*.3,l*.26,.12,bark)                        // a pebble half buried in it
  B(w*.5,l*.52,-.02,w*.24,l*.22,.1,bark)                           //   and another the far side
  B(w*.58,-l*.5,0,.09,l*.8,.09,bark)                               // the dead ribs of one that fell years ago
  B(w*.44,-l*.72,0,w*.5,.08,.08,bark)                              //   lying across the first
  B(0,0,0,w*.78,l*.9,h*.07,dk)                                     // the base swelling where it meets the ground
  B(0,0,0,w*.66,l*.8,h*.5,dk)                                      // the lower trunk
  B(off,0,h*.48,w*.6,l*.72,h*.42,md)                               // the upper trunk, off true
  B(off,0,h*.88,w*.5,l*.6,h*.1,tip)                                // the blunt top
  for(const side of [-1,1])B(side*w*.3,0,h*.08,.07,l*.56,h*.76,lt)  // the ribs down its sides
  B(0,l*.36,h*.1,w*.44,.07,h*.6,lt)                                //   and the rib on the front
  B(0,-l*.36,h*.1,w*.4,.07,h*.56,lt)                               //   and the one up its back
  // THE TWO RIBS UP THE TOP SEGMENT STAND ON ITS FACE, not inside it. At w*.26 on a trunk whose own
  // half-width is w*.30 both of them were sealed in the green - tools/buried.mjs found them on every
  // one of the 672 saguaros the world places, which is the whole of "the silhouette breaks against
  // the sky" bought and never delivered. w*.30 is the same arithmetic the lower ribs already use:
  // the course's own half-width, so the rib stands clear of the face it grows on. This is the lesson
  // the nest hole below is commented for - a flush box is no box - applied to the ribs as well.
  for(const side of [-1,1])B(off+side*w*.3,0,h*.54,.06,l*.5,h*.3,lt)   // two more up the top segment
  B(-w*.2,-l*.36,h*.22,w*.14,l*.22,h*.18,bark)                     // a scar where a limb was torn off
  B(off+w*.1,l*.34,h*.6,w*.2,.1,h*.1,hole)                         // the woodpecker hole on the front
  const arm=(side,z,len)=>{                                        // elbow out, then straight up
   B(side*w*.52,0,z,w*.8,l*.52,.34,md)
   B(side*w*.86,0,z,w*.36,l*.5,len,md)
   B(side*w*.86,0,z+len,w*.3,l*.42,.18,tip)
   for(let k=0;k<2;k++)B(side*w*.86,l*.26,z+len*(.3+k*.42),.06,.06,.06,spine)   // spines up the arm
   B(side*w*.86,0,z+len+.18,w*.17,l*.17,.12,bloom)                 //   and a bud on its tip
  }
  arm(n&1?1:-1,h*.4,h*.34)
  if((n>>>7)%3)arm(n&1?-1:1,h*.56,h*.22)
  for(let k=0;k<6;k++)B(((n>>>(9+k))%3-1)*w*.26,l*.4,h*(.18+k*.13),.06,.06,.06,spine)  // spine clusters
  B(off,0,h*.98,w*.26,l*.26,.16,bloom)                             // the flower on its crown
  B(-w*.8,l*.5,0,w*.4,l*.42,.3,md)                                 // a young barrel cactus at its foot
  for(const side of [-1,1])B(-w*.8+side*w*.17,l*.5,.02,.06,l*.3,.26,lt)  //   with ribs of its own
  B(-w*.8,l*.5,.3,w*.22,l*.24,.07,spine)                           //   a crown of spines on top of it
  B(-w*.8,l*.5,.37,w*.13,l*.13,.1,bloom)                           //   and one bud coming out of that
  return true
 }

 // TUMBLEWEED. Three tangles inside each other rather than one lump, twigs standing out of it, a
 // snapped stem across the top, seed heads, and a scrap of paper it has picked up on the way.
 //
 // RENOVATED: 13 boxes -> 32, seven colours -> nine. A tumbleweed is a metre across and it crosses
 // the road in FRONT of you (city/happenings.js blows three of them over every desert chunk), so you
 // meet it at bonnet height with nothing between you and it - which is the one distance where a box
 // the size of a hand reads. What the nineteen new ones are:
 //   - A FOURTH TANGLE, sun-bleached almost white, outside the other three. A ball of dead twigs is
 //     not one shade of brown: the side that has been in the sun is the pale one, and that is the
 //     thing that stops it reading as a brown blob.
 //   - EIGHT TWIGS INSTEAD OF FOUR, and they now stand out of the TOP and the BOTTOM as well as the
 //     four sides, which is what makes a tangle a tangle rather than a cube with whiskers.
 //   - A LONG CANE ARCHING OVER IT in two steps, the single thing that says "this was a plant".
 //   - WHAT IT HAS PICKED UP: chaff, two more seed heads, one dry blade of grass, a burr, and the
 //     clod of root that snapped off when it let go - the reason it is rolling at all.
 if(t==='tumbleweed'){
  const n=seedAt(o),tw='#8a7a62',seed='#d8c26a',pale='#d8bd86'
  B(0,0,-.02,w*1.3,l*1.3,.06,'#c4ab82')                            // the dust it has scuffed up
  // THE SECOND SCUFF IS GONE. It was the same colour as the first, a centimetre shorter, and drawn
  // wholly inside it - one box that could not be told from the box it sat in from any angle, at any
  // distance (tools/buried.mjs). Where it last bounced now reads off the ragged outline of the one
  // patch, which is where it read from in the first place.
  // THE OUTER TANGLE IS FOUR LUMPS, NOT ONE BOX. It was one box the full width of the item, and from
  // any angle but straight down that is a CUBE with twigs stuck in it - the same fault the shrub was
  // renovated for, in brown. Four overlapping lumps at four corners, each a different height off the
  // hash, give the thing a ragged outline, which is the only thing that says "ball of dead twigs".
  // THE BLEACHED SIDE IS ONE OF THE FOUR LUMPS NOW, not a pale box behind them. Drawn at w*.4 inside
  // an outer tangle that reaches w*.65 it was sealed in from every angle (tools/buried.mjs), so the
  // one thing that was meant to stop this reading as a brown blob was never on screen at all. The
  // sun bleaches the OUTSIDE of a tangle, so the hash picks which of the four outer lumps it got:
  // that is one box fewer and a whole lump of pale where there used to be none.
  const sun=(n>>>20)%4
  for(let k=0;k<4;k++)
   B((k<2?1:-1)*w*.3+wob(n,2+k,.07)*w,(k%2?1:-1)*l*.3+wob(n,5+k,.07)*l,
     .05+((n>>>(2+k))%3)*.07,w*.56,l*.56,h*(.4+((n>>>(6+k))%4)*.13),k===sun?pale:'#b08a52')
  B(.12+wob(n,8,.1),.1,.22,w*.74,l*.74,h*.6,'#c9a466')             // the next layer in
  B(-.14,-.1+wob(n,11,.1),.3,w*.5,l*.5,h*.52,'#9c7642')            // the knot at the middle
  B(w*.1,-l*.28,h*.56,w*.34,l*.3,h*.3,pale)                        // a wisp of the bleached side over the shoulder
  for(let k=0;k<8;k++){                                            // twigs standing out of the tangle
   const side=k%4<2?1:-1,a=((n>>>(14+k))%3-1)*.2
   if(k<4)B(k%2?side*w*.56:a,k%2?a:side*l*.56,h*(.25+(k%3)*.16),k%2?.3:.08,k%2?.08:.3,.07,tw)
   // THE TOP AND BOTTOM TWIGS STAND OUT AS FAR AS THE SIDE ONES. At w*.42 and l*.44 they reached
   // w*.58, and the outer tangle reaches w*.65 - so four of the eight twigs were inside the ball
   // they were meant to be bristling out of, and tools/buried.mjs caught the one the hash left
   // wholly inside. w*.56 is the same circle the side twigs already use, so the silhouette is the
   // same width it was and all eight twigs now break it.
   else if(k<6)B(side*w*.56,a,h*(k===4?.78:.06),.24,.07,.07,tw)    //   out of the top, and under it
   else B(a,side*l*.56,h*(k===6?.68:.1),.07,.26,.07,tw)
  }
  // ACROSS THE TOP MEANS ACROSS IT. At w*.42 this was a slab the size of the knot, lying in the
  // middle of a tangle that is w*1.3 wide, and so inside it. A stem long enough to come out both
  // sides is what the part was called in the first place, and its ends stop at w*.7 - inside the
  // twigs' own w*.71, so nothing about the model's footprint moves.
  B(0,0,h*.72,w*1.4,.1,.09,tw)                                     // a snapped stem across the top
  // THE CANE CLIMBS THE OUTSIDE OF THE BALL. Its upright leg was at w*.38, inside the outer lump on
  // that corner, so the one part that says "this was a plant" was a stick inside a ball of sticks.
  // It stands on the tangle's face at w*.60 now and the bend reaches back over the top to meet it.
  B(-w*.6,wob(n,27,.1),h*.3,.1,.1,h*.46,tw)                        // one long cane arching over it
  B(-w*.34,wob(n,27,.1),h*.76,w*.56,.09,.09,tw)                    //   and the bend at the top of it
  // WHAT IT HAS PICKED UP IS CAUGHT ON THE OUTSIDE OF THE TANGLE. Every one of these was dropped at
  // a third of w from the middle, which is under the outer lumps: the paper, the grass, the burr and
  // two of the five seed heads were drawn inside the ball. They sit on the tangle's own faces now -
  // the same w*.56-to-w*.64 band the twigs stand out of - so a scrap of white paper caught in a
  // tumbleweed is a scrap of white paper you can see.
  B(w*.6,-l*.3,h*.2,.22,.2,.04,'#e8dfc8')                          // a scrap of paper caught in it
  B(w*.14,l*.62,h*.12,w*.2,l*.14,h*.1,'#7d8a5e')                   // a dry blade of grass wound through it
  B(-w*.16,-l*.34,-.01,w*.26,l*.22,.14,'#9c7642')                  // the clod of root that snapped off
  B(w*.64,l*.2,h*.5,.1,.1,.1,pale)                                 // a burr it collected on the way
  for(let k=0;k<5;k++){                                            // seed heads, round the top of the ball
   const s=k&1?1:-1,a=((n>>>(18+k))%5-2)*.16
   if(k%2)B(s*w*.64,a,h*(.72+(k%3)*.07),.1,.1,.12,seed)
   else B(a,s*l*.64,h*(.72+(k%3)*.07),.1,.1,.12,seed)
  }
  // THE CHAFF IS GONE, and it was named for its own fault: "chaff shaken down INTO the tangle" is
  // two 7 cm boxes in the middle of a ball of twigs, which is two boxes nothing can ever see
  // (tools/buried.mjs found both). The seed heads above carry the same colour where it reads.
  return true
 }

 // FERN CLUMP. New in this renovation, and new to the world: a knee-high fern on the floor of the
 // redwood and maple woods (city/earth.js plants it as understory, one in five of the trees in
 // Redwood Hollow, Amber Falls and Lupine Valley).
 //
 // WHY THIS AND NOT ANOTHER TREE. Ranking the zones by how many KINDS of thing they hold found those
 // three woods with almost nothing but pine and vergeBloom - the note in city/earth.js about that is
 // worth reading - and the fix there was to turn one tree in five into something off the forest
 // FLOOR. A dead trunk, a log pile and a bush were the three things that already had models; a fern
 // and a bramble are the two that were missing, and they are what is actually under a conifer.
 //
 // A fern is a FOUNTAIN, and the thing that makes one is that no two fronds leave the crown at the
 // same height or reach the same distance. The hash picks both per frond, so no two clumps in a wood
 // are the same plant - and because the hash is the position, the clump outside the cabin is the
 // same clump every time you drive past it.
 if(t==='fernClump'){
  const n=seedAt(o)
  const dk='#1f5230',md='#2f7a3c',lt='#4e9c45',fid='#9ec84f',dead='#9a6b3a'
  const litter='#6b5a3c',moss='#6f9a3a',cap='#e8dcc0',gr=[dk,md,lt]
  const jx=wob(n,6,.08)*w,jy=wob(n,10,.08)*l
  B(0,0,-.1,w*.5,l*.5,.2,SOIL)                                     // the mound it grows out of
  B(-w*.26+jx,l*.26,-.03,w*.24,l*.2,.06,litter)                    // the leaf litter it sits in
  B(w*.26,-l*.28+jy,-.03,w*.22,l*.18,.06,litter)                   //   drifted up the other side
  B(w*.14,l*.16,.05,w*.26,l*.24,.06,moss)                          // moss over one shoulder of the mound
  B(jx*.3,jy*.3,.04,w*.3,l*.28,h*.24,dead)                         // the fibrous crown last year's fronds left
  B(jx*.2,jy*.2,h*.18,w*.22,l*.22,h*.46,md)                        // the heart of this year's growth
  B(jx*.2,jy*.2,h*.6,w*.14,l*.14,h*.3,lt)                          // one frond still standing straight up
  B(jx*.2,jy*.2,h*.9,.17,.17,h*.1,fid)                             //   with its tip not yet unrolled
  for(let k=0;k<6;k++){                                            // the fronds: a stalk and a blade each
   const ax=k%2===0,side=k%4<2?1:-1
   const rise=h*(.28+((n>>>(8+k))%4)*.1)                           // no two leave the crown at one height
   const reach=(ax?w:l)*(.26+((n>>>(16+k))%3)*.05)                 //   or reach the same distance
   const c=gr[(k+(n>>>3))%3]
   const sx=ax?side*reach*.5:wob(n,20+k,.1)*w,sy=ax?wob(n,20+k,.1)*l:side*reach*.5
   B(sx,sy,rise,ax?reach:.07,ax?.07:reach,.07,dead)                // the stalk
   B(ax?side*reach:sx,ax?sy:side*reach,rise-.04,ax?w*.2:w*.3,ax?l*.3:l*.2,.1,c)  // the blade on the end
  }
  for(let k=0;k<2;k++){                                            // fiddleheads: new growth, still curled
   const fx=(k?1:-1)*w*.28,fy=(k?-1:1)*l*.24,ft=h*(.4+k*.12)
   B(fx,fy,.06,.08,.08,ft,fid)                                     // the stalk
   B(fx,fy,.06+ft,.17,.17,.14,fid)                                 //   and the crook on top of it
  }
  B(-w*.26,-l*.26,.02,w*.24,l*.16,.06,dead)                        // last year's frond, flat on the ground
  for(const side of [-1,1])B(side*w*.2,-l*.28,h*.08,w*.16,l*.14,.06,dead)  // the stubs it broke off at
  B(w*.3,l*.3,.04,.07,.07,.12,cap)                                 // a mushroom at the foot of it
  B(w*.3,l*.3,.16,.2,.2,.07,cap)                                   //   and its cap
  return true
 }

 // BRAMBLE. New in this renovation: the other thing that is actually under a conifer, and the one
 // that fruits. Three canes arching up out of one root and back down to the ground - that arch is
 // the whole silhouette of a bramble and nothing else in this file has it - with the leaf clusters
 // hanging off the top of each, blackberries under them in two states of ripeness, pale new shoots
 // coming up through the middle and the dead cane of last year still standing.
 //
 // The middle cane is always the tall one and the two beside it are picked by the hash, so a thicket
 // is not three identical hoops; which way each arches over is hashed too.
 if(t==='bramble'){
  const n=seedAt(o)
  const cane='#7a5a3f',dk='#2c5c2e',md='#447a35',lt='#6c9a3c',gr=[dk,md,lt]
  const ripe='#241630',unripe='#b43a4e',shoot='#a8c46a',hay='#a88a52'
  B(0,0,-.1,w*.46,l*.46,.2,SOIL)                                   // the root it all comes out of
  B(-w*.26,l*.24,-.02,w*.26,l*.2,.08,hay)                          // the dead grass it has smothered
  B(w*.26,-l*.24,-.02,w*.24,l*.18,.07,hay)                         //   and more of it the other side
  // THE TANGLE AT THE HEART OF IT, and it is not decoration: a bramble is impenetrable in the middle
  // and that is the whole character of one. It is also what every berry and every low leaf is
  // attached TO - hang a 13 cm berry off nothing and tools/connected.mjs finds the model in four
  // pieces, which is exactly what it found here before this box went in.
  B(0,0,.05,w*.3,l*.3,h*.6,dk)                                     // the dense tangle nothing gets through
  for(let k=0;k<3;k++){
   const sx=(k-1)*w*.2+wob(n,4+k*3,.05)*w,sy=(k-1)*l*.16
   const top=h*(k===1?.84:.5+((n>>>(9+k))%4)*.1)                   // the middle one is always the tall one
   // THE OUTER TWO CANES ARCH AWAY FROM THE ROOT, which is both what a bramble does and the only
   // way the berry under each bend can be seen. Left free, the hash sent an outer cane arching back
   // ACROSS the middle, which put its bend - and the berry hanging off it - inside the dense tangle
   // at the heart of the clump: tools/buried.mjs found that berry sealed in at the worst position.
   // The middle cane still arches whichever way, so a thicket is still not three identical hoops,
   // and the reach is unchanged because an outward arch is the one the footprint was already cut for.
   const dir=k===1?((n>>>14)&1?1:-1):(k<1?-1:1)
   B(sx,sy,.05,.11,.11,top,cane)                                   // the cane, straight up out of the root
   B(sx+dir*w*.17,sy,top,w*.34,.1,.1,cane)                         //   bending over at the top
   B(sx+dir*w*.34,sy,top*.5,.1,.1,top*.5,cane)                     //   and coming back down to the ground
   B(sx+dir*w*.2,sy,top-h*.1,w*.3,l*.26,h*.16,gr[k%3])             // the leaves hanging off the bend
   B(sx+dir*w*.34,sy,top*.42,w*.2,l*.2,h*.14,gr[(k+1)%3])          //   and lower down the falling cane
   B(sx+dir*w*.26,sy+l*.1,top-h*.16,.13,.13,.12,k===1?unripe:ripe) // a berry under the leaves
  }
  B(0,-l*.16,h*.5,w*.3,l*.28,h*.2,lt)                              // the leaves over the crown of the middle cane
  B(-w*.18,l*.2,h*.26,w*.28,l*.26,h*.16,dk)                        // the skirt of leaves low on one side
  B(w*.2,-l*.2,h*.18,w*.26,l*.24,h*.14,md)                         //   and on the other
  B(w*.06,l*.22,h*.4,.13,.13,.12,ripe)                             // a ripe blackberry in the middle of it
  B(-w*.1,-l*.2,h*.3,.12,.12,.11,ripe)                             //   and one nearly hidden under a leaf
  B(-w*.22,-l*.06,h*.22,.12,.12,.11,unripe)                        // one still red, a week off
  for(const side of [-1,1])B(side*w*.16,l*.04,h*.1,.08,.08,h*.34,shoot)  // this year's shoots, still pale
  B(w*.26,l*.14,.05,.1,.1,h*.4,hay)                                // last year's cane, dead and still standing
  return true
 }

 return false
}
