// Snow country's own two: a wolf pack and a moose (see city/fauna.js for the shape of a fauna file,
// and city/fauna-herds.js for the worked example these follow).
//
// The snow already had the reindeer, and for a while that was the whole of it: one plodding file of
// pale animals, so every snow chunk with anything alive in it looked like every other one. These two
// are here because they read COMPLETELY differently from the reindeer and from each other, which is
// the only reason to add an animal to a place that already has one:
//
//   * the WOLVES are five low grey bodies in a loose file, close to the ground, moving faster than
//     anything else out here. The reindeer are tall and pale and plod; a wolf is long, low, grey and
//     travelling. At forty metres a second you read the LINE and the height off the ground, not the
//     animal - so the boxes go on a level back, a straight tail and short legs, and never on a face.
//   * the MOOSE is ONE animal and it is enormous. It does not walk anywhere. What you read is the
//     height - the hump at the withers is over two metres up, the head above that - and the two
//     palmate antlers, which are broad flat slabs and are most of the silhouette. A moose is the one
//     animal in this world that is taller than the car that hits it.
//
// And a wolf pack a chunk or two from a herd of reindeer tells a story at a glance, which is worth
// more than either animal on its own.
import {SNOWS} from './world.js'

const mod=(v,n)=>(v%n+n)%n

// WHERE THEY GO, and - the part worth copying - why the near misses are left out.
//
// Both start from the same clean snow chunk the reindeer use: rural, and clear of everything a placer
// has to stay off (a valley floor has the river in it, `over` is a chunk with something built over
// it, and the rest are the road, the rail, the water and the trails).
const clear=b=>b.rural&&SNOWS.includes(b.zone)&&!b.valley&&!b.mil&&!b.hw&&!b.hw2&&!b.bw&&!b.over&&!b.lake&&!b.trail
// DO NOT COLLIDE WITH THE REINDEER. They are `n%4===1` (fauna-herds.js) and the chain asks one file
// before the other, so a predicate that overlaps theirs does not add an animal - it silently REPLACES
// one, in whichever direction the chain happens to be ordered that week, with nothing to say so. So
// both of these are stated against the same modulus and are disjoint from 1 by inspection: the
// wolves take the chunks where n%4 is 3, the moose half of those where it is 2, and the ones where
// it is 0 are left empty on purpose so that snow country is not wall-to-wall animals. So a wolf pack
// is one snow chunk in four and a moose one in eight - a moose you meet every other chunk is not a
// moose, it is livestock.
//
// Frozen river: the reindeer leave it out because that zone is the ice fishing huts and the holes cut
// beside them, and a file of animals crossing the middle of that is clutter. That holds
// for the wolf pack, which is five animals crossing - so wolves are off the frozen river too. It does
// NOT hold for the moose: a moose is one animal standing still on the bank, and the bank of a frozen
// river in willow country is the single most moose-shaped place in this world. So the moose keeps it.
const wolves=(b,n)=>clear(b)&&b.zone!=='Frozen river'&&n%4===3
const moose=(b,n)=>clear(b)&&n%8===6
// The lope. Faster than the reindeer's plod (.74 against .47) and on a short cycle, because a pack
// that patrols is a pack you meet rather than one you have to wait for. `n%23` is where in the cycle
// THIS chunk's pack is, so two neighbouring chunks are not two packs in step.
// A PACK THAT NEVER LEAVES THE CHUNK, and the reason that had to change.
//
// This was `mod(g.t*.74+n%23,23)` with each wolf gated `if(phase<0||phase>15)continue`, so when the
// file had run off the top of its line the claim drew NOTHING - measured, 25% of the time, with the
// last wolf out and the first not yet back. Three things go wrong with that and city/fauna-herds.js
// sets them out in full at its own `leg`; the short version is that a wolf outside its window is
// never passed to knocked(), so its key is never recorded, a car through the pack flattens only the
// wolves on stage, and the rest lope back on standing up out of a flattened file. A knock-down lasts
// 4.1 s (city/reactions.js) and a wolf hit in the last second of its window vanishes mid-topple. And
// a claim that returns nothing hands its chunk to the next painter in city/fauna.js's chain, so the
// chunk changes species: 55 chunks of seed 413 do that, and a phase gate is what does it.
//
// So the pack runs its line, TURNS, and runs back: 15 units out, 2 standing, at .74 - a 46 s round
// with five wolves on the snow for every second of it, against 31 s with the pack in sight for 24.
// A pack that works a line and turns at the end of it is what a pack patrolling a valley does, and
// `f` below turns each animal round rather than letting it run backwards - every offset along the
// body reads it, so the count and the order of the boxes are the same in both directions.
//
// `go` is 0 while a wolf stands at the end of a leg, and the BOUND reads it: the lope lifts the whole
// body, and a lift frozen at a standstill is a wolf hanging 11 cm off the snow (tools/hangs.mjs).
// ONE LEG FOR THE WHOLE PACK, AND THE STAGGER IS TAKEN OFF THE POSITION, NOT THE CLOCK. Per-wolf
// clocks pile the pack up at the end of a leg - every wolf that has reached the end sits there until
// its turn to come back, so a file of five with a two-unit stand is three animals in one place.
// tools/wildlife.mjs catches exactly that on the reindeer next door, by name. Off the position the
// spacing is constant in every frame, stand included, and the file stands still in formation. When
// it turns, the wolf at the back becomes the one in front, which is what a file that turns does.
const lope=(g,n)=>{
 const W=15, D=2, M=2*(W+D), u=mod(g.t*.74+n%M,M)
 if(u<W)return {p:u,f:1,go:1}
 if(u<W+D)return {p:W,f:1,go:0}
 if(u<2*W+D)return {p:2*W+D-u,f:-1,go:1}
 return {p:0,f:-1,go:0}
}
// The browse. Twenty-nine seconds, which is slow enough that the head coming up is something you
// watch happen rather than a flicker.
const browse=(g,n)=>mod(g.t*.21+n%29,29)

// A MOOSE DOES NOT STAND IN A LOG CABIN.
//
// Found by driving to one, not by any check: Snow village is the only snow zone with BUILDINGS in it,
// and a fixed offset off the chunk's corner put the animal inside one. No existing herd does this -
// the cattle are in the polder and the sheep in a meadow, and neither zone has anything to stand in -
// so it had never had to be solved.
//
// The fix is not "keep the moose out of Snow village", which would be a rule about one zone. It is to
// CHOOSE the spot: a dozen candidates spread over the chunk, scored by how far they are from the
// nearest thing the chunk has placed, and the roomiest one wins. That works in a village, in a pine
// forest and on a mountain without knowing which it is in.
//
// Deterministic end to end - the candidates come off n and the score off b.items, so the moose is in
// the same place every time the chunk streams back in, which is the whole rule of this file.
function clearing(b,n,x,y){
 let best=null,room=-1
 for(let k=0;k<12;k++){
  const q=mod(n+k*7,12)
  const a=x+(q%2?1:-1)*(9.5+(q>>1)%3*3.1), v=y+7+((q+k)%5)*8.2
  // how far this spot is from the nearest item, measured to the item's own footprint rather than to
  // its anchor: a cabin is eight metres across and a snow pole is twenty centimetres
  let near=1e9
  for(const o of b.items||[]){
   const dx=Math.abs(o.x-a)-(o.w||0)/2, dy=Math.abs(o.y-v)-(o.l||0)/2
   near=Math.min(near,Math.max(dx,dy))
  }
  if(near>room){room=near;best=[a,v]}
  if(room>6)break                       // roomy enough; no sense scoring the rest
 }
 return best
}

// CLAIMS: wolves moose
//
// Returns the NAME of what it drew, never true - tools/faunasplit.mjs counts per claim, and a boolean
// cannot tell it which of the two was the one that drew.
export function snowFauna({s,g,b,n,G,t,x,y,plain,knocked}){
 if(wolves(b,n)){
  // FIVE, NOSE TO TAIL, CUTTING ACROSS. Not down the middle the way the reindeer go: a pack travels
  // on its own line, and the diagonal is what stops this reading as another file of deer.
  //
  // Loose, not a train. Each wolf is nudged to one side of the line by a cheap hash off its own
  // index, so the file bends; five animals in a dead straight row is a fence, not a pack.
  //
  // WHICH SIDE OF THE CHUNK IT RUNS DOWN: the emptier half, not a coin off n. A line of five animals
  // crossing forty metres cannot pick its way round a building the way the standing moose can, but it
  // can at least run down the side with fewer of them - in a village that is the difference between a
  // pack crossing open snow and a pack crossing a row of cabins.
  let left=0,right=0
  for(const o of b.items||[]){if(o.x<x)left++;else right++}
  const side=left>right?1:left<right?-1:(n%2)?1:-1
  const {p,f,go}=lope(g,n)
  for(let i=0;i<5;i++){
   const phase=p-i*.62
   // the diagonal: 2.7 m along the chunk per unit of phase, drifting sideways as it goes
   const drift=((i*7)%3-1)*.85
   const a=x+side*(4.2+phase*.74)+drift, v=y-13+phase*2.7
   const put=knocked(s,g,b.id+'/wolf'+i,a,v,G(g.seed,a,v))||plain
   const down=put!==plain
   // The lope is a bound: the back rises and falls once per stride and the legs reach fore and aft,
   // so the whole body lifts rather than the legs alone swinging under a level plank.
   const bound=down?0:Math.sin(phase*8.4+i*1.3)*go
   const h=G(g.seed,a,v)+(down?0:Math.max(0,bound)*.11)
   const reach=down?0:bound*.17
   put(a,v,h+.52,.4,1.08,.38,0x6e7279)                      // the body: LONG and LOW, which is the wolf
   put(a,v-f*.42,h+.56,.36,.42,.34,0x5a5e65)                // the haunch, a shade darker
   put(a,v+f*.46,h+.6,.38,.4,.36,0x787d85)                  // the chest and shoulders, a shade paler
   put(a,v+f*.72,h+.62,.28,.34,.28,0x7d828a)                // the neck, carried LEVEL with the back -
   put(a,v+f*.98,h+.63,.26,.34,.26,0x868b93)                // the head, out in front of it, not above
   put(a,v+f*1.18,h+.58,.17,.18,.15,0xa5aab1)               // the pale muzzle
   put(a,v-f*.72,h+.5,.14,.44,.14,0x62666d)                 // the tail, straight out behind
   for(const d of [-1,1]){
    put(a+d*.12,v+f*1.02,h+.78,.09,.07,.13,0x4d5158)        // two small ears, set back
    put(a+d*.16,v+f*(.38+reach),h+.22,.12,.14,.44,0x4f535a) // forelegs, reaching
    put(a+d*.17,v-f*(.36+reach),h+.22,.12,.14,.44,0x4a4e54) // hind legs, pushing
   }
  }
 }else if(moose(b,n)){
  // ONE MOOSE, STANDING. It is the only thing in snow country that does not go anywhere: the reindeer
  // plod, the wolves lope, and the moose is a dark wall you come round a bend and find. That is also
  // why it has no phase gate - a moose out of frame is a chunk with nothing in it, and a bull moose
  // is not a thing you should have to wait twenty seconds for.
  const [a,v]=clearing(b,n,x,y)
  const h=G(g.seed,a,v)
  const put=knocked(s,g,b.id+'/moose',a,v,h)||plain
  const down=put!==plain
  // It browses: the head goes down into the willow and comes back up on a half-minute, and the whole
  // animal shifts its weight while it is up there. Eased with a cosine so the lift is a movement and
  // not a jump cut.
  const ph=browse(g,n)
  const lift=down?0:ph<14?1:ph<17?.5+.5*Math.cos((ph-14)/3*Math.PI):ph<26?0:.5-.5*Math.cos((ph-26)/3*Math.PI)
  const sway=down?0:Math.sin(t*.44)*.055, shift=down?0:Math.sin(t*.31)*.035
  // THE BODY. Shoulder height 2.1 m, which is a foot over the roof of the car that hits it.
  put(a+shift,v,h+1.76,.78,1.92,.84,0x332a22)                 // the barrel, dark brown and enormous
  put(a+shift,v+.52,h+2.12,.72,.76,.52,0x3d3228)              // THE HUMP at the withers: a moose is
  put(a+shift,v+.3,h+2.3,.5,.46,.2,0x2c251e)                  // highest at the shoulder, not the hip
  // The neck, short and thick, and the long heavy head on the end of it. The head travels 1.1 m
  // between browsing and standing - which is the point of the cycle, and the reason it is eased - and
  // it reaches FORWARD as it goes down, because an animal feeding puts its nose out as well as under.
  const nz=h+1.45+lift*.62, hz=h+1.3+lift*1.1, hy=v+1.3+(1-lift)*.22
  put(a+shift,v+.96,nz,.52,.5,.62,0x3a2f26)
  put(a+shift+sway*.3,hy,hz,.44,.78,.44,0x413529)             // the head: long, down the nose
  put(a+shift+sway*.4,hy+.34,hz-.1,.3,.34,.3,0x2b231c)        // the dark muzzle on the end of it
  put(a+shift+sway*.3,hy-.18,hz-.44,.22,.24,.34,0x3a2f26)     // THE BELL, hanging off the throat
  // THE ANTLERS, which are the whole animal at the distance you pass one. Palmate: not a branched
  // sweep like the reindeer's but a broad FLAT SLAB out each side, with the tines along its front
  // edge. The slab is the readable thing - it is the one shape nothing else in this world has.
  // Sat on the head, so they go down into the willow with it and come back up with it - a rack that
  // stays where it was while the head drops is two slabs hanging in the air.
  // BROWN, NOT BONE. The first version had the rack in the pale ivory an antler is in a museum, and
  // in the game you could not see it: this animal stands in SNOW, and a near-white slab against white
  // ground is nothing at all, which left a dark body on pale legs and no moose. Found by driving to
  // one and looking - every measurement of the rack passed, because a box's width does not know what
  // is behind it. Brown reads against the snow it stands on AND against the near-black body.
  const az=hz+.32
  for(const d of [-1,1]){
   put(a+shift+d*.3,hy-.24,az-.14,.2,.2,.3,0x6f5c3a)          // the beam, up and out of the skull
   put(a+shift+d*.78,hy-.3,az+.1,1.06,.72,.13,0x8a7348)       // THE PALM: wide, deep, and thin
   put(a+shift+d*1.22,hy-.24,az+.14,.3,.56,.1,0x7a6540)       // and its outer edge, swept forward
   for(let k=0;k<3;k++)
    put(a+shift+d*(.5+k*.3),hy,az+.2,.12,.12,.24,0x9c8553)    // three tines along the front edge
  }
  // FOUR LONG PALE LEGS. The body is dark and the legs are not, which is the other thing that tells a
  // moose from a dark horse at any distance - and they are long, because the belly clears a car bonnet.
  for(const d of [-1,1])for(const k of [-1,1])
   put(a+shift+d*.26,v+k*.66,h+.66,.19,.22,1.32,0x9a8f7e)
 }else return false
 return wolves(b,n)?'wolves':'moose'
}
