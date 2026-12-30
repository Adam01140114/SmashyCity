// TEN LARGE WILD MAMMALS, AND THE ONE QUESTION THAT CHOSE ALL TEN.
//
// (city/fauna.js for the shape of a fauna file; city/fauna-herds.js for the worked example and for
// the story of the panda that drew in zero chunks; city/fauna-insects.js for the residue discipline
// this file copies.)
//
// THE PROBLEM WITH A BIG BROWN ANIMAL IS THAT THIS WORLD ALREADY HAS SEVEN OF THEM. Deer, cattle,
// reindeer, sheep, camels, moose, goats, boar, wolves, fox, coyote - an eleventh brown quadruped
// standing in a field is not a new animal, it is the deer again with a different number in the
// catalogue. At 40 m/s you do not read a coat, a face or a species. You read TWO things:
//
//   THE OUTLINE AGAINST THE GROUND - is it upright, is it long and low, is it taller than the car,
//   does it have something sticking off it that nothing else has?
//   THE MASS - does it look like it would stop a car, or like it would be stopped by one?
//
// So every one of these ten was chosen for a shape, and where two of them could have read alike they
// were pushed apart on purpose. The pair worth reading about is the yak and the musk ox, which are
// both shaggy horned cattle of cold places and could trivially have been the same animal twice: the
// YAK is ONE, drawn with NO LEGS AT ALL - a black curtain that reaches the ground, which is what a
// yak actually looks like and is an outline nothing else in this game has - and the MUSK OX is FIVE
// IN A RING facing outward with pale legs showing under a pale saddle. One is a solid dark block
// that moves; the other is a wheel of animals that does not. They also share no zone at all - the
// yak is in the monsoon highlands and the high snow, the musk ox on the windswept end of the Divide
// and the banks of the frozen river - so you never meet the two of them together.
//
// What each one is, in the order they are drawn below, and the one thing it has that nothing else
// here does:
//
//   brownBear    STANDS UP. The only animal in this world on two legs. A 2.3 m dark column.
//   bearFishing  The only animal with a FISH IN THE AIR over it.
//   bison        Head carried BELOW the shoulder - a hump with a head hanging off the front of it -
//                and one of the five rolling on its back in a wallow with its legs in the air.
//   elk          Nose pointed STRAIGHT UP, antlers laid flat back along the shoulders. The bugle.
//   ibex         HORNS LONGER THAN THE BODY, two arcs swept back over the spine, on a skyline.
//   yak          NO LEGS. A black skirt to the ground.
//   mustangs     The only thing out here moving at a FLAT GALLOP, manes and tails streaming level.
//   lynx         A CAT WITH NO TAIL, tall on its legs, with two black spikes off its ears.
//   cougar       A TAIL HANGING IN THE AIR off a rim, as long as the animal it belongs to.
//   muskOx       A RING of five, heads out. A group shape, not an animal shape.
//
// ---------------------------------------------------------------------------------------------
// THE HASH RESIDUES THIS FILE TAKES. A residue is a shared resource; two agents have already
// collided on one here and it cost the giant panda every chunk it asked for (fauna-herds.js).
//
//   EVERY ANIMAL IN THIS FILE IS ON A DISTINCT RESIDUE OF 13, and nothing else in city/fauna-*.js
//   uses modulo 13 for PLACEMENT. Swept before choosing and again before committing: the placement
//   moduli in use across the other fourteen files are 2, 3, 4, 5, 7, 8, 10 and ALL of 11. 13 was
//   free, it is prime, so it shares no factor with any of them, and it leaves three residues for
//   whoever is next.
//
//   `grep n%13 city/fauna-*.js` DOES hit city/fauna-birds.js, four times, and none of them is a
//   predicate - they are animation phases (`t*.055+(n%13)/13`, `t*.5+n%13`), which decide WHEN a
//   bird is where in its cycle and never WHICH CHUNK it is in. Two animals may share a modulus in
//   their clocks all day; only a predicate can take a chunk away from another animal. Worth saying
//   out loud, because the next person to grep this will find those four lines and wonder.
//
//     n%13===0  brownBear    n%13===4  ibex      n%13===7  lynx
//     n%13===1  bearFishing  n%13===5  yak       n%13===8  cougar
//     n%13===2  bison        n%13===6  mustangs  n%13===9  muskOx
//     n%13===3  elk
//     (10, 11 and 12 are deliberately left free.)
//
// WHAT A DISTINCT RESIDUE DOES NOT BUY YOU, and this is the part the panda paid for. The chain in
// city/fauna.js asks this file LAST, so any chunk an earlier file claims is a chunk these animals
// silently do not get, whatever residue they are on.
//
// MEASURED over 19,340 chunks of seed 413 that the game really asks the chain about (see the next
// section - that qualification is load-bearing), against the real chain and the real ground: these
// ten painters would draw in 420 chunks on their own and draw in 156 of them. TWO HUNDRED AND
// SIXTY-FOUR, 63%, are taken by something earlier.
//
// That is a much bigger share than modulo 13 suggests and it is worth knowing why: the desert is
// crowded. The camel caravan takes 45 chunks from the mustangs and the bison, the jackrabbit 28, the
// coyote 27 and the roadrunner 21 - between them they own most residues of 4 and 5 across every
// desert zone, and this file is asked last. The deer's fallback takes another 28. The woodpecker and
// the wood's insects take 17 from the bear and the lynx.
//
// It is fine: a bison is not rarer for sharing the dry lake with a string of camels, it is simply in
// the next basin. What it is NOT fine to do is guess at it. The per-animal counts are what you get:
//
//   brownBear 24   bison 14   ibex 13   mustangs 22   cougar  9
//   bearFishing 8  elk  15    yak  19   lynx     22   muskOx 11
//
// ---------------------------------------------------------------------------------------------
// WHERE THEY LIVE: THE BACKCOUNTRY, WHICH WAS VERY NEARLY EMPTY.
//
// The obvious place for a large wild mammal is a field, and a field is the one place in this world
// that is full: `herd` in fauna-herds.js is the FALLBACK and claims every rural chunk nobody else
// named. But this world has a whole mountain and canyon country that no animal had ever been put
// in, because every herd predicate rejects it twice over - the Divide and the scenic route are
// `valley` or `pass` chunks and EVERY ONE of them has `over` set, and `herd`, `cattle`, `flock` and
// `reindeer` all reject both flags outright.
//
// Measured on seed 413, +-60 chunks, before this file: Twin Forks 72 chunks with NOTHING alive in
// any of them, Copper Hollow 60 with nothing, Kestrel Coast 108 with nothing, Juniper Point 48 with
// nothing, Peach Hollow 96 with nothing, Vermilion Narrows 96 with nothing, Starfall Basin 36 with
// nothing, Windward Downs 24 with nothing. Four hundred and forty chunks of high river country,
// red rock and windswept down, and not one living thing in any of it.
//
// So these ten go there, and the reason that is the right answer rather than a convenient one is
// that it is where large wild mammals ARE: bears on a headwater, elk on a divide, ibex on a crag,
// mustangs in a wash. The cost is that `over` is true of every one of those chunks, so nothing here
// may use a fixed offset off the chunk corner the way the herds do - it would stand animals on the
// scenic road. Everything below goes through `place()`.
//
// ---------------------------------------------------------------------------------------------
// HALF THE ZONES IN THIS FILE'S FIRST DRAFT COULD NEVER DRAW AN ANIMAL AT ALL, AND NO CHECK IN THIS
// REPOSITORY WOULD EVER HAVE SAID SO. This is the most useful thing in the file. Read it before you
// choose a zone for anything.
//
// The chain is reached from exactly one place, city/streets.js, and it has two `continue`s in front
// of it:
//
//     if(b.hw||b.hw2||b.lake)continue              <- every chunk with WATER as its zone
//     ...
//     if(b.north){northCoast.life(...);continue}   <- every chunk of the SCENIC ROUTE
//     ...
//     if(d<125&&this.count<4100)eventArt(this,g,b,n,ground)
//
// So no fauna file has ever drawn anything in a `lake` chunk or a `north` chunk, whatever its
// predicate says, and NOTHING REPORTS THIS. tools/faunasplit.mjs calls the chain itself, chunk by
// chunk, so it saw a healthy count in zones the game never asks about. Measured, seed 413:
//
//   NO FAUNA IS POSSIBLE IN - Open ocean 1908 chunks, Lake 857, The Sound 357, Kestrel Canyon 144,
//   Whale Sound 144, Driftwood Cove 120, Peach Hollow 96, Vermilion Narrows 96, Starfall Basin 96,
//   Juniper Ranch 84, Giant Fern Park 84, Cypress Cliffs 57, Cathedral Woods 48, Heron Summit 45,
//   Port Luma 36, Alder Lake 30, Moss Landing 24, Glasswater Falls 24, Windward Downs 24.
//
// THE BISON WAS IN THREE OF THOSE AND ONLY THOSE. It drew 22 chunks in every sweep, it passed
// tools/faunasplit.mjs by name, and it would have drawn NOT ONE BOX in the game - which is the
// panda's failure again, one layer further down, where the panda's own check cannot see it. It was
// found by driving to the chunk the numbers named and looking at an empty hillside.
//
// So every zone named below was checked against that gate before it was written down, and the
// counts further down are counts of chunks the game will really ask about. If you add a zone to
// this file, run tools/faunasplit.mjs - it now skips the chunks streets.js skips, so a zone the game
// never reaches scores zero there instead of scoring well.
import {overAt} from './roads.js'
import {ground} from './terrain.js'

const mod=(v,m)=>(v%m+m)%m
// The outer 6.6 m of every chunk is road (World.surface's own rule, written up in fauna-woods.js),
// so nothing here is placed outside VERGE..CHUNK-VERGE.
const CHUNK=48, VERGE=8

// ---------------------------------------------------------------------------------------------
// PLACE: THE ONE PIECE OF MACHINERY THIS FILE IS BUILT ON.
//
// city/fauna-snow.js found this the hard way and wrote it up: a moose placed at a fixed offset off
// the chunk corner stood INSIDE A LOG CABIN, and the fix is not a rule about Snow village, it is to
// CHOOSE the spot - candidates spread over the chunk, scored, roomiest wins. This is that idea made
// general enough for ten animals instead of one, because each of these wants a different spot:
//
//   an ibex wants the HIGHEST point in the chunk, because an ibex on a skyline is the whole animal
//   a cougar wants a RIM - the point with the ground falling away hardest, so it has something to
//     hang its tail over
//   a fishing bear wants the WATER'S EDGE - standing in it, with dry land within a few metres
//   everything else wants the ROOMIEST dry spot, which is what fauna-snow.js's clearing() gave
//
// so `score` is handed in per animal and the rest - the lanes, the items, the determinism - is
// shared. Every candidate is a function of `n` alone, so an animal is in the same place every time
// its chunk streams back in, which is the rule this whole directory is built on.
//
// THE TWO REJECTIONS, both of which a fixed offset gets wrong:
//   THE LANES. `over` is true of every backcountry chunk, so rejecting the flag rejects the whole
//     district (fauna-woods.js). Rejected PER POSITION instead, with a pad, so the animal is clear
//     of the tarmac rather than standing on the centre line.
//   THE ITEMS. Measured to the item's own FOOTPRINT, not to its anchor, because a barn is eight
//     metres across and a trail post is twenty centimetres. tools/planted.mjs found 8,278 things in
//     this world standing inside other things and the one thing this file must not do is add to it.
const roomAt=(b,a,v)=>{
 let near=1e9
 for(const o of b.items||[]){
  if(o.gone||o.pave)continue
  const dx=Math.abs(o.x-a)-(o.w||0)/2, dy=Math.abs(o.y-v)-(o.l||0)/2
  near=Math.min(near,Math.max(dx,dy))
 }
 return near
}
const laneFree=(b,a,v,pad)=>!b.over||!overAt(b.over,a-b.x,v-b.y,pad)
// GROUND AN ANIMAL COULD ACTUALLY STAND ON. Found by measuring this file against itself rather than
// by any check in the repository: the worst elk in the world had boxes TEN AND A HALF METRES below
// the ground at their own footprint, which is an elk standing at the foot of a cliff with its head
// and its antlers inside the rock. A spot can be clear of every lane and every item and still be a
// cliff face - the herds never had to solve this because a polder and a meadow are flat, and this
// file put ten animals in mountain, mesa and canyon country, where the ground can rise ten metres
// inside two.
//
// So a candidate has to be LEVEL over the animal's own footprint: the ground at four points a span
// out may not differ from the ground under its feet by more than `tol`. Big animals get a bigger
// span and no more tolerance, which is the right way round - a bison is two metres long and a lynx
// is seventy centimetres, and the bison is the one that cannot stand on a step.
//
// FOR A GROUP THE SPAN IS ONE ANIMAL, NOT THE GROUP. The five bison, the three elk, the four
// mustangs and the ring of musk oxen each get their OWN flatness test where they stand, a few metres
// out from the centre, and each stands on its own ground height - so a herd drapes over a gentle
// slope the way a real one does. Holding the CENTRE to the whole group's footprint as well was
// asking the same question twice and refusing the second time: measured, it cost the elk 13 chunks
// of 26 and the musk ox 4 of 8, for no animal that was standing anywhere it should not.
const flatAt=(g,a,v,span,tol)=>{
 const h=relief(g.seed,a,v)
 for(const [u,w] of [[0,1],[0,-1],[1,0],[-1,0]])
  if(Math.abs(relief(g.seed,a+u*span,v+w*span)-h)>tol)return false
 return true
}
// sixteen candidates on a 4x4 lattice over the inner chunk, visited in an order that depends on n so
// two neighbouring chunks do not both use the first one that happens to be clear
function place(b,n,g,{pad=3.4,room=1.8,span=1.6,tol=.9,score=null}={}){
 const step=(CHUNK-2*VERGE)/3
 let best=null,top=-1e9
 for(let k=0;k<16;k++){
  const q=mod(n*7+k*5,16)
  const a=b.x+VERGE+(q&3)*step, v=b.y+VERGE+(q>>2)*step
  if(!laneFree(b,a,v,pad))continue
  if(roomAt(b,a,v)<room)continue
  if(!flatAt(g,a,v,span,tol))continue
  const sc=score?score(a,v):roomAt(b,a,v)
  if(sc>top){top=sc;best=[a,v]}
 }
 return best
}
// THE WATER'S EDGE, WHICH A LATTICE WILL NOT FIND. The sixteen candidates above are 10.7 m apart,
// and a mountain stream is two metres wide: measured, exactly ONE of the fishing bear's fifty-one
// chunks had a lattice point that was in water with dry land within three metres of it. The bear
// was correct, its zones were correct, and it drew in one chunk in the world.
//
// A BOUNDARY HAS TO BE SEARCHED FOR AT THE SCALE OF THE BOUNDARY, AND IT HAS TO BE ASKED FOR AS A
// BOUNDARY. Both halves of that cost a measurement. The first version sampled eight by eight - 4.6 m
// apart, fine enough - and then asked each water point whether there was dry land 2.4 m away. On a
// lake chunk 48 of its 64 points were water and SIXTEEN WERE NOT, so the bank was right there, and
// the answer came back zero: the shore ran between the probe and the point, and a probe at a fixed
// radius finds a boundary only when the boundary happens to be at that radius.
//
// So the wetness is read ONCE into the lattice (64 surface() calls, no more) and the boundary is
// then read off the lattice itself - a water cell with a dry cell next to it IS the edge, at
// whatever distance the grid puts them. No second probe, no radius to guess, and cheap enough to do
// every frame. The bear stands on the water cell, so it is in the shallows with the bank beside it,
// and that is the same answer in a two-metre stream, at a lake margin and at the lip of a waterfall.
function edge(b,n,g,pad,room){
 const N=8, st=(CHUNK-2*VERGE)/(N-1), at=k=>[b.x+VERGE+(k%N)*st, b.y+VERGE+((k/N)|0)*st]
 const sea=new Array(N*N)
 for(let k=0;k<N*N;k++){const [a,v]=at(k);sea[k]=wet(g,a,v)}
 let best=null,top=-1e9
 for(let k=0;k<N*N;k++){
  const q=mod(n*11+k*13,N*N)
  if(!sea[q])continue
  const cx=q%N, cy=(q/N)|0
  // a dry neighbour on the lattice: that is the bank, and the only question worth asking
  let bank=false
  if(cx>0&&!sea[q-1])bank=true
  if(cx<N-1&&!sea[q+1])bank=true
  if(cy>0&&!sea[q-N])bank=true
  if(cy<N-1&&!sea[q+N])bank=true
  if(!bank)continue
  const [a,v]=at(q)
  if(!laneFree(b,a,v,pad))continue
  if(!flatAt(g,a,v,1.2,1.1))continue
  const r=roomAt(b,a,v)
  if(r<room)continue
  // WHICH WAY THE WATER IS, as a unit axis pointing away from the bank. Handed back with the spot
  // because an animal that fishes has to FACE the river: s.box takes no angle, so the painter turns
  // the bear by swapping its long axis and reflecting its offsets along this, the same trick the
  // musk ox ring uses to stand five animals facing outward.
  let wx=0,wy=0
  if(cx>0&&!sea[q-1])wx=1; else if(cx<N-1&&!sea[q+1])wx=-1
  else if(cy>0&&!sea[q-N])wy=1; else wy=-1
  if(r>top){top=r;best=[a,v,wx,wy]}
 }
 return best
}
// A COLUMN AN ANIMAL CAN WALK THE WHOLE WAY DOWN. The lynx crosses its chunk, so it is not enough
// for its starting point to be clear - the whole run has to be, or the cat pops out of existence
// halfway over a verge. Taking the ROOMIEST point and then testing its column failed in half the
// chunks offered (14 of 34): the roomiest point in a chunk with a road bending through it is often
// in the bend's inside, and its column crosses the road twice. So every column is TRIED, in an order
// off n, and the first one clear end to end is the one the animal uses - which is fauna-woods.js's
// fox trying one side and then the other, with four sides instead of two.
function column(b,n,g,pad,depth,span,tol){
 for(let k=0;k<8;k++){
  const q=mod(n*5+k*3,8)
  const a=b.x+VERGE+q*((CHUNK-2*VERGE)/7)
  let okAll=true
  for(let m=0;m<=4;m++){
   const v=b.y+VERGE+(m/4)*(CHUNK-2*VERGE)
   if(!laneFree(b,a,v,pad)||roomAt(b,a,v)<depth||!flatAt(g,a,v,span,tol)){okAll=false;break}
  }
  if(okAll)return a
 }
 return null
}
// TWO QUESTIONS ABOUT THE GROUND, AND THEY ARE NOT THE SAME QUESTION. This cost a run of
// tools/faunasplit.mjs and is the most useful thing in this file.
//
//   HOW HIGH IS THIS SPOT, so the animal stands on the ground and not in it or over it. That is the
//     handed-in G, always, because the caller is the only thing that knows what height it is drawing
//     the world at - city/fauna.js is explicit about it and every animal above obeys it.
//   WHAT SHAPE IS THE LANDSCAPE HERE, so an ibex can be put on a skyline and a cougar on a rim.
//     That is a question about the WORLD, and it has to be asked of the world.
//
// The two are the same function in the game - city/streets.js hands eventArt() the `ground` imported
// from city/terrain.js, which is the import below, so this is the same source of truth and not a
// second one. They come apart in a SWEEP: tools/faunasplit.mjs hands in `G:()=>0` to make 2,809
// chunks cheap, and under a flat stand-in ground the cougar found no rim in the entire world and
// drew nothing - the check failed it by name, correctly, for a predicate that is right. Measured
// against the real terrain, 29 of its 38 chunks drop more than 1.2 m within five metres and 12 of
// them drop more than ten, so the rim is there; it was the stand-in that was flat.
//
// Asking terrain.js closes no cycle (it imports nothing of this), and it means the one check that
// can tell whether an animal is in the world is now actually testing these two rather than passing
// them on a formality.
const relief=(seed,a,v)=>ground(seed,a,v)
const dropAt=(g,a,v,r)=>{
 let worst=0,dx=0,dy=1
 for(const [u,w] of [[0,1],[0,-1],[1,0],[-1,0]]){
  const d=relief(g.seed,a,v)-relief(g.seed,a+u*r,v+w*r)
  if(d>worst){worst=d;dx=u;dy=w}
 }
 return [worst,dx,dy]
}
const wet=(g,a,v)=>!!g.world&&g.world.surface(a,v)==='water'
// GROUND AN ANIMAL WOULD CHOOSE TO STAND ON: not in the water and not out on the ice. The second
// half was found by driving to one: a ring of musk oxen was standing in the MIDDLE OF A FROZEN
// RIVER, on the ice, beside the road - no check could see it, because `wet()` is false on ice and
// the ring was perfectly level, perfectly clear of the lanes and perfectly clear of every item.
// A frozen river is a fine place for them; a frozen river is not, and the difference is one word.
const solid=(g,a,v)=>{if(!g.world)return true
 const q=g.world.surface(a,v);return q!=='water'&&q!=='ice'&&q!=='lava'}

// ---------------------------------------------------------------------------------------------
// WHERE EACH ONE GOES, and - the part worth copying out of fauna-herds.js - which near misses are
// left out and why. Every count is seed 413, +-60 chunks, measured through the real chain.
//
// Nothing here needs `!b.over` (handled per position) but everything needs the rest: `mil` is a
// fenced army base, `hw`/`hw2` are the highway rows, `bw` is the breakwater, `trail` is a walking
// trail with no room beside it, and `lake` is open water with no bank worth standing on - except
// for the fishing bear, which is the one animal here that wants to be IN the water.
const ok=b=>!b.mil&&!b.hw&&!b.hw2&&!b.bw&&!b.trail
const dry=b=>ok(b)&&!b.lake

// THE BEAR'S WOOD. Conifer and giant-fern country: Fernwood and Cathedral Woods on the Divide,
// Heron Summit and Moss Landing on the scenic route, Redwood Hollow in the river valleys, Giant Fern
// Park out on the frontier, and Pine forest, which is the one ordinary zone in the list and is in it
// because a bear in the wood at the edge of the city is worth more than a bear only connoisseurs of
// the Divide ever meet. Oak wood and Fields are left out: a brown bear reared against an oak in a
// hedged medieval field is a different continent. Cathedral Woods, Heron Summit, Moss Landing and
// Giant Fern Park were all in this list and were all taken out: the game never asks the chain about
// a scenic-route chunk, so a bear in any of them would have been a bear nobody ever meets.
// 24 chunks - 41 more go to the woodpecker, the deer and the wood's insects, which are asked first.
const BEARWOOD=['Fernwood','Redwood Hollow','Lupine Valley','Amber Falls','Pine forest']
const brownBear=(b,n)=>b.rural&&BEARWOOD.includes(b.zone)&&dry(b)&&n%13===0
// THE BEAR'S RIVER. Headwaters and mountain water: Twin Forks is literally a confluence, Copper
// Hollow and Snowcap Divide carry the melt off the Divide, Copper Gorge is cut by it, and Alder
// Lake, Glasswater Falls and Amber Falls are the standing and falling water of the scenic route.
// Lake is in the list and is most of the count, because a bear on a lake margin is a bear you
// actually meet. Bluewater Bay, The Sound and Open ocean are left out on purpose - a brown bear
// does not fish the sea. Lake, Alder Lake and Glasswater Falls were in this list and are all gone:
// the game never asks the chain about a `lake` chunk or a scenic-route one, so twelve of this
// animal's fourteen chunks were places it could never have been seen. What is left is mountain
// headwater plus the medieval River through oak country - which is exactly European brown bear
// range - and the Stone bridge river in the monsoon highlands, which is exactly Asian brown bear
// range. 8 chunks, and this is the rarest thing in the file: a bear at a river is a thing you come
// across, and the honest answer was a short list of real rivers rather than a long list of water.
const BEARWATER=['Twin Forks','Copper Hollow','Snowcap Divide','Copper Gorge','River','Stone bridge river']
const bearFishing=(b,n)=>BEARWATER.includes(b.zone)&&ok(b)&&n%13===1
// THE BISON'S GRASS. Open ground with a horizon: the Starfall basin, the Windward downs, the benches
// of Peach Hollow and the Juniper ranch. Not the dunes and not the dry lake - a bison is a grazing
// animal of grass, and a dune is sand with nothing on it. THE BISON IS THE REASON THE SECTION ABOVE
// ABOUT `north` CHUNKS EXISTS: its first three zones were Starfall Basin, Windward Downs and Peach
// Hollow, it scored 22 chunks in every sweep, and all three are scenic route, so it would have drawn
// nothing at all. The dry lake bed and the canyon badlands are where plains bison actually lived and
// are chunks the game asks about. 14 chunks; 57 more go to the camels, the jackrabbit and the
// coyote, who were in the desert first.
const BISONRANGE=['Dry lake','Canyon']
const bison=(b,n)=>b.rural&&BISONRANGE.includes(b.zone)&&dry(b)&&n%13===2
// THE ELK'S DIVIDE. High open timber: Copper Hollow, Snowcap Divide, Twin Forks, Heron Summit, Cedar
// Pass, Lupine Valley. Deliberately NOT the snow biome, which has the reindeer and the moose in it -
// a third big deer in the same snow is the mistake this whole file exists to avoid. 15 chunks.
const ELKRANGE=['Copper Hollow','Snowcap Divide','Twin Forks','Cedar Pass','Lupine Valley']
const elk=(b,n)=>b.rural&&ELKRANGE.includes(b.zone)&&dry(b)&&n%13===3
// THE IBEX'S CRAG. Rock faces and sea cliffs: Mountain, Copper Gorge, Pelican Bluffs, Cypress
// Cliffs, and the limestone of Karst pillars. These are the golden eagle's zones too (fauna-birds.js
// CRAGS) and that is the point - an eagle mantled on a crag and an ibex skylined on the next one are
// the same place telling you what it is. Cypress Cliffs is gone from the list - scenic route, never
// asked. 13 chunks.
const CRAGS=['Mountain','Copper Gorge','Pelican Bluffs','Karst pillars']
const ibex=(b,n)=>b.rural&&CRAGS.includes(b.zone)&&dry(b)&&n%13===4
// THE YAK'S HIGH PASTURE. The monsoon highlands of the bamboo forest - Misty terraces and Karst
// pillars - and the cold grass of Mountain and Snowcap Divide. Misty terraces is flooded paddy, 100%
// water by surface, so the yak's own placement insists on dry ground inside it rather than the zone
// being thrown away. Tea village is left out: it is the settlement, and a yak is not a street animal.
// 19 chunks, and almost untouched by anything else - 2 lost in all - because nothing else in the
// game lives in the monsoon highlands above the pandas.
const YAKRANGE=['Misty terraces','Karst pillars','Mountain','Snowcap Divide']
const yak=(b,n)=>b.rural&&YAKRANGE.includes(b.zone)&&dry(b)&&n%13===5
// THE MUSTANGS' COUNTRY. Red rock and desert wash: Vermilion Narrows, Peach Hollow, Canyon, Dry
// wash. WESTERN TOWN IS LEFT OUT AND THAT IS THE IMPORTANT ONE - that zone has 210 hitching rails
// with a horse tied to every one of them (happenings.js, tools/horses.mjs), and a band of wild
// horses galloping between them turns the one into the other. Dune sea is left out too: there is
// nothing to eat on a dune. 22 chunks - and 75 more are taken from it than any other animal here
// loses, because the desert belongs to the camels, the jackrabbit, the coyote and the roadrunner and
// this file is asked after all four of them.
const MUSTANGRANGE=['Dry wash','Oasis','Dry lake']
const mustangs=(b,n)=>b.rural&&MUSTANGRANGE.includes(b.zone)&&dry(b)&&n%13===6
// THE LYNX'S FOREST. Snowy pines, Ski hill, Fernwood, Pine forest - conifer, with snow in three of
// the four. It shares Pine forest and Fernwood with the bear and that is deliberate: a bear and a
// lynx in the same wood on different chunks is a wood with two animals in it, and they could not be
// confused for one another if you tried. 22 chunks, with 43 more going to the wolves, the bats, the
// woodpecker and the wood's insects.
const LYNXWOOD=['Snowy pines','Ski hill','Fernwood','Pine forest']
const lynx=(b,n)=>b.rural&&LYNXWOOD.includes(b.zone)&&dry(b)&&n%13===7
// THE COUGAR'S RIM. Anywhere with an edge to lie on: the mesas, the canyon, the sea cliffs, the
// karst. The painter needs a real drop in the chunk and returns false without one, so the zone list
// is an invitation rather than a promise, and measured, 30 of its 50 candidate chunks have a drop of
// more than 1.2 m in them. Snowcap Divide and Pine forest are in the list because a tan cat needs
// something to be tan AGAINST: on grey snow and under dark pines it reads, and on red rock it very
// nearly does not. 9 chunks, the second rarest thing here, which is right for the animal.
const LEDGES=['Canyon','Dry wash','Mountain','Karst pillars','Snowcap Divide','Pine forest']
const cougar=(b,n)=>b.rural&&LEDGES.includes(b.zone)&&dry(b)&&n%13===8
// THE MUSK OX'S HEADLAND. Treeless wind country at the end of the Divide: Kestrel Coast (108 chunks
// and, before this, not one living thing in any of them) and Juniper Point, plus the banks of the
// Frozen river - a zone the reindeer and the wolves both leave out, because it is the ice-fishing
// huts and a file of animals crossing them is clutter. A RING that stands still is not a file, so it
// keeps the zone - but only the BANK of it, never the ice (solid() above). 12 chunks.
const TUNDRA=['Kestrel Coast','Juniper Point','Frozen river']
const muskOx=(b,n)=>b.rural&&TUNDRA.includes(b.zone)&&dry(b)&&n%13===9

// THE CLOCKS. Every one is `g.t` and the chunk's own hash, never a frame counter and never
// Math.random() - an animal built on anything else jumps when its chunk streams back in.
//
// HOW LONG A CYCLE MAY BE, which fauna-woods.js paid a session for: the modulus divided by the speed
// is how often the animal comes back, and a cycle too long for the chunk to be driven through is a
// painter that passes every check in this repository and is not in the game. NINE OF THESE TEN ARE
// DRAWN AT EVERY MOMENT - what the clock changes is the POSTURE, not whether the animal is there -
// so a long cycle costs nothing but patience. Only the mustangs are gated, because a band at a
// gallop has to come from somewhere and go somewhere.
const rear=(g,n)=>mod(g.t*.62+n%19,19)        // the bear up on its hind legs: 31 s round
const cast=(g,n)=>mod(g.t*.55+n%21,21)        // the fishing bear's strike: 38 s round
const graze=(g,n)=>mod(g.t*.33+n%29,29)       // the bison herd, and the wallow: 88 s round
const bugle=(g,n)=>mod(g.t*.6+n%23,23)        // the elk's call: 38 s round
const poise=(g,n)=>mod(g.t*.41+n%31,31)       // the ibex looking round its crag: 76 s round
const gallop=(g,n)=>mod(g.t*1.4+n%17,17)      // the mustangs, and the only gate in the file
const stalk=(g,n)=>mod(g.t*.46+n%31,31)       // the lynx's creep: 67 s round, in frame for 52 of it
const LYNX_RUN=24
// the creep: the phase runs evenly but the DISTANCE is the phase minus a sine of it, so the cat
// trots, slows to a standstill and goes again - fauna-woods.js's fox, slower and lower
const creep=p=>p-Math.sin(p*1.4)*.68
const frozen=p=>Math.cos(p*1.4)>.74

const BEAR=0x4a3728, BEAR_HUMP=0x5b4532, BEAR_FACE=0x8d7050, BEAR_PAW=0x241a14
const FISH=0xcfd8dc, FOAM=0xeef3f5
const BIS_CAPE=0x3c2f24, BIS_REAR=0x7b6349, BIS_HEAD=0x241c16, BIS_HORN=0xcabf9f, DUST=0xb9a98e
const ELK=0xb8a079, ELK_NECK=0x45311f, ELK_RUMP=0xe3d9bd, ELK_HORN=0x7a6742
const IBEX=0x8b7b62, IBEX_DORSAL=0x443a2d, IBEX_HORN=0x2f2820, IBEX_PALE=0xd6cbb4
const YAK_SKIRT=0x1e1a17, YAK_BACK=0x2e2822, YAK_SHOULDER=0x3c342b, YAK_HORN=0xd9cdb0, YAK_NOSE=0x7a6f61
const COATS=[0x6b4a2e,0x8f5c31,0xb79b6c,0x2b2520]
const MANE=0x201a15, FLAX=0xe6dcc4, HOOF=0x1e1915
// A LYNX ON SNOW HAS TO BE DARKER THAN A LYNX. The first coat was 0xb9a78b, which is the colour a
// lynx is - and three of its four zones are snow country, where a pale fawn animal 74 cm long on a
// white field is nothing at all. Driving to one on the Ski hill found it as a faint smudge. Same
// lesson as the moose's antlers in city/fauna-snow.js: a box's colour does not know what is behind
// it, and no check in this repository measures contrast. Grey-brown with near-black markings reads
// on snow AND under the pines, which the true colour does in neither.
const LYNX_COAT=0x8b7659, LYNX_SPOT=0x463a2b, LYNX_RUFF=0xefe7d8, LYNX_TUFT=0x16120f
const CAT=0xa8824f, CAT_SHADE=0x87693f, CAT_PALE=0xe6dccb, CAT_DARK=0x2a211a
const OX_SKIRT=0x241d18, OX_SADDLE=0xc9b48c, OX_BOSS=0x4a3f33, OX_HORN=0xd8ccb2, OX_BOOT=0xe3dac6

// CLAIMS: brownBear bearFishing bison elk ibex yak mustangs lynx cougar muskOx
//
// A PAINTER RETURNS THE NAME OF WHAT IT DREW, never true. tools/faunasplit.mjs calls the chain
// itself and counts per claim, so a claim that is wired up and draws nothing fails there - and a
// claim that returns its name having drawn nothing is a claim that check cannot tell from a live
// one, which is why every `return false` below is where it is.
//
// EVERY BOX GOES THROUGH knocked(). A car hitting a bison has to mean something, and an animal drawn
// with plain() alone is scenery you pass through. The sheep is the warning here: the fleece and the
// shoulders went down and the face, the ears and all four legs stayed standing in the grass
// underneath, because six of its boxes went through put() and six went to s.box (fauna-herds.js).
// So: `const put=knocked(...)||plain` once per animal, and nothing in this file ever names s.box.
//
// AND EVERY ANIMAL DRAWS THE SAME NUMBER OF BOXES WHETHER OR NOT IT HAS BEEN HIT. What being hit
// takes away is the POSTURE, never a box - a painter that draws fewer boxes when it is down cannot
// be compared with itself standing, which is how tools/faunanan.mjs finds a part left behind.
export function bigFauna({s,g,b,n,G,t,x,y,plain,knocked}){
 if(brownBear(b,n)){
  // ONE BEAR, AND IT STANDS UP. Everything else alive in this world is on four legs or on wings; a
  // bear reared against a tree is a dark vertical column with a head on top, and that is the entire
  // reason this animal is first in the file. It is a posture, not an animation: the same thirteen
  // boxes are drawn at every moment and `up` slides them from all fours to upright, which means the
  // bear is in its chunk at every moment rather than waiting out a phase gate off screen.
  const at=place(b,n,g,{room:2.2,span:1.1,tol:.8})
  if(!at)return false
  const [a,v]=at, h=G(g.seed,a,v)
  const put=knocked(s,g,b.id+'/brownBear',a,v,h)||plain
  const down=put!==plain
  // 0-6 on all fours, 6-8 rising, 8-14 standing, 14-16 dropping, 16-19 down again. Eased with a
  // cosine both ways, so the rise is a movement you watch rather than a cut - and a bear that has
  // been knocked over is on all fours, because a toppled animal is not also standing up.
  const ph=rear(g,n)
  const up=down?0:ph<6?0:ph<8?.5-.5*Math.cos((ph-6)/2*Math.PI):ph<14?1:ph<16?.5+.5*Math.cos((ph-14)/2*Math.PI):0
  const L=(p,q)=>p+(q-p)*up
  // reared, it casts about for a scent: the head swings and the body leans with it
  const sniff=up*Math.sin(t*.7)*.2, lean=up*Math.sin(t*.52)*.07
  put(a+lean,v+L(0,.04),h+L(.52,.86),.78,L(1.52,.74),L(.70,1.26),BEAR)              // the barrel: horizontal, then vertical
  put(a+lean,v+L(.38,.1),h+L(1.14,1.98),.72,L(.62,.6),L(.26,.3),BEAR_HUMP)          // THE SHOULDER HUMP, which is what makes it a brown bear
  put(a+lean,v+L(.72,.14),h+L(.86,2.0),.56,L(.42,.46),.42,BEAR)                     // the neck, short and thick
  put(a+lean+sniff*.5,v+L(1.04,.2),h+L(.84,2.2),.48,.54,.4,BEAR)                    // the head
  put(a+lean+sniff,v+L(1.34,.46),h+L(.86,2.24),.3,.3,.26,BEAR_FACE)                 // the pale muzzle on the end of it
  for(const d of [-1,1]){
   put(a+lean+sniff*.5+d*.17,v+L(.96,.14),h+L(1.18,2.56),.14,.1,.14,BEAR_HUMP)      // two small round ears, set wide
   // the forelegs: under the chest on all fours, held out in front of it when it is up
   put(a+lean+d*.24,v+L(.52,.5),h+L(0,1.3),.2,L(.24,.5),L(.56,.22),BEAR)
   put(a+lean+d*.24,v+L(.52,.68),h+L(0,1.26),.2,L(.24,.22),L(.14,.16),BEAR_PAW)     // and the black paws on the ends
   // the hind legs, which carry the whole animal when it is up, so they straighten and lengthen
   put(a+lean+d*.26,v+L(-.5,-.08),h,.24,.3,L(.58,.92),BEAR)
  }
 }else if(bearFishing(b,n)){
  // THE SAME BEAR, DOING THE ONE THING A BEAR IS BEST KNOWN FOR, and the only animal in this world
  // with something in the air over it. A fish is 30 cm of silver and you would never see it on its
  // own; above a dark hunched mass at the edge of white water you cannot miss it.
  //
  // IT STANDS IN THE WATER, which is why it does not use the ordinary roomiest-spot search but
  // edge() above: what it wants is the boundary, and a boundary has to be looked for at the scale of
  // the boundary rather than on a lattice ten metres wide. In a chunk with no water in it at all
  // edge() finds nothing and this returns false, which is honest - fifteen of the fifty-one chunks
  // it is offered are dry mountain chunks with the stream in the next one over, and in those the
  // right number of bears is none. Twenty more are taken by the heron, the swan and the kingfisher,
  // which are earlier in the chain and share this water; that leaves sixteen bears, and sharing a
  // lake with a heron is not a fault.
  const at=edge(b,n,g,2.6,1.0)
  if(!at)return false
  const [a,v,wx,wy]=at, h=G(g.seed,a,v)
  // IT FACES THE WATER. Found by driving to one: the bear always looked along +y like every other
  // animal in this directory, so on a river running east it stood side-on to the water with its nose
  // and the fish out over the bank. `f(k)` is k metres in front of the bear and `across` is its
  // width, so every offset below is written in the bear's own frame instead of the world's.
  const face=Math.abs(wx)>Math.abs(wy)
  const fx=a0=>a+wx*a0, fv=a0=>v+wy*a0            // a0 metres in front of the bear
  const AW=(w,l)=>face?[l,w]:[w,l]                 // its own width and length, laid on the right axis
  const put=knocked(s,g,b.id+'/bearFishing',a,v,h)||plain
  const down=put!==plain
  // The fish is drawn at EVERY moment of the cycle - when it is not in the air it is a pale streak
  // just under the surface beside the bear, which is what you see of a salmon in a shallow river,
  // and which keeps the box count the same hit or standing.
  //
  // THE STRIKE AND THE LEAP DO NOT OVERLAP, and they have to be sequenced rather than simultaneous.
  // With the nose down for ph 10-14 and the fish rising over the same 10-14, the fish's tail passed
  // straight through the bear's head and was invisible in 12 of 360 samples - the two shapes were
  // literally in the same place, which is the picture, and is also a box you cannot see. So: the
  // head goes down and comes back UP (9-11.2), and only then does the fish leave the water
  // (11.2-15.2), which is the order it happens in anyway.
  const ph=cast(g,n)
  const strike=down?0:ph<9?0:ph<9.8?(ph-9)/.8:ph<10.4?1:ph<11.2?1-(ph-10.4)/.8:0
  const air=down?0:ph>=11.2&&ph<15.2?Math.sin((ph-11.2)/4*Math.PI):0
  const dip=down?0:strike*.34
  const shift=down?0:Math.sin(t*.6)*.04
  const sx=face?0:shift, sv=face?shift:0            // the weight shift, across the bear
  put(fx(0)+sx,fv(0)+sv,h+.5,...AW(.8,1.46),.72,BEAR)                           // the barrel, standing in the shallows
  put(fx(-.36)+sx,fv(-.36)+sv,h+1.12,...AW(.74,.6),.26,BEAR_HUMP)               // the hump, over the shoulders
  put(fx(.74)+sx,fv(.74)+sv,h+.82-dip*.5,...AW(.56,.44),.42,BEAR)               // the neck, dropping as it strikes
  put(fx(1.04+strike*.2)+sx,fv(1.04+strike*.2)+sv,h+.78-dip,...AW(.48,.54),.4,BEAR)   // the head, going in
  put(fx(1.34+strike*.3)+sx,fv(1.34+strike*.3)+sv,h+.8-dip,.3,.3,.26,BEAR_FACE) // the muzzle
  for(const d of [-1,1]){
   const ax=face?0:d*.17, av=face?d*.17:0
   put(fx(.96+strike*.14)+sx+ax,fv(.96+strike*.14)+sv+av,h+1.14-dip,.14,.14,.14,BEAR_HUMP)  // the ears
   const lx=face?0:d*.25, lv=face?d*.25:0
   put(fx(.5)+sx+lx,fv(.5)+sv+lv,h,...AW(.2,.26),.5,BEAR)                       // the forelegs, short in the water
   put(fx(-.48)+sx+lx,fv(-.48)+sv+lv,h,...AW(.24,.3),.56,BEAR)                  // and the hind legs
  }
  // THE FISH. Three boxes, which is all a fish needs to be a fish when it is the only pale thing
  // against dark water: a body, a tail and a flash of belly. It lies in the shallows most of the
  // cycle and arcs up out of them once the bear's head is clear.
  //
  // AND IT LIVES BEYOND THE MUZZLE, never under the chin: the bear's nose reaches 1.34 m in front of
  // it standing and 1.64 m at full stretch, so the fish sits at 2.05 and is past that line at every
  // moment of the cycle. That is what keeps the two of them out of each other at the hand-over.
  const fz=h+.1+air*1.5, fa=2.05+air*.45
  put(fx(fa)+sx,fv(fa)+sv,fz,...AW(.16,.46),.14,FISH)
  put(fx(fa-.38)+sx,fv(fa-.38)+sv,fz+.02+air*.06,...AW(.12,.26),.12,FISH)
  put(fx(fa+.04)+sx,fv(fa+.04)+sv,fz-.03,...AW(.12,.3),.05,FOAM)
  // and the water it has come out of: a ring of white that is only there while something is in it.
  // Drawn at every moment too - flat and wide when nothing is happening, which is a ripple.
  put(fx(1.9)+sx,fv(1.9)+sv,h,.9+air*.5,.9+air*.5,.04+air*.2,FOAM)
 }else if(bison(b,n)){
  // FIVE BISON, AND THE HEAD IS THE WHOLE THING. Every other big animal in this world carries its
  // head ABOVE its back: the moose, the elk, the camel, the deer. A bison carries it BELOW the
  // shoulder, hanging off the front of a hump that is the highest point of the animal - so the
  // outline falls away forwards and down, which is the opposite of everything else out here and is
  // readable from further off than any amount of fur.
  //
  // AND ONE OF THE FIVE IS ON ITS BACK. A wallow is what bison DO, it is why there are bare dish-
  // shaped hollows all over their country, and an animal rolling with its legs in the air is a
  // shape no other animal in this game has at all. It is the fourth of the five, so a herd always
  // has one.
  const at=place(b,n,g,{room:2.6,span:1.5,tol:1.0})
  if(!at)return false
  const [cx,cy]=at
  // WHERE THE FIVE STAND, WRITTEN OUT, because the cheap hash they were scattered with put two of
  // them inside each other. `((i*3)%3-1)*3.6` is -3.6 FOR EVERY i - i*3 mod 3 is always nought - so
  // all five were on one line, and the standing bison at -3.2 and the wallowing one at -2.1 were
  // 1.1 m apart with a 1.7 m body between them: a bison standing in a bison. Nothing in this
  // repository would have found it (tools/planted.mjs reads placed ITEMS, and an animal is drawn,
  // not placed) and it was caught only by sampling this file's own boxes against each other.
  //
  // So the offsets are a written-out scatter with a measured minimum separation of 3.86 m, which is
  // more than twice the length of the animal, and the whole herd is mirrored on n so it is not the
  // same five positions in every chunk in the world.
  const SPREAD=[[-3.6,-2.0],[0,-3.4],[3.4,-1.2],[-2.4,2.6],[1.6,3.0]]
  const mir=(n%2)?1:-1
  let drew=false
  for(let i=0;i<5;i++){
   const a=cx+SPREAD[i][0]*mir, v=cy+SPREAD[i][1]
   if(!laneFree(b,a,v,2.6)||roomAt(b,a,v)<1.1||!flatAt(g,a,v,1.4,.9))continue
   const h=G(g.seed,a,v)
   const put=knocked(s,g,b.id+'/bison'+i,a,v,h)||plain
   const down=put!==plain
   drew=true
   const roll=i===3
   if(roll){
    // THE WALLOWER. On its side in the dust with its legs up, rocking: the body is a low slab, the
    // legs stick UP out of it rather than down, and a cloud of dust sits over the whole thing.
    // Hitting it still topples it - it is already down, so what knocked() takes away is the rock.
    const rock=down?0:Math.sin(graze(g,n)*1.1+i)*.22
    put(a,v,h+.1,1.72,1.06,.78,BIS_CAPE)                          // the body, lying on its side
    put(a+rock*.3,v-.5,h+.14,1.1,.62,.6,BIS_REAR)                 // the pale quarters
    put(a+.8,v+.1,h+.2,.52,.56,.5,BIS_HEAD)                       // the head, flat on the ground
    put(a+1.06,v+.1,h+.22,.3,.34,.26,BIS_CAPE)                    // the muzzle in the dirt
    for(const d of [-1,1]){
     // OUT PAST THE CHEEK, not on top of it: at v+d*.3 they were inside the head, which is 56 cm
     // across, and a horn inside a head is a horn you cannot see
     put(a+.9,v+d*.44,h+.3,.2,.18,.2,BIS_HORN)                    // the horns, pointing sideways now
     // FOUR LEGS IN THE AIR. This is the shape. They lean with the roll.
     put(a-.44+d*.86,v+.42+rock,h+.78,.22,.22,.72,BIS_CAPE)
     put(a-.44+d*.86,v+.42+rock*1.5,h+1.44,.19,.19,.18,BIS_HEAD)  // and the black hooves on top
    }
    put(a,v,h+.02,2.6,2.0,.1,DUST)                                // the bare dish of the wallow
    // the dust sits AROUND the animal and not over it: at h+.96 it swallowed the near pair of legs
    // and their hooves, which are the whole shape of a bison on its back
    put(a,v+.1,h+.46+Math.abs(rock)*.4,2.3,1.7,.46,DUST)          // and the dust hanging round it
   }else{
    // STANDING, GRAZING, AND NOT GOING ANYWHERE. The cattle in the polder learned this: the deer
    // are the thing that moves, so anything standing in grass has to be the thing that does not.
    // What moves is the weight, shifting from side to side on a slow sine.
    const sw=down?0:Math.sin(t*.42+i*1.9)*.05
    const nod=down?0:Math.sin(t*.37+i*2.6)*.06
    put(a+sw,v,h+.96,.9,1.72,.78,BIS_REAR)                        // the body: PALE and smooth behind
    put(a+sw,v+.52,h+1.0,.98,.86,.96,BIS_CAPE)                    // THE CAPE: dark, shaggy, and a
    put(a+sw,v+.46,h+1.9,.88,.72,.28,BIS_CAPE)                    // hand's breadth taller than the rump
    // THE HEAD, HUNG BELOW THE HUMP. 1.05 m up against a 1.96 m shoulder - it is nearer the grass
    // than the spine, which is the silhouette this animal is here for.
    put(a+sw,v+1.16,h+.66+nod,.56,.62,.58,BIS_HEAD)
    put(a+sw,v+1.44,h+.5+nod,.36,.4,.34,BIS_HEAD)                 // the muzzle, down in it
    put(a+sw,v+1.02,h+1.2+nod,.74,.4,.26,BIS_HEAD)                // the shaggy brow between the horns
    for(const d of [-1,1]){
     put(a+sw+d*.42,v+1.16,h+1.2+nod,.26,.2,.18,BIS_HORN)         // short horns, out and then UP -
     put(a+sw+d*.52,v+1.16,h+1.34+nod,.14,.16,.22,BIS_HORN)       // a bison's horns are not a cow's
     put(a+sw+d*.3,v-.56,h,.24,.26,.96,BIS_REAR)                  // hind legs, pale like the rump
     put(a+sw+d*.34,v+.62,h,.26,.28,1.04,BIS_CAPE)                // forelegs, dark like the cape
    }
   }
  }
  if(!drew)return false
 }else if(elk(b,n)){
  // A BULL ELK BUGLING, WITH TWO COWS. The bugle is the pose: head thrown back until the nose is
  // pointing at the sky and the antlers are laid FLAT ALONG THE SHOULDERS, which is where a real
  // elk's rack goes when he does it. That matters here more than it would anywhere else, because
  // this world already has two animals defined by their antlers - the reindeer's branched sweep
  // over the head and the moose's flat palmate slab out each side - and the elk's are a third
  // thing: two long beams running BACKWARDS down the spine. Nose up, antlers back, and you have an
  // animal nothing in this game can be mistaken for.
  //
  // BROWN ANTLERS, NOT BONE. The moose paid for this one: a near-white rack against snow or sky is
  // nothing at all, and every measurement of it passes because a box's width does not know what is
  // behind it.
  const at=place(b,n,g,{room:2.4,span:1.4,tol:1.0})
  if(!at)return false
  const [cx,cy]=at
  let drew=false
  for(let i=0;i<3;i++){
   const bull=i===0
   const a=cx+((i*5)%3-1)*3.4, v=cy+(i?(i===1?3.6:-3.4):0)
   if(!laneFree(b,a,v,2.6)||roomAt(b,a,v)<1.1||!flatAt(g,a,v,1.3,.9))continue
   const h=G(g.seed,a,v)
   const put=knocked(s,g,b.id+'/elk'+i,a,v,h)||plain
   const down=put!==plain
   drew=true
   // the call: 0-8 head level, 8-10 coming up, 10-14 nose at the sky, 14-16 coming down. The cows
   // keep their heads down the whole time - they are grazing, and the contrast is half the picture.
   const ph=bugle(g,n)
   const call=(down||!bull)?0:ph<8?0:ph<10?.5-.5*Math.cos((ph-8)/2*Math.PI):ph<14?1:ph<16?.5+.5*Math.cos((ph-14)/2*Math.PI):0
   const sw=down?0:Math.sin(t*.5+i*2.2)*.04
   const sc=bull?1:.86                                             // the cows are smaller
   put(a+sw,v,h+1.12*sc,.68*sc,1.6*sc,.72*sc,ELK)                  // the body, pale tan
   put(a+sw,v-.66*sc,h+1.2*sc,.6*sc,.5*sc,.6*sc,ELK_RUMP)          // THE PALE RUMP PATCH, which is what
   put(a+sw,v+.5*sc,h+1.5*sc,.62*sc,.66*sc,.4*sc,ELK)              // you actually see of an elk going away
   // the neck: forward and level when grazing, swung up and back as he calls. The dark mane on it is
   // the other half of the elk - a dark neck on a pale body, which no other deer here has.
   const ny=v+(bull?.9-call*.3:.86)*sc, nz=h+(1.46+call*.5)*sc
   put(a+sw,ny,nz,.5*sc,.6*sc,(.62+call*.3)*sc,ELK_NECK)
   const hy=v+(bull?1.2-call*.52:1.3)*sc, hz=h+(bull?1.72+call*.82:1.5)*sc
   put(a+sw,hy,hz,.4*sc,(.66-call*.2)*sc,(.38+call*.34)*sc,ELK_NECK)   // the head, tipping back
   // ON THE HEAD'S UPPER FRONT, so the nose really is the highest thing on the animal at full cry.
   // Swung BACK and up it ended up inside the skull instead - sideways is not the same as up.
   put(a+sw,hy+(.3-call*.14)*sc,hz+(.3+call*.44)*sc,.26*sc,.3*sc,.26*sc,ELK)
   for(const d of [-1,1]){
    // SET WIDE, clear of the beam. At d*.14 they sat under the antler's first segment and were
    // invisible in 45 of 372 samples - an ear is two boxes of nothing if the rack is drawn over it.
    put(a+sw+d*.27*sc,hy-.02*sc,hz+(.28+call*.3)*sc,.11*sc,.13*sc,.22*sc,ELK_NECK)   // ears
    if(bull){
     // THE RACK. Two beams and six tines, swept back over the shoulders and pulled flatter still as
     // he calls - the whole rack rotates with the head, so it goes back with it rather than hanging
     // in the air where the skull used to be.
     put(a+d*.2,hy-.2,hz+.46-call*.2,.16,.3,.3-call*.14,ELK_HORN)      // the beam out of the skull
     for(let k=0;k<3;k++){
      const back=.5+k*.52, lift=(.76-k*.1)-call*(.3+k*.18)
      put(a+d*(.32+k*.06),hy-back,hz+lift,.14,.5,.14,ELK_HORN)         // the beam running back
      put(a+d*(.36+k*.08),hy-back+.1,hz+lift+.3-call*.22,.11,.11,.32-call*.12,ELK_HORN)  // and a tine up off it
     }
    }
    // THE COWS GET NO RACK AT ALL, and the first version of this file gave them one - six boxes a
    // side, flat on top of the skull, so the bull and the cow would draw the SAME NUMBER OF BOXES.
    // That was padding a count with geometry nobody can see: every one of those twelve boxes was
    // entirely inside the cow's head, in all 372 samples of a face-sampling sweep of this file.
    // Box-count equality is a rule about ONE ANIMAL hit against itself (tools/faunanan.mjs), never
    // between two animals, and a hidden box is a draw call you pay for and can never see from any
    // angle (tools/buried.mjs). Cow elk do not have antlers; now they do not have antlers.
    for(const k of [-1,1])
     put(a+sw+d*.22*sc,v+k*.6*sc,h,.16*sc,.2*sc,1.14*sc,ELK)          // four long legs
   }
  }
  if(!drew)return false
 }else if(ibex(b,n)){
  // ONE IBEX, ON THE HIGHEST POINT IN THE CHUNK, AND THE HORNS ARE LONGER THAN THE BODY. That is not
  // an exaggeration for effect - a full-grown ibex billy carries a metre of horn on a metre of
  // animal, and it is the only reason to draw this rather than another goat. The world already has
  // goats (fauna-farmyard.js) and they are a dry-stone-wall animal with little hooked horns; this is
  // the same family with a shape so far past them that nobody could confuse the two.
  //
  // IT IS PLACED ON THE HIGH POINT BY SCORE, not by offset, because an ibex is an animal you see
  // AGAINST THE SKY. Put it in a hollow and the horns are against rock and invisible; put it on the
  // skyline and they are the only thing you need to see.
  const at=place(b,n,g,{room:1.6,span:.8,tol:.7,score:(a,v)=>relief(g.seed,a,v)})
  if(!at)return false
  const [a,v]=at, h=G(g.seed,a,v)
  const put=knocked(s,g,b.id+'/ibex',a,v,h)||plain
  const down=put!==plain
  // it stands and watches, and every so often tosses its head - which, with a metre of horn on it,
  // is a movement you can read from a very long way off
  const ph=poise(g,n)
  const toss=down?0:ph<22?0:ph<24?(ph-22)/2:ph<27?1:ph<29?1-(ph-27)/2:0
  const sw=down?0:Math.sin(t*.44)*.03
  const tz=toss*.26
  put(a+sw,v,h+.62,.44,.98,.5,IBEX)                               // the body: compact, which is the point -
  put(a+sw,v-.02,h+1.06,.4,.86,.12,IBEX_DORSAL)                   // a dark stripe down a short back
  put(a+sw,v+.3,h+.42,.36,.4,.3,IBEX_PALE)                        // the pale belly and flank
  put(a+sw,v+.56,h+.86+tz,.32,.38,.36,IBEX)                       // the neck
  put(a+sw,v+.76,h+1.04+tz*1.3,.28,.42,.3,IBEX)                   // the head
  put(a+sw,v+.98,h+1.0+tz*1.3,.2,.22,.2,IBEX_PALE)                // the pale muzzle
  put(a+sw,v+.62,h+.82+tz,.16,.2,.3,IBEX_HORN)                    // THE BEARD, hanging off the chin
  for(const d of [-1,1]){
   put(a+sw+d*.12,v+.72,h+1.28+tz*1.3,.1,.08,.12,IBEX_PALE)       // ears, tucked under the horns
   // THE HORNS. Seven boxes a side and worth every one of them: up out of the skull, back over the
   // spine, and curving down again past the tail, with the ridges along the front edge that make
   // them read as HORN and not as two sticks. Near-black on purpose - this animal stands on snow
   // and on pale limestone, and a bone-coloured horn against either is nothing at all, which is
   // exactly the mistake the moose's rack was first drawn with.
   //
   // MEASURED, NOT WAVED AT. The first version swept 2.4 m behind a 98 cm animal, which is not an
   // ibex, it is a bicycle: the tip finished a metre and three quarters past the tail with nothing
   // under it. These seven segments run 1.45 m back and fall from 1.42 m to 77 cm, so the tips
   // finish over the rump - about 1.5 m of horn along the curve on a 98 cm body, which is both
   // longer than the body, as an ibex's horns are, and a shape an animal could carry.
   //
   // They also DIVERGE: d*(.11 + k*.03) spreads the pair from 22 cm apart at the skull to 58 cm at
   // the tips, so you see two horns and not one thick one.
   for(let k=0;k<7;k++){
    const back=-.17*k-.012*k*k, lift=1.42-.018*k*k
    const hy2=v+.66+back, hz2=h+tz*1.3+lift
    put(a+sw+d*(.11+k*.03),hy2,hz2,.11,.26,.3,IBEX_HORN)
    // the ridges, every other segment: ON TOP of the beam and towards its front edge, where a
    // growth ring on a real horn is. Dropped 20 cm into the beam they were invisible.
    if(k%2===0&&k<6)
     put(a+sw+d*(.11+k*.03),hy2+.11,hz2+.3,.13,.1,.08,IBEX_PALE)
   }
   for(const k of [-1,1])
    put(a+sw+d*.15,v+k*.34,h,.11,.13,.64,IBEX_DORSAL)             // four short dark legs
  }
 }else if(yak(b,n)){
  // A YAK, AND IT HAS NO LEGS.
  //
  // That is the animal. The hair on a yak hangs from the spine to the ground in a curtain, so what
  // crosses a hillside is a solid black block with a head on one end and a bottle-brush tail on the
  // other, and no daylight under it anywhere. Every other large animal in this world - every single
  // one - stands on four visible legs, so the ONE thing that makes a yak read instantly is the thing
  // it is missing. Drawing legs on it would be both wrong and a waste of four boxes.
  //
  // It also means nothing is buried: there are no legs inside the skirt, because there is no skirt
  // over any legs. tools/buried.mjs exists because a box drawn inside another box is a draw call you
  // can never see from any angle.
  //
  // DRY GROUND, CHOSEN. Misty terraces is 100% water by surface - flooded paddy, every chunk - so
  // the score here is simply "not in the water", which keeps the zone instead of throwing it away.
  const at=place(b,n,g,{room:2.0,span:1.3,tol:.8,score:(a,v)=>(solid(g,a,v)?50:0)+roomAt(b,a,v)})
  if(!at)return false
  const [a,v]=at, h=G(g.seed,a,v)
  const put=knocked(s,g,b.id+'/yak',a,v,h)||plain
  const down=put!==plain
  // it grazes, swinging two metres either way and back on a long sine - no wrap-around, so it never
  // jumps from one edge of the chunk to the other the way a phase-gated walker does
  const drift=down?0:Math.sin(t*.1)*2.1
  const sway=down?0:Math.sin(t*.46)*.06
  const nod=down?0:Math.sin(t*.33)*.07
  const vv=v+drift
  put(a+sway,vv,h,1.0,1.9,1.18,YAK_SKIRT)                         // THE CURTAIN: to the ground, no gap
  put(a+sway*.6,vv,h+1.12,.92,1.84,.5,YAK_BACK)                   // the back above it, a shade lighter
  put(a+sway*.6,vv+.5,h+1.5,.84,.78,.3,YAK_SHOULDER)              // the withers, the high point
  put(a+sway,vv+1.0,h+.92+nod,.56,.5,.52,YAK_BACK)                // the head, carried LOW and forward
  put(a+sway,vv+1.28,h+.86+nod,.34,.34,.3,YAK_NOSE)               // the pale grey muzzle
  put(a+sway,vv+.92,h+1.4+nod,.68,.36,.22,YAK_SHOULDER)           // the woolly brow
  for(const d of [-1,1]){
   // the horns: WIDE and LOW and swept forward, which is a different shape from the bison's short
   // upturned pair and from the musk ox's brow boss, and pale, because they have to read against
   // a near-black animal rather than against the ground
   put(a+sway+d*.46,vv+.98,h+1.44+nod,.42,.2,.17,YAK_HORN)
   put(a+sway+d*.74,vv+1.12,h+1.5+nod,.22,.34,.15,YAK_HORN)
   put(a+sway+d*.82,vv+1.3,h+1.56+nod,.15,.2,.14,YAK_HORN)
  }
  // THE TAIL, which is the other half of the joke: a horse's tail on a cow, hanging off the back of
  // the curtain and swinging on its own slower clock.
  const tw=down?0:Math.sin(t*.8)*.13
  put(a+sway+tw,vv-1.04,h+.5,.3,.22,.84,YAK_SKIRT)
  put(a+sway+tw*1.4,vv-1.12,h+.3,.4,.3,.34,YAK_BACK)
 }else if(mustangs(b,n)){
  // A BAND OF FOUR AT A FLAT GALLOP, AND THEY ARE THE FASTEST THING ALIVE IN THIS WORLD. The deer
  // run, the wolves lope, the roadrunner dashes - all of them across a chunk in eight to fifteen
  // seconds. These cross it in about four. Speed is a silhouette too: what you read is four level
  // backs travelling together with the hair streaming off them, and at a gallop a horse's mane and
  // tail lie out flat behind it, which is a shape nothing standing still can produce.
  //
  // THIS IS THE ONE PHASE-GATED ANIMAL IN THE FILE. Everything else here is in its chunk at every
  // moment; a band at a gallop has to come from somewhere and go somewhere, so this one you meet
  // rather than find. 17 of phase at 1.4 is 12 s round, in frame for about 9 of them.
  //
  // FOUR COLOURS - bay, chestnut, dun, black - and they are not decoration. A band of identical
  // horses is a cavalry troop; a band of four different ones is wild.
  const at=place(b,n,g,{pad:4.2,room:2.0,span:1.3,tol:1.0})
  if(!at)return false
  const [cx]=at
  const base=gallop(g,n)
  let drew=false
  for(let i=0;i<4;i++){
   const ph=base-i*.5
   if(ph<0||ph>11)continue
   const a=cx+((i*7)%3-1)*2.3, v=b.y+VERGE+(ph/11)*(CHUNK-2*VERGE)
   if(!laneFree(b,a,v,2.2)||roomAt(b,a,v)<1.0||!flatAt(g,a,v,1.2,.9))continue
   const h=G(g.seed,a,v)
   const put=knocked(s,g,b.id+'/mustang'+i,a,v,h)||plain
   const down=put!==plain
   drew=true
   const coat=COATS[(n+i)%COATS.length], pale=coat===COATS[2]||coat===COATS[3]
   const hair=pale?FLAX:MANE
   // the gallop: the whole body rises and falls once a stride and the legs reach fore and aft, so
   // it bounds rather than swinging its legs under a level plank
   const bound=down?0:Math.sin(ph*5.2+i)
   const z=h+(down?0:Math.max(0,bound)*.22)
   const reach=down?0:bound*.34
   put(a,v,z+1.1,.5,1.56,.66,coat)                               // the barrel, level and off the ground
   put(a,v-.58,z+1.18,.46,.54,.56,coat)                          // the quarters
   put(a,v+.56,z+1.2,.48,.5,.58,coat)                            // the shoulder
   put(a,v+.92,z+1.34,.3,.4,.54,coat)                            // the neck, reaching FORWARD not up -
   put(a,v+1.18,z+1.46,.26,.52,.3,coat)                          // a galloping horse's head is out in front
   put(a,v+1.44,z+1.42,.2,.24,.22,MANE)                          // the dark muzzle
   for(const d of [-1,1])
    put(a+d*.09,v+1.08,z+1.76,.08,.08,.16,coat)                  // two ears, laid back
   // THE MANE AND THE TAIL, STREAMING. Three boxes each, trailing further behind the faster part of
   // the stride - this is the part you actually see, and it is why the colours matter.
   for(let k=0;k<3;k++){
    // ON TOP OF THE CREST, not in it. At z+1.6 every one of these sat inside the neck and the
    // barrel - three boxes a horse, twelve across the band, none of them visible from anywhere.
    put(a,v+.92-k*.3,z+1.78+k*.03-Math.abs(bound)*.03*k,.15,.34,.24,hair)      // the mane off the crest
    put(a,v-1.0-k*.36,z+1.12+k*.06+reach*.08,.17,.36,.19,hair)                 // the tail off the dock
   }
   for(const d of [-1,1]){
    put(a+d*.17,v+.5+reach,h+.02,.14,.18,1.06,coat)              // forelegs, thrown forward
    put(a+d*.17,v+.5+reach,h,.15,.19,.14,HOOF)                   // and their hooves
    put(a+d*.18,v-.5-reach,h+.02,.15,.19,1.04,coat)              // hind legs, driving back
    put(a+d*.18,v-.5-reach,h,.16,.2,.14,HOOF)
   }
  }
  if(!drew)return false
 }else if(lynx(b,n)){
  // ONE LYNX, AND IT IS A CAT WITH NO TAIL. There is already a cat in this game - the stray in the
  // alleys (fauna-city.js) - and there is already a single wild animal that trots through a wood on
  // its own, the fox. So a lynx has to be neither, and it is, on three counts you can read in one
  // glance: it is TALL ON ITS LEGS where the fox is long and low, it has NO TAIL where the fox has
  // a brush nearly as long as itself, and it has two black spikes standing off its ears that
  // nothing else in this world has at all.
  //
  // IT STALKS. The phase runs evenly but the distance it covers is the phase minus a sine of it, so
  // it creeps, freezes dead, and goes again - about three freezes across a chunk. The ruff flattens
  // and the ears come forward on the freeze, because that is when it is listening.
  const ph=stalk(g,n)
  if(ph>LYNX_RUN)return false
  // the whole column is tested before a step of it is drawn, so the cat never pops out of existence
  // halfway across a verge the way a per-frame test would let it
  const a0=column(b,n,g,2.4,.9,.6,.8)
  if(a0==null)return false
  const lane=k=>b.y+VERGE+(creep(k)/LYNX_RUN)*(CHUNK-2*VERGE)
  const v=lane(ph), h=G(g.seed,a0,v)
  const put=knocked(s,g,b.id+'/lynx',a0,v,h)||plain
  const dn=put!==plain, still=frozen(ph)
  const pad=(dn||still)?0:Math.sin(ph*6.1)*.05
  const z=h+pad
  const set=still?.1:0                                            // on the freeze it sinks and leans in
  put(a0,v,z+.52-set,.34,.74,.3,LYNX_COAT)                        // the body: SHORT, which is half of it
  put(a0,v-.22,z+.56-set,.32,.34,.26,LYNX_SPOT)                   // the dappled flank
  put(a0,v+.04,z+.76-set,.26,.6,.08,LYNX_SPOT)                    // and a dark line down the spine,
                                                                  // which is all you get of it from above
  put(a0,v+.34,z+.56-set,.32,.3,.28,LYNX_COAT)                    // the shoulders
  put(a0,v+.56,z+.56-set,.26,.26,.26,LYNX_COAT)                   // the head, carried LEVEL with the back
  put(a0,v+.74,z+.54-set,.18,.18,.17,LYNX_RUFF)                   // the pale muzzle
  // THE RUFF, the beard either side of the face that makes a lynx's head look twice the width of its
  // neck. It is what you see before the tufts.
  for(const d of [-1,1]){
   put(a0+d*.19,v+.56,z+.44-set,.12,.24,.22,LYNX_RUFF)
   put(a0+d*.08,v+.54,z+.78-set,.1,.08,.1,LYNX_COAT)              // the ear
   // THE TUFT. Four centimetres of black standing straight off the ear tip, and the single most
   // recognisable thing on the animal. It leans forward when the cat has stopped to listen.
   put(a0+d*.08,v+.54+(still?.05:0),z+.86-set,.045,.045,.17,LYNX_TUFT)
   // THE FEET, deliberately oversized - a lynx's paws are snowshoes, and in a cubey world the only
   // way to say so is to make them wider than the leg above them. Long legs, too: this cat is nearly
   // as tall as it is long, which is what tells it from every low animal out here.
   for(const k of [-1,1]){
    const swing=(dn||still)?0:d*k*.08*Math.sin(ph*6.1)
    put(a0+d*.12,v+k*.26+swing,h+.14,.1,.11,.4,LYNX_COAT)
    put(a0+d*.12,v+k*.26+swing,h,.17,.19,.15,LYNX_RUFF)
   }
  }
  // THE TAIL, AND THERE IS ALMOST NONE OF IT. One box, 14 cm, with a black tip - held up rather than
  // out, so the stub is against the sky instead of against the animal.
  put(a0,v-.4,z+.56-set,.14,.16,.2,LYNX_COAT)
  put(a0,v-.42,z+.72-set,.13,.14,.1,LYNX_TUFT)
 }else if(cougar(b,n)){
  // A MOUNTAIN LION ON A RIM, WITH ITS TAIL HANGING IN THE AIR.
  //
  // A tan cat lying on tan rock is the hardest thing in this file to see, and the answer is not to
  // make it bigger or brighter - it is to hang a metre of tail off the edge where there is nothing
  // behind it but sky and the drop. A long dark-tipped rope swinging in mid-air is a shape that has
  // no competition anywhere in this game, and it is honest: it is what a cougar on a ledge looks
  // like, and the tail really is as long as the rest of the animal.
  //
  // SO THE PLACEMENT IS THE ANIMAL. The score is the DROP - the chunk's point where the ground falls
  // away hardest within five metres - and it faces out over it, which also means it is above the
  // road rather than beside it. A chunk with no edge in it gets no cougar: that is a landscape
  // judgement, and on flat ground the right number of cougars on ledges is zero.
  const at=place(b,n,g,{room:1.4,span:.9,tol:.6,score:(a,v)=>dropAt(g,a,v,5)[0]})
  if(!at)return false
  const [a,v]=at
  const [fall,dx,dy]=dropAt(g,a,v,5)
  if(fall<1.2)return false
  const h=G(g.seed,a,v)
  const put=knocked(s,g,b.id+'/cougar',a,v,h)||plain
  const dn=put!==plain
  // lying along the rim, so the body is laid out ALONG the edge and the head looks out over it. The
  // boxes cannot be rotated (there is no yaw in s.box), so the body's long axis is swapped to match
  // whichever way the ground drops - which is the same trick the musk ox ring below uses.
  const side=Math.abs(dx)>Math.abs(dy)
  const bw=side?.8:1.5, bl=side?1.5:.8
  // out over the edge: where the head and the tail go
  const ox=dx*.62, oy=dy*.62
  const breathe=dn?0:Math.sin(t*.9)*.025
  const look=dn?0:Math.sin(t*.31)*.12
  put(a,v,h+.34+breathe,bw,bl,.3,CAT)                             // the body, laid flat along the rim
  put(a-ox*.5,v-oy*.5,h+.38+breathe,bw*.74,bl*.74,.24,CAT_SHADE)  // the shadowed back half
  put(a+ox*.8,v+oy*.8,h+.36,bw*.5,bl*.5,.26,CAT)                  // the shoulders, out at the edge
  put(a+ox*1.3+look*dy,v+oy*1.3+look*dx,h+.4,.34,.34,.3,CAT)      // THE HEAD, out over the drop
  put(a+ox*1.6+look*dy,v+oy*1.6+look*dx,h+.38,.22,.22,.2,CAT_PALE)// the pale muzzle and chin
  for(const d of [-1,1]){
   put(a+ox*1.22+d*.13*(side?0:1)+look*dy,v+oy*1.22+d*.13*(side?1:0)+look*dx,h+.62,.1,.1,.12,CAT_DARK)  // black-backed ears
   // the forepaws, crossed out in front of it over the edge, which is how a cat lies on a wall
   put(a+ox*1.5+d*.14*(side?0:1),v+oy*1.5+d*.14*(side?1:0),h+.24,.16,.16,.16,CAT_PALE)
   put(a-ox*.2+d*.3*(side?0:1),v-oy*.2+d*.3*(side?1:0),h+.1,.16,.18,.3,CAT_SHADE)   // and the hind legs tucked under
  }
  // THE TAIL. Five boxes going out past the edge and then STRAIGHT DOWN into the drop, swinging on
  // its own slow clock - the last of them is black, and it is the thing you see.
  const swingT=dn?0:Math.sin(t*.74)*.3
  for(let k=0;k<4;k++){
   const outw=-(ox*(.9+k*.55)), outl=-(oy*(.9+k*.55))
   put(a+outw+swingT*(side?0:1)*(k*.3),v+outl+swingT*(side?1:0)*(k*.3),
    h+.34-k*k*.1,.17,.17,.3,k===3?CAT_DARK:CAT)
  }
  put(a-ox*3.1+swingT*(side?0:1),v-oy*3.1+swingT*(side?1:0),h-.5,.15,.15,.34,CAT_DARK)
 }else if(muskOx(b,n)){
  // FIVE MUSK OXEN IN A RING, HEADS OUT, WITH A CALF IN THE MIDDLE.
  //
  // THE GROUP IS THE ANIMAL HERE, which is the one idea in this file that is not about an outline at
  // all. Every other arrangement in this world is a line, a file, a clump or a scatter: the camels
  // nose to tail, the wolves on a diagonal, the sheep in a huddle, the cattle spread out. A RING
  // facing outward is none of those, and you read it as a ring from two hundred metres before you
  // could possibly tell what is standing in it. It is also exactly what these animals do when
  // something is coming, which - given what you are driving - is the correct pose.
  //
  // AND IT IS THE OPPOSITE OF THE YAK ON PURPOSE. Same family, same cold, same long hair, so they
  // were pushed apart on every axis there is: the yak is ONE, is black, has NO visible legs and
  // moves; these are FIVE, have a pale saddle over the shoulders and pale legs standing clear under
  // the skirt, and do not move at all. Different biomes too - the yak is high Asia, these are the
  // windswept end of the Divide - so you never meet one on the way to the other.
  // ON THE BANK, NOT ON THE RIVER. See solid() above: the first version put the ring out on the ice.
  const at=place(b,n,g,{room:3.2,span:1.3,tol:1.0,score:(a,v)=>(solid(g,a,v)?50:0)+roomAt(b,a,v)})
  if(!at)return false
  const [cx,cy]=at
  let drew=false
  for(let i=0;i<6;i++){
   const calf=i===5
   const ang=i*(Math.PI*2/5)+mod(n,7)*.3
   const r=calf?0:2.7
   const dx=Math.cos(ang), dy=Math.sin(ang)
   const a=cx+dx*r, v=cy+dy*r
   if(!laneFree(b,a,v,2.0)||roomAt(b,a,v)<.9||!flatAt(g,a,v,1.1,.9)||!solid(g,a,v))continue
   const h=G(g.seed,a,v)
   const put=knocked(s,g,b.id+'/muskOx'+i,a,v,h)||plain
   const dn=put!==plain
   drew=true
   // FACING OUTWARD WITH NO YAW TO ROTATE A BOX. s.box takes no angle, so the body's long axis is
   // swapped to whichever way the animal is pointing - a box cannot turn, but a pair of numbers can
   // be swapped - and everything on the head is then pushed out along the OUTWARD UNIT VECTOR and
   // offset along the PERPENDICULAR to it.
   //
   // The first version pushed the head out by dx*.62 instead, and for an ox standing at 45 degrees
   // dx is .707, so .62 of it is 44 cm on a body 75 cm long: the head was inside the animal and both
   // horns were sandwiched between the skirt below and the pale saddle above, invisible in 48 of 96
   // samples. `reach` is measured off the body's actual half-extent now, so the head is past the end
   // of the animal at every one of the five angles instead of at two of them.
   const side=Math.abs(dx)>Math.abs(dy)
   const sc=calf?.52:1
   const bw=(side?1.5:1.0)*sc, bl=(side?1.0:1.5)*sc
   const reach=(side?bw:bl)/2+.34*sc
   const px=-dy, py=dx                                                        // the perpendicular
   const shift=dn?0:Math.sin(t*.37+i*1.7)*.04
   // THE SKIRT, AND IT STOPS 26 CM SHORT OF THE GROUND, which is the whole difference from the yak:
   // that gap is where the pale boots show, and a gap you can see daylight through is what tells the
   // two animals apart at any distance.
   put(a+shift,v,h+.26*sc,bw,bl,.86*sc,OX_SKIRT)
   put(a+shift,v,h+1.02*sc,bw*.92,bl*.92,.3*sc,OX_SADDLE)                   // THE PALE SADDLE over the shoulders
   const hx=a+shift+dx*reach, hv=v+dy*reach
   put(hx,hv,h+.76*sc,.56*sc,.56*sc,.5*sc,OX_BOSS)                           // the head, out of the ring
   put(hx+dx*.3*sc,hv+dy*.3*sc,h+.7*sc,.3*sc,.3*sc,.3*sc,OX_HORN)            // the pale muzzle
   // THE BOSS AND THE HORNS. A musk ox's horns do not stand up - they meet in a solid helmet across
   // the brow and then drop down past the eye and hook UP at the tip, which is a shape the yak's
   // wide flat sweep and the bison's little upturned pair are both nothing like.
   put(hx,hv,h+1.24*sc,.68*sc,.68*sc,.2*sc,OX_HORN)                          // the boss across the brow
   for(const d of [-1,1]){
    // out along the perpendicular, clear of both the skull and the saddle
    put(hx+px*d*.46*sc,hv+py*d*.46*sc,h+.74*sc,.24*sc,.24*sc,.38*sc,OX_HORN)  // down past the eye
    put(hx+px*d*.54*sc,hv+py*d*.54*sc,h+1.06*sc,.19*sc,.19*sc,.26*sc,OX_HORN) // and hooked UP at the tip
    // THE BOOTS. Pale legs standing clear below the skirt - the one feature that says at a glance
    // this is not the yak, which has none.
    for(const k of [-1,1])
     put(a+shift+(side?d*.5:k*.34)*sc,v+(side?k*.34:d*.5)*sc,h,.18*sc,.18*sc,.3*sc,OX_BOOT)
   }
  }
  if(!drew)return false
 }else return false
 return brownBear(b,n)?'brownBear':bearFishing(b,n)?'bearFishing':bison(b,n)?'bison'
  :elk(b,n)?'elk':ibex(b,n)?'ibex':yak(b,n)?'yak':mustangs(b,n)?'mustangs'
  :lynx(b,n)?'lynx':cougar(b,n)?'cougar':'muskOx'
}
