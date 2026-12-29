import {handlingLabel,tires} from './tires.js'
import {autos,garage,roadLimit,car} from './physics.js'
import {Model} from './models.js'
export const trophies={pulse:'Beat Indigo in City',kite:'Beat Vale in Downhill',badlands:'Beat Rook in Rally'}
export const prices={pulse:null,kite:null,badlands:null,finch:165,dune:295,sable:420,arrow:875,sport:0,sedan:0,mini:25,moto:40,pickup:60,van:80,truck:120,hopper:150,thunder:220,viper:350,phantom:500,aurora:700,lynx:330,marlin:380,wrecker:360,cometGT:800,taxi:75,bus:160,patrol:180,ranger:245,chase:410,armor:475,titan:540,disco:625,tank:950,summit:135,bolt:185,tidal:245,rocket:330,estate:280,nova:600,tanker:210,viscount:720,sprint:880,
 // the ten Robert asked for, priced across the range so the roster is a ladder and not a wall: a
 // classic you can afford early, a track car at the top
 riviera:195,scout:265,vesper:310,falcon:395,volt:460,banshee:530,onyx:640,talon:545,apex:910,zenith:1100}
export const milestones={summit:50,bolt:125,tidal:250,rocket:450,estate:700,nova:1000}
export function earn(p,amount){
 p.bank+=amount
 p.stats.cash=(p.stats.cash||0)+amount
 const won=Object.keys(milestones).filter(k=>p.stats.cash>=milestones[k]&&!p.owned.includes(k))
 p.owned.push(...won)
 return won
}
export function acquire(p,k,buy=false){
 if(trophies[k]||!garage.includes(k)||p.owned.includes(k))return false
 if(buy){
  if(!(prices[k]<=p.bank))return false
  p.bank-=prices[k]
 }
 p.owned.push(k)
 return true
}
export function showroom(p,choose){
 const el=id=>document.getElementById(id),list=el('catalog'),action=el('collect')
 let focus=p.model
 for(const k of garage){
  const a=autos[k],tile=document.createElement('button'),pic=document.createElement('canvas')
  pic.width=216;pic.height=128
  const c=pic.getContext('2d'),scale=Math.min(27,151/a.l)
  c.setTransform(scale,0,0,scale,108,83)
  new Model(c).auto(car(0,'player',k,0,0),0)
  tile.append(pic,a.name,document.createElement('small'))
  tile.onclick=()=>{focus=k;paint();if(p.owned.includes(k))choose(k)}
  list.append(tile)
 }
 function paint(reset=false){
  if(reset)focus=p.model
  const a=autos[focus],has=p.owned.includes(focus),cost=prices[focus],cash=p.stats.cash||0
  const next=Object.keys(milestones).find(k=>!p.owned.includes(k)&&cash<milestones[k])
  el('bankTotal').textContent='$'+p.bank.toLocaleString('en-US')
  el('carCount').textContent=p.owned.length+' / '+garage.length
  el('carName').textContent=a.name
  el('carSpec').textContent=a.label+' · '+handlingLabel(tires[focus])+' · '+Math.round(roadLimit(a)*2.237)+' mph'
  el('nextRide').textContent=next?'Earn $'+(milestones[next]-cash)+' more for '+autos[next].name:'All cash rewards collected'
  el('carHint').textContent=has?'Steal cars to keep them. Cash survives every run.':trophies[focus]||(milestones[focus]?'Earn $'+milestones[focus]+' lifetime, steal it or buy it':'Steal it in the city or buy it here')
  if(has&&focus===p.model&&tires[focus].drive==='RWD')
   el('carHint').textContent='Tap the handbrake while turning. Stay on the gas and tap opposite steer to hold. Lift to straighten.'
  action.disabled=has&&p.model===focus||!has&&(!!trophies[focus]||p.bank<cost)
  action.textContent=has?p.model===focus?'Selected':'Drive':trophies[focus]?'Champion prize':p.bank<cost?'Need $'+(cost-p.bank):'Buy · $'+cost
  Array.from(list.children).forEach((b,i)=>{
   const k=garage[i],own=p.owned.includes(k)
   b.setAttribute('aria-pressed',k===focus)
   b.lastChild.textContent=p.model===k?'✓ Driving':own?'Owned':trophies[k]?'Legend':'$'+prices[k]
   b.classList.toggle('mine',own)
  })
 }
 action.onclick=()=>{if(!action.disabled)choose(focus)}
 paint()
 return paint
}
