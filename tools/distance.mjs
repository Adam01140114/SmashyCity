// SWEEP WIDENED (world became city-first, Dec 22). The same window now holds more city and fewer of
// the places this check is about, so it finds fewer samples. Checked before widening: every zone
// these checks scan for still occurs in quantity across a 600x300 sweep - Solar farm 1270 chunks,
// Rail line 939, Kestrel Canyon 72, and so on. This is a wider instrument, not a lowered bar:
// every threshold below is exactly what it was.
import assert from 'node:assert/strict'
import {ground,height} from '../city/terrain.js'
import {generate,World,B} from '../city/world.js'
import {tile,wanted,landTint,leafy,skyline,treesIn,TREED,RIDGE_BASE,SAMPLE,SINK,NEAR,FAR} from '../city/distance.js'
import {snowAt,snowline,timber,rockAt,LINE,BAND,STRATA,BARE} from '../city/alpine.js'

// What a quad's colour should be before the slope lighting touches it: the chunk's own ground colour,
// stripped to rock where it is steep, then snowed where it is high. The same order distance.js uses.
const SNOWCOL=[.93,.955,.99]
function expected(seed,i,j,x,y){
 const h=(u,v)=>height(seed,x+u*SAMPLE,y+v*SAMPLE)
 const c=[h(0,0),h(1,0),h(0,1),h(1,1)],mid=(c[0]+c[1]+c[2]+c[3])/4
 if(Math.max(...c)<=0)return {water:true,tint:[0x39,0x96,0xbd].map(v=>v/255),rock:0,snow:0}
 let tint=[1,3,5].map(k=>parseInt(landTint(seed,i,j).slice(k,k+2),16)/255)
 const rock=rockAt(Math.hypot((c[0]+c[2]-c[1]-c[3])/(2*SAMPLE),(c[0]+c[1]-c[2]-c[3])/(2*SAMPLE)))
 if(rock>0){
  const lum=tint[0]*.33+tint[1]*.5+tint[2]*.17, band=.86+.11*Math.sin(mid*(Math.PI*2/STRATA))
  tint=tint.map(v=>v+((v+(lum-v)*BARE)*band-v)*rock)
 }
 tint=leafy(tint,x,y,1-rock)
 const snow=snowAt(mid,x+SAMPLE/2,y+SAMPLE/2)
 if(snow>0)tint=tint.map((v,k)=>v+(SNOWCOL[k]-v)*snow)
 return {water:false,tint,rock,snow}
}

assert.equal(B%SAMPLE,0,'a chunk must divide into whole samples or tiles will not meet')
const N=B/SAMPLE, VERTS=N*N*6

// scene.js radar() paints a chunk `b.radar || (b.rural ? '#43685b' : '#5b6270')`. The distant land has
// to work that out without generating the chunk, so this holds the cheap answer to the real one. Change
// a zone's colour in world.js and forget distance.js, and this is where you find out.
let checked=0,water=0
for(const seed of [1,7,413,9001]){
 // STRIDE 1 ON BOTH AXES (was i+=2 from -32, j+=3 from -14). j+=3 from -14 lands only on j = 1 and 4
 // (mod 6), so it could never land on an intersection at mod(j,6)===3 (city/roads.js); i+=2 reached the
 // river and expressway columns (0 and 4 mod 18) at a ninth of their true rate, which is the wrong
 // instrument for a check that pins every chunk's radar colour against the real one.
 // 1 shares no factor with any period this world declares (2,3,4,6,9,13,18,40), so it can be neither
 // blind nor biased to any of them. tools/alias.mjs is what checks that.
 for(let i=-32;i<=32;i+=1)for(let j=-14;j<=20;j+=1){
  const lot=generate(seed,i,j)
  if(lot.lake||lot.bw||lot.pass!=null)continue     // water and the hand-built coast paint themselves
  const want=lot.radar||(lot.rural?'#43685b':'#5b6270')
  assert.equal(landTint(seed,i,j),want,'chunk '+i+','+j+' of seed '+seed+' ('+lot.zone+')')
  checked++
 }
}
assert(checked>400,'only pinned '+checked+' chunks against the real world')

for(const seed of [1,7,413,9001,20260101]){
 // STRIDE 1 ON BOTH AXES (was i+=5 from -26, j+=6 from -6). j+=6 was blind to every periodic feature on
 // j at once - oasis and volcano centre at mod(j,3)===1, side street at mod(j,4)===1, intersection at
 // mod(j,6)===3, level crossing at mod(j,18)===13 - so this tile-by-tile check of the distant land had
 // never built a tile on any of them. i+=5 was worse than it looks and tools/alias.mjs does NOT catch
 // it: 5 is coprime with 18, but eleven columns cannot cover eighteen residues, and -26+5k for k=0..10
 // lands on {1,2,4,6,7,9,10,12,14,15,17} mod 18 - never 0, which is every river in the world. Coprime
 // is necessary and not sufficient; the loop has to be long enough to go round.
 // 1 is the only stride here that needs no such argument at all.
 for(let i=-26;i<=26;i+=1)for(let j=-6;j<=24;j+=1){
  const t=tile(seed,i,j)
  assert.equal(t.position.length,VERTS*3)
  assert.equal(t.color.length,VERTS*3)
  for(let v=0;v<VERTS;v++){
   const x=t.position[v*3],y=t.position[v*3+1],z=-t.position[v*3+2]
   assert(Number.isFinite(x+y+z),'a vertex came out NaN at '+i+','+j)
   // every vertex inside its own chunk, so neighbouring tiles tile the plane instead of overlapping
   assert(x>=i*B-1e-6&&x<=(i+1)*B+1e-6&&z>=j*B-1e-6&&z<=(j+1)*B+1e-6,'tile '+i+','+j+' spilled to '+x+','+z)
   // and standing on the world, not near it
   assert(Math.abs(y-(height(seed,x,z)-SINK))<2e-3,'tile '+i+','+j+' is not the shape of the land')
  }
  for(let c=0;c<t.color.length;c++)assert(t.color[c]>=0&&t.color[c]<=1,'colour out of range: '+t.color[c])
  // flat shading: the three corners of one triangle share a colour, or it would not read as a facet
  for(let v=0;v<VERTS;v+=3)for(let k=0;k<3;k++)
   assert.equal(t.color[v*3+k],t.color[(v+2)*3+k],'a triangle came out smooth-shaded')
 }
}
// The whole point of SINK: the coarse skin passes under the real ground where the two meet, rather than
// standing proud of it in a step you can see from the road. Measured against the ground the car drives on.
{
 let n=0,above=0,worst=0
 for(const seed of [1,413,9001])for(let k=0;k<2200;k++){
  const x=(k*149)%5200-2600,y=(k*367)%7000-1200
  const d=(height(seed,x,y)-SINK)-ground(seed,x,y)
  n++;if(d>0){above++;worst=Math.max(worst,d)}
 }
 assert(above/n<.004,(above/n*100).toFixed(2)+'% of the coarse land pokes through the real ground')
 assert(worst<6,'worst poke-through '+worst.toFixed(1)+' m')
 // The other half, which was missing: SINK too LARGE drops the coarse land into a trench at the join,
 // and every assertion above only gets happier as it grows - tripling it passed all of them. Found by
 // tools/constant-audit.sh rather than by noticing.
 let deepest=0
 for(const seed of [1,413,9001])for(let k=0;k<2200;k++){
  const x=(k*149)%5200-2600,y=(k*367)%7000-1200
  deepest=Math.max(deepest,ground(seed,x,y)-(height(seed,x,y)-SINK))
 }
 assert(deepest<SINK+7,'the coarse land drops '+deepest.toFixed(1)+' m under the real ground: a trench at the join')
 assert(SINK>.5&&SINK<4,'a '+SINK+' m sink either shows the seam or digs a step round it')
 // NEAR moves with the code, so the band check cannot see it change. The invariant it cannot state is
 // that the coarse land must start inside the radius the world streams detail to, or there is a ring of
 // nothing between them. B is 48 m and the world streams four to five chunks out.
 assert(NEAR>=1.5*B&&NEAR<=4*B,'the coarse land starts at '+(NEAR/B).toFixed(1)+' chunks, outside the streamed radius')
 assert(FAR>NEAR*3,'the coarse band is only '+((FAR-NEAR)/B).toFixed(1)+' chunks deep')
}
// Water is decided by height, not by a list of zone names, so a sea put in later is sea here too -
// and it is painted the water colour exactly, flat, with none of the hillside shading.
{
 const flat=(seed,i,j)=>{for(let a=0;a<=N;a++)for(let b=0;b<=N;b++)if(height(seed,i*B+a*SAMPLE,j*B+b*SAMPLE)>0)return false;return true}
 const SEA=[0x39,0x96,0xbd].map(v=>v/255)
 let found=0
 for(const seed of [1,7,413])for(let i=-34;i<=34&&found<8;i++)for(let j=-18;j<=18&&found<8;j++){
  if(!flat(seed,i,j))continue
  found++
  const t=tile(seed,i,j)
  for(let v=0;v<VERTS;v++)for(let k=0;k<3;k++)
   assert(Math.abs(t.color[v*3+k]-SEA[k])<1e-3,
    'open water at '+i+','+j+' of seed '+seed+' was not painted as water: '+[...t.color.slice(v*3,v*3+3)])
 }
 assert(found>0,'found no water to check')
}
// Land is not: a sloped chunk comes out as facets of different brightness, or the distance reads as a
// flat sheet of colour with no relief in it at all.
{
 let shaded=0,steep=0
 // STRIDE 1 ON BOTH AXES (was i+=3 from -12, j+=3 from 0). Both were blind, and this was the only blind
 // i sweep in tools/: i+=3 from a multiple of 3 can never land on i = 1 (mod 3) - an oasis or volcano
 // centre - nor on an expressway at mod(i,18)===4, and j+=3 from 0 missed mod(j,3)===1 and the level
 // crossing at mod(j,18)===13. A check about whether sloped land reads as facets had never once looked
 // at the slope beside an expressway.
 // 1 shares no factor with any period this world declares (2,3,4,6,9,13,18,40), so it can be neither
 // blind nor biased to any of them. tools/alias.mjs is what checks that.
 for(const seed of [1,413,9001])for(let i=-12;i<=12;i+=1)for(let j=0;j<=24;j+=1){
  const h=(a,b)=>height(seed,i*B+a*SAMPLE,j*B+b*SAMPLE)
  if(Math.max(h(0,0),h(N,0),h(0,N),h(N,N))-Math.min(h(0,0),h(N,0),h(0,N),h(N,N))<6)continue
  if(Math.max(h(0,0),h(N,0),h(0,N),h(N,N))>LINE-BAND)continue   // not a snowy one: relief is what is being checked
  steep++
  const t=tile(seed,i,j)
  const reds=new Set();for(let v=0;v<VERTS;v+=3)reds.add(t.color[v*3].toFixed(4))
  if(reds.size>1)shaded++
  // ...and never brighter or darker than the stated range ABOUT THE COLOUR THAT QUAD IS ACTUALLY
  // PAINTED, which is not the same thing as the chunk's flat colour and was the thing this rule got
  // wrong. distance.js line 115 is `color = tint * lit` with `lit` clamped to [.74, 1.2], where `tint`
  // is the SAMPLE's tint - the chunk colour after rock, after snow and after leafy(), and leafy()
  // lifts green ground by up to 1.12x on the red channel. Measured against the chunk's base colour
  // instead, the real spread over 34,686 plain quads is 0.8156 .. 1.2023 and six of them sit outside
  // the band; measured against the sample's own tint it is 0.8256 .. 1.1767 and none do. The band is
  // untouched at 0.74-1.20 - it is the reference that was wrong, and the rule is tighter now, not
  // looser, because a chunk whose samples are lightened no longer gets the benefit of the lift.
  //
  // IT TOOK THE WIDER SWEEP TO SEE IT. The first chunk to break it is 413 at -10,7, one of the rows
  // the old i+=3/j+=3 stride could never land on, and it breaks it by 0.2%. Nothing is wrong with the
  // game here; the check was asserting something slightly different from what it said it was.
  for(let v=0;v<VERTS;v++){
   const q=Math.floor(v/6),e=expected(seed,i,j,i*B+Math.floor(q/N)*SAMPLE,j*B+(q%N)*SAMPLE)
   if(e.water||e.rock>0||e.snow>0)continue        // this block is about the slope lighting on plain ground
   assert(t.color[v*3]<=e.tint[0]*1.2+1e-6&&t.color[v*3]>=e.tint[0]*.74-1e-6,
    'shading left the stated range at '+i+','+j+': '+t.color[v*3]+' from a tint of '+e.tint[0]
    +' (the chunk reads '+landTint(seed,i,j)+')')
  }
 }
 assert(steep>8,'only found '+steep+' sloped chunks to check')
 assert(shaded/steep>.9,'only '+shaded+' of '+steep+' sloped chunks came out with any relief')
}
// wanted(): the ring, nearest first, never over a chunk that has its own detailed mesh.
{
 const has=new Set(['0,0','0,1','1,0','-1,0','0,-1','3,3'])
 const w=wanted(24,24,id=>has.has(id))
 assert(w.length>200,'only '+w.length+' chunks in the ring')
 let last=-1
 for(const [i,j,d] of w){
  assert(!has.has(i+','+j),'covered a chunk that already has detail: '+i+','+j)
  assert(d>=NEAR-1e-9&&d<=FAR+1e-9,'chunk at '+d.toFixed(1)+' m is outside ['+NEAR+', '+FAR+']')
  assert(d>=last-1e-9,'the ring is not sorted nearest first')
  last=d
 }
 assert.equal(new Set(w.map(([i,j])=>i+','+j)).size,w.length,'the ring repeats a chunk')
 // complete: nothing in the band is left out
 const inRing=new Set(w.map(([i,j])=>i+','+j))
 for(let i=-20;i<=20;i++)for(let j=-20;j<=20;j++){
  const d=Math.hypot(i*B+B/2-24,j*B+B/2-24)
  if(d<NEAR||d>FAR||has.has(i+','+j))continue
  assert(inRing.has(i+','+j),'a hole in the ring at '+i+','+j)
 }
 // a shorter range is a subset, so Performance mode is the same land seen less far
 const near=new Set(wanted(24,24,id=>has.has(id),FAR*.62).map(([i,j])=>i+','+j))
 for(const id of near)assert(inRing.has(id),'the short ring left the long one at '+id)
 assert(near.size<inRing.size,'shortening the range changed nothing')
}
// Driving does not churn the pool: a car travelling one chunk keeps most of what it had.
{
 const before=new Set(wanted(0,0).map(([i,j])=>i+','+j))
 const after=wanted(B,0).map(([i,j])=>i+','+j)
 const kept=after.filter(id=>before.has(id)).length
 assert(kept/after.length>.8,'only '+(kept/after.length*100).toFixed(0)+'% of tiles survived one chunk of travel')
}
// The distant land carries the same snow line as the ground you drive on (city/alpine.js), so a white
// peak on the horizon is still white when you reach it - and nothing below the line is touched.
{
 let covered=0,bare=0,rocky=0
 for(const seed of [1,413,9001])for(let i=-16;i<=16;i+=1)for(let j=-10;j<=28;j+=1){
  const t=tile(seed,i,j)
  for(let q=0;q<N*N;q++){
   const a=Math.floor(q/N),b=q%N,x=i*B+a*SAMPLE,y=j*B+b*SAMPLE
   const corners=[[0,0],[1,0],[0,1],[1,1]].map(([u,v])=>height(seed,x+u*SAMPLE,y+v*SAMPLE))
   if(Math.max(...corners)<=0)continue                       // water paints itself
   const e=expected(seed,i,j,x,y)
   const want=e.snow
   const v=q*6,got=[t.color[v*3],t.color[v*3+1],t.color[v*3+2]]
   // Whatever the slope lighting does, it multiplies all three channels by one number in [.74, 1.2] -
   // so the quad must be its own ground, stripped to rock and snowed exactly as the rule says, times
   // one such number. Rock strata and snow cover are both checked by this one comparison.
   const k=got.map((c,n)=>c/e.tint[n])
   const flat=got.some(c=>c>=.999)        // clipped to white on a sunlit cap: the ratio no longer holds
   if(!flat)for(const r of k)assert(Math.abs(r-k[0])<.02&&r>.73&&r<1.21,
    'a quad at '+x+','+y+' of seed '+seed+' is not its own ground, rocked and snowed: got '+got+' want '+e.tint)
   if(e.rock>.9)rocky++
   if(want>.92){covered++;assert(got[0]>.65&&(flat||Math.abs(got[0]/got[2]-.939)<.04),'a summit quad at '+x+','+y+' was left bare: '+got)}
   if(want===0)bare++
  }
 }
 assert(covered>300,'only found '+covered+' snow-covered quads')
 assert(rocky>200,'only found '+rocky+' quads of bare rock - the cliffs are still grassy')
 assert(bare>covered*40,'the snow line is catching too much of the world: '+covered+' covered to '+bare+' bare')
}
// What grows on the ground breaks its colour up - and only where something grows. Sand, snow, tarmac
// and a river's cyan are left exactly as they were.
{
 const vary=t=>{
  const seen=new Set()
  for(let x=0;x<900;x+=47)for(let y=0;y<900;y+=53)seen.add(leafy(t,x,y).map(v=>v.toFixed(4)).join())
  return seen.size
 }
 const hex=h=>[1,3,5].map(k=>parseInt(h.slice(k,k+2),16)/255)
 for(const h of ['#4d7a52','#43685b','#7d9a5f'])
  assert(vary(hex(h))>40,'wooded ground '+h+' still comes out one flat colour')
 for(const h of ['#3996bd','#c9d3de','#5b6270','#a98d5c','#d98fb0','#87634c'])
  assert.equal(vary(hex(h)),1,'the canopy was painted over '+h+', which grows nothing')
 // it brightens and darkens about the ground's own colour rather than drifting off it
 const base=hex('#4d7a52')
 let lo=9,hi=0
 for(let x=0;x<1200;x+=31)for(let y=0;y<1200;y+=37){const k=leafy(base,x,y)[1]/base[1];lo=Math.min(lo,k);hi=Math.max(hi,k)}
 assert(lo>.78&&hi<1.24,'the canopy swings from '+lo.toFixed(2)+' to '+hi.toFixed(2)+' of the ground colour')
 assert(hi-lo>.18,'the canopy barely moves: '+lo.toFixed(2)+' to '+hi.toFixed(2))
 // and it is the same answer every time, or the hills would crawl as you drove
 assert.deepEqual(leafy(base,312,478),leafy(base,312,478))
 // rock has no canopy on it, whatever colour the zone is
 assert.deepEqual(leafy(base,312,478,0),base)
}
// The skyline painted on the sky dome is the country round you, not three sine waves. It has to follow
// the ground, change as you travel, close on itself, and never run away with the lift.
{
 const R=660,LIFT=1.5
 const ring=(cx,cy)=>skyline(1,cx,cy,R,LIFT)
 const flatSea=ring(0,-7000)          // far out past the world's land
 const mountains=ring(0,2600)
 assert.equal(flatSea.length,97,'the ring is not closed')
 assert.equal(flatSea[0],flatSea[96],'the ring does not join up')
 for(const r of [flatSea,mountains])for(const v of r){
  assert(Number.isFinite(v)&&v>=RIDGE_BASE-1e-9,'a ridge point came out at '+v)
  assert(v<RIDGE_BASE+400,'a ridge point at '+v.toFixed(0)+' m would fill the sky')
 }
 // it is the land: by a mountain range the skyline stands far higher than it does out at sea
 const high=r=>Math.max(...r)
 assert(high(mountains)>high(flatSea)+40,'the skyline by the mountains ('+high(mountains).toFixed(0)+
  ' m) is no higher than the one out at sea ('+high(flatSea).toFixed(0)+' m)')
 // and it is not a ring of one height: a skyline with no variation is a wall
 const spread=r=>Math.max(...r)-Math.min(...r)
 assert(spread(mountains)>50,'the skyline by the mountains only varies by '+spread(mountains).toFixed(0)+' m')
 // travelling changes it
 let moved=0
 for(let k=1;k<=8;k++){
  const a=ring(0,2600),b=ring(k*300,2600)
  if(a.some((v,i)=>Math.abs(v-b[i])>12))moved++
 }
 assert(moved>=6,'the skyline barely changes as you travel: '+moved+' of 8 places differ')
 // the highest ground at a bearing is what shows, not the nearest: a hill hidden behind a mountain
 // must not pull the skyline down
 const near=(s,x,y)=>Math.max(0,x)
 const flat=skyline(1,0,0,R,LIFT,96,()=>5)
 const bump=skyline(1,0,0,R,LIFT,96,(s,x,y)=>Math.hypot(x,y)>R+200?90:5)
 assert(Math.max(...bump)>Math.max(...flat)+100,'ground beyond the ring is not reaching the skyline')
}
// TREED says how many trees a region grows. It is measured data, not a guess, so it is checked against
// the thing it was measured from: generate the world again and count. Put trees in a new region and
// this fails until the table is told about it - which is the only way a table like this stays true.
{
 // `bambooStand` joined this list with the bamboo forest. It is a tree for the only purpose this
 // list serves - deciding whether a region grows a WOOD that horizon.js has to stand up in the middle
 // distance - and without it the Bamboo grove, which grows nine stands a chunk, was bare ground from
 // any hilltop. Adding a type here makes the check see MORE, so every zone that grows one has to be
 // in the table below or explained there.
 const TREES=['pine','snowpine','oak','palm','cypressHill','deadtree','cactus','alpine','bambooStand']
 const tally=new Map()
 for(const seed of [1,413,9001]){
  const w=new World(seed)
  // SWEEP WIDENED (30 Dec): a biome outside the twelve regions ringing the start can have its
  // nearest chunk past +-40 - the bamboo forest's is at ring 49 - so a window this size misses a
  // whole healthy family and reports its zones as 'no longer existing'. Wider window, same bar.
  for(let i=-60;i<=60;i++)for(let j=-60;j<=60;j++){
   w.stream(i*B,j*B,0)
   const b=w.at(i*B,j*B)
   if(!b)continue
   const e=tally.get(b.zone)||{c:0,t:0}
   e.c++;e.t+=b.items.filter(o=>TREES.includes(o.type)).length
   tally.set(b.zone,e)
  }
 }
 let checked=0,missing=[]
 for(const [zone,e] of tally){
  if(e.c<14)continue
  const real=e.t/e.c, said=treesIn(zone)
  checked++
  if(real>=2.5&&!said)missing.push(zone+' grows '+real.toFixed(1)+' a chunk and the table says none')
  if(said)assert(Math.abs(real-said)<Math.max(3,said*.65),
   'the table says '+zone+' grows '+said+' trees a chunk; the world grows '+real.toFixed(1))
 }
 assert(checked>18,'only sampled '+checked+' regions')
 assert.equal(missing.length,0,missing.join('; '))
 // and it does not invent woods that are not there. Every name in it has to be a region the sample
 // actually found - a key nobody ever visits is either a typo or a region that no longer exists, and
 // either way the table is lying about somewhere.
 const unseen=[]
 for(const zone of Object.keys(TREED)){
  const e=tally.get(zone)
  if(!e||e.c<4){unseen.push(zone);continue}
  assert(e.t/e.c>.5,'the table gives '+zone+' '+TREED[zone]+' trees a chunk; the world grows '+(e.t/e.c).toFixed(1))
 }
 // This used to allow exactly one exception - Amber Falls, which the old narrow sweep could not reach.
 // The widened sweep reaches it, so the exception is gone and the rule is simply: every zone the table
 // names must actually occur. An allowance for a thing that is no longer true is just a hole.
 assert.deepEqual(unseen,[],'the table names regions this sweep never produced: '+unseen.join(', ')
  +' - either they no longer exist, or the table is naming places that never did')
 assert(Object.keys(TREED).length>18,'the table covers only '+Object.keys(TREED).length+' regions')
 assert.equal(treesIn('Nowhere At All'),0,'an unknown region was given trees')
}
console.log('distance: '+checked+' tints pinned to the real world, tiles, sink, water and the ring - ok')
