// Volcano country - the first living things in it (see city/fauna.js for the shape of a fauna file).
//
// Five zones - Volcano, Lava fields, Ash plains, Obsidian field and Lava river (VOLCS) - and until
// this file nothing was alive in any of them, on purpose and in three separate places: HOME in
// city/wildlife.js gives every one of them an explicitly EMPTY voice list, barren() in
// city/fauna-herds.js cuts them out of the deer herd by name, and no other painter in the game has
// ever looked at them. So this is the emptiest country in the world and the question is not how much
// to put in it but how little.
//
// TWO ANIMALS, AND TWO IS THE DESIGN. Volcano land is meant to feel hostile, and the way you say
// "nothing lives here" is not an empty sky - an empty sky says "unfinished". It is ONE thing that
// eats the dead, circling, and ONE thing small enough to live off the heat. Twenty animals would
// turn the most hostile place in the world into a safari park. They read completely differently and
// that is the point of having exactly these two:
//
//   THE VULTURE is a silhouette and nothing else. It is thirty-odd metres up, it never flaps, it
//   just teeters on a thermal, and three of them turning slowly over one spot is a sentence about
//   the place - something died here, and something was waiting.
//   THE LAVA LIZARD is the opposite: 46 cm of it, bright against black rock, dead still while
//   nothing is near and scuttling the moment a car is. You only ever see one because you were
//   looking at the ground anyway.
//
// WHY THE ZONES ARE STILL SILENT. A voice in HOME was considered and deliberately not added, and
// this is the reason, because the next agent will wonder: `living()` in city/wildlife.js feeds
// `flying()`, and `flying()` is what city/horizon.js line 417 builds its wheeling flocks out of. Give
// Ash plains a bird and you do not get one call every eight seconds - you get a flock of birds
// turning over the volcano, which undoes the emptiness the whole zone is built on. A turkey vulture
// also has no syrinx and does not call; it hisses. The silence is the characterisation. Leave it.
import {VOLCS} from './world.js'
import {LAVA,VERGE} from './lavabank.js'

// WHERE THE MOLTEN ROCK IS, read off the two files that decide it rather than guessed.
//   * the Lava river carries the flow across the chunk at u 15..33 (city/lavabank.js LAVA), with
//     stone banks either side and road at every edge (VERGE 6.6).
//   * a Lava fields chunk with `pond` set has a pool at the middle of it: city/ground.js paints lava
//     to 9 m and crust to 10.5, and city/world.js keeps its own rocks 12 m clear of it.
const POOL_R=12                  // the pool, with the same margin world.js gives its rocks
// Off every chunk edge, because the roads run across a chunk AND along it - taken off lavabank.js's
// own VERGE rather than written down a second time, so a change to the road width moves the animals.
const LIZ_EDGE=VERGE+2.4
// How far a lizard can get from where it was basking. Everything below is measured over the WHOLE of
// this, never over the pin: a point that is clear of the lava says nothing about an animal that is
// about to run 90 cm of its own choosing, and that is the lesson city/models-volcanic.js paid a
// session for about a box 8 m long.
const DART=.9
const LIZ_PAD=DART+.55           // the dart, plus half the animal, which is what actually stands there
const PERCH_H=.8                 // a slab low enough to bask on; anything taller is a rock, not a perch

const mod=(v,m)=>(v%m+m)%m
// Sub-values off the chunk hash. NOT Math.random(): everything here has to come back identical when
// the chunk streams out and in again, or the animal teleports every time you drive past twice.
const pick=(n,k,m)=>mod((n>>>k),m)

// A PLACE, for each of them.
// Both want the same country and neither wants a road through it: `over` is an expressway coming
// down to grade through the MIDDLE of a chunk rather than round its edge, which is the one thing
// LIZ_EDGE cannot keep clear of (city/models-volcanic.js found 110 lava tubes standing in that
// carriageway). A lizard is 10 cm tall and does not block, so it would not be a hazard - it would
// just be a lizard basking in the fast lane.
const volcanic=b=>VOLCS.includes(b.zone)&&!b.over&&!b.hw&&!b.hw2&&!b.trail&&!b.mil
// The two are mutually exclusive by chunk, the same way fauna-herds.js's six are, and for the same
// reason: a painter can only report ONE name to tools/faunasplit.mjs, so a chunk that drew both
// would be counted as neither. It also reads better than it sounds - the sky is not busy everywhere
// at once, and you come over a rise to find the birds already up over the next field of rock.
const thermal=(b,n)=>volcanic(b)&&n%7===3
const basking=(b,n)=>volcanic(b)&&!thermal(b,n)&&n%3===1

// WHAT A LIZARD IS ACTUALLY STANDING ON, or false if there is nothing it can stand on there.
//
// Asked about the whole footprint - the basking spot plus every metre of the scurry - and asked of
// the chunk's own items rather than of a type name, so it is a rule about low slabs and solid rocks
// and not a rule about one prop: the crust plates on a lava-river bank, the sulphur crusts out on
// the plains and the glass sheets in the obsidian all answer it the same way, and so will whatever
// the next agent puts down.
//   * inside something solid, or against something too tall to climb -> nowhere to bask, say no
//   * wholly on top of a low slab -> bask ON it, which is exactly what a hot rock is for
//   * hanging off the edge of one -> say no, or the dash runs off the slab and the animal floats
// Three answers, and they are three because two would conflate the two that matter: FALSE means
// there is nowhere to stand here, NULL means bare rock (sample the terrain, as every other animal
// does), and a NUMBER is the top of the slab it is sitting on.
function perch(b,px,py){
 let top=null
 for(const o of b.items||[]){
  if(o.gone)continue
  const gx=Math.abs(o.x-px)-(o.w||0)/2, gy=Math.abs(o.y-py)-(o.l||0)/2
  if(gx>LIZ_PAD||gy>LIZ_PAD)continue                       // nowhere near this one
  if(o.block||(o.h||0)>PERCH_H)return false                 // a rock, not a perch
  if(gx>-LIZ_PAD||gy>-LIZ_PAD)return false                  // only partly on it
  top=Math.max(top??-1e9,(o.g||0)+(o.h||0))
 }
 return top
}

// AND WHETHER THE ROCK IS ROCK. Pure geometry off the two files that paint the lava, so it costs a
// few subtractions rather than a surface() lookup per corner per frame - and so that the check that
// polices it (tools/volcfauna.mjs) can ask world.surface() instead and be a second opinion rather
// than an echo of this function.
function onRock(b,px,py){
 const u=px-b.x, v=py-b.y
 if(u<LIZ_EDGE||u>48-LIZ_EDGE||v<LIZ_EDGE||v>48-LIZ_EDGE)return false        // the roads at the edges
 if(b.zone==='Lava river'&&u>LAVA[0]-LIZ_PAD&&u<LAVA[1]+LIZ_PAD)return false // the flow down the middle
 if(b.pond&&Math.hypot(u-24,v-24)<POOL_R+LIZ_PAD)return false                // and the pool at the middle
 return true
}

// CLAIMS: vulture lavaLizard
// WHICH OF THESE A CAR CANNOT REACH, AND WHY - read by tools/faunanan.mjs, which then
// CHECKS each line: if a car can reach a declared animal after all, the declaration fails.
// So this is an opt-out, not a suppression list. A dead knocked() call hid in the crows for
// weeks precisely because nothing ever tested the claim that an animal was out of reach.
// UNREACHABLE: vulture - it circles in a thermal and never lands
//
// Returns the NAME of what it drew, as every painter in the chain does, so tools/faunasplit.mjs can
// count per animal instead of per chunk.
export function volcanicFauna({s,g,b,n,G,t,x,y,plain,knocked}){
 const cx=b.x+24, cy=b.y+24
 if(thermal(b,n)){
  // THREE VULTURES ON ONE THERMAL, a third of a turn apart, stacked a couple of metres above each
  // other - which is what a thermal looks like from underneath and is most of why three of them
  // reads as a thermal rather than as three birds.
  //
  // IT CANNOT BE HIT, AND THAT IS NOT AN OVERSIGHT. Every other animal in this game goes through
  // knocked(), and city/fauna.js is emphatic that an animal drawn with plain() alone is scenery you
  // pass through. A vulture is the exception the rule needs stated: knocked() asks
  // reactions.js struck(), which is a car tested against a point on the GROUND PLANE, and there is
  // no car thirty metres up. Wiring it would not make the bird hittable, it would make the bird fall
  // out of the sky because something drove under it. So the vulture is drawn with s.box, on purpose,
  // and the day somebody adds an aircraft that could hit one is the day this comment is wrong.
  const span=(b.items||[]).reduce((m,o)=>Math.max(m,o.gone?0:(o.h||0)),0)
  // Above whatever stands in this chunk, measured rather than assumed: the cone in a Volcano chunk
  // is 26 m tall and a bird on a fixed 30 m ceiling would be turning through its summit.
  const base=Math.max(28,span+9)+pick(n,9,8)
  const turn=24+pick(n,6,9)                       // seconds for a full circle - slow, and never flapping
  const rad=13+pick(n,3,7)
  for(let i=0;i<3;i++){
   const a=t*(Math.PI*2/turn)+i*(Math.PI*2/3)+pick(n,13,64)*.098
   const px=cx+Math.cos(a)*rad, py=cy+Math.sin(a)*rad
   const z=G(g.seed,px,py)+base+i*2.2
   // The one thing a vulture does that nothing else in the sky does: it never flaps, it TEETERS -
   // one wing up, the other down, rocking a few degrees either way every couple of seconds. That
   // rock is the whole of the animation and the whole of the identification.
   const roll=Math.sin(t*.55+i*2.1)*.34
   // local frame: +dy is the way it is going, +dx its right wing. Flying the circle counter-clockwise
   // makes the heading exactly the circle's own angle, so the yaw handed to s.box() is just `a`.
   const put=(dx,dy,dz,w,l,hh,col)=>
    s.box(px+dx*Math.cos(a)-dy*Math.sin(a), py+dx*Math.sin(a)+dy*Math.cos(a), z+dz, w,l,hh,col,a)
   put(0,0,0,.34,1.3,.26,0x2b2529)                // the body

   put(0,.78,.03,.2,.3,.18,0x8f4b3a)              // what tells you at a glance WHICH WAY it is going,
   put(0,-.82,-.02,.5,.48,.07,0x241f24)           // and the bare head above it; then the square tail
   for(const d of [-1,1]){
    put(d*.95,-.05,.02+roll*d,1.32,.66,.09,0x332c30)   // the long flat plank of wing
    put(d*1.62,-.22,.05+roll*d*2,.72,.46,.08,0x443c42) // and the fingered tip, swept back and lifted
   }
  }
 }else if(basking(b,n)){
  // THREE LIZARDS ON THE HOT ROCK. A lizard is a tail and a flick: at this size the tail is half of
  // what is on screen and the only thing that tells it from a pebble, so it gets its own box and it
  // is nearly as long as the animal.
  //
  // STILL, OR SCUTTLING, AND NOTHING IN BETWEEN. With no car inside 80 m (s.hitNear) it does not
  // move at all except to do press-ups, which is the one gesture every lizard on earth makes and the
  // one that is unmistakable at two metres. The moment a car is near it darts - out, stop, back,
  // stop - because a lizard that bolts once and vanishes is a lizard you never see: hitNear is true
  // from 80 m away and the painter only reaches 125 m, so it would be gone before you arrived.
  let drew=0
  for(let i=0;i<3;i++){
   // spread off the hash, inside the square the roads leave, then MEASURED - twice, because a point
   // being clear of the lava says nothing about an animal that is about to run 90 cm
   const hx=b.x+LIZ_EDGE+LIZ_PAD+pick(n,i*5+2,1000)/1000*(48-2*LIZ_EDGE-2*LIZ_PAD)
   const hy=b.y+LIZ_EDGE+LIZ_PAD+pick(n,i*5+11,1000)/1000*(48-2*LIZ_EDGE-2*LIZ_PAD)
   if(!onRock(b,hx,hy))continue
   const slab=perch(b,hx,hy)
   if(slab===false)continue
   // its bearing, and the dash along it. Out, hold, back, hold: four beats of 1.1 s, and the dash
   // itself is the fast part of the beat rather than a smooth slide, which is what makes it a scurry.
   const bear=pick(n,i*5+17,64)*.098
   const beat=mod(t*.9+i*.37,4)
   const leg=beat<1?Math.min(1,beat*3.4):beat<2?1:beat<3?Math.max(0,1-(beat-2)*3.4):0
   const run=s.hitNear?leg*DART:0
   const px=hx+Math.sin(bear)*run, py=hy+Math.cos(bear)*run
   // bare rock samples the terrain under its feet, exactly as the herds do; a slab is flat, so the
   // animal keeps the slab's own top as it runs rather than sinking into it at the far end
   const ground=slab===null?G(g.seed,px,py):slab
   const put=knocked(s,g,b.id+'/lavaLizard'+i,px,py,ground)
   const down=!!put
   // the press-up: front end up, two in every five seconds, and not while it is running or down
   const pump=(down||run>0)?0:Math.max(0,Math.sin(t*2.6+i*1.9))**6*.07
   const yaw=bear
   // THE CONTEXT'S `plain` TAKES NO YAW, AND NEITHER DOES THE PUT knocked() HANDS BACK. Both are
   // seven-argument wrappers round s.box (city/happenings.js line 276), so an eighth argument is
   // silently dropped. That matters here and to nothing before it: every animal in this game until
   // these two was drawn square to the world and had no heading to lose. Written the usual way -
   // `knocked(...)||plain`, one call per box - the OFFSETS turned with the bearing while the BOXES
   // stayed square to the world, so a lizard facing across the chunk had its tail coming out of its
   // flank. It looked very nearly right in a screenshot, which is how it would have survived.
   //
   // So: upright, s.box directly, with the yaw. Knocked over, through put(), which throws and tilts
   // it and does lose the yaw - and that is the right trade, because a 46 cm animal that has just
   // been hit by a car is tumbling for a second and nobody reads its heading while it does.
   // EVERY box goes one way or the other, body and flank stripe alike: the sheep in fauna-herds.js
   // draw their faces and legs with s.box, so those parts stay standing when the sheep goes over -
   // at sheep size nobody notices, and at lizard size it is most of the animal left in mid-air.
   const at=(dx,dy,dz,w,l,hh,col)=>{
    const wx=px+dx*Math.cos(yaw)-dy*Math.sin(yaw), wy=py+dx*Math.sin(yaw)+dy*Math.cos(yaw)
    if(down)put(wx,wy,ground+dz,w,l,hh,col)
    else s.box(wx,wy,ground+dz,w,l,hh,col,yaw)
   }
   // WARM, NOT NEUTRAL, and that is the one thing a screenshot changed about this animal. The first
   // version was grey-brown with an orange throat, and on black basalt you saw an orange smudge and
   // no animal: the tail - which is half of what a lizard IS - was dark grey on dark grey and simply
   // vanished. Volcano country is grey ash in one zone and near-black rock in four, so the colour
   // that survives both is a warm rust, not another grey.
   at(0,0,.07,.17,.46,.1,0x5a4a44)            // the body
   at(0,.14,.085+pump,.19,.3,.075,0xe4631c)   // the bright throat and shoulders, lifting
   at(0,.31,.075+pump*1.4,.14,.17,.09,0x7a5a4a) // the head on the end of it
   at(0,-.44,.045,.08,.5,.055,0x8a4a34)       // the tail, nearly as long as the rest of it
   at(0,-.74,.04,.06,.2,.04,0x5a4a44)         // and the last of it, thinner
   for(const d of [-1,1]){
    at(d*.13,.13,.055,.055,.13,.07,0x3f3338)  // four legs, splayed out sideways the way a
    at(d*.13,-.11,.055,.055,.13,.07,0x3f3338) // lizard's are and a mammal's never is
    at(d*.1,-.02,.125,.07,.26,.025,0xd9a23c) // a pale stripe down each flank
   }
   drew++
  }
  if(!drew)return false
 }else return false
 return thermal(b,n)?'vulture':'lavaLizard'
}
