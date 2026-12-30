// The bamboo forest - category "nature" and "buildings" in city/catalogue.js.
//
// The models this file is responsible for:
// bambooStand teaHouse stoneLantern karstTower
//
// WHY THIS FILE EXISTS. Robert asked for a biome to go with the pandas: "if one needs a biome then
// add it. For example if the animal is a panda then have it add a bamboo forrest biome." The biome
// is in city/world.js (BAMBOO / bambooZone), its ground in city/ground.js, its animals in
// city/fauna-bamboo.js. These are the three things it needed that nothing in the game already had.
//
// THREE, AND ONLY THREE, ON PURPOSE. Everything else the five zones stand up is already modelled and
// is reused: `shrub` for forest-floor planting and for the clipped tea rows (a tea bush IS a clipped
// shrub), `crag` and `butte` for the limestone towers, `pine` on their shoulders, `boulder`,
// `woodpile` for cut cane, `scarecrow` and `trough` on the terraces, `well` in the village, `boat`
// moored on the river. A new model is worth its frames only when the biome genuinely cannot be said
// with an existing one, and the three below are the three that could not:
//
//   bambooStand   the plant the whole biome is named after. There is nothing in this game shaped
//                 anything like a clump of cane - every tree here is a trunk with a canopy on top,
//                 and a bamboo stand is the opposite: many thin verticals and the leaves at the very
//                 end of them. Without it the biome is a green zone with ferns in it.
//   teaHouse      what makes the Tea village a village rather than a clearing. The nearest existing
//                 house is `cabin` (snow country log cabin) or `gable` (a Dutch canal house), and
//                 neither of those is a timber house with a deep upswept tiled roof - which is the
//                 one silhouette that says where you are from two hundred metres away.
//   stoneLantern  the roadside furniture of this country, the way a `lamp` is the city's. Lit at
//                 night, which is why a lantern and not a post.
//   karstTower    THE FOURTH, AND IT WAS ADDED AFTER LOOKING AT THE ZONE IN THE GAME RATHER THAN AT
//                 the numbers. The Karst pillars zone was built out of the existing `crag` and
//                 `butte`, which is what reuse is supposed to look like - and on screen the valley
//                 came out full of BLACK rock, because `crag` is the volcano's ash-plain crag and
//                 `butte` is the desert's red mesa. Both were right models, wrongly coloured for
//                 anywhere but the biome they were drawn for, and no check in this repository can
//                 see that: box counts, palettes, connectivity, footprints and heights were all
//                 perfect. A limestone tower is pale, undercut at the foot and wooded on its ledges,
//                 and nothing in the game was.
//
// Read RENOVATION.md before you change a shape. The short version: "more cubey" means MORE BOXES,
// each one a part you can NAME, never a smoother curve. Five to ten colours. Nothing perfectly flat,
// straight or uniform - vary by a hash of the position, never Math.random(), because the chunk mesh
// is built once and kept.
//
// THE THREE TRAPS THAT SHAPED WHAT IS BELOW, each one of them written down in RENOVATION.md by
// somebody who lost a session to it:
//
//  1. A CLUMP OF CANES IS SEVERAL OBJECTS UNLESS YOU JOIN IT. tools/connected.mjs runs union-find
//     over every box with a 12 cm tolerance and fails anything that comes out as two islands. Five
//     separate culms standing 60 cm apart ARE five islands, however right the photograph looks. So
//     the stand is built on a root mat that spans the whole clump and every culm rises out of it,
//     and every leaf spray overlaps the culm it hangs off rather than floating beside it.
//  2. A HASH MAY PICK WHICH PART GOES WHERE, NOT HOW FAR OUT. models.js measured() caches a model's
//     footprint per SHAPE and not per POSITION, so two stands of one size that reach different
//     distances differ from their own cached footprint and tools/roofcut.mjs fails them. Every culm
//     below stands at a FIXED offset; what the hash picks is its height, its colour and which of
//     them carries the dry cane - never how far from the middle it is.
//  3. A BOX SEALED INSIDE A BIGGER BOX IS A PART YOU PAID FOR AND CANNOT SEE. A chunk mesh cannot
//     subtract, so the lantern's flame is not drawn inside its fire box: the fire box is four
//     corner posts with gaps between them and the flame stands IN one of those gaps, proud of the
//     posts on two sides. Four models in this repo have been built the other way and all four were
//     invisible and passed every count.
import {mix} from './region.js'

// A MODEL'S OWN NUMBER, steady for the life of the world. The chunk mesh is built once and kept, so
// anything that varies has to vary by WHERE a thing is and never by when it is drawn (AUDIT.md,
// "What a chunk mesh can and cannot do"); and a position in metres has to go through mix() or the
// low bits never move, which is exactly what `&1` and `%3` read. The style is folded in so the
// catalogue page - which builds every model at x:0, y:0 - still shows the varieties apart.
const seedOf=(o,s)=>(mix(0,Math.round(o.x),Math.round(o.y))+(s|0)*7919)>>>0
// Bit k of a hash as 0..1, re-mixed per part rather than shifted further: JavaScript shifts modulo
// 32, so a model with more nameable parts than a hash has bits silently reads bit 3 again when it
// asks for bit 35, and two parts move together for ever (RENOVATION.md, "A hash runs out of bits").
const vary=(n,k)=>((mix(0,n&0xffff,k)>>>7)&255)/255

export function bambooModel(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m)

 if(t==='bambooStand'){
  // A CLUMP OF MOSO CANE, 7.2 m, in five culms of four to six internodes each, with the leaves only
  // at the top third - which is the whole silhouette of bamboo and the exact opposite of every other
  // tree in this game. Parts you can name: the root mat and the leaf litter drifted over it, three
  // rhizome humps breaking the surface, five culms, the swollen node band at the top of every
  // internode, the papery sheath still wrapped round two of them, two fat new shoots pushing up at
  // the edge, one dry cane leaning out of the clump, three leaf tiers on each tall culm, the sprays
  // that fill between the tiers, and the hanging skirt of older leaf under the lowest tier.
  //
  // THE FIVE CULM POSITIONS ARE FIXED (trap 2 above). What the hash moves is their heights, which
  // colour each one is, which two wear a sheath and which one is the dry cane - so no two clumps in
  // the world look alike and every one of them has the same footprint as its own cached box.
  const n=seedOf(o,s)
  const GRN='#7fa03c',PAL='#a8bd55',DRY='#c9b86a',NOD='#5f7a2a'
  const DK='#3f6b2f',MD='#6ea33d',LT='#95c24a',SOIL='#4a3a28',SHE='#d9cf9a'
  // the root mat: ONE box under the whole clump, which is what makes five canes one object, and it
  // is sized off the claimed footprint so the treeline shrinking a stand shrinks its foot too
  B(0,0,-.22,w*.96,l*.96,.44,SOIL)
  B(0,0,.08,w*.78,l*.74,.14,DK)                                    // the leaf litter drifted over it
  // three rhizome humps breaking the surface, placed round a circle of FIXED radius
  for(let k=0;k<3;k++){const a=k*2.094+.4
   B(Math.cos(a)*w*.3,Math.sin(a)*l*.3,.06,.46,.42,.2,k===1?NOD:SOIL)}
  // THE CULMS. Fixed offsets, hashed heights: the tallest reaches the claimed h, the shortest 58% of
  // it, which is what makes a clump read as a clump and not as a comb.
  const at=[[0,0],[-.34,.3],[.36,-.26],[-.26,-.36],[.33,.33]]
  const dryOne=1+(n>>>3)%4                                         // which culm is the dead one
  const sheath=k=>k===(n>>>6)%5||k===(1+(n>>>9)%4)%5                // which two keep their sheath
  for(let k=0;k<5;k++){
   const [du,dv]=at[k]
   const cx=du*w*.86,cy=dv*l*.86
   const tall=k===0?1:.58+vary(n,k)*.33                            // the leader is always full height
   const top=h*tall
   const dead=k===dryOne
   const cw=Math.max(.11,w*(.075+vary(n,k+9)*.02))                 // a culm is 16-21 cm of the 2.2 m clump
   const col=dead?DRY:(vary(n,k+17)<.42?PAL:GRN)
   // the internodes, each one a box with the swollen node band at the top of it. Four to six, which
   // is where the segmenting stops reading at speed and starts costing frames for nothing.
   const segs=4+((n>>>(2*k))&1)+(vary(n,k+25)<.4?1:0)
   const foot=.1,seg=(top-foot)/segs
   // THE CANE IS NOT DRAWN WHERE THE LEAF IS OVER IT. The three leaf tiers and the hanging skirt are
   // w*.52 to w*.32 across and sit on the culm's own centre, so every node band inside one of them is
   // a 20 cm box inside a 90 cm one - and the node bands are only 10 cm tall, so a whole band can
   // disappear into a single tier. Seven of this model's nine buried boxes were node bands under the
   // leaf (tools/buried.mjs). The BANDS BETWEEN the tiers are 24 cm of open cane that you can see, so
   // this is not a case of dropping the top of the culm: it is dropping the three or four bands that
   // happen to fall where a tier is, and the arithmetic below says exactly which.
   const leafBase=top*.62, grow=(top-leafBase)/3
   const leaf=dead?[]:[[leafBase-.3,leafBase+.04],                 // the skirt under the lowest tier
    [leafBase,leafBase+.3],[leafBase+grow,leafBase+grow+.3],[leafBase+2*grow,leafBase+2*grow+.3]]
   const inLeaf=(a,b)=>leaf.some(([p,q])=>a>=p-1e-9&&b<=q+1e-9)
   for(let i=0;i<segs;i++){
    const z0=foot+seg*i, z1=foot+seg*(i+1)
    // a cane tapers: the top internode is about four fifths of the bottom one
    const tw=cw*(1-.2*i/segs)
    B(cx,cy,z0,tw,tw,(z1-z0)-.07,col)                              // the internode
    if(!inLeaf(z1-.08,z1+.02))
     B(cx,cy,z1-.08,tw*1.32,tw*1.32,.1,NOD)                        // the swollen node band
   }
   // THE SHEATH WRAPS THE BOTTOM INTERNODE AND IS MEASURED OFF IT. At .22 of the whole culm it was
   // longer than the bottom internode on a six-internode cane, so it closed over that internode AND
   // the node band at the top of it - and the leaf litter covers the first 12 cm, so between them the
   // two boxes had nothing showing at all (tools/buried.mjs found both on two of the five culms).
   // 62% of the internode it is wrapped round leaves the band proud at every number of segments.
   if(sheath(k)&&!dead)B(cx,cy,foot+.12,cw*1.5,cw*1.5,seg*.62,SHE)
   // THE LEAVES, top third only. Three tiers, each one a flat splayed mass whose reach is FIXED -
   // the hash picks which way the mass is pushed, never how far (trap 2).
   if(dead)continue
   for(let i=0;i<3;i++){
    const lz=leafBase+(top-leafBase)*i/3
    const spread=w*(.52-i*.1)                                      // narrower as it goes up
    const j=((n>>>(i+11))&1)?1:-1
    const tier=i===0?DK:i===1?MD:LT
    B(cx,cy,lz,spread,spread*.86,.3,tier)                          // the tier itself, over the culm
    // the spray filling between this tier and the next, offset AROUND a fixed radius so the
    // silhouette keeps its width while what fills it changes from clump to clump
    B(cx+j*spread*.3,cy-j*spread*.26,lz+.24,spread*.5,spread*.44,.26,i===2?LT:MD)
   }
   // the skirt of older leaf hanging under the lowest tier - what you actually see from a car, because
   // it is the part at windscreen height on a slope
   B(cx,cy,leafBase-.3,w*.4,l*.36,.34,DK)
  }
  // ONE DRY CANE LEANING OUT OF THE CLUMP, in three steps rather than a rotated box: cubey, and it is
  // the thing that says this stand has been here for years. Each step overlaps the one below it.
  {const j=(n>>>14&1)?1:-1
   // THE DRY CANE LEANED ITSELF INTO THREE PIECES FLOATING IN MID-AIR.
   // It stepped sideways w*.12 - 26 cm on a 2.2 m clump - between segments that are only 16 cm
   // wide, so no two of them ever touched, and it started at z=1.1, clear of the root mat that is
   // the whole reason five canes count as one object. Three sticks hanging in the air in a line.
   // Nothing could see it: the box count, the colours, the height and the footprint were all right,
   // and the sweep that finds one example of every model stepped over every chunk that has one.
   // A LEAN MUST STEP LESS THAN THE WIDTH OF WHAT IS LEANING, or it is not a lean, it is a gap.
   // 17.6 cm a segment against a 19 cm cane keeps 1.4 cm of overlap and still throws the top of the
   // cane 53 cm out of the clump, which is what you actually see.
   for(let i=0;i<3;i++)B(j*(w*.22+i*w*.08),l*.1,.06+i*1.25,.19,.19,1.44,DRY)}
  // two new shoots at the edge: short, fat, dark, and pointed - a bamboo shoot is a cone of sheaths
  for(const j of [-1,1]){
   const sx=j*w*.4,sy=-l*.34*j
   B(sx,sy,.02,.44,.42,.52,SHE)
   B(sx,sy,.5,.32,.3,.42,NOD)
   B(sx,sy,.88,.18,.18,.3,DK)
  }
  return true
 }

 if(t==='teaHouse'){
  // A TIMBER HOUSE WITH A DEEP UPSWEPT TILED ROOF, 6.8 m to the eaves on the 3.34 m storey pitch the
  // size table derives (city/world.js) - so it reads as the two floors it has, with the roof taking
  // it to about 9.4 m at the ridge. Parts you can name: the rammed-earth plinth and the step up to
  // it, the sill beam, the rendered ground-floor wall, four corner posts, the door and its lintel,
  // two shuttered windows, the beltcourse between the floors, the boarded upper storey, the balcony
  // deck and its rail, the deep eaves course, two stepped roof planes, the four upswept corner tips,
  // the ridge, two ridge-end finials, the stove flue, and the veranda with its two posts.
  //
  // THE UPSWEEP IS THE WHOLE POINT and it is done the only way a chunk mesh can do it: the corner
  // tips are separate boxes standing ABOVE the roof plane at each corner, not a curved surface. That
  // is what "more cubey, not less" means here - the silhouette breaks upward at the four corners and
  // reads as this country's roof from a distance, and up close it is four stacked slabs.
  const n=seedOf(o,s)
  const EAR='#8a7a5e',REN='#e8e0cf',TIM='#7a4f32',DRK='#5c3a24'
  const TIL='#3f4a52',TLL='#55646e',SHU='#c9b48a',RDG='#2f3840',DEK='#a89070'
  const j=(n&2)?1:-1                                               // which end the door and flue are
  const g=h*.5                                                     // the floor between the two storeys
  B(0,0,-.3,w*.98,l*.98,.52,EAR)                                   // the rammed-earth plinth
  B(j*w*.3,-l*.54,-.08,w*.3,.7,.3,EAR)                             // the step up onto it
  B(0,0,.2,w*.94,l*.94,.18,DRK)                                    // the sill beam the frame sits on
  B(0,0,.36,w*.9,l*.9,g-.36,REN)                                   // the rendered ground floor
  for(const a of [-1,1])for(const b of [-1,1])
   B(a*w*.44,b*l*.44,.3,.4,.4,g-.3,TIM)                            // four corner posts, proud of the render
  // the door, set into the long face, with its lintel over it
  B(j*w*.18,-l*.46,.36,1.5,.22,2.3,DRK)
  B(j*w*.18,-l*.47,2.62,1.9,.22,.3,TIM)
  // two shuttered windows on the same face, and one on each short end
  for(const a of [-1,1])B(a*w*.3,l*.46,1.3,1.5,.2,1.25,SHU)
  for(const a of [-1,1])B(a*w*.455,l*.1,1.4,.18,1.6,1.15,SHU)
  B(0,0,g-.26,w*.98,l*.98,.34,TIM)                                 // the beltcourse between the floors
  B(0,0,g+.08,w*.84,l*.84,h-g-.08,TIM)                             // the boarded upper storey
  for(let k=0;k<7;k++)B(0,0,g+.2+k*(h-g-.3)/7,w*.86,l*.86,.09,DRK) // the boarding courses themselves
  for(const a of [-1,1])B(a*w*.26,-l*.43,g+.7,1.4,.14,1.15,SHU)    // its shutters
  // THE BALCONY along the front: a deck proud of the wall, with a rail on its outer edge.
  // IT REACHES BACK TO THE WALL, which is not decoration - the first version drew the deck 0.57 m
  // clear of the storey it hangs off and the whole balcony came back as a separate object from the
  // house (tools/connected.mjs, union-find at 12 cm). The deck now spans from the upper storey's own
  // face (l*.42) outward, and every rail part stands within the deck's footprint rather than past it.
  B(0,-l*.46,g+.1,w*.8,.9,.16,DEK)                                 // the deck, from the wall outward
  B(0,-l*.5,g+.26,w*.8,.42,.1,DEK)                                 // its outer board, lipped over the edge
  B(0,-l*.5,g+.66,w*.8,.16,.12,TIM)                                // the handrail, over the same board
  for(let k=0;k<6;k++)B(-w*.33+k*w*.132,-l*.5,g+.26,.1,.14,.44,TIM) // and its balusters, deck to rail
  // THE ROOF: a deep eaves course standing well proud of the wall, then two stepped planes above it.
  // A tiled roof in this country overhangs by a metre and more, and the shadow under it is most of
  // what you read - so the eaves are the widest box on the model.
  B(0,0,h,w*1.18,l*1.3,.3,TIL)                                     // the eaves course, deepest overhang
  B(0,0,h+.28,w*1.04,l*1.12,.46,TLL)                               // the lower roof plane
  B(0,0,h+.72,w*.78,l*.82,.52,TIL)                                 // the upper roof plane
  B(0,0,h+1.22,w*.4,l*.44,.4,TLL)                                  // the plane under the ridge
  // THE FOUR UPSWEPT CORNER TIPS. Each one steps up and out at its own corner - two boxes, so the
  // flick reads rather than just being a thicker eave. They sit ON the eaves course, which is what
  // keeps them attached (RENOVATION.md: a part belongs to the face it sits on).
  for(const a of [-1,1])for(const b of [-1,1]){
   B(a*w*.56,b*l*.6,h+.26,1.1,1.1,.3,TLL)
   B(a*w*.6,b*l*.645,h+.5,.72,.72,.34,TIL)
  }
  B(0,0,h+1.56,w*.5,.8,.34,RDG)                                    // the ridge
  for(const a of [-1,1])B(a*w*.24,0,h+1.84,.44,.9,.42,RDG)         // a finial at each end of it
  // the stove flue, out of the rear slope and up past the ridge
  B(-j*w*.3,l*.2,h+.5,.72,.72,1.9,EAR)
  B(-j*w*.3,l*.2,h+2.3,.92,.92,.26,RDG)
  // THE VERANDA over the door, on two posts - the bit of the house you stand under in the rain. Its
  // roof runs back INTO the ground-floor wall (l*.5 with a 2.4 m depth reaches y=-3.3 against the
  // wall's -4.05) and the posts stand under that roof rather than outside it. Drawn the obvious way -
  // roof, posts and boards all out at l*.72 - the whole veranda was a second detached object, which
  // is the same fault the balcony above had and the reason both notes are here.
  B(j*w*.18,-l*.5,2.98,3.4,2.4,.26,TIL)                            // the veranda roof, into the wall
  for(const a of [-1,1])B(j*w*.18+a*1.4,-l*.56,.2,.26,.26,2.8,TIM) // its posts, under that roof
  B(j*w*.18,-l*.62,.1,3.2,1.1,.14,DEK)                             // and the boards you stand on
  return true
 }

 if(t==='karstTower'){
  // A LIMESTONE TOWER, the thing the whole zone is named for: a pale pillar standing straight out of
  // a flat valley floor, undercut at the bottom where the water has eaten it and shaggy with scrub on
  // every ledge. Guilin, in boxes. Parts you can name: the scree apron at the foot, the undercut
  // notch, the flared base, five stacked courses each stepped in and offset from the one below, the
  // vertical runnels down two faces, the cave mouth at the undercut, three vegetation ledges with
  // their scrub, two overhanging lips, the bare crest and the scrub cap on top of it.
  //
  // EVERY COURSE IS STEPPED BY A FIXED FRACTION AND OFFSET BY THE HASH WITHIN THAT STEP, never past
  // it: the tower leans differently from its neighbour while keeping the footprint its own cached box
  // says it has (RENOVATION.md, and tools/roofcut.mjs is what fails a model that does not).
  const n=seedOf(o,s)
  // WARM, NOT GREY. The first palette was a neutral stone grey and in the game a valley of them read
  // as a row of concrete apartment blocks - the silhouette was right and the colour was telling you
  // it was built. Limestone is buff: cream in the sun, ochre in the shade. Same eight colours, all of
  // them moved towards yellow, and the towers became rock.
  const PALE='#d8d0b6',MID='#c0b596',SHD='#a3977a',DEEP='#857963'
  const VEG='#4a7a46',DKV='#33602f',CREST='#e8e0c6',CAVE='#5e5443'
  const j=(n&2)?1:-1
  B(0,0,-.3,w*1.26,l*1.26,.5,SHD)                                  // the scree apron round the foot
  B(0,0,.1,w*1.04,l*1.02,.5,DEEP)                                  // the undercut: narrower than the base
  B(j*w*.3,-l*.46,.14,w*.44,.26,.42,CAVE)                          // the cave mouth in it, proud of the face
  B(0,0,.56,w*1.18,l*1.16,.44,MID)                                 // the flare the undercut carries
  // five courses, each stepped in and nudged within its own step
  // THE CREST IS PART OF THE HEIGHT, NOT A BOX INSIDE THE TOP COURSE. The five courses used to share
  // out the whole of h, so the top one ran to h+.06 and the bare crest - drawn at h-.34, narrower
  // than the course and wholly within it - was never on screen (tools/buried.mjs). A karst tower
  // narrows at the crest and nowhere else, which is what the paragraph below is about, and that only
  // reads if the crest is the thing on top. The courses stop 34 cm short of h now and the crest fills
  // it; the tower is exactly as tall as it was.
  const crest=.34,base=.96,run=h-crest-base
  for(let k=0;k<5;k++){
   const z0=base+run*k/5, z1=base+run*(k+1)/5
   // A TOWER, NOT A WEDDING CAKE. The first version stepped in by .13 a course - 1.06 down to .54 -
   // and in the game a valley of them read as a field of stacked concrete blocks tapering to a point.
   // A karst pillar is nearly vertical for most of its height and only gives up near the top, which
   // is .07 a course: 1.02 down to .74, with the crest above doing the rest of the narrowing.
   const sc=1.02-k*.07                                             // steps in as it rises
   const dx=(vary(n,k)-.5)*w*.07,dy=(vary(n,k+5)-.5)*l*.07         // the lean, inside the step
   B(dx,dy,z0,w*sc,l*sc,(z1-z0)+.06,k%2?MID:PALE)
   // the runnels: two shadowed grooves down the sunward face of each course
   for(const d of [-1,1])B(dx+d*w*sc*.3,dy-l*sc*.5,z0+.1,w*sc*.12,.14,(z1-z0)-.3,SHD)
   // a vegetation ledge on three of the five, each one over the course below it
   if(k<3){
    // The scrub stands on the ledge and OVER the face, which is what makes it visible from the
    // ground - the first version tucked it inside the course's own footprint and from a car the
    // tower read as bare rock with a few green pixels on it.
    // THE SCREE APRON HAS TO STAY THE WIDEST THING ON THE MODEL, and that is arithmetic rather than
    // taste. It is the one box here whose size no hash touches, so while it is the outermost the
    // model's drawn footprint is identical at every position - which is exactly what models.js
    // measured() caches and tools/roofcut.mjs fails a model for breaking. Pushed out to .44 the
    // scrub overtook it and the spread went to 0.377 m against a 0.375 m margin: a real clipping
    // fault, caught by this file's own instrument, not a rounding complaint. .30 keeps the furthest
    // scrub at 4.03 m against the apron's fixed 4.41 m with the lean at its worst.
    // AND SO DO THE LEDGE AND THE TUFT, which is the same sentence one line further down and was not
    // true of either of them. The ledge reached w*sc*.49 against a course whose own half-width is
    // w*sc*.50, and the second tuft reached w*sc*.43 against the course ABOVE it at w*sc*.475: both
    // sat inside the stone on every tower, which is four of karstTower's five buried boxes
    // (tools/buried.mjs). Both now reach w*sc*.53 - the SAME reach the scrub beside them already had,
    // so the furthest green on the model has not moved and the scree apron is still the widest thing
    // on it, which is the arithmetic the paragraph above is about.
    B(dx+j*w*sc*.32,dy+j*l*sc*.24,z1-.12,w*sc*.42,l*sc*.42,.24,DEEP)  // the ledge itself
    B(dx+j*w*sc*.3,dy+j*l*sc*.22,z1+.1,w*sc*.46,l*sc*.5,.6,k%2?VEG:DKV)  // and the scrub on it
    B(dx-j*w*sc*.38,dy-j*l*sc*.36,z1+.04,w*sc*.3,l*sc*.28,.4,DKV)    // a second tuft the other side
   }
   // an overhanging lip on two of them, which is what makes a karst tower read as undercut rather
   // than as a cone
   if(k===1||k===3)B(dx,dy,z1-.22,w*(sc+.1),l*(sc+.1),.26,SHD)
  }
  B(0,0,h-.34,w*.52,l*.5,.36,CREST)                                // the bare crest
  B(0,0,h-.02,w*.46,l*.42,.34,VEG)                                 // and the scrub cap that tops it
  B(j*w*.14,-j*l*.12,h+.2,w*.3,l*.28,.26,DKV)
  return true
 }

 if(t==='stoneLantern'){
  // A CARVED STONE LANTERN, 2.1 m - chest height on the 1.7 m player, which is what one actually is.
  // It is this country's street lamp: one stands at the head of every terrace path and three line the
  // approach to the tea village, and game.js lights the ones that carry a flame at night.
  //
  // Parts you can name: the buried foot and the grit rammed round it, the base plinth, three shaft
  // drums of different widths, the lotus bracket, the four corner posts of the fire box, the flame
  // standing in the gap between them, the two stepped roof slabs, the four roof corner lifts, the
  // finial, and the moss on its shaded side.
  //
  // THE FLAME IS NOT INSIDE THE FIRE BOX. A chunk mesh cannot subtract, so there is no hole to put
  // it in: the fire box is FOUR POSTS with gaps between them, and the flame stands in the gaps,
  // proud of the posts on two sides. Drawn the obvious way it is a box inside a box and invisible
  // from every angle, which is exactly how four models in this repo were built and shipped unseen.
  const n=seedOf(o,s)
  const STN='#9a9690',DK='#7a766e',LT='#b2aea6',PAL='#c4c0b6'
  const MOS='#6b7a4a',FLM='#ffd98a',CORE='#f6e6b4',GRT='#8d8880'
  const j=(n&4)?1:-1                                               // which side the moss is on
  B(0,0,-.16,w*.78,l*.76,.3,DK)                                    // the buried foot
  B(0,0,.08,w*.92,l*.9,.1,GRT)                                     // the grit rammed round it
  B(0,0,.16,w*.8,l*.78,.2,STN)                                     // the base plinth
  B(0,0,.34,w*.62,l*.6,.08,DK)                                     // the chamfer course off it
  // three shaft drums, each a different width - a shaft that is one box is a bollard
  const d0=.3+((n>>>5)&1)*.04
  B(0,0,.42,w*d0,l*d0,.38,STN)
  B(0,0,.78,w*(d0+.06),l*(d0+.06),.12,LT)                          // the collar between the drums
  B(0,0,.88,w*(d0-.02),l*(d0-.02),.34,STN)
  B(0,0,1.2,w*.46,l*.44,.14,PAL)                                   // the lotus bracket under the box
  // THE FIRE BOX: four corner posts, with the gaps between them being the light openings
  for(const a of [-1,1])for(const b of [-1,1])
   B(a*w*.28,b*l*.28,1.32,.2,.2,.42,STN)
  B(0,0,1.32,w*.68,l*.08,.42,DK)                                   // the two solid faces (the back and
  B(0,0,1.7,w*.68,l*.66,.08,DK)                                    // the front rail), and its ceiling
  // the flame, standing IN the gap and proud of the posts on both open faces, so it is seen
  B(0,0,1.42,w*.3,l*.86,.26,FLM)
  // ...and the CORE stands out of the flame on the same two open faces, for the same reason: at l*.50
  // inside a flame l*.86 long it was a box inside a box, invisible from every angle - the fault this
  // model's own comment is about, one box further in (tools/buried.mjs found it at every position).
  // At l*.94 its two ends are the brightest thing in the opening, where the eye goes.
  B(0,0,1.5,w*.18,l*.94,.16,CORE)
  // the roof: two stepped slabs with a lift at each corner, the same upward break as the tea house
  B(0,0,1.76,w*.96,l*.94,.14,PAL)
  B(0,0,1.88,w*.7,l*.68,.14,LT)
  for(const a of [-1,1])for(const b of [-1,1])B(a*w*.42,b*l*.41,1.86,.26,.26,.12,PAL)
  B(0,0,2,w*.3,l*.3,.1,STN)                                        // the neck of the finial
  B(0,0,2.06,w*.22,l*.22,.14,LT)                                   // and the jewel on top of it
  B(j*w*.4,0,.3,.1,l*.5,.6,MOS)                                    // the moss up its shaded side
  return true
 }

 return false
}
