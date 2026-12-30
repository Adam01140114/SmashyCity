import {creek} from './outdoors.js'
import {cubeK,cubeBudget,shardAt,TRAIL_N,TRAIL_GAP,BLAST_POOL} from './blast.js'
import {TUNE} from './tune.js'
import {match} from './chop.js'
import {drawSites} from './aftermath.js'
import {openAt} from './shops.js'
import {project,fillParcel,CELL as STREET_CELL} from './alignment.js'   // crew.js exports a CELL too
import {drawHunt} from './escape.js'
import {passMap} from './pass.js'
import {AREA,X0,X1,Y0,Y1,bwWater,bwLines} from './breakwater.js'
import {locator} from './locator.js'
import {U,V,Model,big,prop,white,siren,sails} from './models.js'
import {smooth,clamp} from './physics.js'
import {ground} from './ground.js'
import {sprites,cell,CELL,FRAME} from './crew.js'
import {drawRoute} from './nav.js'
import {paintRelief} from './relief.js'
// the camera's points of view (C, right-click or the camera button): how high it looks down from (k: models.js),
// how close; on foot it comes in a little closer
// (Behind: the 3D view's camera behind the car, low, looking up the road - third.js chase; the 2D view and the
//  minimap go on as for Chase)
// (the flat view as numbers - city/flatview.js, which loads without a page so it can be checked)
// (walkWorld is NOT re-exported here. It lives in flatview.js and main.js imports it from there:
//  re-exporting it made two files in city/ export the same name, which is a page that dies on load -
//  tools/exports.mjs.)
export {ISO,walkHeading,toScreen} from './flatview.js'

export const POVS=[{name:'Chase',k:.666,zoom:1},{name:'Close',k:.6,zoom:1.42},{name:'Wide',k:.747,zoom:.773},{name:'Overhead',k:.93,zoom:.92},{name:'Behind',k:.666,zoom:1,behind:true},{name:'Cockpit',k:.666,zoom:1,behind:true,cockpit:true}]
const {min,max,sin,cos,abs,PI}=Math,dep=(x,y)=>V*x-U*y
function surface(w,h){let e=document.createElement('canvas');e.width=Math.ceil(w);e.height=Math.ceil(h);return e}
// (props whose look depends on their style - how many kinds - and which way they face: each kind its own sprite)
// Is anything coming out of the sky? `clear` means no. A tour or a midnight race carries its own
// weather and that wins, exactly as it does for the sky itself (city/main.js hands the same object
// to skyState), so a scripted snowy event still snows while the player's own setting is Always clear.
const falling=g=>((g.midnight?g.race:g.tour)||{weather:g.weather}).weather!=='clear'
const STYLED={umbrella:4,tent:4,hut:4,snowman:4,windmill:4,farmhouse:4,cow:2,saloon:4,cabin:4,gable:6,ginger:4,lollipop:5,gumdrop:5,cupcake:4,icecream:5,cotton:5,tudor:4,stall:4,banner:4,skyscraper:4}
const lights={},FLAT=['ramp','dock','helipad','strip','deck','footbridge']
for(let [key,col] of Object.entries({red:'#ff253b',blue:'#007bff',gold:'#ffbb26',black:'#302439',green:'#2bff6a'})){
 let e=surface(96,96),c=e.getContext('2d'),r=c.createRadialGradient(48,48,0,48,48,48)
 r.addColorStop(0,col+'ee');r.addColorStop(.28,col+'8a');r.addColorStop(1,col+'00')
 c.fillStyle=r;c.fillRect(0,0,96,96);lights[key]=e
}
// Where a teammate's marker sits on the radar's rim, or null when they are close enough to draw in
// place. Lifted out of radar() so it can be tested on its own: building a world just to check that an
// arrow points the right way is how a check ends up measuring nothing.
//
// dx,dy are world metres from you to them. The radar is rotated to your heading, so the marker has to
// be clamped in SCREEN pixels, not world ones - hence the rotation here rather than leaning on the
// canvas transform, which is still in world units at this point.
export function rimMark(dx,dy,s,ca,sa,rim){
 const ux=s*(ca*dx-sa*dy),uy=-s*(sa*dx+ca*dy),len=Math.hypot(ux,uy)
 if(!len||len<=rim)return null
 const kx=ux/len*rim,ky=uy/len*rim
 return {kx,ky,ang:Math.atan2(ky,kx),dx,dy,away:Math.hypot(dx,dy)}
}
export class City{
 constructor(el){this.el=el;this.c=el.getContext('2d',{alpha:false});this.cache=new Map;this.tiles=new Map;this.cams=[{},{},{},{}];this.resize()}
 // (quality: 1 = as sharp as the screen allows (up to 1.6x and ~1930 x 1320); the frame-rate governor in main.js
 // lowers it in steps to 0.6 when frames take too long, and raises it again when there's room)
 resize(){
  let ratio=min(devicePixelRatio||1,1.6,1930/innerWidth,1320/innerHeight)*(this.quality??1)
  this.w=this.el.width=Math.round(innerWidth*ratio);this.h=this.el.height=Math.round(innerHeight*ratio)
 }
 sprite(o){
  const large=big.includes(o.type),n=STYLED[o.type],key=[o.shop?.name||'',o.tag||0,o.type==='adboard'||o.type==='scraps'?o.style:0,o.type==='curbCar'?[o.model,o.paint,Math.round(o.dir*8),o.style===2].join(':'):o.sound?[o.type,o.h,o.top,o.a0,o.a1,o.shiftY,o.low].join(':'):o.type,o.wreck?1:0,large?o.style:o.type==='palm'?o.style%3:n?o.style%n+'d'+(o.dir||0):0,o.w>o.l,o.type==="northShop"?[o.tint,o.side,o.port]:o.grove||"",Math.round(o.h)].join('-')
  if(this.cache.has(key))return this.cache.get(key)
  const r=large?19:23,ww=large?22:o.type==='palm'?10:max(6,(o.w+o.l)*.86+1.45,o.h+1.2)
  const up=ww*this.k*.54+o.h*this.m.lift+4,hh=up+ww*this.k*.61
  const el=surface(ww*r,hh*r),c=el.getContext('2d')
  c.setTransform(r,0,0,r,ww*r/2,up*r);prop(new Model(c,this.k),o)
  const data={el,ww,hh,up}
  if(this.cache.size>=192)this.cache.delete(this.cache.keys().next().value)
  this.cache.set(key,data);return data
 }
 map(x,y,z=0){let u=x-this.x,v=y-this.y;return [this.ox+(U*u+V*v)*this.s,this.oy+(dep(u,v)*this.k-z*this.m.lift)*this.s]}
 // Classic canvas uses the same curved parcel boundary as the driving camera.
 // Bake it once per visible lot, including the wear, curb and crosswalks.
 bentStreet(b){
  const k=this.k,r=10,pad=4,extent=(U+V)*48
  const cache=this.bent??=new Map()
  const key=b.streetSeed+'/'+b.id+'/'+k+'/'+this.detail
  let tile=cache.get(key)
  if(!tile){
   const source=surface(48*r,48*r),src=source.getContext('2d')
   src.scale(r,r);ground(src,b,this.detail)
   tile=surface((extent+pad*2)*r,(extent*k+pad*2)*r)
   const ctx=tile.getContext('2d')
   ctx.setTransform(U*r,V*k*r,V*r,-U*k*r,pad*r,(U*k*48+pad)*r)
   const pt=(i,j)=>{
    const [x,y]=project(b.streetSeed,b.x+i,b.y+j)
    return [x-b.x,y-b.y]
   }
   function triangle(x,y,d,A,B,C){
    ctx.save()
    ctx.transform((B[0]-A[0])/d,(B[1]-A[1])/d,(A[0]-C[0])/d,(A[1]-C[1])/d,...A)
    const e=Math.sign(d)*.12
    ctx.beginPath();ctx.moveTo(-e,e);ctx.lineTo(d+3*e,e);ctx.lineTo(-e,-d-3*e);ctx.closePath()
    ctx.clip()
    ctx.drawImage(source,-x,-y,48,48);ctx.restore()
   }
   for(let x=0;x<48;x+=STREET_CELL)for(let y=0;y<48;y+=STREET_CELL){
    const a=pt(x,y),far=pt(x+STREET_CELL,y+STREET_CELL)
    triangle(x+STREET_CELL,y,-STREET_CELL,pt(x+STREET_CELL,y),a,far)
    triangle(x,y+STREET_CELL,STREET_CELL,pt(x,y+STREET_CELL),far,a)
   }
   if(cache.size>=40)cache.delete(cache.keys().next().value)
   cache.set(key,tile)
  }
  const [x,y]=this.map(b.x,b.y)
  this.c.setTransform(1,0,0,1,x-pad*this.s,y-(U*k*48+pad)*this.s)
  this.c.drawImage(tile,0,0,tile.width*this.s/r,tile.height*this.s/r)
 }
 street(lot){
  if(lot.aligned)return this.bentStreet(lot)
  let c=this.c,k=this.k,s=this.s,key=(lot.key||lot.zone)+this.detail,extent=(U+V)*48,tile=this.tiles.get(key)
  if(!tile){
   let r=this.detail?20:13
   tile=surface(extent*r,extent*k*r)
   let pane=tile.getContext('2d')
   pane.setTransform(U*r,V*k*r,V*r,-U*k*r,0,U*k*48*r);ground(pane,lot,this.detail)
   if(this.tiles.size>=10)this.tiles.delete(this.tiles.keys().next().value)
   this.tiles.set(key,tile)
  }
  const [x,y]=this.map(lot.x,lot.y)
  c.setTransform(1,0,0,1,x,y-U*k*48*s);c.drawImage(tile,0,0,extent*s,extent*k*s)
 }
 // view: the part of the canvas to draw in (split screen: one each) and whom it follows
 draw(g,prefs,t,debug,view={}){
  const c=this.c,vx=view.x0||0,vy=view.y0||0,w=view.w||this.w,h=view.h||this.h,p=view.focus||g.p,ci=view.i||0,cam=this.cams[ci]||(this.cams[ci]={})
  const pov=POVS[prefs.view%POVS.length]||POVS[0],k=pov.k,dt=clamp(g.t-(cam.last||0),0,.09)
  cam.last=g.t
  if(this.k!==k){this.k=k;this.cache.clear();this.tiles.clear();this.m=new Model(c,k)}
  let m=this.m
  this.detail=prefs.detail
  const scale=min(max(w/58,h/45),h/30)*pov.zoom*(view.zoom||1)*(p.walker?1.3:1)*clamp(1-(p.z||0)*.022,.66,1)*(prefs.reduce?1:clamp(1-(p.v-11)*.0061,.84,1.035))
  const shake=prefs.reduce?0:g.shake*.38,look=w/h<.8?.23:.345
  if(g.t===0||cam.x==null||this.x===null){cam.x=p.x;cam.y=p.y+2.7;cam.s=scale;this.x=0}
  else{
   // (looking ahead of where it goes - an aircraft at most 8 m ahead: a plane at 50 m/s would be off the edge)
   const fly=p.p&&(p.p.cls==='plane'||p.p.cls==='heli'),la=fly?look*Math.min(1,8/Math.max(.01,Math.hypot(p.vx,p.vy)*look)):look
   cam.x=smooth(cam.x,p.x+p.vx*la,dt*8.4);cam.y=smooth(cam.y,p.y+p.vy*la,dt*8.4);cam.s=smooth(cam.s,scale,dt*4.4)
  }
  this.x=cam.x;this.y=cam.y;this.s=cam.s
  const s=this.s
  this.ox=vx+w*.5+s*shake*sin(t*175);this.oy=vy+h*(w/h<.8?.479:.523)+s*shake*cos(t*138)
  // up in the air (a plane, a helicopter): the view follows it up, so it stays in the middle of the screen and the
  // ground drops away below it (it used to look at the ground under it: a plane 20 m up was off the top)
  // (the 3D view: the ground's own height there too - view.ground, city/terrain.js - so the view climbs the hills)
  const az=(p.z||0)+(view.ground?view.ground(p.x,p.y):0)
  cam.z=cam.z==null||g.t===0?az:smooth(cam.z,az,dt*5);this.oy+=cam.z*m.lift*s
  cam.ox=this.ox;cam.oy=this.oy;cam.k=k     // (for the mouse: city/main.js aims through it)
  // (the 3D driving view - city/third.js drive - uses this camera and draws the rest itself)
  if(view.camOnly)return
  const plane=(x,y)=>c.setTransform(U*s,V*k*s,V*s,-U*k*s,...this.map(x,y))
  const local=(x,y,z=0)=>c.setTransform(s,0,0,s,...this.map(x,y,z))
  const visible=(x,y,a,b=a)=>{let [u,v]=this.map(x,y);return u>vx-a*s&&u<vx+w+a*s&&v>vy-a*s&&v<vy+h+b*s}
  const glow=(key,x,y,w,l,alpha)=>{c.save();c.globalAlpha*=alpha;c.drawImage(lights[key],x-w/2,y-l/2,w,l);c.restore()}
  // just healed (a repair kit, a friend picking you up): a green glow that swells and fades, and plus signs rising
  // off it - about a second (o.healed counts down from 1, city/game.js healed)
  const healed=(o,size,up)=>{
   const k=clamp(o.healed,0,1);c.save();local(o.x,o.y,o.z||0)
   glow('green',0,-up,size*(1.5-k*.5),size*(1.1-k*.35),k*.9)
   c.font='800 1.15px Mont,Arial';c.textAlign='center';c.globalAlpha=Math.min(1,k*1.6);c.fillStyle='#7dffa0';c.strokeStyle='#0d4a22';c.lineWidth=.12
   for(const [dx,d0] of [[-1.1,0],[1.05,.35],[0,.7]]){const y=-up-1.2-d0-(1-k)*2.4;c.strokeText('+',dx,y);c.fillText('+',dx,y)}
   c.restore()
  }
  c.resetTransform();c.save();c.beginPath();c.rect(vx,vy,w,h);c.clip();c.fillStyle='#66697a';c.fillRect(vx,vy,w,h)
  let list=[]
  for(let b of g.world.chunks.values()){
   if(!visible(b.x+24,b.y+24,34,47))continue
   this.street(b)
   if(b.trail&&b.j===4&&g.world.runoff>0){
    plane(b.x,b.y)
    c.fillStyle='#61857f'
    const r=3.5+3.2*g.world.runoff
    for(let u=0;u<48;u+=.5){
     const x=b.col*48+u
     if(x>8&&x<136)c.fillRect(u,creek(x)-r,.54,2*r)
    }
   }
   // (how far off screen something can be and still show: its size - a pyramid's middle can be well off the edge)
   for(let o of b.items)if(!o.gone&&!o.inner&&o.type!=='vehicle'&&visible(o.x,o.y,max(big.includes(o.type)?11:o.type==='strip'?24:5,(o.w+o.l)*.45),o.h+10)){
    // (a ramp, a dock, a helipad, an airstrip go down first, at their farthest corner: whatever is on them is drawn
    //  over them, never under)
    list.push([FLAT.includes(o.type)?dep(o.x,o.y)-V*o.w/2-U*o.l/2-(o.type==='ramp'?0:40):dep(o.x,o.y)+min(o.w,o.l)*.5,o,0])
    // (a windmill's sails turn: drawn each frame, just after its tower - models.js sails)
    if(o.type==='windmill')list.push([dep(o.x,o.y)+min(o.w,o.l)*.5+.01,o,6])
   }
  }
  for(const o of g.world.rocks||[])if(visible(o.x,o.y,5,5))list.push([dep(o.x,o.y),o,0])
  for(let [,o] of list){
   plane(o.x,o.y)
   const x=o.w/2,y=o.l/2,dx=o.h*.66,dy=-o.h*.31
   c.fillStyle='#322b4337'
   if(['coin','repair'].includes(o.type)){c.beginPath();c.ellipse(.26,-.22,.79,.39,0,0,2*PI);c.fill()}
   else if(!FLAT.includes(o.type)){
    c.beginPath();c.moveTo(-x,y);c.lineTo(x,y);c.lineTo(x+dx,y+dy);c.lineTo(x+dx,-y+dy);c.lineTo(-x+dx,-y+dy);c.lineTo(-x,-y);c.fill()
    if(['palm','oak','pine','umbrella'].includes(o.type)){c.beginPath();c.ellipse(dx,dy,2.17,1.94,0,0,2*PI);c.fill()}
    if(this.detail&&big.includes(o.type))glow('black',.1,0,o.w*1.22,o.l*1.28,.39)
   }
   if(debug){c.strokeStyle='#fe5382';c.lineWidth=.07;c.strokeRect(-x,-y,x*2,y*2)}
  }
  drawSites(g.world,g.t,p,(x,y,z,w,l,h,col,yaw=0)=>{
   plane(x,y);c.rotate(yaw);c.fillStyle='#'+col.toString(16).padStart(6,'0');c.fillRect(-w/2,-l/2,w,l)
  },true)
  for(let o of g.tracks){
   c.strokeStyle='rgba(25,22,35,'+(.7*clamp((16-g.t+o.t)/4,0,1))+')'
   for(let i=0;i<o.to.length;i++){
    const [x,y]=o.from[i],[u,v]=o.to[i]
    plane(x,y);c.lineWidth=.24;c.beginPath();c.moveTo(0,0);c.lineTo(u-x,v-y);c.stroke()
   }
  }
  for(let a of g.race?.ug?g.cars.concat(g.race.cars):g.cars){
   if(!visible(a.x,a.y,a.p.cls==='plane'?9:6,12+a.z))continue
   // (in the air: drawn over everything; its shadow down on the ground, cast by the sun)
   list.push([dep(a.x,a.y)+.67+(a.z>1.6?1e4:0),a,1]);plane(a.x,a.y);c.rotate(-a.a)
   let {w,l}=a.p;c.fillStyle='#24203959';c.fillRect(-w*.5+.53+a.z*.57,-l*.5-.29-a.z*.3,w+.26,l)
   if(a.z<1)glow('black',0,0,w*2.18,l*1.52,.72)
   if(a.p.cls==='plane')c.fillRect(-4.9+.53+a.z*.57,-.29-a.z*.3,9.8,1.5)
   if(siren(a,0))glow(sin(t*16+a.id)>0?'red':'blue',0,0,w*3.1,l*1.95,.61)
   if(a.brake>.2)glow('red',0,-l/2-.28,w*1.46,2.38,.53)
   if(debug&&a.goal){c.resetTransform();c.strokeStyle='#00ffff';c.lineWidth=1.6;c.beginPath();c.moveTo(...this.map(a.x,a.y));c.lineTo(...this.map(a.goal.x,a.goal.y));c.stroke()}
  }
  for(const q of g.players||[])if(q.walker&&!q.out){
   const o=q.walker;if(!visible(o.x,o.y,4,6))continue
   list.push([dep(o.x,o.y)+.35,o,5])
   plane(o.x,o.y);c.fillStyle='#24203966';c.beginPath();c.ellipse(.12,-.08,.62,.5,0,0,2*PI);c.fill()
  }
  for(let a of g.loose)list.push([dep(a.x,a.y),a,2])
  for(let a of g.fx)list.push([dep(a.x,a.y)+.79,a,3])
  // (the last wanted levels - chaos.js: mines on the road, tanks' shells)
  for(const mi of g.mines||[])if(visible(mi.x,mi.y,2,2))list.push([dep(mi.x,mi.y)-.2,mi,8])
  for(const s of g.shells||[])list.push([dep(s.x,s.y)+.8,s,9])
  // the police on foot (foot.js), outside
  for(const f of g.foot||[])if(!f.inside&&visible(f.x,f.y,3,4))list.push([dep(f.x,f.y)+.3,f,7])
  list.sort((a,b)=>a[0]-b[0])
  const [px,py]=this.map(p.x,p.y,p.z)
  let blastN=0
  for(let [d,o,type] of list){
   local(o.x,o.y,o.z||0)
   if(type===5){
    // a crew member on foot: their fighter, drawn from this camera's angle (city/crew.js)
    const sp=sprites(o.ch,k,o.pal),[col,row]=cell(o.a,o.phase,o.moving)
    if(o.swim){c.fillStyle='#eafcff99';c.beginPath();c.ellipse(0,0,.9+.08*sin(t*5),.42,0,0,2*PI);c.fill()
     c.save();c.beginPath();c.rect(-FRAME,-FRAME*2,FRAME*2,FRAME*2);c.clip();c.translate(0,.95+.06*sin(t*4+o.id))}
    if(o.down>0){c.translate(0,-.2);c.rotate(1.25*sin(min(1,o.down*2)*PI/2))}
    if((o.hit>0||o.inv>0&&!o.downed)&&sin(t*40)>0)c.globalAlpha=o.inv>0?.3:.55
    c.drawImage(sp.atlas,col*CELL,row*CELL,CELL,CELL,-FRAME/2,-sp.anchor-FRAME/2,FRAME,FRAME);c.globalAlpha=1
    if(o.swim)c.restore()
    // a parachute (out of an aircraft up high): its canopy over them, lines down to their shoulders
    if(o.chute&&o.z>0){
     const top=-sp.anchor-FRAME*.5-2.5,sh=-sp.anchor-FRAME*.12;c.strokeStyle='#f4f1ea';c.lineWidth=.06
     for(const x of [-1.55,-.55,.55,1.55]){c.beginPath();c.moveTo(x,top+.05);c.lineTo(x*.16,sh);c.stroke()}
     c.fillStyle='#ff5a4a';c.beginPath();c.ellipse(0,top,1.8,1.05,0,PI,0);c.closePath();c.fill()
     c.fillStyle='#fff3e4';for(const x of [-.62,.62]){c.beginPath();c.ellipse(x,top,.24,1.02,0,PI,0);c.closePath();c.fill()}
    }
    if((g.players||[]).length>1){c.font='700 .62px Mont,Arial';c.textAlign='center';c.fillStyle=o.pal?'#6fb7ff':'#ffb62d';c.fillText('P'+(o.pal+1),0,-sp.anchor-FRAME*.46)}
    if(o.healed>0)healed(o,2.6,sp.anchor*.6)
    continue
   }
   if(type===6){m.pose(0);sails(m,o,t*.9+o.style);continue}
   if(type===7){
    // an officer (navy, a tan face, a cap) or a police dog (up on two legs too: tan, its navy vest, no cap), simply
    m.pose(o.a);const B=m.box.bind(m),bob=o.moving?Math.abs(sin(o.phase))*.08:0
    if(o.down>0)B(0,0,0,.6,1.3,.4,'#1f3a7a')
    else if(o.kind==='dog'){B(0,0,0,.44,.32,.55,'#c48a48');B(0,0,.55+bob,.56,.38,.45,'#1f3a7a');B(0,0,.72+bob,.58,.4,.08,'#ffd23f');B(0,0,1.0+bob,.4,.36,.34,'#c48a48');B(0,-.24,1.06+bob,.18,.2,.14,'#2a2420')}
    else{B(0,0,0,.5,.36,.62,'#2a2f44');B(0,0,.62+bob,.62,.42,.5,'#1f3a7a');B(0,0,1.12+bob,.44,.4,.38,'#c48a48');B(0,0,1.5+bob,.48,.46,.14,'#1f3a7a');B(.15,-.22,.9+bob,.1,.04,.1,'#e8b93a')}
    continue
   }
   if(type===1){
    if(o.flip){c.translate(0,-.8);c.rotate(o.flip);c.translate(0,.8)}
    // (a boat under a bridge: the deck is over it, so it shows faintly through)
    if(o.p.cls==='boat'&&g.world.surface(o.x,o.y)==='bridge')c.globalAlpha=.32
    m.auto(o,t,this.detail);c.globalAlpha=1
    const rq=(o.p.cls==='bike'||o.p.kind==='jetski')&&(g.players||[]).find(q=>q.car===o)
    if(rq){const sp=sprites(rq.ch,k,rq.pal),[,row]=cell(o.a,0,false);c.drawImage(sp.atlas,0,row*CELL,CELL,CELL,-FRAME/2,-sp.anchor-FRAME/2-.55*m.lift,FRAME,FRAME)}
    if(o.who==='player'&&!o.parked&&(g.players||[]).length>1){const q=g.players.find(q=>q.car===o);if(q){c.font='700 .8px Mont,Arial';c.textAlign='center';c.fillStyle=q.pal?'#6fb7ff':'#ffb62d';c.fillText('P'+(q.pal+1),0,-3.4)}}
    if(siren(o,20)){
     let red=sin(t*16+o.id)>0,ny=(o.p.kind==='van'?2.88:o.p.kind==='truck'?2.41:1.98)*m.lift,sx=red?-.49:.49
     for(let [w,h] of [[2.04,1.59],[3.24,.31]])glow(red?'red':'blue',m.u*sx+m.v*.22,m.ax*sx+m.ay*.22-ny,w,h,.99)
    }
    if(o.healed>0)healed(o,o.p.w*2.6,1.6*m.lift)
   }else if(type===3&&o.tracer){
    const [ax,ay]=this.map(o.x,o.y,o.z),[bx,by]=this.map(o.x1,o.y1,o.z1??o.z)
    c.resetTransform();c.globalAlpha=max(0,1-o.age/o.dur);c.strokeStyle=o.col;c.lineWidth=max(1.5,s*.12);c.lineCap='round'
    c.beginPath();c.moveTo(ax,ay);c.lineTo(bx,by);c.stroke();c.globalAlpha=1
   }else if(type===3&&o.boom){
    // THE FLASH AND THE GROUND RING, and they are a fraction of what they were. This used to be a
    // gold radial gradient plus two soft glows out to r*3.4 - the flat view's share of the "cheap
    // orange circle" Robert has now objected to twice. air.js cut the radii from 11 and 16 to 4.2
    // and 7; `fade` dims the ring on top of that. The cubes are the explosion; this is a punch at
    // the heart of it for a sixth of a second and a scuff on the road, and nothing more.
    const k=o.age/o.dur,r=o.r*(.35+k*.9),y=-r*.45,dim=o.fade??1
    c.globalAlpha=max(0,1-k)*dim;glow('gold',0,y,r*2.1,r*1.6,.8);glow('red',0,y,r*1.5,r*1.1,.6)
    const grd=c.createRadialGradient(0,y,0,0,y,r);grd.addColorStop(0,'#fff6c8');grd.addColorStop(.35,'#ffb23d');grd.addColorStop(.72,'#ff5a2a');grd.addColorStop(1,'#ff3a2a00')
    c.fillStyle=grd;c.beginPath();c.arc(0,y,r,0,PI*2);c.fill()
    const ring=o.r*(.4+k*2.4);c.globalAlpha=max(0,.85-k)*dim;c.strokeStyle='#fff4d0';c.lineWidth=.4;c.beginPath();c.ellipse(0,0,ring,ring*this.k,0,0,PI*2);c.stroke()
    c.globalAlpha=1
   }else if(type===3&&(o.blast||o.shard)){
    // the same developer's knob the 3D view obeys: TUNE.blastCubes is both how many cubes air.js
    // throws and the ceiling on how many of them a view will draw, so 0 really is none.
    if(blastN>=Math.round(BLAST_POOL*cubeBudget(TUNE.blastCubes)))continue
    blastN++
    // AN EXPLOSION'S CUBES, in the flat view - the same thing third.js draws, for the same reasons
    // (city/blast.js). Model.drawBox shades a box's faces .66 and .84 exactly as Mesher does, so a
    // blast cube here is a real cube with three brightnesses on it, where the old code drew a
    // fireball particle as a rotated fillRect: a flat quad, one colour, no corners.
    //
    // NO globalAlpha ANYWHERE IN HERE. Every cube is opaque; they end by popping out, not fading,
    // because there is no transparency anywhere in the reference pictures.
    if(o.shard){
     // the piece, and the five places it has just been: the dotted arc off a Smashy Road blast
     const kk=max(0,1-o.age/o.dur);if(kk<=0)continue
     const fade=min(1,kk*4)
     m.pose(0)
     for(let i=0;i<=TRAIL_N;i++){
      const q=shardAt(o,o.age-i*TRAIL_GAP);if(!q)continue
      const d=o.size*(i?max(.24,1-i*.16):1)*fade
      local(q[0],q[1],q[2]);m.box(0,0,0,d,d,d,o.col)
     }
     continue
    }
    const sk=cubeK(o.age,o.dur);if(sk<=0)continue
    const grow=o.smoke?1+o.age*.3:1
    m.pose(o.yaw||0)
    m.box(0,0,0,o.shape[0]*sk*grow,o.shape[2]*sk*grow,o.shape[1]*sk*grow,o.col)
   }else if(type===8){
    m.pose(0);const k=(sin(t*6+o.id)+1)/2;glow('red',0,0,3.4+k,2.8+k,.4+k*.4)
    m.box(0,0,0,1.6,1.6,.12,'#ffd23f');m.box(0,0,.12,1.3,1.3,.2,'#2f3a26');m.box(0,0,.32,.5,.5,.1,'#a8b0ba');if(sin(t*9+o.id)>-.3)m.box(0,0,.42,.36,.36,.16,'#ff1a1a')
   }else if(type===9){
    m.pose(0);m.box(0,0,o.z,.5,.5,.5,'#2a2830')
   }else if(type===3){
    c.globalAlpha=max(0,1-o.age/o.dur)
    if(o.smoke){m.pose(0);let a=o.size*(1+o.age*2.25);m.box(0,0,0,a,a,a,o.col)}
    else{c.rotate(o.age*7);c.fillStyle=o.col;c.fillRect(0,0,o.size*1.68,o.size)}
    c.globalAlpha=1
   }else if(o.type==='coin'){
    // a stack of cash, bobbing and turning (models.js cash)
    const f=.3+sin(t*3+o.x)*.12;glow('green',0,-f*m.lift-.5,3.2,2.6,.5)
    m.pose(t*1.6+o.style);m.cash(f)
    if(sin(t*3+o.style)>.6){const y=-(f+1.05)*m.lift;c.fillStyle=white;c.fillRect(.25,y,.416,.092);c.fillRect(.414,y-.164,.084,.42)}
   }else if(o.type==='repair'){
    m.pose(0);let f=.4+sin(t*3)*.16;m.medkit(f)
   }else{
    let data=this.sprite(o),[x,y]=this.map(o.x,o.y)
    if(type===2)c.rotate(o.age*3)
    if(d>dep(p.x,p.y)&&abs(x-px)<(o.w*.61+o.l*.23+1.65)*s&&y-py<(o.h+o.l*.3+1.7)*s&&o.h>2.2&&y>py)c.globalAlpha=.24
    c.drawImage(data.el,-data.ww/2,-data.up,data.ww,data.hh)
    if(o.shop&&!o.wreck&&!openAt(o,g.hour)){
     m.pose(0);m.box(0,-o.l/2-.37,.23,o.w-.3,.12,3,'#465066')
     for(let j=1;j<9;j++)m.box(0,-o.l/2-.45,.24+j*.32,o.w-.35,.05,.04,'#788497')
    }
    c.globalAlpha=1
   }
  }
  if(g.chopper){
   let o=g.chopper
   plane(o.x+3,o.y-2);c.fillStyle='#27244043';c.beginPath();c.ellipse(0,0,2.24,3.76,0,0,PI*2);c.fill()
   const [hx,hy]=this.map(o.x,o.y,8)
   c.save()
   if(Math.hypot(hx-px,hy-py)<s*6.1)c.globalAlpha=.25
   // THE THIRD COPY OF THE SAME HELICOPTER, and the one that had quietly drifted. This was eight
   // hand-written boxes of a 2.36 x 3.75 shell - the pursuit chopper as it looked before the
   // aircraft were renovated - so the flat view and the 3D view were drawing two different
   // machines. models.js heli() is the one implementation (city/third.js:1461 reaches it the same
   // way, by calling the method directly with p:{} because that call has no class for the chain to
   // match on). Give it the same shape of item and it draws the same helicopter here.
   local(o.x,o.y,7+.31*sin(t*3));m.pose(Math.atan2(p.x-o.x,p.y-o.y))
   m.heli({a:0,pitch:0,lean:0,hp:100,who:'police',paint:'#26354d',p:{},rotor:t*19,z:1,v:1,id:1},t)
   c.restore()
  }
  const T=view.nav?.target
  if(T&&visible(T.x,T.y,4,30)){
   const [X,Y]=this.map(T.x,T.y,0);c.resetTransform()
   const grd=c.createLinearGradient(0,Y-s*14,0,Y);grd.addColorStop(0,'rgba(47,134,255,0)');grd.addColorStop(1,'rgba(47,134,255,.55)')
   c.fillStyle=grd;c.fillRect(X-s*.45,Y-s*14,s*.9,s*14)
   c.fillStyle=T.col||'#ff4d4d';c.beginPath();c.arc(X,Y-s*2.1,s*.95,PI*.85,PI*.15);c.lineTo(X,Y);c.closePath();c.fill()
   c.lineWidth=max(1.5,s*.16);c.strokeStyle='#fff';c.stroke()
  }
  c.resetTransform()
  if(g.life?.job?.kind==='chop'){
   const j=g.life.job
   if(j.car){plane(j.bay.x,j.bay.y);c.strokeStyle='#5cf4cc';c.lineWidth=.26;c.strokeRect(-3,-4,6,8)}
   else for(const a of g.cars){
    const item=match(j,a)
    if(!item)continue
    local(a.x,a.y,a.z+3)
    c.fillStyle=item.color;c.beginPath();c.moveTo(0,0);c.lineTo(-.68,-.9);c.lineTo(.68,-.9);c.fill()
   }
  }
  if(view.q?.car){const [x,y]=this.map(p.x,p.y,(p.z||0)+2.7);locator(c,g,view.q,x,y,w,h)}
  // snow falling in the snow (world.js snow chunks): flakes drifting down the view, nearer ones bigger and faster
  // a sandstorm (game.js): the air orange with it, sand streaking past
  if(g.stormK>0&&!prefs.reduce){
   const k=g.stormK,u=max(w,h)/1000,dir=sin(g.windA||0)>=0?1:-1
   c.fillStyle='rgba(214,158,88,'+(.42*k).toFixed(3)+')';c.fillRect(vx,vy,w,h)
   c.strokeStyle='rgba(246,214,160,'+(.6*k).toFixed(3)+')';c.lineWidth=1.4*u;c.beginPath()
   for(let n=0;n<160;n++){const sp=.6+(n%5)/5,x=vx+(((n*157.3+dir*t*420*sp)%w)+w)%w,y=vy+(((n*83.1+t*30*sp+sin(t+n)*20*u)%h)+h)%h,l=(18+n%4*10)*u;c.moveTo(x,y);c.lineTo(x-dir*l,y+l*.12)}
   c.stroke()
  }
  // SNOW FALLS WHEN THE WEATHER SAYS SO, not merely because the ground is white.
  //
  // Robert: "i set weather to always clear and yet it still shows its snowing". He was in Snow
  // village with Weather on Always clear, and it was snowing on him - because this asked the CHUNK
  // whether it was a snow chunk and never asked the setting at all. A snow region still has snow on
  // the ground under Always clear, which is right: that is the landscape. What stops is the stuff
  // falling out of the sky, which is weather, and which is what the setting is about.
  if(g.world.at?.(p.x,p.y)?.snow&&!prefs.reduce&&falling(g)){
   const u=max(w,h)/1000;c.fillStyle='#ffffffd0'
   for(let k=0;k<150;k++){const sp=.5+(k%7)/7,x=vx+(((k*137.5+t*16*sp+sin(t*.7+k)*14*u)%w)+w)%w,y=vy+(((k*71.3+t*60*sp)%h)+h)%h,r=(1+k%3)*u*1.3;c.fillRect(x,y,r,r)}
  }
  if(p.hit>0&&!prefs.reduce){
   let grad=c.createRadialGradient(vx+w/2,vy+h/2,h*.2,vx+w/2,vy+h/2,max(w,h)*.59)
   grad.addColorStop(0,'#ff3f2400');grad.addColorStop(1,'rgba(255,61,34,'+(p.hit*.86)+')');c.fillStyle=grad;c.fillRect(vx,vy,w,h)
  }
  c.restore()
 }
 radar(el,g,t,focus,nav){
  const c=el.getContext('2d'),sz=el.width,s=sz/138,p=focus||g.p
  c.resetTransform();c.fillStyle='#364350';c.fillRect(0,0,sz,sz)
  const ca=Math.cos(p.a),sa=Math.sin(p.a)
  c.setTransform(ca*s,-sa*s,-sa*s,-ca*s,sz/2,sz/2);c.translate(-p.x,-p.y)
  let bw=false
  for(let b of g.world.chunks.values()){
   if(Math.abs(b.x+24-p.x)>128||Math.abs(b.y+24-p.y)>128)continue
   // (the coast south of the start - breakwater.js: no grid of streets, only its edge ones; its water and its
   //  roads drawn over it all, below)
   if(b.pass!=null){passMap(c,b,true);continue}
   if(b.bw){bw=true;const e=AREA;c.fillStyle=b.radar;c.fillRect(b.x+(b.i===e.i0?5:-.5),b.y-.5,49-(b.i===e.i0?5.5:0)-(b.i===e.i1?5.5:0),49-(b.j===e.j1?5.5:0));continue}
   c.fillStyle=b.radar||(b.rural?'#43685b':'#5b6270');if(b.outline)fillParcel(c,b);else c.fillRect(b.x+5,b.y+5,38,38)
   if(b.pond){c.fillStyle=b.volc?'#e86a2a':'#3996bd';c.beginPath();c.arc(b.x+24,b.y+24,11,0,PI*2);c.fill()}
   for(const o of b.items)if(o.type==='pyramid'||o.type==='minipyramid'){c.fillStyle='#d8b26a';c.fillRect(o.x-o.w/2,o.y-o.l/2,o.w,o.l)}
   if(b.coast){c.fillStyle='#3996bd';c.fillRect(b.x+17,b.y+5,14,38)}
   if(b.lake){const L=b.lake;c.fillStyle='#3996bd';c.fillRect(b.x+(L.ci===0?13:0),b.y+(L.cj===0?13:0),48-(L.ci===0?13:0)-(L.ci===2?13:0),48-(L.cj===0?13:0)-(L.cj===2?13:0))}
   for(let o of b.items)if(!o.gone&&o.type==='repair'){c.fillStyle='#4bf89f';c.fillRect(o.x-2.9,o.y-2.9,5.8,5.8)}
  }
  // THE GROUND HAS HEIGHT IN IT, so the minimap says so (city/relief.js). Hillshade and the height
  // ramp go on over the district colours and under the roads, so a street still reads as a street
  // while the land it crosses reads as a hill. Baked tiles, a handful of drawImages a frame; at most
  // a few tiles are BUILT per draw, so arriving somewhere new costs a fraction of a millisecond a
  // frame for a quarter of a second rather than one visible hitch.
  paintRelief(c,g.seed,p.x-100,p.y-100,p.x+100,p.y+100,{px:s,level:0,budget:2,tint:.34})
  if(bw){
   c.drawImage(bwWater(g.seed),X0,Y0,X1-X0,Y1-Y0);c.lineJoin='round'
   for(const L of bwLines(g.seed)){c.strokeStyle=L.deck?'#7a5a3a':'#364350';c.lineWidth=L.w;c.beginPath();L.pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke()}
  }
  for(const b of g.world.chunks.values())for(const line of b.over?.lines||[]){
   if(!line.scenic&&!line.avenue&&!line.gravel||line.bw)continue
   c.strokeStyle=line.gravel?'#ffce83':'#364350';c.lineWidth=line.gravel?4.8:8;c.beginPath()
   if(line.mapPoints)line.mapPoints.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
   else line.pts.forEach(([x,y],i)=>i?c.lineTo(b.x+x,b.y+y):c.moveTo(b.x+x,b.y+y))
   c.stroke()
  }
  c.beginPath()
  for(const b of g.world.chunks.values())for(const road of [b.hw,b.hw2]){
   if(!road)continue
   if(road.points)road.points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
   else if(road.ax==='y'){c.moveTo(road.x,road.a);c.lineTo(road.x,road.b)}
   else{c.moveTo(road.a,road.y);c.lineTo(road.b,road.y)}
  }
  c.strokeStyle='#f69339';c.lineWidth=10;c.stroke()
  c.strokeStyle='#433c44';c.lineWidth=6;c.stroke()
  if(g.midnight&&!g.race.done){
   const [x,y]=g.race.gates[g.race.index]
   const k=Math.min(1,57/Math.hypot(x-p.x,y-p.y))
   c.beginPath();c.arc(p.x+(x-p.x)*k,p.y+(y-p.y)*k,4,0,2*PI)
   c.strokeStyle='#153146';c.lineWidth=2;c.stroke();c.fillStyle='#42fcff';c.fill()
  }
  drawHunt(c,g,p)
  if(nav)drawRoute(c,nav,s)
  // (mines on the road - chaos.js: blinking red on the minimap too)
  for(const m of g.mines||[]){c.beginPath();c.arc(m.x,m.y,3.2,0,PI*2);c.fillStyle=sin(t*10+m.id)>0?'#ff2a2a':'#ffd23f';c.fill()}
  for(let a of g.cars){
   if(a===g.legend?.car){
    c.beginPath();c.arc(a.x,a.y,4.1,0,2*PI)
    c.fillStyle='#'+g.legend.l.color.toString(16).padStart(6,'0');c.fill()
    c.lineWidth=1.2;c.strokeStyle='#0c1627';c.stroke()
   }
   const target=match(g.life?.job,a)
   if(target){
    c.beginPath();c.arc(a.x,a.y,3.3,0,2*PI);c.fillStyle=target.color;c.fill()
    c.lineWidth=1;c.strokeStyle='#102032';c.stroke()
   }
   const cl=a.p.cls;if(cl==='car'||cl==='bike'||g.players?.some(q=>q.car===a))continue
   c.fillStyle=cl==='boat'?'#7fe6ff':cl==='heli'?'#c79bff':'#ffffff';c.fillRect(a.x-3.2,a.y-3.2,6.4,6.4)
  }
  const rival=g.race?.cars?.[0]
  if(rival){c.beginPath();c.arc(rival.x,rival.y,3.8,0,PI*2);c.fillStyle='#28ffff';c.fill()}
  // A POLICE CAR NEVER LEAVES THE RADAR. Robert: "the police dots on the minimap shouldnt dissapear
  // they should kinda like rub up against the edge of the circle when they are far away".
  //
  // Drawn in world units, a cruiser further than the radar's own reach simply falls off the circle
  // and is gone - at the exact moment you most want to know which way it is coming from. The ones
  // inside are drawn where they are; the ones outside ride the rim on the bearing they are on, so
  // the dot slides round the edge as you turn and closes in as they do. That is the distance shown
  // by POSITION, which is why the metres readout above the map could go with it.
  const cops=[],rimCop=sz*.44
  for(let a of g.traffic.cops){
   const far=rimMark(a.x-p.x,a.y-p.y,s,ca,sa,rimCop)
   if(far){cops.push({a,far});continue}
   c.beginPath();c.arc(a.x,a.y,3.63,0,PI*2);c.fillStyle=white;c.fill()
   c.beginPath();c.arc(a.x,a.y,2.6,0,PI*2);c.fillStyle=sin(t*8+a.id)>0?'#ff3642':'#378aff';c.fill()
  }
  for(const q of g.players||[]){const b=q.car||q.walker;if(!b||q.out||b===p)continue;c.beginPath();c.arc(b.x,b.y,q.down?5.4:4.2,0,PI*2);c.fillStyle=q.down&&Math.sin(t*8)>0?'#ff5442':q.pal?'#6fb7ff':'#ffb62d';c.fill()}
  // A TEAMMATE OFF THE EDGE still has to show. The dot above is drawn in world units, so a friend
  // further than the radar's own reach (about 69 m) simply falls outside the circle and disappears -
  // which is the exact moment you need to know which way they are, above all when they are down and
  // counting. So: anyone past the rim is pinned TO the rim, pointing their way, with how far.
  //
  // Worked out by hand rather than by the canvas transform, because the point has to be clamped in
  // screen pixels and the transform above is in world units.
  c.resetTransform()
  // ...and the ones out of reach, pinned to the rim. Flattened against it rather than drawn as a full
  // dot, so a cruiser pressing on the edge reads as "out there, this way" and is never mistaken for
  // one you have actually caught up with.
  for(const {a,far} of cops){
   c.save();c.translate(sz/2+far.kx,sz/2+far.ky);c.rotate(far.ang)
   c.beginPath();c.ellipse(0,0,sz*.020,sz*.034,0,0,PI*2)
   c.fillStyle=white;c.fill()
   c.beginPath();c.ellipse(0,0,sz*.012,sz*.025,0,0,PI*2)
   c.fillStyle=sin(t*8+a.id)>0?'#ff3642':'#378aff';c.fill()
   c.restore()
  }
  const rim=sz*.40
  for(const q of g.players||[]){
   const b=q.car||q.walker;if(!b||q.out||b===p)continue
   const mk=rimMark(b.x-p.x,b.y-p.y,s,ca,sa,rim)
   if(!mk)continue
   const {kx,ky,ang,dx,dy}=mk
   const col=q.down&&Math.sin(t*8)>0?'#ff5442':q.pal?'#6fb7ff':'#ffb62d'
   // a wedge aimed outward, so it reads as a direction and not as another dot on the map
   c.save();c.translate(sz/2+kx,sz/2+ky);c.rotate(ang)
   c.beginPath();c.moveTo(sz*.052,0);c.lineTo(-sz*.030,sz*.030);c.lineTo(-sz*.030,-sz*.030);c.closePath()
   c.fillStyle=col;c.fill();c.lineWidth=sz*.011;c.strokeStyle='#17253b';c.stroke()
   c.restore()
   // how far, just inside the wedge
   const m=Math.round(mk.away)
   c.font='600 '+(sz*.082).toFixed(0)+'px system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle'
   const tx=sz/2+kx*.80,ty=sz/2+ky*.80
   c.lineWidth=sz*.030;c.strokeStyle='#17253b';c.strokeText(m+'m',tx,ty)
   c.fillStyle='#fffdf6';c.fillText(m+'m',tx,ty)
  }
  c.setTransform(s,0,0,-s,sz/2,sz/2)
  c.beginPath();c.moveTo(0,8.8);c.lineTo(-5.95,-6.7);c.lineTo(0,-3.6);c.lineTo(5.95,-6.7);c.closePath()
  c.strokeStyle='#302e41';c.lineWidth=2.94;c.stroke();c.fillStyle='#ffdc44';c.fill()
  // (the elevation badge that used to sit here is gone - Robert: "i want it gone regardless". The
  //  minimap is looked at for a fraction of a second and he would rather have the fraction back.
  //  city/relief.js still exports reliefChip if it is ever wanted again.)
  c.resetTransform()
 }
}
