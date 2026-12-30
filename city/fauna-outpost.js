// THE OUTPOST: a guard dog patrol on the military wire, and a jackrabbit on dry open ground.
// (See city/fauna.js for the shape of a fauna file and city/fauna-herds.js for the worked example.)
//
// These two are in one file because they are the same problem seen from both ends: the two families
// of zones that had nothing alive in them. The military family - Army base, Solar farm, Training
// ground, Rail line - had NOTHING, not one animal, and city/wildlife.js gives 'Army base' an empty
// voice list on top of that, so it is silent as well as empty. The candy family had the bouncing
// gummy bears on one chunk in four (`sweets` in fauna-herds.js, n%4===2) and nothing else at all.
//
// They are also deliberately opposite in the way they read, because two animals that move alike are
// one animal drawn twice:
//
//   THE PATROL IS THE ONLY DELIBERATE THING IN THIS WORLD. Everything else alive out here wanders -
//   the deer bolt, the cattle graze, the gummy bears bounce off a hash. Two dogs walking a straight
//   line at a fixed pace, turning at the same two posts every time, is the one living thing in the
//   game that looks like it was TOLD to be there. That is the whole point of it: you read "somebody
//   runs this place" off the fact that the animals are on a timetable.
//
//   THE JACKRABBIT IS STILLNESS AND THEN A BANG. It sits so completely still that it reads as a
//   rock with ears, for seven and a half seconds, and then crosses thirty metres in two. Nothing
//   else here has a top speed. A herd that is always moving is wallpaper after the third one; a
//   thing that is motionless until it is not makes you look twice at the next one.
//
// WHERE THEY LIVE, AND THE NEAR MISSES LEFT OUT.
//
// The dogs walk A FENCE THAT IS ACTUALLY THERE. This is the part worth copying: the patrol does not
// assume a fence at a remembered offset, it READS b.items and walks the run it finds. The military
// country has two different chain-links in it and they run along different axes - world.js puts four
// 3 m `mesh` panels across an Army base at local v=8.6 (a run along X), and city/verge.js edges every
// military road with up to five 6 m `wirefence` sections at a fixed X (a run along Y). An offset
// written down from one of them is wrong about the other, and both get moved the moment somebody
// re-lays a verge. So: find the longest co-linear run of one kind of fence in the chunk, work out
// which way it points, and walk THAT. A chunk whose fence did not survive `clear()` - verge.js drops
// a section that would land on something - simply has no patrol, which is correct: no wire, no beat.
//
// The jackrabbit lives IN BOTH the desert and candy country, which wants a reason:
//   * The desert is where a black-tailed jackrabbit actually lives - dry, open, sparse ground with
//     nothing to hide behind, which is exactly why the animal is built the way it is. Left out:
//     'Western town', which is a town (and has the tied horses), and 'Oasis', which is a pond with
//     palms round it - a hare is the animal of the ground with no water on it.
//   * Candy country gets one because those zones have exactly one animal, on one chunk in four, and
//     it is a bouncing rubber bear. A plain sandy hare is the one ORDINARY living thing in a
//     landscape made entirely of confection, and the contrast is the joke - it reads as real
//     precisely because nothing around it does. Left out: 'Chocolate river' (water) and
//     'Gingerbread town' (a town, with houses and streets; the hare wants the open ground between
//     them). It is the same hare in both, not a candy-coloured one: the moment you sugar it the
//     joke is gone.
//
// NOT COLLIDING WITH THE GUMMY BEARS OR THE CAMELS. The chain asks fauna-herds.js first, so a chunk
// both files accept is a chunk this file silently never draws in. `sweets` is n%4===2 over the candy
// zones and `caravan` is n%5===2 over the sandy ones, so the hare takes n%4===0 in candy and
// n%5===3 in the desert - different residues of the same moduli, which cannot overlap at all rather
// than merely usually not overlapping.
import {CANDIES,DESERTS,MILS} from './world.js'

// ---------------------------------------------------------------------------------------------
// THE PLACE
// ---------------------------------------------------------------------------------------------
// Anything a car can be on, or that is not ground at all. Same list the herds use, so an animal
// added here is off the same things they are off.
const open=b=>!b.hw&&!b.hw2&&!b.over&&!b.lake&&!b.trail

// Chain-link, both kinds. Grouped by type below rather than mixed, because `mesh` runs across the
// chunk and `wirefence` runs up it - averaging the two gives a line that is in neither of them.
const WIRE=['wirefence','mesh']

// The fence this chunk's dogs walk, or null. Returns where it starts and ends ALONG its own axis,
// which way that axis points, and which side of it the inside of the chunk is on.
//
// Two sections minimum. One lone panel is not a fence line - it is a panel, and a patrol pacing a
// three-metre beat in front of it looks like a bug rather than like a guard dog.
// (NOT exported: tools/faunasplit.mjs takes the file's first `export function` as the painter, and
// a second export above it makes the check report the wrong name as missing from CHAIN. The patrol
// is tested through the painter itself, which is the better test anyway - it asks whether the DOGS
// came out beside a real fence, not whether a helper agrees with itself.)
function fenceRun(b){
 let best=null
 for(const type of WIRE){
  const all=(b.items||[]).filter(o=>o.type===type)
  if(all.length<2)continue
  // Which way a section points is read off its own footprint - long side along the run - rather
  // than from a table of what each fence type happens to be today.
  const alongY=all[0].l>all[0].w
  const A=o=>alongY?o.y:o.x, C=o=>alongY?o.x:o.y, L=o=>alongY?o.l:o.w
  // Co-linear only: everything within a metre of the first section's cross-axis position. A run
  // and a stray panel somewhere else in the chunk are not one fence, and stretching the line to
  // reach the stray walks the dogs across open ground.
  const cross=C(all[0])
  const f=all.filter(o=>Math.abs(C(o)-cross)<1).sort((p,q)=>A(p)-A(q))
  if(f.length<2)continue
  // CONTIGUOUS, not the outer hull of whatever is left. verge.js drops any section that `clear()`
  // says would land on something, so a chunk can quite ordinarily hold section 0 and section 3 and
  // nothing in between - and the hull of those two is a 24 m "fence" with thirteen metres of open
  // air down the middle of it. Measured, that is not hypothetical: Training ground -31,-47 in seed
  // 413 is exactly that chunk, and the first version of this walked its dogs up and down the gap.
  // So the run breaks wherever two sections do not touch, and the longest unbroken piece wins.
  const GAP=1
  let runLo=A(f[0])-L(f[0])/2, runHi=A(f[0])+L(f[0])/2, lo=runLo, hi=runHi
  for(let k=1;k<f.length;k++){
   const a=A(f[k])-L(f[k])/2, z=A(f[k])+L(f[k])/2
   if(a-runHi<=GAP)runHi=Math.max(runHi,z)
   else{runLo=a;runHi=z}
   if(runHi-runLo>hi-lo){lo=runLo;hi=runHi}
  }
  if(!(hi-lo>8))continue                              // shorter than two sections: not a beat
  if(!best||hi-lo>best.hi-best.lo)best={alongY,lo,hi,cross,n:f.length,type}
 }
 if(best){
  // Which way is "inside"? Towards the middle of the chunk, because that is the side of the wire
  // the thing being guarded is on. A dog pacing the OUTSIDE of a perimeter is a stray.
  const mid=best.alongY?b.x+24:b.y+24
  best.inward=best.cross>mid?-1:1
 }
 return best
}

// One military chunk in two is walked. Every one of them would be wallpaper - the point of a patrol
// is that it is a thing somebody decided to post, so some fences have one and some do not - and
// none of them would be the family going back to having nothing.
const patrol=(b,n)=>MILS.includes(b.zone)&&open(b)&&n%2===0

// Dry open ground: the desert minus the town and minus the water. See the essay above.
const DRY=z=>DESERTS.includes(z)&&z!=='Western town'&&z!=='Oasis'
// Candy country minus the river and minus the town.
const SWEET=z=>CANDIES.includes(z)&&z!=='Chocolate river'&&z!=='Gingerbread town'
// THE DESERT'S HASH SLOTS, AND WHY THIS ONE IS 4.
//
// n%5 in the dry country is now: 1 coyote, 2 camels, 3 roadrunner, 4 jackrabbit. This started at 3,
// which was free when it was written and was not by the time the branch landed - the desert agent
// had taken n%5===3 for the roadrunner in a file this one never saw. The chain is asked in order
// and the desert file is earlier, so six of the nine qualifying chunks went to the roadrunner and
// the jackrabbit drew in NONE of the 2,809 chunks swept. tools/faunasplit.mjs named it.
//
// That is the standing hazard of several people adding animals at once, and the reason the slots
// are listed here rather than left to be rediscovered: a residue is a shared resource.
// n%4===0 in candy country is still free - the gummy bears are on n%4===2.
const jackrabbit=(b,n)=>open(b)&&((DRY(b.zone)&&n%5===4)||(SWEET(b.zone)&&n%4===0))

// ---------------------------------------------------------------------------------------------
// THE BEAT
// ---------------------------------------------------------------------------------------------
// One pace for every patrol in the world - 1.3 m/s, which is a dog walking a man's walking speed -
// so the beat is a property of the FENCE's length and nothing else. That is what "always the same
// beat" has to mean to be worth anything: two patrols on two different fences are recognisably the
// same animal doing the same job, and a 30 m run takes 46 s to walk twice and a 12 m run takes 18.
const PACE=1.3
const TURN=1.6          // how far off each end post they turn, so they never walk into one
const LEAD=1.9          // how far the second dog trails the first, in metres down the line

// Where a dog is on the line at time t: a triangle wave in METRES, not in phase, so the pace is the
// pace whatever the fence's length. Returns the distance along and which way it is facing.
const beat=(lo,hi,t)=>{
 const span=Math.max(1,hi-lo)
 const u=((t*PACE)%(span*2)+span*2)%(span*2)
 return u<span?{a:lo+u,fwd:1}:{a:hi-(u-span),fwd:-1}
}

// Colours. A German shepherd is a tan dog with a black saddle over it, and that two-tone is most of
// what you read at forty metres - a one-colour dog of this size is a sheep's shadow.
const TAN=0xa97a42, SADDLE=0x2a2724, MUZZ=0x1b1815, PAW=0x8e6534
// The hare: sandy grey-brown with a pale underside and a BLACK tail and ear tips, which is the
// black-tailed jackrabbit and is also the only high-contrast thing on it.
const FUR=0x9c8a6e, PALE=0xd3c8b0, TIP=0x2b2621

// CLAIMS: guardDogs jackrabbit
//
// Returns the NAME of what it drew - see city/fauna.js and tools/faunasplit.mjs for why a boolean
// is not enough.
export function outpostFauna({s,g,b,n,G,t,x,y,plain,knocked,mod}){
 if(patrol(b,n)){
  const f=fenceRun(b)
  if(!f)return false                                  // no wire in this chunk: no patrol. Honest.
  // Axis helpers, so the whole dog is written once in "along the fence / across it" terms and works
  // on a run pointing either way. No yaw: knocked() hands back a put() that takes seven arguments,
  // so an animal drawn with a yaw loses its knock-down, and being driven through without falling
  // over is the one thing this game must never do.
  const P=(a,c)=>f.alongY?[c,a]:[a,c]
  const S=(along,across,up)=>f.alongY?[across,along,up]:[along,across,up]
  const lo=f.lo+TURN, hi=f.hi-TURN
  const walk=beat(lo,hi,t+n%37)                       // offset per chunk: two patrols are not in sync
  for(let i=0;i<2;i++){
   // Both dogs off ONE beat, so they are always facing the same way and always the same distance
   // apart. Two separate triangle waves put them nose to nose at every turn, which read as two
   // strays meeting rather than as a patrol.
   const a=Math.max(lo,Math.min(hi,walk.a-walk.fwd*i*LEAD))
   const c=f.cross+f.inward*(1.5+i*1.25)              // staggered off the wire, not in single file
   const [px,py]=P(a,c)
   const h=G(g.seed,px,py)
   const put=knocked(s,g,b.id+'/guardDog'+i,px,py,h)||plain
   const down=put!==plain
   const fwd=walk.fwd
   // A trot: the diagonal pairs swing against each other. Stops dead when it has been hit.
   const step=down?0:Math.sin(t*5.3+i*2.1)*.13
   const bob=down?0:Math.sin(t*5.3+i*2.1)*.015
   const at=(dAlong,dAcross)=>P(a+fwd*dAlong,c+dAcross)
   const box=(dAlong,dAcross,z,along,across,up,col)=>{
    const [bx,by]=at(dAlong,dAcross),[w,l,d]=S(along,across,up)
    put(bx,by,h+z,w,l,d,col)
   }
   // The body in two blocks: the chest high and the hindquarters lower, which is the sloping back
   // that says German shepherd and not labrador. One block would be a loaf.
   box(.28,0,.50+bob,.56,.36,.34,TAN)                 // chest and shoulders, the high end
   box(-.30,0,.44+bob,.52,.33,.30,TAN)                // hindquarters, dropping away
   box(-.02,0,.68+bob,.95,.34,.10,SADDLE)             // the black saddle over the whole length
   box(.46,0,.68+bob,.26,.26,.30,TAN)                 // the neck, carried up
   box(.60,0,.86+bob,.30,.24,.22,TAN)                 // the head
   box(.80,0,.82+bob,.26,.14,.12,MUZZ)                // the long dark muzzle, pushed forward
   for(const d of [-1,1]){
    box(.56,d*.10,1.02+bob,.07,.08,.22,TAN)           // the ears, erect and pointed - the one
                                                      // silhouette nothing else out here has
    box(.30+step,d*.14,.17,.12,.13,.34,PAW)           // front legs, swinging
    box(-.26-step,d*.14,.17,.12,.13,.34,PAW)          // back legs, swinging the other way
   }
   box(-.62,0,.38,.40,.11,.11,SADDLE)                 // the tail, carried LOW and sloping down -
   box(-.84,0,.24,.28,.10,.10,SADDLE)                 // a tail up over the back is a husky
  }
  return 'guardDogs'
 }
 if(jackrabbit(b,n)){
  // ONE animal. A hare is not a herd: there is one of it, it is alone, and the aloneness is part of
  // what it is - five of these bounding across together would be rabbits, which is a different and
  // much less interesting animal.
  //
  // The loop is a closed circuit, so it never teleports: sit at A, cross to B, sit at B, cross back.
  // 7.4 s of absolute stillness against 2.0 s of 15 m/s, which is a real jackrabbit's top speed and
  // close enough to the car's that you understand immediately why it can afford to sit there.
  const REST=7.4, DASH=2.0, LEG=REST+DASH, LOOP=LEG*2, RUN=30
  const ang=(n%8)*Math.PI/4                           // which way its thirty metres runs
  const cx=x, cy=y+24                                 // the middle of the chunk
  const ax=cx-Math.cos(ang)*RUN/2, ay=cy-Math.sin(ang)*RUN/2
  const bx2=cx+Math.cos(ang)*RUN/2, by2=cy+Math.sin(ang)*RUN/2
  const u=mod(t+n%19,LOOP)
  const leg=u<LEG?0:1, w=u-leg*LEG
  const from=leg?[bx2,by2]:[ax,ay], to=leg?[ax,ay]:[bx2,by2]
  const running=w>=REST
  const p=running?(w-REST)/DASH:0
  const px=from[0]+(to[0]-from[0])*p, py=from[1]+(to[1]-from[1])*p
  // Six long low bounds over the thirty metres. abs(sin) so it LANDS between them rather than
  // floating - the contact is what makes the speed read.
  const lift=running?Math.abs(Math.sin(p*Math.PI*6))*.52:0
  const h=G(g.seed,px,py)
  const put=knocked(s,g,b.id+'/jackrabbit',px,py,h)||plain
  const down=put!==plain
  const z=h+(down?0:lift)
  // Which way it is pointing, to within the four quadrants - no yaw (see the dogs above), so the
  // body is simply drawn longer along whichever axis it is travelling down.
  const ew=Math.abs(Math.cos(ang))>Math.abs(Math.sin(ang))
  const fx=ew?Math.sign(to[0]-from[0])||1:0, fy=ew?0:Math.sign(to[1]-from[1])||1
  const L=(along,across)=>ew?[along,across]:[across,along]
  // Sitting: crouched, high at the haunches, ears straight up. Running: stretched out, ears back.
  // A jackrabbit lays its ears flat along its back at speed, and that one change is the clearest
  // way to tell the two states apart from a moving car.
  const [bw,bl]=L(.62,.34)
  put(px,py,z+.21,bw,bl,.26,FUR)                      // the body, long and low
  put(px-fx*.06,py-fy*.06,z+.10,bw*.9,bl*.86,.12,PALE)// the pale underside
  put(px+fx*.30,py+fy*.30,z+.30,...L(.24,.22),.20,FUR)// the shoulders and head, forward
  put(px+fx*.44,py+fy*.44,z+.27,...L(.18,.14),.12,PALE)// the face
  // THE EARS. Enormous on purpose: 42 cm of ear on a 62 cm animal, which is out of all proportion
  // and is exactly what a black-tailed jackrabbit looks like. They are the whole silhouette - take
  // them off and this is a lump of sand. Up when it is still, flat along its back when it runs.
  for(const d of [-1,1]){
   const twitch=(running||down)?0:(mod(t*1.9+d+n%7,6)<.5?-.07:0)
   if(running){
    const [ew_,el]=L(.40,.09)
    put(px-fx*.16,py-fy*.16,z+.40,ew_,el,.09,FUR)     // laid back over the shoulders
    put(px-fx*.34,py-fy*.34,z+.40,...L(.10,.08),.08,TIP)
   }else{
    const [ew_,el]=L(.09,.08)
    put(px+fx*.24+(ew?0:d*.07),py+fy*.24+(ew?d*.07:0),z+.56+twitch,ew_,el,.42,FUR)
    put(px+fx*.24+(ew?0:d*.07),py+fy*.24+(ew?d*.07:0),z+.76+twitch,ew_,el,.10,TIP)
   }
  }
  // The black tail it is named for, and the long back legs folded under it.
  put(px-fx*.34,py-fy*.34,z+.22,...L(.14,.12),.14,TIP)
  for(const d of [-1,1])
   put(px-fx*.14+(ew?0:d*.15),py-fy*.14+(ew?d*.15:0),z+.09,...L(.26,.10),.18,FUR)
  return 'jackrabbit'
 }
 return false
}
