// Camp fire, benches and the small set pieces - rank 7 in the renovation order (city/catalogue.js, category "props").
//
// The models this file is responsible for:
// campfire bench tires sled pylon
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
// 'beacon' WAS ON THIS FILE'S LIST AND IS DELIBERATELY NOT HERE. Three places in this repo answer to
// the name and only one of them ever drew: city/wilds.js `landmark()` is asked by the chain BEFORE
// the else-if ladder at the end of models.js, so the ladder's own beacon branch - a 17 m tower in
// #e54737 and #fff3db - had not drawn for as long as both have existed. Measured, not reasoned:
// building a beacon item through prop() came out as 23 boxes in 6 colours with iron bracket pairs on
// every tier, which is wilds.js's 24 m model, not the ladder's 14. city/breakwater.js and
// city/world.js only PLACE beacons; neither draws one. So the live beacon belongs to another agent's
// file and this one leaves it alone - claiming it here would silently take every beacon in the game
// off wilds.js, which is the exact trap the header above warns about. The dead ladder branch is cut,
// because a dead copy that looks renovatable is how the next agent loses a session's work.
//
// AND THE CAMPFIRE'S FLAMES ARE NOT HERE EITHER, for the reason in AUDIT.md: a chunk mesh is built
// ONCE and kept, so appearance that depends on WHEN cannot live in a model. The flames (and six ring
// stones with them) are drawn every frame by `fieldLife()` in city/earth.js, which has the clock -
// in both views, because city/third.js builds the same Streets painter the 2D view uses. What is
// here is everything that stands still: the pit, the stones, the logs, the embers and the kettle.
// Nothing below animates and nothing below should ever try to.
import {mix} from './region.js'

// A STABLE PER-POSITION HASH. Two benches on one path must not be identical (RENOVATION.md rule 4),
// and the variation has to depend on WHERE a thing is and never on WHEN: the chunk mesh is built
// once and kept, so Math.random() would be frozen at whatever it rolled on the frame that chunk was
// built. World coordinates are multiples of a metre grid, so they go through mix() - a hand-rolled
// hash ending in a multiply leaves the low bits unmixed and `% 4` reads exactly the bits a multiply
// can never carry down into (AUDIT.md, "Hashing a position"). mix() hands back an UNSIGNED number,
// so every shift below is `>>>` or a mask, never a bare `>>`: that one goes negative on half of all
// positions and silently drops the box whose colour it chose.
const H=(o,k)=>mix(Math.imul(k,2654435761)|0,Math.round(o.x*8),Math.round(o.y*8))

export function campfireModel(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m),L=m.line.bind(m)

 if(t==='campfire'){
  // A CAMP FIRE THAT IS THERE WHEN THE FLAMES ARE NOT. It had no static model at all - prop() said
  // its own name on the furnishing line and returned, drawing nothing - so from more than 94 m, or
  // in any chunk that is not the trail, the fire at Fernwood Camp was bare ground. The hearth stands
  // on its own now, and the flames sit on top of it.
  //
  // Parts you can name: the scorch ring, the ash bed, nine kerb stones with pebbles wedged in the
  // gaps, the charcoal bed, four coals, four logs stepped up into a tepee with their tops burnt off,
  // a split log waiting its turn, a three-pole tripod lashed at the apex, and a sooted kettle with
  // its lid, knob and spout hanging from the chain.
  const ash='#cfc8bc',stone='#8d8578',dark='#6b6459',char='#2c2825',bark='#6b4a30',
        log='#b4813f',ember='#ff6a1e',coal='#ffc24a',iron='#3b414a'
  const n0=H(o,1)
  B(0,0,0,1.24+(n0%4)*.04,1.24+((n0>>>3)&3)*.04,.03,char)    // the scorched ground round the pit
  B(0,0,.03,.98+((n0>>>6)&3)*.03,1.02,.04,ash)               // the ash bed inside the stones
  // the stone ring. Set at r=.66 and turned .2 rad off true so the six stones earth.js draws every
  // frame at r=.56 nest INSIDE this ring instead of fighting it - up close it reads as a double
  // course, which is how a fire ring that has been rebuilt a few times actually looks.
  for(let k=0;k<9;k++){
   const a=k*(Math.PI*2/9)+.2,nk=H(o,k+2)
   const r=.68+(nk%5)*.018,sw=.23+((nk>>>4)&3)*.03,sh=.13+((nk>>>7)&3)*.045
   B(Math.cos(a)*r,Math.sin(a)*r,.02,sw,sw,sh,k%2?stone:dark)
   if(k%3===0)B(Math.cos(a+.33)*(r+.05),Math.sin(a+.33)*(r+.05),.02,.17,.17,.09+((nk>>>9)&1)*.05,k%2?dark:stone)
  }
  B(0,0,.06,.78,.78,.06,char)                                // the bed of charcoal
  for(let k=0;k<4;k++){                                      // coals, bright because the night grade
   const a=k*1.5708+.4,nk=H(o,20+k)                          // darkens everything (AUDIT.md)
   B(Math.cos(a)*.2,Math.sin(a)*.2,.1,.2,.2,.05+(nk%3)*.02,k%2?ember:coal)
  }
  // four logs, each stepped inward and upward in boxes rather than tilted - the cubey way to lean
  for(let k=0;k<4;k++){
   const a=k*1.5708+.62,nk=H(o,30+k),steps=3+(nk&1)
   for(let i=0;i<steps;i++){
    const r=.6-i*.14
    B(Math.cos(a)*r,Math.sin(a)*r,.09+i*.15,.22,.22,.17,i===steps-1?char:(k%2?bark:log))
   }
  }
  B(.5+(n0%3)*.06,-.9,.02,1,.26,.24,bark)                    // a split log waiting its turn
  B(.5+(n0%3)*.06,-.9,.26,.88,.2,.05,log)                    // its cleft face, pale sapwood up
  // the tripod: three poles, lashed at the apex, with the kettle on the chain
  for(let k=0;k<3;k++){
   const a=k*2.0944+.3
   for(let i=0;i<4;i++){
    const r=.78-i*.2
    B(Math.cos(a)*r,Math.sin(a)*r,.12+i*.28,.08,.08,.3,bark)
   }
  }
  B(0,0,1.26,.2,.2,.1,iron)                                  // the lashing at the apex
  B(0,0,1.05,.05,.05,.21,iron)                               // the chain
  B(0,0,.76,.32,.32,.24,iron)                                // the kettle
  B(0,0,.71,.26,.26,.05,char)                                // its sooted base
  B(0,0,1,.24,.24,.05,stone)                                 // the lid
  B(0,0,1.05,.08,.08,.06,stone)                              // the lid's knob
  B(.21,0,.84,.16,.06,.06,iron)                              // the spout
  return true
 }

 if(t==='bench'){
  // A BENCH WITH SLATS AND CAST-IRON ENDS. It was four boxes: a seat, a back, two legs, two colours -
  // and the back was a plank standing on the seat with nothing holding it up. The seat now sits at
  // .45 m whatever box it is given, which is the number RENOVATION.md sets against a 1.7 m player.
  //
  // ONE MODEL, TWO BENCHES, decided by the height the item itself claims rather than by where it is
  // (rule `no-hard-coding`): the trail's seats round the fire come through at h=.5, so they get the
  // frame, the slats and the stretcher and no back; the promenade and mountain-view benches come
  // through at h=.9 and get the back posts, two back slats, the top rail, the brass plaque and the
  // armrests as well. Every bench also varies its timber by a hash of where it stands.
  const n=H(o,1),v=n%4,seat=.45,pw=w-.16
  const wood=['#b4813f','#c08c48','#a8764a','#bb8a52'][v]
  const grain=['#8a6029','#95682f','#7f552f','#8c6435'][v]
  const iron='#3f4650',bright='#5e6774',bolt='#d7cfbe',brass='#d8a63c',worn='#6d4a24'
  for(let k=0;k<4;k++)B(0,-.24+k*.16,seat,pw,.12,.055,k%2?wood:grain)   // the seat slats
  B(0,-.3,seat,pw-.04,.045,.05,worn)                                    // the front edge, worn bare
  for(const sx of [-1,1]){
   const ex=sx*(w/2-.1)
   B(ex,0,0,.1,.5,seat-.02,iron)                                        // the cast-iron end frame
   for(const sy of [-1,1])B(ex,sy*.2,0,.13,.15,.1,bright)               // its feet
   B(ex,0,seat-.02,.15,.56,.06,bright)                                  // the bearer the slats bolt to
   for(const sy of [-1,1])B(ex,sy*.2,seat+.055,.07,.07,.03,bolt)        // the bolt heads
  }
  B(0,0,.14,w-.32,.08,.07,iron)                                         // the stretcher between the ends
  if(h>=.75){
   const rail=h-.09,arm=seat+.14
   for(const sx of [-1,1]){
    B(sx*(w/2-.1),.24,seat,.11,.11,h-seat,iron)                         // the back posts
    B(sx*(w/2-.09),-.08,seat+.04,.11,.11,.1,iron)                       // the arm's own stanchion
    B(sx*(w/2-.08),-.02,arm,.13,.46,.07,bright)                         // the armrests
    B(sx*(w/2-.08),-.26,arm,.15,.16,.07,iron)                           // and their scrolled ends
   }
   for(let k=0;k<2;k++)B(0,.26,seat+.08+k*.15,pw,.08,.13,k?wood:grain)  // the back slats
   B(0,.26,rail,pw+.06,.1,.09,grain)                                    // the top rail
   B(0,.2,rail-.02,.44,.03,.11,brass)                                   // the memorial plaque
  }
  return true
 }

 if(t==='tires'){
  // A STACK OF TYRES AT THE TRACK EDGE. It was three black boxes with a lighter square on each -
  // six boxes, two colours, and nothing about it said rubber. Now the tread lugs are boxes you can
  // count round each carcass, the bottom one is squashed out on the ground under the weight of the
  // others, two of them are painted so the wall bands the way a real one does, and the hole down the
  // middle has a rim dropped in it, sand poured on to weigh the stack down and a stake through it so
  // the first car does not scatter it. Four carcasses of .19 m on a .04 m splayed base makes the
  // .8 m the item claims, and only the stake's head stands above that.
  const n=H(o,1)
  const rubber='#22232a',worn='#31333e',tread='#17181d',splay='#5a5f68',
        hole='#4a4e57',rim='#8d939c',sand='#c2a874'
  const P=['#eceff2','#d9402f','#f2c23a'],pi=n%3              // whichever two the marshals had in the van
  const paint=P[pi],band=P[(pi+1)%3]                          // a track wall is banded, not all black
  B(0,0,0,.92,.92,.04,splay)                                 // the bottom carcass, squashed out flat
  for(let k=0;k<4;k++){
   const nk=H(o,k+2),ow=.84-(k&1)*.03,z=.04+k*.19
   B(0,0,z,ow,ow,.18,k===3?paint:k===1?band:(k?worn:rubber)) // the carcass
   for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])         // the tread lugs round it
    B(dx*ow*.5,dy*ow*.5,z+.03+((nk>>>(k+3))&1)*.02,dy?ow*.6:.09,dx?ow*.6:.09,.12,tread)
  }
  // THE THREE THINGS IN THE MOUTH OF THE STACK HAVE TO STEP IN AS THEY GO UP. The top carcass is
  // solid to .79, so anything below that line is inside it; the rim was drawn at .72, UNDER a hole
  // plate wider than itself, and was never visible from any angle (tools/buried.mjs) - a steel rim
  // reported in the source, in the box count and in the colour count, and on no tyre stack in the
  // world. Each now sits on the one below and is narrower than it, and the stack still tops out at
  // the stake's head, so the model is no taller than it was.
  B(0,0,.78,.46,.46,.03,hole)                                // the hole down the middle
  B(0,0,.805,.38,.38,.05,rim)                                // a steel rim dropped in to cap it
  B(0,0,.85,.26,.26,.03,sand)                                // sand, so the stack stays put
  B(0,0,.72,.09,.09,.18,rim)                                 // the stake driven down through it
  return true
 }

 if(t==='sled'){
  // A TOBOGGAN, not a red plank on two rails. It was three boxes and two colours. It now has a
  // slatted deck on cross battens, steel runners with worn shoes and uprights under them, a nose
  // that curls up in three stepped boxes - the cubey way to bend a board - a rope out front with a
  // wooden toggle to pull it by, a rolled blanket strapped on, a push bar across the back, and snow
  // caked along the runners where it has been dragged through it.
  const n=H(o,1),hw=w/2
  const deck=['#d4432f','#c23b2b','#dd4f33'][n%3],grain='#9a2d20'
  const steel='#9aa3ad',dark='#5c636d',rope='#d8b071',wool='#2f6fae',cream='#f2e8d5',snow='#f4f8fb'
  for(let k=0;k<4;k++)B(-.06,-.27+k*.18,.2,w-.3,.14,.055,k%2?deck:grain)  // the deck slats
  for(const x of [-.52,0,.52])B(x,0,.15,.14,.72,.05,grain)                // the cross battens under them
  for(const sy of [-1,1]){
   B(-.08,sy*.32,.03,w-.3,.08,.1,steel)                                   // the steel runner
   B(-.08,sy*.32,0,w-.34,.1,.03,dark)                                     // its worn shoe
   for(const x of [-.52,0,.52])B(x,sy*.32,.13,.09,.09,.08,dark)           // the uprights
   B(-.3,sy*.33,.1,.46,.12,.05,snow)                                      // snow caked along it
  }
  // the nose, curling up and back over the deck the way a toboggan's board does, in three stepped
  // boxes rather than a bent plane - this is the one place a smooth curve would have been easier
  const nx=hw-.14
  B(nx,0,.17,.2,.72,.15,deck)
  B(nx-.03,0,.3,.17,.68,.13,grain)
  B(nx-.12,0,.41,.15,.62,.12,deck)
  B(nx+.07,0,.3,.11,.12,.09,rope)                                         // the rope's eye
  B(nx+.3,0,.12,.44,.05,.05,rope)                                         // the rope, lying out in front
  B(nx+.54,0,.11,.12,.2,.09,rope)                                         // the toggle you pull it by
  B(-.3,0,.255,.5,.5,.14,wool)                                            // the blanket, rolled and strapped
  B(-.3,0,.355,.46,.46,.07,cream)                                         //   its cream lining folded over the top
  B(-.3,0,.26,.54,.1,.13,dark)                                            // its strap
  for(let k=0;k<3;k++)                                                    // snow blown onto the deck
   B(.06+k*.22,-.2+((H(o,k+4)>>>2)&3)*.14,.255,.13+(H(o,k+4)%3)*.04,.16,.03,snow)
  for(const sy of [-1,1])B(-hw+.12,sy*.3,.255,.1,.1,.17,dark)             // the push bar's stanchions
  B(-hw+.12,0,.4,.1,.66,.07,grain)                                        // and the bar itself
  return true
 }

 if(t==='pylon'){
  // A SUSPENSION BRIDGE TOWER. Not an electricity pylon - every pylon in the game is a bridge tower
  // (city/roads.js puts one at each end of a long span, city/roadtrip.js two on the highway) and the
  // catalogue files it with span, pier and crane. So the lattice it gets is the cross-bracing a real
  // tower carries between its legs above the deck, which you can see daylight through from the road.
  //
  // It was six boxes: two legs, a cap on each, two beams, and the cable fan. Named parts now: a pier
  // cap at each foot, three concrete lifts per leg stepping inward with a string course where each
  // lift ends, the portal beam under the deck, the top portal beam, three X-braces on their struts,
  // a cable saddle and its handrail on each leg, an aviation warning light, a maintenance ladder up
  // the inboard face of one leg (the side it is on varies with position), the inspection door at its
  // foot, and the cables fanning down to the deck's edges.
  //
  // The rungs stop at 10.5 m on purpose (RENOVATION.md rule 2 - every box earns its place at the
  // distance it is seen from): a 40 m tower would take sixty of them and nobody can see a rung at
  // thirty metres up. The stiles run the whole height, which is what reads from the road.
  const con='#d4cfc4',mid='#c9c3b7',grey='#b3ada0',steel='#5a6472',
        rail='#9aa3ad',warn='#e8473d',door='#3f4650',cable='#eef0f2'
  const n=H(o,1),top=o.top||h*.55,legY=7.2,lift=(h-.4)/3,ladY=(n&1)?-1:1
  for(const sy of [-1,1]){
   const y=sy*legY
   B(0,y,-.5,3.2,3.2,.9,grey)                                            // the pier cap at the foot
   for(let k=0;k<3;k++){                                                 // three lifts, battered in
    const z0=.4+k*lift,bw=2.5-k*.22
    B(0,y,z0,bw,bw,lift,k===1?mid:con)
    B(0,y,z0+lift-.2,bw+.14,bw+.14,.22,grey)                             // the string course at its top
   }
   B(0,y,h,2.8,2.8,.5,grey)                                              // the cable saddle
   B(0,y,h+.5,2.1,1.6,.44,steel)                                         // the saddle's steel shoe
   B(0,y,h+.94,.3,.3,.28,warn)                                           // the aviation warning light
   for(const sx of [-1,1])B(sx*1.25,y,h+.5,.08,2.6,.52,rail)             // the handrail round it
  }
  B(0,0,top-1.7,2.1,2*legY-1,1.3,mid)                                    // the portal beam under the deck
  B(0,0,h-4.4,2.1,2*legY-1,1.7,con)                                      // the top portal beam
  // THE LATTICE, above the deck. The diagonals are STEPPED BOXES, not ribbons: a bridge tower's
  // cross-bracing is a steel member half a metre deep, and stepping it is how this game leans a
  // thing (RENOVATION.md - more cubey, never a smoother line). The gaps between the steps are the
  // daylight you see through it from the road.
  const span=Math.max(3.6,h-4.8-(top+2.4))/3,gap=2*legY-2.2,STEP=5
  for(let k=0;k<3;k++){
   const z0=top+2.4+k*span,z1=z0+span-.5
   for(const d of [-1,1])for(let i=0;i<STEP;i++){
    const f=(i+.5)/STEP
    B(0,-legY+1.1+f*gap,z0+(d>0?f:1-f)*(z1-z0)-.45,1.1,gap/STEP+.12,.9,steel)
   }
   B(0,0,z1,1.5,gap,.42,grey)                                            // the strut each X sits on
  }
  for(const sx of [-1,1])B(sx*.22,ladY*(legY-1.35),1.4,.07,.07,h-2.6,rail)// the ladder's stiles
  for(let z=1.6;z<Math.min(h-1,10.5);z+=.62)                             // its rungs
   B(0,ladY*(legY-1.35),z,.5,.1,.09,rail)
  B(0,ladY*(legY+1.28),.4,1.1,.1,2.1,door)                               // the inspection door
  for(const sy of [-1,1])for(let k=1;k<=7;k++)for(const sd of [-1,1])
   L(cable,.09,0,sy*legY*.98,h-1.2-k*.66,sd*k*6.6,sy>0?5.6:-5.6,top+1)
  return true
 }

 return false
}
