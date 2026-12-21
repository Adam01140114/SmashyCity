import * as heights from './hills.js'
import {route as frontier,followFork} from './frontier.js'
import * as northCoast from './scenic.js'
import {stops as wildStops} from './wilds.js'
import {spine} from './divide.js'
import {valleyRoute} from './earth.js'
// Reasons to explore (driving.md): postcards, scenic drives, and paint you earn.
//
//   postcards   some places are views - the lookout over the harbour, the breakwater's end, the cove, the quay, a
//               mountain's summit, under the Skyway's arch. Come to one and a postcard's taken of what you see
//               (main.js keeps the picture: the album in the pause menu). Once a run each.
//   scenic      three drives, picked in the pause menu: the sunset coast tour (at golden hour), the highland storm run
//   drives      (to the summits, in a thunderstorm), the industrial night route (the freight yards' cranes and
//               terminals, at night). The next view's pinned for the sat-nav; a postcard at each; finish for a paint.
//               Leave whenever you like - the postcards and places you found stay yours.
//   paint       finishes for your car (the car shop), earned - not bought - so a player who never races still gets a
//               favourite car: by places found, postcards, a finished drive, road records, distance, a secret.
import {passRoute} from './pass.js'
import {restore} from './destruction.js'
import {itinerary} from './roadtrip.js'
import {alpineRoute} from './outdoors.js'
import {plan as bwPlan} from './breakwater.js'
import {massif} from './mountain.js'
import {generate,zone} from './world.js'
import {skyColumn,skyX} from './region.js'
import {skyHeight} from './skyway.js'
const B=48,{hypot,floor}=Math
// ---- the views (world coordinates): where a postcard's taken, and what it's called
const cache=new Map
export function views(seed,coastOnly=false){
 let V=cache.get(seed);if(V)return V
 const P=bwPlan(seed),W=x=>P.world(x)
 V=[{id:'lookout',name:'Breakwater Lookout',x:W(P.look.x),y:P.look.y},{id:'lighthouse',name:'The lighthouse',x:W(P.lighthouse.x),y:P.lighthouse.y+10},
  {id:'cove',name:'The cove and its pier',x:W(P.cove),y:P.pierY+4},{id:'quay',name:'The fish market quay',x:W((P.market.x0+P.market.x1)/2),y:P.market.y0+6},
  {id:'portal',name:'Out of the headland tunnel',x:W(P.tunnel.x),y:P.tunnel.y0-14}]
 // the Skyway's arch (region.js: the cable-stayed one, in its third or sixth chunk)
 const i=skyColumn(seed);for(const j of [3,6]){const y=j*B+24;V.push({id:'arch'+j,name:'Under the Skyway arch',x:skyX(seed,y),y,z:skyHeight(seed,y)});break}
 if(coastOnly)return V
 // the nearest mountains' summits, and the freight yards' cranes (searched round the start)
 const summits=[],yards=[]
 for(let r=0;r<34&&(summits.length<3||yards.length<3);r++)for(let a=-r;a<=r;a++)for(let b=-r;b<=r;b++){
  if(Math.max(Math.abs(a),Math.abs(b))!==r)continue
  if(summits.length<3&&zone(seed,a,b)==='Mountain'){const M=massif(seed,a,b);if(M&&!summits.some(s=>s.M===M))summits.push({M,id:'summit'+M.ai+'_'+M.aj,name:'A snowy summit',x:M.xc,y:M.yc})}
  if(yards.length<3&&zone(seed,a,b)==='Freight yards'&&!yards.some(y=>hypot(y.x-a*B,y.y-b*B)<200)){const o=generate(seed,a,b).items.find(o=>o.type==='terminal'||o.type==='container');if(o)yards.push({id:'yard'+a+'_'+b,name:'The freight yards',x:o.x,y:o.y-12})}
 }
 V.summits=summits.map(({M,...v})=>v);V.yards=yards
 if(cache.size>8)cache.clear();cache.set(seed,V);return V
}
const starfall=seed=>['Orchard gate','Peach Hollow','Twin roads','Vermilion Narrows','The saddle','Salt flats','Radio array','Starfall Basin'].map((name,i)=>{
 const y=[2040,2176,2290,2430,2610,2800,3016,3130][i]
 return {x:northCoast.line(seed,y),y,name,id:'starfall'+i,radius:16}
})
export const TOURS=[
 {id:'hills',name:'The Hills',tod:'golden',weather:'clear'},
 {id:'frontier',name:'Beyond Starfall',tod:'golden',weather:'changing'},
 {id:'starfall',name:'Starfall Run',tod:'golden',weather:'clear'},
 {id:'north',name:'North Coast Run',tod:'noon',weather:'clear'},
 {id:'wild',name:'The Great Outdoors',tod:'golden',weather:'clear'},
 {id:'valley',name:'Living Earth',tod:'golden',weather:'clear'},
 {id:'pass',name:'Cedar to Sea',tod:'golden',weather:'clear'},
 {id:'trip',name:'The Great Road Trip',tod:'golden',weather:'clear'},
 {id:'alpine',name:'Cloudcap Run',tod:'golden',weather:'clear'},
 {id:'coast',name:'Sunset coast tour',say:'Golden hour on Breakwater Run: the cove, the lighthouse, the lookout, the quay',tod:'golden',weather:'clear',pick:V=>['cove','lighthouse','lookout','quay'].map(id=>V.find(v=>v.id===id))},
 {id:'highland',name:'Highland storm run',say:'Up to the snowy summits in a thunderstorm',tod:'cycle',weather:'storm',pick:V=>V.summits},
 {id:'night',name:'Industrial night route',say:'The freight yards\' cranes and terminals, at night',tod:'night',weather:'clear',pick:V=>V.yards}]
// ---- each step (streets.js): a postcard at a view you've come to (each once a run), the tour moved on
export function tourStep(g){
 if(g.end)return
 const all=g.tour?[g.tour.views[g.tour.i]]:views(g.seed)
 g.cards??=new Set
 for(const q of g.players){
  const a=q.car||q.walker;if(!a||q.out)continue
  for(const v of all){
   if(g.tour&&g.tour.views[g.tour.i]?.id!==v.id)continue
   if((g.tour?.id==='frontier'||g.tour?.id==='starfall'||g.tour?.id==='north')&&(!q.car||!['car','bike'].includes(a.p.cls)||v.z&&!a.deck?.pass))continue
   if(g.tour?.id==='hills'&&(!q.car||!['car','bike'].includes(a.p.cls)||v.low&&a.deck))continue
   if(g.tour?.id==='wild'&&(!q.car||!['car','bike'].includes(a.p.cls)))continue
   if(g.tour?.id==='trip'&&(!q.car||!['car','bike'].includes(a.p.cls)||v.deck&&!a.deck?.sound))continue
   if(g.tour?.id==='pass'&&(!q.car||!['car','bike'].includes(a.p.cls)||v.z&&!a.deck?.pass))continue
   if(g.tour)northCoast.followLake(g,a,v)
   if(g.tour?.id==='frontier')followFork(g,a,v)
   if(g.cards.has(v.id)||(v.either?Math.abs(a.x-v.x):hypot(a.x-v.x,a.y-v.y))>(v.radius||(v.z?14:18)))continue
   if(v.z&&Math.abs((a.floor||a.z||0)+0-0)<2&&!a.deck)continue      // (the arch: from up on the Skyway)
   if(v.rest&&a.hp>0){
    a.hp=100;restore(a);g.healed(a,q);g.emit('repair')
    g.award(350,g.tour?.id==='frontier'?'Last Chance · Full repair':g.tour?.id==='north'?'Old mill · Full repair':g.tour?.id==='wild'?'Fern Hollow · Full repair':'Farmhouse Café · Full repair')
   }
   g.cards.add(v.id);g.emit('postcard',{id:v.id,name:v.name,q})
   const T=g.tour
   if(T&&T.views[T.i]?.id===v.id){
    T.i++
    if(T.i>=T.views.length){
     const prize=T.id==='hills'?180:T.id==='frontier'?425:T.id==='starfall'?350:T.id==='north'?250:T.id==='wild'?220:T.id==='trip'?180:T.id==='pass'?110:50
     g.emit('tour',{done:true,tour:T,prize});g.coins+=prize
     g.award(prize*30,T.name+' · $'+prize);g.tour=null
    }
    else g.emit('tour',{next:T.views[T.i],tour:T})
   }
  }
 }
}
// start a scenic drive (main.js: from the pause menu) - false when this world hasn't the places for it
export function startTour(g,id){
 const t=TOURS.find(t=>t.id===id),list=id==='hills'?heights.route(g.seed):id==='frontier'?frontier(g.seed):id==='starfall'?[...passRoute(g.seed),...northCoast.stops(g.seed),...starfall(g.seed)]:id==='north'?[...passRoute(g.seed),...northCoast.stops(g.seed)]:id==='wild'?[...valleyRoute(g.seed).slice(0,8),...wildStops(g.seed,spine)]:id==='valley'?valleyRoute(g.seed):id==='pass'?passRoute(g.seed):id==='trip'?itinerary(g.seed):id==='alpine'?alpineRoute(g.seed):(t?.pick(views(g.seed,id==='coast'))||[]).filter(Boolean)
 if(!t||list.length<2)return false
 // (the views you've already taken this run don't count against it: they're taken again)
 for(const v of list)g.cards?.delete(v.id)
 g.tour={id:t.id,name:t.name,tod:t.tod,weather:t.weather,views:list,i:0}
 g.emit('tour',{next:list[0],tour:g.tour,start:true})
 return true
}
// ---- paint finishes (main.js: the car shop; a.paint over the car's own)
export const FINISHES=[
 {id:'factory',name:'Factory paint',col:null},
 {id:'pearl',name:'Pearl white',col:'#f3efe6',need:'places',n:3,say:'Discover 3 places'},
 {id:'teal',name:'Harbour teal',col:'#1f8a8a',need:'postcards',n:3,say:'Take 3 postcards'},
 {id:'sunset',name:'Sunset orange',col:'#ff7a3d',need:'tours',n:1,say:'Finish a scenic drive'},
 {id:'chrome',name:'Chrome',col:'#cfd5dd',need:'records',n:3,say:'Set 3 road records'},
 {id:'midnight',name:'Midnight blue',col:'#1d2b63',need:'distance',n:25000,say:'Drive 25 km in all'},
 {id:'workshop',name:'Workshop green',col:'#2f6d3a',need:'secret',n:1,say:'Find the hidden workshop'}]
// how far along you are toward a finish (stats: prefs.stats)
export function progressOf(f,stats={}){
 if(!f.need)return 1
 const have=f.need==='records'?Object.keys(stats.roads||{}).length:+stats[f.need]||0
 return Math.min(1,have/f.n)
}
