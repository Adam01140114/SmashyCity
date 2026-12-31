import {ridgeI} from './outdoors.js'
// straight from terrain.js, the way city/game.js takes it. Called inside expedition(), never at the
// module body: terrain.js is inside an import cycle and a const read there is in its dead zone.
import {ground} from './terrain.js'
import {massif} from './mountain.js'
import {generate} from './world.js'
import {autos} from './physics.js'

const surfaceNames={gravel:'Gravel',rock:'Wet rock',dirt:'Loose dirt',mud:'Mud',ford:'Ford'}
const value=j=>Math.round(j.pay*(.18+.82*(j.health/100)**2))
// A MARKER THE TRUCK CANNOT REACH IS A MARKER POINTING AT A WALL.
//
// The expedition's markers were fixed offsets from the ridge, so the leg between two of them was a
// straight line across whatever ground happened to be there. On seed 2 the first leg of the peak
// run, Mica Mine to Timber fork, crossed a bank whose steepest metre is 95%: the pickup stopped dead
// 18 m short at 0.00 m/s on a 65% slope with full health and nothing touching it, and the job could
// never be finished. tools/backcountry.mjs states the rule it was written against - past about 60% a
// pickup at full throttle does not move - and GEOGRAPHY.md puts an exceptional climb at 12-20%.
//
// This is not a seed 2 fix. A marker is placed where the leg to it can actually be driven, at every
// seed: the nominal spot first, so nothing moves on the seeds that were always fine, then a short
// search around it. It is the same shape as the river's bank clamp and the mill race's search along
// the bank - ask for the spot you want, take the nearest one that works.
//
// WHY 0.45 AND NOT 0.60: 60% is where the truck stops moving at all, which is a cliff edge to sit
// on, and a leg is measured in 44 steps so a metre steeper than the sample can hide between two of
// them. The legs that complete today are all under 0.19, so 0.45 leaves the working routes untouched
// with room to spare and still refuses a wall.
const DRIVABLE=.45
// ...AND A LEG IS NOT DRIVABLE JUST BECAUSE IT IS NOT A WALL. The search above asked how steep a leg
// was and nothing else, so when the land under it changed the marker moved to the gentlest candidate
// and that one ran straight into a boulder. Measured on seed 2 while the shore mask was being fixed
// (PROGRESS-LOOP.md): the fork went from (-386,280) to (-386,248) because its legs got gentler - 71%
// to 56% - and the new line passes 0.54 m from a 2.7 x 2.34 m boulder at -395,257 that has been there
// all along. tools/backcountry.mjs drove the truck into it and held it there: "something the truck
// bounces off and cannot pass is a trap the player cannot drive out of". The old line had a woodpile
// and a pine on it, which a pickup goes through.
//
// So the leg is asked what is STANDING on it as well as how steep it is - the same question
// city/mountain.js asks before it plants a marker post, and the same one city/parapet.js asks before
// it lays a railing. A blocked leg scores worse than any gradient a candidate can have, because a
// steep leg is slow and a blocked one cannot be finished at all.
const BLOCKED=9
// How far from the line counts as standing IN it: the item's own half extent plus half the widest car
// in the game plus a little, so nothing a player can be, driving straight down the leg, can touch it.
// Read off physics.js's own table rather than typed, exactly as mountain.js's posts are.
const CARW=Math.max(...Object.values(autos).filter(a=>a.cls==='car').map(a=>a.w))
// What is standing on the line between two points, asked of the world the game really built. The
// streamed chunk is used where there is one - it knows what the player has already smashed - and the
// block is generated where there is not, so a marker placed from the menu, with nothing streamed
// around the route, gets the same answer as one placed standing on it.
function blockedOn(g,ax,ay,bx,by){
 const seen=new Map()
 const itemsAt=(i,j)=>{
  const k=i*8388608+j;let v=seen.get(k)
  if(v===undefined){
   const c=g.world.at?.(i*48+24,j*48+24)
   v=(c&&c.items)||(()=>{try{return generate(g.seed,i,j).items||[]}catch{return []}})()
   seen.set(k,v)
  }
  return v
 }
 const dx=bx-ax,dy=by-ay,L=Math.hypot(dx,dy)
 if(!L)return false
 for(let i=Math.floor(Math.min(ax,bx)/48)-1;i<=Math.floor(Math.max(ax,bx)/48)+1;i++)
 for(let j=Math.floor(Math.min(ay,by)/48)-1;j<=Math.floor(Math.max(ay,by)/48)+1;j++)
  for(const o of itemsAt(i,j)){
   if(!g.unshiftable(o))continue
   let t=((o.x-ax)*dx+(o.y-ay)*dy)/(L*L);t=t<0?0:t>1?1:t
   const d=Math.hypot(o.x-ax-t*dx,o.y-ay-t*dy)
   if(d<Math.max(o.w,o.l)/2+CARW/2+.4)return true
  }
 return false
}
// the steepest metre on the straight line between two points - the same measurement
// tools/backcountry.mjs reports when a truck gives up, so the two cannot disagree about a leg
function steepestOn(seed,ground,ax,ay,bx,by){
 const n=44,dL=Math.hypot(bx-ax,by-ay)/n
 if(!dL)return 0
 let worst=0,prev=ground(seed,ax,ay)
 for(let k=1;k<=n;k++){const t=k/n,h=ground(seed,ax+(bx-ax)*t,ay+(by-ay)*t)
  worst=Math.max(worst,Math.abs(h-prev)/dL);prev=h}
 return worst
}

export function expedition(g,peak){
 const i=ridgeI(g.seed),X=48*i
 const stop=(name,x,y)=>({name,x:X+x,y})
 const mine=stop('Mica Mine',24,264)
 // Timber fork, put where the climb out of the mine is a climb rather than a wall. The offsets are
 // tried in order and the first that works wins, so a seed whose nominal spot is already drivable
 // keeps the marker it has always had and nothing about those routes changes by a metre.
 let fork=stop('Timber fork',46,264),forkWorst=Infinity
 for(const [dx,dy] of [[0,0],[0,-8],[0,8],[-6,-8],[-6,8],[6,-8],[6,8],[-10,0],[10,0],[0,-16],[0,16]]){
  const cand=stop('Timber fork',46+dx,264+dy)
  // both legs it sits on: the climb up from the mine, and the run on to the spur - how steep each is,
  // and whether anything the truck cannot shift is standing on it
  const worst=Math.max(steepestOn(g.seed,ground,mine.x,mine.y,cand.x,cand.y),
                       steepestOn(g.seed,ground,cand.x,cand.y,X+68,273))
  const score=worst+(blockedOn(g,mine.x,mine.y,cand.x,cand.y)||blockedOn(g,cand.x,cand.y,X+68,273)?BLOCKED:0)
  if(score<forkWorst){fork=cand;forkWorst=score}
  if(score<DRIVABLE)break                  // the nominal spot is tried first, so it wins when it works
 }
 const points=peak?[mine,fork,stop('East spur',68,273)]:[
  stop('Vineyard',72,168),stop('Fern bend',78,208),stop('Ford',78,225),
  stop('Lower trail',70,244),stop('Mine turn',65,260),fork,mine]
 if(peak){
  const M=massif(g.seed,i,6)
  // Include the apex of each hairpin so the next marker leads around the bend.
  for(const k of [0,3,6,9,12,15,19,22,25,29,33,37,41,44,47,50,55,60,65,69,72,75,80,86,91,M.pts.length-1]){
   const [x,y]=M.pts[k]
   points.push({x,y,k,name:k===0?'Mine road':k===M.pts.length-1?'Cloudcap':k===22||k===47||k===72?'Hairpin':'Climb'})
  }
 }
 g.life.cityPin=null;g.life.index=-1
 g.life.job={kind:'freight',points,index:0,health:100,pay:peak?335:135}
 g.emit('local',{text:'Stop at '+points[0].name+' to load · SUVs and pickups recommended',point:points[0]})
}

export function freightStep(g,j,a){
 const p=j.points[j.index],last=j.index===j.points.length-1
 if(j.truck){
  const t=j.truck
  if(t.hp<=0||!g.cars.includes(t)){
   g.life.job=null
   return g.emit('local',{text:'Shipment lost',point:null})
  }
  // Charge each impact once. Repairing the truck cannot repair broken cargo.
  const shock=Math.max(0,j.hp-t.hp)*2+(!t.air?Math.max(0,j.air-.56)*45:0)
  const dt=Math.max(0,Math.min(.1,g.t-j.time))
  j.health=Math.max(0,j.health-shock-dt*Math.max(0,t.drift-4)*3)
  j.hp=t.hp;j.air=t.air;j.time=g.t
  if(t!==a)return
 }
 if(a.p?.cls!=='car'||a.hp<=0||a.air||a.flip||a.deck||Math.hypot(a.x-p.x,a.y-p.y)>(last||!j.index?5:6))return
 if((!j.index||last)&&a.v>1.5)return
 if(last){
  const pay=value(j)
  g.life.job=null;g.coins+=pay
  g.award(pay*10,'Freight delivered · $'+pay)
  g.emit('career',{kind:'courier'})
  return g.emit('local',{text:p.name+' · '+Math.round(j.health)+'% intact · +$'+pay,point:null})
 }
 if(!j.index)Object.assign(j,{truck:a,hp:a.hp,air:0,time:g.t})
 const next=j.points[++j.index]
 const text=j.index===1?'Loaded · Avoid impacts, slides and hard landings':
  next.k===19||next.k===69?'Wet hairpin ahead · Brake on the dirt or gravel':null
 g.emit('local',{point:next,text})
}

export function freightHint(g,j){
 const a=g.p,p=j.points[j.index]
 if(j.truck&&j.truck!==a)return 'Return to your loaded '+j.truck.p.name
 const d=Math.hypot(p.x-a.x,p.y-a.y),r=Math.atan2(p.x-a.x,p.y-a.y)-a.a
 const dir=['Ahead','Right','Right','Back right','Behind','Back left','Left','Left'][(Math.round(r*4/Math.PI)%8+8)%8]
 if(d<=5&&!j.index)return a.p?.cls==='car'?'Stop to load':'Bring a car or truck'
 const goal=d<=5&&j.index===j.points.length-1?'Stop to unload':p.name+' · '+dir+' '+Math.round(d)+'m'
 const surface=a.surface==='ford'&&g.world.runoff>.45?'High water':surfaceNames[a.surface]
 return j.index?(surface||'Cargo')+' · '+goal+' · $'+value(j):goal+' · Pick up freight'
}
