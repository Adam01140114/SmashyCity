// Camp, market and seaside - rank 7 in the renovation order (city/catalogue.js, category "props").
//
// The models this file is responsible for:
// tent stall farmstall flag windsock umbrella parasol snowman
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
// WHAT THIS FILE DOES *NOT* DRAW, and why - three of the eight types in the header live elsewhere
// and were deliberately left there, because another agent owns those files:
//   farmstall - city/verge.js (the roadside produce stand, placed by the verge planner)
//   parasol   - city/civic.js (cafe terrace furniture, placed with the tables it belongs to)
//   marshmallow is the sweets file's equivalent case - city/chocolate.js
// Moving one of those is a two-file change; this file claims only what it actually draws.
//
// THE FLAG IS A POLE AND NOTHING ELSE. Its cloth is drawn per frame by eventArt() in
// city/happenings.js, because a chunk mesh is built ONCE and kept (third.js: `if(e&&e.ver===ver)
// return e`). Appearance that depends on WHERE works here; appearance that depends on WHEN cannot.
// Do not put cloth, smoke or anything else that moves in this file - see AUDIT.md, "What a chunk
// mesh can and cannot do". The cloth hangs between z = h-0.6 and h+0.4 reaching out to x = +1.7,
// so nothing here may grow into that space.
import {mix} from './region.js'

// A hash of WHERE the thing is. World coordinates in metres go through mix() - a hand-rolled hash
// that ends in a multiply leaves the low bits unmixed and `%4` reads exactly those bits (AUDIT.md,
// "Hashing a position"). Quarter-metre resolution so two props a hand's breadth apart differ.
const hash=(o,salt)=>mix(0x7a19^salt,Math.round(o.x*4),Math.round(o.y*4))
// is this face of the model turned towards the 2D view's camera? (the 3D mesher draws every side)
const facing=(m,nx,ny)=>!m.c||nx*m.ax+ny*m.ay>0
// Pick from a palette by STYLE, safely. An item placed without a style gives s===undefined, and
// `undefined%4` is NaN - which in the old ladder quietly made a colour undefined and drew nothing,
// and here would throw on the destructuring and take the whole chunk's mesh with it. `s|0` is 0.
const pick=(list,s,extra=0)=>list[((s|0)+extra)%list.length]

export function campModel(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m),L=m.line.bind(m)

 if(t==='tent'){
  // A CANVAS RIDGE TENT, 4.6 x 3.6 x 2.7 m - you duck through the door, so it is built at that size.
  // It was four flat quads: two sloping sheets, two gable triangles, and three painted stripes. The
  // slopes are now STEPPED - six courses of canvas, each narrower than the one under it, each split
  // into five vertical stripe panels, so the stripe runs up the slope the way a real awning's does
  // and the silhouette is a staircase rather than a wedge. Parts you can name: the groundsheet, the
  // six courses of canvas, the ridge pole overhanging at both ends, the two A-poles, the doorway,
  // the two rolled-back door flaps, the four guy ropes with their pegs, and a lantern on the ridge.
  // 7 colours.
  const PAL=[['#efe3c8','#c4512f'],['#e9cf9b','#3c7ca8'],['#f3e2c4','#c69a2f'],['#e5d6b8','#7d5aa8']]
  const [c1,c2]=pick(PAL,s),wood='#6b4a2e',dark='#3b2a1c',ground='#8a7f63',peg='#cdbb93',lamp='#ffd98a'
  const n=hash(o,0x7e),tiers=6,stripes=5
  // no two tents the same: one leans a little, one is pitched slacker, one is set a touch higher
  const lean=((n&7)-3.5)*.022,slack=1-((n>>3&3)*.035),ridge=h*slack
  B(0,0,-.05,w+.7,l+.8,.1,ground)                                   // the trodden groundsheet apron
  for(let k=0;k<tiers;k++){
   const f=1-k*.155,z=k*(ridge-.26)/tiers,bw=w*f,x=lean*k
   for(let j=0;j<stripes;j++)
    B(x,-l/2+(j+.5)*l/stripes,z,bw,l/stripes,(ridge-.26)/tiers+.01,j%2?c2:c1)
  }
  B(lean*tiers,0,ridge-.26,.34,l+.7,.24,wood)                       // the ridge pole, overhanging
  for(const y of [-1,1])B(lean*tiers*.5,y*(l/2+.26),0,.15,.15,ridge-.14,wood)   // the two A-poles
  //   slim on purpose: at .22 the front one read as a timber across the doorway rather than the
  //   post a ridge tent's door actually hangs from
  if(facing(m,0,-1)){
   B(0,-l/2-.05,0,1.2,.1,1.6,dark)                                  // the doorway
   for(const x of [-1,1])B(x*.78,-l/2-.12,0,.3,.26,1.75,c1)         // the flaps, rolled back
   B(0,-l/2-.13,1.62,1.9,.24,.16,c2)                                // the storm flap over the door
  }
  for(const x of [-1,1])for(const y of [-1,1]){
   B(x*(w/2+.75),y*(l/2+.55),0,.14,.14,.34,peg)                     // the pegs
   L(peg,.05,x*(w/2+.75),y*(l/2+.55),.3,x*w*.12,y*(l/2+.1),ridge-.3)// and the guy ropes to the ridge
  }
  B(lean*tiers,-l*.18,ridge-.02,.2,.2,.1,wood);B(lean*tiers,-l*.18,ridge+.08,.26,.26,.22,lamp)
  return true
 }

 if(t==='stall'){
  // A MARKET STALL, 3.6 x 2.6 x 2.8 m, and there are 128 of them. Robert's own worked example of
  // what "more detailed" means: "a market stall gets a striped awning with a scalloped edge, a
  // counter, legs, crates of goods, a price board". All of those are here, as boxes:
  //   four legs on feet · a counter top with its apron and a shelf beneath · a back rail
  //   an awning in SIX stripes and THREE stepped courses, so it slopes as a staircase, not a quad
  //   a scalloped valance of six tabs hanging off its front edge, every other one longer
  //   three crates with slatted rims, each with three pieces of produce stacked in it
  //   a price board on the counter with two chalk lines on it, and a jar on the back shelf
  // TEN COLOURS, which is the ceiling - a market stall is the model RENOVATION.md names as the one
  // that wants the most, and this is it at the limit rather than over it. Everything that could have
  // been an eleventh (the board's face, the jars, the feet) re-uses a colour already here.
  const c=pick(['#d93030','#2e86c1','#d4a017','#2f9e5a'],s)
  const tim='#6b5236',dim='#4a3828',top='#b58a55',cream='#f6f1e3',crate='#9b6a42'
  const pA='#ef6941',pB='#ffda54',pC='#98c447',ink='#1b2840',pro=[pA,pB,pC]
  const n=hash(o,0x5a),ct=1.02+((n&3)*.018)                         // no two counters the same height
  for(const x of [-1,1])for(const y of [-1,1]){
   B(x*(w/2-.16),y*(l*.3-.12),0,.16,.16,h-.34,tim)                  // the legs
   B(x*(w/2-.16),y*(l*.3-.12),0,.26,.26,.07,dim)                    // on their feet
  }
  B(0,0,ct,w,l*.62,.1,top)                                          // the counter top
  B(0,-l*.31-.03,ct-.44,w,.07,.44,tim)                              // its front apron
  B(0,0,.34,w*.9,l*.52,.07,dim)                                     // the shelf underneath
  B(0,l*.3,h-.5,w,.1,.1,tim)                                        // the back rail
  for(let j=0;j<3;j++){
   const x=(j-1)*w/3.1,k=(j+(s|0))%3        // s|0: an item placed with no style must not read NaN
   B(x,-.04,ct+.1,.92,.56,.3,crate)                                  // a crate
   B(x,-.04,ct+.36,.98,.62,.07,tim)                                  // its slatted rim
   for(let i=0;i<3;i++)B(x+(i-1)*.27,-.04,ct+.4,.24,.26,.22,pro[(k+i)%3])  // produce in it
   B(x,-.04,ct+.62,.17,.19,.16,pro[(k+2)%3])                         // one piece stacked on top
  }
  B(w/2-.5,l*.24,ct+.1,.5,.5,.42,pro[(n>>>4)%3]);B(w/2-.5,l*.24,ct+.52,.56,.56,.07,cream)  // a jar
  B(-w/2+.55,-l*.2,ct+.1,.66,.07,.5,cream)                           // the price board
  B(-w/2+.55,-l*.2-.04,ct+.16,.58,.03,.36,ink)
  for(let i=0;i<2;i++)B(-w/2+.55,-l*.2-.06,ct+.24+i*.14,.4,.03,.05,cream)   // chalked on it
  // THE AWNING. Three courses stepping down to the front, six stripes across - 18 boxes where there
  // used to be six quads, and it is the stripes that make it read as a market from down the street.
  // far course first, so the near one paints over it - the 2D view (scene.js) draws boxes in call
  // order with no depth sort, and which course is near depends on which way the stall is turned.
  const back=facing(m,0,1)
  for(let i=0;i<3;i++){
   const r=back?2-i:i,y=l*.26-r*(l*.52+.3)/2.4,z=h-.14-r*.2
   for(let k=0;k<6;k++)B(-w/2+(k+.5)*w/6,y,z,w/6,(l*.52+.3)/2.4+.02,.14,k%2?cream:c)
  }
  const fy=l*.26-2*(l*.52+.3)/2.4-.1
  for(let k=0;k<6;k++)B(-w/2+(k+.5)*w/6,fy,h-.54-(k%2?.16:0),w/6-.03,.1,.3+(k%2?.16:0),k%2?c:cream)
  return true
 }

 if(t==='flag'){
  // THE POLE ONLY - an 8 m municipal flagpole. The cloth is drawn per frame in happenings.js so
  // that it can move; see the note at the top of this file and AUDIT.md, "What a chunk mesh can and
  // cannot do". A flag that does not move is the most obviously wrong static object a game can
  // have, and the fix for that is not in a model file.
  //
  // It was two boxes: a shaft and a gold cap. Named parts now: three courses of plinth, a collar,
  // the shaft in two sections with a gold joint band, the truck at the masthead, a finial ball and
  // its spike, a cleat at waist height, and the halyard running down to it with a loop of slack.
  // 7 colours. Nothing here enters the cloth's space (x 0 to 1.7, z h-0.6 to h+0.4).
  //
  // IT IS DRAWN INSIDE THE 0.3 m BOX THE WORLD PLACES IT WITH. The first version gave it a 1.42 m
  // stone plinth, which tools/sizes.mjs reported at 4.7x its box: that box is what the car collides
  // with, what the camera pulls in on, what occludes and what a shot hits, so a plinth outside it is
  // stone you drive straight through. Two ways out, and this is the one that makes the better flag:
  // a municipal flagpole's base IS a small cast shoe, and the thing you walk into is the pole. The
  // other way - moving the placement so the box matches a monument - would mean editing the world
  // file another agent is in, for a worse model.
  const pole='#c9ccd2',low='#aab2bb',gold='#e8c24a',stone='#9f9a90',cap='#bdb8ad',iron='#5a6270',rope='#ded2ae'
  const n=hash(o,0x11),side=n&1?1:-1,base=.58+((n>>1&3)*.025),joint=h*(.48+(n>>3&3)*.03)
  B(0,0,0,base,base,.14,stone)                                        // the base shoe, three courses
  B(0,0,.14,base-.1,base-.1,.12,cap)
  B(0,0,.26,base-.19,base-.19,.1,stone)
  B(0,0,.36,.33,.33,.1,iron)                                          // the collar the shaft sits in
  B(0,0,.46,.26,.26,joint-.46,low)                                    // the shaft, lower section
  B(0,0,joint,.31,.31,.11,gold)                                       // the joint band
  B(0,0,joint+.11,.2,.2,h-joint-.16,pole)                             // and upper section
  B(0,0,h-.05,.3,.3,.1,iron)                                          // the truck
  B(0,0,h+.05,.26,.26,.18,gold);B(0,0,h+.23,.1,.1,.24,gold)           // finial ball and spike
  B(side*.16,0,1.12,.26,.1,.09,iron);B(side*.16,0,1.3,.26,.1,.09,iron)// the cleat
  B(side*.14,0,1.38,.05,.05,h-2.05,rope)                              // the halyard, stopping
  //   clear of the cloth happenings.js hangs between z = h-0.6 and h+0.4
  B(side*.14,.07,1.02,.05,.05,.38,rope)                               // a loop of slack off the cleat
  return true
 }

 if(t==='windsock'){
  // AN AIRFIELD WIND SOCK, 5 m to the swivel. It was a pole and four tapering boxes. Named parts:
  // two courses of concrete footing, the mast in two sections with a band, a stay collar with three
  // guys down to pegs, the swivel arm, a square hoop at the sock's mouth built from four bars, the
  // sock itself in five tapering segments with a red band at the throat, and the obstruction light
  // on top. 8 colours.
  //
  // The sock's HANG is a hash of where the mast stands, not of the clock - the chunk mesh is built
  // once, so a sock that pointed with the wind would be a sock frozen at whatever second the chunk
  // happened to be meshed. Each mast in the field leans its sock a different way, which is wrong
  // about aerodynamics and right about not looking stamped out.
  const mast='#c9ccd2',dim='#99a2ac',conc='#9f9a90',orange='#ff7a2a',cream='#f6f1e3',iron='#5a6270',lamp='#ffd98a',band='#e03a2a'
  const n=hash(o,0x33),sway=((n&7)-3.5)*.055,droop=.07+((n>>3&3)*.035)
  B(0,0,-.05,.86,.86,.16,conc);B(0,0,.11,.62,.62,.14,conc)           // the footing
  B(0,0,.25,.24,.24,h*.52,dim)                                        // the mast, lower
  B(0,0,.25+h*.52,.29,.29,.1,iron)                                    // its band
  B(0,0,.35+h*.52,.17,.17,h*.48-.35,mast)                             // and upper
  B(0,0,h*.55,.32,.32,.1,iron)                                        // the stay collar
  // the stays anchor to the footing, not to pegs out on the apron: a 0.4 m box cannot own an
  // anchor 1.45 m away, and tools/sizes.mjs is right to call that drawing outside what you collide
  // with. Three turnbuckles on the concrete, three wires up to the collar.
  for(let k=0;k<3;k++){
   const a=k*2.094+(n>>5&3)*.3,px=Math.cos(a)*.3,py=Math.sin(a)*.3
   B(px,py,.25,.11,.11,.22,iron);L(iron,.04,px,py,.45,0,0,h*.55)      // turnbuckles and stays
  }
  const cz=h-.45                                 // the one axis the arm, the hoop and the sock hang on
  B(.3,0,cz-.06,.62,.12,.12,iron)                                     // the swivel arm
  for(const y of [-.33,.33])B(.66,y,cz-.36,.1,.1,.72,iron)            // the mouth hoop: two uprights
  for(const z of [-.36,.31])B(.66,0,cz+z,.1,.72,.1,iron)              // and two bars across
  for(let k=0;k<5;k++){
   const d=.64-k*.085,x=.78+k*.52
   B(x,sway*k,cz-d/2-droop*k*k*.3,.52,d,d,k%2?cream:orange)            // the sock, five segments
  }
  B(.72,0,cz-.35,.08,.7,.7,band)                                       // the red band at the throat
  B(0,0,h+.03,.22,.22,.16,iron);B(0,0,h+.19,.18,.18,.14,lamp)          // the obstruction light
  return true
 }

 if(t==='umbrella'){
  // A BEACH PARASOL, 2.85 m to the finial - and THERE ARE 427 OF THEM along the lake shore. This is
  // the model RENOVATION.md's rule 4 exists for: four hundred identical umbrellas in a row is the
  // single most stamped-out thing the world could show you, and it is on a beach you drive past
  // slowly. So every one of them differs by a hash of where its pole is stuck in the sand: the
  // colour pair, the diameter, the height, which way it leans, and how far.
  //
  // It was a pole, eight flat triangles and a cap. Named parts now: a mound of sand, the pole in two
  // sections with a collar, four ribs under the canopy, the canopy in three stepped courses - the
  // lowest a cross of two boxes with four corner panels filling it out to an eight-panel octagon -
  // a finial, and four tabs of fringe hanging off the rim. 8 colours, 22 boxes.
  const PAL=[['#f45546','#c13a2f'],['#f9b727','#d1891a'],['#218fc9','#1a6b97'],['#fc738f','#cf4f6c'],['#3fae6a','#2d8450']]
  const n=hash(o,0x27),[main,deep]=pick(PAL,s,n>>>3)
  const pale='#f8f2e2',poleA='#c2906a',poleB='#8d6446',rib='#b9ab93',fin='#ffe9a8',sand='#e5d6ae'
  const lx=((n>>6&7)-3.5)*.05,ly=((n>>9&7)-3.5)*.05                   // the lean
  const cz=2.1+((n>>12&7)*.05),d=3.1+((n>>15&7)*.12),q=d*.29          // height and diameter
  B(0,0,-.07,1.1,1.1,.14,sand);B(.16,-.12,-.02,.6,.6,.1,sand)         // the mound it is pushed into
  B(0,0,0,.16,.16,1.42,poleA)                                         // the pole, lower
  B(lx*.3,ly*.3,1.42,.22,.22,.1,poleB)                                // the collar
  B(lx*.6,ly*.6,1.52,.14,.14,cz-1.5,poleA)                            // and upper, leaning
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])
   B(lx+dx*d*.24,ly+dy*d*.24,cz-.07,dx?d*.48:.1,dy?d*.48:.1,.08,rib)  // the ribs under it
  B(lx,ly,cz,d,d*.42,.14,main);B(lx,ly,cz,d*.42,d,.14,main)           // the canopy: a cross,
  for(const dx of [-1,1])for(const dy of [-1,1])
   B(lx+dx*q,ly+dy*q,cz-.02,d*.42,d*.42,.13,pale)                     // and four corner panels
  B(lx,ly,cz+.14,d*.62,d*.62,.15,deep)                                // the second course
  B(lx,ly,cz+.29,d*.34,d*.34,.15,main)                                // and the third
  B(lx,ly,cz+.44,.17,.17,.2,fin)                                      // the finial
  for(const [dx,dy,i] of [[1,0,0],[-1,0,1],[0,1,2],[0,-1,3]])
   B(lx+dx*d*.47,ly+dy*d*.47,cz-.13,dx?.16:d*.4,dy?.16:d*.4,.15,i%2?pale:deep)  // fringe
  return true
 }

 if(t==='snowman'){
  // A SNOWMAN, 2.3 m to the hat - taller than the player, which is the point of walking up to one.
  // It was nine boxes. Each of the three snowballs is now THREE courses - narrow, wide, narrow - so
  // it reads as a ball made of cubes rather than as a cube, and the parts you can name are: the
  // trodden snow it stands in, three snowballs of three courses each, three coal buttons, a scarf
  // with a hanging tail and a stripe, two stick arms with twigs on the ends, a carrot nose in three
  // tapering boxes, two coal eyes, a four-lump coal mouth, and a top hat with a brim, a crown and a
  // gold band. 7 colours.
  const PAL=[['#d94040','#3a7bd5'],['#3a7bd5','#e0a020'],['#2f9e5a','#d94040'],['#e0a020','#6a3d9a']]
  const [hat,scarf]=pick(PAL,s)
  const snow='#f8fbff',shade='#e3ecf6',coal='#23232a',carrot='#ff8a2a',stick='#7b5236',gold='#d9b24a'
  const n=hash(o,0x91),tilt=((n&7)-3.5)*.018,up=n>>3&1?1:-1            // a lean, and which arm is up
  B(tilt*.4,0,-.06,1.6,1.6,.12,shade)                                  // trodden snow round the base
  const ball=(z,d,hh,dx)=>{B(dx,0,z,d*.86,d*.86,hh*.3,snow);B(dx,0,z+hh*.3,d,d,hh*.4,snow);B(dx,0,z+hh*.7,d*.84,d*.84,hh*.3,shade)}
  ball(0,1.32,.96,tilt)                                                // the three snowballs
  ball(.96,1.0,.74,tilt*2)
  ball(1.7,.68,.56,tilt*3)
  for(let k=0;k<3;k++)B(tilt*2,-.47,1.08+k*.2,.1,.05,.1,coal)          // the buttons
  B(tilt*2.6,0,1.56,.84,.84,.15,scarf)                                 // the scarf
  B(tilt*2.6,-.4,1.08,.22,.14,.5,scarf);B(tilt*2.6,-.42,1.2,.22,.06,.07,snow)  // its tail, striped
  for(const x of [-1,1]){
   const z=1.26+(x===up?.14:0)
   B(tilt*2+x*.56,0,z,.56,.11,.09,stick)                               // the stick arms
   B(tilt*2+x*.88,0,z+.03,.11,.11,.26,stick)
   B(tilt*2+x*.82,-.14,z-.02,.11,.24,.09,stick)                        // with a twig on each
  }
  const hx=tilt*3
  B(hx,-.3,1.92,.15,.16,.14,carrot);B(hx,-.44,1.93,.11,.14,.11,carrot);B(hx,-.55,1.935,.07,.1,.07,carrot)
  for(const x of [-.15,.15])B(hx+x,-.32,2.03,.09,.05,.09,coal)         // the eyes
  for(let k=0;k<4;k++)B(hx-.16+k*.11,-.3,1.82+(k===0||k===3?.04:0),.08,.05,.07,coal)  // the mouth
  B(hx,0,2.18,1.04,1.04,.08,coal);B(hx,0,2.26,.62,.62,.44,coal);B(hx,0,2.3,.66,.66,.1,gold)
  return true
 }

 return false
}
