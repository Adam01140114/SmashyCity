// Rock and landform - rank 2 in the renovation order (city/catalogue.js, category "nature").
//
// The models this file is responsible for:
// boulder crag basalt erratic shalestep
//
// erratic and shalestep are NEW - a split glacial erratic and a bedded shale shelf, invented here
// because the category had a dozen ways of saying "a lump of rock" and no way of saying "rock in
// layers" or "a stone that does not belong where it is standing". They are placed by city/world.js:
// the erratic among the snowy pines, the shale shelf in the dune sea and the dry washes.
//
// THREE SETS OF MODELS HAVE LEFT THIS FILE, each to a file with one owner. Do not write a second
// copy of any of them back in here - two claims on a name is one of them silently never drawing.
//   mesa, butte, spike (with the BEDS lookup they used), joined by seaStack out of city/scenic.js
//                                 -> city/models-landform.js, so skyline-sized rock has one owner
//   volcano, lavacrust, glassflow -> city/models-volcanic.js, where rule 2 can be answered two
//                                    opposite ways in one place: a 32 m cone wants silhouette and
//                                    ankle-high crust wants the detail you see from a bonnet
//   island, hillPot, basin        -> city/models-shore.js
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
// WHAT MAKES A ROCK READ AS ROCK, which is the whole of this category: a boulder built out of more,
// smaller, OFFSET blocks reads as stone; the same boulder built as one smoothed shape reads as a
// potato. So everything in here is strata, ledges, a split face, a cap of harder stone, and the
// scree of what has already fallen off - never a taper and never a cone. The rule that matters most
// here is rule 4: a thousand boulders that repeat are the single thing that makes a landscape look
// generated, so every size, offset, lean and chip below comes off mix() of the item's position.
import {mix} from './region.js'

// THE STONE. Every colour here is a different ROCK, not a shade of one: the Mesher already darkens a
// box's sides for us, so hand-shading a face only makes it look dirty (RENOVATION.md rule 3). Eight
// named beds per family, and a model draws all of them, which is how each one lands inside Robert's
// five-to-ten without anybody counting by hand.
//
// `vein` is the eighth and the newest: quartz, the pale hard stuff that fills a crack and then
// outlasts the rock round it. It is what makes a split erratic read as ONE stone broken in two -
// the vein lines up across the gap - and it is the one bed that is paler than the cap, so it reads
// as a line drawn across the strata rather than as another storey of them.
const STONE={
 grey :{body:'#8b8375',dark:'#6d675d',band:'#a0968a',cap:'#b6ac9c',crack:'#474440',scree:'#7e7669',moss:'#788b4a',vein:'#ded7c7'},
 slate:{body:'#6a6676',dark:'#504c5c',band:'#817b8e',cap:'#9a94a4',crack:'#332f3c',scree:'#5b5668',moss:'#6f8355',vein:'#d3ccdd'},
 red  :{body:'#b05f38',dark:'#8c4830',band:'#c97a4a',cap:'#e09a67',crack:'#5a3026',scree:'#9c5c3e',moss:'#8c9a4e',vein:'#f3cda6'},
 clay :{body:'#a8562f',dark:'#833f27',band:'#c0703d',cap:'#d98f55',crack:'#52291f',scree:'#92512f',moss:'#7f8f46',vein:'#edc49e'},
 ash  :{body:'#4a4244',dark:'#372f33',band:'#5c5256',cap:'#6e6367',crack:'#231f22',scree:'#403a3d',moss:'#a8a152',vein:'#9c96a0'},
}
const EMBER='#ff7a2a',GLOW='#ffb152',CORE='#fff0a0'

// A HASH OF WHERE IT STANDS, never Math.random(): the chunk mesh is built once and kept, so anything
// that depends on WHEN cannot work, and anything keyed on a position in metres has to go through
// mix() or the low bits it reads were never mixed at all (AUDIT.md, "Hashing a position").
const hashOf=o=>mix(7,Math.round(o.x*4),Math.round(o.y*4))
// a signed wobble in [-amp,amp] off bit k of that hash - the thing that stops anything being uniform
const vary=(n,k,amp)=>((((n>>>k)&7)/7)-.5)*2*amp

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

// A CIRCLE BUILT OUT OF THREE BLOCKS - an axis-aligned octagon inscribed in radius R: the wide band,
// the tall band, and the square that fills the four diagonals. A roundabout island used to be drawn
// as a sixteen-sided polygon, which is the one thing RENOVATION.md says never to do; this is the
// cubey answer to the same shape and it costs three boxes.
const octa=(B,x,y,z,R,hgt,col)=>{
 B(x,y,z,R*1.848,R*.765,hgt,col);B(x,y,z,R*.765,R*1.848,hgt,col);B(x,y,z,R*1.306,R*1.306,hgt,col)
}

// SCREE: a rock's own debris at its foot. Returned as parts rather than drawn, so each chip is
// ordered against the body by which side of the body the chip is on. Nothing is evenly spaced and no
// two chips are the same size, because both come off the parent's hash.
// A CHIP HAS TO TOUCH THE ROCK IT FELL OFF. The radius below is a fraction of the body, and on a
// boulder the furthest of the five landed at d*.68 with the body's own half-width at d*.50 - a
// pebble hanging in the air a hand's breadth from the rock, which is what tools/connected.mjs was
// reporting as "boulder is 2 separate pieces". So the radius is clamped to the body's edge along
// the chip's own bearing (hw,hl are the body's half-extents at the foot): scree piles AGAINST a
// rock, so the near face of every chip now lands inside it. The spread and the sizes are untouched
// - only the ones that had wandered off the footprint move, and they move the least they can.
// A CHIP THAT LANDS IN THE BANK ALREADY HEAPED ROUND THIS FOOT IS DRAWN INSIDE IT. Scree is laid
// round the foot, and so is everything else down there - the grit banks, the rubble apron, the
// shoulder that broke off - and the two were laid without either knowing the other existed. Measured
// with tools/buried.mjs: two of a boulder's seven chips were sealed inside its own grit at twelve of
// sixteen positions, and the same fault runs through the crag, the erratic, the shale shelf and the
// basalt knot. `foot` is what is already banked and where - [nx,ny,how deep] - and a chip shorter
// than the bank on its own bearing is NOT DRAWN. Deleting rather than nudging is deliberate: the bank
// standing in front of it IS the debris the chip was drawn to be, so nothing is lost but the cost.
const screeParts=(B,n,count,R,s,cols,z=0,hw=R,hl=R,foot=[])=>{
 const out=[]
 for(let k=0;k<count;k++){
  const a=k*2.399+((n>>>(k*3))&15)/16*1.45
  const c=s*(.42+((n>>>(k*2+1))&3)*.2)
  // .62 is a 52 degree cone either side of the bank's own bearing, which is a measurement and not a
  // guess: a bank w*.74 wide standing a half-width out subtends about that, and at 44 degrees a shale
  // shelf still had one chip of four landing in the corner of its apron.
  if(foot.some(([nx,ny,top])=>(Math.cos(a)*nx+Math.sin(a)*ny)/Math.hypot(nx,ny)>.62&&c*.62<top+.02))continue
  const ca=Math.abs(Math.cos(a)),sa=Math.abs(Math.sin(a))
  const edge=Math.min(ca>1e-4?hw/ca:1e9,sa>1e-4?hl/sa:1e9)
  // AND IT IS NEVER INSIDE THE BODY EITHER. The clamp above was a ceiling with no floor, so a chip
  // whose hashed radius came out SHORTER than the body's own edge was drawn inside the rock - and
  // `edge+c*.4` even put the ones that were clamped a tenth of their width in. Between the floor and
  // the ceiling a chip now sits with its near face within a few centimetres of the body's edge,
  // touching it (tools/connected.mjs) without being in it (tools/buried.mjs).
  const rr=Math.min(Math.max(R*(.78+((n>>>(k*2+5))&7)/22),edge+c*.44),edge+c*.5)
  const x=Math.cos(a)*rr,y=Math.sin(a)*rr
  out.push([x,y,()=>B(x,y,z,c,c*.82,c*.62,cols[k%cols.length])])
 }
 return out
}

export function rockModel(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m)

 if(t==='boulder'){
  // A BOULDER IS A STACK OF WHAT IT BROKE INTO: tiers of block, each narrower than the one below and
  // shoved off it, so the silhouette STEPS instead of tapering. Parts: the bedrock it broke off still
  // showing at its foot, four tiers (five when it is half buried), one pale bed of softer stone
  // through the middle with a quartz vein standing proud of it, the split driven down from the top
  // and the cross joint at right angles to it, a cap of harder stone left standing with its own
  // weathered skin, the block perched on that cap and the chip knocked off the block, a shelf off
  // one flank with the undercut beneath it and a slab resting on it, the shoulder that broke off
  // leaning on the other flank with its knob, the pale scar where a piece came away, a rain runnel
  // worn down each of the two lowest steps, grit banked at two of its feet, lichen where the weather
  // gets at it, and seven chips of scree.
  // An `outcrop` boulder is the same rock half buried in a slope, so its stack starts a height down.
  //
  // EVERY PART IS PLACED OFF THE TIER IT SITS ON, never off a fraction of the whole height. The
  // tiers narrow as they go up by an amount the hash moves, so a shelf pinned to `h*.42` is flush
  // with the rock on one boulder and hanging in the air on the next - RENOVATION.md: "a part pinned
  // to a constant, on a thing whose shape varies, eventually springs from nothing". So tz[k] is
  // tier k's foot and tf[k] is how narrow that tier is, worked out once, and every part reads them.
  const n=hashOf(o),r=STONE[o.red?'red':(n&1)?'grey':'slate']
  const out=!!o.outcrop,z0=out?-h:0,T=h-z0,d=Math.min(w,l),sc=Math.max(.26,Math.min(1.5,d/3.2))
  const tiers=out?5:4,capH=Math.max(.2,T*.1),bodyH=T-capH
  const lean=vary(n,3,1)*d*.07
  const gz=Math.max(z0,-.08)                     // where the ground is, for the parts that sit on it
  // no two tiers the same thickness either - equal tiers read as a wedding cake, which is the other
  // way a stack of blocks stops looking like rock
  const fr=[0,1,2,3,4].map(k=>.7+((n>>>(k*2+1))&3)*.2),sum=fr.slice(0,tiers).reduce((a,b)=>a+b,0)
  // tx/ty are the tier's own shove off centre, kept for the same reason tf is: the split, the cross
  // joint and the scar are all laid on a tier's FACE, and a face that the hash has moved by d*.035 is
  // 8 cm away from where `w*tf[k]*.5` says it is - which is more than those parts are thick, so all
  // three were drawn inside the rock (tools/buriedrock.mjs: boulder, 16 positions of 16).
  const tz=[],tf=[],tx=[],ty=[]
  for(let k=0,z=z0;k<tiers;k++){
   tz.push(z);tf.push(1-k*(out?.1:.13)-Math.abs(vary(n,k*3+5,.03)))
   tx.push(lean*k+vary(n,k*3+7,d*.035));ty.push(vary(n,k*3+11,d*.035));z+=bodyH*fr[k]/sum
  }
  tz.push(z0+bodyH)
  const tierAt=z=>{let k=0;while(k+1<tiers&&tz[k+1]<=z)k++;return k}   // which tier a height is in
  const bedZ=z0+T*(.32+((n>>>13)&3)*.06),bedH=Math.max(.08,T*.06)
  const cf=.44+((n>>>17)&3)*.05,cf2=.46+((n>>>19)&3)*.05,cx=lean*2+d*.06,cy=-d*.04
  const capZ=z0+bodyH                                            // where the cap starts, for what stands on it
  const core=()=>{
   B(0,0,gz-.36,w*1.08,l*1.08,.42,r.dark)                                     // the bedrock at its foot
   for(let k=0;k<tiers;k++)
    B(tx[k],ty[k],tz[k],w*tf[k],l*tf[k],tz[k+1]-tz[k]+.03,k&1?r.dark:r.body)
   B(lean,0,bedZ,w*.99,l*.99,bedH,r.band)                                     // the bed of softer stone
   B(lean,vary(n,29,l*.12),bedZ+bedH*.3,w*1.02,l*.22,Math.max(.06,T*.025),r.vein)   // the quartz vein in it
   // THE SPLIT: a crack driven down ONE FACE. Drawn full width it is not a crack, it is a black fin
   // standing out of the rock - which is what it was once - so it was narrowed and inset at w*.16,
   // and a 12 cm sliver a third of the way into a boulder is a part that cannot be seen from
   // anywhere. It is ON the face now, standing 60% of its own thickness proud of the tier it crosses
   // at mid-height: 7 cm of dark on a 2.4 m stone, which is a seam. Below mid-height the rock is
   // wider and swallows it, above it is narrower and the crack opens, which is how a split looks.
   const spW=Math.max(.09,w*.05),spK=tierAt(z0+bodyH*.6)
   B(tx[spK]+(((n>>>15)&1)?1:-1)*(w*tf[spK]*.5+spW*.1),ty[spK],z0+bodyH*.3,spW,l*.5,bodyH*.58,r.crack)
   const cjT=Math.max(.08,l*.045),cjK=tierAt(z0+bodyH*.67)            // and the cross joint, the same
   B(tx[cjK],ty[cjK]+(((n>>>16)&1)?1:-1)*(l*tf[cjK]*.5+cjT*.1),z0+bodyH*.5,w*.46,cjT,bodyH*.34,r.crack)
   B(cx,cy,capZ-.02,w*cf,l*cf2,capH+.04,r.cap)                                // the cap of harder stone
   B(cx,cy,capZ+capH-.02,w*cf*.84,l*cf2*.84,Math.max(.05,capH*.26),r.vein)    // its weathered skin
   // the perched block: the piece still sitting on the cap. Without it every boulder ends in one
   // wide flat square and a field of them reads as paving slabs on posts.
   const px=cx+d*.1*(((n>>>24)&1)?1:-1),py=cy+d*.08
   B(px,py,capZ+capH,w*cf*.5,l*cf2*.48,capH*.7+.05,r.band)
   B(px-w*cf*.32,py-l*cf2*.24,capZ+capH,w*cf*.24,l*cf2*.22,capH*.4+.04,r.body) // and the chip off it
  }
  const sx=((n>>>21)&1)?1:-1,sy=((n>>>22)&1)?1:-1
  // the shelf, worked out once so the lichen that grows on it is placed off the shelf and not off a
  // second copy of the same arithmetic
  const shy=vary(n,23,l*.2),shz=tz[1]+(tz[2]-tz[1])*.55,shT=Math.max(.14,T*.08),shTop=shz+shT
  around(m,core,
   [sx,0,()=>{                                                                // all three off tier 1's face
    B(tx[1]+sx*w*tf[1]*.5,ty[1]+shy,shz,w*.3,l*.56,shT,r.band)                 // the shelf off one flank
    B(tx[1]+sx*w*tf[1]*.46,ty[1]+shy,tz[1],w*.22,l*.44,shz-tz[1]+.02,r.crack)  // the undercut beneath it
    B(tx[1]+sx*w*tf[1]*.56,ty[1]+shy+l*.1,shTop,w*.2,l*.24,Math.max(.12,T*.07),r.body)}], // the slab on it
   [-sx,sy,()=>{
    const shH=bodyH*(.3+((n>>>25)&3)*.05)                                     // how high it broke off
    B(-sx*w*.44,sy*l*.36,gz,w*.4,l*.38,shH,r.dark)                            // the shoulder that broke off
    B(-sx*w*.5,sy*l*.42,gz+shH,w*.26,l*.24,Math.max(.12,T*.1),r.body)}],      // and its knob, ON it
   // the scar: the pale unweathered face a piece came away from, flush with the tier it came off -
   // the tier's own face, tx/ty included, or the hash buries it a third of the time
   [-sx,-sy,()=>B(tx[2]-sx*(w*tf[2]*.5+Math.max(.09,w*.07)*.1),ty[2]-sy*l*.16,tz[2],
    Math.max(.09,w*.07),l*.3,tz[3]-tz[2],r.cap)],
   [0,-1,()=>{                                           // a rain runnel worn down each of the two lowest steps
    B(lean*.4-w*.18,-l*tf[0]*.5,tz[0],Math.max(.07,w*.05),Math.max(.1,l*.08),tz[1]-tz[0]+.02,r.crack)
    B(lean*1.2+w*.1,-l*tf[1]*.5,tz[1],Math.max(.06,w*.04),Math.max(.09,l*.07),tz[2]-tz[1]+.02,r.crack)}],
   // the grit banked at two of its feet. Kerb-low and close in on purpose: it reaches outside the
   // box the item claims, and anything TALL out there is something you drive through (tools/sizes.mjs).
   [sx,sy,()=>B(sx*(w*.5+sc*.12),sy*l*.1,gz-.06,w*.24,l*.7,.16+sc*.12,r.scree)],
   [-sx,0,()=>B(-sx*(w*.5+sc*.12),vary(n,27,l*.14),gz-.06,w*.22,l*.6,.14+sc*.1,r.scree)],
   [0,0,()=>{
    // the lichen: a PATCH, on some of them - at a quarter of the top it stopped being lichen and
    // became a lawn, and every boulder in the field wore the same one
    if((n>>>27)&1)B(cx-d*.11,cy-d*.1,capZ+capH+.02,w*.14,l*.16,.03+sc*.02,r.moss)
    // (A THIRD PATCH USED TO LIE AT THE FOOT, at .3 of the width in and 6 cm tall, which is under the
    //  overhang of the rock itself - 284 boulders each drawing a patch of lichen nothing could see.
    //  Deleted rather than moved: this model already wears lichen on its cap and on its shelf, and a
    //  third patch is not what makes it read, it is just the third patch.)
    // and a skin of it on the shelf - on the OUTER half of the shelf, past the tier's own face. At
    // .46 of the tier it lay on the inner half, under the rock the shelf comes out of, and at .40 -
    // which is where moving it clear of the slab resting on it first put it - further under still.
    B(tx[1]+sx*(w*tf[1]*.5+w*.07),ty[1]+shy,shTop,w*.14,l*.3,.03+sc*.02,r.moss)}],
   ...screeParts(B,n,7,d*.62,sc,[r.scree,r.dark],0,w*.5+d*.035,l*.5+d*.035,
    [[sx,sy,.16+sc*.12],[-sx,0,.14+sc*.1],[-sx,sy,bodyH*.3]]))   // the two grit banks and the shoulder
  return true
 }

 if(t==='crag'){
  // A CRAG IN THE LAVA FIELDS: a tower of cooled rock on its own buried foot, split by a fissure
  // with the heat still in it. Parts: the buried foot, a rubble apron banked against all four of its
  // feet, six stepped tiers, two ash beds, the crumbling cap with its own hard skin and the notch
  // weathered out of one corner of it, sulphur crusting the cap, a chimney of harder rock standing
  // proud of one shoulder under its own capstone, the fissure in two segments with the ember and the
  // glow inside it, the sulphur crust the steam has stained round its mouth, a shelf on the far
  // flank with the overhang under it and a block perched on top, the slab that slid off and the
  // broken end of that, and seven chips of scree. The world gives it a style, so two crags in one
  // field are cut differently even before the position hash gets to them.
  //
  // NO QUARTZ IN THIS ONE, unlike the boulder. A crag already spends two of Robert's ten colours on
  // the heat in its fissure (EMBER and GLOW) on top of the seven ash beds, so nine is all the room
  // RENOVATION.md leaves it, and a vein would be the tenth with nothing behind it.
  //
  // Like the boulder, every part reads tz[k] and tf[k] - the foot of tier k and how narrow it is -
  // rather than a fraction of h, so nothing springs off the rock when the hash cuts it differently.
  const n=hashOf(o)^Math.imul(s|0,2654435761),r=STONE.ash
  const d=Math.min(w,l),sc=Math.max(.3,Math.min(1.4,d/4))
  const capH=Math.max(.3,h*.08),base=.2,bodyH=Math.max(.6,h-capH-base)
  const lean=vary(n,2,1)*d*.06
  const steps=6,tz=[],tf=[],tx=[],ty=[]
  for(let k=0;k<steps;k++){
   tz.push(base+bodyH*k/steps);tf.push(1-k*.1-Math.abs(vary(n,k*3+4,.035)))
   tx.push(lean*k+vary(n,k*3+6,d*.04));ty.push(vary(n,k*3+10,d*.04))     // and the hash's shove, kept
  }
  tz.push(base+bodyH)
  const hx=((n>>>23)&1)?1:-1,chz=tz[2],chH=bodyH*.5                 // the chimney, off one shoulder
  const core=()=>{
   B(0,0,-3,w*1.05,l*1.05,3.4,r.dark)                                    // the foot, buried in the field
   for(let k=0;k<steps;k++)
    B(tx[k],ty[k],tz[k],w*tf[k],l*tf[k],bodyH/steps+.05,k&1?r.body:r.dark)
   B(lean,0,base+bodyH*.42,w*.99,l*.99,Math.max(.1,h*.05),r.band)        // the ash beds, one low
   B(lean*2,vary(n,25,l*.1),base+bodyH*.72,w*.86,l*.86,Math.max(.08,h*.035),r.band)   // and one high
   B(tx[2]+hx*w*tf[2]*.42,ty[2]+l*tf[2]*.3,chz,w*.18,l*.2,chH,r.body)   // the chimney of harder rock
   B(tx[2]+hx*w*tf[2]*.42,ty[2]+l*tf[2]*.3,chz+chH,w*.24,l*.26,Math.max(.14,capH*.5),r.cap)  // its capstone
   B(lean*2+d*.05,0,tz[steps]-.02,w*.6,l*.66,capH+.04,r.cap)             // the crumbling cap
   B(lean*2+d*.05,0,tz[steps]+capH-.02,w*.5,l*.56,Math.max(.07,capH*.28),r.band)  // its hard skin
   B(lean*2+d*.05+w*.2,l*.2,tz[steps]-.02,w*.2,l*.22,capH*.5,r.crack)    // the notch out of one corner
   // sulphur crusting the cap - on about half of them. On every one it stops being a crust and
   // becomes a yellow postage stamp that every crag in the field is wearing.
   if((n>>>27)&1)B(lean*2.3,d*.06,tz[steps]+capH,w*.18,l*.16,.07+sc*.05,r.moss)
  }
  const sx=((n>>>19)&1)?1:-1
  around(m,core,
   // THE RUBBLE APRON, banked against all four feet, a different depth each. The hash moves the
   // depth INWARD from a fixed outer face on purpose: the cutaway and the light blockers measure one
   // crag's drawing and apply it to every crag of that size (city/models.js drawnSpread), so a hash
   // that moved the OUTER edge would leave the footprint short on whichever one was not measured.
   ...[[1,0],[-1,0],[0,1],[0,-1]].map(([nx,ny],k)=>[nx,ny,()=>{
    const far=sc*.42,dep=sc*(.62+((n>>>(k*2+13))&3)*.16)
    B(nx*(w/2+far-dep/2),ny*(l/2+far-dep/2),0,ny?w*.82:dep,nx?l*.82:dep,Math.max(.22,h*.03),r.scree)
   }]),
   // THE FISSURE, and the heat in it - off the tier's own face, tx/ty included. Pinned to
   // `w*tf[k]*.5` alone it was inside the rock whenever the hash shoved that tier outwards, which on
   // a crag is up to d*.04 against a crack 12 cm thick: both segments and the ember in them.
   [sx,0,()=>{
    B(tx[1]+sx*w*tf[1]*.5,ty[1],tz[1],Math.max(.12,w*.09),l*.42,tz[3]-tz[1],r.crack)
    B(tx[3]+sx*w*tf[3]*.5,ty[3],tz[3],Math.max(.1,w*.07),l*.3,tz[5]-tz[3],r.crack)  // the upper segment
    B(tx[1]+sx*w*tf[1]*.54,ty[1],tz[1],Math.max(.1,w*.06),l*.26,(tz[3]-tz[1])*.9,EMBER)
    B(tx[1]+sx*w*tf[1]*.57,ty[1],tz[1]+bodyH*.05,Math.max(.08,w*.035),l*.14,(tz[3]-tz[1])*.55,GLOW)
    B(sx*(w*.5+sc*.1),0,0,w*.18,l*.4,Math.max(.14,h*.02),r.moss)}],       // the crust round its mouth
   [-sx,0,()=>{
    B(tx[2]-sx*w*tf[2]*.5,ty[2]+vary(n,21,l*.18),tz[2]+bodyH*.06,w*.3,l*.5,Math.max(.2,h*.06),r.band)  // the shelf
    B(tx[2]-sx*w*tf[2]*.46,ty[2]+vary(n,21,l*.18),tz[2],w*.24,l*.4,bodyH*.06+.02,r.crack)   // the overhang under it
    B(tx[2]-sx*w*tf[2]*.56,ty[2]+vary(n,21,l*.18)+l*.08,tz[2]+bodyH*.06+Math.max(.2,h*.06),w*.22,l*.24,Math.max(.22,h*.07),r.body)}],
   [-sx,1,()=>{
    B(-sx*w*.6,l*.2,.02,w*.22,l*.3,h*.26,r.dark)                         // the slab that slid off
    B(-sx*w*.6,l*.36,.02,w*.2,l*.14,h*.17,r.cap)}],                      // and the broken end of it
   ...screeParts(B,n,7,d*.66,sc,[r.scree,r.dark],0,w*.53,l*.53,
    [[1,0],[-1,0],[0,1],[0,-1]].map(d2=>[...d2,Math.max(.22,h*.03)]).concat([[-sx,1,h*.26]])))
  return true
 }

 if(t==='basalt'){
  // BASALT COLUMNS, not a lump. The rock cools in prisms, so this is a knot of five upright blocks
  // of different heights, each wearing the shoulder band where its own prism cooled in stages and
  // its own cracked top, standing on the pavement they grew out of - something a player can walk
  // between rather than round. Parts: the pavement, the step it breaks off at along one side, a pale
  // seam of quartz across it, five columns of three boxes each, two more snapped off at knee height
  // with the broken face still pale on top, three seams the prisms split along, the gap down the
  // middle with the heat still in it, one column toppled over with its broken end and the socket it
  // left in the pavement, one more leaning on the knot off its own wedge of rubble, sulphur crusting
  // a top, and the scree.
  //
  // Nine colours: the eight ash beds and the ember. No GLOW in here, unlike the crag and the spike -
  // a knot of columns a metre and a half high is not a thing you look down into, so the second,
  // brighter heat colour would be a tenth colour nobody ever sees (RENOVATION.md rule 3).
  const n=hashOf(o)^Math.imul(s|0,2654435761),r=STONE.ash
  const cw=w*.3,cl=l*.32,pad=Math.max(.12,h*.09)
  const px=[-.3,.26,0,-.22,.3],py=[-.26,-.3,.1,.3,.26]
  const ch=[0,1,2,3,4].map(k=>h*(.46+((n>>>(k*3))&7)/9))
  const qx=[-.34,.33],qy=[.3,-.08]                                       // the two snapped off at knee height
  const core=()=>{
   B(0,0,0,w*.96,l*.96,pad,r.dark)                                       // the pavement they stand on
   B(0,-l*.44,0,w*.8,l*.16,pad*1.7,r.band)                               // the step it breaks off at
   // a pale seam of quartz across it, BEHIND the back row of prisms and standing on the pavement
   // rather than in it. At y=l*.2, buried in the pavement to within 5 cm of its top, the five columns
   // between them covered all but a fiftieth of the only face of it that could show.
   B(vary(n,27,w*.1),l*.36,pad*.5,w*.78,l*.1,pad*.9,r.vein)
   for(let k=0;k<5;k++){
    const x=px[k]*w+vary(n,k*2+17,cw*.12),y=py[k]*l+vary(n,k*2+21,cl*.12)
    B(x,y,pad*.9,cw,cl,ch[k],k%2?r.body:r.dark)
    B(x,y,pad*.9+ch[k]*(.5+((n>>>(k+9))&3)*.07),cw*1.08,cl*1.08,Math.max(.06,h*.04),r.band)  // its shoulder band
    B(px[k]*w,py[k]*l,pad*.9+ch[k],cw*.92,cl*.92,Math.max(.07,h*.05),k===2?r.band:r.cap)     // its cracked top
   }
   for(let k=0;k<2;k++){                                                 // the two that snapped off
    const x=qx[k]*w,y=qy[k]*l,sh=h*(.17+((n>>>(k*4+13))&3)*.04)
    B(x,y,pad*.9,cw*.86,cl*.86,sh,r.dark)
    B(x,y,pad*.9+sh,cw*.8,cl*.8,Math.max(.06,h*.04),r.cap)               // the broken face, still pale
   }
   B(0,0,pad,w*.72,l*.1,h*.2,r.crack)                                    // the gap they split along
   B(w*.06,-l*.08,pad,w*.08,l*.44,h*.16,r.crack)                         // and the seams between the prisms
   B(-w*.2,l*.1,pad,w*.08,l*.3,h*.13,r.crack)
  }
  around(m,core,
   [1,1,()=>{                                                            // the one that toppled over
    B(w*.42,l*.3,.03,w*.5,cl*.9,cw*.8,r.dark)
    // and its broken end, ON the end. At w*.63 it was inside the log - narrower, shorter and lower
    // than the block it was meant to be the face of, so the one pale thing on the fallen column was
    // drawn where no light reaches. The log reaches w*.67, so that is where its end face is.
    B(w*.67+Math.max(.08,cw*.22)*.4,l*.3,.03,Math.max(.08,cw*.22),cl*.84,cw*.74,r.cap)
    B(w*.2,l*.34,pad*.9,cw*.9,cl*.9,Math.max(.07,h*.05),r.crack)}],      // the socket it left in the pavement
   [-1,-1,()=>{                                                          // one more leaning on the knot
    B(-w*.44,-l*.28,pad*.6,cw*.5,cl*.7,h*.52,r.body)
    B(-w*.52,-l*.28,0,cw*.72,cl*.6,pad*1.5,r.scree)}],                   // off its own wedge of rubble
   [0,0,()=>{                                                            // the heat in the gap, and sulphur
    // THE HEAT HAS TO COME OUT OF THE TOP OF THE CRACK. Both of these are narrower, shorter and
    // thinner than the crack they lie in, so the only face of either that can ever be seen is its
    // top - and both tops stopped a centimetre or two BELOW the crack's. Five centimetres proud now,
    // worked out from the crack rather than guessed, so it reads as lava in a seam from a bonnet.
    // ...and ALONG the gap from the middle of it, where the middle prism stands: a column cw wide at
    // x=0 covered the whole of a glow w*.1 wide at x=0, top face and all.
    B(-w*.3,0,pad*.6,Math.max(.1,w*.1),l*.1,pad*.4+h*.2+.05,EMBER)
    B(w*.05,-l*.08,pad*.6,Math.max(.07,w*.05),l*.3,pad*.4+h*.16+.05,EMBER)  // and further along the seam
    B(px[3]*w,py[3]*l,pad*.9+ch[3]+Math.max(.07,h*.05),cw*.7,cl*.6,.06,r.moss)}],
   ...screeParts(B,n,5,Math.min(w,l)*.72,.5,[r.scree,r.band],0,w*.5,l*.5,
    [[1,1,cw*.8],[-1,-1,pad*1.5]]))
  return true
 }

 // 'volcano' WAS HERE AND HAS MOVED to city/models-volcanic.js, cut out rather than copied: the
 // chain asks each model function in turn and the first to say yes wins, so a branch left in two
 // places means one of them silently never draws again (tools/modelsplit.mjs). The volcanic rock
 // went to a file of its own because rule 2 pulls it the other way from everything left here: a
 // 32 m cone seen from across the map wants silhouette, and the crust plates and glass flows that
 // went with it want the detail you only see from a car's bonnet.

 // ('island' is in city/models-shore.js now - the roundabout island, rebuilt as six octagonal
 //  courses stepping up to a crown, twenty kerbstones with a dropped one and tactile slabs behind
 //  it, eight edged flower beds, and a tree / fountain / statue centrepiece with named parts. It
 //  was CUT, not copied: two files claiming one name means one of them never draws again.)

 if(t==='erratic'){
  // A SPLIT ERRATIC: a block of rock the ice carried here and dropped on ground it does not match,
  // which frost then split clean in two. The GAP is the whole point - you can see daylight between
  // the halves - and so is the quartz vein that crosses BOTH of them at the same height, because
  // that is the thing that tells you the two blocks used to be one stone. Nothing else in the game
  // says "this was carried here": a boulder sits in rock of its own colour, and an erratic does not.
  //
  // Parts: the pad of glacial till it was dropped on, two frost-heaved stones shoved up at its feet,
  // three blocks of the big half and two of the small one, a cap on each half, the vein across both,
  // the shadowed face inside each half of the split, two splinters wedged down in the gap, the pale
  // polish down the flank the ice dragged it on, the cobble perched on the big half, two grooves the
  // ice scored across its top, lichen on the shaded side, and four chips of scree.
  const n=hashOf(o),r=STONE[(n&1)?'grey':'slate']
  const d=Math.min(w,l),sc=Math.max(.3,Math.min(1.6,d/3))
  const gap=Math.max(.17,w*.07)                             // the split, wide enough to see through
  const aw=w*(.44+((n>>>5)&3)*.02),bw=w*.92-aw-gap          // the two halves, never the same size
  const ax=-w*.46+aw*.5,bx=w*.46-bw*.5
  const aH=h*(.82+((n>>>7)&3)*.05),bH=aH*(.58+((n>>>11)&3)*.07)
  const af=[1,.9,.78],az=[0,aH*.38,aH*.7]                   // the big half, stepping in as it goes up
  const vz=aH*.3+vary(n,13,aH*.06)                          // the height the vein crosses at - one height
  const core=()=>{
   B(0,0,-.3,w*1.08,l*1.1,.36,r.scree)                                        // the pad of glacial till
   for(let k=0;k<3;k++)
    B(ax+vary(n,k*3+15,aw*.05),vary(n,k*3+19,l*.04),az[k],aw*af[k],l*af[k]*.94,(k<2?az[k+1]-az[k]:aH-az[2])+.03,k&1?r.dark:r.body)
   B(ax,vary(n,23,l*.05),aH-.02,aw*.82,l*.8,Math.max(.18,aH*.12),r.cap)       // the big half's cap
   B(bx,vary(n,25,l*.05),0,bw,l*.86,bH*.66,r.body)                            // the small half, tipped away
   B(bx+bw*.06,vary(n,25,l*.05),bH*.64,bw*.84,l*.76,bH*.36,r.dark)
   B(bx+bw*.06,vary(n,25,l*.05),bH-.02,bw*.7,l*.66,Math.max(.15,bH*.14),r.cap)  // and its cap
   // THE VEIN, across both halves at the one height - the thing that says the two blocks used to be
   // one stone, and so the one part here that must not be allowed to disappear. At aw*1.03 it stood
   // 1.5% of the block proud of a block the hash shoves by 5%, so it was inside the rock at thirteen
   // positions of sixteen. It is drawn off the face of the course it actually crosses now, with a
   // margin wider than that shove, so it is a line across the stone whatever the hash does.
   const kv=vz<az[1]?0:vz<az[2]?1:2,vm=Math.max(.12,aw*.06)
   B(ax+vary(n,kv*3+15,aw*.05),0,vz,aw*af[kv]+vm*2,l*.3,Math.max(.09,h*.05),r.vein)
   B(bx,vary(n,25,l*.05),vz,bw+vm*2,l*.3,Math.max(.09,h*.05),r.vein)
   B(ax+aw*.5,0,0,Math.max(.1,gap*.5),l*.8,aH*.9,r.crack)                     // the shadowed face inside the split
   B(bx-bw*.5,0,0,Math.max(.1,gap*.5),l*.74,bH*.9,r.crack)
  }
  const sx=((n>>>27)&1)?1:-1
  around(m,core,
   // the splinters wedged in the gap - IN the gap. Drawn at x=0 they were in it only because the
   // default sizes put it near there: the gap's middle moves with aw, which the hash varies, and at
   // the far end of that range a splinter's one visible face was inside the shadowed face of the
   // split. gc is where the gap actually is (RENOVATION.md: a part pinned to a constant).
   [0,sx,()=>{
    const gc=(ax+aw*.5+bx-bw*.5)/2
    B(gc,sx*l*.22,0,gap*1.7,l*.16,.26+sc*.2,r.dark)
    B(gc,-sx*l*.1,0,gap*1.5,l*.12,.18+sc*.14,r.scree)}],
   [-1,0,()=>B(-w*.47,vary(n,21,l*.1),aH*.22,Math.max(.08,w*.04),l*.5,aH*.46,r.vein)],   // the glacial polish
   [1,0,()=>B(w*(.5+sc*.04),-l*.1,-.12,w*.14,l*.4,.2+sc*.16,r.scree)],        // frost-heaved stones at its feet
   [0,-1,()=>B(vary(n,17,w*.1),-l*(.5+sc*.04),-.12,w*.4,l*.14,.18+sc*.14,r.scree)],
   [0,0,()=>{                                                                 // the ice grooves, and the lichen
    B(ax-aw*.18,l*.14,aH+Math.max(.18,aH*.12)-.04,aw*.5,Math.max(.07,l*.05),.06,r.crack)
    B(ax+aw*.1,-l*.18,aH+Math.max(.18,aH*.12)-.04,aw*.44,Math.max(.06,l*.04),.05,r.crack)
    B(ax+aw*.2,l*.2,aH+Math.max(.18,aH*.12),aw*.3,l*.26,.04+sc*.03,r.band)    // the cobble perched on top
    // (THE PATCH AT THE FOOT IS GONE: 5 cm tall, at .3 of the width in, it was inside the pad of
    //  glacial till the stone stands on at every position there is. The lichen that reads is the one
    //  on the sheltered flank, below - a patch under the rock is not lichen, it is a cost.)
    B(bx,vary(n,25,l*.05)+l*.43+Math.max(.07,l*.05)*.2,bH*.4,bw*.5,Math.max(.07,l*.05),bH*.3,r.moss)}],
   ...screeParts(B,n,4,d*.6,sc*.8,[r.scree,r.dark],0,w*.5+aw*.05,l*.5+l*.04,
    [[1,0,.2+sc*.16],[0,-1,.18+sc*.14]]))
  return true
 }

 if(t==='shalestep'){
  // A SHALE SHELF: flat plates of rock stacked and stepping BACK, the way a bedded shale weathers -
  // the soft layers retreat and leave the hard ones standing out over them, so the face is a
  // staircase and not a wall. Every other rock in this file is a mass with things stuck on it; this
  // one is the opposite, a thing made of nothing but layers, which is why it reads as a different
  // rock from thirty metres away rather than as another boulder.
  //
  // Parts: the bedrock it is bedded on, six plates stepping back, a pale seam between two of them,
  // the top plate's overhang and the shadow under it, the capstone, a second bench stepping off one
  // end, three plates that have slid off and lie fanned at the foot, a leaning stack of broken
  // plates propped against the face, the crack up the face and the dry scrub growing out of it, the
  // rubble apron along the foot, a chipped corner, and four chips of scree.
  const n=hashOf(o),r=STONE[(n&1)?'clay':'grey']
  const d=Math.min(w,l),sc=Math.max(.3,Math.min(1.5,d/3))
  // THE STAIRCASE. Every plate shares the BACK edge and each is narrower than the one below, so the
  // face retreats as it climbs and the thing reads as a flight of steps from the front and as a
  // sheer back from behind - which is how a bedded shale actually weathers. The widths come off a
  // function rather than a table so the overhang and the seam can ask for a plate's width instead
  // of carrying a second copy of the arithmetic (RENOVATION.md: a part bolted to a constant on a
  // shape that varies eventually springs off it).
  const plates=6,bed=Math.max(.14,h*.08),deck=h-bed
  const pw=k=>w*(.95-k*.1)                                  // plate k's depth, front to back
  const px=[],pz=[],pl=[]                                   // its centre, its foot, and how long it is
  for(let k=0;k<plates;k++){
   px.push(w*.5-pw(k)*.5+vary(n,k*2+5,w*.012))
   pz.push(bed+deck*k/plates)
   pl.push(l*(1-k*.05)-Math.abs(vary(n,k*2+9,l*.03)))
  }
  const topK=plates-1,top=bed+deck,capH=Math.max(.16,h*.1)
  const core=()=>{
   B(0,0,-.22,w*1.04,l*1.06,.3+bed,r.dark)                                    // the bedrock it is bedded on
   for(let k=0;k<plates;k++)
    B(px[k],vary(n,k*2+13,l*.02),pz[k],pw(k),pl[k],deck/plates+.03,k&1?r.body:r.band)
   B(px[2]-w*.03,vary(n,29,l*.03),pz[3]-Math.max(.05,h*.03),pw(2)+w*.06,pl[2]*.9,Math.max(.07,h*.04),r.vein)  // the pale seam
   B(px[topK]-w*.08,0,top-.03,pw(topK)+w*.16,pl[topK]*.94,capH,r.cap)         // the top plate's overhang
   B(px[topK]-w*.06,0,top-Math.max(.09,h*.05),pw(topK)+w*.1,pl[topK]*.8,Math.max(.09,h*.05),r.crack)  // the shadow under it
   B(px[topK],0,top+capH-.02,pw(topK)*.8,pl[topK]*.7,Math.max(.12,h*.07),r.band)   // the capstone
   B(px[1]+pw(1)*.2,l*.38,pz[1],pw(1)*.5,l*.26,deck*.42,r.body)               // the bench stepping off one end
   B(px[1]+pw(1)*.2,l*.38,pz[1]+deck*.42,pw(1)*.44,l*.22,Math.max(.09,h*.05),r.cap)
   B(px[2]-pw(2)*.5,-l*.06,pz[1],Math.max(.08,w*.045),l*.34,deck*.62,r.crack) // the crack up the face
  }
  around(m,core,
   [-1,0,()=>{                                                               // three plates slid off, fanned out
    for(let k=0;k<3;k++){
     const off=.34+k*.13+((n>>>(k*3+17))&3)*.03
     B(-w*(.3+off*.4),vary(n,k*3+21,l*.2)+(k-1)*l*.16,.02+k*.07,w*(.3-k*.05),l*(.42-k*.07),Math.max(.1,h*.06),k&1?r.band:r.scree)
    }}],
   // a stack of plates propped ON the face, which means in front of it: at -w*.16 the stack stood
   // inside the third plate up and was drawn inside the shelf it was leaning against.
   [-1,1,()=>{
    B(-w*.36,l*.3,.02,w*.2,l*.2,h*.52,r.dark)
    B(-w*.40,l*.3,h*.5,w*.24,l*.22,Math.max(.1,h*.06),r.cap)}],
   // the rubble apron along the foot. Kerb-low and close in on purpose - it reaches outside the box
   // the item claims, and anything TALL out there is something you drive through (tools/sizes.mjs).
   [0,-1,()=>B(vary(n,25,w*.08),-l*(.5+sc*.05),-.06,w*.74,l*.16,.16+sc*.12,r.scree)],
   [0,1,()=>B(vary(n,27,w*.08),l*(.5+sc*.05),-.06,w*.6,l*.14,.14+sc*.1,r.scree)],
   [1,0,()=>B(w*.5-w*.02,vary(n,23,l*.18),pz[2],Math.max(.1,w*.05),l*.2,deck*.3,r.crack)],   // the chipped corner
   [0,0,()=>B(px[2]-pw(2)*.5,-l*.06,pz[1]+deck*.62,w*.16,l*.22,.14+sc*.16,r.moss)],          // the scrub in the crack
   ...screeParts(B,n,4,d*.68,sc*.75,[r.scree,r.dark],0,w*.53,l*.54,
    [[0,-1,.16+sc*.12],[0,1,.14+sc*.1],[-1,0,Math.max(.1,h*.06)]]))
  return true
 }

 return false
}
