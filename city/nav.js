import {ROAD_EDGE} from './roadwidth.js'
import * as heights from './hills.js'
import {logical,project,trace,fillParcel} from './alignment.js'
import {center} from './legends.js'
import {branch} from './frontier.js'
import * as northCoast from './scenic.js'
import {offset} from './wilds.js'
import {bend} from './earth.js'
import {passMap} from './pass.js'
import {prices} from './collection.js'
// Getting places: pins on a map, and the way there on the minimap, like a sat-nav.
//  - Nav (one per player): their pins, which one they're heading for (or a friend to follow), the route there and
//    the next turn. The city's roads are a grid - every chunk edge is a road, bridges over the bay - so the way is
//    along the road you're on to the target's street, then along that (or the other way round if you're on a
//    cross street), recomputed as you go.
//  - MapScreen: the whole map (the world generated ahead of time, pure: world.js generate), drag to look about,
//    wheel or the buttons to zoom, tap to drop a pin, tap it to take it away - one at a time (a new pin moves it); your friend's pin follows them.
import {line as passLine} from './pass.js'
import {tripLine} from './roadtrip.js'
import {generate,B} from './world.js'
import {paintRelief,reliefLegend} from './relief.js'
import {ground} from './terrain.js'
import {U,V} from './models.js'
const {hypot,round,abs,sign,atan2,sin,cos,PI}=Math
// (the city's landmarks on the map, each its color: world.js landmark)
const LMC={policehq:'#2f5fb3',firehall:'#c0392b',hospital:'#f4f6f8',school:'#c26b4a',canopy:'#e03a3a',mart:'#f2efe6',parkade:'#b8b4aa',skyscraper:'#4f8fc0',haunted:'#6a4f80',scaffold:'#f2b705'}
const COLORS=['#ff4d4d','#ffb62d','#52eda2','#6fb7ff','#d48cff']
import {massif} from './mountain.js'
import {ridgeI,trailX} from './outdoors.js'
import {itinerary} from './routes.js'
import {inner,AREA,X0,X1,Y0,Y1,bwWater,bwLines,BW_INNER} from './breakwater.js'
export class Nav{
 constructor(){this.pins=[];this.target=null;this.route=[];this.left=0;this.next='';this.t=0;this.id=0;this.direct=false}
 // one destination at a time: a new pin takes the old one's place (a friend you were following too)
 add(x,y,label){this.pins=[];this.back=null;const p={id:++this.id,x,y,label:label||'Pin',col:COLORS[this.id%COLORS.length]};this.pins.push(p);this.target=p;this.route=[];this.t=0;return p}
 follow(g,idx,label,keep=false){
  // a friend's place: the pin goes where they go (keep: just till they're back up - the game's own pin when a friend
  // goes down; then the pin you had comes back)
  let p=this.pins.find(p=>p.follow===idx)
  if(!p){const was=this.pins.find(q=>q.follow==null);p=this.add(0,0,label);p.follow=idx;p.col='#6fb7ff';if(keep&&was)this.back=was}
  this.target=p;this.place(g);this.t=0;return p
 }
 remove(p){
  this.pins=this.pins.filter(q=>q!==p);if(this.target===p){this.target=this.pins[this.pins.length-1]||null;this.route=[]}
  if(!this.pins.length&&this.back&&p.follow!=null){this.pins=[this.back];this.target=this.back;this.t=0}
  if(p.follow!=null||!this.pins.length)this.back=null
 }
 clear(){this.pins=[];this.target=null;this.route=[];this.back=null}
 // A PIN CAN FOLLOW A PLAYER, AND NOW A VEHICLE. Robert: "i should be able to selelect these
 // options to set my destination". A plane or a sports car is not a place - it is a thing that is
 // somewhere, and it moves - so pinning one has to mean "take me to THAT", not "take me to the spot
 // where it was when I opened the map". The player case already worked this way; `chase` is the
 // same idea pointed at anything in g.cars, and it drops the pin where the thing last was when it
 // is destroyed or despawns, which is better than the route silently going stale.
 place(g){for(const p of this.pins){
  if(p.follow!=null){const q=g.players[p.follow],b=q&&(q.car||q.walker);if(b){p.x=b.x;p.y=b.y}}
  else if(p.chase){const a=(g.cars||[]).find(o=>o===p.chase);if(a&&a.hp>0){p.x=a.x;p.y=a.y}else p.chase=null}
 }}
 // the way from body to the target, along the roads, and what to do next
 update(g,body,dt){
  this.place(g)
  if(!this.target||!body){this.route=[];this.next='';return null}
  this.t-=dt;if(this.t>0)return null
  this.t=.35
  const T=this.target,d=hypot(T.x-body.x,T.y-body.y)
  // The forest trail and the switchbacks are off the street grid.
  const race=g.life?.job
  if(race?.kind==='legend'&&T.y===race.points[race.index].y){
   this.route=[[body.x,body.y]]
   if(body.y>T.y+4)this.route.push([T.x,T.y])
   for(let y=Math.min(body.y,T.y)+4;y<race.finish;y+=4)this.route.push([center(g.seed,race.r.i,y),y])
   this.route.push([race.points.at(-1).x,race.finish])
   this.left=0;this.next=''
   return null
  }
  const freight=g.life?.job,gate=freight?.kind==='freight'&&freight.points[freight.index]
  if(gate&&T.x===gate.x&&T.y===gate.y&&(freight.index||d<55)){
   // Show the upcoming bends without routing the driver back to a paved street.
   // Only freightStep can clear a gate or confirm a stopped delivery.
   this.route=[[body.x,body.y]]
   if(gate.k!=null)this.route.push(...massif(g.seed,ridgeI(g.seed),6).pts.slice(gate.k,gate.k+12))
   else for(const p of freight.points.slice(freight.index,freight.index+3))this.route.push([p.x,p.y])
   this.next='';this.left=0
   return null
  }
  const trip=g.tour,stop=trip?.views[trip.i]
  if(trip?.id==='hills'&&stop&&stop.name===T.label&&body.x<=-370){
   this.route=heights.guide(g.seed,body,stop)
   this.left=routeLength(g.seed,this.route)
   this.next=stop.name
   return null
  }
  if((trip?.id==='frontier'||trip?.id==='starfall'||trip?.id==='north')&&stop&&T.label===stop.name&&body.y>=428){
   const line=[[body.x,body.y]],dir=Math.sign(stop.y-body.y)
   for(let y=body.y+dir*4;dir*(stop.y-y)>2;y+=dir*4)line.push([(stop.alder?northCoast.lakeRoad:stop.trail?branch:y>864?northCoast.line:passLine)(g.seed,y),y])
   line.push([stop.x,stop.y]);this.route=line;this.left=routeLength(g.seed,line)
   this.next=stop.name
   return null
  }
  if(trip?.id==='wild'&&stop&&T.label===stop.name&&body.x>=430&&body.x<=2592){
   const line=[[body.x,body.y]],dir=Math.sign(stop.x-body.x)
   for(let x=body.x+dir*4;dir*(stop.x-x)>2;x+=dir*4)line.push([x,bend(g.seed,x)+offset(g.seed,x)])
   line.push([stop.x,stop.y])
   this.route=line;this.left=routeLength(g.seed,line)
   this.next=stop.name
   return null
  }
  if(trip?.id==='trip'&&stop&&T.label===stop.name){
   const line=tripLine(g.seed,trip,body)
   if(line){
    this.route=line;this.next=stop.name;this.left=routeLength(g.seed,line)
    return null
   }
  }
  if(trip?.id==='alpine'&&stop&&T.label===stop.name&&T.x===stop.x&&T.y===stop.y){
   const X=ridgeI(g.seed)*48,k=trip.i
   if(k>0||d<42){
    const path=[]
    if(k===9)path.push(...massif(g.seed,ridgeI(g.seed),6).pts)
    else if(k===1||k===2){
     for(let y=trip.views[k-1].y;y<stop.y;y+=4){
      const j=Math.floor(y/48)
      path.push([X+48+(j===3?24:trailX(j,y%48)),y])
     }
    }else if(k===3)path.push([X+72,288],[X+24,288])
    else if(k===4)path.push([X+24,288],[X+48,288])
    else if(!k&&body.y<145)path.push([X+72,144])
    path.push([T.x,T.y])
    let start=0,best=Infinity
    for(let i=0;i<path.length;i++){
     const delta=hypot(path[i][0]-body.x,path[i][1]-body.y)
     if(delta<best){start=i;best=delta}
    }
    if(k===4&&body.y<310&&body.x<X+42)start=body.y>295?0:1
    if(k===3&&body.x>X+64&&body.y<282)start=0
    if(best<6&&start+1<path.length)start++
    this.route=[[body.x,body.y],...path.slice(start)]
    this.left=routeLength(g.seed,this.route)
    this.next=k===9?'Follow the switchbacks':stop.name
    return null
   }
  }
  if(d<16&&T.follow==null){const p=T;this.remove(p);return 'arrived'}
  const [sx,sy]=logical(g.seed,body.x,body.y),pin=logical(g.seed,T.x,T.y)
  const vx=round(sx/B)*B,hy=round(sy/B)*B,tx=round(pin[0]/B)*B,ty=round(pin[1]/B)*B
  const onV=abs(sx-vx)<=abs(sy-hy)
  // along the road you're on to the target's cross street, then along it; then off the road to the pin itself -
  // unless a lake is in the way: then the shortest way round it on the road grid (corners every 48 m)
  let pts=onV?[[sx,sy],[vx,sy],[vx,ty],[tx,ty],pin]:[[sx,sy],[sx,hy],[tx,hy],[tx,ty],pin]
  const road=(x,y)=>{const k=g.world.surface(...project(g.seed,x,y));return k==='road'||k==='bridge'},clear=(a,b)=>{for(let t=.1;t<1;t+=.2)if(!road(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t))return false;return true}
  const legs=pts.slice(1,4)
  if(!clear(legs[0],legs[1])||!clear(legs[1],legs[2])){const gk=vx+','+hy+','+tx+','+ty;if(this.gk!==gk){this.gk=gk;this.gway=grid(road,[vx,hy],[tx,ty])||grid(road,[vx,hy],[tx,ty],20)};const way=this.gway;if(way)pts=[[sx,sy],...way,pin]}
  const scenic=g.tour?.id==='pass'&&body.y>=432&&body.y<=864&&Math.abs(body.x)<144&&T.y>=432
  const valley=g.tour?.id==='valley'&&sx>=430&&sx<=2594&&Math.abs(sy)<288
  if(valley){
   pts=[[sx,sy]]
   const dir=Math.sign(T.x-sx)
   for(let x=sx+dir*4;dir*(T.x-x)>2;x+=dir*4)pts.push([x,bend(g.seed,x)])
   pts.push([T.x,T.y])
  }else if(scenic){
   pts=[[sx,sy]]
   const dir=Math.sign(T.y-sy)
   for(let y=sy+dir*4;dir*(T.y-y)>2;y+=dir*4)pts.push([passLine(g.seed,y),y])
   pts.push([T.x,T.y])
  }else{
   // `direct` marks a BEARING rather than a route: the router found nothing and what follows is a
   // straight line to the pin. The map draws that differently, because a line cutting across a bay
   // while looking exactly like a road route is worse than drawing nothing.
   const found=itinerary(g.world,{x:sx,y:sy,deck:body.deck},{x:pin[0],y:pin[1]})
   this.direct=!found
   pts=found||pts
  }
  const out=[pts[0]]
  for(let i=1;i<pts.length;i++){const a=out[out.length-1];if(hypot(pts[i][0]-a[0],pts[i][1]-a[1])>.5)out.push(pts[i])}
  if(out.length<2)return null
  this.route=valley||scenic?out:trace(g.seed,out)
  this.left=routeLength(g.seed,this.route)
  // Merge consecutive graph edges on the same street for instructions.
  // Keep the dense projected polyline for the actual route and distances.
  for(let k=1;k<out.length-1;){
   const [a,b]=out[k-1],[x,y]=out[k],[c,d]=out[k+1]
   if((a===x&&x===c&&(b-y)*(d-y)<0)||(b===y&&y===d&&(a-x)*(c-x)<0))out.splice(k,1)
   else k++
  }
  // the next turn: after the first leg (or two, if the first is just getting onto the road)
  let i=1,run=hypot(out[1][0]-out[0][0],out[1][1]-out[0][1])
  if(run<8&&out.length>2){i=2;run+=hypot(out[2][0]-out[1][0],out[2][1]-out[1][1])}
  const head=[sin(body.a),cos(body.a)],leg=[out[i][0]-out[i-1][0],out[i][1]-out[i-1][1]],ll=hypot(...leg)||1
  const ahead=(head[0]*leg[0]+head[1]*leg[1])/ll
  if(valley)this.next=sx>1920?'Follow the coast':sx>864?'Follow the ridge':'Follow the valley'
  else if(scenic)this.next='Follow the pass'
  else if(ahead<-.5&&body.v>3)this.next='Turn around'
  else if(i+1<out.length){
   const n=[out[i+1][0]-out[i][0],out[i+1][1]-out[i][1]],cross=leg[0]*n[1]-leg[1]*n[0]
   this.next=(cross>0?'Turn left':'Turn right')+' in '+dist(run)
  }else this.next=(T.follow!=null?'They are ':'Your stop is ')+dist(d)+' ahead'
  return null
 }
}
// the road grid's corners (every 48 m): a breadth-first search from a to b, through roads only, kept to a box round
// the two (with room to go round a lake - or, m = 20, all the way round an ocean); the corners on the way, or null
function grid(road,a,b,m=5){
 const ai=round(a[0]/B),aj=round(a[1]/B),bi=round(b[0]/B),bj=round(b[1]/B)
 const i0=Math.min(ai,bi)-m,i1=Math.max(ai,bi)+m,j0=Math.min(aj,bj)-m,j1=Math.max(aj,bj)+m
 if((i1-i0)*(j1-j0)>12000)return null
 const key=(i,j)=>i+','+j,prev=new Map([[key(ai,aj),null]]),q=[[ai,aj]]
 while(q.length){
  const [i,j]=q.shift();if(i===bi&&j===bj)break
  for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const ni=i+di,nj=j+dj,k=key(ni,nj);if(ni<i0||ni>i1||nj<j0||nj>j1||prev.has(k))continue
   if(!road((i+di*.5)*B,(j+dj*.5)*B)||inner((i+di*.5)*B,(j+dj*.5)*B))continue
   prev.set(k,[i,j]);q.push([ni,nj])
  }
 }
 if(!prev.has(key(bi,bj)))return null
 const out=[];for(let c=[bi,bj];c;c=prev.get(key(c[0],c[1])))out.unshift([c[0]*B,c[1]*B])
 // only the corners where it turns
 return out.filter((p,k)=>k===0||k===out.length-1||(out[k-1][0]===p[0])!==(p[0]===out[k+1][0]))
}
// HOW FAR IT REALLY IS, now that the world has hills in it.
//
// A route's length was measured in plan, as though the world were a table: a street that climbs 60 m
// over 300 m of map is 306 m of road, and the sat-nav called it 300. On the flat that is exactly
// right and on a hillside it is a lie that grows with the hill - and it is the number a player reads
// to decide whether to walk it, turn off, or take the long way round. So the climb goes in.
//
// Sampled every CLIMB_STEP metres rather than at every point. `trace()` hands back a dense projected
// polyline - a cross-town route is kilometres of short segments - and this is recomputed three times a
// second for every player. 24 m is far finer than anything the ground can do between two samples: the
// height field is drawn off a 4 m grid and its shortest real wavelength is tens of metres, so a
// coarser walk along the same line loses no hill that exists.
const CLIMB_STEP=24
export function routeLength(seed,pts){
 if(!pts||pts.length<2)return 0
 let flat=0,climb=0,run=0,markH=ground(seed,pts[0][0],pts[0][1])
 for(let i=1;i<pts.length;i++){
  const d=hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1])
  flat+=d;run+=d
  if(run>=CLIMB_STEP||i===pts.length-1){
   const h=ground(seed,pts[i][0],pts[i][1])
   climb+=hypot(run,h-markH)-run                 // only the EXTRA the slope adds, never the flat twice
   markH=h;run=0
  }
 }
 return flat+climb
}
export const dist=m=>m<1000?round(m/10)*10+' m':(m/1000).toFixed(1)+' km'
// the route and the pins, on a canvas already set up in world units (k: pixels a world unit, so they stay this wide)
export function drawRoute(c,nav,k){
 if(nav.route.length>1){
  c.lineCap='round';c.lineJoin='round'
  // A BEARING is drawn differently from a ROUTE. When the router finds nothing, what is left is a
  // straight line to the pin, and a straight line goes wherever it goes - across a bay, if that is
  // where the pin is. In the same solid blue as a real route it reads as an instruction to drive
  // there. Dashed and dimmed it reads as what it is: the direction, with no way worked out yet.
  const bearing=!!nav.direct
  if(bearing)c.setLineDash([9/k,7/k])
  for(const [w,col] of (bearing?[[5/k,'#dfe6ef'],[2.6/k,'#7aa6d8']]:[[7/k,'#ffffff'],[4.2/k,'#2f86ff']])){
   c.strokeStyle=col;c.lineWidth=w;c.beginPath();nav.route.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke()
  }
  if(bearing)c.setLineDash([])
 }
 for(const p of nav.pins){c.beginPath();c.arc(p.x,p.y,6/k,0,2*PI);c.fillStyle=p.col;c.fill();c.lineWidth=2/k;c.strokeStyle='#fff';c.stroke()}
}
// ---------------------------------------------------------------- the map screen
export class MapScreen{
 constructor(el){
  this.el=el;this.c=el.getContext('2d');this.cache=new Map;this.cx=0;this.cy=0;this.s=1.6;this.drag=null;this.on=null
  el.addEventListener('pointerdown',e=>{el.setPointerCapture(e.pointerId);this.drag={x:e.clientX,y:e.clientY,cx:this.cx,cy:this.cy,moved:0}})
  el.addEventListener('pointermove',e=>{
   if(!this.drag)return
   const r=this.ratio(),dx=(e.clientX-this.drag.x)*r,dy=(e.clientY-this.drag.y)*r;this.drag.moved=Math.max(this.drag.moved,hypot(dx,dy))
   const [u,v]=this.toWorldDelta(dx,dy);this.cx=this.drag.cx-u;this.cy=this.drag.cy-v;this.dirty=true
  })
  el.addEventListener('pointerup',e=>{
   const d=this.drag;this.drag=null;if(!d||d.moved>8)return
   const r=el.getBoundingClientRect(),X=(e.clientX-r.left)*this.ratio(),Y=(e.clientY-r.top)*this.ratio()
   this.on?.tap(...this.toWorld(X,Y),X,Y)
  })
  el.addEventListener('wheel',e=>{e.preventDefault();this.zoom(e.deltaY<0?1.25:.8)},{passive:false})
 }
 ratio(){return this.el.width/(this.el.clientWidth||1)}
 zoom(k){this.s=Math.min(6,Math.max(.35,this.s*k));this.dirty=true}
 toWorldDelta(dx,dy){return [(U*dx+V*dy)/this.s,(V*dx-U*dy)/this.s]}
 toWorld(X,Y){const [u,v]=this.toWorldDelta(X-this.el.width/2,Y-this.el.height/2);return [this.cx+u,this.cy+v]}
 toScreen(x,y){const u=x-this.cx,v=y-this.cy;return [this.el.width/2+(U*u+V*v)*this.s,this.el.height/2+(V*u-U*v)*this.s]}
 chunk(seed,i,j){
  const k=seed+'|'+i+','+j;let b=this.cache.get(k)
  if(!b){b=generate(seed,i,j);this.cache.set(k,b);if(this.cache.size>6000)this.cache.delete(this.cache.keys().next().value)}
  return b
 }
 // the map's drawing of chunks i0..i1 x j0..j1 (world units, through whatever transform c has): ground colours,
 // water, buildings and landmarks (from zoom s > .8), the road lines (lw wide) - the 2D map and the 3D map's painting
 paintChunks(c,g,i0,i1,j0,j1,s,lw,rel){
  let bwSeen=false
  for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){
   const b=this.chunk(g.seed,i,j),x=b.x,y=b.y
   if(b.hills||b.valley||b.north){passMap(c,b,false);continue}
   c.fillStyle='#4a4e5e';c.fillRect(x,y,B,B)
   // (the coast south of the start - breakwater.js: all its own land, its water and roads drawn after)
   if(b.bw){const e=AREA,E=ROAD_EDGE,K=E+.3;c.fillStyle=b.map;c.fillRect(x+(i===e.i0?E:-.3),y-.3,B+.6-(i===e.i0?K:0)-(i===e.i1?K:0),B+.6-(j===e.j1?K:0));bwSeen=true;continue}
   c.fillStyle=b.map||(b.zone==='Dry lake'?'#d8c08a':b.zone==='Freight yards'?'#7d7a74':b.rural?'#5e8f52':b.coast?'#6fae5a':'#6b7080')
   if(b.outline)fillParcel(c,b);else c.fillRect(x+ROAD_EDGE,y+ROAD_EDGE,B-2*ROAD_EDGE,B-2*ROAD_EDGE)
   if(b.pond){c.fillStyle=b.volc?'#ff7a2a':'#2fa8cc';c.beginPath();c.arc(x+24,y+24,11,0,2*PI);c.fill()}
   if(b.coast){c.fillStyle='#e8d29a';c.fillRect(x+12,y+ROAD_EDGE,24,B-2*ROAD_EDGE);c.fillStyle='#2fa8cc';c.fillRect(x+18.5,y,11,B)}
   if(b.lake){const L=b.lake,x0=x+(L.ci===0?13:0),y0=y+(L.cj===0?13:0),x1=x+B-(L.ci===2?13:0),y1=y+B-(L.cj===2?13:0);c.fillStyle='#2fa8cc';c.fillRect(x0,y0,x1-x0,y1-y0)
    if(L.island){c.fillStyle='#e8d29a';c.beginPath();c.arc(x+24,y+24,15,0,2*PI);c.fill()}}
   if(s>.8)for(const o of b.items){
    if(['house','shop','diner','office','depot','barn'].includes(o.type)){c.fillStyle=o.type==='office'?'#9aa3b5':'#c9c2b2';c.fillRect(o.x-o.w/2,o.y-o.l/2,o.w,o.l)}
    else if(LMC[o.type]){c.fillStyle=LMC[o.type];c.fillRect(o.x-o.w/2,o.y-o.l/2,o.w,o.l)}
    else if(o.type==='pyramid'||o.type==='minipyramid'||o.type==='mesa'||o.type==='butte'||o.type==='saloon'){c.fillStyle=o.type==='saloon'?'#a4693d':o.type==='mesa'||o.type==='butte'?'#a65a36':'#b88f4f';c.fillRect(o.x-o.w/2,o.y-o.l/2,o.w,o.l)}
    else if(o.type==='helipad'||o.type==='dock'||o.type==='strip'){c.fillStyle=o.type==='helipad'?'#c79bff':o.type==='dock'?'#a77b52':'#f4efe2';c.fillRect(o.x-o.w/2,o.y-o.l/2,o.w,o.l)}
   }
  }
  if(bwSeen)c.drawImage(bwWater(g.seed,'#2fa8cc'),X0,Y0,X1-X0,Y1-Y0)
  // THE LAND'S HEIGHT, over the district colours and under the roads (city/relief.js). On the paper
  // map that is hillshade, the height ramp and contour lines; on the 3D map's painted ground it is
  // the ramp and the contours only, because that ground is a real heightfield with its own sun on it
  // and a second hillshade on top of the first reads as dirt rather than as depth.
  if(rel!==false){
   const o=rel||{px:s}
   paintRelief(c,g.seed,i0*B,j0*B,(i1+1)*B,(j1+1)*B,{contour:true,...o})
  }
  // the road lines, every chunk edge (none across the coast and its sound: their own, after)
  c.save();c.beginPath();c.rect(i0*B-B,j0*B-B,(i1-i0+3)*B,(j1-j0+3)*B);c.rect(...BW_INNER);c.rect(432,-144,432,288);c.rect(864,-288,1728,576);c.clip('evenodd')
  c.strokeStyle='#f2d27a';c.lineWidth=lw;c.globalAlpha=.55;c.beginPath()
  for(let i=i0;i<=i1+1;i++){c.moveTo(i*B,j0*B);c.lineTo(i*B,(j1+1)*B)}
  for(let j=j0;j<=j1+1;j++){c.moveTo(i0*B,j*B);c.lineTo((i1+1)*B,j*B)}
  c.stroke();c.globalAlpha=1;c.restore()
  if(bwSeen){c.globalAlpha=.55;c.lineJoin='round';for(const L of bwLines(g.seed)){c.strokeStyle=L.deck?'#c9a27a':L.gravel?'#d8c49a':'#f2d27a';c.lineWidth=lw*(L.main?1.6:.9);c.beginPath();L.pts.forEach(([x,y],k)=>k?c.lineTo(x,y):c.moveTo(x,y));c.stroke()}c.globalAlpha=1}
  // the expressways and the ocean bridges (roads.js): thick orange lines
  c.strokeStyle='#ff9a3c';c.lineWidth=lw*3.2;c.lineCap='round';c.beginPath()
  for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){const b=this.chunk(g.seed,i,j);for(const h of [b.hw,b.hw2]){if(!h)continue
   if(h.points){for(const [k,[x,y]] of h.points.entries())k?c.lineTo(x,y):c.moveTo(x,y)}else if(h.ax==='y'){c.moveTo(h.x,h.a);c.lineTo(h.x,h.b)}else{c.moveTo(h.a,h.y);c.lineTo(h.b,h.y)}}}
  c.stroke();c.lineCap='butt'
  // the town's roundabouts, avenues and curved streets (roads.js)
  c.strokeStyle='#f2d27a';c.globalAlpha=.55
  for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){
   const b=this.chunk(g.seed,i,j),ov=b.over
   if(b.fastLine){
    c.lineWidth=lw*1.6;c.beginPath()
    b.fastLine.forEach(([x,y],k)=>k?c.lineTo(x,y):c.moveTo(x,y))
    c.stroke()
   }
   if(!ov)continue
   for(const L of ov.lines){
    c.lineWidth=lw*(L.avenue?1.6:.9);c.beginPath()
    if(L.mapPoints)L.mapPoints.forEach(([x,y],k)=>k?c.lineTo(x,y):c.moveTo(x,y))
    else L.pts.forEach(([u,v],k)=>k?c.lineTo(b.x+u,b.y+v):c.moveTo(b.x+u,b.y+v))
    c.stroke()
    if(L.bulb){c.beginPath();c.arc(b.x+L.bulb[0],b.y+L.bulb[1],4,0,2*PI);c.stroke()}
   }
   for(const r of ov.rb){if(r[0]||r[1])continue;c.lineWidth=lw*1.4;c.beginPath();c.arc(b.x+r[0],b.y+r[1],9.5,0,2*PI);c.stroke()}
  }
  c.globalAlpha=1
 }
 // the same over a world rectangle, with the route (the 3D map: map3d.js)
 paintArea(c,g,nav,xa,ya,xb,yb,lw,rel){
  const i0=Math.floor(xa/B),i1=Math.floor((xb-1)/B),j0=Math.floor(ya/B),j1=Math.floor((yb-1)/B)
  this.paintChunks(c,g,i0,i1,j0,j1,2,lw,rel);drawRoute(c,nav,1.2)
 }
 draw(g,nav,me){
  const el=this.el,W=el.clientWidth||800,H=el.clientHeight||500,ratio=Math.min(devicePixelRatio||1,2)
  if(el.width!==round(W*ratio)||el.height!==round(H*ratio)){el.width=round(W*ratio);el.height=round(H*ratio)}
  const c=this.c,s=this.s
  c.resetTransform();c.fillStyle='#2b3a4a';c.fillRect(0,0,el.width,el.height)
  c.setTransform(U*s,V*s,V*s,-U*s,el.width/2,el.height/2);c.translate(-this.cx,-this.cy)
  // which chunks are on screen
  const cs=[[0,0],[el.width,0],[0,el.height],[el.width,el.height]].map(([X,Y])=>this.toWorld(X,Y))
  const i0=Math.floor(Math.min(...cs.map(p=>p[0]))/B)-1,i1=Math.floor(Math.max(...cs.map(p=>p[0]))/B)+1
  const j0=Math.floor(Math.min(...cs.map(p=>p[1]))/B)-1,j1=Math.floor(Math.max(...cs.map(p=>p[1]))/B)+1
  if((i1-i0)*(j1-j0)>4000)return
  this.paintChunks(c,g,i0,i1,j0,j1,s,1.2,{px:s,tint:.85})
  drawRoute(c,nav,s)
  // the crew, and the cops nearby
  c.resetTransform()
  if(this.cursor){const X=el.width/2,Y=el.height/2,r=ratio;c.strokeStyle='#fff';c.lineWidth=2.5*r;c.beginPath();c.moveTo(X-14*r,Y);c.lineTo(X+14*r,Y);c.moveTo(X,Y-14*r);c.lineTo(X,Y+14*r);c.stroke()}
  this.marks=[]
  for(const a of g.traffic?.cops||[]){const [X,Y]=this.toScreen(a.x,a.y);c.fillStyle='#ff3642';c.beginPath();c.arc(X,Y,4*ratio,0,2*PI);c.fill()
   this.marks.push({x:a.x,y:a.y,X,Y,kind:'cop',label:'Police',car:a})}
  // WHAT IS WORTH CROSSING THE CITY FOR. Robert: "the main map screen should show you the locations
  // of planes, exotic vehciles like sports cars, your partner if playing multiplayer, and the
  // location of all the cops. i should be able to selelect these options to set my destination."
  //
  // The cops and the players were already here; aircraft and the expensive metal were not, and they
  // are the two you would actually go out of your way for.
  //
  // WHAT COUNTS AS EXOTIC IS NOT A NUMBER I INVENTED. city/collection.js already prices every car
  // for the shop, which is the game's own statement of what is special - so the map asks that table
  // rather than carrying a second opinion that could drift from it. A car added to the shop at a
  // high price turns up here with no further work, and one that is re-priced down stops pretending.
  const mark=(b,kind,col,label)=>{
   const [X,Y]=this.toScreen(b.x,b.y)
   this.marks.push({x:b.x,y:b.y,X,Y,kind,label,car:b})
   c.save();c.translate(X,Y)
   c.beginPath()
   if(kind==='plane'){ // a swept wing, so it reads as something that flies without needing a legend
    c.moveTo(0,-7*ratio);c.lineTo(6*ratio,5*ratio);c.lineTo(0,2*ratio);c.lineTo(-6*ratio,5*ratio)
   }else{             // a diamond for the exotics: not a dot (that is a cop) and not an arrow (a player)
    c.moveTo(0,-6*ratio);c.lineTo(5*ratio,0);c.lineTo(0,6*ratio);c.lineTo(-5*ratio,0)
   }
   c.closePath();c.fillStyle=col;c.fill()
   c.lineWidth=1.8*ratio;c.strokeStyle='#1b2638';c.stroke()
   c.restore()
  }
  for(const a of g.cars||[]){
   if(!a||a.hp<=0||!a.p)continue
   if(g.players?.some(q=>q.car===a))continue          // your own car is the arrow below
   const cls=a.p.cls||'car'
   if(cls==='plane'||cls==='heli')mark(a,'plane','#8fe3ff',a.p.name||'Aircraft')
   else if(cls==='car'&&(prices[a.model]||0)>=400)mark(a,'exotic','#ffd166',a.p.name||'Sports car')
  }
  for(const q of g.players||[]){
   const b=q.car||q.walker;if(!b||q.out)continue
   const [X,Y]=this.toScreen(b.x,b.y)
   const dx=sin(b.a),dy=cos(b.a);c.save();c.translate(X,Y);c.rotate(atan2(V*dx-U*dy,U*dx+V*dy)+PI/2)
   c.beginPath();c.moveTo(0,-11*ratio);c.lineTo(-7*ratio,8*ratio);c.lineTo(0,4*ratio);c.lineTo(7*ratio,8*ratio);c.closePath()
   c.fillStyle=q.down?'#ff5442':q.idx===me?'#ffdc44':'#6fb7ff';c.fill();c.lineWidth=2*ratio;c.strokeStyle='#1b2638';c.stroke();c.restore()
   if(q.down){c.font='700 '+12*ratio+'px Mont,Arial';c.textAlign='center';c.fillStyle='#ff5442';c.fillText('DOWN',X,Y-16*ratio)}
   // Your partner goes in the same list, so "set my destination" works on them exactly as it does on
   // a plane or a cruiser. Not yourself: a route to where you already are is not a route.
   if(q.idx!==me)this.marks.push({x:b.x,y:b.y,X,Y,kind:'mate',label:'P'+(q.idx+1)+(q.down?' (down)':''),follow:q.idx})
  }
  // the pins, upright, with their names
  for(const p of nav.pins){
   const [X,Y]=this.toScreen(p.x,p.y),r=ratio
   c.fillStyle=p.col;c.beginPath();c.arc(X,Y-18*r,9*r,PI*.85,PI*.15);c.lineTo(X,Y);c.closePath();c.fill()
   c.lineWidth=2*r;c.strokeStyle='#fff';c.stroke();c.beginPath();c.arc(X,Y-18*r,3.4*r,0,2*PI);c.fillStyle='#fff';c.fill()
   c.font='700 '+11*r+'px Mont,Arial';c.textAlign='center';c.fillStyle='#fff';c.fillText(p.label+(p===nav.target?' ★':''),X,Y-32*r)
  }
  // the height ramp with its numbers: without it the tint is decoration, and with it a player can
  // read a height off the map and tell one district's level from the next
  reliefLegend(c,el.width-92*ratio,el.height*.5-100*ratio,80*ratio,200*ratio,ratio)
 }
}
