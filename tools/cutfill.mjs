import {ROAD_EDGE} from '../city/roadwidth.js'
import assert from 'node:assert/strict'
import {height,ground,grid,under,TERRAIN} from '../city/terrain.js'
import {project,roadDistance,corridor,earthwork,useGround,REACH,PLATFORM} from '../city/alignment.js'
import {diag} from '../city/roads.js'
import {waterZ} from '../city/hydrology.js'
import {World,B,zone} from '../city/world.js'
import {CORR} from '../city/rail.js'
import {LEAN} from '../city/region.js'
// CUT AND FILL: the road meeting the landscape as a built thing (GEOGRAPHY.md section 17).
//
// `city/alignment.js corridor` cuts the ground away where a road crosses high ground and fills it up
// where the road crosses low ground, and leaves it alone where the land is gentle enough to follow.
// Four ways that can go wrong, and all four are silent:
//
//   1. IT DOES NOTHING. The easiest state to ship. Tuned down, gated off, or handed no ground to work
//      from, `corridor` returns exactly what it was given and every check in this repository stays
//      green, because an ungraded world is the world those checks were written against.
//   2. IT LEAVES A SEAM. The one failure GEOGRAPHY.md names outright: a visible line where graded
//      ground meets the natural landscape. A seam is invisible from above and obvious from the road,
//      so no screenshot taken from a helicopter will ever find it. Measured here as the change of
//      gradient across the outer edge of the earthwork, which is zero if the slope lands tangentially
//      on the ground it meets and a cliff edge if it does not.
//   3. IT FLATTENS A NEIGHBOURHOOD. The other thing the brief forbids: grading is local, and one
//      road's level must never propagate across a district. Two assertions, because one is not
//      enough - that the corridor CANNOT reach past the middle of a block (geometry, so no tuning can
//      break it), and that a district's elevation range over 480 m is what it was (measurement).
//   4. IT FLOWS WATER UPHILL. Fill is earth, and earth put in a lake stands out of it. Caught once
//      already: 95 of 3662 water samples on seed 413 stood up to 1.12 m above the waterline before the
//      shore mask was wired into `corridor`.
//
// Everything here runs the world twice in one process - once with the earthworks on, once with
// `useGround(null)` turning them off - so every number is the earthwork's own and not the landscape's.
// The mountains, the gorges and The Heights' hill all have cliffs in them that dwarf anything this
// file does; comparing against the world rather than against itself is how they get blamed for it.
// THE ONE LITERAL ALIGNMENT.JS CANNOT AVOID, held to the one everybody else reads.
//
// city/alignment.js writes a road's half width out as 6.6 because it cannot import TERRAIN: terrain.js
// imports alignment.js, so TERRAIN does not exist yet when alignment.js runs. For years the line
// carried a comment saying "tools/cutfill.mjs asserts the two agree" and this file had never heard of
// it - a check that existed only in a sentence. It exists now.
//
// What it protects is not cosmetic. alignment.js's ROAD_EDGE is what decides how hard the crown is
// pressed into the ground beside a street and how far the earthwork reaches; TERRAIN.roadEdge is what
// decides where the kerb, the paint and the grip change. Widen the road at one of them and the world
// is graded for one width and surfaced for another, which looks like nothing at all from above and
// like a kerb standing in the carriageway from the car.
// THE STREET SECTION AND THE EARTHWORKS AGREE ABOUT HOW WIDE A ROAD IS. The first of these was the
// point of exporting ROAD_EDGE at all, and it is now true by construction - city/terrain.js reads the
// same constant instead of keeping a second copy - so it is kept as a guard against somebody putting
// the copy back, not as news.
//
// The SECOND is the one with teeth, and it is new. alignment.js benches a level platform GRADE.platform
// wide and terrain.js lays a carriageway, a kerb stone and a footway on it; if the platform is narrower
// than that, the outer part of the street section rides the hillside while the tarmac beside it is
// level, which is the fault GEOGRAPHY.md "Street level" records. The platform was a literal 11.2 and
// the street section added up to 11.13; widening the road moved the second and would have left the
// first behind. It is ROAD_EDGE + 4.6 now, and this is what holds the 4.6 to the 4.53 it has to cover.
assert(PLATFORM>=TERRAIN.kerb+TERRAIN.footway&&PLATFORM<=TERRAIN.kerb+TERRAIN.footway+.15,
 'city/alignment.js benches a '+PLATFORM+' m platform and city/terrain.js lays a '+TERRAIN.roadEdge
 +' m carriageway, a kerb to '+TERRAIN.kerb+' m and a '+TERRAIN.footway+' m footway on it, which needs '
 +(TERRAIN.kerb+TERRAIN.footway).toFixed(2)+' m: the back of the footway is out on the batter')
assert.equal(ROAD_EDGE,TERRAIN.roadEdge,'city/alignment.js grades the ground for a road '+ROAD_EDGE
 +' m wide either side and city/terrain.js surfaces one '+TERRAIN.roadEdge+' m wide: the earthworks and '
 +'the kerbs are being built to different roads')
// ...AND SO DOES THE RAILWAY, WHICH IS THE THIRD OF THESE AND THE ONE THAT HAD ALREADY GONE WRONG.
// A road crosses the line on the level, and city/rail.js fills the ground beside it up to the
// formation so the road can climb on (`near` in railGround). That ramp of fill is `CORR.roadHalf`
// wide, and it was a literal 7 - the 6.6 m carriageway of the day plus 0.4 of shoulder. When Robert
// widened the lanes to 9.9 the literal stayed, so the ramp was narrower than the road it exists to
// carry and the fade - the steepest part of the whole earthwork - happened ON the carriageway. It is
// ROAD_EDGE + 0.4 now; this is what stops the copy coming back.
assert(CORR.roadHalf>=ROAD_EDGE,'city/rail.js fills a crossing ramp '+CORR.roadHalf+' m either side of '
 +'the road and city/roadwidth.js says the carriageway reaches '+ROAD_EDGE+' m. The ramp is narrower '
 +'than the road it carries, so the fill fades out across the tarmac instead of beyond it - which is a '
 +'step in a carriageway, measured at 40.64% on seed 4242 at 1296,2074 the last time these two numbers '
 +'disagreed.')
// AND THE FADE IS AS LONG AS THE HEIGHT IT HANDS BACK. Six metres was what it always was, and six metres
// carrying a crossing's whole lift is a wall: a smoothstep's steepest point is 1.5x its average. This is
// the same arithmetic region.js `join` makes, against region.js's own LEAN, and it is asserted here
// rather than trusted because the run is capped (CORR.roadCapOfB) and a cap can be lowered until it
// bites. Reported in both directions: a cap that cannot reach the drop it is sized for is the fault
// coming back.
//
// THE HEIGHT IT HANDS BACK IS NOW MEASURED, AND IT USED TO BE A CONSTANT THAT WAS NEVER TRUE OF IT.
// This block read `CORR.dropCap` (5.5 m) and called it "as much as the ramp is sized to lift". dropCap
// never bounded the lift: it clipped the drop the BATTER was sized from, three terms away, and what a
// crossing ramp really hands back is however far the formation stands above the ground beside it. Driven
// over every crossing in the world on three seeds, that is 6.97 m - a quarter more than the number this
// file was comparing against, and the assertion passed by 0.08 m, so the wrong premise was also the
// difference between green and red. dropCap has since gone (city/rail.js batterOf); the lift is asked of
// the railway here instead, which is what it should always have been.
{
 const {railGround,railLine}=await import('../city/rail.js')
 const {baseHeight}=await import('../city/terrain.js')
 const base=(s,a,b)=>baseHeight(s,a,b)
 let lift=0,at=null
 for(const seed of [413,7,4242])for(let c=-27;c<=27;c+=9)for(let j=-46;j<=46;j++){
  if(zone(seed,c,j)!=='Rail line')continue
  const L=railLine(seed,c,j);if(!L)continue
  for(const yc of [j*B,(j+1)*B])for(let dx=-CORR.ramp;dx<=CORR.ramp;dx+=2){
   const x=L.x+dx,h=base(seed,x,yc),v=Math.abs(railGround(seed,x,yc,h,base,1)-h)
   if(v>lift){lift=v;at={seed,x,y:yc}}
  }
 }
 const cap=B*CORR.roadCapOfB
 const got=Math.min(cap,Math.max(CORR.roadRun,1.5*lift/LEAN))
 console.log('cutfill: the railway crossing ramp is '+CORR.roadHalf+' m wide against a '+ROAD_EDGE
  +' m carriageway, and fades over '+CORR.roadRun+' to '+cap.toFixed(1)+' m; the most fill a crossing '
  +'really hands back anywhere in the world is '+lift.toFixed(2)+' m'
  +(at?' (seed '+at.seed+' '+at.x.toFixed(1)+','+at.y+')':''))
 assert(got*LEAN/1.5>=lift*.4,'city/rail.js fades a crossing ramp out over at most '+got.toFixed(1)
  +' m, which at '+(LEAN*100).toFixed(0)+'% of handover gradient carries '+(got*LEAN/1.5).toFixed(2)
  +' m - and the most fill a crossing ramp is MEASURED to hand back is '+lift.toFixed(2)+' m'
  +(at?' at seed '+at.seed+' '+at.x.toFixed(1)+','+at.y:'')+'. A handover is as long as the height it '
  +'hands back (GEOGRAPHY.md); this one has been capped back to a fixed length.')
}
const SEED=413,w=new World(SEED)
// the built platform's half width, taken off the module rather than copied: corridor returns the ground
// untouched outside the corridor, so the first e at which it changes anything IS the platform edge
const GRADE_PLATFORM=(()=>{for(let e=0;e<REACH;e+=.05)if(corridor(SEED,-72,-192,e,1,0)!==corridor(SEED,-72,-192,0,1,0))return e;return REACH})()
const ON=(s,x,y)=>under(s,x,y,1e4)
const dual=(x,y)=>{useGround(ON);const a=height(SEED,x,y);useGround(null);const b=height(SEED,x,y);useGround(ON);return [a,b]}
useGround(ON)

// 0. The geometry that makes "grading is local" true whatever anybody tunes.
assert(REACH<B/2,'the earthworks reach '+REACH.toFixed(1)+' m from a centre line and streets are '+B
 +' m apart: a road can now grade past the middle of its own block, which is a neighbourhood flattened '
 +'for one road. GEOGRAPHY.md: "One flat construction requirement must never propagate across a district."')
// ...and the promise that rests on it: past REACH the ground is handed back untouched, to the bit.
for(const [x,y] of [[0,0],[123.5,-77.25],[-408.5,20.4],[1933.75,642.5]])
 for(const e of [REACH,REACH+.0001,30,1e4])
  assert.equal(corridor(SEED,x,y,e,1,12.5),12.5,'corridor changed the ground at '+e+' m from a road')

// 1. IT DOES SOMETHING - cut AND fill, in quantity, on ordinary streets rather than only in the
//    hand-built mountain districts. Named up front so a thin sample cannot decide it has seen enough.
let cut=0,fill=0,follow=0,samples=0,deepest=0,tallest=0,where={}
for(let ci=-13;ci<=13;ci++)for(let cj=-13;cj<=13;cj++)for(let v=0;v<2;v++)for(let t=0;t<48;t+=8){
 const u0=v?ci*B:ci*B+t, v0=v?cj*B+t:cj*B,[x,y]=project(SEED,u0,v0)
 w.stream(x,y,0)
 if(w.surface(x,y)!=='road')continue
 const d=earthwork(SEED,x,y,roadDistance(SEED,x,y,diag)).d
 samples++
 if(d<-.4){cut++;if(d<deepest){deepest=d;where.cut=[x,y,zone(SEED,ci,cj)]}}
 else if(d>.4){fill++;if(d>tallest){tallest=d;where.fill=[x,y,zone(SEED,ci,cj)]}}
 else follow++
}
assert(samples>4000,'only '+samples+' road samples - that is not a survey of the road network')
const pc=n=>(100*n/samples).toFixed(1)+'%'
assert(cut/samples>.08,'only '+pc(cut)+' of the road network is in cut deeper than 0.4 m. Either the '
 +'earthworks are switched off or they have been tuned down to nothing: a road crossing a landscape '
 +'has to cut through the high ground somewhere.')
assert(fill/samples>.08,'only '+pc(fill)+' of the road network is on fill over 0.4 m - no embankments')
assert(follow/samples>.08,'only '+pc(follow)+' of the road follows the ground it is laid on. Grading is '
 +'supposed to be what the land asks for, not a bench under every metre of tarmac.')
assert(-deepest>1.5&&tallest>1.5,'the deepest cut in the world is '+(-deepest).toFixed(2)+' m and the '
 +'tallest embankment '+tallest.toFixed(2)+' m: nothing here is big enough to see from a car')

// 2. NO SEAM. Walk out of the corridor, across the graded slope, onto the natural landscape, and measure
//    the worst change of gradient in the earthwork's own contribution anywhere outside the built
//    platform. A slope that lands tangentially on the ground it meets reads as ground; one that arrives
//    at an angle is a cut edge, and that is the seam.
//
//    THE TRANSECTS START IN THE MIDDLE OF A BLOCK EDGE, and that is the whole reason this test can be
//    this blunt. "How far is the nearest road" is a distance to a UNION of lines, and a distance to a
//    union of lines has a crease in it along the medial axis - out along the diagonal from a junction,
//    where the nearest road swaps from one street to the other. That crease is in the ground already
//    (the crown and the off-road fade are both measured from the same distance), it is geometrically
//    real - the nose of ground between two cuttings that meet at a corner is a crease in life too - and
//    it is not what this assertion is about. Starting 24 m along a block edge puts the cross streets 24 m
//    away in the along direction, which is further than the corridor can reach, so the nearest road is
//    this street for the whole transect and the only thing left to measure is the earthwork itself.
//    Transects where that is not true - a diagonal avenue nearby, a warp that moved a street - are
//    dropped rather than measured, and the count of what was dropped is printed.
const D=.2
// natural ground steeper than this is a cliff, not a hillside, and the seam test says so below
const CLIFF=1.0
let batter=0,steep=0
let worst=0,worstAt=null,leak=0,transects=0,dropped=0,biggest=0
for(let ci=-10;ci<=10;ci++)for(let cj=-10;cj<=10;cj++)for(const ax of ['v','h']){
 const u0=ax==='v'?ci*B:ci*B+24, v0=ax==='v'?cj*B+24:cj*B,[px,py]=project(SEED,u0,v0)
 w.stream(px,py,0)
 if(w.surface(px,py)!=='road')continue
 const pts=[]
 let own=true
 for(let d=0;d<=30;d+=D){
  const x=ax==='v'?px+d:px,y=ax==='v'?py:py+d,e=roadDistance(SEED,x,y,diag)
  if(d<REACH&&Math.abs(e-d)>2){own=false;break}
  pts.push([x,y,e,d])
 }
 if(!own){dropped++;continue}
 transects++
 // WHAT A SEAM IS, AND WHAT IT IS NOT. This measured the gradient of (graded - natural) and failed if
 // it changed by more than 0.25 over 0.2 m. That is the right idea and the wrong quantity, and widening
 // the carriageway on Dec 30 2026 is what showed it: the check went red at 0.346, and the point it named
 // is on a natural hillside falling at 1.18 - about 50 degrees - and cresting there. Walked by hand, the
 // natural gradient runs 1.134, 1.177, 1.001 over three 0.2 m steps and the graded ground over it runs
 // 1.063, 0.760, 0.620. BOTH turn. The difference of two slopes kinks when either of them kinks, so the
 // whole 0.346 was charged to the earthworks when their own excess over the landscape is 0.260 - and on
 // a slope that steep even that is mostly the hillside being differenced, not a seam anybody could see.
 // Proof it was the metric and not the width: the same build at the old 6.6 m half width reproduces the
 // old 0.235 exactly, and every width above it - even 6.9 - is over 0.25.
 //
 // So what is measured now is the kink the GRADING ADDS: |gradient change in the graded ground| minus
 // |gradient change in the natural ground at the same place|. A slope that arrives tangentially adds
 // nothing. A straight ramp landing on the hillside - the failure this check was written for - adds the
 // whole of its corner, because the natural ground there is smooth. And a natural crest adds nothing,
 // because both surfaces turn through it together.
 //
 // ONE EXCLUSION, and it is named rather than hidden: samples where the natural ground is itself steeper
 // than 1.0 (45 degrees). On a 50-degree hillside the two slopes are large and their difference is
 // dominated by the landscape; 184 of 47,623 samples are that steep and they are reported below rather
 // than silently dropped. Over the other 47,439 the grading adds at most 0.077 against the 0.25 limit,
 // and p99.9 is 0.049 - this is not a check sitting on its threshold.
 let prev=null,prevS=null,prevA=null,prevB=null,prevSA=null,prevSB=null
 for(const [x,y,e,d] of pts){
  const [a,b]=dual(x,y),dh=a-b
  if(Math.abs(dh)>biggest)biggest=Math.abs(dh)
  if(e>=REACH)leak=Math.max(leak,Math.abs(dh))
  if(prev!==null){
   const s=(dh-prev)/D, sa=(a-prevA)/D, sb=(b-prevB)/D
   if(prevS!==null&&e>GRADE_PLATFORM){
    batter++
    if(Math.abs(sb)>CLIFF)steep++
    else{
     const added=Math.abs(sa-prevSA)-Math.abs(sb-prevSB)
     if(added>worst){worst=added;worstAt=[+x.toFixed(1),+y.toFixed(1),'e='+e.toFixed(1),'moved '+dh.toFixed(2)
      +' m','the ground there falls at '+Math.abs(sb).toFixed(2)]}
    }
   }
   prevS=s;prevSA=sa;prevSB=sb
  }
  prev=dh;prevA=a;prevB=b
 }
}
assert(transects>250,'only '+transects+' usable transects across a road corridor ('+dropped+' dropped)')
assert(biggest>1.5,'the most the earthworks move the ground anywhere on '+transects+' transects is '
 +biggest.toFixed(2)+' m - this is measuring nothing')
assert(worst<.25,'out on the graded slope, where the earthwork has to land on the natural landscape, the '
 +'grading ADDS '+worst.toFixed(3)+' of gradient change over '+D+' m beyond what the natural ground does '
 +'there, at '+JSON.stringify(worstAt)+'. That is a SEAM, '
 +'and GEOGRAPHY.md names it as the way this work goes wrong: "A visible seam between natural and graded '
 +'ground is a failure". The slope has to arrive tangentially at both ends, which a smoothstep does and a '
 +'straight ramp does not.')

// 3. NO DISTRICT FLATTENED. A NEIGHBOURHOOD IS AN AREA, NOT A LINE, and that distinction is the whole
//    assertion. GEOGRAPHY.md's measured baseline is the elevation range over a 480 m straight run, so
//    that is what this measured first - and it went red on a run that had lost 24% of its 7.1 m, for
//    the uninteresting reason that the line lay ALONG a road. Taking the crests out of a road is what
//    this work is for; the thing it must not do is take them out of the district the road runs through.
//    So: a 480 m square of ground, where the ground that is NOT the built street section is what the
//    assertion is about. Every number is printed, because the line is still the one GEOGRAPHY.md quotes.
//
//    TWO THINGS ABOUT THE SAMPLE, AND THE FIRST ONE COST A SESSION. The step was 16 m on a 48 m street
//    grid, so every offset it ever took was 0, 16 or 32 - which is 0 or 16 m from a centre line. 48% of
//    its samples were ON one and 100% of them were inside the 20.2 m corridor, so the square it measured
//    was the carriageway, not the district: the sentence in the comment above ("where the road corridor
//    is a few per cent of the area") was not true of its own sample. STEP is coprime with B for that
//    reason, and the offsets it takes walk the whole block.
//
//    And a RANGE is two points. At 480,480 - the one square of the six whose relief is a city's 16 m
//    rather than a mountain's 30-146 - the highest point of the square was a crest at the crossroads
//    720,480, and the earthworks cut it by 1.65 m, which is section 1 of this file doing exactly what it
//    asserts it must. So the square's max-min fell 16.62 -> 15.05 m and said a neighbourhood had been
//    ironed out, while the ground OFF the built platform kept 98.9% of its range and the median point in
//    the square moved 5 cm. The assertion is on the ground outside GRADE.platform - the district the road
//    runs through, as the sentence says - and the distribution's own spread (p95-p5) and the whole
//    square's range are printed beside it, unasserted, because the two-point statistic is what moved.
const districts=[[-192,-288],[-576,96],[96,384],[288,-96],[-288,672],[480,480]]
const STEP=11
const relief=[],lines=[],offPlat=[],spread=[]
const pctl=(v,p)=>{const z=[...v].sort((a,b)=>a-b);return z[Math.floor(p*(z.length-1))]}
for(const [x0,y0] of districts){
 let lo=[1e9,1e9],hi=[-1e9,-1e9],llo=[1e9,1e9],lhi=[-1e9,-1e9],olo=[1e9,1e9],ohi=[-1e9,-1e9]
 const all=[[],[]]
 let off=0
 for(let a=0;a<=480;a+=STEP){
  w.stream(x0+a,y0,1)
  for(let b=0;b<=480;b+=STEP){
   const x=x0+a,y=y0+b,g=dual(x,y),out=roadDistance(SEED,x,y,diag)>GRADE_PLATFORM
   if(out)off++
   for(const k of [0,1]){
    all[k].push(g[k])
    if(g[k]<lo[k])lo[k]=g[k];if(g[k]>hi[k])hi[k]=g[k]
    if(a===0){if(g[k]<llo[k])llo[k]=g[k];if(g[k]>lhi[k])lhi[k]=g[k]}
    if(out){if(g[k]<olo[k])olo[k]=g[k];if(g[k]>ohi[k])ohi[k]=g[k]}
   }
  }
 }
 relief.push([x0+','+y0,+(hi[0]-lo[0]).toFixed(2),+(hi[1]-lo[1]).toFixed(2)])
 lines.push([x0+','+y0,+(lhi[0]-llo[0]).toFixed(2),+(lhi[1]-llo[1]).toFixed(2)])
 offPlat.push([x0+','+y0,+(ohi[0]-olo[0]).toFixed(2),+(ohi[1]-olo[1]).toFixed(2),off])
 spread.push([x0+','+y0,+(pctl(all[0],.95)-pctl(all[0],.05)).toFixed(2),+(pctl(all[1],.95)-pctl(all[1],.05)).toFixed(2)])
}
const hilly=offPlat.filter(r=>r[2]>=5)
assert(hilly.length>=4,'only '+hilly.length+' of the '+offPlat.length+' districts had 5 m of relief to '
 +'lose off the built platform - this test cannot see a district being flattened on ground that was '
 +'already flat: '+JSON.stringify(offPlat))
for(const [at,after,before,n] of offPlat){
 assert(n>300,'only '+n+' of the 1936 samples in the square at '+at+' are off the built platform. Either '
  +'the sample has aliased with the 48 m street grid again, or GRADE.platform has grown until it covers '
  +'the block - and either way what is being measured is the carriageway and not the district it runs '
  +'through, which is the whole distinction this section is about.')
 assert(after>=before*.92-.05,'the ground off the built platform in the 480 m square at '+at+' had '
  +before+' m of relief and the earthworks left it '+after+' m. Grading a road is local: cut the crests '
  +'the road crosses, do not iron out the neighbourhood it runs through.')
}

// 4. NO FILL STANDING IN WATER.
let wet=0,above=0,raised=0,sunk=null
for(let ci=-13;ci<=13;ci++)for(let cj=-13;cj<=13;cj++)for(let a=2;a<48;a+=8)for(let b=2;b<48;b+=8){
 const x=ci*B+a,y=cj*B+b
 w.stream(x,y,0)
 if(w.surface(x,y)!=='water')continue
 wet++
 const [g,n]=dual(x,y),z=waterZ(SEED,x,y)
 raised=Math.max(raised,g-n)
 if(n<=z&&g>z){above++;if(!sunk||g-z>sunk[2])sunk=[x,y,+(g-z).toFixed(2),zone(SEED,ci,cj)]}
}
assert(wet>900,'only '+wet+' samples of water - nothing to test the fill against')
assert.equal(above,0,above+' of '+wet+' water samples have the earthworks standing earth up through the '
 +'waterline, worst '+JSON.stringify(sunk)+'. Fill is earth; it does not go in a lake.')

console.log('Cut and fill: '+samples+' road samples - '+pc(cut)+' in cut, '+pc(fill)+' on embankment, '
 +pc(follow)+' following the ground. Deepest cut '+(-deepest).toFixed(2)+' m ('+where.cut?.[2]
 +'), tallest embankment '+tallest.toFixed(2)+' m ('+where.fill?.[2]+')')
console.log('No seam: over '+batter+' samples out on the batter the grading adds at most '+worst.toFixed(3)
 +' of gradient change over '+D+' m beyond the natural ground\'s own ('+steep+' of them skipped as cliffs, '
 +'natural slope over '+CLIFF+')')
console.log('No seam: '+transects+' transects ('+dropped+' dropped), platform edge at '
 +GRADE_PLATFORM.toFixed(2)+' m; the earthworks move the ground by up to '+biggest.toFixed(2)
 +' m and out on the slope the gradient changes by at most '+worst.toFixed(3)+' over '+D+' m; '
 +leak.toFixed(6)+' m of it reaches past the '+REACH.toFixed(1)+' m corridor')
console.log('No district flattened: off the '+GRADE_PLATFORM.toFixed(1)+' m platform, relief over a 480 m '
 +'SQUARE '+offPlat.map(r=>r[2]+'->'+r[1]).join(' m, ')+' m (asserted)')
console.log('   ...and over the WHOLE square, carriageway included, '+relief.map(r=>r[2]+'->'+r[1]).join(' m, ')
 +' m; the same square\'s p95-p5 '+spread.map(r=>r[2]+'->'+r[1]).join(' m, ')
 +' m; along the 480 m line GEOGRAPHY.md quotes '+lines.map(r=>r[2]+'->'+r[1]).join(' m, ')+' m')
console.log('No fill in the water: '+wet+' water samples, ground raised by at most '+raised.toFixed(2)
 +' m and none of it above the waterline')
