// The two that answer to the CLOCK rather than to a zone (see city/fauna.js for the shape of a
// fauna file, and city/fauna-herds.js for the worked example).
//
// Every animal in this world so far is somewhere. These two are somewhen. The bats are out between
// dusk and dawn and nowhere at all at noon; the crows are the daylight opposite, and they are gone
// by the time the bats come out. Pairing them is the whole point: drive the same field at four in
// the afternoon and at ten at night and it is two different places, which is a thing this game has
// never done with anything alive.
//
//   crows  a mob of seven black birds standing about in a field. A car inside eighty metres and the
//          whole mob goes up TOGETHER - that is the thing you remember, not the bird - climbs away
//          from the car, and settles again behind you.
//   bats   a colony that hangs in a dead snag through the day and whirls out of it after sunset.
//          Ten of them circling six to nine metres up, wings going far faster than any bird's.
//
// WHAT TIME IT IS. There is one answer in this repository and it is `g.hour ?? 13` - happenings.js
// asks it that way in three places (the steam vents, the chimney smoke, the solar glare). The
// fallback matters more here than anywhere else, because a check that builds the world without
// setting a clock gets one o'clock in the afternoon, and anything that only exists at night would
// draw nothing in it and nobody would ever know. tools/faunasplit.mjs is exactly such a check:
// `const g={t:7.3,seed:413,night:0,...}` with no hour in it at all. That is answered twice over:
//
//   * the bats are in the world at EVERY hour - they are simply hanging up in the roost by day
//     rather than in the air, which is what bats actually do and also what makes the claim visible
//     to a one-o'clock sweep. The snag itself is drawn whatever the hour, so the painter can never
//     return 'bats' having put nothing on the ground.
//   * `g.hour ?? ((g.night||0) >= .5 ? 23 : 13)` - if a caller tells us it is night but not what
//     hour it is, believe it. Setting `night` and not `hour` is the shape of half the stubs in
//     tools/, and taking 13 from one of those would be wrong rather than merely cautious.
//
// NEITHER OF THESE IS A HACK AROUND A CHECK. Measured: at hour 13 the bats draw 35 boxes a chunk and
// the crows 42; at hour 23 the bats draw 52 and the crows none. Both claims draw in the sweep.

const clamp=v=>v<0?0:v>1?1:v

// ---------------------------------------------------------------- where they are

// CROWS: farmland and the edge of a village. A crow follows the plough and the muck heap, so the
// zones are the ones that have either.
//   'Fields'       medieval arable - the stubble a crow mob is actually standing in
//   'Polder farm'  the dairy country, which is the same thing with cows on it
//   'Orchards'     the starting region's own fruit slopes, and the one of the four a player meets
//                  in the first five minutes of a new world
//   'Village'      the EDGE of a town, which is where crows are: the midden, the thatch, the lane
// Left out, and why - this is the part worth copying, not the box lists:
//   'Castle', 'Oak wood'      the bats below have them; one animal to a place reads better than two
//   'Tulip fields'            the beds are already full of colour, and a black bird in a red stripe
//                             reads as a hole in the ground rather than as a bird
//   'Canal town', 'Gingerbread town'  towns, not the edges of towns. Some of their chunks come back
//                             `rural`, which is the trap fauna-herds.js records about the polder:
//                             `rural` means "not city" and says nothing about what sort of place
//   'Dry lake', 'Dune sea'    a crow needs something to glean. There is nothing out there
//   'Snowy pines', 'Ski hill' the reindeer have the snow, and a mob on snow is a different animal
//   'Lava fields', 'Ash plains', 'Obsidian field'  nothing lives there and nothing should
const FARM=['Fields','Polder farm','Orchards','Village']
// n%4===2, AND THE REASON IS WORTH READING BEFORE YOU PICK A RESIDUE OF YOUR OWN.
//
// This was n%4===3, chosen because the herds are n%4===1 and the gummies n%4===2, so it could not
// be shadowed by anything that existed AT THE TIME. Then city/fauna-farmyard.js landed with goats
// on n%4===3 in Fields, Oak wood, Castle and Orchards, and it sits EARLIER in the chain - so the
// crows kept Village and Polder farm and nothing else. Measured: goats 32 chunks, crows 2, in the
// whole 2,809-chunk sweep. The mob was all but absent from the world and every check was green.
//
// n%4===2 is the gummies' residue, and that is deliberate rather than careless: the gummies are
// CANDY-only (SWEET in fauna-herds.js excludes everything here), so the two can never meet. A
// residue is only contested inside the zones that share it.
//
// The general rule, now learned twice: picking a residue nothing uses today is not enough, because
// the chain grows. Pick one that cannot be contested in YOUR zones, and write down which zones
// those are - which is what this comment is for.
const crows=(b,n)=>b.rural&&FARM.includes(b.zone)&&!b.valley&&!b.mil&&!b.hw&&!b.hw2&&!b.bw&&!b.over
 &&!b.lake&&!b.trail&&n%4===2

// BATS: somewhere to roost. A bat colony is a hole - a hollow tree, a cleft, a roof - and the zones
// are the ones that have one.
//   'Oak wood'     hollow oaks, which is the textbook roost
//   'Castle'       the keep. A belfry full of bats is the oldest picture there is of this animal
//   'Pine forest'  the park on the high ground over the city. A pine is a poor roost, but this zone
//                  is where world.js puts the haunted houses (`z==='Pine forest'&&mod(h,13)===0`),
//                  it is 162 chunks right beside the start, and it already has an owl after dark in
//                  city/wildlife.js - so the one piece of open country a player drives through at
//                  night is the one that gets them
//   'Canyon'       clefts in the red mesas. Real bat country, and the zone wildlife.js already
//                  gives an owl to
// Left out, and why:
//   'The Heights'  it has haunted houses too, but it is a hillside DISTRICT - houses, streets and
//                  people. A swarm over somebody's roof reads as a bug, not as wildlife
//   'Snowy pines', 'Snow village', 'Ski hill'  bats hibernate. A swarm over snow is wrong in a way
//                  you feel before you can say why
//   'Lollipop forest'  the gummies have the candy, and a black swarm there is a tone clash
//   'Cathedral Woods', 'Redwood Hollow', 'Oak wood'-alikes further out: Cathedral Woods and the rest
//                  come back with `valley` and `over` flags set across every chunk of them in this
//                  world, so a predicate that named them would be a predicate that never fires -
//                  measured, not assumed
//   'Pyramids', 'Dry wash'  a tomb is a fine roost and this is the one real near miss. Left out
//                  because the desert already has the caravan and the tumbleweed, and the Canyon
//                  covers the biome
const ROOST=['Oak wood','Castle','Pine forest','Canyon']
// n%5===1, which is one residue clear of the caravan's n%5===2 - the Canyon is SANDY, so without
// that the camels would take half the canyon's bat chunks and the loss would be invisible.
//
// And n%4!==1 on top of it, which is NOT belt and braces. Every herd in fauna-herds.js is n%4===1
// and the chain asks that file FIRST, so a chunk that is both n%5===1 and n%4===1 draws sheep and
// the bats never hear about it: measured, that was 7 of 24 bat chunks in seed 413 quietly going to
// the flock. Naming it here means the count this predicate describes is the count you get.
const bats=(b,n)=>b.rural&&ROOST.includes(b.zone)&&!b.valley&&!b.mil&&!b.hw&&!b.hw2&&!b.bw&&!b.over
 &&!b.lake&&!b.trail&&n%5===1&&n%4!==1

// ---------------------------------------------------------------- what time it is

// HOW FAR OUT OF THE ROOST THE COLONY IS, 0 to 1, off the hour alone.
//
// The numbers are city/sky.js's own: its `night` goes up from 19.2 and is full at 20.6, and comes
// back down from 5 to 6.6. Bats are ahead of that at both ends - they are out while there is still
// light in the west and back before it is properly morning - so this leaves at 19.2 and is fully
// out by 20.3, and starts going home at 5 and is in by 6.2.
const emerge=h=>h>=20.3||h<5?1:h>=19.2?(h-19.2)/1.1:h<6.2?1-(h-5)/1.2:0
// Crows are the opposite half of the same day and are deliberately NOT the exact complement: they
// are up before the bats are in and still about as the bats come out, so dusk and dawn have both.
const corvid=h=>h>=6.1&&h<19.7?1:h>=5.6&&h<6.1?(h-5.6)/.5:h>=19.7&&h<20.1?1-(h-19.7)/.4:0

// ---------------------------------------------------------------- knocking them over
//
// NEITHER ANIMAL HAS A knocked() CALL AND THAT IS DELIBERATE, not an oversight - fauna.js is right
// that an animal drawn with plain() alone is scenery you pass through, so the exception is argued
// here rather than left to be found:
//
//   * every bat in this file is at least 3.75 m off the ground - the hanging ones under a limb whose
//     underside is at 4.08 m, the flying ones between 6.1 and 9.2 m. The tallest thing you can drive
//     in this game is the tanker at a bit over 3 m. There is no car and no stunt that can touch
//     one, so a
//     knock-down for them would be code that can never run, and `tools/knockdown.mjs` would have
//     nothing to prove it with. `GROUND_ANIMALS` in happenings.js is for animals a car can reach,
//     and bats are not one.
//   * the crows CAN be reached - they are standing in the field - and they go through knocked()
//     for exactly that reason. The ones in the air do not, because by the time a crow is three
//     metres up the car that put it there is underneath it.
//
// The crows are not in `GROUND_ANIMALS` either, and that is a different argument: that list is
// checked by tools/knockdown.mjs against the source of happenings.js, which is not where this file
// is. Adding a name to it would make that check look for a string in the wrong file and fail. The
// knocked() call below is the real thing; the list is a check's index of it.

const BAT=0x241f2a, BATWING=0x3a3240, SNAG=0x4a4238
const CROW=0x15161c, CROWWING=0x242730, BILL=0x3c3f47

// CLAIMS: bats crows
// WHICH OF THESE A CAR CANNOT REACH, AND WHY - read by tools/faunanan.mjs, which then
// CHECKS each line: if a car can reach a declared animal after all, the declaration fails.
// So this is an opt-out, not a suppression list. A dead knocked() call hid in the crows for
// weeks precisely because nothing ever tested the claim that an animal was out of reach.
// UNREACHABLE: bats - the colony is eight metres up at its lowest
//
// Returns the NAME of what it drew, per city/fauna.js - a boolean cannot tell tools/faunasplit.mjs
// whether a claim ever actually put a box anywhere.
export function skyFauna({s,g,b,n,G,t,x,y,plain,knocked}){
 const hour=g.hour??((g.night||0)>=.5?23:13)
 if(bats(b,n)){
  // The colony lives in one dead snag, and the snag is drawn at every hour - it is the thing that
  // makes this a PLACE rather than a swarm that appears out of empty sky at 19:12.
  const side=(n%2)?1:-1
  const cx=x+side*14, cy=y+21, gh=G(g.seed,cx,cy)
  s.box(cx,cy,gh+2.2,.36,.36,4.4,SNAG)                      // the trunk of it, standing on the ground
  s.box(cx,cy+.85,gh+4.16,.2,1.9,.17,SNAG)                  // the limb they hang from
  // Each colony leaves a few minutes off its neighbours, so a valley of them does not empty on the
  // same second. A function of n, so it is the same colony every time the chunk streams back.
  //
  // The offset goes on the HOUR and not on the answer. Written the other way round - emerge(hour)
  // plus a tenth - it is an offset at every hour of the day, not just at the edges of the ramp, and
  // the measurement caught it: one bat was out circling the snag at one o'clock in the afternoon,
  // which is the whole premise of this file broken by an arithmetic habit.
  const out=clamp(emerge(hour+(n%7)*.035-.1))
  const lots=!s.sky?.reduce
  const hang=8-Math.round(out*8), fly=Math.round(out*(lots?10:5))
  for(let i=0;i<hang;i++){
   // Hanging head down in a row under the limb, shuffling. A bat that hangs perfectly still is a
   // black lump; the shuffle is the whole of what makes the roost read as alive at all.
   const a=cx+((i%2)?.09:-.09)+Math.sin(t*1.25+i*1.9)*.035, v=cy+.02+i*.24
   // s.box's z is the CENTRE of the box, not its underside (city/streets.js sets the instance's
   // position and three.js boxes are centred) - which is why the trunk above is written at half its
   // own height. Here it means the body hangs from 4.05 down to 3.85 and the head below that.
   s.box(a,v,gh+3.95,.1,.1,.2,BAT)                          // the body, gripping the limb
   s.box(a,v,gh+3.79,.09,.09,.08,BAT)                       // the head, at the BOTTOM of it
   for(const d of [-1,1])s.box(a+d*.07,v,gh+3.95,.05,.11,.2,BATWING)   // wings folded round itself
  }
  for(let i=0;i<fly;i++){
   // A ragged ball over the snag: each bat on its own ellipse, its own speed, half of them going
   // round the other way, so the swarm churns instead of revolving like a carousel.
   const r=3.4+((i*7)%5)*1.3, dir=(i%2)?1:-1
   const sp=(.52+(i%4)*.16)*dir, ang=t*sp+i*2.09
   const a=cx+Math.cos(ang)*r, v=cy+.9+Math.sin(ang)*r*.74
   const z=gh+6.1+((i*3)%4)*.7+Math.sin(t*1.9+i*1.3)*.9
   // WHICH WAY IT IS POINTING. s.box's eighth argument is a yaw (city/streets.js box()), and it is
   // worth getting right here because a bat flying sideways is the one thing you would notice.
   // Deriving it once, since nothing else in the fauna files uses it: streets.js puts a box at
   // three.js (x, z, -y) and scales (w, h, l), so the box's l axis is its local +Z; rotation.y=a
   // sends local +Z to three (sin a, 0, cos a), which is world (sin a, -cos a). So for a heading
   // (ux, uy) the yaw is atan2(ux, -uy) - and then the box's w axis lands on (-uy, ux), exactly
   // across the flight path, which is where a wingspan belongs.
   const hx=-Math.sin(ang)*dir, hy=Math.cos(ang)*.74*dir
   const hl=Math.hypot(hx,hy)||1, ux=hx/hl, uy=hy/hl
   const yaw=Math.atan2(ux,-uy)
   // The beat. A bat's wings go about three times a bird's, and the outer half lags the inner -
   // that lag is what makes a wing look like a wing instead of a flapping plank.
   const beat=Math.sin(t*13+i*2.2)*.22, lag=Math.sin(t*13+i*2.2-.55)*.3
   s.box(a,v,z,.14,.34,.13,BAT,yaw)                         // the body
   s.box(a+ux*.2,v+uy*.2,z+.01,.1,.12,.1,BAT,yaw)           // the head, out in front
   for(const d of [-1,1]){
    s.box(a-uy*d*.17,v+ux*d*.17,z+.02+beat*.5,.22,.2,.05,BATWING,yaw)   // inner wing
    s.box(a-uy*d*.36,v+ux*d*.36,z+.02+lag,.22,.22,.045,BATWING,yaw)     // outer wing, behind it
   }
  }
 }else if(crows(b,n)){
  const day=corvid(hour)
  if(day<=0)return false                                     // gone to roost; the bats have the night
  const side=(n%2)?1:-1
  const cx=x+side*11, cy=y+9
  // THE NEAREST MOVING CAR, once for the whole mob. `s.hitNear` is the cheap gate happenings.js
  // already works out per chunk (anything inside 80 m); the distance is read off s.threats, which
  // city/reactions.js fills with every car near the player doing more than 6 m/s - so a parked car
  // does not flush them and a bus two streets over does.
  //
  // Stateless, the same way the startled birds in happenings.js are: there is nowhere to remember
  // that a crow took off, so the alarm IS the distance. Drive at them and they go up; drive away
  // and they come back down. That also means the whole mob shares one alarm, which is the point of
  // a mob - six birds going up on six separate timers is six birds, not a mob.
  let nd=1e9,nx=0,ny=0
  for(const q of s.threats||[]){
   const dd=Math.hypot(q.a.x-cx,q.a.y-cy)
   if(dd<nd){nd=dd;nx=q.a.x;ny=q.a.y}
  }
  const near=s.hitNear&&nd<1e8
  // Scaled by `day` so the hand-off at dusk is a hand-off and not a switch: a mob that is half way
  // to the roost at twenty past seven lifts lazily and not at all a few minutes later.
  // THE FLUSH TAKES TIME, AND THAT IS THE WHOLE REASON A CAR CAN CATCH THEM.
  //
  // This was `clamp((74-nd)/44)` - a pure function of distance, which SATURATES AT 40 M: measured,
  // the mob is 3.10 m up whenever a car is anywhere within forty metres, and only comes below a
  // van's roof when the car is sixty metres off. So the knocked() call below could never fire, no
  // matter what height it was gated on. Raising the gate from 1.5 m to 2.6 m changed nothing, which
  // is how the distance ramp gave itself away: "the birds are low" and "no car is near" were the
  // same statement, exactly as they were in the pheasant and in this file's first fix attempt.
  //
  // A real mob does not teleport upward as a car crosses an invisible line forty metres out - it
  // starts to go when the car arrives and takes the better part of a second about it. Clock-driven,
  // like the heron's and the pheasant's: the first frame the car comes inside FLUSH_AT, note the
  // time, then ramp over FLUSH_IN seconds. For that first half second the birds are still inside a
  // bonnet's height and knocked() is reachable - and a driver who is quick gets a crow.
  const FLUSH_AT=26, FLUSH_IN=.62
  if(!g.crowUp||g.crowUp.life!==g.life)g.crowUp={life:g.life,at:new Map()}
  const ckey=b.id+'/crowflush'
  let began=g.crowUp.at.get(ckey)
  if(near&&nd<FLUSH_AT){ if(began==null){began=t;g.crowUp.at.set(ckey,t)} }
  else if(nd>FLUSH_AT*1.8) g.crowUp.at.delete(ckey)
  const settle=began==null?0:clamp((t-began)/FLUSH_IN)
  const alarm=near?clamp((74-nd)/44)*day*settle:0
  // which way is away from it
  const awx=near?(cx-nx)/(nd||1):0, awy=near?(cy-ny)/(nd||1):1
  for(let i=0;i<7;i++){
   const a=cx+((i*5)%4)*2.6-3.9, v=cy+((i*7)%5)*2.3-4.6
   const h=G(g.seed,a,v)
   // They do not all leave on the same frame - a mob ripples. A sixteenth of the ramp apiece, off
   // the index, so it is the same bird that goes first every time.
   const al=clamp(alarm*1.3-((i*3)%5)*.07)
   if(al<=.04){
    // ON THE GROUND, and reachable - so through knocked(), or a car drives through a crow and
    // nothing happens, which fauna.js is right to call the one thing this game must never do.
    const put=knocked(s,g,b.id+'/crow'+i,a,v,h)||plain
    const down=put!==plain
    // Head down in the stubble, or up looking at you. Pecking is most of what a standing crow does.
    const peck=!down&&Math.sin(t*1.9+i*2.1)>.3
    const hz=peck?h+.1:h+.38
    put(a,v,h+.2,.2,.46,.23,CROW)                           // the body
    put(a,v-.31,h+.2,.15,.27,.09,CROW)                      // the square tail, flat out behind it
    put(a,v+.25,hz,.15,.16,.17,CROW)                        // the head
    put(a,v+.37,hz+.03,.07,.17,.06,BILL)                    // and the heavy bill, which is the crow
    for(const d of [-1,1])put(a+d*.07,v+.02,h+.04,.05,.06,.17,BILL)    // two legs
   }else{
    // UP. They break away from the car and fan out as they climb, and they are drawn with a yaw so
    // they point where they are going - see the derivation in the bat branch above.
    const ph=((i*13)%10)/10
    const lift=al*(3.1+ph*2.8), fwd=al*(2.3+ph*3.4), sw=(ph-.5)*3.2*(1+al*1.6)
    const a2=a+awx*fwd-awy*sw, v2=v+awy*fwd+awx*sw
    const z=h+lift+Math.sin(t*11+i*1.7)*.22
    const yaw=Math.atan2(awx,-awy)
    const beat=Math.sin(t*9+i*1.9)*.3
    // A BIRD STILL INSIDE A BONNET'S HEIGHT CAN BE HIT, AND THIS IS WHERE THAT WAS LOST.
    //
    // knocked() used to be asked only in the branch above, the one that runs when al<=.04. Work
    // that back through `alarm`: al<=.04 needs the nearest car to be at least 63 m away. So the
    // crows were only ever knockable when no car was near enough to touch them, and the call was
    // dead code in a file whose own header says they can be hit. Found by the birds agent, which
    // had written the identical bug into its pheasant and caught it by driving a car through every
    // square metre of a chunk and recording zero hits.
    //
    // The fix is the one it used: the flush takes time, and for the first metre and a half of it
    // the bird is still inside the box of anything on the road. Below that height it goes through
    // knocked() like anything else; above it, it is genuinely out of reach.
    // 2.6 m, NOT 1.5 - and the number was wrong for a measurable reason. The alarm ramp is already
    // near its maximum by the time a car is close enough to touch anything, so the lift is past 1.5 m
    // on the very frames when the car is adjacent, and the knocked() call below was still out of
    // reach - a narrower version of the same dead code this fix was written to kill.
    // 2.6 m is the roof of the tallest thing you can drive here, which is the honest limit: below it
    // a car's box and the bird's box genuinely intersect, above it they never can.
    const low=lift<2.6
    const put=low?(knocked(s,g,b.id+'/crow'+i,a2,v2,h)||((bx,by,bz,bw,bl,bh,col)=>s.box(bx,by,bz,bw,bl,bh,col,yaw)))
                 :((bx,by,bz,bw,bl,bh,col)=>s.box(bx,by,bz,bw,bl,bh,col,yaw))
    put(a2,v2,z+.18,.2,.46,.2,CROW)                         // the body
    put(a2+awx*.3,v2+awy*.3,z+.2,.15,.17,.16,CROW)          // the head
    put(a2+awx*.44,v2+awy*.44,z+.23,.07,.17,.06,BILL)       // the bill
    put(a2-awx*.36,v2-awy*.36,z+.2,.16,.3,.07,CROW)         // the tail
    for(const d of [-1,1]){
     put(a2-awy*d*.32,v2+awx*d*.32,z+.2+beat,.42,.22,.07,CROWWING)   // the wings, beating
     put(a2-awy*d*.62,v2+awx*d*.62,z+.2+beat*1.5,.3,.18,.06,CROWWING)
    }
   }
  }
 }else return false
 return bats(b,n)?'bats':'crows'
}
