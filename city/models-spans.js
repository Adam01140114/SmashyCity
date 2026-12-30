// Bridges, piers and decks - rank 5 in the renovation order (city/catalogue.js, category "buildings").
//
// The models this file is responsible for:
// span pier railPier dock footbridge troof roofdoor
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
//
// WHAT WAS DONE HERE, and the one thing that would have bitten: PEOPLE DRIVE ON A SPAN. A span is
// an elevated road deck and city/roads.js deckAt() decides where its surface is (a0..a1 interpolated
// across the item's own box); city/game.js sits the car on that, not on anything drawn here. So every
// part added below the deck is BELOW T(q), every marking is painted a couple of centimetres over it,
// and anything that stands up - the parapet upstand - starts AT wd/2 and grows outwards, outside the
// footprint deckFloor() tests. The deck's structural depth is still exactly 0.9 m, because a pier's
// cap beam comes up to meet it at o.h. Change any of those three things and cars float or sink.
import {mix} from './region.js'

export function spansModel(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m)

 // A HASH OF THE POSITION, never Math.random(): the chunk mesh is built once and kept, so appearance
 // may depend on WHERE a thing is and never on WHEN (AUDIT.md, "What a chunk mesh can and cannot do").
 // Through mix() because world coordinates are multiples of a metre grid and a hand-rolled hash that
 // ends in a multiply leaves exactly the low bits that `% n` reads unmixed (AUDIT.md, "Hashing a position").
 const hsh=k=>mix(23917+k*101,Math.round(o.x)+k,Math.round(o.y)-k*3)
 const pick=(k,n)=>hsh(k)%n
 // ONE NAME, ONE CLAIM. Three quite different things wear the name `span` - a garage's ramp, an
 // inside's floor, and the elevated ROAD DECK that gives this file its name - told apart by the flags
 // city/garage.js, city/inside.js and city/roads.js set on the item. They are asked through one
 // comparison on the name, because a second comparison on the name in this file reads to tools/modelsplit.mjs
 // as a second claim on it, which is exactly the trap that check exists for.
 const SPAN=t==='span'

 // ---------------------------------------------------------------------------------------------
 // A GARAGE'S RAMP. A span with two different end heights inside a garage (city/garage.js): the slab
 // you drive up, its kerb walls and the chevrons painted up the middle.
 // PEOPLE DRIVE ON THIS: the surface is z(v) and city/roads.js deckAt() works it out the same way.
 // Everything added is below z(v) or painted a couple of centimetres over it.
 if(SPAN&&o.garage&&o.a0!==o.a1){
  const z=v=>o.a0-o.g+(o.a1-o.a0)*(v/l+.5),a=-l/2,b=l/2,dir=Math.sign(o.a1-o.a0)
  const slab=(x,r,c,d=0)=>m.poly(c,x,a,z(a)+d,r,a,z(a)+d,r,b,z(b)+d,x,b,z(b)+d)
  slab(-w/2,w/2,'#505665')                                        // the deck
  const trk=1.6+pick(8,4)*.22,ph=pick(9,2)                       // how worn the tracks are; the band's phase
  slab(-w/2+.5,-w/2+.5+trk,'#454b58',.012);slab(w/2-.5-trk,w/2-.5,'#454b58',.012)  // the wheel tracks, worn darker
  for(const d of [-1,1]){
   const x=d*w/2
   m.poly('#9f9e9b',x,a,z(a),x,b,z(b),x,b,z(b)-.28,x,a,z(a)-.28)  // the slab's edge beam
   m.poly('#8a8f98',x,a,z(a)+.16,x,b,z(b)+.16,x,b,z(b),x,a,z(a))  // the kerb upstand, outside the deck
   for(let v=a+2;v<b-1;v+=4){
    const y=v+dir*1.3
    m.poly('#ffd255',d*1.5,v,z(v)+.05,0,y,z(y)+.05,0,y+.44,z(y+.44)+.05,d*1.5,v+.44,z(v+.44)+.05)
   }
   // a hazard band low on each wall, where a wing mirror finds it
   for(let v=a+1,i=ph;v<b-1;v+=2.4,i++)m.poly(i%2?'#c13b33':'#f0ece2',x,v,z(v)-.1,x,v+1.2,z(v+1.2)-.1,x,v+1.2,z(v+1.2)-.24,x,v,z(v)-.24)
  }
  // the construction joints across the slab
  for(const v of [a+l*.34,a+l*.67])m.poly('#3f4450',-w/2,v,z(v)+.02,w/2,v,z(v)+.02,w/2,v+.14,z(v+.14)+.02,-w/2,v+.14,z(v+.14)+.02)
  return true
 }

 // ---------------------------------------------------------------------------------------------
 // A DOORSTEP (city/inside.js stoopItem): the steps, landing or sunken flight between the ground in
 // front of a building and its own threshold, which on a slope is most of a metre up - or, where the
 // street is cut into a hillside, most of a metre DOWN.
 //
 // YOU WALK ON THIS, and what carries you is the deck surface z(v), ramped from the ground at the
 // outer edge to the threshold at the wall: every tread below is drawn so that the ramp passes
 // through the MIDDLE of its own slab, which is why the climb is smooth and the thing you see is a
 // flight of steps. Nothing here stands above the surface in the middle of the run (the cheeks are
 // outside the door's own width), because a box across the threshold is a trip in the one place in
 // the game where a person has to get through.
 if(SPAN&&o.stoop){
  const S=o.stoop,n=Math.max(1,S.n|0),tl=l/n
  const z=v=>o.a0-o.g+(o.a1-o.a0)*(v/l+.5)
  // A TREAD IS AS THICK AS THE STEP IT IS. Pinned at .17 the slabs stop touching as soon as a site
  // asks for a steeper flight than the usual 17.5 cm riser, and a staircase of separate floating
  // slabs is exactly what tools/connected.mjs exists to catch (RENOVATION.md).
  const th=Math.max(.17,Math.abs(o.a1-o.a0)/n+.02)
  const h1=pick(41,3),h2=pick(43,4)
  // a stoop is cast or laid, and which it is varies down a street: two course tones, a worn nosing,
  // a cheek and its capping, and the metal plate at the threshold itself
  const course=['#c6c2b7','#cdcabf','#bdb9ae'][h1],alt=['#b7b3a8','#c3bfb4','#b0ada3','#c9c5ba'][h2]
  const nose='#9c988e',cheek='#b0aca1',cap='#8f8b82',plate='#a6a9ad'
  for(let k=0;k<n;k++){
   const vA=-l/2+k*tl,mid=vA+tl/2,t=z(mid)
   B(0,mid,t-th,w,tl+.02,th,k%2?alt:course)                       // the tread, the ramp through its middle
   // ITS NOSING, OVERHANGING THE RISER BELOW - and a centimetre under the tread's own top face, not
   // level with it. Drawn level and INSIDE the tread's footprint the two top faces are coplanar, and a
   // flight of twenty of them came back as a staircase of stripes: z-fighting right down the run,
   // invisible from above and unmistakable at eye level.
   B(0,vA-.05,t-th-.03,w,.1,th+.02,nose)
   // the cheek walls, one block every other tread, clear of the door's own width
   if(k%2===0||k===n-1)for(const d of [-1,1]){
    const cw=Math.max(.18,(w-S.door)/2-.12)
    B(d*(w/2-cw/2),mid,t-th,cw,tl+.02,th+.17,cheek)
    B(d*(w/2-cw/2),mid,t+.17,cw+.06,tl+.02,.08,cap)
   }
  }
  B(0,l/2-.26,z(l/2)-.03,Math.min(w-.3,S.door+.3),.5,.035,plate)   // the plate at the threshold
  return true
 }

 // ---------------------------------------------------------------------------------------------
 // AN INSIDE'S FLOOR, or a building's roof deck (city/inside.js, city/garage.js): a span carrying a
 // `floor` colour instead of a road surface. PEOPLE DRIVE ON THIS TOO - the slab's top stays at t0.
 if(SPAN&&o.floor){
  const t0=o.a0-o.g,c=o.floor
  const sh=k=>{const n=parseInt(c.slice(1),16)
   return '#'+[16,8,0].map(i=>Math.min(255,Math.max(0,Math.round((n>>i&255)*k))).toString(16).padStart(2,'0')).join('')}
  const dark=sh(.84),light=sh(1.13)
  B(0,0,t0-.25,w,l,.25,c)                                         // the slab
  for(let k=1;k<Math.floor(w/1.2);k++)B(-w/2+k*1.2,0,t0,.03,l,.004,dark)   // its bay joints
  for(let k=1;k<Math.floor(l/1.2);k++)B(0,-l/2+k*1.2,t0,w,.03,.004,dark)   // and across
  // a patch where it has been laid twice, somewhere different on every floor
  {const u=-w/2+1+pick(2,Math.max(1,Math.floor(w-3))),v=-l/2+1+pick(3,Math.max(1,Math.floor(l-3)))
   B(u,v,t0,Math.min(2.6,w*.4),Math.min(2.6,l*.4),.006,light)}
  B(0,0,t0-.34,w*.99,l*.99,.09,'#3a4052')                         // the skirting under the edge
  for(const sd of [-1,1])B(sd*(w/2-.55),0,t0,.5,Math.min(l-1,3.2),.006,'#ffc94d')  // the bay lines
  for(const [u,v] of [[w*.3,-l*.3],[-w*.28,l*.26]])B(u,v,t0,.5,.5,.006,'#6b7079')  // the drains
  B(0,-l/2+.3,t0,Math.min(w-1,3),.4,.006,'#8a8f98')               // the threshold at the way in
  return true
 }

 // ---------------------------------------------------------------------------------------------
 // A ROAD DECK. The big one: up to 18 x 48 x 92 m, 206 of them, and THE PLAYER DRIVES ON IT at speed.
 //
 // THE DRIVEABLE SURFACE IS T(q) AND IT HAS NOT MOVED. city/roads.js deckAt() interpolates a0..a1
 // across the item's own box and city/game.js puts the car on that - and city/layers.js spanAt() is the
 // same answer for anything that is not the renderer, which is what to ask if you need to know where this
 // deck's surface is from outside this file. P() and BX() below carry the shear in a LOCAL frame, so they
 // read differently from covers() and mean the same thing; change one and tools/layers.mjs will tell you
 // whether the other still agrees. The slab's top face below is the
 // same plane, and every part added here is either BELOW it (the fascia, the web, the bottom flange,
 // the soffit, the scuppers, the diaphragms), painted two centimetres OVER it (lane markings,
 // expansion joints, the resurfaced lane - exactly as the old lane markings already were), or OUTSIDE
 // the item's own footprint (the parapet upstand, which starts at wd/2, where the railing is: roads.js
 // puts its guards at 7.75 on a 15 m deck).
 if(SPAN){

  const X=o.ax==='x',len=X?w:l,wd=X?l:w,t0=o.a0-o.g,t1=o.a1-o.g,T=q=>t0+(t1-t0)*(q/len+.5)
  // P and BX take (across, along, z) and lay the model out along the deck's axis, carrying the
  // sideways lean a skyway's deck has (shear / shiftY).
  const P=(c,...q)=>{const r=[];for(let i=0;i<q.length;i+=3)r.push(...(X?[q[i+1],q[i]+(o.shiftY||0)*q[i+1]/len,q[i+2]]:[q[i]+(o.shear||0)*q[i+1]/len,q[i+1],q[i+2]]));m.poly(c,...r)}
  const BX=(ac,al,z,aw,ln,bh,c)=>{const g=ac+(X?(o.shiftY||0):(o.shear||0))*al/len
   if(X)B(al,g,z,ln,aw,bh,c);else B(g,al,z,aw,ln,bh,c)}
  const a=-len/2,e=len/2,hw=wd/2

  // ---- a timber pier's deck (city/breakwater.js): planks on piles out over the water
  if(o.pier){
   const DECK='#a5774a',WORN='#b8895c',SEAM='#8c6140',TRIM='#8a5f38',PILE='#5e4129',WET='#6b4a33'
   for(const sd of [-1,1])P(TRIM,sd*(hw-.35),a,T(a)-.34,sd*(hw-.35),e,T(e)-.34,sd*(hw-.35),e,T(e),sd*(hw-.35),a,T(a))
   P(DECK,-hw,a,T(a),hw,a,T(a),hw,e,T(e),-hw,e,T(e))
   // the boards, every third one weathered paler - which third depends on where the pier is
   for(let q=a+.3,k=0;q<e-.2;q+=.86,k++){
    const c=(k+pick(4,3))%3?DECK:WORN
    P(c,-hw+.1,q,T(q)+.012,hw-.1,q,T(q)+.012,hw-.1,q+.72,T(q+.72)+.012,-hw+.1,q+.72,T(q+.72)+.012)
    P(SEAM,-hw+.1,q+.72,T(q)+.014,hw-.1,q+.72,T(q)+.014,hw-.1,q+.86,T(q)+.014,-hw+.1,q+.86,T(q)+.014)
   }
   for(const sd of [-1,1]){
    P(TRIM,sd*hw,a,T(a),sd*hw,e,T(e),sd*hw,e,T(e)-.35,sd*hw,a,T(a)-.35)          // the nosing board
    P(TRIM,sd*hw,a,T(a)+.14,sd*hw,e,T(e)+.14,sd*(hw+.14),e,T(e)+.14,sd*(hw+.14),a,T(a)+.14)  // the toe rail
   }
   // the piles: four, a dark band where the tide reaches them, a collar on top
   for(const q of [a+.5,e-.5])for(const sd of [-1,1]){
    const x=sd*(hw-.35)
    BX(x,q,0,.44,.44,Math.max(.2,T(q)-.34),PILE)
    BX(x,q,Math.max(0,T(q)-2.1),.48,.48,.6,WET)
    BX(x,q,T(q)-.42,.56,.56,.14,SEAM)
   }
   // a bollard at each shore corner, with its rope. OUTSIDE hw, beside the toe rail: a pier deck
   // is a span, and deckFloor() drives a car anywhere inside the item's own box, so anything
   // standing within hw is something the car goes straight through.
   for(const sd of [-1,1]){
    BX(sd*(hw+.2),a+.7,T(a)+.14,.34,.34,.52,'#3d4147')
    BX(sd*(hw+.2),a+.7,T(a)+.66,.46,.46,.1,'#3d4147')
    BX(sd*(hw+.2),a+1.2,T(a)+.3,.12,.7,.08,'#cdb98f')
   }
   return true
  }

  // ---- the colours. Asphalt and the lane that was resurfaced (the pair swaps round by position, so
  // two decks end to end are never the same), lane paint, the parapet and fascia concrete, the girder
  // web, the soffit, and one dark for the joints and the drainage. A skyway adds its two oranges,
  // which puts it at the ten RENOVATION.md allows - which is why the resurfaced lane is left off it.
  const FLIP=pick(1,2),ASPH=FLIP?'#4b5161':'#545a69',PATCH=FLIP?'#545a69':'#4b5161'
  const PALE='#b9b4a6',WEB='#8f8a7f',SOF='#6e6a62',DARK='#2a2f3a',PAINT='#fffce9'

  // ---- the deck's edge, from the bottom up: a soffit, a bottom flange, the web stepped in behind
  // the fascia, and the fascia's own overhanging lip. One flat 0.9 m wall becomes a girder whose
  // parts you can name - and it is still exactly 0.9 m deep, because a pier's cap beam and its
  // bearings come up to meet it.
  P(SOF,-hw+.1,a,T(a)-.9,hw-.1,a,T(a)-.9,hw-.1,e,T(e)-.9,-hw+.1,e,T(e)-.9)
  for(const sd of [-1,1]){
   const x0=sd*hw,x1=sd*(hw+.22),x2=sd*(hw-.3),x3=sd*(hw-.1)
   P(SOF,x3,a,T(a)-.78,x3,e,T(e)-.78,x3,e,T(e)-.9,x3,a,T(a)-.9)    // the bottom flange
   P(WEB,x2,a,T(a)-.28,x2,e,T(e)-.28,x2,e,T(e)-.78,x2,a,T(a)-.78)  // the web, set back in shadow
   P(WEB,x2,a,T(a)-.78,x3,a,T(a)-.78,x3,e,T(e)-.78,x2,e,T(e)-.78)  // the flange's top, seen from below
   P(PALE,x1,a,T(a),x1,e,T(e),x1,e,T(e)-.28,x1,a,T(a)-.28)         // the fascia
   P(PALE,x0,a,T(a)-.28,x1,a,T(a)-.28,x1,e,T(e)-.28,x0,e,T(e)-.28) // its overhanging lip
  }
  P(WEB,-hw,a,T(a)-.9,hw,a,T(a)-.9,hw,a,T(a),-hw,a,T(a))           // the end diaphragm
  // two diaphragms across under the deck - what you see driving UNDER an expressway
  for(const q of [a+len*.29,a+len*.71])BX(0,q,T(q)-1.14,wd-.8,.46,.26,WEB)

  // ---- the slab. ITS TOP FACE IS T(q): the plane the car rides, unchanged.
  P(ASPH,-hw,a,T(a),hw,a,T(a),hw,e,T(e),-hw,e,T(e))
  if(!o.sky){
   // one carriageway resurfaced, in a different place on every deck
   const sd=pick(3,2)?1:-1,q0=a+len*(pick(4,4)/8),q1=Math.min(e,q0+len*.44)
   P(PATCH,sd*.3,q0,T(q0)+.012,sd*(hw-.25),q0,T(q0)+.012,sd*(hw-.25),q1,T(q1)+.012,sd*.3,q1,T(q1)+.012)
  }
  // the expansion joints: one at each end, where this deck butts the next, and more along the run
  const joint=q=>P(DARK,-hw,q,T(q)+.02,hw,q,T(q)+.02,hw,q+.34,T(q+.34)+.02,-hw,q+.34,T(q+.34)+.02)
  joint(a+.05);joint(e-.39)
  for(let q=a+8+pick(5,5);q<e-6;q+=14)joint(q)

  // ---- a skyway's barrier (city/skyway.js): concrete, an orange cap, posts along it, a marker light
  if(o.sky)for(const side of [-1,1]){
   const inner=side*7.43,outer=side*7.93
   for(const x of [inner,outer])P(PALE,x,a,T(a)-.85,x,e,T(e)-.85,x,e,T(e)+.85,x,a,T(a)+.85)
   P('#fc8943',inner,a,T(a)+.85,inner,e,T(e)+.85,outer,e,T(e)+.85,outer,a,T(a)+.85)
   P('#ea642f',inner,a,T(a)+.69,inner,e,T(e)+.69,inner,e,T(e)+.85,inner,a,T(a)+.85)
   B(side*7.68,0,T(0)+.85,.28,.6,.16,PAINT)
   for(let q=a+1.2;q<e-.6;q+=2.6)BX(side*7.68,q,T(q)+.85,.64,.34,.22,PALE)
  }

  // ---- lane markings (painted, 3 cm over the slab, as they always were)
  const strip=(x,c,dash,lw=.16)=>{const st=dash?6:len;for(let q=a;q<e-.01;q+=st){const q1=Math.min(e,q+(dash?3:st));P(c,x-lw/2,q,T(q)+.03,x+lw/2,q,T(q)+.03,x+lw/2,q1,T(q1)+.03,x-lw/2,q1,T(q1)+.03)}}
  for(const sd of [-1,1])strip(sd*(hw-.45),PAINT,false)
  if(wd>12){for(const sd of [-1,1]){strip(sd*.55,'#f2c94c',false);strip(sd*3.95,PAINT,true)}}
  else if(wd>9){strip(-.12,'#f2c94c',false);strip(.12,'#f2c94c',false)}

  // ---- the parapet upstand the railing bolts into. It starts AT wd/2 and grows OUTWARDS, so it is
  // outside the box deckFloor() tests and nothing can drive onto it; roads.js puts its guards at
  // 7.75 on a 15 m deck, which is exactly here.
  // It is a KERB (12 cm), not a wall, on purpose: where a merge lane runs alongside, roads.js leaves
  // the deck's edge open and puts no guard there, and a model cannot tell which edge that is. A kerb
  // at the lane line reads right whether or not a railing stands on it; a 22 cm step would read as a
  // wall thrown across an open merge.
  if(!o.sky)for(const sd of [-1,1]){
   const x0=sd*hw,x1=sd*(hw+.22)
   P(PALE,x0,a,T(a)+.12,x1,a,T(a)+.12,x1,e,T(e)+.12,x0,e,T(e)+.12)
   P(PALE,x1,a,T(a)+.12,x1,e,T(e)+.12,x1,e,T(e),x1,a,T(a))
  }
  // ---- the drainage: a scupper box under the fascia and a downpipe off it, alternating sides
  for(let q=a+4+pick(6,5),k=0;q<e-2;q+=11,k++){
   const sd=(hsh(7+k)&1)?1:-1
   BX(sd*(hw+.16),q,T(q)-.86,.32,.36,.34,DARK)
   BX(sd*(hw+.16),q,T(q)-1.52,.16,.16,.66,DARK)
  }
  return true
 }

 // ---------------------------------------------------------------------------------------------
 // A BRIDGE PIER. Two columns and a cap beam under a deck - now with a batter you can count the lifts
 // of, a footing, a splash course, a corbel, THE BEARINGS the deck sits on, and a ladder up one leg.
 // THE CAP STILL REACHES EXACTLY o.h: roads.js sets a pier's h to the deck's height above the ground
 // minus 0.9, and the deck's girder above is 0.9 m deep, so o.h is the soffit. The cap beam now stops
 // 0.22 m short and the bearing pads make that up, which is what a bearing is.
 if(t==='pier'){
  const X=o.ax==='x',H0=o.h+(X&&o.hill?1.28:0),run=X?l:w,c=X?(l>11?4.6:3.6):4.6
  // PB takes (along the cap, across it, z) and (size along, size across, height)
  const PB=(al,ac,z,la,ca,bh,col)=>{if(X)B(ac,al,z,ca,la,bh,col);else B(al,ac,z,la,ca,bh,col)}
  const LIFT='#b5b0a4',LIFT2='#a9a398',CAP='#a19c90',PLINTH='#8e897e',STAIN='#75706a',STEEL='#53585f',IRON='#6c7076'
  const lifts=4,top=Math.max(.9+lifts*.4,H0-1.1),step=(top-.9)/lifts
  const bat=.05+pick(8,3)*.012,splash=.4+pick(9,4)*.11,lad=pick(10,2)?1:-1   // the batter, the tide, the ladder's leg
  for(const sd of [-1,1]){
   const al=sd*c
   PB(al,0,-.5,2.5,2.5,.9,PLINTH)                                  // the footing, half buried
   PB(al,0,.4,2.1,2.1,splash,STAIN)                                // the splash course, darker
   for(let k=0;k<lifts;k++)PB(al,0,.9+k*step,1.64-k*bat,1.64-k*bat,step+.01,k%2?LIFT2:LIFT)  // the batter
   PB(al,0,top,1.96,1.96,.26,LIFT2)                                // the corbel under the cap
  }
  PB(0,0,top+.26,run,1.7,Math.max(.3,H0-.22-top-.26),CAP)          // the cap beam (headstock)
  PB(0,0,H0-.32,run+.2,1.88,.1,PLINTH)                             // its drip course
  for(const sd of [-1,1])PB(sd*c,0,H0-.22,1.3,1.2,.22,STEEL)       // THE BEARINGS - top at exactly o.h
  // a ladder up one leg, and the pier's cast number plate on the other
  for(const sd of [-1,1])PB(lad*c+sd*.26,.92,.9,.11,.11,Math.max(.4,top-.9),IRON)
  for(let z=1.3;z<top-.2;z+=.62)PB(lad*c,.92,z,.56,.09,.07,IRON)
  PB(-lad*c,.9,1.5,.42,.06,.3,IRON)
  return true
 }

 // ---------------------------------------------------------------------------------------------
 // A VIADUCT PIER (city/living.js, city/rail.js): the stone leg under the railway. Stepped lifts with
 // a batter, a footing, a damp course, a string course halfway up, a cable duct up one face, and the
 // flared capital the rail deck lands on - whose top stays where it was.
 if(t==='railPier'){
  const SH='#717890',SH2='#636a80',CAPL='#526273',PL='#8b93a8',ST='#4a5261',BRG='#53585f',DUCT='#9aa3ad'
  const cap=Math.max(1.2,h-.65),lifts=4,step=Math.max(.3,(cap-1.3)/lifts)
  const band=1+pick(8,3),dsd=pick(9,2)?1:-1,dv=pick(10,2)?1:-1    // the string course's lift, the duct's face
  B(0,0,-.4,w+1.1,l+1.1,.9,PL)                                     // the footing
  B(0,0,.5,w+.6,l+.6,.5,ST)                                        // the damp course
  B(0,0,1,w+.3,l+.3,.3,PL)                                         // the plinth's weathering
  for(let k=0;k<lifts;k++)B(0,0,1.3+k*step,w-k*.1,l-k*.1,step+.01,k%2?SH2:SH)
  B(0,0,1.3+Math.min(lifts-1,band)*step,w+.22,l+.22,.16,PL)        // the string course, partway up
  B(0,0,cap-.5,w+.5,l+.5,.5,SH2)                                   // the corbel flaring out
  B(0,0,cap,3.4,4.2,.5,CAPL)                                       // the capital the deck lands on
  B(0,0,cap+.5,3.6,4.4,.14,PL)                                     // its cope
  for(const sd of [-1,1])B(sd*.95,0,cap+.64,.5,1.5,.1,BRG)         // the bearing pads under the deck
  B(dsd*(w/2+.12),dv*l*.2,1.3,.26,.26,Math.max(.4,cap-1.5),DUCT)   // the cable duct up one face
  B(dsd*(w/2+.12),dv*l*.2,cap-.2,.38,.38,.2,DUCT)
  return true
 }

 // ---------------------------------------------------------------------------------------------
 // A DOCK (50 of them, and you walk up to one and park a boat at it). Planks you can count, the
 // stringers under them, piles with a tide band and a collar, mooring posts off the end, fenders on
 // the outer face, a cleat with its rope, a ladder down into the water and a life ring. It works
 // either way round, because world.js swaps w and l for a dock on a north or south shore.
 // The deck's top stays at .32, where it has always been.
 if(t==='dock'){
  const AX=w>=l,run=AX?w:l,wide=AX?l:w
  const DB=(al,ac,z,la,ca,bh,c)=>{if(AX)B(al,ac,z,la,ca,bh,c);else B(ac,al,z,ca,la,bh,c)}
  const DECK='#a77b52',WORN='#b8895c',SEAM='#8a603c',WET='#6b4a33',PILE='#5e4129',IRON='#3d4147',ROPE='#cdb98f',RING='#e8554a'
  for(const sd of [-1,1])for(let i=0;i<4;i++){
   const al=-run/2+.4+i*(run-.8)/3,ac=sd*(wide/2-.25)
   DB(al,ac,-.95,.3,.3,1.27,PILE)                                  // the pile
   DB(al,ac,-.5,.34,.34,.34,WET)                                   // the tide band on it
   DB(al,ac,.02,.4,.4,.1,SEAM)                                     // its collar
  }
  for(const sd of [-1,1])DB(0,sd*(wide/2-.25),.12,run-.5,.24,.2,SEAM)   // the stringers
  DB(0,0,.2,run,wide,.12,WET)                                           // the deck's underside
  for(let i=0,al=-run/2+.08;al<run/2-.1;i++,al+=.58){                   // the boards
   const ln=Math.min(.5,run/2-.1-al)
   if(ln<=.05)break
   DB(al+ln/2,0,.24,ln,wide-.1,.08,(i+pick(2,3))%3?DECK:WORN)
  }
  for(const sd of [-1,1])DB(0,sd*(wide/2-.05),.24,run,.1,.09,SEAM)      // the nosing board each side
  for(const sd of [-1,1]){                                              // mooring posts, off the deck
   DB(run/2-.1,sd*(wide/2+.12),-.4,.34,.34,1.5,PILE)
   DB(run/2-.1,sd*(wide/2+.12),1.1,.44,.44,.12,IRON)
  }
  DB(-run/2+.8,wide/2+.1,.32,.18,.1,.26,IRON)                           // the cleat
  DB(-run/2+.8,wide/2+.1,.58,.46,.12,.09,IRON)
  DB(-run/2+1.3,wide/2+.14,.3,.7,.1,.07,ROPE)                           // its rope
  for(let i=0;i<3;i++)DB(-run/2+1.2+i*(run-2.4)/2,-wide/2-.14,-.15,.3,.14,.55,WET)  // the fenders
  for(const sd of [-1,1])DB(run/2-.55+sd*.2,-wide/2-.2,-.9,.09,.09,1.2,IRON)        // the ladder
  for(let k=0;k<3;k++)DB(run/2-.55,-wide/2-.24,-.65+k*.38,.42,.08,.06,IRON)
  DB(run/2-.1,wide/2+.12,1,.52,.1,.52,RING)                             // the life ring
  DB(run/2-.1,wide/2+.12,1.16,.24,.12,.2,DECK)
  return true
 }

 // ---------------------------------------------------------------------------------------------
 // A FOOTBRIDGE over a canal (64 of them, one in every canal-town chunk - city/canal.js). It was
 // three boxes: a slab and two solid slabs for railings. Now: stone abutments at both banks, stringers
 // under the deck, the boards across, posts with a top and a mid rail at about 1.1 m - the player is
 // 1.7 m - and moss where the stone meets the water. The deck's top stays at h.
 if(t==='footbridge'){
  const DECK='#a77b52',WORN='#b8895c',SEAM='#8f6340',STR='#7a5232',POST='#6d4a2e',STONE='#b0a894',STONE2='#938c7c',MOSS='#6f8a5a'
  for(const sd of [-1,1]){
   B(0,sd*(l/2-.7),0,w+.5,1.4,h+.05,STONE)                         // the abutment at each bank
   B(0,sd*(l/2-.7),h+.05,w+.7,1.6,.14,STONE2)                      // its cope
   B(0,sd*(l/2-.1),.05,w+.3,.5,.22,MOSS)                           // moss at the waterline
  }
  for(const sd of [-1,1])B(sd*(w/2-.28),0,h-.26,.4,l-1.2,.26,STR)  // the stringers under the boards
  B(0,0,h-.12,w,l,.12,SEAM)                                        // the board bed
  // the boards - from clear of one abutment to clear of the other. They used to start at l/2-1.4,
  // which is where the abutment starts: three or four boards a bridge were inside the stone.
  for(let i=0,y=-l/2+1.45;y<l/2-1.45;i++,y+=.42){
   const ln=Math.min(.34,l/2-.75-y)
   if(ln<=.04)break
   B(0,y+ln/2,h-.04,w-.08,ln,.04,(i+pick(2,3))%3?DECK:WORN)
  }
  for(const sd of [-1,1]){
   for(let y=-l/2+.9;y<l/2-.8;y+=1.55)B(sd*(w/2-.12),y,h,.16,.16,1.05,POST)   // the posts
   B(sd*(w/2-.12),0,h+1.05,.2,l-1.4,.1,WORN)                       // the top rail, at 1.15 m
   B(sd*(w/2-.12),0,h+.52,.12,l-1.6,.08,STR)                       // the mid rail
   B(sd*(w/2-.02),0,h-.12,.06,l-1.2,.14,SEAM)                      // the nosing board
  }
  return true
 }

 // ---------------------------------------------------------------------------------------------
 // A TUNNEL'S ROOF (city/mountain.js): the mountain over the cutting. Snow with drifts on top, rock
 // faces with blocks and a soot band, and under it a concrete ceiling with ribs, light housings and a
 // cable tray. THE CEILING STAYS AT z0 - the ribs hang 16 cm under it, leaving about six metres of
 // headroom under a roof that is placed at 6.2.
 if(t==='troof'){
  const z0=o.z0,a=o.t0,b=o.t1,hw=w/2,hl=l/2,snow=v=>a+(b-a)*(v+hl)/l   // the cap's height at v
  const SNOW='#eef3f8',SNOW2='#d7e2ee',ROCK='#7d848c',ROCK2='#636a72',CEIL='#9aa0a8',RIB='#828991',LAMP='#fff2b8',HOUS='#5c636b'
  m.poly(SNOW,-hw,-hl,a,hw,-hl,a,hw,hl,b,-hw,hl,b)                 // the snow cap
  for(let k=0;k<3;k++){                                            // drifts on it
   const u=-hw+1.6+((pick(10+k,5)+k)%5)*(w-3.2)/4,v=-hl+1.2+((pick(20+k,4)+k)%4)*(l-2.4)/3
   B(u,v,snow(v)-.12,1.5+pick(30+k,3)*.4,1.2+pick(40+k,3)*.35,.45,k%2?SNOW:SNOW2)
  }
  B(0,hl-.5,snow(hl-.5)-.15,w*.9,.9,.3,SNOW2)                      // the cornice over the mouth
  m.poly(CEIL,-hw,-hl,z0,hw,-hl,z0,hw,hl,z0,-hw,hl,z0)             // the ceiling
  for(const s of [-1,1]){
   m.poly(ROCK,s*hw,-hl,z0,s*hw,hl,z0,s*hw,hl,b,s*hw,-hl,a)        // the rock face
   m.poly(ROCK2,s*(hw-.01),-hl,z0,s*(hw-.01),hl,z0,s*(hw-.01),hl,z0+1.5,s*(hw-.01),-hl,z0+1.5)  // soot over the road
   for(let k=0;k<3;k++)B(s*(hw-.45),-hl+1+k*(l-2)/2,z0+1.1+k*.5,.9,1.1+pick(50+k,3)*.3,.6,k%2?ROCK2:ROCK)
  }
  for(let v=-hl+.9;v<hl-.5;v+=1.9)B(0,v,z0-.16,w-.5,.36,.16,RIB)   // the ceiling ribs
  for(const s of [-1,1]){
   B(s*3.2,0,z0-.12,.35,l*.7,.1,LAMP)                              // the light strips
   B(s*3.2,0,z0-.2,.55,l*.7,.09,HOUS)                              // their housings
  }
  B(hw-.7,0,z0-.44,.3,l*.86,.26,HOUS)                              // the cable tray down one side
  return true
 }

 // ---------------------------------------------------------------------------------------------
 // A SKYSCRAPER'S ROOF HUT (city/inside.js): the way down off the roof. Now with a door frame, a push
 // bar, a threshold, an EXIT sign, a plant-room vent with louvres, a conduit up the corner, and the
 // beacon mast in two sections with a cage round the light.
 if(t==='roofdoor'){
  const z0=o.z0||0
  const WALL='#c9ccd2',COPE='#9aa3ad',DOOR='#3a4052',EXIT='#2f9e44',BEAC='#ff3b3b',VENT='#6f7681',PIPE='#1f2531',SIGN='#fffce9'
  const vw=1.1+pick(8,5)*.14,nl=3+pick(9,2),csd=pick(10,2)?1:-1   // the plant room, its louvres, the conduit's corner
  B(0,0,z0,w,l,2.6,WALL)
  for(let k=0;k<3;k++)B(0,0,z0+.1+k*.85,w+.03,l+.03,.06,COPE)      // the render's banding
  B(0,0,z0+2.6,w+.2,l+.2,.15,COPE)                                 // the coping
  B(0,0,z0+2.75,w-.5,l-.5,.1,COPE)
  B(0,-l/2-.09,z0,1.4,.1,2.3,COPE)                                 // the door frame, proud of the wall
  B(0,-l/2-.05,z0,1.2,.06,2.15,DOOR)                               // the door, recessed in it
  B(.42,-l/2-.165,z0+1.05,.12,.05,.1,COPE)                         // its push bar, proud of the frame
  B(0,-l/2-.1,z0,1.5,.2,.08,VENT)                                  // the threshold
  B(0,-l/2-.1,z0+2.25,.9,.05,.26,EXIT)                             // the exit light
  B(0,-l/2-.14,z0+2.25,.55,.03,.16,SIGN)
  B(csd*(w/2+.06),-l/2+.2,z0+.2,.16,.16,2.3,PIPE)                  // the conduit up a corner - ON the
  //                                      corner: at w/2-.35 it ran up the inside of the wall
  B(0,l/2-.9,z0+2.85,vw,1.1,.7,VENT)                               // the plant-room vent
  for(let k=0;k<nl;k++)B(0,l/2-1.42,z0+2.95+k*.16,vw-.2,.06,.1,COPE)  // its louvres
  B(w/2-.4,l/2-.4,z0+2.75,.26,.26,2.3,WALL)                        // the mast, lower section
  B(w/2-.4,l/2-.4,z0+5,.44,.44,.12,VENT)                           // the collar between the sections
  B(w/2-.4,l/2-.4,z0+5.05,.18,.18,1.8,COPE)                        // the mast, upper section
  B(w/2-.4,l/2-.4,z0+6.85,.5,.5,.5,BEAC)                           // the beacon
  for(const sd of [-1,1])B(w/2-.4+sd*.3,l/2-.4,z0+6.8,.06,.56,.62,PIPE)  // its cage
  return true
 }

 return false
}
