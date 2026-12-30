// Barriers, fences and walls - rank 4 in the renovation order (city/catalogue.js, category "street").
//
// The models this file is responsible for:
// rail crail fence mesh wirefence ironfence candyfence sandfence fieldfence snowpole drystone wall col hitch hazardrail guard
//
// WHAT IS ACTUALLY IN HERE, and what is not:
//   here:      rail crail fence mesh ironfence wall hitch guard
//   verge.js:  wirefence candyfence sandfence fieldfence snowpole drystone hazardrail - the country
//              road's edging, drawn by vergeModel() next to the code that PLACES it. They were
//              renovated there and they are somebody else's file; moving them would only separate
//              them from their placement.
//   models.js: col - a pier's column, for collisions only. The pier draws it; the branch is empty on
//              purpose and there is no shape to renovate.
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
// WHAT THE WHOLE JOB IS, FOR THIS CATEGORY. A barrier is the most repeated shape in the game: 408
// rails, 396 fences, and a guard rail along every bridge, ramp and mountain road. Identical posts at
// identical spacing is precisely what makes a world read as generated, so EVERY model below varies
// by H(), a hash of where it stands - a post leaning a degree off true, a picket short, a chevron
// knocked off, a coping a centimetre thicker. Never Math.random(): the chunk mesh is built once and
// kept (AUDIT.md, "What a chunk mesh can and cannot do"), so a random here would redraw the fence
// differently every time its chunk was rebuilt.
//
// AND WHAT IT COSTS. A box added to a fence is paid for once per section, and a run of fence is
// twenty sections long. Measured over 2,401 chunks of seed 413 before this work, the barriers drew
// 26,763 boxes - 11.1 per chunk, the worst chunk 152. Every part below was weighed against that, and
// the one model where the multiplier really bites - `guard`, 3,493 of them, more than every other
// barrier put together - is deliberately the plainest renovation in the file: six boxes, not twelve.
import {mix} from './region.js'

// A number from where a thing stands, so two of the same model side by side are not identical.
// World coordinates in metres go through mix() or the low bits never move at all (RENOVATION.md,
// "Hashing a position"); the quarter-metre grid is fine enough that two posts on one kerb differ.
const H=(o,k)=>mix(k,Math.round((o.x||0)*4),Math.round((o.y||0)*4))

// A barrier is a RUN: long on one axis, thin on the other. Every model here is built the same way -
// parts placed at an offset ALONG the run, sized along it and across it - and a fence that runs
// north-south is the same code as one that runs east-west. runner() hides which axis that is, so
// nothing below has to ask `w>l?` twice and get it right both times.
//   f  how far along the run from its middle      ln  size along the run
//   d  how far across it from the centre line     cr  size across it
const runner=(w,l,B)=>{
 const A=w>=l,run=A?w:l,thk=A?l:w
 return [run,thk,(f,d,z,ln,cr,hgt,c)=>B(A?f:d,A?d:f,z,A?ln:cr,A?cr:ln,hgt,c),A]
}

export function barriersModel(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m)

 if(t==='fence'){
  // THE ORCHARD AND FRONT-GARDEN PICKET FENCE, 3 m a section and 1.24 m high - waist height on a
  // 1.7 m player. It was two floating rails and six identical pickets: no post, nothing holding it
  // up, and a run of six sections was the same eight boxes six times over.
  // Parts: the post at the near end (one per section, so a run gets a post every 3.1 m instead of a
  // doubled pair at every joint), its weathered cap, the mound of soil it is set in, two rails that
  // overhang the joint so the run reads as continuous, and seven pickets - each a different width,
  // height, lean and timber, one of them snapped short and one in sixteen missing altogether.
  const [run,thk,P]=runner(w,l,B),n=H(o,23)
  const soil=((n>>>19)&3)?'#7a6a4e':'#6e5f45'
  const post=((n>>>3)&3)?'#8a5a33':'#7b4d2c'                 // one post in four has greyed off
  const lean=(((n>>>5)%5)-2)*.022,top=h*.88
  P(-run/2+.1,0,-.14,.36,thk+.34,.16,soil)                   // the mound of soil at the post
  P(-run/2+.1,0,-.04,.18,.19,top+.04,post)                   // the post
  P(-run/2+.1+lean,lean,top,.23,.24,.11,'#6f462a')           // its cap, knocked off true
  for(const z of [.21,.74])
   P(0,-thk*.1,z+(((n>>>11)%3)-1)*.02,run+.14,thk*.52,.23,'#ae6034')   // the two rails
  P(-run/2+.1,-thk*.44,.21,.1,.1,.62,'#4f3a28')              // the peg plate the rails hang on
  // Three boards, never one, and WHICH board a picket gets steps along the run from a different
  // place in each section - so no two sections carry the same stripe, and all three always show.
  const TIMBER=['#ffcf8f','#eab878','#d9a86c'],first=(n>>>15)%3
  for(let k=0;k<7;k++){
   const q=H(o,101+k)
   if((q&15)===0)continue                                    // a picket missing here and there
   const f=-run/2+.3+k*(run-.6)/6
   const tall=(q&31)===0?h*.56:h*.9+((q>>>4)%7)*.028         // one in thirty-two snapped short
   P(f+(((q>>>9)%5)-2)*.012,-thk*.58,0,.3+((q>>>13)%5)*.022,.14,tall,TIMBER[(k+first)%3])
  }
  return true
 }

 if(t==='rail'){
  // THE STEEL ROADSIDE BARRIER, 4.6 m a section - the one along the beach road, and the gate at a
  // level crossing (city/traffic.js). It was two posts, a white beam and five orange chevrons.
  // Parts: a bolted-down base plate and a leaning post at each end, a yellow cap on each, a thin
  // lower rail under the beam so the silhouette reads from a car, the beam, the hazard chevrons -
  // one of which is knocked off on one barrier in four - a red reflector on one post, and rust
  // creeping up the foot of the other.
  const [run,thk,P]=runner(w,l,B),n=H(o,31)
  const end=run*.39,top=.54+(((n>>>3)%5)-2)*.016
  for(const j of [-1,1]){
   const lean=(((n>>>(j>0?7:12))%5)-2)*.016
   P(j*end,0,0,.44,thk+.16,.06,'#5a6170')                    // the base plate
   P(j*end,lean,.06,.26,.27,.82,'#1b2840')                   // the post
   // (no cap on the post: the beam runs from .54 to 1.11 and the chevrons over it are as wide
   //  across as the cap is, so a cap at .88 was sealed inside them on every one of 1,360 barriers.
   //  Raising it clear would put posts above the rail, which is not what this barrier looks like.)
  }
  P(0,0,.3,run,thk*.55,.1,'#9aa3ad')                         // the lower rail
  P(0,0,top,run,thk,.57,'#fffce9')                           // the beam
  const gap=((n>>>21)&3)===0?((n>>>17)%5)-2:9                // which chevron is missing, if any
  for(let i=-2;i<=2;i++)if(i!==gap)
   P(i*run*.19,0,top+.016,run*.103+.06,thk+.08,.54,'#ff6d27')
  P(end*(((n>>>23)&1)?1:-1),-(thk/2+.05),.6,.18,.08,.2,'#e8473d')      // the reflector
  P(-end,0,.06,.12,thk+.18,.3,'#8d5a3c')                     // rust at a post foot
  return true
 }

 if(t==='guard'){
  // THE CONCRETE PARAPET - 3,493 of them, more than every other barrier in this file put together.
  // It edges bridges, ramps, mountain passes, canyon roads and the parking structure, at every size
  // from a 0.8 m stub to a 16 m wall, so everything here is counted off the run rather than typed in.
  // THIS IS THE ONE WHERE BOX COUNT BITES, so it is deliberately the plainest renovation here: it
  // goes from two boxes to six, not to twelve. Parts: the wall, the toe it stands on, an expansion
  // joint every couple of metres (none at all on a short stub), the scuff band at bumper height, the
  // shadow line under the coping, and the coping - which keeps its sound-barrier and low-clearance
  // colours exactly as they were, because those are a warning and not decoration.
  const n=H(o,47)
  if(o.sky){
   // A SKYWAY GUARD (city/skyway.js) IS TWO DIFFERENT THINGS. Where the skyway is still low the
   // guard is the solid embankment skirt under the deck, and it is drawn here. Where the skyway is
   // up on its piers (z0 set) it is a COLLISION PROXY ONLY, like `col`: the barrier you can see
   // along the deck edge is drawn by the span itself (models-spans.js, "a skyway's barrier"), and
   // drawing it again here would put two barriers in one place. Do not "fix" this by adding a box.
   if(!o.z0&&o.top>1){
    const sk=Math.max(0,o.top-.56)
    B(0,0,0,w+.1,l+.1,.3,'#9b978f')                          // the footing it stands on
    B(0,0,.3,w,l,Math.max(0,sk-.3),'#aca9a0')                // the skirt
    B(0,0,sk*.46,w+.03,l+.03,.11,'#a09c95')                  // a lift joint across it
    B(0,0,sk,w+.08,l+.08,.13,'#8f8b84')                      // the drip edge under the deck
    B(w*.22,0,.34,.2,l+.06,Math.max(0,sk*.5),'#89857f')      // the weep stain below the drain
    if(((n>>>5)&3)===0)B(-w*.28,0,.42,.3,l+.07,.22,'#6e6a63')          // a drain opening
   }
   return true
  }
  const [run,thk,P]=runner(w,l,B)
  const z0=o.z0||0,cap=.12+((n>>>3)&3)*.011,body=h-z0-cap
  P(0,0,z0,run,thk,body,'#c3beb2')                           // the wall
  P(0,0,z0,run,thk+.07,Math.min(Math.max(body,0),.2),'#b0aba0')        // the toe it stands on
  const joints=Math.min(4,Math.round(run/2.6)-1)
  for(let k=0;k<joints;k++)
   P(-run/2+run*(k+1)/(joints+1),0,z0,.07,thk+.05,Math.max(0,body-.06),'#9b968c')
  P(0,0,z0+Math.max(0,body*.42),run,thk+.05,.09,'#8e8982')   // the scuff band, at a bumper's height
  P(0,0,z0+Math.max(0,body-.07),run+.02,thk+.025,.07,'#a8a399')        // the shadow under the coping
  P(0,0,z0+Math.max(0,body),run+.04,thk+.05,cap,o.sound?(o.low?'#10b9c5':'#ffae32'):'#e2ded4')
  // a short stub is a bollard, not a wall - it gets the painted shoe round its foot instead of joints
  if(run<1.6)P(0,0,z0,run*.92+.1,thk+.12,.11,'#6e6a63')
  return true
 }

 if(t==='ironfence'){
  // THE GRAVEYARD RAILING, 3 m a section. It was ten boxes in ONE colour - #222222 top to bottom,
  // which is a palette of one and reads as a black smear at any distance.
  // Parts: the stone plinth it is bedded into, moss on one end of it, a post at each end with a
  // collar and a gilded finial, two rails, eight bars - each bowed a little off true, one in sixteen
  // snapped out altogether - a gold spear tip on every bar, and rust at one post's foot. There are
  // only 130 of these in 2,401 chunks, which is what buys the twenty-seven boxes.
  const [run,thk,P]=runner(w,l,B),n=H(o,53)
  const pz=run/2-.09
  P(0,0,-.1,run+.12,thk+.3,.18,'#9a9287')                    // the stone plinth
  P((((n>>>3)&1)?1:-1)*run*.28,0,.04,.52,thk+.34,.06,'#5f7a46')        // moss along it
  for(const j of [-1,1]){
   P(j*pz,0,.06,.19,.2,h-.18,'#2c2838')                      // the posts
   P(j*pz,0,h-.14,.25,.26,.15,'#3c3650')                     // their collars
   P(j*pz,0,h+.01,.13,.13,.21,'#d8ae4e')                     // the gilded finials
  }
  for(const z of [.24,h-.44])P(0,0,z,run-.22,thk*.62,.1,'#231f2c')     // the two rails
  for(let k=0;k<8;k++){
   const q=H(o,61+k)
   if((q&15)===0)continue                                    // a bar snapped out
   const f=-run/2+.3+k*(run-.6)/7,bow=(((q>>>4)%5)-2)*.014
   P(f,bow,.06,.07,.07,h-.12,'#2c2838')                      // the bar
   P(f,bow,h-.06,.09,.09,.18,'#d8ae4e')                      // its spear tip
  }
  P(-pz,0,.06,.21,thk+.12,.32,'#8a5236')                     // rust at a post foot
  return true
 }

 if(t==='mesh'){
  // THE SECURITY FENCE round the army base, 2.3 m high - taller than the player, which is the point.
  // It was two posts, one rail and the diagonals. The mesh itself stays as LINES, not a panel: at
  // this scale a solid panel reads as a wall, and lines cost no boxes at all.
  // Parts: the concrete footing, a leaning post at each end with a cap and a cranked arm over the
  // verge, a top and a bottom rail, two barbed strands on the arms, a warning tag, and rust.
  const [run,thk,P,A]=runner(w,l,B),L=m.line.bind(m),n=H(o,67)
  const pz=run/2-.07
  P(0,0,-.12,run,thk+.34,.16,'#9a948a')                      // the concrete footing
  for(const j of [-1,1]){
   const lean=(((n>>>(j>0?3:9))%5)-2)*.016
   P(j*pz,lean,0,.15,.16,h,'#7d8792')                        // the post
   P(j*pz,lean,h,.19,.2,.08,'#5e6770')                       // its cap
   P(j*pz,lean+.09,h,.11,.12,.36,'#6e7883')                  // the cranked arm, leaning out
  }
  P(0,0,h-.15,run,thk*.8,.1,'#8a939e')                       // the top rail
  P(0,0,.14,run,thk*.7,.08,'#8a939e')                        // the bottom rail
  for(const z of [h+.22,h+.32])P(0,.12,z,run,.04,.04,'#c9ced6')        // the barbed strands
  P(run*.18,-(thk/2+.04),h*.44,.32,.06,.24,'#ffae32')        // the warning tag
  P(-pz,0,0,.18,.19,.28,'#7a5a44')                           // rust at a post foot
  for(let k=0;k<6;k++){
   const a=-run/2+k*run/6,b=a+run/6
   const [ax,ay]=A?[a,0]:[0,a],[bx,by]=A?[b,0]:[0,b]
   L('#a4adb8',.04,ax,ay,.14,bx,by,h-.15)
   L('#a4adb8',.04,bx,by,.14,ax,ay,h-.15)
  }
  return true
 }

 if(t==='wall'){
  // THE CURTAIN WALL round the medieval keep, 12 m long and 6.5 m to the wall-walk. It was one
  // enormous box, a string course and four identical merlons on top of it.
  // Parts: a battered plinth, the wall, two string courses at different heights, four stones laid
  // proud of the face in three greys, three arrow slits, and the crenellation - merlons of four
  // different heights, each with a capstone. There are only a handful of these in the world.
  const [run,thk,P]=runner(w,l,B)
  B(0,0,0,w+.34,l+.34,.52,'#8f887a')                         // the battered plinth
  B(0,0,.52,w,l,h-.52,'#a8a091')                             // the wall
  B(0,0,h*.33,w+.13,l+.13,.16,'#9d9587')                     // the lower string course
  B(0,0,h*.67,w+.17,l+.17,.19,'#b2aa9b')                     // the upper one
  const STONE=['#9d9587','#b4ac9d','#958d80']
  for(let k=0;k<4;k++){const q=H(o,79+k)
   P(-run/2+run*(k+.5)/4+(((q>>>3)%7)-3)*.11,0,1+((q>>>7)%4)*.95,.85,thk+.1,.58,STONE[q%3])}
  for(let k=0;k<3;k++)P(-run/2+run*(k+.5)/3,0,h*.42,.17,thk+.12,.95,'#2a2530')   // the arrow slits
  const slots=Math.max(5,Math.round(run/1.6)),step=(run-1)/(slots-1)
  for(let k=0;k<slots;k+=2){
   const q=H(o,97+k),hi=.84+((q>>>5)%4)*.09
   P(-run/2+.5+k*step,0,h,step*1.05,thk,hi,'#b2aa9b')        // the merlon
   P(-run/2+.5+k*step,0,h+hi,step*1.12,thk+.09,.13,'#c6bead')          // its capstone
  }
  return true
 }

 if(t==='hitch'){
  // THE HITCHING RAIL outside the saloon, 1 m high. It was two posts and a bar.
  // Parts: the dirt worn bare where the horses stand, two posts leaning apart with axe-cut tops, a
  // top rail and a lower one, an iron ring bolted to one post, and a coil of rope over the rail.
  const [run,thk,P]=runner(w,l,B),n=H(o,83)
  P(0,0,-.07,run+.6,thk+1,.09,'#8a7352')                     // the worn dirt
  for(const j of [-1,1]){
   const lean=(((n>>>(j>0?3:9))%5)-2)*.026
   P(j*1.3,lean,0,.21,.22,h-.07,'#7a5232')                   // the posts
   P(j*1.3+lean,lean*1.7,h-.07,.27,.28,.11,'#5e3c24')        // their axe-cut tops
  }
  P(0,0,h-.17,run,.18,.17,'#8b6040')                         // the top rail
  P(0,0,h*.46,run-.56,.14,.13,'#6a442a')                     // the lower rail
  P(-1.3,-(thk/2+.06),h*.54,.17,.08,.3,'#4a4450')            // the iron ring
  P(.95,-(thk/2+.07),h-.33,.24,.11,.27,'#d8c08a')            // a coil of rope over the rail
  return true
 }

 if(t==='crail'){
  // THE CURVING GUARD RAIL along the breakwater (city/breakwater.js), which follows a chord from one
  // point to the next rather than an axis - so it is the one model here that cannot use runner().
  // It was TWO POLYGONS AND NOTHING ELSE: a beam hanging in mid air with no post holding it up.
  // Parts: the beam and the bright line along its top (kept), a base plate, a post and a yellow cap
  // at each end, a stiffener at mid-span, rust at one foot, and a reflector on one barrier in four.
  const ax=-o.ex/2,ay=-o.ey/2,bx=o.ex/2,by=o.ey/2,n=H(o,89)
  const top=.82+(((n>>>3)%5)-2)*.013
  m.poly('#c9ccd2',ax,ay,.5,bx,by,.5,bx,by,top)
  m.poly('#e9ebef',ax,ay,top,bx,by,top,bx,by+.001,top+.04,ax,ay+.001,top+.04)
  for(const [px,py] of [[ax,ay],[bx,by]]){
   B(px,py,0,.35,.35,.06,'#5a6170')                          // the base plate
   B(px,py,.06,.2,.2,.8,'#6e7681')                           // the post
   B(px,py,.86,.24,.24,.09,'#ffd34d')                        // its cap
  }
  B(0,0,.28,.13,.13,.24,'#9aa3ad')                           // the stiffener at mid-span
  B(ax+.09,ay,.06,.14,.14,.26,'#8d5a3c')                     // rust at one foot, down the outside of
  //                                     the post: centred on it, it was inside it
  if(((n>>>9)&3)===0)B(0,0,.58,.17,.11,.19,'#e8473d')        // the reflector
  return true
 }

 return false
}
