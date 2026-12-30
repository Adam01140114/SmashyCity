import {roadLimit} from './physics.js'
import {autos,garage,car,HANDLING} from './physics.js'
import {Model} from './models.js'
import {statPanel} from './tuning.js'
export const finds={lynx:'Farmhouse Café',marlin:'Old Quarter market'}
const trims={
 livery:['Factory','Clean','Twin white','Midnight','Sunset bands','Checker'],
 rim:['Alloy','Gold','Graphite','Ice'],
 wing:['Factory','Street','Track'],
 kit:['Stock','Wide skirts','Carbon'],
 pipe:['Stock','Twin tips','Quad tips']
}
export const rims=['#b9beca','#fdb842','#454760','#75fbee']
const parts={engine:['Engine',45,'+8% power'],brakes:['Brakes',25,'+12% braking'],grip:['Tires',30,'+8% grip'],spring:['Suspension',35,'Firmer ride']}
export function build(source={}){
 const b={paint:/^#[0-9a-f]{6}$/i.test(source?.paint)?source.paint:''}
 for(const [k,v] of Object.entries(trims))b[k]=Number.isInteger(source?.[k])&&v[source[k]]?source[k]:0
 for(const k in parts)b[k]=[1,2,3].includes(source?.[k])?source[k]:0
 return b
}
export function combine(left,right){
 const result={}
 for(const k of garage){
  if(!left?.[k]&&!right?.[k])continue
  const a=build(left?.[k]),b=build(right?.[k]||a)
  for(const p in parts)b[p]=Math.max(a[p],b[p])
  result[k]=b
 }
 return result
}
export function install(a,data){
 if(!a||!garage.includes(a.model)||a.model==='moto')return
 const b=build(data),p=autos[a.model],h=HANDLING[p.label.toLowerCase()]||HANDLING[p.kind]||{}
 a.paint=b.paint||p.paint
 a.p={...p,speed:p.speed*(1+.025*b.engine),accel:p.accel*(1+.08*b.engine),brake:p.brake*(1+.12*b.brakes),grip:p.grip*(1+.08*b.grip)}
 a.hd={...h,sway:(h.sway||1)*(1-.14*b.spring)}
 a.trim={...b,hub:rims[b.rim]}
 a.look=Object.keys(trims).map(k=>b[k]).join('')
}
export function purchase(prefs,k,part){
 if(!Object.hasOwn(parts,part)||!garage.includes(k)||!prefs.owned.includes(k)||k==='moto')return false
 const builds=prefs.stats.builds??={},b=build(builds[k]),price=(1+b[part])*parts[part][1]
 if(b[part]>=3||prefs.bank<price)return false
 prefs.bank-=price;b[part]++;builds[k]=b
 return true
}
export function workshop(prefs,g,commit){
 const $=id=>document.getElementById(id),select=$('project'),canvas=$('preview')
 let model,angle=.34,confirmation=''
 function draw(){
  if(!model)return
  const b=build(prefs.stats.builds?.[model]),a=car(0,'player',model,0,0,angle)
  install(a,b)
  const c=canvas.getContext('2d')
  c.resetTransform();c.clearRect(0,0,canvas.width,canvas.height)
  c.setTransform(66,0,0,66,300,169)
  c.fillStyle='#060d1ea6';c.beginPath();c.ellipse(0,0,2.56,1.21,0,0,Math.PI*2);c.fill()
  new Model(c,.56).auto(a,0)
  $('specs').textContent=Math.round(roadLimit(a.p)*2.237)+' mph   /   '+a.p.accel.toFixed(1)+' m/s²   /   '+a.p.grip.toFixed(1)+' grip'
 }
 // The garage's stats panel, pointed at whatever car this page is showing. Same builder, same field
 // table, so the two cannot drift apart. onInput redraws the preview and its spec line, because the
 // mph figure above the sliders is the same number the slider is moving; onCommit saves, once, when
 // the thumb is let go rather than on every pixel of the drag.
 const shopStats=statPanel({
  rows:$('shopStatRows'),resetBtn:$('shopStatReset'),
  carId:()=>model,
  onInput:()=>draw(),
  onCommit:()=>{if(model)commit(model)}
 })
 function refresh(k=model){
  const keys=garage.filter(x=>x!=='moto'&&prefs.owned.includes(x))
  model=keys.includes(k)?k:keys[0]
  if(!model)return
  select.replaceChildren(...keys.map(x=>new Option(autos[x].name,x)))
  select.value=model
  const b=build(prefs.stats.builds?.[model])
  $('bodyPaint').value=b.paint||autos[model].paint
  for(const key in trims)$(key).selectedIndex=b[key]
  for(const [key,[name,cost,effect]] of Object.entries(parts)){
   const btn=$('buy-'+key),lv=b[key],price=cost*(lv+1)
   btn.disabled=lv===3||price>prefs.bank
   btn.textContent=(confirmation===key?'Confirm':name+' '+lv+'/3')+(lv===3?' · MAX':' · $'+price)
   btn.title=effect+' per level'
  }
  draw()
  shopStats()
 }
 function change(key,value){
  const builds=prefs.stats.builds??={}
  if(!prefs.owned.includes(model))return
  builds[model]={...build(builds[model]),[key]:value}
  confirmation='';commit(model);refresh()
 }
 select.onchange=()=>{confirmation='';refresh(select.value)}
 $('bodyPaint').onchange=e=>change('paint',e.target.value)
 $('factoryPaint').onclick=()=>change('paint','')
 $('rotateCar').onclick=()=>{angle+=Math.PI/3;draw()}
 for(const [key,list] of Object.entries(trims)){
  const el=$(key)
  el.replaceChildren(...list.map(x=>new Option(x)))
  el.onchange=()=>change(key,el.selectedIndex)
 }
 for(const key in parts){
  const btn=document.createElement('button');btn.type='button';btn.id='buy-'+key
  btn.onclick=()=>{
   if(confirmation!==key){confirmation=key;refresh();return}
   confirmation=''
   if(purchase(prefs,model,key))commit(model)
   refresh()
  }
  $('performance').append(btn)
 }
 return k=>{confirmation='';refresh(k||model||g.p?.model||prefs.model)}
}
