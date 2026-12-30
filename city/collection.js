import {FIELDS,rangeOf,statOf,setStat,resetCar,carTuned,typeable} from './tuning.js'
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
export function showroom(p,choose,keep=()=>{}){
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
 // THE STATS, AND THEY MOVE. Robert: "each entry ... should have stats like weight, speed,
 // acceleration, handling, traction, ect. for now lets make these adjustable sliders that save to
 // your account so i can mess around."
 //
 // Built from city/tuning.js's own FIELDS table rather than written out here, for the same reason the
 // world knobs are (city/tune.js): a stat that exists with no slider, or a slider for a stat that has
 // gone, is a thing nobody notices until it is wrong. Dragging one writes straight into `autos`,
 // which is what the physics, the traffic, the police and the line above this panel all read - so
 // the mph figure on the card moves as you drag, because it is the same number.
 const rows=el('statRows'),resetBtn=el('statReset')
 function stats(){
  if(!rows)return
  rows.textContent=''
  for(const [field,name,show] of FIELDS){
   const [lo,hi]=rangeOf(focus,field)
   const row=document.createElement('div');row.className='statRow'
   const lab=document.createElement('label');lab.setAttribute('for','stat_'+field);lab.textContent=name
   const out=document.createElement('b');out.textContent=show(statOf(focus,field))
   const sl=document.createElement('input')
   Object.assign(sl,{type:'range',id:'stat_'+field,min:lo,max:hi,step:(hi-lo)/120,value:statOf(focus,field)})
   sl.oninput=()=>{out.textContent=show(setStat(focus,field,sl.value));spec()}
   sl.onchange=()=>{keep();paint()}
   // THE SAME NUMBER, TYPED. Robert asked to be able to double-click a stat and type it. The
   // behaviour lives in city/tuning.js so this panel and the car shop's cannot drift apart - a
   // readout you can type into in one place and not the other is the exact fault that putting
   // statPanel() in that file was meant to stop.
   typeable(out,{lo,hi,value:()=>statOf(focus,field),show,
    apply:v=>{setStat(focus,field,v);sl.value=v;if(resetBtn)resetBtn.disabled=!carTuned(focus);spec()},
    done:()=>{keep();paint()}})
   row.append(lab,sl,out);rows.append(row)
  }
  if(resetBtn)resetBtn.disabled=!carTuned(focus)
 }
 // the one line under the name, which has to follow the sliders as they move
 function spec(){
  const a=autos[focus]
  el('carSpec').textContent=a.label+' · '+handlingLabel(tires[focus])+' · '
   +Math.round(roadLimit(a)*2.237)+' mph'+(carTuned(focus)?' · tuned':'')
 }
 if(resetBtn)resetBtn.onclick=()=>{resetCar(focus);keep();stats();paint()}
 action.onclick=()=>{if(!action.disabled)choose(focus)}
 const was=paint
 paint=function(reset){was(reset);stats();spec()}
 paint()
 return paint
}
