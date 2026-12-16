import assert from 'node:assert/strict'
import {car,move,step} from '../city/physics.js'
import {ride,gearbox,impact,wheelSpray} from '../city/dynamics.js'
for(const model of ['sport','pickup','van','mini','sedan']){
 const a=car(1,'player',model,0,0,0,22)
 const g={gear:1,rpm:900,shift:0,emit(){}}
 for(let i=0;i<480;i++){
  move(a,{gas:i<200?1:0,turn:i<55?1:i<84?-.6:0,hand:i<55,brake:i>200?1:0,lock:true},'road')
  ride(a,step,i===2?.88:0)
  g.shift-=step;gearbox(g,a,step)
  assert(Number.isFinite(a.v+g.rpm+a.spring))
  if(i===55)assert(a.slip>.3)
  if(i===195)assert(a.slip<.1&&g.gear>=2)
 }
 assert(a.v<.5&&g.gear===1&&Math.abs(a.spring)<.001)
}
for(const dir of [-1,1]){
 const a=car(1,'player','sport',0,0,0,23)
 Object.assign(a,{air:.2,z:2,vz:5,jump:{},ctrl:{turn:dir,hand:true}})
 for(let i=0;i<100;i++)ride(a,step,0)
 assert(a.jump.rolled&&Math.abs(a.roll+dir*2*Math.PI)<.001)
 a.air=0;ride(a,step,.9);for(let i=0;i<9;i++)ride(a,step,0);assert(a.roll===0&&a.spring<0)
}
const a=car(1,'player','sport',0,0,0,20)
const g={fx:[],decoration:()=>.5,spray(x,y,col){this.fx.push({x,y,col,vx:0,vy:0})}}
a.surface='gravel';wheelSpray(g,a);assert.equal(g.fx.length,2)
a.hp=30;impact(g,a,{x:-1,y:2},90);assert(a.glass&&a.dent==='LF'&&g.fx.some(f=>f.panel))
console.log('Passed handling, braking, shifts, springs, rolls, gravel and collision checks')
