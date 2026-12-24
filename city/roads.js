// Stacked roads (PLAN-ROADS.md R1): drivable decks up in the air - elevated expressways through the cities and high
// bridges across the oceans - with real ground underneath: you drive on top, or underneath, and they're different
// places (cross streets pass under the expressway, boats sail under the bridges).
//
// A deck is an item {type:'span', ax:'y'|'x', a0, a1}: a flat road surface whose height (ABSOLUTE - terrain.js
// metres, not above the ground under it) runs from a0 at its low-coordinate end to a1 at the other, along ax.
// game.js gives every car and walker a floor (the highest deck surface at or just under it - deckFloor); the
// physics lands on that floor instead of the ground. Guards are solid blocks with a bottom (z0): a deck's railings,
// up at the deck's level, so things under the deck pass beneath them. o.g is the ground under the item's middle
// (models draw heights above it; third.js stands it there - the same ground() - so the absolute heights come out).
import {bearing,boulevard,closed} from './network.js'
import {preserve} from './outdoors.js'
import {skyway} from './skyway.js'
import {bypass,mix,skyBlock} from './region.js'
import {B,mod,biomeAt,zone,ocean,OC,OCEAN,landmark} from './world.js'
import {ground,TERRAIN} from './terrain.js'
import {coastChunk,soundChunk,bwOverlay} from './breakwater.js'
const W=15,CLEAR=5.8,RAMP0=8
// (no pier stands in the water: the deck spans the bay's channel, a canal, a river - boats pass under it)
const WET=new Set(['Bluewater Bay','Grand canal','Canal town','River','Frozen river','Lava river','Chocolate river'])
// Expressways: a chunk column (i = 4 mod 18) through the cities, two chunks clear of any other biome or the sea;
// ramps down to the streets at both ends, on/off ramps every six chunks, a green sign every four.
const runs=new Map
// (not over a lake or an airport either: its corridor's cleared, and they lost their docks, their terminal and tower)
function city(seed,i,j){if(biomeAt(seed,i,j)!=='city'||coastChunk(i,j)||soundChunk(i,j))return false;const z=zone(seed,i,j);return z!=='Open ocean'&&z!=='Lake'&&z!=='Airport'}
export function expressway(seed,i,j){
 if(mod(i,18)!==4)return null
 const ok=k=>city(seed,i,k)&&city(seed,i,k-2)&&city(seed,i,k+2)
 if(!ok(j))return null
 // (its ends: walk up and down the column to where it stops - cached per run)
 const key=seed+':'+i+':'+j;if(runs.has(key))return runs.get(key)
 let j0=j,j1=j;while(ok(j0-1)&&j-j0<400)j0--;while(ok(j1+1)&&j1-j<400)j1++
 if(j1-j0<3){for(let k=j0;k<=j1;k++)runs.set(seed+':'+i+':'+k,null);return null}
 const r={i,j0,j1};for(let k=j0;k<=j1;k++)runs.set(seed+':'+i+':'+k,r)
 if(runs.size>20000)runs.clear()
 return r
}
// (not within two chunks of a row an east-west expressway could cross on: its connectors are there instead)
const inter=(r,j)=>mod(j,6)===3&&j>=r.j0+2&&j<=r.j1-2&&![-2,-1,0,1,2].some(d=>mod(j+d,18)===13)
// ... and east-west ones along chunk rows (j = 13 mod 18), up a level (6.6 m higher) where they cross a north-south
// one - the decks stack, the lower one passing under
const rowRuns=new Map
export function expresswayEW(seed,i,j){
 if(mod(j,18)!==13)return null
 const ok=k=>city(seed,k,j)&&city(seed,k-2,j)&&city(seed,k+2,j)
 if(!ok(i))return null
 const key=seed+':'+i+':'+j;if(rowRuns.has(key))return rowRuns.get(key)
 let i0=i,i1=i;while(ok(i0-1)&&i-i0<400)i0--;while(ok(i1+1)&&i1-i<400)i1++
 if(i1-i0<3){for(let k=i0;k<=i1;k++)rowRuns.set(seed+':'+k+':'+j,null);return null}
 const r={j,i0,i1};for(let k=i0;k<=i1;k++)rowRuns.set(seed+':'+k+':'+j,r)
 if(rowRuns.size>20000)rowRuns.clear()
 return r
}
// (a chunk where the two cross; the edge x = e*B raised if a crossing chunk is either side of it)
const crossing=(seed,i,j)=>mod(i,18)===4&&mod(j,18)===13&&!!expressway(seed,i,j)&&!!expresswayEW(seed,i,j)
const raised=(seed,e,j)=>crossing(seed,e,j)||crossing(seed,e-1,j)
// the ocean bridges: across the middle row of every ocean, shore to shore
export function bridgeRow(seed,i,j){
 const oi=Math.floor(i/OC),oj=Math.floor(j/OC)
 if(mod(j,OC)!==9||!ocean(seed,oi,oj))return null
 return {oi,oj,x0:oi*OCEAN+6.6,x1:(oi+1)*OCEAN-6.6,y:j*B+24}
}
// the expressway's deck height at the chunk edge y = j*B (CLEAR above the ground there)
const edge=(seed,cx,j)=>ground(seed,cx,j*B)+CLEAR
// a connector of the interchange at crossing chunk (i, jc): side 1 from the upper deck's north edge down north to the
// lower deck's east side (merging at y = (jc+1)B + 38); side -1 from its south edge down south to the west side
// (merging at (jc-1)B + 10). H(y): its height along it
function connector(seed,i,jc,side){
 const cx=i*B+24,cy=jc*B+24,x=cx+side*11.25,u=x-i*B
 const E=e=>ground(seed,e*B,cy)+CLEAR+(raised(seed,e,jc)?6.6:0),top=E(i)+(E(i+1)-E(i))*u/48
 const ns=(k,v)=>edge(seed,cx,k)+(edge(seed,cx,k+1)-edge(seed,cx,k))*v/48
 const ya=side>0?cy+7.5:cy-7.5,yb=side>0?(jc+1)*B+38:(jc-1)*B+10,T=side>0?ns(jc+1,38):ns(jc-1,10)
 return {H:yy=>top+(T-top)*(yy-ya)/(yb-ya)}
}
// the bridge's height along x (it climbs 8.5% off each shore to 15.5 m over the water)
function span(seed,br,x){
 const gw=ground(seed,br.x0,br.y),ge=ground(seed,br.x1,br.y)
 return Math.min(gw+.085*(x-br.x0),ge+.085*(br.x1-x),15.5+Math.min(gw,ge))
}
// a deck's surface (absolute) at a point on it
export const deckAt=(o,x,y)=>o.a0+(o.a1-o.a0)*Math.min(1,Math.max(0,o.ax==='x'?(x-o.x)/o.w+.5:(y-o.y)/o.l+.5))
// the floor under a body (cars, walkers): the highest deck surface at most `step` above it (z: height above the
// ground G), as a height above the ground - 0 when it's on no deck. Also its slope, for how a car sits on it.
export function deckFloor(near,a,G,step=.7){
 let f=-Infinity,deck=null;const z=a.z||0
 // INSIDE A BUILDING THE GROUND IS 600 M AWAY. An inside's floors are decks, hundreds of metres under
 // the street (inside.js), so "no deck under you" there does not mean the ground - it means a hole in
 // a floor, over a stairwell or a lift shaft. Fall through one with the ordinary rule and you are not
 // falling at all: you snap to z=0, which is the pavement, inside the building you were standing in.
 // So inside, look much further down for what you are over, and when there is nothing, stand on this
 // storey's own floor (interiors.js then steps you back out of the shaft).
 const drop=a.inside?12:3
 for(const o of near){
  if(o.type!=='span'||o.gone||Math.abs(a.x-o.x-(o.shear||0)*(a.y-o.y)/o.l)>o.w/2||Math.abs(a.y-o.y-(o.shiftY||0)*(a.x-o.x)/o.w)>o.l/2)continue
  const s=deckAt(o,a.x,a.y)-G
  if(s<=z+step&&s>=z-drop&&s>f){f=s;deck=o}
 }
 // (no deck: the ground - unless it's one of the decks in the ground's place, an inside's floor: inside.js)
 if(!deck&&a.inside)return [a.inside.FA-G,null]
 return deck&&(f>0||deck.floor)?[f,deck]:[0,null]
}
// the decks, railings, piers, ramps and signs in chunk (i, j) (appended to what the chunk already has; whatever stood
// where they go is cleared away)
export function roadsIn(seed,i,j,b){
 if(skyBlock(seed,i,j))return skyway(seed,b)
 const run=boulevard(seed,i,j)
 if(run){
  b.merge=(j>run.start?1:0)|(j+1<run.end?2:0)
  b.fastSide=run.i===null?null:run.i===i?0:48
  // Keep travel lanes open and remove pickups on retired pavement.
  b.items=b.items.filter(o=>{
   const u=o.x-b.x,v=o.y-b.y
   if(b.fastSide!=null&&Math.abs(u-b.fastSide)<6.6&&['ramp','cone','vehicle','deadtree'].includes(o.type))return false
   return u<6.6||u>41.4||!((b.merge&1&&v<6.6)||(b.merge&2&&v>41.4))
  })
 }
 patternsIn(seed,i,j,b);signalsIn(seed,i,j,b)
 const r=expressway(seed,i,j),br=bridgeRow(seed,i,j)
 if(!r&&!br&&!expresswayEW(seed,i,j))return
 const id=b.id,x=i*B,y=j*B,items=[];let n=0
 const put=o=>{o.id=id+'/r'+(n++);o.owner=id;items.push(o);return o}
 // a deck piece, with the ground under its middle
 const deck=(cx,cy,w,l,ax,a0,a1)=>put({type:'span',x:cx,y:cy,w,l,ax,a0,a1,g:ground(seed,cx,cy),h:Math.max(a0,a1)-ground(seed,cx,cy),block:false})
 // railings along a deck (pieces 6 m long, their bottoms up at the deck where there's room under it - else walls
 // down to the ground: a ramp's sides), and an end wall across
 const guard=(cx,cy,w,l,top,low=Infinity,ht=.95)=>{
  const g=ground(seed,cx,cy),rel=top-g,lo=low-g
  return put({type:'guard',x:cx,y:cy,w,l,g,z0:rel<4.6?0:Math.max(0,Math.min(rel-.7,lo-.5)),h:rel+ht,block:true,mat:'stone',top:rel})
 }
 if(r){
  const cx=x+24,v0=j===r.j0?RAMP0:0,v1=j===r.j1?48-RAMP0:48
  const A0=j===r.j0?ground(seed,cx,y+RAMP0)+.04:edge(seed,cx,j),A1=j===r.j1?ground(seed,cx,y+48-RAMP0)+.04:edge(seed,cx,j+1)
  const S=v=>A0+(A1-A0)*(v-v0)/(v1-v0)
  // clear the corridor (the interior: the cross streets at the chunk's ends stay)
  const wide=inter(r,j)||inter(r,j-1)||inter(r,j+1)
  b.items=b.items.filter(o=>!(o.y>y+7&&o.y<y+41&&Math.abs(o.x-cx)<o.w/2+(wide?17.4:9.5)))
  deck(cx,y+(v0+v1)/2,W,v1-v0,'y',A0,A1)
  b.hw={ax:'y',x:cx,a:y+v0,b:y+v1}
  // on/off ramps: the east one climbs north from the street to the deck (merging in the next chunk), the west one
  // climbs south (merging in the chunk before)
  const ramps=[]
  if(inter(r,j)){
   const e=cx+11.25,wx=cx-11.25,Ae=ground(seed,e,y+RAMP0)+.04,Aw=ground(seed,wx,y+48-RAMP0)+.04
   deck(e,y+(RAMP0+48)/2,6.5,48-RAMP0,'y',Ae,A1);ramps.push({side:1,from:RAMP0,to:48,S:v=>Ae+(A1-Ae)*(v-RAMP0)/(48-RAMP0)})
   deck(wx,y+(48-RAMP0)/2,6.5,48-RAMP0,'y',A0,Aw);ramps.push({side:-1,from:0,to:48-RAMP0,S:v=>A0+(Aw-A0)*v/(48-RAMP0)})
  }
  // (the merge lanes: alongside the deck at its height, open to it)
  const merge=[]
  // (the lane runs on 28 m; its last 8 its railing steps in to the deck's edge - a taper you merge along)
  if(inter(r,j-1)){deck(cx+11.25,y+14,6.5,28,'y',S(0),S(28));merge.push({side:1,from:0,to:20,end:28})}
  if(inter(r,j+1)){deck(cx-11.25,y+34,6.5,28,'y',S(20),S(48));merge.push({side:-1,from:28,to:48,end:20})}
  // an interchange where an east-west expressway crosses over (interchange()): its connectors come down to merge
  // here - in the chunk north of it on the east side, south of it on the west
  const link=[]
  if(crossing(seed,i,j-1)){const c=connector(seed,i,j-1,1);deck(cx+11.25,y+19,6.5,38,'y',c.H(y),c.H(y+38));deck(cx+11.25,y+43,6.5,10,'y',S(38),S(48));merge.push({side:1,from:30,to:48,end:48,link:true});link.push({side:1,from:0,to:30,H:c.H})}
  if(crossing(seed,i,j+1)){const c=connector(seed,i,j+1,-1);deck(cx-11.25,y+29,6.5,38,'y',c.H(y+10),c.H(y+48));deck(cx-11.25,y+5,6.5,10,'y',S(0),S(10));merge.push({side:-1,from:0,to:18,end:0,link:true});link.push({side:-1,from:18,to:48,H:c.H})}
  if(crossing(seed,i,j)){
   const e=connector(seed,i,j,1),wv=connector(seed,i,j,-1)
   deck(cx+11.25,y+39.75,6.5,16.5,'y',e.H(y+31.5),e.H(y+48));link.push({side:1,from:31.5,to:48,H:e.H})
   deck(cx-11.25,y+8.25,6.5,16.5,'y',wv.H(y),wv.H(y+16.5));link.push({side:-1,from:0,to:16.5,H:wv.H})
  }
  for(const q of link)for(let v=q.from;v<q.to-.01;v+=4){const e=Math.min(q.to,v+4),m=(v+e)/2;for(const x of [8.05,14.75])guard(cx+q.side*x,y+m,.4,e-v,q.H(y+m))}
  for(const q of merge)if(q.link)for(let k=0;k<4;k++){const v=q.side>0?41+k*2:7-k*2;guard(cx+q.side*(14.75-1.75*(k+1)),y+v,2.2,2,S(v))}
  for(let v=v0;v<v1-.01;v+=6){
   const len=Math.min(6,v1-v),m=v+len/2,top=S(m)
   for(const side of [-1,1]){
    const mg=merge.find(q=>q.side===side&&m>Math.min(q.from,q.end)&&m<Math.max(q.to,q.end)),rp=ramps.find(q=>q.side===side&&m>q.from&&m<q.to)
    if(mg)guard(cx+side*14.75,y+m,.5,len,top)                       // (the merge lane's outer railing)
    else if(rp){guard(cx+side*7.75,y+m,.5,len,top,rp.S(m));guard(cx+side*14.75,y+m,.5,len,rp.S(m))}
    else guard(cx+side*7.75,y+m,.5,len,top)
   }
   guard(cx,y+m,.6,len,top,top,.8)                                  // (the median)
  }
  // a merge lane's taper: four short railings stepping in from its outer edge to the deck's
  for(const q of merge)if(!q.link)for(let k=0;k<4;k++){const v=q.side>0?21+k*2:27-k*2;guard(cx+q.side*(14.75-1.75*(k+1)),y+v,2.2,2,S(v))}
  // piers mid-span (two columns and a cap beam), where there's room under the deck
  const mid=S(24)-ground(seed,cx,y+24)
  if(mid>4.6&&!(j===r.j0||j===r.j1)&&!WET.has(zone(seed,i,j))){
   put({type:'pier',x:cx,y:y+24,w:12,l:1.5,h:mid-.9,g:ground(seed,cx,y+24),block:false})
   for(const s of [-1,1])put({type:'col',x:cx+s*4.6,y:y+24,w:1.5,l:1.5,h:mid-.9,block:true,mat:'stone',g:ground(seed,cx+s*4.6,y+24)})
  }
  // a green sign over the deck: the next district north (on its south face) and south (on its north face)
  if(mod(j,4)===1&&j>r.j0&&j<r.j1&&!inter(r,j)&&!expresswayEW(seed,i,j)&&!crossing(seed,i,j-1)&&!crossing(seed,i,j+1)){
   const ahead=zone(seed,i+1,Math.min(r.j1,j+5)),back=zone(seed,i+1,Math.max(r.j0,j-5)),g=ground(seed,cx,y+24)
   put({type:'gantry',x:cx,y:y+24,w:16.4,l:.7,h:S(24)-g+7.2,top:S(24)-g,g,txt:[ahead,back],block:false})
  }
 }
 const re=expresswayEW(seed,i,j)
 if(re){
  // the east-west expressway: the same deck, turned (along x); no on/off ramps of its own - its ends come down to the
  // streets; over a north-south expressway it's a level up
  const cy=y+24,u0=i===re.i0?RAMP0:0,u1=i===re.i1?48-RAMP0:48
  const E=e=>ground(seed,e*B,cy)+CLEAR+(raised(seed,e,j)?6.6:0)
  const A0=i===re.i0?ground(seed,x+RAMP0,cy)+.04:E(i),A1=i===re.i1?ground(seed,x+48-RAMP0,cy)+.04:E(i+1)
  const S=u=>A0+(A1-A0)*(u-u0)/(u1-u0)
  b.items=b.items.filter(o=>!(o.x>x+7&&o.x<x+41&&Math.abs(o.y-cy)<o.l/2+9.5))
  deck(x+(u0+u1)/2,cy,u1-u0,W,'x',A0,A1)
  b.hw2={ax:'x',y:cy,a:x+u0,b:x+u1}
  for(let u=u0;u<u1-.01;u+=6){
   const len=Math.min(6,u1-u),m=u+len/2,top=S(m)
   for(const side of [-1,1]){
    // (at a crossing the connectors leave from its north side east of the lower deck, its south side west of it)
    if(crossing(seed,i,j)&&(side>0?x+m>x+24+8&&x+m<x+24+14.6:x+m>x+24-14.6&&x+m<x+24-8))continue
    guard(x+m,cy+side*7.75,len,.5,top)
   }
   guard(x+m,cy,len,.6,top,top,.8)
  }
  const mid=S(24)-ground(seed,x+24,cy)
  if(mid>4.6&&i!==re.i0&&i!==re.i1&&!crossing(seed,i,j)&&!WET.has(zone(seed,i,j))){
   put({type:'pier',x:x+24,y:cy,w:1.5,l:12,h:mid-.9,g:ground(seed,x+24,cy),block:false,ax:'x'})
   for(const s of [-1,1])put({type:'col',x:x+24,y:cy+s*4.6,w:1.5,l:1.5,h:mid-.9,block:true,mat:'stone',g:ground(seed,x+24,cy+s*4.6)})
  }
 }
 if(br){
  b.items=b.items.filter(o=>!(Math.abs(o.y-br.y)<9&&o.x>=br.x0-1&&o.x<=br.x1+1))
  const a=Math.max(x,br.x0),e=Math.min(x+B,br.x1)
  b.hw={ax:'x',y:br.y,a,b:e}
  for(let u=a;u<e-.01;u+=16){
   const len=Math.min(16,e-u)
   deck(u+len/2,br.y,len,11,'x',span(seed,br,u),span(seed,br,u+len))
   for(let k=0;k<len-.01;k+=8){const l2=Math.min(8,len-k),m=u+k+l2/2;for(const s of [-1,1])guard(m,br.y+s*5.75,l2,.5,span(seed,br,m))}
  }
  const m=x+24,top=span(seed,br,m),g=ground(seed,m,br.y)
  if(m>br.x0&&m<br.x1&&top-g>4.6){
   // two towers a third of the way out from each shore, cables down to the deck; plain piers elsewhere
   const ci=mod(i,OC),tower=ci===6||ci===11
   put({type:tower?'pylon':'pier',x:m,y:br.y,w:tower?2.6:1.5,l:tower?16:10,h:tower?top-g+34:top-g-.9,top:top-g,g,block:false,ax:'x'})
   for(const s of [-1,1])put({type:'col',x:m,y:br.y+s*(tower?7.2:3.6),w:tower?2.4:1.4,l:tower?2.4:1.4,h:tower?top-g+34:top-g-.9,block:true,mat:'stone',g})
  }
 }
 b.items.push(...items)
}

// Street patterns (PLAN-ROADS.md R2), drawn into the town's ground over the grid: roundabouts at some crossroads,
// diagonal avenues cutting across the blocks (triangular lots either side), and in the suburbs curved streets -
// crescents looping in off a road and back, cul-de-sacs ending in a turning circle. Everything that stood where they
// go is cleared; the ground drawing (paintOver), what's underfoot (overAt) and the maps all know them; traffic goes
// round the roundabouts (traffic.js).
const TOWN=['Downtown','Orchards','Pine forest','The Heights','Old town','Sunset Strip'],SUBURB=['Orchards','Pine forest','The Heights']
const hh=(seed,i,j)=>Math.imul(seed^Math.imul(i,73856093)^Math.imul(j,19349663),1597334677)>>>0
// (not the start's own blocks, the way they've always been: its first ramp, the strip)
const town=(seed,i,j)=>{if(skyBlock(seed,i,j)||mod(i,18)===4||i>=-2&&i<=1&&j>=-3&&j<=1||biomeAt(seed,i,j)!=='city')return false;const z=zone(seed,i,j);return TOWN.includes(z)&&!landmark(seed,i,j,z)}
// Offset whole diagonal families per seed. Keep the intercept constant
// along a chain so a new chunk continues the same avenue in either direction.
export function diag(seed,i,j){
 const d=bearing(seed,i,j)
 if(!d||!town(seed,i,j)||bypass(seed,i,j)||preserve(seed,i,j)||boulevard(seed,i,j)||mod(j,18)===13)return 0
 return d
}
const retired=(s,i,j)=>closed(s,i,j)||closed(s,i-1,j)
const onDiag=(seed,I,J)=>!!(bypass(seed,I,J)||bypass(seed,I-1,J)||bypass(seed,I,J-1)||bypass(seed,I-1,J-1)||diag(seed,I,J)&1||diag(seed,I-1,J-1)&1||diag(seed,I-1,J)&2||diag(seed,I,J-1)&2)
// a roundabout at the crossroads (I*B, J*B): one in ten of them in town, none where an avenue crosses
const rbs=new Map
export function roundabout(seed,I,J){
 const k=seed+':'+I+':'+J;if(rbs.has(k))return rbs.get(k)
 const ok=mod(I+J,2)===0&&hh(seed^0x70b,I,J)%5===0&&town(seed,I-1,J-1)&&town(seed,I,J-1)&&town(seed,I-1,J)&&town(seed,I,J)&&!onDiag(seed,I,J)&&!retired(seed,I,J)&&
  boulevard(seed,I,J)?.i!==I&&boulevard(seed,I,J-1)?.i!==I
 if(rbs.size>40000)rbs.clear()
 rbs.set(k,ok);return ok
}
// a curved street in a suburban block: -1, or 0-3 a crescent (looping in off the road on side 0-3 and back), 4-7 a
// cul-de-sac
export function crescent(seed,i,j){
 if(!town(seed,i,j)||boulevard(seed,i,j)||!SUBURB.includes(zone(seed,i,j))||diag(seed,i,j))return -1
 const v=hh(seed^0xc7e5,i,j);return v%5===0?(v>>>5)%8:-1
}
const rot=([u,v],k)=>{for(let n=0;n<k;n++)[u,v]=[48-v,u];return [u,v]}
const bez=(p,n)=>{const o=[];for(let k=0;k<=n;k++){const t=k/n,s=1-t;o.push([0,1].map(d=>s*s*s*p[0][d]+3*s*s*t*p[1][d]+3*s*t*t*p[2][d]+t*t*t*p[3][d]))}return o}
// the patterns in chunk (i, j), in its own coordinates (0-48): {lines:[{pts, w, bulb}], rb:[corners]} or null
export function overlays(seed,i,j){
 if(skyBlock(seed,i,j))return null
 // (the coast south of the start: only its road, from the chunks at its ends - breakwater.js)
 if(coastChunk(i,j))return bwOverlay(seed,i,j)
 if(soundChunk(i,j))return null
 const lines=[],d=diag(seed,i,j),c=crescent(seed,i,j),rb=[]
 // A seeded pass through a three-block district. The middle bend returns
 // to the ridge, connecting at the same junction as the next section.
 const wild=zone(seed,i,j)
 if(['Dune sea','Ash plains','Snowy pines','Obsidian field'].includes(wild)){
  const n=mix(seed,Math.floor(i/3),Math.floor(j/3)),side=n&1?1:-1
  const row=mod(j,3),dir=row===1?-side:side
  if(mod(i,3)===(side>0?1:0)){
   const skew=3+(n>>>4)%7
   const pts=bez([[0,0],[skew,24],[48-skew,24],[48,48]],24)
   if(dir<0)for(const p of pts)p[0]=48-p[0]
   return {lines:[{pts,w:10.6,scenic:true,pass:true}],rb:[],sig:'|ridge'+dir+'-'+skew}
  }
 }
 const bend=bypass(seed,i,j)
 if(bend){
  const k=mix(seed,i,j)%4
  const pts=bez([[0,0],[4+k*3,20],[44-k*3,28],[48,48]],16)
  if(bend<0)for(const p of pts)p[0]=48-p[0]
  return {lines:[{pts,w:9.4,scenic:true}],rb:[],sig:'|bend'+bend+'-'+k}
 }
 if(d&1)lines.push({pts:[[0,0],[48,48]],w:11,avenue:true})
 if(d&2)lines.push({pts:[[48,0],[0,48]],w:11,avenue:true})
 if(c>=0){
  const side=c&3
  if(c<4)lines.push({pts:bez([[15,3],[15,36],[33,36],[33,3]],14).map(q=>rot(q,side)),w:6.4})
  else lines.push({pts:[[24,3],[24,26]].map(q=>rot(q,side)),w:6.4,bulb:rot([24,30],side)})
 }
 for(const [a,b] of [[0,0],[1,0],[0,1],[1,1]])if(roundabout(seed,i+a,j+b))rb.push([a*48,b*48])
 return lines.length||rb.length?{lines,rb,sig:'|'+d+'.'+c+'.'+rb.map(q=>q.join('')).join('')}:null
}
const seg=(u,v,[ax,ay],[bx,by])=>{const dx=bx-ax,dy=by-ay,t=Math.max(0,Math.min(1,((u-ax)*dx+(v-ay)*dy)/(dx*dx+dy*dy)));return Math.hypot(u-ax-t*dx,v-ay-t*dy)}
// what's underfoot at (u, v) in a chunk with patterns: 'road', a roundabout's middle ('grass'), or null (the rest)
export function overAt(ov,u,v,pad=0){
 for(const r of ov.rb){const d=Math.hypot(u-r[0],v-r[1]);if(d<14+pad)return d<5.6-pad?'grass':'road'}
 for(const L of ov.lines){
  if(L.bulb&&Math.hypot(u-L.bulb[0],v-L.bulb[1])<7.2+pad)return 'road'
  for(let k=0;k+1<L.pts.length;k++)if(seg(u,v,L.pts[k],L.pts[k+1])<L.w/2+pad)return L.surface||'road'
 }
 return null
}
// a race track's oval (world.js racetrack): a stadium shape round the lot's middle - straights 14 m, ends of 7 m radius
// - as points along it; `inset` metres in from its centre line (the tyre walls round the infield)
export function raceTrack(inset=0){
 const pts=[],r=7-inset
 for(let k=0;k<=6;k++)pts.push([17+k*14/6,17+inset])
 for(let k=1;k<=10;k++){const a=-Math.PI/2+k*Math.PI/10;pts.push([31+Math.cos(a)*r,24+Math.sin(a)*r])}
 for(let k=1;k<=6;k++)pts.push([31-k*14/6,31-inset])
 for(let k=1;k<=10;k++){const a=Math.PI/2+k*Math.PI/10;pts.push([17+Math.cos(a)*r,24+Math.sin(a)*r])}
 return pts
}
// a chunk's patterns: clear what was in their way, the roundabout's island (the chunk to its north-east has it)
export function patternsIn(seed,i,j,b){
 const ov=overlays(seed,i,j);if(!ov)return
 b.over=ov;b.key=(b.key||b.zone)+ov.sig
 const x=i*B,y=j*B
 b.items=b.items.filter(o=>!overAt(ov,o.x-x,o.y-y,2.2+Math.max(o.w,o.l)/2))
 if(ov.lines[0]?.pass){
  const pts=ov.lines[0].pts
  for(const k of [6,10,14,18]){
   const [u,v]=pts[k],[a,c]=pts[k+1],l=Math.hypot(a-u,c-v)
   for(const side of [-1,1]){
    const px=u+side*6.1*(c-v)/l,py=v-side*6.1*(a-u)/l
    if(Math.min(px,py,48-px,48-py)<7)continue
    b.items.push({type:'marker',x:x+px,y:y+py,h:1.3,w:.28,l:.28,id:b.id+'/pass'+k+'/'+side,owner:b.id,block:false})
   }
   b.items.push({type:'coin',x:x+u,y:y+v,w:.7,l:.7,h:.6,id:b.id+'/pass'+k,owner:b.id,block:false})
  }
 }
 if(roundabout(seed,i,j)){
  const id=b.id
  b.items.push({id:id+'/rb',owner:id,type:'island',x,y,w:11,l:11,h:1.2,g:ground(seed,x,y),block:false,style:hh(seed,i,j)%3})
  for(const [w,l,k] of [[9.6,5.4,0],[5.4,9.6,1]])b.items.push({id:id+'/rb'+k,owner:id,type:'col',x,y,w,l,h:1.1,block:true,mat:'stone'})
 }
}
// FOUR LANES, marked the way Robert's Smashy Road reference marks them: one solid WHITE line down each
// outer edge, YELLOW DASHES on every lane boundary including the middle, and nothing else on the asphalt.
//
// The road did not need widening to carry four of them, which was the surprise when it was measured. A
// grid road is TERRAIN.roadEdge either side of the chunk edge it runs along - 13.2 m - and a car is
// 2.14 m wide, so four lanes come out at 3.3 m each: a lane and a half to a car, generous rather than
// tight, which is the proportion in the picture. What was missing was the paint and the traffic, not the
// tarmac. (Widening it was not on the table anyway: TERRAIN.roadEdge has about seventy literal uses
// across eight files - city/ground.js and city/world.js among them - so the width is a refactor, not a
// marking change. tools/districts.mjs says the same thing about changing it per district.)
//
// Drawn in a frame where the road's centre line is the chunk edge and the chunk itself is inside it, so
// one definition serves all four edges and every biome's ground. Each chunk paints its own half and the
// chunk the other side paints the mirror image, which is how the centre dashes meet across the seam.
// The run stops 8.7 m short of each corner: that is the junction, and markings do not cross a junction.
//
// med > 0 is a road with a planted divider (city/network.js median): the middle is a kerbed strip med
// metres wide with the planting standing in it instead of a dashed line, and the four lanes share what
// is left of the carriageway.
const DASH=2.08, PITCH=3.565, FROM=8.7, RUN=9   // one dash, the pitch to the next, where they start, how many
// How wide the planted strip is, when a road has one. 1.1 m either side of the middle: enough to stand a
// bush in (the shrub model is 1.6 m across) and still leave the four lanes 2.75 m each, which a 2.14 m car
// clears by 30 cm on both sides.
export const MEDIAN=1.1
export const laneWidth=med=>(TERRAIN.roadEdge-med)/2
// the middles of the two lanes on one side, from the centre line: inner first, then the kerb lane
export const laneOffsets=med=>{const w=laneWidth(med);return [med+w*.5,med+w*1.5]}
export function laneMarks(rect,side='s',col='#ffd35c',med=0){
 const H=TERRAIN.roadEdge, len=RUN*PITCH-(PITCH-DASH)
 // (t along the road, d out from the centre line into this chunk - put onto whichever edge is being painted)
 const mark=(t,l,d,th,c)=>side==='s'?rect(t,d,l,th,c):side==='n'?rect(t,48-d-th,l,th,c)
  :side==='w'?rect(d,t,th,l,c):rect(48-d-th,t,th,l,c)
 if(med>0){
  mark(FROM,len,-.02,med,'#6f7d5a')          // the soil the bushes and flowers stand in
  mark(FROM,len,med-.26,.26,'#d5cbbc')       // and the kerb that holds it off the carriageway
 }
 const split=med+laneWidth(med)              // where this side's two lanes meet
 for(let i=0;i<RUN;i++){
  const t=FROM+i*PITCH
  if(!med)mark(t,DASH,-.05,.22,col)          // the centre line: half of it here, half on the other side
  // between this side's two lanes, half a pitch out of step with the middle so the road does not read
  // as a ladder - which is one dash fewer, or the last of them would run out into the junction
  if(i<RUN-1)mark(t+PITCH*.5,DASH,split-.11,.22,col)
 }
 mark(FROM,len,H-.66,.3,'#f4efdd')           // the solid white line along the outer edge
}
// the patterns drawn into the chunk's ground (ground.js; c in the chunk's coordinates)
export function paintOver(c,ov,detail){
 const asphalt='#66697a',walk='#d9d1c2'
 const path=L=>{c.beginPath();L.pts.forEach(([u,v],k)=>k?c.lineTo(u,v):c.moveTo(u,v))}
 c.save();c.lineJoin='round'
 // (the pavements beside them, only within the block - not over the crossroads)
 c.save();c.beginPath();c.rect(6.6,6.6,34.8,34.8);c.clip()
 for(const L of ov.lines){if(L.surface||L.runway||L.apron||ov.sig?.startsWith('|apt'))continue;c.strokeStyle=walk;c.lineWidth=L.w+3.4;c.lineCap='butt';path(L);c.stroke();if(L.bulb){c.fillStyle=walk;c.beginPath();c.arc(L.bulb[0],L.bulb[1],8.9,0,Math.PI*2);c.fill()}}
 for(const L of ov.lines){if(L.surface||ov.sig?.startsWith('|apt'))continue;c.strokeStyle='#c7bdab';c.lineWidth=L.w+.5;path(L);c.stroke();if(L.bulb){c.fillStyle='#c7bdab';c.beginPath();c.arc(L.bulb[0],L.bulb[1],7.45,0,Math.PI*2);c.fill()}}
 c.restore()
 // Draw the first matching segment last, just as overAt resolves joins.
 const mine=ov.lines.filter(L=>L.surface).reverse()
 if(mine.length){
  c.save();c.lineCap='round'
  for(const L of mine){
   const [base,rut,chip]={gravel:['#aa9982','#948473','#ded2bb'],rock:['#597889','#7398a8','#bfe6ef'],dirt:['#c88b5d','#ac6e45','#edb47a']}[L.surface]
   path(L)
   for(const [w,col] of [[6.5,'#63594e'],[6,base],[2.7,rut],[1.5,base]]){
    c.strokeStyle=col;c.lineWidth=w;c.stroke()
   }
   c.fillStyle=chip
   L.pts.forEach(([x,y],i)=>{
    for(let k=0;k<13;k++)c.fillRect(x+2*Math.cos(i+k*8),y+2*Math.sin(5*i+k*17),L.surface==='rock'?.84:.21,.13)
   })
  }
  c.restore()
 }
 for(const L of ov.lines){if(L.surface)continue
  if(L.pass){c.strokeStyle='#fff2cb';c.lineWidth=L.w+.52;path(L);c.stroke()}c.strokeStyle=asphalt;c.lineWidth=L.w;c.lineCap=L.avenue?'square':'butt';path(L);c.stroke();if(L.bulb){c.fillStyle=asphalt;c.beginPath();c.arc(L.bulb[0],L.bulb[1],7.2,0,Math.PI*2);c.fill()}}
 for(const r of ov.rb){c.fillStyle=asphalt;c.beginPath();c.arc(r[0],r[1],14,0,Math.PI*2);c.fill()}
 // markings: an avenue's double yellow and lane dashes, a little street's dashed middle, a roundabout's lane ring
 c.save();c.beginPath();c.rect(6.6,6.6,34.8,34.8);c.clip();c.lineCap='butt'
 for(const L of ov.lines){
  if(L.surface)continue
  if(L.scenic){
   c.strokeStyle='#ffd568';c.lineWidth=.19;c.setLineDash([2.8,1.8]);path(L);c.stroke();c.setLineDash([])
  }else if(L.avenue){
   const [[ax,ay],[bx,by]]=L.pts,n=Math.hypot(bx-ax,by-ay),nx=-(by-ay)/n,ny=(bx-ax)/n
   for(const [off,col,wd,dash] of [[.2,'#f2c94c',.14,null],[-.2,'#f2c94c',.14,null],[2.75,'#f4efdd',.13,[2,2.4]],[-2.75,'#f4efdd',.13,[2,2.4]],[5.1,'#f4efdd',.12,null],[-5.1,'#f4efdd',.12,null]]){
    c.setLineDash(dash||[]);c.strokeStyle=col;c.lineWidth=wd;c.beginPath();c.moveTo(ax+nx*off,ay+ny*off);c.lineTo(bx+nx*off,by+ny*off);c.stroke()
   }
  }else if(L.runway){
   // a runway: white centre dashes, the threshold bars at each end, its numbers
   c.setLineDash([3,3]);c.strokeStyle='#f4efdd';c.lineWidth=.35;path(L);c.stroke();c.setLineDash([])
   const [[ax,ay],[bx,by]]=L.pts;c.fillStyle='#f4efdd'
   for(const [ex,s] of [[ax,1],[bx,-1]])for(let k=0;k<6;k++)c.fillRect(ex+s*1.5-(s<0?3.2:0),ay-6.6+k*2.6,3.2,1.2)
   c.save();c.font='700 3.4px Arial';c.textAlign='center';c.textBaseline='middle';c.translate(ax+8,ay);c.rotate(Math.PI/2);c.fillText('09',0,0);c.restore()
   c.save();c.font='700 3.4px Arial';c.textAlign='center';c.textBaseline='middle';c.translate(bx-8,by);c.rotate(-Math.PI/2);c.fillText('27',0,0);c.restore()
  }else if(!L.apron){c.setLineDash([1.4,1.6]);c.strokeStyle='#ffd35c';c.lineWidth=.14;path(L);c.stroke()}
 }
 c.restore();c.setLineDash([])
 // (a race track: red and white kerbs both sides, the asphalt between, the chequered start line)
 for(const L of ov.lines)if(L.track){
  c.save();c.lineJoin='round';c.lineCap='butt'
  c.strokeStyle='#ffffff';c.lineWidth=L.w+.8;path(L);c.stroke()
  c.setLineDash([1.1,1.1]);c.strokeStyle='#e8473d';path(L);c.stroke();c.setLineDash([])
  c.strokeStyle=asphalt;c.lineWidth=L.w-.6;path(L);c.stroke()
  for(let k=0;k<6;k++)for(let m=0;m<2;m++){c.fillStyle=(k+m)%2?'#ffffff':'#1b1b22';c.fillRect(23.4+m*.6,13.9+k*1.03,.6,1.03)}
  c.restore()
 }
 for(const r of ov.rb){
  c.setLineDash([1.9,1.93]);c.strokeStyle='#f4efdd';c.lineWidth=.16;c.beginPath();c.arc(r[0],r[1],9.8,0,Math.PI*2);c.stroke();c.setLineDash([])
  c.fillStyle='#d5cbbc';c.beginPath();c.arc(r[0],r[1],6.1,0,Math.PI*2);c.fill()
  c.fillStyle='#8fcf5f';c.beginPath();c.arc(r[0],r[1],5.6,0,Math.PI*2);c.fill()
 }
 c.restore()
}

// Traffic lights (PLAN-ROADS.md R4) at the crossroads in the middle of town (Downtown, Old town): a pole at each
// corner with its lights facing the traffic coming that way, and a green street-name sign. They change on a ten-second
// cycle (north-south green, amber, east-west green, amber), each crossroads a little out of step with the next;
// traffic stops for them (traffic.js) - you and the police don't have to.
const LIT=['Downtown','Old town']
const signals=new Map
export function signal(seed,I,J){
 const k=seed+':'+I+':'+J;if(signals.has(k))return signals.get(k)
 let ok=!retired(seed,I,J)&&!roundabout(seed,I,J)&&!onDiag(seed,I,J)&&!(I>=-2&&I<=1&&J>=-3&&J<=1)
 if(ok)for(const [a,b] of [[-1,-1],[0,-1],[-1,0],[0,0]]){const i=I+a,j=J+b;if(mod(i,18)===4||biomeAt(seed,i,j)!=='city'||!LIT.includes(zone(seed,i,j))){ok=false;break}}
 if(signals.size>40000)signals.clear()
 signals.set(k,ok);return ok
}
// the light for traffic going dir (0 north, 1 east, 2 south, 3 west) at crossroads (I, J) at time t
export function light(I,J,dir,t){
 const p=((t+(hh(0x5161,I,J)%100)/10)%10+10)%10,ns=dir%2===0
 if(ns)return p<4?'green':p<5?'amber':'red'
 return p<5?'red':p<9?'green':'amber'
}
const ST=['Oak','Pine','Maple','Cedar','Elm','Birch','Willow','Aspen','Cherry','Walnut','Spruce','Hazel']
const ord=n=>{const a=Math.abs(n)+1,s=a%100>10&&a%100<14?'th':['th','st','nd','rd'][a%10]||'th';return a+s}
// the crossroads' poles (the chunk to its north-east has them), and its street sign
export function signalsIn(seed,i,j,b){
 if(!signal(seed,i,j))return
 const x=i*B,y=j*B,id=b.id
 // (dir: the traffic it faces - its pole on that traffic's near right corner, its lights over the far side's lane)
 for(const [dx,dy,dir] of [[8.3,-8.3,0],[-8.3,-8.3,1],[-8.3,8.3,2],[8.3,8.3,3]])
  b.items.push({id:id+'/sg'+dir,owner:id,type:'signal',x:x+dx,y:y+dy,w:.4,l:.4,h:5.6,block:true,mat:'metal',dir,I:i,J:j})
 b.items.push({id:id+'/sn',owner:id,type:'streetsign',x:x-8.3,y:y-8.3,w:.3,l:.3,h:3.2,block:false,txt:[ST[mod(j,ST.length)]+' Ave',ord(mod(i,40))+' St']})
}
