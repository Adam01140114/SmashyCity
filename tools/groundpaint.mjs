#!/usr/bin/env node
// THE GROUND IS NOT A FLAT COLOUR, AND THE WATER DOES NOT MEET THE LAND ALONG A STRAIGHT LINE.
//
// Robert, twice: "lava and water and nature in general should feel alive, it should move and be 3d
// not just a lazy 2d plane", and a photograph of a lake whose shore was a dead-straight turquoise
// stripe. Hand Off/ALIVE.md measured both complaints and found two faults in city/ground.js:
//
//   * lakeGround's band() painted beach, foam, shallows and deep as rects running the FULL LENGTH
//     of a chunk edge. Every coast and every lake edge in the game was therefore rectilinear, and
//     water is in draw reach of 78.6% of chunks.
//   * landWash - 49.8% of all non-road ground, in 72% of chunks - laid its soil on an axis-aligned
//     lattice, so the soft ground of every city, town, rural, candy, medieval, windmill and bamboo
//     chunk read at the chase camera as rectangular colour blocks.
//
// Both were fixed by changing what is PAINTED, and a painted tile is the one thing in this game
// nothing else checks: tools/groundcover.mjs, kerbline.mjs and the rest all read the ITEMS standing
// on the ground. So this reads the pixels - in a real Chrome canvas, through city/ground.js itself
// at exactly the resolution city/third.js paints at (48 m at r=14, a 672x672 tile), because a
// hand-rolled rasteriser would only prove that my copy of the painter agrees with itself.
//
// It holds five things. The first four fail outright on the painter as it was; the fifth does not,
// and says so where it is defined - it is a floor against the ground going FLAT, which is a
// different and longer-lived question than whether a patch is a rectangle.
//
//  1. THE SHORE WANDERS - both of them. The sand/water boundary down a lake's edge varies by at
//     least SHORE_RANGE metres with a standard deviation of at least SHORE_SD, and the bay's
//     channel, which is a second painter in the same file and the water the game starts you beside,
//     wanders too. Straight bands score exactly zero on both.
//  2. NEITHER SHORE PASSES THE LINE THE CAR DRIVES ON. world.js lakeSurface() calls everything
//     within 13 m of the block edge sand and everything past it water; BAY puts the bay's water at
//     18.5 to 29.5 m across the chunk. The paint may retreat from those lines; it may NEVER advance
//     past them, or there is painted beach you sink in.
//  3. THE SHORE JOINS ITSELF, AND IT JOINS ITS NEIGHBOURS. Two separate things, and the second one
//     caught me writing a test that proved the first and claimed the second:
//       - the offset has the chunk's own 48 m period, so the far end of a tile is where the near
//         end started. Any term that is not a whole harmonic of 2*pi/48 breaks this.
//       - EVERY edge in the world starts at the SAME depth. The sets of harmonics differ per side
//         and per chunk wear, so two neighbouring chunks only meet without a step because every set
//         is a pure sine - value zero at t=0 - and the inland bias then puts every one of them at
//         exactly the same place there. Put a phase on one harmonic and the periodicity is still
//         perfect while every coast in the game gains a step at every chunk boundary where the
//         wear changes. That is what the spread below measures.
//  4. THE CHANNEL MEETS ITS BRIDGE at the width the bridge was built for, at both ends of its run.
//  5. THE SOFT GROUND IS NOT ONE COLOUR. Over the block inside the kerb line, the share of
//     horizontally adjacent pixel pairs that differ stays above a floor. The floor is per painter
//     family and every family is listed: a zone whose painter has no entry FAILS, because ground
//     nobody measures is ground that can go flat again. Removing landWash altogether trips this;
//     putting its rectangles back does NOT, and the note on the floors says why.
//
// It needs a browser, which the rest of tools/ mostly does not. There is no way round that: the
// question is what Chrome's canvas draws, and nothing else can answer it.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {open,serve,until} from './cdp.mjs'
import {CH} from '../city/channels.js'
const ROOT=path.join(path.dirname(new URL(import.meta.url).pathname),'..')

const SHORE_RANGE=1.2     // m, peak to trough of the sand/water line down one chunk edge
const SHORE_SD=.32        // m
const PHYSICS_SAND=13     // world.js lakeSurface(): sand within 13 m of the block edge, water past it
const JOIN_TOL=.25        // m, how far the shore at one end of a tile may be from the shore at the other

// WHAT EACH FAMILY OF SOFT GROUND HAS TO SCORE: the share of horizontally adjacent pixel pairs that
// differ, over the soft ground inside the block. Every number was MEASURED on seed 413 and then cut
// by about a quarter, because a floor set at the measured value fails on the next honest tweak and
// a floor of zero is not a floor. The family is the PAINTER, read off the lot exactly as ground()'s
// own dispatch reads it; a zone whose painter has no entry here fails rather than passes.
const FLOOR={
 street:   .029, desert: .083, snow:     .043, windmill: .051, volcano: .043,
 candy:    .041, military:.052, medieval: .056, bamboo:   .064, airfield:.063,
}
// For the record, because the next person to touch this will want to know whether a number moved:
// measured on seed 413 the day this landed, the worst zone in each family scored
//   street 3.8  desert 11.0  snow 5.7  windmill 6.8  volcano 5.7
//   candy  5.5  military 6.9  medieval 7.4  bamboo 8.5  airfield 8.4
// and the floors above are a quarter below each of those. Before Step 7 replaced the lattice the
// same zones scored 3.8 / 8.9 / 5.2 / 4.2 / 4.5 / 4.3 / 5.5 / 5.2 / 6.6 / 5.2, so these floors are
// a guard against the ground going FLAT - which is what they say - and not a proof that the
// patches are still irregular. Nothing here can tell a circle from a square; what it can tell is
// one colour from five, and that is the complaint it was written for. The shore tests above are
// the ones that fail outright on the painter as it was.
// The painters NOT measured, and why - ALIVE.md 1.7 measured the scenic region painters at 100% one
// colour and 780-1102 ground-cover boxes a chunk, photographed them as a furnished forest floor,
// and concluded that painting them would be invisible work. They are left out BY WHICH PAINTER
// DRAWS THEM, read off the lot the way city/ground.js's own dispatch reads it - never by a test on
// the zone's NAME. A name test is how "Lollipop forest" ended up dressed as a wood (ALIVE.md 1.5).
const SKIP=new Set(['scenic','water'])
// every zone this sweep must actually reach, so a sweep that quietly stops finding the world cannot
// pass by measuring six chunks
const MUST=['Downtown','Old town','Pine forest','Lollipop forest','Lava fields','Ash plains',
 'Dune sea','Snowy pines','Tulip fields','Fields','Bamboo grove','Army base','Orchards']

const lab=`<!doctype html><meta charset=utf8><body><script type=module>
import {ground} from '/city/ground.js'
import {World,B,zone} from '/city/world.js'
import {TERRAIN} from '/city/terrain.js'
import {CH} from '/city/channels.js'
import {fillSpan} from '/tools/channel.mjs'
const SEED=413
const w=new World(SEED)
const want=null   // every zone the sweep meets; what is measured is decided by its PAINTER
const lots=new Map()      // zone name -> a lot
const lakes=[]            // lake/ocean edge lots, with which sides they paint
const seen=new Map()
// NEAREST the origin, not first in sweep order: the first chunk a j-outer loop meets is in the far
// corner of the sweep, where a 3x3 lake can be half outside it and streaming finds no lake at all.
// That is how this check first reported "no coast on seed 413" on a world full of coast.
for(let j=-70;j<=70;j++)for(let i=-70;i<=70;i++){const z=zone(SEED,i,j),d=i*i+j*j
 const a=seen.get(z)||[];a.push([i,j,d]);a.sort((p,q)=>p[2]-q[2]);if(a.length>7)a.pop();seen.set(z,a)}
// A PLAIN CHUNK OF THE ZONE, not merely the nearest one. The nearest West End chunk carries a
// multi-storey car park, whose pad is a flat fill over EXACTLY the 9-39 m square this measures, so
// the first run of this check reported West End as 0% varied - a true statement about a car park
// and nothing at all about West End's ground. Six candidates are tried and the first with nothing
// built over the whole block is kept.
for(const [z,cands] of seen){
 let fallback=null
 for(const [i,j] of cands){
  w.stream(i*B,j*B,0);const b=w.at(i*B,j*B);if(!b||b.lake)continue
  fallback=fallback||b
  if(!b.landmark&&!b.court&&!b.site&&!b.secret&&!b.over&&!b.trail&&!b.vines){fallback=b;break}
 }
 if(fallback&&!lots.has(fallback.zone))lots.set(fallback.zone,fallback)
}
// The coast is found by its OWN property rather than by a zone name: anything the painter sends to
// lakeGround has lot.lake, whatever world.js decided to call the district. zone() is cheap and
// stream() is not, so only the water districts are built.
const WET=new Set(['Lake','The Sound','Open ocean'])
const cand=[]
for(let j=-40;j<=40;j++)for(let i=-40;i<=40;i++)if(WET.has(zone(SEED,i,j)))cand.push([i,j,i*i+j*j])
cand.sort((p,q)=>p[2]-q[2])
for(const [i,j] of cand){
 if(lakes.length>=12)break
 w.stream(i*B,j*B,0);const b=w.at(i*B,j*B);if(!b||!b.lake||b.lake.island)continue
 const sides=[[b.lake.ci===0,'w'],[b.lake.ci===2,'e'],[b.lake.cj===0,'s'],[b.lake.cj===2,'n']].filter(s=>s[0]).map(s=>s[1])
 // ONE SIDE ONLY. A corner chunk paints two of these at right angles, and the second one's road
 // band lies across the first one's last six metres - 97 of 672 rows with no beach in them at all,
 // which is a measurement of the other side of the chunk and not of this shore. The corner is not
 // left unchecked by this: what makes the two arms meet cleanly is that the offset is the same at
 // both ends of a tile, and that is exactly what the join test below measures on a clean edge.
 if(sides.length!==1)continue
 if(lakes.some(l=>l.key===(b.key||b.zone)&&l.sides.join()===sides.join()))continue
 lakes.push({lot:b,sides,zone:b.zone,cliffs:!!b.cliffs,key:b.key||b.zone})
}
const R=14, N=48*R
const paint=b=>{
 const el=document.createElement('canvas');el.width=el.height=N
 const c=el.getContext('2d',{willReadFrequently:true});c.setTransform(R,0,0,R,0,0)
 ground(c,b,true)
 return c.getImageData(0,0,N,N).data
}
window.__zones=[...lots.keys()]
window.__lakes=lakes.map((l,n)=>({n,zone:l.zone,sides:l.sides,cliffs:l.cliffs,key:l.key}))
// HOW VARIED THE SOFT GROUND IS, over the block inside the kerb line only - the carriageway, the
// footway and the verge are not what this is about and a road SHOULD be flat.
window.__spread=name=>{
 const b=lots.get(name);if(!b)return null
 const d=paint(b)
 // THREE-METRE CELLS, AND THE FLAT ONES THROWN AWAY. Averaged over the whole block, a chunk with a
 // canal or a river down it scores what the water scores, and the water is one flat colour because
 // it is water. So the block is cut into 3 m cells - about the size of one landWash patch - and a
 // cell that is 90% a single colour is not soft ground at all: it is water, paving, a forecourt or
 // a roof. What is measured is the ground that is left, which is the ground this is about. If a
 // painter went flat EVERYWHERE there would be no cells left, and that is its own failure below.
 const lo=Math.round(9*R), hi=Math.round(39*R), CELL=Math.round(3*R)
 const cells=[]
 for(let cy=lo;cy+CELL<=hi;cy+=CELL)for(let cx=lo;cx+CELL<=hi;cx+=CELL){
  let pairs=0,diff=0,top=0,tot=0
  const count=new Map()
  for(let y=cy;y<cy+CELL;y++)for(let x=cx;x<cx+CELL;x++){
   const i=(y*N+x)*4, k=(d[i]<<16)|(d[i+1]<<8)|d[i+2]
   const v=(count.get(k)||0)+1;count.set(k,v);if(v>top)top=v;tot++
   if(x>cx){const j=i-4;pairs++;if(d[i]!==d[j]||d[i+1]!==d[j+1]||d[i+2]!==d[j+2])diff++}
  }
  cells.push({diff:diff/pairs,share:top/tot})
 }
 const soft=cells.filter(c=>c.share<.9)
 let all=0,top=0,tot=0;const colours=new Map()
 for(let y=lo;y<hi;y++)for(let x=lo;x<hi;x++){const i=(y*N+x)*4,k=(d[i]<<16)|(d[i+1]<<8)|d[i+2]
  const v=(colours.get(k)||0)+1;colours.set(k,v);if(v>top)top=v;tot++}
 for(const c of soft)all+=c.diff
 return {zone:name,diff:soft.length?all/soft.length:0,soft:soft.length,cells:cells.length,
  share:top/tot,colours:colours.size,
  kind:b.hills||b.north||b.valley||b.pass!=null||b.bw?'scenic'
   :b.lake?'water':b.apt?'airfield':b.desert?'desert':b.snow?'snow':b.wind?'windmill'
   :b.volc?'volcano':b.candy?'candy':b.mil?'military':b.med?'medieval':b.bamb?'bamboo':'street'}
}
// WHERE THE WATER BEGINS, down one edge of a lake chunk, in metres from that edge.
//
// Read as the FIRST WATER-COLOURED PIXEL on the way out, not as the last sand-coloured one. Those
// are the same line until something is scattered over the beach - and the street painter throws a
// hundred and twenty specks of grit across a coast tile, each up to 0.42 m wide, any one of which
// can sit on the last of the sand and move a "last sand pixel" reading by exactly its own width.
// That cost a false failure of 0.43 m here. Nothing is ever scattered on the WATER side of the
// line, so reading from the water is immune to it.
window.__shore=(n,side)=>{
 const L=lakes[n];if(!L)return null
 const d=paint(L.lot)
 const WET=L.cliffs?[[0xcf,0xef,0xf5]]:[[0xd3,0xff,0xf4],[0x52,0xda,0xcc]]
 const out=[]
 for(let t=0;t<48*R;t++){
  let first=-1
  for(let q=Math.round(7*R);q<Math.round(20*R);q++){
   // (t runs along the side, q out from it - the same mapping band() paints through)
   const x=side==='w'?q:side==='e'?N-1-q:t, y=side==='w'||side==='e'?t:side==='s'?q:N-1-q
   const i=(y*N+x)*4
   if(WET.some(c=>d[i]===c[0]&&d[i+1]===c[1]&&d[i+2]===c[2])){first=q;break}
  }
  out.push(first<0?null:first/R)
 }
 return out
}
// THE BAY'S CHANNEL, the other water painter in this file. Here even the first water pixel is not
// safe to read: the painter lays 29 white surf flecks ALONG the waterline itself, and they sit
// across it. So what is read is the third band in, #27c8ce, which starts exactly 1.64 m inside the
// waterline, is laid after everything that could obstruct it and before the ripples (which start
// at 20 m), and moves with the same offset. The 1.64 is taken off, so what comes back is still
// where the water begins, in metres across the chunk.
// ASK THE PAINTER WHERE ITS CHANNEL IS. This used to scan a hard-coded 7.2 to 40.8 m down the
// tile, which was every row of the channel when the lanes were narrower. chan() draws the channel
// over exactly the road-to-road run, TERRAIN.roadEdge to 48 - roadEdge, and that number went from
// 6.6 m to 9.9 m when the lanes were widened (a81fcd5). The scan then overhung the painted run by
// 2.7 m at each end, 75 of its 470 rows fell on ground the channel is not drawn on at all, and the
// check reported "the painter changed colour, or the channel is not where this looks" - which is a
// check that cannot tell its own two hypotheses apart. Both halves are fixed below: the run is
// derived, and a miss says which of the two it is.
window.__bay=()=>{
 const b=lots.get('Bluewater Bay');if(!b)return null
 const d=paint(b)
 const E=TERRAIN.roadEdge, run=[E,48-E]
 // one pixel in from each end of the run, because the polygon's own first and last edge are
 // antialiased and the extreme row is neither the channel's colour nor the sand's
 const y0=Math.round(run[0]*R)+1, y1=Math.round(run[1]*R)-1
 const px0=Math.round(10*R), px1=Math.round(23*R)
 const at=(py,px)=>{const i=(py*N+px)*4;return (d[i]<<16)|(d[i+1]<<8)|d[i+2]}
 // the channel's other three bands, so a miss can say whether there is WATER on the row at all
 const OTHER=[0xd3fff4,0x52dacc,0x1bb8ce]
 const scan=py=>{
  let first=-1,wet=false
  for(let px=px0;px<px1;px++){const k=at(py,px)
   if(k===0x27c8ce){first=px;break}
   if(OTHER.includes(k))wet=true}
  return {v:first<0?null:first/R-1.64,wet}
 }
 const out=[],misses=[]
 for(let py=y0;py<=y1;py++){const s=scan(py)
  out.push(s.v)
  if(s.v==null)misses.push({y:+(py/R).toFixed(2),wet:s.wet})}
 // AND THE RUN IS WHERE WE THINK IT IS, rather than assumed: just outside it there must be no
 // channel at all. Without this the derivation above would be one more unchecked belief about the
 // world, which is the fault it replaces.
 const outside=[]
 for(const py of [Math.round(run[0]*R)-6,Math.round(run[1]*R)+6])
  if(py>=0&&py<N&&scan(py).v!=null)outside.push(+(py/R).toFixed(2))
 return {rows:out,misses,outside,run,scanned:[+(y0/R).toFixed(2),+(y1/R).toFixed(2)]}
}
// 6. THE CORRIDORS: DOES THE PAINT CHANGE COLOUR WHERE THE SURFACE DOES?
//
// city/hydrology.js channelAt() is the one statement of where a river, a canal, a flow or a frozen
// river is - what a wheel is on and what a hull floats in. city/ground.js states it AGAIN, as rects:
// rect(15,E,18,SPAN,'#3b8fb0') for the River and the Grand canal, 15/18 for the lava and the
// chocolate, ice(12,E,24,SPAN,.5) for the frozen one. Those literals are the painter's own and
// nothing has ever compared them with the surface. They are the LAST independent opinion about where
// a channel is: until this landed, the five corridor checks compared their own copy of the band
// against the ground, and deriving those copies from CH took all five of those comparisons away.
//
// IT NAMES NO COLOUR, which is the whole reason it can survive a repaint. Naming one is how
// aliens.mjs went red over a palette that had moved file. Instead it ASKS THE PAINTER what colour it
// lays at the water's edge - the commonest colour in the 0.3 to 1.0 m strip just INSIDE the waterline
// the surface gives - and then asks two things of that one colour:
//
//   in    it must be a colour the painter never uses out on the bank. If the paint stops short of the
//         surface's edge, the strip inside it is bank-coloured and this fails: dry-looking ground over
//         water you drive into.
//   out   it must not appear in the 0.3 to 1.0 m strip just OUTSIDE the waterline. If the paint
//         overruns, it does: painted water on ground a car drives on.
//
// THE SUBJECT IS THE FILL, NOT THE DECORATION, AND THE FIRST VERSION GOT THAT WRONG. It counted ANY
// colour that appeared in the channel and not on the bank, and went red on the Frozen river: 2 of 980
// pixels, 0.36 m out onto the snow at 11.64 m across. That is real and it is not this check's subject -
// ice() draws nine crack strokes with moveTo(a,b) anywhere inside the rect and lineTo(a + r()*4 - 2),
// so a 0.12 m crack line can end up to 2 m outside the ice. A stray crack is not the channel being in
// the wrong place. Narrowing the subject to the colour the painter lays AT THE EDGE is a sharper
// definition of what is being measured, not a widened bound - with it, a crack carries no evidence and
// a fill that has moved by 0.3 m still does.
//
// A COLOUR THE BANK ALSO USES CARRIES NO EVIDENCE EITHER, so the edge colour is checked against the
// bank's palette first and the check says it asserted nothing rather than passing on a subject it
// cannot see.
window.__chan=name=>{
 const b=lots.get(name);if(!b)return null
 const c=CH[name];if(!c)return null
 const w2=new World(SEED)
 // Along the channel, clear of both ends: the rim road bridges a channel at the chunk boundary and
 // the paint there is a deck. A canal town's ditch lies the other way and has a footbridge across its
 // middle, so it is sampled at a quarter along rather than at the half.
 const along=c.foot?B/4:B/2
 const sp=fillSpan(w2,b,c.fill,along,c.axis)
 if(!sp)return {zone:name,nowater:true}
 const E=TERRAIN.roadEdge
 const d=paint(b)
 // (q across the channel, t along it - the same mapping the painters draw through)
 const at=(q,t)=>{const x=c.axis==='v'?t:q,y=c.axis==='v'?q:t
  const i=((Math.round(y*R))*N+Math.round(x*R))*4;return (d[i]<<16)|(d[i+1]<<8)|d[i+2]}
 const rows=[];for(let t=E+2;t<=48-E-2;t+=.5)rows.push(t)
 const tally=(q0,q1)=>{const m=new Map()
  for(const t of rows)for(let q=q0;q<=q1;q+=1/R){const k=at(q,t);m.set(k,(m.get(k)||0)+1)}
  return m}
 const top=m=>{let k=null,v=-1;for(const [a,n] of m)if(n>v){v=n;k=a};return [k,v]}
 const bank=tally(E+.6,sp.a-.6)
 for(const [k,n] of tally(sp.z+.6,48-E-.6))bank.set(k,(bank.get(k)||0)+n)
 const sides=[]
 for(const [edge,dir,which] of [[sp.a,1,'near'],[sp.z,-1,'far']]){
  const ins=tally(Math.min(edge+.3*dir,edge+dir),Math.max(edge+.3*dir,edge+dir))
  const outs=tally(Math.min(edge-.3*dir,edge-dir),Math.max(edge-.3*dir,edge-dir))
  const [col,n]=top(ins)
  let total=0;for(const v of ins.values())total+=v
  let hits=0,worst=null
  for(const t of rows)for(let q=Math.min(edge-.3*dir,edge-dir);q<=Math.max(edge-.3*dir,edge-dir);q+=1/R)
   if(at(q,t)===col){hits++;if(!worst)worst=[+q.toFixed(2),+t.toFixed(2)]}
  sides.push({which,edge:+edge.toFixed(3),col:'#'+(col>>>0).toString(16).padStart(6,'0'),
   share:total?n/total:0,onBank:bank.has(col),bankPx:bank.get(col)||0,hits,worst,px:total,
   outColours:outs.size})
 }
 return {zone:name,fill:c.fill,axis:c.axis,edges:[+sp.a.toFixed(3),+sp.z.toFixed(3)],sides}
}
window.__ready=1
</script>`
fs.mkdirSync(path.join(ROOT,'tools/.out'),{recursive:true})
fs.writeFileSync(path.join(ROOT,'tools/.out/groundpaint.html'),lab)
const {srv,url}=await serve()
const b=await open(url+'/tools/.out/groundpaint.html')
const ready=await until(()=>b.probe('!!window.__ready'),{what:'the paint lab'})
assert(ready.ok,ready.explain()+(b.errors.length?' page said: '+b.errors.join(' | '):''))

// ---------------------------------------------------------------------------------------------
// 1-3. THE SHORE
const lakes=await b.eval('window.__lakes')
assert(lakes.length>=4,'only '+lakes.length+' lake or ocean edge chunks found on seed 413 - this '
 +'check has nothing to measure, which is a broken sweep and not a passing coast')
// all four edges of a tile, because band() maps each one differently and three of them could be
// straight while the fourth wandered
const faces=new Set(lakes.flatMap(l=>l.sides))
assert(faces.size===4,'only the '+[...faces].join('/')+' edge'+(faces.size===1?'':'s')+' of a chunk '
 +'were found to measure - band() maps all four differently, so all four have to be seen')
let worstRange=1e9,worstSd=1e9,worstOut=-1e9,worstJoin=0,measured=0
const ends=[]
for(const L of lakes)for(const side of L.sides){
 const s=await b.eval(`window.__shore(${L.n},${JSON.stringify(side)})`)
 const v=s.filter(x=>x!=null)
 assert(v.length>s.length*.9,L.zone+' '+side+': the waterline could not be found along '
  +(s.length-v.length)+' of '+s.length+' rows of the tile - the painter changed colour, or the band '
  +'is not where this check looks')
 const mean=v.reduce((a,x)=>a+x,0)/v.length
 const sd=Math.sqrt(v.reduce((a,x)=>a+(x-mean)**2,0)/v.length)
 const range=Math.max(...v)-Math.min(...v)
 worstRange=Math.min(worstRange,range);worstSd=Math.min(worstSd,sd)
 worstOut=Math.max(worstOut,Math.max(...v))
 worstJoin=Math.max(worstJoin,Math.abs(v[0]-v[v.length-1]))
 ends.push(v[0],v[v.length-1])
 measured++
}
assert(worstRange>=SHORE_RANGE,'a lake or coast edge is still a straight line: the sand ends at the '
 +'same distance from the chunk edge to within '+worstRange.toFixed(2)+' m all the way down it '
 +'(wanted at least '+SHORE_RANGE+' m of wander). That is the straight turquoise stripe in the '
 +'photograph of a lake, and water is in draw reach of 78.6% of chunks.')
assert(worstSd>=SHORE_SD,'the shore wanders at only '+worstSd.toFixed(3)+' m of standard deviation '
 +'somewhere (wanted '+SHORE_SD+' m) - one bump in 48 m is not a coastline')
assert(worstOut<=PHYSICS_SAND+.05,'painted beach reaches '+worstOut.toFixed(2)+' m from the chunk '
 +'edge, past the '+PHYSICS_SAND+' m where world.js lakeSurface() starts calling it water. That is '
 +'sand you sink in: the paint may retreat inland of the surface, never past it.')
assert(worstJoin<=JOIN_TOL,'the shore is '+worstJoin.toFixed(2)+' m from where it started by the far '
 +'end of the tile, so the coast steps by that much every 48 m. The wobble must be built from whole '
 +'harmonics of 2*pi/48 and nothing else.')
const endSpread=Math.max(...ends)-Math.min(...ends)
assert(endSpread<=JOIN_TOL,'the shore starts '+endSpread.toFixed(2)+' m further out on some chunk '
 +'edges than on others ('+Math.min(...ends).toFixed(2)+' to '+Math.max(...ends).toFixed(2)+' m). '
 +'Every edge has its own set of harmonics, so the only thing that makes two neighbours meet is '
 +'that every set is a PURE SINE and therefore zero at the chunk corner. A phase on any term leaves '
 +'the period intact and puts a step at every chunk boundary in the world.')

// ---------------------------------------------------------------------------------------------
// 1b. THE BAY'S CHANNEL, which is the water the game starts you next to and the other half of the
// same fault. Its slack is tighter than the lake's: world.js BAY puts the water at u 18.5 to 29.5
// and the paint already starts its foam at 18, so the channel may open out but may close in by at
// most half a metre before there is painted beach over water.
const BAY_IN=18.5
const bay=await b.eval('window.__bay()')
assert(bay,'no Bluewater Bay chunk was found to measure - that is the district the game starts in')
// THE RUN IS WHERE THE DERIVATION SAYS, before anything is read off it.
assert(!bay.outside.length,'the bay channel is still painted at '+bay.outside.join(' and ')+' m, '
 +'outside the '+bay.run[0]+' to '+bay.run[1]+' m road-to-road run this check derives from '
 +'TERRAIN.roadEdge. chan() in city/ground.js and the run derived here have come apart, so every '
 +'row below is being read off the wrong part of the tile.')
const bv=bay.rows.filter(x=>x!=null)
// A MISS NOW SAYS WHICH OF THE TWO IT IS. The old message offered "the painter changed colour, or
// the channel is not where this looks" and could not tell them apart; each row now also reports
// whether any of the channel's OTHER three bands was on it.
if(bv.length<=bay.rows.length*.9){
 const wet=bay.misses.filter(m=>m.wet).length, dry=bay.misses.length-wet
 assert(false,'the bay channel\u2019s #27c8ce band could not be found along '+bay.misses.length
  +' of '+bay.rows.length+' rows of its '+bay.run[0]+' to '+bay.run[1]+' m run'
  +(wet?'. On '+wet+' of them the channel\u2019s OTHER bands ARE painted, so the water is exactly '
   +'where this looks and THE PAINTER HAS CHANGED COLOUR: city/ground.js chan() no longer lays '
   +'#27c8ce third in, and this check has to be told the new colour':'')
  +(dry?'. On '+dry+' of them there is no channel colour at all between 10 and 23 m, so THE '
   +'CHANNEL IS NOT WHERE THIS LOOKS - it has moved along the tile or across it (rows '
   +bay.misses.filter(m=>!m.wet).slice(0,4).map(m=>m.y+' m').join(', ')+'...)':''))
}
const bmean=bv.reduce((a,x)=>a+x,0)/bv.length
const bsd=Math.sqrt(bv.reduce((a,x)=>a+(x-bmean)**2,0)/bv.length)
const brange=Math.max(...bv)-Math.min(...bv)
assert(brange>=.9,'the bay channel is still a straight stripe: its beach ends at the same place to '
 +'within '+brange.toFixed(2)+' m down the whole chunk. Bluewater Bay is where the game starts.')
assert(bsd>=.2,'the bay channel wanders at only '+bsd.toFixed(3)+' m of standard deviation')
assert(Math.max(...bv)<=BAY_IN+.05,'painted beach reaches '+Math.max(...bv).toFixed(2)+' m across '
 +'the chunk, inside the '+BAY_IN+' m where world.js BAY starts calling it water - beach you drive '
 +'off into the bay. The channel may open out; it may not close past this.')
assert(Math.abs(bv[0]-18)<.35&&Math.abs(bv[bv.length-1]-18)<.35,'the channel is '+bv[0].toFixed(2)
 +' m wide at one end of the run and '+bv[bv.length-1].toFixed(2)+' m at the other, rather than the '
 +'18 m it has to be where the ROAD and its bridge cross it. The terms must be whole multiples of '
 +'pi over the '+(bay.run[1]-bay.run[0]).toFixed(1)+' m run, which are zero at both ends of it. '
 +'(That run is 48 - 2 * TERRAIN.roadEdge and it MOVES when the lanes are rewidened: it was 34.8 m '
 +'before a81fcd5 and is '+(bay.run[1]-bay.run[0]).toFixed(1)+' m now, so the harmonics bayOut() '
 +'and bayAny() are built from have to be derived from the run and never written out.)')

// ---------------------------------------------------------------------------------------------
// 6. THE CORRIDORS, paint against surface. See window.__chan above for what it measures and why it
// names no colour. Every zone in city/channels.js CH, so a channel zone ADDED to the table is
// measured without anybody remembering to come back here - and one that is in the table and has no
// lot in the sweep fails rather than being skipped, because a corridor nothing measures is a
// corridor whose paint can drift.
//
// WET_SHARE and DRY_SHARE are not bounds on the fault; they are the proof that the instrument has
// anything to see. If the channel-only colours covered none of the channel, both counts below would
// be zero for want of a subject and the check would pass with nothing behind it. Measured on seed
// 413 the day this landed and cut by about a quarter, the way the floors above are.
// EDGE_SHARE is not a bound on the fault; it is the proof that the instrument has a subject. If the
// strip just inside the waterline were a mixture of twenty colours there would be no "the colour the
// painter lays at the edge" to test, and both counts below would be zero for want of one. Measured on
// seed 413 the day this landed: every side of every channel reads 0.94 to 1.00.
const EDGE_SHARE=.70
const chans=[]
for(const z of Object.keys(CH)){
 const r=await b.eval(`window.__chan(${JSON.stringify(z)})`)
 assert(r,'no '+z+' chunk was found in the sweep, so nothing measures whether its paint and its '
  +'surface agree. It is in city/channels.js CH, which is what says it exists.')
 assert(!r.nowater,z+': World.surface() finds no '+(CH[z].fill)+' across the chunk at all, so there is '
  +'no waterline here to compare the paint against')
 for(const sd of r.sides){
  assert(sd.share>=EDGE_SHARE,z+' ('+sd.which+' bank): the 0.3-1.0 m strip inside the waterline at '
   +sd.edge+' m is only '+(sd.share*100).toFixed(0)+'% its commonest colour ('+sd.col+'), under the '
   +(EDGE_SHARE*100).toFixed(0)+'% this needs. There is no single colour the painter lays at the '
   +'water\u2019s edge, so the two counts below would be zero for want of a subject rather than for '
   +'want of a fault.')
  assert(!sd.onBank,z+' ('+sd.which+' bank): '+sd.col+' is the colour painted just inside the '
   +'waterline AND it is painted on the bank as well ('+sd.bankPx+' px out there), so this cannot tell '
   +'the channel\u2019s paint from the bank\u2019s. Either the painter stops short of where '
   +'World.surface() starts calling it '+CH[z].fill+' - dry-looking ground over water you drive into - '
   +'or the two have converged on one colour and nothing here can see the boundary at all.')
  assert.equal(sd.hits,0,z+' ('+sd.which+' bank): '+sd.hits+' of '+sd.px+' pixels in the 0.3-1.0 m '
   +'strip OUTSIDE the waterline at '+sd.edge+' m are painted '+sd.col+', the colour the painter lays '
   +'just inside it'+(sd.worst?' (first at '+sd.worst[0]+' m across, '+sd.worst[1]+' m along)':'')
   +'. city/ground.js paints '+CH[z].fill+' over ground World.surface() calls bank, so there is painted '
   +'water on something a car drives on - the waterline in the paint and the waterline in the physics '
   +'have come apart, and the paint is the half Robert said he liked.')
 }
 chans.push(r)
}

// ---------------------------------------------------------------------------------------------
// 4. THE SOFT GROUND
const zones=await b.eval('window.__zones')
const rows=[],thin=[]
for(const z of zones){
 const r=await b.eval(`window.__spread(${JSON.stringify(z)})`)
 if(!r||SKIP.has(r.kind))continue
 const f=FLOOR[r.kind]
 assert(f!=null,'the zone "'+z+'" is painted by a family this check has no floor for ("'+r.kind+'") - '
  +'ground nobody measures is ground that can go flat again')
 rows.push(r)
 if(process.env.REPORT){console.log('  '+z.padEnd(20)+r.kind.padEnd(10)+(r.diff*100).toFixed(1).padStart(6)+'%'
  +(r.share*100).toFixed(1).padStart(7)+'%'+String(r.soft).padStart(5)+'/'+r.cells
  +String(r.colours).padStart(7)+' colours');continue}
 // A chunk can be honestly short of soft ground - a frozen lake's block IS ice from 8.6 m in, and
 // a canal or a river takes 18 m out of the middle of one. Those are set aside and counted rather
 // than measured on two cells, and the COUNT is capped: if this list ever grows, something has
 // flattened the ground rather than the world having gained watercourses.
 if(r.soft<6){thin.push(z+' ('+r.soft+')');continue}
 assert(r.diff>=f,z+' ('+r.kind+'): only '+(r.diff*100).toFixed(1)+'% of horizontally adjacent '
  +'pixels differ over its soft ground, under the '+(f*100).toFixed(1)+'% floor. That ground has '
  +'gone back to flat colour blocks, which is the complaint this was written for.')
}
assert(rows.length>=30,'only '+rows.length+' zones measured; the sweep is not finding the world')
assert(thin.length<=4,thin.length+' zones have almost no soft ground left inside the block - '
 +thin.join(', ')+'. One or two are honest (a frozen lake is ice, a canal is water); this many '
 +'means the soil has stopped being laid.')
const broad=rows.filter(r=>r.soft>=55).length
assert(broad>=30,'only '+broad+' zones carry soft ground over more than half their block. landWash '
 +'is 49.8% of all non-road ground (ALIVE.md 1.3) - if it has stopped covering the block, that is '
 +'the flat green rectangle this whole exercise is about coming back.')
const got=new Set(rows.map(r=>r.zone))
for(const z of MUST)assert(got.has(z),'the sweep never reached '+z+', so nothing was measured there')
console.log('ground paint, seed 413, 672 px tiles · '+rows.length+' zones, '+measured+' coast edges')
for(const k of Object.keys(FLOOR)){
 const g=rows.filter(r=>r.kind===k);if(!g.length)continue
 const d=g.map(r=>r.diff),sh=g.map(r=>r.share)
 const worst=g[d.indexOf(Math.min(...d))]
 console.log('  '+k.padEnd(9)+' adjacent differ '+(Math.min(...d)*100).toFixed(1)+'-'+(Math.max(...d)*100).toFixed(1)
  +'% (floor '+(FLOOR[k]*100).toFixed(1)+', worst '+worst.zone+') · commonest colour up to '
  +(Math.max(...sh)*100).toFixed(0)+'% of a block · '+g.length+' zones')
}
console.log('  shore: wander '+worstRange.toFixed(2)+' m worst (floor '+SHORE_RANGE+') · sd '+worstSd.toFixed(2)
 +' m (floor '+SHORE_SD+') · furthest out '+worstOut.toFixed(2)+' m of '+PHYSICS_SAND
 +' · joins itself to '+worstJoin.toFixed(2)+' m · every edge starts within '+endSpread.toFixed(2)+' m')
console.log('  bay channel: run '+bay.run[0]+'-'+bay.run[1]+' m (48 - 2 * TERRAIN.roadEdge), '
 +bv.length+'/'+bay.rows.length+' rows read, nothing painted outside it · wander '
 +brange.toFixed(2)+' m · sd '+bsd.toFixed(2)+' m · closest in '
 +Math.max(...bv).toFixed(2)+' m of '+BAY_IN+' · meets the bridge at '+bv[0].toFixed(2)+'/'+bv[bv.length-1].toFixed(2)+' m')
console.log('  corridors: '+chans.length+' channel zones in CH, the paint stops at the waterline on '
 +(chans.length*2)+' banks · '+chans.map(r=>r.zone+' '+r.edges[0].toFixed(1)+'-'+r.edges[1].toFixed(1)
 +' m '+r.sides.map(x=>x.col+' '+(x.share*100).toFixed(0)+'%').join('/')).join(' · '))
if(b.errors.length){await b.close();srv.close();assert(false,'the lab page threw: '+b.errors.join(' | '))}
await b.close();srv.close()
