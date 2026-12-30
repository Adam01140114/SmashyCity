// Grassland and farmland - rank 2 in the renovation order (city/catalogue.js, category "nature").
//
// The ten models this file draws, all of them NEW, and all of them placed by city/outdoors.js
// foothills() - the farm row under the ridge and the open country between the pines above it:
//
//   thistleClump gorseBush heatherPatch meadowGrass   the rough grazing itself. Four plants that
//                                                     have to read APART at 40 m/s, so they are
//                                                     pitched at four heights (1.45, 1.7, 0.45, 1.1)
//                                                     and four colours - purple spikes, a yellow
//                                                     blaze, a pink mat and pale seed heads - rather
//                                                     than as four green mounds
//   antHill moleRun rabbitWarren                      what digs in a meadow: a pale dome, a dark
//                                                     LINE of spoil, and a bank with holes in it
//   fieldGate stile                                   how you get through a boundary, and over one
//   cutMeadow                                         grass cut and left in rows to dry, which is
//                                                     what a hay meadow looks like for the fortnight
//                                                     before the bales in city/models-farm.js exist
//
// WHY THESE TEN AND NOT THE OBVIOUS ONES. The farmland already has hay, bale, cotton, cow, tulipbed,
// vergeBloom, gardenBed, hedgewreck, trough, scarecrow and mudWallow, and the street category
// already owns drystone, fieldfence and fence. Everything here had to be a silhouette none of those
// already has: no second round bale, no second stock trough, no second dry stone wall, no second
// flower border. That is why there is no gorse-coloured mound the size of a shrub, no wall section,
// and no molehill the shape of the ant hill standing next to it.
//
// WHY THIS FILE EXISTS AT ALL. Every prop in the game used to be drawn by one 1,434-line function in
// models.js, so the renovation could only ever be worked by one agent at a time. The props live one
// category per file now and join the same dispatch chain; a model written in the file that PLACES it
// is outside tools/connected.mjs and outside tools/modelsplit.mjs's palette census, both of which
// read city/models-*.js BY FILENAME. In here it is measured.
//
// Read RENOVATION.md before you change a shape. The short version: "more detailed" means MORE BOXES,
// each one a part you can NAME, never a smoother curve. Five to ten colours. Nothing perfectly flat,
// straight or uniform - vary by a hash of the position, never Math.random(), because the chunk mesh
// is built once and kept, so appearance that depends on WHERE works and appearance that depends on
// WHEN does not.
//
// THE THREE FAULTS THAT WERE IN THE FIRST DRAFT OF THIS FILE, all of them found by building each
// model at thirty-six positions and asking the questions RENOVATION.md says to ask:
//
//  1. A BOX SEALED INSIDE A BIGGER BOX. Twenty-six of them. The gorse's flowers scattered through
//     its tiers, the gate's wheel ruts cut flush into the mud, the thistle's crowns, the heather's
//     lichen, the cut meadow's wheel track: every one drawn, every one invisible, and the box count
//     and the colour count right in all of them. Nothing here is placed "in" anything now - a part
//     straddles the face of the box it belongs to, or stands on its top, or lies in a gap the model
//     deliberately leaves.
//  2. A PART PINNED TO A FRACTION OF w RATHER THAN TO THE FACE IT SITS ON. Every tier of the gorse
//     is a different width and every one is nudged off centre by its own hash, so a flower hung at
//     w*.475 is on the face of the tier it was written for and buried in the one above. The tiers
//     record their own centres and widths now and the flowers are hung off those.
//  3. FIVE PARTS SHARING ONE SPOT. Five thistle stems each nudged by a hash landed two deep at some
//     positions, so one stem, its leaf, its calyx and its flower were inside the next stem's. The
//     stems and the gorse's leggy stems fan out on an ANGLE now, which cannot collide.
import {mix} from './region.js'

// THE HASH. World coordinates are multiples of a metre grid, so two of them multiplied by large
// constants share factors, the low bits cancel, and `% 4` reads exactly those bits - a hand-rolled
// hash ending in a multiply puts a whole meadow in one bucket. mix() ends in two xor-shifts, which
// carry the high bits back down. x and y go in at eighth-metre resolution so two tufts a hand apart
// differ.
//
// A HASH RUNS OUT OF BITS, and these models have more nameable parts than a 32-bit word has bits:
// JavaScript shifts modulo 32, so a sixth tussock asking for bit 34 silently gets bit 2 again and
// two tussocks move together for ever. So every part takes its OWN hash, re-mixed with its own index
// - H(o,k) - rather than shifting further along one.
//
// EVERY FIELD COMES OUT WITH >>>, never a bare >>: mix() ends in >>>0, so half of all positions come
// back above 2^31 and `n>>3` of those is negative, which indexes a palette as undefined and quietly
// draws nothing at all.
const H=(o,k)=>mix(Math.imul(k||1,2654435761)|0,Math.round((o.x||0)*8),Math.round((o.y||0)*8))
const wob=(n,k,amp)=>(((n>>>k)%17)/8-1)*amp     // -amp..+amp in sixteenths, for nudging a part off true

export function grasslandModel(m,o){
 const {type:t,w,l,h}=o,B=m.box.bind(m)

 // ------------------------------------------------------------------------------------------
 // THISTLE CLUMP. 1.45 m of spear thistle in rough grazing - head high on the 1.7 m player, which is
 // the character of the plant: you look AT a thistle head, you do not look down on one. No collision,
 // so you drive through it.
 //
 // Parts: the bare earth where stock have trodden round it rather than graze it, the basal rosette,
 // three spiny blades thrown out of it at different lengths and across different axes, five stems
 // fanned out at five angles and five heights, a leaf clasping each one halfway up, a spiny calyx on
 // every one, four purple flower heads with the sun on the crown of each, one head gone over to white
 // seed down, and two of last year's dead stems leaning out with the empty head still on.
 //
 // THE STEMS FAN, THEY DO NOT WANDER. Nudged off centre by a hash, two of five landed in the same
 // spot at some positions - one whole stem with its leaf, its calyx and its flower drawn inside the
 // next - so they are placed by ANGLE round the rosette, which cannot collide however the hash falls.
 if(t==='thistleClump'){
  const n=H(o,0x101)
  const EARTH='#6f6248',LEAF='#5c7a46',LEAFP='#86a05c',STEM='#6e8a4e',CALYX='#4e6b3c'
  const BLOOM='#8e5bc8',BLOOMP='#b98de4',DOWN='#f2eee2',DEAD='#8a6a44'
  B(wob(n,2,.08),wob(n,5,.08),-.03,w*.95,l*.95,.07,EARTH)          // the bare earth trodden round it
  B(0,0,.02,w*.8,l*.8,.1,LEAF)                                     // the basal rosette
  for(let k=0;k<3;k++){                                            // its blades, each thrown out further
   const q=H(o,0x111+k),a=k*2.09+wob(q,19,.3)
   const long=.46+((q>>>11)%3)*.08
   B(Math.cos(a)*w*.17,Math.sin(a)*l*.17,.06,w*(k%2?.22:long),l*(k%2?long:.22),.09,k%2?LEAFP:LEAF)
  }
  // ONE STEM IS THE KING STEM AND ITS HEIGHT IS FIXED. With all five rolled off the hash, a position
  // where every one of them rolls low draws a clump reaching 75% of its own declared height, and
  // tools/connected.mjs builds each model at sixteen positions looking for exactly that.
  for(let k=0;k<5;k++){
   const q=H(o,0x121+k)
   const a=k*1.21+wob(q,21,.25),rad=.18+((q>>>25)%3)*.07
   const sx=Math.cos(a)*w*rad,sy=Math.sin(a)*l*rad
   const hi=h*(k===0?.72:.46+((q>>>13)%5)*.055)
   B(sx,sy,.06,.07+((q>>>17)&1)*.02,.07,hi,STEM)                   // the stem
   B(sx,sy,.06+hi*.45,.13,.13,.1,LEAFP)                            //   a spiny leaf clasping it
   B(sx,sy,.06+hi,.17,.17,.11,CALYX)                               //   the spiny calyx on top of it
   if(k===3)B(sx,sy,.17+hi,.2,.2,.19,DOWN)                         //   one head gone over to seed down
   else{
    B(sx,sy,.17+hi,.21,.21,.17,BLOOM)                              //   the purple flower head
    B(sx,sy,.34+hi,.15,.15,.06,BLOOMP)                             //   with the sun on its crown
   }
  }
  for(let k=0;k<2;k++){                                            // last year's dead stems, leaning out
   const q=H(o,0x131+k),dy=wob(q,5,.3)*l,dh=h*(.4+((q>>>11)%3)*.06)
   B((k?.4:-.42)*w,dy,.08,.06,.06,dh,DEAD)
   B((k?.46:-.48)*w,dy,.08+dh,.14,.1,.07,DEAD)                     //   with the empty head still on
  }
  return true
 }

 // ------------------------------------------------------------------------------------------
 // GORSE BUSH. 1.7 m, and the only plant in this file you cannot drive through - it is a 'leaves'
 // item, so it comes apart the way a shrub does. Gorse is the one thing on rough ground that is a
 // BLAZE of yellow on near-black green, which is how it reads at speed and why it is not a shrub
 // with the colour changed.
 //
 // Parts: the litter of dead spines round the foot, three leggy woody stems holding the bush clear of
 // the ground the way an old gorse really stands, the grey woody core up the middle, four tiers of
 // spine - two greens and a light crown - each nudged off square, a lobe thrown out on each side,
 // four flower clusters straddling the tiers' own side faces, three more sitting on their tops, and
 // the dead grey branch that sticks out of every old bush.
 //
 // THE FLOWERS ARE HUNG OFF THE TIER THEY BELONG TO, not off a fraction of w. Every tier is a
 // different width and every one is nudged by its own hash, so a flower at w*.475 was on the face of
 // the tier it was written for and SEALED INSIDE the one above it at the same positions - nine
 // colours in the source, six on the screen. Each tier records its own centre and width, and a
 // flower straddles that face or stands on that top.
 if(t==='gorseBush'){
  const n=H(o,0x201)
  const LITTER='#6b5a3f',WOOD='#8a8276',DARK='#2f5a33',MID='#3f7a3c',LIGHT='#58984a'
  const FLOW='#ffd21e',FLOW2='#f5a315',DEADW='#9a9287'
  B(wob(n,2,.1),wob(n,6,.1),-.04,w*1.05,l*1.05,.08,LITTER)         // dead spine litter round the foot
  for(let k=0;k<3;k++){                                            // the leggy stems it stands on
   const q=H(o,0x211+k),a=k*2.09+wob(q,19,.3)
   B(Math.cos(a)*w*.22,Math.sin(a)*l*.22,.02,.12,.11,.34,WOOD)
  }
  B(0,0,.02,.3,.28,h*.46,WOOD)                                     // the old woody core up the middle
  const tier=[]
  ;[[.3,.95,.92,.45,DARK],[.72,.88,.86,.42,MID],[1.1,.68,.64,.36,LIGHT],[1.42,.42,.4,.26,MID]]
   .forEach(([z,fw,fl,th,col],k)=>{
    const q=H(o,0x221+k),cx=wob(q,4,.07)*w,cy=wob(q,9,.07)*l
    tier.push({cx,cy,bw:w*fw,bl:l*fl,z,th})
    B(cx,cy,z,w*fw,l*fl,th,col)                                    // the tiers of spine
   })
  // THE LOBES GO OUT ALONG Y AND THE FLOWERS COME OFF THE X FACES, so the two can never be the same
  // piece of air. Written with both on x, four of the seven flower clusters were inside a lobe.
  for(const s of [-1,1]){
   const q=H(o,s>0?0x231:0x232)
   B(wob(q,5,.14)*w,s*l*.46,.36,w*.52,l*.3,.44,s>0?MID:DARK)       // a lobe thrown out on each side
  }
  for(let k=0;k<4;k++){                                            // flowers on the tiers' side faces
   const q=H(o,0x241+k),T=tier[k%3],s=(k&1)?1:-1
   B(T.cx+s*T.bw*.5,T.cy+wob(q,3,.26)*T.bl,T.z+T.th*(.25+((q>>>7)%3)*.22),.22,.22,.18,
     ((q>>>13)&1)?FLOW:FLOW2)
  }
  // AND A TOP FACE IS ONLY CLEAR WHERE NOTHING STANDS OVER IT. The tiers OVERLAP in z - tier one
  // starts three centimetres below tier zero's top, which is what makes the bush read as one mass
  // rather than a stack of trays - so a flower laid on tier zero's top is inside tier one. These sit
  // on the crown, which has nothing above it, and out on the two lobes past tier one's own reach.
  {
   const q=H(o,0x251),C=tier[3]
   B(C.cx+wob(q,4,.24)*C.bw,C.cy+wob(q,9,.24)*C.bl,C.z+C.th,.24,.24,.14,FLOW)   // on the crown
  }
  for(const s of [-1,1]){
   const q=H(o,s>0?0x252:0x253)
   B(wob(q,5,.2)*w,s*l*.55,.8,.24,.24,.14,s>0?FLOW2:FLOW)          //   and out on each lobe's shoulder
  }
  const T=tier[1]
  B(T.cx+.2,T.cy+T.bl*.5+.18,T.z+.2,.1,.5,.08,DEADW)               // the dead branch out of the side
  return true
 }

 // ------------------------------------------------------------------------------------------
 // HEATHER PATCH. Ankle high and 2.6 m across - the one plant here read as COLOUR ON THE GROUND
 // rather than as a shape standing up out of it, which is what keeps it apart from the thistle, the
 // gorse and the grass at any distance at all. No collision: you drive over heather.
 //
 // Parts: the peat mat it grows out of, three woody cushions in their own lanes with a flowering top
 // and a lighter crest on each, a patch that has died back brown, a lichen-topped stone sitting in
 // front of it, two bare woody stems out at the edges where the sheep have been at it, and a tuft of
 // pale grass coming up through the middle of it.
 //
 // THE CUSHIONS KEEP TO LANES AND EVERYTHING ELSE KEEPS OUT OF THEM. Nudged freely, a cushion at some
 // positions covered the stone, and the lichen on the stone's top was inside the cushion's flowers -
 // which is a colour in the source and not on the screen. The lanes are fixed in x and only the depth
 // varies; the stone, the dead patch, the stems and the grass stand beyond the cushions' own reach.
 if(t==='heatherPatch'){
  const n=H(o,0x301)
  const PEAT='#4a3b2c',STEM='#5e4a39',HDARK='#8e4a7a',HEATH='#c06aa6',HPALE='#e6a3cf'
  const DEAD='#9a6a46',STONE='#a8a79c',LICH='#b8c4a2',GRASS='#9fae62'
  B(wob(n,2,.08),wob(n,6,.08),-.03,w*.98,l*.98,.08,PEAT)           // the peat mat
  for(let k=0;k<3;k++){
   const q=H(o,0x311+k)
   const cx=(k-1)*w*.3,cy=wob(q,8,.12)*l,cw=w*(.24+k*.02),cl=l*.34
   const hi=k===0?.24:.14+((q>>>18)%4)*.03                         // one cushion is the tall one
   B(cx,cy,.03,cw,cl,.12,STEM)                                     // the woody cushion
   B(cx,cy,.14,cw*.95,cl*.95,hi,k%2?HDARK:HEATH)                   //   its flowering top
   B(cx,cy,.14+hi,cw*.6,cl*.6,.05,HPALE)                           //   and the lighter crest on it
  }
  B(wob(n,11,.3)*w,l*.42,.04,w*.3,l*.14,.14,DEAD)                  // the patch that has died back
  // THE STONE IS ON THE -y SIDE, which is the side the camera sees. Behind the cushions it was a
  // colour in the source and not one on the screen - the same fault as a box inside a box by a
  // different road, and the only way to find either is to look at the thing.
  B(wob(n,15,.2)*w,-l*.44,.02,.42,.36,.2,STONE)                    // the stone sitting in front of it
  B(wob(n,15,.2)*w,-l*.44,.22,.3,.26,.04,LICH)                     //   with lichen over its top
  for(let k=0;k<2;k++)                                             // bare stems where the sheep have been
   B((k?-.46:.46)*w,wob(H(o,0x321+k),4,.26)*l,.05,.06,.06,.2,STEM)
  B(wob(n,19,.2)*w,-l*.3,.05,.22,.2,.34,GRASS)                     // a tuft of pale grass through it
  return true
 }

 // ------------------------------------------------------------------------------------------
 // MEADOW GRASS. Long uncut grass, 1.1 m - thigh high on the player, which is what "uncut" means and
 // is the whole difference between this and the sward the ground texture already paints.
 //
 // Parts: the sward it stands in, four tussocks in the four quarters each of two tiers so the clump
 // has a shoulder rather than a flat top, two seed heads standing clear above every tussock, three
 // buttercups on their tops, the flattened lay where a deer has slept, a broad rust-coloured dock
 // leaf out at the edge, and two stems bent over past the end of it.
 //
 // THE SEED HEADS STAND ON THE TOP OF THE BLADES. The pale heads are the whole of what long grass is
 // at a distance, and set at the tussock's mid height they are inside it and never drawn. Same for
 // the dock and the bent stems: they are placed where they reach PAST what a tussock can cover, not
 // somewhere in the middle of the clump where the hash decides whether they exist.
 if(t==='meadowGrass'){
  const n=H(o,0x401)
  const SWARD='#6f8f3e',TDARK='#5c7d34',TUSS='#7fa247',TPALE='#9ebd5e'
  const SEED='#d9d49a',LAY='#b9bb78',DOCK='#9c5b3a',BLOOM='#ffd94a'
  B(wob(n,2,.06),wob(n,6,.06),-.02,w*.98,l*.98,.1,SWARD)           // the sward round the clump
  for(let k=0;k<4;k++){
   const q=H(o,0x411+k)
   const tx=((k&1)?1:-1)*w*.24+wob(q,3,.06)*w,ty=((k>>1)?1:-1)*l*.24+wob(q,8,.06)*l
   const tw=w*.28,tl=l*.28
   const hl=k===0?.44:.24+((q>>>18)%4)*.04,hu=k===0?.36:.18+((q>>>22)%4)*.035
   B(tx,ty,.04,tw,tl,hl,k%2?TDARK:TUSS)                            // the tussock
   B(tx,ty,.04+hl,tw*.7,tl*.7,hu,k%2?TUSS:TPALE)                   //   and its upper tier
   for(const s of [-1,1])                                          // seed heads clear above the blades
    B(tx+s*tw*.18,ty-s*tl*.14,.04+hl+hu,.07,.07,.18,SEED)
   if(k<3)B(tx+wob(q,25,.16)*tw,ty+wob(q,27,.16)*tl,.04+hl+hu,.1,.1,.07,BLOOM)   // a buttercup on top
  }
  B(wob(n,10,.1)*w,0,.08,w*.36,l*.3,.07,LAY)                       // the lay where a deer has slept
  B(w*.46,wob(n,14,.2)*l,.06,.4,.34,.1,DOCK)                       // a dock leaf out at the edge
  for(let k=0;k<2;k++)                                             // two stems bent over past the end
   B(wob(H(o,0x421+k),3,.3)*w,(k?-.45:.45)*l,.1,.5,.07,.05,TPALE)
  return true
 }

 // ------------------------------------------------------------------------------------------
 // ANT HILL. Knee high, and the thing a PERMANENT meadow has that a ploughed field never does: a
 // yellow-meadow-ant hill takes years to build, so it only stands where nothing has been turned over.
 // Seen from a standing player and from a car window, so the detail is on the top and the sunny face.
 //
 // Parts: the ring of fine spoil kicked round the foot, four courses of the dome each narrower and
 // each nudged off centre, the bare sunny face straddling the south side, grass growing over the
 // crown and over the shaded shoulder, a thatch of pine needles the ants have carried up, two stones
 // wedged in the base, and the trail running off into the grass.
 if(t==='antHill'){
  const n=H(o,0x501)
  const SPOIL='#9a8460',SOIL1='#b2946a',SOIL2='#8e7450',BARE='#c9ab7a'
  const GRASS='#6f8f3e',GRASS2='#8aa84e',NEEDLE='#7a5a3a',STONE='#9b958b',TRAIL='#6a5a44'
  B(wob(n,2,.08),wob(n,6,.08),-.03,w*1.1,l*1.1,.07,SPOIL)          // the spoil kicked round the foot
  ;[[.02,.9,.2],[.2,.72,.18],[.36,.54,.17],[.51,.34,.14]].forEach(([z,fw,th],k)=>{
   const q=H(o,0x511+k)
   B(wob(q,4,.05)*w,wob(q,9,.05)*l,z,w*fw,l*fw,th,k%2?SOIL2:SOIL1) // the courses of the dome
  })
  B(w*.45,0,.06,.16,l*.5,.3,BARE)                                  // the bare sunny face, on course one
  B(-w*.22,l*.12,.53,w*.3,l*.3,.12,GRASS)                          // grass over the crown
  B(-w*.4,-l*.3,.2,w*.3,l*.28,.14,GRASS2)                          //   and over the shaded shoulder
  B(wob(n,13,.1)*w,wob(n,17,.1)*l,.65,w*.28,l*.26,.05,NEEDLE)      // the needle thatch on top
  for(let k=0;k<2;k++)                                             // stones wedged in the base
   B((k?w*.34:-w*.38),(k?-l*.36:l*.34),0,.2,.18,.12,STONE)
  B(w*.6,l*.4,-.01,.5,.12,.04,TRAIL)                               // the trail running off into the grass
  return true
 }

 // ------------------------------------------------------------------------------------------
 // MOLE RUN. A line of fresh molehills along a raised run, 3.4 m of it and never more than 40 cm
 // high. Deliberately the opposite read to the ant hill it shares a field with - dark crumb instead
 // of pale soil, a LINE instead of a dome - because two brown mounds in one meadow is one brown mound
 // drawn twice.
 //
 // Parts: three segments of the raised turf ridge the mole has pushed up under the grass, five hills
 // along it each of a coarse base and a finer cap, the freshest one with new crumb still standing
 // proud on its crown, a patch where the turf has been shoved aside and the bare soil shows, one hill
 // flattened by a hoof, and a worm cast on the ridge beside it.
 //
 // THE CAST SITS ON THE RIDGE, AT THE RIDGE'S OWN HEIGHT. Placed at a constant it was first 51 cm
 // from anything (tools/connected.mjs: the run came out as two objects at two of thirty-six
 // positions) and then inside the ridge, because each segment's height comes off its own hash. It
 // reads that hash back rather than assuming a number.
 if(t==='moleRun'){
  const n=H(o,0x601)
  const TURF='#6d8c3d',TURFD='#56742f',CRUMB='#55402e',CRUMBP='#6e553c',CRUMBD='#3e3024'
  const BARE='#8a6a4a',CAST='#4a3a2a'
  const segH=k=>.1+((H(o,0x611+k)>>>12)%3)*.02
  for(let k=0;k<3;k++){                                            // the raised run under the grass
   const q=H(o,0x611+k)
   B((k-1)*w*.33+wob(q,3,.06)*w,wob(q,8,.14)*l,-.02,w*.36,l*.5,segH(k),k%2?TURFD:TURF)
  }
  for(let k=0;k<5;k++){                                            // the hills along it
   const q=H(o,0x621+k)
   const hx=(k-2)*w*.2+wob(q,3,.05)*w,hy=wob(q,8,.2)*l
   B(hx,hy,.05,.52,.46,.14,CRUMB)                                  //   the coarse base of each
   B(hx,hy,.19,.36,.32,.11,CRUMBP)                                 //   and its finer cap
   if(k===2)B(hx,hy,.3,.24,.22,.09,CRUMBD)                         //   the freshest, still being pushed up
  }
  B(-w*.3,l*.26,0,.5,.4,.07,BARE)                                  // turf shoved aside, bare soil showing
  B(w*.32,-l*.26,0,.5,.44,.08,CRUMBD)                              // one hill flattened by a hoof
  // THE CAST SITS ON THE END HILL'S CAP, which is the one top on this model with nothing over it.
  // On the ridge it was inside the end hill's base, and at a constant offset it was 51 cm from
  // anything at all - tools/connected.mjs reported the run as two objects at two of thirty-six
  // positions, a single 10 cm crumb floating in the grass that no screenshot would ever show.
  {const q=H(o,0x625)
   B((2)*w*.2+wob(q,3,.05)*w+.12,wob(q,8,.2)*l+.1,.3,.1,.1,.07,CAST)}   // a worm cast on the end hill
  return true
 }

 // ------------------------------------------------------------------------------------------
 // RABBIT WARREN. A sandy bank with holes in it, 3 m along and 85 cm high. The one model in this
 // file whose whole point is the holes, which is exactly the thing a chunk mesh cannot do.
 //
 // A HOLE IS DUG DOWNWARDS AND A MODEL IS NOT. There is no subtraction in a chunk mesh, so a burrow
 // is made by NOT DRAWING THE BANK where the burrow is: the bank is four segments with three gaps
 // left between them, and the dark throat stands IN a gap, set back towards the far side so there is
 // nothing in front of it and you look into it from the field. Written as a dark box inside a solid
 // bank it is three draw calls for nothing - the same fault as the lava tube's skylight and the stock
 // trough's water (city/models-farm.js).
 //
 // Parts: four segments of sandy bank in two sands with a grass crown over each, three burrow mouths
 // with their throats and a fan of pale spoil kicked out in front of every one, the scuffed bare
 // ground the rabbits have worn in front of the bank, the run leading away from it, a bramble stem
 // arching over one hole, and a stone at the bank's end.
 if(t==='rabbitWarren'){
  const n=H(o,0x701)
  const SAND='#b9a278',SAND2='#9c8560',SPOIL='#d2bf96',THROAT='#30261d'
  const GRASS='#6f8f3e',GRASS2='#55742f',BARE='#8f7a58',BRAMBLE='#4a6b36',STONE='#a8a296'
  //
  // AND A GAP RIGHT THROUGH A BANK IS NOT A HOLE EITHER, which is what looking at the first version
  // on the model catalogue showed: four sandy blocks with daylight between them read as PILLARS, and
  // the dark throat sitting in the bottom of each gap was a sliver nobody would ever name. A burrow
  // mouth is a hole in something CONTINUOUS. So the bank carries on over every mouth as a lintel,
  // with the grass running over that too, and the dark throat fills the opening underneath - set
  // back from the bank's face by a fifth of its depth, so there is a shadow to look into rather than
  // a dark panel flush with the sand.
  //
  // THE MOUTHS FACE -y, WHICH IS THE SIDE YOU SEE. Written facing +y the holes were round the back:
  // the spoil fans stood in front of a blank bank and the burrows existed only in the source. That
  // is not something a box count, a colour count or a connectivity test can tell you - only looking.
  const gap=[-.267,0,.267],MOUTH=.3
  const hgt=k=>k===1?.62:.46+((H(o,0x711+k)>>>5)%4)*.04
  ;[-.4,-.133,.133,.4].forEach((f,k)=>{
   const q=H(o,0x711+k),hi=hgt(k)
   B(f*w,wob(q,9,.06)*l,0,w*.21,l*.62,hi,k%2?SAND2:SAND)           // the bank, segment by segment
   B(f*w,-l*.1+wob(q,13,.06)*l,hi,w*.2,l*.5,.18,k%2?GRASS2:GRASS)  //   with grass over its crown
  })
  gap.forEach((f,k)=>{
   const q=H(o,0x721+k),lo=Math.min(hgt(k),hgt(k+1))
   B(f*w,-l*.03,.02,w*.075,l*.34,MOUTH-.02,THROAT)                 // the throat you look into
   B(f*w,wob(q,7,.04)*l,MOUTH,w*.075,l*.62,lo-MOUTH,SAND2)         // the bank carrying on over it
   B(f*w,-l*.1,lo,w*.075,l*.5,.18,GRASS2)                          //   and the grass over that
   B(f*w+wob(q,11,.1)*w,-l*.42,-.02,.5,.4,.08,SPOIL)               // spoil kicked out in front of it
  })
  B(wob(n,3,.08)*w,-l*.58,-.03,w*.9,l*.4,.06,BARE)                 // the scuffed ground in front
  B(-w*.45,-l*.8,-.02,.4,.9,.07,BARE)                              // the run leading away
  B(gap[2]*w,-l*.44,.18,.09,.09,.34,BRAMBLE)                       // a bramble stem by one hole
  // IN FRONT OF THE MOUTH, NOT OVER THE BANK. Arching at -l*.2 the stem ran back over the bank and
  // was sealed inside the grass crown on top of the lintel - a part drawn and never seen, the moment
  // the lintel was added. It arches over the spoil in front of the hole instead.
  B(gap[2]*w,-l*.42,.5,.1,.56,.08,BRAMBLE)                         //   arching over it
  B(w*.52,-l*.2,0,.3,.28,.26,STONE)                                // the stone at the bank's end
  return true
 }

 // ------------------------------------------------------------------------------------------
 // FIELD GATE. A five-bar gate hung between two stone gateposts, 1.35 m - the height a gate is, so
 // you can see over it, which is the point of a gate. Solid ('wood'), so it comes apart when you hit
 // it.
 //
 // Parts: the mud the stock have churned across the gateway, two wheel ruts and a puddle lying ON it,
 // two stone posts each of a body, a through-band and a cap, the gate itself - heel stile, head
 // stile, five bars, a top rail and a diagonal brace in three climbing lengths - two hinge bands
 // wrapping the heel, the latch on the head, the chain looped over the post, and the tuft of grass in
 // the corner the gate never sweeps.
 //
 // THE BARS SPAN POST FACE TO POST FACE, worked out from the posts rather than from a fraction of w.
 // Rung at w*.4 they stood clear of both posts and whether the gate was one object or three came down
 // to a floating-point comparison - the fault tools/connected.mjs was written for after a parapet was
 // found ringing w+.24 round a w wall. AND THE RUTS LIE ON THE MUD. Cut flush into it, which is what
 // a rut really is, they were inside a solid box and never drawn: there is no subtraction here, so
 // the wheelings are darker ground laid on top.
 if(t==='fieldGate'){
  const n=H(o,0x801)
  const MUD='#6b5c45',PUDDLE='#5c7f92',RUT='#574a37',STONE='#a09a8c',STONE2='#8b8578'
  const TIMBER='#c9a461',TIMBERD='#a3803f',IRON='#4a4f55',GRASS='#6f8f3e'
  const px=w*.47,face=px-.15                     // the post centres, and the inner face the gate hangs to
  B(wob(n,2,.1),wob(n,6,.1),-.05,w*1.12,l*2.2,.1,MUD)              // the churned gateway
  for(const s of [-1,1])B(s*.5,wob(n,10,.2),.05,.3,l*2,.04,RUT)    // the wheel ruts lying on it
  B(-w*.2,-l*.7,.05,.7,.5,.05,PUDDLE)                              // the puddle standing in the gateway
  for(const s of [-1,1]){
   const q=H(o,s>0?0x811:0x812),py=wob(q,4,.05)
   B(s*px,py,0,.3,.3,1.1,STONE)                                    // the gatepost
   B(s*px,py,.5,.32,.32,.06,STONE2)                                //   its through-band
   B(s*px,py,1.1,.38,.38,.14,STONE2)                               //   and its cap
  }
  const sag=wob(n,14,.04)                        // every gate on its hinges has dropped a little
  B(-face+.06,0,.18+sag,.12,.14,1,TIMBER)                          // the heel stile
  B(face-.06,0,.18+sag,.12,.14,.95,TIMBER)                         // the head stile
  for(let k=0;k<5;k++)                                             // the five bars, face to face
   B(0,0,.22+sag+k*.2,face*2,.09,.09,k%2?TIMBER:TIMBERD)
  B(0,0,1.12+sag,face*2+.2,.12,.11,TIMBER)                         // the top rail
  for(let k=0;k<3;k++)                                             // the brace, climbing in three lengths
   B(-face*.66+k*face*.66,0,.3+sag+k*.24,face*.74,.11,.1,TIMBERD)
  for(const z of [.3,.92])B(-face+.06,0,z+sag,.2,.17,.1,IRON)      // the hinge bands wrapping the heel
  B(face-.06,0,.76+sag,.22,.16,.07,IRON)                           // the latch on the head
  B(px-.02,l*.4,.56,.07,.07,.34,IRON)                              // the chain looped over the post
  B(face*.2,-l*.5,0,.3,.26,.24,GRASS)                              // the tuft the gate never sweeps
  return true
 }

 // ------------------------------------------------------------------------------------------
 // STILE. A step stile over a stock fence, 1.5 m to the top of the hand post - chest height on the
 // 1.7 m player, because a hand post you cannot reach is a bollard. Solid ('wood').
 //
 // Parts: the earth worn bare where boots land on each side, two fence posts with a rail running out
 // of each and the wire strand between them, three treads - low and high on the near side, one on the
 // far - each on its own leg, the hand post with the worn rounded top somebody has held for thirty
 // years, the waymark plate on its face, moss on the shaded lower tread, and a tuft of grass at the
 // foot of it.
 //
 // THE WAYMARK IS ON THE POST'S FACE, not at a fraction of w. The post is 13 cm square and stands at
 // w*.3; a plate hung off w*.38 is four centimetres clear of nothing at all.
 if(t==='stile'){
  const n=H(o,0x901)
  const EARTH='#7a6a4e',POST='#6f5737',TIMBER='#b9955c',TIMBERD='#8a6c3c'
  const WIRE='#8e9298',MARK='#f0c541',MOSS='#5b7a3c',GRASS='#6f8f3e'
  B(wob(n,2,.08),-l*.55,-.04,w*.9,l*.5,.08,EARTH)                  // the earth worn bare on the near side
  B(wob(n,6,.08),l*.55,-.04,w*.8,l*.45,.07,EARTH)                  //   and on the far side
  for(const s of [-1,1]){
   const q=H(o,s>0?0x911:0x912)
   B(s*w*.44,wob(q,4,.04),0,.14,.14,1,POST)                        // the fence posts either side
   for(const z of [.5,.8])B(s*(w*.44+.45),0,z,.9,.1,.1,TIMBERD)    //   with a rail running out of each
  }
  B(0,0,.62,w*.88,.05,.05,WIRE)                                    // the wire strand between them
  ;[[-l*.3,.26,.5,.34,.28],[0,.56,.56,.3,.58],[l*.3,.3,.5,.34,.32]].forEach(([ty,z,tw,tl,leg],k)=>{
   const q=H(o,0x921+k),tx=wob(q,4,.03)
   B(tx,ty,0,.15,tl*.9,leg,POST)                                   // each tread on its own leg
   B(tx,ty,z,tw,tl,.1+((q>>>9)&1)*.015,TIMBER)                     //   and the tread itself
  })
  const hp=w*.3
  B(hp,0,.3,.13,.13,1.14,POST)                                     // the hand post
  B(hp,0,1.44,.17,.17,.06,TIMBER)                                  //   with its worn rounded top
  B(hp+.075,0,1.1,.05,.16,.16,MARK)                                // the waymark on the post's own face
  B(-.16,-l*.3,.36,.18,.3,.03,MOSS)                                // moss on the shaded lower tread
  B(-w*.42,-l*.42,0,.24,.22,.3,GRASS)                              // a tuft of grass at the foot
  return true
 }

 // ------------------------------------------------------------------------------------------
 // CUT MEADOW. Grass cut and left in rows to dry, 3.4 m of it and half a metre high. This is the
 // fortnight between the mowing and the bale: the stack and the round bale in city/models-farm.js are
 // both LUMPS and this is parallel STRIPES, so the two never read as each other however fast you go
 // past.
 //
 // Parts: the shorn stubble under it, three windrows side by side in three stages of drying - green,
 // gold-green and gold - each a different width and nudged off true, the turned crown of the middle
 // row where the tedder has been through, the mower's wheel track lying along either side of it, the
 // strip along one edge that has not been cut yet, a wisp left standing at the end taller than
 // anything that has been cut, a thistle head that went through the mower with the rest, and two
 // loose swathes lying across the rows.
 if(t==='cutMeadow'){
  const n=H(o,0xa01)
  const STUB='#b6b06a',GREEN='#7fa247',GOLDG='#a8b055',GOLD='#d8bb63'
  const CROWN='#eed88e',TRACK='#9a9263',UNCUT='#6f8f3e',THISTLE='#8e5bc8'
  B(wob(n,2,.06),wob(n,6,.06),-.02,w*.99,l*.99,.1,STUB)            // the shorn stubble
  let tall=0
  // THE ROWS HAVE TO READ AS ROWS. Laid at l*.2 wide on an l*.3 spacing they touched at the edges
  // and the model came back off the catalogue as one green slab with a stripe in it - a windrow
  // field whose whole character is PARALLEL LINES with mown ground showing between them. Narrower
  // rows on a wider spacing leave a clear quarter metre of stubble either side of every one, and
  // they stand taller than the strip of uncut grass beside them so they are the subject.
  ;[[-.32,GREEN],[0,GOLDG],[.32,GOLD]].forEach(([f,col],k)=>{
   const q=H(o,0xa11+k),hr=.24+((q>>>5)%4)*.05
   tall=Math.max(tall,hr)
   B(wob(q,9,.04)*w,f*l+wob(q,13,.05)*l,.08,w*(.9+((q>>>17)%3)*.03),l*(.17+((q>>>20)%3)*.015),hr,col)
   if(k===1){
    B(wob(q,9,.04)*w,f*l,.08+hr,w*.7,l*.16,.07,CROWN)              // the turned crown of the middle row
    B(-w*.3,f*l,.15+hr,.16,.16,.12,THISTLE)                        //   and a thistle head cut with it
   }
  })
  for(const s of [-1,1])B(0,s*l*.15,.08,w*.98,.22,.04,TRACK)       // the mower's track lying on the stubble
  B(wob(n,10,.04)*w,l*.46,.04,w*.98,l*.12,.4,UNCUT)                // the strip that is not cut yet
  B(w*.44,-l*.2,.08,.2,.18,tall+.08,UNCUT)                         // a wisp left standing at the end
  // WIDE AND GREEN, OR THEY ARE BATTENS. Seven centimetres across in the gold of a dried row, these
  // came back off the model catalogue reading as two planks laid over the field. A forkful of grass
  // is three times that wide and still the colour of the row it came out of.
  for(let k=0;k<2;k++)                                             // loose swathes lying across the rows
   B((k?.3:-.36)*w,wob(H(o,0xa21+k),3,.1)*l,.08+tall,.2,l*.9,.05,GOLDG)
  return true
 }

 return false
}
