// The bamboo forest's animals - the giant panda and the red panda (see city/fauna.js for the shape).
//
// Robert asked for the biome because of the animal: "if one needs a biome then add it. For example if
// the animal is a panda then have it add a bamboo forrest biome." So the biome came first (city/world.js
// BAMBOO / bambooZone, city/ground.js bambooGround) and these two live in it.
//
// THE FOUR THINGS AN ANIMAL OWES (city/fauna.js), and what each of these two does about them:
//
//  1. A PLACE, and TWO DIFFERENT ONES. The giant panda is in the Bamboo grove only; the red panda is
//     in the Karst pillars AND in the quarter of the grove the giant panda does not take. That is the
//     single most important decision in this file. Both animals in one place would mean you meet them
//     together or not at all and the second would read as a variant of the first; split this way, the
//     karst is somewhere you go to find a red panda and the grove is somewhere you might find either.
//     It is also true - a giant panda eats cane on a valley floor and a red panda lives in the
//     understory and up in the pines, which is why the Karst pillars grow real `pine` (city/world.js).
//     Left out deliberately: Misty terraces (flooded paddy, which is farmed, and nothing eats rice
//     cane), Tea village (people live there), Stone bridge river (water down the middle of it).
//  2. A SILHOUETTE YOU READ AT 40 m/s. For the giant panda it is the BLACK AND WHITE BLOCKING - white
//     body, black limbs, black band over the shoulders, black ears - and nothing else in this world is
//     coloured anything like it. For the red panda it is THE TAIL: a long ringed tail held out behind
//     a small rust-red body, which is what tells it from a fox at any distance. Most of the boxes in
//     each animal are spent on exactly those two things.
//  3. MOVEMENT OFF g.t. A panda sitting still eating is a fine pose and the brief allows it, but
//     something has to move: the cub's head rocks as it chews and the cane in its paws rocks with it,
//     the adult sways on its haunches, and the third of the group ambles across the chunk on a real
//     walk cycle. The red pandas walk with the tail swinging behind them, and one of them stops to
//     wash its face. Everything is a function of g.t, never a frame counter.
//  4. knocked(). Every animal here goes through it. An animal drawn with plain() alone is scenery you
//     pass through, and the one thing this game must never do is let a car go through something alive
//     as though it were not there.
//
// NO Math.random() ANYWHERE. Everything is a function of the chunk hash `n` and `g.t`. A chunk streams
// out and back in constantly as you drive, and anything rolled per frame changes every time it does.

// The grove is the only zone of the five that is a wood, and a giant panda is a wood animal. Every
// flag in this list is a thing standing where the animal would be: the military overlay, the two
// expressway levels, the breakwater town, a merged block, a deck overhead, water, and a trail. Same
// list the herds use, for the same reason - an animal must never be drawn inside the road.
const GROVE=z=>z==='Bamboo grove'
const pandas=(b,n)=>b.rural&&GROVE(b.zone)&&!b.mil&&!b.hw&&!b.hw2&&!b.bw&&!b.over&&!b.lake&&!b.trail&&n%4===1
// The towers, and the pines on them. A third of those chunks rather than a quarter, because the karst
// is the rarest of the four dry bamboo zones and a red panda you never find is not in the game.
// The red panda gets the towers AND the grove, and HALF the chunks of each against the giant panda's
// quarter. Both parts of that are deliberate. It is a cane animal too - it lives in the understory and
// up in the pines, which is exactly the Karst pillars (they grow real `pine`, city/world.js) and the
// floor of the Bamboo grove - and there are far more red pandas in the world than giant pandas, so
// the commoner animal gets the commoner chunk. `n%4>=2` rather than `n%2` because the giant panda is
// on n%4===1: the two share the grove and never stand in the same chunk of it, so each is still its
// own find. MEASURED, which is why it is 2 of 4 and not 1 of 4: over the +-26 chunks of seed 413 that
// tools/faunasplit.mjs sweeps, a quarter of the grove plus the karst came to TWO chunks in the whole
// near world, and an animal you meet twice in 2,809 chunks is an animal nobody will ever see.
const TOWERS=z=>z==='Karst pillars'
const reds=(b,n)=>b.rural&&(TOWERS(b.zone)||GROVE(b.zone))&&!b.mil&&!b.hw&&!b.hw2&&!b.bw&&!b.over&&!b.lake&&!b.trail&&n%4>=2

// The walk cycles. Each is the clock plus an offset off the chunk hash, so two chunks are never in
// step and nothing jumps when one streams back in. The panda's amble is the slowest gait in the game
// (0.34) - a giant panda in a hurry is not a giant panda - and the red panda's trot is the quickest
// of the small animals (0.78), which is most of what tells the two apart from a moving car.
const amble=(g,n,mod)=>mod(g.t*.34+n%47,47)
const trot=(g,n,mod)=>mod(g.t*.78+n%37,37)

const WHITE='#f2efe6',CREAM='#e3ddcc',COAL='#2b2a2e',SOOT='#3a383d'
const RUST='#b4502a',GINGER='#d2763c',PALE='#f0e2cc',DARKL='#43241a',CANE='#8fa83c'

// CLAIMS: panda redPanda
//
// A PAINTER RETURNS THE NAME OF WHAT IT DREW, not true - tools/faunasplit.mjs calls the chain itself,
// chunk by chunk, and counts how many chunks each claim actually drew in, so a claim that is wired up
// and draws nothing fails there. A boolean cannot carry that.
export function bambooFauna({s,g,b,n,G,t,x,y,plain,knocked,mod}){
 if(pandas(b,n)){
  // A MOTHER, A CUB AND ONE AMBLING OFF. Three, and not a herd of them, because a giant panda is a
  // solitary animal and a line of six would read as cattle painted black and white. The two sitting
  // ones are on one side of the road and the third crosses, which is the arrangement that puts at
  // least one of them in front of a car without ever putting all three there.
  const side=(n%2)?1:-1
  for(let i=0;i<3;i++){
   if(i===2){
    // THE ONE THAT IS WALKING. Pandas walk with the whole body rolling side to side rather than with
    // the legs swinging - it is a pigeon-toed, heavy gait - so the sway is on the body and the legs
    // only lift a little. Off the chunk hash's own phase, so three chunks in a row are not in step.
    const phase=amble(g,n,mod)
    if(phase<0||phase>13)continue
    const a=x-side*3.2,v=y-11+phase*2.1
    const h0=G(g.seed,a,v)
    const put=knocked(s,g,b.id+'/panda2',a,v,h0)||plain
    const down=put!==plain, roll=down?0:Math.sin(phase*3.4)
    const h=h0+(down?0:.03*Math.abs(roll))
    // Z IS A BOX'S BASE, not its centre (city/third.js Mesher.box: it draws z to z+h), so every
    // number here is a height above the ground and the animal measures what it says. A giant panda on
    // all fours stands about 0.8 m at the shoulder and 1.6 m nose to tail, against the 1.7 m player
    // (RENOVATION.md rule 5): back at 0.82, ears at 1.16, body 1.42 m long.
    put(a+roll*.08,v,h+.32,.8,1.42,.5,WHITE)                     // the body, white and barrel-shaped
    put(a+roll*.08,v-.46,h+.3,.84,.46,.52,COAL)                  // the black band over the shoulders,
    put(a+roll*.08,v+.5,h+.3,.78,.4,.46,COAL)                    // and the one round the hindquarters
    put(a+roll*.1,v+.86,h+.56,.6,.52,.44,WHITE)                  // the head: big, round and white
    put(a+roll*.1,v+1.12,h+.6,.34,.18,.22,CREAM)                 // the muzzle
    put(a+roll*.1,v+1.2,h+.66,.17,.1,.12,COAL)                   // and the black nose on the end of it
    for(const d of [-1,1]){
     put(a+d*.22+roll*.1,v+.84,h+.96,.22,.2,.2,COAL)             // the black ears, which is half of it
     put(a+d*.16+roll*.1,v+1.06,h+.72,.17,.12,.16,COAL)          // the black eye patches, the other half
     // four black legs, lifting a little out of phase with the roll rather than striding
     for(const k of [-1,1])
      put(a+d*.28,v+k*.48,h+(down?0:Math.max(0,Math.sin(phase*3.4+d*k*1.6))*.06),.26,.3,.36,SOOT)
    }
   }else{
    // THE TWO THAT ARE EATING. A panda sits back on its haunches with a cane held in both front paws
    // and chews, which is the pose everyone pictures - so it is the pose, and the CHEWING is what
    // moves. The cub (i=1) is three fifths the size and rocks faster, because a small animal does.
    const cub=i===1
    const sc=cub?.62:1
    const a=x+side*(8.5+i*4.4),v=y+10+i*6.5
    const h0=G(g.seed,a,v)
    const put=knocked(s,g,b.id+'/panda'+i,a,v,h0)||plain
    const down=put!==plain
    // the chew: a quick rock of the head and jaw, faster on the cub, stopped dead if it is knocked over
    const chew=down?0:Math.sin(t*(cub?4.6:3.1)+i*2.2)
    const sway=down?0:Math.sin(t*.7+i*1.4)*.035
    const h=h0
    // Sitting, an adult panda comes to about 1.4 m - level with the shoulder of the 1.7 m player, so
    // you are looking slightly down at one from the pavement and straight at one from a car window.
    // Every z below is a BASE (city/third.js Mesher.box draws z to z+h), so these are real heights.
    put(a,v,h,.88*sc,.92*sc,.72*sc,WHITE)                        // the sitting body, back on its haunches
    put(a,v-.3*sc,h+.3*sc,.9*sc,.4*sc,.44*sc,COAL)               // the shoulder band
    put(a,v+.42*sc,h,.78*sc,.46*sc,.28*sc,WHITE)                 // the haunches spread out in front
    for(const d of [-1,1]){
     put(a+d*.4*sc,v+.18*sc,h,.24*sc,.54*sc,.3*sc,SOOT)          // the black hind legs, stuck out
     // the front paws, up at the mouth and rocking with the jaw: this is what holds the cane
     put(a+d*.26*sc,v+.48*sc,h+(.52+chew*.04)*sc,.22*sc,.26*sc,.3*sc,SOOT)
    }
    const hz=h+(.66+chew*.045)*sc+sway                           // the head, rocking as it chews
    put(a,v+.06*sc,hz,.66*sc,.56*sc,.5*sc,WHITE)
    put(a,v+.34*sc,hz+.08*sc,.38*sc,.2*sc,.24*sc,CREAM)          // the muzzle
    put(a,v+.42*sc,hz+.12*sc,.2*sc,.13*sc,.14*sc,COAL)           // the nose
    for(const d of [-1,1]){
     put(a+d*.27*sc,v+.04*sc,hz+.44*sc,.22*sc,.2*sc,.22*sc,COAL)    // the ears
     put(a+d*.19*sc,v+.3*sc,hz+.2*sc,.18*sc,.13*sc,.18*sc,COAL)     // the eye patches
    }
    // THE CANE IT IS EATING, held across the paws - drawn with s.box and not put() on purpose: a
    // stick of bamboo is not part of the animal and does not fall over with it. It rocks the other
    // way to the jaw, which is what makes the chew read as chewing rather than as a nodding head.
    s.box(a,v+.54*sc,h+(.62-chew*.04)*sc,1.1*sc,.11,.11,CANE)
    s.box(a+.52*sc,v+.52*sc,h+(.68-chew*.06)*sc,.11,.11,.6*sc,CANE)  // the top of it, sticking up
    s.box(a+.52*sc,v+.52*sc,h+(1.26-chew*.06)*sc,.34*sc,.3*sc,.18*sc,'#6e8f33')  // and its leaves
   }
  }
 }else if(reds(b,n)){
  // TWO RED PANDAS AND THE TAIL IS THE ANIMAL. A third of the boxes below are tail: five ringed
  // segments held out behind a body not much bigger than a cat's, which is the one thing that reads
  // at speed and the one thing that tells it from every other small animal here. At 0.8 m to the top
  // of its ears it is the smallest animal in this game that stands on the ground - smaller than a
  // sheep (0.88) - which is itself part of the silhouette: nothing else out here is that low.
  //
  // They move along the chunk rather than across it, on a trot that is the quickest gait in this
  // file - the giant panda ambles at .34 and these go at .78, and that difference is deliberate: two
  // animals with the same name in them should not move alike.
  // ONE TROTS AND ONE SITS, and the sitting one is not phase-gated. That is not a style choice: a
  // group whose every member is gated on a travelling phase is OUT OF FRAME for most of the clock, and
  // tools/faunasplit.mjs measures the world at ONE instant - it reported 'redPanda' as never drawing
  // in 2,809 chunks while its predicate accepted two of them, because at t=7.3 both animals happened
  // to be off the end of their walk. An animal that is only ever there two seconds in seven is also an
  // animal the player mostly does not meet, so the fix is the same either way: one of the two is
  // always standing on its rock.
  const side=(n%2)?1:-1
  for(let i=0;i<2;i++){
   const phase=i?3:trot(g,n,mod)
   if(phase<0||phase>11)continue
   const a=x+side*(6.5+i*5.2),v=i?y+12:y-9+phase*2.4
   const h0=G(g.seed,a,v)
   const put=knocked(s,g,b.id+'/redPanda'+i,a,v,h0)||plain
   const down=put!==plain
   // The sitting one washes its face - a thing red pandas actually do, and the only moment in this
   // file where an animal is doing something with its hands rather than going somewhere. It is still
   // MOVING: the paw and the head rock on g.t, and the tail swings behind it, so it is a pose rather
   // than a lawn ornament (city/fauna.js, "a still animal is a lawn ornament").
   const washing=i===1
   const step=down?0:(i?Math.sin(t*2.6)*.5:Math.sin(phase*7.4))
   const h=h0+(down?0:.025*Math.abs(step))
   // Z IS A BOX'S BASE (city/third.js Mesher.box draws z to z+h), so these are heights above the
   // ground: legs to 0.22, back at 0.46, ears at 0.80. A real red panda is about 0.3 m at the
   // shoulder and 0.6 m long, and this is that shape half a size up so it still reads from a car -
   // which is the one deliberate departure from RENOVATION.md rule 5 in this file, and it is here
   // rather than in anybody's memory.
   put(a,v,h+.18,.38,.74,.28,RUST)                               // the body, low and long
   put(a,v-.08,h+.4,.34,.48,.1,GINGER)                           // the lighter saddle along its back
   put(a,v+.4,h+.2,.34,.28,.26,RUST)                             // the shoulders
   // THE HEAD: a white face mask with rust above it and dark tear-stripes down it, which is the
   // second thing you read after the tail. It drops when the animal is washing.
   const hz=washing&&!down?h+.3:h+.38
   put(a,v+.56,hz,.3,.28,.26,PALE)
   put(a,v+.52,hz+.2,.3,.26,.1,RUST)                             // the rust cap over the mask
   put(a,v+.7,hz+.06,.14,.12,.1,DARKL)                           // the dark nose
   for(const d of [-1,1]){
    put(a+d*.13,v+.54,hz+.24,.13,.12,.14,PALE)                   // the big pale ears
    put(a+d*.08,v+.66,hz+.08,.06,.09,.1,DARKL)                   // and the tear-stripe under each eye
   }
   // the four dark legs, which on a red panda are almost black against the rust
   for(const d of [-1,1])for(const k of [-1,1])
    put(a+d*.12,v+k*.26+(down?0:d*k*.05*step),h,.11,.13,.22,DARKL)
   // and the paw it is washing with, up at the face
   if(washing&&!down)put(a+.12,v+.58,hz+.04+Math.sin(t*2.6)*.04,.1,.11,.16,DARKL)
   // the rock the sitting one is up on - s.box, not put(): a rock does not fall over with the animal,
   // and its top is at h0 so the animal stands ON it rather than inside it
   if(i)s.box(a,v-.06,h0-.26,1,.9,.26,'#a8a496')
   // THE TAIL. Five segments, banded rust and cream, held out behind and swinging across its own line
   // as the animal trots - the swing is what makes it read as alive from the side, and it is drawn
   // with put() so it goes down with the animal rather than staying up in the air. 0.86 m of tail
   // behind a 0.74 m body, which is the proportion that makes it a red panda and not a fox.
   for(let k=0;k<5;k++){
    const sw=down?0:Math.sin(phase*7.4-k*.7)*.05*(k+1)
    put(a+sw,v-.42-k*.18,h+.24-k*.012,.16-k*.008,.19,.15-k*.008,k%2?PALE:RUST)
   }
   put(a+(down?0:Math.sin(phase*7.4-3.5)*.3),v-1.3,h+.2,.12,.14,.12,DARKL)   // the dark tip of it
  }
 }else return false
 return pandas(b,n)?'panda':'redPanda'
}
