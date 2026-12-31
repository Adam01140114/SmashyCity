import {ROAD_EDGE} from './roadwidth.js'
import {berth,hull} from './berth.js'
// physics.js for the hull sizes, so a boat that grows moves this coast's berths with it rather than
// leaving them where a 5.6 m one fitted. It is a leaf as far as this file is concerned - physics.js
// imports tires.js, feel.js and drive.js and none of those reaches world.js - so the one-import rule
// this file has kept is not what is at stake; a hard-coded 8.6 would be.
import {autos} from './physics.js'
// Breakwater Run (driving.md - "build one memorable drive first"): a coast road round a sound just south of the
// start, worked out from the seed - always there, different in every world.
//
//   the coast  chunks (-8..8, -21..-10), x -384..432, y -1008..-432: a harbour opening south onto the sound; the
//              waterfront along its north shore (shops, a promenade, a cove with a pier across its mouth); a headland
//              on one side (the seed picks which: region().side) with a tunnel through its spur, a road along its
//              clifftop (a lookout), two hairpins down to a fish market on the quay at its tip; on the other side a
//              beach, and a breakwater out into the harbour with the lighthouse at its end
//   the sound  chunks (-8..8, -42..-22): open water south of the coast - a road and a beach round its other three
//              sides, like an ocean's (world.js)
//
// Streets: the coast's west, north and east edges are ordinary streets (the town's end at them, T-junctions); inside
// it there are none - only the coast road, MAIN, a scenic curve from the north edge's corner at x -288 to the east
// edge's at y -960 (traffic and the sat-nav follow it: routes.js), and the ways round its stretches: the pier across
// the cove, the ridge road over the headland, the gravel track down the hairpins, the road out along the breakwater.
//
// Everything's worked out in "design" coordinates (the headland east) and mirrored about x = 24 - the inlet's middle,
// and the coast's - when the seed puts it west. terrain.js asks bwHeight for the coast's heights, world.js asks
// bwSurface what's underfoot and bwIn for its things, ground.js has bwGround paint it.
import {region,mix} from './region.js'
const B=48,{sin,cos,hypot,abs,min,max,floor,PI,atan2}=Math
export const AREA={i0:-8,i1:8,j0:-21,j1:-10},SEA={i0:-8,i1:8,j0:-42,j1:-22}
export const coastChunk=(i,j)=>i>=AREA.i0&&i<=AREA.i1&&j>=AREA.j0&&j<=AREA.j1
export const soundChunk=(i,j)=>i>=SEA.i0&&i<=SEA.i1&&j>=SEA.j0&&j<=SEA.j1
export const X0=AREA.i0*B,X1=(AREA.i1+1)*B,Y0=AREA.j0*B,Y1=(AREA.j1+1)*B   // -384, 432, -1008, -432
// ...and the SOUND's own x edges, which `sea` below needs so that the open water south of the coast
// stops where world.js stops drawing it. Derived from SEA, never typed: -384 and 432.
const SX0=SEA.i0*B,SX1=(SEA.i1+1)*B
// (the coast road's two ends: corners of the edge streets)
export const W_END=[-288,Y1],E_END=[X1,-960]
const sm=t=>{t=max(0,min(1,t));return t*t*(3-2*t)}
const bump=t=>max(0,1-t*t)**2
const seg=(x,y,ax,ay,bx,by)=>{const dx=bx-ax,dy=by-ay,q=dx*dx+dy*dy||1,t=max(0,min(1,((x-ax)*dx+(y-ay)*dy)/q));return [hypot(x-ax-t*dx,y-ay-t*dy),t]}
// a smooth curve through control points (Catmull-Rom), as points about `step` apart, heights (the third value)
// linear between the control points
function spline(ctl0,step=2){
 // (long gaps between control points split first - even spacing keeps the curve from overshooting; then sampled
 //  finely and the samples taken every `step` metres along it)
 const ctl=[ctl0[0]]
 for(let k=1;k<ctl0.length;k++){const a=ctl0[k-1],b=ctl0[k],n=Math.ceil(hypot(b[0]-a[0],b[1]-a[1])/28);for(let q=1;q<=n;q++)ctl.push([a[0]+(b[0]-a[0])*q/n,a[1]+(b[1]-a[1])*q/n,a[2]+(b[2]-a[2])*q/n])}
 const fine=splineRaw(ctl,.4),out=[fine[0]];let acc=0
 for(let k=1;k<fine.length;k++){acc+=hypot(fine[k][0]-fine[k-1][0],fine[k][1]-fine[k-1][1]);if(acc>=step||k===fine.length-1){out.push(fine[k]);acc=0}}
 return out
}
function splineRaw(ctl,step){
 const out=[]
 for(let k=0;k+1<ctl.length;k++){
  const p0=ctl[max(0,k-1)],p1=ctl[k],p2=ctl[k+1],p3=ctl[min(ctl.length-1,k+2)]
  const n=max(1,Math.ceil(hypot(p2[0]-p1[0],p2[1]-p1[1])/step))
  for(let s=0;s<n;s++){
   const t=s/n,t2=t*t,t3=t2*t,c=d=>.5*(2*p1[d]+(-p0[d]+p2[d])*t+(2*p0[d]-5*p1[d]+4*p2[d]-p3[d])*t2+(-p0[d]+3*p1[d]-3*p2[d]+p3[d])*t3)
   out.push([c(0),c(1),p1[2]+(p2[2]-p1[2])*t])
  }
 }
 out.push(ctl.at(-1).slice(0,3))
 return out
}
// heights along a road smoothed (a moving average over `r` points), the ends kept
function smoothH(pts,r){
 const h=pts.map(p=>p[2]),out=pts.map(p=>p.slice())
 for(let k=1;k<pts.length-1;k++){let s=0,n=0;for(let q=max(0,k-r);q<=min(pts.length-1,k+r);q++){s+=h[q];n++}out[k][2]=s/n}
 return out
}
// the town's own ground at a point (terrain.js height without the coast - it hands it over: useBase)
let BASE=null
export const useBase=f=>{BASE=f}
// a road's heights kept to a grade (g: rise over run) - cut into the hills and built up over the dips where the
// land's steeper - its two ends where they are (where it meets other roads)
function limit(pts,g){
 const h=pts.map(p=>p[2]),n=h.length,d=k=>hypot(pts[k][0]-pts[k-1][0],pts[k][1]-pts[k-1][1])||.01
 for(let it=0;it<80;it++){
  let ch=0
  for(let k=1;k<n-1;k++){const v=min(h[k-1]+g*d(k),max(h[k-1]-g*d(k),h[k]));ch+=abs(v-h[k]);h[k]=v}
  for(let k=n-2;k>0;k--){const v=min(h[k+1]+g*d(k+1),max(h[k+1]-g*d(k+1),h[k]));ch+=abs(v-h[k]);h[k]=v}
  if(ch<.005)break
 }
 pts.forEach((p,k)=>{p[2]=h[k]});return pts
}
// THE SHORELINE, WORKED OUT BEFORE ANY LAND EXISTS - and that is the whole reason it is its own
// function. Where the harbour's water is depends on nothing but the seed: the shore curves, the inlet,
// the breakwater. Where the LAND is depends on where the water is, because the land comes down to it
// (city/terrain.js's shore mask, city/region.js's cone). So anything that has to know where the water
// is must be able to ask WITHOUT the land - exactly as city/hydrology.js settles every water surface
// before terrain.js shapes the ground round it.
//
// Split out of plan() below, which keeps using it, so there is one copy of the shoreline and not two.
// plan() asks terrain.js for the town's own ground (useBase) to lay its roads out, so plan() cannot be
// called from inside the height field - the stack overflows on the first sample (GEOGRAPHY.md says the
// same about overlays()). shores() can, and that is what bwSea below is for.
const shoreCache=new Map
export function shores(seed){
 let S=shoreCache.get(seed);if(S)return S
 const n=mix(seed,0xb7,0x3c),f=k=>((n>>>k)&255)/255,R=region(seed),side=R.side,chan=R.kind===0
 const p1=f(0)*6.28,p2=f(8)*6.28,p3=f(16)*6.28
 const XC=floor(100+f(24)*36),XT=296+floor(f(4)*12),YJ=-770-floor(f(12)*30),XW0=-176+f(20)*16,JX=-46+floor(f(2)*24)
 // the shores: the north one (the cove in it), the west one, the headland's cliffs, the south (the sound beyond)
 const yN0=x=>-516+7*sin(x/61+p1)*sm((abs(x-XC)-60)/40)
 const yN=x=>yN0(x)+31*bump((x-XC)/52)
 const xW=y=>XW0+18*sin(y/67+p2)
 const xE=y=>XT-24+9*sin(y/43+p3)
 const yS=x=>-1000+2.5*sin(x/37+p1)
 const top=chan?Y1+2:-468,inletW=y=>5.5+max(0,(-470-y))*.12
 const J0=[xW(YJ)-6,YJ],J1=[JX,YJ-22]
 // how far (x, y) is out in the water (negative: on land, that far from it)
 function sea(x,y){
  let d=min(x-xW(y),xE(y)-x,yN(x)-y)
  d=max(d,min(inletW(y)-abs(x-24),top-y))
  // THE SOUND IS A RECTANGLE, NOT A HALF PLANE, and until this said so `bwShore` below was a field
  // with a step in it. `yS` is the sound's northern shore and this line used to be `max(d, yS(x)-y)`
  // with no bound on x at all, so every point south of y = -1000 counted as OPEN WATER however far
  // east or west of the sound it was - and world.js draws the sound as exactly the chunk rectangle
  // SEA, with a road and a beach round its other three sides. The two disagreed by 672 m on each
  // side, which is bwShore's clamp. GEOGRAPHY.md records what that cost: on seed 413 the ground 1 km
  // west of the sound, in the Ski hill's snow, fell 31 m in 44 m - 94.72% between two road samples
  // 2 m apart at -1100,-1200 - because the shore mask was told the water was AT the chunk corner at
  // x = -1056 and 205 m away at the corner beside it. A quarter of a square kilometre of Ski hill and
  // Snow village stood at 0.6 m with a wall up to it.
  // (SX0/SX1 are SEA's own x edges, so this cannot drift from the water world.js paints, and the
  //  rectangle is symmetric about x = 24 - the axis these design coordinates are mirrored about -
  //  so min(x-SX0, SX1-x) is the same number from either side, which is what keeps the mirrored
  //  coast identical to the unmirrored one. tools/shoreline.mjs asserts both of those.)
  // A MINIMUM OF DISTANCES UNDER-STATES how far the water is near a corner of that rectangle, and
  // the note above says why that is the safe way to be wrong here. The 13 m beach world.js paints
  // inside the sound's edge is not taken off for the same reason: a bank 13 m too long costs nothing
  // and a bank 13 m too short is a step at the beach.
  d=max(d,min(yS(x)-y,x-SX0,SX1-x))
  return min(d,seg(x,y,J0[0],J0[1],J1[0],J1[1])[0]-7.5)
 }
 const C=y=>16+2*sin(y/80+p3)
 const world=x=>side>0?x:48-x
 // the land's height before the roads are cut into it: a quay along the north shore and round the market, beaches
 // elsewhere, rising gently inland; the breakwater flat-topped; the headland - cliffs up out of the water to the
 // clifftop, the ridge behind, the spur the tunnel goes through, falling away to the market at its tip
 function land(x,y){
  const s=sea(x,y);if(s>=0)return 0
  const d=-s,dj=seg(x,y,J0[0],J0[1],J1[0],J1[1])[0]
  const quay=y>-600&&y>yN(x)-4||x>XT-40&&y<-930
  let low=(quay?2.1*sm(d/1.3):min(2.2,d*.2))+max(0,d-24)*.05
  if(dj<11)low=max(low,2.4*sm((7.5-dj)/2.6))
  const kH=sm((-505-y)/42)*sm((x-(xE(y)-14))/10)*sm((y+985)/150)
  if(kH<=0)return low
  const head=C(y)*sm((d-.6)/6.5)+10*sm((x-XT-10)/42)*sm((y+880)/60)+15*bump(hypot((x-XT)/36,(y+600)/66))
  return low*(1-kH)+head*kH
 }
 const onJetty=(x,y)=>seg(x,y,J0[0],J0[1],J1[0],J1[1])[0]<7.5
 S={seed,side,chan,XC,XT,YJ,J0,J1,JX,xW,xE,yN,yN0,yS,sea,land,world,C,top,inletW,onJetty,
  market:{x0:XT-10,x1:X1-14,y0:-998,y1:-968},lighthouse:{x:J1[0],y:J1[1]},cove:XC}
 if(shoreCache.size>64)shoreCache.clear()
 shoreCache.set(seed,S);return S
}
const plans=new Map
// the seed's coast: its shores, its land's heights, its roads (design coordinates) - base(x, y) is the town's own
// ground (terrain.js), for the roads' ends where they meet its streets
export function plan(seed){
 let P=plans.get(seed);if(P)return P
 const base=BASE&&((x,y)=>BASE(seed,x,y))
 const S=shores(seed)
 const {side,chan,XC,XT,YJ,J0,J1,JX,xW,xE,yN,yN0,yS,sea,land,world,C,top,inletW,onJetty}=S
 // (the land with the edge streets blended in: design x, world edges - the coast is symmetric about x = 24)
 const edgeW=(x,y)=>sm((min(x-X0,X1-x,Y1-y)-ROAD_EDGE)/55)
 const natural=(x,y)=>{const w=edgeW(x,y),b=base?base(world(x),y):0;return b*(1-w)+land(x,y)*w}
 const at=(x,y,h)=>[x,y,h]
 // ---- the roads (design coordinates; heights: what they're cut to)
 const hW=base?base(world(W_END[0]),W_END[1]):0,hE=base?base(world(E_END[0]),E_END[1]):0
 const wf=x=>yN0(x)+10.5     // (the waterfront: 10.5 m in from the shore)
 const cliff=y=>xE(y)+17      // (the clifftop road: 17 m back from the edge - room for the lookout)
 const Q=2.2                  // (the waterfront's and the quay's height)
 const main=[at(-288,Y1,hW),at(-287,Y1-14,hW-.2),at(-280,-470,(hW+Q)/2+.6),at(-258,-497,Q+.8),at(-222,wf(-222),Q),at(-170,wf(-170),Q),at(-110,wf(-110),Q),
  ...[-50,0,48].filter(x=>x<XC-68).map(x=>at(x,wf(x),Q)),at(XC-56,wf(XC-56),Q),at(XC-46,wf(XC-46)+5,Q),at(XC-30,yN(XC-30)+10.5,Q),at(XC,yN(XC)+10.5,Q),
  at(XC+30,yN(XC+30)+10.5,Q),at(XC+46,wf(XC+46)+5,Q),at(XC+56,wf(XC+56),Q),at(XC+90,wf(XC+90),Q),at(234,wf(234),Q),at(XT-28,wf(XT-28)+1,Q),
  at(XT-9,-520,Q),at(XT,-534,Q)]
 // the tunnel: straight through the spur, climbing to the clifftop
 const YT0=-534,YT1=-694,hT1=C(-700)
 for(let y=YT0-20;y>YT1;y-=20)main.push(at(XT,y,Q+(hT1-Q)*(YT0-y)/(YT0-YT1)))
 main.push(at(XT,YT1,hT1))
 // the clifftop: along the edge - a long sweeping bend, the lookout's turnout
 for(const y of [-716,-745,-780,-815,-845])main.push(at(cliff(y)+(y===-716?(XT-cliff(y))*.45:0),y,null))
 // the hairpins: across the headland's falling tip - east, round, back west, round, east to the quay
 const XH=XT+44,XL=XT-6
 main.push(at(XT+8,-866,null),at(XH-8,-884,null),at(XH+3,-894,null),at(XH-4,-905,null),at(XT+20,-916,null),at(XL+4,-926,null),at(XL-6,-936,null),
  at(XL+2,-947,null),at(XT+30,-958,null),at(XT+70,-962,Q),at(XT+100,-962,Q),at(X1-20,-961,null),at(E_END[0]-6,E_END[1],null),at(E_END[0],E_END[1],hE))
 // (the cliff and the hairpins at the land's own height there)
 for(const p of main)if(p[2]==null)p[2]=natural(p[0],p[1])
 // the ridge road: straight on where the main road bends into the tunnel, up the headland east of the spur, along
 // the top, down to the clifftop south of the lookout
 const ridge=[at(XT-9,-520,Q),at(XT+16,-516,null),at(XT+46,-520,null),at(XT+66,-540,null),at(XT+70,-585,null),at(XT+62,-640,null),at(XT+52,-690,null),
  at(XT+36,-730,null),at(cliff(-772)+14,-770,null),at(cliff(-764),-764,null)]
 for(const p of ridge)if(p[2]==null)p[2]=natural(p[0],p[1])
 const pierY=wf(XC-56),pier=[at(XC-56,pierY,Q),at(XC+56,pierY,Q)]
 const gravel=[at(cliff(-845),-845,null),at(XT+14,-890,null),at(XT+24,-935,null),at(XT+30,-958,null)]
 for(const p of gravel)p[2]=natural(p[0],p[1])
 const J=t=>[J0[0]+(J1[0]-J0[0])*t,J0[1]+(J1[1]-J0[1])*t]
 const jetty=[at(-196,wf(-196),Q),at(xW(-560)-11,-566,2.4),at(xW(-640)-11,-640,2.4),at(xW(YJ+40)-11,YJ+40,2.4),at(J0[0]-4,YJ+12,2.4),
  at(...J(.12),2.4),at(...J(.5),2.4),at(...J(.86),2.4)]
 const LY=-780,lookX=cliff(LY)-9.6
 const lookout=[at(lookX+2.2,LY+16,null),at(lookX,LY+6,null),at(lookX,LY-6,null),at(lookX+2.2,LY-16,null)]
 for(const p of lookout)p[2]=natural(cliff(p[1]),p[1])
 const mainPts=limit(smoothH(smoothH(spline(main),3),2),.12)
 // A BRANCH MEETS THE MAIN ROAD AT THE MAIN ROAD'S OWN HEIGHT, at whichever of its ends is on it -
 // every branch, not a list of them, and that is the fix rather than a tidy-up. The jetty was outside
 // the list and carried the quay's constant height (Q) at the junction instead, which only ever agreed
 // with the main road while the town's edge street was low enough for the coast road to reach the quay
 // inside its 12% limit. Once the city behind the town stood 20 m up instead of 6 (the intermediate
 // scale, GEOGRAPHY.md), the road arrived at the junction 4.8 m up and the jetty still said 2.2: the
 // ground can be cut to one of them and buried the other's tarmac by 2.94 m. A road may not carry its
 // own idea of where the road it leaves is - ask it.
 // (10 m: a junction. Beyond that an end is out on its own - the jetty's far end is the lighthouse, a
 //  couple of hundred metres offshore - and keeps the height its own layout gave it. Measured over 100
 //  seeds: the ridge's and the gravel track's four ends are all within 1.27 m of the main road, so this
 //  is the list that was there plus the end that was missing from it.)
 const onMain=p=>{let b=mainPts[0],bd=1e9;for(const q of mainPts){const d=hypot(q[0]-p[0],q[1]-p[1]);if(d<bd){bd=d;b=q}}return [b[2],bd]}
 for(const q of [ridge,gravel,jetty])for(const p of [q[0],q.at(-1)]){const [h,d]=onMain(p);if(d<10)p[2]=h}
 // the market's upper bypass: off the main road past the hairpins, up along the slope over the quay, back down to it
 // short of the east edge street - round the market's delivery traffic
 const mAt=(x,y)=>{let b=mainPts[0],bd=1e9;for(const q of mainPts){const d=hypot(q[0]-x,q[1]-y);if(d<bd){bd=d;b=q}}return b}
 const b0=mAt(XT+54,-962),b1=mAt(X1-26,-961)
 // (laid out between its OWN two ends - fractions of the way along, bowing 28 m north - and not from a mix of
 //  XT and X1 offsets: those crossed over, so the arc doubled back and lay on top of itself, two laps a metre
 //  apart at different heights. The ground can only be benched to one of them, which buried the other's tarmac
 //  by up to 0.8 m. x rises with t and y is one hump, so no seed can fold it.)
 const bArc=t=>at(b0[0]+(b1[0]-b0[0])*t,b0[1]+(b1[1]-b0[1])*t+28*sin(PI*t),null)
 const bypass=[[b0[0],b0[1],b0[2]],...[.16,.33,.5,.67,.84].map(bArc),[b1[0],b1[1],b1[2]]]
 for(const p of bypass)if(p[2]==null)p[2]=natural(p[0],p[1])
 const gPts=limit(smoothH(smoothH(spline(gravel),4),2),.22)
 for(const p of gPts){let bd=1e9,bh=0;for(const q of mainPts){const d=hypot(q[0]-p[0],q[1]-p[1]);if(d<bd){bd=d;bh=q[2]}}if(bd<11)p[2]=bh+(p[2]-bh)*sm((bd-3)/8)}
 const roads=[
  {name:'main',pts:mainPts,w:10,kind:'road'},
  {name:'ridge',pts:limit(smoothH(smoothH(spline(ridge),5),3),.14),w:7.4,kind:'road'},
  {name:'pier',pts:spline(pier,4),w:7,kind:'road',deck:true},
  {name:'gravel',pts:gPts,w:6,kind:'gravel'},
  {name:'jetty',pts:spline(jetty),w:7,kind:'road'},
  {name:'lookout',pts:spline(lookout),w:6.4,kind:'road'},
  {name:'bypass',pts:limit(smoothH(limit(smoothH(smoothH(spline(bypass),4),2),.14),5),.14),w:7,kind:'road'}]
 // the tunnel's stretch of the main road (its walls are steeper than a bench: a cutting)
 const tunnel={x:XT,y0:YT1,y1:YT0+6}
 // (each road's points by chunk: for the heights, the surface, the painting)
 const buckets=new Map,key=(i,j)=>i+','+j
 for(const r of roads){
  r.L=[0];for(let k=1;k<r.pts.length;k++)r.L.push(r.L[k-1]+hypot(r.pts[k][0]-r.pts[k-1][0],r.pts[k][1]-r.pts[k-1][1]))
  for(let k=0;k+1<r.pts.length;k++){
   const [ax,ay]=r.pts[k],[bx,by]=r.pts[k+1],m=r.w/2+12
   for(let i=floor((min(ax,bx)-m)/B);i<=floor((max(ax,bx)+m)/B);i++)for(let j=floor((min(ay,by)-m)/B);j<=floor((max(ay,by)+m)/B);j++){
    let b=buckets.get(key(i,j));if(!b)buckets.set(key(i,j),b=[]);b.push([r,k])
   }
  }
 }
 // the nearest road to (x, y) (design): {d, h (its height there), r, k, t}
 function near(x,y){
  const b=buckets.get(key(floor(x/B),floor(y/B)));let best=null
  if(b)for(const [r,k] of b){const [ax,ay,ah]=r.pts[k],[bx,by,bh]=r.pts[k+1],[d,t]=seg(x,y,ax,ay,bx,by);if(!best||d-r.w/2<best.d-best.r.w/2)best={d,h:ah+(bh-ah)*t,r,k,t}}
  return best
 }
 // the lookout: a turnout on the cliff side of the main road, facing out over the harbour
 const look={x:lookX,y:LY}
 P={...S,natural,near,roads,buckets,tunnel,look,pierY}
 if(plans.size>16)plans.clear()
 plans.set(seed,P);return P
}
// WHERE THE HARBOUR'S WATER IS, in world coordinates - for whatever has to bring the land down to it.
// Positive out in the water, and off the land it is minus the distance to the water's edge, which is
// what `sea` already answers: a minimum of distances to the shore curves, the inlet, the sound and the
// breakwater. A minimum of distances can only ever UNDER-state how far the water is, which is the safe
// way to be wrong here - erring towards "the water is nearer" costs a slightly longer bank, erring the
// other way is a cliff at the quay (city/region.js says the same about its own block search).
//
// Clamped to BW_REACH so it is an answer about this harbour and not about the whole map: past that the
// ring fields that measure every other water take over, and the two meet at the same number.
export const BW_REACH=14*B   // (city/region.js MACRO.reach: as far out as it is worth looking for water)
export function bwSea(seed,x,y){
 const S=shores(seed)
 return S.sea(S.side>0?x:48-x,y)
}
// ...and as a distance: metres from (x, y) to the harbour's water, 0 on it, Infinity where this
// harbour is not the water worth measuring from. city/world.js SHORE declares it, and city/terrain.js's
// shore mask and city/region.js's cone both read it from there, so there is one shoreline and not two.
// (bwShore, not bwWater: this file already exports a bwWater, which is the colour of it. Two exports
//  with one name is a duplicate binding and a blank page - tools/exports.mjs is what catches it.)
// A DISTANCE, AND NOTHING BUT A DISTANCE - continuous everywhere, inside the coast as well as out.
// Who is allowed to SHAPE ground with it is a separate question and belongs to whoever is shaping
// (city/terrain.js's mask stops at the coast, because bwHeight already brings the town's own land
// down to its own harbour - that is why terrain.js leaves 'Breakwater' out of WATERY). Answering
// Infinity inside the area instead put a STEP in the field: city/region.js reads it at 48 m cell
// corners, so a corner inside the coast said "no water within 672 m" while the one beside it said
// 448 m, and 240 m of jump in a cone that climbs at 10% is a cliff. Measured on seed 413: the worst
// grade between two road samples 2 m apart went from 71% to 180% at -568,-272. A field that some
// callers ignore must still be a field.
// (Past BW_REACH it is Infinity, and that is not a step: the number is 14 cells, which is exactly
//  city/region.js MACRO.reach and more than city/terrain.js's 8-chunk cap, so both callers have
//  already saturated by the time it stops answering.)
export function bwShore(seed,x,y){
 if(x<X0-BW_REACH||x>X1+BW_REACH||y<Y0-BW_REACH||y>Y1+BW_REACH)return Infinity
 const d=-bwSea(seed,x,y)
 return d<=0?0:d>BW_REACH?Infinity:d
}
// Does chunk (i, j) hold any of that water? Sampled on the same 4 m grid the ground mesh is built on,
// so nothing narrower than the mesh can draw is missed - the inlet channel is 5.5 m wide on the seeds
// that have one. Cached: the coast is 204 chunks and the answer never changes.
const wetChunks=new Map
export function bwWet(seed,i,j){
 const k=seed+':'+i+','+j;let v=wetChunks.get(k)
 if(v===undefined){
  v=false
  for(let a=0;a<=12&&!v;a++)for(let b=0;b<=12;b++)
   if(bwSea(seed,i*B+b*4,j*B+a*4)>=0){v=true;break}
  if(wetChunks.size>8000)wetChunks.clear()
  wetChunks.set(k,v)
 }
 return v
}
// THE TOWN'S LAND BEFORE ITS ROADS ARE CUT INTO IT - the headland, the ridge, the spur and the cove,
// blended into the country around them, and nothing that any road did to them. A LANDFORM, in exactly
// the sense city/mountain.js's peak is one, and city/hydrology.js's still-water hold has to be handed
// it (city/terrain.js height()): left out, the hold read a ridge road benched 26 m up the headland,
// over a generic field standing at 0.9 m, as 25 m of made-up ground on a beach and dragged it back
// down. Same arithmetic as bwHeight's first line and not a second copy of it - that line calls this.
export function bwLand(seed,x,y,base){
 const P=plan(seed),dx=P.side>0?x:48-x,w=sm((min(x-X0,X1-x,Y1-y)-ROAD_EDGE)/55)
 return base*(1-w)+P.land(dx,y)*w
}
// the coast's height at (x, y) (world): base - the town's ground there, before the coast (terrain.js)
export function bwHeight(seed,x,y,base){
 const P=plan(seed),dx=P.side>0?x:48-x
 let h=bwLand(seed,x,y,base)
 // the roads cut into it: level across, blended back into the slope over 5.5 m (the tunnel's cutting: steep walls)
 const r=P.near(dx,y)
 if(r&&!r.r.deck){
  const tn=P.tunnel,inT=r.r.name==='main'&&abs(dx-tn.x)<11&&y<tn.y1&&y>tn.y0-4
  // (flat at least 5.7 m out from the middle: the 4 m ground cells round any point of a road all on its level)
  const hw=inT?6.8:Math.max(5.7,r.r.w/2+.6),bl=inT?3.7:5.5
  if(r.d<hw+bl){const t=sm((r.d-hw)/bl);h=r.h*(1-t)+h*t}
 }
 return h
}
// The coast town's nearest road at (x, y): how far from its centre line, and how wide it is. bwHeight cuts a level
// bench for every street - level across AND along, since the heights come from the road's own control points - so
// the town's streets were the flattest ground in the game, and they are the ones the player starts on. terrain.js
// asks this so it can lay the same crown and roll over them as it lays on every other road.
export function bwNear(seed,x,y){
 const P=plan(seed),dx=P.side>0?x:48-x,r=P.near(dx,y)
 return r&&!r.r.deck?{d:r.d,w:r.r.w}:null
}
// the road's centre line samples (world coordinates) - for routes, traffic and the tests
export function bwRoad(seed,name='main'){
 const P=plan(seed),r=P.roads.find(q=>q.name===name)
 return r.pts.map(([x,y,h])=>[P.world(x),y,h])
}
// what's underfoot at (x, y) in the coast (world.js surface); h: the ground's height there (terrain.js)
export function bwSurface(seed,x,y,h){
 const P=plan(seed),dx=P.side>0?x:48-x,u=x-X0,v=y-Y0
 // the edge streets (the inlet's mouth bridged where it comes under the north one)
 if(Y1-y<ROAD_EDGE)return P.chan&&x>17&&x<31?'bridge':'road'
 if(x-X0<ROAD_EDGE||X1-x<ROAD_EDGE)return 'road'
 const r=P.near(dx,y)
 if(r&&!r.r.deck&&r.d<r.r.w/2)return r.r.kind
 const M=P.market;if(dx>M.x0&&dx<M.x1&&y>M.y0&&y<M.y1)return 'road'
 const s=P.sea(dx,y)
 if(s>-.4&&h<.25)return 'water'
 if(P.onJetty(dx,y))return 'stone'
 if(h<2.7&&s>-14&&!(y>-600&&y>P.yN(dx)-4))return 'sand'
 if(h>3&&dx>P.xE(y)-6&&s>-7.5)return 'stone'
 return 'grass'
}
// the coast's names for its stretches (shown as you drive into them: game.js)
export function stretch(seed,x,y){
 const P=plan(seed),dx=P.side>0?x:48-x
 if(dx<X0||dx>X1||y<Y0||y>Y1)return null
 const tn=P.tunnel
 if(abs(dx-tn.x)<12&&y<tn.y1&&y>tn.y0)return 'Headland tunnel'
 if(y>-600&&dx>P.XT+20)return 'Ridge road'
 if(dx<P.xW(y)&&y<-540)return 'Breakwater'
 if(y>-600)return 'Waterfront'
 if(y>-850)return 'Clifftop'
 if(y<-925&&y>-958&&dx>P.XT+60)return 'Market bypass'
 if(y>-950)return 'Switchbacks'
 return 'Fish market'
}
// ---- the coast's things (world.js make: bwIn gives each chunk its own) - worked out once a seed, all along it
const hh=(seed,k)=>{let h=Math.imul(seed^Math.imul(k+1,374761393),1274126177);h^=h>>>13;h=Math.imul(h,1103515245);return((h^h>>>16)>>>0)/4294967296}
function build(P,G){
 const out=[],R=k=>hh(P.seed^0xb5ea,k);let rk=0;const r=()=>R(rk++)
 // WHERE THIS COAST'S WATER IS, asked of bwSurface - the function the game itself answers surface()
 // with for these chunks - and not of a second copy of the shoreline. See city/berth.js for what this
 // is for: the marina's two berths and the cove's were written as offsets from the shore line when a
 // boat was 5.6 m long, and at 8.6 m four of them across three seeds stood with all four corners on
 // the sand (seed 413 chunk 2,-11; seed 7 chunks -6,-21 and -2,-11; seed 99 chunk 2,-11).
 const wetAt=(x,y)=>bwSurface(P.seed,x,y,G(x,y))==='water'
 // a boat tied up at a world point, moored where it floats. dx is this coast's own across-coordinate,
 // as every other `put` here takes it; the berth search works in world x, which is what wetAt wants.
 const moor=(model,dx,y,extra)=>{
  const [hw,hl]=hull(autos[model],extra.dir||0)
  const got=berth(hw,hl,P.world(dx),y,wetAt,18)
  if(!got)return null
  const o={type:'vehicle',x:got[0],y:got[1],w:1,l:1,h:0,block:false,model,...extra}
  out.push(o);return o
 }
 // (o.g, the ground under it, filled in chunk by chunk as they're made - bwIn - unless it's given)
 const put=(type,dx,y,w,l,h,extra={})=>{const x=P.world(dx);const o={type,x,y,w,l,h,block:false,...extra};out.push(o);return o}
 const main=P.roads[0],mp=main.pts
 const clearOf=(dx,y,m)=>{const b=P.near(dx,y);return !(b&&b.d<b.r.w/2+m)}
 const dryAt=(dx,y,m=1)=>P.sea(dx,y)<-m
 // a road's left/right normal at point k
 const norm=(pts,k)=>{const a=pts[max(0,k-1)],b=pts[min(pts.length-1,k+1)],L=hypot(b[0]-a[0],b[1]-a[1])||1;return [-(b[1]-a[1])/L,(b[0]-a[0])/L]}
 // -- the tunnel: walls where the cutting's deep, roof pieces where the spur's over it, a portal at each mouth
 const tn=P.tunnel,hr=y=>{const q=P.near(tn.x,y);return q?q.h:0}
 const deep=y=>min(P.natural(tn.x-9,y),P.natural(tn.x+9,y),P.natural(tn.x,y))-hr(y)
 for(let y=tn.y1-4;y>tn.y0;y-=8){
  const cy=y,g=hr(cy),sides=max(P.natural(tn.x-9,cy),P.natural(tn.x+9,cy))-g
  // (walls only where the road's come round into the tunnel's line)
  if(sides>1.5&&cy<tn.y1-10)for(const s of [-1,1])put('guard',tn.x+s*6.9,cy,.6,8,5.6,{g,z0:0,block:true,mat:'stone',top:4.6,col:'#b9b2a4'})
  if(deep(cy)>8){
   const a=P.natural(tn.x,cy-4)-g,c=P.natural(tn.x,cy+4)-g
   put('troof',tn.x,cy,15,8,max(a,c),{g,z0:6.2,t0:max(7,a),t1:max(7,c),lit:true})
   if(deep(cy-8)<=8)put('tportal',tn.x,cy-4.2,16,1,max(9,a)+.5,{g,face:-1})
   if(deep(cy+8)<=8)put('tportal',tn.x,cy+4.2,16,1,max(9,c)+.5,{g,face:1})
  }
 }
 // -- guard rails where a road's edge drops away (the clifftop, the hairpins, the ridge): posts you can't get through,
 //    a rail along them (crail: from one post to the next); none across the lookout's opening or the tunnel
 const branches=P.roads.slice(1).flatMap(q=>q.deck?[]:[q.pts[0],q.pts.at(-1)])
 for(const q of P.roads){
  if(q.deck||q.name==='jetty'||q.name==='lookout')continue
  for(const sd of [-1,1]){
   let last=null,run=0
   for(let k=1;k<q.pts.length;k++){
    run+=hypot(q.pts[k][0]-q.pts[k-1][0],q.pts[k][1]-q.pts[k-1][1]);if(run<2.6)continue;run=0
    const [x,y,h]=q.pts[k],[nx,ny]=norm(q.pts,k),off=q.w/2+.75,px=x+sd*nx*off,py=y+sd*ny*off
    let low=1e9;for(const e of [3,6,9,12,15])low=min(low,P.natural(x+sd*nx*(off+e),y+sd*ny*(off+e)),P.sea(x+sd*nx*(off+e),y+sd*ny*(off+e))>-.5?0:1e9)
    const drop=h-low
    const skip=abs(x-tn.x)<12&&y<tn.y1+8&&y>tn.y0-10||hypot(x-P.look.x,y-P.look.y)<22||branches.some(b=>hypot(b[0]-x,b[1]-y)<14)||q.name==='main'&&y>-600
    if(drop<3||skip||!clearOf(px,py,.4)){last=null;continue}
    const o=put('post',px,py,.42,.42,.95,{block:true,mat:'metal',rail:true})
    if(last){const ex=P.world(last[0])-o.x,ey=last[1]-py;put('crail',(px+last[0])/2,(py+last[1])/2,max(.3,abs(ex)),max(.3,abs(ey)),.9,{ex,ey})}
    last=[px,py]
   }
  }
 }
 // -- the waterfront: shops facing the road across a pavement, lamps, palms on the promenade, bollards at the quay
 let lastShop=-1e9,lastLamp=-1e9,lastPalm=-1e9,lastBol=-1e9,along=0
 for(let k=1;k<mp.length;k++){
  const [x,y]=mp[k];along+=hypot(x-mp[k-1][0],y-mp[k-1][1])
  if(y<-540||x<-235||x>P.XT-36)continue
  const [nx,ny]=norm(mp,k),north=ny>0?1:-1
  if(along-lastShop>27&&abs(x-24)>22&&abs(x-P.cove)>64){
   const sx=x+nx*north*17.5,sy=y+ny*north*17.5
   if(clearOf(sx,sy,9)&&dryAt(sx,sy,8)){put(['shop','diner','shop','house'][floor(r()*4)],sx,sy,12,11,5.7,{block:true,mat:'stone',style:floor(r()*11)});lastShop=along}
  }
  if(along-lastLamp>23){const lx=x+nx*north*ROAD_EDGE,ly=y+ny*north*ROAD_EDGE;if(clearOf(lx,ly,.6)){put('lamp',lx,ly,.4,.4,4.7,{block:true,mat:'metal'});lastLamp=along}}
  const qx=x-nx*north*7.6,qy=y-ny*north*7.6
  if(along-lastPalm>31&&dryAt(qx,qy,1.5)&&clearOf(qx,qy,.8)&&abs(x-P.cove)>58){put('palm',qx,qy,.6,.6,6,{block:true,mat:'wood',style:floor(r()*3)});lastPalm=along}
  const bx=x-nx*north*9.4,by=y-ny*north*9.4
  if(along-lastBol>6&&dryAt(bx,by,.3)&&clearOf(bx,by,.5)&&abs(x-P.cove)>58){put('post',bx,by,.38,.38,.75,{block:true,mat:'metal',bollard:true});lastBol=along}
 }
 // -- the pier: a deck straight across the cove's mouth, railings both sides; boats moored in the cove
 const pq=P.roads.find(q=>q.name==='pier'),[pa,pb]=[pq.pts[0],pq.pts.at(-1)]
 for(let x=pa[0]+4;x<pb[0]-3.9;x+=8){const g=G(P.world(x),P.pierY);put('span',x,P.pierY,8,7,2.2-g,{ax:'x',a0:2.2,a1:2.2,g,pier:true})
  // (railings both sides - none where the main road comes alongside, at the ends)
  if(x-pa[0]>16&&pb[0]-x>16)for(const s of [-1,1])if(!mp.some(q=>abs(q[0]-x)<5&&abs(q[1]-P.pierY-s*3.7)<5.6))put('guard',x,P.pierY+s*3.7,8,.2,2.2-g+1,{g,z0:2.2-g,block:true,mat:'wood',top:2.2-g})}
 // THE COVE. `P.sea(x,y)>2` asked whether the MIDDLE of the hull was two metres into the water, which
 // is the point-for-a-rectangle fault this whole change is about: a 8.6 m boat moored on it has 4.3 m
 // of itself beyond that point. It is moored where the whole hull floats now.
 for(const [ox,oy] of [[-22,10],[20,12],[-4,18]]){const x=P.cove+ox,y=P.pierY+oy
  moor(ox<0?'boat':'jetski',x,y,{dir:P.side*PI/2})}
 // -- the west shore: umbrellas and palms on the beach; boulders along the breakwater; the lighthouse at its end
 for(let y=-560;y>P.YJ+30;y-=13){const x=P.xW(y)-4-r()*3;if(clearOf(x,y,1.5)&&P.sea(x,y)<-1){if(r()<.5)put('umbrella',x,y,.32,.32,2.85,{style:floor(r()*4),block:true,mat:'wood'});else put('palm',x,y,.6,.6,6,{style:floor(r()*3),block:true,mat:'wood'})}}
 // -- the strand: tide pools in the rock shelf just above the water line, and driftwood piles washed
 //    up beside them. Both go on the BEACH and never in the channel - sea() is negative on land and
 //    says how far inland, so this wants a band 1.6 m to 5 m up the beach, which keeps every box of
 //    them clear of the waterline city/hydrology.js owns AND inside the strip of sand that is left:
 //    measured along this shore, the coast road's right of way reaches to about 6 m inland, so a
 //    band that went further in placed nothing at all for three seeds running.
 //    WHICH of the two goes down alternates on the index rather than on a coin toss, because with
 //    only three or four sites on a shore a coin toss leaves one of them absent from a whole world,
 //    and a model the world never places fails tools/catalogue.mjs - correctly.
 for(let y=-554,k=0;y>P.YJ+34;y-=13.5,k++){
  const x=P.xW(y)-(1.6+r()*3.4)
  if(!clearOf(x,y,2.4)||P.sea(x,y)>-1.4)continue
  if(k&1)put('tidePool',x,y,2.6,2.2,.46,{mat:'stone',style:floor(r()*4)})
  else put('driftwood',x,y,2.9,1.6,1.05,{block:true,mat:'wood',style:floor(r()*4)})
 }
 // -- THE BEACH ITSELF (city/models-n-coast.js): ten models for what the sea sorts and leaves on this
 //    shore - a marram dune with a blowout, salt marsh turf, a shingle storm bank, a barnacled rock,
 //    the kelp wrack line, a shell midden, a timber groyne, a mussel bed, sea holly and a pile of
 //    washed-up net floats. Each is a different BAND of a graded shore, so none of them reads at
 //    distance like the seaStack, island, tidePool, driftwood, basin or palm already here.
 //
 //    WHERE THERE IS ACTUALLY ROOM, MEASURED FIRST. The jetty road runs 11 m inland along the west
 //    shore and clearOf(.,.,2.4) rejects anything within 5.9 m of its centre line, so between y -545
 //    and the jetty's turn the only clear sand is 1.4 to 5.1 m up the beach - a strip two metres
 //    wide, which is why the strand above carries nothing bigger than a tide pool. SOUTH of where
 //    the jetty turns out to the lighthouse (P.YJ) there is no road at all and the beach is open to
 //    14 m inland, which is where bwSurface stops calling it sand. So the big landforms go there and
 //    only the small tide-line things go on the strand. Measured over seven seeds: 57 to 60 clear
 //    sites on the open beach, every seed.
 //
 //    WHICH MODEL GOES DOWN IS k % 10, NOT A COIN TOSS. With ten types and a handful of sites per
 //    shore a coin toss leaves one of them absent from a whole world, and a model the world never
 //    places fails tools/catalogue.mjs - correctly. Stepping the index means type q lands at k = q,
 //    q+10 and q+20, which at 6.5 m apart is 65 m, so every type appears in both of the even-numbered
 //    chunks the model checks sweep as well as in the odd ones they do not.
 //    The two rows are the sorting itself: even k is the dry beach 9.6 m up, odd k the tide line
 //    3 m up, and the groyne runs across both because that is what a groyne does.
 const BEACH=[
  // type           inland  w    l     h   - w, l and h are what the model MEASURES, box by box over
  //                                           sixteen positions, not what looked about right: a box
  //                                           that claims less than it draws is a thing you drive
  //                                           through, and one that claims more fails the height
  //                                           half of tools/connected.mjs
  ['marramDune',   9.2,8.15,6.35,2.95,{block:true,mat:'stone'}],
  ['wrackLine',    3.0,2.65,5.85,0.56,{mat:'wood'}],
  ['shingleBank',  9.6,5.90,7.40,1.94,{block:true,mat:'stone'}],
  ['musselBed',    3.0,3.55,3.25,0.70,{mat:'stone'}],
  ['seaHolly',     9.6,3.40,2.75,0.98,{mat:'leaves'}],
  ['barnacleRock', 3.0,2.75,2.55,2.00,{block:true,mat:'stone'}],
  ['netFloats',    9.6,3.25,3.25,1.39,{block:true,mat:'plastic'}],
  ['shellMidden',  3.0,4.05,3.85,1.56,{block:true,mat:'stone'}],
  ['saltMarsh',    9.6,6.80,6.80,1.36,{mat:'leaves'}],
  ['timberGroyne', 6.2,8.60,1.50,1.86,{block:true,mat:'wood'}]]
 // ...and nothing on top of something already put down. The strand carries the tide pools, the
 // driftwood, the umbrellas and the palms, and two models in one place is one model nobody can see.
 const roomFor=(dx,y,hw,hl)=>{const x=P.world(dx)
  return !out.some(q=>abs(q.x-x)<hw+q.w/2+.4&&abs(q.y-y)<hl+q.l/2+.4)}
 for(let y=P.YJ-9,k=0;y>-977;y-=6.5,k++){
  const [type,inland,bw2,bl2,bh2,extra]=BEACH[k%10]
  const x=P.xW(y)-(inland+r()*1.2)
  if(!clearOf(x,y,2.4)||P.sea(x,y)>-1.4)continue
  if(!roomFor(x,y,bw2/2,bl2/2))continue
  put(type,x,y,bw2,bl2,bh2,extra)
 }
 // the strand beside the jetty road, where the player drives past at eye level: only the four that
 // fit inside its two metres of clear sand, and phased off the tide-pool loop above so they
 // interleave with it rather than land on it
 for(let y=-547,k=0;y>P.YJ+34;y-=11.5,k++){
  const [type,,bw2,bl2,bh2,extra]=BEACH[[1,5,3,4][k%4]]
  const x=P.xW(y)-(2.8+r()*.9)
  if(!clearOf(x,y,2.4)||P.sea(x,y)>-1.4)continue
  if(!roomFor(x,y,bw2/2,bl2/2))continue
  put(type,x,y,bw2,bl2,bh2,extra)
 }
 const [J0,J1]=[P.J0,P.J1],JL=hypot(J1[0]-J0[0],J1[1]-J0[1]),jn=[-(J1[1]-J0[1])/JL,(J1[0]-J0[0])/JL]
 for(let t=24;t<JL-9;t+=6.5)for(const s of [-1,1]){const x=J0[0]+(J1[0]-J0[0])*t/JL+jn[0]*s*6.4,y=J0[1]+(J1[1]-J0[1])*t/JL+jn[1]*s*6.4;put('boulder',x,y,2.2,2,1.5+r()*.5,{block:true,mat:'stone',style:floor(r()*11)})}
 put('beacon',P.lighthouse.x,P.lighthouse.y,5,5,17,{block:true,mat:'stone',beam:true})
 // -- the lookout: a low wall along its edge, viewers, a bench, a flag; cash for stopping
 const L=P.look
 for(let k=-2;k<=2;k++)put('guard',L.x-4,L.y+k*5.2,.5,5,.7,{block:true,mat:'stone',top:0,col:'#b9b2a4'})
 for(const [ox,oy] of [[-3,-6],[-3,0],[-3,6]])put('viewer',L.x+ox,L.y+oy,.5,.5,1.4)
 put('bench',L.x-2,L.y+11.5,2,.6,.9);put('flag',L.x-2.6,L.y-12,.3,.3,8,{block:true,mat:'metal',style:2})
 for(const oy of [-3,0,3])put('coin',L.x+1,L.y+oy,1.2,1.2,.6)
 // -- the hairpins: reflector posts round the outside of each bend
 for(let k=2;k<mp.length-2;k++){
  const [x,y]=mp[k];if(y>-874||y<-956)continue
  const a=mp[k-2],b=mp[k+2],turn=(b[0]-mp[k][0])*(mp[k][1]-a[1])-(b[1]-mp[k][1])*(mp[k][0]-a[0])
  if(abs(turn)<3||k%2)continue
  const [nx,ny]=norm(mp,k),sd=turn>0?1:-1,px=x+sd*nx*6.4,py=y+sd*ny*6.4
  if(clearOf(px,py,.3))put('marker',px,py,.28,.28,1.3)
 }
 // -- the fish market: stalls in rows on the quay, crates, containers, a crane at the edge, vans and a lorry
 //    parked, bollards along the quay, boats tied up below it
 const M=P.market
 for(let x=M.x0+10;x<M.x1-8;x+=6.5)for(const y of [M.y1-8,M.y1-15]){if(r()<.18)continue;put('stall',x,y,3.6,2.6,2.8,{block:true,mat:'wood',style:floor(r()*4)})}
 for(let k=0;k<6;k++){const x=M.x0+6+r()*(M.x1-M.x0-12),y=M.y0+4+r()*6;put('crate',x,y,1.38,1.38,1.3,{block:true,mat:'wood',mobile:1,style:floor(r()*11)})}
 for(const [ox,col] of [[18,1],[40,3]])if(M.x0+ox+4<M.x1)put('container',M.x0+ox,M.y0+5,8,3.6,3.6,{block:true,mat:'stone',style:col})
 put('crane',M.x1-22,M.y0+3,3,3,26,{block:true,mat:'metal'})
 for(const [ox,model] of [[8,'van'],[30,'truck'],[52,'van']])if(M.x0+ox<M.x1-6)put('vehicle',M.x0+ox,M.y1-22,1,1,0,{model,dir:P.side*PI/2})
 for(let x=M.x0+3;x<M.x1-3;x+=7)put('post',x,P.yS(x)+1.6,.38,.38,.75,{block:true,mat:'metal',bollard:true})
 // THE MARINA'S TWO BERTHS, below the quay. `yS(x)-6` is six metres seaward of the shore line, which
 // was room for a 5.6 m hull lying along the shore and is not room for an 8.6 m one.
 for(const ox of [14,36])if(M.x0+ox<M.x1)moor('boat',M.x0+ox,P.yS(M.x0+ox)-6,{dir:P.side*PI/2})
 // -- the headland and the west side: pines and rocks off the roads; houses up behind the beach
 for(let k=0;k<70;k++){
  const x=P.XT-14+r()*120,y=-560-r()*360;if(P.sea(x,y)>-5||!clearOf(x,y,7)||P.land(x,y)<6)continue
  if(x>X1-10)continue;if(r()<.8)put('pine',x,y,.65,.65,6,{block:true,mat:'wood',style:floor(r()*11)});else put('boulder',x,y,2.7,2.34,1.9,{block:true,mat:'stone',style:floor(r()*11)})
 }
 for(let y=-560;y>-990;y-=26)for(let x=X0+20;x<P.xW(y)-26;x+=24){
  const px=x+r()*6,py=y-r()*6;if(!clearOf(px,py,8)||P.sea(px,py)>-14)continue
  if(r()<.75)put('house',px,py,11,10,5.1,{block:true,mat:'stone',style:floor(r()*11)});else put('oak',px,py,.86,.86,5.5,{block:true,mat:'wood',style:floor(r()*11)})
 }
 // -- the coins: up the ridge road and down the gravel track, for whoever takes them
 for(const name of ['ridge','gravel']){const q=P.roads.find(z=>z.name===name);for(let k=8;k<q.pts.length-6;k+=name==='ridge'?14:9)put('coin',q.pts[k][0],q.pts[k][1],1.2,1.2,.6)}
 // -- its sign: over the road where it leaves the town
 const gk=mp.findIndex(p=>p[1]<Y1-22),gp=mp[gk]
 put('gantry',gp[0],gp[1],16.4,.7,9.6,{top:0,txt:['Town','Breakwater Run']})
 return out
}
// chunk (i, j)'s share of the coast's things (add: world.js's, for the ids and sizes it knows; G: the ground)
export function bwIn(seed,i,j,b,G){
 const P=plan(seed)
 if(!P.items){
  P.items=build(P,G);P.byChunk=new Map
  for(const o of P.items){const k=floor(o.x/B)+','+floor(o.y/B);if(!P.byChunk.has(k))P.byChunk.set(k,[]);P.byChunk.get(k).push(o)}
 }
 let n=0
 for(const o of P.byChunk.get(i+','+j)||[]){if(o.g===undefined)o.g=G(o.x,o.y);b.items.push({...o,id:b.id+'/bw'+(n++),owner:b.id})}
}
// is (x, y) inside the coast, off its edge streets? (no grid street runs there: routes.js, nav.js, traffic.js)
export const inner=(x,y)=>x>X0+7&&x<X1-7&&y<Y1-7&&y>Y0-1
// the coast road as an overlay line (roads.js overlays -> routes.js exits: traffic and the sat-nav follow it), in the
// chunk by each of its ends (the junctions it leaves from), in that chunk's own coordinates
export function bwOverlay(seed,i,j){
 const P=plan(seed),pts=bwRoad(seed),own=p=>floor(p[0]/B)===i&&floor(p[1]/B)===j
 if(!own(pts[1])&&!own(pts.at(-2)))return null
 return {lines:[{pts:pts.map(([x,y])=>[x-i*B,y-j*B]),w:10,scenic:true,bw:true}],rb:[],sig:'|bw'}
}
// ---- for the maps (scene.js radar, nav.js): the coast's water as a picture (4 m a pixel, over X0..X1 x Y0..Y1), and
// its roads as lines (world coordinates, each with its width)
export function bwWater(seed,col='#3996bd'){
 const P=plan(seed);if(P.mask&&P.mask.col===col)return P.mask.el
 const w=(X1-X0)/4,h=(Y1-Y0)/4,el=document.createElement('canvas');el.width=w;el.height=h
 const c=el.getContext('2d');c.fillStyle=col
 for(let py=0;py<h;py++)for(let px=0;px<w;px++){const x=X0+px*4+2,y=Y0+py*4+2;if(P.sea(P.side>0?x:48-x,y)>0)c.fillRect(px,py,1,1)}
 P.mask={el,col};return el
}
export function bwLines(seed){
 const P=plan(seed);return P.lines??=P.roads.map(r=>({w:r.w,deck:!!r.deck,gravel:r.kind==='gravel',main:r.name==='main',pts:r.pts.filter((p,k)=>k%3===0||k===r.pts.length-1).map(([x,y])=>[P.world(x),y])}))
}
// (the coast and the sound together, inside their edge streets: no grid of streets there)
export const BW_INNER=[X0+3,SEA.j0*B+3,X1-X0-6,Y1-SEA.j0*B-6]
// ---- each step (streets.js): the coast's places found as you come to them, the ferry's horn (the timed run along its
// road is records.js's)
const PLACES=[['lighthouse','the lighthouse'],['look','Breakwater Lookout'],['market','the fish market'],['portal','the headland tunnel']]
export function bwStep(g){
 if(g.end)return
 const P=plan(g.seed),run=g.bwRun??={}
 // (the ferry sounds its horn as it leaves each side - bwLife moves it - for anyone near the coast)
 const ph=Math.floor(g.t/59);if(run.ph!==undefined&&ph!==run.ph&&g.players.some(q=>{const a=q.car||q.walker;return a&&a.x>X0-150&&a.x<X1+150&&a.y>Y0-150&&a.y<Y1+150}))g.emit('horn',{})
 run.ph=ph
 const spots=P.spots??={lighthouse:[P.world(P.lighthouse.x),P.lighthouse.y],look:[P.world(P.look.x),P.look.y],market:[P.world((P.market.x0+P.market.x1)/2),(P.market.y0+P.market.y1)/2],portal:[P.world(P.tunnel.x),P.tunnel.y0]}
 for(const q of g.players){
  const a=q.car||q.walker;if(!a||q.out)continue
  if(a.x<X0-30||a.x>X1+30||a.y<Y0-30||a.y>Y1+30)continue
  for(const [k,name] of PLACES){const [x,y]=spots[k];if(!g.found.has('bw-'+k)&&Math.hypot(a.x-x,a.y-y)<22){g.found.add('bw-'+k);g.coins+=6;g.award(180,'Discovered '+name+' · $6')}}
 }
}
// ---- its life (streets.js Streets.draw: boxes): the ferry across the harbour, the forklifts at the market, gulls
export function bwLife(S,g,focus){
 const P=plan(g.seed);if(focus.x<X0-250||focus.x>X1+250||focus.y<Y0-250||focus.y>Y1+250)return
 const t=g.t,W=P.world
 // the ferry: from off the breakwater's end to off the market's quay and back, a pause at each (about 2 minutes)
 const a=[P.lighthouse.x+34,P.lighthouse.y-26],b=[P.market.x0-30,P.yS(P.market.x0)-34],T=118,u=(t%T)/T,s=u<.45?u/.45:u<.5?1:u<.95?1-(u-.5)/.45:0
 const k=s*s*(3-2*s),fx=a[0]+(b[0]-a[0])*k,fy=a[1]+(b[1]-a[1])*k,yaw=-Math.atan2(W(b[0])-W(a[0]),b[1]-a[1])+(u>=.5&&u<.95?PI:0),bob=Math.sin(t*1.3)*.15
 const fwx=W(fx),c=Math.cos(yaw),sn=Math.sin(yaw),rel=(dx,dy)=>[fwx+dx*c+dy*sn,fy-dx*sn+dy*c]
 const part=(dx,dy,z,w,l,h,col)=>{const [x,y]=rel(dx,dy);S.box(x,y,z+bob,w,l,h,col,yaw)}
 part(0,0,.1,6.2,20,1.5,0xf4f1ea);part(0,0,1.55,6.3,20.2,.3,0xd8473a);part(0,-2,1.9,5,9,2.2,0xffffff);part(0,-2,4.1,5.2,9.2,.3,0x2a6f97)
 for(const dx of [-2.6,2.6])part(dx,-2,2.6,.1,8,.8,0x284358);part(0,-5.6,4.3,1.1,1.1,2.2,0xd8473a)
 for(let n=0;n<4;n++)part(n%2?1.4:-1.4,4+(n>>1)*3.4,1.9,1.8,2.9,1.1,[0x3cb8f2,0xffd33c,0xe34c41,0x8a83db][n])
 // two forklifts in the market, to and fro between the stalls and the quay
 for(const n of [0,1]){
  const x0=P.market.x0+14+n*30,y=P.market.y0+8+n*2,x=W(x0+Math.sin(t*.45+n*2)*9),z=2.2
  S.box(x,y,z+.55,1.3,2.1,1,0xffaf1d);S.box(x,y-.2,z+1.35,1.1,1.1,.8,0x284358);S.box(x,y+1.1,z+1.1,1.2,.15,2.2,0x34394b)
  S.box(x,y+1.6,z+.7+.6*(Math.sin(t*1.1+n)*.5+.5),1.2,1,.9,0xc6975b)
 }
 // gulls wheeling over the waterfront and the harbour
 for(let n=0;n<7;n++){
  const cx=n<4?-80+n*70:P.cove+(n-4)*60-40,cy=n<4?P.yN0(cx)-10:-640-(n-4)*60,r=14+n*3,ang=t*(.35+n*.03)*(n%2?1:-1)+n
  const x=W(cx+Math.cos(ang)*r),y=cy+Math.sin(ang)*r,z=14+Math.sin(t+n)*2,flap=Math.sin(t*9+n)*.35,yaw2=ang*(n%2?1:-1)
  S.box(x,y,z,.35,.9,.25,0xffffff,-yaw2);S.box(x,y,z+flap*.5,1.9,.35,.08,0xe9edf2,-yaw2)
 }
}
