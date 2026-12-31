// THE SEA - ten animals for the salt water (see city/fauna.js for the shape of a fauna file, and
// city/fauna-coast.js for the worked example on this coast).
//
// WHAT YOU SEE FROM A COAST ROAD IS THE SURFACE, NOT THE ANIMAL. That is the whole design of this
// file, and it is the duck painter's lesson rather than mine (happenings.js: "at the distance you
// pass a lake you do not see a duck, you see the V behind it"). At 40 m/s, a hundred metres out, a
// whale is not a whale - it is a WHITE COLUMN standing out of flat water where a second ago there
// was nothing, then a long dark ridge rolling over, then two flukes held straight up and gone. So
// the spout gets more boxes than the head does, the shark is a fin and a wake with no body worth
// the name, and the shoal of pale domes is drawn as a constellation of spots because that is all a
// smack of jellyfish ever is from the road.
//
// Each of the ten, and the ONE thing it is drawn to carry:
//
//   whale          THE SPOUT. A 3 m column of white where there was flat water, then a dark back,
//                  then flukes straight up. Nothing else in this world goes vertical out of the sea.
//   orca           THE FIN. A 1.8 m black BLADE standing dead straight out of a level surface, in a
//                  line of three. The dolphins arc OVER the water in a curve; an orca never leaves it.
//   manta          THE WIDTH. A 4.8 m dark diamond sliding just under the surface with two wingtips
//                  breaking it. Read as a shadow with tips, not as a fish.
//   jellyfish      THE DRIFT. Eight pale domes loose on dark water, each pulsing on its own beat.
//                  Not one animal - a patch of pale spots that is not foam and not reflection.
//   shark          THE FIN AND THE WAKE, and that there is only ONE of it. A low curved triangle
//                  cutting a line, a tail tip a metre and a half behind, and a V astern.
//   cormorant      THE CROSS. Wings held WIDE OPEN and dead still to dry, on a post. The pelican on
//                  the same post is a hunched lump with no neck; this is a 1.5 m heraldic cross.
//   oystercatcher  THE FLOCK LIFTING AS ONE. Black and white on wet sand with straight orange bills,
//                  and when a car comes the whole tide line goes up at once.
//   turtle         THE DOME. A smooth round hump with a head up beside it. The seal on the next rock
//                  is a banana; this is a circle.
//   puffin         THE ROW. Nine small upright black-and-white bottles spaced along a ledge. The
//                  repetition on a line is the read - one puffin is a stone.
//   gannet         THE DIVE. A white dart folding and dropping VERTICALLY, and a plume of spray where
//                  it went in. Every other bird on this coast moves across; this one moves down.
//
// ANYTHING ON OR IN WATER ASKS THE WORLD FIRST, at its own point, every time. `g.world.surface(x,y)
// ==='water'` is the only authority - never the zone name. A chunk of this coast holds promenade,
// sand and sea at once (Bluewater Bay's water is an 11 m channel across a 48 m chunk, measured 18.8%
// water over 570 chunks of seed 413), so a point picked off the hash inside a water zone is usually
// NOT water. A whale in a car park is worse than no whale.
//
// AND THE WHALE ASKS FOR MORE THAN WATER. A 9 m animal needs sea around it, not a puddle at the end
// of a slipway, so `offshore()` wants water at the point AND nine metres out in all four directions.
// Measured over seed 413, that costs the whale nothing in the two deep zones (The Sound is 95.9%
// water, Open ocean 92.6%) and correctly refuses the one-tile inlets.
//
// WHAT IS HAULED OUT OR STANDING ASKS THE OPPOSITE, the way the seals do: dry land WITH WATER WITHIN
// FOUR METRES, which is the one general way to say "at the water's edge" without naming an item type
// (no-hard-coding). Road, bridge and gravel are excluded on top, because a turtle does not bask on
// the coast road however close to the sea it runs.
//
// ------------------------------------------------------------------------------------------------
// THE RESIDUES THIS FILE TAKES, AND WHY THEY ARE SAFE. Read this before you add an eleventh animal.
//
// A hash residue is a SHARED RESOURCE. Two agents once picked n%5===3 in the desert without knowing,
// and the second animal drew in NONE of 2,809 chunks, because the chain asks the files in order and
// the first one to return a name wins. So this file states what it took, and it was measured rather
// than guessed: the existing chain was run over every chunk of every salt zone out to +-60 of the
// origin on seed 413, and the claim on each was recorded by residue.
//
// THIS FILE OWNS n%4===3, AND NOTHING ELSE. Every one of the ten is `mod(n,16)` in {3,7,11,15}, which
// is exactly the set of n with n%4===3. That one fact is what keeps this file clear of the coast:
//
//   * fauna-coast.js `pelican` is mod(n,2)===0  - every EVEN n. n%4===3 is always odd.
//   * fauna-coast.js `seal`    is mod(n,4)===1  - disjoint from n%4===3 by construction.
//
// Both of those apply to seven of the zones below, so without this the pelican alone would have
// taken half of everything here. Measured confirmation: in Open ocean, residues 3, 7 and 11 of 12
// were the only ones with no pelican and no seal in them, and 3, 7, 11 mod 12 is n%4===3.
//
// AND IT IS COPRIME WITH THE CITY'S. fauna-city.js is asked BEFORE this file and it reaches the
// coast: Bluewater Bay is a city zone as well as a sea one, and over 570 chunks of it the pigeons
// took 198 and the stray cat 56, on n%3===0 and n%3===1. 16 and 3 are coprime, so an animal on
// mod(n,16)===11 draws n of every residue mod 3 in turn - it loses a third of its Bluewater Bay
// chunks to the pigeons and keeps the rest, rather than losing the zone outright. That is the whole
// reason the dial here is 16 and not 12: on mod 12 each animal would have sat on ONE residue mod 3
// for ever, and three of the four inshore animals would have had no Bluewater Bay at all.
//
// THE TEN RESIDUES, over three zone families that do not overlap:
//
//   family   zones                                                      3        7         11            15
//   DEEP     The Sound, Open ocean                                      whale    orca      manta         jellyfish
//   INSHORE  Bluewater Bay, Breakwater, Port Luma, Moss Landing         shark    cormorant oystercatcher turtle
//   CLIFF    Cypress Cliffs, Pelican Bluffs, Kestrel Coast, Juniper Pt  puffin*  gannet*   (puffin)      (gannet)
//
// * CLIFF is only 231 chunks, so its two take the COARSE dial - mod(n,8) in {3,7} rather than mod 16 -
//   which is the same n%4===3 set not subdivided again. See the note at the predicates for the
//   measurement that forced it. It leaves CLIFF with no free slot; the other two families have two each.
//
// The families are disjoint lists of zone names, so NO TWO OF THESE TEN CAN EVER CONTEST A CHUNK,
// whatever the hash does - which is the property tools/sealife.mjs asserts by sweeping rather than by
// reading this comment, so an eleventh animal here is checked and not merely intended.
//
// THE SOUND WAS EMPTY OF FAUNA ENTIRELY. 357 chunks, 95.9% water, the biggest zone in the world, and
// not one city/fauna-*.js file claimed a single chunk of it - fauna-coast.js's COAST list does not
// name it. It had the dolphins out of happenings.js and nothing else. Kestrel Coast (108 chunks,
// 19.4% water) and Juniper Point (48) were likewise unclaimed and are not in any coast list either.
//
// THE DOLPHINS AND THE DUCKS ARE NOT TOUCHED. eventArt calls fauna() and IGNORES what it returns, so
// claiming a chunk here does not stop the ladder below drawing the pod - that was checked rather than
// assumed. What this file does have to stay clear of is their COLOURS: tools/dolphins.mjs reads the
// boxes out of one frame of a Sound chunk and filters them by exact hex, so a box of mine in one of
// its four colours would be counted as part of a dolphin's body and could fake the curve it measures.
// None of the 32 colours below appears anywhere else in city/ or tools/ - dolphins.mjs holds
// 0x44566a, 0x5a6d80, 0x3a4a5c and 0xe8f6ff, ducks.mjs five, sailboat.mjs four, fauna-coast.js nine
// and fauna-water.js twelve, and the whole repository was grepped for all 768 of its hexes to pick
// clear of every one of them.
//
// ------------------------------------------------------------------------------------------------
// WHAT CAN BE RUN OVER, animal by animal - the honest list that tools/knockdown.mjs asks for.
//
// TWO OF THE TEN GO THROUGH knocked(), AND EVERY BOX OF THOSE TWO IS DRAWN THROUGH THE RESULT:
//
//   turtle         basking on the sand above the tide line. A sea turtle out of the water is the one
//                  animal in this file that is BOTH within reach of a wheel and unable to leave:
//                  it cannot fly and it cannot swim on sand, so driving onto the beach rolls it.
//   oystercatcher  on the tide line, which is dry sand a car can be on. The flock lifts when somebody
//                  drives at it, so mostly a car finds nothing there - but if one IS caught it goes
//                  down, and it is drawn through put() so that it does.
//
// THE OTHER EIGHT CANNOT BE HIT BY A CAR, and each for a reason rather than for convenience:
//
//   whale, orca, manta, jellyfish, shark   every box of these is over water that the painter has just
//                  asked the world about, and the whale is nine metres out from any shore on top of
//                  that. There is no car there. A knock-down for them would be geometry that can
//                  never run.
//   gannet         is either nine metres up, falling, or under the surface. Out of reach at every
//                  point of its cycle, which is the same argument fauna-sky.js makes for its bats.
//   cormorant, puffin   a PERCHED BIRD IS NOT KNOCKED OVER BY A CAR - IT LEAVES. That is the rule
//                  fauna-coast.js set for the pelican on its post and this file keeps it rather than
//                  inventing a second one: both are given the startle the birds in the trees have
//                  (happenings.js), so they are already climbing before a bumper arrives. The puffins
//                  are on a ledge at the cliff edge and the cormorant is on top of a mooring post.
//
// ------------------------------------------------------------------------------------------------
// THE BURIED-BOX DETECTOR FOR THIS FILE IS IN tools/sealife.mjs, AND IT IS NOT tools/buried.mjs.
// That one is a TOOL rather than a check and it walks the types the world PLACES, building each model
// and sampling just outside its visible faces - so it is the better test (a box can be hidden by
// several neighbours without being strictly inside any one of them) and it cannot see any of this.
// Nothing here is a placed type: these ten are painted per frame off the chunk hash and g.t, and the
// ones that bury themselves do it at ONE point of a cycle - the jellyfish at the bottom of its pulse,
// the shark as its fin sinks. Reaching them means driving the chain over the world AND over the
// clock, which is what sealife.mjs does. It tests strict containment only, which is the narrower
// question; if you are chasing a part of an animal you cannot see and it reports nothing, that is the
// gap, and tools/buried.mjs is the shape of the answer.
//
// THE SWELL SITS OVER ALL OF THIS. third.js waterOf() lays a second, see-through surface 0.08 to 1.4 m
// above the painted water (AUDIT.md, "Water is in two places at once"), and in the open ocean that is
// 1.35 m. Still water - the ocean, the sound, the bay - is the datum and stands at 0, so every height
// in this file is metres above the sea; but anything here drawn below about a metre in the two DEEP
// zones is seen THROUGH that sheet at roughly a tenth opacity. For the manta and the jellyfish that is
// right and is the point - they are meant to be just under the surface. It is why the whale's spout
// goes to 3.5 m and the bull orca's fin to 1.9 m rather than to something merely proportionate: the
// one thing each is drawn to carry has to clear the swell, or at distance it is under blue glass.

// NO Math.random() ANYWHERE. Everything is a function of the chunk hash n and the clock g.t, so a
// chunk streaming back in finds the same animals in the same places on the same beat.
//
// NOTHING IS CLAIMED THAT IS NOT DRAWN. Every painter below returns a count and seaFauna turns a
// count of nought into `false`, because the chain stops at the first name - a painter that claims a
// chunk and then draws nothing kills that chunk for everybody after it in CHAIN. On this coast the
// predicate is the easy half; the water is what decides.

const mod=(v,m)=>(v%m+m)%m

// --- the colours ----------------------------------------------------------------------------------
// Thirty-two hexes, none of which appears anywhere else in city/ or tools/. See the note above on why
// that matters: the water checks read boxes out of one frame and key on exact colour.
const W_BACK=0x46505a, W_PALE=0x6e7a84, W_SPOUT=0xf1fbff, W_SLICK=0xd6e7ee
const O_BLACK=0x14181d, O_WHITE=0xfbfdf8
const M_WING=0x2a3139, M_TOP=0xe3e9ec
const J_BELL=0xdfe6f2, J_CORE=0xf4b9c8, J_STRAND=0xcdd6e4
const S_BODY=0x6f7a82, S_FIN=0x545e66, S_WAKE=0xe4f0f4
const C_BLACK=0x1d2328, C_THROAT=0xcfc9b4, C_BILL=0xcfa23c
const Y_BLACK=0x24262b, Y_WHITE=0xf5f3ec, Y_BILL=0xf06a1e, Y_LEG=0xe0566a
const T_SHELL=0x5a6b4a, T_SCUTE=0x8a9c6a, T_SKIN=0x4a5540
const P_BLACK=0x191c22, P_WHITE=0xf7f8f2, P_BILL=0xe8742a, P_FOOT=0xef9a2b
const G_WHITE=0xfdfdf6, G_TIP=0x2b2f36, G_HEAD=0xf2dd9a, G_SPRAY=0xeaf7fd

// --- where they live ---------------------------------------------------------------------------------
// Three families of zone names that share no member, which is what makes the ten mutually exclusive.
// Military ground is out for the reason the herds leave it out: it is fenced, and nothing wild
// wanders in. `b.over` is NOT excluded, and that is deliberate rather than an oversight - it is the
// free-form road overlay (roads.js) and the whole north coast is laid out with one, so copying the
// herds' `!b.over` would delete four zones outright. Nothing is lost by dropping it: world.js
// surface() consults that overlay itself, so the water tests below already keep everything here off
// those roads.
const DEEP=['The Sound','Open ocean']
const INSHORE=['Bluewater Bay','Breakwater','Port Luma','Moss Landing']
const CLIFF=['Cypress Cliffs','Pelican Bluffs','Kestrel Coast','Juniper Point']
const deep=b=>DEEP.includes(b.zone)&&!b.mil
const inshore=b=>INSHORE.includes(b.zone)&&!b.mil
const cliffy=b=>CLIFF.includes(b.zone)&&!b.mil

// THE DIAL. mod(n,16) in {3,7,11,15} is exactly n%4===3 - see the long note above for what that
// buys and what was measured to establish it.
const whaleHere=(b,n)=>deep(b)&&mod(n,16)===3
const orcaHere=(b,n)=>deep(b)&&mod(n,16)===7
const mantaHere=(b,n)=>deep(b)&&mod(n,16)===11
const jellyHere=(b,n)=>deep(b)&&mod(n,16)===15
const sharkHere=(b,n)=>inshore(b)&&mod(n,16)===3
const cormorantHere=(b,n)=>inshore(b)&&mod(n,16)===7
const oysterHere=(b,n)=>inshore(b)&&mod(n,16)===11
const turtleHere=(b,n)=>inshore(b)&&mod(n,16)===15
// THE CLIFF FAMILY GETS THE COARSE DIAL, and that was measured rather than chosen. On mod(n,16) the
// puffins drew in TWO chunks of seed 413 out to +-60 and the gannets in six: the four cliff zones are
// only 231 chunks between them, a sixteenth of that is 14, and both of these need a waterline inside
// the chunk on top of the residue. mod(n,8) in {3,7} is the SAME n%4===3 set simply not subdivided
// again, so it stays clear of the pelican and the seal exactly as before, and the two of them still
// cannot contest a chunk. It does use up all four of CLIFF's slots - {3,11} and {7,15} mod 16 - so an
// eleventh cliff animal has to put these two back on mod 16 and take 11 or 15 off them.
const puffinHere=(b,n)=>cliffy(b)&&mod(n,8)===3
const gannetHere=(b,n)=>cliffy(b)&&mod(n,8)===7

// --- asking the world about a point --------------------------------------------------------------------
// SURFACE() COSTS ABOUT 3.3 MICROSECONDS (measured by whoever wrote fauna-coast.js, over 200,000
// calls on this Mac), and this painter runs for every streamed chunk every frame, where a frame at
// 60 fps is 16.7 ms. Only ONE of the ten ever runs for a given chunk - the ladder in seaFauna stops
// at the first match - so the budget is per animal, and the worst of them below is the oystercatcher
// at 35 calls - up to 15 to find a point of sea, then up to 20 walking out of it to the waterline -
// which is about 115 microseconds, paid by one chunk in sixteen of a coast zone.
const wet=(g,a,v)=>!!g.world&&g.world.surface(a,v)==='water'
// SEA UNDER THE WHOLE OF IT, and this is the question the painters below were getting wrong.
//
// wet() answers about a POINT and not one animal in this file is a point: the manta is 5.3 m across,
// the shark's body 2.6 m long, a jellyfish's bell up to 0.6 m wide. A painter that asks wet() at its
// centre and then draws out to its own half-width has asked a question whose answer is right
// everywhere except the one place it matters - AT THE WATERLINE, which is the only place a point and
// a rectangle can disagree. Measured over five seeds and sixty instants before this existed: 28 boxes
// of the manta on a beach, 17 of the jellyfish and 1 of the shark, and the one-instant sweep in
// tools/sealife.mjs saw 2 of those 46 and named only the manta.
//
// So: the rectangle the animal occupies, asked at its corners, its edge middles and its centre. Nine
// calls, and the animal either fits in the sea or it is not there. It is asked at the point the animal
// is being DRAWN at, never at the point a search found earlier - that distinction is the whole of the
// fault, because every one of these animals moves away from the point it was placed on.
//
// NOT ONE CALL PER BOX, deliberately. Asking each box separately and skipping the dry ones is what the
// shark's wake does and is right for a wake - a trailing effect that may simply run out at the
// waterline - but a ray with one wing missing is a worse picture than no ray, and dropping half an
// animal is how fauna-desert.js's dust came to be mistaken for a limb (AUDIT.md, faunanan). A rigid
// body asks about its extent; a trailing part asks at its own point and is dropped on its own.
const afloat=(g,a,v,ra,rf,rb)=>{
 for(const dx of [-ra,0,ra])for(const dv of [-rb,0,rf])if(!wet(g,a+dx,v+dv))return false
 return true
}
// Dry land an animal can be on at all: not the sea, and not made ground.
const MADE=['road','bridge','gravel']
const dry=(g,a,v)=>{
 if(!g.world)return false
 const here=g.world.surface(a,v)
 return here!=='water'&&!MADE.includes(here)
}
// SEA WITH SEA AROUND IT. For the one animal that is nine metres long: water here and water `r` out
// in all four directions. Five calls, and it is what keeps a whale out of a boat slip.
const offshore=(g,a,v,r)=>wet(g,a,v)&&wet(g,a+r,v)&&wet(g,a-r,v)&&wet(g,a,v+r)&&wet(g,a,v-r)
// Which way the sea lies, as edgePoint reports it: 0 and 1 are the x axis, 2 and 3 the y axis. The
// callers only ask which AXIS, because that is what decides whether a row of birds runs north-south
// or east-west along the water.
// A POINT OF SEA SOMEWHERE IN THIS CHUNK, found rather than guessed. Picking a point straight off the
// hash is what put a single line of pelicans into the whole of Pelican Bluffs (fauna-coast.js): in a
// zone that is a fifth water, a hashed point misses the channel five times in six. So the chunk is
// swept on a coarse lattice whose start rotates with the hash, and the first point with sea under it
// wins. `tries` is the call budget, spent one call at a time.
// A 6 x 6 LATTICE, NOT A LINE, and that distinction cost this file an animal. The first version of
// both searches here advanced a AND v together with k - `b.x+mod(n*7+k*13,40)` beside
// `b.y+mod(n*11+k*29,40)` - which walks a single diagonal path across the chunk rather than covering
// it. Twenty-four tries on that path found no waterline in ANY chunk of Cypress Cliffs, Pelican
// Bluffs or Juniper Point, and raising the number of tries changed nothing at all, because more
// steps along one line is still one line. The puffins drew in three chunks of the world.
// `k*7` with 36 cells is coprime, so the order visits every cell of the lattice and `tries` is simply
// how far into that order the budget reaches; the start rotates with the hash so it is not the same
// corner of every chunk in the world.
const GRID=6, STEP=7.4                                  // 6 x 6 points 7.4 m apart covers a 48 m chunk
const cell=(b,n,k)=>{
 const c=mod(mod(n,GRID*GRID)+k*7,GRID*GRID)
 return [b.x+4+(c%GRID)*STEP, b.y+4+Math.floor(c/GRID)*STEP]
}
const seaPoint=(g,b,n,tries)=>{
 for(let k=0;k<tries;k++){
  const [a,v]=cell(b,n,k)
  if(wet(g,a,v))return [a,v]
 }
 return null
}
// A BERTH: the same lattice, but it has to hold the WHOLE animal and not just a point of it. Any
// animal wider than a metre or two wants this rather than seaPoint - a point of sea on a shelving
// shore has sand a metre either side of it, and a point is all seaPoint has ever promised. The search
// walks the same order and costs the same number of cells; each cell is nine calls instead of one.
// Measured over five seeds: every one of the 52 manta chunks still finds a berth inside five cells,
// so asking for the room costs the world no animals at all.
const seaBerth=(g,b,n,tries,ra,rf,rb)=>{
 for(let k=0;k<tries;k++){
  const [a,v]=cell(b,n,k)
  if(afloat(g,a,v,ra,rf,rb))return [a,v]
 }
 return null
}
// A LANE OF SEA RUNNING ALONG y. The bays' water is a channel at a fixed offset ACROSS the chunk
// (world.js BAY), so a line drawn east to west is over water for 11 of its 48 m and over the
// promenade for the rest; a line running WITH the channel stays on the sea for its whole length.
// Seven lanes 5.4 m apart, which is finer than the narrowest channel measured and so cannot step
// over it, each probed twice at different y so a lane is not judged on one point alone.
const seaLane=(g,b,n)=>{
 for(let k=0;k<7;k++){
  const c=b.x+4+mod(mod(n,7)+k,7)*5.4
  if(wet(g,c,b.y+12+mod(k,2)*22))return c
 }
 return -1
}
// A DRY POINT AT THE WATER'S EDGE, with the offset direction cycling. Returns the point and which way
// the sea lies, because a tide line only reads if the birds on it are strung ALONG the water rather
// than across it.
// THE WATERLINE IS FOUND BY WALKING OUT OF THE WATER, which is the only one of the three searches
// here that reliably finds it, and getting to that took two wrong answers worth writing down.
//
//   * A LINE of fine-grained candidates (the first version, inherited from the seal's haul-out in
//     fauna-coast.js) found plenty of tide line in a bay, because the bay's waterline runs most of
//     the way across a chunk - and found NONE in any of the cliff zones, because one diagonal path
//     across a chunk is not a search of it. Puffins: three chunks in the world.
//   * A LATTICE of candidates found the cliffs and then LOST THE BAY: 12 oystercatcher chunks became
//     3. A tide line is a strip a few metres wide, and a 7.4 m lattice steps straight over it. Both
//     of those are honest searches of a 48 m chunk and both miss, because a waterline is a
//     one-dimensional thing inside a two-dimensional chunk and neither sampling pattern is aimed at
//     it. Measured, not reasoned: each was swept over seed 413 before it was believed.
//
// So it is found the way you would find it on foot. Take any point of SEA - which the lattice above is
// good at, because sea is an area - and walk outward in 2.2 m steps until the ground stops being
// water. The first step that is not water is within 2.2 m of water by construction, so it IS the
// edge, and no sampling pattern has to be lucky. Running into road or made ground abandons that
// direction and tries another, which is what keeps a wader off the coast road.
//
// It also returns WHICH WAY THE SEA LIES, which a tide line needs: the birds are strung along the
// water, and a row of waders running into the sea is the thing that would have read as a mistake.
const WALK=[[1,0],[-1,0],[0,1],[0,-1]]
const edgePoint=(g,b,n,tries)=>{
 const p=seaPoint(g,b,n,tries)
 if(!p)return null
 const [wa,wv]=p
 for(let d=0;d<4;d++){
  const [du,dv]=WALK[mod(mod(n,4)+d,4)]                 // which way to walk first, by the chunk
  for(let k=1;k<=5;k++){
   const a=wa+du*k*2.2, v=wv+dv*k*2.2
   if(wet(g,a,v))continue                               // still in the water: keep going
   if(!dry(g,a,v))break                                 // road or made ground: try another direction
   return [a,v,du?(du>0?1:0):(dv>0?3:2)]                // dry, with the sea 2.2 m back the way we came
  }
 }
 return null
}
// How startled a perched bird is by whoever is driving at it, 0 to 1. The same shape as the birds off
// the trees in happenings.js and the pelican on its post, and for the same reason: a drawn feature has
// nowhere to remember that it was startled, so the alarm is read straight off the distance. A harness
// that drives the chain with no player in the game gets 0 and a bird that sits there, which is right -
// there is nobody to flee.
function startle(g,a,v){
 const me=g.p||(g.players&&g.players[0])
 if(!me||typeof me.x!=='number')return 0
 const d=Math.hypot(me.x-a,me.y-v)
 return d>26?0:Math.min(1,(26-d)/18)
}

// CLAIMS: whale orca manta jellyfish shark cormorant oystercatcher turtle puffin gannet
// WHICH OF THESE A CAR CANNOT REACH, AND WHY - read by tools/faunanan.mjs, which then
// CHECKS each line: if a car can reach a declared animal after all, the declaration fails.
// So this is an opt-out, not a suppression list. A dead knocked() call hid in the crows for
// weeks precisely because nothing ever tested the claim that an animal was out of reach.
// UNREACHABLE: whale - it surfaces over open sea, and every box of it is above water the painter has just asked about
// UNREACHABLE: orca - the pod stands in open sea; no car reaches water
// UNREACHABLE: manta - it slides under the surface of open sea
// UNREACHABLE: jellyfish - the bells drift on open sea, metres from any ground
// UNREACHABLE: shark - fin and wake are on inshore water, not on sand
// UNREACHABLE: cormorant - perched on a post to dry; a perched bird is not knocked over by a car, it leaves - the rule fauna-coast.js set for the pelican
// UNREACHABLE: puffin - the row stands on a cliff ledge no car can get onto
// UNREACHABLE: gannet - it is nine metres up or falling, never on the ground
//
// A PAINTER RETURNS THE NAME OF WHAT IT DREW, not true - and here it returns the name only if boxes
// really went down. On this coast the predicate is the easy half: a whale chunk whose water is a
// three-metre inlet draws nothing, and claiming it anyway would stop the rest of the chain being
// asked about a chunk that is still empty. tools/faunasplit.mjs counts per claim off this name, so a
// claim that is wired up and draws nothing fails there.
export function seaFauna({s,g,b,n,G,t,plain,knocked}){
 if(whaleHere(b,n))return whale({s,g,b,n,G,t})?'whale':false
 if(orcaHere(b,n))return orcas({s,g,b,n,G,t})?'orca':false
 if(mantaHere(b,n))return manta({s,g,b,n,G,t})?'manta':false
 if(jellyHere(b,n))return jellyfish({s,g,b,n,G,t})?'jellyfish':false
 if(sharkHere(b,n))return shark({s,g,b,n,G,t})?'shark':false
 if(cormorantHere(b,n))return cormorants({s,g,b,n,G,t})?'cormorant':false
 if(oysterHere(b,n))return oystercatchers({s,g,b,n,G,t,plain,knocked})?'oystercatcher':false
 if(turtleHere(b,n))return turtles({s,g,b,n,G,t,plain,knocked})?'turtle':false
 if(puffinHere(b,n))return puffins({s,g,b,n,G,t})?'puffin':false
 if(gannetHere(b,n))return gannets({s,g,b,n,G,t})?'gannet':false
 return false
}

// --- THE WHALE ------------------------------------------------------------------------------------
//
// THE SPOUT IS THE ANIMAL. Everything else here exists to explain the column of white after you have
// already turned your head towards it. A 22-second cycle, and for 15 of those seconds there is
// nothing on the water at all but a pale slick where it went down - which is the point. A whale that
// is always up is a rock.
//
//   0.00 - 0.09   THE BLOW. Three boxes stacked and widening, 3 m of white standing straight up.
//   0.03 - 0.26   THE BACK rolls through: three segments, each reading the roll at ITS OWN point, so
//                 the head is already down while the small dorsal hump is still coming over. Drawing
//                 three boxes at one height gives a plank, which is the mistake the dolphins' note in
//                 happenings.js is about and the reason that painter curves each segment separately.
//   0.26 - 0.38   SOUNDING. The flukes come up out of the water, hang, and go under - 3.2 m across,
//                 held vertically, which is the one silhouette everybody recognises.
//   0.38 - 1.00   gone. The slick stays, because a 9 m animal that blinks out leaves a hole.
function whale({s,g,b,n,G,t}){
 const p=seaPoint(g,b,n,6)
 if(!p)return 0
 const [a0,v0]=p
 if(!offshore(g,a0,v0,9))return 0                      // sea with sea around it, or no whale
 const head=mod(n,2)?1:-1                              // which way it is swimming, by the chunk
 const cyc=mod(t/22+mod(n*13,97)/97,1)
 const h=G(g.seed,a0,v0)
 let drew=0
 // THE SLICK - the flat print a big animal leaves, and the only thing on the water for most of the
 // cycle. Four pale marks, drifting slowly apart. Above the water, not level with it: a box at the
 // water's own height is inside it and never drawn.
 for(let k=0;k<4;k++){
  const sp=.6+mod(cyc*4+k*.25,1)*1.4
  s.box(a0+(k-1.5)*.9*sp,v0-head*k*1.1,h+.03,1.5*sp,1.5*sp,.04,W_SLICK)
  drew++
 }
 if(cyc>.38)return drew                                // sounded, and gone
 // THE BACK. Three segments along the course, each reading the roll at its own point along it.
 const roll=u=>{const m=mod(u,1);return m<.30?Math.sin(m/.30*Math.PI)*.42:-1}
 for(let k=-1;k<=1;k++){
  const v=v0+head*k*2.2
  const lift=roll(cyc+k*.028)
  if(lift<=0)continue                                  // this end of it is still under
  if(!wet(g,a0,v))continue                             // THE SEA, AT THIS SEGMENT'S OWN POINT
  const z=h+.04+lift*.52
  s.box(a0,v,z,k===0?1.15:.92,k===0?2.5:2.3,.55,k<0?W_PALE:W_BACK)
  drew++
  // the small dorsal hump, which is what says humpback rather than submarine. On the after segment,
  // and standing clear above the back so it is never a box inside a box.
  if(k<0)s.box(a0,v+head*.4,z+.40,.34,.70,.34,W_BACK),drew++
 }
 // THE BLOW, at the forward end. Three boxes stacked and widening, each clear above the one below.
 if(cyc<.09){
  const up=cyc/.09
  const bx=a0, by=v0+head*2.9
  for(let k=0;k<3;k++){
   const rise=up*3-k*.9
   if(rise<=0)continue
   s.box(bx,by,h+.5+k*.95,.34+k*.19,.34+k*.19,Math.min(.95,rise),W_SPOUT)
   drew++
  }
 }
 // SOUNDING: the flukes up. A stock standing out of the water and the blades across the top of it,
 // wider in x than anything else the animal has, so the T reads from a long way off.
 if(cyc>.26){
  const u=(cyc-.26)/.12
  const lift=Math.sin(Math.min(1,u)*Math.PI)*2.0
  if(lift>.1){
   const ty=v0-head*4.4
   s.box(a0,ty,h+lift*.5,.44,.50,Math.max(.2,lift),W_BACK)        // the stock
   s.box(a0,ty,h+lift+.16,3.2,.34,.30,W_BACK)                     // the flukes across the top of it
   s.box(a0,ty,h+lift+.16,1.0,.40,.22,W_PALE)                     // the pale underside between them
   drew+=3
  }
 }
 return drew
}

// --- THE ORCA -------------------------------------------------------------------------------------
//
// THE FIN IS A BLADE, AND THAT IS THE WHOLE ANIMAL AT DISTANCE. The dolphins already in this water
// (happenings.js) ARC out of it - the entire point of that painter is the curve of the leap. An orca
// does the opposite: it stays level and the fin stands dead straight up, 1.8 m on the bull and about
// one on the cows, and a line of three of those moving across flat water is unmistakably not a pod of
// dolphins. If the two ever read the same it is because something here started leaping; do not.
//
// THE BULL IS FIRST AND HIS FIN IS NEARLY TWICE THE OTHERS'. A row of three identical fins is a
// mechanism; one tall and two short is a family.
// The pod's own reach, off the boxes below and not counting the wake, which asks for itself.
const O_SIDE=.415, O_FORE=.77, O_AFT=2.42
function orcas({s,g,b,n,G,t}){
 const lane=seaLane(g,b,n)
 if(lane<0)return 0
 const head=mod(n,2)?1:-1
 const run=mod(t*8+mod(n*7,97),100)                    // 100 phase x .48 m = about 3.8 m/s
 let drew=0
 for(let i=0;i<3;i++){
  const phase=run-i*7
  if(phase<0||phase>100)continue
  const a=lane+(i%2?1.1:0)                             // abreast and staggered, not nose to tail
  const v=b.y-10+(head>0?phase:100-phase)*.58
  if(!wet(g,a,v))continue                              // THE SEA, AT THIS ANIMAL'S OWN POINT
  // AND AT ITS STERN. An orca is drawn 2.25 m behind the point that was tested, and at the lip of a
  // channel that put the tail and the after body on the sand - five boxes of it, measured over seed
  // 413. A long animal has to be asked about its whole length, not about its middle.
  //
  // AND ABOUT ITS WIDTH, which that fix left out and which tools/sealife.mjs could not see until it
  // started asking about a box's CORNERS rather than its centre: the tail is .80 m across and the eye
  // patches stand .415 m outboard, so a pod running along the lip of a channel had 48 boxes over five
  // seeds whose centres were in the water and whose corners were on the sand. O_REACH is read off the
  // boxes below - the eye patch at a +- .35 with .13 on it, the eye patch again at v + .60 with .17,
  // the tail at v - 2.25 with .17.
  if(!afloat(g,a,v+head*0,O_SIDE,head>0?O_FORE:O_AFT,head>0?O_AFT:O_FORE))continue
  const h=G(g.seed,a,v)
  // each on its own dive beat, so one is down while the others are up
  const cyc=mod(t*.16+i*.31+mod(n,11)*.09,1)
  if(cyc>.78){                                         // under: the wake it left, and nothing else
   // each box at its own point AND its own width, and it stops where the sea does rather than being
   // clipped - the shark's rule, for the same reason: a wake is a mark on the water, not a part of
   // the animal, so it may simply run out at the waterline.
   for(let k=1;k<=3;k++){
    const wv=v-head*(.5+k*.7)
    if(!afloat(g,a,wv,(.4+k*.3)/2,.3,.3))break
    s.box(a,wv,h+.03,.4+k*.3,.6,.04,S_WAKE)
   }
   drew++
   continue
  }
  const bull=i===0
  const finH=bull?1.78:1.02
  const bob=Math.sin(t*1.1+i*2.2)*.05
  const z=h+.10+bob
  s.box(a,v,z,.66,1.85,.42,O_BLACK)                    // the back, just awash
  s.box(a,v-head*1.55,z-.02,.50,1.35,.36,O_BLACK)      // and the after part of it
  // THE FIN. Narrow, long in y, and very tall - it clears the back by a metre and a half, so it can
  // never be a box inside another box however the bob moves.
  s.box(a,v+head*.10,z+.21+finH/2,.15,.46,finH,O_BLACK)
  // the saddle patch behind the fin, standing just proud of the back so it is drawn
  s.box(a,v-head*.72,z+.24,.42,.60,.10,O_WHITE)
  // the eye patch, set outboard of the flank so it sticks out past it
  for(const d of [-1,1])s.box(a+d*.35,v+head*.60,z+.10,.13,.34,.17,O_WHITE)
  // the tail, flicking - behind the body and below the saddle
  s.box(a,v-head*2.25,z-.06,.80,.34,.12+Math.sin(t*2.4+i)*.04,O_BLACK)
  // the bow wave the fin pushes, which is what makes it look like it is MOVING rather than planted
  for(let k=1;k<=2;k++){
   const wv=v-head*(1.0+k*.8)
   if(!afloat(g,a,wv,(.5+k*.35)/2,.35,.35))break
   s.box(a,wv,h+.03,.5+k*.35,.7,.04,S_WAKE)
  }
  drew++
 }
 return drew
}

// --- THE MANTA ------------------------------------------------------------------------------------
//
// THE WIDTH IS THE READ. Not a fish shape - a 4.8 m dark DIAMOND sliding along just under a bright
// surface, with the two wingtips lifting through it on a slow flap. What you actually see from the
// road is a shadow the size of a car with two tips breaking the water, and that is exactly what is
// drawn: a broad dark disc at the surface and two tips on their own vertical travel.
//
// THE FLAP IS SLOW. A manta beats about once every three seconds, which is the thing that separates
// it at a glance from anything else down there; a fast flap would read as a bird's reflection.
// ITS OWN SIZE, which is the thing it used to draw without ever asking about. These three are the
// boxes below, measured and not guessed: the widest is a wingtip at a +- 2.26 carrying .75 of width,
// the foremost a cephalic lobe at v + 1.24 carrying .46 of length, the aftmost the tail at v - 1.55
// carrying 1.60. Widen a wing without widening these and tools/sealife.mjs reports the extra as a box
// over a beach, which is the same assertion that found this in the first place.
const M_SIDE=2.635, M_FORE=1.47, M_AFT=2.35
const M_RUN=15.6                                       // half the beat, each way from the berth
const M_BACK=20                                        // steps it will give back to stay in the water
function manta({s,g,b,n,G,t}){
 // A BERTH AND NOT A POINT: 5.3 m of animal needs 5.3 m of sea, asked for before it is drawn.
 const p=seaBerth(g,b,n,5,M_SIDE,M_FORE,M_AFT)
 if(!p)return 0
 const [a0,v0]=p
 const head=mod(n,2)?1:-1
 const glide=mod(t*.9+mod(n*11,83),60)
 // THE RUN IS CENTRED ON THE BERTH. It used to start 14 m BEHIND the point the search found and run
 // 17 m past it, so the one place the animal was certain to fit was not even on its own path - which
 // is why holding it back had nothing to hold it back TO. Same 31.2 m beat, same speed, same sway.
 const put=gl=>[a0+Math.sin(gl*.09)*2.6, v0+(gl*.52-M_RUN)*head]
 // AND IT STOPS AT THE SHALLOWS RATHER THAN BLINKING OUT. The glide carries it 15.6 m either way from
 // the sea it asked about, so on a shelving shore it still arrives somewhere a 5.3 m ray does not fit.
 // Refusing to draw it there would be correct and would also make it flicker - measured at 24 frames
 // in 89 on the worst manta chunk of five seeds. A ray at a shelving beach does not vanish, it runs
 // out of water and turns, so the glide is HELD at the last point along the run where the whole animal
 // is still over the sea, walking back towards the berth, which fits by construction. The motion is
 // untouched wherever there is room, which is 45 of the 52 manta chunks of five seeds.
 let a=a0,v=v0,ok=false
 for(let k=0;k<=M_BACK;k++){
  const gl=glide+(30-glide)*k/M_BACK                   // gl = 30 is the berth, the middle of the run
  const q=put(gl)
  if(afloat(g,q[0],q[1],M_SIDE,M_FORE,M_AFT)){a=q[0];v=q[1];ok=true;break}
 }
 if(!ok)return 0                                       // THE SEA, UNDER THE WHOLE OF THE ANIMAL
 const h=G(g.seed,a,v)
 const flap=Math.sin(t*2.1+mod(n,7)*.4)*.30
 let drew=0
 s.box(a,v,h+.13,2.40,2.20,.26,M_WING)                 // the disc of the body, just under the surface
 // THE TIPS, outboard of the disc in x so they are never inside it, each rising and falling. Span
 // 4.8 m tip to tip, which is 2.5 players across.
 for(const d of [-1,1]){
  s.box(a+d*1.62,v-.10,h+.13+flap*d*.0+flap,1.60,1.50,.19,M_WING)
  // and the very tip, further out again and tilted harder, which is the part that breaks the surface
  s.box(a+d*2.26,v-.18,h+.13+flap*1.5,.75,1.05,.15,M_WING)
 }
 // the two white shoulder patches on the back, standing proud of the disc so they are drawn
 for(const d of [-1,1])s.box(a+d*.52,v+.52,h+.29,.44,.52,.10,M_TOP)
 // the cephalic lobes - the two horns out in front, which is what makes it a manta and not a shadow
 for(const d of [-1,1])s.box(a+d*.34,v+1.24,h+.14,.22,.46,.18,M_WING)
 // the tail, astern and clear of the disc
 s.box(a,v-1.55,h+.14,.14,1.60,.12,M_WING)
 drew+=8
 return drew
}

// --- THE JELLYFISH --------------------------------------------------------------------------------
//
// A SMACK, NOT AN ANIMAL. One jellyfish from a car is nothing; eight pale domes loose over fifteen
// metres of dark water, each breathing on its own beat, is a thing you slow down for. So the design
// here is a CONSTELLATION - the spacing and the fact that they pulse out of step is the whole read,
// and each one is only three boxes.
//
// EACH ASKS THE WORLD AT ITS OWN POINT, which matters more here than anywhere else in this file: a
// drift is spread over most of a chunk, so a single test at the middle would put half the smack on
// the promenade.
// A bell is .50*pu wide with pu at most 1, so .25 outboard of its middle, and the strands hang at
// +- .15 with .07 on them - .185, inside it. Read off the boxes below, like the manta's three.
const J_REACH=.25
function jellyfish({s,g,b,n,G,t}){
 const p=seaPoint(g,b,n,4)
 if(!p)return 0
 const [a0,v0]=p
 const set=mod(t*.21+mod(n*7,53),53)                   // the whole smack drifts, slowly
 let drew=0
 for(let i=0;i<8;i++){
  const sd=n+i*29
  const a=a0+((sd*13)%17)-8+Math.sin(set*.07+i*.8)*1.1
  const v=v0+((sd*17)%19)-9+set*.13
  // THE SEA UNDER THE WHOLE BELL, not under its middle. A bell is .50 wide at the top of its pulse and
  // the strands hang outboard of it, so this one asks about J_REACH either way: a point of sea 25 cm
  // from the waterline carried a bell with a quarter of itself on the sand, 17 boxes over five seeds.
  if(!afloat(g,a,v,J_REACH,J_REACH,J_REACH))continue
  const h=G(g.seed,a,v)
  // the pulse: the bell squashes and spreads, each on its own beat, which is the only movement a
  // jellyfish has and the thing that stops eight pale boxes reading as litter
  const pu=.78+Math.sin(t*1.15+i*1.37)*.22
  const wd=.50*pu
  s.box(a,v,h+.17,wd,wd,.22/pu,J_BELL)                 // the bell
  s.box(a,v,h+.33,wd*.62,wd*.62,.11,J_CORE)            // the gonads showing through the top of it
  // THE STRANDS, AND THE REASON THEY HANG SO FAR DOWN. A box wholly inside another box is never
  // drawn, and the first version of these was: the bell SQUASHES as it pulses (height .24/pu, which
  // is tallest exactly when it is narrowest) and at the bottom of the beat it swallowed both strands
  // whole - 140 of them in a single sample of the world, found by the detector in tools/sealife.mjs
  // and by nothing else. They now hang clear below the bell AND sit outboard of it, so neither the
  // pulse nor a future edit to the bell can bury them again.
  for(let k=0;k<2;k++)s.box(a+(k?.15:-.15),v+(k?-.12:.12),h+.02,.07,.07,.26,J_STRAND)
  drew++
 }
 return drew
}

// --- THE SHARK ------------------------------------------------------------------------------------
//
// A FIN AND A WAKE, AND THERE IS ONLY ONE OF IT. That is the difference from everything else on this
// water and it is the reason the body is barely drawn at all: the orcas come in a line of three, the
// dolphins in a pod, the pelicans four abreast. One fin on its own, cutting a straight line across a
// bay with a V behind it, is read instantly and is read as something else entirely.
//
// THE TAIL TIP A METRE AND A HALF BEHIND THE FIN is the detail that does the work. A single triangle
// is a buoy; a triangle with a second smaller one trailing it at a fixed distance is an animal, and
// anybody who has seen one at the surface knows that spacing without being able to say why.
//
// IT GOES DOWN AND COMES BACK. Up for about half the cycle, then the fin sinks and there is only the
// wake, then nothing - so the bay is not a fairground ride but something that is there when you look
// again.
//
// AND "THEN NOTHING" WAS CHECKED RATHER THAN ASSUMED, because a claim that draws nothing for part of
// its cycle is normally a bug: knocked() is only ever asked about an animal that is being DRAWN, so
// an animal that is not drawn has no key recorded, a car cannot hit it, and it comes back standing
// out of a group a car has flattened. That is city/fauna-arctic.js's lemmings and it is what
// city/fauna-herds.js's four travelling groups were fixed for.
//
// IT DOES NOT APPLY HERE, and the reason is one line up in this file's own header rather than
// anything about the cycle: THE SHARK HAS NO KEY IN ANY STATE. It is declared UNREACHABLE and drawn
// with s.box throughout - every box of it is over water the painter has just asked the world about,
// and tools/faunanan.mjs enforces that declaration by driving a car at it and failing if one ever
// lands. There is no key to fail to record, in this phase or any other.
//
// What is left of the fault is the visible half, and that was measured too: the claim reaches zero
// for 4% of its cycle, and that 4% is the 0.73 s at the wrap when the fin has reached the far end of
// its 56 m lane and is off the chunk. It is not a phase gate holding an animal that is still there -
// it is a shark that has swum out of the bay, and the dive, which IS a phase, keeps the four wake
// boxes rather than drawing nothing. Right as it stands.
function shark({s,g,b,n,G,t}){
 const lane=seaLane(g,b,n)
 if(lane<0)return 0
 const head=mod(n,2)?1:-1
 const run=mod(t*5.5+mod(n*17,89),104)
 const phase=run
 if(phase>100)return 0
 const a=lane+Math.sin(phase*.07)*1.3                  // it does not swim in a ruled line
 const v=b.y-8+(head>0?phase:100-phase)*.56
 if(!wet(g,a,v))return 0                               // THE SEA, AT THE FIN'S OWN POINT
 const h=G(g.seed,a,v)
 const cyc=mod(t*.21+mod(n,13)*.07,1)
 let drew=0
 // the wake first, so it is there whether the fin is up or not - a V astern, widening and flattening
 // as it goes back, which is the ducks' rule and the one thing that carries at distance
 // EACH BOX AT ITS OWN POINT, not at the shark's. wet() above asks about the FIN, and the wake runs
 // 3.38 m astern of it: a shark swimming parallel to a beach is over the sea at its fin and over the
 // sand at the end of its wake, which is how one box in eighty-four came to be painted on dry land.
 // It stops at the waterline instead of being clipped, so the wake simply runs out where the sea does.
 for(let k=1;k<=4;k++){
  const wv=v-head*(.5+k*.72)
  // and each box asks about ITS OWN WIDTH as well as its own point: the V widens as it goes back, so
  // the last box of it is 1.30 m across and its outer corners are 65 cm from the point being asked
  // about. A wake running along a beach at a slant had the corner of its widest box on the sand.
  if(!afloat(g,a,wv,(.26+k*.26)/2,.3,.3))break
  s.box(a,wv,h+.03,.26+k*.26,.6,.04,S_WAKE)
  drew++
 }
 if(cyc>.62)return drew                                // sunk: the wake it left, and nothing else
 const sink=cyc>.52?(cyc-.52)/.10:0                    // going down over the last tenth
 const up=1-sink
 // and the body is 2.60 m long, so both ends of it have to be in the sea as well - the same question
 // as the wake's, asked of the extent rather than of the middle.
 // (and .275 of width on it, so it is the whole rectangle rather than two points on a centre line)
 if(!afloat(g,a,v,.275,1.3,1.3))return drew
 // the dark of the body just under the surface - wide and long, and the fin stands clear ABOVE it
 s.box(a,v,h+.05,.55,2.60,.14,S_BODY)
 // THE FIN. A curved triangle: the main blade, and a smaller piece raked back behind its top, which
 // is what gives a straight-edged box the hooked trailing edge a shark's fin has.
 const fin=.56*up
 // THE FIN STOPS BEING DRAWN BEFORE IT IS SHORTER THAN THE SHADOW IT STANDS ON. The body under the
 // surface is .14 m deep centred at h+.05, so its top is h+.12; a fin shorter than .10 m is wholly
 // inside it and is never drawn at all. The guard used to be .05 and two frames of the sweep had
 // exactly that. .16 is the smallest fin worth a box anyway, and it reads as the fin slipping under.
 if(fin>.16){
  s.box(a,v,h+.02+fin/2,.14,.62,fin,S_FIN)
  s.box(a,v-head*.30,h+.02+fin*.74,.11,.30,fin*.46,S_FIN)
  // and the tail tip, a metre and a half astern - the detail that makes it an animal
  // the tail tip is a metre and a half astern of the body's middle, past its own end, so it is asked
  // for separately - and it is the detail that makes it an animal, so it is dropped, not the shark.
  // asked about its own BOX and not its own point: .11 x .32 is small, and small is exactly what gets
  // away with a point test - the last box of the shark still standing on a beach after the body and the
  // wake were fixed was this one, on seed 32, chunk 0,-21, at t=61.61, found by the extra seeds below.
  if(afloat(g,a,v-head*1.55,.055,.16,.16))s.box(a,v-head*1.55,h+.02+fin*.52/2,.11,.32,fin*.52,S_FIN),drew++
  drew+=2
 }
 return drew
}

// --- THE CORMORANT --------------------------------------------------------------------------------
//
// THE SPREAD WINGS ARE THE WHOLE THING. A cormorant's feathers wet through, so it stands on a post
// with its wings held WIDE OPEN and perfectly still for minutes at a time to dry them - a 1.5 m
// heraldic cross, black, facing the wind. fauna-coast.js already put a bird on these posts and it is
// the opposite shape: the pelican is hunched with no neck at all and its wings folded down its
// flanks. One is a lump, this is a cross, and at speed that is the only thing you can tell apart.
//
// WHICH POSTS THERE ARE WAS MEASURED, not guessed, and fauna-coast.js paid for that lesson: matching
// /post|mooring|bollard/ over the whole coast came to SIX birds in the world. Over seed 413, the
// inshore zones here hold `post` in Breakwater (72 of them), `dock` in Bluewater Bay and Open ocean,
// and `rail` and `span` along the bay - so this takes the same two kinds the pelican perch takes, and
// the SAME capped mooring post at the end of a jetty, because that cap is the one flat dry
// metre-high thing on the water.
//
// AND ONE IN THE WATER, because the other half of a cormorant is a periscope: body under, neck and
// head up, swimming very low with a wake behind it, and then it dives and is gone for a long time.
//
// THE DIVE DRAWS NOTHING AND THAT IS NOT THE FAULT IT RESEMBLES. Swept over the whole chain, this
// claim is one of the ones that reaches zero, which is normally serious: an animal that is not drawn
// is never passed to knocked(), so its key is never recorded, a car cannot hit it, and it reappears
// standing out of a flattened group (city/fauna-arctic.js's lemmings; city/fauna-herds.js's four
// travelling groups were fixed for it tonight). Here there is NOTHING TO LOSE: this file declares the
// cormorant UNREACHABLE two hundred lines up - a perched bird is not knocked over by a car, it leaves
// - and every box of it is an s.box with no key in ANY state, which tools/faunanan.mjs enforces by
// driving a car at it and failing if one ever lands. The dive is also the animal rather than a gate:
// a real cormorant is under for twenty to forty seconds, "a bird that is always up is a decoy", and
// it does not leave nothing behind - the swirl at cyc .42 to .47 is the mark it went down through.
// THE ONE THING LEFT IS WORTH WRITING DOWN RATHER THAN FIXING. seaFauna returns `cormorants(...)?
// 'cormorant':false`, so a chunk whose only cormorant is the swimming one DOES return false for the
// six seconds it is under, and city/fauna.js then offers that chunk to the rest of the chain. 55
// chunks of seed 413 change their animal over the clock that way. Measured, none of them is a
// cormorant chunk: nothing after seaFauna in CHAIN claims an inshore zone, so there is nobody to hand
// it to. That is an accident of who is in the chain today, not a property of this file - if anything
// below seaFauna ever takes Breakwater or Bluewater Bay, this line is where a bird turns into
// something else for six seconds at a time.
function cormorants({s,g,b,n,G,t}){
 let drew=0, perched=0, looked=0
 // HOW MANY BIRDS A CHUNK MAY HAVE, and this replaced a filter that was costing half of them. The
 // pelican perch in fauna-coast.js skips every other post - `mod(n+round(o.x+o.y),2)` - so that a quay
 // full of bollards does not come out as a wire of birds. Copied here it was doing that job twice: the
 // `perched` cap below already stops at one or two whatever the quay holds, and the filter on top of
 // it halved the cormorants again. Measured over seed 413: of 53 inshore chunks on this residue, 23
 // hold a post or a jetty with sea beside it, and the file was drawing a perched bird in 12.
 const cap=mod(n,3)?1:2                                // usually one, now and then a pair
 for(const o of b.items||[]){
  if(perched>=cap||looked>=6)break                     // a call budget, not a quota
  const bollard=/post|mooring|bollard|piling/i.test(o.type||''), jetty=o.type==='dock'
  if(!(bollard||jetty)||o.gone)continue
  looked++
  let px=o.x, py=o.y, ph=o.h||.8
  if(jetty){
   const ax=(o.w||2.6)>=(o.l||6.4), run=ax?(o.w||2.6):(o.l||6.4), wide=ax?(o.l||6.4):(o.w||2.6)
   const along=run/2-.1, across=(mod(n,2)?1:-1)*(wide/2+.12)
   px=o.x+(ax?along:across); py=o.y+(ax?across:along); ph=1.16
  }
  let sea=false
  for(const [du,dv] of [[5,0],[-5,0],[0,5],[0,-5]])if(wet(g,px+du,py+dv)){sea=true;break}
  if(!sea)continue                                     // a bollard at the back of the car park is not a perch
  perched++
  const fz=G(g.seed,px,py)+ph
  const alarm=startle(g,px,py)                         // nought unless somebody is driving at it
  const going=alarm>.08
  const base=fz+alarm*1.5+Math.sin(t*.6+px*.11)*.05
  // AND THE HEAD TURNS. A drying cormorant is famously still - that is the whole silhouette - but
  // fauna.js is blunt that a still animal is a lawn ornament, and measured over ten clock times nine
  // of these chunks came back byte for byte identical. So it shifts its weight a little further and
  // it looks around, which a bird holding its wings open for four minutes certainly does.
  const look=going?0:Math.sin(t*.37+mod(n,9)*.7)*.13
  // HOW OPEN THE WINGS ARE. Held full open for most of a long cycle, then folded for a while, which
  // is what a drying bird actually does - and it is dead still while they are open.
  const dryCyc=mod(t*.055+mod(n,17)*.06,1)
  const open=going?1:dryCyc<.68?1:Math.max(0,1-(dryCyc-.68)/.09)*(dryCyc<.86?1:0)+(dryCyc>.95?(dryCyc-.95)/.05:0)
  s.box(px,py,base+.30,.32,.62,.50,C_BLACK)            // the body, upright
  s.box(px,py+.06,base+.66,.18,.20,.38,C_BLACK)        // the long neck, standing clear above the body
  s.box(px+look,py+.13,base+.92,.21,.32,.21,C_BLACK)   // the head, above and forward of the neck - and turning
  s.box(px+look*1.9,py+.33,base+.92,.08,.30,.09,C_BILL) // the hooked bill, out in front of the head
  s.box(px,py+.17,base+.62,.15,.09,.20,C_THROAT)       // the pale throat, proud of the front of the neck
  s.box(px,py-.42,base+.17,.21,.42,.09,C_BLACK)        // the stiff tail, astern and below
  for(const d of [-1,1])s.box(px+d*.13,py,base+.05,.11,.26,.14,P_FOOT)   // the feet on the post
  if(open>.05){
   // THE CROSS. Each wing is a box reaching .89 m out from a body .32 m wide, so it stands well clear
   // in x and can never be inside it - and that 1.5 m span IS the animal.
   const droop=going?Math.sin(t*8.8)*.26:Math.sin(t*.9)*.03
   for(const d of [-1,1]){
    s.box(px+d*(.18+.34*open),py,base+.44+d*droop,.70*open+.14,.36,.08,C_BLACK)
    // the pale bar along the leading edge, set forward of the wing so it is drawn
    s.box(px+d*(.18+.34*open),py+.20,base+.44+d*droop,.62*open+.12,.08,.07,C_THROAT)
   }
   drew++
  }else for(const d of [-1,1])s.box(px+d*.19,py,base+.32,.09,.46,.40,C_BLACK)  // folded down the flanks
  drew++
 }
 // THE PERISCOPE. Body under, neck and head up, a wake behind - and gone for a long time, because a
 // cormorant's dive is 20 to 40 seconds and a bird that is always up is a decoy.
 const p=seaPoint(g,b,n,5)
 if(p){
  const [a0,v0]=p
  const swim=mod(t*1.3+mod(n*13,79),90)
  const a=a0+Math.sin(swim*.08)*1.8, v=v0-12+swim*.3
  if(wet(g,a,v)){
   const h=G(g.seed,a,v)
   const cyc=mod(t*.09+mod(n,7)*.13,1)
   if(cyc<.42){
    const bob=Math.sin(t*1.6)*.03
    s.box(a,v,h+.09+bob,.26,.72,.18,C_BLACK)           // the back, barely out of the water
    s.box(a,v+.22,h+.34+bob,.15,.16,.42,C_BLACK)       // the neck, standing straight up out of it
    s.box(a,v+.28,h+.60+bob,.18,.28,.18,C_BLACK)       // the head on top
    s.box(a,v+.46,h+.60+bob,.07,.26,.08,C_BILL)        // and the bill out in front
    for(let k=1;k<=3;k++)s.box(a,v-.4-k*.6,h+.03,.22+k*.2,.5,.04,S_WAKE)
    drew++
   }else if(cyc<.47)for(let k=0;k<3;k++)s.box(a+(k-1)*.36,v+(k-1)*.26,h+.03,.40,.40,.04,S_WAKE)
  }
 }
 return drew
}

// --- THE OYSTERCATCHERS ---------------------------------------------------------------------------
//
// THE FLOCK LIFTING AS ONE IS THE READ, and it is the reason these are on the tide line and not in
// the water. Seven black-and-white waders scattered over four metres of wet sand with straight orange
// bills, heads down, taking two or three quick steps at a time - and when a car comes down the
// promenade THE WHOLE LINE GOES UP AT ONCE. Nothing else on this coast does that: the pelican on its
// post leaves alone, the pigeons burst in a city street. A tide line emptying itself as you arrive is
// the most alive thing a beach can do.
//
// THEY ARE STRUNG ALONG THE WATER, not across it - `edgePoint` returns which way the sea lies and the
// birds are laid out at right angles to that. A line of waders running INTO the sea is the thing that
// would have read as a mistake.
//
// AND THEY GO THROUGH knocked(). The flock is already climbing by the time a bumper arrives, so a car
// usually finds nothing there - but "usually" is not "never", and every box of every bird is drawn
// through put() so that one which IS caught goes down instead of standing in the air.
function oystercatchers({s,g,b,n,G,t,plain,knocked}){
 const p=edgePoint(g,b,n,15)
 if(!p)return 0
 const [ax,av,dir]=p
 const along=dir<2?[0,1]:[1,0]                         // at right angles to the sea, so the line runs WITH it
 const alarm=startle(g,ax,av)
 let drew=0
 for(let i=0;i<7;i++){
  const sd=n+i*23
  // THE SPACING ALONG THE ROW IS FIXED, AND THAT IS NOT TIDINESS. The first version jittered it by up
  // to .48 m on a .62 m step and then walked the birds ALONG the row, which could leave two of them
  // .19 m apart - and at .19 m one bird's head is wholly inside the next bird's body, so it is never
  // drawn. 83 of those in one sample, found by the buried-box detector in tools/sealife.mjs. The step
  // is now .78 with .18 of jitter, so the closest two can ever be is .60.
  const off=(i-3)*.78+((sd*7)%3)*.09
  // two or three quick steps, then a pause - each bird on its own beat, or seven birds step in time.
  // THE STEPS GO ACROSS THE ROW, not along it: following the wash up and down the beach is what a
  // wader actually does, and it is also what keeps the gaps along the row from closing.
  const step=mod(t*.9+i*1.7+mod(sd,11)*.09,4)
  const wash=step<1.1?step*.42:0
  const a=ax+along[0]*off+along[1]*wash*(i%2?1:-1)
  const v=av+along[1]*off+along[0]*wash*(i%2?1:-1)
  // EVERY BIRD IS ASKED, INCLUDING THE FIRST. The seal colony in fauna-coast.js can skip its anchor
  // because its COLONY[0] is [0,0] - the anchor itself. This row is CENTRED on the anchor, so bird 0
  // stands 1.9 m along the line from the point that was tested, and skipping it put a wader in the sea.
  if(!dry(g,a,v))continue
  const h=G(g.seed,a,v)
  const put=knocked(s,g,b.id+'/oystercatcher'+i,a,v,h)||plain
  const down=put!==plain
  const up=down?0:alarm                                // one that has been hit does not fly
  const rise=up*1.9+(up>.08?Math.abs(Math.sin(t*11+i))*.12:0)
  // heads down, feeding, which is most of what a tide line is doing - and up when the flock is going
  const probe=(down||up>.08)?0:(mod(t*.7+i*1.3,3)<1.2?.17:0)
  const z=h+rise
  put(a,v,z+.31,.23,.42,.23,Y_BLACK)                   // the body
  put(a,v,z+.21,.21,.35,.11,Y_WHITE)                   // the white belly, standing clear below the body
  put(a,v+.19,z+.50-probe,.18,.21,.18,Y_BLACK)         // the head, above and forward
  put(a,v+.42,z+.49-probe,.06,.36,.06,Y_BILL)          // THE BILL: straight, orange, and far too long
  for(const d of [-1,1])put(a+d*.14,v,z+.30,.07,.30,.15,Y_WHITE)   // the wing bar, outboard of the body
  if(up>.08){
   // going: the wings out and beating, which is when the white on them is the whole bird
   const beat=Math.sin(t*15+i*.9)*.30
   for(const d of [-1,1])put(a+d*.34,v,z+.33+d*beat,.46,.22,.06,Y_WHITE)
  }else for(const d of [-1,1])put(a+d*.07,v-.04,z+.11,.06,.07,.22,Y_LEG)  // the legs, under the body
  put(a,v-.26,z+.28,.16,.20,.09,Y_BLACK)               // the tail, astern
  drew++
 }
 return drew
}

// --- THE TURTLE -----------------------------------------------------------------------------------
//
// THE DOME. A sea turtle at the surface is a smooth round hump with a head up beside it, and the
// roundness is the entire difference from the harbour seal fauna-coast.js put on these same rocks:
// a seal is a BANANA - head up at one end, flippers up at the other, middle flat - and a turtle is a
// CIRCLE with four paddles. Put them the other way round and you have two grey lumps.
//
// IT GOES THROUGH knocked(), AND IT IS THE ONE ANIMAL IN THIS FILE THAT HAS TO. Basking on the sand
// above the tide line it is within reach of a wheel and it cannot leave - it cannot fly like the
// birds and it cannot swim on sand - so driving onto the beach rolls it, and every box of the basking
// turtle is drawn through the result rather than through s.box.
function turtles({s,g,b,n,G,t,plain,knocked}){
 let drew=0
 // BASKING. One anchor at the water's edge, and the turtle a little way up the dry side of it.
 const p=edgePoint(g,b,n,15)
 if(p){
  const [ax,av]=p
  const h=G(g.seed,ax,av)
  const put=knocked(s,g,b.id+'/turtle',ax,av,h)||plain
  const down=put!==plain
  const breathe=down?0:Math.sin(t*.7+mod(n,9)*.4)*.02
  const look=down?0:(mod(t*.3+mod(n,7)*.5,9)<1.4?.10:0)   // the head comes up now and then, and no more
  put(ax,av,h+.15+breathe,1.00,1.28,.24,T_SHELL)       // the shell, low
  put(ax,av,h+.34+breathe,.70,.94,.20,T_SHELL)         // the dome on top of it, standing clear above
  for(const d of [-1,1])put(ax+d*.19,av+.10,h+.46+breathe,.26,.52,.07,T_SCUTE)  // scutes, proud of the dome
  put(ax,av+.80,h+.22+look,.24,.32,.22,T_SKIN)         // the head, out in front of the shell
  for(const d of [-1,1]){
   put(ax+d*.62,av+.30,h+.09,.54,.30,.09,T_SKIN)       // the fore flippers, outboard of the shell
   put(ax+d*.34,av-.62,h+.08,.26,.26,.08,T_SKIN)       // and the hind ones, astern of it
  }
  drew++
 }
 // AT THE SURFACE. The dome, a head up for a breath, and a flipper sweeping - no wake worth drawing,
 // because a turtle does not push water the way a bird does. It is a slow thing on a fast coast.
 const q=seaPoint(g,b,n,5)
 if(q){
  const [a0,v0]=q
  const swim=mod(t*.42+mod(n*17,67),70)
  const a=a0+Math.sin(swim*.08+mod(n,5))*1.9, v=v0-9+swim*.26
  if(wet(g,a,v)){
   const h=G(g.seed,a,v)
   const cyc=mod(t*.12+mod(n,11)*.08,1)
   if(cyc<.64){
    const bob=Math.sin(t*1.2+mod(n,7))*.035
    const sweep=Math.sin(t*1.5)*.10
    const breath=cyc<.1?Math.sin(cyc/.1*Math.PI)*.13:0  // the head lifts right up for the breath
    s.box(a,v,h+.12+bob,.92,1.20,.22,T_SHELL)           // the shell at the surface
    s.box(a,v,h+.30+bob,.62,.86,.17,T_SCUTE)            // the crown of it, clear above
    s.box(a,v+.76,h+.20+bob+breath,.22,.30,.21,T_SKIN)  // the head, up for air
    for(const d of [-1,1])s.box(a+d*.58,v+.26,h+.11+bob+d*sweep,.50,.28,.08,T_SKIN)  // the paddles
    drew++
   }
  }
 }
 return drew
}

// --- THE PUFFINS ----------------------------------------------------------------------------------
//
// THE ROW IS THE READ. One puffin is a stone. Nine of them spaced along a ledge, all upright, all the
// same size, white fronts facing out, is a thing you cannot mistake for geology - the REPETITION ON A
// LINE is what carries from a road above, long before the orange bill is anything but a pixel.
//
// THEY STAND ALONG THE CONTOUR, not up the slope, for the same reason the oystercatchers do: a row
// running into the sea would read as a mistake. `edgePoint` says which way the water lies and the row
// is laid at right angles to it.
//
// A PERCHED BIRD IS NOT KNOCKED OVER BY A CAR - IT LEAVES. The rule fauna-coast.js set for the pelican
// on its post, kept here rather than a second rule invented: as somebody drives at the ledge the birds
// whirr off, wings going far too fast, which is exactly what a puffin looks like in the air.
function puffins({s,g,b,n,G,t}){
 const p=edgePoint(g,b,n,15)
 if(!p)return 0
 const [ax,av,dir]=p
 const along=dir<2?[0,1]:[1,0]
 const alarm=startle(g,ax,av)
 let drew=0
 for(let i=0;i<9;i++){
  const sd=n+i*31
  const off=(i-4)*.46+((sd*11)%4)*.07
  const a=ax+along[0]*off, v=av+along[1]*off
  if(!dry(g,a,v))continue                              // every bird, including the first - see the oystercatchers
  const h=G(g.seed,a,v)
  // each bird leaves on its own beat, the near end of the row first - a row going up in step is a
  // mechanism, a row going up raggedly is birds
  const gone=Math.max(0,Math.min(1,alarm*1.6-i*.07))
  const rise=gone*2.3
  const sway=gone?0:Math.sin(t*.8+i*1.9)*.025           // shifting its weight, which is all it does
  const turn=gone?0:(mod(t*.5+i*2.3,6)<1.1?.06:0)       // and the head turns, now and then
  const z=h+rise+sway
  s.box(a,v,z+.19,.21,.25,.36,P_BLACK)                  // the body, upright
  s.box(a,v+.14,z+.19,.17,.07,.28,P_WHITE)              // the white front, proud of the body in y
  s.box(a,v+turn,z+.46,.20,.22,.20,P_BLACK)             // the head, clear above
  for(const d of [-1,1])s.box(a+d*.11,v+.02+turn,z+.47,.08,.14,.15,P_WHITE)  // the cheeks, outboard
  s.box(a,v+.20+turn,z+.45,.06,.19,.18,P_BILL)          // THE BILL, out in front and far too big
  if(gone>.05){
   // whirring: the wings beating much too fast for their size, which IS a puffin in the air
   const beat=Math.sin(t*22+i*1.1)*.24
   for(const d of [-1,1])s.box(a+d*.26,v,z+.22+d*beat,.34,.18,.05,P_BLACK)
  }else for(const d of [-1,1])s.box(a+d*.07,v-.02,z+.03,.07,.09,.07,P_FOOT)  // the orange feet
  drew++
 }
 return drew
}

// --- THE GANNETS ----------------------------------------------------------------------------------
//
// THE DIVE, AND THE DIVE IS VERTICAL. Every other bird on this coast moves ACROSS your view - the
// pelicans glide a metre off the water in a line, the crows cross a field, the bats cut about. A
// gannet folds its wings at thirty metres and falls STRAIGHT DOWN like a thrown dart, hits the water
// at speed, and a plume of white spray goes up where it went in. A thing dropping out of the sky in a
// straight line is the one movement nothing else in this world makes, and it is why this animal is
// worth a slot that a fifth gull would not be.
//
// THE PLUME IS WHAT YOU ACTUALLY SEE. By the time you have looked, the bird is under - so the spray
// gets as many boxes as the bird does, and it stands for a good second after the entry, widening and
// falling back, the way the dolphins' splash does (happenings.js) and for the same reason: without it
// the animal blinks out of existence.
//
// THEY CIRCLE FIRST. A gannet quarters the water from high up before it commits, so most of the time
// what is overhead is two or three white crosses with black wingtips turning slowly - and then one of
// them folds.
//
// OUT OF REACH AT EVERY POINT OF THE CYCLE: circling high, falling, or under the surface. The same
// argument fauna-sky.js makes for its bats, and it is honest here rather than convenient.
// The bird's own reach, off the boxes below: the black tip stands at +- 1.12 with .30 of width on it,
// the bill ends .98 + .17 forward of the middle and the swept wing 1.00 + .21 astern of it.
const G_SIDE=1.27, G_FORE=1.15, G_AFT=1.21
function gannets({s,g,b,n,G,t}){
 const p=seaPoint(g,b,n,6)
 if(!p)return 0
 const [a0,v0]=p
 const h=G(g.seed,a0,v0)
 let drew=0
 for(let i=0;i<3;i++){
  const sd=n+i*37
  const cyc=mod(t*.11+i*.37+mod(sd,13)*.06,1)
  // WHERE IT WILL GO IN, fixed by the hash and not by the clock - because the dive has to be over
  // water and `ring` below moves with t, so a bird that folded wherever its circle had got to went
  // into a cliff. Seven boxes of exactly that, measured over seed 413. It is also how a gannet
  // behaves: it quarters the water, picks its spot, and then commits to it.
  const da=a0+((sd*7)%9)-4, dv=v0+((sd*11)%9)-4
  if(!afloat(g,da,dv,G_SIDE,G_FORE,G_AFT))continue      // nowhere to dive: this bird is not here
  // and where it is now - circling that spot, or falling onto it
  const ring=mod(t*.5+i*2.1,Math.PI*2)
  // THE CIRCLE HAS TO BE OVER THE WATER AS WELL, AND NOTHING EVER ASKED ABOUT IT. The fix above this
  // line pinned the dive SPOT so a bird could not fold over a cliff - and then left it circling 4.5 m
  // out from that spot with no test at all, which is the same fault one step further on: 20 boxes of
  // seed 413 over grass, found only once tools/sealife.mjs started counting at sixteen instants
  // instead of one. Nine metres of altitude does not make it harmless, because the nine is measured
  // from the SEA: a bird that high over a cliff foot is inside the rock, not over a beach.
  // So the turn is pulled in to the water that is there, which is what a bird quartering a narrow
  // channel does. The radius is read at the bird's own angle every frame, so the path stays smooth
  // instead of the bird blinking where its circle crosses the waterline.
  let rad=0
  if(cyc<.62)for(const rr of [4.5,3.6,2.7,1.8,.9]){
   if(afloat(g,da+Math.cos(ring+i*2.1)*rr,dv+Math.sin(ring+i*2.1)*rr,G_SIDE,G_FORE,G_AFT)){rad=rr;break}
  }
  const a=cyc<.62?da+Math.cos(ring+i*2.1)*rad:da, v=cyc<.62?dv+Math.sin(ring+i*2.1)*rad:dv
  if(cyc<.62){
   // CIRCLING, high up and banking. Nine to thirteen metres, which is high enough to be a shape
   // against the sky and low enough to still be drawn.
   const z=h+9+Math.sin(t*.3+i)*2.2
   const bank=Math.sin(ring)*.22
   s.box(a,v,z,.30,.95,.26,G_WHITE)                     // the body
   s.box(a,v+.62,z+.04,.22,.28,.20,G_HEAD)              // the buff head, forward of it
   s.box(a,v+.88,z+.02,.09,.34,.09,G_WHITE)             // the long bill
   s.box(a,v-.66,z-.02,.20,.34,.08,G_WHITE)             // the pointed tail, astern
   for(const d of [-1,1]){
    s.box(a+d*.60,v,z+d*bank,.78,.32,.07,G_WHITE)       // the wings: 2.2 m span, held stiff
    s.box(a+d*1.12,v-.04,z+d*bank*1.6,.30,.26,.06,G_TIP) // THE BLACK TIPS, outboard of the wings
   }
   drew++
   continue
  }
  if(cyc<.73){
   // FOLDED, AND FALLING. The wings come back along the body so the whole bird is a dart, and it
   // drops from nine metres to the water in a tenth of the cycle. Straight down.
   const u=(cyc-.62)/.11
   const z=h+9.4-u*u*9.2                                // accelerating, not sliding
   if(z<h+.1)continue
   s.box(a,v,z,.24,1.15,.22,G_WHITE)                    // the body, stretched
   s.box(a,v+.72,z,.19,.34,.18,G_HEAD)                  // the head and the bill, leading
   s.box(a,v+.98,z,.08,.32,.08,G_WHITE)
   // the wings swept back ALONG the body and standing clear of it in x, which is the dart
   for(const d of [-1,1]){
    s.box(a+d*.21,v-.46,z+.02,.17,.74,.06,G_WHITE)
    s.box(a+d*.27,v-1.00,z+.02,.14,.42,.05,G_TIP)
   }
   drew++
   continue
  }
  // IN. The plume, standing where the bird went, widening and falling back - and nothing else, because
  // the bird is four metres down chasing a fish.
  const u=(cyc-.73)/.17                                 // the entry point was asked about above
  if(u>1)continue
  const fall=Math.sin(Math.min(1,u*1.5)*Math.PI*.75)
  for(let k=0;k<3;k++){
   const rise=fall*2.5-k*.75
   if(rise<=0)continue
   s.box(a,v,h+.3+k*.8,.32+k*.26+u*.5,.32+k*.26+u*.5,Math.min(.8,rise),G_SPRAY)
   drew++
  }
  // and the ring of foam on the surface, spreading out from it
  for(let k=0;k<3;k++)s.box(a+(k-1)*(.5+u*1.4),v+(k-1)*(.4+u*1.1),h+.03,.5+u*.6,.5+u*.6,.04,G_SPRAY)
 }
 return drew
}
