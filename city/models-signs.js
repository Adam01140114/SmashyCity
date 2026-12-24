// Signs and boards - rank 4 in the renovation order (city/catalogue.js, category "street").
//
// The models this file is responsible for:
// sign streetsign zonesign adboard banner marker markerpost directory guideStone trailPost pricesign vista viewer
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
// WHICH OF THE THIRTEEN THIS FILE ACTUALLY DRAWS, AND WHY NOT THE REST. Seven of the names above are
// drawn here. The other six are drawn by the module that places them, and that is where they belong:
// the zone sign, the marker post and the vista belong to city/verge.js, the ad board to city/curb.js,
// the trail post to city/wilds.js and the guide stone to city/alder.js. Each of those modules owns
// its own prop chain and its own snow handling (SNOWCAP, o.snow), so moving a branch here would mean
// editing a file this file does not own - and a branch claimed in two places is one that silently
// never draws again. If you come to renovate them, renovate them where they live.
//
// WHAT THE BOX BUDGET BOUGHT. There is roughly one plain roadside sign per 48 m chunk across the
// whole map - about 1,500 of them in a 41-by-41 chunk sweep - which makes it the most numerous model
// in this file by a factor of twenty. It is also the one seen for the shortest time: it goes past the
// window at 60 mph. So its eleven boxes are spent entirely on the silhouette (a foot, a post that
// leans, a bracket, a board that overhangs the post) and on the one part that has to read at speed,
// the reflective band at bumper height. There is no lettering on it and there must not be: m.text()
// becomes its own textured plane and its own draw call per instance (city/third.js textMesh), which
// is affordable for the eleven directories and five price signs in the world and is not affordable
// 1,500 times. The marker is the same bargain at seven boxes. The models with text already had it,
// and they keep it.
import {mix} from './region.js'

// A number from where a thing stands, so two of the same model side by side are not identical.
// World coordinates in metres go through mix() or the low bits never move at all (RENOVATION.md,
// "Hashing a position"); the quarter-metre grid is fine enough that two props on one kerb differ.
const H=(o,k)=>mix(k,Math.round((o.x||0)*4),Math.round((o.y||0)*4))

export function signsModel(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m)

 if(t==='sign'){
  // A roadside warning sign. Parts: the concrete foot it is set in, the post in two segments so it
  // can lean off true, the splice collar where they meet, the reflective band at bumper height, the
  // bracket under the board, the backing board, the coloured face inset in it, the border bar across
  // the face, and two bolt heads through the top. Eleven boxes, seven colours, no lettering.
  const n=H(o,17),lx=(((n>>>3)%5)-2)*.034,ly=(((n>>>9)%5)-2)*.022
  const face=['#fb493d','#f4a324','#2f6fd0'][n%3]      // stop red, warning amber, guide blue
  const board=(n>>>13)%4?'#fffce9':'#efe3c6'           // one in four has weathered to a dirty cream
  const top=2.19+(((n>>>17)%5)-2)*.042,low=(top-.04)*.56
  B(0,0,-.06,.36,.34,.1,'#b9b2a4')                     // the concrete foot
  B(0,0,.04,.16,.17,low,'#9aa3ad')                     // the post, lower half
  B(lx,ly,.04+low,.15,.16,top-.04-low,'#9aa3ad')       // and the upper half, leaning off it
  B(lx*.5,ly*.5,low-.02,.21,.22,.09,'#6e7681')         // the splice collar
  B(0,0,.72,.19,.2,.12,'#ffd34d')                      // the reflective band, at a bumper's height
  B(lx,ly,top-.38,.12,.25,.19,'#6e7681')               // the bracket the board bolts to
  B(lx,ly,top-.32,1.04,.23,.92,board)                  // the backing board
  B(lx,ly-.132,top-.25,.92,.04,.78,face)               // the face
  B(lx,ly-.16,top+.05,.71,.04,.14,board)               // the border bar across it
  for(const d of [-1,1])B(lx+d*.4,ly-.16,top+.42,.07,.05,.07,'#3b4250')   // the bolt heads
  return true
 }

 if(t==='marker'){
  // A delineator post at the edge of the carriageway. Parts: the gravel collar it is driven into,
  // the post in two segments so it can lean, the dark head band, the reflector, the cap and a bolt.
  // Seven boxes: this is the smallest thing in the file and it is seen from a moving car, so the
  // boxes go on the silhouette and the reflector and nothing else.
  const n=H(o,23),lx=(((n>>>3)%5)-2)*.016,ly=(((n>>>9)%5)-2)*.012
  const tall=(h||1.4)*.94+(((n>>>13)%5)-2)*.03,low=tall*.58
  B(0,0,-.08,.31,.3,.12,'#8d8578')                     // the gravel collar
  B(0,0,.02,.25,.25,low,'#f3edce')                     // the post
  B(lx,ly,.02+low,.24,.24,tall-low-.02,'#e8e1c0')      // its upper half, leaning
  B(lx,ly,tall-.53,.27,.27,.42,'#342c34')              // the head band
  B(lx,ly,tall-.4,.29,.29,.18,n%3?'#ff932e':'#ffd34d') // the reflector - amber or high-vis yellow
  B(lx,ly,tall-.11,.26,.26,.07,'#cfc8ab')              // the cap
  B(lx,ly-.13,tall-.62,.06,.05,.06,'#6e7681')          // the bolt through the band
  return true
 }

 if(t==='streetsign'){
  // A street-name sign at the corner: the avenue's blade along it, the street's across. Parts: the
  // foot collar, the post in two segments, the reflective band, the bracket the blades cross at, a
  // white border box behind each blade so the green reads as a plate rather than a slab, each blade,
  // and the finial. The two names were always drawn here and still are.
  const tx=o.txt||['','']
  const n=H(o,29),lx=(((n>>>3)%5)-2)*.024,ly=(((n>>>9)%5)-2)*.024
  B(0,0,-.05,.3,.3,.12,'#39414f')                      // the foot collar
  B(0,0,.05,.11,.11,1.72,'#4a5060')                    // the post
  B(lx,ly,1.77,.1,.1,1.5,'#525a6b')                    // its upper half, leaning
  B(0,0,.9,.14,.14,.11,'#ffd34d')                      // the reflective band
  B(lx,ly,2.6,.2,.2,.62,'#2f3744')                     // the bracket the blades bolt through
  B(lx,ly,2.72,2.42,.05,.46,'#fffce9')                 // the lower blade's white border
  B(lx,ly,2.75,2.3,.06,.38,'#1f7a4a')                  // and its green plate
  B(lx,ly,3.02,.05,2.42,.46,'#fffce9')                 // the crossing blade's border
  B(lx,ly,3.05,.06,2.3,.38,'#1f7a4a')                  // and its plate
  B(lx,ly,3.5,.16,.16,.1,'#c9ccd2')                    // the finial
  m.text(tx[0],lx,ly-.05,2.94,.24,'#fffce9',2.1)
  // the crossing blade is read in the rotated frame, where local (x,y) lands at world (y,-x)
  m.pose(Math.PI/2);m.text(tx[1],-ly,lx-.05,3.24,.24,'#fffce9',2.1);m.pose(0)
  return true
 }

 if(t==='banner'){
  // A festival banner on a pole. Parts: the ground sleeve, the pole in two segments, the gold
  // finial, the crossarm the cloth hangs off, the cloth, a trim stripe at its top and another at its
  // foot, an emblem patch, and the weight sewn into the hem. The four cloth colours are kept as they
  // were: city/scene.js keys the classic view's sprite on style%4, so a fifth would never be cached.
  const c=['#d93030','#2e86c1','#d4a017','#6a3d9a'][s%4]
  const em=['#ffd98a','#bfe3ff','#fff1c0','#d9c2f2'][s%4]
  const n=H(o,31),lx=(((n>>>3)%5)-2)*.03,ly=(((n>>>9)%5)-2)*.03,low=h*.56
  B(0,0,-.08,.4,.4,.14,'#4a3c2e')                      // the sleeve it stands in
  B(0,0,.06,.26,.26,low,'#5a4632')                     // the pole
  B(lx,ly,.06+low,.24,.24,h-low-.06,'#6b5440')         // its upper half, leaning
  B(lx,ly,h,.4,.4,.3,'#d4a017')                        // the finial
  B(lx+.3,ly,h-.42,.74,.14,.16,'#8a6a3a')              // the crossarm
  B(lx+.65,ly,h-2.3,1.2,.06,2.1,c)                     // the cloth
  B(lx+.65,ly-.01,h-.42,1.26,.08,.22,'#f6e7b8')        // the trim at its top
  B(lx+.65,ly-.01,h-2.32,1.26,.08,.18,'#f6e7b8')       // and at its foot
  B(lx+.65,ly-.05,h-1.5,.5,.02,.5,em)                  // the emblem patch
  B(lx+.65,ly,h-2.5,.2,.1,.2,'#d4a017')                // the weight in the hem
  return true
 }

 if(t==='directory'){
  // A place-name board over the road into somewhere. Parts: the footing, the post in two segments, a
  // reflective band, the navy backing board, the lighter face inset in it, a gold rail along the top
  // and another along the bottom, a pilaster at each end, and a crest over the middle. The name is
  // lettered on both faces, as it always was - there are eleven of these in the world, so the two
  // text planes each one costs are affordable where a sign's would not be.
  const n=H(o,37),lx=(((n>>>3)%5)-2)*.026,ly=(((n>>>9)%5)-2)*.02
  B(0,0,-.1,.62,.6,.2,'#9a948a')                       // the footing
  B(0,0,.1,.36,.34,1.48,'#1b2840')                     // the post
  B(lx,ly,1.58,.34,.32,1.3,'#243356')                  // its upper half, leaning
  B(0,0,1.0,.4,.38,.1,'#ffbb38')                       // the reflective band
  B(lx,ly,2.78,5.75,.3,1.31,'#142a48')                 // the backing board
  B(lx,ly,2.9,5.3,.32,1.06,'#1d3a66')                  // the face inset in it
  B(lx,ly,2.75,5.86,.35,.12,'#ffbb38')                 // the rail along the bottom
  B(lx,ly,4.13,5.86,.35,.12,'#ffbb38')                 // and along the top
  for(const d of [-1,1])B(lx+d*2.95,ly,2.72,.22,.4,1.5,'#243356')        // the pilasters
  B(lx,ly,4.25,1.1,.4,.24,'#e2a21f')                   // the crest
  m.text(o.label,lx,ly-.17,3.45,.71,'#fffce9',5.2)
  m.text(o.label,lx,ly+.17,3.45,.71,'#fffce9',5.2)
  return true
 }

 if(t==='pricesign'){
  // The totem at a filling station. Parts: the base pad, the pylon in two segments, the red cabinet,
  // its darker face inset, the white brand band across the top, the price panel on the front, the
  // glowing digit strip behind the numbers, a gold trim down each side, and the cap. Two text planes
  // - the word and the price - which five signs in the world can afford.
  const n=H(o,41),lx=(((n>>>3)%5)-2)*.03,ly=(((n>>>9)%5)-2)*.024
  const stem=h-2.4,low=stem*.56
  const price=['4.59','4.79','4.99','5.19','5.39','3.99'][n%6]
  B(0,0,-.1,1.1,1,.2,'#b9b2a4')                        // the base pad
  B(0,0,.1,.44,.44,low,'#8a9099')                      // the pylon
  B(lx,ly,.1+low,.4,.4,stem-low-.1,'#747b85')          // its upper half, leaning
  B(lx,ly,stem,w,l,2.4,'#e03a3a')                      // the cabinet
  B(lx,ly,stem+.1,w*.88,l+.06,2.1,'#c92f2f')           // its face, inset
  B(lx,ly,h-.52,w+.1,l+.12,.52,'#fffce9')              // the brand band
  B(lx,ly-l/2-.03,h-1.9,w*.78,.06,1.3,'#1b2a3a')       // the price panel
  B(lx,ly-l/2-.06,h-1.52,w*.6,.03,.44,'#57ffe0')       // the digits' glow strip
  for(const d of [-1,1])B(lx+d*(w/2+.04),ly,stem+.1,.1,l+.1,2.2,'#ffbd3d')  // the trim down the sides
  B(lx,ly,h,w+.16,l+.16,.14,'#747b85')                 // the cap
  // sized to sit INSIDE the white band, not across its lower edge: a text plane is 76/60 of its
  // size tall, so .38 overflowed a .52 band and the letters half-landed on the red below it
  m.text('GAS',lx,ly-l/2-.1,h-.26,.32,'#1b2a3a',1.8)
  m.text(price,lx,ly-l/2-.09,h-1.3,.42,'#1b2a3a',1.6)
  return true
 }

 if(t==='viewer'){
  // A coin-op viewer at a lookout. Parts: the base plate, the pedestal in two segments, the yoke it
  // swings in, the body, the hood over the objective, two eyepieces, the coin box and the grab
  // handle. It is a thing you stop and stand at, so ten boxes is money well spent.
  //
  // EVERY HEIGHT HERE USED TO BE A CONSTANT, and the item is not. The nine places that put a viewer
  // down give it h = 1.7 (city/verge.js, pass.js, frontier.js, hills.js, scenic.js, wilds.js) or
  // h = 1.4 (breakwater.js, mountain.js), and the boxes were typed for 1.4: the model topped out at
  // 1.32 m, so on seven of the nine it reached 78% of its own item and you collided with 38 cm of
  // empty air over the eyepieces (tools/connected.mjs). The same trap as the barn's hoist beam in
  // RENOVATION.md - a part pinned to a number that was right for the one you were looking at. So the
  // body hangs off the TOP and the pedestal grows to meet it, which also puts the eyepieces at eye
  // height for the 1.7 m player instead of 28 cm below his chin.
  const n=H(o,43),lx=(((n>>>3)%5)-2)*.012,ly=(((n>>>9)%5)-2)*.012
  const top=h||1.4,bz=top-.3,stem=bz-.01,low=stem*.59  // bz: the body's underside; stem: the pedestal's run
  B(0,0,-.04,.34,.34,.09,'#6e7681')                    // the base plate
  B(0,0,.05,.15,.15,low,'#5a6472')                     // the pedestal
  B(lx,ly,.05+low,.13,.13,stem-low,'#68727f')          // its upper half, leaning
  B(lx,ly,bz-.04,.22,.22,.1,'#3b4250')                 // the yoke
  B(lx,ly,bz,.36,.5,.3,'#2f8a5a')                      // the body
  B(lx,ly+.26,bz+.02,.3,.11,.26,'#24704a')             // the hood over the objective
  for(const d of [-1,1])B(lx+d*.09,ly-.27,bz+.1,.1,.08,.1,'#1b2840')     // the eyepieces
  B(lx+.2,ly,bz-.24,.12,.18,.24,'#ffd34d')             // the coin box
  B(lx,ly-.1,bz-.08,.46,.08,.07,'#b9b2a4')             // the grab handle
  return true
 }

 return false
}
