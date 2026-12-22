import {restore} from './destruction.js'
import {meetLegend,leagues} from './legends.js'

// The phone. Five people who each do one thing, dialled from the pause menu - and who ring you
// in the street when that one thing is what you need. A call you pick up costs less than one you
// make, so answering is always worth it.
// Everything here is a pure function of the game state: whether a contact can be reached, what
// they charge, and who would ring. Only act() touches the world.
export const DISCOUNT=.4

const driving=g=>{
 const q=g.players?.[0]
 return q&&!q.out&&!q.walker&&q.car?.hp>0&&q.car.p.cls==='car'?q.car:null
}
const calm=g=>!g.level||g.heat<6
// Stranded: in the water, or going nowhere on something that is not a road. Named by what a road is
// rather than by a list of the things that are not, so a surface added later counts without a change here.
const PAVED=['road','bridge','stone']
const stranded=a=>a.surface==='water'||a.v<2.5&&!PAVED.includes(a.surface)
const quiet=g=>g.mode==='Cruise'&&!g.life?.job&&!g.midnight&&!g.tour&&!g.end
// Lenny's fee for the stars he makes go away. Six is as bad as it gets, so the fee tops out there.
const FEES=[0,12,26,45,70,100,140]

// Put the car back on the nearest road, pointing the way the road runs. Only blocks already
// streamed count: a tow cannot invent a road out past the edge of the loaded world.
function kerb(g,a){
 const w=g.world
 for(let r=10;r<=68;r+=4)for(let k=0;k<32;k++){
  const t=k/32*Math.PI*2,x=a.x+Math.cos(t)*r,y=a.y+Math.sin(t)*r
  if(!['road','bridge'].includes(w.surface(x,y)))continue
  if(w.near(x,y,3).some(o=>o.block&&!o.gone&&Math.abs(o.x-x)<o.w/2+1.4&&Math.abs(o.y-y)<o.l/2+2.6))continue
  if((g.cars||[]).some(b=>b!==a&&Math.hypot(b.x-x,b.y-y)<6))continue
  return {x,y}
 }
 return null
}
// Nan has nothing to sell. She tells you what the city is doing, which is its own kind of detail.
export function gossip(g){
 const h=g.hour??13,lines=[
  'Nan: the markets open early in '+(g.region||'town')+'. Go before the queue.',
  'Nan: your cousin says the hill roads are quiet this time of year.',
  'Nan: eat something. You have been driving for hours.',
  'Nan: they resurfaced the bypass again. Third time this year.',
  'Nan: lovely weather for it. Not that you ever look up.']
 if(h>=22||h<5)return 'Nan: it is the middle of the night. Why are you awake?'
 if(h>=5&&h<8)return 'Nan: up with the birds! There is no traffic at this hour, make the most of it.'
 return lines[Math.abs(Math.round((g.t||0)/37)+(g.seed||0))%lines.length]
}
export const CONTACTS=[
 {id:'mo',who:'Mo',role:"Mo's mobile garage",does:'Comes out and fixes your car where it stands',wait:50,
  price:g=>{const a=driving(g);return a?Math.max(2,Math.round((100-a.hp)/5)):0},
  check(g){
   const a=driving(g)
   if(!a)return 'Mo only works on cars. Get in one.'
   if(a.hp>=99)return 'Mo: nothing wrong with it. Call me when there is.'
   if(!calm(g))return 'Mo: not while they are chasing you. Lose them first.'
   return null},
  act(g){const a=driving(g);a.hp=100;restore(a);return 'Mo patched it up · full health'},
  rings:g=>{const a=driving(g);return !!a&&a.hp<=35&&calm(g)}},
 {id:'lenny',who:'Lenny',role:'Lenny, your lawyer',does:'Makes the stars go away',wait:95,
  price:g=>FEES[Math.min(6,g.level||0)],
  check(g){
   if(!g.level)return 'Lenny: nobody is looking for you. Enjoy it.'
   if(g.players?.[0]?.out)return 'Lenny: a bit late for that.'
   return null},
  act(g){const n=g.level;g.level=0;g.heat=0;g.spawn=0;g.chopper=null;return 'Lenny made '+n+'★ disappear'},
  rings:g=>(g.level||0)>=3&&!g.players?.[0]?.out},
 {id:'hale',who:'Hale',role:'Atlas Recovery',does:'Tows you back to the nearest road',wait:40,price:()=>8,
  check(g){
   const a=driving(g)
   if(!a)return 'Hale tows cars. You are not in one.'
   if(!stranded(a))return a.v>=2.5?'Hale: you are still rolling. Stop and I will come to you.':'Hale: you are on the road already. Drive.'
   if(!calm(g))return 'Hale: I am not towing you out of a police chase.'
   return kerb(g,a)?null:'Hale: no road near enough to drop you on.'},
  act(g){
   const a=driving(g),at=kerb(g,a)
   Object.assign(a,{x:at.x,y:at.y,a:Math.round(a.a/(Math.PI/2))*(Math.PI/2),
    v:0,vx:0,vy:0,vz:0,z:0,forward:0,omega:0,spin:0,flip:0,gx:undefined})
   g.world.stream(a.x,a.y)
   return 'Hale dropped you back on the road'},
  rings:g=>{const a=driving(g);return !!a&&stranded(a)&&calm(g)&&!!kerb(g,a)}},
 {id:'dash',who:'Dash',role:'Dash, street racer',does:'Brings a rival alongside for a rolling race',wait:70,price:()=>0,
  check(g){
   if(!quiet(g))return 'Dash: finish what you are doing first.'
   if(g.players?.length!==1)return 'Dash: just you and me. Solo only.'
   if(!driving(g))return 'Dash: on foot? Call me back in a car.'
   return null},
  act(g){
   const i=leagues.findIndex(l=>g.p.y>=l.start-260&&g.p.y<=l.end)
   return meetLegend(g,i<0?0:i)?'Dash lined one up · pull alongside, Y to race':
    'Dash: no room on this stretch. Try the open road.'},
  rings:g=>quiet(g)&&!!driving(g)&&((g.hour??13)>=21||(g.hour??13)<4)&&g.p?.v>14},
 {id:'nan',who:'Nan',role:'Nan',does:'Talks. Free, and always picks up',wait:25,price:()=>0,
  check:()=>null,act:g=>gossip(g),rings:g=>quiet(g)&&!g.players?.[0]?.walker}]
const byId=Object.fromEntries(CONTACTS.map(c=>[c.id,c]))
export const contact=id=>byId[id]
export function phone(g){return g.phone??={called:{},ring:null,until:0,rang:-999,log:[]}}
// What the phone says about a contact right now: their fee, why they would not pick up, and
// whether you can afford them. One place, so the menu and the street prompt never disagree.
export function quote(g,id,cut=0){
 const c=byId[id],s=phone(g)
 if(!c)return {ok:false,why:'No such number'}
 const price=Math.round(c.price(g)*(1-cut))
 const since=(g.t||0)-(s.called[id]??-999)
 const why=since<c.wait?c.who+' is on another call ('+Math.ceil(c.wait-since)+'s)':c.check(g)||
  ((g.coins||0)<price?c.who+' wants $'+price+' and you have $'+(g.coins||0):null)
 return {ok:!why,why,price,contact:c}
}
export function dial(g,id,cut=0){
 const q=quote(g,id,cut)
 if(!q.ok)return {ok:false,text:q.why}
 const s=phone(g)
 s.called[id]=g.t||0
 g.coins=(g.coins||0)-q.price
 const text=q.contact.act(g)+(q.price?' · −$'+q.price:'')
 s.log.unshift(text);s.log.length=Math.min(s.log.length,6)
 g.emit?.('phone',{text,id})
 return {ok:true,text,price:q.price}
}
// Who would ring, and for how long. A contact only calls when their own job is the one you need
// and the phone has been quiet for a while, so the street never turns into a switchboard.
export function ringStep(g){
 const s=phone(g)
 if(g.quiet){s.ring=null;return null}
 if(s.ring&&((g.t||0)>s.until||!quote(g,s.ring,DISCOUNT).ok))s.ring=null
 if(s.ring||(g.t||0)-s.rang<45)return s.ring
 for(const c of CONTACTS){
  if(!c.rings(g)||!quote(g,c.id,DISCOUNT).ok)continue
  if(c.id==='nan'&&Math.abs(Math.round((g.t||0)/19)+(g.seed||0))%7)continue
  s.ring=c.id;s.until=(g.t||0)+13;s.rang=g.t||0
  g.emit?.('ring',{id:c.id})
  return c.id
 }
 return null
}
export function ringLabel(g){
 const id=phone(g).ring,c=byId[id]
 if(!c)return ''
 const {price}=quote(g,id,DISCOUNT)
 return '☎ '+c.role+' calling'+(price?' · $'+price:' · free')
}
export function answer(g){
 const id=phone(g).ring
 if(!id)return {ok:false,text:'Nobody is calling'}
 phone(g).ring=null
 return dial(g,id,DISCOUNT)
}
export function decline(g){
 const s=phone(g)
 if(!s.ring)return false
 s.ring=null;s.rang=g.t||0
 return true
}
