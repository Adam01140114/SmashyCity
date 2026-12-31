import {ROAD_EDGE} from './roadwidth.js'
// Cliff coasts (PLAN-TERRAIN.md coastal): one ocean in three has cliffs instead of beaches - the coast road runs
// along the clifftop ~16 m up, the cliff drops sheer to the water, and the land behind rises to meet it over ~120 m
// (the streets climbing to it stay drivable). The bridge across that ocean starts from the clifftop.
//
// terrain.js adds cliffHeight after its shore (which brings the land down to the water); world.js drops the beach
// things (palms, umbrellas, docks) off the cliff face.
import {B,OC,OCEAN,ocean} from './world.js'
const C=16,LAND=120
const sm=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
const hh=(seed,i,j)=>Math.imul(seed^Math.imul(i,73856093)^Math.imul(j,19349663),1597334677)>>>0
export const cliffs=(seed,oi,oj)=>ocean(seed,oi,oj)&&hh(seed^0xc11f,oi,oj)%3===0
// how far (x, y) is inside the ocean block (oi, oj) from its edge (negative: outside it)
const inside=(x,y,oi,oj)=>Math.min(x-oi*OCEAN,(oi+1)*OCEAN-x,y-oj*OCEAN,(oj+1)*OCEAN-y)
// the cliffs' height at (x, y): the clifftop road, the face, the land rising to them
export function cliffHeight(seed,x,y){
 const oi=Math.floor(x/OCEAN),oj=Math.floor(y/OCEAN)
 if(ocean(seed,oi,oj)){
  if(!cliffs(seed,oi,oj))return 0
  const d=inside(x,y,oi,oj);return d>14?0:C*(1-sm((d-7.4)/5))
 }
 // on land: the nearest cliff-coast ocean within LAND metres (its rectangle's distance)
 let h=0
 for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
  if(!a&&!b||!cliffs(seed,oi+a,oj+b))continue
  const x0=(oi+a)*OCEAN,y0=(oj+b)*OCEAN,dx=Math.max(x0-x,0,x-x0-OCEAN),dy=Math.max(y0-y,0,y-y0-OCEAN),d=Math.hypot(dx,dy)
  if(d<LAND)h=Math.max(h,C*(1-sm(d/LAND)))
 }
 return h
}
// a chunk on a cliff coast: off with the beach things on its face
export function coastIn(seed,i,j,b){
 const oi=Math.floor(i/OC),oj=Math.floor(j/OC)
 if(b.zone!=='Open ocean'||!cliffs(seed,oi,oj))return
 b.items=b.items.filter(o=>inside(o.x,o.y,oi,oj)>16||o.type==='vehicle'&&inside(o.x,o.y,oi,oj)>20)
 b.cliffs=true;b.key=(b.key||b.zone)+'|cl'
 // a guardrail along the clifftop road's sea side (a gap where the ocean bridge leaves)
 const x=i*B,y=j*B,ci=i-oi*OC,cj=j-oj*OC,bridgeY=(oj*OC+9)*B+24;let n=0
 const rail=(cx,cy,w,l)=>{if(Math.abs(cy-bridgeY)<8&&w<1)return;b.items.push({id:b.id+'/cr'+(n++),owner:b.id,type:'guard',x:cx,y:cy,w,l,z0:0,h:1,top:0,block:true,mat:'stone'})}
 for(let k=0;k<8;k++){const t=k*6+3
  // 0.4 m behind the carriageway edge, not a literal 7: on a 19.8 m carriageway a guardrail at 7 m
  // stands in the kerb lane of the clifftop road it is there to keep you out of the sea from.
  const R=ROAD_EDGE+.4
  if(ci===0)rail(x+R,y+t,.4,6);if(ci===OC-1)rail(x+B-R,y+t,.4,6)
  if(cj===0)rail(x+t,y+R,6,.4);if(cj===OC-1)rail(x+t,y+B-R,6,.4)}
}
