// DEADWOOD, DECAY AND FUNGI - category "nature" in city/catalogue.js, rank 2 in the renovation order.
//
// The models this file is responsible for:
// sawnStump hungTrunk hollowLog burntStand brashPile stumpCrater logShelter rottenPosts bracketStep
// puffballPatch
//
// All ten are NEW. Nothing has been cut or copied out of another file, so no name in here is claimed
// anywhere else - tools/typenames.mjs and tools/modelsplit.mjs are what hold that true, because two
// functions claiming one name is not an error, it is one of them silently never drawing again.
//
// WHY THIS FILE EXISTS. Decay is what makes a wood look OLD rather than planted. A stand of healthy
// conifers with a tidy floor reads as a plantation however many ferns you put under it; what says a
// wood has been here two hundred years is the wreckage - what fell, what burned, what somebody cut
// and what is eating the rest. And the strongest of these read because of what they IMPLY HAPPENED:
// a ring on a stump means somebody felled it, an ash floor means fire came through, a trunk hung up
// in a fork means a storm, a fence with its wire down means nobody has walked this boundary in years.
//
// Read RENOVATION.md before you change a shape. The short version: "more cubey" means MORE BOXES,
// each one a part you can NAME, never a smoother curve. Five to ten colours. Nothing perfectly flat,
// straight or uniform - vary by a hash of the position, never Math.random(), because the chunk mesh
// is built once and kept.
//
// WHERE THEY ARE PUT ON THE GROUND, because a model nobody places is a model nobody sees and
// tools/catalogue.mjs fails on it. Two wooded zones, and in BOTH of them the kind is stepped from an
// index that moves within the chunk, offset once per chunk:
//   city/earth.js   the three valley woods - Redwood Hollow, Amber Falls, Lupine Valley. A third one
//                   in five of the trees becomes one of these, beside the understory branch and the
//                   forest-floor branch that are already there.
//   city/scenic.js  Cathedral Woods and the north shore pines, where deadtree, splitTrunk,
//                   fungusStump and fallenlog already stand.
// NOT drawn independently per item. RENOVATION.md records a ford that went into the game and missed
// every sampled chunk because ten kinds were each drawn at about 2% - tools/connected.mjs,
// modelsplit.mjs and modelcards.mjs all SKIP a type they cannot find a placed example of, so it was
// in the game and outside every instrument with every check green.
//
// FIVE OF THE SUGGESTED ONES WERE ALREADY IN THE GAME AND WERE NOT BUILT AGAIN, which is worth
// writing down so the next agent does not spend the afternoon finding out:
//   a fallen trunk with its root plate torn up  - that is `fallenlog` (city/models-trees.js) AND
//                                                 `nurseLog` (city/models-n-woodland.js). Both draw
//                                                 the upturned disc of root on end at one end.
//   a moss-covered nurse log with saplings      - `nurseLog`, comb of seedlings and all.
//   a ring of toadstools                        - `toadstoolRing`: eight sods of dark lush arc with
//                                                 seven red caps standing on it.
//   a log pile stacked and strapped             - `logstack` (city/verge.js): nine logs in three
//                                                 courses on a bed of chips, two uprights holding it
//                                                 in, sawn ends out, the forester's paint mark on
//                                                 one of them, and the log that rolled off.
//   a standing dead snag                        - `deadtree` (city/models-trees2.js), four limbs,
//                                                 woodpecker hole, bracket fungus and all.
// A cut stump gone to rot is `fungusStump` and a lightning-split one is `splitTrunk`, both in
// city/models-trees2.js, and a burner's clamp is `charcoalStack`. The gaps those left are what the
// ten below fill.
//
// WHAT EACH OF THE TEN IS FOR, because "pick what reads at 40 m/s" is the whole brief and the
// reasoning is the part a box count cannot carry:
//   sawnStump     a FRESH cut: a pale flat disc with growth rings stepped on it, the felling notch
//                 chopped out of one side and the butt log lying where it was crosscut off. The
//                 camera looks DOWN, so the rings are the model. `fungusStump` is the same tree
//                 fifty years later - hollow, bare, rotten, no cut face left to read.
//   hungTrunk     a trunk the storm threw that never reached the ground: it fell into the fork of
//                 its neighbour and stopped there. THE ONLY DIAGONAL MASS IN THIS GAME. Everything
//                 else that fell lies flat and everything else that stands stands upright; a long
//                 bar at fifty degrees propped on a snapped pole reads from the far side of a valley.
//   hollowLog     a log you can SEE THROUGH. The bore is made the one way a chunk mesh allows - by
//                 NOT DRAWING anything in it - so there is daylight at both ends and a sapling
//                 standing up out of the far mouth.
//   burntStand    FIRE CAME THROUGH HERE. Black spars of five heights standing in a white ash floor,
//                 with rosebay willowherb already magenta in it. Nothing else in this game is black,
//                 and nothing else in a wood is that colour of pink.
//   brashPile     the thin offcuts left after felling, thrown in a heap. A SPIKY dome of crossed
//                 sticks with their ends poking out in every direction - `woodpile` and `logstack`
//                 are neat stacks of rounds, and the whole point of brash is that it is not neat.
//   stumpCrater   the PIT a windthrow left, fifty years after the root plate rotted off it. The one
//                 hole in the ground in this game that you look down INTO from above: a crescent of
//                 spoil on one side, a rim on the other three, black leaf mould on the floor and
//                 water standing in one corner of it.
//   logShelter    split firewood under a lean-to roof. The ROOF is the silhouette, and it is the
//                 difference from `woodpile`, which is a heap under a tarp - this is a building,
//                 which is why it says somebody lives within walking distance of this wood.
//   rottenPosts   a boundary nobody has walked in twenty years: five posts at five leans, two of
//                 them snapped off at the ground, the wire slack between them and nettles up the
//                 line. `fence`, `fieldfence` and `wirefence` are all upright and sound.
//   bracketStep   a snapped stub with NINE hoof fungi stepping up its shaded flank. `fungusStump`
//                 has five small brackets on a squat metre-high stump; this is a three-metre column
//                 with big ochre shelves all the way up it, so what reads is the STAIRCASE.
//   puffballPatch giant puffballs in the leaf litter, one of them burst and smoking brown. The only
//                 WHITE on a forest floor, and the thing a driver sees is pale blobs on dark litter.
import {mix} from './region.js'

// A HASH OF WHERE IT STANDS, never Math.random(): the chunk mesh is built once and kept, so anything
// that depends on WHEN cannot work, and anything keyed on a position in metres has to go through
// mix() or the low bits it reads were never mixed at all (AUDIT.md, "Hashing a position"). The style
// is folded in so the catalogue page - which builds every model at x:0, y:0 - still shows the
// varieties apart from each other.
const hashOf=o=>(mix(0,Math.round((o.x||0)*4),Math.round((o.y||0)*4))^Math.imul((o.style|0)+1,2654435761))>>>0
// A SECOND MIX PER PART, rather than a different slice of one hash. Reading bit k of one 32-bit
// number runs out at bit 31 and JavaScript shifts MODULO 32, so a nine-bracket column asking for bit
// 35 silently gets bit 3 again and two brackets move together for ever (RENOVATION.md). Every model
// below has more nameable parts than a hash has bits, so every part re-mixes with its own index.
const bits=(n,k)=>(Math.imul(n^Math.imul(k+1,0x9e3779b1),0x85ebca6b)>>>13)>>>0
// a signed wobble in [-amp,amp] - the thing that stops anything being uniform (rule 4)
const vary=(n,k,amp)=>(((bits(n,k)&7)/7)-.5)*2*amp
const pick=(n,k,m)=>bits(n,k+911)%m

// THE TIMBER. Three families, and every colour in one is a different STATE OF THE WOOD rather than a
// shade of one: the Mesher already darkens a box's sides for us, so hand-shading a face only makes it
// look dirty (RENOVATION.md rule 3). Which family a thing is comes off its position, so two stumps in
// one wood are not the same stump twice.
//
// NONE OF THESE IS THE COLOUR OF WHAT IT STANDS ON. The valley floor is #527654 green, the autumn
// valley #a48345 and the north woods #729867; RENOVATION.md records five coast models that dissolved
// into the sand because their palette matched the ground, so `cut`, `punk` and `ash` below are all
// far lighter than any of those and `char` is far darker.
const TIMBER={
 oak  :{bark:'#7a5f42',dark:'#55402b',punk:'#b9ad94',cut:'#e9d4a1',heart:'#8f5a30',rot:'#453326',
        moss:'#4d7a3a',fung:'#c9a24a',gill:'#443a2c',litter:'#8a7152',soil:'#4e3f2e',leaf:'#6f9a3c'},
 pine :{bark:'#8a6036',dark:'#5f4020',punk:'#c6b89a',cut:'#f2dfae',heart:'#a8631f',rot:'#4d3a28',
        moss:'#5a8a40',fung:'#d8a93f',gill:'#4a3b28',litter:'#947a56',soil:'#564431',leaf:'#7ba63f'},
 // BIRCH'S `dark` WAS #9b9384 AND THAT IS NOT A DARK. Four of this family's six timber tones were
 // within a few per cent of each other, so a big model drawn entirely out of it - the hollow log -
 // came out as one pale box in models.html whatever the course order was. The Mesher's own side
 // shading cannot carry a 3.6 m object by itself (RENOVATION.md rule 3: pick them so the model
 // reads from a distance as a silhouette and up close as parts).
 birch:{bark:'#d6cfbe',dark:'#7a7164',punk:'#efe9da',cut:'#f6e8bd',heart:'#8a6a4a',rot:'#4a3e33',
        moss:'#5e8e45',fung:'#bf9a4e',gill:'#3e352a',litter:'#80694c',soil:'#4a3d2d',leaf:'#86b046'},
}
const FAMILY=['oak','pine','birch']
const woodOf=(o,n)=>TIMBER[FAMILY[pick(n,1,FAMILY.length)]]

// A GROUND PATCH IS SEVERAL SMALL SUNK TILES, NEVER ONE SLAB. A tulip bed was once one 33 m slab of
// earth laid across ground that falls a metre; on a slope a small tile sunk so its underside is below
// the ground it stands on is buried at its uphill edge, where a wide flat one hangs in daylight at
// the downhill edge (city/models-n-woodland.js header, rule 3).
//
// EACH TILE'S TOP STANDS AT ITS OWN HEIGHT so no tile is sealed under the one overlapping it: four
// tiles laid flush at one z is four boxes of which three can be invisible, and tools/buried.mjs is
// what says so. They are laid in a 2x2 so the overlap is only at the edges.
// A GROUND PART UNDER A GROUND PART IS A GROUND PART YOU CANNOT SEE. The mat below stands from -.16
// to about +.06, so anything else lying flat in the same place - a root run, a scorch patch, a chip
// heap - has to reach ABOVE that or the mat swallows it whole. tools/buried.mjs found eleven of
// exactly this across these ten models on the first run, all of them a part drawn at the right place
// with the right colour and sealed under the leaf litter it was supposed to be lying in. SOIL is the
// height a thing has to clear, and every such part below is placed off it rather than off a guess.
const SOIL=.08
const litterMat=(B,n,k0,cx,cy,rw,rl,cols)=>{
 for(let k=0;k<4;k++){
  const sx=k&1?1:-1,sy=k&2?1:-1
  B(cx+sx*rw*.26+vary(n,k0+k*3,rw*.06),cy+sy*rl*.26+vary(n,k0+k*3+1,rl*.06),-.16,
    rw*.62,rl*.62,.2+k*.022+((bits(n,k0+k*3+2)&3)*.012),cols[k%cols.length])
 }
}

export function nDeadModel(m,o){
 const {type:t,w,l,h}=o,B=m.box.bind(m)

 if(t==='sawnStump'){
  // A FRESHLY SAWN STUMP. Somebody felled this tree this year: the cut face is still pale, the
  // growth rings are legible on it, the felling notch is chopped out of the side the tree was meant
  // to fall towards, and the butt log is lying where the crosscut took it off.
  //
  // THE RINGS ARE THE MODEL. The player's camera looks DOWN, so what reaches the screen of anything
  // under a metre is its PLAN, and RENOVATION.md records a salt marsh and a mussel bed that came out
  // as flat rectangles on the sand for exactly that reason. So the cut face carries THREE STEPPED
  // PLATES of rings standing proud of each other, concentric, alternating sapwood and heartwood, with
  // the pith on top - from above that is a target, and from a car it is the one pale disc in a wood
  // of dark ground.
  //
  // Parts: three sunk tiles of chips and sawdust, three root buttresses each of a haunch and a root
  // run, two tiers of trunk, the felling notch standing FORWARD of the gap left between the two
  // halves of the upper tier, the saw kerf standing proud all round under the cut face, the cut face,
  // three stepped ring plates, the pith, two bark plates still on, the sawdust heap, three segments
  // of the butt log with its own sawn end and the bark lifting off it, and moss on the shaded root.
  const n=hashOf(o),r=woodOf(o,n)
  const rad=Math.max(.34,w*.30)                    // the circle the buttresses stand on - FIXED
  const ring=.13                                   // the three ring plates, taken off h
  const top=h-ring                                 // so the single tallest box tops out at exactly h
  const dir=pick(n,3,2)?1:-1                       // which side the notch was chopped out of
  // PALETTE sawnStump 9 - bark, dark, heart, cut, rot, punk, moss and litter off the timber family,
  // plus the one colour this model needs that no family has: #c9a877, fresh sawdust. It started at 10
  // and the soil tone went out of the ground mat, because the floor of a felling site IS chips and
  // litter rather than bare earth.
  litterMat(B,n,0x11,vary(n,7,w*.04),vary(n,8,l*.04),w*.92,l*.88,[r.litter,'#c9a877',r.litter,'#c9a877'])
  // THE BUTTRESS THE BUTT LOG LIES ACROSS CARRIES THE LOG INSTEAD OF A ROOT RUN. Three buttresses
  // 120 degrees apart leave no bearing more than 60 degrees from one of them, so the log always lands
  // on a root - and a 23 cm root run under a 43 cm log is a box sealed inside it, which is what
  // tools/buried.mjs found. This is a RULE off the bearings rather than a coordinate that happened to
  // miss on one position hash: whichever root the log lies on simply does not draw its outer spur.
  const BEAR=[0,1,2].map(k=>k*2.094+pick(n,0x21+k,5)*.11)
  const under=BEAR.reduce((best,a,k)=>Math.cos(a)*dir>Math.cos(BEAR[best])*dir?k:best,0)
  BEAR.forEach((a,k)=>{                             // three buttresses, each on its own bearing
   B(Math.cos(a)*rad*1.02,Math.sin(a)*rad*1.02,-.1,rad*.86,rad*.78,.3+(k&1?.07:0),r.bark)
   if(k!==under)B(Math.cos(a)*rad*1.52,Math.sin(a)*rad*1.52,-.06,rad*.52,rad*.48,SOIL+.16,r.dark)
  })
  B(0,0,-.1,rad*1.56,rad*1.5,top*.58,r.bark)       // the trunk, two tiers set off each other
  // THE UPPER TIER IS TWO BOXES WITH A GAP, not one box with a dark patch on it. A chunk mesh has no
  // subtraction, so the notch is made by NOT DRAWING the trunk where the axe took it out, and the
  // sloping face of the notch stands FORWARD of the gap rather than inside the wood either side of it
  // (RENOVATION.md, the badger sett's throat and the lava tube's skylight).
  const uw=rad*1.42,ul=rad*1.38,gap=ul*.42
  for(const sy of [-1,1]){
   const seg=(ul-gap)/2
   if(sy===dir)B(vary(n,0x31,.03),sy*(gap+seg)/2,top*.5,uw,seg,top*.5+.04,r.dark)
   else B(vary(n,0x31,.03),sy*(gap/2+seg/2),top*.5,uw,ul*.5,top*.5+.04,r.dark)
  }
  B(vary(n,0x31,.03),dir*(ul*.5-gap*.34),top*.5,uw*.86,gap*.7,top*.34,r.heart)   // the notch face, forward of the gap
  B(vary(n,0x31,.03),dir*(ul*.5+.05),top*.5,uw*.5,.09,top*.3,r.cut)              // the pale splinter it left
  B(0,0,top-.07,rad*1.66,rad*1.6,.07,r.rot)                                      // the saw kerf, proud all round
  B(0,0,top,rad*1.48,rad*1.42,.05,r.cut)                                         // THE CUT FACE
  for(let k=0;k<3;k++)                                                           // and the rings stepped on it
   B(0,0,top+.05+k*.027,rad*(1.12-k*.3),rad*(1.08-k*.3),.03,k&1?r.heart:r.cut)
  B(0,0,top+.05+3*.027,rad*.2,rad*.2,.045,r.rot)                                 // the pith
  for(const sx of [-1,1])                                                        // bark plates still on
   B(sx*(rad*.82),vary(n,0x41+(sx>0?0:1),rad*.2),0,.1,rad*.9,top*(.5+pick(n,0x45,3)*.12),r.bark)
  B(-dir*rad*1.5,rad*.9,-.02,rad*.8,rad*.6,.16,'#c9a877')                         // the sawdust heap
  // The butt log, lying where the crosscut took it off - three segments so it is not a cylinder, and
  // its near end touches the buttress so the model is one piece (tools/connected.mjs).
  const bd=Math.max(.3,rad*.95)
  for(let k=0;k<3;k++)
   B(dir*(rad*1.4+k*bd*.96),vary(n,0x51+k,.08)-rad*.3,-.02,bd*(1-k*.05),bd*1.02,bd*(1-k*.04),k===1?r.dark:r.bark)
  B(dir*(rad*1.4-bd*.5),-rad*.3,.02,.06,bd*.92,bd*.9,r.cut)                       // its own sawn end
  B(dir*(rad*1.4+bd*.9),-rad*.3+bd*.52,.1,bd*1.5,.09,bd*.6,r.punk)                // the bark lifting off it
  B(-dir*rad*1.1,-rad*1.0,-.02,rad*.7,rad*.6,.12,r.moss)                          // moss on the shaded root
  return true
 }

 if(t==='hungTrunk'){
  // A HUNG-UP TRUNK. The storm threw it and it never reached the ground: it fell into the fork of the
  // tree beside it and stopped there, and nobody has been in with a saw since. It is the ONLY
  // DIAGONAL MASS IN THIS GAME - everything else that fell lies flat and everything else that stands
  // stands upright - so a long bar at about fifty degrees propped on a snapped pole is a silhouette
  // the eye catches from the far side of a valley.
  //
  // Parts: the leaf litter along its length, the torn butt with three splinters standing out of it
  // and the clod of root still on it, NINE shaft segments climbing on the diagonal, three branch
  // stubs off the shaft, two plates of bark sloughing off its underside, the snapped neighbour it is
  // hung in with its two fork prongs, the chafe scar where the two rub, two brackets on the shaft,
  // moss along the upper side of the low end, and the litter banked against the butt.
  //
  // THE TOP SEGMENT TOPS OUT AT EXACTLY h AND THE FORK IS PINNED TO THE SHAFT, not to a constant.
  // RENOVATION.md records a barn's hoist beam pinned at wh+2.3 that started in mid-air once the
  // gambrel stepped in: anything propping something is placed off the function that drew the thing it
  // props. shaftZ(fy) below is that function, and the prongs are placed off it.
  const n=hashOf(o),r=woodOf(o,n)
  const dir=pick(n,3,2)?1:-1                        // which end of the box the butt lies at
  const y0=-l*.46,y1=l*.46                          // the run of the shaft, along the claimed length
  const z0=Math.max(.26,h*.05),d=Math.max(.34,w*.44)
  const zTop=h-d*.92                                // so the top segment's own top is exactly h
  const shaftZ=f=>z0+(zTop-z0)*f                    // f in [0,1] along the run: the diagonal itself
  const yAt=f=>dir*(y0+(y1-y0)*f)
  // HOW THICK THE SHAFT IS AT f, which every part bolted to it is placed off. The segments taper from
  // 1.04d to .68d, so a part pinned to a fraction of d is flush at one end of the run and swallowed at
  // the other (RENOVATION.md: a part bolted to a wall is placed off the function that drew the wall).
  const grAt=f=>d*(1.04-Math.min(8,Math.floor(f*9))*.045)
  litterMat(B,n,0x11,0,0,w*1.0,l*.86,[r.litter,r.soil,r.litter,r.soil])
  // the torn butt: it tore off a stump rather than snapping clean, so the end is a fan of splinters
  B(vary(n,0x21,.06),yAt(-.03),z0-.14,d*1.26,d*1.3,d*1.1,r.dark)
  for(let k=0;k<3;k++)
   B(vary(n,0x25+k,d*.3),yAt(-.1)-dir*d*(.2+k*.1),z0-.1+k*d*.3,d*(.5-k*.08),d*(.7-k*.1),d*(.46-k*.06),r.cut)
  B(vary(n,0x31,d*.2),yAt(-.14),-.06,d*1.2,d*.9,d*.6,r.soil)                       // the clod of root on it
  for(let k=0;k<9;k++){                                                            // NINE shaft segments
   const f=k/9,g=(k+1)/9,gr=d*(1.04-k*.045)
   B(vary(n,0x41+k,d*.1),(yAt(f)+yAt(g))/2,shaftZ(f),gr,Math.abs(yAt(g)-yAt(f))+gr*.7,shaftZ(g)-shaftZ(f)+gr*.62,
     k===3||k===6?r.punk:r.bark)
  }
  for(let k=0;k<3;k++){                                                            // branch stubs off it
   const f=.2+k*.26,sx=k&1?1:-1,gr=d*(.9-k*.1)
   B(sx*gr*.8,yAt(f)+dir*vary(n,0x55+k,d*.2),shaftZ(f)+gr*.2,gr*1.1,gr*.4,gr*.4,r.dark)
   B(sx*gr*1.3,yAt(f)+dir*vary(n,0x55+k,d*.2),shaftZ(f)+gr*.2,gr*.4,gr*.3,gr*.3,r.cut)
  }
  // BARK SLOUGHS OFF THE FLANK IT IS ON, and how far out that is comes off the SHAFT'S OWN GIRTH at
  // that point rather than off d. The first version hung both plates at d*.5 while the shaft tapers
  // from 1.04d to .68d along its run, so the upper plate was inside the wood it had peeled off -
  // RENOVATION.md's floating band, buried instead of floating.
  for(let k=0;k<2;k++){
   const f=.14+k*.4,gr=grAt(f)
   B((k?1:-1)*(gr*.5+.06),yAt(f)+dir*d*.3,shaftZ(f)-d*.12,.1,d*1.5,d*.8,r.punk)
  }
  // THE NEIGHBOUR IT IS HUNG IN, snapped off at the height the shaft happens to cross it. fh is read
  // off shaftZ, so a 5.6 m trunk and a 7.2 m one both get a prop that actually touches them.
  // THE POLE STANDS UNDER THE SHAFT AND THE PRONGS STRADDLE IT. The first version stood the pole off
  // to one side and put both prongs d*.42 either side of the POLE, which on the side nearest the
  // shaft put a prong inside the shaft segment passing over it - and the chafe scar with it. A fork
  // cradles what is in it: the prongs are set off grAt(ff), the shaft's real thickness where it
  // crosses, so each one stands clear in daylight either side of the wood it is holding up.
  const segTop=f=>{const k=Math.min(8,Math.floor(f*9));return shaftZ((k+1)/9)+grAt(f)*.62}
  const ff=.62,fh=shaftZ(ff),fy=yAt(ff),prong=d*.34,gf=grAt(ff)
  B(0,fy+dir*d*.1,-.12,d*.9,d*.86,fh*.54,r.dark)                                   // the snapped pole, two courses
  B(vary(n,0x71,d*.12),fy+dir*d*.1,fh*.5,d*.74,d*.7,fh*.52,r.bark)
  for(const sx of [-1,1])                                                          // its two fork prongs
   B(sx*(gf*.5+prong*.5+.01),fy+dir*d*.1,fh*.96,prong,prong*1.2,gf*1.3,r.punk)
  B(vary(n,0x73,d*.1),fy,segTop(ff)-.02,gf*.56,d*.9,.09,r.cut)                      // the chafe scar on top of the shaft
  for(let k=0;k<2;k++){                                                            // brackets on the shaft
   const f=.3+k*.22,gr=d*(.95-k*.1)
   B(-gr*.72,yAt(f),shaftZ(f)+gr*.34,gr*.95,gr*.8,.1,r.fung)
   B(-gr*.56,yAt(f),shaftZ(f)+gr*.26,gr*.7,gr*.6,.07,r.gill)
  }
  B(vary(n,0x81,d*.2),yAt(.1),shaftZ(.1)+d*.72,d*.72,d*1.6,.1,r.moss)              // moss on the upper side
  B(vary(n,0x83,d*.3),yAt(-.02)-dir*d*.9,-.03,d*1.5,d*1.1,.17,r.litter)            // litter banked at the butt
  return true
 }

 if(t==='hollowLog'){
  // A HOLLOW LOG YOU CAN SEE THROUGH. The heart rotted out of it before it fell and what is left is a
  // shell: daylight at both ends and a sapling standing up out of the far mouth. The bore is made the
  // ONE WAY A CHUNK MESH ALLOWS, by NOT DRAWING anything in it - RENOVATION.md records a lava tube
  // whose skylight, shaft, glowing floor and white were all drawn exactly where they belong
  // geometrically and all sealed inside the courses around them, four draw calls for nothing.
  //
  // Parts: three sunk litter tiles, THREE SEGMENTS of shell each built as a floor plank, two flanks
  // and a roof with the bore left empty between them, the two end collars - where the bark is still
  // thick - being the outer segments drawn fatter than the waist, the split along the roof standing
  // proud of it, two bark plates on the flanks and one lifting off the roof, the knothole, three
  // brackets with their gills on the shaded flank, two courses of moss along the ridge, the litter
  // drifted into the near mouth and OUT of it, and the sapling rooted in the rot in the far mouth.
  const n=hashOf(o),r=woodOf(o,n)
  const dir=pick(n,3,2)?1:-1                        // which mouth the litter has drifted into
  // THE CROSS-SECTION STEPS IN TWICE, which is the difference between a log and a crate. The first
  // version drew a sole, two flanks and a roof all at one width - looked at in models.html it was a
  // rectangular box with a hole in the end, and "more cubey" is not the same as "a cuboid"
  // (RENOVATION.md rule 1: a part you can NAME). Four courses per segment instead of three - the
  // sole, the haunches, the shoulders stepped in half a plank each side, and the roof narrower again
  // - give the six-sided outline a drawn log has, and they narrow the bore at the top the way a
  // rotted-out heart really does.
  const seg=l*.33,hw=w*.5,wall=Math.max(.11,w*.13),fl=Math.max(.1,h*.1)
  const FAT=[1,.86,1]                               // the waist is thinner, so the ends read as collars
  for(let k=0;k<3;k++){
   const f=FAT[k],y=(k-1)*seg+vary(n,0x11+k,.05),sl=seg*1.02
   const bw=hw*2*f,body=h*f-fl                      // the outer segments top out at exactly h
   const lowH=body*.46,upH=body*.28,roofH=body*.26
   B(0,y,-.05,bw*.62,sl,fl+.05,r.rot)                                         // the sole of the bore
   for(const sx of [-1,1]){
    // THE HAUNCHES ARE THE DARK HALF AND THE SHOULDERS THE PALE ONE. Shaded per segment instead, all
    // three courses of a segment came out one tone and the log read as a pale crate in models.html -
    // the birch family is four near-whites and the Mesher's own side shading is not enough on a box
    // that size. A damp log IS dark at the bottom and silvered on top, and the band is what tells the
    // eye which way up it is.
    B(sx*(bw*.5-wall*.5),y,-.02,wall,sl,fl+lowH+.02,k===1?r.rot:r.heart)      // the haunch
    B(sx*(bw*.5-wall*1.25),y,fl+lowH,wall*.92,sl,upH,k===1?r.punk:r.bark)     // the shoulder, stepped in
   }
   B(0,y,fl+lowH+upH,bw-wall*2.6,sl,roofH,k===1?r.bark:r.punk)                // and the roof over them
  }
  // THE RIM ROUND EACH MOUTH, standing 4 cm proud of the end face in its own dark tone. Without it the
  // bore is a dark patch on the end of a pale block; with it the mouth has an edge and reads as a hole
  // you could see through, which is the whole point of this model.
  for(const sy of [-1,1]){
   const ey=sy*(l*.5+.02),body=h-fl,lowH=body*.46,upH=body*.28
   B(0,ey,fl+lowH+upH-.02,w-wall*2.4,.08,body*.26+.02,r.heart)                // over the mouth
   for(const sx of [-1,1])B(sx*(w*.5-wall*.5),ey,-.02,wall*1.1,.08,fl+lowH+.04,r.rot)
  }
  B(vary(n,0x21,w*.06),vary(n,0x22,l*.06),h-.05,w*.34,l*.74,.07,r.rot)         // the split along the roof, proud
  for(const sx of [-1,1])                                                      // bark plates on the flanks
   B(sx*(hw+.05),vary(n,0x25+(sx>0?0:1),l*.12),h*.26,.1,l*(.3+pick(n,0x27,3)*.08),h*.4,r.punk)
  B(vary(n,0x29,w*.1),dir*l*.2,h-.02,w*.4,l*.2,.1,r.bark)                      // one lifting off the roof
  B(hw*.98,-dir*l*.26,h*.42,.08,w*.3,w*.28,r.rot)                             // the knothole, proud of the flank
  for(let k=0;k<3;k++){                                                        // brackets on the shaded flank
   const y=(k-1)*seg*.76+vary(n,0x31+k,.08),s=w*(.5-k*.06)
   B(-(hw+s*.3),y,h*(.34+k*.1),s*.7,s,.1,r.fung)
   B(-(hw+s*.16),y,h*(.34+k*.1)-.06,s*.5,s*.76,.06,r.gill)
  }
  for(let k=0;k<2;k++)                                                         // moss along the ridge
   B(vary(n,0x41+k,w*.12),(k?1:-1)*l*.2,h-.03,w*.3,l*.26,.08,r.moss)
  // THE LITTER DRIFTS OUT OF THE MOUTH. Drawn wholly inside the bore it is a box with a roof over it
  // and walls either side, and only its end face can be seen - which tools/buried.mjs calls a near
  // miss and a hash one step away calls invisible. A drift that spills out of the mouth is also what
  // actually happens.
  B(vary(n,0x45,w*.08),dir*(l*.46+w*.1),-.02,w*.46,w*.4+l*.14,fl+.1,r.litter)
  B(vary(n,0x47,w*.1),-dir*(l*.42),fl,w*.3,w*.3,h*.22,r.leaf)                  // the sapling out of the far mouth
  B(vary(n,0x47,w*.1),-dir*(l*.42),fl+h*.22,w*.46,w*.42,h*.3,r.leaf)
  return true
 }

 if(t==='burntStand'){
  // FIRE CAME THROUGH HERE. Five charred spars of five heights standing in a white ash floor, with
  // rosebay willowherb - the first thing back after a burn, which is why it is called fireweed -
  // already magenta between them. Nothing else in this game is BLACK, and nothing else in a wood is
  // that colour of pink, so this reads at any distance and from any angle as something that happened
  // rather than something that grew.
  //
  // Parts: four sunk tiles of ash and two of scorched earth, FIVE spars each of two or three courses
  // with a splintered shard snapped off the top, a charred root flare at each foot, the pale bands on
  // two of them where the bark burned off and bared the wood, a charred limb lying across the ash and
  // touching two of the feet, three spikes of fireweed, two shoots of bracken coming back, and the
  // bracket already working on the tallest spar.
  //
  // THE LEAD SPAR IS THE ONLY ONE WHOSE HEIGHT IS FIXED and it is fixed at exactly h, so the model
  // reaches its own declared height at every position (tools/connected.mjs) without the hash ever
  // deciding how tall the tallest thing is. The other four are fractions of it, and they stand on a
  // circle of FIXED radius - models.js measured() caches a model's overhang per SHAPE and a position
  // is not in that key, so a hash may move a part AROUND the circle and never further out.
  const n=hashOf(o)
  const CHAR='#2a2522',CBRN='#4a382c',ASH='#d2ccc1',ASHD='#8d867d',BARED='#e8e0d0'
  const WEED='#c7407f',FERN='#6f9a3c',FUNG='#cfae62'
  // THE SPARS STAND ON A WIDER CIRCLE THAN THE FIRST VERSION'S. At .3 of the short side the chord
  // between two neighbours on a circle of five is 78 cm and a root flare was 51 to 65 cm across, so
  // the flares overlapped each other and tools/buried.mjs found one sealed inside its neighbour's.
  const rad=Math.max(.5,Math.min(w,l)*.34)
  litterMat(B,n,0x11,0,0,w*.98,l*.98,[ASH,ASHD,ASH,ASHD])
  for(const sx of [-1,1])                                                       // burnt ground through the ash
   B(sx*w*.22+vary(n,0x21,w*.06),vary(n,0x22,l*.1),-.1,w*.42,l*.4,SOIL+.14+(sx>0?.03:0),CBRN)
  const HT=[1,.74,.56,.41,.3]                                                   // the lead spar alone reaches h
  for(let k=0;k<5;k++){
   const a=k*1.257+pick(n,0x31+k,5)*.09,x=Math.cos(a)*rad,y=Math.sin(a)*rad
   const sh=h*HT[k],gr=Math.max(.17,w*(.17-k*.012))
   B(x,y,-.16,gr*1.55,gr*1.48,.34+k*.035,CBRN)                                  // the charred root flare
   B(x,y,.1,gr*1.15,gr*1.1,sh*.56,CHAR)                                         // two courses of spar
   B(x+vary(n,0x41+k,gr*.2),y,.1+sh*.54,gr*.95,gr*.92,sh*.34,k===1?CBRN:CHAR)
   B(x+vary(n,0x51+k,gr*.3),y+vary(n,0x52+k,gr*.3),.1+sh*.86,gr*.62,gr*.56,sh*.14+.02,BARED)   // the splintered top
   if(k<2)B(x,y,.1+sh*(.2+k*.16),gr*1.3,gr*1.24,.1,BARED)                       // bark gone, wood bared
  }
  {const a0=pick(n,0x61,5)*1.257,a1=a0+2.51                                     // the charred limb across the ash
   const x0=Math.cos(a0)*rad,y0=Math.sin(a0)*rad,x1=Math.cos(a1)*rad,y1=Math.sin(a1)*rad
   B((x0+x1)/2,(y0+y1)/2,.04,Math.abs(x1-x0)+w*.16,Math.abs(y1-y0)+l*.16,Math.max(.16,w*.1),CHAR)
   B((x0+x1)/2+vary(n,0x63,w*.1),(y0+y1)/2,.04+Math.max(.16,w*.1),w*.2,l*.18,.08,BARED)}
  for(let k=0;k<3;k++){                                                         // the fireweed, already back
   const a=k*2.094+pick(n,0x71+k,6)*.1,rr=rad*1.5
   B(Math.cos(a)*rr,Math.sin(a)*rr,0,w*.11,l*.1,h*.08,FERN)
   B(Math.cos(a)*rr,Math.sin(a)*rr,h*.08,w*.15,l*.13,h*.1+(k&1?.06:0),WEED)
  }
  for(let k=0;k<2;k++){                                                         // and the bracken
   const a=1.4+k*2.6+pick(n,0x79+k,5)*.12,rr=rad*1.34
   B(Math.cos(a)*rr,Math.sin(a)*rr,0,w*.2,l*.18,h*.07,FERN)
  }
  B(Math.cos(pick(n,0x31,5)*.09)*rad-Math.max(.17,w*.17)*.9,Math.sin(pick(n,0x31,5)*.09)*rad,
    h*.3,Math.max(.17,w*.17)*.9,Math.max(.17,w*.17)*1.3,.11,FUNG)               // the bracket on the lead spar
  return true
 }

 if(t==='brashPile'){
  // A BRASH PILE: the thin stuff off the top of a felled tree, thrown in a heap and left. `woodpile`
  // and `logstack` are both neat stacks of sawn rounds, and the whole point of brash is that it is
  // NOT NEAT - what reads is a SPIKY dome with stick ends poking out of it in every direction, which
  // is a silhouette nothing else in this game has.
  //
  // Parts: three sunk tiles of chips and litter, three butt bundles crossed to make the core,
  // TEN sticks laid round the core on a fixed circle at three heights with their outer ends standing
  // clear, three of them showing the pale secateur cut on the end, two leaf sprays still green on the
  // brash, moss over the shaded flank, and the nettles that have come up through it.
  //
  // EVERY STICK IS HUNG OFF THE CORE'S OWN HALF-EXTENT, not off a fraction of w. RENOVATION.md
  // records scree clamped to one radius off two axes that put a 1.2 m block 1.5 m out in the open ash
  // on a long item: a stick whose inner end does not bite into the core is a SECOND OBJECT and
  // tools/connected.mjs is what says so, and one that is wholly inside the core is a draw call you
  // paid for and cannot see, which is tools/buried.mjs.
  const n=hashOf(o),r=woodOf(o,n)
  const cw=w*.34,cl=l*.32,core=h*.42                // the core's own half-extents - sticks hang off these
  const stick=Math.max(.09,w*.055)
  litterMat(B,n,0x11,0,0,w*.9,l*.86,[r.litter,'#c9a877',r.soil,r.litter])
  for(let k=0;k<3;k++)                              // the core: three butt bundles crossed over
   B(vary(n,0x21+k,w*.08),vary(n,0x24+k,l*.08),-.04+k*core*.26,
     k&1?cw*2*.92:cw*2*.64,k&1?cl*2*.62:cl*2*.94,core*.5,k===1?r.dark:r.bark)
  for(let k=0;k<10;k++){
   const q=bits(n,0x31+k),a=k*.628+(q%5)*.05        // AROUND a fixed circle, never further out
   // EVERY COURSE OF STICKS SITS INSIDE THE CORE'S OWN z SPAN. The first version stepped them at
   // core*.2 + lay*core*.52, which puts the top course 18 cm clear of the top of the core on a 1.5 m
   // pile - tools/connected.mjs reported brashPile as three separate pieces, and nothing else could:
   // 26 boxes, 8 colours, right height, and from any distance a photograph of a brash pile. The
   // courses are at .08, .46 and .84 OF THE CORE instead, so each stick bites into the bundle it is
   // thrown over, and the pile gets its spike from the long sticks standing out of it below.
   const lay=k%3,zz=core*(.08+lay*.38)+(q>>>4&3)*.03
   const reach=(lay===2?1.26:1.02)                  // the top course of sticks reaches furthest out
   // THE STICK'S OWN CENTRE AND HALF-LENGTH, WORKED OUT ONCE AND READ BY BOTH BOXES. The first
   // version recomputed the cut end from the same nest of conditionals as the stick and got a
   // different answer on the cross-axis, which put the pale end 40 cm back inside the stick it was
   // supposed to be the end of (tools/buried.mjs). One stick, one centre.
   const ex=Math.cos(a),ey=Math.sin(a),along=Math.abs(ex)>Math.abs(ey)
   const len=Math.max(.5,(along?cw:cl)*1.5),half=len/2,thin=stick*(1+(q>>>6&1)*.3)
   const sxC=ex*(along?cw*reach:cw*.5),syC=ey*(along?cl*.5:cl*reach)
   B(sxC,syC,zz,along?len:thin,along?thin:len,stick*(1.1+(q>>>8&3)*.25),(q>>>10&1)?r.bark:r.dark)
   if(k<3)B(sxC+(along?Math.sign(ex)*(half+stick*.5):0),syC+(along?0:Math.sign(ey)*(half+stick*.5)),
            zz,stick*1.2,stick*1.2,stick*1.15,r.cut)   // the pale cut on the outer end
  }
  // THE TALLEST THING IS FIXED AT h: the lead stick standing up out of the heap, which is what gives
  // a brash pile its spike, with two shorter ones beside it. Their lean comes off the hash; the lead's
  // height does not, and all three START INSIDE THE CORE so each is attached to the bundle it was
  // thrown onto rather than planted beside it.
  const SPIKE=[[1,.8],[.72,.6],[.58,.5]]
  for(let k=0;k<3;k++){
   const [f,foot]=SPIKE[k],x=vary(n,0x51+k*2,w*.12)+(k?(k&1?1:-1)*cw*.5:0),y=vary(n,0x52+k*2,l*.12)+(k===2?cl*.45:0)
   const tipZ=k?h*f:h
   B(x,y,core*foot,stick*(1.3-k*.2),stick*(1.3-k*.2),tipZ-core*foot,k===1?r.dark:r.bark)
   B(x,y,tipZ-stick,stick*(1.5-k*.2),stick*(1.5-k*.2),stick,r.cut)
  }
  for(let k=0;k<2;k++)                              // leaf sprays still green on it
   B((k?1:-1)*cw*.9,vary(n,0x55+k,l*.16)+(k?-1:1)*cl*.5,core*(.8+k*.3),w*.26,l*.24,h*.14,r.leaf)
  B(-cw*1.0,-cl*.7,-.02,w*.3,l*.26,core*.6,r.moss)  // moss over the shaded flank
  B(cw*1.1,cl*.95,-.02,w*.18,l*.16,h*.3,r.leaf)     // nettles up through it
  return true
 }

 if(t==='stumpCrater'){
  // THE PIT A WINDTHROW LEFT. A tree went over in a storm fifty years ago and took a disc of earth and
  // root up on end with it; the trunk has long gone for firewood and the root plate has rotted off,
  // and what is left in the ground is a HOLE with the spoil still heaped on the side the plate fell
  // back onto. It is the one thing in this game you look down INTO from above, which is what a camera
  // pointed at the ground from behind a car is for.
  //
  // THE RIM CARRIES THE RELIEF AND THE FLOOR STACKS UPWARDS FROM IT. A hole is dug downwards and a
  // model is not: there is no subtraction in a chunk mesh, so the pit is the GAP the rim and the
  // mound deliberately leave between them, the leaf mould is a sunk tile standing in that gap, and
  // the water standing in the corner sits ON the mould rather than level with it - RENOVATION.md
  // records the wet floor of a wallow, the water in a trough and the water in a roundabout fountain
  // all drawn at the same z as the thing holding them and all invisible.
  //
  // Parts: three stepped crescents of spoil on the plate's side, three rim banks round the other
  // three, the leaf mould floor, the water standing in one corner of it, four root stubs out of the
  // rim and the mound, two rotten slabs of what is left of the plate lying on the spoil, two fern
  // clumps in the lee of the rim, moss over the mound, and two drifts of litter over the rim.
  const n=hashOf(o),r=woodOf(o,n)
  const dir=pick(n,3,2)?1:-1                        // which side the plate fell back onto
  const rim=Math.max(.34,h*.52),pit=Math.max(.5,Math.min(w,l)*.21)
  const SPOIL='#6b5740',MOULD='#241d16',WATER='#3d5a52'
  // PALETTE stumpCrater 9 - SPOIL, MOULD and WATER, which no timber family has because no other model
  // here is a hole in the ground, plus bark, rot, punk, leaf, moss and litter off the family. It
  // started at 11: the family's `soil` went (the dark band through the spoil is `rot`, which is what
  // the buried turf line actually looks like) and so did `dark` on the root stubs, which now vary by
  // LENGTH rather than by colour - six stubs of one bark and six lengths reads as roots, six of two
  // barks reads as somebody's paint chart.
  // THE SPOIL IS THE TALLEST PART AND ITS TOP IS EXACTLY h. The hash varies the steps below it and
  // the crescent's spread; it never varies how high the model reaches.
  for(let k=0;k<3;k++)
   B(vary(n,0x11+k,w*.05),dir*(l*.30+k*l*.045),-.14,w*(.74-k*.13),l*(.3-k*.045),
     (k<2?rim*(.9+k*.32):h+.14),k===1?r.rot:SPOIL)
  for(const [sx,sy] of [[0,-1],[-1,0],[1,0]]){      // the rim round the other three sides
   const k=sx?1:0
   B(sx*w*.34+vary(n,0x21+k,w*.04),sy*dir*l*.32+vary(n,0x22+k,l*.04),-.16,
     sx?w*.28:w*.64,sy?l*.26:l*.52,rim*(.74+pick(n,0x25+k,4)*.09),k?r.rot:SPOIL)
  }
  B(vary(n,0x31,w*.03),vary(n,0x32,l*.03),-.24,pit*2.1,pit*1.9,.3,MOULD)          // the leaf mould floor
  B(-pit*.5,dir*pit*.3,.04,pit*1.0,pit*.9,.07,WATER)                               // water standing in a corner
  // THE ROOTS COME OUT OF THE RIM, NOT OUT OF THE MOUND. Fanned right round the circle, the two that
  // landed on the spoil side were inside a crescent that stands three times their height, and no z
  // exists that puts a 13 cm root above a 95 cm heap and still on the ground (tools/buried.mjs). They
  // are also in the wrong place: the roots left in a windthrow pit are the ones that SNAPPED, on the
  // side away from the plate, where the rim is. So the six fan across that half, and they stand at
  // the rim's own maximum top - a bank is rim*.74 to rim*1.01 by the hash, and a part pinned under
  // the highest of those is buried on the tall variants.
  const bankTop=-.16+rim*.90
  for(let k=0;k<6;k++){
   const a=-dir*1.5708+(k-2.5)*.44+pick(n,0x41+k,5)*.05,rr=pit*1.5
   B(Math.cos(a)*rr,Math.sin(a)*rr,bankTop,
     Math.abs(Math.cos(a))>.5?pit*(.95-k*.06):pit*.22,Math.abs(Math.sin(a))>=.5?pit*(.95-k*.06):pit*.22,
     pit*(.34-k*.015),r.bark)
  }
  // WHAT IS ON THE FLOOR OF THE PIT, which is the part of this model the player actually looks at: the
  // camera is behind the car and pointed down, so the hole is the thing on the screen and an empty
  // black tile at the bottom of it is a hole with nothing in it. Two clods of spoil that fell back in
  // and a drift of litter blown into the lee corner, all standing ON the mould and well under the rim,
  // so they are seen from above through the gap and nothing covers them.
  for(let k=0;k<2;k++)
   B(vary(n,0x49+k,pit*.5)+(k?pit*.5:-pit*.4),vary(n,0x4b+k,pit*.5),.04,pit*(.5-k*.1),pit*(.46-k*.08),pit*(.3-k*.06),SPOIL)
  B(-dir*pit*.7,-dir*pit*.6,.02,pit*1.1,pit*.9,.12,r.litter)
  for(let k=0;k<2;k++)                                                             // what is left of the plate
   B(vary(n,0x51+k,w*.1)+(k?w*.16:-w*.14),dir*(l*.3+k*l*.05),
     (k<1?rim*1.2:h*.9),w*(.4-k*.08),l*.2,.13,r.rot)
  // The sawn butt still lying on the spoil - somebody took the trunk for firewood and left the last
  // round of it, which is why there is no trunk anywhere near this hole.
  B(-w*.2+vary(n,0x55,w*.06),dir*(l*.34),rim*1.1,w*.26,l*.24,Math.max(.22,h*.24),r.bark)
  B(-w*.2+vary(n,0x55,w*.06),dir*(l*.34)-l*.13,rim*1.1,w*.2,.06,Math.max(.18,h*.2),r.punk)
  // TWO BOXES A FERN, AND SMALLER. Looked at in models.html the three greens were single bright cubes
  // 60 cm across on a 3 m model and they were the first thing the eye went to - a fern is a spray, so
  // each is a low spread with a narrower crown over it, at two thirds the size.
  for(const sx of [-1,1]){                                                         // ferns in the lee of the rim
   B(sx*w*.3,-dir*l*.27,rim*.6,w*.15,l*.14,h*.17,r.leaf)
   B(sx*w*.3+vary(n,0x57+(sx>0?0:1),w*.04),-dir*l*.27,rim*.6+h*.16,w*.1,l*.1,h*.15,r.moss)
  }
  B(w*.33,dir*l*.1,rim*.5,w*.12,l*.11,h*.3,r.leaf)                                 // nettles on the spoil
  // TWO CLODS THROWN UP ONTO THE SPOIL, because three stepped crescents in a row is the one thing
  // RENOVATION.md rule 4 forbids - nothing perfectly uniform. They break the step line from any angle.
  for(let k=0;k<2;k++)
   B((k?1:-1)*w*(.2+k*.07)+vary(n,0x65+k,w*.05),dir*(l*.31+k*l*.04),rim*(1.3+k*.52),
     w*(.19-k*.03),l*(.17-k*.02),rim*(.34-k*.06),SPOIL)
  B(vary(n,0x61,w*.12),dir*l*.26,rim*1.1,w*.3,l*.16,.1,r.moss)                     // moss over the mound
  for(const sx of [-1,1])                                                          // litter over the rim
   B(sx*w*.22,-dir*l*.33,rim*.5,w*.3,l*.2,.12,r.litter)
  return true
 }

 if(t==='logShelter'){
  // A LOG STORE: split firewood under a lean-to roof. The ROOF is the silhouette and it is the whole
  // difference from `woodpile`, which is a heap under a tarp - this is a BUILDING, four posts and a
  // mono-pitch, which is why finding one says somebody lives within walking distance of this wood.
  //
  // Parts: two sunk tiles of beaten earth and chips, four posts with the back pair taller, two
  // bearers holding the wood off the ground, FOUR roof boards stepped down the pitch with the ridge
  // batten over them, three slabwood boards closing the back, NINE billets in three courses with
  // their split faces out, a round left on top of the stack, the kindling box at one end, the
  // chopping block with the axe left in it, and the moss on the lee of the roof.
  //
  // THE RIDGE BATTEN TOPS OUT AT EXACTLY h. Everything bolted to the frame is placed off the post
  // heights rather than off a fraction of h: RENOVATION.md records a depot's roof stacks standing at
  // h on a deck at h-.48 and a house's solar panels pinned at h+2.49 above a ridge that varies by
  // 68 cm, both floating or buried from one constant.
  const n=hashOf(o),r=woodOf(o,n)
  const BOARD='#8a7050',POST='#53402c',ROOF='#514c43',STEEL='#9aa0a6'
  const back=h-.12,front=h-.12-Math.max(.26,h*.17)  // the pitch: the back pair stand taller
  const px=w*.4,py=l*.36,pw=Math.max(.11,w*.055)
  litterMat(B,n,0x11,0,0,w*.94,l*.9,[r.soil,r.litter,r.soil,r.litter])
  for(const sx of [-1,1])for(const sy of [-1,1])    // four posts
   B(sx*px,sy*py,-.14,pw,pw,(sy>0?back:front)+.14+vary(n,0x21+(sx>0?0:1)+(sy>0?0:2),.03),POST)
  for(const sx of [-1,1])                           // two bearers, the wood off the ground
   B(sx*px*.6,0,.04,pw*1.3,l*.74,pw*1.1,POST)
  for(let k=0;k<4;k++){                             // the roof boards, stepped down the pitch
   const f=(k+.5)/4
   B(0,py*(1-2*f),front+(back-front)*f,w*.96,l*.42,.09,k&1?ROOF:BOARD)
  }
  B(0,py*.84,back,w*1.0,l*.2,.12,ROOF)              // and the ridge batten, at exactly h
  for(let k=0;k<3;k++)                              // slabwood closing the back
   B(vary(n,0x31+k,w*.03),py+pw*.5,.1+k*(back-.2)/3,w*.84,.07,(back-.2)/3*.94,k===1?r.bark:BOARD)
  // PALETTE logShelter 9 - POST, BOARD, ROOF, STEEL for the frame, and bark, cut, moss, litter and
  // soil off the timber family. It started at 13 and the four that went were r.dark (the dark billets
  // are POST, which is the same brown), r.heart (one sawn face reads as well as two), r.punk (the axe
  // helve is BOARD, which is what an ash handle looks like) and a separate chip colour on the ground.
  const bw=w*.2,bl=l*.5
  // THE SPLIT FACE IS PINNED TO ITS OWN BILLET, NOT TO -bl*.5. The first version put every face at
  // the same y while the billet behind it was shoved up to 5 cm either way by its own hash, so on the
  // billets that moved forward the face was SEALED INSIDE THE LOG IT WAS SUPPOSED TO BE THE END OF -
  // five of the nine, found by tools/buried.mjs. RENOVATION.md calls this one out twice over: a part
  // bolted to a wall is placed off the function that drew the wall, never off a number that happened
  // to be right for the one you were looking at.
  for(let c=0;c<3;c++)for(let i=0;i<3;i++){         // nine billets, split faces out
   const q=bits(n,0x41+c*4+i),by=vary(n,0x51+c*3+i,.05)
   B((i-1)*bw*1.04,by,.14+pw*1.1+c*bw*.9,bw*.96,bl,bw*.88,(c+i)%2?r.bark:POST)
   B((i-1)*bw*1.04,by-bl*.5-.02,.14+pw*1.1+c*bw*.9,bw*.8,.06,bw*.74+(q&3)*.006,r.cut)  // the split face
  }
  B(vary(n,0x61,w*.12),l*.08,.14+pw*1.1+3*bw*.9,bw*1.1,bl*.7,bw*.8,r.bark)            // a round on top
  B(-px*.96,-py*.72,-.02,w*.18,l*.2,Math.max(.26,h*.17),BOARD)                        // the kindling box
  B(px*1.16,-py*.9,-.06,w*.2,l*.2,Math.max(.3,h*.2),POST)                             // the chopping block
  B(px*1.16,-py*.9,Math.max(.3,h*.2)-.04,.05,l*.13,Math.max(.22,h*.15),BOARD)         // the axe helve in it
  B(px*1.16,-py*.9+l*.05,Math.max(.3,h*.2)+Math.max(.22,h*.15)-.1,.08,.16,.11,STEEL)  // and its head
  B(vary(n,0x71,w*.2),py*.5,back-.02,w*.3,l*.22,.07,r.moss)                           // moss on the lee of the roof
  return true
 }

 if(t==='rottenPosts'){
  // A BOUNDARY NOBODY HAS WALKED IN TWENTY YEARS. `fence`, `fieldfence` and `wirefence` are all
  // upright and sound; this is the same line of posts after the rain got into the end grain - five
  // leans, two of them snapped off at the ground, the wire gone slack between them and nettles up the
  // whole line. A derelict fence says the wood has taken this back, which is more than a standing one
  // says about anything.
  //
  // Parts: three sunk litter tiles running the length of the line, five posts at a FIXED spacing with
  // the lean of each carried by an offset top course, the punky grey feet where the rot got in, the
  // two that have gone altogether leaving a ragged stub, the strainer in the middle with its diagonal
  // brace and foot block, THREE strands of slack wire spanning post to post in two sags each, the
  // staples still in, the lichen on the weather side, the coil of old wire dropped in the grass, and
  // the nettles.
  //
  // THE LITTER RUNS THE LINE ON PURPOSE. Five posts standing apart are five objects, and the two that
  // snapped off below the lowest wire are not reached by any of it: tools/connected.mjs counts the
  // islands rather than asking whether each box touches something, so a stub that touches only the
  // ground is a separate piece. A drift of litter along the foot of a dead fence is also what is
  // actually there.
  const n=hashOf(o),r=woodOf(o,n)
  const PUNK='#b0a894',WIRE='#6e6a60',RUST='#8a5a37',LICH='#9db27a',NETT='#5f8f3c'
  const N=5,gapY=l*.92/(N-1),pw=Math.max(.1,w*.17)
  const gone=[pick(n,5,2)?0:1,pick(n,6,2)?3:4]      // which two have rotted off at the ground
  const zTop=[]                                     // how high each post reaches, read by the wire
  const xTop=[]                                     // and how far its head has leaned over
  for(let k=0;k<N;k++){
   const y=(k-(N-1)/2)*gapY
   const strainer=k===2
   const full=strainer?h:h*(.72+pick(n,0x11+k,4)*.06)
   const dead=gone.includes(k)
   const lean=dead?0:vary(n,0x21+k,pw*1.1)
   zTop.push(dead?Math.max(.16,h*.13):full);xTop.push(dead?0:lean)
   B(0,y,-.18,pw*1.2,pw*1.15,Math.max(.2,h*.16)+.18,PUNK)                       // the punky foot
   if(dead){B(vary(n,0x31+k,pw*.3),y,Math.max(.14,h*.11),pw*.8,pw*.75,.1,r.rot); continue}
   B(0,y,Math.max(.16,h*.13),pw,pw*.96,full*.5,r.dark)                          // the post, two courses
   B(lean,y+vary(n,0x35+k,pw*.4),Math.max(.16,h*.13)+full*.48,pw*.92,pw*.9,full-full*.48-Math.max(.16,h*.13)+.02,r.bark)
   if(k&1)B(lean+pw*.5,y,full*.5,.05,pw*.8,full*.3,LICH)                        // lichen on the weather side
   if(strainer){                                                                // the strainer's brace
    for(let b=0;b<3;b++)
     B(lean*(1-b*.3),y-gapY*(.14+b*.14),full*(.72-b*.22),pw*.7,gapY*.3,full*.26,r.dark)
    B(0,y-gapY*.5,-.12,pw*1.4,pw*1.3,.26,r.rot)                                 // and its foot block
   }
  }
  // ONE RUN OF LITTER, NOT TWO. The first version laid a second mat over the north half of the line
  // to be sure the end posts were reached, and three of its four tiles were sealed inside the first
  // mat's - tools/buried.mjs. One mat sized off w*1.5 by l*1.0 already reaches 57% of the length
  // either way, which is past the end posts at 46%, and its four tiles overlap each other at the
  // middle, so the whole line is one piece.
  litterMat(B,n,0x41,0,0,w*1.5,l*1.0,[r.litter,r.soil,r.litter,r.soil])
  for(let s=0;s<3;s++){                             // three strands, sagging between every pair
   const zf=.34+s*.26
   for(let k=0;k<N-1;k++){
    const y0=(k-(N-1)/2)*gapY,y1=y0+gapY
    const za=Math.max(.16,h*.13)+zTop[k]*zf,zb=Math.max(.16,h*.13)+zTop[k+1]*zf
    const sag=Math.min(za,zb)-gapY*(.1+(bits(n,0x51+s*5+k)&3)*.03)
    for(let hlf=0;hlf<2;hlf++){                     // two boxes per span: down into the sag, then up
     const yA=hlf?(y0+y1)/2:y0,yB=hlf?y1:(y0+y1)/2
     const zA=hlf?sag:za,zB=hlf?zb:sag
     B((xTop[k]+xTop[k+1])*.5*zf,(yA+yB)/2,Math.min(zA,zB),.04,Math.abs(yB-yA)+.06,Math.abs(zB-zA)+.05,s===1?RUST:WIRE)
    }
   }
  }
  // THE STAPLE SITS ON THE FACE OF THE COURSE IT IS DRIVEN INTO. At xTop[k]*.6 it lagged behind a
  // head that has leaned the full xTop, and on the posts that lean furthest the staple was inside the
  // post - the same fault as the log store's split faces, in a 5 cm box.
  for(let k=0;k<N;k++)if(!gone.includes(k))         // the staples still in
   B(xTop[k]+pw*.54,(k-(N-1)/2)*gapY,Math.max(.16,h*.13)+zTop[k]*.6,.05,.07,.06,RUST)
  B(vary(n,0x71,w*.2),-l*.38,-.02,w*.5,l*.14,.14,WIRE)                           // the coil dropped in the grass
  B(vary(n,0x71,w*.2),-l*.38,.12,w*.36,l*.1,.07,RUST)
  for(const sx of [-1,1])                                                        // the nettles up the line
   B(sx*pw*1.6,vary(n,0x75+(sx>0?0:1),l*.3),-.02,w*.3,l*.22,h*.4,NETT)
  return true
 }

 if(t==='bracketStep'){
  // BRACKET FUNGI STEPPING UP A TRUNK. A tree snapped off at three metres and the hoof fungus has
  // taken the shaded flank: NINE shelves getting smaller as they climb, each with a dark pore face
  // under it, so the thing reads as a COLUMN WITH A STAIRCASE on it. `fungusStump` has five small
  // brackets on a squat metre-high stump and reads as a stump; this is twice the player's height with
  // shelves two thirds of a metre across, and the fungus is the model rather than a detail on it.
  //
  // THE BRACKETS ARE ON ONE SIDE, which is the one thing about a bracket fungus a ring of them round
  // the trunk gets wrong - they fruit on the face that stays wet. And every shelf is set at a FIXED
  // radius off the course it grows out of, so it bites into the trunk rather than floating 12 cm
  // clear of it: RENOVATION.md records a parapet ringed at w+.24 round a w wall, where whether the
  // building stayed in one piece came down to a floating-point comparison landing on <=.
  //
  // Parts: two sunk litter tiles with the spore dust fallen on them, three root buttresses, three
  // tapering courses of trunk, three bark plates with two patches of bare wood between them, the
  // broken top drawn as FOUR shards of sapwood round an open middle with the heart rot standing down
  // in the gap, NINE shelves with NINE pore faces, three more fanning off the break, and the moss up
  // the side the fungus is not on.
  const n=hashOf(o),r=woodOf(o,n)
  const dir=pick(n,3,2)?1:-1                        // which flank stays wet
  const rad=Math.max(.26,w*.3)
  // PALETTE bracketStep 9 - bark, dark, punk, cut, rot, fung, gill, moss and litter off the timber
  // family. It started at 11: the soil tone went out of the litter mat (a stub standing in its own
  // spore dust wants two tones, not three) and the old grey shelves are `punk`, which is what a hoof
  // fungus three years dead actually is, rather than a heartwood brown nothing else here uses.
  const shard=Math.max(.2,h*.09)
  const top=h-shard                                 // the tallest shard tops out at exactly h
  litterMat(B,n,0x11,0,0,w*1.0,l*.96,[r.litter,r.punk,r.litter,r.punk])
  B(dir*rad*1.5,vary(n,0x19,l*.1),-.08,rad*1.3,rad*1.2,SOIL+.14,r.punk)           // the spore dust fallen below
  for(let k=0;k<3;k++){                                                           // three buttresses
   const a=k*2.094+pick(n,0x21+k,5)*.11
   B(Math.cos(a)*rad*1.0,Math.sin(a)*rad*1.0,-.1,rad*.84,rad*.78,.32+(k&1?.06:0),r.bark)
   B(Math.cos(a)*rad*1.5,Math.sin(a)*rad*1.5,-.06,rad*.5,rad*.46,SOIL+.15,r.dark)
  }
  const CZ=[0,.4,.72,1]                                                           // three tapering courses
  for(let k=0;k<3;k++)
   B(vary(n,0x31+k,rad*.1),vary(n,0x34+k,rad*.1),-.06+top*CZ[k],
     rad*2*(1-k*.1),rad*1.94*(1-k*.1),top*(CZ[k+1]-CZ[k])+.08,k===1?r.dark:r.bark)
  for(let k=0;k<3;k++){                                                           // bark plates on the dry flank
   const z=top*(.1+k*.26)
   B(-dir*(rad*1.04),vary(n,0x41+k,rad*.5),z,.09,rad*(1.1-k*.16),top*.2,r.bark)
   if(k<2)B(-dir*(rad*.98),vary(n,0x41+k,rad*.5)+rad*.7,z+top*.06,.07,rad*.5,top*.12,r.punk)
  }
  // THE BROKEN TOP IS A RIM, NOT A LID. One slab across it seals the heart rot under it and the stub
  // comes out as a post with a cap; four shards round the edge leave the middle open and the rot
  // stands DOWN in the gap they leave, where it can be seen from above - which is where the camera is.
  const rw=rad*1.72,rl=rad*1.66,br=rad*.5
  for(const d of [-1,1]){
   B(0,d*(rl-br)/2,top-.02-(d<0?.07:0),rw,br,shard*(d>0?1:.74),r.cut)
   B(d*(rw-br)/2,0,top-.02,br,rl,shard*(d>0?.82:.92),r.cut)
  }
  B(0,0,top-.14,rad*1.0,rad*.96,shard*.7,r.rot)                                   // the heart rot in the gap
  for(let k=0;k<9;k++){                                                           // NINE shelves up the wet flank
   const q=bits(n,0x51+k)
   // THE STAIRCASE STARTS ABOVE THE BUTTRESSES. At .2 the bottom shelf sat straight on top of a root
   // haunch and sealed it - tools/buried.mjs. A bracket fungus fruits on the trunk rather than on the
   // root flare anyway, so starting at .45 is both visible and right.
   const z=.45+k*(top-.75)/9
   const s=rad*(1.95-k*.13)                                                       // each smaller than the last
   const sway=((q%5)-2)*rad*.16                                                   // around the flank, never further out
   const face=rad*(1-Math.floor(k/3)*.1)                                          // the course it grows out of
   B(dir*(face+s*.3),sway,z,s*.66,s,.11+(q>>>4&1)*.02,(k%3)?r.fung:r.punk)
   B(dir*(face+s*.14),sway,z-.07,s*.46,s*.74,.07,r.gill)                          // the pore face under it
  }
  for(let k=0;k<3;k++){                                                           // three fanning off the break
   const q=bits(n,0x71+k),a=(k-1)*.9
   B(dir*(rad*1.1+rad*.4),Math.sin(a)*rad*.9,top-shard*.5+k*shard*.3,rad*.8,rad*.9,.1,r.fung)
   B(dir*(rad*1.1+rad*.2),Math.sin(a)*rad*.9,top-shard*.5+k*shard*.3-.06,rad*.56,rad*.66,.06,r.gill)
  }
  B(-dir*rad*1.1,-rad*.9,-.02,rad*.9,rad*.8,top*.3,r.moss)                        // moss up the dry side
  return true
 }

 if(t==='puffballPatch'){
  // GIANT PUFFBALLS IN THE LEAF LITTER, one of them burst and smoking brown. This is the only WHITE
  // on a forest floor: the game's other ground fungi are a fairy ring's red caps and a stump's ochre
  // brackets, and what a driver sees of this one is PALE BLOBS ON DARK LITTER, which is a read no
  // other nature model in the woods has.
  //
  // THE RELIEF IS THE MODEL, because the camera looks DOWN. RENOVATION.md records a salt marsh and a
  // mussel bed that were an olive rectangle and a grey rectangle lying on the sand with every box,
  // colour and height count green, and the lesson was that a low model is its PLAN: so these stand
  // more than half a metre, which is big for a puffball and exactly what a giant puffball is, and
  // each one is three boxes - a collar, the body and a flat crown standing proud of it - rather than
  // one lump, so from above they read as rings.
  //
  // Parts: four sunk litter tiles and a moss tile, SIX puffballs of three sizes each of three boxes,
  // the one that has burst - its hollowed body, the dark spore mass standing ON it and three ragged
  // shards of skin round the edge - two buttons just breaking the litter, the smear of spore dust
  // beside the burst one, and the fallen stick lying across the patch.
  //
  // THE STICK IS ALSO WHAT HOLDS THE PATCH TOGETHER on the two positions where the litter tiles pull
  // apart, which is the thing tools/connected.mjs exists to find: six balls standing on a mat are six
  // objects the moment the mat has a seam, and every count is green either way.
  const n=hashOf(o),r=woodOf(o,n)
  const WHITE='#efe9d8',CREAM='#dcd2b4',SPORE='#5e4428',SKIN='#c7bb9c',DUST='#9c8257'
  const rad=Math.max(.3,Math.min(w,l)*.3)           // the circle they stand on - FIXED
  litterMat(B,n,0x11,0,0,w*.98,l*.96,[r.litter,r.soil,r.litter,r.soil])
  B(vary(n,0x19,w*.2),vary(n,0x1a,l*.2),-.12,w*.4,l*.36,SOIL+.18,r.moss)          // the moss they are growing in
  // A COLLAR UNDER A BALL IS A BOX NOBODY EVER SEES. The first version gave each puffball a narrow
  // collar at the foot, which is what a giant puffball actually stands on - and it is sunk in the
  // litter with the ball overhanging it, so all five of them came back sealed (tools/buried.mjs). The
  // third box is a RAGGED SKIN PATCH standing proud of the ball's flank instead: it is the same part
  // count, it is what the top of an old puffball looks like as the skin starts to break, and every
  // face of it is in daylight.
  const SZ=[1,.78,.62,.86,.7,.54]                   // the lead ball alone reaches h
  for(let k=0;k<6;k++){
   const a=k*1.047+pick(n,0x21+k,5)*.08
   const x=Math.cos(a)*rad*(k&1?1:.62),y=Math.sin(a)*rad*(k&1?1:.62)
   const d=Math.max(.2,w*.26)*SZ[k],bh=h*SZ[k]
   B(x,y,-.04,d,d*.96,bh-(h-bh*.78)*0-bh*.22,k%3?WHITE:CREAM)                      // the body
   B(x+vary(n,0x31+k,d*.08),y,bh*.74-.04,d*.78,d*.74,(k?bh:h)-bh*.74,k%3?CREAM:WHITE)  // the crown, proud of it
   // ON THE BALL'S OUTWARD FACE, worked out off its own bearing. Set on the +/-x flank at d*.54 it
   // was 3 cm proud of a ball d*.5 wide and on the side two neighbours stand, so on half the hashes
   // another ball covered it: a patch keyed to the bearing it stands on faces the open litter.
   B(x+Math.cos(a)*d*.6,y+Math.sin(a)*d*.6,bh*.2,d*.32,d*.3,bh*.42,SKIN)            // the skin breaking open
  }
  // THE BURST ONE STANDS BETWEEN TWO BEARINGS, NOT ON ONE. Placed on a ball's own bearing at rad*1.3
  // it had a neighbour 58 cm away and one of its three torn shards was inside that neighbour, which
  // one depending on the hash (tools/buried.mjs). Half a step round and further out, the outward side
  // of it is open litter.
  {const a=(pick(n,0x41,6)+.5)*1.047                                              // the one that has burst
   const x=Math.cos(a)*rad*1.45,y=Math.sin(a)*rad*1.45,d=Math.max(.2,w*.26)*.9
   B(x,y,-.06,d*.98,d*.94,h*.4,SKIN)                                              // its hollowed body
   B(x,y,h*.34,d*.74,d*.7,h*.16,SPORE)                                            // the spore mass standing on it
   // THE SHARDS STAND ON THE RIM, NOT IN THE BOWL. At d*.46 one of the three was inside the hollowed
   // body it is supposed to be the torn edge of, and which one depended on the hash.
   // AND THE SHARDS FAN OUTWARD. All three on the far side of the burst ball from the patch, which is
   // the side nothing stands on - and which is also the way a puffball's skin tears back.
   for(let k=0;k<3;k++){                                                          // three shards of torn skin
    const b=a+(k-1)*.85
    B(x+Math.cos(b)*d*.58,y+Math.sin(b)*d*.58,h*.34,d*.3,d*.28,h*.3,SKIN)
   }
   B(x+Math.cos(a)*d*1.1,y+Math.sin(a)*d*1.1,-.03,d*1.2,d*1.1,.1,DUST)}           // the dust it has blown out
  for(const sx of [-1,1])                                                         // two buttons just breaking
   B(sx*rad*1.34,vary(n,0x51+(sx>0?0:1),l*.16),-.04,w*.13,l*.12,SOIL+h*.34,WHITE)
  B(vary(n,0x55,w*.1),vary(n,0x56,l*.1),h*.16,w*.9,Math.max(.08,l*.06),Math.max(.07,h*.12),r.bark)  // the fallen stick
  return true
 }

 return false
}
