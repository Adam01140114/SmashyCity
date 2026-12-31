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
import {readFileSync} from 'node:fs'
import {laneMarks,junctionMarks,laneOffsets,laneWidth,MEDIAN,MARK_WHITE} from '../city/roads.js'
import {TERRAIN} from '../city/terrain.js'
import {kerbed} from '../city/curb.js'
import {generate} from '../city/world.js'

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
 // THE CROSSINGS. Two of them, one at each junction, each a ladder of 0.59 m bars marching across the
 // carriageway about a metre apart. The COUNT follows the width - it was six a crossing on the 13.2 m
 // carriageway and is nine on the 19.8 m one - because a crossing whose bar count was held while the
 // road got wider would have thinned from 60% paint to 36% and read as stripes rather than as a zebra.
 // So what is asserted is the cadence and the reach: the bars are about a metre apart whatever the
 // road, and the ladder crosses the WHOLE carriageway rather than the first 13 m of it.
 const zebra=J.filter(r=>Math.abs(r.w-1.88)<.001)
 const at=[...new Set(zebra.map(r=>+r.x.toFixed(2)))].sort((a,b)=>a-b)
 assert.equal(at.length,2,'there are '+at.length+' crossings, not one at each end')
 assert(zebra.length%2===0&&zebra.length>=10,'the crossings are '+zebra.length+' bars between them: '
  +'too few to read as a zebra')
 const perEnd=zebra.length/2
 const rungs=zebra.filter(r=>+r.x.toFixed(2)===at[0]).map(r=>r.y).sort((a,b)=>a-b)
 const zp=(rungs[rungs.length-1]-rungs[0])/(perEnd-1)
 assert(zp>.8&&zp<1.3,'the crossing bars are '+zp.toFixed(2)+' m apart: at the 0.59 m they are wide '
  +'that is '+(59/zp).toFixed(0)+'% paint, which is not what a zebra looks like')
 // and it reaches the kerb: the last bar ends within half a metre of the edge of the carriageway
 const far=Math.max(...zebra.map(r=>r.y+r.h))
 assert(far>H-.9,'the crossing stops '+(H-far).toFixed(2)+' m short of the '+H+' m carriageway edge: '
  +'it crosses part of the road and leaves the kerb lane unmarked')
 // WHERE they are is the junction mouth, which is as deep as the road is wide, plus the 6 cm of
 // clearance it has always had. city/curb.js drops the kerb off the same number rather than its own.
 assert.deepEqual(at,[+(H+.06).toFixed(2),+(48-H-.06-1.88).toFixed(2)],
  'the crossings are at '+at.join(' and ')+', not at the mouths of a '+H+' m junction')
 // THE STOP BAR. 0.154 m for as long as anybody had looked, which is a line you cannot see from a car
 // and could not see in a photograph zoomed in. MUTCD 3B.16: 12 to 24 inches.
 const bar=J.filter(r=>r.h>3&&r.w<1)
 assert.equal(bar.length,2,'there are '+bar.length+' stop bars, not one at each end')
 for(const b of bar)assert(b.w>=.30&&b.w<=.60,'the stop bar is '+b.w.toFixed(3)+' m across the traffic: '
  +'MUTCD 3B.16 is 0.30 to 0.60 m, and anything thinner cannot be seen from the car that has to stop at it')
 // it is on the approach side of its crossing, never over it
 assert(bar.every(b=>at.every(z=>b.x+b.w<=z||b.x>=z+1.88)),'a stop bar lies on a crossing')
 // AND IT WEARS THE SAME WHITE AS THE REST OF THE JUNCTION. It painted one hard-coded cream whatever
 // road it was on, so on the three biomes that pass a white of their own the bar was a different
 // colour from the crossing two metres in front of it and the arrows two metres behind. Asked by
 // driving the function with two different whites rather than by naming a colour: what matters is
 // that the bar FOLLOWS, not what it follows to. It is allowed to be dimmer - a line every wheel
 // crosses is - so the test is that it moves, and moves the same way the zebra does.
 {
  const bars=w=>grab(r=>junctionMarks(r,'s',0,w)).filter(r=>r.h>3&&r.w<1).map(r=>r.c)
  const a=bars('#f4efdd'),b2=bars('#9fd0ff')
  assert(a.length&&a.length===b2.length,'the stop bars changed in number with the white, which is not '
   +'a colour question at all')
  assert(a.join()!==b2.join(),'the stop bar paints '+a[0]+' whatever white the junction is given, so '
   +'on any biome with a white of its own it is a different colour from the crossing in front of it '
   +'and the arrows behind it')
 }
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
// --- 4. THE CALLERS, which is where the colours were actually inverted -------------------------
//
// Sections 1 to 3 test city/roads.js on its own, and city/roads.js on its own was RIGHT the whole
// time this was broken. laneMarks took one colour and painted the lot; the day it grew a second
// argument the old one stopped meaning "the markings" and started meaning "the centre line" - and
// every call in city/ground.js went on handing it whatever that biome's markings had always been.
// Candy land's was #fff7f0, the military's #f2f2ea and the medieval roads' #e8dcc0 - three whites,
// so those three got a double SOLID WHITE down the middle of the carriageway, which is not a
// marking any road anywhere has. The snow's #ffe08a and the bamboo's #ffe9a8 were pale creams and
// came out barely a shade off their own lane lines, which is the same fault one step quieter.
// Sections 1 to 3 stayed green through all five, because the only road they ever ask for is one
// they build themselves.
//
// So this section reads city/ground.js and asks what the GAME asks for. It is a source parse rather
// than a render because the thing being checked is the argument list: there is no amount of looking
// at pixels that tells you a colour arrived in the wrong parameter, and a chunk texture is 1.7 MB.
const SRC=readFileSync(new URL('../city/ground.js',import.meta.url),'utf8')
// the arguments of one call, split on the commas that are not inside anything
const args=(src,at)=>{
 let i=src.indexOf('(',at)+1, depth=1, q=null, cur='', out=[]
 for(;i<src.length;i++){
  const ch=src[i]
  if(q){cur+=ch;if(ch===q&&src[i-1]!=='\\')q=null;continue}
  if(ch==="'"||ch==='"'||ch==='`'){q=ch;cur+=ch;continue}
  if('([{'.includes(ch))depth++
  if(')]}'.includes(ch)){depth--;if(!depth)break}
  if(ch===','&&depth===1){out.push(cur.trim());cur='';continue}
  cur+=ch
 }
 return out.concat(cur.trim())
}
const calls=name=>{
 const out=[];let at=0
 for(;;){
  // the import line names them too, and a comment may; a call is the name followed by '('
  const k=SRC.indexOf(name+'(',at);if(k<0)break
  at=k+1
  if(/[A-Za-z0-9_$.]/.test(SRC[k-1]||''))continue
  const line=SRC.lastIndexOf('\n',k)+1
  if(SRC.slice(line,k).trimStart().startsWith('//'))continue
  out.push({at:k,line:SRC.slice(0,k).split('\n').length,args:args(SRC,k)})
 }
 return out
}
const lane=calls('laneMarks'), junc=calls('junctionMarks')

// 4a. EVERY ROAD GETS ITS JUNCTION. The zebra, the stop bar and the arrows used to be eight lines
// written inline in ONE of the fifteen places this file paints a road, so fourteen roads - the
// desert, the snow, the windmills, the volcano, candy land, the military, the medieval roads, the
// bamboo, the lake ring road, the airport perimeter, the three breakwater coast streets and the
// city's own district-signature repaint - had lane paint running clean through a crossroads with
// nothing whatever at the corner. Nothing but this would notice if one of them lost it again.
assert(lane.length>=15,'city/ground.js paints '+lane.length+' roads: has a ground painter been removed?')
assert.equal(junc.length,lane.length,'city/ground.js calls laneMarks '+lane.length+' times and junctionMarks '
 +junc.length+': a road is painted with lane lines running straight through its junction')
for(let i=0;i<lane.length;i++){
 const L=lane[i], J=junc[i]
 assert(J.at>L.at,'ground.js:'+J.line+': the junction is painted before the lane line it has to cover')
 // laneMarks(rect, side, centre, med, white) and junctionMarks(rect, side, med, white): the side and
 // the median have to be the SAME expression, or the crossing lands on a different edge from the
 // lane markings, or gets painted across a planted divider.
 assert.equal(J.args[1]||"'s'",L.args[1]||"'s'",
  'ground.js:'+L.line+': the lane lines are on side '+(L.args[1]||"'s'")+' and the junction on '+(J.args[1]||"'s'"))
 assert.equal(J.args[2]||'0',L.args[3]||'0',
  'ground.js:'+L.line+': the lane lines were given median '+(L.args[3]||'0')+' and the junction '+(J.args[2]||'0'))
 assert.equal(J.args[3]||'MARK_WHITE',L.args[4]||'MARK_WHITE',
  'ground.js:'+L.line+': the lane lines are painted '+(L.args[4]||'MARK_WHITE')+' and the junction '+(J.args[3]||'MARK_WHITE'))
}

// 4b. AND NO CALLER PAINTS A WHITE LINE DOWN THE MIDDLE OF THE ROAD.
// Two properties, because one of them alone lets the bug back in:
//  - the centre line must READ AS YELLOW. Green by eye, warm, clearly not a white. Measured as how
//    far the green channel is above the blue, which is the whole of what makes a colour yellow and
//    is the one number a white cannot have: every white in this file scores under 30.
//  - and it must be FAR from the white that call hands the lane lines. A pale cream centre against a
//    cream white passes the first test and still gives you a road with two near-identical lines on
//    it, which is what Robert complained about in the first place.
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16))
const yellowness=h=>{const [,g,b]=rgb(h);return g-b}
const apart=(a,b)=>Math.hypot(...rgb(a).map((v,i)=>v-rgb(b)[i]))
const YELLOW=56, FAR=60
const literal=a=>/^'#[0-9a-fA-F]{6}'$/.test(a||'')?a.slice(1,-1):null
for(const L of lane){
 // a call that leaves the colour out gets roads.js's own default, and section 1 above already holds
 // that default to being a yellow against MARK_WHITE
 const col=literal(L.args[2]), white=L.args[4]===undefined?MARK_WHITE:literal(L.args[4])
 if(!col)continue
 assert(white,'ground.js:'+L.line+': the lane colour is '+L.args[4]+', which this check cannot read')
 assert(yellowness(col)>=YELLOW,'ground.js:'+L.line+': the centre of the road is painted '+col
  +', which is '+yellowness(col)+' points of yellow - under '+YELLOW+' is a white or a cream, and a double '
  +'solid white down the middle of a carriageway is not a marking any road has')
 assert(apart(col,white)>=FAR,'ground.js:'+L.line+': the centre line '+col+' and the lane lines '+white
  +' are '+apart(col,white).toFixed(0)+' apart - under '+FAR+' a driver cannot tell the line they must not '
  +'cross from the one they may change lanes over')
}

// 4c. AND WHATEVER DECIDES WHO GETS A CROSSING MUST BE A PROPERTY OF THE SHARED TEXTURE.
//
// This is the trap that would have made the fix worse than the bug. ONE painted tile serves every
// chunk with the same texture key - city/third.js groundOf(): (b.key||b.zone) + coast + rural, 1,796
// keys for 6,561 chunks on seed 413 - so a chunk painted with a crossing hands that tile to every
// other chunk sharing its key, crossing or not. The old `if(!rural)` was safe by accident: `rural`
// is IN the key. Anything else has to be checked, and the way to check it is to take the condition
// out of the source and evaluate it, so this stays true for whatever the condition becomes next.
{
 const m=/\n\s*const crossings=([^\n]+)/.exec(SRC)
 assert(m,'city/ground.js no longer has a `const crossings=` deciding who gets a crossing')
 const gate=new Function('lot','kerbed','const {coast,rural}=lot;return !!('+m[1].trim()+')')
 // the key, read out of third.js rather than copied, so moving it there brings this with it
 const THIRD=readFileSync(new URL('../city/third.js',import.meta.url),'utf8')
 assert(/const key=\(b\.key\|\|b\.zone\)\+\(b\.coast\?'c':''\)\+\(b\.rural\?'r':''\)/.test(THIRD),
  'city/third.js groundOf() keys its ground textures on something else now, and this check is reading a stale formula')
 const key=b=>(b.key||b.zone)+(b.coast?'c':'')+(b.rural?'r':'')
 let keys=0,on=0,chunks=0
 for(const seed of [413,4242]){
  const seen=new Map()
  for(let i=-20;i<=20;i++)for(let j=-20;j<=20;j++){
   let b;try{b=generate(seed,i,j)}catch(e){continue}
   if(!b)continue
   chunks++
   const k=key(b), g=gate(b,kerbed), e=seen.get(k)||{on:0,off:0}
   e[g?'on':'off']++;seen.set(k,e)
   if(g)on++
  }
  keys+=seen.size
  const split=[...seen].filter(([,e])=>e.on&&e.off)
  assert(!split.length,'seed '+seed+': '+split.length+' ground textures are shared by chunks that disagree '
   +'about having a crossing, the first being '+JSON.stringify(split[0]?.[0])+' - one tile cannot be both, so '
   +'whichever chunk is drawn first decides for all of them')
 }
 console.log('roadmarks: the crossing gate `'+m[1].trim()+'` is constant across all '+keys
  +' shared ground textures over 2 seeds ('+chunks+' chunks, '+(100*on/chunks).toFixed(0)+'% of them crossed)')
}

const JZ=grab(r=>junctionMarks(r,'s',0)).filter(r=>Math.abs(r.w-1.88)<.001)
const JAT=[...new Set(JZ.map(r=>+r.x.toFixed(2)))].sort((a,b)=>a-b)
console.log('roadmarks: centre '+paint('s','#ffd35c',0,MARK_WHITE).sort((a,b)=>a.y-b.y)[0].c
 +' and lane lines '+MARK_WHITE+'; '+grab(r=>laneMarks(r,'s','#ffd35c',0)).length+' rectangles an edge between the junctions and '
 +grab(r=>junctionMarks(r,'s',0)).length+' at one, crossings at '+JAT.join(' and ')+' in '+(JZ.length/2)
 +' bars each, stop bar '
 +grab(r=>junctionMarks(r,'s',0)).filter(r=>r.h>3&&r.w<1)[0].w.toFixed(2)+' m')
