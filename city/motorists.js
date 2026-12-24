import {project,logical} from './alignment.js'
import {mix} from './region.js'
import {laneOffsets,MEDIAN} from './roads.js'

// TWO LANES EACH WAY ON AN ORDINARY STREET.
//
// The carriageway is 13.2 m and is marked as four lanes (city/roads.js laneMarks), so the middle of a
// lane is 1.65 m or 4.95 m right of the centre line - lane 0 against the middle of the road, lane 1
// against the kerb. On a road with a planted divider the strip takes 1.1 m and the lanes shuffle out to
// 2.48 and 5.23. Both come from the same place the paint comes from, so a car is always in a painted
// lane and not beside one.
//
// KEEP RIGHT, and the kerb lane is where a car belongs. It pulls out into the inner lane for exactly two
// reasons - something is parked or dumped in the kerb lane ahead, or it is about to turn left across the
// road - and goes back afterwards. Racers and the impatient hold the inner lane, which is why you see
// traffic in both of them on an empty road rather than one obedient file.
//
// The hold after a change is what stops a car weaving: having moved, it stays for a beat whatever the
// lane it left is doing. Without it a car beside a line of parked cars changes lane at every gap.
export const lanes=med=>laneOffsets(med)
export function streetLane(g,a,{med=0,blocked=false,left=false}={}){
 const L=lanes(med)
 a.laneIx??=1
 const hold=a.driver==='racer'||a.driver==='aggressive'
 const want=blocked||left||hold?0:1
 if(want!==a.laneIx&&g.t>=(a.laneUntil||0)){
  a.laneIx=want
  a.laneUntil=g.t+(want?2.4:1.2)
  a.indicator=want?1:-1;a.blinkUntil=g.t+.9
 }
 return L[a.laneIx]
}
export {MEDIAN}

const quick=new Set(['sport','bolt','thunder','rocket','cometGT','nova','viper','phantom','aurora'])
// Keep the world's random stream independent of driver decisions.
export function assignDriver(g,a){
 const n=mix(g.seed,a.id,37)%100
 const racing=quick.has(a.model)&&mix(g.seed,a.id,38)%100<(g.night>.45?56:23)
 const careful=a.model==='bus'||a.model==='truck'||n>=79
 a.driver=racing?'racer':careful?'cautious':n<16?'aggressive':n<36?'impatient':'commuter'
 a.headway=racing?.48:careful?.94:n<16?.52:n<36?.59:.71
 a.preferred*=racing?1.48:careful?.87:n<16?1.19:n<36?1.08:1
 if(racing){
  a.react=.064
  a.paint=['#ff3976','#53eed7','#b6ee36','#ff792a'][n%4]
 }
}

export function rush(hour=13){
 return Math.max(0,1-Math.min(Math.abs(hour-8),Math.abs(hour-17.5))/2.5)
}

// Two lanes per direction on the wide north/south expressways. Reserve the
// destination before moving, checking both the rear closing rate and the lead.
export function highway(g,a,k){
 const d=k.d,center=a.deck?.x
 const race=a.driver==='racer',fast=race||a.driver==='aggressive'
 let speed=race?37:a.preferred*1.7
 const look=Math.max(13,Math.min(23,a.v*.68))
 if(!(a.deck?.w>=14)||Math.abs(a.x-center)>8)return {x:k.lane,y:a.y+d*look,speed}
 const inner=(k.lane-center)*d<4
 const target=center+d*(inner?5.7:2.1)
 let clear=true,slower=false,open=Infinity,emergency=false
 for(const b of g.cars){
  if(a===b||Math.abs(b.z-a.z)>3)continue
  const gap=(b.y-a.y)*d
  if(gap>67||gap< -61)continue
  const v=b.vy*d
  if(b.who==='police'&&v>12&&gap<0&&gap> -40&&Math.abs(b.x-k.lane)<2.5)emergency=true
  if(gap>0&&gap<Math.max(30,a.v*(fast?1.95:1.5))&&Math.abs(b.x-k.lane)<2.3&&v<speed-2)slower=true
  if(Math.abs(b.x-target)>2.35&&!(Math.abs(b.hw?.lane-target)<1||Math.abs(b.hw?.intent-target)<1))continue
  const margin=(a.p.l+b.p.l)*.5+4
  if(gap>0)open=Math.min(open,gap)
  if(gap>=0?gap<margin+Math.max(4,(a.v-v)*1.4): -gap<margin+Math.max(5,(v-a.v)*1.7))clear=false
 }
 const pass=slower&&(!inner||fast||a.driver==='impatient')
 const returnRight=inner&&!slower&&open>40
 if(clear&&(emergency||pass||returnRight)&&!(g.t<k.cool)&&Math.abs(a.x-k.lane)<.85){
  if(k.intent!==target){k.intent=target;k.start=g.t}
  a.indicator=inner?1:-1;a.blinkUntil=g.t+1.25
  if(g.t-k.start>=(race?.28:.52)){
   k.lane=target;k.cool=g.t+(fast?1.7:3.2);k.intent=null
  }
 }else if(k.intent!=null){k.intent=null;a.blinkUntil=0}
 if(emergency)speed*=.88
 a.state=k.intent!=null?'Signalling':Math.abs(a.x-k.lane)>.85?'Changing lanes':race?'Street racing':'Cruising'
 return {x:k.lane,y:a.y+d*look,speed}
}

// A siren approaching from behind or debris ahead prompts a short, bounded
// move toward the curb. Never override the signal phase or an active bypass.
export function makeRoom(g,a,goal,others){
 if(a.deck||a.hw||a.curve||a.rb||a.pass||a.stopUntil>g.t||a.state==='Waiting'||!a.node)return
 const s=Math.sin(a.a),c=Math.cos(a.a)
 if(Math.min(Math.abs(s),Math.abs(c))>.19)return
 const [u,v]=logical(g.world.seed,a.x,a.y),dx=Math.round(s),dy=Math.round(c)
 const to=(a.node.x-u)*dx+(a.node.y-v)*dy
 if(to<11||to>39)return
 let incident=false,pursuit=false,blocked=false
 for(const b of others){
  if(a===b||Math.abs(a.z-b.z)>2.6)continue
  const dx=b.x-a.x,dy=b.y-a.y
  if(Math.abs(dx)>40||Math.abs(dy)>40)continue
  const gap=dx*s+dy*c,side=dx*c-dy*s
  if(side>.6&&side<4.6&&gap> -7&&gap<16)blocked=true
  if(Math.abs(side)>4.1)continue
  if(gap<0&&gap> -35&&b.who==='police'&&b.vx*s+b.vy*c>a.v+2)pursuit=true
  if(gap>3&&gap<26&&(b.hp<=0||g.t-b.collision<2))incident=true
 }
 if(incident){goal.speed=Math.min(goal.speed,7);a.hazardUntil=g.t+1.15}
 if(pursuit)a.yieldUntil=g.t+1
 if(!(a.yieldUntil>g.t))return
 goal.speed=Math.min(goal.speed,8)
 if(blocked||incident)return
 const [x,y]=project(g.world.seed,a.node.x+dy*4.6-dx*(to-9),a.node.y-dx*4.6-dy*(to-9))
 if(g.world.surface(x,y)==='road'&&g.world.clear(a,{x,y},a.r)){
  goal.x=x;goal.y=y;a.state='Pulling over';a.indicator=1;a.blinkUntil=g.t+.65
 }
}

// Shared by the flat and instanced renderers. 2 denotes both sides.
export function lamps(a,t){
 if(a.who!=='traffic'||(t*1.45+a.id*.37)%1>=.54)return 0
 if(a.stopUntil>t||a.hazardUntil>t||a.hp<=0)return 2
 return a.blinkUntil>t?a.indicator:0
}

export function closePass(g,a,b){
 const d2=(a.x-b.x)**2+(a.y-b.y)**2
 if(d2<3.74**2){
  if(b.nearBy!==a.id||g.t-b.near>.34)b.minGap=Infinity
  b.nearBy=a.id;b.near=g.t;b.minGap=Math.min(b.minGap,d2)
  return
 }
 if(b.nearBy!==a.id||!(g.t-b.near<.34))return
 b.passed=true;g.near++
 const gap=Math.max(0,Math.sqrt(b.minGap)-a.r-b.r)
 const fast=a.v>=30,tight=gap<.8
 if(g.hunt?.phase==='chase'&&fast&&tight&&g.t>=g.hunt.missAt&&g.t>g.slowUntil+2){
  g.slowUntil=g.t+.16;g.hunt.missAt=g.t+9
 }
 const count=a.passUntil>g.t?a.chainPass+1:1
 a.chainPass=count;a.passUntil=g.t+4
 const cash=(fast?2:0)+(tight?1:0)+(count%3===0?Math.min(count,12):0)
 g.coins+=cash
 g.award((75+(fast?50:0)+(tight?50:0))*Math.min(count,5),'Close pass')
 g.emit('flyby',{v:a.v,dx:b.x-a.x,dy:b.y-a.y,gap,close:true})
 a.passCash=cash
}
