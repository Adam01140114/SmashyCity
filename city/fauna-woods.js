// Woodland - the fox and the wild boar (see city/fauna.js for the shape of a fauna file).
//
// The forests had deer and nothing else: `herd` in fauna-herds.js takes every rural chunk that is
// not snow, not candy, not desert, not a medieval meadow and not polder, which is most of the wooded
// world, and paints the same three brown deer into all of it. So a pine forest, an oak wood and a
// redwood valley are, as far as anything alive is concerned, the same place. These two are the other
// two things in a European wood, and they are these two because they read COMPLETELY differently
// from the deer and from each other at the speed you pass them:
//
//   the fox   ONE small russet animal, alone, low and quick, and nine tenths of what you see of it
//             is the tail. It trots, freezes to listen with its ears up, and trots on - a deer bolts
//             in a straight line and never stops, so the stop is what tells them apart at 40 m/s.
//   the boar  a dark bristly wedge with the high shoulder and the low head, and FOUR STRIPED
//             PIGLETS strung out behind it. Nothing else in this world is a parent with young, and
//             the stripes are what make them piglets rather than small pigs.
//
// WHICH ZONES, AND WHICH NEAR MISSES ARE LEFT OUT. This is the part of fauna-herds.js worth copying.
//
// THE FOX: `Oak wood`, `Fields`, `Pine forest`. A fox is an EDGE animal - it lives on the line
// between cover and open ground, and those three are a broadleaf wood, the open ground that adjoins
// it, and the city biome's own conifer wood. 246 chunks in seed 413.
//   * `Village` is left out. Foxes do raid villages, but a Village chunk is market stalls, a well
//     and banners, and SOME of its chunks come back `rural` - which is exactly how the first polder
//     herd ended up standing between the canal houses and the beach (fauna-herds.js). A fox would be
//     drawn in among the furniture with no way to miss it.
//   * `Castle` is left out: a keep and curtain walls is not habitat, it is masonry.
//   * `Orchards` is left out, though a fox is genuinely at home in one. The Orchards are the rural
//     zone the deer already own most of, and a second russet quadruped on the same ground is the
//     least worth adding of anything here.
//   * `Snowy pines` is left out, and it is the one that hurts: russet on snow would be the most
//     readable animal in the game. But the fox that lives there is white, and a white fox is a
//     different animal from this one - it belongs to whoever does the snow, not to this file.
//   * `Lollipop forest` is left out. It is a wood by name only; the `sweets` claim owns that biome,
//     and a realistic fox among the candy canes reads as a bug rather than as a surprise.
//
// THE BOAR: `Oak wood`, `Cathedral Woods`, `Redwood Hollow`, `Amber Falls`, `Lupine Valley`. Closed
// high canopy with a soft floor to root in, and those five are not a guess - the last three are the
// three most heavily wooded zones in the entire game as MEASURED by city/distance.js TREED (Amber
// Falls 19 trees a chunk, Redwood Hollow 17, Lupine Valley 11, against Pine forest's 6), and Oak
// wood is 8 of broadleaf. Acorns are literally what a boar lives on, which is why `Oak wood` is the
// one zone both of these animals take - at different residues of n, so a chunk gets one or the
// other, never both. 141 chunks in seed 413.
//   * NONE OF THESE FOUR SCENIC ZONES HAS EVER HELD AN ANIMAL, and the reason is one character long.
//     Every chunk of every scenic district carries a road overlay, so `b.over` is an object there
//     rather than undefined, and every herd predicate in fauna-herds.js rejects the chunk outright
//     on `!b.over`. That is too blunt: `over` is the chunk's lanes, not a statement that the ground
//     is unusable, and 90% of a Cathedral Woods chunk and 83% of a Redwood Hollow one is clear of
//     them (measured, by sampling overAt on a 4 m lattice over every chunk of both). So this file
//     asks `overAt` where the sounder would actually stand instead - the same test city/curb.js
//     already uses to decide where it can plant - and the boar is the first thing alive in the three
//     most wooded zones in the world. The three valleys are `valley` end to end as well; the ground
//     comes from G(), so a slope is just a slope.
//   * `Fields` is left out. Boar do raid crops, but the whole silhouette here is piglets following
//     an adult through cover - in the open it is one dark lump and four smaller dark lumps.
//   * `Pine forest` is left out and given to the fox alone. A dry plantation with the highway
//     sweeping through it is a fox's country; a sow with young goes where the floor is deep.
//   * `Moss Landing`, `Glasswater Falls`, `Heron Summit` and `Cedar Pass` are wooded (8, 4, 4 and 8)
//     and are left out: they are a harbour, a waterfall, a summit and a pass. Scenery, not habitat.
//   * `Fernwood` is left out. The name says wood and 72 chunks of seed 413 are it, but it is the
//     mountain divide's trail country and TREED does not list it at all, which means nothing has
//     ever counted a tree there. Putting an animal in it on the strength of its name is how you get
//     a sounder of boar standing on a bare alpine saddle.
//
// Both predicates also require `n%4!==1`, which is the herds' own residue. The chain asks
// herdsFauna first, so a chunk the sheep or the deer already own would silently draw nothing here -
// standing the residue off means every chunk either predicate accepts is a chunk that really gets an
// animal, and the counts tools/faunasplit.mjs prints are the counts in the world. The boar is on
// mod 5 and the fox on mod 7 for no better reason than that mod 7 over `Oak wood`'s 39 chunks came
// out at ONE boar chunk in the whole world - a predicate can be right and still, against a
// particular hash over a small zone, land almost nowhere, so these were measured rather than
// assumed.
import {MEDS} from './world.js'
import {overAt} from './roads.js'

const mod=(v,n)=>(v%n+n)%n
// WHERE IN THE CHUNK AN ANIMAL IS ALLOWED TO WALK.
//
// The outer 6.6 m of every chunk, on all four sides, is ROAD - that is World.surface's own rule
// (`e=Math.min(u,v,B-u,B-v)`, and `e<6.6` comes back 'road' in zone after zone). The herds do not
// know this: they run from `y-11` to `y+11` about the chunk's near EDGE, so a third of every run is
// spent on the tarmac of the cross street. A deer gets away with it - it is 1.1 m tall, it reads as
// a deer crossing a road, and crossing roads is what deer do. A fox is 40 cm at the shoulder and
// russet on grey: put one on a road at this scale and it is not a fox on a road, it is nothing at
// all. I looked at the first version in the game and could not find it; it was on the carriageway.
//
// So both of these stay inside the chunk, between VERGE and CHUNK-VERGE, and the runs below are
// written about `b.y+VERGE` rather than about `y`.
const CHUNK=48, VERGE=8
// off everything a placer has to stay off; `over` is handled per position by clear() below, because
// in the scenic woods it is true of every chunk and rejecting it rejects the whole district.
const open=b=>b.rural&&!b.mil&&!b.hw&&!b.hw2&&!b.bw&&!b.lake&&!b.trail&&!b.site&&!b.landmark
const EDGE=z=>z==='Pine forest'||(MEDS.includes(z)&&(z==='Oak wood'||z==='Fields'))
const DEEP=z=>['Cathedral Woods','Redwood Hollow','Amber Falls','Lupine Valley','Oak wood'].includes(z)
const fox=(b,n)=>open(b)&&EDGE(b.zone)&&n%7===3&&n%4!==1
const boar=(b,n)=>open(b)&&DEEP(b.zone)&&n%5===3&&n%4!==1
// is this spot off the chunk's lanes? 3.2 m of pad, the same the kerb planter uses, so an animal is
// clear of the tarmac rather than touching it.
const clear=(b,wx,wy)=>!b.over||!overAt(b.over,wx-b.x,wy-b.y,3.2)
// THE TROT, AND THE FREEZE. The fox's phase advances evenly, but the DISTANCE it has covered is the
// phase minus a sine of it, so d(distance)/d(phase) runs from .08 to 1.92: it trots, slows almost to
// a standstill, and goes again, about three times across a chunk. `still` is the bottom of that -
// it is one expression away from the position rather than a second clock, so the ears come up on
// exactly the stride the feet stop on and never half a beat off it.
const trot=(g,n)=>mod(g.t*.9+n%31,31)
const FOX_RUN=11, FOX_STEP=(CHUNK-2*VERGE)/FOX_RUN
const creep=ph=>ph-Math.sin(ph*1.9)*.484
const still=ph=>Math.cos(ph*1.9)>.72
// The sounder plods: .42 against the deer's 1 and the fox's .9. Nothing hurries a sow with young.
//
// HOW LONG THE CYCLE IS, AND WHY IT IS NOT LONGER. The modulus is the whole period, and only the
// first stretch of it draws anything - so the modulus divided by the speed is how often the animal
// comes back, and the gate divided by the speed is how long it stays. The first version of this file
// had the boar on `mod(g.t*.42+n%61,61)`, which is a period of 145 SECONDS with the sounder in sight
// for 38 of them: drive through its wood at the wrong moment, which is three times out of four, and
// the zone has nothing in it. 29 puts it at 69 s round with most of that in sight, and the fox at 31
// is 34 s round with 12 in sight, which is about the deer's 10-in-37 and is the right shape for a
// fox anyway. Nothing warns you about this: a cycle too long for the chunk to be seen in is a
// painter that passes every check in the repository and is not in the game.
const snuffle=(g,n)=>mod(g.t*.42+n%29,29)
const BOAR_RUN=17, BOAR_STEP=(CHUNK-2*VERGE)/BOAR_RUN
const FOX_RUST=0xc4561d, FOX_BACK=0xa8441a, FOX_PALE=0xe7dccb
const FOX_WHITE=0xf3ece0, FOX_SOCK=0x2a2220
const PIG_DARK=0x3a322b, PIG_MANE=0x4c4238, PIG_SNOUT=0x58483a
const PIG_TUSK=0xe8dfc6, PIG_HOOF=0x231d19, PIGLET=0xb98f5c, PIGLET_STRIPE=0x6b4a2c

// CLAIMS: fox boar
//
// Returns the NAME of what it drew, or false - including false when it accepted the chunk and then
// found every run across it blocked by a lane, because a claim that returns its name having drawn
// nothing is a claim tools/faunasplit.mjs cannot tell from a live one.
export function woodsFauna({s,g,b,n,G,t,x,y,plain,knocked}){
 if(fox(b,n)){
  // ONE fox. Not two, not a pair - a fox is alone, and being the only single animal in a world of
  // herds, flocks, files and pods is half of what makes it read as a fox before you see its colour.
  //
  // It runs down one side of the chunk, and WHICH side is picked from n and then tested along its
  // whole length, so the run is chosen clear of the lanes once and the fox never pops out of
  // existence halfway across a verge. If both sides are crossed, nothing is drawn.
  const ph=trot(g,n)
  if(ph>FOX_RUN)return false
  const lane=k=>b.y+VERGE+creep(k)*FOX_STEP
  const run=side=>{const a=x+side*(7+(n>>3)%5)
   for(const k of [0,FOX_RUN/2,FOX_RUN])if(!clear(b,a,lane(k)))return null
   return a}
  const a=run((n%2)?1:-1)??run((n%2)?-1:1)
  if(a==null)return false
  const v=lane(ph)
  const ground=G(g.seed,a,v)
  const put=knocked(s,g,b.id+'/fox',a,v,ground)||plain
  const down=put!==plain, frozen=still(ph)
  // the bob is the trot itself, and it stops when the fox does - a frozen fox is frozen
  const bob=(down||frozen)?0:Math.sin(ph*7.4)*.045
  const h=ground+bob
  // the tail: held low and straight out behind when trotting, and up when it stops to listen.
  // It is nearly as long as the body and that is not an exaggeration - it is what a fox IS.
  const lift=frozen?.22:.04
  put(a,v-.02,h+.33,.26,.72,.26,FOX_RUST)                     // the body, low and long
  put(a,v-.06,h+.45,.24,.56,.1,FOX_BACK)                      // the darker saddle over it
  put(a,v+.38,h+.4,.22,.22,.24,FOX_RUST)                      // the shoulders
  put(a,v+.3,h+.26,.18,.26,.16,FOX_WHITE)                     // the white throat
  put(a,v+.56,h+.44,.19,.24,.19,FOX_RUST)                     // the head
  put(a,v+.73,h+.4,.12,.18,.12,FOX_PALE)                      // and its pointed muzzle
  // the two ears. SHORT AND WIDE, sitting ON the skull rather than above it: the first version made
  // them 15 cm tall and 8 cm wide and set them clear of the head, and from three metres away the fox
  // had two black posts on it like aerials. An ear reads as a triangle or it reads as nothing.
  for(const d of [-1,1]){
   put(a+d*.07,v+.52,h+.52,.09,.06,.13,FOX_SOCK)              // dark behind
   put(a+d*.07,v+.5,h+.51,.06,.05,.11,FOX_RUST)               // russet in front
  }
  // THE BRUSH, in three tapering lengths so it droops rather than sticking out like a stick. It was
  // a metre long on a 72 cm body - a fox with a fox's tail is striking, a fox with a tail longer
  // than itself is a comet. Reaching .58 m behind the rump is still generous, and generous is right:
  // the brush is the one thing you have to read at 40 m/s.
  put(a,v-.48,h+.3+lift*.3,.26,.26,.26,FOX_RUST)
  put(a,v-.66,h+.26+lift*.7,.23,.22,.23,FOX_BACK)
  put(a,v-.8,h+.22+lift,.19,.16,.19,FOX_RUST)
  put(a,v-.9,h+.2+lift*1.1,.15,.12,.15,FOX_WHITE)             // the white tip
  for(const d of [-1,1])for(const k of [-1,1]){
   const swing=(down||frozen)?0:d*k*.1*Math.sin(ph*7.4)
   put(a+d*.1,v+k*.26+swing,ground+.15,.08,.1,.3,FOX_SOCK)    // four black stockings
  }
 }else if(boar(b,n)){
  // A SOUNDER: one adult and four piglets strung out behind it, which is the only parent-and-young
  // group in the world. The adult is a WEDGE - the shoulder is the tallest part of it and the head
  // is carried BELOW the shoulder line, so the whole animal slopes down towards the front and away
  // towards the rear. That slope is the boar; a pig drawn level is a barrel on legs.
  const base=snuffle(g,n)
  const side=(n%2)?1:-1
  let drew=false
  for(let i=0;i<5;i++){
   const ph=base-i*.72
   if(ph<0||ph>BOAR_RUN)continue
   // the piglets weave rather than following in a true line: the offset is off a cheap hash of i
   // and n so it is the same weave every time the chunk streams back, plus a slow sway off t
   const lane=i===0?0:(((i*5+n)%3)-1)*.55
   const a=x+side*(6+(n>>5)%6)+lane+(i?Math.sin(t*.9+i*2.1)*.12:0)
   const v=b.y+VERGE+ph*BOAR_STEP
   if(!clear(b,a,v))continue
   const ground=G(g.seed,a,v)
   const cub=i>0
   const put=knocked(s,g,b.id+(cub?'/boarlet'+i:'/boar'),a,v,ground)||plain
   const down=put!==plain
   const step=down?0:Math.sin(ph*(cub?11:7.6)+i*1.4)
   const h=ground+(down?0:Math.abs(step)*(cub?.035:.025))
   drew=true
   if(!cub){
    put(a,v-.2,h+.62,.62,.9,.62,PIG_DARK)                     // the rear, lower than the front
    put(a,v+.42,h+.74,.68,.78,.82,PIG_DARK)                   // the deep chest and shoulder hump
    put(a,v+.16,h+1.14,.5,1.3,.12,PIG_MANE)                   // the bristle ridge along the spine
    put(a,v+.86,h+.62,.44,.3,.46,PIG_DARK)                    // the neck, already dropping
    put(a,v+1.14,h+.48,.38,.4,.38,PIG_DARK)                   // the head, BELOW the shoulder
    put(a,v+1.38,h+.4,.26,.26,.22,PIG_SNOUT)                  // the flat snout on the end of it
    for(const d of [-1,1])
     put(a+d*.14,v+1.4,h+.5,.05,.16,.05,PIG_TUSK)             // two tusks, swept up out of the jaw
    put(a,v-.64,h+.66,.1,.22,.1,PIG_DARK)                     // the short tail
    for(const d of [-1,1])for(const k of [-1,1])
     put(a+d*.22,v+k*.34+d*k*.08*step,ground+.17,.13,.15,.34,PIG_HOOF)   // four short legs
   }else{
    put(a,v,h+.26,.26,.44,.28,PIGLET)                         // the body
    put(a,v+.3,h+.24,.2,.2,.22,PIGLET)                        // the head, also carried low
    put(a,v+.43,h+.2,.14,.1,.12,PIG_SNOUT)                    // the snout
    // THE STRIPES, which are the whole reason these read as piglets and not as four small dogs
    // trailing a bear. They run along the flank, not around it.
    for(const k of [-1,1])put(a+k*.14,v,h+.3,.03,.42,.12,PIGLET_STRIPE)
    put(a,v-.02,h+.41,.2,.4,.04,PIGLET_STRIPE)
    for(const d of [-1,1])for(const k of [-1,1])
     put(a+d*.09,v+k*.16+d*k*.05*step,ground+.08,.07,.08,.17,PIG_HOOF)
   }
  }
  if(!drew)return false
 }else return false
 return fox(b,n)?'fox':'boar'
}
