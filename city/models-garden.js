// Gardens and roadside planting - rank 2 in the renovation order (city/catalogue.js, category "nature").
//
// The models this file is responsible for:
// tulipbed vergeBloom gardenBed hedgewreck roseArch planterRow
//
// All six are DRAWN HERE. The first four were CUT out of the files that place them - tulipbed out of
// city/tulips.js, vergeBloom out of city/models-planting.js, gardenBed out of city/civic.js
// furnishing(), hedgewreck out of city/verge.js - and the last two are new, placed by
// city/civic.js civicPlan() in the courtyard behind a block of flats.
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
// WHAT THESE SIX HAVE IN COMMON, and why they are worth more boxes than their size suggests
// (RENOVATION.md rule 2): every one of them stands at the EDGE OF A ROAD or in a courtyard you walk
// across, which is the one distance in this game where a model is seen from two metres. A flower bed
// read as a flat green slab with a flat yellow slab on top is fine at 60 m and is the single most
// obviously generated thing in the game at 2 m. So each one has individual blooms on individual
// stems, a bed EDGE rather than a painted rectangle, and something out of true - a leaning stake, a
// sprung boot lid, a panel knocked out of a hedge - because a garden nobody tends is a garden.
//
// TWO THINGS THAT MUST KEEP WORKING, both easy to break from in here:
//  - hedgewreck is in city/destruction.js's `leafy` set, so driving into it throws leaves
//    (leafBurst, drawn by city/happenings.js). That burst takes its colours from
//    models-planting.js shrubPalette() keyed on the wreck's own position, not from this file, so it
//    keeps working as long as the TYPE NAME stays 'hedgewreck'. Do not rename it.
//  - city/nightlife.js hangs five fairy lights over a gardenBed at z=.97 after dark. The bed's own
//    flowers are drawn up to .95 on purpose, so the lights sit just above the planting rather than
//    inside the soil.
// WHAT MOVING A MODEL INTO THIS FILE ACTUALLY CHANGES, beyond who edits it. Most of the net is
// wired to `city/models-*.js` BY FILENAME and sees nothing else: tools/connected.mjs builds its
// owner list out of those files only, and so does tools/modelsplit.mjs's five-to-ten palette check.
// A model that lives in the file that PLACES it - verge.js, civic.js, tulips.js, curb.js - is
// outside both. That is not theory: hedgewreck's rear bumper sat 1 cm clear of the body, so half of
// all wrecks in the world were TWO objects, and tulipbed drew a flat 33 m slab of earth down ground
// that falls a metre. Both had been there for as long as the models had, both were found the moment
// the branch landed in a models-*.js file, and neither is the sort of thing a box count ever shows.
// If you are deciding where to put a model: in here it is measured.
import {mix} from './region.js'
import {SORTS} from './tulips.js'

// A STABLE PER-POSITION HASH. Two beds on one path must not be identical (RENOVATION.md rule 4), and
// the variation has to depend on WHERE a thing is and never on WHEN: the chunk mesh is built once and
// kept, so Math.random() would be frozen at whatever it rolled on the frame that chunk was built -
// and a different arrangement on every reload, which makes a before/after dishonest (AUDIT.md,
// "Looking at a change"). World coordinates are multiples of a metre grid, so they go through mix():
// a hand-rolled hash ending in a multiply leaves the low bits unmixed and `% 4` reads exactly the
// bits a multiply can never carry down into. mix() hands back an UNSIGNED number, so every shift
// below is `>>>`, never a bare `>>` - that one goes negative on half of all positions and silently
// drops the box whose colour or size it chose.
const H=(o,k)=>mix(Math.imul(k,2654435761)|0,Math.round((o.x||0)*8),Math.round((o.y||0)*8))
// one hash, many independent decisions: each reads a different slice of its bits
const wob=(n,k,amp)=>(((n>>>k)%17)/8-1)*amp     // -amp..+amp in sixteenths, for nudging a part off true

// THE PALETTES. Soil and timber are shared across the file on purpose: a courtyard where the bed, the
// arch and the planters are made of three different timbers reads as a showroom, not as a garden.
const SOIL='#4d3626', EARTH='#5f4530', TIMBER='#a05b3b', TIMBER_LIT='#c98557', STONE='#b9ae99'
// Six bloom colours, so two beds beside each other flower differently. Same six as the roadside
// flowers used before they moved here, because the verge and the courtyard are one world.
const BLOOM=['#af92fc','#ffcf47','#fff3c5','#8066de','#f27a9a','#7fd0f2']

export function gardenModel(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m)

 // ------------------------------------------------------------------------------------------
 // TULIP BED. Five beds in every one of the 45 'Tulip fields' chunks, each 3.8 x 33 m and ankle
 // high, and you drive THROUGH them (block:false - ploughing a bulb field at seventy is the point).
 //
 // WHAT IT WAS: eight boxes in TWO colours - four flat leaf slabs with four flat bloom slabs on top,
 // one solid colour each. That is right about a bulb field from the far hedge, where you never see a
 // flower, and wrong about the one you are standing in, which is every bed on the roadside edge of
 // the field. Two colours is also below Robert's five-colour floor the moment the model is held to
 // it (tools/modelsplit.mjs section 5).
 //
 // WHAT IT IS NOW, part by part: a ridged bed of earth with a wheel rut down each side where the
 // grower's tractor runs, eight courses of leaf and bloom instead of four so the bed follows the
 // fall of the ground twice as closely, a lighter crest along the middle of the bloom where the sun
 // catches the open flowers, one course left BARE because a grower who lost a row of bulbs has a gap
 // in the block, three stems bolted and standing proud of the rest, a black irrigation hose lying
 // along one side, and a marker stake with the variety's board at the head of the row.
 if(t==='tulipbed'){
  const [bloom,leaf]=SORTS[(s||0)%SORTS.length]
  const n=H(o,0x7b1)
  const f=o.fall||[0,0,0,0,0]
  const WD=w||3.8, LN=l||33, half=LN/2
  // the ground's fall comes in five samples along the bed; read it at any t in 0..1
  const fallAt=u=>{const g=Math.min(3.999,Math.max(0,u*4)),i=g|0;return f[i]+(f[i+1]-f[i])*(g-i)}
  const leafDark=shade(leaf,-.16), bloomLit=shade(bloom,.2)
  const gap=2+(n>>>3)%5                       // which course lost its bulbs
  for(let c=0;c<8;c++){
   const u0=c/8,u1=(c+1)/8
   const y0=-half+u0*LN, y1=-half+u1*LN, yc=(y0+y1)/2
   const z=(fallAt(u0)+fallAt(u1))/2
   const nib=(n>>>(c+5))&3                    // every course a different width, so no edge is true
   // THE BED ITSELF IS CUT IN COURSES TOO, and that is not tidiness. The field falls up to a metre
   // along a 33 m bed, and the first version of this laid ONE flat slab of earth down its whole
   // length while the planting on top followed the ground - so the bed floated clear of the field at
   // the low end and was buried at the high end. A flat surface is a decision somebody makes for a
   // reason, never a shortcut the generator takes by default (AGENTS.md, GEOGRAPHY.md).
   B(0,yc,z-.06,WD+.3,y1-y0,.11,EARTH)                    // the bed ridged up out of the field
   // the tractor's wheel ruts down either side, one length of rut to two courses of bulbs. Centred
   // on the PAIR, not on the first of the two: centred on the course it is cut from, the first rut
   // ran 1.7 m off the end of the bed and into the verge.
   if(c%2===0)for(const k of [-1,1])
    B(k*(WD/2+.2),yc+(y1-y0)/2,fallAt(u1)-.04,.34,(y1-y0)*2-.7,.07,SOIL)
   B(0,yc,z+.05,WD-.08*nib,y1-y0,.16,c%2?leaf:leafDark)   // the leaf, two greens course by course
   if(c===gap){                                            // the row the grower lost
    B(0,yc,z+.2,WD-.9,y1-y0-.5,.05,SOIL)
    continue
   }
   B(0,yc,z+.2,WD-.5-.06*nib,y1-y0,.17,bloom)              // the block of flower
   if(c%2)B(wob(n,c+11,.18)*WD,yc,z+.33,WD*.42,y1-y0-.7,.07,bloomLit) // sun on the open crest
  }
  // THE BOLTED STEMS AND THE HOSE STAND ON THE BED'S SHOULDER, outside the planting rather than in
  // the middle of it, and that is the fall of the ground rather than tidiness. A stem reads its own
  // height off fallAt(u) while the course it stands in reads the MEAN of the course's two ends, so
  // on a bed that climbs they differ by half a course of fall - and a 26 cm stem cut in the middle
  // of a 17 cm block of flower with a sunlit crest over it was then sealed between the two, drawn
  // and never visible from any angle (tools/buried.mjs). The hose went the same way: at WD/2-.08 it
  // was inside the widest of the eight leaf courses and proud of the narrowest, so whether you could
  // see it came down to which width the hash rolled. Both now sit out where only the ridge of earth
  // is, which is also where a grower would put a hose and where the road can see them.
  for(let k=0;k<3;k++){                                    // three stems bolted above the block
   const u=.18+k*.3+((n>>>(16+k))%4)*.03
   const x=((n>>>(19+k))&1?1:-1)*(WD*.5+.08), y=-half+u*LN, z=fallAt(u)
   B(x,y,z+.2,.07,.07,.26,leafDark)
   B(x,y,z+.44,.17,.17,.13,k%2?bloom:bloomLit)
  }
  for(let k=0;k<4;k++)                                     // the irrigation hose along one edge
   B((WD/2+.1)*((n>>>23)&1?1:-1),-half+(k+.5)*LN/4,fallAt((k+.5)/4)+.04,.09,LN/4-.5,.08,'#2f3a33')
  const sy=-half+.4, sz=fallAt(0)                          // the stake at the head of the row
  B(wob(n,27,.4)+WD*.32,sy,sz+.02,.07,.07,.62,TIMBER)      // leaning, because a stake always is
  B(wob(n,27,.4)+WD*.32,sy,sz+.5,.3,.05,.2,'#efe7d2')      //   and the variety's board on it
  return true
 }

 // ------------------------------------------------------------------------------------------
 // VERGE BLOOM. 178 of them along the roadside, knee high, and the one model in this file the
 // player's bumper passes within a foot of on an ordinary drive. o.field is the flag the placers set
 // for an open field rather than a kerbside, where everything stands taller.
 //
 // WHAT IT WAS: 17 boxes - bare earth, five grass blades, a leaf, three flowers and a seed head.
 // WHAT IT IS NOW: the same plant with the rest of the verge round it. Parts: two scuffs of bare
 // earth, a low mat of foliage over them, eight grass blades of eight different heights, two broad
 // leaves lying flat, four flowers each on its own stem with an eye in the first, two buds that have
 // not opened, a stem gone to seed with its head, a dry stalk left from last year, and two petals
 // fallen on the soil.
 //
 // NOTHING REACHES FURTHER THAN IT USED TO, and that is deliberate rather than tidy: tools/sizes.mjs
 // measures how far a model draws at CAR HEIGHT against the box it claims, and foliage already sets
 // the ceiling of that check with vergeBloom among the leaders. Every new part below is inward or
 // upward. The spread is still sp = w/2 + .3.
 if(t==='vergeBloom'){
  const n=H(o,0x2b7)
  const p1=BLOOM[(n>>>3)%6],p2=BLOOM[((n>>>7)%5+1+(n>>>3)%6)%6]
  const gr=['#4f7f3a','#6b9c42','#8fb84c'],leafDk='#3f6b34',dry='#b3923f',eye='#f5d44a'
  const tall=o.field?1:.62
  const sp=(w||.5)*.5+.3, sq=(l||.5)*.5+.3
  // one clean rectangle of earth under every clump is the generated look again, so it is two
  // overlapping scuffs, both nudged by the hash, and smaller than the plant rather than a tray for it
  B(wob(n,24,.1)*sp,wob(n,27,.1)*sq,-.24,sp*1.15,sq*1.15,.26,SOIL)
  B(sp*.5,-sq*.45,-.21,sp*.6,sq*.5,.23,SOIL)
  B(wob(n,21,.12)*sp,wob(n,18,.12)*sq,.0,sp*.8,sq*.8,.05,gr[2])   // a mat of foliage over the scuff
  B(-sp*.42,sq*.3,.0,sp*.5,sq*.4,.07,gr[0])                       //   thicker on one side
  const blades=[]
  for(let k=0;k<8;k++){                                           // grass, no two blades the same
   const a=k*1.7+((n>>>(10+k%6))%4)*.4
   const bx=Math.sin(a)*sp*.92,by=Math.cos(a*.7)*sq*.92; blades.push([bx,by])
   B(bx,by,.02,.1,.1,(.18+((n>>>(14+k%5))%5)*.09)*tall+.1,gr[k%3])
  }
  // A STEM INSIDE A BLADE OF GRASS IS A PART PAID FOR TWICE AND SEEN ONCE, and no choice of radius
  // prevents it: the blades are laid out on sin(a) against cos(.7a), which is not a ring, so a blade
  // can land anywhere from the clump's edge to the middle of it. One .055 m flower stem was drawn
  // entirely inside a .1 m blade of the same green - 100% of its surface covered, on a plant placed
  // 178 times (tools/buried.mjs). Each stem is now turned on round the clump until it stands clear
  // of every blade, which is a rule about any two parts of this plant rather than about that one
  // stem, and the turn still comes from the hash, so the plant is the same plant every time it is
  // built in the same place.
  const clearOf=(x,y)=>blades.every(([bx,by])=>Math.abs(bx-x)>.12||Math.abs(by-y)>.12)
  const stand=(a0,rx,ry)=>{let a=a0,x=0,y=0
   for(let t=0;t<9;t++){x=Math.sin(a)*rx;y=Math.cos(a)*ry;if(clearOf(x,y))break;a+=.21}
   return [x,y]}
  B(sp*.45,-sq*.4,.01,sp*.55,sq*.45,.06,leafDk)                   // broad leaves flat on the ground
  B(-sp*.4,-sq*.3,.01,sp*.5,sq*.4,.05,leafDk)
  for(let k=0;k<4;k++){                                           // the flowers, each on its own stem
   const [x,y]=stand(k*2.3+(n>>>5)%5,sp*.84,sq*.84)
   const st=(.24+((n>>>(18+k))%5)*.07)*tall
   B(x,y,.02,.055,.055,st,gr[(k+1)%3])
   B(x,y,st,.2,.2,.11*tall+.05,k%2?p1:p2)
   if(!k)B(x,y,st+.11*tall+.05,.08,.08,.05,eye)                   //   and the eye of the first one
  }
  for(let k=0;k<2;k++){                                           // two buds that have not opened
   const [x,y]=stand(1.1+k*2.9+(n>>>9)%4,sp*.6,sq*.6)
   const st=(.16+((n>>>(22+k))%3)*.06)*tall
   B(x,y,.02,.05,.05,st,gr[k%3])
   B(x,y,st,.1,.1,.13*tall,k?p1:p2)
  }
  B(-sp*.68,sq*.6,.02,.05,.05,.3*tall,gr[1])                      // a stem gone to seed
  B(-sp*.68,sq*.6,.3*tall,.11,.11,.1,eye)                         //   and its seed head
  B(sp*.62,sq*.52,.02,.045,.045,.34*tall,dry)                     // last year's stalk, gone over
  B(sp*.62,sq*.52,.34*tall,.1,.1,.05,dry)
  // the petals have come down ON THE FOLIAGE, not under it: at z=0 they were beneath the mat, the
  // thicker patch and both broad leaves, so the two brightest small boxes in the model were drawn
  // and never visible from any angle (tools/buried.mjs). .07 is the top of the tallest of those
  // four, which is also the face the camera looks down on
  for(let k=0;k<2;k++)                                            // petals that have come down
   B(wob(n,29+k,.7)*sp,wob(n,25+k,.7)*sq,.07,.11,.09,.03,k?p1:p2)
  return true
 }

 // ------------------------------------------------------------------------------------------
 // GARDEN BED. The raised planter in the courtyard behind a block of flats - two to a court, and you
 // walk past them on the way in, so this is the closest-seen model in the file.
 //
 // WHAT IT WAS: NINE boxes in four colours - a solid block of timber, a solid block of green on top,
 // and seven flower heads floating over it. The green block is the tell: a planter is a BOX WITH
 // SIDES and soil inside, and drawn as a solid lump it reads as a bench somebody painted.
 //
 // WHAT IT IS NOW, part by part: four board sides mitred round the soil, a corner post at each end
 // standing proud of the boards, a capping rail along each long side to sit on, the soil itself with
 // a darker patch of fresh mulch, a stone edging course along the front at ground level, seven
 // blooms on seven stems in two colours with one slot left empty, three broad leaves between them,
 // and a leaning label stake with its board.
 if(t==='gardenBed'){
  const n=H(o,0x3c5)
  const WD=w||3.5, LN=l||.84, HT=h||.9
  const p1=BLOOM[(n>>>3)%6],p2=BLOOM[((n>>>9)%5+1+(n>>>3)%6)%6]
  const foliage='#42844d', foliageLit='#6cb257'
  const wall=.1, rim=HT*.52                                 // the boards come to just over half way
  // THE INNER REBATE IS GONE. It was a 2 cm plate of the same timber as the board box round it,
  // inset by a wall thickness on every side and set below the soil that covers it, so there was no
  // angle and no distance from which any part of it could be seen (tools/buried.mjs) - a part that
  // exists in a real planter and cannot exist in a mesh with no subtraction. The soil standing proud
  // of the boards is what says "box with sides" here, and it still does.
  B(0,0,0,WD,LN,rim,TIMBER)                                 // the long board each side...
  for(const k of [-1,1])B(k*(WD/2-wall/2),0,0,wall,LN,rim+.04,TIMBER_LIT)   // the end boards
  for(const k of [-1,1])for(const d of [-1,1])              // a corner post at each end, proud of them
   B(k*(WD/2-.09),d*(LN/2-.09),0,.18,.18,rim+.12+((n>>>(4+k+d))&3)*.02,TIMBER_LIT)
  for(const d of [-1,1])B(0,d*(LN/2-.07),rim+.02,WD-.4,.14,.07,TIMBER_LIT)  // the capping rail
  B(0,0,rim-.04,WD-wall*2.4,LN-wall*2.4,.14,EARTH)          // the soil, standing proud of the rebate
  B(wob(n,12,.5)*WD*.3,0,rim+.08,WD*.3,LN-.3,.05,SOIL)      // a patch of fresh mulch, darker than it
  B(0,-LN/2-.11,0,WD-.3,.22,.12,STONE)                      // the stone edging course at the front
  // The whole planting is kept under h: city/nightlife.js hangs five fairy lights at z=.97 after
  // dark, and they have to read as strung OVER the bed rather than buried in the flowers.
  const top=rim+.1, empty=1+(n>>>15)%7                       // one slot of seven planted up with nothing
  for(let k=0;k<7;k++){
   if(k===empty)continue
   const x=(k-3)*(WD/7.4)+wob(n,k+17,.05)*WD, y=wob(n,k+6,.22)*LN
   const st=.14+((n>>>(20+k))%4)*.03
   B(x,y,top,.07,.07,st,k%2?foliage:foliageLit)             // the stem
   B(x,y,top+st,.24,.24,.1,(k+((n>>>26)&1))%2?p1:p2)        // the flower on it
  }
  for(let k=0;k<5;k++)                                      // broad leaves between the stems
   B((k-2)*(WD/5.4),wob(n,k+23,.26)*LN,top,WD*.17,LN*.62,.06,k%2?foliage:foliageLit)
  const lx=WD*.38+wob(n,30,.1)*WD                           // the label stake, leaning as they do
  B(lx,LN*.2,top-.04,.055,.055,.28,TIMBER)
  B(lx,LN*.2,top+.18,.24,.04,.14,STONE)
  return true
 }

 // ------------------------------------------------------------------------------------------
 // THE CAR NOBODY CAME BACK FOR, down in the grass with the roof caved and the wheels gone. Every
 // country road has one, and it is the cheapest story in the game. It is also the one model here you
 // can DRIVE INTO: it is in city/destruction.js's `leafy` set, so hitting it throws leaves.
 //
 // WHAT IT WAS BEFORE ANYONE TOUCHED IT: seven boxes in three colours, and the nine in the world were
 // nine of the same car. It was then taken to about fourteen in city/verge.js - a sill, a caved roof,
 // headlamp holes, a bumper, a bare brake drum, a door and a bonnet with nettles in it - and that is
 // the version this one replaces.
 //
 // WHAT IS NEW HERE, part by part: a tail panel where the boot lock was (which is also what the rear
 // bumper now bolts to - at y=-2.3 against a 4.2 m body the old one was 1 cm clear of the car, so
 // half of all wrecks were TWO objects and tools/connected.mjs would have said so the moment this
 // model moved into a category file), the boot lid sprung open, two tail-light clusters and a number
 // plate hanging off one screw, a wheel arch at all four corners instead of one with a brake drum in
 // it, a crease line down each flank, the roof gutters, the side and rear glass gone green, rust
 // eaten through the bonnet, the exhaust hanging down, a spare wheel lying flat under the tail, and
 // three tufts of grass growing up through the sills.
 if(t==='hedgewreck'){
  const RUST=['#7a4a32','#6a5240','#5e4a3e'], hole='#3e342e', black='#262327'
  const glass='#7e9aa0', chrome='#9aa3ae', weed='#5f7a46', lamp='#a63a32'
  const n=H(o,0x1b3)
  const rust=RUST[(n>>>3)%3]
  B(0,0,.18,1.9,4.2,.8,rust)                               // the body
  B(0,0,.14,1.96,4.1,.2,RUST[(n>>>5)%3])                   // the sill, rotted out along the bottom
  for(const k of [-1,1])B(k*.96,0,.62,.06,3.6,.1,rust)     // the crease line down each flank
  B(0,-.3,.98,1.7,2,.5,rust)                               // the cabin, sitting low
  B(0,-.3,1.4,1.5,1.7,.08,hole)                            // the roof, caved in
  for(const k of [-1,1])B(k*.72,-.3,1.43,.1,1.7,.07,RUST[(n>>>17)%3]) // the roof gutters
  B(0,.74,1.04,1.5,.1,.36,glass)                           // the windscreen, gone to green glass
  for(const k of [-1,1])B(k*.86,-.3,1.06,.06,1.5,.3,glass) // and the side glass with it
  B(0,-1.26,1.06,1.3,.08,.32,glass)                        // the rear window
  // THERE IS NO INTERIOR, because a chunk mesh cannot cut a hole in a box. The steering wheel and
  // the seat back were drawn inside the cabin, and "a seat back, seen through the roof" was true of
  // the story and false of the screen: the caved roof is a solid dark box ON the cabin, not an
  // opening in it, so nothing inside the cabin is visible from any angle (tools/buried.mjs). They are
  // not moved out to the grass, because a steering wheel in the grass is a different story; the glass
  // that stands 4 cm proud of the cabin sides is what is left to look into, and it still reads.
  B(0,2.2,.5,1.5,.2,.4,hole)                               // where the grille was
  B(0,-2.2,.5,1.5,.2,.4,hole)                              // and the tail panel where the lock was
  for(const d of [-1,1])B(d*.95,1.2,.5,.1,.5,.4,hole)      // the headlamp holes
  for(const d of [-1,1])B(d*.56,-2.17,.62,.42,.16,.22,lamp)// the tail lights, lenses still in
  // The bumper is drawn on EVERY wreck - the door, the bonnet and the nettles are all decided by the
  // position, and with the bumper conditional too a wreck could come out at four colours.
  const be=((n>>>7)&1)?2.26:-2.26
  B(0,be,.26,1.8,.14,.18,chrome)                           // the bumper, hanging off one end
  B(wob(n,21,.5),be,.34,.56,.07,.19,chrome)                // with the plate on one screw under it
  for(const d of [-1,1])for(const e of [-1,1]){            // a wheel arch at each corner
   B(d*.7,e*1.6,.6,.5,.5,.5,hole)
   if(d>0&&e<0)B(d*.95,e*1.6,.5,.3,.3,.3,black)            //   and one bare brake drum, out past the arch
  }
  B(.3,1.0,.96,.5,.7,.06,hole)                             // rust eaten through the bonnet
  B(-.5,-1.95,.1,.12,.9,.12,RUST[(n>>>19)%3])              // the exhaust, hanging down
  if(((n>>>9)%3)===0)B(-1.1,.3,.5,.3,1.5,.9,rust)          // the door standing open
  if(((n>>>11)&1)){
   B(0,1.5,.95,1.6,1.3,.1,RUST[(n>>>13)%3])                // the bonnet up
   B(0,1.5,.6,1.1,1,.5,weed)                               // nettles in the engine bay
  }
  B(-1.2,-1.9+((n>>>15)%3)*.7,0,.66,.3,.66,black)          // the tyre somebody left beside it
  B(-.35,-1.85,0,.64,.64,.17,black)                        // the spare, lying flat under the tail
  for(const d of [-1,1])                                   // grass up through the sills
   B(d*.99,-.6+((n>>>(23+d))%3)*.8,0,.2,.5,.46,weed)
  B(0,2.02,0,.6,.3,.42,weed)                               //   and in front of the grille
  if(o.snow)B(0,-.3,1.5,1.44,1.64,.1,'#eef3f8')
  return true
 }

 // ------------------------------------------------------------------------------------------
 // ROSE ARCH - NEW. The way in through the planting at the end of a courtyard, between the two
 // garden beds (placed by city/civic.js civicPlan). 2.42 m to the top of the crown, so you walk
 // under it: a door is 2.1 m (RENOVATION.md rule 5).
 //
 // Parts: a stone flag you step onto, four posts, three lattice rails up each side, a head beam
 // along each side joining the posts, a two-step crown over them with three battens across it, a
 // rose trained up one post and over the crown, its leaves, seven blooms in two tones, and a petal
 // that has come down on the flag.
 //
 // EVERYTHING IS DRAWN INSIDE THE BOX THE ITEM CLAIMS, which matters more for this one than for
 // anything else in the file: at 2.42 m it is tall enough to count as an occluder, so city/third.js
 // fades it when it stands between you and the camera, and tools/roofcut.mjs holds the drawing to
 // the box the fade uses. Keep the crown at or under h and the beams inside w.
 if(t==='roseArch'){
  const n=H(o,0x4d9)
  const WD=w||2.2, LN=l||1, HT=h||2.42
  const post=.16, px=WD/2-post/2, py=LN/2-post/2-.06
  const rose=((n>>>5)&1)?['#e8537a','#f4a7bd']:['#d8434a','#f0948c']
  const leaf='#3f7a3c', stem='#5d7a3a'
  const head=HT-.36
  B(0,0,0,WD-.1,LN*.9,.06,STONE)                                  // the flag you step onto
  for(const k of [-1,1])for(const d of [-1,1])                    // the four posts
   B(k*px,d*py,0,post,post,head+((n>>>(7+k+d))&3)*.01,TIMBER_LIT)
  for(const k of [-1,1])for(let r=0;r<3;r++)                      // the lattice up each side
   B(k*px,wob(n,11+r,.06)*LN,.46+r*.6,.12,LN*.78,.08,TIMBER)
  for(const d of [-1,1])B(0,d*py,head,WD-.08,post,.14,TIMBER)     // a head beam along each side
  for(let k=0;k<3;k++)                                            // battens laid across the beams
   B((k-1)*(WD*.3)+wob(n,15+k,.04)*WD,0,head+.14,.14,LN*.92,.08,TIMBER)
  B(0,0,head+.22,WD*.62,LN*.9,.08,TIMBER_LIT)                     // the crown, stepped twice
  B(0,0,head+.3,WD*.3,LN*.9,HT-head-.3,TIMBER)
  const rx=((n>>>3)&1)?1:-1                                       // the rose, trained up ONE post
  B(rx*(px-.11),py*.2,.12,.07,.07,head-.1,stem)
  B(wob(n,19,.3),0,head+.16,WD*.6,.08,.07,stem)                   //   and in under the battens
  for(let k=0;k<4;k++)                                            // its leaves
   B(rx*(px-.13),wob(n,21+k,.3)*LN,.5+k*.5,.16,.2,.05,leaf)
  // The blooms: five climbing the post it is trained up, and two more resting on the outer ends of
  // the battens, clear of the crown - put over the middle of it they are drawn inside the timber.
  for(let k=0;k<7;k++){
   const up=k<5
   const x=up?rx*(px-.15):(k===5?-1:1)*WD*.42
   const y=up?wob(n,23+k,.34)*LN:wob(n,25+k,.3)*LN*.5
   const z=up?.66+k*.36:head+.22
   B(x,y,z,.2,.2,up?.16:.14,k%3?rose[0]:rose[1])
  }
  B(wob(n,29,.5),wob(n,27,.5)*LN*.5,.06,.12,.1,.03,rose[1])       // a petal on the flag
  return true
 }

 // ------------------------------------------------------------------------------------------
 // PLANTER ROW - NEW. The row of pots on a trestle along the far side of the same courtyard, where
 // a caretaker keeps what will not survive in the ground. Knee high, so it reads as pots rather than
 // as planting: four terracotta pots with their rims, soil in each, a head of leaves and a flower in
 // each - one of them dead to a bare stick - a watering can left at one end and a label board wired
 // to the frame.
 if(t==='planterRow'){
  const n=H(o,0x5e3)
  const WD=w||3.2, LN=l||.72, HT=h||.95
  const pot='#c4683f', rimC='#e08a57', foliage='#4e8f45', foliageLit='#7cbb55'
  const can='#7f9bb0', flower=BLOOM[(n>>>11)%6]
  // WEATHERED timber rather than the courtyard's TIMBER, and that is a fix rather than a flourish:
  // drawn in the bed's warm brown the whole model came out one orange object, trestle and pots alike,
  // which is RENOVATION.md rule 3 the wrong way round - the parts have to read as different things.
  const wood='#7a6248', woodLit='#9b8363'
  const shelf=HT*.34
  for(const k of [-1,1])B(k*(WD/2-.11),0,0,.2,LN*.72,shelf,wood)  // the trestle's end frames
  B(0,0,shelf-.1,WD,LN*.66,.1,woodLit)                            // the shelf board they carry
  B(0,-LN*.26,.08,WD-.5,.1,shelf-.2,wood)                         // a brace along the front
  B(0,LN*.24,shelf-.16,WD-.8,.08,.06,wood)                        //   and a rail along the back
  const dead=(n>>>13)%4                                           // one pot has nothing left in it
  for(let k=0;k<4;k++){
   const x=(k-1.5)*(WD/4.3), jy=wob(n,17+k,.08)*LN, ph=.28+((n>>>(3+k))&3)*.025
   const ptop=shelf+ph
   B(x,jy,shelf,.54,.54,ph,pot)                                   // the pot
   B(x,jy,ptop,.6,.6,.07,rimC)                                    //   and its rim
   B(x,jy,ptop+.03,.46,.46,.05,SOIL)                              // the soil in it
   if(k===dead){B(x,jy,ptop+.02,.07,.07,.24,wood);continue}        // the one that died back to a stick
   // NO STEM UNDER THE FOLIAGE. A 10 cm stem rising out of a 46 cm pan of soil with 46 cm of leaves
   // over it is enclosed by the rim below, the soil beside it and the leaves above: three of the four
   // were drawn and could never be seen from any angle (tools/buried.mjs), and there is no small move
   // that shows one - a potted plant is seen as leaves in a pot. The dead one keeps its stick because
   // a stick with nothing on it is the whole point of that pot, and it stands 16 cm clear of the soil.
   B(x+wob(n,21+k,.1),jy,ptop+.07,.46,.46,.13,k%2?foliageLit:foliage)  // the leaves
   B(x,jy,ptop+.17,.18,.18,.09,flower)                             //   and what it is flowering
  }
  B(WD/2-.34,LN*.1,shelf+.02,.32,.32,.3,can)                      // the watering can
  B(WD/2-.14,LN*.1,shelf+.24,.26,.09,.08,can)                     //   and its spout
  B(-WD/2+.32,-LN*.34,shelf-.3,.42,.05,.2,woodLit)                // the label board, wired on
  return true
 }

 return false
}

// A shade of a colour, for the two greens of one leaf and the sunlit crest of one bloom. The Mesher
// already darkens a box's SIDES, so this is never used to fake light on a face (RENOVATION.md rule
// 3) - only to get a second, related colour out of a palette the growers chose, so that a bed reads
// as rows of planting rather than as one flat block. It is a pure function of the hex string, so it
// costs nothing at build time and nothing per frame.
function shade(hex,by){
 const v=parseInt(hex.slice(1),16)
 const c=[v>>>16&255,v>>>8&255,v&255].map(x=>Math.max(0,Math.min(255,Math.round(x+255*by))))
 return '#'+c.map(x=>x.toString(16).padStart(2,'0')).join('')
}
