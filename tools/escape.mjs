import assert from 'node:assert/strict'
import {newHunt,updateHunt,sees,shelter,sweep,intercept,huntLabel,pursuitMusic} from '../city/escape.js'
import {levels,gate} from '../city/traffic.js'
import {closePass} from '../city/motorists.js'
import {World,cityDirectory} from '../city/world.js'
const p={id:5,x:0,y:0,vx:0,vy:24,v:24,z:0,r:1}
const patrol={id:1,x:0,y:-9,z:0,role:'Shadow'}
let open=true,roof=[]
const world={near:()=>roof,clear:()=>open,surface:()=> 'road'}
const g={world,hunt:newHunt(),cars:[p],players:[{car:p}],p,t:0,coins:0,level:3,event:0,award(){},emit(){},slowUntil:-3}
const tick=n=>{for(let i=0;i<n;i++){g.t+=.05;updateHunt(g,[patrol],.05,levels)}}
const s=g.hunt
tick(10);assert.equal(s.phase,'chase')
assert.deepEqual(intercept(g,patrol,p),{x:0,y:48})
closePass(g,p,{x:0,y:8,r:1})
const b={x:2.3,y:0,r:1}
p.v=33;closePass(g,p,b);b.y=5;closePass(g,p,b)
assert(g.slowUntil>g.t)
open=false;p.x=19;tick(35)
assert.equal(s.phase,'search');assert.equal(s.x,0)
const aim=sweep(s,patrol,g.t)
p.x=120;assert.deepEqual(sweep(s,patrol,g.t),aim)
tick(3);assert(s.outside)
open=true;p.x=0;tick(5);assert.equal(s.phase,'chase')
assert.equal(g.coins,3)
open=false;p.x=25;tick(36)
assert.equal(s.phase,'search')
roof=[{type:'troof',x:p.x,y:0,w:15,l:8,z0:6.2}]
p.v=0;p.id=7;tick(8)
assert(s.swap);assert.equal(s.hidden,'Tunnel')
assert.match(huntLabel(s,g.t),/Car swap/)
tick(70);assert.equal(s.phase,'free');assert.equal(g.level,2)
assert.equal(g.coins,53);assert.equal(s.wins,1)
open=true;p.x=0;tick(100);assert.equal(s.phase,'free');assert.equal(g.coins,53)
tick(115);assert.equal(s.phase,'chase')
assert(!sees(g,{...patrol,z:4},p,'Garage'))
assert(!sees(g,patrol,{...p,inside:{}},'Indoors'))
for(const count of [0,2]){
 const test={...g,hunt:newHunt(),level:count,players:Array(count).fill({car:p})}
 updateHunt(test,[patrol],.05,levels);assert.equal(test.hunt.phase,'patrol')
}
for(const phase of ['chase','search','free']){
 let notes=0
 for(let i=0;i<16;i++)pursuitMusic({phase,left:2},i,4,hz=>{assert(hz>0);notes++})
 assert(notes>0)
}
const w=new World(413),pin=cityDirectory(413).find(p=>p.kind==='parkade')
w.stream(pin.x,pin.y)
const o=w.at(pin.x,pin.y).items.find(o=>o.type==='garage')
assert.equal(shelter(w,{x:o.x,y:o.y,z:3.4,G:o.g}),'Garage')
assert.equal(shelter(w,{x:o.x,y:o.y,z:10.2,G:o.g}),'')
for(const sign of [-1,1]){
 const road={...g,level:3,world:{...world,at:()=>({items:[]}),place(){}},p:{...p,x:0,y:20,a:sign>0?0:Math.PI,v:22,vy:22*sign},round:0}
 assert(gate(road));assert.equal(Math.sign(road.barrier.parts[0].x),sign)
}
console.log('Pursuit, re-acquisition, rewards, garage floors, directional roadblocks, score and music passed')

// Brief occlusion still advances search time without back-to-back radio calls.
const calls=[]
g.emit=(kind,d)=>{if(kind==='dispatch')calls.push(d.text)}
g.hunt=newHunt();roof=[];p.x=0;open=true;tick(6)
open=false;tick(36);assert.equal(g.hunt.phase,'search')
open=true;tick(6);assert.equal(g.hunt.phase,'chase')
assert.equal(calls.length,0)
open=false;tick(58);open=true;tick(6)
assert.equal(calls.length,2)
open=false;tick(58);open=true;tick(6)
assert.equal(calls.length,2)
