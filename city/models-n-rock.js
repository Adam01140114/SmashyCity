// NEW ROCK FORMATIONS - rank 2 in the renovation order (city/catalogue.js, category "nature").
//
// The models this file is responsible for:
// tor balanceRock dolmen screeFan cliffFace slotMouth limePavement rockShelter erraticTrain tiltedBeds
//
// All ten are NEW. Nothing has been cut or copied out of another file, so no name in here is claimed
// anywhere else - tools/typenames.mjs and tools/modelsplit.mjs are what hold that true, because two
// functions claiming one name is not an error, it is one of them silently never drawing again.
//
// WHERE THEY ARE PUT ON THE GROUND, because a model nobody places is a model nobody sees and
// tools/catalogue.mjs fails on it: city/hills.js puts four of them in every block of the terraced
// hill district west of the tram (the strips north and south of each block's houses, which is
// hillside and has always wanted rock in it), stepping through the ten from an index that moves with
// the chunk so no kind can be systematically absent from a sample of chunks; and city/mountain.js
// scatters them up the snow slopes of every massif, clear of the serpentine and the tunnel.
//
// Read RENOVATION.md before you change a shape. The short version: "more cubey" means MORE BOXES,
// each one a part you can NAME, never a smoother curve. Five to ten colours. Nothing perfectly flat,
// straight or uniform - vary by a hash of the position, never Math.random(), because the chunk mesh
// is built once and kept.
//
// WHY THESE TEN AND NOT TEN MORE BOULDERS. There were already fourteen ways of saying "rock" in this
// game - boulder, crag, basalt, mesa, butte, spike, seaStack, erratic, shalestep, naturalArch,
// hoodoos, karstTower, mesaRock, crystal - and every one of them is a MASS: something standing up out
// of the ground, wider at the bottom than the top, that you drive round. So the bar for a new one is
// not "a different lump", it is a DIFFERENT SILHOUETTE at forty metres a second:
//
//   tor          a pile of slabs that gets WIDER as it goes up. Every other stack in the game
//                narrows; this one overhangs, which is the one thing that reads as granite.
//   balanceRock  a mass on a waist. The block is wider than what holds it up and sits off to one
//                side of it, so the thing looks like it is about to go over.
//   dolmen       a flat lintel on legs with DAYLIGHT under it. A table, not a lump.
//   screeFan     a ground-hugging triangle spreading downhill from a notch, with a channel down the
//                middle. The only rock here whose shape is a PLAN rather than an elevation.
//   cliffFace    a long straight WALL. Ten metres of it in one axis and three in the other, so it
//                reads as a barrier along the road rather than as something beside it.
//   slotMouth    two walls that nearly touch, and a dark gap you can see into between them.
//   limePavement a cracked FLOOR: blocks of rock standing proud with black fissures between them.
//   rockShelter  a dark horizontal mouth under a jutting brow - a hole you look into, not a mass.
//   erraticTrain a LINE of stones getting smaller along a low bank. A row, not an object.
//   tiltedBeds   layers standing on the TILT: a sawtooth ramp climbing out of the ground. Everything
//                else bedded in this game is bedded flat.
//
// FOUR OF THE SUGGESTED ONES WERE DUPLICATES AND WERE NOT BUILT, which is worth writing down so the
// next agent does not spend the afternoon finding out again:
//   chimney stack     - a slender pillar is seaStack, karstTower and spike already, three times over.
//   columnar joints   - that is exactly what `basalt` is: a knot of upright cooling prisms.
//   boulder field     - a boulder with its scree is `boulder`; a field of them is the same silhouette
//                       repeated, which is what makes a landscape look generated.
//   split block       - `erratic` IS a split block, vein across both halves and all.
// The gaps those left are filled by screeFan, slotMouth, limePavement and tiltedBeds above.
import {mix} from './region.js'

// THE STONE. Every colour here is a different ROCK, not a shade of one: the Mesher already darkens a
// box's sides for us, so hand-shading a face only makes it look dirty (RENOVATION.md rule 3). Eight
// named beds per family and every model below draws all eight, which is how each one lands inside
// Robert's five-to-ten without anybody counting by hand.
//
// `pale` is new here - weathered limestone, for the pavement and the shelter. It is the one family
// that is lighter than the grass it stands on, which is the point: RENOVATION.md records five coast
// models that dissolved into the sand because their palette matched the ground. The hills are
// #7e9958 green and the mountains are snow, so a family is only allowed in a place it contrasts
// with - which is what `o.cold` below decides.
const STONE={
 grey :{body:'#8b8375',dark:'#6d675d',band:'#a0968a',cap:'#b6ac9c',crack:'#474440',scree:'#7e7669',moss:'#788b4a',vein:'#ded7c7'},
 slate:{body:'#6a6676',dark:'#504c5c',band:'#817b8e',cap:'#9a94a4',crack:'#332f3c',scree:'#5b5668',moss:'#6f8355',vein:'#d3ccdd'},
 clay :{body:'#a8562f',dark:'#833f27',band:'#c0703d',cap:'#d98f55',crack:'#52291f',scree:'#92512f',moss:'#7f8f46',vein:'#edc49e'},
 pale :{body:'#c3bda6',dark:'#9d987f',band:'#d6d0b6',cap:'#e8e2c8',crack:'#5c5a4c',scree:'#b2ab92',moss:'#7f9a4e',vein:'#f6f2de'},
}
const WARM=['grey','slate','clay','pale'],COLD=['slate','grey']

// A HASH OF WHERE IT STANDS, never Math.random(): the chunk mesh is built once and kept, so anything
// that depends on WHEN cannot work, and anything keyed on a position in metres has to go through
// mix() or the low bits it reads were never mixed at all (AUDIT.md, "Hashing a position").
const hashOf=o=>mix(7,Math.round(o.x*4),Math.round(o.y*4))^Math.imul((o.style|0)+1,2654435761)
// A SECOND MIX PER PART, rather than a different slice of one hash. This is the trap the header of
// city/models-landform.js records and it is squarely this file's: reading bit k of one 32-bit number
// runs out at bit 31, and JavaScript shifts MODULO 32, so a nine-course stack asking for bit 35
// silently gets bit 3 again and two courses move together for ever. Every model below has more
// nameable parts than a hash has bits - the tor alone wants a dozen - so every part re-mixes the hash
// with its own index instead of shifting further. It cannot run out and it cannot alias.
const bits=(n,k)=>(Math.imul(n^Math.imul(k+1,0x9e3779b1),0x85ebca6b)>>>13)>>>0
// a signed wobble in [-amp,amp] - the thing that stops anything being uniform (rule 4)
const vary=(n,k,amp)=>(((bits(n,k)&7)/7)-.5)*2*amp
const pick=(n,k,m)=>bits(n,k+777)%m
const rockOf=(o,n)=>{const f=o.cold?COLD:WARM;return STONE[f[pick(n,1,f.length)]]}

// WHICH SIDE OF THE BODY A PART IS ON. The 2D city paints in call order, so a ledge on the far side
// has to go down BEFORE the mass that hides it and one on the near side AFTER. (0,0) means "sitting
// on top", which always goes after. In 3D there is no canvas, every part draws once, and the depth
// buffer sorts them - which is why this reads `!m.c` first.
const after=(m,nx,ny)=>!m.c||(!nx&&!ny)||nx*m.ax+ny*m.ay>0
const around=(m,core,...parts)=>{
 for(const p of parts)if(!after(m,p[0],p[1]))p[2]()
 core()
 for(const p of parts)if(after(m,p[0],p[1]))p[2]()
}

// SCREE: a rock's own debris at its foot, returned as parts so each chip is ordered against the body
// by which side of it the chip is on.
//
// AT THE CORNERS OF THE COURSE IT FELL OFF, which is the second answer to this and the one that
// survives contact with ten different footprints. The first was the ring on one radius that every
// other rock file uses: the chip's distance clamped to the body's edge along its own bearing. That is
// right for a boulder, which is round at the foot, and wrong for everything in here - and it failed in
// BOTH directions at once. Clamp to a radius smaller than the body and every chip lands INSIDE it,
// where the base course swallows it whole: twenty-six buried chips across all ten models, every box
// count, colour count and height green, found only by a detector written for the purpose. Clamp wider
// and the chip stands in the grass on its own, which is tools/connected.mjs reporting the model in two
// pieces. And in between is not a number that exists, because the aprons, grit banks and fallen blocks
// these models bank against their own FACES reach further out than the base course on those faces and
// not on the others.
//
// The corners do not. Every one of those parts is centred on a face, so a chip hung on the corner of
// the base course touches that course and nothing else is out there to bury it - and scree really does
// collect in the re-entrant angles of a rock rather than in an even ring round it.
//
// hw and hl are the base course's own half-extents, so the chip's near face bites into it and the rest
// of the chip is outside: a chip of scree piles AGAINST a rock. Pass the course, not a fraction of w.
// A CHIP IS c WIDE AND c*.82 LONG, so how far it may hang off the corner is DIFFERENT on the two
// axes, and taking one figure for both is what put three chips of every ten models a few centimetres
// out of contact. The reach has to stay inside half the chip's own dimension on that axis, jitter
// included, or the chip is touching nothing - six centimetres short, on a four-metre rock, is a
// pebble hanging in the air and tools/connected.mjs reporting "3 separate pieces".
const cornerChips=(B,n,r,hw,hl,s,z=0)=>
 [[1,1],[-1,1],[1,-1],[-1,-1]].map(([nx,ny],k)=>{
  const c=s*(.46+(bits(n,k*3+40)&3)*.2),cl=c*.82
  const x=nx*(hw+c*.26)+vary(n,k*3+41,c*.12),y=ny*(hl+cl*.26)+vary(n,k*3+42,cl*.12)
  return [nx,ny,()=>B(x,y,z,c,cl,c*.62,k&1?r.scree:r.dark)]
 })

export function nRockModel(m,o){
 const {type:t,w,l,h}=o,B=m.box.bind(m)

 if(t==='tor'){
  // A TOR: the pile of slabs left standing when the soil was stripped off a granite boss, and the
  // only rock in this game that gets WIDER as it goes up. A boulder's tiers narrow and it reads as a
  // stack; a tor's slabs alternate wide and narrow so the thing overhangs on two levels, which is
  // what tells you at a glance it is granite weathered along its joints rather than a lump that
  // rolled here.
  //
  // Parts: the plinth of living rock it is still attached to, six slabs whose widths go wide-narrow-
  // wide so the pile overhangs twice, five joint shadows standing proud of the slabs either side of
  // them, the cap slab, the pale skin weathered off the cap, the split driven down one flank, a flake
  // peeling off another, two grit banks at the feet, the rain grooves worn across the cap, the moss
  // in the lee joint, and four chips of scree.
  //
  // EVERY PART IS PLACED OFF THE SLAB IT SITS ON. The thicknesses come off the hash, so a flake
  // pinned to h*.5 is flush on one tor and hanging in the air on the next - so sz[k] is slab k's foot
  // and fw[k] is how wide it is, worked out once, and everything reads them.
  const n=hashOf(o),r=rockOf(o,n)
  const d=Math.min(w,l),sc=Math.max(.26,Math.min(1.5,d/3.2))
  const slabs=6
  const fw=[.74,.92,.7,.98,.82,.64]                        // wide, narrow, wide: the two overhangs
  const plinth=Math.max(.2,h*.07),capH=Math.max(.24,h*.11)
  const bodyH=Math.max(.8,h-plinth-capH)
  const th=[0,1,2,3,4,5].map(k=>.8+(bits(n,k*2+3)&3)*.14)  // no two slabs the same thickness
  const sum=th.reduce((a,b)=>a+b,0)
  const sz=[],ox=[],oy=[]
  for(let k=0,z=plinth;k<slabs;k++){
   sz.push(z);ox.push(vary(n,k*5+9,d*.08));oy.push(vary(n,k*5+11,d*.08));z+=bodyH*th[k]/sum
  }
  sz.push(plinth+bodyH)
  const sx=pick(n,21,2)?1:-1,fy=pick(n,22,2)?1:-1
  const capX=ox[slabs-1]+vary(n,31,d*.05),capY=oy[slabs-1]+vary(n,33,d*.05)
  // the outermost face any slab reaches on the split's side - the split is hung off this, see below
  const faceX=[0,1,2,3,4,5].reduce((v,k)=>sx>0?Math.max(v,ox[k]+w*fw[k]*.5):Math.min(v,ox[k]-w*fw[k]*.5),sx>0?-1e9:1e9)
  const core=()=>{
   B(0,0,-.3,w*1.06,l*1.06,plinth+.3,r.dark)                                  // the plinth of living rock
   for(let k=0;k<slabs;k++)
    B(ox[k],oy[k],sz[k],w*fw[k],l*fw[k],sz[k+1]-sz[k]+.04,k&1?r.band:r.body)
   // THE JOINT SHADOWS. Drawn WIDER than the slabs either side of them so they stand proud on all
   // four faces - a joint drawn to the narrower slab's own width is a box sealed inside the wider one
   // and is never seen from any angle, which is the fault RENOVATION.md records four times over.
   for(let k=1;k<slabs;k++){
    const f=Math.max(fw[k-1],fw[k]),jt=Math.max(.1,bodyH*.045)
    B((ox[k-1]+ox[k])/2,(oy[k-1]+oy[k])/2,sz[k]-jt*.5,w*f+.1,l*f+.1,jt,r.crack)
   }
   B(capX,capY,sz[slabs]-.02,w*.62,l*.58,capH+.04,r.cap)                      // the cap slab
   B(capX,capY,sz[slabs]+capH-.02,w*.5,l*.46,Math.max(.07,capH*.3),r.vein)    // its weathered skin
   // THE SPLIT, driven down the face of the NARROW slab in the middle of the pile - placed off that
   // slab's own half-width, never off a fraction of w. A crack inset to a fifth of the width is a box
   // sealed inside every slab it passes and seen from nowhere, which is where this one started; set
   // flush with the narrow slab it stands in the recess the two wide slabs leave either side of it,
   // which is the only place on a tor where a joint can be seen at all.
   // FLUSH WITH THE PILE'S OWN WIDEST FACE, worked out from the slabs rather than from a fraction of
   // w, and that took three tries. Inset to a fifth of the width it was sealed inside every slab it
   // passed, seen from nowhere. Set flush with the NARROW slab in the middle it was still buried on
   // half of them, because each slab is shoved off centre by up to a third of a metre by its own
   // hash, so "the narrow slab's face" is not a fixed place and the wide slabs either side of it
   // swing across it. Flush with the outermost face any slab reaches, it is a dark line down the
   // face on the wide courses and stands clear in the recess on the narrow ones, on every tor.
   B(faceX-sx*(Math.max(.12,w*.06)*.5-w*.01),oy[2],sz[1],Math.max(.12,w*.06),l*.44,sz[4]-sz[1],r.crack)
  }
  around(m,core,
   [sx,0,()=>{                                                                // the flake peeling off
    // THE FLAKE HUNG OFF A FACE THAT IS NOT WHERE IT THOUGHT IT WAS - the same hashed-offset trap
    // the lichen note below describes, and it left the flake FLOATING, detached from the tor, on
    // one hash in sixteen. The x here was sx*(w*fw[3]*.5 + w*.03): three per cent of w inside slab
    // 3's face, but only if slab 3 were centred. It is not - ox[3] shoves it up to 8% of d off
    // centre, and when that push goes away from the flake's side the overlap is gone and the flake
    // is a slab of granite standing in mid-air beside the rock. A model whose own comment says it
    // is "the plinth of living rock it is still attached to" came apart.
    // Hang it off ox[3], the slab's ACTUAL centre, exactly as the slab itself is drawn. The rule,
    // for the third time in this file: anything placed against a hashed part must read that part's
    // hash, never a fraction of w.
    B(ox[3]+sx*(w*fw[3]*.5+w*.03),oy[3]+l*.1,sz[2],w*.12,l*.4,sz[4]-sz[2],r.band)
    B(ox[3]+sx*(w*fw[3]*.5+w*.05),oy[3]+l*.1,sz[2]-.1,w*.14,l*.3,Math.max(.14,bodyH*.1),r.dark)}],
   // the grit banked at two feet. Kerb-low and close in on purpose: it reaches outside the box the
   // item claims, and anything TALL out there is something you drive through (tools/sizes.mjs).
   [-sx,fy,()=>B(-sx*(w*.5+sc*.1),fy*l*.12,-.06,w*.2,l*.62,.16+sc*.1,r.scree)],
   [0,-fy,()=>B(vary(n,41,w*.1),-fy*(l*.5+sc*.1),-.06,w*.5,l*.18,.14+sc*.09,r.scree)],
   [0,0,()=>{
    // the rain grooves, worn across the cap and drawn ON it - the camera looks DOWN, so the top of a
    // rock is the face that reaches the screen
    B(capX-w*.1,capY,sz[slabs]+capH+Math.max(.07,capH*.3)-.02,w*.4,Math.max(.08,l*.05),.06,r.crack)
    B(capX+w*.08,capY-l*.12,sz[slabs]+capH+Math.max(.07,capH*.3)-.02,w*.34,Math.max(.07,l*.04),.05,r.crack)
    // and the lichen, on the cap's own weathered skin beside the grooves. It was on the strip of slab
    // 3 that slab 4 leaves bare, which is a strip whose width is the DIFFERENCE of two hashed offsets:
    // on the tors where those two offsets went the same way there was no strip and the lichen was
    // inside the slab above it. The top of the cap is the one surface on a tor nothing can cover.
    B(capX+w*.12,capY+l*.14,sz[slabs]+capH+Math.max(.07,capH*.3)-.02,w*.16,l*.18,.04+sc*.03,r.moss)}],
   ...cornerChips(B,n,r,w*.53,l*.53,sc))
  return true
 }

 if(t==='balanceRock'){
  // A BALANCING ROCK: a block the weather has undercut until it stands on a waist narrower than
  // itself, and sits off to one side of that waist so it looks like it is going over. The WAIST is
  // the whole model - everything else in this category is widest at the ground - and the dark pinch
  // under the block is what makes the eye read "this is about to fall" from a moving car.
  //
  // Parts: the apron of waste round its foot, two plinth tiers, the neck, the shim stone jammed in
  // the contact, the dark pinch where the block only just meets it, three courses of the block itself
  // with its cap, the quartz vein across the block, the prop stone wedged under the overhanging end,
  // the slice that has already come off the lee face leaning on the plinth, a grit bank, moss on the
  // plinth, and four chips of scree.
  const n=hashOf(o),r=rockOf(o,n)
  const d=Math.min(w,l),sc=Math.max(.3,Math.min(1.5,d/3))
  const apron=Math.max(.22,h*.06)                          // its TOP is where everything else starts
  const p1=Math.max(.3,h*(.12+pick(n,3,3)*.02)),p2=Math.max(.26,h*(.1+pick(n,4,3)*.02))
  const neckH=Math.max(.3,h*(.1+pick(n,5,3)*.02)),shim=Math.max(.14,h*.05),pinch=Math.max(.16,h*.05)
  // WHERE THE BLOCK'S UNDERSIDE LANDS, counted from the apron's top like everything else in the
  // stack. Left as p1+p2+neckH+shim+pinch it is the apron's own thickness too low, which drops the
  // block onto the pinch and the shim and seals both of them inside it - and the pinch is the part
  // this whole model exists for.
  const bz=apron-.04+p1+p2+neckH+shim+pinch
  const bh=Math.max(.9,h-bz)                               // and how deep it is
  const dir=pick(n,6,2)?1:-1
  const bx=dir*w*(.17+pick(n,7,3)*.02)+vary(n,8,w*.02)     // the block, shoved off the waist
  const by=vary(n,9,l*.08)
  const core=()=>{
   B(0,0,-.3,w*1.04,l*1.04,apron+.3,r.scree)                                  // the apron of waste
   B(vary(n,11,w*.02),vary(n,12,l*.02),apron-.04,w*.66,l*.68,p1+.04,r.body)    // the plinth, two tiers
   B(vary(n,13,w*.03),vary(n,14,l*.03),apron-.04+p1,w*.54,l*.56,p2+.04,r.band)
   B(vary(n,15,w*.02),0,apron-.04+p1+p2,w*.3,l*.32,neckH+.04,r.dark)           // the neck
   B(0,0,apron-.04+p1+p2+neckH,w*.38,l*.4,shim+.03,r.vein)                     // the shim stone in the contact
   // THE PINCH: drawn NARROWER than the shim under it and far narrower than the block over it, so it
   // is a dark waist visible from every side rather than a box sealed inside either of them
   B(bx*.2,0,apron-.04+p1+p2+neckH+shim,w*.22,l*.24,pinch+.03,r.crack)
   B(bx,by,bz,w*.82,l*.78,bh*.44,r.body)                                      // the block itself
   B(bx+vary(n,17,w*.03),by,bz+bh*.44,w*.76,l*.72,bh*.34,r.dark)
   B(bx,by,bz+bh*.42,w*.86,l*.26,Math.max(.1,bh*.09),r.vein)                  // the vein across it
   B(bx+vary(n,19,w*.03),by,bz+bh*.78-.02,w*.6,l*.56,bh*.22+.04,r.cap)        // and its cap
  }
  around(m,core,
   [dir,0,()=>{                                                               // the prop stone, under the overhang
    B(bx+dir*w*.3,by+l*.18,apron-.04,w*.15,l*.17,bz-apron-.04+.06,r.dark)
    B(bx+dir*w*.3,by+l*.18,apron-.04,w*.19,l*.21,Math.max(.14,h*.05),r.scree)}],
   [-dir,0,()=>{                                                              // the slice off the lee face
    B(-dir*w*.42,vary(n,21,l*.14),apron-.04,w*.2,l*.34,p1+p2+neckH*.6,r.band)
    B(-dir*w*.46,vary(n,21,l*.14),apron-.04+p1+p2+neckH*.6,w*.16,l*.26,Math.max(.14,h*.06),r.cap)}],
   [0,1,()=>B(vary(n,23,w*.1),l*.5+sc*.1,-.06,w*.44,l*.18,.14+sc*.1,r.scree)],  // the grit bank
   [0,0,()=>{
    B(-dir*w*.22,-l*.24,apron-.04+p1-.02,w*.18,l*.2,.05+sc*.03,r.moss)
    B(bx-dir*w*.2,by+l*.2,bz+bh*.78+bh*.22,w*.16,l*.18,.05+sc*.03,r.moss)}],   // and the moss on top
   ...cornerChips(B,n,r,w*.52,l*.52,sc*.85))
  return true
 }

 if(t==='dolmen'){
  // A DOLMEN: three standing stones with a capstone laid across them, and DAYLIGHT UNDER IT. Nothing
  // else in this category has a horizontal lintel on legs - a natural arch is two piers and a thick
  // stepped span, three times the height and read as a gateway - and the gap is made the only way a
  // chunk mesh allows: by NOT DRAWING anything there. A dark box in the chamber would be sealed
  // inside the stones round it and seen from nowhere (RENOVATION.md, the lava tube's skylight).
  //
  // Parts: the mound of till it was raised on, three uprights each with a chock stone packed at its
  // foot, the capstone and the pale skin weathered off its top, the packing stone wedged under one
  // bearing, the fourth upright that has already fallen, the crack across one leg, lichen on the
  // capstone, moss at a foot, and four chips of scree.
  const n=hashOf(o),r=rockOf(o,n)
  const d=Math.min(w,l),sc=Math.max(.3,Math.min(1.5,d/3))
  const mound=Math.max(.2,h*.09)
  const capT=Math.max(.3,h*(.16+pick(n,3,3)*.02))
  const legH=Math.max(.6,h-capT-mound-.04)                  // the uprights, under the slab
  const SPOT=[[-.3,-.28],[.3,-.24],[-.04,.3]]              // three of four corners: the fourth is open
  const beds=['body','dark','band']
  const core=()=>{
   B(0,0,-.3,w*1.08,l*1.08,mound+.3,r.scree)                                  // the mound of till
   SPOT.forEach(([fx,fy],k)=>{
    const x=fx*w+vary(n,k*4+5,w*.03),y=fy*l+vary(n,k*4+6,l*.03)
    const lh=legH*(1-(bits(n,k*4+7)&3)*.015)
    B(x,y,mound-.04,w*.24,l*.26,lh+.04,r[beds[k]])                             // the upright
    B(x+vary(n,k*4+8,w*.04),y,mound-.04,w*.32,l*.34,Math.max(.14,h*.06),r.dark) // its chock stone
   })
   const cz=mound-.04+legH
   B(vary(n,21,w*.02),vary(n,22,l*.02),cz-.03,w*.94,l*.88,capT+.03,r.cap)     // THE CAPSTONE
   B(vary(n,21,w*.02),vary(n,22,l*.02),cz+capT-.02,w*.8,l*.74,Math.max(.08,capT*.26),r.vein)
   B(SPOT[2][0]*w,SPOT[2][1]*l,cz-Math.max(.1,h*.05),w*.3,l*.3,Math.max(.12,h*.055),r.band)  // the packing stone
   B(SPOT[0][0]*w,SPOT[0][1]*l+l*.14,mound-.04+legH*.3,Math.max(.08,w*.05),l*.1,legH*.5,r.crack)  // the crack in a leg
  }
  const fx=pick(n,31,2)?1:-1
  around(m,core,
   [fx,-1,()=>{                                                               // the fourth stone, fallen
    B(fx*w*.42,-l*.42,mound-.04-.04,w*.26,l*.3,Math.max(.3,h*.14),r.body)
    B(fx*w*.42,-l*.42,mound-.04+Math.max(.3,h*.14)-.02,w*.2,l*.24,Math.max(.1,h*.05),r.cap)}],
   [0,0,()=>{
    B(vary(n,33,w*.2),vary(n,34,l*.18),mound-.04+legH+capT+Math.max(.08,capT*.26)-.02,w*.2,l*.22,.05+sc*.03,r.moss)
    B(SPOT[1][0]*w+w*.17,SPOT[1][1]*l,mound-.02,w*.16,l*.18,.05+sc*.03,r.moss)}],
   ...cornerChips(B,n,r,w*.54,l*.54,sc*.8))
  return true
 }

 if(t==='screeFan'){
  // A SCREE FAN: everything that has already come off a notch in a low crag, spread out below it. The
  // only model in this category whose shape is a PLAN rather than an elevation, and therefore the one
  // where RENOVATION.md's doormat trap bites hardest - the player's camera looks DOWN, so a flat fan
  // on flat ground is a grey triangle painted on the grass. The relief IS the model: the waste stands
  // 95 cm at the head and 35 cm at the toe, with a channel cut down the middle 30 cm BELOW the lobes
  // either side of it and levees standing 70 cm along both edges, which is a shadow you can read from
  // a car.
  //
  // Parts: two cheeks of crag at the head with the notch between them, a quartz stringer in one
  // cheek, four terraces of waste in two lobes each stepping down and spreading out, the channel
  // floor between the lobes, two levees along the outer edges, three sorted blocks at the toe where
  // the biggest stones roll furthest, the apron of fines beyond them, moss on a levee, and four
  // chips of scree.
  const n=hashOf(o),r=rockOf(o,n)
  const sc=Math.max(.3,Math.min(1.5,Math.min(w,l)/5))
  const chan=Math.max(.62,w*.11)
  const steps=4
  const headH=Math.max(.9,h*(.5+pick(n,3,3)*.03))          // the waste at the head of the fan
  const cheekH=Math.max(1.1,h-Math.max(.2,h*.08))          // and the crag it came out of
  const yOf=k=>l*(.3-k*.19)+vary(n,k+5,l*.02)              // terrace k's line down the fan
  const wOf=k=>w*(.4+k*.17)-Math.abs(vary(n,k+9,w*.02))    // and how far it has spread by then
  const tOf=k=>Math.max(.34,headH*(1-k*.2))                // and how deep it still is
  const core=()=>{
   for(const s of [-1,1]){                                                    // the cheeks of the notch
    B(s*w*.26,l*.42,0,w*.3,l*.17,cheekH,s>0?r.body:r.dark)
    B(s*w*.26,l*.42,cheekH,w*.34,l*.2,Math.max(.2,h*.09),r.cap)               // and the cap on each
   }
   B(w*.26,l*.42+l*.085,cheekH*.42,w*.22,Math.max(.1,l*.05),Math.max(.12,cheekH*.14),r.vein)  // the stringer
   for(let k=0;k<steps;k++){                                                  // the waste, in two lobes
    const y=yOf(k),ww=wOf(k),half=(ww-chan)/2,cx=(chan+half)/2
    for(const s of [-1,1])
     B(s*cx,y,0,half,l*.23,tOf(k)+(s>0?vary(n,k*3+13,.05):vary(n,k*3+14,.05)),k&1?r.band:r.body)
   }
   // THE CHANNEL. Lower than the lobes either side of it on purpose - that is what a channel is -
   // and drawn as its own floor rather than as a notch taken out of them, because a chunk mesh has
   // no subtraction. It touches both lobes along its whole length, so the fan stays one object.
   B(0,yOf(1)+l*.02,0,chan,l*.92,Math.max(.3,headH*.3),r.crack)
   for(const s of [-1,1])                                                     // the levees along the edges
    B(s*(wOf(steps-1)*.5-w*.03),yOf(2)-l*.04,0,Math.max(.22,w*.07),l*.66,Math.max(.5,headH*.72),r.cap)
  }
  around(m,core,
   [0,-1,()=>{                                                                // the sorted blocks at the toe
    for(let k=0;k<3;k++){
     const bx=(k-1)*w*.24+vary(n,k*2+21,w*.04),bs=.55+(bits(n,k*2+22)&3)*.16
     B(bx,-l*(.36+k%2*.05),0,sc*bs*1.1,sc*bs,sc*bs*.9,k&1?r.dark:r.body)
     B(bx,-l*(.36+k%2*.05),sc*bs*.9,sc*bs*.8,sc*bs*.7,Math.max(.1,sc*bs*.22),r.band)
    }
    B(vary(n,29,w*.08),-l*(.5+sc*.04),-.04,w*.72,l*.16,.18+sc*.1,r.scree)}],  // the apron of fines
   [0,0,()=>B(wOf(steps-1)*.5-w*.03,yOf(2)+l*.14,Math.max(.5,headH*.72)-.02,Math.max(.2,w*.06),l*.2,.1+sc*.1,r.moss)],
   // THE CHIPS GO WHERE THE WASTE IS, which on a fan is outside the levees and beyond the toe. Not
   // round the outline: a fan is OPEN at its head - the notch between the two cheeks is the whole
   // point of it - so a chip at an upper corner stands in the grass on its own.
   ...[-1,1].map((sdx,k)=>{const c=sc*(.5+(bits(n,k*3+40)&3)*.18)
    return [sdx,0,()=>B(sdx*(wOf(steps-1)*.5+c*.3),yOf(2)+vary(n,k+45,l*.1),0,c,c*.86,c*.7,k?r.scree:r.dark)]}),
   ...[-1,1].map((sdx,k)=>{const c=sc*(.42+(bits(n,k*3+46)&3)*.18)
    return [sdx,-1,()=>B(sdx*w*(.2+k*.08),-l*(.5+sc*.04)-c*.26,-.04,c,c*.84,c*.66,k?r.dark:r.scree)]}))
  return true
 }

 if(t==='cliffFace'){
  // A CLIFF FACE: a length of sheer bedded rock, long in w and shallow in l, so it reads as a WALL
  // running along beside the road rather than as an object sitting next to it. That is the whole
  // difference from `shalestep`, which is the same rock weathered the opposite way - a shale shelf
  // steps BACK as it climbs and reads as a staircase; this is sheer and reads as a barrier.
  //
  // Parts: the footing course, eight beds with two soft partings weathered back between them, the
  // caprock standing proud of the bed under it, the ledge along the face with the undercut beneath
  // it, the chimney groove driven up one end, a buttress rib standing out of the wall with its own
  // cap, the rubble apron along the foot, a block that has come down and lies at the foot, the scrub
  // growing out of the chimney, moss on the ledge, and four chips of scree.
  //
  // A PARTING IS NARROWED IN DEPTH ONLY. The bed table in city/models-landform.js insets both axes,
  // which is right for a 16 m mesa and wrong for a 10 m wall: 10% of the run is a metre bitten out of
  // each END of the cliff, which turns a wall into a row of blocks. So the inset is applied to l.
  const n=hashOf(o),r=rockOf(o,n)
  const run=Math.max(w,l),dep=Math.min(w,l),sc=Math.max(.3,Math.min(1.6,dep/3))
  const BEDS=[[.16,'body',0],[.05,'crack',.12],[.15,'dark',0],[.14,'band',0],
              [.05,'crack',.1],[.16,'body',0],[.13,'dark',0],[.16,'band',0]]
  const foot=Math.max(.24,h*.06),capH=Math.max(.26,h*.08)
  const wallH=Math.max(1,h-foot-capH)
  const zOf=[],fOf=[]
  {let z=foot
   BEDS.forEach(([f,,inset],k)=>{zOf.push(z);fOf.push(1-inset-Math.abs(vary(n,k+3,.025)));z+=wallH*f})
   zOf.push(foot+wallH)}
  const face=pick(n,21,2)?1:-1                             // which side of it is the open face
  const lz=zOf[2]+(zOf[3]-zOf[2])*.4,lT=Math.max(.22,wallH*.1)  // the ledge, off bed 2
  const gx=w*(pick(n,22,2)?.3:-.3)                         // and where the chimney runs up
  const core=()=>{
   B(0,0,-.26,w*1.02,l*1.04,foot+.26,r.dark)                                  // the footing course
   BEDS.forEach(([f,kind],k)=>
    B(vary(n,k+31,w*.012),vary(n,k+41,l*.02),zOf[k],w*(1-Math.abs(vary(n,k+51,.015))),l*fOf[k],wallH*f+.05,r[kind]))
   B(vary(n,61,w*.01),vary(n,62,l*.02),zOf[8]-.03,w*.92,l*1.1,capH+.03,r.cap)  // the caprock, proud of the bed under it
   B(vary(n,61,w*.01),vary(n,62,l*.02),zOf[8]+capH-.02,w*.78,l*.9,Math.max(.08,capH*.28),r.band)
   // THE CHIMNEY GROOVE, standing proud of the face rather than cut into it: a chunk mesh has no
   // subtraction, so a groove drawn flush inside the wall is a box nobody ever sees
   B(gx,face*(l*.5-.04),zOf[1],Math.max(.12,w*.05),.26,zOf[7]-zOf[1],r.crack)
   // the calcite seam filling one of the soft partings. Drawn to the FULL wall's depth, not to the
   // parting's: a parting is weathered back, so a seam at the parting's own depth is sealed inside the
   // hard beds either side of it and seen from nowhere. A hard seam in a soft bed stands proud.
   B(vary(n,65,w*.1),vary(n,62,l*.02),zOf[4]+wallH*.008,w*.44,l*1.06,Math.max(.1,wallH*.05),r.vein)
  }
  const rx=w*(pick(n,23,2)?-.26:.22)
  around(m,core,
   [0,face,()=>{                                                              // the ledge and its undercut
    B(vary(n,71,w*.06),face*(l*.5+.12),lz,w*.58,.42,lT,r.band)
    B(vary(n,71,w*.06),face*(l*.5+.05),lz-Math.max(.14,wallH*.07),w*.5,.3,Math.max(.14,wallH*.07),r.crack)
    B(rx,face*(l*.5-.02),foot,w*.14,.38,wallH*.62,r.body)                     // the buttress rib
    B(rx,face*(l*.5-.02),foot+wallH*.62,w*.18,.46,Math.max(.18,h*.04),r.cap)  // and its cap
    B(gx,face*(l*.5+.06),zOf[7],Math.max(.18,w*.06),.3,.3+sc*.16,r.moss)}],   // the scrub in the chimney
   // the rubble apron along both feet. Kerb-low and close in on purpose - it reaches outside the box
   // the item claims, and anything TALL out there is something you drive through (tools/sizes.mjs).
   [0,-face,()=>B(vary(n,73,w*.06),-face*(l*.5+sc*.06),-.06,w*.76,l*.2,.16+sc*.1,r.scree)],
   [face,face,()=>{                                                           // the block that came down
    B(w*(.36+pick(n,24,2)*.04),face*(l*.5+sc*.06),-.04,w*.16,l*.3,Math.max(.4,h*.16),r.dark)
    B(w*(.36+pick(n,24,2)*.04),face*(l*.5+sc*.06),Math.max(.4,h*.16)-.04,w*.12,l*.22,Math.max(.12,h*.05),r.cap)}],
   [0,0,()=>B(vary(n,71,w*.06)+w*.1,face*(l*.5+.12),lz+lT-.02,w*.2,.3,.05+sc*.03,r.moss)],
   ...cornerChips(B,n,r,w*.51,l*.52,sc*.8))
  return true
 }

 if(t==='slotMouth'){
  // THE MOUTH OF A SLOT CANYON: two walls of the same bed that the water has cut apart, standing a
  // metre from each other, with a gap you can SEE INTO between them. Nothing else in this category
  // has a hole through it at eye level, and the gap is made the only way a chunk mesh allows - by
  // not drawing anything in it.
  //
  // Parts: the pavement the two walls stand on, three beds in each wall, a cap on each, the flare
  // where the mouth splays open, the sand floor of the slot standing proud of the pavement, the
  // chockstone jammed between the walls overhead and a second one lower down, the polished water
  // line standing into the slot off each wall, the shadowed inner faces, moss at the mouth, and four
  // chips of scree.
  const n=hashOf(o),r=rockOf(o,n)
  const sc=Math.max(.3,Math.min(1.5,Math.min(w,l)/4))
  const slot=Math.max(.95,w*.22)                           // wide enough to see daylight through
  const wx=(w*.96-slot)/2, cx=(slot+wx)/2                  // the two walls, either side of it
  const pav=Math.max(.2,h*.07)
  const wallH=Math.max(1,h-pav-Math.max(.22,h*.08))
  const bz=[0,1,2].map(k=>pav+wallH*k/3)
  const beds=['body','dark','band']
  const core=()=>{
   B(0,0,-.3,w*1.04,l*1.02,pav+.3,r.dark)                                     // the pavement they stand on
   for(const s of [-1,1]){
    const off=s>0?0:3
    for(let k=0;k<3;k++)
     B(s*cx+vary(n,k+off+5,w*.015),vary(n,k+off+11,l*.02),bz[k],wx*(1-Math.abs(vary(n,k+off+17,.03))),l*.9,wallH/3+.05,r[beds[k]])
    B(s*cx,vary(n,off+23,l*.02),pav+wallH-.02,wx*.86,l*.8,Math.max(.22,h*.08)+.03,r.cap)   // the cap on each
    B(s*(cx+wx*.3),-l*.38,pav*.5,wx*.5,l*.2,wallH*.7,s>0?r.band:r.body)        // the flare at the mouth
    // the polished water line, standing INTO the slot off each wall - placed off the wall's own inner
    // face rather than off a fraction of w, so it is flush with the rock whatever the hash did to it
    B(s*(slot*.5-.07),vary(n,off+29,l*.06),pav+wallH*.16,.15,l*.68,Math.max(.2,wallH*.16),r.vein)
    B(s*(cx+wx*.5-.03),vary(n,off+31,l*.1),bz[1],Math.max(.1,wx*.1),l*.26,wallH*.5,r.crack)  // a seam outside
   }
   B(vary(n,37,.06),vary(n,38,l*.04),pav-.04,slot,l*.9,Math.max(.3,h*.11),r.scree)   // the sand floor of the slot
   // THE CHOCKSTONE, jammed between the two walls overhead. Drawn WIDER than the slot so it bites
   // into both - a chock exactly the slot's width is a box sealed between them and touching neither
   B(vary(n,39,.08),l*.12,pav+wallH*(.62+pick(n,41,3)*.04),slot+.22,l*.24,Math.max(.4,h*.14),r.cap)
   B(vary(n,42,.06),-l*.2,pav+wallH*.26,slot+.14,l*.16,Math.max(.3,h*.1),r.body)     // and the lower one
  }
  const fx=pick(n,43,2)?1:-1
  around(m,core,
   [fx,-1,()=>B(fx*(cx+wx*.2),-l*(.5+sc*.05),-.06,wx*.7,l*.16,.16+sc*.1,r.scree)],
   [0,-1,()=>B(vary(n,45,w*.1),-l*(.44),pav+Math.max(.3,h*.11)-.02,slot*.8,l*.18,.1+sc*.12,r.moss)],
   [-fx,1,()=>B(-fx*(cx+wx*.2),l*(.5+sc*.05),-.06,wx*.6,l*.14,.14+sc*.09,r.scree)],
   ...cornerChips(B,n,r,w*.52,l*.51,sc*.8))
  return true
 }

 if(t==='limePavement'){
  // LIMESTONE PAVEMENT: the rock laid bare and dissolved along its joints into blocks standing proud
  // with deep black fissures between them - clints and grikes. It is a FLOOR, which makes it the
  // second model in here that lives or dies by RENOVATION.md's doormat trap: the camera looks down,
  // so what reaches the screen is the plan, and a flat grey rectangle on the grass is what this is if
  // the relief is decoration. So the blocks stand 45 to 80 cm proud of a floor painted in the darkest
  // bed in the family, and the fissures between them are 40 cm of nothing - which from a car is a
  // pale shattered floor with black lines across it, and nothing else in the game looks like that.
  //
  // THE FISSURES ARE NOT DRAWN. A grike drawn as a dark box between two clints at the clints' own
  // height is a box sealed between them; drawn at the floor's height it is the floor, which is
  // already there. So the floor is the crack bed, the blocks sit on it with gaps, and the gaps are
  // the model (RENOVATION.md: "a hole is made by NOT DRAWING the roof where the hole is").
  //
  // Parts: the bedrock floor, nine clints at nine different heights, two of them shattered into three
  // pieces each, the step where the pavement breaks off along one side with its rubble below, the
  // solution runnels worn across two clints, the calcite stringer across a third, the erratic perched
  // on the tallest, a rowan growing out of a grike, moss in a second grike, and four chips of scree.
  const n=hashOf(o),r=rockOf(o,n)
  const sc=Math.max(.3,Math.min(1.5,Math.min(w,l)/5))
  const flr=Math.max(.3,h*.26)                             // the floor, and how high the grikes read
  const cw=w*.26,cl=l*.26                                  // a clint, with a .06 gap left round it
  const hOf=k=>flr+Math.max(.4,h*(.4+(bits(n,k+3)&7)*.022))   // clint k's top - no two the same
  const tall=pick(n,2,9)                                   // the one the erratic sits on
  const shat=[pick(n,4,4),5+pick(n,5,4)]                   // the two that have shattered
  const core=()=>{
   B(0,0,-.3,w*1.02,l*1.02,flr+.3,r.crack)                                    // the bedrock floor
   for(let k=0;k<9;k++){
    const a=k%3-1,b=(k/3|0)-1
    const x=a*w*.32+vary(n,k+21,w*.012),y=b*l*.32+vary(n,k+31,l*.012),top=hOf(k)
    if(shat.includes(k)){                                                     // shattered into three
     for(let q=0;q<3;q++)
      B(x+(q-1)*cw*.34,y+vary(n,k*4+q+41,cl*.2),flr-.04,cw*.3,cl*(.84-q*.08),top-flr+.04-q*.06,q===1?r.band:r.body)
    }else B(x,y,flr-.04,cw,cl,top-flr+.04,k&1?r.band:k===tall?r.cap:r.body)
   }
   const tx=(tall%3-1)*w*.32,ty=((tall/3|0)-1)*l*.32
   B(tx+vary(n,51,cw*.2),ty+vary(n,52,cl*.2),hOf(tall)-.03,cw*.52,cl*.5,Math.max(.22,h*.16),r.dark)  // the erratic
   B(tx+vary(n,51,cw*.2),ty+vary(n,52,cl*.2),hOf(tall)+Math.max(.22,h*.16)-.03,cw*.4,cl*.38,Math.max(.08,h*.05),r.cap)
   // the runnels and the stringer, drawn ON the clints they are worn into - the top is the face the
   // camera sees, so detail that is not on it is detail nobody gets
   B(-w*.32,l*.32,hOf(6)-.02,cw*.8,Math.max(.08,cl*.14),.06,r.crack)
   B(w*.32,-l*.32,hOf(2)-.02,Math.max(.08,cw*.14),cl*.76,.06,r.crack)
   B(0,-l*.32,hOf(1)-.02,cw*.74,Math.max(.1,cl*.16),.07,r.vein)
  }
  const fy=pick(n,61,2)?1:-1
  around(m,core,
   [0,-fy,()=>{                                                               // the step where it breaks off
    B(vary(n,63,w*.04),-fy*l*.5,-.3,w*.9,l*.16,flr+.06,r.dark)
    B(vary(n,64,w*.06),-fy*(l*.5+sc*.06),-.1,w*.7,l*.16,.18+sc*.12,r.scree)}],
   [0,0,()=>{
    B(w*.16,l*.16,flr-.06,Math.max(.26,w*.05),Math.max(.28,l*.06),Math.max(.5,h*.46),r.moss)  // the rowan in a grike
    B(-w*.16,-l*.16,flr-.06,Math.max(.22,w*.045),Math.max(.24,l*.05),.1+sc*.08,r.moss)}],
   ...cornerChips(B,n,r,w*.51,l*.51,sc*.7))
  return true
 }

 if(t==='rockShelter'){
  // A ROCK SHELTER: the overhang at the foot of a cliff, with the dry floor under it. The model is a
  // HOLE you look into - a back wall, two cheeks, a roof slab over them and nothing at all in front -
  // and it is the one shape in this category that is read by its shadow rather than by its mass.
  //
  // The recess is made by NOT DRAWING, which is the trap RENOVATION.md records more often than any
  // other: a chunk mesh has no subtraction, so the first version of anything you can look into draws
  // the shaft, the floor and the dark of it exactly where they belong geometrically, all sealed
  // inside the courses round them, invisible from every angle.
  //
  // Parts: the back wall in three beds with a calcite seam, two cheeks either side of the mouth, the
  // roof slab, the bed standing on top of it, the brow hanging down along its front edge, the dry
  // dust floor standing proud of the ground, the soot band up the back wall, the slab that has come
  // off the roof and lies on the floor, a boulder beside the mouth, moss on the roof, and four chips
  // of scree.
  const n=hashOf(o),r=rockOf(o,n)
  const sc=Math.max(.3,Math.min(1.5,Math.min(w,l)/4))
  const roofZ=Math.max(1.5,h*(.6+pick(n,3,3)*.02))         // the underside of the brow: head height
  const roofT=Math.max(.34,h*.21),backH=roofZ+roofT*.7
  const bz=[0,1,2].map(k=>backH*k/3)
  const beds=['body','dark','band']
  const bwY=l*.34,bwD=l*.3                                 // the back wall's line and its depth
  const core=()=>{
   for(let k=0;k<3;k++)                                                       // the back wall, in beds
    B(vary(n,k+5,w*.015),bwY+vary(n,k+11,l*.015),bz[k],w*.94*(1-Math.abs(vary(n,k+17,.02))),bwD,backH/3+.05,r[beds[k]])
   B(0,bwY,backH*.44,w*.96,bwD*.9,Math.max(.1,backH*.08),r.vein)              // the calcite seam in it
   for(const s of [-1,1])                                                     // the cheeks of the mouth
    B(s*w*.37,vary(n,s>0?21:22,l*.04),0,w*.24,l*.76,roofZ*(.92-pick(n,s>0?23:24,3)*.02),s>0?r.dark:r.body)
   B(vary(n,25,w*.015),l*.03,roofZ,w*1.0,l*.94,roofT,r.cap)                   // THE ROOF SLAB
   B(vary(n,25,w*.015),l*.06,roofZ+roofT,w*.84,l*.8,Math.max(.18,h*.1),r.band)   // the bed standing on it
   // the brow, hanging down along the roof's front edge - this is the line that puts the mouth in
   // shadow, and it is placed off the roof's own underside, never off a fraction of h
   B(vary(n,27,w*.04),-l*.44,roofZ-Math.max(.22,h*.1),w*.86,l*.14,Math.max(.22,h*.1)+.04,r.band)
   B(vary(n,29,w*.06),-l*.02,-.06,w*.66,l*.5,Math.max(.3,h*.12),r.scree)      // the dry dust floor
   // the soot band, standing INTO the recess off the back wall's front face - worked out from bwY
   // and bwD so it stays flush with the wall however the hash moved it
   B(0,bwY-bwD*.5-.08,Math.max(.3,h*.12)-.04,w*.66,.17,Math.max(.4,h*.2),r.crack)
  }
  const fx=pick(n,31,2)?1:-1
  around(m,core,
   [0,-1,()=>{                                                               // the slab off the roof
    B(vary(n,33,w*.12),-l*.26,Math.max(.3,h*.12)-.06,w*.3,l*.2,Math.max(.22,h*.1),r.band)
    B(vary(n,33,w*.12)+w*.08,-l*.26,Math.max(.3,h*.12)+Math.max(.22,h*.1)-.06,w*.16,l*.14,Math.max(.1,h*.05),r.cap)}],
   [fx,-1,()=>{                                                              // the boulder beside the mouth
    B(fx*w*.46,-l*.34,-.04,w*.2,l*.22,Math.max(.4,h*.24),r.body)
    B(fx*w*.46,-l*.34,Math.max(.4,h*.24)-.04,w*.15,l*.17,Math.max(.1,h*.06),r.cap)}],
   [0,1,()=>B(vary(n,35,w*.08),l*(.5+sc*.05),-.06,w*.6,l*.16,.16+sc*.1,r.scree)],
   [0,0,()=>B(vary(n,37,w*.2),l*.1,roofZ+roofT+Math.max(.18,h*.1)-.02,w*.22,l*.24,.05+sc*.04,r.moss)],
   // the chips lie against the three sides that are rock, off the cheeks' own faces and the back
   // wall's corners. The mouth is open by design, so a chip thrown at the front corners stands on its
   // own in the grass, and one thrown into the mouth is under the roof where nobody sees it.
   ...[-1,1].map((sdx,k)=>{const c=sc*(.5+(bits(n,k*3+40)&3)*.18)
    return [sdx,1,()=>B(sdx*(w*.49+c*.3),bwY+vary(n,k+47,l*.08),0,c,c*.86,c*.7,k?r.scree:r.dark)]}),
   ...[-1,1].map((sdx,k)=>{const c=sc*(.44+(bits(n,k*3+48)&3)*.18)
    return [sdx,0,()=>B(sdx*(w*.49+c*.3),vary(n,k+51,l*.12)-l*.06,0,c,c*.84,c*.66,k?r.dark:r.scree)]}))
  return true
 }

 if(t==='erraticTrain'){
  // A BOULDER TRAIN: the line of stones an ice sheet dropped as it melted back, biggest where it
  // started and smaller all the way along, strung out on the moraine ridge they were carried on. It
  // is a ROW, which is the one silhouette no single rock can have - five blocks stepping down in a
  // line reads as a direction from a moving car, and `erratic` next to it is one stone split in two.
  //
  // THE RIDGE IS WHAT MAKES IT ONE OBJECT. Five stones standing in a line with grass between them is
  // five objects, which is what tools/connected.mjs reports and what it would actually look like; the
  // moraine they sit on runs under all five and is the reason a boulder train exists at all.
  //
  // Parts: three lengths of moraine ridge stepping down, five stones of falling size each with its
  // own cap, the quartz vein across the biggest, the drag furrow worn along the ridge beside them,
  // two frost-shattered fragments at the big end, the till apron along one flank, moss on the ridge,
  // and four chips of scree.
  const n=hashOf(o),r=rockOf(o,n)
  const run=Math.max(w,l),sc=Math.max(.3,Math.min(1.5,Math.min(w,l)/2.4))
  const dir=pick(n,3,2)?1:-1                               // which way the ice went
  const rOf=k=>Math.max(.34,h*(.3-k*.055))                 // the ridge, falling along its length
  const rx=k=>dir*(k-1)*w*.3
  const sOf=k=>1-k*.17-(bits(n,k+7)&3)*.012                // and the stones, falling faster
  const stoneZ=k=>rOf(Math.min(2,k>>1))*.86                // each stone stands on the ridge it is ON
  const core=()=>{
   for(let k=0;k<3;k++)                                                       // the moraine ridge
    B(rx(k),vary(n,k+11,l*.04),-.26,w*.36,l*(.92-k*.06),rOf(k)+.26,k===1?r.dark:r.scree)
   for(let k=0;k<5;k++){
    const f=sOf(k),x=dir*(-.38+k*.19)*w+vary(n,k+17,w*.015),y=vary(n,k+23,l*.1)
    const z=stoneZ(k),sh=Math.max(.3,(h-z)*f)
    B(x,y,z,w*.17*f+.1,l*.62*f+.1,sh*.72,k&1?r.body:r.band)
    B(x+vary(n,k+29,w*.012),y,z+sh*.72-.02,w*.15*f+.08,l*.54*f+.08,sh*.3,k===2?r.dark:r.cap)
    if(k===0)B(x,y,z+sh*.4,w*.2*f+.1,l*.24,Math.max(.1,sh*.14),r.vein)        // the vein across the biggest
   }
   // the drag furrow, worn along the ridge BESIDE the stones and drawn on top of it: the ridge top is
   // the face the camera sees, so a furrow anywhere else is a furrow nobody gets
   B(vary(n,35,w*.04),l*.3,rOf(1)-.03,w*.72,Math.max(.1,l*.1),.09,r.crack)
  }
  around(m,core,
   [dir,0,()=>{                                                               // the frost-shattered fragments
    // off the END of the ridge, not along its flank: the ridge runs the whole length of the model, so
    // anything standing inside its plan at ground level is standing inside the ridge
    B(dir*(w*.5+.08),-l*.22,-.04,w*.12,l*.2,Math.max(.3,h*.18),r.dark)
    B(dir*(w*.46+.08),l*.26,-.04,w*.1,l*.16,Math.max(.22,h*.13),r.band)}],
   [0,-1,()=>B(vary(n,37,w*.06),-l*(.46+sc*.04),-.08,w*.7,l*.18,.16+sc*.1,r.scree)],
   [0,0,()=>{                                                                 // the moss, ON the ridge top
    B(-dir*w*.26,-l*.2,rOf(0)-.02,w*.16,l*.2,.06+sc*.04,r.moss)
    B(dir*w*.16,l*.22,rOf(2)-.02,w*.14,l*.18,.05+sc*.03,r.moss)}],
   // clamped to the NARROWEST segment of the ridge, not the widest: the ridge tapers along its own
   // length, so a chip hung off the corner of the wide end is three centimetres clear of the thin end
   ...cornerChips(B,n,r,w*.47,l*.36,sc*.7))
  return true
 }

 if(t==='tiltedBeds'){
  // BEDS ON THE TILT: a hogback, where the layers have been stood up on edge and the weather has
  // stripped the soft ones out from between them, so what is left is a ramp of plates climbing out of
  // the ground with a sawtooth along the top. Every other bedded thing in this game - mesa, butte,
  // shalestep, cliff face - is bedded FLAT, so a stack leaning at forty-five degrees is the one
  // silhouette in the category that is not a horizontal line, and the only one you can drive up.
  //
  // Parts: the stub of bedrock the beds come out of, nine plates stepping up and across with two soft
  // partings between them, the resistant crest bed in two segments with the wind gap between them,
  // the scarp face dropping off the back of the crest with the rubble at its foot, the block that has
  // slid down the dip slope, the quartz stringer along one plate, grass in two bedding planes, and
  // four chips of scree.
  //
  // THE WIND GAP IS A GAP. It is made by drawing the crest in two pieces with nothing in between,
  // never by laying a dark box across it, which would be sealed inside the plates under it.
  const n=hashOf(o),r=rockOf(o,n)
  const sc=Math.max(.3,Math.min(1.5,Math.min(w,l)/3.4))
  const plates=9
  const stub=Math.max(.22,h*.07)
  const crestH=Math.max(.26,h*.1)
  const rise=Math.max(.2,(h-stub-crestH)/plates)           // how far each bed climbs over the one below
  const step=w*.76/(plates-1)                              // and how far it steps across
  const x0=-w*.38
  const pw=Math.max(.34,step*2.1)                          // each plate overlaps the one below it
  const pz=k=>stub+k*rise
  const px=k=>x0+k*step+vary(n,k+5,step*.16)
  const soft=[3,6]                                         // the two partings weathered back
  const core=()=>{
   // THE SOLE. A dip slope runs down INTO the ground, so the beds come out of a thin apron of broken
   // rock rather than off thin air - and it is what everything at ground level is attached to. Without
   // it the rubble under the scarp and three chips of scree stood on their own as four more islands:
   // the top of this ramp is three metres up, so at the far end there is nothing for them to touch.
   B(0,0,-.26,w,l*1.02,.34,r.dark)
   B(x0-step*.4,0,-.3,w*.34,l*1.04,stub+.3,r.dark)                            // the stub of bedrock
   for(let k=0;k<plates;k++){
    const thin=soft.includes(k)
    B(px(k),vary(n,k+21,l*.02),pz(k),thin?pw*.62:pw,l*(thin?.74:.9),rise+Math.max(.2,rise*.9),
     thin?r.crack:k&1?r.band:r.body)
   }
   const cz=pz(plates-1)+rise+Math.max(.2,rise*.9)
   for(const s of [-1,1])                                                     // the crest, in two segments
    B(px(plates-1)+vary(n,31,step*.1),s*l*.28,cz-.03,pw*1.16,l*.34,crestH+.03,r.cap)
   B(px(plates-1),0,cz-.03,pw*1.02,l*.2,crestH*.44,r.band)                    // the sill under the wind gap
   // THE SCARP, standing just OUTSIDE the topmost plate rather than inside it: the back of a hogback
   // is a cliff, and a cliff drawn flush within the rock it falls off is a box nobody ever sees
   B(px(plates-1)+pw*.62,vary(n,33,l*.08),pz(plates-4),Math.max(.16,pw*.3),l*.68,cz-pz(plates-4),r.crack)
   B(px(3),l*.3,pz(3)+rise+Math.max(.2,rise*.9)-.03,pw*.56,l*.2,Math.max(.3,h*.12),r.dark)   // the slid block
   B(px(5),vary(n,35,l*.06),pz(5)+rise+Math.max(.2,rise*.9)-.02,pw*.6,l*.26,.08,r.vein)      // the stringer
  }
  around(m,core,
   [1,0,()=>B(px(plates-1)+pw*.62,vary(n,41,l*.1),-.06,Math.max(.3,pw*.5),l*.6,.2+sc*.14,r.scree)],  // rubble under the scarp
   [-1,0,()=>B(x0-step*.4-w*.1,vary(n,43,l*.08),-.06,w*.16,l*.6,.14+sc*.1,r.scree)],
   [0,0,()=>{
    B(px(2)+pw*.2,-l*.26,pz(2)+rise+Math.max(.2,rise*.9)-.02,pw*.5,l*.18,.07+sc*.05,r.moss)
    B(px(6)-pw*.1,l*.24,pz(6)+rise+Math.max(.2,rise*.9)-.02,pw*.42,l*.16,.06+sc*.04,r.moss)}],
   ...cornerChips(B,n,r,w*.5,l*.51,sc*.75))
  return true
 }

 return false
}
