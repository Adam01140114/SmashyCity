// Solo manhunts. Only a confirmed sighting can move the center of a search.
import {switchOf} from './tune.js'
export function shelter(world,p){
 if(p.inside)return 'Indoors'
 if(p.z>12)return ''
 for(const o of world.near(p.x,p.y,1)){
  if(Math.abs(p.x-o.x)>o.w/2||Math.abs(p.y-o.y)>o.l/2)continue
  if(o.type==='troof'&&p.z<o.z0)return 'Tunnel'
  if(o.type==='garage'&&(p.G??o.g)+p.z<o.g+9.6)return 'Garage'
 }
 return ''
}
export function sees(g,a,p,cover){
 if((p.inside||null)!==(a.inside||null)||Math.abs((a.z||0)-(p.z||0))>3)return false
 const d=Math.hypot(a.x-p.x,a.y-p.y)
 if(d>(cover?17:74))return false
 return d<3||g.world.clear(a,p,.24)
}
export function newHunt(){
 return {phase:'patrol',check:0,clearAt:0,cover:'',wins:0,missAt:0}
}
function sighting(g,s,p){
 s.phase='chase';s.x=p.x;s.y=p.y;s.at=g.t
 s.radius=34+g.level*4;s.left=6+g.level*.85
 s.vehicle=g.players[0].car?.id??s.vehicle
 s.swap=false;s.hidden='';s.outside=false
}
export function updateHunt(g,cops,h,levels){
 const s=g.hunt,p=g.p
 if(!s||g.players.length!==1||!g.level||g.freeze||g.end||g.cinema)return
 if(s.phase==='free'){
  if(g.t<s.clearAt)return
  s.phase='patrol';s.vehicle=null;s.cover=''
 }
 if(g.t>=s.check){
  s.check=g.t+.18
  s.cover=shelter(g.world,p)
  const seen=cops.some(a=>sees(g,a,p,s.cover))||
   (g.foot||[]).some(f=>f.down<=0&&sees(g,f,p,s.cover))||
   g.cars.some(a=>(a.who==='air'||a.who==='sea')&&a.hp>0&&!s.cover&&Math.hypot(a.x-p.x,a.y-p.y)<64)
  if(seen){
   if(s.phase==='search'&&s.announced){
    g.emit('dispatch',{text:'Spotted again'});s.radioAfter=g.t+4
   }
   sighting(g,s,p)
  }else if(s.phase==='chase'&&g.t-s.at>1.45){
   s.phase='search';s.since=g.t;s.announced=false
  }
 }
 if(s.phase!=='search')return
 // A momentary obstruction still counts toward escape, but keep the
 // radio quiet until the search lasts long enough to act on.
 if(!s.announced&&g.t-s.since>=1&&g.t>=(s.radioAfter||0)){
  s.announced=true;g.emit('dispatch',{text:'Lose them · Leave the circle or hide'})
 }
 s.outside=Math.hypot(p.x-s.x,p.y-s.y)>s.radius
 const car=g.players[0].car
 if(car&&s.vehicle!=null&&car.id!==s.vehicle)s.swap=true
 if(s.cover&&p.v<5)s.hidden=s.cover
 s.rate=(s.cover&&p.v<5?1.85:s.outside?1.4:1)+(s.swap?.65:0)
 // CAN A MANHUNT BE WON AT ALL? Robert: "i dont know if i really want the ability to lose the cops,
 // lets make it a checkmark in the develope options" (city/tune.js SWITCH.escape).
 //
 // With it off the search still RUNS - they lose sight of you, the circle goes up, hiding and
 // swapping cars still matter to whether they find you again - because that is the chase, and
 // taking it out would leave the police simply knowing where you are at all times, which is a worse
 // game than either option. What it stops is the search ever COMPLETING: the clock does not run
 // down, so the wanted level never comes off by getting away with it. You get out by being busted,
 // by dying, or by ending the run. city/escape.js huntLabel says so on the HUD rather than
 // counting down to something that cannot happen, which would be a lying meter.
 if(!switchOf('escape'))return
 s.left-=h*s.rate
 if(s.left>0)return
 s.wins++;s.phase='free';s.clearAt=g.t+10
 const level=g.level,cash=10+level*5+(s.hidden?10:0)+(s.swap?15:0)+(s.outside?5:0)
 g.coins+=cash;g.award(250*level,'Escape · +$'+cash)
 const style=[s.hidden,s.swap?'Car swap':'',s.outside?'Outran patrol':''].filter(Boolean).join(' + ')
 g.emit('dispatch',{text:(style||'Lost them')+' · 10s clear'})
 g.level=Math.max(1,level-1);g.heat=level===1?g.heat:levels[g.level];g.chopper=null
 g.spawn=1;g.event=Math.max(5,g.event);g.pressure=0
 for(const q of g.players)q.capture=0
 g.capture=0
}
export function huntLabel(s,t){
 if(s?.phase==='free')return 'Clear · '+Math.max(0,Math.ceil(s.clearAt-t))+'s'
 if(s?.phase!=='search')return ''
 const where=s.swap?'Car swap':s.cover||(s.outside?'Losing them':'Searching')
 // No countdown when the search cannot be won - a meter that never reaches zero is a lie, and the
 // player has a right to know the rules they are playing under.
 if(!switchOf('escape'))return where+' · they will not give up'
 return where+' · '+Math.max(1,Math.ceil(s.left/s.rate))+'s'
}
// Search different streets around the last report. Do not consult the current car.
export function sweep(s,a,t){
 const free=s.phase==='free',angle=a.id*2.4+Math.floor((t-s.at)/3)*1.45
 const r=free?140:s.radius*(a.role==='Lead'?.33:.92)
 const x=s.x+r*Math.sin(angle),y=s.y+r*Math.cos(angle)
 return {x:Math.round(x/48)*48,y:Math.round(y/48)*48,speed:free?15:19}
}
export function intercept(g,a,p){
 if(p.v<12||p.deck||p.walker||a.deck||g.level<2)return
 const barrier=g.barrier?.parts.find(o=>!o.gone)
 if(barrier&&a.role==='Wing'&&Math.hypot(barrier.x-p.x,barrier.y-p.y)>22)
  return {x:barrier.x-p.vx*.33,y:barrier.y-p.vy*.33}
 if(a.role!=='Flank'&&a.role!=='Shadow')return
 const lead=a.role==='Flank'?2.3:1.4
 const x=Math.round((p.x+p.vx*lead)/48)*48,y=Math.round((p.y+p.vy*lead)/48)*48
 if((x-p.x)*p.vx+(y-p.y)*p.vy>0&&g.world.surface(x,y)==='road')return {x,y}
}

export function drawHunt(c,g,p){
 const s=g.hunt
 if(!s||!g.level||g.players.length!==1)return
 c.save()
 if(s.phase==='search'){
  c.beginPath();c.arc(s.x,s.y,s.radius,0,Math.PI*2)
  c.fillStyle='#ff923732';c.fill()
  c.strokeStyle='#ffba54';c.lineWidth=1.35;c.setLineDash([4,2]);c.stroke();c.setLineDash([])
  c.fillStyle='#ffbd55';c.fillRect(s.x-2,s.y-2,4,4)
 }
 if(s.phase==='search'||s.phase==='chase'){
  for(const b of g.world.chunks.values()){
   if(Math.abs(b.x+24-p.x)>100||Math.abs(b.y+24-p.y)>100)continue
   for(const o of b.items){
    if(o.type!=='tportal'&&o.type!=='garage')continue
    const x=o.x+(o.type==='garage'?12:0),y=o.y-(o.type==='garage'?15:0)
    c.strokeStyle='#102439';c.lineWidth=4;c.beginPath()
    c.moveTo(x-3,y-2);c.lineTo(x-3,y+2);c.lineTo(x+3,y+2);c.lineTo(x+3,y-2);c.stroke()
    c.strokeStyle='#50ffdc';c.lineWidth=2;c.stroke()
   }
  }
 }
 if(g.barrier){
  c.fillStyle='#ff5353'
  for(const o of g.barrier.parts)if(!o.gone)c.fillRect(o.x-o.w/2-1,o.y-o.l/2-1,o.w+2,o.l+2)
 }
 c.restore()
}

export function pursuitMusic(s,beat,level,note){
 const key=[73.42,73.42,87.31,65.41][Math.floor(beat/8)%4]
 if(s.phase==='search'){
  if(beat%4===0){note(key,.43,.1);note(key*2,.28,.04,.18,'triangle')}
  if(s.left<3&&beat%2===1)note(key*4,.09,.04)
 }else if(s.phase==='chase'){
  note(key*(beat%4===3?1.5:1),.18,.15,0,'triangle')
  if(beat%2===0)note(125,.19,.21,0,'sine',34)
  if(beat%4===2)note(235,.075,.034,0,'sawtooth',80)
  if(level>=2)note(key*[4,3,6,4][beat%4],.12,.04,.12,'triangle')
  if(level>=4)note(key*8,.055,.022,.05)
 }else if(s.phase==='free'){
  if(beat%8===0)for(const [i,f] of [146.83,220,293.66,349.23].entries())note(f,.76,.05,i*.17)
 }else return false
 return true
}
