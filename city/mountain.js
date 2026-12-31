import {ROAD_EDGE} from './roadwidth.js'
// Mountains (PLAN-TERRAIN.md mountains, PLAN-ROADS.md R3): in the snow, some of the pine-forest areas (3 x 3 chunks,
// 144 m) are a mountain - a peak 50-60 m high in the middle. The streets round its foot stay; the ones that would have
// crossed it are gone, except one: it goes straight through in a TUNNEL (a cutting at road level, roofed over by the
// mountain - roof pieces the 3D view sees through round you - with portals, walls and lights). A serpentine road climbs
// its east side, hairpin by hairpin, to a lookout on the summit (a radio mast, viewers, cash for the climb). Off the
// roads it's steep snow: jumps, tumbles, shortcuts.
//
// terrain.js adds the mountain to its height (mtnHeight: the peak, the tunnel's cutting, the road's bench, the flat
// summit); world.js calls it a 'Mountain' zone; this file makes its items, its road (an overlay, roads.js) and which
// of its chunk's edges are still streets.
import {B,mod,zone} from './world.js'
import {preserve} from './outdoors.js'
import {under,TERRAIN} from './terrain.js'
import {autos} from './physics.js'
const R=72,cache=new Map
// The tunnel's cutting, out from its centre line: flat to here, then the rock face over the next
// 3.7 m. A GETTER, not a value: this file and terrain.js are a cycle (terrain -> mountain -> terrain),
// so a const read at module-body time would be in its temporal dead zone - the same trap
// city/alignment.js's own `var natural` records.
const PLAT=()=>TERRAIN.platform
const hh=(seed,i,j)=>Math.imul(seed^Math.imul(i,73856093)^Math.imul(j,19349663),1597334677)>>>0
const sm=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
// the mountain whose 3 x 3 area holds chunk (i, j), or null
export function massif(seed,i,j){
 const ai=Math.floor(i/3),aj=Math.floor(j/3),key=seed+':'+ai+':'+aj
 if(cache.has(key))return cache.get(key)
 let M=null
 if(zone(seed,ai*3+1,aj*3+1)==='Mountain'){
  const x0=ai*3*B,y0=aj*3*B,xc=x0+72,yc=y0+72,Hm=50+hh(seed^0x3a07,ai,aj)%11,top=Hm*.93
  // the serpentine: from the south street up the east flank, arcs swinging north and south, hairpins between,
  // spiralling in to the summit; heights rising evenly along it from the street's to the summit's
  const pts=[[xc+12,y0+5]],add=(x,y)=>pts.push([x,y])
  // (the outer arc keeps 17 m in from the area's edge: its bench - 4 m of road, 5.5 of slope back - stays off the
  //  streets round the foot, which keep level)
  const rs=[55,42,30,19]
  rs.forEach((r,k)=>{
   const r1=rs[k+1]??11,dir=k%2?-1:1,a0=-1.5*dir,a1=1.5*dir
   for(let n=0;n<=18;n++){const t=n/18,a=a0+(a1-a0)*t,rr=r+(r1+7-r)*t*.35;add(xc+Math.cos(a)*rr,yc+Math.sin(a)*rr)}
   // (the hairpin: round outside the end, in to the next arc's radius)
   if(k<rs.length-1){const a=a1,c=(rs[k+1]+r)/2+2;for(let n=1;n<=6;n++){const t=n/6,ang=a+dir*Math.sin(t*Math.PI)*.22,rr=r-(r-rs[k+1])*t;add(xc+Math.cos(ang)*rr,yc+Math.sin(ang)*rr)}}
  })
  add(xc+4,yc)
  let len=0;const L=[0];for(let k=1;k<pts.length;k++){len+=Math.hypot(pts[k][0]-pts[k-1][0],pts[k][1]-pts[k-1][1]);L.push(len)}
  M={alpine:preserve(seed,i,j),x0,y0,xc,yc,Hm,top,xt:x0+48,pts,L,len,ai,aj}
 }
 if(cache.size>4000)cache.clear()
 cache.set(key,M);return M
}
// the road's nearest point to (x, y): [distance, its height above the street (0 at the bottom, top at the summit)]
function onRoad(M,x,y){
 let bd=1e9,bh=0
 for(let k=1;k<M.pts.length;k++){
  const [ax,ay]=M.pts[k-1],[bx,by]=M.pts[k],dx=bx-ax,dy=by-ay,q=dx*dx+dy*dy,t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/q)),d=Math.hypot(x-ax-t*dx,y-ay-t*dy)
  if(d<bd){bd=d;bh=(M.L[k-1]+t*(M.L[k]-M.L[k-1]))/M.len*M.top}
 }
 return [bd,bh]
}
// the serpentine's own heights (absolute), worked out once: up from the street to the summit evenly - over the ground
// it's on, which may itself fall away (toward water: terrain.js), so kept to 15% a metre at most; ends where they are
function climb(M,seed){
 if(M.H)return M.H
 const n=M.pts.length,H=M.pts.map(([x,y],k)=>under(seed,x,y)+M.L[k]/M.len*M.top),d=k=>M.L[k]-M.L[k-1]||.01
 for(let it=0;it<80;it++){let ch=0
  for(let k=1;k<n-1;k++){const v=Math.min(H[k-1]+.15*d(k),Math.max(H[k-1]-.15*d(k),H[k]));ch+=Math.abs(v-H[k]);H[k]=v}
  for(let k=n-2;k>0;k--){const v=Math.min(H[k+1]+.15*d(k+1),Math.max(H[k+1]-.15*d(k+1),H[k]));ch+=Math.abs(v-H[k]);H[k]=v}
  if(ch<.005)break}
 return M.H=H
}
// the road's nearest point to (x, y), and its height there (absolute: climb)
function onRoadAt(M,seed,x,y){
 const H=climb(M,seed);let bd=1e9,bh=0
 for(let k=1;k<M.pts.length;k++){
  const [ax,ay]=M.pts[k-1],[bx,by]=M.pts[k],dx=bx-ax,dy=by-ay,q=dx*dx+dy*dy,t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/q)),d=Math.hypot(x-ax-t*dx,y-ay-t*dy)
  if(d<bd){bd=d;bh=H[k-1]+t*(H[k]-H[k-1])}
 }
 return [bd,bh]
}
// the mountain's own height at (x, y) above the ground it stands on (before the cuttings)
const peak=(M,x,y)=>{const dx=x-M.xc,dy=y-M.yc,d=Math.hypot(dx,dy)/R;return d<1?M.Hm*(1-d*d)**2*(1+.1*Math.sin(dx*.11+dy*.07)*Math.cos(dy*.09-dx*.05)):0}
// terrain.js: the height with the mountain (base: the ground's height without it)
export function mtnHeight(M,x,y,base,seed){
 const CUT=PLAT()
 // (nothing of it on the streets round its foot: they keep level, no step where the area ends)
 const edge=Math.min(x-M.x0,M.x0+3*B-x,y-M.y0,M.y0+3*B-y)
 let m=Math.min(peak(M,x,y),M.top+(Math.hypot(x-M.xc,y-M.yc)<11?0:4))*sm((edge-ROAD_EDGE)/4)
 // A recessed basin below the cascade, blended back into the western slope.
 if(M.alpine){
  const u=x-M.x0,v=y-M.y0
  m*=1-sm((u-6)/7)*sm((40-u)/8)*sm((41-v)/10)
 }
 // the tunnel's cutting: down to the street all along its line (the roof pieces cover the deep part)
 // THE CUTTING IS AS WIDE AS THE STREET IN IT, and until this was derived it was not.
 //
 // 6.8 and 10.5 were written here, and 6.8 was the right number while the carriageway's half width
 // was 6.6: the tarmac stopped at 6.6 and the rock face started 0.2 m past it. Robert's wider lanes
 // took the half width to 9.9 on Dec 30 2026 and left these alone, so the OUTER 3.1 m OF EACH LANE
 // was standing on the face of the cut. Measured on seed 413 at -666,-1788, walking across the
 // carriageway: road at 3.0 m from x = -676 to -668, then 9.4 at -666, 15.8 at -664 and 36.1 at
 // -662 - 320% between two samples 2 m apart on tarmac, and 1016% a metre further out. That is the
 // steepest thing in this world on these seeds, and it is what Robert photographed as a car sitting
 // in a trench with a wall at its wheels.
 //
 // THE WALL ITSELF IS NOT THE FAULT. A tunnel's cutting is a rock face by definition - GEOGRAPHY.md's
 // "a handover is as long as the height it hands back" would need 418 m of run for the 53 m of
 // mountain standing beside this one, in an area 144 m across, which is simply the statement that it
 // is a tunnel and not a pass. What the face may not do is start inside the road. So the floor is
 // flat right across the BUILT PLATFORM - city/alignment.js GRADE.platform, the carriageway plus the
 // kerb and the footway, read through TERRAIN so there is one place that decides how wide a road is -
 // and the face begins past it. The 3.7 m the batter was given is kept: it is the shoulder between
 // the pavement and the rock, and it was never the thing that was wrong.
 const tx=Math.abs(x-M.xt);if(tx<CUT+3.7)m*=sm((tx-CUT)/3.7)
 // the serpentine's bench: the road at its own height, the slope blended back over 5 m
 if(seed==null){const [d,h]=onRoad(M,x,y);if(d<10){const t=sm((d-4.2)/5.5);m=h*(1-t)+m*t}}
 else{const [d,h]=onRoadAt(M,seed,x,y);if(d<10){const t=sm((d-4.2)/5.5);m=(h-base)*(1-t)+m*t}}
 return base+m
}
// which of chunk (i, j)'s edges are still streets (s, e, n, w): the area's outside edges and the tunnel's line
export function streets(M,i,j){
 const ci=i-M.ai*3,cj=j-M.aj*3,out=[]
 if(cj===0)out.push('s');if(cj===2)out.push('n');if(ci===0)out.push('w','e');else if(ci===1)out.push('w');if(ci===2)out.push('e')
 return out
}
// is (x, y) on a street of the mountain's area (an edge it keeps), or its serpentine? (world.js surface)
export function mtnRoad(M,i,j,u,v){
 const s=streets(M,i,j)
 const E=ROAD_EDGE,F=48-E
 if(v<E&&s.includes('s')||v>F&&s.includes('n')||u<E&&s.includes('w')||u>F&&s.includes('e'))return true
 return false
}
// the chunk's part of the mountain: its serpentine (an overlay - roads.js paints it, overAt finds it), the tunnel
// (walls along the cutting, roof pieces over it with lights, portals), the summit's lookout; whatever stood in the
// way cleared (the pines on the slopes stay)
export function mountainIn(seed,i,j,b,ground){
 const M=massif(seed,i,j);if(!M)return
 const x=i*B,y=j*B,id=b.id,G=(px,py)=>ground(seed,px,py);let n=0
 b.mtn={edges:streets(M,i,j),summit:Math.hypot(M.xc-(x+24),M.yc-(y+24))<30}
 b.key=(b.key||b.zone)+'|m'+(i-M.ai*3)+(j-M.aj*3)
 // the serpentine as this chunk's overlay
 const local=M.pts.map(([px,py])=>[px-x,py-y])
 if(local.some(([u,v])=>u>-12&&u<60&&v>-12&&v<60)){b.over=b.over||{lines:[],rb:[],sig:''};
  if(M.alpine){
   b.key+='mine'
   let start=0
   for(const [end,surface] of [[17,'gravel'],[27,'rock'],[43,'dirt'],[53,'gravel'],[67,'dirt'],[77,'rock'],[local.length-1,'gravel']]){
    b.over.lines.push({pts:local.slice(start,end+1),w:6,surface})
    start=end
   }
  }else b.over.lines.push({pts:local,w:7})
  b.key+='s'
 }
 b.items=b.items.filter(o=>{
  // (and nothing stands in the cutting or on its face - the old 10 was the cutting's own 10.5)
  if(Math.abs(o.x-M.xt)<PLAT()+3.7+o.w/2)return false
  if(onRoad(M,o.x,o.y)[0]<6+Math.max(o.w,o.l)/2)return false
  if(Math.hypot(o.x-M.xc,o.y-M.yc)<15)return false
  return !(o.block&&o.w*o.l>6&&!['snowpine','boulder'].includes(o.type))
 })
 const put=o=>{o.id=id+'/m'+(n++);o.owner=id;b.items.push(o);return o}
 // the tunnel, where the line crosses this chunk: walls where the cutting's deep, roof where the mountain's over it
 if(x<M.xt&&M.xt<=x+B){
  // THE WALLS, THE ROOF AND THE PORTALS ARE AS WIDE AS THE CUTTING, which is as wide as the street.
  // Every one of these was a number: walls at 6.9 m from the centre line - INSIDE a 9.9 m carriageway,
  // so the tunnel's own walls stood on its outer lane - a 15 m roof and a 16 m portal over a street
  // 19.8 m wide, and the mountain's depth read 9 m out, which is where the cutting's edge used to be.
  // They all come off the cutting now (mtnHeight above), so a road that changes width takes its tunnel
  // with it. WALL is the face of the stone: half a metre of wall centred on the cutting's own edge.
  const CUT=PLAT(),WALL=CUT+.3
  for(let v=0;v<B;v+=8){
   const cy=y+v+4,g=G(M.xt,cy),side=peak(M,M.xt-CUT,cy),side2=peak(M,M.xt+CUT,cy),deep=Math.min(side,side2)
   // ...AND NOT WHERE THE SERPENTINE CROSSES. The switchbacks swing out to 55 m from the summit and
   // the tunnel's line is 24 m from it, so the road really does pass over the cutting - and a wall
   // across a road is a wall a car drives into. It was never close while the wall stood 6.9 m from
   // the centre line; at the cutting's real edge the nearest leg comes within 1.69 m of one, which is
   // what tools/cloudcap.mjs measures and refuses. So a wall segment asks onRoad the same question
   // the marker posts below ask, with the same clearance - the serpentine's own half width, plus half
   // the widest car in the game, plus half the wall - and is simply not built where the answer is no.
   const WCLEAR=(M.alpine?6:7)/2+Math.max(...Object.values(autos).filter(a=>a.cls==='car').map(a=>a.w))/2+.3
   if(Math.max(side,side2)>1.5)for(const s of [-1,1]){
    const wx=M.xt+s*WALL
    if(onRoad(M,wx,cy)[0]<WCLEAR)continue
    put({type:'guard',x:wx,y:cy,w:.6,l:8,g,z0:0,h:5.6,block:true,mat:'stone',top:4.6,col:'#b9b2a4'})
   }
   if(deep>8){
    const a=peak(M,M.xt,cy-4),c=peak(M,M.xt,cy+4)
    put({type:'troof',x:M.xt,y:cy,w:2*WALL+.6,l:8,g,z0:6.2,t0:Math.max(7,a),t1:Math.max(7,c),h:Math.max(a,c),block:false,lit:true})
    const before=peak(M,M.xt-CUT,cy-8),after=peak(M,M.xt-CUT,cy+8)
    if(Math.min(before,peak(M,M.xt+CUT,cy-8))<=8)put({type:'tportal',x:M.xt,y:cy-4.2,w:2*WALL+1.6,l:1,g,h:Math.max(9,a)+.5,block:false,face:-1})
    if(Math.min(after,peak(M,M.xt+CUT,cy+8))<=8)put({type:'tportal',x:M.xt,y:cy+4.2,w:2*WALL+1.6,l:1,g,h:Math.max(9,c)+.5,block:false,face:1})
   }
  }
 }
 // posts along the serpentine's downhill side (its outer edge, away from the peak): no invisible drops
 // A post stands CLEAR of the carriageway: its own half-width, plus half the widest car in the game, plus
 // half the post - so nothing a car can be, using the full width of the road, can touch one.
 // 4.3 m used to be typed here instead, which is the right answer for a 6 m road and a 2.14 m car and
 // stops being one the moment either changes. The width is read off the same branch the overlay above
 // uses, so the shoulder follows the road rather than being kept in step with it by hand. (In this world
 // every massif is alpine - massifs only exist where preserve() is true, and that is the whole of its
 // condition - so the 7 m road is unreachable today. It is written this way round so that it stays
 // correct if that ever stops being true, which a typed 4.3 would not.)
 //
 // And it is a distance to THE ROAD, measured with onRoad, not a distance along a segment's normal. On a
 // hairpin a constant offset from the chords lands inside the true offset curve - 4.05 m out of the 4.3
 // asked for, at the tightest bend of the serpentine - and the outside of a hairpin is exactly where a
 // vehicle runs wide. A truck on the freight run came within 7 cm of a post there in all four of the
 // seeds tools/backcountry.mjs drives, and on 413 it finally touched one.
 //
 // So each post is stepped outwards until onRoad agrees it is clear, and dropped only if it cannot be
 // made so. onRoad measures the NEAREST leg of the serpentine, so that one test holds both sides at once:
 // stepping out of this bend eventually crowds the leg of the switchback above, and the distance stops
 // improving rather than quietly swapping one obstruction for another.
 const ROADW=M.alpine?6:7, POST=.45
 const CLEAR=ROADW/2+Math.max(...Object.values(autos).filter(a=>a.cls==='car').map(a=>a.w))/2+POST/2
 for(let k=4;k<M.pts.length-3;k++){
  const [ax,ay]=M.pts[k-1],[bx,by]=M.pts[k],L=Math.hypot(bx-ax,by-ay);if(L<.5)continue
  let nx=-(by-ay)/L,ny=(bx-ax)/L;if(nx*(bx-M.xc)+ny*(by-M.yc)<0){nx=-nx;ny=-ny}
  for(let t=0;t<L;t+=2.6){
   let px=0,py=0,ok=false
   for(let off=CLEAR;off<CLEAR+4;off+=.15){
    px=ax+(bx-ax)*t/L+nx*off;py=ay+(by-ay)*t/L+ny*off
    if(onRoad(M,px,py)[0]>=CLEAR){ok=true;break}
   }
   if(!ok||px<x||px>=x+B||py<y||py>=y+B)continue
   put({type:'post',x:px,y:py,w:POST,l:POST,h:.95,block:true,mat:'stone'})}
 }
 if(preserve(seed,i,j)&&i===M.ai*3&&j===6){
  b.falls=true
  b.items=b.items.filter(o=>o.x>x+37||o.y>y+41||o.y<y+7)
  for(let k=0;k<7;k++){
   const h=14+Math.sin(k*2+seed)*2
   put({type:'boulder',style:k,x:x+12+k*4,y:y+33,w:4,l:6,h,block:true,mat:'stone'})
  }
  for(const u of [10,38])for(const v of [14,21,27])put({type:'snowpine',x:x+u,y:y+v,w:.7,l:.7,h:8,block:true,mat:'wood',style:2})
  put({type:'coin',x:x+24,y:y+18,w:1,l:1,h:1,block:false})
 }
 // the summit: a lookout (a radio mast, viewers, a bench, a flag) and cash for the climb
 if(b.mtn.summit){
  const g=G(M.xc,M.yc),put2=(type,dx,dy,w,l,h,extra)=>put({type,x:M.xc+dx,y:M.yc+dy,w,l,h,g,mat:extra?.mat,block:!!extra?.mat,...extra})
  put2('mast',-6,5,2.4,2.4,24,{mat:'metal'})
  for(const [dx,dy] of [[7,-4],[8,0],[7,4]])put2('viewer',dx,dy,.5,.5,1.4)
  put2('bench',2,7,2,.6,.9);put2('flag',-5,-6,.3,.3,8,{mat:'metal'})
  for(const [dx,dy] of [[0,-3],[3,-1],[-2,1]])put({type:'coin',x:M.xc+dx,y:M.yc+dy,w:1.2,l:1.2,h:.6,block:false})
 }
 crags(seed,i,j,x,y,M,G,put,b.items)
}

// THE ROCK BREAKING THROUGH THE SNOW (city/models-n-rock.js - ten new rock formations, named in the
// "nature" category of city/catalogue.js). A fifty-metre peak with nothing on its flanks but pines and
// posts is a white cone; what makes a mountain read as a mountain from the road round its foot is the
// stone coming through where the snow cannot hold - a tor on a shoulder, a cliff band across a flank,
// a talus fan below a gully, a boulder train down the line the ice went.
//
// `cold: true` is the one thing that has to be said here. The model picks its rock family off the
// position hash, and four of the five families are too pale to see against snow - RENOVATION.md
// records five coast models that dissolved into the sand they stood on for exactly this reason. The
// flag holds these to the two dark families, slate and grey.
//
// Three kinds a chunk, stepped from an index that moves with the chunk rather than drawn per rock, so
// a chunk gets three DIFFERENT kinds and no kind can be systematically absent from a sample of chunks
// (RENOVATION.md, "a model placed too thinly is a model no check ever measures").
const CRAGS=[
 ['tor',4.6,4,4.8],['balanceRock',3.6,3.4,4.2],['dolmen',3.8,3.4,2.8],['screeFan',6.4,6.4,2.2],
 ['cliffFace',9,3.2,5.6],['slotMouth',5,4.2,4.2],['limePavement',6.4,5.2,1.4],['rockShelter',5,3.6,3.2],
 ['erraticTrain',8.4,2.6,2.4],['tiltedBeds',5.8,4.2,4.2],
]
function crags(seed,i,j,x,y,M,G,put,items){
 const base=((i*3+j*7)%10+10)%10
 // ...AND IT KEEPS OFF WHAT IS ALREADY STANDING THERE. This list used to hold only the crags THIS
 // call had placed, so a crag could land on a boulder, a snowpine or a post that the chunk already
 // had - and did, the moment the keep-off from the tunnel's cutting was derived off the carriageway
 // and one candidate moved: tools/planted.mjs found a boulder 1.64 m inside a screeFan at chunk
 // 12,365. Seeding it with the block's own blocking items is the whole fix, and it is the same
 // question city/riverside.js asks before it lays a marsh station.
 const placed=(items||[]).filter(o=>o.block&&!o.gone).map(o=>[o.x,o.y,o.w,o.l])
 for(let k=0;k<3;k++){
  const [type,w,l,h]=CRAGS[(base+k)%10]
  const q=hh(seed^0x6c1d,i*5+k,j*9+k)
  // A rock keeps off the serpentine, the tunnel's cutting and the summit's lookout, measured the way
  // mountain.js measures everything else - onRoad for the road, because a constant offset from the
  // chords lands inside the true offset curve on a hairpin, which is where a truck runs wide.
  for(let t=0;t<5;t++){
   const px=x+8+((q>>>(t*3+2))%33),py=y+8+((q>>>(t*3+13))%33)
   if(Math.abs(px-M.xt)<PLAT()+6.2+w/2)continue   // clear of the cutting and its face (was 13, the old 10.5 plus a rock's room)
   if(onRoad(M,px,py)[0]<9+Math.max(w,l)/2)continue
   if(Math.hypot(px-M.xc,py-M.yc)<18)continue
   if(placed.some(([ox,oy,ow,ol])=>Math.abs(ox-px)<(ow+w)/2+1.5&&Math.abs(oy-py)<(ol+l)/2+1.5))continue
   placed.push([px,py,w,l])
   put({type,x:px,y:py,w,l,h,g:G(px,py),block:true,mat:'stone',style:q%6,cold:true})
   break
  }
 }
}
