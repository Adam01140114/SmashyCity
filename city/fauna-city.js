// The city's animals - the first living things it has ever had (see city/fauna.js for the shape).
//
// Twelve zones in this world are city: Downtown, Old town, Sunset Strip, West End, Freight yards,
// Foundry Row, Civic Square, The Arcade, Old Quarter, Ironworks, Crown Heights and Airport. Every one
// of them is named in city/wildlife.js HOME with an EXPLICITLY EMPTY voice list - no bird, no cricket,
// nothing - and that was right as far as it went, because a dawn chorus over Downtown would be wrong.
// What came with it was that the city had nothing alive in it at all: no sound, and nothing to look
// at either, in the part of the world the player spends most of the game driving through. The country
// had six herds; the city had traffic and crowds, which are people and machines, and not one animal.
//
// So: a pigeon flock and a stray cat. They are the two a city actually has, and they are chosen as a
// PAIR because they read as opposites at the speed you pass them -
//
//   the pigeons are a GREY SCATTER THAT GOES UP. Nine of them on a pavement round a bin, shuffling
//   and pecking, and when a car is actually bearing down on them the whole flock leaves the ground
//   at once. That burst is the whole point of them and it is driven by a REAL CAR at a REAL DISTANCE
//   (see `closing` below) rather than being a loop that happens to play - if you never came near,
//   they would never once take off.
//
//   the cat is ONE ANIMAL, LOW AND FAST. A flash of it in the gap between two parked cars, tail up,
//   gone again. Where the flock is many and goes up, the cat is one and goes sideways.
//
// WHERE THEY GO, which is most of the work. A city chunk is a carriageway, a gutter, a kerb, a
// 4.28 m footway and a planted verge (city/terrain.js TERRAIN), and a pigeon flock on the carriageway
// is wrong in a way a flock round a bin is not. Rather than measure any of that out again - the
// lattice bends the roads, so a chunk's local coordinates are not its world ones - both animals are
// placed off ITEMS THE CHUNK ALREADY HAS, which carry their own world positions and are therefore
// right wherever the street has been bent to:
//
//   * the flock hangs off a `bin`. A bin is put by streetFurniture() in city/curb.js, 7.8 m in from
//     the chunk edge - which is to say on the footway, a metre back from the kerb - and it is only
//     ever put on an ordinary kerbed street: that function returns early on a landmark, an overpass,
//     the coast and a neighbourhood, and is not called at all on a highway deck, a lake, an airport
//     apron, a roundabout or the tutorial streets. So A BIN EXISTING IS THE WHOLE PREDICATE. It
//     proves a pavement, and it proves the pavement is the ordinary sort, which is more than a list
//     of zone names could prove and does not rot when the world gains another district.
//   * the cat hangs off two consecutive `curbCar`s with a real gap between them.
//
// Neither animal names a zone, for the reason in AGENTS.md: a rule written for one place is a rule
// written twice. What they name is a bin and a parked car, and a town anywhere in this world that
// grows a kerbed street with a bin on it gets pigeons without anybody coming back here.
// city/roadwidth.js and city/terrain.js: where the carriageway ends and the footway begins. Both are
// read inside the painter, never at the top of this file - see the note at the cat.
import {TERRAIN} from './terrain.js'
import {B} from './world.js'
const TAU=6.28318
const clamp=v=>v<0?0:v>1?1:v
const COAT=[0x6e757f,0x7f868f,0x5a6068,0x6e757f,0x8d939b,0xe6e4dd,0x6e757f,0x60666e,0x7a8089]
const NECK=[0x3f6f5c,0x5e4b74,0x4d535b,0x3f6f5c,0x565d66,0xcfccc4,0x5e4b74,0x3b4148,0x4d535b]
const CATS=[[0xb4713c,0xe4e0d6],[0x6f6a62,0x8d887e],[0x2b2b30,0xe4e0d6],[0x8a7256,0xb9ab93],[0x44484e,0x7d8187]]

// THE FLOCK'S ANCHOR. The first bin the chunk has that is still standing - a bin is `fragile` in
// city/destruction.js, so one that has been hit is `gone` and is no longer anything to gather round.
function binOf(b){
 for(const o of b.items||[])if(o.type==='bin'&&!o.gone)return o
 return null
}
// HOW FAR THE KERB IS FROM THE GAP, along the way the cat is going - asked of the ground, not of a
// ruler laid on the chunk's nominal square. Walks out from the gap in 25 cm steps until surface()
// stops calling it carriageway and returns that distance; `fallback` is the nominal subtraction, used
// when the caller has no world to ask or when the walk runs off the end of a chunk that is all road.
// Capped at 16 m, which is wider than any street section this world builds, so a chunk the walk
// cannot get off never spins.
const DRIVEN=new Set(['road','bridge'])
function kerbAt(g,gp,nx,ny,fallback){
 const w=g&&g.world
 if(!w||!w.surface)return Math.max(0,TERRAIN.kerb-fallback)
 for(let d=0;d<=16;d+=.25){
  const s=w.surface(gp.x+nx*d,gp.y+ny*d)
  if(s&&!DRIVEN.has(s))return d
 }
 return Math.max(0,TERRAIN.kerb-fallback)
}
// THE CAT'S GAP. Two parked cars next to each other with enough daylight between them to see an
// animal in. Kerb parking is laid down one side at a time in city/curb.js, so cars that are next to
// each other in the street are next to each other in b.items, and the first adjacent pair is the one
// used - not the best one, because `best` would move the cat the moment the world changed its mind
// about a car, and a cat that teleports down the street is worse than one in a duller gap.
//
// `gone` is deliberately NOT tested. A parked car you have driven away (game.js unpark) stops
// existing, and if that moved the gap the cat would jump across the street the first time somebody
// borrowed a Civic. The gap is a fact about where the chunk was BUILT, so it is read off the
// geometry and left alone.
function gapOf(b){
 let prev=null
 for(const o of b.items||[]){
  if(o.type!=='curbCar')continue
  if(prev){
   const dx=o.x-prev.x,dy=o.y-prev.y,d=Math.hypot(dx,dy)
   // the clear daylight, not the centres: a 5.4 m estate and a 4.5 m hatchback 6 m apart are nearly
   // touching, and `Math.max(w,l)` is the car's length because the two are swapped by which side of
   // the chunk it is parked on.
   const clear=d-(Math.max(prev.w,prev.l)+Math.max(o.w,o.l))/2
   // AND POINTING THE SAME WAY. Kerb parking is laid one side at a time, so the last car on the west
   // kerb and the first on the north kerb are next to each other in b.items too - and at a corner
   // those two can be 9 m apart, which clears the gap test and describes a DIAGONAL ACROSS THE
   // JUNCTION. A cat crossing that has no pavement at either end of it: "toward the middle of the
   // chunk" from the corner runs along the diagonal and leaves it standing in the carriageway. Two
   // cars parked on the same stretch of kerb face the same way to within a few hundredths of a
   // radian (city/curb.js gives them +-.039), so this is the test for being on one kerb.
   if(clear>1.35&&clear<6.5&&d>0&&Math.cos(o.dir-prev.dir)>.97)
    return {x:(o.x+prev.x)/2,y:(o.y+prev.y)/2,ux:dx/d,uy:dy/d,clear}
  }
  prev=o
 }
 return null
}
// HOW HARD A CAR IS BEARING DOWN ON A POINT, 0 to 1, and this is the one thing in the file worth
// reading twice.
//
// The obvious thing to burst the flock with is `s.hitNear`, which city/happenings.js has already
// worked out: is any car within 80 m of this chunk. IT IS FAR TOO COARSE TO USE ON ITS OWN, and
// using it would have quietly destroyed the whole animal. The player's own car is a threat, the
// street painter only reaches 125 m, and 80 m is most of that - so hitNear is TRUE for very nearly
// every chunk you are close enough to look at. A flock keyed on it would be in the air every single
// time you could see it, and in four hours of driving you would never once have seen pigeons standing
// on a pavement. The thing that makes the burst worth having is that most of the time it is not
// happening.
//
// So hitNear is used for what it is good for - deciding whether to bother looking at all, once per
// animal and not once per bird - and the distance below decides what the birds actually do. It is
// safe to early-out on: hitNear being false puts every threat at least 32 m from anywhere in the
// chunk (the test is a square 80 m either side of the chunk's near-edge midpoint, and a point in the
// chunk is at most 24 m off that midpoint across and 48 m along), which is beyond the widest trigger
// below.
//
// A TIME, NOT A DISTANCE. Pigeons do not measure metres, they measure how long they have got: a car
// at 30 m/s is a reason to leave from 28 m away and one at 8 m/s is not a reason until 16 m. Written
// as a distance instead, a fast car arrives before the flock has moved and a slow one clears the
// pavement from the far end of the street. (It also leaves the knock-down reachable - see below.)
function closing(s,g,x,y){
 if(!s.hitNear)return 0
 let worst=0
 for(const v of s.threats||[]){
  const d=Math.hypot(v.a.x-x,v.a.y-y)
  const reach=12+v.speed*.55
  if(d>reach)continue
  const k=1-d/reach
  if(k>worst)worst=k
 }
 return worst
}
// WHEN THE FLOCK LAST HAD A CAR ON TOP OF IT.
//
// Pigeons do not drop back onto the pavement the instant a car has gone past - they circle for a few
// seconds and come down again, and a flock that settled the moment the car was 29 m away instead of
// 28 would look like a switch rather than like birds. So the moment it was startled is remembered.
//
// This is LOCAL VISUAL STATE, exactly in the sense at the top of city/reactions.js - the same kind of
// record s.frights and s.struck already are, and kept the same way: thrown away when the session
// changes, and swept of anything too old to matter. It is kept on `g` rather than on the painter so
// split screen cannot disagree with itself about whether a flock is in the air; s.threats is filtered
// by each viewport's own focus, so a record per painter would have the birds up in one half of the
// screen and down in the other.
//
// It consumes nothing and decides nothing. Where the birds are with no car anywhere near is still
// purely the chunk hash and the clock, so a chunk that streams out and back comes back the same.
const SETTLE=3.1
function startled(g,key,t,hard){
 let m=g.pigeonUp
 if(!m||m.life!==g.life){m={life:g.life,at:new Map()};g.pigeonUp=m}
 const at=m.at
 // Only chunks a car has really been on top of ever get an entry, and one older than the settle is
 // of no further use - dropped on the way past, with a sweep behind it for the chunks that streamed
 // out while their flock was still in the air and never came back to drop their own.
 if(at.size>256)for(const [k,v] of at)if(t-v>SETTLE)at.delete(k)
 let was=at.get(key)
 if(was!=null&&(t-was<0||t-was>SETTLE)){at.delete(key);was=null}
 // IT LATCHES. Writing the moment down on every frame a car is in range - which is what the first
 // version did - pins "when it was startled" to "now" for as long as the car is there, so the age
 // below is always nought, and NOT ONE BIRD EVER LEAVES THE GROUND. It passed every count of chunks
 // and boxes while doing nothing whatsoever, which is the trap the whole of tools/faunasplit.mjs is
 // written about; tools/pigeons.mjs measures the height off the ground instead, and fails on it.
 //
 // So the startle is taken at the FIRST frame the car came into range and held, and only re-arms
 // once the flock is back down - a car that sits on top of them puts them up again, which is what
 // pigeons do.
 if(hard>0&&was==null){at.set(key,t);was=t}
 if(was==null)return -1
 return t-was
}

// CLAIMS: pigeons strayCat
// FLEES: pigeons - the flock goes up off the pavement when a car arrives, which is the whole
// point of putting pigeons in a city. The bird that is struck still goes through knocked().
//
// Disjoint on purpose - `n%3` gives the pigeons 0 and the cat 1, and leaves 2 with neither. A chunk
// draws ONE group, because the chain reports the name of what drew and two names cannot come back
// down one return; and a third of the city's streets having nothing on them is right anyway. An
// animal on every block is wallpaper.
export function cityFauna({s,g,b,n,G,t,x,y,plain,knocked,mod}){
 if(b.rural)return false
 const bin=n%3===0?binOf(b):null
 if(bin){
  // NINE PIGEONS ROUND THE BIN, and they are placed BETWEEN THE BIN AND THE MIDDLE OF THE CHUNK
  // rather than in a ring round it. That is the whole of how they stay off the road without
  // measuring the road: the carriageway is on the chunk-edge side of any street furniture and the
  // block is on the centre side, whichever way the lattice has bent the street, so walking inward
  // from a bin is walking further onto the pavement by construction. Out to 2.6 m inward puts the
  // far birds at about 10.4 m from the edge, which is still the footway (it ends at 11.13); the
  // 2.1 m they spread along the pavement can only cost about 0.65 m of that at the worst angle.
  //
  // THAT IS THE REASONING, AND THE RESULT IS MEASURED, because the reasoning is laid on the chunk's
  // nominal square and the world is not: tools/pigeons.mjs asks the world's own surface() where each
  // of the 3,483 birds in the city is standing, and gets 1,750 on grass, 1,381 on stone and 352 on
  // gravel - and not one on road, bridge or water. (Do not measure this off the chunk corner. The
  // alignment bends the streets, and on chunk 15,-13 of seed 413 the kerb has been shifted five
  // metres inward: a bin correctly 1.1 m behind its own kerb reads as 2.74 m from the nominal edge,
  // and the first version of this measurement called a perfectly placed flock a flock in the road.)
  const cx=b.x+24,cy=b.y+24
  let nx=cx-bin.x,ny=cy-bin.y
  const nl=Math.hypot(nx,ny)||1
  nx/=nl;ny/=nl
  const px=-ny,py=nx
  // How hard a car is on them NOW, and how long ago one was. The flock is one thing, so this is
  // asked once for the flock and not once for each bird.
  const hard=closing(s,g,bin.x+nx*1.5,bin.y+ny*1.5)
  const age=startled(g,b.id,t,hard)
  for(let i=0;i<9;i++){
   const q=(n+i*37)%97
   const along=.45+(q%8)*.27                      // 0.45 .. 2.34 m in off the bin, onto the footway
   const across=((q%13)-6)*.35                    // +- 2.1 m along it
   const bx=bin.x+nx*along+px*across
   const by=bin.y+ny*along+py*across
   const h=G(g.seed,bx,by)
   const col=COAT[(n+i*5)%COAT.length],neck=NECK[(n+i*5)%NECK.length]
   // THE RIPPLE. The flock does not leave as one block - the bird nearest the car goes, and the rest
   // follow over about a third of a second. Keyed on how far in off the kerb it is, so the burst
   // travels across the flock away from the road, which is the direction the danger came from.
   const lag=(2.34-along)*.11+(q%5)*.016
   const own=age<0?-1:age-lag
   // UP AND BACK DOWN IN ONE ARC. Peak 3.4 m, about a second and a half in - high enough to clear
   // the car, low enough that the whole thing is over in the three seconds a flock takes to settle.
   const lift=own<=0||own>=SETTLE?0:Math.sin(own/SETTLE*Math.PI)*3.4
   // ...and outward, away from the middle of the flock, so they scatter rather than going up a lift
   // shaft. The fastest part of the climb is the fastest part of the scatter.
   const out=lift*.42
   // outward from the middle of the flock, which is the bin and a metre and a half of pavement
   const ex=px*across+nx*(along-1.4),ey=py*across+ny*(along-1.4)
   const el=Math.hypot(ex,ey)||1
   const ax=bx+ex*out*.6+.035*Math.sin(t*.9+i*2.1)
   const ay=by+ey*out*.6+.035*Math.cos(t*1.1+i*1.7)
   // WHICH WAY THE BIRD IS POINTING, and this is not a detail. A head in front and a tail behind is
   // the entire difference between three boxes that read as a bird and three boxes that read as a
   // lump of grit: the first version of this stacked the body, the head and the tail on ONE POINT,
   // and drew nine featureless blobs that every count, height and surface test in tools/pigeons.mjs
   // was perfectly happy with. Settled, each bird faces its own way off the chunk hash, because a
   // flock all facing the same way is a parade. Flying, it faces the way it is escaping.
   const fa=lift>0?Math.atan2(ex/el,ey/el):(q%16)/16*TAU
   const fx=Math.sin(fa),fy=Math.cos(fa)
   const lay=(X,Y,z,ww,l,d,c)=>s.box(X,Y,z,ww,l,d,c,-fa)
   // A BIRD ON THE GROUND CAN BE RUN OVER, AND ONE IN THE AIR CANNOT. 0.75 m is a car's bonnet: below
   // it the knock-down applies, above it the bird is over the roof and nothing can touch it.
   //
   // This is reachable, and that took arranging. reactions.js only strikes at over 7 m/s, and a car
   // doing 7 m/s trips the trigger above at 16 m - eleven lifetimes for a pigeon. But the trigger is
   // a TIME, so a car at 25 m/s only trips it at 26 m, which it covers in a second, and a second in
   // the flock has the near birds barely a metre up. Come at them fast and you will get one; creep up
   // on them and they are gone before you arrive. Which is the right way round.
   const put=lift<.75?(knocked(s,g,b.id+'/pigeon'+i,ax,ay,h)||lay):lay
   const down=put!==lay
   const z=down?h:h+lift
   // PECKING, which is what a settled pigeon does and the only thing that makes nine grey boxes read
   // as alive. abs-sine so the head snaps down and comes back up rather than swinging like a pendulum.
   const peck=(lift>0||down)?0:Math.abs(Math.sin(t*2.3+i*1.9))
   put(ax,ay,z+.115,.15,.235,.13,col)                                  // the body
   put(ax+fx*.135,ay+fy*.135,z+.185-peck*.095,.1,.095,.1,neck)         // the head, in the grit or up
   put(ax-fx*.155,ay-fy*.155,z+.125,.105,.15,.045,col)                 // the tail, a flat fan behind
   if(lift>.2&&!down){
    // THE WINGS, which only exist while it is flying - a folded wing is part of the body at this
    // size. Beating hard on the way up and gliding on the way down, which is the difference between
    // a bird that is escaping and one that is coming back.
    const beat=Math.sin(t*(own<SETTLE*.5?19:7)+i*2.4)*.13
    for(const d of [-1,1])
     s.box(ax-fy*d*.18,ay+fx*d*.18,z+.17+beat,.2,.12,.035,col,-fa)
   }
  }
  return 'pigeons'
 }
 const gp=n%3===1?gapOf(b):null
 if(gp){
  // THE CAT CROSSES THE GAP, and the gap is the point: you see it for about a second, framed between
  // two parked cars, and then you have gone past. It runs INWARD AND OUTWARD across the kerb rather
  // than along the street - out of the gap onto the footway and back down to the kerb line - because
  // that is the journey the gap is for. A cat walking down the middle of the parking lane would be
  // hidden by the cars for all of it.
  //
  // Which way is the pavement: the same construction the flock uses, the middle of the chunk.
  //
  // HOW FAR IN THE PAVEMENT IS, AND WHY IT IS NO LONGER A 3.1. It used to read "the cars are parked
  // at 5.5 m off the chunk edge and the footway starts at 6.85, so 3.1 m inward from the gap is
  // squarely on it" - two measurements and a subtraction, written down as its answer. The carriageway
  // then went from 6.6 m of half width to 9.9 (city/roadwidth.js). The footway went with it, to
  // 10.15; the 3.1 did not, so the far end of the cat's crossing - the end that is MEANT to be
  // pavement, the reason it can afford to go in the road at all - landed at 8.6 m from the chunk
  // edge, which is now tarmac. tools/pigeons.mjs caught it: "the stray cat in 20,23 (Downtown) is
  // standing on road at the point in its cycle where it is meant to be back on the pavement".
  //
  // AND IT IS NOT A SUBTRACTION OFF THE CHUNK EITHER, which was the first repair and was wrong for a
  // reason worth keeping: TERRAIN.kerb + footway*.4 - (how far the gap is in from the chunk edge) is
  // right in NOMINAL coordinates and the streets are not nominal. The lattice bends them - chunk
  // -10,15 of seed 413 has its kerb 1.6 m further in than the square says and tools/pigeons.mjs's own
  // header records one shifted five metres - so that expression put the cat 21 cm short of a kerb it
  // thought it had cleared by 1.7 m. A bend is not a cat in the road, and a ruler laid on the chunk
  // cannot tell the two apart.
  //
  // SO THE GROUND IS ASKED. Walk out from the gap along the normal until surface() stops saying road,
  // and then go a third of a pavement further, so the cat stands on the footway rather than teetering
  // on the kerb stone. This is what city/fauna-arctic.js, fauna-coast.js and fauna-birds.js all
  // already do for the same reason - "g.world.surface(x,y) has to say snow", never the zone name and
  // never a ruler - and it costs 0.36 us a probe, measured. With no world to ask (a caller that has
  // not got one) it falls back to the nominal subtraction, which is still better than a constant.
  //
  // (TERRAIN and B are read HERE, inside the painter, and not at the top of the file. This module is
  //  reached through city/world.js's import cycle, so a module-body const that read either would be
  //  in its temporal dead zone depending only on load order - city/icefishing.js was written that way
  //  for ten minutes today and died on "Cannot access 'B' before initialization".)
  const cx=b.x+24,cy=b.y+24
  let nx=cx-gp.x,ny=cy-gp.y
  const nl=Math.hypot(nx,ny)||1
  nx/=nl;ny/=nl
  const lx=gp.x-b.x,ly=gp.y-b.y
  const PAVE=Math.max(1.4,kerbAt(g,gp,nx,ny,Math.min(lx,B-lx,ly,B-ly))+TERRAIN.footway/3)
  // The cycle. Twenty-one seconds, offset by the chunk hash so no two cats in sight of each other
  // are doing the same thing: sits on the pavement, darts down to the kerb, crouches there watching
  // the road, bolts back.
  //
  // THE DART IS A SPEED, NOT A DURATION, and that is the other thing the 3.1 was hiding. It was
  // "0.55 s for 3.1 m - 5.6 m/s, which is a bolt and not a walk", so the half-second was the shipped
  // number and the speed was the reason for it. With the distance derived, a fixed half-second would
  // make the cat cross whatever the pavement happens to be at in half a second - 11.6 m/s on today's
  // road, which is a cat fired out of something. Hold the speed and let the clock follow.
  const DOWN=PAVE/5.64, UP=PAVE/6.2          // m/s: a bolt down to the kerb, and a shade quicker back
  const p0=7.4, p1=p0+DOWN, p2=p1+4.35, p3=p2+UP
  const ph=mod(t*1+n%21,21)
  let along,run=0
  if(ph<p0){along=PAVE}
  else if(ph<p1){const k=(ph-p0)/DOWN;along=PAVE*(1-k);run=1}          // down to the kerb
  else if(ph<p2){along=0}                                              // crouched at the kerb line
  else if(ph<p3){const k=(ph-p2)/UP;along=PAVE*k;run=1}                // and back
  else along=PAVE
  // BOLTING FOR THE PAVEMENT. Not a switch and not a timer - the cat's distance off the kerb is bent
  // toward safety in proportion to how hard a car is actually bearing down on it, using the same
  // reading the flock uses. Drive up slowly and it holds its ground at the kerb; come at it and it
  // is back on the footway before you arrive. Continuous, so it slides rather than teleporting, and
  // it creeps back out behind you.
  const hard=closing(s,g,gp.x,gp.y)
  if(hard>0){const flee=clamp(hard*1.6);along=along+(PAVE-along)*flee;if(flee>.25)run=1}
  const bx=gp.x+nx*along,by=gp.y+ny*along
  const hg=G(g.seed,bx,by)
  // The body points the way it is going. `yaw` is negated because the painter's rotation runs the
  // other way round from a world heading (city/streets.js box(), same as a car's own lamps), and it
  // goes through s.box's eighth argument - which is why the fallback put here is a local one rather
  // than the context's `plain`, which only forwards seven. A KNOCKED cat loses the yaw, because
  // knocked() forwards seven too; its boxes are still in the right places, and a cat that has just
  // been hit by a car is tumbling rather than pointing anywhere in particular.
  const yaw=-Math.atan2(nx,ny)
  const lay=(a,v,z,w,l,d,c)=>s.box(a,v,z,w,l,d,c,yaw)
  const put=knocked(s,g,b.id+'/cat',bx,by,hg)||lay
  const down=put!==lay
  const [fur,bib]=CATS[n%CATS.length]
  // A TROT, and a crouch when it is not moving. A cat waiting at a kerb is almost flat to the ground;
  // a cat crossing stands up on its legs. The 3.5 cm between the two is most of what says which it is.
  const gait=run&&!down?Math.sin(t*13+n%7):0
  const z=hg+.18-(run||down?0:.035)
  // across the direction of travel, for the ears, the legs and the tail's flick
  const ox=-ny,oy=nx
  put(bx,by,z,.16,.46,.15,fur)                                        // the body, long and low
  put(bx+nx*.2,by+ny*.2,z+.02,.15,.14,.14,fur)                        // the shoulders
  put(bx+nx*.3,by+ny*.3,z+.085,.125,.13,.125,fur)                     // the head
  put(bx+nx*.37,by+ny*.37,z+.05,.075,.055,.06,bib)                    // a pale muzzle
  for(const d of [-1,1])
   put(bx+nx*.29+ox*d*.055,by+ny*.29+oy*d*.055,z+.175,.045,.04,.07,fur)   // two ears, which is a cat
  // THE TAIL UP. At forty metres a second this is the whole animal: a low streak with a vertical line
  // on the back of it. Straight up off the rump while it waits, streamed out flat behind it as it
  // bolts - and flat on the ground with the rest of it once a car has had it.
  if(run||down){
   put(bx-nx*.3,by-ny*.3,z+.01,.055,.3,.055,fur)                      // streamed out behind
   put(bx-nx*.52,by-ny*.52,z+.03,.05,.16,.05,bib)
  }else{
   const flick=Math.sin(t*1.7+n%11)*.045
   put(bx-nx*.26,by-ny*.26,z+.12,.055,.08,.22,fur)                    // straight up off the rump
   put(bx-nx*.26+ox*flick,by-ny*.26+oy*flick,z+.3,.05,.05,.17,bib)
  }
  for(const d of [-1,1])for(const k of [-1,1]){
   const swing=gait*k*.05
   put(bx+nx*(k*.17+swing)+ox*d*.058,by+ny*(k*.17+swing)+oy*d*.058,hg+.055,.05,.06,.115,fur)
  }
  return 'strayCat'
 }
 return false
}
