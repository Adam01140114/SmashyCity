// THE CENTRE OF THE ROAD AND A LANE BOUNDARY ARE NOT THE SAME THING, AND MUST NOT BE THE SAME COLOUR.
//
// Robert, looking at a grid street: "no real road has just 4 white lines like that for traffic going
// both ways." He was right, and the measurement was worse than the complaint. city/roads.js laneMarks
// drew eighteen rectangles down each edge of a chunk, every one of them longitudinal and every one of
// them the SAME COLOUR - so the line you must not cross and the line you may change lanes over were
// drawn identically, and the only thing telling them apart was which one happened to be nearer the
// middle. The right answer was already in the same file twenty lines further down: the avenue overlay
// has drawn a double yellow centre, white dashed lane lines and a white solid edge since it was
// written, and in a photograph with one of each in it the avenue reads as a road and the grid street
// reads as striped tarmac.
//
// WHY THIS IS A CHECK AND NOT A COMMENT. Nothing else in the repository would notice if the two
// colours became one again. tools/lanes.mjs measures where the paint IS - it would pass with the whole
// road painted in a single colour, because every position would still be right. A screenshot would not
// catch it either, reliably: at the distance you play from, two yellow lines and a yellow and a white
// one are the same handful of pixels unless you know which to look at. The failure mode is a
// refactor collapsing the two arguments back into one, and it is one keystroke wide.
//
// It also pins the junction paint - the zebra, the stop bar and the arrows - because that moved into
// roads.js the same day, and because the stop bar spent its whole life 0.154 m wide (MUTCD 3B.16 says
// 0.30 to 0.60) without a single check having an opinion about it.
import assert from 'node:assert/strict'
import {laneMarks,junctionMarks,laneOffsets,laneWidth,MEDIAN,MARK_WHITE} from '../city/roads.js'
import {TERRAIN} from '../city/terrain.js'

const H=TERRAIN.roadEdge
const grab=f=>{const o=[];f((x,y,w,h,c)=>o.push({x,y,w,h,c}));return o}
const paint=(side,col,med,lane)=>grab(r=>laneMarks(r,side,col,med,lane))

// --- 1. THE TWO COLOURS -----------------------------------------------------------------------
// Read off the south edge, where y is distance out from the middle of the road, and sorted by it: the
// centre line is the innermost marking and the lane line is the next one out. Asked that way round
// this needs no colour literal at all, which is the point - it is a check that they DIFFER, not a
// check that they are two particular strings somebody can change in both places at once.
{
 const CENTRE='#ffd35c'
 const out=paint('s',CENTRE,0,MARK_WHITE).slice().sort((a,b)=>a.y-b.y)
 const centre=out[0], lane=out.find(r=>r.y>centre.y+.01)
 assert(centre&&lane,'a road edge drew fewer than two kinds of marking')
 assert.notEqual(centre.c,lane.c,
  'the centre of the road and the lane boundary are both painted '+centre.c
  +': a driver cannot tell the line they must not cross from the one they may')
 assert.equal(centre.c,CENTRE,'the centre line is '+centre.c+', not the colour it was handed')
 assert.equal(lane.c,MARK_WHITE,'the lane line is '+lane.c+', not the marking white')
 // the outer edge line is the lane line's colour, not the centre's: both separate traffic going the
 // same way, and that is the whole of what the colour means
 const edge=out[out.length-1]
 assert.equal(edge.c,lane.c,'the edge line is '+edge.c+' and the lane line '+lane.c)
 assert.notEqual(edge.c,centre.c,'the edge line is painted the centre line\'s colour')
 // AND THE DEFAULT IS THE ONE THAT MATTERS. Every call in city/ground.js hands laneMarks one colour
 // and lets the second default, so a default of "whatever the centre is" would put the whole road back
 // to one colour on every street in the game while this check, which passes both colours by hand,
 // stayed green. So: ask for a road the way the game asks for one, and look at what comes back.
 {
  const plain=grab(r=>laneMarks(r,'s',CENTRE,0)).slice().sort((a,b)=>a.y-b.y)
  assert.notEqual(plain[0].c,plain.find(r=>r.y>plain[0].y+.01).c,
   'a road painted the way city/ground.js paints one - one colour argument, the rest left to default - '
   +'came back with its centre line and its lane line both '+plain[0].c)
 }
 // AND THE SECOND COLOUR REALLY IS A SECOND ARGUMENT. Handed a different white, the lane line and the
 // edge line must move - and the centre must not. Collapse the two arguments back into one and this
 // is what goes red.
 const odd=paint('s',CENTRE,0,'#00ff00').slice().sort((a,b)=>a.y-b.y)
 assert.equal(odd[0].c,CENTRE,'passing a lane colour changed the centre line to '+odd[0].c)
 assert.equal(odd.find(r=>r.y>odd[0].y+.01).c,'#00ff00','the lane colour argument is being ignored')
 // a divided road has no centre line at all: the planting is the separation
 const med=paint('s',CENTRE,MEDIAN,MARK_WHITE)
 assert(!med.some(r=>r.c===CENTRE),'a road with a planted divider also painted a centre line')
 assert(med.some(r=>r.c===MARK_WHITE),'a divided road lost its lane markings')
}

// --- 2. THE JUNCTION ----------------------------------------------------------------------------
// It is drawn in the same (t, d) frame as the lane marks and it has to land inside the carriageway on
// all four edges. The zebra's position is load-bearing elsewhere: city/curb.js drops the kerb at
// 6.66-8.54 and 39.46-41.34 and walks people across at 8.35 and 39.65, so moving it here and nowhere
// else leaves a 14 cm step across a marked crossing.
{
 for(const side of ['s','n','w','e']){
  const J=grab(r=>junctionMarks(r,side,0))
  assert(J.length>20,side+': the junction drew only '+J.length+' rectangles')
  const d=r=>side==='s'||side==='w'?(side==='s'?r.y:r.x):48-(side==='n'?r.y+r.h:r.x+r.w)
  assert(J.every(r=>d(r)>=0&&d(r)<=H),side+': junction paint outside the carriageway')
  assert(J.every(r=>r.x>=0&&r.y>=0&&r.x+r.w<=48&&r.y+r.h<=48),side+': junction paint off the chunk')
 }
 const J=grab(r=>junctionMarks(r,'s',0))
 const zebra=J.filter(r=>Math.abs(r.w-1.88)<.001)
 assert.equal(zebra.length,12,'the crossings are '+zebra.length+' bars, not six at each end')
 const at=[...new Set(zebra.map(r=>+r.x.toFixed(2)))].sort((a,b)=>a-b)
 assert.deepEqual(at,[6.66,39.46],'the crossings have moved to '+at.join(' and ')
  +' - city/curb.js:344 drops the kerb at 6.66 and 39.46 and does not know')
 // THE STOP BAR. 0.154 m for as long as anybody had looked, which is a line you cannot see from a car
 // and could not see in a photograph zoomed in. MUTCD 3B.16: 12 to 24 inches.
 const bar=J.filter(r=>r.h>3&&r.w<1)
 assert.equal(bar.length,2,'there are '+bar.length+' stop bars, not one at each end')
 for(const b of bar)assert(b.w>=.30&&b.w<=.60,'the stop bar is '+b.w.toFixed(3)+' m across the traffic: '
  +'MUTCD 3B.16 is 0.30 to 0.60 m, and anything thinner cannot be seen from the car that has to stop at it')
 // it is on the approach side of its crossing, never over it
 assert(bar.every(b=>b.x+b.w<=6.66||b.x>=8.54||b.x>=39.46+1.88||b.x+b.w<=39.46),'a stop bar lies on a crossing')
 // THE ARROWS point the way the traffic in this half is going, and they go in the lanes it drives in.
 // The game drives on the right, so the half of the road a chunk paints on its south edge is the north
 // half of an east-west road, and its traffic is heading west - towards t = 0. Backwards arrows are
 // the one thing in here a screenshot would show and nobody would question.
 const other=new Set([...zebra,...bar])
 const arrows=J.filter(r=>!other.has(r))
 assert(arrows.length>=12,'only '+arrows.length+' rectangles of turn arrow')
 const lanes=laneOffsets(0)
 for(const L of lanes)assert(arrows.some(r=>r.y<L&&r.y+r.h>L),'no arrow in the lane at '+L+' m')
 assert(arrows.every(r=>r.x>12&&r.x+r.w<28),'an arrow is not where an arrow goes: '
  +Math.min(...arrows.map(r=>r.x)).toFixed(1)+'..'+Math.max(...arrows.map(r=>r.x+r.w)).toFixed(1))
 // the head is the widest part and it is at the junction end of the arrow, which is what makes it an
 // arrow rather than a bar: the widest rectangle in a lane sits nearer t = 0 than that lane's longest
 for(const L of lanes){
  const mine=arrows.filter(r=>r.y<L+1&&r.y+r.h>L-1)
  const head=mine.reduce((a,b)=>b.h>a.h?b:a), stem=mine.reduce((a,b)=>b.w>a.w?b:a)
  assert(head.x<stem.x,'the arrow in the lane at '+L+' m points away from the junction')
 }
 // ...and on an edge whose traffic drives the other way, the whole thing is mirrored
 const N=grab(r=>junctionMarks(r,'n',0))
 const nArrows=N.filter(r=>!(Math.abs(r.w-1.88)<.001)&&!(r.h>3&&r.w<1))
 const mid=a=>a.reduce((s,r)=>s+r.x+r.w/2,0)/a.length
 assert(Math.abs(mid(nArrows)-(48-mid(arrows)))<.001,
  "side 'n' carries the same traffic the other way and its arrows are not the mirror of side 's'")
}

// --- 3. a planted divider is not paved over ------------------------------------------------------
{
 const J=grab(r=>junctionMarks(r,'s',MEDIAN))
 assert(J.every(r=>r.y>=MEDIAN-1e-9),'the junction paint runs across the planted divider, which is soil')
 const lanes=laneOffsets(MEDIAN)
 assert(Math.abs(lanes[0]-(MEDIAN+laneWidth(MEDIAN)*.5))<1e-9,'the arrows are reading a stale lane table')
}
console.log('roadmarks: centre '+paint('s','#ffd35c',0,MARK_WHITE).sort((a,b)=>a.y-b.y)[0].c
 +' and lane lines '+MARK_WHITE+'; '+grab(r=>laneMarks(r,'s','#ffd35c',0)).length+' rectangles an edge between the junctions and '
 +grab(r=>junctionMarks(r,'s',0)).length+' at one, crossings still at 6.66 and 39.46, stop bar '
 +grab(r=>junctionMarks(r,'s',0)).filter(r=>r.h>3&&r.w<1)[0].w.toFixed(2)+' m')
