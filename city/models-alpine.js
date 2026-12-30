// Alpine - the cold and the high. Part of the "nature" category in city/catalogue.js (rank 2), and
// NEW work rather than a renovation: neither model here was drawn anywhere before.
//
// The models this file is responsible for:
// cairn frozenPool
//
// WHY THIS FILE EXISTS. Every prop in the game used to be drawn by one 1,434-line function in
// models.js, so work on the models could only ever be done by one agent at a time. They live one
// group to a file now, and a new group gets a new file for exactly the same reason: the model chain
// in city/models.js asks each function in turn and the FIRST to say yes wins, so two files claiming
// one type name means one of them silently never draws again - no error, nothing wrong-looking in
// the diff. tools/modelsplit.mjs and tools/typenames.mjs are what catch that.
//
// HOW A FILE CLAIMS ITS TYPES. Export one `<name>Model(m,o)`, add it to the CATEGORY list in
// city/models.js (one line, alongside the import), and answer `true` for the types you draw and
// `false` for everything else. Nothing else wires a model in. A type nobody PLACES is a different
// failure and tools/catalogue.mjs is what reports it, so a new model is not finished until some
// generator puts one in the world.
//
// Read RENOVATION.md before you change a shape. The short version: "more cubey" means MORE BOXES,
// each one a part you can NAME, never a smoother curve. Five to ten colours. Nothing perfectly flat,
// straight or uniform - vary by a hash of the position, never Math.random(), because the chunk mesh
// is built once and kept.
//
// WHAT MAKES COLD GROUND READ AS COLD, which is the whole of this pair. Two things, and neither of
// them is "paint it white". The rock up here is SHATTERED rather than worn - frost splits it along
// its beds every winter, so alpine stone is angular blocks with their corners still on and never a
// rounded lump. And the white is not one white: snow in shadow is blue, because the sky is the only
// thing lighting it; rime frozen onto a windward face is nearly grey; and lake ice over dark water
// is the one genuinely saturated colour in a snow field. So everything below is built out of blocks
// with square corners, and the whites are three different colours rather than one.
import {mix} from './region.js'

// THE STONE up here, one colour per BED of rock rather than shades of one: the Mesher already
// darkens a box's sides for us, so hand-shading a face only makes it look dirty (RENOVATION.md
// rule 3). Two families, so two cairns on one pass are not cut out of the same quarry.
const STONE={
 grey :{body:'#8b8375',dark:'#6d675d',band:'#a0968a',cap:'#b6ac9c'},
 slate:{body:'#6a6676',dark:'#504c5c',band:'#817b8e',cap:'#9a94a4'},
}
// THE WHITES, THE ICE AND THE WATER UNDER IT.
const RIME='#e4ecf2',SNOW='#f6fafd',SHADE='#bdd3e6',ICE='#8fd3e6',DEEP='#3f9fc4',WATER='#15465c'
const LICHEN='#9bb04a',BLAZE='#ff6a3d',TIMBER='#6b4a2e',TIN='#c9d2dc',REED='#b9a165'

// A HASH OF WHERE IT STANDS, never Math.random(): the chunk mesh is built once and kept, so anything
// that depends on WHEN cannot work, and anything keyed on a position in metres has to go through
// mix() or the low bits it reads were never mixed at all (AUDIT.md, "Hashing a position").
const hashOf=o=>mix(11,Math.round(o.x*4),Math.round(o.y*4))
// a signed wobble in [-amp,amp] off bit k of that hash - the thing that stops anything being uniform
const vary=(n,k,amp)=>((((n>>>k)&7)/7)-.5)*2*amp

// WHICH SIDE OF THE BODY A PART IS ON. The 2D city paints in call order, so a part on the far side
// has to go down BEFORE the mass that hides it and one on the near side AFTER. (0,0) means "sitting
// on top", which always goes after. In 3D there is no canvas, every part draws once and the depth
// buffer sorts them - which is why this reads `!m.c` first.
const after=(m,nx,ny)=>!m.c||(!nx&&!ny)||nx*m.ax+ny*m.ay>0
const around=(m,core,...parts)=>{
 for(const p of parts)if(!after(m,p[0],p[1]))p[2]()
 core()
 for(const p of parts)if(after(m,p[0],p[1]))p[2]()
}

// A CIRCLE BUILT OUT OF THREE BLOCKS - an axis-aligned octagon inscribed in radius R: the wide band,
// the tall band, and the square that fills the four diagonals. A frozen pool is a round thing and
// this is the cubey answer to a round thing; a sixteen-sided polygon is the one shape RENOVATION.md
// says never to draw.
const octa=(B,x,y,z,R,hgt,col)=>{
 B(x,y,z,R*1.848,R*.765,hgt,col);B(x,y,z,R*.765,R*1.848,hgt,col);B(x,y,z,R*1.306,R*1.306,hgt,col)
}

export function alpineModel(m,o){
 const {type:t,w,l,h}=o,B=m.box.bind(m)

 if(t==='cairn'){
  // A CAIRN is the only thing on a high pass that somebody BUILT, and it is built out of whatever was
  // lying next to it - which is why it has to read as a STACK of separate stones and never as a cone.
  // Parts: three footing slabs bedded into the ground, two kerb stones set on edge so the footing
  // cannot spread, five dry courses each narrower than the one below and shoved off it, a pale bed of
  // softer rock through the middle, the chock stone jammed in one flank that stops the stack
  // shifting, the capstone set flat and overhanging, a crust of rime on top of it, the painted
  // waymark blaze on the face that gets the sun, a patch of lichen on the weather side, the
  // weathered stake standing in the pile with a tin arrow nailed to it, and the two stones that have
  // already come off.
  const n=hashOf(o),r=STONE[(n&1)?'grey':'slate']
  // The foot of the stack sits .12 above the footing and the rime sits on the capstone, so both come
  // out of the height before the courses are shared out - a stack built to `h` and then capped is a
  // cairn a fifth of a metre taller than the box it claims, every time.
  const rimeH=.055,capH=Math.max(.16,h*.11),stackH=Math.max(.5,h-capH-rimeH-.12)
  const lean=vary(n,3,1)*w*.085,courses=5
  // No two courses the same thickness either: equal courses read as a wedding cake, which is the
  // other way a pile of blocks stops looking like a pile of blocks.
  const fr=[0,1,2,3,4].map(k=>.78+((n>>>(k*2+1))&3)*.16),sum=fr.reduce((a,b)=>a+b,0)
  const sx=((n>>>19)&1)?1:-1
  // THE COURSES ARE WORKED OUT BEFORE ANYTHING IS DRAWN, because the blaze, the lichen and the chock
  // stone are bolted to the course they sit on - and the courses LEAN. Pinned instead to a constant
  // fraction of the width, a lichen patch on a cairn that leaned the other way ends up a hand's
  // breadth clear of the stone it is growing on (RENOVATION.md, "a part pinned to a constant, on a
  // thing whose shape varies, eventually springs from nothing"). Measured before this was written
  // that way: one cairn position in thirteen came out as two separate pieces.
  const C=[]
  for(let k=0,z=.12;k<courses;k++){
   const th=stackH*fr[k]/sum
   C.push({x:lean*k+vary(n,k*3+5,w*.045),y:vary(n,k*3+9,l*.045),z,th,f:.92-k*.11})
   z+=th
  }
  const cap=C[courses-1],capZ=cap.z+cap.th
  const core=()=>{
   B(0,0,-.22,w,l,.34,r.dark)                                          // the footing, bedded in
   // (TWO MORE BEDDING SLABS USED TO LIE ON IT, w*.62 and w*.5 across, drawn 2 cm proud of the footing
   //  and under a first course that is w*.92 wide - so each one showed a two-centimetre sliver of its
   //  own edge and nothing else, at eight and eleven of sixteen positions. They were there to break
   //  the footing's square outline, which a box narrower than the footing and narrower than the
   //  course on top of it cannot do. Deleted: the footing itself is the part that reads.)
   for(let k=0;k<courses;k++){
    const c=C[k]
    B(c.x,c.y,c.z,w*c.f,l*c.f,c.th+.03,k&1?r.dark:r.body)
    // the pale bed of softer rock through the middle, proud of the course it belongs to
    if(k===2)B(c.x,c.y,c.z+c.th*.4,w*(c.f+.05),l*(c.f+.05),Math.max(.07,c.th*.34),r.band)
   }
   B(cap.x+lean,cap.y,capZ-.03,w*.54,l*.52,capH+.03,r.cap)             // the capstone, set flat
   B(cap.x+lean,cap.y,capZ+capH-.03,w*.4,l*.38,rimeH,RIME)             // and the rime on top of it
  }
  // where a part bolted to course k sits: its own centre, out to a fraction of that course's face
  const on=(k,side,fr2)=>C[k].x+side*w*C[k].f*fr2
  around(m,core,
   // the kerb stones set on edge, on the two sides the footing would spread towards
   [0,-1,()=>B(vary(n,13,w*.09),-l*.43,0,w*.44,l*.16,.3,r.band)],
   [0,1,()=>B(vary(n,16,w*.09),l*.45,0,w*.38,l*.14,.26,r.dark)],
   // the chock stone jammed in the bottom flank, and the blaze painted on the face above it
   [sx,0,()=>{
    B(on(0,sx,.46),C[0].y-l*.15,.14,w*.22,l*.3,stackH*.32,r.band)
    B(on(2,sx,.5),C[2].y+l*.02,C[2].z+C[2].th*.18,Math.max(.05,w*.05),l*.22,C[2].th*.9,BLAZE)}],
   // lichen on the sheltered face, growing on the fourth course. On a SIDE the stake is not on: the
   // stake stands in the near corner and when the hash put the lichen on the same flank the green
   // patch read as a cap on top of the post rather than as growth on the stone.
   [0,1,()=>B(C[3].x+vary(n,26,w*.12),C[3].y+l*C[3].f*.46,C[3].z+C[3].th*.3,w*.2,l*.11,.15,LICHEN)],
   // the stake standing in the pile, and the tin arrow nailed to it
   [0,-1,()=>{
    B(w*.23,-l*.27,.08,.15,.15,h*.74,TIMBER)
    B(w*.23+.26,-l*.27,h*.6,.44,.11,.2,TIN)}],   // the arrow clear of the pile, not into it
   // and the two that have already come off, lying against the foot they fell from
   [-1,-1,()=>B(-w*.45,-l*.33,0,w*.3,l*.26,.24,r.dark)],
   [1,1,()=>B(w*.42,l*.37,0,w*.26,l*.22,.19,r.band)])
  return true
 }

 if(t==='frozenPool'){
  // A FROZEN TARN: a pool in a frost-shattered rock bowl, iced over, with the drift banked against
  // its lee rim. The thing that makes ice read as ICE rather than as a pale puddle is that it is not
  // one surface - it is a plate that has been shoved about all winter, so it has ridges pushed up
  // where two sheets met, cracks running off them, and one place where it is thin enough to see the
  // water. Parts: the shattered rock bowl under it, six rim blocks set round the edge, four wedges
  // of drift banked against the lee side, the ice plate itself, the clear pane where the ice is
  // thin, two pressure ridges shoved up across it, three cracks running off them, the open hole with
  // its lip of broken ice, the slab of rock frozen in near the shallow end, and the reeds frozen in
  // beside it. Low enough to drive across, which is why it is not placed as something you hit.
  const n=hashOf(o),r=STONE[(n>>>2&1)?'grey':'slate']
  const R=Math.min(w,l)/2
  // WHICH WAY THE WIND CAME FROM, and then everything that depends on the wind is placed off that one
  // bearing rather than off four hand-picked corners. That is what keeps the parts from landing on
  // top of each other when the hash flips a sign - the rock slab used to be dealt the same quadrant
  // as the open hole, so a third of these pools had a boulder sitting in the middle of their water.
  const sx=((n>>>17)&1)?1:-1,sy=((n>>>21)&1)?1:-1,lee=Math.atan2(sy,sx)
  const at=(bearing,d)=>[Math.cos(bearing)*R*d,Math.sin(bearing)*R*d]
  const [px,py]=at(lee+Math.PI,.4)          // swept clear of snow, so the clearest ice is here
  const [hx,hy]=at(lee+1.5708,.46)          // the open hole, off to one side of the wind
  const [gx,gy]=at(lee-1.5708,.5)           // and the shallow end, off to the other
  const core=()=>{
   octa(B,0,0,-.3,R*.96,.36,r.dark)                             // the bowl the water sits in
   octa(B,0,0,.02,R*.82,.1,ICE)                                 // the plate
   // the clear pane: the windward side, swept bare, thin enough to see the water through
   B(px,py,.09,R*.62,R*.56,.045,DEEP)
  }
  const parts=[]
  // SIX RIM BLOCKS, not a ring: frost splits this rock along its beds, so the edge of a tarn is
  // individual blocks tipped at their own angles with gaps between them. No two the same size and
  // none of them set level, both off the pool's own hash.
  for(let k=0;k<6;k++){
   const a=k*1.0472+((n>>>(k*3))&7)/8*.35
   const bx=Math.cos(a)*R*.9,by=Math.sin(a)*R*.9
   const bw=R*(.3+((n>>>(k*2+1))&3)*.07),bh=.2+((n>>>(k*2+9))&3)*.1
   parts.push([bx,by,()=>B(bx,by,-.06,bw,bw*.84,bh,k%3===1?r.body:r.band)])
  }
  // THE DRIFT, banked against the LEE rim only - snow on every side of a pool is snow that has never
  // been blown anywhere. Each wedge is set on a bearing out of the middle rather than at a corner of
  // its own, so it overlaps the plate whichever way the wind came from: a drift pinned to constants
  // on a thing whose proportions vary is a drift that eventually stands clear of its own pool
  // (RENOVATION.md, "a part pinned to a constant"). Bright on top, blue where it lies deep - the
  // Mesher shades the sides for us, so these are two depths of snow and not a hand-shaded one.
  for(let k=0;k<4;k++){
   const a=lee+(k-1.5)*.52+vary(n,k*2+11,.12)
   const dx=Math.cos(a)*R*.74,dy=Math.sin(a)*R*.74
   parts.push([Math.cos(a),Math.sin(a),()=>{
    B(dx,dy,-.04,R*.46,R*.44,.26+((n>>>(k+5))&3)*.05,k&1?SHADE:SNOW)
    B(dx*.72,dy*.72,.2,R*.3,R*.3,.1,SNOW)
   }])
  }
  parts.push([0,0,()=>{
   // the two pressure ridges, where two sheets met and one rode over the other
   B(vary(n,7,R*.2),R*.22,.1,R*1.3,R*.1,.17,SNOW)
   B(-R*.3,-R*.34+vary(n,10,R*.14),.1,R*.14,R*.9,.13,SNOW)
   // three cracks running off them - thin, dark, and not one of them straight across
   for(let k=0;k<3;k++){
    const cy=(k-1)*R*.42+vary(n,k*3+13,R*.1)
    B(vary(n,k*3+19,R*.3),cy,.08,R*(.8+((n>>>(k+3))&3)*.12),.07,.055,WATER)
   }
   // the hole, and the broken ice heaped on the lip it was cut out onto
   // THE HOLE, standing a little proud of the ice instead of flush in it. The plate runs from .02 to
   // .12 and the water was drawn from -.02 to .11, so the one dark thing on a white pool - the whole
   // point of an ice-fishing hole - was inside the ice at every position there is. A chunk mesh has no
   // holes: water you can see is water drawn on TOP of what it is cut through.
   B(hx,hy,-.02,R*.34,R*.3,.17,WATER)
   B(hx*1.3,hy,.1,R*.22,R*.3,.1,SNOW)
   B(hx,hy*1.28,.1,R*.3,R*.14,.08,SHADE)
  }])
  // the slab frozen in at the shallow end, and the reeds frozen in beside it. Both are set off the
  // shallow end's own bearing, so a reed is always over the plate and never out past the rim.
  parts.push([gx,gy,()=>{
   B(gx,gy,.04,R*.4,R*.34,.3+Math.abs(vary(n,25,.12)),r.body)
   for(let k=0;k<3;k++){
    const [rx,ry]=at(lee-1.5708+(k-1)*.3,.38+k*.05)
    B(rx+vary(n,k*2+27,R*.05),ry,.08,.09,.09,h*(.7+((n>>>(k+11))&3)*.14),REED)
   }
  }])
  around(m,core,...parts)
  return true
 }

 return false
}
