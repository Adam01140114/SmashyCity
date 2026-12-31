// The coast - a pelican and a harbour seal (see city/fauna.js for the shape of a fauna file).
//
// Two reasons this group exists.
//
// PELICAN BLUFFS WAS NAMED AFTER A BIRD THAT WAS NOT IN THE GAME. Nine zones make up this coast -
// Bluewater Bay, Breakwater, Port Luma, Pelican Bluffs, Cypress Cliffs, Moss Landing, Pacific Steps,
// Heron Summit and Open ocean - and between them they had a pod of dolphins out in the Sound and the
// ocean (happenings.js) and gulls in the soundscape only (city/wildlife.js). The bluffs had a name and
// nothing whatever to show for it.
//
// A PELICAN AND A SEAL ARE THE TWO SILHOUETTES THE COAST STILL OWED, and they read completely
// differently at the speed you pass them, which is the whole reason for one of each rather than two of
// either:
//
//   * A pelican is a BIG SLOW BIRD. Not a gull - four times the gull. It glides in a line of four a
//     metre off the water with its wings held dead still, the head pulled back onto the shoulders and
//     that absurd bill out in front. The one readable thing is the SPAN: 2.1 m of stiff flat wing in a
//     world where the player is 1.7 m. Or it is hunched on a post, which is the same bird folded up.
//   * A seal is a DARK SLUG ON A ROCK. No legs, no neck, no outline worth the name - a wet grey lump
//     that occasionally lifts its head, and the banana pose (head up, tail up, middle flat on the rock)
//     is the only thing that says seal rather than boulder. In the water it is not a body at all: it is
//     a nose and a wake, and then it is gone.
//
// WHAT IS ON WATER ASKS THE WORLD FIRST. The same chunk at a coast holds promenade, sand and sea -
// Bluewater Bay's water is an 11 m channel across a 48 m chunk, so a point picked at random inside a
// water zone is usually NOT water. Every gliding pelican, every swimming seal and every perch is tested
// with g.world.surface(x,y)==='water' at its own point, the way the ducks and the dolphins are
// (happenings.js). A seal on the car park is worse than no seal.
//
// AND WHAT IS HAULED OUT ASKS THE OPPOSITE. A seal on a rock is on LAND, so for that one the test runs
// the other way - and on its own that would have put a colony in the middle of the Breakwater car park,
// because a car park is land too. So a haul-out is a land point WITH WATER WITHIN FOUR METRES, which is
// the one general way to say "at the water's edge" without naming a single item type (no-hard-coding).
// Road, bridge and gravel are excluded on top of that: a seal does not haul out onto the coast road,
// however close to the sea it runs.
//
// `b.over` IS NOT EXCLUDED HERE, and that is deliberate rather than an oversight. Every herd predicate
// in fauna-herds.js carries `!b.over`, and copying that would have deleted four of the seven zones
// below - Port Luma, Pelican Bluffs, Cypress Cliffs and Moss Landing are 100% `over` chunks, because
// `over` is the free-form road overlay (roads.js) and the whole north coast is laid out with one.
// Nothing is lost by dropping it: world.js surface() consults that overlay itself, so the water tests
// above already keep every animal here off those roads.
//
// PACIFIC STEPS AND HERON SUMMIT ARE LEFT OUT, and that is the near miss worth writing down. They are
// coast zones by name and by sound - Heron Summit even has 28 posts in a 45-chunk sweep - but measured
// over seed 413 they hold NOT ONE water point and not one waterline point between them: they are the
// stair street and the ridge ABOVE the sea, and the sea itself is in the next zone along. An animal
// that needs water does not belong in a chunk that has none, and a trail post on a summit is not a
// mooring. Moss Landing is in, barely - 24 chunks with 62 water points in that sweep - so it gets a
// bird now and then and a seal almost never, which is the right answer for a zone that is mostly the
// road down to the water.
//
// WHAT CAN BE RUN OVER. THE SEAL CAN BE, AND THE DECLARATION THAT SAID IT COULD NOT IS GONE.
//
// This used to read "the seal's knocked() CALL IS REAL AND ITS REACH IS NOT": every colony member went
// through knocked(), but a haul-out was land with water within four metres and road excluded, so the
// argument ran that a seal only ever sat on rock a car had no way onto - and tools/faunanan.mjs,
// having driven a car at every box of every seal it could find, agreed. `UNREACHABLE: seal` was
// written above on the strength of that.
//
// IT WAS TRUE OF A BUG. The haul-out probe was only looking one way for the water, which found a
// beach in 19% of seal chunks and - this is the part nobody could see - found the WRONG 19%: the ones
// where the sea happened to lie in the direction it was looking. Fixing that (see haulOut below)
// turned up two and a half times as many beaches, and fixing what THAT turned up (liesFlat: a seal
// lies on a flat rock, not on a cliff face) put the colonies on the flat shelf at the waterline -
// which is exactly the kind of ground a car can get onto. faunanan.mjs drove through one within the
// hour and said so, which is the whole point of a declaration that is itself checked: it did not fail
// quietly, and the animal did not quietly become unhittable.
//
// So the declaration goes rather than the seals being moved back off the beach. A seal you can run
// over is what Robert asked for ("ALSO YOU SHOULD BE ABLE TO RUN OVER NPC'S AND WILDLIFE AND SEE THEM
// FALL OVER/RAG DOLL") and it is what the code already does: every colony member is drawn through
// knocked(), and tools/coastfauna.mjs proves a car rolls one, in two chunks, by driving at it.
//
// THE PELICAN'S DECLARATION STAYS, and both of its halves are the honest ones: a pelican gliding a
// metre off the water is over water, where there is no car, and a pelican hunched on a post is not
// knocked over by a car - it LEAVES, so it is given the startle the birds in the trees have
// (happenings.js) rather than a topple. A seal swimming is a nose in the sea.

const mod=(v,m)=>(v%m+m)%m

// --- the colours ------------------------------------------------------------------------------------
// Chosen clear of every colour the water checks key on, because each of them reads boxes out of one
// frame of one chunk and a shared hex would file a pelican as part of a dolphin's pod: dolphins.mjs
// holds 0x44566a, 0x5a6d80, 0x3a4a5c and 0xe8f6ff, sailboat.mjs 0x2e3b4a, 0xe8eef4, 0xd8d2c4 and
// 0xf6f8fb, ducks.mjs 0x6b5540, 0x1f4a32, 0xf2efe6, 0xdfeef2 and 0xcfe4ea, birds.mjs 0x3b3a42 and
// 0x4a4852, horses.mjs four coats. None of the nine below appears anywhere else in city/ or tools/.
const BODY=0x8a8f96, WING=0x5d6670, HEAD=0xe6dfcd, BILL=0xd8a24b, POUCH=0xc9b07a
const HIDE=0x4b4f52, BACK=0x383c40, MUZZLE=0x2f3337, WAKE=0xdce9ee

// --- where they live ----------------------------------------------------------------------------------
const COAST=['Bluewater Bay','Breakwater','Port Luma','Pelican Bluffs','Cypress Cliffs','Moss Landing',
 'Open ocean']
const coastal=z=>COAST.includes(z)
// Half the chunks offer birds and a quarter offer seals, and THE QUARTER IS IN THE OTHER HALF ON PURPOSE:
// mod(n,4)===1 is only ever an odd n, and mod(n,2)===0 only ever an even one, so the two sets cannot
// overlap and the else-if ladder below never shadows the seal. That is worth stating rather than leaving
// to be rediscovered - the first version had the pelican on mod(n,3)===0, which overlaps, and a third of
// every seal chunk in the world was quietly being drawn as a pelican instead.
//
// These are OFFERS and not placements. What each one really costs is the water: of the 1,105 coast chunks
// in a seed-413 sweep, 263 ended up with a line of birds and 222 with seals, because a chunk of Cypress
// Cliffs is as likely to be cliff as it is to be sea. A coast where every chunk has one of everything is
// an aquarium; about two in five, each with one thing and not both, is a coast.
//
// Military ground is out for the reason the herds leave it out: it is fenced, and nothing wild wanders in.
const pelican=(b,n)=>coastal(b.zone)&&!b.mil&&mod(n,2)===0
const seal=(b,n)=>coastal(b.zone)&&!b.mil&&mod(n,4)===1

// --- asking the world about a point ---------------------------------------------------------------------
// SURFACE() COSTS 3.3 MICROSECONDS, measured on this Mac over 200,000 calls - not nothing, when this
// painter runs for every streamed chunk every frame and a frame at 60 fps is 16.7 ms. The ducks spend 5
// calls a chunk and the dolphins 6, so the budget here is the same order: the first draft of the seals
// probed a 24-point lattice with eight offsets each, which is 216 calls and 0.7 ms of frame for ONE
// chunk. Everything below is written to a call count: the worst case is 21 calls for a pelican chunk and
// 60 for a seal chunk, and the MEASURED average over a seed-413 coast sweep is 18.0 for a seal chunk -
// about 60 microseconds, which is the price of asking where the sea is. (It was 14.0 and a worst case of
// 24 while the haul-out probe only looked one way, and that cheaper probe found less than half the
// beaches - see the note on haulOut below, which has the numbers.)
const wet=(g,a,v)=>!!g.world&&g.world.surface(a,v)==='water'
// Dry land a seal can be on at all: not the sea, and not made ground. A seal does not haul out onto the
// coast road, however close to the sea that road runs.
const MADE=['road','bridge','gravel']
const dry=(g,a,v)=>{
 if(!g.world)return false
 const here=g.world.surface(a,v)
 return here!=='water'&&!MADE.includes(here)
}
// At the water's edge: dry, with sea four metres away in ANY of the four directions.
//
// IT USED TO TRY ONE DIRECTION PER CANDIDATE, cycling with the candidate index, and the comment here
// said that cost two calls instead of nine "and finds the same waterline". IT DOES NOT, and the claim
// was never measured: over the 249 seal chunks of a seed-413 coast sweep, one cycling direction found a
// haul-out anchor in 47 of them - 19% - and asking all four finds one in 115, which is 46%. The seals
// were not scarce because the coast has few beaches; they were scarce because a waterline runs the way
// it runs and a probe that only ever looks north on a north-facing shore sees it, while on the next
// headland it looks inland. tools/coastfauna.mjs was asking for more than 200 hauled-out seals in its
// sweep and getting 162, which is the same fact said from the other end.
//
// THE COST IS MEASURED TOO, because the budget note above is the reason the one-direction version
// existed: all four directions is an average of 18.0 surface() calls for a seal chunk against 14.0, and
// a worst case of 60 rather than 24. At 3.3 microseconds a call that is 59 microseconds of a 16.7 ms
// frame, for two and a half times the seals - and the anchor is searched for once per chunk, not once
// per frame. The thing the original draft was right to refuse was the 24-point lattice at 216 calls.
// Four directions off twelve points is not that.
const EDGE=[[4,0],[-4,0],[0,4],[0,-4]]
const haulOut=(g,a,v)=>{
 if(!dry(g,a,v))return false
 for(const [du,dv] of EDGE)if(wet(g,a+du,v+dv))return true
 return false
}

// WHERE THE COLONY LIES, out from the anchor. At module scope rather than inside the painter because
// the flatness test below has to ask the ground about THESE EXACT POINTS - "is this rock flat enough to
// lie on" is a question about where the seals will actually be, not about a radius invented to ask it.
const COLONY=[[0,0],[1.15,.55],[-1.05,.75],[.7,-1.3],[-1.25,-.65]]

// AND A SEAL LIES ON IT, SO IT HAS TO BE FLAT. This is the second half of the haul-out test and it was
// missing, which only showed once the first half started working: widening the water probe above from
// one direction to four found two and a half times as many beaches, and some of what it found was
// CLIFF - dry rock with the sea four metres away horizontally and many metres down. tools/hangs.mjs
// said so immediately and by name, seal 0.91 m with 10.1 m of ground fall under the claim, from a
// 0.12 x 0.34 m fore flipper drawn 0.4 m off a body on a near-vertical face. A seal does not haul out
// onto a cliff; it hauls out onto a flat rock, and the surface type never said which it was standing on.
//
// MEASURED, and the test is nearly free because the coast is mostly right already: of the 115 anchors
// the four-direction probe finds over a seed-413 sweep, the ground falls a median of 0.06 m across the
// colony and 0.16 m at the third quartile - but the worst is 7.16 m. Requiring 0.25 m keeps 99 of the
// 115 and throws away exactly the sixteen that are on a cliff face. 0.25 m across a seal's own body is
// an 18% slope, which is a rock you can lie on.
//
// It is the same sentence as the duck pond's and the pigs' wallow in city/fauna-livestock.js, arrived at
// from a third direction: ANYTHING THAT LIES FLAT HAS TO BE PUT ON GROUND THAT IS FLAT. Asking the world
// what a point is made of does not answer it.
const LIE=.25
const BODY_WAY=[[0,0],[.6,0],[-.6,0],[0,.6],[0,-.6]]
const liesFlat=(G,seed,a,v)=>{
 let lo=1e9,hi=-1e9
 for(const [du,dv] of COLONY){const q=G(seed,a+du,v+dv); if(q<lo)lo=q; if(q>hi)hi=q}
 // and a seal's own length round the anchor, because a flipper is drawn 0.4 m off its body and a step
 // in the rock between the two is the thing that hangs it in the air
 for(const [du,dv] of BODY_WAY){const q=G(seed,a+du,v+dv); if(q<lo)lo=q; if(q>hi)hi=q}
 return hi-lo<=LIE
}
// How startled a perched bird is by whoever is driving at it, 0 to 1. The same shape as the birds off the
// trees in happenings.js, and for the same reason: a drawn feature has nowhere to remember that it was
// startled, so the alarm is read straight off the distance. A harness that drives the chain with no player
// in the game gets 0 and a bird that sits there, which is right - there is nobody to flee.
function startle(g,a,v){
 const me=g.p||(g.players&&g.players[0])
 if(!me||typeof me.x!=='number')return 0
 const d=Math.hypot(me.x-a,me.y-v)
 return d>26?0:Math.min(1,(26-d)/18)
}

// CLAIMS: pelican seal
// WHICH OF THESE A CAR CANNOT REACH, AND WHY - read by tools/faunanan.mjs, which then
// CHECKS each line: if a car can reach a declared animal after all, the declaration fails.
// So this is an opt-out, not a suppression list. A dead knocked() call hid in the crows for
// weeks precisely because nothing ever tested the claim that an animal was out of reach.
// UNREACHABLE: pelican - perched, and a perched bird leaves rather than being knocked over - this file set that rule
//
// A PAINTER RETURNS THE NAME OF WHAT IT DREW, not true - and here it returns the name only if boxes really
// went down, because on this coast the predicate is the easy half. A pelican chunk whose glide line happens
// to cross no water at all draws nothing, and claiming it anyway would stop the rest of the chain being
// asked about a chunk that is still empty. tools/faunasplit.mjs counts per claim off this name, so a claim
// that is wired up and draws nothing fails there.
export function coastFauna({s,g,b,n,G,t,x,y,plain,knocked}){
 if(pelican(b,n))return pelicans({s,g,b,n,G,t,x,y})?'pelican':false
 if(seal(b,n))return seals({s,g,b,n,G,t,plain,knocked})?'seal':false
 return false
}

// --- THE PELICAN ----------------------------------------------------------------------------------------
//
// A line of four gliding north or south a metre off the water, and - where the chunk has a post with sea
// beside it - one more hunched on top of it.
//
// THE LINE RUNS ALONG y RATHER THAN ACROSS IT, and that is measured rather than chosen: Bluewater Bay's
// water is an 11 m channel at a fixed offset across the chunk (world.js BAY), so a line crossing the chunk
// east to west is over water for 11 of its 48 m and over the promenade for the rest. Running with the
// channel keeps the whole line on the sea.
//
// WHAT MAKES IT A LINE AND NOT A ROW OF BOXES is that each bird reads the swell at its OWN point along the
// run, so the line ripples - the leader is already lifting while the fourth is still in the trough. That is
// the dolphins' trick (happenings.js) applied along a formation instead of along one body, and without it
// four birds at one height is a fence panel sliding over the sea.
function pelicans({s,g,b,n,G,t,x,y}){
 let drew=0
 const hy=mod(n,2)?1:-1                                  // north or south, by the chunk
 // WHICH LINE ACROSS THE CHUNK, found rather than guessed. Picking the lane straight off the hash put one
 // single line of birds into the whole of Pelican Bluffs - 18 chunks, 9% of them water, and a hashed lane
 // missed the channel in all but one of them. So the chunk is SWEPT: seven lanes 5.4 m apart, which is
 // finer than the 11 m channel in Bluewater Bay and so cannot step over it, each probed once, and the
 // first with sea under it wins. The start of the sweep rotates with the chunk hash so that the line is
 // not always on the same side of every chunk in the world, and the two probe rows alternate so a lane is
 // not judged on one y alone. A chunk with sea on none of the seven has no line worth drawing - the birds
 // on the posts below are drawn anyway, which is why this does not return.
 let lane=-1
 for(let k=0;k<7&&lane<0;k++){
  const c=b.x+4+mod(mod(n,7)+k,7)*5.4
  if(wet(g,c,b.y+12+mod(k,2)*22))lane=c
 }
 const run=mod(t*10+mod(n*7,97),100)                     // 100 phase x .6 m = 6 m/s, a pelican's cruise
 // The wing beat. A pelican glides far more than it flaps, so the beat is OFF about two thirds of the time;
 // when it is on it passes down the line, leader first, which is the one thing everybody has seen a line of
 // pelicans do.
 const beating=mod(t*.21+mod(n,7)*.14,1)<.34
 for(let i=0;lane>=0&&i<4;i++){
  const phase=run-i*6                                    // 3.6 m apart, so the line is about 11 m long
  if(phase<0||phase>100)continue
  const a=lane+(i%2?.9:0)                                // staggered: an echelon, not a queue
  const v=b.y-12+(hy>0?phase:100-phase)*.6               // b.y-12 to b.y+48: its own chunk and a little before
  if(!wet(g,a,v))continue                                // THE SEA, OR NOTHING
  const h=G(g.seed,a,v)
  const z=h+.98+Math.sin(phase*.095+i*.7)*.33            // the swell, read at this bird's own point
  const dh=beating?Math.sin(t*3.6-i*.62)*.33:.06         // a beat, or stiff wings held barely above level
  s.box(a,v,z,.42,1.25,.36,BODY)                         // the body
  s.box(a,v-hy*.80,z-.05,.24,.40,.09,BODY)               // the tail, trailing
  s.box(a,v+hy*.58,z+.13,.30,.34,.30,HEAD)               // the head, pulled back onto the shoulders
  s.box(a,v+hy*.98,z+.04,.13,.58,.12,BILL)               // and the bill out in front of it
  s.box(a,v+hy*.84,z-.10,.18,.38,.17,POUCH)              // the pouch slung under it, which IS the bird
  s.box(a-.62,v,z+dh,.86,.40,.08,WING)                   // 2.1 m of wing, one up while the other is down
  s.box(a+.62,v,z-dh,.86,.40,.08,WING)
  drew++
 }
 // ON A POST, and the post has to have sea beside it: a quay is full of bollards and a pelican on the one
 // at the back of the car park is a pigeon.
 //
 // WHICH POSTS THERE ACTUALLY ARE was the part that had to be measured, and the first version of this got
 // it wrong in a way nothing would have shown: it matched /post|mooring|bollard|piling/, and across an
 // 11,000-chunk sweep of seed 413 that came to SIX birds in the whole world. `post` exists only in
 // Breakwater (breakwater.js bollards, .75 and .95 m), `mooring` only on the Grand canal, which is not a
 // coast zone, and the thing standing at the water in Bluewater Bay and Open ocean is a `dock` - whose
 // model (models-spans.js) carries two mooring posts off the end of its deck with an iron cap on top at
 // 1.16 m. That cap is the one flat dry metre-high thing on a jetty, and it is where the bird goes. My own
 // check caught this: the perch was asserted to draw somewhere and did not.
 let perched=0,looked=0
 for(const o of b.items||[]){
  if(perched>=2||looked>=6)break                         // a call budget, not a quota: see the note above
  const bollard=/post|mooring|bollard|piling/i.test(o.type||''), jetty=o.type==='dock'
  if(!(bollard||jetty)||o.gone)continue
  if(mod(n+Math.round(o.x+o.y),2))continue               // not every post, or it is a wire of them
  looked++
  // the foot of the bird: the top of a bollard, or the capped mooring post at the far end of a jetty
  let px=o.x, py=o.y, ph=o.h||.8
  if(jetty){
   const ax=(o.w||2.6)>=(o.l||6.4), run=ax?(o.w||2.6):(o.l||6.4), wide=ax?(o.l||6.4):(o.w||2.6)
   const along=run/2-.1, across=(mod(n,2)?1:-1)*(wide/2+.12)
   px=o.x+(ax?along:across); py=o.y+(ax?across:along); ph=1.16
  }
  let sea=false
  for(const [du,dv] of [[5,0],[-5,0],[0,5],[0,-5]])if(wet(g,px+du,py+dv)){sea=true;break}
  if(!sea)continue
  perched++
  const fz=G(g.seed,px,py)+ph                            // the top of the post is where its feet are
  const up=startle(g,px,py)                              // nought unless somebody is driving at it
  const open=up>.08
  const base=fz+up*1.45+Math.sin(t*.7+px*.1)*.04         // shifting its weight, which is all it ever does
  s.box(px,py,base+.36,.40,.56,.60,BODY)                 // hunched: a body and no neck at all
  s.box(px,py+.06,base+.76,.30,.30,.34,HEAD)             // the head sunk onto it
  s.box(px,py+.16,base+.50,.12,.14,.50,BILL)             // the bill hanging straight down the breast
  s.box(px,py+.12,base+.46,.17,.17,.34,POUCH)
  if(open){
   // leaving, not toppling: the wings come out to the full span and beat, and it is already rising
   const beat=Math.sin(t*9.4)*.3*up
   s.box(px-.62,py,base+.44+beat,.86,.40,.08,WING)
   s.box(px+.62,py,base+.44-beat,.86,.40,.08,WING)
  }else for(const d of [-1,1])s.box(px+d*.21,py,base+.34,.10,.46,.40,WING)  // folded down the flanks
  drew++
 }
 return drew
}

// --- THE HARBOUR SEAL -------------------------------------------------------------------------------------
//
// Hauled out on the rocks, and swimming.
//
// THE BANANA IS THE WHOLE ANIMAL. Flat on the rock a harbour seal is a grey lump with nothing to read - so
// the pose is the one it actually adopts out of the water, head up at one end and hind flippers up at the
// other with the middle still down, a shape nothing else on this coast makes. The head goes down again
// between times: a seal that holds its head up permanently is a statue of a seal.
//
// THEY LIE TOUCHING. Up to five of them within a few metres, which is how a haul-out looks from the road -
// one lump is a rock, five lumps in a heap is animals.
function seals({s,g,b,n,G,t,plain,knocked}){
 let drew=0
 // HAULED OUT. ONE anchor is searched for and the rest of the colony is laid out around it, which is both
 // the cheap way and the right-looking way. The search is a coarse lattice rather than a line across the
 // chunk, because a waterline wanders and a straight line laid over one either misses it or sits in the sea
 // for half its length; twelve candidate points is the budget. A candidate has to pass BOTH halves of what
 // a haul-out is - at the water's edge (haulOut) and flat enough to lie on (liesFlat) - and the second one
 // is only asked of a candidate that has passed the first, which is why it can afford to ask the ground
 // nine times. Then the colony: seals HAUL OUT TOGETHER, within a couple of metres of each other - one grey
 // lump on a rock is a rock, and five in a heap is animals - so the others go at fixed offsets round the
 // anchor (COLONY, at the top of this file) and are only asked whether they are on dry land, one call each.
 let ax=0,av=0,anchor=false
 for(let k=0;k<12&&!anchor;k++){
  const a=b.x+5+mod(n*7+k*17,38), v=b.y+5+mod(n*11+k*29,38)
  if(haulOut(g,a,v)&&liesFlat(G,g.seed,a,v)){ax=a;av=v;anchor=true}
 }
 for(let i=0;anchor&&i<3+mod(n,3);i++){
  const a=ax+COLONY[i][0], v=av+COLONY[i][1]
  if(i&&!dry(g,a,v))continue                             // the anchor is known dry; the rest are asked
  const h=G(g.seed,a,v)
  const put=knocked(s,g,b.id+'/seal'+i,a,v,h)||plain
  const down=put!==plain
  // The head comes up every seven seconds or so, each animal on its own beat - and stays down if it has
  // been rolled down the slipway, the way a knocked cow's head stops grazing.
  const beat=mod(t*.3+i*1.9,7)
  const lift=down?0:beat<1.3?Math.sin(beat/1.3*Math.PI)*.42:0
  const tail=down?0:.09+.05*Math.sin(t*.5+i*1.3)
  const breath=down?0:Math.sin(t*1.3+i)*.012
  // which way it is pointing. A haul-out is not a parade: half of them lie head to tail with the rest, and
  // a row of five all facing the same way is the thing that would have read as a mechanism.
  const f=mod(i+n,2)?1:-1
  put(a,v,h+.25+breath,.60,1.30,.44,HIDE)                // the slug
  put(a,v-f*.08,h+.44,.48,.96,.14,BACK)                  // a darker wet stripe along the top of it
  put(a,v+f*.58,h+.30+lift*.6,.40,.40,.34,HIDE)          // the shoulders, rising with the head
  put(a,v+f*.80,h+.34+lift,.32,.36,.30,BACK)             // the head
  put(a,v+f*.96,h+.29+lift,.20,.20,.16,MUZZLE)           // and the muzzle on the end of it
  put(a,v-f*.78,h+.20+tail,.44,.34,.13,BACK)             // hind flippers up: the other end of the banana
  for(const d of [-1,1])put(a+d*.30,v+f*.28,h+.11,.12,.34,.10,BACK)   // fore flippers, tight to the body
  drew++
 }
 // IN THE WATER: a nose and a wake, and then nothing. Two of them, each on its own dive cycle - under for
 // most of it and up for a third - so the sea is not a line of heads but something that surfaces where you
 // were not looking.
 for(let i=0;i<2;i++){
  const sd=n+i*31
  const swim=mod(t*1.7+mod(sd*13,83),96)
  const a=b.x+6+mod(sd*17,34)+Math.sin(swim*.09+i)*2.2
  const v=b.y+5+swim*.38
  if(!wet(g,a,v))continue
  const cyc=mod(t*.27+i*.47+mod(sd,11)*.08,1)
  const h=G(g.seed,a,v)
  if(cyc>.64){
   // gone under: the ring of water it left, and nothing else. Without this it blinks out of existence.
   if(cyc<.70)for(let k=0;k<3;k++)s.box(a+(k-1)*.42,v+(k-1)*.3,h+.02,.46,.46,.03,WAKE)
   continue
  }
  const bob=Math.sin(t*1.8+i*2.1)*.03
  s.box(a,v,h+.13+bob,.30,.40,.24,BACK)                  // the head, barely out of the water
  s.box(a,v+.22,h+.09+bob,.18,.18,.14,MUZZLE)            // the nose, which is the whole of it at 40 m/s
  // and the wake: three marks astern, widening and flattening as they go back, which is the ducks' rule
  for(let k=1;k<=3;k++)s.box(a,v-.34-k*.62,h+.02,.26+k*.24,.52,.03,WAKE)
  drew++
 }
 return drew
}
