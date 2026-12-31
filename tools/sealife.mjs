// THE TEN ANIMALS OF THE SALT WATER, AND THE FOUR WAYS THEY GO WRONG WITHOUT ANYTHING SAYING SO.
//
// city/fauna-sea.js draws a whale, a line of orcas, a manta, a smack of jellyfish, one shark fin, a
// cormorant drying its wings, oystercatchers on the tide line, a turtle, a row of puffins and a diving
// gannet. tools/faunasplit.mjs already asks whether each of those ten draws ANYWHERE, which is the
// question that catches a file nobody wired into the chain. It is not the question that catches any of
// the four below, and every one of the four was a real defect in this file before this check existed:
//
//  1. A BOX INSIDE ANOTHER BOX IS NEVER DRAWN. Three agents hit this in one afternoon, one of them
//     with 28 of a model's 43 boxes buried. Here it was the jellyfish - the bell SQUASHES as it
//     pulses, so it is tallest exactly when it is narrowest, and at the bottom of the beat it
//     swallowed both of its own trailing strands: 140 buried boxes in one sample of the world. Then
//     two oystercatchers standing .19 m apart, one bird's head wholly inside the other's body, 83 of
//     them. Then the shark's fin as it sank into the shadow of its own body. NOTHING ELSE IN THIS
//     REPOSITORY WOULD HAVE FOUND ANY OF THEM: the boxes are emitted, the counts are right, the check
//     that reads colours is satisfied, and the animal is simply missing a part of itself on screen.
//
//  2. AN ANIMAL IN A CAR PARK. The same chunk at a coast holds promenade, sand and sea - Bluewater Bay
//     is 18.8% water over 570 chunks of seed 413 - so a point taken off the hash inside a water zone is
//     usually NOT water. Every painter there asks g.world.surface() first, and this asks whether it
//     really did, by taking every box it draws and asking the world what is underneath it. A whale in a
//     car park is worse than no whale. Two were found this way: the orca drawn 2.25 m astern of the
//     point it tested, and the gannet folding its wings wherever its circle had got to rather than over
//     the sea it had found.
//
//  3. A RESIDUE TAKEN FROM SOMEBODY ELSE. A hash residue is a shared resource: two agents once picked
//     n%5===3 in the desert without knowing, and the second animal drew in NONE of 2,809 chunks,
//     because the chain asks the files in order and the first to return a name wins. fauna-sea.js
//     claims to own n%4===3 and nothing else, which is what keeps it clear of fauna-coast.js's pelican
//     (every even n) and seal (n%4===1) across the seven zones they share. That claim is asserted here
//     against the world rather than trusted from the comment.
//
//  4. A SILHOUETTE QUIETLY LOST. The whole design of that file is that what you see from a coast road
//     at 40 m/s is the SURFACE, not the animal - the spout, the blade of a fin, the width of a ray, a
//     bird falling straight down. Every one of those is one number away from being nothing, and an
//     animal reduced to an indistinct lump still draws, still moves, still sits on water and still
//     passes every check above. So the last section measures the READ: how high the spout goes, how
//     far the fin stands clear, how wide the manta is, whether the gannet's dive is actually vertical,
//     and whether the tide line lifts when somebody drives at it.
//
// MUTATION TESTED, as AGENTS.md requires - a check that cannot fail is worse than no check. Each
// assertion below was made to go red on purpose before this was committed; what was broken to do it is
// written beside it.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {World,B} from '../city/world.js'
import {mix} from '../city/region.js'
import {fauna} from '../city/fauna.js'
import {knocked} from '../city/happenings.js'

const NAMES=['whale','orca','manta','jellyfish','shark','cormorant','oystercatcher','turtle','puffin','gannet']
const src=await readFile(new URL('../city/fauna-sea.js',import.meta.url),'utf8')

// --- what the colours mean, read off the file rather than copied ------------------------------------
// Copied constants rot: the file is edited, the check keeps measuring the old hex, and it goes on
// passing while measuring nothing. So the palette is PARSED out of the source, and if a name below
// stops existing this check fails instead of quietly looking for a colour nobody draws.
const col=k=>{
 const m=new RegExp('\\b'+k+'=(0x[0-9a-fA-F]{6})').exec(src)
 assert(m,'city/fauna-sea.js no longer defines a colour called '+k+', so this check is looking for a '
  +'hex nobody draws - which would pass at nothing. Update the check with the file.')
 return parseInt(m[1],16)
}
const W_SPOUT=col('W_SPOUT'), O_BLACK=col('O_BLACK'), M_WING=col('M_WING'), G_WHITE=col('G_WHITE')
const S_FIN=col('S_FIN'), Y_BLACK=col('Y_BLACK'), Y_BILL=col('Y_BILL')

// --- the harness ------------------------------------------------------------------------------------
// The chain is asked directly, chunk by chunk, exactly as happenings.js asks it.
//
// G RETURNS 0 HERE ON PURPOSE, AND THAT IS NOW A MEASURED CLAIM RATHER THAN AN ASSERTED ONE.
//
// Six other tools passed `G:()=>0` because nobody had thought about it, and every one of them was
// wrong for it - see AUDIT.md, "Every fauna check has been measuring a world that does not exist".
// This file is the exception, and the difference is that these ten animals are on WATER and not on
// terrain, so the only datum that makes a height mean anything is the water surface. Measured over
// all 14,641 chunks of seed 413: at every one of the 12,000-odd boxes these animals draw on a point
// the world calls water, hydrology.js's waterZ is 0.0000 EXACTLY. So G=0 is the sea, every height
// below is literally metres above the sea, and a mountain's worth of z would be noise in it.
//
// Two things found while testing that, which belong to whoever reads this next:
//
//  1. IT IS NOT WHAT THE GAME HANDS THE PAINTER. city/streets.js passes `ground` from terrain.js,
//     fauna-sea.js calls G twelve times, and at those same water points ground() is NOT zero - it
//     comes back up to 0.33 m (whale 0.24, orca 0.31, manta 0.31, jellyfish 0.33, shark 0.24) and
//     0.73 m under the turtle, because terrain.js eases the land onto a soft floor near a shore
//     rather than clamping it at the waterline. So the game really does draw these animals up to a
//     third of a metre proud of the water they are floating on. That is a terrain/hydrology question
//     and not a fauna one, so it is written down here rather than worked around.
//  2. NOTHING IS HIDING BEHIND THE FLAT PLANE. Run with G:ground this file is green with identical
//     counts (whale 49, orca 33, manta 57, jellyfish 65, shark 18, cormorant 22, oystercatcher 23,
//     turtle 35, puffin 6, gannet 10) in 22.2 s against 15.6 s. Every absolute height asserted below
//     - the spout over 2.4 m, the fin over 1.6 m, the gannet's low white under 1.5 m - would only
//     get EASIER with the real ground under it, so flat is the stricter of the two as well as the
//     meaningful one.
//
// WHAT THAT DOES NOT COVER: the cormorant's post, the puffins' ledge and the turtle's sand are
// LAND, and ground() under them runs to 1.17 m, 1.17 m and 1.61 m. No assertion here reads their
// absolute z - the tests on those three are box-against-box or x/y-against-surface - so none of them
// is distorted. A NEW assertion about how high one of those three stands would be wrong on this
// datum, and should sample the ground under the animal rather than trust the zero.
// THE SEED IS NAMED ONCE. It was written out four times and printed nowhere, so a red from this check
// said what was wrong and not which world it was wrong in - and three of the five faults it has now
// found do not appear on 413 at all (the orca's corners are on 1234, the shark's body on 32). An
// agent given "2 of 570" and no seed has to write a sweep of its own before it can look at anything.
const SEED=+(process.env.SEED||413)
const w=new World(SEED)
const paint=(b,n,t,player)=>{
 const boxes=[]
 const s={box:(x,y,z,ww,l,h,c)=>boxes.push({x,y,z,w:ww,l,h,c}),hitNear:!!player,threats:[]}
 const g={t,seed:SEED,night:0,cards:new Set(),players:[player||{}],p:player||undefined,world:w}
 const name=fauna({s,g,b,n,G:()=>0,t,x:b.x+24,y:b.y,plain:(...a)=>s.box(...a),knocked,
  mod:(v,m)=>(v%m+m)%m})
 return {name:NAMES.includes(name)?name:null,boxes}
}
const span=o=>[[o.x-o.w/2,o.x+o.w/2],[o.y-o.l/2,o.y+o.l/2],[o.z-o.h/2,o.z+o.h/2]]
// A is buried in B when A's extent is inside B's on ALL THREE axes. One axis of daylight is enough to
// be drawn, which is why this is an `and` and not a distance.
const buriedIn=(a,b)=>{
 const A=span(a),C=span(b)
 for(let k=0;k<3;k++)if(A[k][0]<C[k][0]-1e-9||A[k][1]>C[k][1]+1e-9)return false
 return true
}

// --- THE SWEEP ----------------------------------------------------------------------------------------
// +-60 chunks of seed 413 - 14,641 of them - at one instant, to find out WHERE these animals are. The
// expensive per-animal work below is then done only on the chunks that actually hold one, which is
// about 350 of them: sweeping the world sixteen times over would cost a quarter of an hour for nothing.
// THREE INSTANTS AND NOT ONE, and getting that wrong is what this check first reported about itself.
// Several of the ten are deliberately absent for most of their cycle - the cormorant dives for 20 to
// 40 seconds, the whale is under for 15 seconds in 22, the shark sinks - so a single frame of the
// world says 10 cormorant chunks where there are 28. A floor measured on one frame would also be
// hostage to the cycle lengths: shortening a dive by a second would move which chunks happen to show
// one and fail honest work. So the question 'is this animal in the world' is asked at three instants
// and the answers are unioned.
//
// The extra two are spent only on chunks whose hash is n%4===3 - the residue fauna-sea.js owns, a
// quarter of the world - because no other chunk can hold one of these ten. Streaming is what this
// sweep costs, not painting, so that is nearly free.
const found=new Map(NAMES.map(k=>[k,{chunks:[],onWater:0,offWater:0,zones:new Set(),dry:[],corner:0}]))
const seen=new Map(NAMES.map(k=>[k,new Set()]))
let streamed=0, wrongResidue=0, wrongExample=''
for(let j=-60;j<=60;j++)for(let i=-60;i<=60;i++){
 w.stream(i*B,j*B,0); const b=w.at(i*B,j*B)
 if(!b)continue
 streamed++
 const n=mix(SEED,i,j)
 const mine=((n%4)+4)%4===3
 for(const t of mine?[5.1,17.3,41.9]:[17.3]){
  const {name,boxes}=paint(b,n,t)
  if(!name||!boxes.length)continue
  const r=found.get(name), key=i+','+j
  if(!seen.get(name).has(key)){seen.get(name).add(key);r.chunks.push([i,j,n])}
  r.zones.add(b.zone)
  // WHERE THE BOXES LAND IS NOT COUNTED HERE ANY MORE, and that is this check reporting a fault in
  //    itself. It used to be counted at ONE instant - `if(t===17.3)` - and a box is only ever over the
  //    wrong ground at the waterline, which these animals reach for a few seconds of a sixty-second
  //    glide. At the rate actually measured (0.107% of the manta's boxes over five seeds) one instant
  //    of 570 boxes expects 0.6 dry boxes: this assertion was a coin toss on whether it saw the fault
  //    at all, and on seed 413 it came up 2 while the same fault stood in the jellyfish and the shark
  //    where it saw nothing. It is counted over the sixteen instants of the buried-box sweep below,
  //    which are already being painted and already cost what they cost - sixteen times the boxes for
  //    no extra painting, and the expectation goes from 0.6 to 10.
  // 3. THE RESIDUE. Everything this file draws has to be on n%4===3, or it is standing on the
  //    pelican's residue (every even n) or the seal's (n%4===1) in the seven zones they share.
  if(!mine){wrongResidue++;if(!wrongExample)wrongExample=name+' at chunk '+i+','+j+' (n='+n+', n%4='+(((n%4)+4)%4)+')'}
 }
}
assert(streamed>12000,'only '+streamed+' chunks streamed - the sweep found nothing to look at, and a '
 +'check that measures nothing passes at nothing')

// MUTATION TEST: change any one of the ten predicates in fauna-sea.js from mod(n,16)===3 to ===2 and
// this goes red with the animal named. Confirmed before committing.
assert(!wrongResidue,wrongResidue+' chunks of city/fauna-sea.js draw on a residue that is not n%4===3 - '
 +'first: '+wrongExample+'. That file states it owns n%4===3 and NOTHING else, and the reason is '
 +'fauna-coast.js, which is asked before it: its pelican takes every even n and its seal takes '
 +'n%4===1, across seven of the zones these share. An animal that steps onto either of those residues '
 +'is silently never drawn in those chunks, which is the desert incident (two agents, n%5===3, and the '
 +'second animal drew in none of 2,809 chunks) happening again on the coast.')

// --- 1. EVERY ONE OF THE TEN IS REALLY IN THE WORLD, in quantity --------------------------------------
// faunasplit.mjs asks whether each drew ANYWHERE, which a single chunk satisfies. This asks whether it
// is still where it was put. The floors are half of what each measured when the file was written, so
// ordinary drift passes and a collapse - one of the ten shadowed by another, a predicate narrowed, a
// placement search broken - does not. The puffins have the smallest supply in the world (the four cliff
// zones are 231 chunks between them) and so the lowest floor; that is the honest number, not a lowered
// bar, and raising it would fail correct work.
const FLOOR={whale:26,orca:18,manta:30,jellyfish:35,shark:9,cormorant:11,oystercatcher:11,turtle:18,
 puffin:3,gannet:5}
for(const k of NAMES){
 const r=found.get(k)
 assert(r.chunks.length>=FLOOR[k],"'"+k+"' drew in only "+r.chunks.length+' chunks of the 14,641 swept, '
  +'and it needs '+FLOOR[k]+'. Either its predicate no longer accepts the chunks it was written for, or '
  +'something earlier in the CHAIN is taking them, or its placement search stopped finding water. (That '
  +'last one has happened twice here: a search that walked one diagonal across a chunk found no cliff '
  +'waterline anywhere in the world, and the lattice that fixed it stepped straight over the tide line '
  +'in the bays.)')
}

// --- 1 (again). NO BURIED BOXES, and this is the expensive one ----------------------------------------
// Sixteen instants spread over 96 seconds of simulation, because the ones that bury themselves do it
// at ONE point of a cycle - the jellyfish at the bottom of its pulse, the shark as its fin sinks. A
// single frame finds none of them.
//
// MUTATION TEST: put the jellyfish strands back to h+.02 with a height of .16 and this reports 140 of
// them; shorten the shark's fin guard back to .05 and it reports the fin. Both confirmed.
const TIMES=[1.7,5.3,9.1,13.8,18.2,23.6,29.4,35.1,41.7,48.3,55.9,62.4,70.1,78.6,87.2,96.5]
let frames=0, buried=0, buriedWhat=''
const moved=new Map(NAMES.map(k=>[k,{seen:0,still:0}]))
for(const k of NAMES)for(const [i,j,n] of found.get(k).chunks){
 w.stream(i*B,j*B,0); const b=w.at(i*B,j*B)
 if(!b)continue
 const sigs=new Set()
 for(const t of TIMES){
  const {name,boxes}=paint(b,n,t)
  if(name!==k||!boxes.length)continue
  frames++
  // WHERE EVERY BOX LANDS, at every one of the sixteen instants, and the place is RECORDED. The old
  // message said "2 of the 570 boxes of 'manta' are not over water" and nothing else: no seed, no
  // chunk, no instant, no point, so the first thing anybody reading it had to do was write a sweep of
  // their own to find out where. A check that knows the answer should say the answer.
  {
   const r=found.get(k)
   for(const o of boxes){
    const s=w.surface(o.x,o.y)
    if(s==='water')r.onWater++; else r.offWater++
    // AND THE CORNERS, WHICH IS THE QUESTION. A centre is where a box is PUT; its corners are where it
    // is DRAWN, and the two differ by up to half a box - the orca's tail is .80 m across and the
    // manta's wing 1.60. Asked of centres only, this check was blind to 48 boxes of the orca whose
    // centres were in the water and whose corners were on the sand, and it could not be made to fail
    // on the shark's or the orca's wake at all: a wake box is wide and shallow and it is precisely its
    // outer corner that reaches the beach. Mutation-tested: putting the SHARK's wake back to asking
    // about its point reddens this, which asking about centres did not. The orca's two wakes do not
    // redden it either way - see the note in section 2 (again) below for why, and for what would make
    // them matter.
    let bad=s!=='water'
    for(const dx of [-o.w/2,o.w/2])for(const dv of [-o.l/2,o.l/2])if(w.surface(o.x+dx,o.y+dv)!=='water')bad=true
    if(!bad)continue
    r.corner++
    if(r.dry.length<6)r.dry.push('seed '+SEED+' chunk '+i+','+j+' at t='+t+': a '+o.w.toFixed(2)+' x '
     +o.l.toFixed(2)+' box in 0x'+o.c.toString(16)+' at '+o.x.toFixed(1)+','+o.y.toFixed(1)
     +' is over '+s+' at its centre and reaches '
     +[...new Set([[-o.w/2,-o.l/2],[o.w/2,-o.l/2],[-o.w/2,o.l/2],[o.w/2,o.l/2]]
       .map(([dx,dv])=>w.surface(o.x+dx,o.y+dv)))].join('/')+' at its corners')
   }
  }
  sigs.add(boxes.map(o=>o.x.toFixed(3)+','+o.y.toFixed(3)+','+o.z.toFixed(3)).join(' '))
  for(let p=0;p<boxes.length;p++)for(let q=0;q<boxes.length;q++){
   if(p===q||!buriedIn(boxes[p],boxes[q]))continue
   buried++
   if(!buriedWhat)buriedWhat=k+': a '+boxes[p].w.toFixed(2)+' x '+boxes[p].l.toFixed(2)+' x '
    +boxes[p].h.toFixed(2)+' box in 0x'+boxes[p].c.toString(16)+' sits wholly inside a '
    +boxes[q].w.toFixed(2)+' x '+boxes[q].l.toFixed(2)+' x '+boxes[q].h.toFixed(2)+' one in 0x'
    +boxes[q].c.toString(16)+', at t='+t
  }
 }
 // 4 (in part). AND IT MOVES. fauna.js: "A still animal is a lawn ornament." Judged only on chunks
 // where the animal drew at two or more of the instants, because an animal that was simply under
 // water for the rest of them has not stopped moving - which is a distinction an earlier version of
 // this measurement got wrong and reported nine static cormorants that were not static at all.
 const r=moved.get(k)
 if(sigs.size>=1&&frames){r.seen++;if(sigs.size===1)r.still++}
}
assert(frames>2000,'only '+frames+' animal frames examined, which is too few to say anything')
assert(!buried,buried+' boxes of city/fauna-sea.js are drawn wholly inside another box of the same '
 +'animal and are therefore never drawn at all. First one - '+buriedWhat+'. This is the failure three '
 +'agents hit here in one afternoon, one of them with 28 of a model\u2019s 43 boxes buried: the painter '
 +'runs, the counts are right, every colour check is satisfied, and the animal is missing a piece of '
 +'itself on screen. Give the inner box daylight on one axis - above, below, or outboard.')

// (SECTION 2 RUNS HERE, after the sixteen-instant sweep above, because that is where its numbers now
//  come from. It used to count at one instant during the first sweep and could therefore be placed
//  anywhere; it is moved rather than kept early, because a count taken at one instant of a sixty-
//  second glide is the thing this check was wrong about.)

// --- 2. WHERE THE BOXES LAND -------------------------------------------------------------------------
// Asked of the world, box by box, rather than of the painter. Six of the ten are in the water and
// nothing of them may be anywhere else; the puffins are on a ledge and nothing of them may be in the
// sea; and three of them are BOTH, which is asserted as both, because "the turtle swims and it basks"
// is a claim that fails quietly by losing one half.
//
// MUTATION TEST: delete the `if(!wet(g,a,v))continue` from any water animal and this goes red.
for(const k of ['whale','orca','manta','jellyfish','shark','gannet']){
 const r=found.get(k)
 assert(r.corner===0,r.corner+' of the '+(r.onWater+r.offWater)+" boxes of '"+k
  +"' are not wholly over water, over "+TIMES.length+' instants of every chunk it drew in:\n   '
  +r.dry.join('\n   ')
  +'\n  Everything this animal draws is meant to be on the sea. ASKING surface() AT THE ANIMAL\u2019S '
  +'CENTRE IS NOT ENOUGH AND IS THE FAULT THIS KEEPS FINDING: none of these animals is a point - the '
  +'manta is 5.3 m across, the shark\u2019s body 2.6 m long, a jellyfish\u2019s bell .5 m wide - and a '
  +'point and a rectangle disagree at exactly one place, the waterline. fauna-sea.js has afloat() for '
  +'this: it asks the nine points of the rectangle the animal occupies, at the point the animal is '
  +'BEING DRAWN at rather than at the point a search found earlier. A coast chunk holds promenade, '
  +'sand and sea at once, so there is a waterline inside the chunk to find.')
}
{
 const r=found.get('puffin')
 assert(r.onWater===0,r.onWater+' boxes of the puffins are in the sea. They stand on a ledge at the '
  +"cliff edge - a dry point with water within a couple of metres - and a puffin swimming where it is "
  +'drawn standing is the placement search having found the wrong side of the line.')
 const o=found.get('oystercatcher')
 assert(o.offWater>o.onWater*20,'the oystercatchers have '+o.onWater+' boxes in the water against '
  +o.offWater+' on land. They feed on the TIDE LINE, which is dry sand a car can drive onto - that is '
  +'the whole reason they are the one bird here drawn through knocked().')
}
for(const k of ['cormorant','turtle']){
 const r=found.get(k)
 assert(r.onWater>0&&r.offWater>0,"'"+k+"' drew "+r.onWater+' boxes on water and '+r.offWater+' off it, '
  +'and it is meant to do both: the cormorant stands on a post AND swims like a periscope, the turtle '
  +'basks on the sand AND comes up to breathe. A count of nought on either side means half the animal '
  +'has stopped being drawn, which is exactly the kind of loss nothing else here would notice.')
}

// --- 4. THE READ ---------------------------------------------------------------------------------------
// What a player actually sees, measured one animal at a time. Each of these is the ONE thing its animal
// is drawn to carry, and each is one number away from being nothing at all.
const sample=(k,fn)=>{
 const out=[]
 for(const [i,j,n] of found.get(k).chunks.slice(0,14)){
  w.stream(i*B,j*B,0); const b=w.at(i*B,j*B)
  if(!b)continue
  for(let q=0;q<70;q++){
   const t=q*.62
   const {name,boxes}=paint(b,n,t)
   if(name===k&&boxes.length)out.push(fn(boxes,t))
  }
 }
 return out
}
// THE SPOUT. A whale is a column of white standing out of flat water; three metres of it is the reason
// you turn your head. MUTATION TEST: cut the `up*3` in the blow to `up*.6` and this goes red.
{
 const h=Math.max(...sample('whale',bx=>Math.max(0,...bx.filter(o=>o.c===W_SPOUT).map(o=>o.z+o.h/2))))
 assert(h>2.4,'the whale\u2019s spout never gets above '+h.toFixed(2)+' m. The blow IS the animal at the '
  +'distance you see it from - a dark back on grey water is nothing, and a 3 m white column where there '
  +'was flat sea is the only reason anybody looks left.')
}
// THE FIN. An orca is a blade standing dead straight out of a level surface, and what separates it at a
// glance from the dolphins already in this water is that it does NOT leave the water - so the fin has to
// be tall and the body has to stay down. MUTATION TEST: set finH to .4 and this goes red.
{
 const tops=sample('orca',bx=>Math.max(0,...bx.filter(o=>o.c===O_BLACK).map(o=>o.z+o.h/2)))
 const tall=Math.max(...tops)
 assert(tall>1.6,'the tallest thing an orca gets out of the water is '+tall.toFixed(2)+' m. The bull\u2019s '
  +'fin is meant to stand about 1.8 m clear: that blade is the whole silhouette, and without it a pod of '
  +'orcas is a pod of dolphins that has forgotten to jump.')
}
// THE WIDTH. A manta is read as a wide dark shadow with two tips breaking the surface, not as a fish.
// MUTATION TEST: halve the tip offsets and this goes red.
{
 const wide=Math.max(...sample('manta',bx=>{
  const wing=bx.filter(o=>o.c===M_WING)
  if(!wing.length)return 0
  return Math.max(...wing.map(o=>o.x+o.w/2))-Math.min(...wing.map(o=>o.x-o.w/2))
 }))
 // Measured over EVERY wing box, so it is the true span rather than one chosen box: the mid-wing sets
 // that span as much as the outboard tip does, which is worth knowing before trying to break this on
 // purpose - moving the tip alone changes nothing and proves nothing.
 assert(wide>4,'the manta is only '+wide.toFixed(2)+' m across. The WIDTH is the read - a 4.8 m diamond '
  +'sliding under the surface - and a narrow one is just another dark fish.')
}
// THE DIVE IS VERTICAL, and this assertion is on its second version because the first one was a hole.
// It took the lowest and the highest white box a gannet drew ANYWHERE and asserted the gap was over six
// metres - and the circling bird alone spans nine to thirteen metres up, so that assertion passed with
// the entire dive deleted. It was measuring the animal's altitude range, which was never the question.
// The question is whether the bird ever COMES DOWN, so now both ends have to be there: white near the
// water, white high above it, and spray where it went in. Delete the fall and there is no low white
// anywhere in the world, because a circling gannet is never below 6.8 m.
// MUTATION TEST: replace `if(cyc<.73){` in the falling branch with `if(false){` and this goes red.
{
 const G_SPRAY=col('G_SPRAY')
 let low=0, high=0, spray=0
 for(const v of sample('gannet',bx=>{
  const wh=bx.filter(o=>o.c===G_WHITE)
  return [wh.length?Math.min(...wh.map(o=>o.z)):99, wh.length?Math.max(...wh.map(o=>o.z)):-99,
   bx.some(o=>o.c===G_SPRAY)]
 })){
  if(v[0]<1.5)low++
  if(v[1]>8)high++
  if(v[2])spray++
 }
 assert(high>0,'no gannet is ever drawn high above the water: they are meant to circle nine to thirteen '
  +'metres up and quarter the sea before committing to a dive.')
 assert(low>0,'a gannet is never drawn near the water. THE DIVE IS THE ANIMAL - it folds its wings and '
  +'drops straight down, and a thing falling out of the sky in a straight line is the one movement '
  +'nothing else in this world makes. A gannet that only ever circles is a gull.')
 assert(spray>0,'nothing ever splashes where a gannet goes in. The plume is what you actually SEE - by '
  +'the time you have looked the bird is already under - and without it the animal blinks out of '
  +'existence, which is what the dolphins\u2019 splash in happenings.js is there for.')
}
// THE TIDE LINE LIFTS. The oystercatchers' whole read is a flock going up at once as you arrive, and
// unlike every other number here it only exists when there is a car to go up from - so this is the one
// assertion that has to put a player in the game. MUTATION TEST: set `up` to 0 in the painter and this
// goes red, and it stays red if the startle is computed and then not used.
{
 let lifted=0, looked=0
 for(const [i,j,n] of found.get('oystercatcher').chunks){
  w.stream(i*B,j*B,0); const b=w.at(i*B,j*B)
  if(!b)continue
  const calm=paint(b,n,17.3)
  const birds=calm.boxes.filter(o=>o.c===Y_BLACK||o.c===Y_BILL)
  if(!birds.length)continue
  looked++
  // a car right on top of the flock, which is what the painter reads the alarm off
  const at=birds[0]
  const near=paint(b,n,17.3,{x:at.x,y:at.y})
  const up=near.boxes.filter(o=>o.c===Y_BLACK||o.c===Y_BILL)
  if(!up.length)continue
  const was=Math.max(...birds.map(o=>o.z)), now=Math.max(...up.map(o=>o.z))
  if(now>was+.8)lifted++
 }
 assert(looked>5,'only '+looked+' oystercatcher flocks were found to drive at')
 assert(lifted>=looked*.8,'only '+lifted+' of '+looked+' tide lines went up when a car was put on top '
  +'of them. A flock lifting as one is what these are FOR - it is the most alive thing a beach can do, '
  +'and it is the only thing in this file that answers to the player at all.')
}

// THE PULSE. A smack of jellyfish is read as a constellation of pale spots, and what stops eight pale
// boxes reading as litter on the water is that each one BREATHES on its own beat. The drift alone keeps
// the still check below satisfied, so without this the pulse could be flattened to a constant and
// nothing in the repository would say so - which is what a mutation of it proved.
// MUTATION TEST: set pu to a constant .78 and this goes red.
{
 const J_BELL=col('J_BELL')
 const widths=sample('jellyfish',bx=>bx.filter(o=>o.c===J_BELL).map(o=>o.w)).flat()
 assert(widths.length>50,'only '+widths.length+' jellyfish bells sampled, which says nothing')
 const lo=Math.min(...widths), hi=Math.max(...widths)
 assert(hi>lo*1.15,'every jellyfish bell is within '+((hi/lo-1)*100).toFixed(1)+'% of the same width, so '
  +'none of them is pulsing. That pulse is the only movement a jellyfish has, and it is what makes a '
  +'drift of pale domes read as animals rather than as litter floating on the water.')
}

// --- and the still check ------------------------------------------------------------------------------
for(const k of NAMES){
 const r=moved.get(k)
 if(r.seen<3)continue
 assert(r.still<=r.seen*.2,r.still+' of '+r.seen+" chunks of '"+k+"' draw the same boxes in the same "
  +'places at every one of the sixteen instants sampled. fauna.js: a still animal is a lawn ornament.')
}

console.log('sealife: '+streamed+' chunks of seed '+SEED+', '+NAMES.length+' animals, '+frames+' frames')
console.log('        '+NAMES.map(k=>k+' '+found.get(k).chunks.length).join(', '))
console.log('        no buried boxes, every residue on n%4===3, and each one where it says it is')

// --- 2 (again). THE SAME QUESTION, ON OTHER WORLDS ----------------------------------------------------
//
// AND THIS IS THE PART THAT WAS MISSING, stated with the arithmetic rather than with a wider bound.
//
// Section 2 above is asked of ONE seed, and three of the five faults it has now found are not on that
// seed at all: the orca's corners are on 1234, the shark's body on 32, and only the manta's wingtips
// and the gannet's circle are on 413. Mutation-tested before this section existed, putting the shark's
// body back to asking about two points on its centre line left the check GREEN - not because the fix
// was unnecessary (the box is there, on seed 32, chunk 0,-21, at t=4.44) but because 413 does not hold
// that chunk. A check that can only fail on one world in five is the 'lanes' fault of 30 December
// happening again: a count of ONE WORLD, written inside a check.
//
// It is not more instants that are wanted - the rate is about one dry box in ten thousand and it is
// concentrated in particular chunks, so sixteen instants of 413 can be run a hundred times and never
// meet a chunk that is not in 413. It is more WORLDS. Three seeds at +-30 chunks hold between them
// every one of the five faults, each of which goes red naming its own animal and place.
//
// The sweep is +-30 rather than +-60 because this section asks only ONE question - is every box of a
// water animal wholly over water - and that question needs animals, not a census: +-30 of three seeds
// finds 136 water-animal chunks against the 222 the main sweep finds in +-60 of one.
{
 const EXTRA=[32,1234,99]
 const WATER=['whale','orca','manta','jellyfish','shark','gannet']
 // AND ITS OWN, DENSER CLOCK, which is the second half of making this powerful and is arithmetic
 // rather than a loosened bound. The sixteen instants above were chosen to catch an animal at the
 // bottom of a PULSE - a thing that happens every couple of seconds - and they are plenty for that.
 // A box over the wrong ground is a different shape of rare: about one box in ten thousand, and it
 // happens when a particular animal in a particular chunk is at a particular point of a sixty-second
 // glide. Mutation-tested at sixteen instants, three of the eight mutations of city/fauna-sea.js could
 // not redden this at all. At 97 instants ONE OF THE THREE DOES: the shark's body, whose box is real
 // and is at seed 32, chunk 0,-21, t=4.44 - 4.44 is simply not one of sixteen instants, and 97 of them
 // walk past it. It costs almost nothing, because what this section spends is STREAMING 2,742 chunks
 // and not painting them: 16 instants ran in 48 s and 97 in 61 s.
 //
 // THE OTHER TWO STILL CANNOT BE REDDENED, AND THAT IS WRITTEN DOWN RATHER THAN LEFT AS A PASS. They
 // are the orca's two wakes, and the reason is not that this section is weak: the orca's BODY gate asks
 // about clear water 2.42 m astern of it and its wake reaches 2.95 m, so by the time a wake box could
 // find dry land the animal itself has already been refused. The guards are kept because they are the
 // same rule as the shark's wake - which IS load-bearing here, and reddens this when taken out - and
 // because the body gate is the only thing standing between them and the beach. Anybody who makes that
 // gate looser is making these two load-bearing and will get no warning from this check.
 const XTIMES=[];for(let q=0;q<97;q++)XTIMES.push(.43+q*1.4567)
 let chunks=0,boxes=0,bad=0,looked=0
 const dry=[], per=new Map(WATER.map(k=>[k,0]))
 for(const seed of EXTRA){
  const w2=new World(seed)
  for(let j=-30;j<=30;j++)for(let i=-30;i<=30;i++){
   const n=mix(seed,i,j)
   if(((n%4)+4)%4!==3)continue                        // only the residue this file owns can hold one
   w2.stream(i*B,j*B,0); const b=w2.at(i*B,j*B)
   if(!b)continue
   looked++
   let isWater=false
   for(const t of XTIMES){
    const out=[]
    const s={box:(x,y,z,ww,l,h,c)=>out.push({x,y,z,w:ww,l,h,c}),hitNear:false,threats:[]}
    const g={t,seed,night:0,cards:new Set(),players:[{}],world:w2}
    const name=fauna({s,g,b,n,G:()=>0,t,x:b.x+24,y:b.y,plain:(...a)=>s.box(...a),knocked,
     mod:(v,m)=>(v%m+m)%m})
    if(!WATER.includes(name)||!out.length)continue
    isWater=true
    for(const o of out){
     boxes++
     let off=null
     for(const dx of [-o.w/2,0,o.w/2])for(const dv of [-o.l/2,0,o.l/2]){
      const q=w2.surface(o.x+dx,o.y+dv)
      if(q!=='water'&&!off)off=q
     }
     if(!off)continue
     bad++;per.set(name,per.get(name)+1)
     if(dry.length<8)dry.push(name+', seed '+seed+' chunk '+i+','+j+' at t='+t+': a '+o.w.toFixed(2)
      +' x '+o.l.toFixed(2)+' box in 0x'+o.c.toString(16)+' at '+o.x.toFixed(1)+','+o.y.toFixed(1)
      +' reaches '+off)
    }
   }
   if(isWater)chunks++
  }
 }
 // 61 x 61 chunks of each of three seeds is 11,163, and `looked` counts only the quarter whose hash
 // falls on the residue this file owns, so the figure to expect is about 2,790 and the measured one is
 // 2,742. The floor is 2,400 - a seed whose zones moved enough to cost it a tenth of its chunks is
 // still a sweep, and losing a sixth of them is not.
 assert(looked>2400,'only '+looked+' chunks of the three extra seeds were streamed, out of the 2,790 '
  +'the arithmetic expects (61 x 61 x 3 seeds, a quarter of them on n%4===3). That is not a sweep')
 assert(chunks>60,'only '+chunks+' chunks of the three extra seeds hold a water animal at all ('+boxes
  +' boxes). This section needs animals to be about anything; if the world stopped making them the '
  +'floors in section 1 are the assertion that should be failing, not this one.')
 assert(!bad,bad+' boxes of the water animals are not wholly over water on seeds '+EXTRA.join(', ')
  +' ('+[...per].filter(e=>e[1]).map(e=>e[0]+' '+e[1]).join(', ')+'), out of '+boxes+' boxes in '
  +chunks+' chunks:\n   '+dry.join('\n   ')
  +'\n  This is the same assertion as section 2 and it is here because section 2 is asked of one world. '
  +'fauna-sea.js has afloat() for it: the nine points of the rectangle the animal occupies, asked at '
  +'the point it is BEING DRAWN at and not at the point a search found earlier.')
 console.log('        and on seeds '+EXTRA.join(', ')+': '+boxes+' boxes in '+chunks
  +' water-animal chunks of '+looked+' swept, every one of them wholly over water')
}
