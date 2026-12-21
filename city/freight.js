import {ridgeI} from './outdoors.js'
import {massif} from './mountain.js'

const surfaceNames={gravel:'Gravel',rock:'Wet rock',dirt:'Loose dirt',mud:'Mud',ford:'Ford'}
const value=j=>Math.round(j.pay*(.18+.82*(j.health/100)**2))
export function expedition(g,peak){
 const i=ridgeI(g.seed),X=48*i
 const stop=(name,x,y)=>({name,x:X+x,y})
 const mine=stop('Mica Mine',24,264),fork=stop('Timber fork',46,264)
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
