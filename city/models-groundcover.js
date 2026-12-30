// Ground cover - part of rank 2 in the renovation order (city/catalogue.js, category "nature").
//
// The models this file is responsible for:
// snowDrift mudWallow
//
// WHAT "GROUND COVER" MEANS HERE, as against city/groundcover.js, which is a different thing with a
// confusingly similar name and is NOT this file:
//   city/groundcover.js  paints the near layer straight into the chunk mesh - tufts, grit, litter,
//                        oil stains. It places no items and has no type names. It is texture.
//   this file            draws PLACED ITEMS that are low enough to drive straight over. They have
//                        type names, they are in the catalogue, they are in models.html, and a
//                        player meets them head-on at bonnet height.
// Both exist because a patch of ground either reads as a PLACE or as a texture, and the difference is
// whether there is anything in it you could point at and name. A drift of snow with a scoured ice
// face and the tips of last year's grass coming through it is a place. Noise is not.
//
// WHY THIS FILE EXISTS. Every prop in the game used to be drawn by one 1,434-line function in
// models.js, so the visual renovation could only ever be done by one agent at a time. The props are
// moving out one group at a time (see the header of city/models-planting.js, which says it at
// length) so the work can be done in parallel, one agent per file. These two are NEW models rather
// than moved ones, so nothing was cut out of models.js for them - but the rule that matters is the
// same: the model chain asks each function in turn and the FIRST to say yes wins, so a name claimed
// in two places means one of them silently never draws again. tools/modelsplit.mjs and
// tools/typenames.mjs are what catch that.
//
// Read RENOVATION.md before you change a shape. The short version: "more cubey" means MORE BOXES,
// each one a part you can NAME, never a smoother curve. Five to ten colours. Nothing perfectly flat,
// straight or uniform - vary by a hash of the position, never Math.random(), because the chunk mesh
// is built once and kept.
//
// RULE 2 - WHAT A BOX COSTS HERE. These are things the player drives over constantly, and they are
// seen from a car at 0 to 25 m: close enough that a scoured face and a hoof print read, far too
// numerous for anything subtler. So the budget is deliberately the shrub's budget (17 boxes, 1,040
// in the world) rather than a cabin's: fifteen boxes for the drift, nineteen for the wallow, and
// every one of them is a part with a name in the comment beside it. Nothing here is a detail you
// would have to stop the car to see.
import {mix} from './region.js'

// WHY mix() AND NOT A HASH WRITTEN HERE. Everything below varies by WHERE the patch is. The chunk
// mesh is built once and kept, so a Math.random() drawn at build time freezes into one arrangement
// anyway - and a different one on every reload, which makes a before/after dishonest (AUDIT.md,
// "Looking at a change"). And the hash has to be mix(): world coordinates here are multiples of a
// metre grid, so two of them multiplied by large constants share factors, the low bits cancel, and
// `% 4` reads exactly those bits. x and y go in at quarter-metre resolution so two patches a foot
// apart differ.
const seedAt=o=>mix(13,Math.round((o.x||0)*4),Math.round((o.y||0)*4))
// one hash, many independent decisions: each reads a different slice of its bits
const wob=(n,k,amp)=>(((n>>>k)%17)/8-1)*amp     // -amp..+amp in sixteenths, for nudging a part off true

// THE SNOW. Seven colours: the crest catches the light, the body is packed, the lee face is in its
// own shadow, the scour is ice rather than snow, and under all of it there is ground - a stone and
// the grass that did not get buried.
const CREST='#f6f9ff',PACK='#dde8f4',LEE='#c2d5e7',ICE='#a6c3dd',ROCK='#8c9fb2',EARTH='#6d5a43',STRAW='#8c7c53'
// THE MUD. Nine: the wet floor, the churned rim, the dried spoil thrown up out of it, a sun-baked
// crust plate, the black of a hoof print, the green sheen on standing water, the rushes, their seed
// heads, and the stone the cattle rub on.
const WET='#5a4432',CHURN='#6e5440',SPOIL='#8a6e52',CRUST='#b09878',DEEP='#3b2d21',
 SKIN='#6f7f6a',RUSH='#4c7a3e',SEED='#9a8a4a',RUB='#8d8d92'

export function groundcoverModel(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m)

 // SNOW DRIFT. What the wind leaves behind it, which is never a mound: a drift has a long shallow
 // tail on the lee side, a steep face on the windward side where the snow was cut away rather than
 // laid down, and a lip curling off the top of that face. Reading it tells you which way the wind
 // was blowing, and that is the whole reason it is worth modelling rather than painting - a round
 // white lump says nothing and a drift says which way the weather came from.
 //
 // The wind direction is hashed, so a hillside has drifts leaning one way near the ridge and another
 // in the lee of a rock, rather than sixty identical white wedges. Fifteen boxes.
 //
 // PROPORTION (rule 5): the player is 1.7 m and the car's bonnet is about 0.8 m, so a drift that
 // reads is 0.3-0.45 m at the crest - knee-high, which is what a car ploughs through rather than
 // climbs. Anything taller is a snow bank and that is a different thing with a different name.
 if(t==='snowDrift'){
  const n=seedAt(o)
  const d=(n>>>2)&1?1:-1                       // which way the wind came from: +y or -y
  const tilt=wob(n,5,.14)                      // and how square on it was
  const cr=.78+((n>>>9)%5)*.055                // how high the crest came up this time, as a fraction
  // THE ONE THING THAT NEARLY SANK THIS MODEL, and it is the bush's mistake in white: the first
  // version stacked four wide slabs with parallel edges and about 0.32 m of relief over a 3.2 m
  // footprint, and in the catalogue it read as a pile of plates rather than as a drift
  // (RENOVATION.md: "the thing the eye reads is the FLATNESS and the GRADIENT"). So every step is
  // narrower AND shorter than the one under it AND offset downwind from it, the crest uses nearly
  // the whole of h, and the widest box is no longer the one at the bottom.
  // 1. THE TAIL. A long thin apron of blown snow reaching away downwind, barely proud of the ground.
  //    Narrow, so it reads as a tail rather than as the plate the rest stands on.
  const tx=wob(n,7,.08)*w                      // the tail's own centre - the grass below hangs off it
  B(tx,d*l*.3,0,w*.52,l*.5,.035,PACK)
  // 2. THE BODY. The bulk of the drift, stepped back from the tail rather than smoothly joined to
  //    it, because a step is a box and a smooth join is a curve (RENOVATION.md: more boxes).
  B(tilt*w*.1,d*l*.06,.01,w*.76,l*.46,h*cr*.56,PACK)
  // 3. THE CREST. The proud top, narrower, shorter and pushed upwind of the body, brighter because
  //    it is the face catching the sky.
  B(tilt*w*.18,-d*l*.08,h*cr*.5,w*.5,l*.28,h*cr*.4,CREST)
  // 4. THE CORNICE LIP. Snow that kept going when the ground under it ran out, overhanging the
  //    windward face. One box, standing a little clear of the crest on purpose.
  B(tilt*w*.24,-d*l*.22,h*cr*.82,w*.34,l*.14,h*.14,CREST)
  // 5. THE SCOURED FACE. Windward, where the snow was taken away instead of left: this is ice, not
  //    snow, and it is the colour difference that makes the drift read as carved.
  B(tilt*w*.2,-d*l*.3,0,w*.44,l*.13,h*cr*.52,ICE)
  // 6. THE LEE SHOULDERS. Two unequal wings off the sides of the body, in the body's own shadow, so
  //    the silhouette from a car is not a symmetrical wedge.
  B(-w*.4+wob(n,12,.05)*w,d*l*.1,.01,w*.24,l*.34,h*cr*(.26+((n>>>16)%3)*.07),LEE)
  B(w*.39,d*l*.2+wob(n,19,.06)*l,.01,w*.2,l*.28,h*cr*.2,LEE)
  // 7. SASTRUGI. The two wind ribs carved across the tail. They are what stops a drift reading as a
  //    blob at 20 m, and they are the cheapest detail on the model: two boxes 3 cm proud.
  for(let k=0;k<2;k++)
   B(wob(n,21+k*3,.3)*w,d*l*(.34+k*.1),.03,w*(.4-k*.1),.09,.035,CREST)
  // 8. THE SCOUR HOLLOW. The wind cut down to the ground at the foot of the face: bare earth.
  B(tilt*w*.24,-d*l*.42,0,w*.28,l*.1,.025,EARTH)
  // 9. THE STONE. Something had to stop the snow, and in the snow zones that is a rock. It stands
  //    clear of the windward side with a cap on its top, which is why the drift is here at all - so
  //    it has to be tall enough to see past the snow, or the model has an unexplained cause.
  // THE STONE IS PINNED TO THE SCOUR HOLLOW, not to a sign bit of its own. It used to be at
  // w*(.3..0.4) on an independent bit, and the drift's body only reaches w*.38 in x and stops well
  // short of it in y - so on half of all positions the stone and its cap were a SECOND OBJECT
  // floating beside the drift. Every count was right and it photographs perfectly, which is the
  // whole reason tools/connected.mjs exists. hx+side*(w*.14+.24) always overlaps the hollow by 2 cm
  // whatever w is, because the hollow's own half-extent is w*.14 and the stone's is .26.
  const hx=tilt*w*.24
  const rx=hx+((n>>>11)&1?1:-1)*(w*.14+.24)
  B(rx,-d*l*.36,0,.52,.46,h*.82,ROCK)
  B(rx,-d*l*.36,h*.82,.44,.38,.07,CREST)       //    its snow cap
  // 10. LAST YEAR'S GRASS, coming through downwind where the drift runs out - three dry stems, out
  //     at the thin end rather than standing through the middle of the snow.
  //     THE STEMS ARE SPACED OFF THE TAIL'S OWN CENTRE (tx), not off the item's middle. Spread by
  //     their own hash they reached w*.3 + a wobble while the tail is only w*.26 wide and wanders
  //     w*.08 sideways, so on some positions a stem stood clear of everything and the drift was two
  //     objects - which no box count, colour count or photograph can see.
  for(let k=0;k<3;k++){
   const gx=tx+(((n>>>(13+k*2))%5)-2)*w*.1
   B(gx,d*l*(.44+((n>>>(26+k))%3)*.03),.02,.045,.045,.15+((n>>>(6+k))%4)*.05,STRAW)
  }
  return true
 }

 // MUD WALLOW. Where cattle have stood in the same wet hollow until there is no grass left in it -
 // which is why it is placed in the polder, next to the cows, and nowhere dry (city/world.js).
 //
 // The thing that makes a wallow read as a wallow rather than as a brown patch is that it is a
 // SECTION: a rim thrown up out of a hole, standing water in the bottom of the hole, and a dried
 // crust where the water has gone off the edge of it. Three materials in one place. Nineteen
 // boxes, which is two more than a shrub for a thing that appears far less often.
 //
 // PROPORTION (rule 5): the whole thing is 0.3 m from the top of the rim to the bottom of the
 // water, so a car crosses it without noticing, which is correct - it is ground, not an obstacle.
 //
 // THE RUSHES STAND ABOVE THE BOX THE ITEM CLAIMS, 0.50 m drawn against h 0.30, and that is on
 // purpose: it is the same thing a pine does, which claims 0.65 m of trunk and draws 7.55 m of
 // canopy (tools/sizes.mjs says so at length). What a wallow blocks is nothing - it carries no
 // `mat`, so it is not solid at all - and the cutaway in city/third.js only looks at items over
 // 1.6 m, so neither of the checks that compare a drawing to its box has anything to say here.
 // Raising h to cover the reeds would be worse than leaving it: the rim heights and the rubbing
 // stone are written as fractions of h, so a taller box would deepen the hole it describes.
 if(t==='mudWallow'){
  const n=seedAt(o),hw=w*.5,hl=l*.5
  const turn=wob(n,4,.12)                      // the whole hollow is a little off square
  // A HOLE IS DUG DOWNWARDS AND A MODEL IS NOT. Nothing here may go below z=0 - that is the ground,
  // and the chunk's own surface is already drawn there - so a wallow is made the way a real one is
  // SEEN rather than the way it is dug: a rim thrown up high round a floor left at ground level.
  // The first version instead put a wide apron slab at z=0 h=.03 and the wet floor INSIDE it at
  // h=.02, so the floor's top was a centimetre under the apron's and the one box that makes this a
  // wallow rather than a brown rectangle was invisible in the catalogue. Everything inside the rim
  // now stacks UPWARDS in the order you would see it looking in: trampled ground, wet mud, water.
  // 1. THE APRON. Trampled ground all round it, grass gone, wider than the hollow itself.
  B(wob(n,8,.05)*w,wob(n,11,.05)*l,0,w*.98,l*.94,.016,CHURN)
  // 2. THE RIM, in four unequal banks rather than one ring, because cattle come in from one side and
  //    the spoil ends up where they are not standing. Each bank is hashed, so no two wallows have
  //    the same gap in them - and the gap is the path in, which is a thing you can point at. They
  //    are what the eye reads as a hole, so they carry most of the model's height.
  for(let k=0;k<4;k++){
   const tall=(.16+((n>>>(5+k*3))%5)*.05)*h/.3
   const dx=k<2?(k?1:-1)*hw*.78:turn*w*.1,dy=k<2?turn*l*.08:(k===2?1:-1)*hl*.76
   B(dx,dy,.016,k<2?w*.2:w*.82,k<2?l*.78:l*.18,tall,k===((n>>>17)%4)?SPOIL:CHURN)
  }
  // 3. THE HOLLOW FLOOR. Wet mud inside the rim, dark against the dry ground outside it - the one
  //    box that makes this a wallow and not a patch, which is why it is drawn ON TOP of the apron.
  B(turn*w*.06,turn*l*.06,.016,w*.6,l*.54,.014,WET)
  // 4. THE WATER. A flat sheen in the lowest part of the floor, offset so it is not concentric with
  //    the hollow: water finds the low corner, it does not sit in the middle of things.
  B(turn*w*.06+wob(n,14,.1)*w,wob(n,20,.1)*l,.03,w*.36,l*.32,.012,SKIN)
  // 5. HOOF PRINTS. Three pocks punched through the wet floor, the deepest black on the model.
  for(let k=0;k<3;k++){
   const a=k*1.9+((n>>>(2+k))%5)*.3
   B(Math.cos(a)*hw*.5,Math.sin(a*.8)*hl*.44,.03,.17,.15,.016,DEEP)
  }
  // 6. THE CRUST. Two plates of mud that have dried out and lifted at the edge of the hollow, pale
  //    against the wet floor - the thing that says this hole fills and empties. They sit proud of
  //    the water, because a plate that has lifted is a plate standing a centimetre off the mud.
  B(-hw*.5+wob(n,23,.08)*w,hl*.26,.03,w*.2,l*.22,.03,CRUST)
  B(hw*.38,-hl*.38+wob(n,26,.08)*l,.03,w*.17,l*.16,.024,CRUST)
  // 7. THE RUSHES. Three stems standing in the wet edge where nothing has trodden, each with a seed
  //    head. They are the only thing on the model above ankle height, so they are the silhouette.
  for(let k=0;k<3;k++){
   const rx=hw*(.5+((n>>>(7+k))%3)*.12)*((n>>>(10+k))&1?1:-1),ry=hl*(.2+((n>>>(15+k))%4)*.14)
   const st=.2+((n>>>(19+k))%4)*.07
   B(rx,ry,.02,.055,.055,st,RUSH)
   B(rx,ry,.02+st,.08,.08,.07,SEED)
  }
  // 8. THE RUBBING STONE. Half sunk in the rim on one side: cattle scratch on it, which is half of
  //    why the rim is worn down where it is.
  const sx=hw*.68*((n>>>21)&1?1:-1)
  B(sx,hl*.54*((n>>>22)&1?1:-1),.016,.46,.4,h*1.1+.08,RUB)
  return true
 }

 return false
}
