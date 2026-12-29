import {struck} from './reactions.js'
import {leafBurst,leafAt,LEAF_AGAIN,LEAF_LIFE} from './destruction.js'
import {mix,tutorial,skyX} from './region.js'
import {VOLCS,DESERTS,CANDIES,SNOWS,MEDS} from './world.js'
import {skyHeight} from './skyway.js'

// Both drivers and the 3D view use the simulation clock, even after a chunk streams back in.
const mod=(v,n)=>(v%n+n)%n
const train=(g,b)=>mod(g.t*15+g.seed%360-b.y+60,360)-60
const deer=(g,n)=>mod(g.t+n%37,37)
const barren=z=>VOLCS.includes(z)||DESERTS.includes(z)||CANDIES.includes(z)
const SANDY=z=>DESERTS.includes(z)&&z!=='Western town'
const caravan=(b,n)=>SANDY(b.zone)&&!b.mil&&!b.hw&&!b.hw2&&!b.over&&!b.lake&&!b.trail&&n%5===2
const walk=(g,n)=>mod(g.t*.62+n%41,41)
const SWEET=z=>CANDIES.includes(z)&&z!=='Chocolate river'
const sweets=(b,n)=>SWEET(b.zone)&&!b.mil&&!b.hw&&!b.hw2&&!b.over&&!b.lake&&!b.trail&&n%4===2
const hop=(g,n)=>mod(g.t*.9+n%29,29)
const GUMMY=[0xd94452,0x4fae56,0xe9b63a,0x8c5ec4,0xe2763c]
// The polder is dairy country - it is what the whole landscape is drained and diked for - and it was
// getting the same deer as everywhere else, because `rural` means `not city` and nothing had ever asked
// what sort of rural. Same chunks the deer would have used (n%4===1), so the polder's herd is cattle
// instead of deer rather than as well as.
// Of the windmill country, the two zones that are unambiguously grazing: the canal is water, the tulip
// fields already have beds in them, and Canal town is a town - some of whose chunks come back `rural`,
// which is how the first version put a dairy herd between the canal houses and the beach.
const PASTURE=z=>z==='Polder farm'||z==='Windmills'
const cattle=(b,n)=>b.rural&&PASTURE(b.zone)&&!b.mil&&!b.hw&&!b.hw2&&!b.bw&&!b.over&&!b.lake&&!b.trail&&n%4===1
// The snow is the second-biggest named country - 411 chunks over six zones - and 94 of its herds were the
// same brown deer that run through the orchards. Reindeer read from their antlers alone, which is all that
// matters at the speed you pass them, and they plod rather than run: a deer bolts from a car, a reindeer
// does not care about one. Frozen river is left out - that zone has the ice huts and the fishing holes.
const SNOWY=z=>SNOWS.includes(z)&&z!=='Frozen river'
const reindeer=(b,n)=>b.rural&&SNOWY(b.zone)&&!b.valley&&!b.mil&&!b.hw&&!b.hw2&&!b.bw&&!b.over&&!b.lake&&!b.trail&&n%4===1
const plod=(g,n)=>mod(g.t*.47+n%43,43)
// Castle, Village, Fields and Oak wood got a dry stone wall and nothing to put behind it. Sheep, which
// are the other thing that country is: a flock, not a herd - they stand practically touching, which is
// the single thing that tells them from anything else here at a distance. River is left out, that zone
// has the staithes and the rowboats.
const MEADOW=z=>MEDS.includes(z)&&z!=='River'
const flock=(b,n)=>b.rural&&MEADOW(b.zone)&&!b.valley&&!b.mil&&!b.hw&&!b.hw2&&!b.bw&&!b.over&&!b.lake&&!b.trail&&n%4===1
const herd=(b,n)=>b.rural&&!barren(b.zone)&&!SNOWY(b.zone)&&!MEADOW(b.zone)&&!b.valley&&!b.mil&&!b.hw&&!b.hw2&&!b.bw&&!b.over&&!b.lake&&!b.trail&&n%4===1&&!PASTURE(b.zone)
const festival=(b,n,t)=>['square','patio'].includes(b.court?.kind)&&mod(t+n%115,115)<78
const treasure=(g,b,n)=>n%47===3&&!tutorial(b.i,b.j)&&!b.rural&&!b.hw&&!b.hw2&&!b.lake&&!b.over&&!b.bw&&!b.mil&&!g.cards.has('gold'+b.id)&&g.world.surface(b.x+24,b.y+3)==='road'
const wreck=g=>185+mix(g.seed,7,8)%118
const closed=g=>mod(g.t+g.seed%30,92)<61
const announce=(g,text)=>g.emit('dispatch',{text})

export function eventsStep(g){
 if(g.t<g.nextScene)return
 g.nextScene=g.t+.1
 const p=g.p
 if(!p||g.tour||g.midnight||g.life?.job||g.players.length!==1)return
 if(p.deck?.sky&&closed(g)&&Math.abs(wreck(g)-p.y)<99&&g.t>g.skyAlert){
  announce(g,'Skyway crash · Keep left going north')
  g.skyAlert=g.t+65
 }
 if(p.deck||p.z>2)return
 const b=g.world.at(p.x,p.y)
 if(!b||b.lake||b.hw||b.hw2)return
 const n=mix(g.seed,b.i,b.j)
 if(treasure(g,b,n)&&Math.hypot(p.x-b.x-24,p.y-b.y-3)<4){
  g.cards.add('gold'+b.id);g.coins+=35;announce(g,'Golden cache · +$35')
 }
 if(festival(b,n,g.t)&&!g.cards.has('fest'+b.id)&&Math.hypot(p.x-b.court.x,p.y-b.court.y)<15&&Math.abs(p.v)<6){
  g.cards.add('fest'+b.id);g.coins+=12;announce(g,'Street festival · +$12 for stopping by')
 }
}

// Yield before the crossing. Cars already on the tracks must clear it.
export function divert(g,a,goal){
 if(a.hw?.sky&&a.hw.d>0&&closed(g)){
  const gap=wreck(g)-a.y
  if(gap>-6&&gap<43){goal.x=skyX(g.seed,goal.y)+.85;goal.speed=Math.min(goal.speed,10)}
  return
 }
 if(a.deck||Math.abs(Math.sin(a.a))<.8)return
 const dir=Math.sign(Math.sin(a.a)),b=g.world.at(a.x+dir*9,Math.round(a.y/48)*48+1)
 if(!b||Math.abs(a.y-b.y)>7)return
 const gap=(b.x+24-a.x)*dir
 if(gap<4||gap>26)return
 const n=mix(g.seed,b.i,b.j),u=train(g,b)
 if(b.zone==='Rail line'?u>-42&&u<54:herd(b,n)&&deer(g,n)<10)
  goal.speed=Math.min(goal.speed,Math.max(0,(gap-8)*.85))
}

// Wildlife that has been run over.
//
// Robert: "YOU SHOULD BE ABLE TO RUN OVER NPC'S AND WILDLIFE AND SEE THEM FALL OVER/RAG DOLL". The
// animals have the same shape of problem the pavement crowds had: they are DRAWN, not simulated -
// positions computed from the clock and the chunk index every frame, with no entity to knock over.
// They borrow the crowds' answer (reactions.js struck): a record keyed by a stable name for that one
// animal, with the drawing toppled out of it.
//
// `knocked` returns a replacement for s.box that pivots every box of one animal about its feet, so a
// species gets this by naming itself and passing its own ground height - no per-species geometry here,
// and nothing about deer or sheep in particular (the rule is general; see no-hard-coding).
// Every animal that stands on the ground and can therefore be run over. Adding a species to the world
// means adding it here, and tools/knockdown.mjs then fails until that species is actually wired to
// knocked() below - which is the point. Sheep and deer had a knock-down for a while and the camels,
// reindeer and cattle did not, purely because nobody had gone back to them; a list that the check
// reads is how that stops being a thing anyone has to remember.
// (Ducks are not here: they are on water, where there is nothing to drive.)
// ONE WIND FOR THE WHOLE WORLD.
//
// Three things move on their own now - chimney smoke, steam out of the road, and a flag - and each
// of them leaned whichever way its author happened to write. A street where the smoke drifts east,
// the steam drifts west and the flag flies north is three separate accidents rather than weather.
//
// So they share one direction, which turns slowly: two sine waves of different periods, so it
// wanders rather than sweeping round like a clock hand, and never settles into an obvious loop. It
// is the same number everywhere in the world at the same moment, which is the point - a world with
// one wind in it reads as a place where the weather is happening TO everything, rather than as a
// set of independent animations that happen to be near each other.
//
// Cheap on purpose: two sines per frame for the whole game, not per item.
export const windAt=t=>Math.sin(t*.037)*.8+Math.sin(t*.011+1.7)*.55
export const windX=t=>Math.cos(windAt(t))
export const windY=t=>Math.sin(windAt(t))

// Everything somebody lives in, and might therefore have a fire lit in.
// THE SOLDIER'S SIZE, IN ONE PLACE. The training-ground squad is drawn from boxes right here rather
// than through s.person (see the squad below for why), so its height is not stated anywhere a check
// could read it - which is exactly how it drifted to 1.43 m against a 1.7 m player without anything
// noticing. Both numbers are exported so the drawing, tools/squad.mjs and tools/scale.mjs read the
// same ones: SOLDIER_H is the top of the helmet above the ground, SOLDIER_W the torso's width, which
// is how squad.mjs picks a torso box out of the frame.
export const SOLDIER_H=1.77,SOLDIER_W=.4
export const DWELLINGS=new Set(['house','farmhouse','cabin'])

export const GROUND_ANIMALS=['ewe','deer','camel','reindeer','cow']

export function knocked(s,g,key,x,y,ground){
 if(!s.struck||!s.hitNear&&!s.struck.size)return null
 const k=struck(s,g,x,y,key)
 if(!k)return null
 return (bx,by,bz,w,l,d,col)=>{
  const si=Math.sin(k.tilt),co=Math.cos(k.tilt)
  const h=bz-ground                                   // how far up the animal this box sits
  const along=h*si
  s.box(bx+k.dx+k.ux*along, by+k.dy+k.uy*along, ground+h*co+k.z,
        w, l, d*(1-.35*si), col)
 }
}

// DRIVING THROUGH A BUSH. The nature divider down the middle of a four-lane road is planted with
// bushes you can drive straight through (city/curb.js planting), and nothing in game.js will ever
// tell us you did: an item that does not block is never handed to collide(), which is exactly why
// going through one costs no speed, no yaw and no camera shake. So the pass-through is noticed here,
// in the one hook game.js already gives this file for every car on the ground, and the burst itself
// is city/destruction.js leafBurst - the same one a bush smashed anywhere else in the world gets.
//
// The test is the car's own footprint in the car's own frame, not a radius: a 2.1 m hatchback and an
// 8.2 m tanker sweep very different amounts of divider, and a bush brushed by the flank of a bus
// should go up just as a bush under its nose does.
//
// Not for a car nobody can see. A burst is a few dozen boxes drawn by the street painter, which only
// reaches 125 m, so traffic ploughing through a hedge on the far side of town would cost us the pieces
// and show nobody anything. 132 m leaves a margin for a car driving towards the player.
const BRUSH_SEE=132
// HOW FAR AHEAD OF ITSELF THE CAR LOOKS, in SECONDS of travel rather than in metres.
//
// Robert: "my car can be seen phasing through a bush". The bush is baked into its chunk's mesh and
// cannot be flattened or hidden (AUDIT.md, "What a chunk mesh can and cannot do", and the essay at
// the top of city/destruction.js) - so the only thing that can cover the clipping is the burst, and
// the burst was arriving too late to do it. The test below was the car's own footprint against the
// bush's, which means the leaves did not start moving until the car was ALREADY INSIDE the bush:
// the one frame you most want covered is the one frame that was never covered.
//
// A time, not a distance, because that is what the eye is actually measuring. At 26 m/s a tenth of a
// second is 3.4 m of road and the burst is in the air before the nose arrives; at walking pace it is
// 15 cm and nothing changes, which is right - a car creeping into a bush should not fire leaves a
// metre ahead of itself. The box is grown FORWARD only (the centre moves half the lead, the half
// length grows by the same half), so the back of the car still sweeps exactly what it used to and a
// bush already passed is not re-burst from behind.
const LOOK_AHEAD=.13
export function brushThrough(g,a){
 if(a.hp<=0||a.deck||a.z>2.2)return
 const v=Math.hypot(a.vx,a.vy)
 // At under 1.2 m/s you are parting the branches, not exploding them. This is also what stops a car
 // stopped INSIDE a bush from bursting it once every LEAF_AGAIN seconds for ever.
 if(v<1.2)return
 // g.nearest is the real game's "which player is this body nearest" - it decides whether anyone is
 // close enough to SEE the burst, so a bush brushed on the far side of the map costs nothing. Several
 // checks drive sceneCollision() with a hand-built g that has no such method (they are testing one
 // subsystem, not running a game), and without this guard the whole of brushThrough threw on them -
 // tools/progression.mjs died at this line. Same shape as the one in interiors.js insideStep: a new
 // call into a shared per-frame path has to survive the callers that are not a full game.
 //
 // No g.nearest means nobody to show it to, so there is nothing to draw and nothing to decide.
 if(typeof g.nearest!=='function')return
 const p=g.nearest(a)
 if(!p||Math.abs(p.x-a.x)>BRUSH_SEE||Math.abs(p.y-a.y)>BRUSH_SEE)return
 // The heading the box is swept along is the car's own `a`, but the lead has to follow where the car
 // is actually GOING: a car sliding sideways out of a corner would otherwise look ahead of its nose
 // and leave the bush it is about to hit with its flank until it was inside it. So the lead runs
 // along the velocity, resolved into the car's frame.
 const s=Math.sin(a.a),c=Math.cos(a.a)
 const lead=Math.min(4,v*LOOK_AHEAD)
 const fwd=(a.vx*s+a.vy*c)/v*lead, side=(a.vx*c-a.vy*s)/v*lead
 const half=(a.p.l||4)*.5+Math.abs(fwd)*.5, wide=(a.p.w||2)*.5+Math.abs(side)*.5
 // the centre of the swept box, in world coordinates: half the lead out along the way it is moving
 const cx=a.x+a.vx/v*lead*.5, cy=a.y+a.vy/v*lead*.5
 for(const o of g.world.near(cx,cy,half+1.4)){
  if(o.block||o.gone||!PASSABLE.has(o.type)||g.t-(o.brush||-99)<LEAF_AGAIN)continue
  const dx=o.x-cx,dy=o.y-cy
  if(Math.abs(dx*s+dy*c)>half+o.l*.35||Math.abs(dx*c-dy*s)>wide+o.w*.35)continue
  o.brush=g.t
  // AND IT STAYS DOWN. The burst is 2.4 seconds of leaves in the air; the bush they came off was
  // untouched a moment later, which is what Robert saw - "right now the bush just stays". The flag
  // is read by the shrub model (models-planting.js) and counted by third.js ver(), so the chunk
  // re-draws it as a flattened pile exactly the way a smashed fence re-draws as wreckage.
  //
  // It is not undone: a divider you have ploughed stays ploughed. Hitting a pile again still
  // throws what is left of it - destruction.js LEAF_AGAIN_SCALE, a bit over a third of a burst -
  // because the repeatability is the point of something a player aims at, and tools/bushburst.mjs
  // has held that since the burst was written. What changes on the second pass is that there is
  // visibly less of it.
  // AFTER the burst, not before it. leafBurst reads this flag to know there is less left to throw,
  // so setting it first made the very FIRST hit the small one - 19 pieces where 46 is the design,
  // which tools/bushburst.mjs caught immediately. The first pass takes the bush; the flag is what
  // it leaves behind.
  leafBurst(g,o,a.vx,a.vy,v)
  o.squash=1
 }
}
// The plants a vehicle drives through rather than into. Kept beside the test rather than asked of
// the item, because "does not block" on its own is also true of a coin, a ramp and a patch of ground
// cover, and none of those is made of leaves. Both of these are drawn by models-planting.js out of
// the greens and the bloom that shrubPalette hands the burst, which is the condition for being in
// here: a tulip bed and a garden bed are not, they have palettes of their own, and leaves off them
// would be leaves in somebody else's colours.
const PASSABLE=new Set(['shrub','vergeBloom'])

// Use the normal collision response. The rail consist has a prescribed velocity,
// so it can push vehicles without being knocked off its track.
export function sceneCollision(g,a){
 brushThrough(g,a)
 if(a.deck){
  if(!a.deck.sky||a.z-a.floor>2.1||!closed(g))return
  const y=wreck(g)
  if(Math.abs(a.y-y)>16)return
  for(let i=0;i<2;i++){
   const v=y-8*i
   g.collide(a,{id:'wreck'+i,x:skyX(g.seed,v)+4.8,y:v,w:2.35,l:4.9,mat:'stone'})
  }
 }else if(a.z<3.6&&Math.abs(mod(a.x,48)-24)<7){
  const b=g.world.at(a.x,a.y)
  if(b?.zone!=='Rail line')return
  const front=train(g,b)+b.y
  if(a.y>front+10||a.y<front-50)return
  g.collide(a,{id:'freight'+b.i,x:b.x+24,y:front-20,w:3.2,l:49.5,vy:15,mat:'stone'})
 }
}

export function skyScene(s,g,p){
 const y=wreck(g),X=v=>skyX(g.seed,v),H=v=>skyHeight(g.seed,v)
 if(!closed(g)||Math.abs(p.y-y)>155||Math.abs(p.x-X(y))>145)return
 const box=(v,z,w,l,h,c,r=0)=>s.box(X(v)+4.8,v,H(v)+z,w,l,h,c,r)
 box(y,.69,2.3,4.6,1,0xc74732,.35)
 box(y,1.4,2,2.5,.68,0x314456,.35)
 box(y-8,.84,2.35,5,1.62,0xf1ede2)
 box(y-8,1.65,2.3,4,.76,0x334963)
 box(y-8,2.14,1.7,.5,.28,Math.floor(g.t*3)%2?0xff4235:0x429fff)
 for(let i=0;i<6;i++){
  const v=y-12-i*3,x=X(v)+2.5+i*.56
  s.box(x,v,H(v)+.32,.48,.48,.64,0xff651a)
  s.box(x,v,H(v)+.61,.31,.31,.22,0xfff4e0)
 }
}

// what counts as a tree for the birds: every wooded thing the world plants, across 25 zones
const TREEISH=/tree|pine|palm|cypress|redwood|oak|fir|birch|willow/i
export function eventArt(s,g,b,n,G){
 const t=g.t,x=b.x+24,y=b.y
 const plain=(bx,by,bz,w,l,d,col)=>s.box(bx,by,bz,w,l,d,col)
 // is any car near enough to run anything in this chunk over? Once per chunk, not once per animal.
 s.hitNear=false
 for(const v of s.threats||[])
  if(Math.abs(v.a.x-x)<80&&Math.abs(v.a.y-y)<80){s.hitNear=true;break}
 // THE BUSHES SOMEBODY HAS JUST DRIVEN THROUGH. The bush itself is in the chunk's baked mesh and
 // stays standing; what is drawn here is the sixteen leaves, five twigs, three clumps and two flower
 // heads of it that went everywhere, each one a closed form of its own age (destruction.js leafAt),
 // which is why this painter running once per chunk and not once per frame does not matter.
 //
 // EACH BURST IS DRAWN BY THE CHUNK THAT OWNS ITS BUSH, and by that chunk only - the pieces fly a
 // few metres and some land next door, but the test is on the bush, so nothing is drawn twice and
 // nothing is missed at a boundary. It is the OWNER and not the square the bush's coordinates fall
 // in: where the lattice bends a road, a divider bed sits a metre or two outside its own chunk's
 // nominal square, and the square test drew nothing at all on an aligned chunk (most of the city).
 for(const L of g.leaves||[]){
  if(L.own!=null?L.own!==b.id:(L.x<b.x||L.x>=b.x+48||L.y<b.y||L.y>=b.y+48))continue
  const u=t-L.t0
  if(u<0||u>LEAF_LIFE)continue
  for(const p of L.pieces){
   const q=leafAt(L,p,u)
   if(q)s.box(q.x,q.y,q.z,q.w,q.l,q.h,q.col,q.yaw)
  }
 }
 // FLAGS, WHICH MOVE. The pole is a cached prop (models.js); the cloth is here, because this is
 // the painter that runs every frame and can therefore use the clock. Three panels down the length
 // of the flag, each a little further behind the last, so the ripple travels outward from the pole
 // the way a real one does rather than the whole sheet flapping as one.
 for(const o of b.items||[]){
  if(o.type!=='flag'||o.gone)continue
  const base=(o.g??G(g.seed,o.x,o.y))+o.h-1.6
  const ph=mix(g.seed^0xf1a6,Math.round(o.x/8),Math.round(o.y/8))%628/100
  for(let k=0;k<3;k++){
   const wave=Math.sin(t*3.1+ph-k*.9)*(.6+.4*Math.abs(windX(t)))
   const out=.22+k*.46
   s.box(o.x+out,o.y+wave*(.1+k*.14),base+1+wave*(.04+k*.07),.46,.05,1,0x2f5fb3)
   s.box(o.x+out,o.y+wave*(.1+k*.14)-.03,base+1.4+wave*(.04+k*.07),.46,.03,.2,0xffffff)
  }
 }
 // STEAM FROM THE ROAD. The city's half of the same idea: chimney smoke says somebody lives here,
 // and a plume drifting out of a manhole says the city has machinery under it. Both are pure
 // movement, which is what the eye picks up from a moving car, and both cost nothing per frame
 // beyond a handful of boxes computed from the clock.
 //
 // Where: the carriageway near the kerb, which is where a manhole actually is - the same band the
 // street's own drain covers sit in. Keyed on the CHUNK INDICES through mix(), which is the safe
 // way round: a position in metres through a hand-rolled hash is what cost a session on the smoke.
 //
 // When: cool air, so dawn and night, and more of it in the rain. Steam in the afternoon sun is a
 // burst main, not a city.
 {
  const hour=g.hour??13
  const cool=hour>=20||hour<9
  const key=mix(g.seed^0x57ea,b.i,b.j)
  if(cool&&key%3===0&&/downtown|midtown|old town|heights|west end|chinatown/i.test(b.zone||'')){
   // one vent a chunk, in the carriageway a metre off the kerb
   const along=8+(key>>>7)%32
   const side=(key>>>3)&1
   const vx=b.x+(side?5.2:48-5.2), vy=b.y+along
   const gz=G(g.seed,vx,vy)
   for(let k=0;k<5;k++){
    const age=((t*.22+((key>>>11)%997)/997+k*.2)%1)
    const rise=age*4.2, grow=.45+age*1.5
    // Near-white on purpose. The first version used the greys a photograph of steam would have -
    // b8bcc4 through e8ebef - and at night it was invisible: proven to RENDER by painting it
    // magenta for one frame, and then indistinguishable from the tarmac in its own colour. The
    // night grade darkens everything in the scene, so a pale grey ends up the same value as the
    // road it is sitting on. Steam has to be brighter than its surroundings to read as steam.
    const col=age<.3?0xe8ecf2:age<.65?0xf4f7fa:0xffffff
    s.box(vx+age*.9*windX(t),vy+age*.9*windY(t),gz+.2+rise,grow,grow*.9,grow*.7,col)
   }
  }
 }
 // CHIMNEY SMOKE. The world had no ambient smoke at all - the only smoke in the game came out of
 // explosions. A house with a fire lit is one of the cheapest signs that somebody lives there, and
 // it MOVES, which is what the eye picks up from a moving car.
 //
 // Not every house, and not all day: a quarter of them by a hash of their own position, and only
 // when you would actually light a fire - after five in the evening, before eight in the morning,
 // or any time at all up in the cold. Four boxes rising, swelling and paling as they go, with the
 // whole column drifting downwind, and each house on its own phase so a street does not pulse in
 // time with itself.
 {
  const hour=g.hour??13, cold=/snow|ski|frozen|alpine|divide|glacier/i.test(b.zone||'')
  if(cold||hour>=17||hour<8){
   for(const o of b.items||[]){
    // CABIN, not just house. The cold branch above was written for snow country and then never
    // fired there once: a sweep of 168 cold chunks found 76 cabins and NO houses at all - snow
    // villages do not use the `house` type. The rule was right and pointed at the wrong noun, which
    // is only visible if you go and ask what those places are actually made of.
    if(!DWELLINGS.has(o.type)||o.gone||o.wreck)continue
    // USE THE HASH THE CODEBASE ALREADY HAS. This was hand-rolled - an xor of two multiplications
    // read with `% 4` - and it took three goes to understand why it was wrong.
    //
    // A synthetic sample along x=5k, y=11k came out 100% lit; the real houses read 37%, so I wrote
    // that the hash was fine and the sample pathological. Then the real CABINS came out 0 of 76,
    // because unlike houses they sit on a grid: the signal I had dismissed was true. Adding a
    // mixing multiply changed nothing, because multiplication mixes bits UPWARD and can never carry
    // information down into the bottom two - which is exactly what `% 4` reads.
    //
    // `mix` in region.js was there the whole time, and it ends with `n ^ n>>>13` and `n ^ n>>>16`,
    // which xor the high bits DOWN into the low ones. Measured on the three layouts that broke the
    // hand-rolled version - a line, a 24 m grid and a 48 m grid - it gives 25%, 25% and 25%, against
    // 100%, 100% and 100%. The lesson is not about bit arithmetic: do not hand-roll a hash in a
    // codebase that already has a good one.
    const key=mix(g.seed^0x5ec0,Math.round(o.x),Math.round(o.y))
    if(key%4)continue                                   // about one house in four has a fire lit
    const base=(o.g??G(g.seed,o.x,o.y))+o.h
    const wx=windX(t),wy=windY(t)
    const phase=(key>>>8)%1000/1000
    for(let k=0;k<4;k++){
     const age=((t*.34+phase+k*.25)%1)                  // 0 at the chimney, 1 when it has gone
     const rise=age*3.4, grow=.34+age*1.15
     // paler as it thins out, and leaning downwind so a row of houses leans the same way
     const col=age<.35?0xc8ccd2:age<.7?0xdde1e6:0xeef1f4
     s.box(o.x+o.w*.26+age*1.5*wx,o.y-o.l*.26+age*1.5*wy,base+.4+rise,grow,grow,grow*.8,col)
    }
   }
  }
 }
 if(b.zone==='Rail line'){
  const u=train(g,b),warn=u>-42&&u<54
  for(let i=0;i<5;i++){
   const v=y+u-i*10
   if(v<y||v>=y+48)continue
   const h=G(g.seed,x,v)
   s.box(x,v,h+.68,3.3,9.6,.8,0x252f43)
   s.box(x,v,h+2.32,3.15,9.2,2.64,[0xffad31,0x187c88,0xa94e41,0x334f8a,0xdb9946][i])
   if(i===0){
    s.box(x,v+3,h+3.61,3.21,2.5,1.2,0x22354d)
    for(const d of [-1,1])s.box(x+d,v+4.65,h+1.9,.53,.15,.52,0xffefad)
   }else for(let j=-4;j<=4;j+=2)s.box(x,v+j,h+2.38,3.25,.13,2.42,0x566372)
  }
  for(const d of [-1,1]){
   // Each post stands on the ground under ITSELF, not on the ground under the middle of the crossing -
   // AUDIT.md, "two grounds, not one". It cost nothing on a flat bed and it is a visible lean now that
   // city/rail.js carries the line over embankments and through cuttings: the road climbs onto the
   // formation at a crossing, so the ground six metres up the line is not the ground at the rails.
   const pz=G(g.seed,x+d*5,y+d*6)
   s.box(x+d*5,y+d*6,pz+1.5,.3,.3,3,0x454451)
   // The two heads alternate, which is what a crossing does: a pair blinking in step reads as the hazards
   // on a stalled lorry, not as a railway. One lights on the even quarter-second, the other on the odd.
   const lit=warn&&Math.floor(t*4)%2===(d>0?1:0)
   s.box(x+d*5,y+d*6,pz+3,.8,.46,.65,lit?0xff4335:0x472e32)
   if(warn)for(let i=0;i<6;i++)s.box(x+d*5,y+d*(i+.5),G(g.seed,x+d*5,y+d*(i+.5))+1.05,.22,1,.25,i%2?0xffffff:0xd94436)
  }
 }else if(sweets(b,n)){
  // Five of them, bouncing across in a loose line. The hop is abs(sin) so they land and spring rather
  // than float, and each is a fifth of a beat behind the one in front, which makes a wave down the line.
  for(let i=0;i<5;i++){
   const phase=hop(g,n)-i*.55
   if(phase<0||phase>7)continue
   const a=x-5+i*2.3,v=y-10+phase*3.1
   const spring=Math.abs(Math.sin(phase*4.1)),lift=spring*.78
   const h=G(g.seed,a,v)+lift
   const col=GUMMY[(n+i)%GUMMY.length]
   s.box(a,v,h+.42,.52,.42,.62,col)                       // the body
   s.box(a,v+.04,h+.86,.4,.34,.34,col)                    // the head
   for(const d of [-1,1]){
    s.box(a+d*.17,v+.02,h+1.08,.15,.15,.15,col)           // ears
    s.box(a+d*.33,v,h+.5,.14,.16,.3,col)                  // arms
    s.box(a+d*.14,v-.02,h+.1,.16,.18,.22,col)             // legs
   }
   // squashed a little at the bottom of the bounce, which is what makes it read as rubber
   if(spring<.18)s.box(a,v,h+.08,.6,.5,.14,col)
  }
 }else if(caravan(b,n)){
  // A string of four, nose to tail, plodding across the sand: long legs, a neck that rises and a head on
  // the end of it, and the hump that makes the whole thing read as a camel at fifty metres and not a
  // horse. They walk slower than the deer run - .62 against 1 - because nothing hurries out here.
  for(let i=0;i<4;i++){
   const phase=walk(g,n)-i*1.15
   if(phase<0||phase>9)continue
   const a=x-6+i*.6,v=y-12+phase*2.9
   const put=knocked(s,g,b.id+'/camel'+i,a,v,G(g.seed,a,v))||plain
   const down=put!==plain, sway=down?0:Math.sin(phase*9)
   const h=G(g.seed,a,v)+.05*sway
   put(a,v,h+1.42,.62,1.68,.74,0xd9b27a)                      // the body, high off the ground
   put(a,v-.12,h+1.95,.5,.78,.46,0xc89f68)                    // the hump
   put(a,v+.78,h+1.78,.34,.44,.72,0xd9b27a)                   // the neck, rising
   put(a,v+1.02,h+2.22,.3,.52,.3,0xe3c088)                    // the head
   for(const d of [-1,1])for(const k of [-1,1])
    put(a+d*.22,v+k*.58+d*k*.14*sway,h+.66,.14,.17,1.32,0xbf9a63)   // the legs
  }
 }else if(flock(b,n)){
  // Six of them in a huddle about four metres across - a flock is a clump, where the cattle are spread
  // and the reindeer are a line, and that shape is what you read before you read the animal. Cream, with
  // a dark face and dark legs, which is the whole of a sheep at this size. Heads down: they are eating.
  const side=(n%2)?1:-1
  for(let i=0;i<6;i++){
   const a=x+side*(10+((i*7)%4)*1.3),v=y+9+((i*5)%4)*1.5+((i*3)%2)*.8
   const h=G(g.seed,a,v),up=i===2,bob=Math.sin(t*1.1+i*2.3)*.03
   const put=knocked(s,g,b.id+'/ewe'+i,a,v,h)||plain
   put(a,v,h+.42,.52,.86,.46,0xeae4d6)                  // the fleece, which is most of a sheep
   put(a,v+.3,h+.5,.44,.3,.38,0xe4ddcd)                 // the shoulders
   const hz=up?h+.66:h+.2
   s.box(a,v+.56,hz+bob,.26,.3,.26,0x47423c)              // the dark face, down in the grass or up
   s.box(a,v+.68,hz+bob+.17,.3,.16,.1,0x3b3732)           // and its ears
   for(const d of [-1,1])for(const k of [-1,1])
    s.box(a+d*.17,v+k*.29,h+.1,.1,.11,.34,0x4a443d)       // four dark legs
  }
 }else if(reindeer(b,n)){
  // Four in a line, nose to tail, the way they actually move - the file is half the silhouette. Slower
  // than the deer (.47 against 1). The antlers are two branched sweeps over the head and are most of what
  // you see of one: without them this is a pale deer and the snow is back to having nothing of its own.
  for(let i=0;i<4;i++){
   const phase=plod(g,n)-i*1.3
   if(phase<0||phase>9)continue
   const a=x-1.6+i*.5,v=y-12+phase*2.6
   const put=knocked(s,g,b.id+'/reindeer'+i,a,v,G(g.seed,a,v))||plain
   const down=put!==plain, sway=down?0:Math.sin(phase*7)
   const h=G(g.seed,a,v)+.04*sway
   put(a,v,h+.78,.58,1.38,.62,0x8d7f6e)
   put(a,v+.62,h+1.16,.44,.5,.5,0x9b8d7a)
   put(a,v+.84,h+1.3,.34,.52,.34,0xa89a85)
   put(a,v+.72,h+1.04,.4,.34,.3,0xd6cdbb)
   for(const d of [-1,1]){
    put(a+d*.18,v+.82,h+1.72,.1,.1,.46,0x6b5a46)
    put(a+d*.3,v+.72,h+2.04,.1,.46,.1,0x6b5a46)
    put(a+d*.42,v+.56,h+2.2,.09,.09,.3,0x6b5a46)
   }
   for(const d of [-1,1])for(const k of [-1,1])
    put(a+d*.2,v+k*.48+d*k*.1*sway,h+.3,.13,.16,.66,0x6f6252)
  }
 }else if(cattle(b,n)){
  // Friesians standing in the grass. They do not cross the road and they do not run: a grazing cow is a
  // cow standing still with its head down, which is the whole reason it reads as a cow and not as a deer
  // at the same distance - the deer are the thing that moves, so the cattle must be the thing that does
  // not. Five of them, scattered off a cheap hash rather than in a line, two with their heads up.
  const side=(n%2)?1:-1
  for(let i=0;i<5;i++){
   const a=x+side*(9+((i*5)%3)*2.6),v=y+6+((i*7)%5)*7
   const h=G(g.seed,a,v),up=i%3===1
   const put=knocked(s,g,b.id+'/cow'+i,a,v,h)||plain
   const down=put!==plain, bob=down?0:Math.sin(t*.8+i*1.7)*.045
   put(a,v,h+.72,.64,1.44,.62,0xf1efe8)                   // the body, white
   put(a,v-.26,h+.76,.52,.46,.56,0x2c2c30)                // the black quarters, which is what makes it
   put(a,v+.46,h+.84,.48,.4,.38,0x2c2c30)                 // a dairy cow and not a pale deer
   // knocked over, its head comes down with it rather than staying up grazing
   const hz=(up&&!down)?h+1.02:h+.44
   put(a,v+.86,hz+bob,.4,.48,.4,0x2c2c30)                 // the head: up, or down in the grass
   put(a,v+1.06,hz+bob+.08,.26,.18,.22,0xf1efe8)          // the white blaze down its face
   for(const d of [-1,1])for(const k of [-1,1])
    put(a+d*.21,v+k*.49,h+.16,.13,.15,.56,0x3b3b3e)       // and four legs that do not move
  }
 }else if(herd(b,n)){
  for(let i=0;i<3;i++){
   const phase=deer(g,n)-i*.8
   if(phase<0||phase>8)continue
   const a=x+i*1.45,v=y-11+phase*2.75,h=G(g.seed,a,v)+.08*Math.sin(phase*13)
   const put=knocked(s,g,b.id+'/deer'+i,a,v,h)||plain
   const down=put!==plain
   const sway=down?0:.12*Math.sin(phase*13)
   put(a,v,h+.83,.55,1.31,.6,0xb67643)
   put(a,v+.64,h+1.29,.42,.58,.54,0xd39a61)
   for(const d of [-1,1]){
    put(a+d*.16,v+.59,h+1.64,.11,.14,.24,0x794829)
    for(const k of [-1,1])put(a+d*.19,v+k*.46+d*k*sway,h+.34,.13,.16,.69,0x603e31)
   }
  }
 }
 // Ducks on the lake. 54 chunks, 58% of it open water, docks and parasols round the edge and nothing
 // whatever on the surface. A lake with nothing on it is a mirror.
 //
 // The wake is the point. At the distance you pass a lake you do not see a duck, you see a small dark
 // thing with a V trailing behind it - so each one drags three pale marks, longest at the stern and
 // fading out, and that is what reads from the road.
 if(b.zone==='Lake'){
  const drift=mod(t*.42+n%53,53)
  for(let i=0;i<5;i++){
   const seed=n+i*23
   const a=b.x+6+((seed*17)%34)+Math.sin(drift*.11+i)*2.4
   const v=b.y+5+((seed*13)%36)+drift*.34
   if(g.world.surface(a,v)!=='water')continue
   const h=G(g.seed,a,v)
   // a drake: brown body, dark green head, and the white collar between them that names the bird
   s.box(a,v,h+.12,.46,.78,.3,0x6b5540)
   s.box(a,v+.4,h+.3,.3,.3,.28,0x1f4a32)
   s.box(a,v+.23,h+.29,.33,.1,.12,0xf2efe6)
   // one of the five has its head down, feeding, which is most of what a raft of ducks is doing
   if(i===2)s.box(a,v+.6,h+.08,.21,.33,.15,0x1f4a32)
   // and the wake: three marks astern, widening and fading. Sized to be SEEN - at the distance you pass
   // a lake you do not see a duck, you see the V behind it, so it is the wake that has to carry.
   for(let k=1;k<=3;k++)s.box(a,v-.45-k*.78,h+.02,.3+k*.28,.66,.03,k<2?0xdfeef2:0xcfe4ea)
  }
 }
 // The solar farm catches the sun. 1,944 panels over 81 chunks, every one a fixed dark blue rectangle
 // at the same angle whatever the hour - which is the one thing a field of glass never is. A real array
 // is almost black at noon and a sheet of white fire when the sun is low enough to come off the face of
 // it, and the whole field lights at once because every panel is set at the same tilt.
 //
 // The panels are items baked into the chunk mesh, so they cannot be turned to follow the sun. The
 // glare can be drawn over them, which is the part you would actually notice from a car.
 if(b.zone==='Solar farm'){
  // How low the sun is: full an hour or so either side of sunrise and sunset, nothing at midday, and
  // nothing at all after dark, when there is no sun to catch.
  const low=Math.max(0,1-Math.min(Math.abs((g.hour||13)-18.4),Math.abs((g.hour||13)-6.4))/2.1)*(1-(g.night||0))
  if(low>.25)for(const o of b.items){
   if(o.type!=='solar'||o.gone)continue
   const z=G(g.seed,o.x,o.y)
   // a sheet of light lying on the panel face, at the panel's own angle, brightening as the sun drops
   s.box(o.x,o.y+o.l*.18,z+o.h*.92,o.w*.94,o.l*.66,.06,low>.72?0xfff6d8:0xe8dca8)
  }
 }
 // Sailboats on the bay. 64 chunks of Bluewater Bay, a fifth of it open water, and nothing whatever on
 // it - boats exist in this world as a thing you can drive and as a collectible parked at the marina,
 // but the water itself was empty. A bay with no sail on it is a blue field.
 //
 // Every boat asks the world whether it is actually on water before it draws, because the bay is a
 // coastline: the same chunk holds promenade, sand and sea, and a yacht sitting on the car park would
 // be the one thing worse than an empty bay.
 // BIRDS OFF THE TREES. Nothing in this world reacts to YOU except the traffic and the people on the
 // pavement - you can drive through a forest at a hundred and it takes no notice. Trees are in 25
 // zones, so this one thing is worth more than any single zone's worth of life.
 //
 // Stateless, which is what makes it work at all: a drawn feature is a pure function of the time and
 // the chunk, with nowhere to remember that a bird was startled. So alarm is read straight off the
 // DISTANCE - the closer you are, the higher they are - and driving at a stand of trees sends them up
 // ahead of you. Drive away and they settle again, which is also what birds do.
 {
  const me=g.p
  let ti=-1
  if(me&&!s.sky?.reduce&&b.items)for(let k=0;k<b.items.length;k++){
   const o=b.items[k]
   if(!TREEISH.test(o.type||'')||o.gone)continue
   ti++
   if((ti+n)%3)continue                                  // one tree in three, or the sky is all birds
   const d=Math.hypot(o.x-me.x,o.y-me.y)
   if(d>44)continue                                      // nothing drawn until you are near enough to see
   const alarm=Math.max(0,Math.min(1,(32-d)/26))
   // THE GROUND UNDER THE TREE, not sea level. An item's z and h are heights above the ground under its
   // OWN MIDDLE (world.js base(), third.js draws from it) and s.box() wants a world height, so a flock
   // written as z+h*.82 is drawn at the tree's height ABOVE NOTHING: in the Pine forest, where the ground
   // is 38 m up, the birds were 38 m underground and the whole feature drew nothing a player could see.
   // world.base(o) is the single answer for which ground an item's own height is measured from, and it
   // caches one terrain sample per item, so a stand of trees costs a handful of lookups once.
   const top=g.world.base(o)+(o.h||6)*.82
   const away=Math.atan2(o.x-me.x,o.y-me.y)
   for(let i=0;i<3;i++){
    const ph=((k*7+i*13)%10)/10
    const lift=alarm*(5.2+ph*3.4)
    // they break away from you, and fan out as they climb
    const out=alarm*(2.4+ph*3.8)
    const sw=(ph-.5)*2.4*(1+alarm*2.2)
    const x=o.x+Math.sin(away)*out+Math.cos(away)*sw
    const y=o.y+Math.cos(away)*out-Math.sin(away)*sw
    const z=top+lift+(alarm?Math.sin(t*9+ph*6)*.3:0)
    s.box(x,y,z,.26,.34,.18,0x3b3a42,0)                  // the body
    // wings: only once they are up, beating fast, one up while the other is down
    if(alarm>.06){
     const beat=Math.sin(t*17+ph*7)*.26
     s.box(x,y+.34,z+beat,.5,.2,.07,0x4a4852,0)
     s.box(x,y-.34,z-beat,.5,.2,.07,0x4a4852,0)
    }
   }
  }
 }
 // DOLPHINS. The Sound is the biggest zone in the world - 357 chunks in a sweep of it - and the one
 // with nothing of its own at all. You drive the coast road beside it for minutes at a time looking at
 // flat blue. A pod arcing out of the water is the reason to look left.
 //
 // The body curve is free: each segment reads the leap at its OWN point along it, so the nose is
 // already rising while the tail is still down, and on the way back in the nose is under while the
 // tail is still up. Drawing three flat boxes at one height would have given a plank skipping along.
 if(b.zone==='The Sound'||b.zone==='Open ocean'){
  const pods=b.zone==='The Sound'?2:1
  for(let p=0;p<pods;p++){
   const sd=n+p*23
   // the pod's course: a steady run across the chunk, each pod on its own line and its own heading
   const head=(sd%2)?1:-1
   const cross=b.y+6+((sd*17)%34)
   const run=mod(t*3.4+sd*11,96)
   for(let k=0;k<3;k++){
    // line astern, each one a beat behind the one in front - which is what makes it read as a pod
    const along=b.x+(head>0?run:96-run)-head*k*3.6
    const v=cross+((sd*7+k*3)%5)-2
    if(g.world.surface(along,v)!=='water')continue
    const h=G(g.seed,along,v)
    // the leap: up and over for about a third of the cycle, under the rest of it
    const cyc=mod(t*.78+sd*.21+k*.11,1)
    const arc=u=>{const m=mod(u,1);return m<.34?Math.sin(m/.34*Math.PI)*1.25:-.5}
    const lift=arc(cyc)
    if(lift<=0)continue                                  // under: nothing to draw but the wake
    // three segments, each reading the leap a little further along, so the body curves
    for(let sgt=-1;sgt<=1;sgt++){
     const z=h+arc(cyc+sgt*.035)
     if(z<=h-.05)continue
     const w=sgt?.42:.56, l=sgt?.95:1.25
     s.box(along-head*sgt*1.05,v,z+.1,w,l,.42,sgt<0?0x5a6d80:0x44566a,0)
    }
    // the dorsal fin, on the middle of the back
    s.box(along,v,h+lift+.42,.12,.5,.42,0x3a4a5c,0)
    // and the tail, flicking up behind
    s.box(along-head*1.9,v,h+arc(cyc+.07)+.18,.9,.2,.1,0x3a4a5c,0)
    // the splash at both ends of the leap - without it a dolphin blinks into existence and out again
    const edge=cyc<.045||(cyc>.295&&cyc<.34)
    if(edge)for(let w=0;w<3;w++){
     const o=(w-1)*.5
     s.box(along-head*(cyc<.1?1.6:-1.6)+o*.3,v+o,h+.08,.5,.5,.14,0xe8f6ff,0)
    }
   }
  }
 }
 if(b.zone==='Bluewater Bay'){
  for(let i=0;i<2;i++){
   const seed=n+i*17
   // a long slow reach across the bay and back, so one is usually somewhere in the middle of it
   const leg=mod(t*1.6+seed*7,120),out=leg<60,run=out?leg:120-leg
   const a=b.x+4+run*.68+((seed*13)%9),v=b.y+7+((seed*11)%31)
   if(g.world.surface(a,v)!=='water')continue
   const head=out?1.15:-1.15
   const h=G(g.seed,a,v)
   s.box(a,v,h+.16,1.15,3.4,.44,0x2e3b4a,head)          // the hull, low in the water
   s.box(a,v-.3,h+.52,.8,1.5,.26,0xe8eef4,head)         // the coachroof
   s.box(a,v+.25,h+.6,.12,.12,3.1,0xd8d2c4,head)        // the mast
   // the sail: two boxes, the big main and the small jib ahead of it, both heeled the way she is going
   s.box(a+head*.34,v+.1,h+1.1,.14,1.9,2.1,0xf6f8fb,head)
   s.box(a+head*.26,v+1.25,h+.95,.1,1.0,1.5,0xeef2f7,head)
  }
 }
 // Horses at the rails. 105 chunks of Western town with 210 hitching rails in them and nothing ever
 // tied to one - a rail with no horse at it is a fence with delusions. They stand AT the rail they are
 // tied to rather than anywhere in the chunk, because that is the whole point of the object.
 if(b.zone==='Western town'){
  let k=0
  for(const o of b.items){
   if(o.type!=='hitch'||o.gone)continue
   const seed=n+(k++)*31
   if(seed%3===0)continue                       // not every rail has one, or it is a cavalry depot
   // alongside the rail, a little off it, nose in - the rail runs in y, so they stand off it in x
   const side=(seed>>>3)%2?1:-1
   const a=o.x+side*1.25,v=o.y+((seed>>>5)%3-1)*1.1
   const h=G(g.seed,a,v)
   const coat=[0x6b4a33,0x3b3028,0x8a6a44,0x4a3b30][(seed>>>7)%4]
   const dip=Math.sin(t*.7+seed)*.5+.5                       // head down at the rail, then up
   const swish=Math.sin(t*2.3+seed*.7)*.13
   s.box(a,v,h+.84,.52,1.5,.72,coat)                         // the barrel of it
   s.box(a-side*.1,v+.62,h+1.12,.42,.5,.58,coat)             // the shoulders, higher than the back
   const hz=h+1.42-dip*.72
   s.box(a-side*.12,v+.92,hz,.3,.34,.46,coat)                // the neck, reaching for the rail
   s.box(a-side*.14,v+1.12,hz-.1,.26,.46,.28,coat)           // the head
   s.box(a-side*.14,v+1.3,hz-.06,.2,.14,.16,0x241c16)        // the muzzle
   s.box(a,v-.78,h+1.06,.12,.12,.5,0x241c16,swish)           // the tail, swishing
   for(const d of [-1,1])for(const q of [-1,1])
    s.box(a+d*.19,v+q*.55,h+.3,.14,.16,.56,0x3a2e24)         // four legs
  }
 }
 // Tumbleweed. There are already 248 of them in the desert - and every one is a STATIC ITEM sitting
 // perfectly still in the sand, which is the single thing a tumbleweed does not do. The name is a verb.
 //
 // These blow ACROSS the road rather than beside it, which is the opposite of every animal here: the
 // cattle and the sheep are kept off the carriageway because a grazing animal standing there would be
 // hit, and a tumbleweed crossing in front of you is the entire point of one. They bounce, because a
 // ball of dead twigs does not roll smoothly, and they spin as they go.
 if(DESERTS.includes(b.zone)){
  const blow=(seed)=>mod(t*6.4+seed*13,96)-24
  for(let i=0;i<3;i++){
   const u=blow(n+i*7),v=y+6+((n*11+i*29)%36)
   if(u<-12||u>60)continue
   const a=b.x+u,h=G(g.seed,a,v)
   // the bounce: a ball of twigs skips rather than rolls, and it is off the ground about half the time
   const hop=Math.abs(Math.sin(t*3.6+i*2.1)),z=h+.42+hop*.78
   const spin=t*5.2+i
   s.box(a,v,z,.86,.86,.78,0xb08a52,spin)
   s.box(a+.1,v+.08,z+.16,.62,.62,.6,0xc9a466,-spin*.8)
   s.box(a-.12,v-.08,z+.24,.44,.44,.5,0x9c7642,spin*1.3)
  }
 }
 // The training ground: 168 chunks, 840 sandbags, 504 targets, and nobody to use any of it. A range
 // with no one on it is a field of posts. A squad doubling round the perimeter in file says what the
 // place is before you have read a single sign - and a file is the shape, the same way the flock is a
 // huddle and the reindeer are a line, so they run nose to tail rather than abreast.
 //
 // Off the carriageway, 12 to 15 m out: the lesson the cattle taught, which was that the road's centre
 // is where the deer start because the deer are crossing it, and anything standing there gets hit.
 if(b.zone==='Training ground'){
  // .95 * the 3 m phase step is 2.85 m/s, which is doubling pace. It was 2.3 * 3 = 6.9 m/s - a flat
  // sprint at 25 km/h - and the whole file crossed a chunk in two seconds, which is why I could not get
  // them in frame: by the time a screenshot landed they were two chunks away.
  const side=(n%2)?1:-1,lap=mod(t*.95+n%41,41)
  // Drawn with boxes, not s.person. s.person is a method of the STREET renderer: it runs footPath() to
  // detour a figure onto a pavement and react() to make it flinch from traffic. It is a pedestrian
  // helper, and a range has no pavement - built it that way first and could not see one of them.
  for(let i=0;i<6;i++){
   const phase=lap-i*1.15
   if(phase<0||phase>15)continue
   const a=x+side*(12+(i%2)*1.4),v=y+1+phase*3
   const h=G(g.seed,a,v),stride=Math.sin(t*5.4+i*1.1)
   // SOLDIER, AT THE PLAYER'S SCALE. Robert: "these tiny men in green, they are super tiny as well."
   // The first version topped out at 1.43 m - and worse, its lowest box started .16 m up, so the whole
   // figure hovered with no feet on the ground and read as 1.27 m of man. The player is 1.7 m
   // (walker.js collides a body from w.z to w.z+1.7) and the street's pedestrian is 1.84 m to the
   // crown, so a soldier belongs between them. Every box below is quoted as its height above the
   // ground it stands on, and the numbers are chosen to stack without a gap:
   //   boots  0    -> .13   legs .11 -> .75   torso .73 -> 1.39   head 1.39 -> 1.70  helmet -> SOLDIER_H
   // Nothing here is a scale factor on the old numbers: the figure was rebuilt against the player,
   // which is the only yardstick that means anything (tools/scale.mjs holds it to that).
   for(const d of [-1,1]){
    s.box(a+d*.13,v+d*stride*.26,h,.15,.26,.13,0x2a2f1e)        // boots
    s.box(a+d*.13,v+d*stride*.26,h+.11,.13,.16,.64,0x3f4a2c)    // legs
   }
   s.box(a,v,h+.73,SOLDIER_W,.32,.66,0x5d6b3c)                  // torso
   for(const d of [-1,1])s.box(a+d*.26,v-.05,h+.92,.12,.12,.42,0x5d6b3c) // arms
   s.box(a,v,h+1.39,.3,.29,.31,0xc9a07a)                        // head
   s.box(a,v,h+1.63,.36,.36,.14,0x4a5530)                       // helmet
  }
 }
 // The army base: 249 chunks, 324 parked tanks, 306 barracks and 249 watchtowers, and not one thing in
 // it that moved. A watchtower with nobody in it is scenery; a watchtower with a light going round is
 // the only reason the tower is there. Each one sweeps on its own phase off its position, so a base with
 // three of them does not look like three hands on one clock.
 //
 // Night only, and not because of the cost: a searchlight in daylight is an unlit lamp on a pole, and
 // drawing one anyway is how you end up with a beam you cannot see lying across a sunlit parade ground.
 if(b.zone==='Army base'&&(g.night||0)>.35){
  for(const o of b.items){
   if(o.type!=='watchtower'||o.gone)continue
   const z=G(g.seed,o.x,o.y)+6.4
   const a=t*.34+(o.x*.013+o.y*.017)
   // the lamp on the platform, which turns with the beam so the tower reads as manned
   s.box(o.x+Math.sin(a)*1.1,o.y+Math.cos(a)*1.1,z,.5,.5,.42,0xf8f0c4)
   // Each box is TURNED to lie along the beam - s.box takes a rotation as its eighth argument - and is
   // longer than the 3.6 m step between them, so they overlap into one shaft. Two earlier versions got
   // this wrong in ways only visible from a car: thin plates stepping down read as a pool of light on
   // the dirt, and tall axis-aligned boxes read as a horizontal bar, because the beam runs diagonally
   // and an un-turned box does not - you see the staircase rather than the light.
   for(let k=1;k<=9;k++){
    const r=1.8+k*3.6,wide=.45+k*.19
    s.box(o.x+Math.sin(a)*r,o.y+Math.cos(a)*r,z-k*.62,wide,4.6,wide*.8,0xf4e7a0,a)
   }
  }
 }
 if(festival(b,n,t)){
  const {x:a,y:v}=b.court,h=G(g.seed,a,v)
  for(const d of [-1,1])s.box(a+d*5,v,h+2,.14,.14,4,0x593e30)
  for(let i=-5;i<=5;i++){
   const top=h+3.38+i*i*.024
   s.box(a+i,v,top,1.02,.07,.08,0x433747)
   s.box(a+i,v,top-.31,.38,.38,.55,[0xf95b47,0xffd250,0x4edbcf][(i+6)%3])
  }
  for(let i=0;i<5;i++)s.person(g,a-3+i*1.5,v+2+Math.sin(t+i)*.55,t*.25+i,n+i,.65)
 }
 if(g.players.length===1&&treasure(g,b,n)){
  const h=G(g.seed,x,y+3)+1.24+.2*Math.sin(t*3)
  s.box(x,y+3,h,1.65,1.12,1,0xffaf17,t)
  s.box(x,y+3,h,.36,1.2,1.09,0xfff3a1,t)
  s.box(x,y+3,h+1.2,.45,.45,.45,0xffda35,t)
 }
}
