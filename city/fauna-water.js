// Freshwater birds - a heron and a swan (see city/fauna.js for the shape of a fauna file, and
// city/fauna-herds.js for the worked example).
//
// THE DUCKS ARE NOT IN HERE. They are still painted in city/happenings.js ("Ducks on the lake") and
// tools/ducks.mjs holds them there; this file deliberately does not claim them, does not use any of
// the five colours that check keys on (body 0x6b5540, head 0x1f4a32, collar 0xf2efe6, wake 0xdfeef2
// and 0xcfe4ea), and draws nothing that would change the counts it makes on a Lake chunk. Those two
// checks pass unchanged, which is the point: the ducks belong to whoever owns that branch.
//
// WHY THESE TWO, AND NOT TWO MORE DUCKS. A heron and a swan read at opposite ends of a lake. A heron
// is one tall thin grey bird standing in the shallows at the EDGE, and the stillness is the whole of
// it - it is the only thing in this world that does not move, until a car comes and it does. A swan
// is a bright white shape out on OPEN water, two and a half times a duck, dragging a wake you can see
// from the road. Put them the other way round and you have two grey smudges on a blue rectangle.
//
// THE WAKE IS WHAT CARRIES, and that is the duck painter's lesson, not mine: at the distance you pass
// a lake you do not see a bird, you see a pale V behind one. So the swan's wake is four marks rather
// than the duck's three, longer and wider, because the swan is bigger and pushes more water. It is
// the single most expensive thing in this file by box count, on purpose.
//
// EVERYTHING ASKS THE WORLD WHERE THE WATER IS. `g.world.surface(x,y)==='water'` is the only authority
// on that - never the zone name, and never a constant copied out of world.js. A lake chunk is 48 m
// square and up to half of it is beach, dock and car park; the canal is an 18 m channel down the
// middle of a 48 m chunk; the oasis is a pond in the middle of one desert chunk in nine. A heron
// standing in a car park is worse than no heron at all.
//
// WHAT IS CACHED ON THE CHUNK, AND WHY. Finding a point of open water, or a point of water with a
// bank within a stride, costs up to sixty surface() calls. The chunk's shoreline does not change
// while it is streamed in, so each bird's PLACE is worked out once and kept on `b` (b.heronAt,
// b.swanAt) rather than re-found every frame. It is not state in the sense the no-Math.random rule
// is about: the search is a pure function of the chunk and its hash, so it finds the same point every
// time the chunk streams back in. (happenings.js does the same thing with `o.brush` on an item.)
//
// NOTHING IS CLAIMED THAT IS NOT DRAWN. The chain stops at the first painter that returns a name, so
// a painter that claims a chunk and then draws nothing kills that chunk for everybody after it in
// CHAIN. This one returns false whenever the PLACE does not exist - no water, or no bank - and only
// claims a chunk it really has a bird in.

// The freshwater zones. Salt water is somebody else's: The Sound and Open ocean have the dolphins,
// Bluewater Bay and Breakwater are the coast. Amber Falls is in the list and will never produce a
// bird, which is correct and is left visible rather than tidied away: measured over 18 chunks at
// 0.5 m resolution, that zone has no surface()==='water' anywhere in it at all - its cascade is drawn
// by city/earth.js as scenery and is not a water surface. The zone is named here because it is one of
// the freshwater zones; the water test is what decides, and it says no.
const FRESH=['Lake','Alder Lake','Grand canal','Glasswater Falls','Amber Falls','River',
 'Chocolate river','Oasis']
const fresh=z=>FRESH.includes(z)
// The flags a bird stays off: the military ground, both highway corridors and a trail. NOT b.over -
// on the north coast (Alder Lake, Glasswater Falls) the scenic road's lines are set on every chunk in
// the zone, so excluding it would delete those two zones outright; and a deck over the water does not
// make the water dry. surface() already knows about decks - it answers 'bridge' for the road on one
// and 'water' for the water under it - so a heron under a bridge is a heron under a bridge.
const open=b=>fresh(b.zone)&&!b.mil&&!b.hw&&!b.hw2&&!b.trail
// A fifth of the water chunks each, on complementary residues so the two never contest a chunk: a
// heron is a solitary, territorial bird and a pair of swans holds a stretch of bank, so neither is
// something you want in every chunk. The heron thins itself further - most of a big lake chunk has no
// bank in it, and no bank means no heron.
// NOT n%5===2 FOR THE SWAN, and that is not a free choice. fauna-herds.js's `caravan` is
// SANDY(zone) && ... && n%5===2, SANDY is every DESERTS zone but Western town, and the Oasis is a
// DESERTS zone - so the camels already own exactly that residue on exactly the chunks the oasis pond
// is in, and herdsFauna is asked first. Measured: with the swan on n%5===2 the oasis got nought swans
// out of six eligible chunks, every one of them taken by a camel train before this file was asked. A
// residue is not a private thing once there are ten of these files.
const heronHere=(b,n)=>open(b)&&n%5===0
const swanHere=(b,n)=>open(b)&&n%5===3

// Grey, white, a yellow dagger and black legs: a heron is four colours and three of them are the bird.
const SLATE=0x8e9aa6, COVERT=0x707d8a, PALE=0xe7eae6, SOOT=0x262c33, DAGGER=0xdcb13c, SHANK=0x3f4751
// White, a little off-white so the neck reads as a separate thing from the body at a distance, an
// orange bill and a black knob. The wake is its own two tones - NOT the duck's.
const DOWN=0xf7f5ef, PLUME=0xeeebe3, BILL=0xe5731c, KNOB=0x19171a, WAKE=0xdcecf0, FADE=0xcae0e8

// HOW LONG THE HERON IS IN THE AIR before it is too far off to draw, and how long it stays away. The
// cut at the end of the climb is honest: by then it is nine metres up and a dozen metres out, a small
// grey thing at the top of the frame, and a bird that keeps being drawn for ever is a bird that never
// left. REST is how long the road has to be quiet before it is standing in the shallows again.
const FLY=5.5, REST=7

// WHERE A HERON CAN STAND: water, with dry land within a stride of it. That is what "the shallows at
// the edge" means in a world that has no depth - the edge of the water is the only place a tall bird
// can be standing rather than swimming, and it is found by asking, not by assuming the bank is at the
// chunk boundary. (It is not: a lake holds its beach 13 m inside its block, the canal's channel is
// 18 m down the middle of 48, the oasis is a pond of radius 11 in the middle of the chunk.)
//
// Ten candidates off the chunk hash, and from each one that is water it MARCHES OUT to find the bank
// rather than asking whether the bank happens to be exactly a stride away. That difference is the
// whole of whether the oasis has a heron. Measured, the first version - water here, land 1.5 m that
// way - found nothing in any of the five eligible oasis chunks, because the oasis is a pond of radius
// 11 in the middle of the chunk and the band of water within a stride of its edge is 4% of the
// chunk's area: ten scattered candidates almost never land in a ring that thin. Marching asks the
// much easier question "is there a bank within three and a half metres of this water", and then
// stands the bird on the LAST WET STEP before it, which is the margin either way.
//
// The answer is kept on the chunk, so this runs once per stream and not once per frame. `false` is a
// real answer and is cached too: a lake chunk that is all water has no bank in it and never will.
const PROBE=[[1,0],[-1,0],[0,1],[0,-1]]
function heronAt(g,b,n){
 if(b.heronAt!==undefined)return b.heronAt
 b.heronAt=false
 for(let k=0;k<10;k++){
  const a=b.x+4+((n*7+k*37)%40), v=b.y+4+((n*13+k*23)%40)
  if(g.world.surface(a,v)!=='water')continue
  for(const [dx,dy] of PROBE){
   for(let m=1;m<=6;m++){
    if(g.world.surface(a+dx*m*.6,v+dy*m*.6)==='water')continue
    // the bank is at step m, so the last water is step m-1. The bird faces AWAY from it, out over the
    // water, because that is where a heron standing in the margin is looking.
    const back=m-1
    b.heronAt={a:a+dx*back*.6, v:v+dy*back*.6, dx, dy}
    return b.heronAt
   }
  }
 }
 return b.heronAt
}

// WHERE A PAIR OF SWANS CAN SWIM: water with three metres of water all round it, which is what keeps
// them out on the open surface instead of nosing the bank where the heron is. Same cache, same
// reason. The glide itself is re-checked against surface() every frame - the lane says where the pair
// starts, not where it may go.
// HOW FAR THE PAIR CAN GLIDE, AND WHY THAT IS FOUND ONCE INSTEAD OF TESTED EVERY FRAME.
//
// The glide used to run 22 m up the chunk - at.v-11 to at.v+11 - and every frame asked whether the
// bird's nose, middle, tail and the water two metres astern of it were still on water, skipping the
// bird when they were not: "it carries on and comes back out onto the water a few seconds later".
// Measured over 4,000 clock samples, both birds were skipped at once for 9.3% OF THE CYCLE, so the
// claim drew NOTHING ON THAT LAKE for a tenth of its life. Three things are wrong with that and only
// the first is the one the old comment was about:
//
//  1. A SWAN BLINKS OUT. Twenty-two metres is half a chunk; of course a glide that long runs into a
//     bank, and the bird was being deleted rather than turned round.
//  2. IT CANNOT BE RUN OVER WHILE IT IS GONE AND IT COMES BACK UNTOUCHED. knocked() is only asked
//     about a bird that is being drawn, so a skipped bird is never passed to it and its key is never
//     recorded. A knock-down lasts 4.1 s (city/reactions.js) and a swan whose next step is ashore
//     vanishes mid-topple. city/fauna-arctic.js's lemmings are the write-up of this fault.
//  3. THE CHUNK CHANGES SPECIES. city/fauna.js stops at the first painter that returns a NAME, and a
//     claim that returns 'swan' having drawn nothing does not even have that excuse - it holds the
//     chunk and shows an empty lake. (A claim that returns FALSE hands the chunk on, which is how 55
//     chunks of seed 413 were measured changing their animal over the clock.)
//
// So the WATER IS MEASURED ONCE, along the lane, and the glide is kept inside it. The scan walks out
// from the lane point in half-metre steps while the water holds for BOTH birds - the pair is spread
// 1.6 m across and each bird wanders half a metre, so three lines are tested, not one - and stops at
// the first step that is not water. The glide then runs between those two stops with the WAKE'S FIVE
// METRES held inside them at each end, so nothing this claim draws is ever on a bank and nothing has
// to be skipped. The answer is cached on the chunk like every other place in this file.
//
// A chunk whose water is too small to hold a gliding pair and its wake has NO SWAN, which is the one
// honest way for a painter to draw nothing: it returns false and the rest of the chain gets the
// chunk, once, rather than second by second.
const WAKEROOM=5.3       // how far astern the four marks reach, plus a little
function swanAt(g,b,n){
 if(b.swanAt!==undefined)return b.swanAt
 b.swanAt=false
 // the three lines the pair occupies across the water: the lead bird wanders half a metre either
 // side of the lane and the second is 1.6 m over
 const LINES=[-.6,0,2.2]
 for(let k=0;k<12;k++){
  const a=b.x+6+((n*11+k*29)%36), v=b.y+6+((n*5+k*31)%36)
  if(g.world.surface(a,v)!=='water')continue
  let clear=true
  for(const [dx,dy] of [[3,0],[-3,0],[0,3],[0,-3]])if(g.world.surface(a+dx,v+dy)!=='water'){clear=false;break}
  if(!clear)continue
  const wet=d=>{for(const du of LINES)if(g.world.surface(a+du,v+d)!=='water')return false;return true}
  if(!wet(0))continue
  let hi=0,lo=0
  while(hi<16&&wet(hi+.5))hi+=.5
  while(lo>-16&&wet(lo-.5))lo-=.5
  // the glide itself has to leave the wake's length inside the water at each end
  const gl=lo+WAKEROOM, gh=hi-WAKEROOM
  if(gh-gl<4)continue                 // not enough open water for a pair, a glide and a wake
  b.swanAt={a,v,gl,gh}
  return b.swanAt
 }
 return b.swanAt
}

// CLAIMS: heron swan
//
// Returns the NAME of what it drew, or false - see city/fauna.js. False where the place does not
// exist, so a chunk this file cannot use is left for the rest of the chain.
export function waterFauna({s,g,b,n,G,t,x,y,plain,knocked,mod}){
 if(!open(b))return false
 if(heronHere(b,n)){
  const at=heronAt(g,b,n)
  if(!at)return false
  // WHAT MOVES ON A BIRD WHOSE WHOLE POINT IS THAT IT DOES NOT, and why each of the three is worth
  // its boxes. In order of how far off you can read it:
  //
  //  1. IT TAKES OFF WHEN A CAR COMES. s.hitNear is true when a vehicle is within 80 m of the chunk,
  //     which is about two seconds at speed - so the bird is already off the water as you arrive,
  //     which is exactly the right way round. This is the only motion you ever see from the road, and
  //     it is the one that makes the stillness mean anything.
  //  2. A SLOW HEAD TURN while it stands - a few degrees of neck over nine seconds. You only see this
  //     if you stop, which is the right size for it.
  //  3. A STRIKE: once every seventeen seconds the neck drops to the water and comes back up. Also
  //     only readable close to, and it is what says the bird is hunting rather than asleep.
  //
  // The takeoff needs to know WHEN the car arrived, and s.hitNear is a bare boolean with no clock on
  // it, so the moment is written on the chunk. It clears itself when the road has been quiet for REST
  // seconds, and it clears if g.t ever runs backwards - which it does in the checks, where one chunk
  // is drawn at a dozen different clock times.
  if(s.hitNear&&b.heronT==null)b.heronT=g.t
  let up=-1
  if(b.heronT!=null){
   up=g.t-b.heronT
   if(up<0||(up>FLY+REST&&!s.hitNear)){b.heronT=null;up=-1}
  }
  // GONE: UP AND AWAY, NOTHING TO DRAW, AND THIS IS NOT THE FAULT IT LOOKS LIKE.
  //
  // A claim that draws nothing for part of its cycle is normally a bug, and a bad one: knocked() is
  // only ever asked about an animal that is being drawn, so an animal that is not drawn has no key
  // recorded, cannot be hit, and comes back standing out of a group a car has flattened - which is
  // the lemmings' fault in city/fauna-arctic.js and the one the swan below was fixed for. Swept over
  // the whole chain, this line is one of five that still reach zero, and it was checked rather than
  // assumed. IT IS RIGHT, for three reasons together, and none of them on its own would do:
  //
  //  1. IT IS NOT A PHASE GATE. The heron is drawn in EVERY frame of its calm cycle - measured over
  //     4,000 clock samples, 11 boxes, 100% of the time. The only thing that empties this water is a
  //     CAR, and the only thing it empties it with is the bird leaving.
  //  2. THE BIRD HAS GONE SOMEWHERE, and the player watched it go. FLY seconds of climb are drawn in
  //     full, wings beating, legs trailing; the cut comes when it is nine metres up and a dozen out.
  //     That is not an animal blinking out of frame, it is an animal that has left the frame.
  //  3. NOTHING IS LOST BY NOT BEING KEYED, because there is nothing to key. The fault is about an
  //     animal that is STILL THERE and not drawn. A heron over the next field is not still there.
  //
  // And the chunk is still the heron's - this returns the NAME. That matters more than it reads: a
  // claim that returned false here would hand the chunk to the next painter in city/fauna.js's chain
  // and the lake would turn into somebody else's animal while the heron was away. 55 chunks of seed
  // 413 do exactly that, and every one of them is a claim that returns false instead of its name.
  if(up>FLY)return 'heron'
  const flying=up>=0
  // The climb: slow off the water, then away. It goes out over the water, the way it was facing,
  // because that is where a heron goes when something comes up behind it on the bank.
  const rise=flying?9*Math.pow(up/FLY,1.25):0
  const out=flying?rise*1.35:0
  const ox=-at.dx*out, oy=-at.dy*out
  const a=at.a+ox, v=at.v+oy
  const h=G(g.seed,at.a,at.v)+rise
  // A CAR FAST ENOUGH TO BEAT THE BIRD OFF THE WATER STILL HITS IT. hitNear fires at 80 m and the
  // climb takes FLY seconds; at 40 m/s the car covers that in two. So knocked() is asked whether the
  // bird is standing or half off the water, and every box goes through what it returns - a heron you
  // can drive through is scenery.
  const put=knocked(s,g,b.id+'/heron',at.a,at.v,G(g.seed,at.a,at.v))||plain
  // which way it is facing, as a unit vector pointing away from the bank
  const fx=-at.dx, fy=-at.dy
  // the head turn, and the strike. Both are pure functions of g.t and the chunk hash.
  const swing=flying?0:Math.sin(t*.7+n%9)*.22
  const stab=flying?0:Math.max(0,Math.sin(mod(t*.37+n%17,17)*2.1)-.93)*9
  const beat=flying?Math.sin(up*7.4):0
  // THE LEGS, which are half of why it reads as tall. Thin, long, and in the water - they stay behind
  // and trail when it is in the air, which is the single thing that says heron and not gull.
  for(const d of [-1,1]){
   if(flying)put(a-fx*.5+fy*d*.07,v-fy*.5+fx*d*.07,h+.1,.08,.9,.08,SHANK)
   else put(at.a+fy*d*.09,at.v+fx*d*.09,h+.25,.08,.08,.5,SHANK)
  }
  // the body: compact, horizontal, and no wider than a leg span - a heron is a thin bird seen head on
  put(a,v,h+.66,.3,.62,.34,SLATE)
  // the folded wing each side, a shade darker, which is what gives the body an edge at distance
  for(const d of [-1,1])
   put(a+fy*d*.17,v+fx*d*.17,h+.68,.08,.5,.26,COVERT)
  // THE NECK, in two boxes with an offset between them - the kink is the bird. Straight up off the
  // shoulders, then forward and over the water, and the whole of it drops on a strike.
  const nz=h+.98-stab*.07
  put(a-fx*.04,v-fy*.04,nz,.13,.13,.36,PALE)
  put(a+fx*(.13+swing*.3)+fy*swing,v+fy*(.13+swing*.3)+fx*swing,nz+.24-stab*.05,.12,.26,.14,PALE)
  // the head, the black crest that runs off the back of it, and the yellow dagger
  const hx=a+fx*(.26+swing*.5)+fy*swing*1.7, hy=v+fy*(.26+swing*.5)+fx*swing*1.7, hz=nz+.3-stab*.09
  put(hx,hy,hz,.14,.26,.14,PALE)
  put(hx-fx*.14,hy-fy*.14,hz+.07,.08,.14,.07,SOOT)          // the crest, laid back
  put(hx+fy*.08,hy+fx*.08,hz+.02,.03,.16,.05,SOOT)          // and the stripe through the eye
  put(hx+fx*.26,hy+fy*.26,hz-.01,.05,.3,.05,DAGGER)         // the bill
  // IN THE AIR: two long wings, beating. They are the only boxes in this file that are wider than the
  // animal, and they are what turns a thin grey standing thing into a thin grey flying thing.
  if(flying)for(const d of [-1,1])
   put(a+fy*d*.62,v+fx*d*.62,h+.68+beat*.42,.86,.42,.09,COVERT)
  return 'heron'
 }
 if(swanHere(b,n)){
  const at=swanAt(g,b,n)
  if(!at)return false
  // A PAIR. Swans hold a stretch of water between two of them, and the second one trailing a length
  // behind and a length to the side is what tells you at a glance that these are not two more ducks.
  // The glide is slow - a quarter of a metre a second - and it runs up the measured lane and back
  // down it rather than wrapping: a glide that wraps teleports the bird from one end of the water to
  // the other, which is what city/fauna-arctic.js's lemmings used to do down their burrow.
  //
  // THEY TURN ROUND AT EACH END, so `f` is which way the pair is pointing and EVERY offset below
  // reads it - the neck and bill ahead, the cocked tail and the four wake marks astern. It used to
  // read `dir`, which only chose which way the bird TRAVELLED: half the pairs in the world glided
  // backwards, stern first, with their wake laid out in front of them. Nothing measured that,
  // because a box's position does not know which way the animal is supposed to be going.
  // ONE GLIDE FOR THE PAIR, AND THE TRAIL IS A DISTANCE AND NOT A PHASE. Given its own clock, the
  // second bird ends up on the other leg of the glide from the first and the two face opposite ways
  // a length apart, which is a quarrel rather than a pair. tools/wildlife.mjs catches the same thing
  // on the reindeer. Off the POSITION, the trail is the same length and the same side in every frame
  // - and it is reserved inside the lane, so the bird astern is as far from the bank as the leader.
  // When the pair turns, the one astern leads, which is what two animals that turn round do.
  const span=at.gh-at.gl
  const TRAIL=Math.min(1.9,span*.35)
  const usable=span-TRAIL, cycle=usable*2
  const u=mod(t*.5+n%cycle,cycle)
  const upleg=u<usable
  const f=upleg?1:-1
  const lead=upleg?u:cycle-u
  // AND THE WANDER HAS TO CLOSE WHERE THE CYCLE DOES. It read `Math.sin(u*.09+...)`, off the sawtooth
  // u, which is continuous everywhere except the one place it matters: at the end of the cycle u drops
  // from `cycle` back to 0 and the sine does not come back to where it started, so the whole pair
  // STEPPED SIDEWAYS in a single frame - measured on seed 413 in chunk 23,-24, 0.46 m for the leader
  // and 0.49 m for the bird astern between two reads 0.125 s apart, which is 3.7 m/s. That is the same
  // teleport this file's own comments are about, in the one axis nobody had looked at: the glide was
  // made not to wrap and the WANDER still did. Off `lead` it cannot - lead is 0 at both ends of the
  // cycle and at `usable` it meets itself - so the pair simply retraces its own winding line back down
  // the lane, which is what a bird patrolling a stretch of water does anyway.
  for(let i=0;i<2;i++){
   const a=at.a+i*1.6+Math.sin(lead*.09+i*2.1)*.5
   const v=at.v+at.gl+lead+TRAIL-i*TRAIL
   const h=G(g.seed,a,v)
   const put=knocked(s,g,b.id+'/swan'+i,a,v,h)||plain
   const down=put!==plain
   // the body rides the water, rocking a little as it goes. Two and a half times a duck in every
   // direction, which is the whole reason it reads as something else.
   const roll=down?0:Math.sin(t*.9+i*1.9)*.025
   put(a,v,h+.26+roll,.72,1.5,.5,DOWN)
   put(a,v-f*.82,h+.38+roll,.26,.34,.3,DOWN)                // the tail, cocked up
   // ONE OF THE PAIR HAS ITS WINGS UP - busking, the arched-wings threat display, and the one pose
   // that cannot be mistaken for any other bird on this water.
   // A KNOCKED SWAN STILL HAS WINGS. This read `i===0&&!down`, so the two raised plumes simply were
   // not drawn once the bird went over, and a swan run down by a car lost two boxes - 24 against 26
   // standing. Being run over was SHRINKING the animal rather than flattening it, the same fault
   // found the same night in a turkey's fan, a litter of piglets and a rabbit sitting up. The wings
   // are part of the bird whatever has happened to it; what changes is that they come DOWN, folded
   // along a body that is now lying over, rather than arched above it.
   if(i===0)for(const d of [-1,1])
    put(a+d*(down?.26:.34),v-f*.1,h+(down?.18:.56)+roll,.26,1.1,down?.16:.34,PLUME)
   // THE NECK, three boxes making the S that is most of a swan: up off the shoulders, forward, and
   // the head on the end of it. Taller than a duck is long.
   const nz=h+.5+roll
   put(a,v+f*.5,nz+.2,.2,.2,.42,DOWN)
   put(a,v+f*.6,nz+.5,.18,.3,.2,PLUME)
   put(a,v+f*.72,nz+.6,.2,.3,.2,DOWN)                       // the head
   put(a,v+f*.9,nz+.58,.12,.26,.1,BILL)                     // the orange bill
   put(a,v+f*.82,nz+.66,.1,.08,.12,KNOB)                    // and the black knob above it
   put(a,v+f*.78,nz+.6,.14,.06,.06,KNOB)                    // the black lores, back to the eye
   // THE WAKE, AND IT IS THE POINT. Four marks astern, each wider and paler than the one in front of
   // it. At the distance you pass a lake the bird is a white dot and this is the only thing with any
   // size to it, so it gets the boxes: wider than the duck's, longer, and one mark more.
   // AND THE WAKE IS ALWAYS FOUR MARKS. It used to `break` out of this loop at the first mark that
   // had reached a bank - 394 of 18,724 marks across seed 413 were lying on grass behind a bird that
   // was itself afloat, and a pale flat mark on dry ground is a plank. But breaking means the claim
   // draws 22 boxes here and 26 there with nothing but the bird's position having changed, and
   // tools/faunanan.mjs pairs a standing animal against a knocked one BY INDEX - so a wake one mark
   // short shifts every comparison after it. The guard is in swanAt() now, where it belongs: the
   // glide is kept WAKEROOM inside the water at each end, so all four marks are always afloat and
   // none of them has to be decided about here.
   for(let k=1;k<=4;k++)
    put(a,v-f*(1+k*1.05),h+.03,.52+k*.42,.9,.03,k<3?WAKE:FADE)
  }
  return 'swan'
 }
 return false
}
