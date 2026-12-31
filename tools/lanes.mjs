// FOUR LANES: the paint, the traffic and the divider, held to each other.
//
// Robert: "lets make it so that all roads have 4 lanes totoal, two going up two going down, with an
// occasional nature divider like bushes or flowers or smthn. similar to the real smashy road."
//
// What this check is for is the thing that would quietly go wrong: the paint and the traffic drifting
// apart. They are drawn and driven by different files, and a car running down a painted lane line looks
// exactly as deliberate as a car running down a lane - so nothing but a number would ever catch it.
// Every lane position here comes back from the code, never from a literal written twice.
import assert from 'node:assert/strict'
import {laneMarks,laneOffsets,laneWidth,MEDIAN,MARK_WHITE} from '../city/roads.js'
import {TERRAIN} from '../city/terrain.js'
import {lanes} from '../city/motorists.js'
import {median} from '../city/network.js'
import {autos} from '../city/physics.js'
import {generate} from '../city/world.js'
import {project} from '../city/alignment.js'

const H=TERRAIN.roadEdge, ROAD=H*2
const paint=(side,col,med)=>{const out=[];laneMarks((x,y,w,h,c)=>out.push({x,y,w,h,c}),side,col,med);return out}

// --- 1. the markings, read off the south edge of a chunk ------------------------------------------
// (side 's': the road's centre line is y = 0 and the chunk is at y > 0, so y IS the distance out from
//  the middle of the road and the rectangles can be read straight off)
//
// THIS USED TO ASSERT THE DASH COUNTS - nine down the middle, eight between the lanes - and that is
// why it is written the way it is now. Those two numbers were the cadence of 2026-12-30: 2.08 m of
// paint every 3.565 m, a 58% duty cycle, a dashed line that read as a solid one with nicks in it.
// Changing the cadence to something a driver would recognise therefore turned this check red, which
// is exactly backwards: a count is not what anybody cares about, and pinning it made the real
// property - that a broken line LOOKS broken, and that the run still fits between the junctions -
// something nobody had ever written down. So the shape is what is asserted here now. The next person
// to retune the cadence should find this check green, and should find it red the moment they make
// the dashes long enough to read as a solid line again.
{
 const out=paint('s','#ffd35c',0)
 const mid=out.filter(r=>r.c==='#ffd35c'), lane=out.filter(r=>r.c===MARK_WHITE&&r.w<5)
 const edge=out.filter(r=>r.c===MARK_WHITE&&r.w>5)
 assert.equal(mid.length,1,'the centre is one solid line this side of the seam, got '+mid.length)
 assert.equal(edge.length,1,'one solid line down the outer edge, got '+edge.length)
 assert(lane.length>=3,'the lane line is '+lane.length+' marks: too few to read as a broken line')
 // THE CENTRE IS HALF OF A DOUBLE YELLOW. This half paints one line a little way off the middle and
 // the chunk across the seam paints its mirror, so the gap between them is twice this one's offset
 // and both lines are this one's thickness. Those are the proportions of a real double yellow, and
 // they are the thing to assert, because neither half of the pair can see the other.
 const gap=mid[0].y*2, wide=mid[0].h
 assert(gap>.1&&gap<.4,'the two halves of the double yellow are '+gap.toFixed(2)+' m apart')
 assert(wide>.1&&wide<.3,'a double yellow line is '+wide.toFixed(2)+' m wide')
 assert(Math.abs(gap-wide)<wide,'the gap between the yellows ('+gap.toFixed(2)+') is nothing like their width ('+wide.toFixed(2)+')')
 // the lane boundary sits on the middle of this side's half: two lanes out, two lanes back
 const b=lane[0].y+lane[0].h/2
 assert(Math.abs(b-H/2)<.001,'the lane boundary is '+b.toFixed(2)+' m out, not '+(H/2).toFixed(2))
 // the white line is INSIDE the carriageway, near its edge, and nothing is painted beyond it
 assert(edge[0].y>H-1.2&&edge[0].y+edge[0].h<H,'the edge line is at '+edge[0].y.toFixed(2)+'..'
  +(edge[0].y+edge[0].h).toFixed(2)+', which is not just inside the kerb at '+H)
 assert(out.every(r=>r.y+r.h<=H),'something is painted outside the carriageway')
 // THE SHAPE OF THE BROKEN LINE, not its count. A gap longer than the mark is what tells an eye at
 // thirty metres that a line is broken; MUTCD 3B.04 is a 10 ft mark and a 30 ft gap, a duty cycle of
 // 0.25, and anything up to 0.35 still reads. 0.58 does not, which is where this started.
 const pitch=lane[1].x-lane[0].x, duty=lane[0].w/pitch
 assert(duty<=.35,'the lane dashes are '+(duty*100).toFixed(0)+'% paint: that reads as a solid line, not a broken one')
 assert(duty>.12,'the lane dashes are '+(duty*100).toFixed(0)+'% paint: that is a dotted line, not a lane line')
 // ...AND THAT THE RUN STILL FITS BETWEEN THE JUNCTIONS. The solid edge line, the solid centre and the
 // broken lane line are laid on one ruler, and all three have to span the SAME run or the road ends
 // raggedly - that part is asserted against each other rather than against a number, because the run
 // length is a consequence of the road's width and not a fact about markings.
 //
 // WHAT IS ASSERTED AGAINST THE WIDTH is where the run begins, and that is the whole point of this
 // check now. The markings stop clear of the junction, and the junction is exactly as wide as the
 // road: the crossing street's mouth runs to H. This used to read `30.60` and `8.7`, which were the
 // run and the setback of a 13.2 m carriageway - correct numbers for one road, and a check that would
 // have gone green on a 19.8 m carriageway with its centre line painted 1.2 m INTO the crossing
 // street. Tied to H it goes red on exactly that, which is the mistake it exists to catch.
 const span=a=>Math.max(...a.map(r=>r.x+r.w))-Math.min(...a.map(r=>r.x))
 const runs=[['centre',mid],['lane line',lane],['edge line',edge]].map(([w,rs])=>[w,span(rs)])
 for(const [what,got] of runs)
  assert(Math.abs(got-runs[0][1])<.001,'the '+what+' runs '+got.toFixed(2)+' m and the '
   +runs[0][0]+' runs '+runs[0][1].toFixed(2)+': the three lines no longer start and stop together')
 const from=Math.min(...out.map(r=>r.x))
 assert(Math.abs(from-(H+2.1))<.001,'the paint starts '+from.toFixed(2)+' m in from the corner, not '
  +(H+2.1).toFixed(2)+' - which is 2.1 m clear of a junction mouth '+H+' m deep')
 assert(Math.abs(runs[0][1]-(48-2*(H+2.1)))<.001,'the run is '+runs[0][1].toFixed(2)
  +' m, not the '+(48-2*(H+2.1)).toFixed(2)+' left between the two junctions')
 // and no marking anywhere enters a junction mouth, at either corner
 assert(out.every(r=>r.x>=H&&r.x+r.w<=48-H),'a marking runs into a junction')
}
// the same markings come out on all four sides of a chunk, each turned onto its own edge
for(const [side,along,across] of [['s','x','y'],['n','x','y'],['w','y','x'],['e','y','x']]){
 const out=paint(side,'#ffd35c',0)
 // a centre, an edge line, and the dashes between them - and NOTHING else. The count was pinned at 7,
 // which was 5 dashes plus 2 solids on a 13.2 m road; the run holds fewer dashes on a wider road, so
 // what is asserted is that the two solid lines plus the dashes account for every rectangle painted.
 const dash=out.filter(r=>r.c===MARK_WHITE&&(across==='y'?r.w:r.h)<5)
 assert(dash.length>=3,side+': the lane line is '+dash.length+' marks: too few to read as broken')
 assert.equal(out.length,dash.length+2,side+': a centre, a broken lane line of '+dash.length
  +' marks and an edge line is '+(dash.length+2)+' rectangles, got '+out.length)
 const d=r=>side==='s'||side==='w'?r[across]:48-r[across]-(across==='y'?r.h:r.w)
 const white=out.filter(r=>r.c===MARK_WHITE),long=(across==='y'?'w':'h')
 const edge=white.find(r=>r[long]>5)
 assert(Math.abs(d(edge)-(H-.66))<.001,side+': the edge line came out at '+d(edge).toFixed(2)+' m from the middle')
 assert(out.every(r=>r[along]>=H&&r[along]+(along==='x'?r.w:r.h)<=48-H),side+': a marking runs into a junction')
}

// --- 2. the traffic drives down the lanes the paint marks -----------------------------------------
const CAR=autos.sedan.w
for(const med of [0,MEDIAN]){
 const L=lanes(med), w=laneWidth(med)
 assert.deepEqual(L,laneOffsets(med),'the traffic and the paint are reading different lane tables')
 assert.equal(L.length,2,'two lanes each way')
 // each lane is the middle of its own slice of the carriageway: lane 0 from med to med+w, lane 1 beyond
 assert(Math.abs(L[0]-(med+w*.5))<1e-9&&Math.abs(L[1]-(med+w*1.5))<1e-9,'a lane middle is not in the middle of its lane')
 assert(Math.abs(med+2*w-H)<1e-9,'two lanes each way do not fill the carriageway: '+(med+2*w)+' against '+H)
 // AND A CAR FITS IN ONE WITH ROOM TO SPARE. The lower bound is the one that matters and it has not
 // moved: a lane narrower than 1.2 cars is a lane you cannot hold at speed.
 //
 // The UPPER bound was 1.8 cars - 3.85 m - which was "a lane and a half to a car", the taste of the
 // 3.30 m lane this road used to have. Robert changed that taste on Dec 30 2026: "make the lanes wider
 // like double the width". A lane is 4.95 m now, 2.31 cars, and the bound is 2.5 so that it is still a
 // bound - it goes red if the lane count is dropped from four to two and each lane becomes half a
 // carriageway, which would be a road with a line down the middle and nothing else to say.
 assert(w>CAR*1.2,'a lane is '+w.toFixed(2)+' m and a car is '+CAR+': too tight')
 assert(w<CAR*2.5,'a lane is '+w.toFixed(2)+' m - over 2.5 car widths, which is not a lane any more')
 // the kerb lane keeps the car off the kerb
 assert(L[1]+CAR/2<H-.2,'the kerb lane puts a car within 20 cm of the kerb')
 // and the two inner lanes do not meet in the middle
 assert(L[0]-CAR/2>med+.1,'a car in the inner lane crosses the middle of the road')
}

// --- 3. the divider: occasional, planted, DRIVEN THROUGH, and open at the junctions ---------------
{
 let roads=0,divided=0
 for(let i=-30;i<30;i++)for(let j=-30;j<30;j++){roads++;if(median(413,i,j,true))divided++}
 const share=divided/roads
 assert(share>.05&&share<.3,'dividers are on '+(share*100).toFixed(0)+'% of roads, which is not "occasional"')
 // a divider runs for a stretch, not for one chunk: walk one road and measure the runs
 const run=[];let last=null,len=0
 for(let j=-60;j<60;j++){const m=median(413,7,j,true);if(m===last)len++;else{if(last)run.push(len);last=m;len=1}}
 assert(run.length&&Math.max(...run)>=6,'the longest divided stretch is '+Math.max(...run,0)+' chunks: it flickers')
}
{
 // The planting, in the world. Narrowest vehicle in the game decides whether a gap is a gap.
 const narrowest=Math.min(...Object.values(autos).map(a=>a.w))
 let planted=0,worstGap=0,nearestJunction=99,painted=0,edges=0
 for(let i=-16;i<16;i++)for(let j=-16;j<16;j++){
  const b=generate(413,i,j)
  if(b.median)painted++
  for(const [bit,vertical] of [[8,true],[1,false]]){      // this chunk's own west and south edges
   // WHICH EDGE A BED BELONGS TO, asked as "which edge is it nearer" rather than "is it within 2 m
   // of this one". The 2 m band is what this used to be, and it was wrong for the same reason a
   // chunk's square is the wrong way to claim an effect (AUDIT.md): where the street lattice bends a
   // road, project() carries the beds along with it - measured across 40x40 chunks of seed 413, up
   // to 5.12 m off the chunk's nominal edge. The band silently DROPPED the bowed middle of a run and
   // then reported the beds it had dropped as a 12.27 m hole in the divider, on a run that is a
   // perfect 2.3 m pitch end to end. A false hole, in a check whose whole job is to find real ones.
   // Nearness is exact here and needs no number: the two runs are 48 m apart and the worst bow is 5.
   const beds=b.items.filter(o=>o.id?.includes('/med')&&(Math.abs(o.x-b.x)<Math.abs(o.y-b.y))===vertical)
   if(!(b.median&bit)){assert(!beds.length,'chunk '+i+','+j+' planted a divider on a road that has none');continue}
   edges++
   if(!beds.length)continue
   planted++
   // measured on the ground, between the beds themselves: where the lattice bends a road, stepping
   // along the chunk's own ruler is not stepping along the road
   const sorted=beds.slice().sort((p,q)=>(vertical?p.y-q.y:p.x-q.x))
   for(let k=1;k<sorted.length;k++)
    worstGap=Math.max(worstGap,Math.hypot(sorted[k].x-sorted[k-1].x,sorted[k].y-sorted[k-1].y)-beds[0].w)
   // ...and the opening at each end is measured to where the junction actually IS, which on a bent
   // street is not the chunk's nominal corner
   const ends=[project(413,b.x,b.y),project(413,b.x+(vertical?0:48),b.y+(vertical?48:0))]
   for(const [jx,jy] of ends)
    nearestJunction=Math.min(nearestJunction,...sorted.map(o=>Math.hypot(o.x-jx,o.y-jy)))
   // YOU DRIVE THROUGH A DIVIDER. This asserted the exact opposite until Robert asked for bushes you
   // can drive through - the specification changed, the check was not wrong - and the assertion is
   // worth keeping pointed the other way, because `block` is what decides whether game.js resolves a
   // contact against an item at all. Set it and going through a bush is a crash again: speed gone,
   // the car shoved sideways, the camera shaken. Nothing in a screenshot would tell you which of
   // those you were looking at, because a car that has just been stopped by a bush and a car that
   // has just driven through one are the same picture one frame later.
   for(const o of beds)assert(!o.block&&o.mat==='leaves',
    'a divider bed blocks the road: '+o.type+' mat '+o.mat+', block '+o.block)
  }
 }
 // HOW MANY DIVIDERS THERE ARE IS A FACT ABOUT THE WORLD, NOT ABOUT THE PLANTER (2026-12-31).
 //
 // This was `planted>40`, and 40 is not a property of city/curb.js at all: it is how many divided
 // chunk edges happen to fall inside a 32x32 window of seed 413. The zone re-lay of 3006bce moved
 // which chunks carry a median, the count went 45 -> 40, and the check went red by one on a commit
 // that had not been near the planting. Every painted divider was planted at both commits and on
 // five seeds - 45 of 45 and 40 of 40 at +-16, 376 of 376 and 372 of 372 at +-32, 557 of 557 over
 // seeds 413, 32, 7, 1234 and 99 - and `planted>40` would have failed on seed 32 (24 edges at +-16)
 // on every build in this repository's history. (AUDIT.md, "A sweep that picks its sites off the
 // world cannot tell you the world got better"; a count read off the world cannot tell you anything
 // about the code at all.)
 //
 // AND "EVERY PAINTED DIVIDER IS PLANTED" IS TRUE BY CONSTRUCTION, which was the first replacement
 // and had to be thrown away: planting() hands back the edges it could not fill and curb.js takes
 // those straight off the painted mask, so an unplanted painted divider cannot exist. Mutation-tested
 // by refusing to plant Old town at all - the check stayed perfectly green, which is exactly the
 // green light with nothing behind it AGENTS.md forbids.
 //
 // What IS about the planter is the share of the dividers THE ROAD LAYOUT ASKED FOR that it manages
 // to fill. curb.js now records the rest as b.medianDropped, so the question can be asked. Measured
 // over seeds 413, 32, 7, 1234 and 99 at +-16: 254 of 270 filled, 5.9% abandoned, worst single seed
 // 11.1% - abandoning some is correct and documented ("a guard post or an avenue is standing there").
 // The bound is 15%, picked from both ends: 2.5x the healthy figure, and the mutation above reads
 // about 28% because one zone's worth of edges is a quarter of the sweep. Five seeds rather than one
 // is what makes that gap exist; on seed 413 alone the same mutation reads 20.5% against 9.1% healthy
 // and there is no bound that separates them.
 const SEEDS=[413,32,7,1234,99]
 let asked=0,filled=0
 const fill=new Map()
 for(const sd of SEEDS)for(let i=-16;i<16;i++)for(let j=-16;j<16;j++){
  const b=sd===413?generate(413,i,j):generate(sd,i,j)
  for(const bit of [8,1]){
   if(!((b.median|b.medianDropped)&bit))continue
   asked++
   const z=fill.get(b.zone||'(no zone)')||fill.set(b.zone||'(no zone)',{a:0,f:0}).get(b.zone||'(no zone)')
   z.a++
   if(b.median&bit){filled++;z.f++}
  }
 }
 assert(edges>20,'only '+edges+' divided chunk edge(s) in 32x32 chunks of seed 413 - this sweep '
  +'found too few dividers to say anything about whether they get planted')
 assert(asked>200,'the road layout asked for only '+asked+' divided chunk edges across '+SEEDS.length
  +' seeds - too small a sample to put a share on')
 assert(filled/asked>.85,'the planting filled '+filled+' of the '+asked+' divided chunk edges the road '
  +'layout asked for across seeds '+SEEDS.join(', ')+' - '+(100*(1-filled/asked)).toFixed(1)+'% '
  +'abandoned against about 6% on a healthy build. An edge it cannot plant is taken off the painted '
  +'mask (curb.js planting(), all or nothing down one edge), so the road comes out as an ordinary one '
  +'and nothing in a screenshot says a divider was ever meant to be there. By zone, filled/asked: '
  +[...fill].sort((p,q)=>q[1].a-p[1].a).map(([z,v])=>z+' '+v.f+'/'+v.a).join(', '))
 assert(worstGap<narrowest,'there is a '+worstGap.toFixed(2)+' m hole in a divider and the narrowest vehicle is '
  +narrowest.toFixed(2)+' m: you could drive through it')
 // HOW CLOSE THE PLANTING COMES TO A JUNCTION, against the junction rather than against 7 and 14. The
 // mouth of the crossing street is H deep, so a bush nearer than H is a bush standing in the junction,
 // and one more than 4 m past it leaves a gap rather than an opening. At the old 6.6 m carriageway the
 // planting came to 8.8 m and both of the old numbers happened to be right; on the 19.8 m carriageway
 // 8.8 m is 1.1 m INSIDE the junction and `>7` was still perfectly happy with it. This caught exactly
 // that, and city/curb.js now reads the run off city/roads.js markRun() instead of restating it.
 assert(nearestJunction>H,'a divider comes within '+nearestJunction.toFixed(1)+' m of a junction whose '
  +'mouth is '+H+' m deep: it is planted in the junction and nothing could turn')
 assert(nearestJunction<H+4,'the divider stops '+nearestJunction.toFixed(1)+' m out, more than 4 m past '
  +'the '+H+' m junction mouth, which is a gap rather than an opening')
 console.log('lanes: carriageway '+ROAD.toFixed(1)+' m, four lanes of '+laneWidth(0).toFixed(2)+' m at '
  +lanes(0).map(v=>v.toFixed(2)).join(' and ')+' m either side of the middle; divided roads '
  +laneWidth(MEDIAN).toFixed(2)+' m at '+lanes(MEDIAN).map(v=>v.toFixed(2)).join(' and ')
  +'; '+planted+' of '+edges+' divided chunk edges planted on seed 413 and '+filled+' of the '
  +asked+' the layout asked for across '+SEEDS.length+' seeds, widest hole '+worstGap.toFixed(2)+' m, nearest junction '
  +nearestJunction.toFixed(1)+' m, '+painted+' chunks painted with one')
}

// --- 4. a car gives up the kerb lane for what is parked in it, and takes it back afterwards --------
//
// THIS IS THE ONE THAT MATTERS. Before four lanes, traffic drove at 2.7 m and parked cars sit at 5.39,
// so they never met. The kerb lane's middle is 4.95, which is straight through them - so either the
// traffic looks ahead and moves over, or every town street fills up with rear-end collisions. There is
// nothing to see in a screenshot here: a car that is about to hit a parked car looks exactly like one
// that is not, until it does.
{
 const {Traffic}=await import('../city/traffic.js')
 const {car}=await import('../city/physics.js')
 const seed=413, X=0, med=median(seed,0,0,true)?MEDIAN:0, L=lanes(med)
 const parked={type:'curbCar',block:true,gone:false,x:X+5.39,y:80,w:2.14,l:4.49}
 const world={seed,chunks:new Map(),junctions:new Map(),surface:()=>'road',clear:()=>true,sites:null,
  near:(x,y,r)=>!parked.gone&&Math.abs(x-parked.x)<r+2.4&&Math.abs(y-parked.y)<r+3.3?[parked]:[]}
 const g={seed,world,t:0,hour:13,cars:[],players:[],bodies:[],nearest:a=>a}
 const ai=Object.assign(Object.create(Traffic.prototype),{g,r:()=>.5})
 const a=car(1,'traffic','sedan',X+L[1],8,0,12)
 a.preferred=12;a.driver='commuter'
 g.cars.push(a)
 ai.route(a)
 const want=[]
 for(let k=0;k<140;k++){
  g.t=k*.25; a.y=8+k*.8
  a.destination={x:X,y:4000};a.tripAttempt=a.attempts    // straight on at every junction
  want.push({y:a.y,off:ai.civil(a).x-X,lane:a.laneIx,dir:a.dir})
 }
 assert(want.every(p=>p.dir===0),'the car turned off the road instead of driving up it')
 const near=p=>Math.abs(p.y-parked.y)<6          // level with it, where a kerb-lane car would hit it
 const approach=want.filter(p=>p.y>parked.y-20&&p.y<parked.y-6)
 const past=want.filter(p=>p.y>parked.y+12)
 assert(approach.length>6&&past.length>6,'the run did not cover the approach and the road past the parked car')
 assert(want.filter(near).every(p=>Math.abs(p.off-L[0])<.001),
  'level with a parked car the goal was '+want.filter(near).map(p=>p.off.toFixed(2)).join(',')+', not the inner lane at '+L[0])
 assert(approach.some(p=>Math.abs(p.off-L[0])<.001),'the car never moved out on the approach')
 assert(past.every(p=>Math.abs(p.off-L[1])<.001),
  'past the parked car the goal was '+past.map(p=>p.off.toFixed(2)).join(',')+', not the kerb lane at '+L[1])
 // and with nothing parked there at all it stays in the kerb lane the whole way
 parked.gone=true
 const b=car(2,'traffic','sedan',X+L[1],8,0,12)
 b.preferred=12;b.driver='commuter';g.cars.push(b)
 ai.route(b)
 let out=0
 for(let k=0;k<140;k++){g.t=k*.25;b.y=8+k*.8;b.destination={x:X,y:4000};b.tripAttempt=b.attempts
  if(Math.abs(ai.civil(b).x-X-L[1])>.001)out++}
 assert(!out,'a car pulled out of the kerb lane '+out+' times on an empty road')
 console.log('lanes: the kerb lane is given up for a parked car over '+approach.length
  +' decisions and taken back over '+past.length+', and held all the way down an empty road')
}
