// SMALL MAMMALS - the ten things under a foot tall (see city/fauna.js for the shape of a fauna file).
//
// Everything alive in this world up to now has been BIG: a deer, a cow, a camel, a boar, a wolf, a
// moose. The one exception, the stray cat, is in the city. So the whole of the country was animals
// you read as a silhouette against the sky, and the thing that actually lives in a hedge, a verge, a
// wood floor or a river bank - which is most of what is really out there - was missing entirely.
//
// A SMALL ANIMAL IS A DIFFERENT DRAWING PROBLEM FROM A BIG ONE, and this is the part worth reading
// before adding an eleventh. A rabbit is 25 cm long. At 40 m/s, 25 cm of brown on brown grass is
// nothing at all - it is not a small animal, it is no animal. The deer get away with being plain
// because they are 1.3 m tall and they move across your field of view. These cannot. So every one of
// the ten below is built round ONE thing that is bigger than the animal:
//
//   rabbit    FIVE of them, and one sitting bolt upright as a sentinel. The group is the silhouette.
//   squirrel  the TAIL, arched right over its back - 30 cm of animal under 40 cm of plume.
//   hedgehog  the SPINES, a field of upright spikes, and it CURLS INTO A BALL as a car arrives.
//   badger    the BLACK AND WHITE STRIPED HEAD, which is the most contrasty thing in the countryside.
//   weasel    the BOUND - the back humps right over, so it reads as a thing flowing through grass.
//   marmot    it STANDS UP ON A ROCK. The only animal in this world that is on top of something.
//   raccoon   the RINGED TAIL and the black mask, and it is up on its hind legs on a bin.
//   opossum   it PLAYS DEAD. Keels over stiff on its side as you arrive and gets up as you leave.
//   otter     THREE in a line going into the water, and one stood up periscoping behind them.
//   beaver    it is CARRYING SOMETHING - a cut branch as long as itself. Nothing else here carries.
//
// None of the ten is a lone brown lump on the ground, and that is not a style preference: a lone
// brown lump is the failure mode of every small animal, and no count of boxes or colours will ever
// tell you that you have drawn one.
//
// -------------------------------------------------------------------------------------------------
// THE RESIDUE LEDGER. A HASH RESIDUE IS A SHARED RESOURCE.
//
// `n%m===r` is not a private choice. The chain in city/fauna.js asks the files in order and the first
// to return a name wins, so picking a residue another file already owns in a zone you share means
// your animal draws in NONE of those chunks, with every check in the repository green - that is
// written up in fauna-herds.js about the panda and in fauna-woods.js about the boar.
//
// THESE TEN WERE WRITTEN TWICE, and the second time is the lesson. The first set of residues was
// chosen against the twelve fauna files that existed that morning and measured at 42 rabbit chunks,
// 38 weasel, 40 hedgehog. By the time the branch was rebased, TWO MORE FILES HAD LANDED - ten insects
// and ten birds - and the same residues were worth 10 rabbit, 1 weasel, 10 hedgehog. The insects
// alone take ten of eleven residues across meadow and wood country (`n%11===1,3,4,5,6,7,8,9,10`),
// and the birds take three of eight across the farmland. Nothing failed. Every check was green at
// both counts, because "the predicate accepts this chunk" and "this file is the one that gets it"
// are different questions and only faunasplit's per-claim tally asks the second - and a claim that
// has fallen from 38 chunks to 1 is still a claim that drew.
//
// So these were not re-guessed, they were SEARCHED: tools-side, every residue of every modulus from
// 3 to 13 was counted against the whole chain as it actually stands, over the 2,809 chunks of seed
// 413, asking how many chunks each would really yield once the fourteen files ahead of this one had
// taken theirs. What follows is that search's answer, and the count beside each is measured, not
// hoped for. **If another fauna file lands after this one, run that search again before believing
// any number in this header.**
//
//   animal     residue     zones                                                   chunks in seed 413
//   weasel     n%4===2     Fields, Orchards, Castle, Village, Tulip fields, Airport        19
//   rabbit     n%4===0     Fields, Orchards, The Heights, Airport                          14
//   hedgehog   n%3===0     The Heights, Pine forest, Village, Orchards                     12
//   badger     n%3===1     Oak wood, Cathedral Woods, Redwood Hollow, Amber Falls,
//                          Lupine Valley                                                   29
//   otter      n%5===2     Lake, Alder Lake, Glasswater Falls, Amber Falls, River,
//                          Grand canal                                                     29
//   beaver     n%5===1     the same six                                                    14
//   squirrel   n%3===2     Oak wood, Pine forest, and the four scenic valleys              22
//   marmot     n%3===0     Snowcap Divide, Fernwood, Cedar Pass, Copper Gorge,
//                          Heron Summit                                                    32
//   raccoon    n%9===8     every city street with a bin on it                              95
//   opossum    n%9===5     the same                                                        98
//
// Four things in that table are not obvious:
//
//   * THE TEN DO NOT CONTEST EACH OTHER EITHER. Two of this file's own predicates accepting one
//     chunk is the same bug as two files doing it - the second branch silently never draws - so the
//     dispatch at the bottom of this file is in SCARCITY ORDER, weasel first and the two city
//     animals last, and the counts above are measured with that order in place. Where two of these
//     do overlap (rabbit and hedgehog both reach The Heights, on mod 4 and mod 3, so one chunk in
//     twelve) the earlier one wins and the later one's count already has the loss in it.
//   * THE CITY PAIR IS INSIDE THE CAT'S OWN RESIDUE CLASS, deliberately. n%9===8 and n%9===5 both
//     imply n%3===2, which is the third of the city fauna-city.js leaves empty on purpose, so a
//     raccoon can never land on a chunk the pigeons or the cat had. A ninth of the city each is also
//     about right: an animal on every block is wallpaper (fauna-city.js says so, and it is correct).
//   * A PREDICATE ACCEPTING A CHUNK IS NOT AN ANIMAL IN IT. The beaver's residue asks for 22 lake
//     chunks and it draws in 14, because the other eight are the middle of the lake and have no bank
//     in them at all; the rabbit's and the hedgehog's lose a few the same way to lanes crossing
//     every run. The numbers above are what DRAWS, which is the only number worth writing down.
//   * STANDING OFF the residues this file loses chunks to - writing `&&n%11!==5` into the rabbit the
//     way fauna-woods.js wrote `&&n%4!==1` into the fox - WAS CONSIDERED AND NOT DONE. It would not
//     recover one chunk: the earlier file wins either way, and all it changes is which comment is
//     true. With twenty-four claims now reaching this file's country it would also mean a dozen
//     terms per predicate. The measured counts are written here instead, because what the next
//     person needs is the number, and a stand-off term hides it.
//
// -------------------------------------------------------------------------------------------------
// THE DEER ARE A FALLBACK, which is the other way to lose an animal silently. `herd` in
// fauna-herds.js takes EVERY rural chunk that is not explicitly somebody else's, that file is first
// in the chain, and it is on n%4===1 - so every green-country predicate here is off that residue,
// and the three that are on mod 3 or mod 5 over country the deer could reach say so below.
//
// EVERY ONE OF THE TEN DRAWS BOXES IN EVERY CHUNK THE CHAIN GIVES IT, at some point in its cycle -
// which is a different question from the counts above and is the one that catches a cycle too long
// for its chunk ever to be seen in. Checked over all ten, at nine clock times each.
//
// WHERE IN A CHUNK THEY GO. The outer 6.6 m of every chunk on all four sides is road (World.surface's
// own rule), and the scenic districts carry a road overlay on every chunk of them, so `!b.over` would
// delete Cathedral Woods, Fernwood and the passes outright. Both problems are handled the way
// fauna-woods.js handles them and for the reasons written there: everything stays between VERGE and
// CHUNK-VERGE along the chunk, and each position is asked `overAt` rather than the chunk being
// rejected on having lanes at all. A 25 cm animal standing on tarmac is not an animal on a road, it
// is nothing - it is smaller than the lane markings.
//
// AND `z` IS THE CENTRE OF A BOX HERE, not its bottom. The mesher city/models.js builds models with
// puts `z` at the bottom; the per-frame painter this chain draws into is Streets.box in
// city/streets.js, which is an InstancedMesh of a unit BoxGeometry and so centres it. Every height
// below is a middle. Read the deer in fauna-herds.js from the other end if you want it confirmed:
// its legs are .69 tall at h+.34, which stands them on the ground only if z is the centre. Get this
// the wrong way round and every clearance in the file is out by half a box, plausibly.
import {overAt} from './roads.js'

const mod=(v,m)=>(v%m+m)%m
const CHUNK=48, VERGE=8
const SPAN=CHUNK-2*VERGE

// Off everything a placer has to stay off. NOT `over` - that is handled per position by clear().
const open=b=>b.rural&&!b.mil&&!b.hw&&!b.hw2&&!b.bw&&!b.lake&&!b.trail&&!b.site&&!b.landmark
// is this spot clear of the chunk's lanes? 3.2 m of pad, the same the kerb planter uses.
const clear=(b,wx,wy)=>!b.over||!overAt(b.over,wx-b.x,wy-b.y,3.2)

// ---------------------------------------------------------------------------- where each one lives
//
// GRASS: farmland, orchard and the hill suburb's lawns and paddocks. Rabbits are an EDGE animal of
// open short grass with cover behind it, and those three are exactly that. `Fields` and `Orchards`
// are the medieval and city farmland; `The Heights` is the wooded hillside district, 114 chunks of it
// beside the start, and the one piece of country in this world that had a deer herd and nothing else.
// `Airport` is the one that needs saying. It is 75 chunks of mown grass between the runways with
// NOTHING alive on it - no other fauna file names it - and an airfield is one of the places you
// genuinely do see rabbits: acres of short grass, no dogs, nobody walking on it, and the grass kept
// cut for the aircraft. Every chunk of it carries a road overlay, which is why nothing has ever been
// put there; clear() handles that per position rather than rejecting the zone.
const GRASS=z=>z==='Fields'||z==='Orchards'||z==='The Heights'||z==='Airport'
// WOOD: broadleaf and tall closed canopy. A squirrel needs trees and `Pine forest` is the conifer
// wood over the city; the four scenic valleys are the most heavily wooded zones in the game as
// MEASURED by city/distance.js TREED (Amber Falls 19 trees a chunk, Redwood Hollow 17, Lupine Valley
// 11, Cathedral Woods and Oak wood 8), which is why the squirrel and the badger are both there.
const WOOD=z=>z==='Oak wood'||z==='Pine forest'||z==='Cathedral Woods'||z==='Redwood Hollow'
 ||z==='Amber Falls'||z==='Lupine Valley'
// SETT: the same wood less the pine. A badger digs a sett in a bank under broadleaf with a soft deep
// floor; a dry pine plantation is the one wood it will not, and leaving `Pine forest` out is also
// what keeps the badger's zones and the squirrel's from being the same list on the same residue.
const SETT=z=>WOOD(z)&&z!=='Pine forest'
// VERGE COUNTRY: a hedgehog lives on the line between a garden and a field, which in this world is
// the hill suburb and the park wood above the city, and nowhere else. Not the farmland: a hedgehog in
// the middle of a hay meadow is a hedgehog nothing eats and nothing is - it is a garden animal.
const KERBSIDE=z=>z==='The Heights'||z==='Pine forest'||z==='Village'||z==='Orchards'
// BANK COUNTRY: rough grass with a wall, a hedge or a bed in it to hunt along. The medieval farmland
// and castle ground, the village, and the polder's tulip fields, which are 18 chunks of striped beds
// and the only zone in the game whose ground is laid out in rows - a weasel works along a row.
const BANKS=z=>z==='Fields'||z==='Orchards'||z==='Castle'||z==='Village'||z==='Tulip fields'
 ||z==='Airport'
// THE HIGH PASSES, and these five are the find of this file. Every chunk of every scenic district
// carries a road overlay, so `b.over` is set across all of them and EVERY predicate in every other
// fauna file rejects them on `!b.over` - measured, there is not one living thing in any of these five
// zones in the whole world. They are 156 chunks of bare alpine saddle, trail country and gorge beside
// the start, and a marmot standing up on a rock whistling is exactly what is on one.
const HIGH=z=>z==='Snowcap Divide'||z==='Fernwood'||z==='Cedar Pass'||z==='Copper Gorge'
 ||z==='Heron Summit'
// FRESH WATER. The same list fauna-water.js uses less the two that cannot hold these animals: the
// Oasis is a desert pond with no bank cover at all, and the Chocolate river is not water an otter
// swims in. `Amber Falls` is kept for the beaver and will never produce one - measured in
// fauna-water.js, that zone has no surface()==='water' anywhere in it - and is left visible rather
// than tidied away, because the zone IS one of the freshwater zones and the water test is what
// decides.
const FRESH=z=>z==='Lake'||z==='Alder Lake'||z==='Glasswater Falls'||z==='Amber Falls'
 ||z==='River'||z==='Grand canal'
// Not `rural`: `Lake` comes back rural:false, which is why this is written the way fauna-water.js
// writes it. Not `b.over` either - the north coast's scenic road is set on every chunk of Alder Lake
// and Glasswater Falls, and a deck over water does not make the water dry.
const wetZone=b=>FRESH(b.zone)&&!b.mil&&!b.hw&&!b.hw2&&!b.trail

// --------------------------------------------------------------------------------- the predicates
const rabbit=(b,n)=>open(b)&&GRASS(b.zone)&&n%4===0
const squirrel=(b,n)=>open(b)&&WOOD(b.zone)&&n%3===2
const hedgehog=(b,n)=>open(b)&&KERBSIDE(b.zone)&&n%3===0
const badger=(b,n)=>open(b)&&SETT(b.zone)&&n%3===1
const weasel=(b,n)=>open(b)&&BANKS(b.zone)&&n%4===2
// n%3===0 AND n%4!==1 - the second half is not belt and braces. These five zones all carry `over`,
// so `herd` rejects them today and the marmot would be safe on any residue at all; but `herd` is a
// FALLBACK and its exclusion list is the thing that keeps growing, and `!b.over` is one line somebody
// will loosen the way fauna-woods.js loosened it. Standing off n%4===1 now means the marmot survives
// that instead of quietly emptying out.
const marmot=(b,n)=>open(b)&&HIGH(b.zone)&&n%3===0&&n%4!==1
const otter=(b,n)=>wetZone(b)&&n%5===2
const beaver=(b,n)=>wetZone(b)&&n%5===1
// THE CITY TWO. A bin existing is the whole predicate and it is not laziness - fauna-city.js works
// the reasoning out in full and it is worth not repeating: streetFurniture() in city/curb.js returns
// early on a landmark, an overpass, the coast and a neighbourhood and is not called at all on a
// highway deck, a lake, an airport apron, a roundabout or the tutorial streets, so a bin PROVES a
// kerbed street with an ordinary pavement, which no list of zone names can prove and which does not
// rot when the world grows another district. `!b.lake` as well, because a lake chunk comes back
// rural:false and would otherwise be a city street as far as this line is concerned.
const binOf=b=>{for(const o of b.items||[])if(o.type==='bin'&&!o.gone)return o;return null}
const street=b=>!b.rural&&!b.lake&&!b.bw
const raccoon=(b,n)=>street(b)&&n%9===8
const opossum=(b,n)=>street(b)&&n%9===5

// ------------------------------------------------------------------------- how hard a car is coming
//
// 0 to 1, and it is a TIME rather than a distance, for the reason fauna-city.js gives about the
// pigeons: a car at 30 m/s is a reason to react from 28 m and one at 8 m/s is not a reason until 16,
// and written as a distance a fast car arrives before the animal has moved. s.hitNear is used only to
// decide whether to bother looking - it is true for very nearly every chunk you are close enough to
// see, so keying anything off it alone would have the hedgehog curled up every single time it was
// ever in frame, and the curl is worth having only because most of the time it is not happening.
//
// NOTHING IS STORED. The pigeons need a latch because they stay up after the car has gone; these
// four do not - the curl, the flop, the sentinel's drop and the raccoon coming off the bin are all
// smooth functions of how close the car is NOW, so they wind on as you arrive and off as you leave,
// and a chunk that streams out and back comes back in exactly the same state. There is no record to
// keep, nothing to sweep, and split screen cannot disagree with itself.
function closing(s,g,x,y){
 if(!s.hitNear)return 0
 let worst=0
 for(const v of s.threats||[]){
  const d=Math.hypot(v.a.x-x,v.a.y-y)
  const reach=11+v.speed*.5
  if(d>reach)continue
  const k=1-d/reach
  if(k>worst)worst=k
 }
 return worst
}
const clamp=v=>v<0?0:v>1?1:v

// --------------------------------------------------------- drawing an animal that faces something
//
// s.box takes a yaw and THIS FILE CAN NEVER USE IT. The `plain` happenings.js hands in is
// (bx,by,bz,w,l,d,col)=>s.box(bx,by,bz,w,l,d,col) and the function knocked() returns is the same
// shape, so the eighth argument is dropped before it ever reaches a painter: every box in the whole
// fauna chain is axis-aligned, and a box's `w` is its extent along WORLD X and its `l` along WORLD Y
// whatever direction the animal is supposed to be pointing.
//
// The six animals that walk up the chunk get away with ignoring that, because up the chunk is world
// y. The four that face something they FOUND - the bin, the river bank - do not. An opossum whose
// body is 26 cm across and 42 cm long comes out 42 across and 26 long on a street that runs
// east-west, which is not the same animal; the beaver's 40 cm paddle tail comes out 30; the branch it
// is dragging lies across its own path instead of behind it. fauna-water.js's heron has exactly this
// and lives with it, and it was found here only by measuring, never by reading the code.
//
// So: frame() returns a put() in the ANIMAL'S own coordinates - du across it, dv along it, dz up from
// the ground - and swaps the across and along extents when the animal is facing along x. What these
// four face is always within a few degrees of an axis (a bin stands on one side of a street; a bank
// runs along its water), so the swap is the whole of the correction, and a true rotation would be
// thrown away with the yaw argument anyway.
const frame=(put,ox,oy,oz,fx,fy)=>{
 const sx=-fy, sy=fx, yy=Math.abs(fy)>=Math.abs(fx)
 return (du,dv,dz,ac,al,h,c)=>put(ox+fx*dv+sx*du,oy+fy*dv+sy*du,oz+dz,yy?ac:al,yy?al:ac,h,c)
}

// ------------------------------------------------------------------------- finding a river bank
//
// The otter and the beaver are bank animals, not swimmers, and a lake chunk is mostly open water with
// the bank somewhere in it. This is fauna-water.js heronAt()'s march, which is in that file written
// up at length and is worth the copy rather than the import: ten candidates off the chunk hash, and
// from each one that is WATER it marches outward to find land rather than asking whether land happens
// to be exactly a stride away. The difference is not cosmetic - asking "is it land 1.5 m that way"
// finds nothing in a pond, because the ring of water within a stride of the edge is a few per cent of
// the chunk. The answer, `false` included, is cached on the chunk: a lake chunk that is all water has
// no bank and never will, and this must run once per stream and not once per frame.
const PROBE=[[1,0],[-1,0],[0,1],[0,-1]]
function bankAt(g,b,n){
 if(b.smallBank!==undefined)return b.smallBank
 b.smallBank=false
 if(!g.world||!g.world.surface)return false
 // SIXTEEN CANDIDATES AND EIGHT STEPS, against the heron's ten and six - and the honest result of
 // widening it is ONE CHUNK. It was widened on the theory that the otter and the beaver were missing
 // from lake chunks because the march was too short; measured, the otter went from 28 chunks to 29
 // and the beaver did not move at all. The chunks with no bank have no bank: they are the middle of
 // the lake. The wider search is kept because it costs nothing - the answer, false included, is
 // cached on the chunk - and the measurement is written down so nobody tries it a third time.
 for(let k=0;k<16;k++){
  const a=b.x+3+((n*7+k*37)%42), v=b.y+3+((n*13+k*23)%42)
  if(g.world.surface(a,v)!=='water')continue
  for(const [dx,dy] of PROBE){
   for(let m=1;m<=8;m++){
    if(g.world.surface(a+dx*m*.6,v+dy*m*.6)==='water')continue
    // land at step m, so the last water is step m-1. dx,dy points AT the land, which is the way an
    // animal coming out of the river is facing and the way the one going in has its back to.
    b.smallBank={a:a+dx*(m-1)*.6, v:v+dy*(m-1)*.6, dx, dy}
    return b.smallBank
   }
  }
 }
 return b.smallBank
}

// ------------------------------------------------------------------------------------- the colours
//
// Each animal is three or four tones and no more, because at this size a fifth tone is a pixel. What
// matters is that the CONTRAST inside each animal is higher than the contrast between it and the
// ground - a correctly coloured small brown animal on brown grass is invisible, which is why the
// white scut, the white badger stripe, the cream weasel belly, the pale raccoon face and the pink
// opossum tail are all doing more work than they look like they are.
const BUN=0x9c8164, BUN_D=0x7a6350, SCUT=0xf0ead9, BUN_EAR=0xcfb49c, EYE=0x2b2520
const SQ=0xa9643a, SQ_D=0x89492a, SQ_PALE=0xefe7d6, SQ_TIP=0xd9c2a2
const HOG=0x7d6a52, HOG_FACE=0x9a8468, SPINE=0x3b3127, SPINE_P=0x766347
const BRK=0x9d9b93, BRK_D=0x7c7a72, BRK_W=0xf2eee2, BRK_B=0x201e1b, BRK_L=0x35312b
const WSL=0x6d4527, WSL_L=0x8c5c33, WSL_C=0xf0e8d4, WSL_T=0x2f2419
const MAR=0x9c7b4e, MAR_P=0xbb9966, MAR_D=0x684e31, MAR_B=0xe6dfce, PERCH=0x8d8b85, PERCH_D=0x716f6a
const RAC=0x797369, RAC_D=0x55504a, RAC_F=0xdcd6c6, RAC_M=0x232120, RAC_B=0x8f887a
const POS=0xb9b3a6, POS_D=0x8c8579, POS_F=0xf3efe5, POS_P=0xd8a996, POS_E=0x2a2724
const OTT=0x4f3b2b, OTT_L=0x6b533a, OTT_C=0xd2c6ae, OTT_N=0x272019, RIPPLE=0xcfe0e4
const BVR=0x4b3626, BVR_L=0x66492f, BVR_T=0x2f2922, BVR_I=0xd9922f, BARK=0x6e5a3e, PEEL=0xcebe99

// ------------------------------------------------------------------------------------- the clocks
//
// HOW LONG A CYCLE IS, AND WHY NONE OF THESE IS LONGER. The modulus is the whole period and only the
// first stretch of it draws anything, so modulus/speed is how often the animal comes back and
// gate/speed is how long it stays. fauna-woods.js records the cost of getting this wrong: a boar on
// a 61-modulus at .42 was a 145-second round with the sounder in sight for 38 of them, so three times
// out of four its wood was empty and nothing in the repository could tell you. Every walker below is
// in sight for at least two thirds of its round, and the five animals that stand still (rabbit,
// marmot, raccoon, otter, beaver) are in sight always.
//
// AND "IN SIGHT FOR TWO THIRDS OF ITS ROUND" WAS STILL WRONG, measured. Every walker above was
// `const ph=clock(g,n); if(ph>RUN)return false`, and the third of the round outside that window is a
// third of the round in which THE CLAIM DRAWS NOTHING AT ALL. Swept over 4,000 clock samples of one
// chunk apiece, seed 413: the squirrel's verge was empty 34% of the time, the hedgehog's 25%, the
// opossum's street 24%, the beaver's bank 22% and the badger's wood 19%.
//
// THAT IS NOT THE SAME FAULT AS A BOAR IN SIGHT FOR A QUARTER OF ITS ROUND, and it is worse. Three
// things go wrong and only the first is the one the comment above was about:
//
//  1. THE ANIMAL IS NOT THERE. Which is what the paragraph above was already trying to fix.
//  2. IT CANNOT BE RUN OVER WHILE IT IS AWAY, AND IT COMES BACK UNTOUCHED. knocked() is only asked
//     about an animal that is being DRAWN. An animal outside its window is never passed to it, so
//     its key is never recorded, a car cannot hit it, and it walks back on standing up. Worse with a
//     pair: the badger goes two at a time on staggered phases, so a car through a wood flattens the
//     leading badger and the second one snuffles back on upright beside it. city/fauna-arctic.js's
//     lemmings were doing exactly this and the fix is written up in that file's header. And a
//     knock-down lasts DOWN+UP = 4.1 s (city/reactions.js), so an animal hit in the last second of
//     its window VANISHES MID-TOPPLE instead of lying there - the one thing city/fauna.js says this
//     game must never do.
//  3. THE CHUNK CHANGES SPECIES. city/fauna.js stops at the first painter that returns a NAME, so a
//     painter that draws nothing and returns false hands the chunk to the next link in the chain.
//     MEASURED over the 1,807 chunks of seed 413 (+-26) that hold an animal: 55 of them change their
//     animal over the clock, and this file is in most of them - `badger -> boar` in six woods,
//     `beaver -> grebe` on a canal bank, `hedgehog -> lynx`, `opossum -> seal`. A wood that is
//     badgers for twenty-five seconds and wild boar for nine is not something any check in tools/
//     looks for, and a phase gate is the whole cause of it.
//
// SO EVERY WALKER HERE IS DRAWN AT EVERY MOMENT. It walks its run, STANDS at the end of it, walks
// BACK, and stands again - a cycle with no gap in it and no point at which anything teleports from
// one end of the verge to the other. `leg` below is that cycle and five of the six walkers use it.
// What the clock changes is where the animal is and which way it is pointing; it never decides
// whether a box is emitted. Same count, same order, in every state - calm, alarmed, curled up,
// knocked flat - which is the rule city/fauna-arctic.js's header sets out.
//
//   p   how far along the run, 0..W, continuous across every join
//   f   +1 up the verge, -1 back down it. EVERY offset along the body reads it, so the animal turns
//       round rather than walking backwards. The boxes are axis aligned (see `frame` above: the yaw
//       is dropped before a painter ever sees it), so turning an animal round IS negating its own
//       long axis, and it costs no box and no reordering.
//   go  1 walking, 0 standing at the end of a leg. Every bob and hop reads it - a gait frozen
//       mid-stride holds the animal a few centimetres off the ground, which is what tools/hangs.mjs
//       counts, and the squirrel's bound is 11 cm of it.
// `m` is the OLD modulus of each animal's clock, kept only as this chunk's offset into the cycle so
// that two neighbouring verges are not walked in step - the cycle itself is 2*(W+D) now.
const leg=(g,sp,n,m,W,D)=>{
 const M=2*(W+D), u=mod(g.t*sp+n%m,M)
 if(u<W)return {p:u,f:1,go:1}
 if(u<W+D)return {p:W,f:1,go:0}
 if(u<2*W+D)return {p:2*W+D-u,f:-1,go:1}
 return {p:0,f:-1,go:0}
}
// squirrel 13 out and 3 stood at each end at 1.15 -> 28 s round, always in sight (was 16.5 s with
// 11.3 in sight); hedgehog 13+3 at .5 -> 64 s; badger 14+3 at .55 -> 62 s; weasel 17+3 at 1.4 ->
// 29 s; opossum 14+3 at .6 -> 57 s; beaver 17+3 at .45 -> 89 s. The rounds are longer than they
// were and the animal is on the chunk for all of each one, which is the trade this is about.
const bound=(g,n)=>leg(g,1.15,n,19,13,3)        // squirrel
const trundle=(g,n)=>leg(g,.5,n,17,13,3)        // hedgehog
const snuffle=(g,n)=>leg(g,.55,n,19,14,3)       // badger
const flow=(g,n)=>leg(g,1.4,n,23,17,3)          // weasel
const waddle=(g,n)=>leg(g,.6,n,19,14,3)         // opossum
const haul=(g,n)=>leg(g,.45,n,23,17,3)          // beaver
const SQ_RUN=13, HOG_RUN=13, BRK_RUN=14, WSL_RUN=17, POS_RUN=14, BVR_RUN=17

// CLAIMS: rabbit squirrel hedgehog badger weasel marmot raccoon opossum otter beaver
//
// Returns the NAME of what it drew, or false - including false when it accepted the chunk and then
// found nowhere in it to stand, because a claim that returns its name having drawn nothing is a claim
// tools/faunasplit.mjs cannot tell from a live one.
export function smallFauna({s,g,b,n,G,t,x,y,plain,knocked}){
 // THE ORDER IS THE SCARCITY ORDER, and it is not arbitrary. Where two of these accept one chunk
 // the first wins and the second silently never draws there - the same fault as two files sharing a
 // residue, one file down - so the ones with the least country left are asked first, and the counts
 // in the header are measured with this order in place.
 if(weasel(b,n))return doWeasel(s,g,b,n,G,t,x,plain,knocked)
 if(rabbit(b,n))return doRabbit(s,g,b,n,G,t,x,plain,knocked)
 if(hedgehog(b,n))return doHedgehog(s,g,b,n,G,t,x,plain,knocked)
 if(badger(b,n))return doBadger(s,g,b,n,G,t,x,plain,knocked)
 if(otter(b,n))return doOtter(s,g,b,n,G,t,plain,knocked)
 if(beaver(b,n))return doBeaver(s,g,b,n,G,t,plain,knocked)
 if(squirrel(b,n))return doSquirrel(s,g,b,n,G,t,x,plain,knocked)
 if(marmot(b,n))return doMarmot(s,g,b,n,G,t,x,plain,knocked)
 if(raccoon(b,n))return doRaccoon(s,g,b,n,G,t,plain,knocked)
 if(opossum(b,n))return doOpossum(s,g,b,n,G,t,plain,knocked)
 return false
}

// ------------------------------------------------------------------------------------------ RABBIT
//
// FIVE, SCATTERED, AND ONE OF THEM SITTING UP. The group is the silhouette: one rabbit at this scale
// is a clod of earth, five in a loose six-metre scatter with a white scut on each is unmistakably
// rabbits, and the sentinel sitting bolt upright on its haunches is 45 cm tall against 18 cm of
// feeding rabbit and is what you actually see first.
//
// They feed with their heads down and their ears flat along the back - and when a car is genuinely
// bearing down, EVERY EAR GOES UP AND EVERY HEAD COMES UP AT ONCE. That is the one thing a field of
// rabbits does that you would recognise from a car, and it costs no extra boxes: the ears and the
// head are drawn either way, the alarm only moves them.
function doRabbit(s,g,b,n,G,t,x,plain,knocked){
 const side=(n%2)?1:-1
 let drew=false
 for(let i=0;i<5;i++){
  // scattered off a cheap hash of i and n, not in a line: a line of rabbits is a train of rabbits
  // A GROUP READS AS A GROUP OR IT READS AS FIVE THINGS. Written at 5.1 m of spacing the five were
  // strung over 25 m of chunk, which from a road is not a warren, it is one rabbit five times at
  // five different moments. 3.1 m puts them in a 16 by 6 m patch, which is a warren.
  const a=x+side*(9+((i*7+n)%5)*1.45), v=b.y+VERGE+7+((i*5+n)%6)*3.1
  if(!clear(b,a,v))continue
  const ground=G(g.seed,a,v)
  const put=knocked(s,g,b.id+'/rabbit'+i,a,v,ground)||plain
  const down=put!==plain
  const alarm=clamp(closing(s,g,a,v)*2.4)
  const up=i===2                                   // the sentinel, always the same one in a chunk
  // the feeding bob, and the alarm stops it dead: a rabbit that has heard a car does not go on eating
  // ABS, NOT A PLAIN SINE. A feeding rabbit rocks UP off the grass and settles back onto it; a
  // plain sine takes it 3.5 cm BELOW the ground for half of every beat, and the buried-box sweep
  // caught the body's underside at -0.035 m. Nothing you would ever see from a car, and wrong.
  const bob=down?0:(1-alarm)*Math.abs(Math.sin(t*1.6+i*2.2))*.03
  // how far the head is lifted out of the grass. The sentinel is up anyway; the other four come up
  // with the alarm, which is the whole gesture.
  const lift=up?.2:alarm*.16
  const h=ground+bob
  drew=true
  if(up){
   // SITTING UP ON ITS HAUNCHES. Upright, so the body is tall rather than long, and the forepaws are
   // tucked at the chest - that pose plus the ears is the one rabbit in the group you read at speed.
   put(a,v,h+.17,.19,.17,.34,BUN)                  // the upright body
   put(a,v-.08,h+.1,.18,.14,.2,BUN_D)              // the darker back of it
   put(a,v+.07,h+.2,.15,.1,.17,SCUT)               // the pale chest and belly
   put(a,v+.015,h+.42,.16,.17,.16,BUN)             // the head, held high
   put(a,v+.1,h+.4,.1,.09,.1,BUN_D)                // the muzzle
   put(a,v+.145,h+.42,.05,.04,.05,EYE)             // the nose
   for(const d of [-1,1]){
    // TWO EARS, STRAIGHT UP - a sentinel's always are. 7.5 cm WIDE and not 5.5: looked at in a
    // viewer the narrower pair read as two aerials rather than as ears, which is the exact fault
    // fauna-woods.js records about the fox's. An ear is a paddle or it is a wire.
    put(a+d*.06,v+.02,h+.6,.075,.045,.19,BUN)
    put(a+d*.06,v+.05,h+.6,.05,.02,.16,BUN_EAR)    // the pale inside of each
    put(a+d*.07,v+.11,h+.26,.05,.05,.1,SCUT)       // the forepaws, tucked at the chest
   }
   // THE SCUT, out behind the heels and not between them: written at v-.11 it sat WHOLLY INSIDE
   // the haunch above it, which is 10 cm of white that cost a draw call and could not be seen
   // from any angle. It is the whole reason you spot a rabbit; it has to be outside the animal.
   put(a,v-.19,h+.06,.1,.09,.1,SCUT)
  }else{
   // FEEDING, which is nose-down and nearly horizontal - and the haunch is the tallest part, which is
   // what a rabbit from behind actually is.
   put(a,v,h+.12,.19,.26,.2,BUN)                   // the body, clear of the turf
   put(a,v-.1,h+.16,.2,.17,.23,BUN_D)              // the haunch, higher than the shoulder
   put(a,v+.17,h+.11+lift,.15,.14,.15,BUN)         // the head, down in the grass or up
   put(a,v+.26,h+.09+lift,.1,.09,.09,BUN_D)        // the muzzle
   put(a,v+.31,h+.11+lift,.05,.04,.05,EYE)         // the nose
   for(const d of [-1,1]){
    // THE EARS, and this is where the alarm reads. Flat back along the spine while it eats, and
    // swung up into two uprights when it has heard something. Interpolated rather than switched, so
    // the field of rabbits comes to attention over about a second instead of snapping.
    const el=.07+alarm*.13, eb=.055+alarm*.015
    put(a+d*.05,v+.11-alarm*.02,h+.21+alarm*.14,eb,.1-alarm*.055,el,BUN)
    put(a+d*.05,v+.135-alarm*.02,h+.21+alarm*.14,eb*.6,.08-alarm*.05,el*.85,BUN_EAR)
    put(a+d*.07,v+.14,ground+.045,.05,.055,.09,BUN_D)   // forefeet
    put(a+d*.08,v-.11,ground+.06,.06,.08,.12,BUN_D)     // and the long hind feet behind them
   }
   // THE SCUT. A white box on the back of a brown animal, and it is the single most visible thing
   // about a rabbit in a field - it is why you see them at all.
   put(a,v-.235,h+.18,.11,.09,.11,SCUT)
  }
 }
 return drew&&'rabbit'
}

// ---------------------------------------------------------------------------------------- SQUIRREL
//
// ONE, and the tail is the animal. A red squirrel's body is 22 cm and its tail is 20 - drawn to scale
// and held out behind, that is a 42 cm brown streak and you would never see it. Held ARCHED UP AND
// OVER THE BACK, which is what a squirrel actually does with it, the same tail makes the animal 40 cm
// TALL, and a 40 cm vertical S of ginger is something you can read from a road.
//
// It bounds - both hind feet together, so the whole animal leaves the ground and the back humps -
// then stops dead, sits up on its haunches with a cone in its forepaws, and goes again. The stop is
// most of what tells it from everything else: the fox stops too, but a fox is five times the size.
function doSquirrel(s,g,b,n,G,t,x,plain,knocked){
 // ONE LIST OF SEVENTEEN BOXES, AND `sit` MOVES THEM. It was two lists - sixteen sitting up and
 // FIFTEEN bounding - and that is the ermine's fault in city/fauna-arctic.js wearing a third hat:
 // tools/faunanan.mjs pairs a standing animal against a knocked one BY INDEX, so a pose with one box
 // fewer shifts every box after it and the comparison silently comes apart. Measured, the claim came
 // out at 15 boxes for 53% of its life and 16 for 13%, with the remaining 34% DRAWING NOTHING AT ALL.
 //
 // Both of the missing boxes were real animal, not spare: a sitting squirrel had no NOSE and a
 // bounding one had no CONE. It has both in both poses now - a squirrel crossing a verge with a nut
 // in its jaws is the animal, not a workaround - and `sit` runs the whole thing from one pose to the
 // other instead of cutting between them.
 const {p:ph,f,go}=bound(g,n)
 // which side of the chunk, tested along its whole length so the squirrel never pops out of being
 // halfway across a verge. If both sides are crossed by a lane, nothing is drawn.
 const lane=k=>b.y+VERGE+(k/SQ_RUN)*SPAN
 const pick=side=>{const a=x+side*(8+(n>>3)%6)
  for(const k of [0,SQ_RUN/2,SQ_RUN])if(!clear(b,a,lane(k)))return null
  return a}
 const a=pick((n%2)?1:-1)??pick((n%2)?-1:1)
 if(a==null)return false
 const v=lane(ph)
 const ground=G(g.seed,a,v)
 const put=knocked(s,g,b.id+'/squirrel',a,v,ground)||plain
 const down=put!==plain
 // THE PAUSES. Three per crossing, each about a second and a half, and `sit` is read off the same
 // expression as the hop so the tail comes up on exactly the stride the feet stop on - and it goes
 // to 1 at each end of the run as well, where `go` is 0, so the animal that stands at the end of its
 // verge stands there SITTING UP with a cone rather than frozen in mid-bound.
 const beat=Math.sin(ph*1.4)
 const si=down?0:Math.max(clamp((beat-.78)/.08),1-go)
 const L=(lo,hi)=>lo+(hi-lo)*si
 const hop=(down?0:Math.max(0,Math.sin(ph*6.1))*go)*(1-si)
 const h=ground+hop*.11
 const humped=hop*.05
 // the tail: arched hard over the back when it is sitting, streamed low behind when it is bounding.
 const arch=L(.35,1)
 // THE SEVENTEEN, in one order. Sitting the haunches are under it and the chest is vertical;
 // bounding the same two boxes are the body and the darker arched spine over it - which is the
 // shape both hind feet together makes of a small animal and is what a squirrel crossing a road
 // looks like.
 //
 // AND NOT ONE OF THEM CHANGES COLOUR WITH THE POSE. Two of them did - `si>.5?SQ:SQ_D` - and `si`
 // is zero when the animal is knocked over, so box #1 came out ginger standing and dark the moment
 // a car caught it. The count and the order were right and the thing in slot one was a different
 // thing, which is the same misalignment as a missing box and is quieter: tools/faunanan.mjs pairs
 // the two states by index and compares POSITIONS, so it sees nothing. Being run over must move a
 // box, never repaint it. The darker tone wins both slots - it is the arched spine bounding and the
 // shaded chest sitting, and the pale front is drawn proud of it either way.
 put(a,v+f*L(0,-.03),h+L(.1,.11),.14,L(.25,.17),L(.17,.22),SQ)            // body / haunches
 put(a,v+f*L(-.03,.05),h+L(.19+humped,.26),.13,L(.2,.12),L(.08,.21),SQ_D) // spine / chest
 // THE PALE FRONT, set PROUD of what is behind it in BOTH poses. Sitting it is the lighter chest,
 // and at v+.07 it was wholly inside the box behind it - a lighter shade drawn in the middle of a
 // darker one is not a highlight, it is nothing. Bounding it is the pale throat, under the head and
 // forward of the body, which is where the underside of a squirrel actually shows from a car.
 put(a,v+f*L(.21,.125),h+L(.03,.28),.1,L(.1,.08),L(.06,.17),SQ_PALE)
 put(a,v+f*L(.19,.055),h+L(.11,.46),L(.12,.13),L(.12,.14),.13,SQ)         // the head
 put(a,v+f*L(.27,.13),h+L(.09,.44),.08,.08,.08,SQ_PALE)                   // the muzzle
 put(a,v+f*L(.31,.175),h+L(.11,.44),.04,.035,.04,EYE)                     // the nose on the end of it
 put(a,v+f*L(.345,.15),h+L(.105,.52),.055,.05,.05,SQ_TIP)                 // and the cone it carries
 for(const d of [-1,1]){
  put(a+d*L(.05,.05),v+f*L(.16,.04),h+L(.2,.6),.045,.035,L(.1,.11),SQ_D)  // the ear tufts: conifer squirrel
  // the forepaws: reaching on the bound, together at the cone when it sits up - one colour, as above
  put(a+d*L(.07,.06),v+f*L(.13,.12),L(ground+.04+hop*.06,h+.36),.045,L(.07,.05),L(.08,.09),SQ_D)
  // and the hind feet, together behind on the bound and flat on the ground under it when it sits
  put(a+d*L(.075,.08),v+f*L(-.11,-.07),L(ground+.04+hop*.08,ground+.035),.05,.09,L(.08,.07),SQ_D)
 }
 // THE PLUME, in four tapering segments that arch back and UP over the animal. Four and not one,
 // because one box is a stick and a squirrel's tail is a curve - and the curve is the whole animal.
 const curl=[[-.12,.1],[-.2,.26],[-.21,.44],[-.15,.58]]
 const wag=down?0:Math.sin(t*3.1+n%7)*.03
 for(let k=0;k<4;k++){
  const [dv,dz]=curl[k]
  put(a+wag*(k+1),v+f*(dv*arch/1+(1-arch)*dv*1.6),h+.12+dz*arch,.12-k*.012,.17-k*.015,.16-k*.01,k===3?SQ_TIP:(k%2?SQ_D:SQ))
 }
 return 'squirrel'
}

// ---------------------------------------------------------------------------------------- HEDGEHOG
//
// A FIELD OF SPINES, AND IT CURLS UP AS YOU ARRIVE. The spines are nine small boxes standing proud of
// the back in two tones - a smooth brown dome is a stone, a bristled one is a hedgehog, and the
// bristle is the only thing that tells them apart at any distance at all.
//
// The curl is the point of this animal. `closing` winds from 0 to 1 as a car gets within about two
// seconds of it, and every offset below is interpolated on that number: the legs draw up under the
// body, the face pulls in, the dome rises and the spines close over the front of it. So the animal
// you drive past is a ball, and the animal you creep up on is walking - and if you never came near,
// it would never once curl. NOT A SINGLE BOX IS ADDED OR REMOVED by the curl, which matters for
// tools/faunanan.mjs: a painter that draws a different number of boxes in one state cannot be
// compared with itself in the other.
function doHedgehog(s,g,b,n,G,t,x,plain,knocked){
 const {p:ph,f,go}=trundle(g,n)
 const lane=k=>b.y+VERGE+(k/HOG_RUN)*SPAN
 const pick=side=>{const a=x+side*(7+(n>>4)%6)
  for(const k of [0,HOG_RUN/2,HOG_RUN])if(!clear(b,a,lane(k)))return null
  return a}
 const a=pick((n%2)?1:-1)??pick((n%2)?-1:1)
 if(a==null)return false
 const v=lane(ph)
 const ground=G(g.seed,a,v)
 const put=knocked(s,g,b.id+'/hedgehog',a,v,ground)||plain
 const down=put!==plain
 const c=down?0:clamp(closing(s,g,a,v)*2.6)       // 0 walking, 1 a ball
 const step=down||c>.5?0:Math.sin(ph*9.2)*go
 // the body, which rises and shortens as it balls up
 const h=ground+.1+c*.04
 put(a,v-f*.02,h,.26+c*.04,.3-c*.07,.17+c*.05,HOG)            // the body
 put(a,v-f*.02,h+.09+c*.03,.3+c*.03,.34-c*.08,.1,SPINE)       // the mantle of spines over it
 // THE SPINES THEMSELVES. Nine, in a 3x3 over the back, two tones so the texture reads at distance -
 // a single flat plate is a shell and this animal is not a tortoise. They lengthen as it curls,
 // because that is what a hedgehog's spines do.
 for(let i=-1;i<=1;i++)for(let k=-1;k<=1;k++){
  const sl=.07+c*.05
  put(a+i*.1,v+f*(-.02+k*.11+c*k*.02),h+.15+c*.03+sl/2,.055,.055,sl,(i+k)%2?SPINE:SPINE_P)
 }
 // THE FACE, which pulls in under the mantle as it curls and is gone by the time you are on top of it.
 const fv=v+f*(.19-c*.13), fz=h+.01-c*.02
 put(a,fv,fz,.14,.12,.12,HOG_FACE)                            // the face
 put(a,fv+f*.08,fz-.01,.08,.08,.08,HOG_FACE)                  // the long snout
 put(a,fv+f*.125,fz,.045,.04,.04,EYE)                         // the black nose on the end of it
 for(const d of [-1,1]){
  // THE EARS AND THE FEET GO OUT TO THE RIM AS IT CURLS, not in under the spines. Drawn pulling
  // inward they ended up WHOLLY INSIDE the body - six boxes an animal, invisible for exactly as long
  // as a car was near it, which is the only time anybody is ever looking. A curled hedgehog is a ball
  // with its feet at the bottom edge of the skirt, so that is where they go: the pose is right AND
  // every box is on the outside of something.
  put(a+d*(.06+c*.1),fv-f*(.02+c*.02),fz+.08-c*.03,.045,.04,.045,HOG)  // two small round ears
  for(const k of [-1,1])
   put(a+d*(.1+c*.09),v+f*(-.02+k*(.1+c*.02)+d*k*.02*step),ground+.05+c*.05,.05,.055,.1-c*.035,SPINE)
 }
 // THE CHIN IN THE GRASS. Drawn ALWAYS, and drawn last, moving in with the face rather than being
 // switched off: written as `if(c<.3)` this box existed when the hedgehog was walking and not when
 // it was curled, so the animal drew 21 boxes calm and 20 with a car on it - and a painter whose
 // box COUNT changes between two states cannot be compared with itself, which is the whole method
 // tools/faunanan.mjs uses to find a part of an animal left behind. It cost nothing to keep.
 put(a,fv+f*.11,ground+.025+c*.05,.1,.08,.04,HOG_FACE)
 return 'hedgehog'
}

// ------------------------------------------------------------------------------------------ BADGER
//
// TWO OF THEM, AND THE HEAD IS THE WHOLE ANIMAL. A badger's body is a low grizzled grey wedge that
// reads as nothing in a wood; its face is WHITE WITH TWO BLACK STRIPES running nose to ear, which is
// the highest contrast on any animal in this countryside, and it is carried low and forward where you
// can see it. So the boxes go on the head: white skull, two black bands, black snout, white ear tips.
//
// A pair, nose-down and working along the wood floor one behind the other - and the one in front
// lifts its head every few seconds, which is the moment the stripes turn towards you.
function doBadger(s,g,b,n,G,t,x,plain,knocked){
 // AND THE CLEARANCE IS A SHORTER WALK, NOT A GATE AND NOT A REFUSAL.
 //
 // This was `if(!clear(b,a,v))continue` inside the loop, which is a phase gate wearing a different
 // hat: a badger that walked into the footprint of an overpass stopped being drawn halfway along the
 // verge, and when both badgers were in it the claim returned false and the chunk fell through to the
 // next painter in city/fauna.js's chain - measured, six Oak wood chunks of seed 413 are badgers for
 // twenty-five seconds and WILD BOAR for nine, back and forth, for this exact reason.
 //
 // Hoisting the test to the two ends and the middle and declining the chunk was the first fix and it
 // was worse than the fault: it cost nine of the twenty-nine badger chunks, because one blocked
 // sample in the middle of an otherwise clear verge threw the whole thing away.
 //
 // clear() is a function of the chunk's STATIC overlay and not of the clock, so the right answer is
 // to ask it once and then WALK THE PART THAT IS CLEAR. The scan below finds the longest unbroken
 // clear stretch of the run on the hashed side, falls back to the other side if that stretch is less
 // than a third of the run, and the walk is mapped into whichever it took. The pair is always drawn,
 // always keyed, and never under the overpass - and the chunk's animal is decided ONCE, which is the
 // only kind of "draws nothing" a painter is allowed.
 const lane=k=>b.y+VERGE+(k/BRK_RUN)*SPAN
 const STEPS=14
 const span=sd=>{const a0=x+sd*(7+(n>>5)%6)
  let bl=0,bh=-1,from=null
  for(let q=0;q<=STEPS;q++){
   const k=q*BRK_RUN/STEPS
   if(clear(b,a0,lane(k))&&clear(b,a0+.5,lane(k))){
    if(from==null)from=k
    if(k-from>bh-bl){bl=from;bh=k}
   }else from=null
  }
  return bh-bl>=BRK_RUN/3?{a0,lo:bl,hi:bh}:null}
 const sd=(n%2)?1:-1
 const run=span(sd)??span(-sd)
 if(!run)return false
 // ONE LEG FOR THE PAIR, AND THE SECOND ONE'S LENGTH IS TAKEN OFF THE POSITION. It was `base-i*1.6`
 // with a gate on each, so the second badger was out of its window whenever the first was near the
 // end of its run - a car through the wood flattened the leader and its mate snuffled back on
 // standing up beside it, which is city/fauna-arctic.js's lemmings exactly. Giving each badger its
 // own leg instead would pile them up at the stand, which is what tools/wildlife.mjs catches on the
 // reindeer; off the position they keep their length of daylight in every frame. The trailing
 // length is reserved at the near end of the clear stretch, so the follower never walks out of the
 // part of the verge this chunk has room for.
 const {p:ph,f,go}=snuffle(g,n)
 const usable=run.hi-run.lo, trail=Math.min(1.6/BRK_RUN*usable,usable*.3)
 let drew=false
 for(let i=0;i<2;i++){
  const a=run.a0+(i?.5:0), v=lane(run.lo+trail-i*trail+(ph/BRK_RUN)*(usable-trail))
  const ground=G(g.seed,a,v)
  const put=knocked(s,g,b.id+'/badger'+i,a,v,ground)||plain
  const down=put!==plain
  const step=down?0:Math.sin(ph*5.4+i*1.9)*go
  // the head comes up every few seconds, and only the leading one does it
  const look=(down||i)?0:Math.max(0,Math.sin(t*.52+n%11)-.72)*3.6
  const h=ground+(down?0:Math.abs(step)*.012)
  drew=true
  put(a,v-f*.1,h+.19,.3,.44,.26,BRK)                 // the body, low and broad
  put(a,v-f*.26,h+.2,.28,.22,.25,BRK_D)              // the rump, the heavier end
  put(a,v+f*.04,h+.21,.26,.2,.24,BRK)                // the shoulder
  // A GRIZZLED BAND DOWN THE SPINE. A badger is 30 cm tall and the camera looks DOWN, so what you
  // actually get of one is its top - and the first version's top was one unbroken slab of grey the
  // size of a dinner plate. One darker box along the back is the difference between an animal and a
  // paving stone from the only angle that matters.
  put(a,v-f*.08,h+.33,.17,.46,.05,BRK_D)
  // THE WHITE HEAD, long and wedge-shaped, down in the leaves or raised. Longer than it is wide,
  // because a badger's head is a wedge and because the stripes need room to be stripes.
  put(a,v+f*.22,h+.15+look*.09,.26,.22,.18,BRK_W)
  // THE TWO BLACK STRIPES. ALONG the head, not across it - a band across the face is a mask and a
  // badger has not got one; the raccoon in this same file does, which is why it is worth saying. And
  // they are INBOARD of the head's edge, with white outside them: set flush with the outline they
  // read as two black ears on a white head rather than as stripes through the eyes, which is what
  // looking at the first version in a viewer showed and no measurement would have.
  for(const d of [-1,1])
   put(a+d*.07,v+f*.22,h+.175+look*.09,.055,.26,.15,BRK_B)
  put(a,v+f*.37,h+.14+look*.08,.12,.11,.1,BRK_B)     // the black snout on the end of it
  put(a,v+f*.43,h+.15+look*.08,.055,.045,.045,BRK_B) // and the nose
  for(const d of [-1,1]){
   put(a+d*.085,v+f*.13,h+.28+look*.07,.06,.045,.05,BRK_W)  // small white-tipped ears
   for(const k of [-1,1])
    put(a+d*.115,v+f*(-.1+k*.16+d*k*.035*step),ground+.07,.075,.09,.15,BRK_L)   // five short black legs
  }
  put(a,v-f*.4,h+.2,.1,.14,.1,BRK_W)                 // a short pale tail
 }
 return drew&&'badger'
}

// ------------------------------------------------------------------------------------------ WEASEL
//
// THE BOUND IS THE ANIMAL. A weasel is 20 cm long and 4 cm high; there is no pose in which that is a
// silhouette. What you see of one crossing a track is the SHAPE OF ITS MOVEMENT - it runs with its
// hind feet landing where its fore feet were, so the back arches right up into a hoop on every bound,
// and a small chocolate thing that becomes a hoop twice a second is a weasel and nothing else.
//
// So the body is three segments with the middle one lifted by the bound, hard, and the cream belly is
// drawn under it: the pale underside flashing as the back arches is how you see it against grass.
// It ends each run stood bolt upright, which is the other thing a weasel does.
function doWeasel(s,g,b,n,G,t,x,plain,knocked){
 // The same leg as the rest of the walkers: it ran one way and vanished for a quarter of its round,
 // and the chunk fell through the chain behind it - one of these verges was measured coming back as
 // a pair of DONKEYS when the weasel was away. A weasel bounds up a track and bounds back.
 const {p:ph,f,go}=flow(g,n)
 const lane=k=>b.y+VERGE+(k/WSL_RUN)*SPAN
 const pick=side=>{const a=x+side*(8+(n>>2)%6)
  for(const k of [0,WSL_RUN/2,WSL_RUN])if(!clear(b,a,lane(k)))return null
  return a}
 const a0=pick((n%2)?1:-1)??pick((n%2)?-1:1)
 if(a0==null)return false
 // it weaves along the bank rather than running a straight line
 const a=a0+Math.sin(ph*.8+n%5)*.35
 const v=lane(ph)
 const ground=G(g.seed,a,v)
 const put=knocked(s,g,b.id+'/weasel',a,v,ground)||plain
 const down=put!==plain
 // UP ON ITS HIND LEGS at the end of the run. Pure function of the phase, like the squirrel's sit.
 const rear=!down&&ph>WSL_RUN-2.2
 const arch=(down||rear)?0:Math.max(0,Math.sin(ph*7.6))
 const h=ground+.05
 if(rear){
  // the periscope: vertical, which from the side is a 30 cm pale-fronted post with two round ears
  put(a,v,h+.1,.1,.11,.2,WSL)                        // the hind quarters
  put(a,v+f*.02,h+.26,.09,.09,.2,WSL)                  // the long body, upright
  put(a,v+f*.05,h+.27,.065,.06,.17,WSL_C)              // the cream front of it
  put(a,v+f*.02,h+.42,.1,.11,.1,WSL)                   // the head
  put(a,v+f*.08,h+.4,.065,.07,.065,WSL_C)              // the pale muzzle
  put(a,v+f*.115,h+.42,.035,.03,.035,EYE)              // the nose
  for(const d of [-1,1]){
   put(a+d*.042,v,h+.49,.04,.03,.045,WSL_L)          // two small round ears, set low and wide
   put(a+d*.045,v+f*.08,h+.33,.03,.04,.06,WSL_C)       // the forepaws, held in
  }
  for(const k of [0,1,2])                            // the tail, hanging down behind as a prop
   put(a,v-f*(.1+k*.025),h+.14-k*.06,.055-k*.005,.1,.09,k===2?WSL_T:WSL)
 }else{
  // MID-BOUND. Three body segments: the middle one is the hoop and it goes up by a third of the
  // animal's length, which looks like an exaggeration written down and is not.
  put(a,v-f*.1,h+.04+arch*.01,.09,.14,.09,WSL)         // the hind quarters, on the ground
  put(a,v+f*.01,h+.05+arch*.12,.085,.16,.085,WSL_L)    // the loin - THE HOOP
  put(a,v+f*.015,h+.015+arch*.1,.07,.14,.05,WSL_C)     // the cream belly under it, flashing
  put(a,v+f*.14,h+.04,.085,.14,.085,WSL)               // the shoulders, back down
  put(a,v+f*.25,h+.045,.095,.1,.095,WSL)               // the head, low and out in front
  put(a,v+f*.32,h+.035,.065,.07,.065,WSL_C)            // the pale muzzle
  put(a,v+f*.355,h+.05,.035,.03,.035,EYE)              // the nose
  for(const d of [-1,1]){
   put(a+d*.04,v+f*.21,h+.095,.04,.03,.04,WSL_L)       // the ears
   put(a+d*.045,v+f*.17,ground+.03,.035,.055,.06,WSL)  // forefeet, reaching forward
   put(a+d*.045,v-f*.14,ground+.03,.035,.055,.06,WSL)  // hind feet, landing where they were
  }
  for(const k of [0,1,2])                            // the tail, streamed straight out behind
   put(a,v-f*(.22+k*.09),h+.04+arch*.02*(k+1),.055-k*.005,.1,.055,k===2?WSL_T:WSL)
 }
 return 'weasel'
}

// ------------------------------------------------------------------------------------------ MARMOT
//
// IT STANDS ON A ROCK, and that is the only reason a 50 cm animal works in country this bare. Nothing
// else alive in this world is on top of anything: put a fat tawny post on a grey boulder on an empty
// alpine saddle, half a metre clear of the ground, and it is the most visible small animal in the
// game - the thing the eye goes to on a bare slope is whatever is standing up on the skyline.
//
// Three of them: the sentinel up on its perch and two grazing low on the grass below. When a car
// comes the sentinel DROPS TO ALL FOURS - a marmot bolts for its burrow, and the drop is the whole
// alarm because what you lose is the only vertical thing in the frame.
function doMarmot(s,g,b,n,G,t,x,plain,knocked){
 const side=(n%2)?1:-1
 const base=x+side*(9+(n>>3)%6)
 const av=b.y+VERGE+4+((n>>7)%5)*6.2
 if(!clear(b,base,av))return false
 let drew=false
 for(let i=0;i<3;i++){
  const a=base+((i*5+n)%4)*.9-1.3, v=av+((i*7)%4)*2.3
  if(!clear(b,a,v))continue
  const ground=G(g.seed,a,v)
  const put=knocked(s,g,b.id+'/marmot'+i,a,v,ground)||plain
  const down=put!==plain
  drew=true
  if(i===0){
   // THE PERCH. Small on purpose - 90 cm across and 45 high, which is a stone a marmot sits on and
   // not one of the world's `boulder` models. Drawn through put() with the rest of the animal, so a
   // car that hits the sentinel sends the whole thing over; the stone is part of the silhouette and
   // leaving it standing with the animal gone would read as a bug.
   put(a,v,ground+.17,.9,.78,.34,PERCH)
   put(a+.06,v-.05,ground+.4,.62,.54,.14,PERCH_D)
   const alarm=down?1:clamp(closing(s,g,a,v)*2.2)
   const rz=ground+.47                               // the top of the rock
   // STANDING, or dropped to all fours. One number, interpolated, so it sinks rather than snaps.
   const stand=1-alarm
   const h=rz+.02
   const sway=down?0:Math.sin(t*.9+n%13)*.018*stand
   put(a+sway,v-.02-alarm*.06,h+.1+stand*.07,.2+alarm*.07,.24+alarm*.14,.2+stand*.16,MAR)   // haunches/body
   put(a+sway,v+.06+alarm*.08,h+.3+stand*.17,.19,.2+alarm*.1,.26-alarm*.1,MAR_P)            // the chest, upright
   // proud of the chest, not inside it - the same fault the squirrel had, found the same way
   put(a+sway,v+.145+alarm*.1,h+.3+stand*.17,.13,.14,.2-alarm*.08,MAR_B)                    // its pale front
   put(a+sway,v+.1+alarm*.16,h+.54+stand*.14,.18,.19,.18,MAR)                               // the head
   put(a+sway,v+.2+alarm*.18,h+.52+stand*.14,.11,.1,.11,MAR_D)                              // the blunt muzzle
   put(a+sway,v+.26+alarm*.18,h+.54+stand*.14,.05,.045,.05,EYE)                             // the nose
   for(const d of [-1,1]){
    put(a+d*.07+sway,v+.08+alarm*.14,h+.69+stand*.13,.055,.045,.06,MAR_D)                   // small ears, flat to the skull
    put(a+d*.07+sway,v+.19+alarm*.04,h+.4+stand*.1,.05,.055,.1,MAR_B)                       // forepaws at the chest
   }
   // THE TAIL, and the offset on `alarm` is 15 cm and not 4 for a measured reason: dropping to all
   // fours lengthens the body by 14 cm towards the rear, and at the smaller offset the first tail
   // segment finished up wholly inside it every time a car came near.
   for(let k=0;k<3;k++)                                                                     // the short thick tail
    put(a+sway,v-.18-k*.07-alarm*.15,h+.08+stand*.04+k*.01,.08-k*.008,.09,.08,k===2?MAR_D:MAR)
  }else{
   // GRAZING. Low, horizontal, nose in the turf - these two are what makes the sentinel read as a
   // sentinel rather than as the only animal here.
   const h=ground+.02
   const bob=down?0:Math.sin(t*1.3+i*2.4)*.022
   put(a,v,h+.13,.23,.34,.22,MAR)                    // the body
   put(a,v-.14,h+.14,.22,.18,.23,MAR_P)              // the haunch
   put(a,v+.21,h+.1+bob,.17,.15,.16,MAR)             // the head, down
   put(a,v+.3,h+.08+bob,.11,.1,.1,MAR_D)             // the muzzle
   put(a,v+.355,h+.1+bob,.05,.04,.05,EYE)            // the nose
   for(const d of [-1,1]){
    put(a+d*.065,v+.15,h+.19+bob,.055,.045,.055,MAR_D)                 // ears
    for(const k of [-1,1])put(a+d*.09,v+k*.13,ground+.05,.06,.08,.1,MAR_D)   // four short legs
   }
   for(let k=0;k<2;k++)put(a,v-.26-k*.07,h+.13,.08,.09,.08,k?MAR_D:MAR)     // the tail
  }
 }
 return drew&&'marmot'
}

// ----------------------------------------------------------------------------------------- RACCOON
//
// THE RINGED TAIL AND THE MASK, and they are drawn as hard as the boxes allow: five alternating bands
// down a tail held out behind, and a black band across a near-white face. Those two patterns are the
// only STRIPED things in a city, where everything else is grey, and that is what makes a 60 cm animal
// readable at kerb distance.
//
// Two of them, at a bin - one UP ON ITS HIND LEGS with its forepaws over the rim, which is both what
// a raccoon does and the thing that lifts it clear of the street furniture, and one on the pavement
// beside it. When a car comes the one on the bin DROPS OFF IT.
//
// WHERE THEY STAND is fauna-city.js's construction, which is worth not working out a second time: the
// carriageway is on the chunk-edge side of any street furniture and the block is on the centre side,
// whichever way the lattice has bent the street, so walking INWARD from the bin is walking further
// onto the footway by construction. 0.6 to 2.1 m inward is squarely on it.
function doRaccoon(s,g,b,n,G,t,plain,knocked){
 const bin=binOf(b)
 if(!bin)return false
 const cx=b.x+24,cy=b.y+24
 let nx=cx-bin.x,ny=cy-bin.y
 const nl=Math.hypot(nx,ny)||1
 nx/=nl;ny/=nl
 const px=-ny,py=nx                                  // along the pavement
 const hard=closing(s,g,bin.x+nx*1.2,bin.y+ny*1.2)
 for(let i=0;i<2;i++){
  // the climber is right at the bin facing it; the other stands along the footway facing down the
  // street, which is why each gets its own frame rather than one being drawn in the other's
  const inw=i?2.1:.62, along=i?.95:-.1
  const a=bin.x+nx*inw+px*along, v=bin.y+ny*inw+py*along
  const ground=G(g.seed,a,v)
  const put=knocked(s,g,b.id+'/raccoon'+i,a,v,ground)||plain
  const down=put!==plain
  // 1 = up on the bin, 0 = on all fours. The climber comes down as a car closes; the other was never up.
  const rise=i?0:(down?0:1-clamp(hard*2.3))
  const z=.02+rise*.42
  const paw=down?0:Math.sin(t*2.3+i*2.1)*.03
  const q=frame(put,a,v,ground,i?px:nx,i?py:ny)
  q(0,0,z+.17+rise*.04,.26,.4-rise*.12,.24+rise*.06,RAC)          // the body
  q(0,-.2,z+.18,.24,.2,.23,RAC_D)                                 // the dark rump
  q(0,.17,z+.2+rise*.1,.23,.19,.22,RAC)                           // the shoulders
  q(0,.3,z+.19+rise*.14,.22,.17,.17,RAC_F)                        // THE PALE FACE
  // THE MASK, ACROSS the face and not along it - this is the one animal here whose black band does go
  // across, and the badger in this same file is the reason that is worth saying out loud.
  q(0,.315,z+.225+rise*.14,.24,.09,.07,RAC_M)
  q(0,.42,z+.17+rise*.13,.11,.12,.1,RAC_F)                        // the pointed muzzle
  q(0,.49,z+.18+rise*.13,.05,.045,.045,RAC_M)                     // the black nose
  for(const d of [-1,1]){
   q(d*.085,.25,z+.3+rise*.13,.06,.05,.075,RAC_F)                 // two pale ears, set wide
   // the forepaws. Over the rim of the bin when it is up, on the pavement when it is not - a raccoon
   // with its hands on something is half of why you know what it is.
   q(d*.085,.24+rise*.12,.1+rise*.48+paw,.055,.07,.09+(1-rise)*.04,RAC_M)
   q(d*.105,-.02,.09,.07,.09,.16-rise*.05,RAC_M)                  // and the hind legs under it
  }
  // THE TAIL, five bands, held out behind and a little up. Alternating pale and black, and the bands
  // are the reason this is five boxes and not one: one box is a grey tail, and every other animal in
  // a city in this game is already grey.
  for(let k=0;k<5;k++)
   q(0,-.36-k*.1,z+.19+k*.022,.1-k*.008,.11,.1-k*.006,k%2?RAC_M:RAC_B)
 }
 return 'raccoon'
}

// ----------------------------------------------------------------------------------------- OPOSSUM
//
// IT PLAYS DEAD, and nothing else in this world does. As a car gets within about two seconds the
// whole animal KEELS OVER STIFF ON ITS SIDE with its tail curled, and as the car goes away it gets up
// and carries on waddling. That is a thing you would stop the car to look at, which is the bar a small
// animal has to clear.
//
// HOW A BOX LIES DOWN. There is no way to tilt one - the yaw argument never reaches a painter (see
// frame() above) and there is no pitch or roll at all - so a roll is done by interpolating the
// OFFSETS and SWAPPING THE EXTENTS: at k=1 a box's across-offset becomes its height above the ground,
// its height becomes minus its across-offset, and its across and up extents change places. At k=0 it
// is upright, at k=1 it is flat on its side, and in between it is a linear blend, which is not a
// rotation and reads as one perfectly well at this size.
//
// THE CLEARANCES HAVE TO HOLD AT EVERY k AND NOT JUST AT 0 AND 1, which is the thing this cost a
// rewrite to learn. Written with the feet 9.5 cm out from the spine they were clear of the body
// standing and clear of it lying down, and WHOLLY INSIDE IT for the half-second in between - found by
// sweeping the animal at ten clock times in three states and asking what fraction of each box's
// surface the other boxes cover, which is the only way anything was ever going to see it.
//
// The rest of the animal is deliberately plain grey - what carries it is the LONG BARE PINK TAIL,
// which is the one pink thing in the whole game, and the white face against it.
function doOpossum(s,g,b,n,G,t,plain,knocked){
 const bin=binOf(b)
 if(!bin)return false
 const cx=b.x+24,cy=b.y+24
 let nx=cx-bin.x,ny=cy-bin.y
 const nl=Math.hypot(nx,ny)||1
 nx/=nl;ny/=nl
 const px=-ny,py=nx
 // IT WADDLES BACK PAST THE BIN INSTEAD OF LEAVING. The gate was `if(ph>POS_RUN)return false` and a
 // quarter of the round was an empty pavement - and a city chunk this file has claimed and does not
 // draw in goes to the next painter in city/fauna.js's chain, which is how two of these streets were
 // measured coming back as a SEAL. An opossum works a bin and the bins either side of it, which is
 // what the leg below is: up the footway, a pause, and back down it.
 //
 // The whole animal is drawn through frame(), which takes the facing as a vector - so turning it
 // round is multiplying that vector by f, and not one of the thirty-odd offsets below has to know.
 const {p:ph,f,go}=waddle(g,n)
 // it waddles ALONG the footway, 1.5 m in from the bin - past it and on down the street
 const inw=1.5, along=-3.4+(ph/POS_RUN)*7.4
 const a=bin.x+nx*inw+px*along, v=bin.y+ny*inw+py*along
 const ground=G(g.seed,a,v)
 const put=knocked(s,g,b.id+'/opossum',a,v,ground)||plain
 const hit=put!==plain
 // 0 = waddling, 1 = flat on its side. BEING RUN OVER IS NOT THE SAME AS PLAYING DEAD: knocked() is
 // already laying the animal over, so the act is switched off then or it would be toppled twice and
 // end up inside the pavement.
 const k=hit?0:clamp(closing(s,g,a,v)*2.4)
 const step=(hit||k>.4)?0:Math.sin(ph*5.6)*go
 const LIFT=.16
 const fr=frame(put,a,v,ground,px*f,py*f)
 const q=(du,dv,dz,ac,al,h,c)=>fr(du*(1-k)+dz*k, dv, dz*(1-k)+(LIFT-du)*k, ac*(1-k)+h*k, al, h*(1-k)+ac*k, c)
 q(0,-.06,.17,.26,.42,.22,POS)                       // the body
 q(0,-.27,.18,.24,.2,.21,POS_D)                      // the heavier rump
 q(0,.14,.18,.23,.18,.2,POS)                         // the shoulders
 q(0,.31,.16,.18,.17,.16,POS_F)                      // THE WHITE FACE, which is most of the head
 q(0,.44,.14,.1,.12,.1,POS_F)                        // the long pointed snout
 q(0,.515,.15,.045,.04,.04,POS_P)                    // and the pink nose on the end of it
 // the grizzled saddle over the back, which rocks with the waddle - short legs and a long body is a
 // thing that rolls side to side, and that rocking is most of what says this is not a cat
 q(step*.03,.02,.3,.2,.3,.05,POS_D)
 for(const d of [-1,1]){
  q(d*.085,.27,.29,.065,.055,.085,POS_E)             // two black leathery ears
  // THE FEET. 17 cm out, which is wider than it looks like it needs to be and is the clearance that
  // holds all the way through the keel-over rather than only at each end of it.
  q(d*.17,.14,.06,.05,.07,.12,POS_P)                 // the pink forefeet
  q(d*.175,-.2,.06,.055,.075,.12,POS_P)              // and hind feet
 }
 // THE TAIL. Five tapering pink segments, carried out behind and curled UP at the tip when it is
 // walking and CURLED ROUND ITSELF when it has keeled over - which is what the animal actually does,
 // and is the clearest thing about the dead pose from a car.
 for(let i=0;i<5;i++){
  const curl=(1-k)*i*.014+k*i*.03
  q(k*i*.05, -.44-i*.105+k*i*.045, .15+curl, .075-i*.007,.11,.075-i*.006, i===4?POS_F:POS_P)
 }
 return 'opossum'
}

// ------------------------------------------------------------------------------------------- OTTER
//
// THREE IN A LINE GOING INTO THE WATER, and one of them stood bolt upright behind. An otter on a bank
// is a dark hump; three humps nose to tail is a family, and a family is a thing. The one at the front
// is already half in with its back arched over the edge, the middle one is coming down the slide
// behind it, and the one at the back is PERISCOPING - up on its hind legs with its paws at its chest
// looking at you, which is 70 cm of vertical otter and the only part of this you read at distance.
//
// The whole group is set on the bank the march in bankAt() found and faces out over the water, so
// they are going from the land into the river rather than standing in either.
function doOtter(s,g,b,n,G,t,plain,knocked){
 const at=bankAt(g,b,n)
 if(!at)return false
 // out over the water is away from the land; at.dx,at.dy points AT the land
 const wx=-at.dx, wy=-at.dy, sx=-wy, sy=wx
 let drew=false
 for(let i=0;i<3;i++){
  // strung back from the waterline onto the bank: the first a little out over it, the last 1.8 m up
  const back=-.5+i*1.15
  const a=at.a+at.dx*back+sx*((i*5+n)%3-1)*.3, v=at.v+at.dy*back+sy*((i*5+n)%3-1)*.3
  const ground=G(g.seed,a,v)
  const put=knocked(s,g,b.id+'/otter'+i,a,v,ground)||plain
  const down=put!==plain
  const rear=i===2&&!down
  drew=true
  // the slide: the two in front rock forward and back down the bank, offset per animal so they are
  // not one animal drawn three times
  const slip=down?0:Math.sin(t*.85+i*2.3)
  const z=.04+(i===0?.02*slip:0)
  const q=frame(put,a,v,ground,wx,wy)
  if(rear){
   // UP ON ITS HIND LEGS. The pale throat faces you, which is the brightest thing on the animal, and
   // it is set PROUD of the chest - drawn flush it was wholly inside it and could not be seen at all.
   q(0,0,z+.14,.19,.24,.28,OTT)                          // the haunches and the base of the tail
   q(0,.03,z+.37,.18,.2,.26,OTT)                         // the body, upright
   q(0,.125,z+.38,.13,.13,.22,OTT_C)                     // THE PALE THROAT
   q(0,.05,z+.6,.19,.2,.17,OTT)                          // the broad flat head
   q(0,.15,z+.58,.12,.12,.11,OTT_C)                      // the pale muzzle
   q(0,.225,z+.6,.055,.05,.05,OTT_N)                     // the nose
   for(const d of [-1,1]){
    q(d*.085,.03,z+.72,.055,.05,.05,OTT_L)               // tiny high-set ears
    q(d*.085,.15,z+.44,.05,.06,.1,OTT_C)                 // the paws held at the chest
    for(const kk of [-1,1])q(d*.095,kk*.06,.06,.06,.08,.12,OTT_L)   // hind feet, flat under it
   }
   for(let kk=0;kk<4;kk++)                               // the thick tail, down behind as a prop
    q(0,-.18-kk*.13,z+.1-kk*.015,.13-kk*.012,.16,.11-kk*.012,kk===3?OTT_N:(kk%2?OTT_L:OTT))
  }else{
   // HUMPED, nose down the bank. The arch over the spine is what makes a wet brown animal read as
   // alive rather than as a log on a shore, which in this zone is a real risk.
   const hump=down?0:.03+Math.abs(slip)*.04
   q(0,0,z+.13,.2,.42,.2,OTT)                            // the long body
   q(0,0,z+.23+hump,.18,.3,.08,OTT_L)                    // the arched back
   q(0,.28,z+.12,.19,.2,.17,OTT)                         // the head, low and out over the water
   q(0,.4,z+.1,.12,.12,.1,OTT_C)                         // the pale muzzle
   q(0,.47,z+.12,.05,.045,.045,OTT_N)                    // the nose
   // THE THROAT AND THE FOREPAWS WERE ONLY DRAWN IN THE UPRIGHT POSE, and that is how an otter
   // knocked over lost three parts of itself: `rear` is false once it is down, so being run over
   // switched it to this pose and quietly deleted the pale throat and both front paws. The same
   // fault as the swan whose wings vanished and the turkey whose fan shrank. An animal has the same
   // anatomy in every pose - what a pose changes is where the parts ARE. Nose down the bank the
   // throat shows under the low head and the forepaws are on the ground in front, which is also
   // what the animal actually looks like.
   q(0,.34,z+.05,.12,.12,.1,OTT_C)                       // the pale throat, under the lowered head
   for(const d of [-1,1]){
    q(d*.08,.22,z+.21,.05,.045,.05,OTT_L)                // ears
    q(d*.075,.36,z+.03,.05,.07,.06,OTT_C)                // the forepaws, planted out in front
    for(const kk of [-1,1])q(d*.105,kk*.14,.05,.06,.08,.1,OTT_L)    // four short legs
   }
   for(let kk=0;kk<4;kk++)                               // the tapering tail, dragging behind
    q(0,-.26-kk*.12,z+.11,.13-kk*.013,.15,.1-kk*.012,kk===3?OTT_N:OTT)
   // and the ring left in the water by the one that is in it
   // ALWAYS DRAWN, COLLAPSED WHEN DOWN, rather than skipped - because skipping a box SHIFTS EVERY
   // INDEX AFTER IT, and the checks that compare a standing animal with a knocked one box for box
   // pair them by position in the list. One omitted ripple made all three otters' parts line up
   // against the wrong counterparts. Same discipline as the turkey's fan, which is always five
   // feathers whether folded flat or spread: a painter emits the same boxes in the same order every
   // frame, and what changes is their size and place.
   if(i===0)put(at.a-at.dx*.5,at.v-at.dy*.5,ground+.01,
    down?.04:.5+Math.abs(slip)*.3,down?.04:.5,.03,RIPPLE)
  }
 }
 return drew&&'otter'
}

// ------------------------------------------------------------------------------------------ BEAVER
//
// IT IS CARRYING SOMETHING. Nothing else alive in this world carries anything, and a 70 cm animal
// dragging a 1.3 m cut branch along a bank is a silhouette three times its own length - which is the
// answer to a small animal in a zone you only ever see across water.
//
// The other half of it is the FLAT PADDLE TAIL, drawn wide and thin and dark, lying flat on the ground
// behind the animal where a camera looking down sees the whole of it. A beaver without the paddle is
// a large brown rodent; with it, it is the only animal in the game with a plank for a tail. And a
// gnawed stump stands at the top of the bank with a PALE CHEWED POINT on it, which is where the branch
// came from - the two together tell the story without a word.
function doBeaver(s,g,b,n,G,t,plain,knocked){
 const at=bankAt(g,b,n)
 if(!at)return false
 const wx=-at.dx, wy=-at.dy, sx=-wy, sy=wx
 // IT WORKS THE BRANCH DOWN THE BANK AND BACK UP IT, and the comment at the bottom of this function
 // is the reason that had to change. The gate was `if(ph>BVR_RUN)return false`, so for 22% of the
 // round - measured - this claim drew NOTHING, and that included THE STUMP, which the note below
 // calls "the one part of this animal still there when the beaver is in the water". It was not
 // there: it is drawn after the gate, so it went with the animal. A bank with a gnawed stump and no
 // beaver is the story; a bank with nothing on it is a bank.
 //
 // The chunk did not go empty either, which is worse than if it had. A claim that draws nothing
 // returns false and city/fauna.js hands the chunk to the next painter in the chain: measured on
 // chunk -18,24 of seed 413, that bank is a BEAVER for 38 seconds and a GREBE for 13, over and over.
 //
 // So: 17 units down the bank, 3 stood at the water's edge with the branch, 17 back up to the stump,
 // 3 stood at the stump - an 89 s round with the animal on the bank for every second of it. `f` turns
 // it round on the way up, which costs nothing because every box goes through frame() and frame
 // takes the facing as a vector.
 const {p:ph,f,go}=haul(g,n)
 // it hauls from the stump down to the water: 2.6 m up the bank at the start, at the edge at the end
 const back=2.6-(ph/BVR_RUN)*3.1
 const a=at.a+at.dx*back, v=at.v+at.dy*back
 const ground=G(g.seed,a,v)
 const put=knocked(s,g,b.id+'/beaver',a,v,ground)||plain
 const down=put!==plain
 const step=down?0:Math.sin(ph*4.3)*go
 const z=.04+(down?0:Math.abs(step)*.015)
 const q=frame(put,a,v,ground,wx*f,wy*f)
 q(0,0,z+.21,.34,.5,.34,BVR)                              // the body, a barrel
 q(0,-.3,z+.2,.32,.24,.3,BVR_L)                           // the heavy rear
 q(0,.3,z+.24,.3,.22,.26,BVR)                             // the shoulders
 q(0,.47,z+.19,.24,.22,.22,BVR_L)                         // the blunt head, carried low with the load
 q(0,.62,z+.16,.15,.13,.14,BVR_L)                         // the muzzle
 // THE INCISORS. Two orange teeth, and orange is a colour nothing else in this zone has - at this
 // size they are four centimetres across and they still read, because of what is round them.
 for(const d of [-1,1])q(d*.035,.7,z+.12,.035,.05,.07,BVR_I)
 for(const d of [-1,1]){
  // the ears stand PROUD of the shoulder, not in it: at z+.3 they were wholly inside the box
  // behind them, which on a 70 cm animal is both ears gone
  q(d*.125,.38,z+.4,.06,.05,.055,BVR_T)                   // small round ears
  for(const kk of [-1,1])q(d*.155,kk*.16,.07,.09,.1,.15,BVR_T)   // four short legs
 }
 // THE PADDLE, flat on the ground behind: two boxes, 40 cm across and 6 cm thick, which is the widest
 // thin thing on any animal in this game.
 q(0,-.56,.07,.4,.3,.06,BVR_T)
 q(0,-.8,.065,.3,.22,.05,BVR_T)
 // THE BRANCH IT IS DRAGGING, from the jaws back past its flank: bark, one peeled length and two
 // twigs. It trails out to one side, which is how a dragged branch behaves and is also what keeps it
 // clear of the animal's own boxes at every point of the haul.
 // THE BRANCH STARTS IN THE JAWS. At 0.78 m along it began eight centimetres past the teeth and
 // twenty to the side: a 1.3 m stick travelling alongside a beaver that was not touching it, which
 // looks like a bug and not like hauling. It overlaps the muzzle now.
 for(let kk=0;kk<4;kk++)
  q(.1+kk*.1,.7+kk*.34,z+.3-kk*.02,.09,.36,.09,kk===1?PEEL:BARK)
 // and the two side twigs grow OUT OF a segment rather than near one - the second of them was 15 cm
 // clear of the branch, a stick floating beside a stick
 q(.46,1.4,z+.34,.05,.2,.05,BARK)
 q(.34,1.52,z+.34,.05,.2,.05,BARK)
 // THE STUMP IT COMES OFF, at the top of the bank: gnawed to a point with the pale cut face up where
 // you can see it. It is drawn here in every frame now - the gate above used to take it with the
 // animal, so the bank was bare rather than being "the one part of this still there when the beaver
 // is in the water", which is what this comment claimed.
 //
 // AND IT HAS ITS OWN KEY, which is the rule the whole chain works to - every member keyed at its
 // own drawn position, never one key for the group (city/fauna-arctic.js's header). It was going
 // through the BEAVER'S put(): knocked() translates and tilts a box by its height above the animal's
 // own ground, so a stump three metres up the bank was dragged a metre sideways and laid over every
 // time a car caught the beaver three metres below it. Keyed for itself it stands while the beaver
 // goes over, and a car that drives into the stump knocks the stump down - which is the right way
 // round and is what tools/faunanan.mjs asks for (it drives a car to every box the claim draws, so
 // a box with no key of its own and nobody else's reach is a box left standing).
 {const sa=at.a+at.dx*3.1, sv=at.v+at.dy*3.1, sg=G(g.seed,sa,sv)
  const sput=knocked(s,g,b.id+'/beaverStump',sa,sv,sg)||plain
  const r=frame(sput,sa,sv,sg,wx,wy)
  r(0,0,.18,.3,.3,.36,BARK)
  r(0,0,.44,.2,.2,.14,PEEL)
  r(.3,-.05,.04,.26,.2,.08,PEEL)}                         // chips round its foot
 return 'beaver'
}
