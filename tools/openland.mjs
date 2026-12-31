#!/usr/bin/env node
// IS THERE ANYWHERE TO GO ONCE YOU ARE OUT OF THE CITY?
//
// Robert: "prioritize adding in large open relatively flat nature areas with lots of wild life and
// trees to make escaping cops easier once you get outside the city."
//
// There are three different things in that sentence and a check that measures one of them passes a
// world that fails the other two. The countryside can be 25% of the map and still be useless to a
// pursuit if it arrives in 144 m patches between city blocks; it can be in one piece and still be
// useless if it is full of boulders; and it can be empty and still be nowhere you would want to be.
// So this measures all three, against the world the generator really builds:
//
//   1. HOW MUCH.   What share of the world outside the city box is open country at all.
//   2. HOW BIG.    Open country joined edge to edge: the largest piece, and the mean piece. This is
//                  the one the old world failed - it was 24.4% countryside in 47 pieces averaging
//                  10.8 chunks, because the picker chose one 3 x 3 block at a time.
//   3. HOW FAR.    From the middle of a piece of country, how far can you actually drive in a
//                  straight line before water, an unshiftable thing or ground too steep to climb
//                  stops you - the only one of the three that is about ESCAPING anything. It also
//                  reports WHAT stopped you, counted, because the answer decides whose fix it is:
//                  'steep' and 'water' are the terrain and the bay, an item is whoever placed it.
//
// MEASURED on its own sweep - seed 413, i and j -20..20, the 1,357 chunks outside the city box:
//
//                            before   after
//   open country              23.5%   28.9%
//   pieces / mean size      36/8.9  29/13.5
//   largest piece           97 chunks  100     (a coast corridor; all but unchanged, and said so)
//   straight run, median      208 m   264 m
//   stopped by a boulder        147      62
//
// WHAT IT DOES NOT ASSERT, and this is the honest part: the straight run is capped by two things
// this file's owner does not control. Bluewater Bay runs down every ninth chunk column of the whole
// map, so no open country anywhere can be wider than eight chunks - 384 m - whatever the picker
// does; and 'steep' is the commonest stop of all, which is the world's own mountains and gorges
// doing their job. The run is therefore reported and floored well under today's value rather than
// chased.
import assert from 'node:assert/strict'
import {World,B} from '../city/world.js'
import {ground,TERRAIN} from '../city/terrain.js'

const SEED=413, R=20, w=new World(SEED)
const open=new Set(); let chunks=0, flat=0
const zoneOf=new Map()
for(let i=-R;i<=R;i++)for(let j=-R;j<=R;j++){
 if(Math.max(Math.abs(i+.5),Math.abs(j+.5))<=9)continue              // inside the city box
 let b;try{w.stream(i*B,j*B,0);b=w.at(i*B,j*B)}catch(e){continue}
 if(!b||!b.zone)continue
 chunks++
 const hard=(b.items||[]).filter(o=>o.block&&!o.gone&&!o.pave&&!o.inner&&o.mat==='stone').length
 let wet=0
 for(let a=6;a<48;a+=12)for(let c=6;c<48;c+=12){
  let s;try{s=w.surface(i*B+a,j*B+c)}catch(e){continue}
  if(s==='water'||s==='ice')wet++
 }
 if(!b.rural||wet||hard>2)continue
 open.add(i+','+j); zoneOf.set(i+','+j,b.zone)
 // how flat: the mean fall over 8 m across the chunk, off the ground the car drives on
 let sum=0,n=0
 for(let a=4;a<44;a+=8)for(let c=4;c<44;c+=8){
  const x=i*B+a,y=j*B+c,d=4
  sum+=Math.hypot((ground(SEED,x+d,y)-ground(SEED,x-d,y))/(2*d),(ground(SEED,x,y+d)-ground(SEED,x,y-d))/(2*d));n++
 }
 if(sum/n<.08)flat++
}
assert(chunks>1200,'only '+chunks+' chunks outside the city box - the sweep is wrong, not the world')

// --- the pieces -------------------------------------------------------------------------------
const sizes=[],seen=new Set(),middles=[]
for(const k of open){
 if(seen.has(k))continue
 const stack=[k],piece=[];seen.add(k)
 while(stack.length){
  const key=stack.pop(),[a,b]=key.split(',').map(Number);piece.push([a,b])
  for(const [da,db] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const q=(a+da)+','+(b+db)
   if(open.has(q)&&!seen.has(q)){seen.add(q);stack.push(q)}
  }
 }
 sizes.push(piece.length)
 for(let n=0;n<piece.length;n+=6)middles.push(piece[n])
}
sizes.sort((a,b)=>b-a)
const mean=sizes.reduce((s,x)=>s+x,0)/sizes.length

// --- the straight run -------------------------------------------------------------------------
const reasons=new Map(), why=r=>reasons.set(r,(reasons.get(r)||0)+1)
const runs=[]
for(const [i,j] of middles){
 const x0=i*B+24,y0=j*B+24
 let best=0,any=false
 for(let k=0;k<12;k++){
  const a=k*Math.PI/6,sx=Math.sin(a),sy=Math.cos(a)
  let d=0
  for(;d<700;d+=4){
   const x=x0+sx*d,y=y0+sy*d
   let s;try{w.stream(x,y,0);s=w.surface(x,y)}catch(e){break}
   if(s==='water'||s==='ice'||s==='lava'){why('water');break}
   if(Math.hypot((ground(SEED,x+4,y)-ground(SEED,x-4,y))/8,(ground(SEED,x,y+4)-ground(SEED,x,y-4))/8)>TERRAIN.scarp){why('steep');break}
   let hit=null
   for(const o of w.near(x,y,4))if(o.block&&!o.gone&&!o.pave&&!o.inner&&o.mat==='stone'&&
    Math.abs(x-o.x)<o.w/2+1.6&&Math.abs(y-o.y)<o.l/2+1.6){hit=o.type;break}
   if(hit){why(hit);break}
  }
  if(d>0)any=true
  if(d>best)best=d
 }
 if(any)runs.push(best)
}
runs.sort((a,b)=>a-b)
const rq=f=>runs[Math.min(runs.length-1,Math.floor(f*runs.length))]
assert(runs.length>30,'only '+runs.length+' places in open country could be driven from at all')

// --- what it has to be ------------------------------------------------------------------------
// Every floor is under what the world measures today, so this goes red on a world that has got
// worse rather than nagging about the one that is fine.
const share=100*open.size/chunks
assert(share>=26,'only '+share.toFixed(1)+'% of the world outside the city is open country you '
 +'could drive across - it was 23.5% before this was built and 28.9% after')
assert(mean>=11.5,'open country comes in '+sizes.length+' pieces averaging '+mean.toFixed(1)+' chunks. '
 +'It was 8.9 when the picker chose one 3 x 3 block at a time, which is what made the countryside '
 +'a set of patches between city blocks rather than somewhere to lose a pursuit')
assert(sizes[0]>=80,'the largest unbroken piece of open country is '+sizes[0]+' chunks')
assert(rq(.5)>=235,'the median straight drive across open country is '+rq(.5)+' m')
// and what stands in it is what a car can get through: a pine is wood and a cruiser goes through
// it, a boulder is stone and city/game.js's material table makes it unshiftable at any speed
const rocks=reasons.get('boulder')||0
assert(rocks<80,'a boulder ended '+rocks+' straight drives across country. It was 147 while one draw '
 +'in six of the open-country scatter was a rock in every rural zone there is, which is a boulder '
 +'field laid over grazing land - city/groundcover.js countryOf() says which country is really rock')
// and it is country, not a car park: the thing you escape INTO has to be worth being in
const woods=[...open].filter(k=>['Pine forest','Orchards'].includes(zoneOf.get(k))).length
assert(woods>=70,'only '+woods+' chunks of the open country are wooded country (Pine forest or '
 +'Orchards). Robert asked for trees and wildlife, and the fauna files place a bear, a lynx, a goat, '
 +'a tortoise and a dozen insects by those zone names - no zone, no animals')

console.log('openland: '+share.toFixed(1)+'% of the world outside the city is open country ('+open.size
 +' of '+chunks+' chunks, '+(100*flat/open.size).toFixed(0)+'% of it fairly flat) · '+sizes.length
 +' pieces, largest '+sizes[0]+' chunks ('+(sizes[0]*B*B/1e6).toFixed(2)+' km2), mean '+mean.toFixed(1)
 +' · straight run p25 '+rq(.25)+' m, median '+rq(.5)+', p75 '+rq(.75)+' over '+runs.length+' places · '
 +'stopped by '+[...reasons].sort((a,b)=>b[1]-a[1]).slice(0,5).map(([r,n])=>r+' '+n).join(', '))
