// Land herds - the first fauna group out of city/happenings.js (see city/fauna.js for the shape).
//
// Six of them, and they are six because `rural` means "not city" and nothing used to ask what SORT
// of rural: every open chunk in the world got the same brown deer. The polder is dairy country and
// is what the whole landscape is drained and diked for; the snow is 411 chunks and 94 of its herds
// were orchard deer; the medieval meadows had a dry stone wall and nothing behind it. Each predicate
// below names the zones it is about and says which near misses it leaves out and why - that is the
// part worth copying into a new fauna file, not the box lists.
//
// Every one of them goes through knocked(), which is what makes a car hitting an animal mean
// anything. An animal drawn with plain() alone is scenery you pass through.
import {VOLCS,DESERTS,CANDIES,SNOWS,MEDS,BAMBOOS} from './world.js'

const mod=(v,n)=>(v%n+n)%n
const barren=z=>VOLCS.includes(z)||DESERTS.includes(z)||CANDIES.includes(z)
const SANDY=z=>DESERTS.includes(z)&&z!=='Western town'
const caravan=(b,n)=>SANDY(b.zone)&&!b.mil&&!b.hw&&!b.hw2&&!b.over&&!b.lake&&!b.trail&&n%5===2
const SWEET=z=>CANDIES.includes(z)&&z!=='Chocolate river'
const sweets=(b,n)=>SWEET(b.zone)&&!b.mil&&!b.hw&&!b.hw2&&!b.over&&!b.lake&&!b.trail&&n%4===2
const GUMMY=[0xd94452,0x4fae56,0xe9b63a,0x8c5ec4,0xe2763c]
// The polder is dairy country. Same chunks the deer would have used (n%4===1), so the polder's herd
// is cattle INSTEAD of deer rather than as well as. The canal is water, the tulip fields already
// have beds in them, and Canal town is a town - some of whose chunks come back `rural`, which is how
// the first version put a dairy herd between the canal houses and the beach.
const PASTURE=z=>z==='Polder farm'||z==='Windmills'
const cattle=(b,n)=>b.rural&&PASTURE(b.zone)&&!b.mil&&!b.hw&&!b.hw2&&!b.bw&&!b.over&&!b.lake&&!b.trail&&n%4===1
// Reindeer read from their antlers alone, which is all that matters at the speed you pass them, and
// they plod rather than run: a deer bolts from a car, a reindeer does not care about one. Frozen
// river is left out - that zone has the ice huts and the fishing holes.
const SNOWY=z=>SNOWS.includes(z)&&z!=='Frozen river'
const reindeer=(b,n)=>b.rural&&SNOWY(b.zone)&&!b.valley&&!b.mil&&!b.hw&&!b.hw2&&!b.bw&&!b.over&&!b.lake&&!b.trail&&n%4===1
// Sheep are a flock, not a herd - they stand practically touching, which is the single thing that
// tells them from anything else here at a distance. River is left out, that zone has the staithes.
const MEADOW=z=>MEDS.includes(z)&&z!=='River'
const flock=(b,n)=>b.rural&&MEADOW(b.zone)&&!b.valley&&!b.mil&&!b.hw&&!b.hw2&&!b.bw&&!b.over&&!b.lake&&!b.trail&&n%4===1
// THE DEER ARE THE FALLBACK, AND A FALLBACK CLAIMS EVERYTHING NOBODY ELSE NAMED.
//
// `herd` is every rural chunk that is not explicitly somebody else's, which is why the exclusion
// list keeps growing: PASTURE got cattle, SNOWY got reindeer, MEADOW got sheep. The bamboo forest
// arrived as a new biome and nothing had told the deer about it - so when the giant panda asked for
// the quarter of the Bamboo grove on n%4===1, the deer had already taken those chunks, because the
// herds file is first in the chain. The panda drew in none of the 2,809 chunks swept and
// tools/faunasplit.mjs said so by name.
//
// It is also just wrong on its own terms. There are no deer in a bamboo grove.
const BAMBOO=z=>BAMBOOS.includes(z)
const herd=(b,n)=>b.rural&&!barren(b.zone)&&!SNOWY(b.zone)&&!MEADOW(b.zone)&&!BAMBOO(b.zone)&&!b.valley&&!b.mil&&!b.hw&&!b.hw2&&!b.bw&&!b.over&&!b.lake&&!b.trail&&n%4===1&&!PASTURE(b.zone)
// ----------------------------------------------------------------------------------------------
// A TRAVELLING GROUP NEVER LEAVES, AND THAT IS NOT A STYLE CHOICE.
//
// Four of the six claims here walked a line across the chunk and then STOPPED BEING DRAWN. Each
// member was `const phase=clock(g,n)-i*LAG; if(phase<0||phase>W)continue`, so a member out of its
// window drew nothing, and when every member was out the claim drew NOTHING AT ALL. Measured over
// seed 413, 4,000 clock samples of one chunk apiece: the deer's wood was EMPTY 72% OF THE TIME, the
// camels' sand 67%, the sweets 66% and the reindeer 56%. That is the boar's fault
// (city/fauna-woods.js: "three times out of four its wood was empty and nothing in the repository
// could tell you") and it is worse here, because these are the oldest animals in the game.
//
// THREE THINGS GO WRONG WITH IT AND ONLY THE FIRST IS OBVIOUS.
//
//  1. THE ANIMAL IS NOT THERE. A deer that crosses in eight seconds and is gone for twenty-seven is
//     a wood with nothing in it, nearly always.
//  2. IT CANNOT BE RUN OVER WHILE IT IS AWAY, AND IT COMES BACK UNTOUCHED. knocked() is only ever
//     asked about a member that is being DRAWN, so a member outside its window is never passed to it
//     and its key is never recorded. A car through the clearing flattens the two deer that happen to
//     be on stage and the third walks back on standing up, out of a file that has been knocked over
//     around it. city/fauna-arctic.js's lemmings were doing exactly this - two of thirteen, every
//     time - and nothing in tools/ looks for it. A knock-down lasts DOWN+UP = 4.1 s
//     (city/reactions.js); a member hit in the last second of its window VANISHES MID-TOPPLE, which
//     is the one thing city/fauna.js says this game must never do.
//  3. THE CHUNK CHANGES SPECIES. city/fauna.js stops at the first painter that returns a NAME, so a
//     claim that draws nothing and returns false hands the chunk to whoever is next in the chain.
//     Measured over the 1,807 chunks of seed 413 (+-26) that hold an animal, 55 of them change their
//     animal over the clock - a wood that is badgers for twenty-five seconds and WILD BOAR for nine,
//     a bank that is a beaver and then a grebe. A phase gate is what does it.
//
// SO EVERY MEMBER OF EVERY GROUP IN THIS FILE IS DRAWN AT EVERY MOMENT, keyed at its own drawn
// position, and what the clock changes is WHERE IT IS AND WHICH WAY IT IS POINTING - never whether
// it is emitted. Same count, same order, every state, which is the rule city/fauna-arctic.js's
// header sets out and the one to copy.
//
// HOW: THERE AND BACK. The line walks its run, stands at the end of it, walks back and stands again,
// on a cycle with no gap in it - so there is no moment with nothing on the chunk and no moment where
// a member teleports from one end of its run to the other. A file of animals that reaches the end of
// its stretch and turns is what a herd actually does; a file that blinks out is not.
//
//   p   how far along the run, 0..W, continuous across every join
//   f   which way it is facing, +1 up the chunk and -1 back down it. EVERY offset along the body
//       reads f, so the animal turns round instead of walking backwards. (The boxes are axis
//       aligned - happenings.js drops s.box's yaw before a painter ever sees it - so turning an
//       animal round IS negating its own long axis, and it costs no box and no reordering.)
//   go  1 while it is walking, 0 while it stands at the end of a leg. Every bob, sway and bounce
//       below is multiplied by it: a gait frozen mid-stride leaves the animal HANGING a few
//       centimetres off the ground, which is the one thing tools/hangs.mjs is for.
//
// W is the run, D the stand at each end, and the whole cycle is 2*(W+D) at the speed given - so the
// round is longer than it was and the animal is on the chunk for all of it.
//
// ONE LEG FOR THE WHOLE GROUP, AND THE STAGGER IS A DISTANCE AND NOT A PHASE. This is the correction
// that tools/wildlife.mjs caught, and it caught it by name: "the reindeer are abreast (2.3 m along,
// 1.5 across), not in a file". Written as `leg(..., i, LAG)` - each member's own clock, LAG behind
// the one in front - the members CLAMP ONTO EACH OTHER at the end of a leg, because every member that
// has reached the end of the run sits at p=W until its turn to come back. A file of four with a
// three-unit stand is three animals in the same place, which is not a file of reindeer, it is a
// scrum. Subtracting the lag from the POSITION instead keeps the spacing exactly constant in every
// frame of the cycle, the stand included, and the file simply stands still in formation.
//
// The one thing that follows from it and is worth knowing: when the file turns, the animal at the
// BACK becomes the one in front. That is what a line of animals that turns round actually does -
// the alternative is four of them walking through each other - and it is why the lag is taken off
// the position and never off the facing.
const leg=(g,sp,n,W,D)=>{
 const M=2*(W+D), u=mod(g.t*sp+n%M,M)
 if(u<W)return {p:u,f:1,go:1}
 if(u<W+D)return {p:W,f:1,go:0}
 if(u<2*W+D)return {p:2*W+D-u,f:-1,go:1}
 return {p:0,f:-1,go:0}
}

// CLAIMS: sweets caravan flock reindeer cattle herd
//
// A PAINTER RETURNS THE NAME OF WHAT IT DREW, not true. tools/faunasplit.mjs calls the chain itself,
// chunk by chunk, and counts how many chunks each claim actually drew in - so a claim that has been
// wired up and draws nothing fails there. A boolean cannot carry that, and a check that counts
// "chunks where something moved" passes happily on a dead painter, because flags, level crossings
// and sailboats move too. That is exactly how the first version of this check was fooled.
export function herdsFauna({s,g,b,n,G,t,x,y,plain,knocked}){
 if(sweets(b,n)){
  // Five of them, bouncing across in a loose line. The hop is abs(sin) so they land and spring rather
  // than float, and each is a fifth of a beat behind the one in front, which makes a wave down the line.
  // 7 units of bouncing, 2 of standing at each end, at .9 - a 20 s round with a bear on the chunk
  // for every second of it (it was 32 s with the line in sight for 8).
  const {p,f,go}=leg(g,.9,n,7,2)
  for(let i=0;i<5;i++){
   const phase=p-i*.55
   const a=x-5+i*2.3,v=y-10+phase*3.1
   // THROUGH knocked(), like everything else here. These were the one group in the game that was not:
   // every box of a gummy bear was an s.box, so a car drove through five of them and nothing
   // happened at all - not even half of one going down. tools/knockdown.mjs could not see it either,
   // because GROUND_ANIMALS never listed them and that check only looks at the species on the list.
   const put=knocked(s,g,b.id+'/gummy'+i,a,v,G(g.seed,a,v))||plain
   const down=put!==plain
   // the bounce is a function of the phase ONLY, so the squash below is drawn on exactly the same
   // frames whether or not the bear has been hit; what being hit takes away is the LIFT, so a
   // knocked bear is on the ground instead of in the air.
   // THE BOUNCE IS OFF THE PHASE, AND THE LIFT IS OFF go AS WELL. Standing at the end of a leg the
   // phase is held still, so without go the bear would be frozen in mid-air at whatever height the
   // sine had reached - a gummy bear hanging 70 cm over the grass (tools/hangs.mjs).
   const spring=Math.abs(Math.sin(phase*4.1))*go,lift=down?0:spring*.78
   const h=G(g.seed,a,v)+lift
   const col=GUMMY[(n+i)%GUMMY.length]
   put(a,v,h+.42,.52,.42,.62,col)                         // the body
   put(a,v+f*.04,h+.86,.4,.34,.34,col)                    // the head
   for(const d of [-1,1]){
    put(a+d*.17,v+f*.02,h+1.08,.15,.15,.15,col)           // ears
    put(a+d*.33,v,h+.5,.14,.16,.3,col)                    // arms
    put(a+d*.14,v-f*.02,h+.1,.16,.18,.22,col)             // legs
   }
   // THE SQUASH, which is what makes it read as rubber rather than as a hopping toy: the bear's own
   // bottom, WIDE AND FLAT when it lands and drawn in every frame.
   //
   // It was `if(spring<.18)put(...)`, and the comment beside it said it was always drawn. It was
   // not: the claim came out at 8 boxes a bear in the air and 9 on the ground, so a painter that
   // tools/faunanan.mjs compares with itself by index had nine against eight and every box after it
   // shifted. The flatten is a DIMENSION now, not a decision - squat and 60 cm across at the bottom
   // of the bounce, narrow and tall at the top - which is the same thing to look at and one box
   // either way.
   put(a,v,h+.08+spring*.06,.6-spring*.14,.5-spring*.12,.14+spring*.1,col)
  }
 }else if(caravan(b,n)){
  // A string of four, nose to tail, plodding across the sand: long legs, a neck that rises and a head on
  // the end of it, and the hump that makes the whole thing read as a camel at fifty metres and not a
  // horse. They walk slower than the deer run - .62 against 1 - because nothing hurries out here.
  // THE TRAIN TURNS AT THE END OF ITS STRETCH rather than walking off the world: 9 units of plodding
  // and 3 of standing at each end, at .62, so the round is 39 s and the string is on the sand for
  // all of it instead of 9 s in 27. A halted camel train standing in the heat is as much a desert as
  // a moving one, and it is what the string does between the two legs of its walk.
  const {p,f,go}=leg(g,.62,n,9,3)
  for(let i=0;i<4;i++){
   const phase=p-i*1.15
   const a=x-6+i*.6,v=y-12+phase*2.9
   const put=knocked(s,g,b.id+'/camel'+i,a,v,G(g.seed,a,v))||plain
   const down=put!==plain, sway=down?0:Math.sin(phase*9)*go
   const h=G(g.seed,a,v)+.05*sway
   put(a,v,h+1.42,.62,1.68,.74,0xd9b27a)                      // the body, high off the ground
   put(a,v-f*.12,h+1.95,.5,.78,.46,0xc89f68)                  // the hump
   put(a,v+f*.78,h+1.78,.34,.44,.72,0xd9b27a)                 // the neck, rising
   put(a,v+f*1.02,h+2.22,.3,.52,.3,0xe3c088)                  // the head
   for(const d of [-1,1])for(const k of [-1,1])
    put(a+d*.22,v+f*(k*.58+d*k*.14*sway),h+.66,.14,.17,1.32,0xbf9a63)   // the legs
  }
 }else if(flock(b,n)){
  // Six of them in a huddle about four metres across - a flock is a clump, where the cattle are spread
  // and the reindeer are a line, and that shape is what you read before you read the animal. Cream, with
  // a dark face and dark legs, which is the whole of a sheep at this size. Heads down: they are eating.
  const side=(n%2)?1:-1
  for(let i=0;i<6;i++){
   // SIX SHEEP IN SIX PLACES. This was `(i*7)%4` across and `(i*5)%4` with `(i*3)%2` along, and both
   // of those repeat before i reaches six: sheep 4 came out on exactly the same x, y and z as sheep 0
   // and sheep 5 on sheep 1, so every flock in castle country was four sheep with two of them drawn
   // twice on top of each other. i%3 gives three columns that do not repeat against the four rows
   // along, so the six pairs are distinct; the clump is the same 3.2 m by 5.3 m it was, which is what
   // tells a flock from the cattle and the reindeer before you can see the animal.
   const a=x+side*(10+(i%3)*1.6),v=y+9+((i*5)%4)*1.5+((i*3)%2)*.8
   const h=G(g.seed,a,v),up=i===2,bob=Math.sin(t*1.1+i*2.3)*.03
   const put=knocked(s,g,b.id+'/ewe'+i,a,v,h)||plain
   const down=put!==plain
   put(a,v,h+.42,.52,.86,.46,0xeae4d6)                  // the fleece, which is most of a sheep
   put(a,v+.3,h+.5,.44,.3,.38,0xe4ddcd)                 // the shoulders
   // knocked over, its head comes down with it rather than staying up grazing - the same as the
   // cattle below, and for the same reason
   const hz=(up&&!down)?h+.66:h+.2
   // EVERY ONE OF THESE GOES THROUGH put(), NOT s.box. They did not, and the sheep was the only
   // animal in the game that half fell over: the fleece and the shoulders went down and the face,
   // the ears and all four legs stayed standing in the grass underneath it. tools/faunanan.mjs is
   // the check that finds this - it had never been asked, because every other check either reads the
   // source to see that knocked() is CALLED (tools/knockdown.mjs) or paints the world with no car
   // in it at all (tools/faunasplit.mjs), and on both of those a half-toppled sheep is perfect.
   put(a,v+.56,hz+bob,.26,.3,.26,0x47423c)                // the dark face, down in the grass or up
   put(a,v+.68,hz+bob+.17,.3,.16,.1,0x3b3732)             // and its ears
   for(const d of [-1,1])for(const k of [-1,1])
    put(a+d*.17,v+k*.29,h+.1,.1,.11,.34,0x4a443d)         // four dark legs
  }
 }else if(reindeer(b,n)){
  // Four in a line, nose to tail, the way they actually move - the file is half the silhouette. Slower
  // than the deer (.47 against 1). The antlers are two branched sweeps over the head and are most of what
  // you see of one: without them this is a pale deer and the snow is back to having nothing of its own.
  // Same there-and-back as the camels: 9 units of plodding, 3 standing, at .47 - a 51 s round with
  // the file in the snow for every second of it, against 9 s in 43. Reindeer paw the snow for lichen
  // at a halt, which is why the stand at each end is the longest in this file.
  const {p,f,go}=leg(g,.47,n,9,3)
  for(let i=0;i<4;i++){
   const phase=p-i*1.3
   const a=x-1.6+i*.5,v=y-12+phase*2.6
   const put=knocked(s,g,b.id+'/reindeer'+i,a,v,G(g.seed,a,v))||plain
   const down=put!==plain, sway=down?0:Math.sin(phase*7)*go
   const h=G(g.seed,a,v)+.04*sway
   put(a,v,h+.78,.58,1.38,.62,0x8d7f6e)
   put(a,v+f*.62,h+1.16,.44,.5,.5,0x9b8d7a)
   put(a,v+f*.84,h+1.3,.34,.52,.34,0xa89a85)
   put(a,v+f*.72,h+1.04,.4,.34,.3,0xd6cdbb)
   for(const d of [-1,1]){
    put(a+d*.18,v+f*.82,h+1.72,.1,.1,.46,0x6b5a46)
    put(a+d*.3,v+f*.72,h+2.04,.1,.46,.1,0x6b5a46)
    put(a+d*.42,v+f*.56,h+2.2,.09,.09,.3,0x6b5a46)
   }
   for(const d of [-1,1])for(const k of [-1,1])
    put(a+d*.2,v+f*(k*.48+d*k*.1*sway),h+.3,.13,.16,.66,0x6f6252)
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
  // THE DEER WERE THE WORST OF THE FOUR: 8 units of bolting out of a 37-unit round, so the clearing
  // was empty 72% of the time and this is the FALLBACK claim - most of the rural world. 8 units of
  // running, 2.5 of standing with the head up at each end, at 1: a 21 s round, always in the wood.
  //
  // The bound and the sway are both `Math.sin(phase*13)` and the bound is a LIFT, so it must read go:
  // held at a standstill it left the deer up to 8 cm clear of the ground, which is a four-legged
  // animal hovering and is exactly what tools/hangs.mjs counts.
  const {p,f,go}=leg(g,1,n,8,2.5)
  for(let i=0;i<3;i++){
   const phase=p-i*.8
   const a=x+i*1.45,v=y-11+phase*2.75,h=G(g.seed,a,v)+.08*Math.sin(phase*13)*go
   const put=knocked(s,g,b.id+'/deer'+i,a,v,h)||plain
   const down=put!==plain
   const sway=down?0:.12*Math.sin(phase*13)*go
   put(a,v,h+.83,.55,1.31,.6,0xb67643)
   put(a,v+f*.64,h+1.29,.42,.58,.54,0xd39a61)
   for(const d of [-1,1]){
    put(a+d*.16,v+f*.59,h+1.64,.11,.14,.24,0x794829)
    for(const k of [-1,1])put(a+d*.19,v+f*(k*.46+d*k*sway),h+.34,.13,.16,.69,0x603e31)
   }
  }
 }else return false
 return sweets(b,n)?'sweets':caravan(b,n)?'caravan':flock(b,n)?'flock'
  :reindeer(b,n)?'reindeer':cattle(b,n)?'cattle':'herd'
}
