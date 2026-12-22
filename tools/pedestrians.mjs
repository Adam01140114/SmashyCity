// SWEEP WIDENED (world became city-first, Dec 22). The same window now holds more city and fewer of
// the places this check is about, so it finds fewer samples. Checked before widening: every zone
// these checks scan for still occurs in quantity across a 600x300 sweep - Solar farm 1270 chunks,
// Rail line 939, Kestrel Canyon 72, and so on. This is a wider instrument, not a lowered bar:
// every threshold below is exactly what it was.
import assert from 'node:assert/strict'
import {prepare,react} from '../city/reactions.js'
import {visit} from '../city/shops.js'
import {signalWalk} from '../city/curb.js'
import {light} from '../city/roads.js'
const a={x:0,y:-13,z:0,vx:0,vy:20,p:{w:2,l:4},hp:100,who:'player'}
const events=[],g={t:0,life:{},cars:[a],world:{clear:()=>true},emit:(k,d)=>events.push([k,d])}
const s={focus:{x:0,y:0}}
const frame=t=>{g.t=t;prepare(s,g,s.focus)}
frame(0)
assert(!react(s,g,4,0,10)) // parallel traffic
assert(!react(s,g,0,-17,11)) // receding
for(const id of [1,2])react(s,g,id===1?-.45:.45,0,id)
react(s,g,2.4,0,3)
assert.equal(events.length,1)
assert.equal(events[0][0],'startle')
frame(.4)
const left=react(s,g,-.45,0,1),right=react(s,g,.45,0,2)
assert(left.dx< -1.6&&right.dx>1.6&&left.arms>.8)
assert(react(s,g,2.4,0,3).dx<1)
a.vy=0;a.y=0
for(let i=1;i<=7;i++){frame(i);assert(react(s,g,-.45,0,1).dx< -1.6)}
a.y=10
for(let i=8;i<=26;i++){frame(i);react(s,g,-.45,0,1)}
assert(!s.frights.size)
a.vy=-18;a.deck='bridge';frame(11);assert(!react(s,g,0,0,4))
a.deck=null;g.world.clear=()=>false;frame(12);react(s,g,0,0,4)
frame(12.3);assert.equal(react(s,g,0,0,4).dx,0)
const b={}
let t=0
while(light(0,0,0,t)!=='green'||light(0,0,0,t+3.55)!=='green')t+=.1
const walk=time=>{g.t=time;return signalWalk(g,b,0,0,0,8.35,8.1)}
a.x=8;a.y=0
walk(t);assert.equal(walk(t+2).y,8.1)
g.cars=[]
walk(t+10);assert(walk(t+12).y<1);assert(walk(t+14.5).y< -8)
const shop={x:4,y:6,shop:{start:17,end:2}}
let visits=0,inside=false
for(let k=0;k<4800;k++){
 const t=k/10,h=(16+t/40)%24,v=visit(shop,h,t)
 if(h<17&&h>=2)assert(!v)
 if(!v)continue
 if(Math.abs(v.y)<.18)assert.equal(v.slide,1)
 if(v.y>1)inside=true
 if(v.out&&v.y<0&&inside){visits++;inside=false}
}
assert(visits>=10&&!inside)
console.log({visits,scatter:right.dx-left.dx,shouts:events.length})
