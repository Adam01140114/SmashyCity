// Canyons (PLAN-TERRAIN.md canyons, bridges): through every Canyon area of the desert (3 x 3 chunks) winds a gorge
// ~22 m deep, east to west - red rock walls, a sandy floor with boulders. The streets that cross it go over on
// bridges (decks: roads.js) with railings and a steel arch under them; at each end of the area the gorge comes up
// to the ground, so you can drive down into it and along the floor (or fly off a rim - the jump's on you).
//
// terrain.js takes the gorge out of its height (gorgeDepth); world.js / roads.js put the bridges and clear the floor;
// ground.js paints it (paintGorge).
import {B,mod,zone} from './world.js'
const D=22,W=26,cache=new Map
const sm=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
const hh=(seed,i,j)=>Math.imul(seed^Math.imul(i,73856093)^Math.imul(j,19349663),1597334677)>>>0
// the gorge of the Canyon area holding chunk (i, j), or null: its line y(x) wanders about the area's middle
export function gorge(seed,i,j){
 const ai=Math.floor(i/3),aj=Math.floor(j/3),key=seed+':'+ai+':'+aj
 if(cache.has(key))return cache.get(key)
 let G=null
 if(zone(seed,ai*3+1,aj*3+1)==='Canyon'){
  const x0=ai*3*B,y0=aj*3*B,ph=hh(seed^0xca7,ai,aj)%628/100
  // (it wanders 7.5 m either way at most: its rims keep off the streets along it - the area's inner east-west ones)
  G={x0,y0,x1:x0+3*B,ph,mid:x=>y0+72+5*Math.sin((x-x0)/31+ph)+2.5*Math.sin((x-x0)/13+ph*2)}
 }
 if(cache.size>4000)cache.clear()
 cache.set(key,G);return G
}
// how deep the gorge is at (x, y): 0 outside it; D on its floor; steep walls; coming up to nothing at the ends; never
// under the streets along it (their railings stand on the rim: the road keeps level)
export function gorgeDepth(G,x,y){
 const d=Math.abs(y-G.mid(x)),ends=sm((x-G.x0-4)/36)*sm((G.x1-4-x)/36),r=Math.min(Math.abs(y-G.y0-48),Math.abs(y-G.y0-96))
 return D*ends*(1-sm((d-(W/2-6))/6))*sm((r-7.4)/3)
}
// the streets crossing it (the area's inner north-south ones): their bridges' ends - [x, y0, y1, top]
export function crossings(G){
 return [G.x0+48,G.x0+96].map(x=>{const m=G.mid(x);return [x,m-W/2-2,m+W/2+2]})
}
// the gorge as this chunk's ground drawing would show it (ground.js): rock walls, the sandy floor
export function paintGorge(c,G,x,y,detail){
 c.save()
 // (between the streets along it: their asphalt stays painted)
 c.beginPath();c.rect(-1,G.y0+54.6-y,50,34.8);c.clip()
 for(const [w,col] of [[W+2,'#a8613a'],[W-4,'#c27a4c'],[W-12,'#d9a46c']]){
  c.strokeStyle=col;c.lineWidth=w;c.lineCap='butt';c.beginPath()
  for(let u=-8;u<=56;u+=4){const v=G.mid(x+u)-y;if(u===-8)c.moveTo(u,v);else c.lineTo(u,v)}
  c.stroke()
 }
 if(detail){c.strokeStyle='#e8c08a';c.lineWidth=.3;c.setLineDash([1.5,2.5]);c.beginPath();for(let u=-8;u<=56;u+=4){const v=G.mid(x+u)-y+2;if(u===-8)c.moveTo(u,v);else c.lineTo(u,v)}c.stroke();c.setLineDash([])}
 c.restore()
}
// the chunk's part of it: the floor cleared (boulders put back on it), the bridges where the streets cross
export function canyonIn(seed,i,j,b,ground){
 const G=gorge(seed,i,j);if(!G)return
 const x=i*B,y=j*B,id=b.id;let n=0
 b.gorge=G;b.key=(b.key||b.zone)+'|g'+mod(i,3)+mod(j,3)+(hh(seed,Math.floor(i/3),Math.floor(j/3))%1000)
 b.items=b.items.filter(o=>gorgeDepth(G,o.x,o.y)<1.5&&gorgeDepth(G,o.x+o.w/2,o.y)<1.5&&gorgeDepth(G,o.x-o.w/2,o.y)<1.5)
 const put=o=>{o.id=id+'/g'+(n++);o.owner=id;b.items.push(o);return o}
 // What the gorge left standing on its own floor as it widened (city/models-landform.js): a cluster of
 // capped hoodoos, and the span of a natural arch whose middle fell out. Put down BEFORE the boulders
 // on purpose - put after them, a six-metre stand-off from three boulders scattered along the same
 // centre line ruled out all but two chunks in a 3.9 km sweep, which is a landform you would never
 // meet. Only where the floor is at full depth, and sixteen metres clear of a bridge pier; a boulder
 // landing at the foot of one afterwards reads as its own scree and is left alone.
 for(const [key,type,tw,tl] of [[0x40d,'hoodoos',9,9],[0x5a7,'naturalArch',15,7]]){
  const a=hh(seed^key,i,j)
  const u=x+9+((a>>>4)%30),v=G.mid(u)+((a>>>11)%7)-3
  if(gorgeDepth(G,u,v)<D*.86)continue
  if(crossings(G).some(([bx])=>Math.abs(u-bx)<16))continue
  if(b.items.some(q=>Math.hypot(u-q.x,v-q.y)<tw*.5+2))continue
  put({type,x:u,y:v,w:tw,l:tl,h:7+((a>>>19)%5),mat:'stone',block:true,style:(a>>>23)%6})
 }
 for(let k=0;k<3;k++){const u=x+6+((hh(seed,i*7+k,j)>>>3)%36),v=G.mid(u)+((hh(seed,i,j*7+k)>>>5)%9)-4;if(gorgeDepth(G,u,v)>D*.8)put({type:'boulder',x:u,y:v,w:1.6,l:1.6,h:1.3,mat:'stone',block:true,style:k})}
 // the streets along the gorge (its inner east-west ones): a railing on the gorge side where the rim comes close
 for(const sy of [G.y0+48,G.y0+96]){
  if(sy<y||sy>=y+B)continue
  for(let u=0;u<B;u+=6){const cx=x+u+3,side=G.mid(cx)>sy?1:-1,ry=sy+side*7.1;if(gorgeDepth(G,cx,ry+side*3)>1)put({type:'guard',x:cx,y:ry,w:6,l:.4,z0:0,h:1,top:0,block:true,mat:'stone'})}
 }
 // the bridges: deck at the rim's height, railings, a steel arch under (the chunk with the street's west side has it)
 for(const [bx,ya,yb] of crossings(G)){
  if(!(x<bx&&bx<=x+B))continue
  if(Math.floor(((ya+yb)/2)/B)!==j)continue
  const top=Math.max(ground(seed,bx,ya),ground(seed,bx,yb))+.15,g=ground(seed,bx,(ya+yb)/2)
  put({type:'span',x:bx,y:(ya+yb)/2,w:13,l:yb-ya,ax:'y',a0:top,a1:top,g,h:top-g,block:false,arch:true})
  for(const s of [-1,1])for(let v=ya;v<yb-.1;v+=6){const len=Math.min(6,yb-v),gg=ground(seed,bx+s*6.75,v+len/2);put({type:'guard',x:bx+s*6.75,y:v+len/2,w:.5,l:len,g:gg,z0:Math.max(0,top-gg-.6),h:top-gg+1,block:true,mat:'stone',top:top-gg})}
  put({type:'arch',x:bx,y:(ya+yb)/2,w:13,l:yb-ya,h:top-g,top:top-g,g,block:false})
 }
}
