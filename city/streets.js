import {drawRocks} from './runoff.js'
import {shirtOf} from './places.js'
import {drawSites,footPath} from './aftermath.js'
import {prepare,react,struck} from './reactions.js'
import {shopLife} from './shops.js'
import {crowds,sidewalks} from './curb.js'
import {signalLights} from './discovery.js'
import * as northCoast from './scenic.js'
import {cityDetails} from "./metro.js"
import {offset} from './wilds.js'
import {lamps} from './motorists.js'
import {eventArt,eventsStep,skyScene} from './happenings.js'
import {cityLife,routine} from './civic.js'
import {bend,cascade,fieldLife} from './earth.js'
import {glasswaterFalls} from './glasswater.js'
import {verge} from './finish.js'
import {blockArt,wildlife,emergencyArt} from './rhythm.js'
import {channel} from './roadtrip.js'
import {blockLife} from './neighborhood.js'
import {duel,elevation,gateAngle} from './underground.js'
import {transit,streetLife} from './living.js'
import {nightCrowd} from './nightlife.js'
import {raceStep,paceCar} from './midnight.js'
import {outdoors} from './outdoors.js'
import {skyHeight} from './skyway.js'
import {skyX,mix} from './region.js'
import {ground} from './terrain.js'
import {bwStep,bwLife} from './breakwater.js'
import {recordsStep,postsNear,recordKey} from './records.js'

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
  if(g.tour?.id==='trip')return
  eventsStep(g)
  if(g.players.length===1&&g.players[0].walker){
   const a=g.players[0].walker
   if(a.x>1107&&a.x<1117||a.x>2125&&a.x<2135){
    const x=a.x<1500?1112:2130,key='hike'+x
    if(!g.cards.has(key)){
     const y=bend(g.seed,x)+offset(g.seed,x)*.5
     if(Math.hypot(a.x-x,a.y-y)<3){
      g.cards.add(key);g.coins+=30;g.award(450,'Trail cache · $30')
     }
    }
   }
  }
  recordsStep(g)
  if(g.midnight){g.race.ug?duel(g,h):raceStep(g);return}
  if(g.life?.job)return
  for(const q of g.players){
    if(!g.tour)sprint(g,q)
    const a=q.car
    if(!a||q.out||a.deck||!['car','bike'].includes(a.p.cls))continue
    const b=g.world.at(a.x,a.y)
    if(!b)continue
    if(!b.secret&&b.landmark&&!g.found.has(b.landmark)&&Math.hypot(a.x-b.x-24,a.y-b.y-24)<23){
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
  }
}

// How many boxes the street-life batch can hold in one sweep. Named rather than written out in four
// places, because tools/drawbudget.mjs reads it: the instance buffer is this many slots wide and the
// bytes handed to the GPU each frame used to be all of them however few were in use.
export const SLOTS=5200
// How far past the edge of a view street life still has to be made. A chunk is 48 m square and every
// distance test below measures to its CENTRE, so a chunk whose centre is this far out can still have
// its nearest corner exactly on the edge of the picture. Anything tighter pops in.
const CHUNK_REACH=34
// How far a person's drawing reaches past their own feet on the ground, toward the camera - the
// arithmetic is beside the test in person(). Twice the measured 3.1 m, and tools/sightsweep.mjs is
// what holds it to being enough.
const FIGURE_REACH=6
// One shared draw call for street life, shadows, gate lights and small district details.
export class Streets {
  constructor(scene){
    const T=window.THREE
    this.mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),SLOTS)
    this.mesh.frustumCulled=false
    // instanceColor is normally made the first time setColorAt is called. box() writes the colour
    // array itself, so it has to exist before the first render or the material compiles without
    // USE_INSTANCING_COLOR and every box comes out white.
    this.mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(SLOTS*3),3)
    this.matrix=new T.Object3D()
    this.color=new T.Color()
    this.count=0
    this.tints=new Map()
    // THE TWO MARGINS, ON THE INSTANCE RATHER THAN IN THE MODULE, AND NOT FOR TIDINESS. A check that
    // can only compare the sweep with ITSELF cannot see a margin that is too small, because both
    // halves of the comparison use it: tools/sightsweep.mjs was mutation tested with CHUNK_REACH cut
    // to 10 and FIGURE_REACH cut to 0 and came back GREEN on both, which is AUDIT.md's "the check
    // that could not fail on three of its own fixes" exactly. So the check turns them off - a
    // reference sweep with every chunk and every figure in it - and compares the shipped sweep
    // against that. Nothing in the game writes these; the defaults are the module's own constants.
    this.chunkReach=CHUNK_REACH
    this.figReach=FIGURE_REACH
    scene.add(this.mesh)
  }
  // THE PER-BOX WRITE, DONE BY HAND. This used to pose an Object3D and let three.js work out the
  // matrix: position.set, scale.set, rotation.y, updateMatrix. That is four trigonometric calls for
  // the Euler -> quaternion conversion and a full 3x3 compose, for a box that can only ever turn
  // about one axis - and it ran 40,000 times a second in a phone-like frame (measured: 3,300 boxes a
  // sweep at 12 frames a second).
  //
  // The matrix for "scale (w,h,l), turn yaw about Y, move to (x,z,-y)" is sparse and known, so it is
  // written straight into the instance buffer, and every one of the sixteen numbers is what
  // Object3D.updateMatrix produced - tools/drawbudget.mjs puts 4,000 real boxes through both and
  // compares them, and the answer is 0 different.
  //
  // The half-angle form is kept rather than cos(yaw) and sin(yaw) because 1-2*sin(yaw/2)^2 and
  // Math.cos(yaw) are not the same double, and it costs the same two trigonometric calls either way.
  // HONESTLY: at float32, which is what the instance buffer holds, the two round to the same number -
  // swapping to Math.cos(yaw) was tried as a mutation and the check stayed green, correctly, because
  // it changes no pixel. So this is belt and braces rather than the thing that makes it safe. What
  // makes it safe is the comparison, and that one does go red: turning the off-diagonal's sign round
  // gives 3,000 differences of 4,000, and taking the depth scale from the height gives 2,975.
  //
  // The colour went through Color.set() and convertSRGBToLinear() per box - a string parse for the
  // ones that are strings, and three Math.pow for all of them. The palette is a few hundred values
  // and it is the same ones every frame, so it is worked out once per distinct colour, by the real
  // three.js code, and kept. Measured interleaved in one page, 62,400 boxes a run, nine runs each:
  // 4.2-8.0 ms before, 1.2-1.5 ms after - 71 ns a box down to 21 ns.
  box(x,y,z,w,l,h,color,yaw=0){
    const i=this.count
    if(i>=SLOTS)return
    const a=this.mesh.instanceMatrix.array,o=i*16
    if(yaw){
      const c2=Math.cos(yaw*.5),s2=Math.sin(yaw*.5),y2=s2+s2,yy=s2*y2,wy=c2*y2,cc=1-yy
      a[o]=cc*w;a[o+1]=0;a[o+2]=-wy*w;a[o+3]=0
      a[o+4]=0;a[o+5]=h;a[o+6]=0;a[o+7]=0
      a[o+8]=wy*l;a[o+9]=0;a[o+10]=cc*l;a[o+11]=0
    }else{
      a[o]=w;a[o+1]=0;a[o+2]=0;a[o+3]=0
      a[o+4]=0;a[o+5]=h;a[o+6]=0;a[o+7]=0
      a[o+8]=0;a[o+9]=0;a[o+10]=l;a[o+11]=0
    }
    a[o+12]=x;a[o+13]=z;a[o+14]=-y;a[o+15]=1
    let t=this.tints.get(color)
    if(t===undefined){
      // the real conversion, once: whatever three.js makes of this value is what gets stored
      const k=this.color.set(color).convertSRGBToLinear()
      t=[k.r,k.g,k.b]
      if(this.tints.size>=4096)this.tints.clear()
      this.tints.set(color,t)
    }
    const c=this.mesh.instanceColor.array,p=i*3
    c[p]=t[0];c[p+1]=t[1];c[p+2]=t[2]
    this.count=i+1
  }
  // reach: how far the view being drawn actually SEES on the ground - third.js `drive()` works it
  // out from the very frustum being drawn and hands it to sync() as `sight`. It is NOT the radius
  // chunk meshes are built to: that one carries six tenths of a chunk of prefetch on top, because a
  // mesh takes frames to build, and street life - rebuilt from the clock and the chunk's hash every
  // frame - has nothing to build and needs none of it. Handing the mesh radius to this sweep swept
  // 114.9 m round a 52.1 m picture and built 80% of its boxes off screen; the note in drive() has
  // the counts. Street life used to be made to fixed radii - 183 m to
  // collect the chunks, 125 for the fairs and markets, 132 for the block art, 128 for the shop fronts
  // - whatever the camera could see. In the default driving view it sees 43 m of ground (reach is
  // 72 m: the corners of the picture plus six tenths of a chunk), so the markets were being built for
  // a circle nine times the area that is on screen. The chase camera reaches 264 m and is not touched
  // by this, which is the point of taking the number from the camera instead of choosing one.
  //
  // CHUNK_REACH is why this cannot pop: every test below measures to a chunk's centre, and a chunk
  // reaches 34 m past its own centre, so a chunk kept at reach+34 still has its far corner outside
  // the picture. Robert: "i never wanna see cars spawning out of thin air right in front of me".
  draw(g,focus,sky,reach=1e4){
    this.sky=sky||{};this.focus=focus
    this.count=0
    // What this view SEES, and what the CHUNK sweep keeps. A chunk is kept out to the sight plus a
    // chunk's half-diagonal because the chunk tests measure to a chunk's centre; a FIGURE is drawn
    // only if the figure itself can be in the picture, which is a tighter question and is asked in
    // person() below.
    this.sight=Math.max(0,reach)
    this.reach=this.sight+this.chunkReach
    prepare(this,g,focus)
    skyScene(this,g,focus)
    drawRocks(this,g,focus,ground)
    if(g.legend){
     const {car:a,l}=g.legend,z=ground(g.seed,a.x,a.y)+a.z+3.35
     for(const side of [-1,1])for(let k=0;k<3;k++)
      this.box(a.x+side*k*.27,a.y,z+k*.26,.33,.35,.28,l.color)
     const j=g.life.job
     if(j?.kind==='legend'){
      const p=j.points.at(-1)
      if(Math.abs(p.y-focus.y)<125){
       const width=j.r.i===2?4:6
       for(const side of [-1,1])this.box(p.x+side*width,p.y,ground(g.seed,p.x,p.y)+3,.22,.22,6,l.color)
       for(let k=-width*2;k<width*2;k++)for(let row=0;row<2;row++)
        this.box(p.x+k*.5+.25,p.y,ground(g.seed,p.x,p.y)+5.5+row*.5,.5,.32,.5,(k+row)%2?0x142036:0xffffff)
      }
     }
    }
    // Reuse the street batch for the lamps, including the center brake light.
    for(const a of g.cars){
     if(a.p.cls!=='car'||a.flip||Math.abs(a.x-focus.x)>93||Math.abs(a.y-focus.y)>93)continue
     const side=lamps(a,g.t),braking=!a.parked&&a.brake>.2&&a.hp>0
     if(!side&&!braking)continue
     const sn=Math.sin(a.a),cs=Math.cos(a.a),{l,w,kind}=a.p,L=l*.5+.155
     const z=(a.G??ground(g.seed,a.x,a.y))+a.z+(kind==='truck'?.84:kind==='van'?.71:.65)
     const pitch=Math.sin((a.pitch||0)+(a.tpitch||0))*L
     if(braking)this.box(a.x-sn*L,a.y-cs*L,z-pitch+.16,w*.34,.075,.095,0xff3438,-a.a)
     for(let dir=-1;dir<=1;dir+=2){
      const u=dir*w*.34,blink=side===2||side===dir
      if(blink||braking)this.box(a.x-sn*L+cs*u,a.y-cs*L-sn*u,z-pitch,w*.23,.09,.18,blink?0xffaf16:0xff5352,-a.a)
      if(blink)this.box(a.x+sn*L+cs*u,a.y+cs*L-sn*u,z+pitch,w*.19,.09,.18,0xffaf16,-a.a)
     }
    }
    // Short-lived droplets sampled behind the two tires. Bounded by
    // distance and speed, no physics bodies or per-frame particle allocation.
    if((this.sky.rain>.08||this.sky.wet>.16)&&!this.sky.reduce){
     for(const a of g.cars){
      if(a.p.cls!=='car'||a.v<6||a.hp<=0||a.parked||a.z>.24||a.deck||Math.hypot(a.x-focus.x,a.y-focus.y)>44)continue
      if(!['road','bridge'].includes(g.world.surface(a.x,a.y)))continue
      const v=Math.min(1,(a.v-6)/26),sn=Math.sin(a.a),cs=Math.cos(a.a)
      const depth=Math.ceil((3+v*7)*Math.max(this.sky.rain,this.sky.wet*.65||0)),base=ground(g.seed,a.x,a.y)
      for(const side of [-1,1])for(let i=0;i<depth;i++){
       const q=(g.t*3.6+i*.618+a.id*.31+side*.17+2)%1
       const back=.42*a.p.l+q*(1.4+v*3.1)
       const out=side*(a.p.w*.44+q*(.5+.5*Math.sin(i*6.8+a.id)))
       const size=(1-q)*(.045+v*.076)
       this.box(a.x+cs*out-sn*back,a.y-sn*out-cs*back,base+.08+q*(1-q)*(1.2+v*1.8)*(.68+.32*Math.sin(i*4)),size,size*2.3,size,i%3?0x9bb7c7:0xdeeff5,-a.a)
      }
     }
    }
    for(const a of g.cars)if(a.find&&a.parked&&a.hp>0&&Math.hypot(a.x-focus.x,a.y-focus.y)<88){
     const z=ground(g.seed,a.x,a.y)+2.7+.17*Math.sin(g.t*3)
     for(let i=0;i<3;i++)this.box(a.x,a.y,z+i*.24,.28+i*.34,.28+i*.34,.2,0xffbd2b,g.t)
    }
    cascade(this,g,focus,ground)
    glasswaterFalls(this,g,focus,ground)
    emergencyArt(this,g,ground)
    transit(this,g,focus,ground)
    drawSites(g.world,g.t,focus,(x,y,z,...args)=>this.box(x,y,ground(g.seed,x,y)+z,...args),this.sky.reduce)
    for(const a of g.cars){
      if(a.who!=='traffic'||!(a.nextFare>g.t)||a.v>1||a.stopUntil<=g.t||a.hp<=0||a.deck)continue
      const side=Math.cos(a.a),back=Math.sin(a.a)
      for(let k=0;k<(a.model==='bus'?3:1);k++){
       const gap=2.2+Math.max(0,a.stopUntil-g.t-1)*.55
       this.person(g,a.x+gap*side+k*back,a.y-gap*back+k*side,g.t*.23,a.id+k,.5)
      }
    }
    const t=g.t,seed=g.seed,race=g.race
    if(focus.deck?.sound){
     const Y=channel(seed)
     for(const side of [-1,1]){
      const x=24+side*284
      if(Math.abs(focus.x-x)>125)continue
      // A dotted diagonal across the shared apron leads to the scenic exit.
      for(let i=-4;i<=4;i++){
       this.box(x+i*5*side,Y-6.5+i*1.6,8.12,2.6,.34,.06,0x64efef,side*.31)
      }
     }
    }
    if(g.tour?.id==='trip'){
     const v=g.tour.views[g.tour.i],{x,y}=v
     if(!v.deck&&Math.hypot(x-focus.x,y-focus.y)<130){
      const z=ground(seed,x,y)+4.2+Math.sin(t*3)*.22
      for(let k=0;k<4;k++)this.box(x,y,z+k*.38,.45+k*.6,.45+k*.6,.3,k%2?0xfff8cd:0xff9f21,t*.85)
     }
    }
    if(g.tour?.id==="frontier"||g.tour?.id==="starfall"||g.tour?.id==="north"||g.tour?.id==="pass"||g.tour?.id==="valley"||g.tour?.id==="wild"){
      const {x,y}=g.tour.views[g.tour.i],h=Math.abs(y-648)<48?34:ground(seed,x,y)
      if(Math.hypot(x-focus.x,y-focus.y)<140)for(let k=0;k<4;k++)
       this.box(x,y,h+4+k*.35+Math.sin(t*3)*.18,.44+k*.49,.44+k*.49,.29,k%2?0xfff3cb:0xffa92b,t)
    }
    if(g.tour?.id==="alpine"){
      const {x,y}=g.tour.views[g.tour.i],h=ground(seed,x,y)
      for(const side of [-1,1])for(let j=0;j<4;j++)this.box(x+side*(1.8-j*.5),y,h+5-j*.4+.25*Math.sin(t*4),.58,.58,.46,0xffb52e)
    }
    const run=g.skyRun
    for(const y of g.midnight||g.tour||g.life?.job?[]:run.index?[skyGate(run)]:[68,412]){
      const x=skyX(seed,y)
      if(Math.hypot(focus.x-x,focus.y-y)>155)continue
      const z=skyHeight(seed,y)
      for(const s of [-1,1]){
        this.box(x+s*7.2,y,z+2.2,.34,.36,4.4,0x33253e)
        for(let k=0;k<4;k++)this.box(x+s*7.2,y,z+.8+k,.42,.42,.68,0xffad26)
        this.box(x+s*5.8,y,z+4.35,3.1,.38,.25,0xffbd32)
      }
    }
    if(race.ug&&!race.done){
      for(const b of race.cars){
       const z=elevation(seed,race,b.x,b.y)
       for(const s of [-1,1])this.box(b.x+s*Math.cos(b.a),b.y-s*Math.sin(b.a),z+.11,.18,4,.09,race.color,-b.a)
       if(b===race.cars[0])for(let j=0;j<3;j++)this.box(b.x,b.y,z+2.4+j*.22+.1*Math.sin(t*5),.32+j*.36,.32+j*.36,.2,race.color,t)
       else this.person(g,b.x+Math.cos(b.a)*1.6,b.y-Math.sin(b.a)*1.6,t*.13,-b.id,.2,0,b.z)
      }
    }
    if(!race.ug&&g.midnight&&race.index&&!race.done){
      const {x,y,a}=paceCar(race,t),z=ground(seed,x,y)+.16
      const S=Math.sin(a),C=Math.cos(a)
      const ghost=(u,v,h,w,l,d,col)=>this.box(x+C*u+S*v,y-S*u+C*v,z+h,w,l,d,col,-a)
      ghost(0,0,.53,2,4.3,.56,0x12ace7)
      ghost(0,-.2,1.06,1.72,2.14,.65,0x126997)
      ghost(0,-.2,1.41,1.74,2.16,.09,0xafffff)
      for(const side of [-1,1]){
       for(const end of [-1,1])ghost(side*.94,end*1.36,.29,.34,.76,.64,0x133453)
       ghost(side*.74,-2.16,.61,.48,.08,.16,0xcaffff)
       ghost(side*.91,-3.45,.08,.14,2.55,.06,0x35ffff)
      }
    }
    if(g.midnight&&!race.done){
      const [x,y]=race.gates[race.index]
      const [px,py]=race.gates[race.index-1]||[0,0]
      const vertical=race.ug?!race.index||Math.abs(y-py)>=Math.abs(x-px):g.midnight&&!race.index?!race.stage:x===px
      const road=(u,v)=>race.ug?elevation(seed,race,u,v):ground(seed,u,v)
      const yaw=race.ug?gateAngle(race):vertical?0:Math.PI/2
      const c=Math.cos(yaw),s=Math.sin(yaw)
      for(const side of [-1,1]){
        const u=x+c*5.6*side,v=y-s*5.6*side
        const z=race.ug?road(x,y):road(u,v)
        this.box(u,v,z+1.65,.28,.28,3.3,0x125070)
        for(let i=0;i<3;i++)this.box(u,v,z+.8+i, .48,.48,.53,g.midnight?0xff3a92:0x36f9ff)
      }
      if(g.midnight){
       const z=road(x,y)
       if(race.ug){
        // Bright directional chevrons visible before committing to a turn.
        const next=race.gates[race.index+1]
        if(next){
         const a=Math.atan2(next[0]-x,next[1]-y),C=Math.cos(a),S=Math.sin(a)
         for(let j=0;j<3;j++)for(const side of [-1,1]){
          const u=x+S*(j*2+2)+C*side*.64,v=y+C*(j*2+2)-S*side*.64
          this.box(u,v,road(u,v)+.19,1.65,.22,.13,race.color,-a-side*.59)
         }
        }
       }
       for(let j=-5;j<=5;j++){
        this.box(x+c*j,y-s*j,z+3.5,1,.28,.21,j%2?0xff3a92:0xffd7f5,-yaw)
       }
      }
      this.box(x,y,road(x,y)+4.8+.22*Math.sin(t*4),1,1,1,g.midnight?0xff439d:0x27f5ff,t*2)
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
    // every radius below, held to what this view can actually see (draw's note on `reach`)
    const V=this.reach
    const rNear=Math.min(183,V),rShop=Math.min(128,V),rWalk=Math.min(86,V),rCrowd=Math.min(96,V)
    const rFair=Math.min(125,V),rCity=Math.min(109,V),rArt=Math.min(132,V),rBlock=Math.min(112,V)
    const nearby=[]
    for(const b of g.world.chunks.values()){
      const d=Math.hypot(b.x+24-focus.x,b.y+24-focus.y)
      if(d<=rNear)nearby.push({b,d})
    }
    nearby.sort((a,b)=>a.d-b.d)
    for(const {b,d} of nearby)if(d<rShop)shopLife(this,g,b)
    const budget=this.count+1730
    for(const {b,d} of nearby)if(d<=rWalk&&this.count<budget-630)sidewalks(this,g,b,d)
    for(const {b,d} of nearby){
      if(d>rCrowd||this.count>=budget)break
      crowds(this,g,b,d)
    }
    for(const {b,d} of nearby){
      const x=b.x+24,y=b.y+24
      if(b.lake&&b.zone==="Open ocean"&&!b.lake.island&&b.lake.ci===1&&b.lake.cj===1)fieldLife(this,g,b,mix(seed,b.i,b.j),Math.hypot(focus.x-x,focus.y-y),ground)
      // EVERY ANIMAL ON THE WATER WAS BEING THROWN AWAY HERE, AND NOTHING COULD SEE IT.
      //
      // `eventArt` is eight lines down, and it is the one painter in this loop that is about things
      // ON water: the ducks on the lake, the pod of dolphins in the Sound, and now the ten animals of
      // city/fauna-sea.js. Both of these `continue`s stand in front of it, so for every chunk of
      // Lake, The Sound and Open ocean - 1,433 chunks of seed 413, all of them 100% `b.lake` - and
      // every chunk of the north coast, THE PAINTER WAS NEVER CALLED. Not throttled, not culled:
      // never asked. Measured in the running game: nine of nine lake chunks round the player gated,
      // and a photograph of a lake with a dock, parasols, two boats and not one duck on the water.
      //
      // tools/ducks.mjs and tools/dolphins.mjs have both been green throughout, and they could not
      // have been anything else: each calls eventArt() DIRECTLY and so starts on the far side of the
      // gate that was deleting its animal. That is AUDIT.md's "a feature can be complete and still
      // never be reached", and it is why neither of them is evidence that anything is on the water.
      //
      // The fix is to let the water and the north coast have that one call rather than to unpick the
      // `continue`s - everything else below them really is about land, and a lake has no verge, no
      // block and no kerb. Same distance and same box budget the land gets, so it costs a water chunk
      // exactly what it costs a field.
      if(b.hw||b.hw2||b.lake){
       if(b.lake&&d<rFair&&this.count<4100)eventArt(this,g,b,mix(seed,b.i,b.j),ground)
       continue
      }
      const n=mix(seed,b.i,b.j),time=t+n%100
      if(b.secret&&this.count<3950)signalLights(this,g,b,ground)
      if(b.north){
       northCoast.life(this,g,b,ground,d)
       if(d<rFair&&this.count<4100)eventArt(this,g,b,n,ground)
       continue
      }
      if(d<rCity&&!b.rural&&!b.bw&&!b.coast&&this.count<3950){cityLife(this,g,b,ground,d,n);cityDetails(this,g,b,ground,d,n)}
      if(d<rFair&&this.count<4100)eventArt(this,g,b,n,ground)
      fieldLife(this,g,b,n,d,ground)
      verge(this,g,b,n,d,ground)
      if(d<rArt&&this.count<3900){
       if(b.rural)wildlife(this,g,b,n,ground,focus)
       else blockArt(this,g,b,ground,focus)
      }
      if(d<rBlock)blockLife(this,g,b,ground,n,d)
      streetLife(this,g,b,ground,n)
      if(b.falls||b.vines||b.trail||b.mtn?.summit)outdoors(this,g,b,ground)
      if(b.bw){
        for(const o of b.items){
          if(o.gone)continue
          const key=mix(seed,Math.round(o.x),Math.round(o.y))
          if(o.type==='stall'){
            this.person(g,o.x,o.y+1.04,time*.07,key,0,0)
            if(key%3)this.person(g,o.x+Math.sin(time*.55)*.9,o.y-1.86,time*.18,key+1,.35,0)
          }
          if(o.type==='viewer'&&key%2)this.person(g,o.x+1,o.y+.42,0,key,0,1)
          if(o.type==='shop'||o.type==='diner'){
            const v=o.y-o.l/2-1.35
            for(let k=0;k<3;k++){
              const phase=time*.29+k*2.1
              this.person(g,o.x+Math.sin(phase)*4.8,v-k*.35,phase,key+k,Math.cos(phase),0)
            }
          }
        }
        continue
      }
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
      nightCrowd(this,g,b,n,time,ground)
      if(b.landmark==='market'){
        for(let k=0;k<6;k++)this.person(g,x+(k%2?7:-7),y+11*Math.sin(time*.13+k),time*.13+k,n+k)
      }
      if(b.rural||b.over?.rb.length||b.landmark)continue
      const activity=routine(g.hour??13)
      if(activity==='quiet'&&n%5)continue
      if(!b.coast&&!b.over){
        // A second sidewalk facing the other street. Some people linger at the curb.
        const phase=time*.102
        this.person(g,b.x+8.35,y+Math.sin(phase)*12,phase,n+5,Math.cos(phase),1)
        if(activity==="commute"||n%3===0)this.person(g,b.x+7.7,y+Math.sin(phase)*12+.8,phase,n+7,Math.cos(phase),1)
      }
      if(!b.coast)for(let k=0;k<2;k++){
        const phase=time*.125+k*2.3
        const u=x+Math.sin(phase)*13,v=b.y+7.28+k*.23
        this.person(g,u,v,phase,n+k,Math.cos(phase),0)
      }
      if(b.coast)for(let k=0;k<2;k++)this.person(g,b.x+8.9,y+Math.sin(time*.13+k*2)*12,time*.13+k*2,n+k,Math.cos(time*.13+k*2),1)
    }
    bwLife(this,g,focus)
    // the road records' start posts (records.js): chequered, each side of the road at both its ends
    for(const [x,y,yaw] of postsNear(seed,focus.x,focus.y)){const z=ground(seed,x,y);for(let k=0;k<6;k++)this.box(x,y,z+k*.4+.2,.3,.3,.4,k%2?0x1b1b22:0xffffff,yaw);this.box(x,y,z+2.55,.5,.5,.18,0xffd23f,yaw)}
    // A smashed storefront stops generating its queue immediately. Let the
    // people who were already dodging finish their escape along the street.
    for(const [id,r] of this.frights){
      if(r.last===g.t)continue
      const dt=Math.min(.15,g.t-r.last)
      r.flight=(r.flight||0)+dt
      if(r.flight>4.5){this.frights.delete(id);continue}
      r.last=g.t
      const side=Math.sign(r.dx)||(id%2?1:-1)
      const start={x:r.x+r.dx,y:r.y+r.dy}
      const next={x:start.x+side*dt*3.8,y:start.y}
      if(g.world.clear(start,next,.28))r.x+=next.x-start.x
      this.person(g,r.x+r.dx,r.y+r.dy,g.t*.27,id,side*1.35,0,0,0,true)
    }
    this.mesh.count=this.count
    // HAND THE GPU THE BOXES THAT ARE IN USE, NOT THE WHOLE BUFFER. three.js uploads an attribute
    // whole unless updateRange says otherwise, so this batch was sending 332,800 bytes of matrices
    // and 62,400 bytes of colours every render - 395 KB - however few slots were filled. Downtown
    // fills about 3,600 of 5,200, and a quiet road a few hundred. The renderer resets updateRange to
    // -1 after each upload, so it has to be set again every sweep.
    const im=this.mesh.instanceMatrix,ic=this.mesh.instanceColor
    im.needsUpdate=true;im.updateRange.offset=0;im.updateRange.count=this.count*16
    if(ic){ic.needsUpdate=true;ic.updateRange.offset=0;ic.updateRange.count=this.count*3}
  }
  // the zone at a point, remembered per chunk: person() runs for every figure on screen every frame
  // (A MAP OF MAPS, NOT A STRING KEY. `i+','+j` allocates a string and hashes it every time; two
  //  lookups on numbers allocate nothing. PERFORMANCE.md has this same fault written down twice in
  //  two other files - alignment.js, where the note is, and terrain.js `grid()` - and models.js
  //  `measured()` was the third. This is the fourth. Nested rather than a packed number because a
  //  packed key needs a bound on j that nothing would be watching.)
  wearZone(g,x,y){
   const i=Math.floor(x/48),j=Math.floor(y/48)
   let row=this._wz&&this._wz.get(i)
   if(row===undefined){
    if(!this._wz)this._wz=new Map()
    if(this._wz.size>200)this._wz.clear()
    row=new Map();this._wz.set(i,row)
   }
   let z=row.get(j)
   if(z===undefined){
    try{z=g.world?.at?.(x,y)?.zone||null}catch(e){z=null}
    row.set(j,z)
   }
   return z
  }
  person(g,x,y,phase,n,pace=Math.cos(phase),axis=0,lift=0,chat=0,inside=false){
    const detour=!inside&&lift<1.5&&footPath(g.world,x,y,axis)
    if(detour){x+=detour.dx;y+=detour.dy}
    // Knocked down by a car (reactions.js struck). It wins over the flinch, because somebody who has
    // been hit is no longer dodging, and over the walk, because they are no longer walking.
    const hit=!inside&&lift<1.5&&struck(this,g,x,y,n)
    const fear=!hit&&!inside&&lift<1.5&&react(this,g,x,y,n)
    const arms=hit?Math.max(0,1-hit.age*1.4):fear?fear.arms:0
    if(hit){
      x+=hit.dx;y+=hit.dy
      pace=0
      phase=0
    }
    if(fear){
      x+=fear.dx;y+=fear.dy
      axis=Math.abs(fear.dy)>Math.abs(fear.dx)?1:0
      pace=Math.sign(axis?fear.dy:fear.dx)*fear.turn*(fear.run?1.4:.04)
      phase=g.t*.3+n%11
    }
    // NOBODY IS DRAWN WHO CANNOT BE IN THE PICTURE. Everything from here down is drawing: the
    // ground under the feet, the shirt the zone chose, and fifteen to twenty-five boxes. Everything
    // ABOVE it is state - being knocked down, taking fright, stepping round wreckage - and it has
    // already happened, so a figure off screen still gets run over, still flinches, and is still
    // doing it when the camera comes round. Only the drawing is skipped.
    //
    // WHY THIS AND NOT THE CHUNK RADIUS. A chunk is 48 m square and the people in it may be
    // anywhere inside it, so the chunk sweep has to keep a chunk whose nearest corner reaches the
    // picture - which means most of the people it hands here stand well outside it. Counted at seed
    // 413, 648,408, view 0: 200 figures made a sweep, and projecting every box through the camera
    // that draws the view put only about a quarter of them in shot.
    //
    // FIGURE_REACH is how far a person's drawing can reach past their own feet, toward the camera,
    // in metres on the ground. A figure is about 2.2 m tall and 0.6 m across, and this camera looks
    // down at about 42 degrees, so a head appears where a ground point 2.2/tan(42) = 2.5 m nearer
    // the camera would be: 3.1 m all told. It is set at twice that, and the slack is not a fudge -
    // tools/sightsweep.mjs compares every box that could appear in the picture against a sweep made
    // with no cull at all, by its own eight corners, and a margin too small shows up there as a
    // missing box.
    const sdx=x-this.focus.x, sdy=y-this.focus.y, see=this.sight+this.figReach
    if(sdx*sdx+sdy*sdy>see*see)return hit||detour||fear
    const z=ground(g.seed,x,y)+lift,step=Math.sin(phase*45)*.21*pace
    // What people wear says where you are (city/places.js). The zone is asked once per chunk and
    // remembered, not once per figure per frame - there are dozens of them on screen.
    const shirt=shirtOf(this.wearZone(g,x,y),n)
    const skin=[0xac6747,0xffcf9e,0x8b513a,0xe6a476][(n>>>3)%4]
    const close=Math.hypot(x-this.focus.x,y-this.focus.y)<65
    const dir=pace<0?-1:1
    // A figure is built upright, every box placed by its height `h` up the body. To knock one over,
    // pivot the whole thing about its feet: height becomes distance ALONG the ground in the direction
    // the car was going, and what is left of it stays as height. At tilt 0 this is exactly the old
    // line; at tilt PI/2 the figure is lying flat, pointing the way it was thrown. Cubey, so the boxes
    // keep their own sizes and only flatten a little - the pose reads from where the parts are, not
    // from rotating each one.
    const part=hit
      ? (u,v,h,w,l,d,col)=>{
          const si=Math.sin(hit.tilt),co=Math.cos(hit.tilt)
          const sp=hit.spin*h*.09                    // the body slews as it goes down
          const along=h*si
          const ox=hit.ux*along-hit.uy*sp, oy=hit.uy*along+hit.ux*sp
          this.box(x+(axis?v:u)+ox, y+(axis?u:v)+oy, z+h*co+hit.z+.07,
                   axis?l:w, axis?w:l, d*(1-.3*si), col)
        }
      : (u,v,h,w,l,d,col)=>this.box(x+(axis?v:u),y+(axis?u:v),z+h,axis?l:w,axis?w:l,d,col)
    part(.12,-.1,.036,.75,.51,.052,0x605f64)
    for(const s of [-1,1]){
      part(s*step,s*.122,.31,.205,.205,.54,0x293754)
      if(close){
        part(s*step+dir*.055,s*.122,.08,.315,.213,.14,0xf2efda)
        const raise=arms||chat*(s===1?.53:0)
        part(-s*step,s*(.317+raise*.1),.96+raise*.27,.19,.16,.37,shirt)
        part(-s*step*1.22+dir*raise*.19,s*(.317+raise*.16),.69+raise*.88,.17,.16,.22,skin)
      }
    }
    part(0,0,.87,.39,.49,.65,shirt)
    part(0,0,1.4,.425,.435,.44,skin)
    part(0,0,1.61,.46,.46,.16,n%3?0x433032:0xd99139)
    if(!close)return hit||detour||fear
    if(n%4===0)part(dir*.12,0,1.64,.6,.5,.11,shirt)
    if(n%3===0)part(-dir*.245,0,.93,.18,.4,.5,0x34495b)
    if(n%5===1)part(0,.39,.44,.33,.23,.4,0xdba46a)
    for(const side of [-1,1])part(dir*.22,side*.1,1.42,.025,.055,.066,0x242538)
    if(arms>.2)part(dir*.22,0,1.32,.03,.12,.09,0x582d39)
    if(this.sky.rain>.24){
      part(0,.31,1.44,.035,.035,1.27,0x394457)
      part(0,0,2.01,1.14,1.14,.11,shirt)
      part(0,0,2.11,.76,.76,.13,0xfff3dd)
    }
    if(detour&&fear)return {dx:detour.dx+fear.dx,dy:detour.dy+fear.dy}
    return detour||fear
  }
}
