import {skyHeight} from './skyway.js'
import {skyColumn,skyX,mix,region} from './region.js'
import {ground} from './terrain.js'
import {bwStep,bwLife} from './breakwater.js'
import {recordsStep,postsNear,recordKey} from './records.js'

// Time trials are public streets. Anyone can enter by driving through the first gate.
export function challenge(seed){
  const plan=region(seed)
  const side=plan.kind===0?-1:plan.side
  const width=side*48*(2+plan.phase%2)
  const top=48*(5+plan.phase%3)
  return {name:plan.name, gates:[[0,84],[0,top],[width,top],[width,96],[0,96]],
    limit:Math.ceil((top*2+Math.abs(width)*2-180)/17)+6}
}
const checks=[68,168,240,312,412]
export function skyGate(run){
  return checks[run.dir<0?checks.length-1-run.index:run.index]
}
function sprint(g,q){
  const run=g.skyRun,a=q.car
  if(run.index&&run.driver!==q.idx)return
  if(run.index&&(g.t>run.until||!a||q.out||!a.deck?.sky&&a.z<.3)){
    run.index=0;run.driver=null
    g.emit('dispatch',{text:'Skyway · Re-enter from either end'})
    return
  }
  if(!a?.deck?.sky||a.v<3||q.out||!['car','bike'].includes(a.p.cls))return
  if(!run.index)run.dir=a.vy>0?1:-1
  if(a.vy*run.dir<1||Math.abs(a.y-skyGate(run))>3)return
  if(!run.index){run.driver=q.idx;run.until=g.t+22}
  run.index++
  g.emit('coin')
  if(run.index===checks.length){
    const time=22+g.t-run.until,record=!run.best||time<run.best
    if(record){run.best=time;g.coins+=45;g.award(1200,'Skyway · $45')}
    // (kept like the road records - records.js - for this world, this way, this kind of car)
    {g.roads??={};const k=recordKey(g.seed,{id:'skyway',rev:1},run.dir,a);if(!g.roads[k]||time<g.roads[k]){g.roads[k]=+time.toFixed(2);g.emit('record',{key:k,time})}}
    g.emit('dispatch',{text:(record?'Skyway best':'Skyway')+' · '+time.toFixed(2)+'s'+(record?' · $45':'')})
    run.index=0;run.driver=null
  }
}
export function streetStep(g,h){
  if(g.end)return
  bwStep(g)
  recordsStep(g)
  const race=g.race
  for(const q of g.players){
    sprint(g,q)
    const a=q.car
    if(!g.tour&&!g.skyHint&&a&&a.y>10&&a.y<31&&Math.abs(a.x)<9&&a.vy>0){
      g.skyHint=true
      g.emit('dispatch',{text:'Skyway '+(skyColumn(g.seed)>0?'→ Right':'← Left')+' at first junction'})
    }
    if(!a||q.out||a.deck||!['car','bike'].includes(a.p.cls))continue
    const b=g.world.at(a.x,a.y)
    if(!b)continue
    if(!g.tour&&!g.introduced&&Math.abs(a.x)<20&&a.y>56&&a.y<85){
      g.introduced=true
      g.emit('dispatch',{text:race.name+' · Follow the cyan gates'})
    }
    if(b.landmark&&!g.found.has(b.landmark)&&Math.hypot(a.x-b.x-24,a.y-b.y-24)<23){
      g.found.add(b.landmark)
      g.coins+=6
      g.award(180,'Discovered '+b.landmark+' · $6')
    }
    if(a.v>11&&a.drift>3&&!a.z){
      q.slide=(q.slide||0)+h
      if(q.slide>.55&&!q.driftScored){
        q.driftScored=true
        g.award(110,'Drift')
      }
    }else{q.slide=0;q.driftScored=false}
    if(race.done||race.driver!=null&&race.driver!==q.idx)continue
    const [x,y]=race.gates[race.index]
    if(Math.hypot(a.x-x,a.y-y)>8||a.v<3)continue
    if(!race.index){race.driver=q.idx;race.until=g.t+race.limit}
    race.index++
    if(race.index===race.gates.length){
      race.done=true
      g.coins+=60
      g.award(1500,'Circuit complete · $60')
      g.breath=Math.max(5,g.breath)
    }else g.award(90,'Gate '+race.index+' / '+race.gates.length)
    g.emit('coin')
  }
  if(!race.done&&race.index&&g.t>race.until){
    race.index=0;race.driver=null
    g.emit('dispatch',{text:'Time up · Cross the start to retry'})
  }
}

// One shared draw call for street life, shadows, gate lights and small district details.
export class Streets {
  constructor(scene){
    const T=window.THREE
    this.mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),1800)
    this.mesh.frustumCulled=false
    this.matrix=new T.Object3D()
    this.color=new T.Color()
    scene.add(this.mesh)
  }
  box(x,y,z,w,l,h,color,yaw=0){
    if(this.count>=1800)return
    const m=this.matrix
    m.position.set(x,z,-y)
    m.scale.set(w,h,l)
    m.rotation.y=yaw
    m.updateMatrix()
    this.mesh.setMatrixAt(this.count,m.matrix)
    this.mesh.setColorAt(this.count++,this.color.set(color).convertSRGBToLinear())
  }
  draw(g,focus){
    this.count=0
    const t=g.t,seed=g.seed,race=g.race
    const run=g.skyRun
    for(const y of run.index?[skyGate(run)]:[68,412]){
      const x=skyX(seed,y)
      if(Math.hypot(focus.x-x,focus.y-y)>155)continue
      const z=skyHeight(seed,y)
      for(const s of [-1,1]){
        this.box(x+s*7.2,y,z+2.2,.34,.36,4.4,0x33253e)
        for(let k=0;k<4;k++)this.box(x+s*7.2,y,z+.8+k,.42,.42,.68,0xffad26)
        this.box(x+s*5.8,y,z+4.35,3.1,.38,.25,0xffbd32)
      }
    }
    if(!race.done){
      const [x,y]=race.gates[race.index]
      const [px,py]=race.gates[race.index-1]||[0,0]
      const vertical=x===px
      for(const side of [-1,1]){
        const u=x+(vertical?5.6*side:0),v=y+(vertical?0:5.6*side)
        const z=ground(seed,u,v)
        this.box(u,v,z+1.65,.28,.28,3.3,0x125070)
        for(let i=0;i<3;i++)this.box(u,v,z+.8+i, .48,.48,.53,0x36f9ff)
      }
      this.box(x,y,ground(seed,x,y)+4.8+.22*Math.sin(t*4),1,1,1,0x27f5ff,t*2)
    }
    for(const a of g.cars){
      if(!(a.stopUntil>t)||a.hp<=0)continue
      const z=ground(seed,a.x,a.y)
      const s=Math.sin(a.a),c=Math.cos(a.a)
      if(Math.sin(t*9)>0)for(const side of [-1,1]){
        this.box(a.x-s*a.ext+c*side*.76,a.y-c*a.ext-s*side*.76,z+1.22,.28,.28,.25,0xffac13)
      }
      if(!a.delivery)this.box(a.x+s,a.y+c,z+1.6+t%1,.45,.45,.55,0xb3b6bc)
    }
    for(const b of g.world.chunks.values()){
      const x=b.x+24,y=b.y+24
      if(Math.hypot(focus.x-x,focus.y-y)>183||b.hw||b.hw2||b.lake)continue
      const n=mix(seed,b.i,b.j),time=t+n%100
      if(b.coast){
        const v=y+14*Math.sin(time*.32)
        this.box(x+2.5,v,.36,1.7,3.6,.53,0xfffaf0)
        this.box(x+2.5,v,.73,1.32,2,.38,0x17799e)
        this.box(x+2.5,v,1.1,1.45,1.65,.19,0xff764b)
        for(let k=0;k<3;k++)this.box(x+2.5,v-(2+k)*Math.cos(time*.32),.13,1.6+k*.45,.18,.05,0xc1f6ff)
      }
      if(b.landmark==='terminal'){
        const u=x+Math.sin(time*.52)*10,v=y-1.5,z=ground(seed,u,v)
        this.box(u,v,z+.55,2,1.35,1,0xffaf1d)
        this.box(u,v,z+1.4,1.2,1.15,.8,0x284358)
        this.box(u+1,v,z+1.15,.15,1.3,2.3,0x34394b)
        this.box(u+1.8,v,z+.85+.5*Math.sin(time),1.3,1.3,1.1,0xc6975b)
        for(const dx of [-.65,.65])this.box(u+dx,v,z+.31,.55,1.54,.62,0x283044)
      }
      if(b.landmark==='market'){
        for(let k=0;k<6;k++)this.person(g,x+(k%2?7:-7),y+11*Math.sin(time*.13+k),time*.13+k,n+k)
      }
      if(b.rural||b.over?.rb.length||b.landmark)continue
      if(!b.coast)for(let k=0;k<2;k++){
        const phase=time*.125+k*2.3
        const u=x+Math.sin(phase)*13,v=b.y+7.28+k*.23
        this.person(g,u,v,phase,n+k)
      }
      if(b.coast)for(let k=0;k<2;k++)this.person(g,b.x+8.9,y+Math.sin(time*.13+k*2)*12,time*.13+k*2,n+k)
    }
    bwLife(this,g,focus)
    // the road records' start posts (records.js): chequered, each side of the road at both its ends
    for(const [x,y,yaw] of postsNear(seed,focus.x,focus.y)){const z=ground(seed,x,y);for(let k=0;k<6;k++)this.box(x,y,z+k*.4+.2,.3,.3,.4,k%2?0x1b1b22:0xffffff,yaw);this.box(x,y,z+2.55,.5,.5,.18,0xffd23f,yaw)}
    this.mesh.count=this.count
    this.mesh.instanceMatrix.needsUpdate=true
    if(this.mesh.instanceColor)this.mesh.instanceColor.needsUpdate=true
  }
  person(g,x,y,phase,n){
    let gap=10
    for(const a of g.cars)if(a.v>8&&a.z<2)gap=Math.min(gap,Math.hypot(a.x-x,a.y-y))
    y+=1.3*Math.max(0,Math.min(1,(10-gap)/6))
    const z=ground(g.seed,x,y),step=Math.sin(phase*40)*.18
    const shirt=[0xe45061,0x39bbc2,0xefe4ca,0x7363ba,0xffaf2b][n%5]
    this.box(x+.15,y-.14,z+.036,.76,.5,.055,0x626572)
    for(const s of [-1,1])this.box(x+s*step,y+s*.12,z+.28,.21,.19,.55,0x263751)
    this.box(x,y,z+.83,.42,.48,.68,shirt)
    this.box(x,y,z+1.37,.42,.43,.44,n%2?0xc48861:0xffcf9e)
    this.box(x,y,z+1.6,.46,.46,.17,0x473744)
  }
}
