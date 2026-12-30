// The sweet-shop zones - rank 7 in the renovation order (city/catalogue.js, category "props").
//
// The models this file is responsible for:
// candycane lollipop gumdrop marshmallow icecream cupcake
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
// WHAT THIS FILE DOES *NOT* DRAW. `marshmallow` is in the header but it is drawn by
// city/chocolate.js, which owns the chocolate river it floats on - the drift, the bob and the model
// are one piece of work in one file, and tools/chocolate.mjs checks it there. It was deliberately
// left alone; this file claims only what it actually draws.
//
// THE PALETTE IS THE HARD RULE HERE. A sweet shop wants every colour there is, and the ceiling is
// ten (RENOVATION.md, rule 3; tools/modelsplit.mjs section 5 counts what each model actually DRAWS,
// not what its source mentions). So in every model below, the vibrancy comes from re-using a small
// set of loud colours in many places - the sprinkles on a cupcake are the same hexes as its cherry
// and its leaf - rather than from adding an eleventh.
import {mix} from './region.js'

// A hash of WHERE the thing is. World coordinates in metres go through mix() - a hand-rolled hash
// that ends in a multiply leaves the low bits unmixed and `%4` reads exactly those bits (AUDIT.md,
// "Hashing a position"). Quarter-metre resolution so two sweets a hand's breadth apart differ.
const hash=(o,salt)=>mix(0x3c0c^salt,Math.round(o.x*4),Math.round(o.y*4))
// Pick from a palette by STYLE, safely. An item placed without a style gives s===undefined, and
// `undefined%5` is NaN - which in the old ladder quietly made a colour undefined and drew nothing,
// and here would throw on the destructuring and take the whole chunk's mesh with it. `s|0` is 0.
const pick=(list,s,extra=0)=>list[((s|0)+extra)%list.length]

export function sweetsModel(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m)

 if(t==='candycane'){
  // A CANDY CANE, 3.8 m - a street tree in the Lollipop forest, so you drive right past one. It was
  // eight banded boxes and four more that followed a sine curve, which made the hook a smooth arc
  // and therefore the one thing RENOVATION.md says never to do. The hook is now a STAIRCASE of six
  // cubes over the top, which is both cubier and easier to read from a car.
  // Named parts: a mound of spun sugar at the foot with three crystals in it, nine bands of shaft,
  // a pinstripe on each pale band, the six-cube hook, and a ribbon bow with a knot and two tails.
  // 7 colours.
  const PAL=[['#ff3b4e','#2fae5e'],['#ff7fb0','#7a4fd6'],['#3ec6f0','#ff8a2a'],['#7cde5a','#e03a6d'],['#ffd23f','#ff3b4e']]
  const [main,accent]=pick(PAL,s),pale='#fff7f0',bow='#f2b705',knot='#c98f04',sugar='#ffeef6',glint='#ffffff'
  const n=hash(o,0x1d),dir=n&1?1:-1,lean=((n>>1&7)-3.5)*.012,bands=9,bh=(h-.65)/bands
  B(0,0,-.05,.9,.9,.12,sugar)                                          // the sugar it is planted in
  for(let k=0;k<3;k++)B(Math.cos(k*2.1+(n>>4&3))*.3,Math.sin(k*2.1+(n>>4&3))*.3,.07,.1,.1,.09,glint)
  for(let k=0;k<bands;k++){
   const z=k*bh,x=lean*k
   B(x,0,z,.33,.33,bh+.01,k%2?pale:main)
   if(k%2)B(x,-.18,z+bh*.3,.12,.03,bh*.4,accent)                       // a pinstripe on the pale bands
  }
  const top=bands*bh,hx=lean*bands
  // the hook as a STAIRCASE over the top, so the apex lands at h and the tip curls back down
  const arc=[[.05,0],[.2,.2],[.42,.34],[.64,.32],[.8,.16],[.86,-.1]]
  for(let k=0;k<arc.length;k++)B(hx+dir*arc[k][0],0,top+arc[k][1],.32,.32,.32,k%2?main:pale)
  // the bow is tied round the band it sits on, so it follows the shaft's lean rather than the
  // hook's - at the hook's x it floated 20 cm off the cane and read 3.1x its box to tools/sizes.mjs
  const bx=lean*4
  // the knot is tied on the FRONT of the bow, on the same side as the pinstripes: cut on the shaft's
  // own centre line it was a .2 m cube inside a .33 m shaft, and the one part that says "tied" was
  // drawn on every candy cane in the world and visible on none (tools/buried.mjs)
  B(bx,0,h*.38,.44,.2,.18,bow);B(bx,-.19,h*.38+.12,.2,.2,.14,knot)                // the bow
  for(const j of [-1,1])B(bx+j*.24,-.03,h*.38-.2,.14,.14,.22,bow)                 // and its tails
  return true
 }

 if(t==='lollipop'){
  // A GIANT LOLLIPOP, 5.2 m - the Lollipop forest's canopy, seen from underneath and from a long
  // way off. It was a stick and five flat slabs. The disc is now a RELIEF of three nested rings that
  // get THICKER towards the middle, each ring built as a stack of rows following the chord of a
  // circle, so the sweet is ROUND and the swirl stands proud of its own edge. Named parts: the stick
  // in two sections with three bands, a collar where it meets the sweet, fifteen rows making up the
  // three rings of the swirl, the pip at the centre, two glints on the face, and a ribbon bow tied
  // under the disc. 7-8 colours (some swirl palettes share a hex with the pip, which is a colour
  // saved rather than a part lost).
  const PAL=[['#ff4d6d','#ffe3ec','#ff9ec4'],['#4dd9ff','#eafaff','#7ee8ff'],['#ffd23f','#ff8c42','#ffe9a8'],
   ['#9b5de5','#f15bb5','#e3c8ff'],['#7cff6b','#00bbf9','#d9ffd2']]
  const n=hash(o,0x4b),ring=pick(PAL,s,n>>>7)
  const stick='#fff7f0',band='#d8cfbe',rim='#ffe9a8',bow='#ff5d8f',glint='#ffffff'
  const lean=((n&7)-3.5)*.02,d=2.3+((n>>>3&3)*.14),cz=h-d-.06,cx=lean*1.6,mid=cz+d/2
  B(0,0,0,.18,.18,cz*.55,stick)                                        // the stick, lower
  for(let k=0;k<3;k++)B(lean*k,0,cz*.2+k*cz*.16,.21,.21,.07,band)      // its bands
  B(lean,0,cz*.55,.16,.16,cz*.45-.1,stick)                             // and upper
  B(cx,0,cz-.12,.26,.3,.2,band)                                        // the collar
  // A ROUND SWEET BUILT OUT OF BOXES. The first version was five nested SQUARES with a bright bar
  // frame round them, and in the model catalogue that reads as a framed picture on a post - which
  // is exactly what it looked like, and a lollipop that reads as a sign is a lollipop that failed.
  // Each ring is now a STACK OF ROWS whose widths follow the chord of a circle, the way a circle is
  // drawn in pixel art: still nothing but boxes, more of them than before, and unmistakably round.
  // The rings get THICKER inwards, so the swirl stands proud of its own edge instead of being
  // painted on, and the bright frame is gone - all that is left of it is the pip at the centre.
  const disc=(dd,ty,col,rows)=>{
   for(let k=0;k<rows;k++){
    const t=(k-(rows-1)/2)/(rows/2),ch=dd*Math.sqrt(Math.max(.1,1-t*t))
    B(cx,0,mid-dd/2+k*dd/rows,ch,ty,dd/rows+.01,col)
   }
  }
  disc(d,.24,ring[0],7);disc(d*.66,.32,ring[1],5);disc(d*.34,.4,ring[2],3)
  B(cx,0,mid-.09,.18,.46,.18,rim)                                      // the pip at the centre
  B(cx-d*.19,-.24,mid+d*.17,.24,.06,.24,glint);B(cx-d*.29,-.24,mid,.13,.06,.13,glint)
  B(lean*1.4,0,cz-.3,.5,.22,.2,bow);for(const j of [-1,1])B(lean*1.4+j*.33,-.02,cz-.5,.18,.16,.24,bow)
  return true
 }

 if(t==='gumdrop'){
  // A GUMDROP, 1.5 m across - knee high to a car, scattered through two zones in drifts, so what
  // matters is that no two next to each other are the same one. It was three boxes. It is now a
  // five-course stepped dome with eight sugar crystals pressed into its shoulders, a frosted cap and
  // a ring of spilt sugar round its foot. 6 colours, and the colour, the squash and where the
  // crystals sit are all a hash of where it landed.
  const PAL=[['#ff4d6d','#ff8da3','#c22a48'],['#4dd9ff','#9eecff','#2095b8'],['#7cff6b','#b7ffae','#45b83a'],
   ['#ffd23f','#ffe79a','#c99a12'],['#9b5de5','#c69bf2','#6b2eb0'],['#ff8a2a','#ffbd7d','#c05a0e']]
  const n=hash(o,0x6e),[main,light,deep]=pick(PAL,s,n>>>5)
  const sugar='#fff6e4',glint='#ffffff',dust='#e9d9bd'
  const squash=.88+((n&7)*.03),tiers=5
  // THE SEAT IT PRESSED INTO IS GONE, and it is the one box here that was worth deleting rather than
  // moving. It was a dark mat .96 of the width, sealed between a ring of spilt sugar wider than it
  // and the first course of the dome wider still, with nothing of it ever visible from any angle
  // (tools/buried.mjs). Two flat mats at the foot, the outer one taller, can only ever show the
  // outer one; the sugar ring IS the foot of this sweet.
  B(0,0,-.04,w*1.16,l*1.16,.08,dust)                                   // sugar spilt round the foot
  const f=[1,.95,.84,.66,.4]
  for(let k=0;k<tiers;k++){
   const dx=((n>>(k*2+8)&3)-1.5)*.03
   B(dx,dx*.6,k*h*squash/tiers,w*f[k],l*f[k],h*squash/tiers+.01,k===0?deep:k===tiers-1?light:main)
  }
  // THE CRYSTALS ARE PRESSED INTO A FACE OF THE COURSE THEY SIT ON, which means off a SQUARE and not
  // off a circle. Laid out on a circle of the course's own half-width they touch its faces at the
  // four compass points and sit a quarter of a metre inside it at the corners, so four of these
  // eight were sealed in the dome and never visible while the four beside them read perfectly
  // (tools/buried.mjs). Dividing the direction by its largest component takes each one out to the
  // face it is nearest, corner included, and the course's own f[] keeps it there at any squash.
  for(let k=0;k<8;k++){
   const a=k*.785+(n>>4&3)*.2,tier=k%2?2:3
   const ux=Math.cos(a),uy=Math.sin(a),mx=Math.max(Math.abs(ux),Math.abs(uy))
   const r=w*f[tier]*.5+.03
   B(ux/mx*r,uy/mx*r,h*squash*tier/tiers+.04,.14,.14,.1,k%3?sugar:glint)  // crystals
  }
  B(0,0,h*squash-.03,w*.34,l*.34,.07,sugar)                            // the frosted cap
  return true
 }

 if(t==='icecream'){
  // A GIANT ICE CREAM, 4.2 m - the Ice cream park's landmark, walked right up to. It was seven
  // boxes with the cone as two plain blocks. Named parts: four courses of cone stepping outward, a
  // WAFFLE of eight crossing bars cut into them, the cone's rim, three scoops of three courses each
  // sitting a little askew (so it leans the way a real triple cone does), three drips over the rim,
  // a chocolate flake in three cubes, and a cherry with its stalk and a leaf. 8 colours.
  const SC=[['#fff3e0','#ff8fb8','#7b4a2a'],['#b7f09a','#fff3e0','#ff8fb8'],['#9ad8ff','#ffd166','#fff3e0'],
   ['#7b4a2a','#ff8fb8','#b7f09a'],['#ffd166','#9b5de5','#fff3e0']]
  const sc=pick(SC,s),cone='#e8b86a',waffle='#b9813f',rimc='#f6e3bb',cherry='#d90429',stem='#2d6a4f'
  const n=hash(o,0x8f)
  for(let k=0;k<4;k++){
   const d=.36+k*.24,z=k*.42
   B(0,0,z,d,d,.43,cone)                                               // the cone, four courses
   B(0,0,z+.14,d+.03,.06,.1,waffle);B(0,0,z+.28,.06,d+.03,.1,waffle)   // with a waffle cut into it
  }
  B(0,0,1.68,1.3,1.3,.15,rimc)                                         // the rim
  for(let k=0;k<3;k++){
   const d=1.34-k*.2,z=1.83+k*.74,dx=((n>>(k*3)&7)-3.5)*.045,dy=((n>>(k*3+9)&7)-3.5)*.045
   B(dx*2,dy*2,z,d*.8,d*.8,.22,sc[k])                                  // three scoops,
   B(dx*2,dy*2,z+.22,d,d,.3,sc[k])                                     // three courses each,
   B(dx*2,dy*2,z+.52,d*.76,d*.76,.2,sc[k])                             // sitting a little askew
  }
  for(let k=0;k<3;k++){const a=k*2.1+(n>>6&3)*.4
   B(Math.cos(a)*.6,Math.sin(a)*.6,1.52,.26,.26,.3,sc[k])}             // drips over the rim
  for(let k=0;k<3;k++)B(.52+k*.16,-.2,3.0+k*.3,.26,.26,.3,waffle)      // the flake stuck in it
  B(0,0,4.05,.52,.52,.42,cherry);B(.03,0,4.47,.08,.08,.32,stem);B(.16,0,4.72,.22,.12,.07,stem)
  return true
 }

 if(t==='cupcake'){
  // A CUPCAKE THE SIZE OF A HOUSE - 7 m across, 5.6 m to the frosting, and there are only four of
  // them in the world, so every box here earns its place: you park next to one. It was a wrapper,
  // four slabs of frosting, fourteen sprinkles and a cherry. Named parts: three courses of wrapper
  // widening as they rise, TWENTY-FOUR pleats cut down its sides, the wrapper's rim, the baked crumb
  // spilling over it, five courses of frosting walking round in a spiral, eighteen sprinkles, and a
  // cherry with its stalk and a leaf.
  // 7 colours, and the vibrancy comes from re-using them: the sprinkles are the same four hexes as
  // the wrapper, the cherry and the leaf, because the eleventh colour is the one that breaks the
  // model into parts that stop reading as one object (RENOVATION.md, rule 3).
  const WR=['#ff8fb8','#9ad8ff','#ffd166','#b7f09a'],FR=['#fff0f6','#e8f7ff','#fff5d6','#f2fff0']
  const n=hash(o,0xc4),wrap=pick(WR,s),pleat=pick(['#d9638d','#6fa8c9','#d0a02f','#86bd6c'],s)
  const frost=pick(FR,s),fshade=pick(['#ffd9e8','#cfeaf7','#ffe9b0','#d9f5d2'],s)
  const cake='#c08a4e',cherry='#d90429',stem='#2d6a4f'
  const spr=[wrap,cherry,stem,pleat]
  // the wrapper, the crumb and the frosting all step off h, so the cherry tops out at about 1.13h -
  // in line with every other model here. At h*.44/.11/.098 it reached 1.27h, a metre and a half of
  // cherry above the height the world placed it with.
  const wt=h*.40,cr=h*.10,ft=h*.085
  B(0,0,0,w*.56,l*.56,wt*.38,wrap)                                     // the wrapper, three courses
  B(0,0,wt*.38,w*.7,l*.7,wt*.32,wrap)
  B(0,0,wt*.7,w*.84,l*.84,wt*.3,wrap)
  for(let k=0;k<6;k++){
   const a=-.42+k*.168
   for(const [sx,sy] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const px=sx?sx*w*.43:a*w,py=sy?sy*l*.43:a*l
    B(px,py,0,sx?.2:w*.07,sy?.2:l*.07,wt,pleat)                        // twenty-four pleats
   }
  }
  B(0,0,wt-.16,w*.9,l*.9,.2,pleat)                                     // the wrapper's rim
  B(0,0,wt,w*.92,l*.92,cr,cake)                                        // the crumb over the edge
  const dx=((n&3)-1.5)*.1,dy=((n>>2&3)-1.5)*.1
  for(let k=0;k<5;k++)
   B(dx*k,dy*k,wt+cr+k*ft,w*(.8-k*.135),l*(.8-k*.135),ft+.02,k%2?fshade:frost)       // the swirl
  // EVERY SPRINKLE SITS ON THE RING ITS OWN COURSE LEAVES SHOWING. The swirl narrows by w*.135 a
  // course, so a sprinkle dropped at a radius that knows nothing about its tier lands UNDER the
  // course above it: twelve of these eighteen were drawn sealed inside the frosting and could never
  // be seen from any angle (tools/buried.mjs) - a third of this model's colours gone from the
  // screen while every count of them stayed right. The radius is now measured off the course above,
  // outwards only, so a sprinkle can never move back under the frosting.
  //
  // AND IT IS CUT ONTO A SQUARE, NOT ONTO A CIRCLE, which is the half of this that is easy to miss.
  // A course is a BOX: a ring of sprinkles laid out on a circle of the course's own half-width
  // touches its faces at the four compass points and is a third of a metre inside it at the corners,
  // so the diagonal ones are swallowed while the ones beside them read perfectly. Dividing the
  // direction by its largest component walks the sprinkle out to the FACE it is nearest, corner
  // included, which is the same correction the gumdrop's crystals need below.
  for(let k=0;k<18;k++){
   const a=k*1.1+(n>>6&7)*.3,tier=Math.min(4,k%5)
   const ux=Math.cos(a),uy=Math.sin(a),mx=Math.max(Math.abs(ux),Math.abs(uy))
   const r=w*(.8-(tier+1)*.135)*.5+.3+((n>>>(k%8))%3)*.06
   B(dx*tier+ux/mx*r,dy*tier+uy/mx*r,wt+cr+(tier+1)*ft-.03,.42,.16,.12,spr[k%4])
  }
  const fz=wt+cr+5*ft
  B(dx*5,dy*5,fz,1.0,1.0,.72,cherry);B(dx*5+.05,dy*5,fz+.72,.14,.14,.44,stem);B(dx*5+.3,dy*5,fz+1.06,.44,.2,.1,stem)
  return true
 }

 return false
}
