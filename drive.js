// Road-space physics. Forward and lateral distances are metres.
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const smooth=(a,b,t)=>a+(b-a)*(1-Math.exp(-t));
export const lane=n=>(n-2)*3.84;
export const mph=2.236936;
export const ratios=[0,16,26,38,51,63,77,89];
export const types=[
  {w:1.88,l:4.62,h:1.46}, {w:1.98,l:4.87,h:1.81},
  {w:1.92,l:4.49,h:1.31}, {w:2.18,l:7.9,h:3.51}, {w:1.82,l:4.2,h:1.52},
  {w:2.04,l:5.31,h:1.83}
];
const defaultTraffic=[
 // lane, distance, style, paint, cruise speed
 [1,10.6,0,1,31.6],[3,6.4,1,0,26.8],[0,22,1,5,32.4],[4,18,0,2,25.6],
 [2,48,2,3,23.6],[3,75,3,1,24.6],[1,78,1,2,32],[4,94,1,0,27],
 [0,61,0,4,33],[2,126,0,1,29],[4,146,3,1,23],[3,118,2,5,28],[1,161,4,0,33.2],[0,155,5,6,29]
];
export class Drive{
  constructor(emit=()=>{},density=1){this.emit=emit;this.reset(density)}
  reset(density=this.density){
    this.density=density;
    this.spacing=[113,69,47][density];
    Object.assign(this,{x:0,vx:0,s:0,v:37.55,t:0,gear:4,rpm:5500,shift:0,brake:0,gas:0,
      hit:0,shake:0,steer:0,lean:0,heave:0,combo:1,timer:0,score:0,passes:0,near:0,
      peak:37.55,roadSpeed:0,cars:[],cooldown:0,active:false,wall:0});
    for(const [l,s,k,c,v] of defaultTraffic){
      if(density===0&&((l===0&&s<25)||(l===2&&s>90)||(l===3&&s>100)||(l===4&&s>20&&s<130)))continue;
      this.add(l,s*(density===0?1.21:1),k,c,v);
    }
    if(density===2){
      this.add(4,54,2,6,24);this.add(1,41,4,2,29);this.add(2,85,0,0,28);
      this.add(0,110,0,1,29);this.add(1,121,1,4,28);
    }
    for(let l=0;l<5;l++){
      let far=Math.max(...this.cars.filter(e=>e.lane===l).map(e=>e.s));
      for(let s=far+this.spacing*(.65+Math.random()*.5);s<490;s+=this.spacing*(.68+Math.random()*.67))this.add(l,s);
      for(let s=-35-30*Math.random();s>-140;s-=this.spacing)this.add(l,s);
    }
  }
  add(l,s,k,c,v){
    const r=Math.random();
    k=k??(r<.105&&l>1?3:r<.21?5:r<.46?1:r<.61?2:r<.76?4:0);
    const des=(v??(k===3?21+5*Math.random():27-l*1.6+9*Math.random()+(k===2?2:0)))-(this.density===2?2.7:0);
    let car={...types[k],lane:l,target:l,s,x:lane(l),type:k,color:c??(k===3?1:Math.floor(Math.random()*8)),v:des,des,
      old:l,progress:1,ind:0,wait:2+Math.random()*6,bro:0,braking:false,passed:s<0,clip:false,
      gap:99,cool:0,jitter:Math.random()*6,check:Math.random()*.5,drift:0};
    this.cars.push(car);return car;
  }
  traffic(dt){
    const cars=this.cars,lines=[[],[],[],[],[]],dist=inLane=>Math.abs(lane(inLane)-this.x);
    for(let a of cars){
      lines[a.lane].push(a);
      if(a.target!==a.lane)lines[a.target].push(a);
    }
    for(let l=0;l<5;l++){
      let line=lines[l];
      if(dist(l)<1.96)line.push({s:this.s,x:this.x,l:4.4,v:this.v,player:true});
      line.sort((a,b)=>a.s-b.s);
    }
    const ahead=(a,l)=>{
      let near=lines[l].find(b=>b!==a&&b.s>a.s&&(!b.player||Math.abs(b.x-a.x)<.98+a.w*.5));
      return near?{v:near.v,g:near.s-a.s-(near.l+a.l)*.5,player:near.player}:{v:99,g:1e4};
    }
    for(let a of cars){
      a.wait-=dt;a.cool-=dt;a.check-=dt;
      let next=ahead(a,a.lane);
      if(a.lane!==a.target){
        const b=ahead(a,a.target);
        if(b.g<next.g)next=b;
      }
      let dv=a.v-next.v;
      const desired=3+a.v*(this.density===2?.71:.86)+Math.max(0,a.v*dv/6.8);
      let acc=2.6*(1-(a.v/a.des)**4-(desired/Math.max(.5,next.g))**2);
      if(next.player&&next.g<Math.max(3,dv*.65))acc=-15;
      a.v=clamp(a.v+clamp(acc,-15,3)*dt,0,a.des);
      a.braking=acc<-1.65;
      if(a.wait<=0&&a.check<=0&&a.target===a.lane){
        a.check=.36+Math.random()*.28;
        const blocked=next.g<Math.max(35,a.v*1.9)&&next.v<a.des-1.3;
        if(blocked||Math.random()<.019){
          let side=Math.random()<.55?-1:1;
          for(let dir of [side,-side]){
            const L=a.lane+dir;if(L<0||L>4||(a.type===3&&L===0))continue;
            let delta=a.s-this.s;
            if((dist(L)<2.9||Math.abs(this.x-a.x)<2.7)&&delta>-12&&delta<Math.max(24,(this.v-a.v)*1.8+12))continue;
            if(lines[L].some(b=>{
              const gap=b.s-a.s,rel=(b.v-a.v)*Math.sign(gap);
              return Math.abs(gap)<(b.l+a.l)*.5+Math.max(12,(gap>0?a.v:b.v)*.72)+Math.max(0,-rel*2.5);
            }))continue;
            let other=ahead(a,L);
            if(blocked&&other.g<next.g+7&&other.v<=next.v)continue;
            a.target=L;a.progress=-.33;a.ind=dir;a.wait=8+Math.random()*11;
            lines[L].push(a);lines[L].sort((a,b)=>a.s-b.s);break;
          }
        }
      }
      let x0=a.x;
      if(a.lane!==a.target){
        a.progress=Math.min(1,a.progress+dt/(a.type===3?3.05:2.32));
        let p=Math.max(0,a.progress);
        a.x=lane(a.lane)+(lane(a.target)-lane(a.lane))*p*p*(3-2*p);
        if(p>=1){a.lane=a.target;a.ind=0}
      }else a.x=smooth(a.x,lane(a.lane)+Math.sin(this.t*.76+a.jitter)*.085,dt*2);
      a.drift=(a.x-x0)/dt;
      a.s+=a.v*dt;
    }
    for(const line of lines){
      for(let i=line.length-2;i>=0;--i){
        const a=line[i],b=line[i+1];
        if(a.player||b.player||Math.abs(a.x-b.x)>(a.w+b.w)*.5)continue;
        const limit=b.s-(a.l+b.l)*.5-.47;
        if(a.s>limit){a.s=limit;a.v=Math.min(a.v,b.v);a.braking=true}
      }
    }
    if((this.cooldown-=dt)<0){
      this.cooldown=.4;
      // (traffic as far ahead as the road's drawn - scene.js VIEW: kept to 1,330 m, filled out to 1,150 m, several a
      //  lane at a time so the far road's never empty)
      this.cars=cars.filter(a=>a.s>this.s-156&&a.s<this.s+1330);
      for(let l=0;l<5;l++){
        let line=lines[l],f=line.at(-1)?.s??this.s,b=line[0]?.s??this.s;
        for(let k=0;k<6&&f<this.s+1150-this.spacing*.6;k++){const at=f+this.spacing*(.68+Math.random()*.64);this.add(l,at);f=at}
        if(b>this.s-52&&this.v<34)this.add(l,Math.min(this.s-104,b-50-Math.random()*40));
      }
    }
  }
  impact(damage,side=false){
    if(this.hit>0)return;
    this.shake=clamp(damage/20,.21,1);
    this.hit=.72;this.combo=1;this.timer=0;
    const loss=Math.min(this.score,side?80:250);
    this.score-=loss;
    this.emit('hit',{loss,side,force:this.shake});
  }
  step(dt,ctrl){
    this.t+=dt;
    let {gas,brake,turn}=ctrl;
    const v=this.v;
    this.shake*=Math.exp(-dt*5.9);this.hit=Math.max(0,this.hit-dt);this.wall=Math.max(0,this.wall-dt);
    this.gas=smooth(this.gas,brake?0:gas,dt*11);
    this.brake=smooth(this.brake,brake,dt*17);
    this.shift=Math.max(0,this.shift-dt);
    if(!this.shift){
      const gear=this.gear;
      if(v>=ratios[gear]*.975&&gear<7)this.gear++;
      else if(gear>1&&v<ratios[gear-1]*.734)this.gear--;
      if(this.gear!==gear){this.shift=.142;this.emit('shift',{up:this.gear>gear})}
    }
    this.rpm=smooth(this.rpm,Math.max(870,Math.min(8500,v/ratios[this.gear]*8310+this.gas*125)),dt*15);
    const drag=.31+v*v*.000427;
    const drive=Math.min(10.25,326/(v+5.1))*(this.shift>.025?.25:1)*this.gas;
    const acc=drive-drag-11.9*this.brake;
    this.v=clamp(v+acc*dt,0,87.3);
    this.peak=Math.max(this.peak,this.v);
    this.s+=this.v*dt;
    this.heave=smooth(this.heave,acc*.004,dt*6);
    this.steer=smooth(this.steer,turn,dt*(turn?15:20));
    let target=this.steer*Math.min(8.35,4.28+v*.065,v*.29);
    if(!turn&&Math.abs(this.steer)<.08&&v>5){
      const drift=Math.round(this.x/3.84)*3.84-this.x;
      if(Math.abs(drift)<.68&&Math.abs(this.vx)<2.3)target+=drift*1.6;
    }
    const last=this.vx;
    this.vx+=clamp((target-this.vx)*(1-Math.exp(-dt*(turn?7.6:9.6))),-dt*23,dt*23);
    this.lean=smooth(this.lean,clamp((this.vx-last)/dt/22,-1,1),dt*8);
    this.x+=this.vx*dt;
    if(Math.abs(this.x)>9.7){
      if(!this.wall&&Math.abs(this.vx)>1.1){this.impact(Math.abs(this.vx),true);this.v*=.9}
      this.wall=.5;this.x=clamp(this.x,-9.7,9.7);this.vx*=-.21;this.v*=Math.exp(-dt*.3)
    }
    this.traffic(dt);
    this.timer=Math.max(0,this.timer-dt);
    if(!this.timer)this.combo=1;
    for(const a of this.cars){
      const dz=a.s-this.s,dx=a.x-this.x,rel=this.v-a.v,lim=a.l*.5+2.07;
      if(dz>lim+6||Math.abs(dx)>2.24)a.blocking=false;
      if(dz>lim+2){a.clip=false;a.gap=99;a.passed=false;a.whoosh=false}
      if(!a.whoosh&&!a.passed&&!a.clip&&rel>3.5&&Math.abs(dx)<5.9&&dz<Math.min(lim,rel*.13)&&dz>-lim){
        a.whoosh=true;
        const clearance=Math.max(0,Math.abs(dx)-a.w*.5-1);
        this.emit('flyby',{dx,close:clearance<1.3,gap:clearance,v:rel})
      }
      // After a rear-end hit hold a small following gap until the driver pulls out.
      if(a.blocking&&dz>0&&dz<lim+2&&Math.abs(dx)<a.w/2+1.03&&rel>0){
        this.v=Math.min(this.v,a.v+Math.max(0,dz-lim-1.3)*1.8);
        this.s=Math.min(this.s,a.s-lim-.35)
      }
      if(Math.abs(dz)<lim){
        const sweep=clamp(this.vx/Math.max(this.v,14),-.18,.18)*clamp(dz,-1.6,1.6);
        const gap=Math.abs(dx-sweep)-(a.w*.5+.94)+.06*Math.pow(Math.abs(dz)/lim,5);
        a.gap=Math.min(gap,a.gap);
        if(gap<=0){
          a.clip=true;
          if(dz>lim-.55&&rel>0&&gap<-.025){
            if(!a.blocking)this.impact(rel);
            a.blocking=true;
            this.v=Math.max(0,a.v-Math.min(rel*.26,7));
            this.s=a.s-lim-.045;
            a.v+=Math.min(1.9,rel*.14);
          }else if(dz<-lim+.3&&rel<=0){
            a.s=this.s-lim-.12;a.v=Math.max(0,this.v-1);
          }else{
            const dir=Math.sign(dx-sweep)||1;
            if(Math.abs(this.vx)>1||!this.hit)this.impact(Math.abs(this.vx)*1.6,true);
            this.x=clamp(this.x+dir*(gap-.035),-9.7,9.7);
            this.vx=-dir*Math.max(.9,Math.abs(this.vx)*.29);this.v*=.96;
          }
        }
      }
      if(dz<=-lim&&!a.passed){
        a.passed=true;
        if(a.clip||rel<1||this.hit)continue;
        this.passes++;
        const close=a.gap<1.2192&&rel>3.8,razor=a.gap<.5&&close;
        if(close){this.near++;this.combo=Math.min(5,this.combo+.5);this.timer=5.5}
        const pts=Math.round((razor?350:close?175:35)*this.combo*Math.max(1,this.v*.025));
        this.score+=pts;
        this.emit('pass',{close,razor,pts,dx,gap:a.gap,v:rel});
      }
    }
  }
}
