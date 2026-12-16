// A non-contact pace car follows the same checkpoint polyline on the race clock.
export function course(seed,stage=0){
 const far=seed&1?192:240
 const gates=stage?[[-48,48],[-96,48],[-96,144],[-48,144],[-48,far],[0,far],[0,96],[0,48]]:
  [[0,48],[0,144],[-48,144],[-48,48],[0,48]]
 let length=0
 const cumulative=gates.map(([x,y],i)=>{
  if(i)length+=Math.hypot(x-gates[i-1][0],y-gates[i-1][1])
  return length
 })
 return {name:stage?'Rainline':'Neon Loop',stage,gates,cumulative,length,index:0,
  limit:stage?Math.round(length/13)+5:27,tod:'night',weather:stage?'rain':'clear'}
}
export function toggleSeries(g){
 if(g.midnight){
  g.race=g.midnight.saved;g.midnight=null
  g.emit('midnight',{text:'Midnight Series off'})
  return
 }
 g.tour=null
 g.midnight={saved:g.race}
 g.race=course(g.seed)
 g.emit('midnight',{text:'Neon Loop · Cross the pink gate to race',gate:g.race.gates[0]})
}
export function raceStep(g){
 const r=g.race,q=g.players[0],a=q.car
 if(r.done)return
 if(r.index&&g.t>=r.until){
  r.index=0
  g.emit('midnight',{text:'Rival finished · Return to the start',gate:r.gates[0]})
  return
 }
 if(!a||q.out||a.deck||a.hp<=0||!['car','bike'].includes(a.p.cls))return
 const [x,y]=r.gates[r.index]
 if(Math.hypot(x-a.x,y-a.y)>10||a.v<3)return
 if(!r.index)r.until=g.t+r.limit
 r.index++
 g.emit('coin')
 if(r.index<r.gates.length){
  g.emit('midnight',{gate:r.gates[r.index],text:r.index===1?'Beat the cyan ghost':null})
  return
 }
 const time=(r.limit-r.until+g.t).toFixed(2)
 g.coins+=r.stage?100:40
 g.award(r.stage?2500:900,r.name+' · '+time+'s')
 if(!r.stage){
  g.race=course(g.seed,1)
  g.emit('midnight',{text:'+$40 · Follow the pin to Rainline',gate:g.race.gates[0]})
 }else{
  r.done=true;r.time=time
  g.emit('midnight',{text:'+$100 · Midnight champion'})
 }
}
export function paceCar(r,t){
 const d=Math.min(1,Math.max(0,1-(r.until-t)/r.limit))*r.length
 const i=Math.max(1,r.cumulative.findIndex(v=>v>=d))
 const [x,y]=r.gates[i-1],[u,v]=r.gates[i],a=Math.atan2(u-x,v-y)
 const f=(d-r.cumulative[i-1])/(r.cumulative[i]-r.cumulative[i-1])
 return {x:x+(u-x)*f+2.5*Math.cos(a),y:y+(v-y)*f-2.5*Math.sin(a),a}
}
