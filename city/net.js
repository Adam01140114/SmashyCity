import {runoff} from './runoff.js'
// Online play: two computers (or phones), one game. WebRTC through PeerJS (window.Peer, index.html): its free public
// broker only introduces the two browsers; after that they talk directly. Works from GitHub Pages - no server here.
//  - the host runs the whole game (city/game.js) and sends what the other screen needs to draw it ~20 times a second
//    (cars, the crew, the score, what broke), plus the moments to hear and read (awards, crashes, shots);
//  - the guest builds the same world from the same seed, draws the host's state smoothed, and sends its controls.
// Rooms: a 4-letter code (and a ?room=CODE link). The guest is player 2.
import {car,smooth} from './physics.js'
import {walker} from './walker.js'
import {build as buildInside} from './inside.js'
const ID=code=>'smashycity-'+code.toLowerCase(),LETTERS='ABCDEFGHJKLMNPQRSTUVWXYZ'
const pack=d=>{if(!d)return d;const o={};for(const k of ['text','value','label','why','force','was','up','v','dx','gap','close'])if(d[k]!==undefined)o[k]=d[k];if(d.q)o.q={idx:d.q.idx};return o}
export class Net{
 constructor(on){Object.assign(this,{on,role:'',code:'',peer:null,conn:null,peerHere:false,status:'',cmd:{},events:[],sendT:0,inT:0,snap:null,cars:new Map,ver:0})}
 get ok(){return typeof window.Peer==='function'}
 say(s){this.status=s;this.on('status',s)}
 link(){return location.origin+location.pathname+'?room='+this.code}
 host(){
  if(!this.ok)return this.say('Online play needs the internet (PeerJS could not load).')
  this.leave();this.role='host';this.code=Array.from({length:4},()=>LETTERS[Math.floor(Math.random()*LETTERS.length)]).join('')
  this.say('Making room '+this.code+'…')
  const peer=this.peer=new Peer(ID(this.code))
  peer.on('open',()=>this.say('Room '+this.code+': send your friend the code or the link'))
  peer.on('connection',c=>{if(this.conn)this.conn.close();this.wire(c)})
  peer.on('error',e=>{if(e.type==='unavailable-id'){this.host();return}this.say('Online problem: '+(e.type||e.message))})
 }
 join(code){
  code=String(code||'').trim().toUpperCase();if(!/^[A-Z]{4}$/.test(code))return this.say('A room code is 4 letters.')
  if(!this.ok)return this.say('Online play needs the internet (PeerJS could not load).')
  this.leave();this.role='guest';this.code=code;this.say('Joining room '+code+'…')
  const peer=this.peer=new Peer()
  peer.on('open',()=>this.wire(peer.connect(ID(code),{reliable:true,serialization:'json'})))
  peer.on('error',e=>this.say(e.type==='peer-unavailable'?'No room '+code+' (is the host still on the crew screen?)':'Online problem: '+(e.type||e.message)))
 }
 wire(c){
  this.conn=c
  c.on('open',()=>{this.peerHere=true;this.say(this.role==='host'?'Your friend is here. Pick your fighters, then Start.':'Connected to room '+this.code+'. Pick your fighter; the host starts.');this.on('peer',true);this.pick()})
  c.on('data',m=>this.got(m))
  c.on('close',()=>{this.peerHere=false;this.conn=null;this.say(this.role==='host'?'Your friend left. Room '+this.code+' is still open.':'The host left.');this.on('peer',false)})
  c.on('error',()=>{})
 }
 leave(){try{this.conn?.close()}catch{}try{this.peer?.destroy()}catch{}Object.assign(this,{role:'',conn:null,peer:null,peerHere:false,code:'',snap:null});this.cars.clear();this.say('')}
 post(m){if(this.conn?.open)try{this.conn.send(m)}catch{}}
 // ---- the crew screen
 pick(){const P=window.SC?.prefs;if(!P||!this.role)return;const i=this.role==='guest'?1:0;this.post({t:'pick',i,ch:P.chars[i],model:P.models[i]})}
 restart(){
  if(this.role!=='host')return
  const P=window.SC.prefs,g=window.SC.g
  this.post({t:'start',cfg:{seed:g.seed,mode:g.mode,model:g.model,density:g.density,chars:[P.chars[0],P.chars[1]],models:[P.models[0],P.models[1]]}})
 }
 // ---- the game
 input(){return this.cmd}
 event(kind,d){if(this.role==='host'&&this.peerHere&&kind!=='shift')this.events.push([kind,kind==='enter'?{...pack(d),model:d.q?.car?.model}:pack(d)])}
 tick(dt,input){
  if(this.role==='guest'&&this.peerHere&&input&&(this.inT-=dt)<=0){this.inT=1/30;this.post({t:'in',c:input[1]})}
 }
 send(g){
  if(this.role!=='host'||!this.peerHere)return
  if((this.sendT-=1/60)>0)return
  this.sendT=.05
  const R=v=>Math.round(v*100)/100,w=g.world
  const changes=(w.dirty||[]).splice(0).map(id=>[id,w.changes.get(id)])
  this.post({t:'s',s:{
   tracks:g.tracks.filter(o=>o.t>g.t-.13).map(o=>[o.t,o.from.map(w=>w.map(R)),o.to.map(w=>w.map(R))]),
   lights:g.cars.filter(a=>a.who==='traffic'&&(a.stopUntil>g.t||a.hazardUntil>g.t||a.blinkUntil>g.t)).map(a=>[a.id,a.stopUntil>g.t||a.hazardUntil>g.t?2:a.indicator]),
   weather:g.weather,sky:g.skyRun,t:R(g.t),sc:Math.floor(g.score),co:g.coins,lv:g.level,ht:R(g.heat),end:g.end,sh:R(g.shake),rg:g.region,cap:R(g.capture),sm:g.smashed,ju:g.jumps,s:Math.round(g.s),
   cars:g.cars.map(a=>[a.id,a.model,a.who,a.paint,R(a.x),R(a.y),R(a.a),R(a.z),R(a.vx),R(a.vy),Math.round(a.hp),R(a.flip),R(a.brake),a.parked?1:0,R(a.forward),R(a.vz),R(a.glass||0),a.cop?1:0,...(a.who==='player'?[R(a.roll||0),R(a.spring||0),R(a.steer||0),a.dent||null,R(a.travel||0)]:[]),...(a.who==='player'?[a.lostWheel,a.lostDoor,a.lostBumper,R((a.tireAngle||0)*100),R((a.gripEdge||0)*100),a.surface,R(a.air||0),R(a.gas||0),R(a.pitch||0),R(a.lean||0),a.flat,a.rackDamage,a.crush]:[])]),
   pl:g.players.map(q=>[q.ch,q.car?q.car.id:0,q.walker?[R(q.walker.x),R(q.walker.y),R(q.walker.z),R(q.walker.a),R(q.walker.phase),q.walker.moving?1:0,Math.round(q.walker.hp),q.walker.maxHp,R(q.walker.down),R(q.walker.hit),R(q.walker.wet),R(q.walker.inv),q.walker.downed?1:0,q.walker.swim?1:0,R(q.walker.stam??30),q.walker.sprint?1:0,q.walker.tired?1:0,q.walker.chute?1:0,q.walker.inside?.o.id||0]:0,q.out,R(q.capture),q.pal,q.down?[R(q.down.left),R(q.down.rev),q.down.why,q.down.helper]:0]),
   ch:g.chopper?[R(g.chopper.x),R(g.chopper.y)]:0,sk:R(g.stormK||0),wa:R(g.windA||0),
   // (the police on foot - foot.js)
   ft:(g.foot||[]).map(f=>[f.id,f.kind==='dog'?1:0,R(f.x),R(f.y),R(f.z),R(f.a),R(f.phase),f.moving?1:0,R(f.down)]),
   fx:g.fx.filter(f=>f.tracer&&f.age<.06).map(f=>[R(f.x),R(f.y),R(f.x1),R(f.y1)]),
   wc:changes
  },e:this.events.splice(0)})
 }
 got(m){
  if(!m||typeof m!=='object')return
  const P=window.SC?.prefs
  if(m.t==='pick'&&P){P.chars[m.i]=m.ch;if(m.model)P.models[m.i]=m.model;this.on('pick')}
  else if(m.t==='in'&&this.role==='host')this.cmd=m.c||{}
  else if(m.t==='start'&&this.role==='guest'){
   const g=window.SC.g,c=m.cfg;P.chars=c.chars;if(c.models)P.models=c.models
   const ms=c.models||[c.model,c.model]
   g.reset({seed:c.seed,mode:c.mode,model:c.model,density:c.density,crew:[{ch:c.chars[0],model:ms[0]},{ch:c.chars[1],model:ms[1]}]})
   g.cars.length=0;this.cars.clear();this.snap=null;this.on('start')
  }
  else if(m.t==='s'&&this.role==='guest'){this.snap=m.s;this.ver++;if(m.e?.length)this.on('events',m.e)}
 }
 // the guest: the host's latest state into this page's game, smoothed so it doesn't jump 20 times a second
 mirror(g,dt){
  const s=this.snap;if(!s)return
  if(s.weather)g.weather=s.weather
  if(s.sky)Object.assign(g.skyRun,s.sky)
  Object.assign(g,{t:s.t,score:s.sc,coins:s.co,level:s.lv,heat:s.ht,end:s.end,shake:s.sh,region:s.rg,capture:s.cap,smashed:s.sm,jumps:s.ju,s:s.s})
  runoff(g)
  if(this.applied!==this.ver){
   this.applied=this.ver
   const last=g.tracks.at(-1)?.t??-1
   for(const [t,from,to] of s.tracks||[])if(t>last)g.tracks.push({t,from,to})
   while(g.tracks.length&&(g.tracks.length>650||g.t-g.tracks[0].t>16))g.tracks.shift()
   for(const [id,patch] of s.wc||[]){const o=this.find(g,id);if(o){const was=o.gone;g.world.update(o,patch,true);if(patch?.gone&&!was)g.world.place(o,true)}else if(patch?.siteDamage)g.world.scars.set(id,patch);else g.world.changes.set(id,patch)}
   const seen=new Set
   for(const r of s.cars){
    const [id,model,who,paint,x,y,a,z,vx,vy,hp,flip,brake,parked,fwd,vz,glass,cop,roll,spring,steer,dent,travel,lostWheel,lostDoor,lostBumper,angle,edge,surface,air,gas,pitch,lean,flat,rackDamage,crush]=r;seen.add(id)
    let o=this.cars.get(id);if(!o){o=car(id,who,model,x,y,a,0,paint);this.cars.set(id,o)}
    Object.assign(o,{who,paint,hp,flip,brake,parked:!!parked,forward:fwd,vz,tx:x,ty:y,ta:a,tz:z,vx,vy,v:Math.hypot(vx,vy),glass,cop:!!cop,roll,spring,steer,dent,travel,lostWheel,lostDoor,lostBumper,tireAngle:(angle||0)/100,gripEdge:(edge||0)/100,surface,air:air||0,gas:gas||0,pitch:pitch||0,lean:lean||0,flat,rackDamage,crush})
   }
   for(const [id,side] of s.lights||[]){
    const a=this.cars.get(id)
    if(a){a.indicator=side;a.blinkUntil=g.t+.12}
   }
   for(const id of [...this.cars.keys()])if(!seen.has(id))this.cars.delete(id)
   g.cars=[...this.cars.values()]
   g.players.forEach((q,i)=>{
    const r=s.pl[i];if(!r)return
    const [ch,carId,w,out,cap,pal,dn]=r;Object.assign(q,{ch,out,capture:cap,pal,down:dn?{left:dn[0],rev:dn[1],why:dn[2],helper:dn[3]}:null})
    if(carId&&q.car?.id!==carId)q.boarded=g.t
    q.car=carId?this.cars.get(carId)||null:null
    if(w){q.walker??=walker(2000+i,w[0],w[1],w[3],ch,pal);Object.assign(q.walker,{tx:w[0],ty:w[1],z:w[2],ta:w[3],phase:w[4],moving:!!w[5],hp:w[6],maxHp:w[7],down:w[8],hit:w[9],wet:w[10],inv:w[11]||0,downed:!!w[12],swim:!!w[13],stam:w[14]??30,sprint:!!w[15],tired:!!w[16],chute:!!w[17],ch,pal})
     // (inside a building: its inside built here too - inside.js)
     const id=w[18]
     if(id&&q.walker.inside?.o.id!==id){const b=g.world.chunks.get(id.split('/')[0]),bo=b?.items.find(it=>it.id===id);q.walker.inside=bo?buildInside(g.world,bo):null}
     else if(!id)q.walker.inside=null}
    else q.walker=null
   })
   g.chopper=s.ch?{x:s.ch[0],y:s.ch[1],tx:s.ch[0],ty:s.ch[1]}:null
   g.stormK=s.sk||0;g.windA=s.wa||0     // (a sandstorm where the host is: game.js)
   g.foot=(s.ft||[]).map(([id,dog,x,y,z,a,phase,moving,down])=>({id,kind:dog?'dog':'cop',x,y,z,a,phase,moving:!!moving,down}))
   for(const f of s.fx||[])g.fx.push({x:f[0],y:f[1],z:1.05,x1:f[2],y1:f[3],tracer:true,age:0,dur:.09,col:'#fff2a8'})
  }
  // ease every body toward where the host has it
  const k=Math.min(1,dt*14),ang=(a,b)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k
  const bodies=[...g.cars,...g.players.map(q=>q.walker).filter(Boolean)]
  for(const o of bodies){
   if(o.tx===undefined)continue
   if(o.x===undefined||Math.hypot(o.tx-o.x,o.ty-o.y)>12){o.x=o.tx;o.y=o.ty;o.a=o.ta}
   o.x+=(o.tx-o.x)*k;o.y+=(o.ty-o.y)*k;o.a=ang(o.a,o.ta);if(o.tz!==undefined)o.z=o.tz;o.age=(o.age||0)+dt
   if(o.walker){o.vx=0;o.vy=0;o.v=o.moving?6:0}
  }
  for(let i=g.fx.length-1;i>=0;i--){const f=g.fx[i];f.age+=dt;if(f.age>(f.dur||1.7))g.fx.splice(i,1)}
  g.world.stream(g.players.filter(q=>!q.out).map(q=>q.car||q.walker).filter(Boolean).concat(g.p?[g.p]:[]),Math.min(7,Math.max(3,Math.ceil((g.viewReach||0)/48)+1)))
 }
 find(g,id){const own=String(id).split('/')[0],b=g.world.chunks.get(own);return b?.items.find(o=>o.id===id)}
}
