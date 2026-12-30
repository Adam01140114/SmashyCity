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
function swanAt(g,b,n){
 if(b.swanAt!==undefined)return b.swanAt
 b.swanAt=false
 for(let k=0;k<12;k++){
  const a=b.x+6+((n*11+k*29)%36), v=b.y+6+((n*5+k*31)%36)
  if(g.world.surface(a,v)!=='water')continue
  let clear=true
  for(const [dx,dy] of [[3,0],[-3,0],[0,3],[0,-3]])if(g.world.surface(a+dx,v+dy)!=='water'){clear=false;break}
  if(clear){b.swanAt={a,v};return b.swanAt}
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
  // gone: up and away, nothing to draw, but the chunk is still the heron's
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
  // The glide is slow - a quarter of a metre a second - and it wraps the way the ducks' drift does.
  const run=mod(t*.5+n%40,40), dir=(n%2)?1:-1
  for(let i=0;i<2;i++){
   const lag=i*1.9
   const a=at.a+i*1.6+Math.sin(run*.09+i*2.1)*.5
   const v=at.v-11+(run-lag)*.55*dir
   // EVERY FRAME, NOT ONCE: the lane said where the pair starts, and a glide of twenty-two metres can
   // run it out of a canal or off the end of an oasis pond. Nose, middle and tail all have to be on
   // the water, because half a swan on the bank is a swan in a flower bed.
   if(g.world.surface(a,v)!=='water')continue
   if(g.world.surface(a,v+.75)!=='water'||g.world.surface(a,v-.75)!=='water')continue
   // AND ROOM ASTERN FOR A WAKE. tools/waterbirds.mjs found a swan in chunk -23,9 that was entirely
   // afloat and had no wake at all: it had glided up to a bank with its tail to it, so the nearest
   // mark - two metres back - was already on the grass and the guard below cut every one of them. A
   // swan with no wake is the one thing the duck painter says must never happen, because the wake is
   // the only part of either bird you can see from the road. So a bird nosed into the bank is simply
   // not drawn there; it carries on and comes back out onto the water a few seconds later.
   if(g.world.surface(a,v-2.05)!=='water')continue
   const h=G(g.seed,a,v)
   const put=knocked(s,g,b.id+'/swan'+i,a,v,h)||plain
   const down=put!==plain
   // the body rides the water, rocking a little as it goes. Two and a half times a duck in every
   // direction, which is the whole reason it reads as something else.
   const roll=down?0:Math.sin(t*.9+i*1.9)*.025
   put(a,v,h+.26+roll,.72,1.5,.5,DOWN)
   put(a,v-.82,h+.38+roll,.26,.34,.3,DOWN)                  // the tail, cocked up
   // ONE OF THE PAIR HAS ITS WINGS UP - busking, the arched-wings threat display, and the one pose
   // that cannot be mistaken for any other bird on this water.
   // A KNOCKED SWAN STILL HAS WINGS. This read `i===0&&!down`, so the two raised plumes simply were
   // not drawn once the bird went over, and a swan run down by a car lost two boxes - 24 against 26
   // standing. Being run over was SHRINKING the animal rather than flattening it, the same fault
   // found the same night in a turkey's fan, a litter of piglets and a rabbit sitting up. The wings
   // are part of the bird whatever has happened to it; what changes is that they come DOWN, folded
   // along a body that is now lying over, rather than arched above it.
   if(i===0)for(const d of [-1,1])
    put(a+d*(down?.26:.34),v-.1,h+(down?.18:.56)+roll,.26,1.1,down?.16:.34,PLUME)
   // THE NECK, three boxes making the S that is most of a swan: up off the shoulders, forward, and
   // the head on the end of it. Taller than a duck is long.
   const nz=h+.5+roll
   put(a,v+.5,nz+.2,.2,.2,.42,DOWN)
   put(a,v+.6,nz+.5,.18,.3,.2,PLUME)
   put(a,v+.72,nz+.6,.2,.3,.2,DOWN)                         // the head
   put(a,v+.9,nz+.58,.12,.26,.1,BILL)                       // the orange bill
   put(a,v+.82,nz+.66,.1,.08,.12,KNOB)                      // and the black knob above it
   put(a,v+.78,nz+.6,.14,.06,.06,KNOB)                      // the black lores, back to the eye
   // THE WAKE, AND IT IS THE POINT. Four marks astern, each wider and paler than the one in front of
   // it. At the distance you pass a lake the bird is a white dot and this is the only thing with any
   // size to it, so it gets the boxes: wider than the duck's, longer, and one mark more.
   // AND THE WAKE STOPS AT THE BANK. Measured before this guard was here: 394 of 18,724 marks across
   // seed 413 - one in fifty - were lying on grass, sand or mud behind a bird that was itself afloat,
   // because the wake reaches five metres astern and the bird only has to be on water where it is.
   // A pale flat mark on dry ground is a plank. `break` and not `continue`: the marks run in a line
   // directly astern, so once one has reached the bank every one behind it is ashore too.
   for(let k=1;k<=4;k++){
    const wy=v-1-k*1.05
    if(g.world.surface(a,wy)!=='water')break
    put(a,wy,h+.03,.52+k*.42,.9,.03,k<3?WAKE:FADE)
   }
  }
  return 'swan'
 }
 return false
}
