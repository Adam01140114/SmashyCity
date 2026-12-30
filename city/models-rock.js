// Rock and landform - rank 2 in the renovation order (city/catalogue.js, category "nature").
//
// The models this file is responsible for:
// boulder crag basalt volcano lavacrust glassflow island hillPot basin
//
// Of those, four are drawn elsewhere and were deliberately LEFT there, because another agent owns
// those files: hillPot by city/hills.js, basin by city/civic.js (furnishing), lavacrust by
// city/lavabank.js and glassflow by city/obsidian.js. The five renovated here are the ones that
// were in the else-if ladder at the end of city/models.js.
//
// THE BIG LANDFORMS HAVE MOVED ON AGAIN, to city/models-landform.js: mesa, butte and spike were cut
// out of here (with the BEDS lookup they used) and joined by seaStack out of city/scenic.js, so the
// skyline-sized rock has one owner. Do not write a second copy of any of the four back in here.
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
// box's sides for us, so hand-shading a face only makes it look dirty (RENOVATION.md rule 3). Seven
// named beds per family, and a model draws all seven, which is how each one lands inside Robert's
// five-to-ten without anybody counting by hand.
const STONE={
 grey :{body:'#8b8375',dark:'#6d675d',band:'#a0968a',cap:'#b6ac9c',crack:'#474440',scree:'#7e7669',moss:'#788b4a'},
 slate:{body:'#6a6676',dark:'#504c5c',band:'#817b8e',cap:'#9a94a4',crack:'#332f3c',scree:'#5b5668',moss:'#6f8355'},
 red  :{body:'#b05f38',dark:'#8c4830',band:'#c97a4a',cap:'#e09a67',crack:'#5a3026',scree:'#9c5c3e',moss:'#8c9a4e'},
 clay :{body:'#a8562f',dark:'#833f27',band:'#c0703d',cap:'#d98f55',crack:'#52291f',scree:'#92512f',moss:'#7f8f46'},
 ash  :{body:'#4a4244',dark:'#372f33',band:'#5c5256',cap:'#6e6367',crack:'#231f22',scree:'#403a3d',moss:'#a8a152'},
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
const screeParts=(B,n,count,R,s,cols,z=0,hw=R,hl=R)=>{
 const out=[]
 for(let k=0;k<count;k++){
  const a=k*2.399+((n>>>(k*3))&15)/16*1.45
  const c=s*(.42+((n>>>(k*2+1))&3)*.2)
  const ca=Math.abs(Math.cos(a)),sa=Math.abs(Math.sin(a))
  const edge=Math.min(ca>1e-4?hw/ca:1e9,sa>1e-4?hl/sa:1e9)
  const rr=Math.min(R*(.78+((n>>>(k*2+5))&7)/22),edge+c*.4)
  const x=Math.cos(a)*rr,y=Math.sin(a)*rr
  out.push([x,y,()=>B(x,y,z,c,c*.82,c*.62,cols[k%cols.length])])
 }
 return out
}

export function rockModel(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m)

 if(t==='boulder'){
  // A BOULDER IS A STACK OF WHAT IT BROKE INTO: tiers of block, each narrower than the one below and
  // shoved off it, so the silhouette STEPS instead of tapering. Parts: three or four tiers, one pale
  // bed of softer stone through the middle, the split driven down from the top, a cap of harder
  // stone left standing, a shelf off one flank with the undercut beneath it, the shoulder that broke
  // off leaning on the other, five chips of scree, and lichen where the weather gets at it.
  // An `outcrop` boulder is the same rock half buried in a slope, so its stack starts a height down.
  const n=hashOf(o),r=STONE[o.red?'red':(n&1)?'grey':'slate']
  const out=!!o.outcrop,z0=out?-h:0,T=h-z0,d=Math.min(w,l),sc=Math.max(.26,Math.min(1.5,d/3.2))
  const tiers=out?4:3,capH=Math.max(.2,T*.1),bodyH=T-capH
  const lean=vary(n,3,1)*d*.07
  // no two tiers the same thickness either - equal tiers read as a wedding cake, which is the other
  // way a stack of blocks stops looking like rock
  const fr=[0,1,2,3].map(k=>.7+((n>>>(k*2+1))&3)*.2),sum=fr.slice(0,tiers).reduce((a,b)=>a+b,0)
  const cf=.44+((n>>>17)&3)*.05,cf2=.46+((n>>>19)&3)*.05,cx=lean*2+d*.06,cy=-d*.04
  const core=()=>{
   let z=z0
   for(let k=0;k<tiers;k++){
    const f=1-k*(out?.13:.16)-Math.abs(vary(n,k*3+5,.032)),th=bodyH*fr[k]/sum
    B(lean*k+vary(n,k*3+7,d*.035),vary(n,k*3+11,d*.035),z,w*f,l*f,th+.03,k&1?r.dark:r.body)
    z+=th
   }
   B(lean,0,z0+T*(.32+((n>>>13)&3)*.06),w*.99,l*.99,Math.max(.08,T*.06),r.band)         // the bed
   // the split: a crack driven down ONE FACE, inset inside the narrowest tier it passes. Drawn full
   // width it is not a crack, it is a black fin standing out of the rock - which is what it was.
   B(lean*1.4+(((n>>>15)&1)?1:-1)*w*.16,0,z0+bodyH*.3,Math.max(.09,w*.05),l*.5,bodyH*.58,r.crack)
   B(cx,cy,z0+bodyH-.02,w*cf,l*cf2,capH+.04,r.cap)                                      // the cap
   // the perched block: the piece still sitting on the cap. Without it every boulder ends in one
   // wide flat square and a field of them reads as paving slabs on posts.
   B(cx+d*.1*(((n>>>24)&1)?1:-1),cy+d*.08,z0+bodyH+capH,w*cf*.5,l*cf2*.48,capH*.7+.05,r.band)
  }
  const sx=((n>>>21)&1)?1:-1,sy=((n>>>22)&1)?1:-1
  around(m,core,
   [sx,0,()=>{                                                                          // the shelf
    B(sx*w*.52,vary(n,23,l*.2),h*.42,w*.3,l*.56,Math.max(.14,h*.09),r.band)
    B(sx*w*.46,vary(n,23,l*.2),h*.28,w*.22,l*.44,Math.max(.1,h*.13),r.crack)}],         // and its undercut
   [-sx,sy,()=>{                                                                        // the shoulder
    B(-sx*w*.44,sy*l*.36,.01,w*.4,l*.38,h*(.3+((n>>>25)&3)*.05),r.dark)
    B(-sx*w*.5,sy*l*.42,h*.3,w*.26,l*.24,Math.max(.12,h*.1),r.body)}],
   [0,0,()=>{                                                                           // the lichen
    // a PATCH, on some of them - at a quarter of the top it stopped being lichen and became a lawn,
    // and every boulder in the field wore the same one
    if((n>>>27)&1)B(cx-d*.11,cy-d*.1,z0+bodyH+capH+.02,w*.14,l*.16,.03+sc*.02,r.moss)
    B(sx*w*.3,-sy*l*.3,.02,w*.26,l*.18,.04+sc*.03,r.moss)}],
   ...screeParts(B,n,5,d*.62,sc,[r.scree,r.dark],0,w*.5,l*.5))
  return true
 }

 if(t==='crag'){
  // A CRAG IN THE LAVA FIELDS: a tower of cooled rock on its own buried foot, split by a fissure
  // with the heat still in it. Parts: the foot, four stepped tiers, an ash bed, the crumbling cap,
  // sulphur crusting it, the fissure, the ember inside the fissure, a shelf on the far flank, the
  // slab that slid off it, and scree. The world gives it a style, so two crags in one field are cut
  // differently even before the position hash gets to them.
  const n=hashOf(o)^Math.imul(s|0,2654435761),r=STONE.ash
  const d=Math.min(w,l),sc=Math.max(.3,Math.min(1.4,d/4))
  const capH=Math.max(.3,h*.08),base=.2,bodyH=Math.max(.6,h-capH-base)
  const lean=vary(n,2,1)*d*.06
  const core=()=>{
   B(0,0,-3,w*1.05,l*1.05,3.4,r.dark)                                    // the foot, buried in the field
   for(let k=0;k<4;k++){
    const f=1-k*.12-Math.abs(vary(n,k*3+4,.035))
    B(lean*k+vary(n,k*3+6,d*.04),vary(n,k*3+10,d*.04),base+bodyH*k/4,w*f,l*f,bodyH/4+.05,k&1?r.body:r.dark)
   }
   B(lean,0,base+bodyH*.42,w*.99,l*.99,Math.max(.1,h*.05),r.band)        // the ash bed
   B(lean*2+d*.05,0,base+bodyH-.02,w*.6,l*.66,capH+.04,r.cap)            // the crumbling cap
   // sulphur crusting the cap - on about half of them. On every one it stops being a crust and
   // becomes a yellow postage stamp that every crag in the field is wearing.
   if((n>>>27)&1)B(lean*2.3,d*.06,base+bodyH+capH,w*.18,l*.16,.07+sc*.05,r.moss)
  }
  const sx=((n>>>19)&1)?1:-1
  around(m,core,
   [sx,0,()=>{                                                           // the fissure, and the heat in it
    B(sx*w*.46,0,base+bodyH*.22,Math.max(.12,w*.09),l*.42,bodyH*.64,r.crack)
    B(sx*w*.5,0,base+bodyH*.24,Math.max(.1,w*.06),l*.26,bodyH*.52,EMBER)
    B(sx*w*.53,0,base+bodyH*.26,Math.max(.08,w*.035),l*.14,bodyH*.3,GLOW)}],
   [-sx,0,()=>{                                                          // the shelf, and the slab off it
    B(-sx*w*.5,vary(n,21,l*.18),base+bodyH*.5,w*.3,l*.5,Math.max(.2,h*.07),r.band)
    B(-sx*w*.62,l*.2,.02,w*.22,l*.3,h*.26,r.dark)}],
   ...screeParts(B,n,5,d*.66,sc,[r.scree,r.dark],0,w*.5,l*.5))
  return true
 }

 if(t==='basalt'){
  // BASALT COLUMNS, not a lump. The rock cools in prisms, so this is a knot of five upright blocks
  // of different heights, each with its own cracked top, standing on the pavement they grew out of -
  // something a player can walk between rather than round. One has toppled over and lies where it
  // fell, the gap they split along still has heat in it, and sulphur crusts one of the tops.
  const n=hashOf(o)^Math.imul(s|0,2654435761),r=STONE.ash
  const cw=w*.3,cl=l*.32,pad=Math.max(.12,h*.09)
  const px=[-.3,.26,0,-.22,.3],py=[-.26,-.3,.1,.3,.26]
  const ch=[0,1,2,3,4].map(k=>h*(.46+((n>>>(k*3))&7)/9))
  const core=()=>{
   B(0,0,0,w*.96,l*.96,pad,r.dark)                                       // the pavement they stand on
   for(let k=0;k<5;k++){
    B(px[k]*w+vary(n,k*2+17,cw*.12),py[k]*l+vary(n,k*2+21,cl*.12),pad*.9,cw,cl,ch[k],k%2?r.body:r.dark)
    B(px[k]*w,py[k]*l,pad*.9+ch[k],cw*.92,cl*.92,Math.max(.07,h*.05),k===2?r.band:r.cap)   // its cracked top
   }
   B(0,0,pad,w*.72,l*.1,h*.2,r.crack)                                    // the gap they split along
  }
  around(m,core,
   [1,1,()=>{                                                            // the one that toppled over
    B(w*.42,l*.3,.03,w*.5,cl*.9,cw*.8,r.dark)
    B(w*.63,l*.3,.03,Math.max(.08,cw*.22),cl*.84,cw*.74,r.cap)}],
   [0,0,()=>{                                                            // the heat in the gap, and sulphur
    B(0,0,pad*.6,Math.max(.1,w*.1),l*.1,h*.24,EMBER)
    B(px[3]*w,py[3]*l,pad*.9+ch[3]+Math.max(.07,h*.05),cw*.7,cl*.6,.06,r.moss)}],
   ...screeParts(B,n,4,Math.min(w,l)*.72,.5,[r.scree,r.band],0,w*.5,l*.5))
  return true
 }

 if(t==='volcano'){
  // A VOLCANO: nine stepped tiers, each shoved a little off the one below so the mountain is not a
  // pyramid, standing on its own ash plain. Parts: the ash plain, nine tiers, lava in channels down
  // every face the camera can see, the landslide scar down one flank, a parasitic cone on another
  // with its own glowing vent, four rim blocks with a notch blown out of one, the crater floor, the
  // white core of it, and obsidian blocks thrown out round the foot. (Its smoke: city/game.js.)
  const n=hashOf(o),r=STONE.ash
  const steps=9,rimH=Math.max(.9,h*.05),coneH=h-rimH
  const top=1-.8*(steps-1)/steps
  const core=()=>{
   B(0,0,-.2,w*1.26,l*1.26,Math.max(.4,h*.02),r.scree)                   // the ash plain
   for(let k=0;k<steps;k++){
    const f=1-k/steps*.8
    B(vary(n,k*3+3,w*.013),vary(n,k*3+7,l*.013),coneH*k/steps,w*f,l*f,coneH/steps+.06,[r.body,r.dark,r.band,r.dark][k%4])
   }
   // the rim: four blocks of lighter rock round the crater, one of them lower - the notch it blew out
   const rw=w*top,rl=l*top,nx0=((n>>>21)&1)?1:-1
   for(const [nx,ny] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const notch=nx===nx0&&!ny
    B(nx*rw*.42,ny*rl*.42,coneH-.04,ny?rw*.98:rw*.2,nx?rl*.98:rl*.2,notch?rimH*.45:rimH,r.cap)
   }
   B(0,0,coneH-.1,rw*.7,rl*.7,.14,EMBER)                                 // the crater floor
   B(0,0,coneH+.02,rw*.4,rl*.4,.12,CORE)                                 // and the white of it
  }
  const parts=[]
  // THE LAVA. Channels down each face, in segments, shifted left and right as they go so a channel
  // bends instead of running straight (RENOVATION.md rule 4: nothing perfectly straight).
  for(const [dx,dy] of [[0,-1],[1,0],[-1,0],[0,1]])parts.push([dx,dy,()=>{
   for(let k=0;k<steps-2;k++){
    const f=1-k/steps*.8,e=f*w/2+.05,a=(k%2?1.5:-1.2)+vary(n,k*2+11,1.4)
    B(dx*e+dy*a,dy*e+dx*a,coneH*k/steps,dx?.1:1.3,dy?.1:1.3,coneH/steps+.03,k%3?EMBER:GLOW)
   }
  }])
  const sx=((n>>>17)&1)?1:-1
  // the landslide scar: a wedge torn out of one flank, with the rubble heaped at the bottom of it
  parts.push([sx,0,()=>{
   B(sx*w*.3,vary(n,19,l*.1),coneH*.18,w*.2,l*.3,coneH*.6,r.crack)
   B(sx*w*.42,vary(n,19,l*.1),0,w*.26,l*.4,Math.max(.6,h*.05),r.scree)
  }])
  // the parasitic cone: a second, much smaller vent that opened on the far flank
  parts.push([-sx,1,()=>{
   const cw=w*.17,cz=coneH*.1
   B(-sx*w*.34,l*.2,cz,cw,cw,h*.1,r.dark)
   B(-sx*w*.34,l*.2,cz+h*.1,cw*.72,cw*.72,h*.06,r.body)
   B(-sx*w*.34,l*.2,cz+h*.16,cw*.4,cw*.4,.12,EMBER)
   B(-sx*w*.34,l*.2,cz+h*.17,cw*.2,cw*.2,.1,GLOW)
  }])
  around(m,core,...parts,...screeParts(B,n,5,w*.62,w*.055,[r.crack,r.scree]))
  return true
 }

 if(t==='island'){
  // A ROUNDABOUT ISLAND, BUILT OUT OF BLOCKS. It used to be a sixteen-sided polygon, which is the one
  // thing RENOVATION.md says never to do - so the circle is now three blocks (octa) and the rim is
  // sixteen separate KERBSTONES, each as long as the arc it covers, which is both more cubey and the
  // only version that reads as kerb when you are stopped a metre from it.
  // Parts: the paved pad, sixteen kerbstones (one dropped, where people cross), the lawn, the raised
  // mound, eight beds of soil with flowers in them, and whichever centrepiece this junction got -
  // a tree, a fountain (its jets are animated in city/neighborhood.js) or a statue.
  const n=hashOf(o),R=5.72
  const kerb='#c7bdab',kerbTop='#e3d9c6',lawn='#6fb84f',mound='#8ccb5e',soil='#8a6b4a'
  const flA='#f45546',flB='#ffd23f'
  const drop=(n>>>5)&15
  const core=()=>{
   octa(B,0,0,0,5.5,.3,kerb)                                             // the paved pad inside the kerb
   octa(B,0,0,.3,5.12,.15,lawn)                                          // the lawn
   octa(B,0,0,.44,3.62,.2,mound)                                         // the mound in the middle of it
   if(s===0){
    // the tree: a trunk with a kink in it, a bough, and three tiers of canopy
    B(0,0,.62,.52,.52,1.5,'#8b5a36');B(vary(n,9,.16),vary(n,12,.16),2.12,.44,.44,.8,'#8b5a36')
    B(.5,0,2.3,.9,.2,.18,'#8b5a36')
    B(0,0,2.8,3.3,3.3,1.2,'#4e9a3e');B(vary(n,15,.3),vary(n,18,.3),3.9,2.5,2.5,.9,lawn)
    B(vary(n,21,.25),vary(n,24,.25),4.7,1.5,1.5,.6,mound)
   }else if(s===1){
    // the fountain: a plinth, the water in it, the column, the upper bowl and the spout over it
    octa(B,0,0,.64,1.95,.46,kerb);octa(B,0,0,1.02,1.62,.1,'#5fc9e0')
    B(0,0,1.04,.72,.72,1.2,kerbTop);B(0,0,2.24,1.42,1.42,.2,kerb)
    B(0,0,2.44,1.04,1.04,.08,'#5fc9e0');B(0,0,2.52,.36,.36,.28,kerbTop)
    B(0,0,2.8,.2,.2,.3,'#c9f4ff')
   }else{
    // the statue: a plinth, a figure on it with one arm raised, and the plaque on the front
    B(0,0,.64,2,2,.5,kerb);B(0,0,1.14,1.5,1.5,.22,kerbTop)
    B(0,0,1.36,.66,.5,1.1,'#c9a24a');B(0,0,2.46,.46,.42,.42,'#c9a24a')
    B(.42,0,1.9,.6,.22,.22,'#8c6a2a');B(-.38,0,2.1,.22,.22,.7,'#8c6a2a')
    B(0,-1.02,.84,.9,.08,.4,'#8c6a2a')
   }
  }
  const parts=[]
  for(let k=0;k<16;k++){
   const a=k/16*6.2832,cx=Math.cos(a)*R,cy=Math.sin(a)*R
   const arc=2.28,sw=.52+arc*Math.abs(Math.sin(a)),sl=.52+arc*Math.abs(Math.cos(a))
   const col=k===drop?kerbTop:kerb
   const z=k===drop?0:.02+((n>>>(k%12))&1)*.045                          // no two stones set quite level
   parts.push([cx,cy,()=>B(cx,cy,z,sw,sl,k===drop?.26:.36,col)])
  }
  for(let k=0;k<8;k++){
   const a=k/8*6.2832+.39,bx=Math.cos(a)*4.3,by=Math.sin(a)*4.3
   parts.push([bx,by,()=>{
    B(bx,by,.45,1.15,1.15,.16,soil)
    B(bx+vary(n,k*2+3,.18),by+vary(n,k*2+7,.18),.61,.74,.74,.3+((n>>>k)&3)*.06,k&1?flA:flB)
   }])
  }
  around(m,core,...parts)
  return true
 }

 return false
}
