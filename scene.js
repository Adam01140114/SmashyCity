import {roadTexture,surface,makeSign,building,shadow,palm,glow} from './textures.js'
import {vehicle} from './vehicles.js'
import {clamp,smooth} from './drive.js'
const {abs,max,min,sin,cos,floor,round}=Math
const loop=4608,repeat=(x,n)=>x-n*floor(x/n),mod=s=>repeat(s,loop);
const hash=n=>repeat(sin(n*278.1578)*15366.527,1);
const bridgeEnd=710;
function route(s){
  let u=mod(s);
  if(u<bridgeEnd||u>4330)return 0;
  let k=Math.PI*2*(u-bridgeEnd)/3620;
  return (1-cos(k))*(24+40*sin(k*2.06)+10*sin(k*5));
}
function raised(s){
  let t=mod(s);
  if(t<690||t>4300)return 0;
  let k=(t-690)*Math.PI*2/3610;
  return (1-cos(k))*(1.7+3.6*sin(k*3.13))
}
const tunnelAt=s=>mod(s)>=2304&&mod(s)<2752;
// how far ahead the road, the city and the traffic are drawn (metres; a multiple of 8) - far, with the distance
// hazing them over rather than things popping in close (it used to stop at ~535 m)
const VIEW=1400;
export const region=s=>{const r=mod(s);return r<710?'Bay Bridge':r<1550?'Harbor Drive':r<2304?'Financial District':r<2752?'Summit Tunnel':r<3830?'Ocean Parkway':'Westport'};
export class Scene{
  constructor(canvas,sky){
    this.c=canvas.getContext('2d',{alpha:false});this.canvas=canvas;
    // Keep the decoded textures resident. Avoid decoding a sprite atlas mid-corner.
    this.sky=surface(sky.width,sky.height,c=>c.drawImage(sky,0,0));
    this.lights={sun:glow('255,175,90',.7),red:glow('255,24,9',.95),bulb:glow('255,225,176',.76)};
    this.shadow=shadow();this.road=roadTexture();
    this.trees=[palm(12),palm(712),palm(262)];
    this.blocks=Array.from({length:6},(_,i)=>building(i));
    this.signs=[makeSign('Downtown','101','NORTH'),makeSign('Harbor Dr',null,'EXIT 12',true),makeSign('Ocean Pkwy','1','WEST'),makeSign('Bay Bridge','80','EAST'),makeSign('Westport',null,'EXIT 24',true),makeSign('Summit Tunnel','101','NORTH')];
    this.railLight=glow('255,206,128',.8);
    this.follow=0;this.sway=0;this.roll=0;this.fx=0;
    this.resize();
  }
  resize(){
    const w=innerWidth,h=innerHeight;
    this.dpr=Math.min(devicePixelRatio||1,1.65,2050/w,1400/h);
    this.W=this.canvas.width=round(w*this.dpr);this.H=this.canvas.height=round(h*this.dpr);
  }
  draw(g,view=0,still=false){
    const {W,H,c}=this;
    let wide=W/H, portrait=wide<1;
    let dt=clamp(g.t-(this.lastT||0),0,.1);this.lastT=g.t;
    if(still){this.follow=g.x;this.sway=0;this.roll=0}
    this.follow=smooth(this.follow,g.x,dt*11);
    this.sway=smooth(this.sway,g.vx,dt*6);
    this.roll=smooth(this.roll,g.lean,dt*8);
    let speed=clamp((g.v-29)/58,0,1),shake=g.shake;
    const elevated=view===1,bumper=view===2;
    this.F=H*(portrait?max(.67,wide*.934):.966)*(1-.115*speed)*(elevated?.924:1);
    this.cz=g.s+(bumper?.46:elevated?-9.55:-6.85);
    this.ch=(bumper?1.22:elevated?3.61:2.18)+(bumper?g.heave:0);
    this.cx=bumper?g.x:this.follow;
    const jitter=still?0:(.00052+speed*.0012)*min(1,g.v/45);
    this.mid=W*.5+((Math.random()-.5)*shake*.032+jitter*sin(g.s*.51))*H;
    this.line=H*((bumper?.474:elevated?.393:.434)+g.heave*.38+(Math.random()-.5)*shake*.036+jitter*cos(g.s*.36));
    this.slope=(route(this.cz+4)-route(this.cz-4))/8;
    this.hill=(raised(this.cz+3)-raised(this.cz-3))/6;
    this.baseX=route(this.cz);this.baseY=raised(this.cz);
    this.yaw=this.slope+(bumper?this.sway*.009:this.sway*.0032);
    this.night=tunnelAt(this.cz);
    const dx=clamp(this.yaw*.68,-.29,.29);
    let skyw=max(W*1.024,H*1.605)*(1.015-speed*.067),skyh=max(H*.618,W*.287);
    let off=(W-skyw)/2-(dx+.019)*skyw;
    this.rect('#403d43',0,0,W,H);
    c.save();
    let roll=(this.roll*.012+this.sway*.00175+shake*(Math.random()-.5)*.023);
    c.translate(.5*W,.5*H);c.rotate(roll);c.scale(1+abs(roll)*2.15,1+abs(roll)*2.15);c.translate(-.5*W,-.5*H);
    let skyY=this.line-.795*skyh+this.hill*this.F;
    if(skyY>-.06*H){c.fillStyle='#255480';c.fillRect(-.06*W,-.08*H,1.12*W,skyY+.08*H+1)}
    c.drawImage(this.sky,off,skyY,skyw,skyh);
    if(off>0){c.save();c.translate(off,0);c.scale(-1,1);c.drawImage(this.sky,0,skyY,skyw,skyh);c.restore()}
    if(off+skyw<W){c.save();c.translate(off+skyw,0);c.scale(-1,1);c.drawImage(this.sky,-skyw,skyY,skyw,skyh);c.restore()}
    this.sunX=off+.72*skyw;this.sunY=skyY+.706*skyh;
    this.geometry(g);
    if(!this.night){
      c.save();c.globalCompositeOperation='screen';c.globalAlpha=.27;
      let z=H*.54;c.drawImage(this.lights.sun,this.sunX-z,this.sunY-z,2*z,2*z);c.restore();
    }
    if(!bumper)this.player(g,elevated);
    else this.hood(g);
    c.restore();
    // speed lines on the edges of the lens
    if(speed>.33&&!still){
      c.lineWidth=.0016*H;
      for(let j=0;j<56;j++){
        const f=repeat(hash(j*11)+g.s*.009,1);
        let x=(.316+.28*f)*W*(j%2?-1:1),y=(hash(j+2)-.34)*H*1.1;
        this.line2('rgba(255,238,212,'+(.108*(speed-.33)*f)+')',.7+hash(j+91)*2,this.mid+x,this.line+y,this.mid+x*(1+speed*.25),this.line+y*(1+speed*.25))
      }
    }
    if(g.hit>.22){
      let a=c.createRadialGradient(W/2,H/2,H*.2,W/2,H/2,max(W,H)*.58);
      a.addColorStop(0,'#ff4e2100');a.addColorStop(1,'rgba(255,55,12,'+(g.hit-.22)*.92+')');c.fillStyle=a;c.fillRect(0,0,W,H)
    }
  }
  point(x,s,y=0){
    let dz=max(.14,s-this.cz),f=this.F/dz;
    return {x:this.mid+(x+route(s)-this.baseX-this.cx-dz*this.yaw)*f,y:this.line+(this.ch-y+this.baseY+dz*this.hill-raised(s))*f,f}
  }
  rect(color,x,y,w,h){this.c.fillStyle=color;this.c.fillRect(x,y,w,h)}
  line2(color,w,x,y,u,v){
    let c=this.c;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=color;c.lineWidth=w;c.stroke()
  }
  path(color,points){
    let c=this.c;c.fillStyle=color;c.beginPath();c.moveTo(points[0].x,points[0].y);
    for(let i=1;i<points.length;i++)c.lineTo(points[i].x,points[i].y);
    c.closePath();c.fill();
  }
  plane(color,x1,x2,s,e,h=0,k=h){
    if(e<this.cz+.15)return;
    s=max(s,this.cz+.15);
    this.path(color,[this.point(x1,s,h),this.point(x1,e,k),this.point(x2,e,k),this.point(x2,s,h)])
  }
  face(color,x,s,e,y,h){
    if(e<=this.cz+.16)return;
    s=max(s,this.cz+.16);
    this.path(color,[this.point(x,s,y),this.point(x,e,y),this.point(x,e,h),this.point(x,s,h)])
  }
  geometry(g){
    const {c,H,W,cz}=this;
    const draw=[],add=(s,fn)=>{if(s>cz+.17&&s<cz+VIEW)draw.push({s,fn})};
    let z0=floor(cz/8)*8,far=z0+VIEW;
    // Structures on the shoreline behind the crash barriers
    for(let s=far;s>=z0;s-=8){
      const z=mod(s);
      if(s<=cz+1)continue;
      if((z>=640&&z<2320)||(z>=2750&&z<4500)){
        for(let n of [-1,1]){
          const t=hash(s+n*7),u=hash(s+n*13);
          if(s%24===0&&((z>1290&&z<2304)||(z>3800&&z<4370)||n<0)){
            const width=12+t*19,h=16+u*(z>1370&&z<2304?83:30),b=this.point(n*(38+26*t),s,-6);
            if(b.x+width*b.f<0||b.x-width*b.f>W)continue;
            c.globalAlpha=clamp(1-(s-cz-260)*.00072,.36,1)*clamp((VIEW-(s-cz))/90,0,1);
            c.drawImage(this.blocks[floor(t*6)],b.x-width*b.f/2,b.y-h*b.f,width*b.f,h*b.f);
            c.globalAlpha=1;
          }
          if(z<1390||z>2730||s%24===0){
            if(t<.52)continue;
            let p=this.point(n*(12.9+u*7),s,-2),h=p.f*(10+8*u);
            if(p.x+h*.31<0||p.x-h*.31>W)continue;
            c.drawImage(this.trees[floor(t*13)%3],p.x-h*.265,p.y-h,h*.53,h)
          }
        }
      }
    }
    this.asphalt(far);
    for(let s=far;s>=z0;s-=8){
      if(s+8<cz+.1)continue;
      let z=mod(s);
      // Concrete shoulders, expansion seams and reflectors
      for(let n of [-1,1]){
        const x=10.88*n;
        this.plane('#211d2545',x,x-1.22*n,s,s+8);
        this.plane(n<0?'#f0ae48':'#f2e5d6',9.63*n,9.764*n,s,s+8);
        this.face(n>0?'#625963':'#ac8874',x,s,s+8,0,.655);
        this.face(n>0?'#45434d':'#7d6860',x,s,s+8,0,.169);
        this.face(n>0?'#37323b':'#675452',x,s,s+8,.562,.59);
        this.plane('#e7b790',x,x+n*.45,s,s+8,.65);
        this.face('#272630',x,s,s+8,.68,.736);
        this.face(n>0?'#38323a':'#57423b',x,s,s+8,.952,1.086);
        this.plane('#e4b18d',x,x+.2*n,s,s+8,1.084);
        if(s>cz+.22){
          let p=this.point(x,s);
          if(p.x>-.1*W&&p.x<W*1.1){
            for(let k=0;k<8;k+=2.67){
              let a=this.point(x+n*.12,s+k);
              this.rect('#3b3742',a.x-.06*a.f,a.y-1.01*a.f,max(1,.115*a.f),.381*a.f)
            }
            this.rect('#24233070',p.x,p.y-.642*p.f,max(1,.018*p.f),.64*p.f);
            this.rect('#ffac31',p.x-p.f*.061,p.y-.862*p.f,.123*p.f,.162*p.f)
          }
        }
      }
      if(s%32===0&&s>cz){
        this.plane('#0a0c1433',-10.8,10.8,s,s+.062);
        this.plane('#e7c8a429',-10.8,10.8,s+.069,s+.097)
      }
      if(tunnelAt(s))add(s+4,()=>this.tunnel(s));
      if((z-8)%40===0&&!tunnelAt(s)){
        for(let side of [-1,1])add(s,()=>this.lamp(s,side))
      }
      if(z===136||z===496)add(s,()=>this.tower(s));
      if(z<680||z>4500)add(s+5,()=>this.cable(s));
      if([32,752,1472,2136,2928,3656,4224].includes(z))add(s,()=>this.gantry(s,[0,1,0,5,2,4,3][[32,752,1472,2136,2928,3656,4224].indexOf(z)]));
      if([1064,1656,1792,2016,2304,2760,3560,3944].includes(z))add(s,()=>this.overpass(s));
    }
    for(let s=floor(far/12)*12;s>cz-4;s-=12){
      for(let n=-1.5;n<2;n++){
        let k=n*3.84;
        this.plane('#e9e2d5',k-.073,k+.073,s,s+4.27);
        if(s-cz<74){
          this.plane('#302d2b',k-.077,k+.077,s+6,s+6.12);
          this.plane('#f6e7c2',k-.048,k+.048,s+6,s+6.075,.017)
        }
      }
    }
    // Sky haze, sun sheen and surface light
    let gr=c.createLinearGradient(0,this.line-H*.012,0,H*.842);
    gr.addColorStop(0,this.night?'#1e223883':'#ffc6a847');gr.addColorStop(.22,'#fbab6a09');gr.addColorStop(1,'#060d2100');
    c.fillStyle=gr;c.fillRect(0,this.line-H*.012,W,H*.59);
    if(!this.night){
      const sx=this.sunX;
      let l=c.createLinearGradient(sx-W*.435,0,sx+W*.425,0);
      l.addColorStop(0,'#ffb46000');l.addColorStop(.5,'#ffb97843');l.addColorStop(1,'#ffb46000');
      c.fillStyle=l;c.fillRect(0,this.line+.007*H,W,H*.594)
    }
    if(this.night){
      this.rect('#101328a8',-W*.1,this.line,1.2*W,H*.78);
      for(let i=-1;i<=1;i+=2)this.plane('#e3975630',i*4-1,i*4+1,cz+.25,cz+175);
    }
    if(g.s>0)for(let a of g.cars){
      if(a.s-cz>0&&a.s-cz<95&&g.s<a.s){
        const p=this.point(a.x,a.s);
        if(a.braking)this.c.drawImage(this.lights.red,p.x-p.f*1.45,p.y-.17*p.f,2.9*p.f,.92*p.f)
      }
    }
    // Shared road coordinates are used for occlusion of traffic and roadside structures.
    for(let a of g.cars){
      const back=a.s-a.l*.5,front=a.s+a.l*.5;
      if(front<cz+.44||back>cz+VIEW-60)continue;
      // Prevent the chase camera from clipping into a vehicle following the player.
      if(a.s<g.s-2.12&&abs(g.x-a.x)<2.07)continue;
      add(max(cz+.2,a.s),()=>{
        const drift=clamp(a.drift/max(a.v,8),-.19,.19)*a.l*.5;
        const p=this.point(a.x-drift,back),q=this.point(a.x+drift,front);
        if(front-cz>1&&back-cz<80){
          const contact=this.point(a.x-drift,max(back+.18,cz+.95)),w=contact.f*a.w;
          const cen=this.point(a.x,max(cz+1.3,a.s)),len=cen.f*a.w;
          if(back-cz>.7){
            this.path('#10101b9c',[{x:contact.x-w*.49,y:contact.y},{x:contact.x+w*.49,y:contact.y},{x:q.x+q.f*a.w*.46,y:q.y},{x:q.x-q.f*a.w*.46,y:q.y}]);
            c.drawImage(this.shadow,contact.x-w*1.04,contact.y-w*.227,w*1.96,w*.48)
          }
          if(a.s-cz>1)c.drawImage(this.shadow,cen.x-len*1.08,cen.y-len*.31,len*1.98,len*.67)
        }
        c.globalAlpha=clamp(1-(a.s-cz-420)/(VIEW-420),.34,1)*clamp((VIEW-60-(a.s-cz))/90,0,1)*clamp((front-cz-.44)*.7,0,1);
        vehicle(c,a,p,q,this.lights,g.t,this.night);
        c.globalAlpha=1
      })
    }
    draw.sort((a,b)=>b.s-a.s);
    for(let d of draw)d.fn();
  }
  asphalt(far){
    const {H,W,c,road,cz}=this;
    let prev=this.point(0,far),last=floor(prev.y);
    // Project the tarmac in narrow horizontal spans. Adaptive spacing maintains accurate perspective near the camera.
    let depth=far-cz;
    while(depth>.36&&last<H*1.083){
      depth*=.961;
      let s=cz+depth,n=this.point(0,s),end=round(n.y);
      if(end>last){
        const dh=end-last;
        for(let j=0;j<dh;j++){
          let t=(j+.5)/dh,f=prev.f+(n.f-prev.f)*t,m=prev.x+(n.x-prev.x)*t;
          let width=21.8*f,off=m-width*.5;
          const from=max(0,floor(off)),to=min(W,Math.ceil(off+width));
          if(to<=from)continue;
          const v=repeat((cz+this.F/f)*(-55),1024);
          let h=clamp(55*depth*depth/(this.ch*this.F),1,43);
          c.drawImage(road,(from-off)*road.width/width,min(v,1024-h),road.width*(to-from)/width,h,from,last+j,to-from,1)
        }
        prev=n;last=end;
      }
    }
  }
  lamp(s,side){
    const {c,W}=this;
    let a=this.point(side*11.15,s,.63),f=a.f;
    if(a.x+4*f<0||a.x-4*f>W)return;
    c.save();c.translate(a.x,a.y);c.scale(-side*f,-f);
    c.fillStyle='#26252e';c.fillRect(-.153,0,.306,.68);
    c.fillStyle='#373541';c.beginPath();c.moveTo(-.088,0);c.lineTo(-.064,7.3);c.quadraticCurveTo(-.041,8.32,1.04,8.484);c.lineTo(3.04,8.947);c.lineTo(3.04,8.866);c.lineTo(1.052,8.365);c.quadraticCurveTo(.076,8.2,.065,7.3);c.lineTo(.102,0);c.fill();
    this.line2('#db9774',.023,-side*.084,.66,-side*.049,7.52);
    this.line2('#d7a17b',.018,1.02,8.49,2.84,8.916);
    this.rect('#292832',2.789,8.807,1.24,.168);
    this.rect('#ffe1a2',2.85,8.772,1.11,.066);
    c.drawImage(this.lights.bulb,1.84,8.1,3.15,1.48);
    c.restore()
  }
  gantry(s,num){
    let a=this.point(0,s),f=a.f,c=this.c;
    if(a.y-5.43*f<0)return;
    c.save();c.translate(a.x,a.y);c.scale(f,f);
    for(let n of [-11.28,11.28]){
      this.rect('#34313c',n-.168,-8.54,.336,8.54);this.rect('#d49771',n+.091,-8.54,.089,8.54)
    }
    for(let n of [-7.96,-6.76]){
      this.rect('#33303c',-11.44,n,22.88,.172);this.rect('#b5836b',-11.44,n,22.88,.056);
    }
    for(let x=-11.34;x<11;x+=1.32){
      this.line2('#50404a',.074,x,-7.825,x+.66,-6.728);this.line2('#36303a',.074,x+.66,-6.728,x+1.32,-7.86);
    }
    let off=num%2?-1.36:-9.46;
    this.rect('#433d3f',off-.08,-8.753,9.46,3.53);c.drawImage(this.signs[num],off,-8.67,9.3,3.36);
    for(let x=0;x<3;x++){
      let k=off+.975+3.63*x;
      this.rect('#2b2832',k-.055,-5.4,.11,.349);this.rect('#262b34',k-.46,-5.177,.922,.122);this.rect('#ffdfa0',k-.38,-5.207,.74,.049)
    }
    c.restore()
  }
  cable(s){
    const cableH=s=>{
      let z=mod(s);if(z>4400)z-=loop;
      return z<136?2.1+51*((z+104)/240)**2:z<=496?7.6+45.5*((z-316)/180)**2:2+51.1*((688-z)/192)**2;
    };
    let begin=max(s,this.cz+.3),end=min(s+8,s+688-mod(s));
    if(mod(s)>4400)end=s+8;
    if(end<=begin)return;
    for(let side of [-1,1]){
      let a=this.point(12.12*side,begin,cableH(begin)),b=this.point(12.12*side,end,cableH(end));
      if(b.x<-.1*this.W||b.x>this.W*1.1)continue;
      if(s>=begin){
        let d=this.point(12.12*side,begin);
        this.line2('#742c2b',max(.68,d.f*.083),a.x,a.y,d.x,d.y);
        this.line2('#eb8456',max(.36,d.f*.023),a.x+d.f*.044,a.y,d.x+d.f*.044,d.y)
      }
      const w=(a.f+b.f)*.238;
      this.line2('#712329',w,a.x,a.y,b.x,b.y);
      this.line2('#cd4a2d',w*.63,a.x,a.y-.15*w,b.x,b.y-.15*w);
      this.line2('#ff9a50',w*.14,a.x,a.y-.4*w,b.x,b.y-.4*w)
    }
  }
  tower(s){
    const c=this.c,p=this.point(0,s),f=p.f;
    if(s-this.cz<5)return;
    c.save();c.translate(p.x,p.y);c.scale(f,-f);
    for(let k of [-1,1]){
      let x=k*13.18;
      this.rect('#522533',x-2.15,-1,4.3,55.4);
      this.rect('#af3925',x-1.88,-1,3.48,55.2);
      for(let j=0;j<4;j++){
        this.rect('#802321',x-1.88+j*.928,-1,.38,55.3);this.rect('#dc5429',x-1.57+j*.928,-1,.16,55.3)
      }
      this.rect('#ff9755',x+1.83,-1,.21,55.2);
      this.rect('#7e2723',x-1.7,53,3.45,2.14);
      this.rect('#b43d2a',x-1.08,54.2,2.21,1.51);
      this.rect('#ffac6a',x+.7,54,.2,1.56);
      this.rect('#521f26',x-.058,55,.116,1.96);
      this.rect('#ff3521',x-.187,56.57,.38,.38)
    }
    for(let y of [13.4,26.1,38.78,49.47]){
      this.rect('#5d2226',-11.49,y-.31,22.98,2.58);
      this.rect('#b23c28',-11.56,y+.18,23.12,2.15);
      this.rect('#ec7947',-11.56,y+2.205,23.12,.137);
      for(let j=-11;j<11;j+=.724)this.rect('#74251f',j,y+.246,.146,1.914);
      this.rect('#822420',-11.42,y+.36,22.84,.26);
      for(let side of [-1,1])this.line2('#762524',.48,side*11.46,y-1.56,side*9.5,y+.122)
    }
    c.restore();
    this.plane('#351c2733',-10.89,10.89,s-5,s-2)
  }
  overpass(s){
    let {x,y,f}=this.point(0,s),q=this.point(0,s+12);
    const c=this.c;
    this.rect('#252433',-5,y-8.8*f,this.W+10,2.1*f);
    this.rect('#a58b7c',-5,y-8.8*f,this.W+10,1.52*f);
    this.rect('#eaa876',-5,y-8.9*f,this.W+10,.124*f);
    this.rect('#36313a',-5,y-9.58*f,this.W+10,.109*f);
    for(let i=-45;i<=45;i+=2)this.rect('#2d2c32',x+i*f,y-9.6*f,.082*f,.817*f);
    if(q.y-6.7*q.f>y-6.7*f)this.rect('#292635',-5,y-6.72*f,this.W+10,q.y-6.7*q.f-y+6.72*f);
    this.plane('#09102671',-10.86,10.86,s-5,s+7);
  }
  tunnel(s){
    const {c,cz}=this;
    if(s+8<cz+.18)return;
    for(let i of [-1,1]){
      this.face('#393849',i*11.3,s,s+8,.96,6.93);
      this.face('#e5904f',i*11.29,s,s+8,2.38,2.56);
      this.face('#1b2133',i*11.29,s,s+8,3.06,6.9);
      this.face('#606271',i*11.29,s,s+.22,1.01,6.91);
      this.face('#ffa75d',i*11.22,s,s+4,4.93,5.34);
    }
    this.plane('#151627',-11.5,11.5,s,s+8.02,6.91);
    for(let i of [-1,1]){
      this.plane('#fff5d2',i*5-.25,i*5+.25,s,s+5,6.86);
      const p=this.point(i*5,s+3,6.86);
      c.drawImage(this.lights.sun,p.x-2*p.f,p.y-1.45*p.f,4*p.f,2.9*p.f)
    }
  }
  // your car: an orange coupe, drawn as the traffic is (vehicles.js) at its place on the road - its nose swung the way
  // you're steering, leaning into the bends, its brake lights on as you brake. (It used to be a sprite sheet,
  // assets/veloce.webp, but that file was cut short when it was uploaded - it never showed, only its shadow.)
  player(g,high){
    const {c}=this;
    const a=this.me||(this.me={w:1.92,l:4.49,h:1.31,type:2,color:8,braking:false});
    const yaw=clamp(g.vx/max(g.v,8),-.2,.2)*a.l*.5;a.braking=g.brake>.12;
    const back=g.s-a.l*.5,front=g.s+a.l*.5;
    const p=this.point(g.x-yaw,back),q=this.point(g.x+yaw,front);
    const contact=this.point(g.x-yaw,back+.18),w=contact.f*a.w,cen=this.point(g.x,g.s),len=cen.f*a.w;
    this.path('#10101b9c',[{x:contact.x-w*.49,y:contact.y},{x:contact.x+w*.49,y:contact.y},{x:q.x+q.f*a.w*.46,y:q.y},{x:q.x-q.f*a.w*.46,y:q.y}]);
    c.drawImage(this.shadow,contact.x-w*1.04,contact.y-w*.227,w*1.96,w*.48);
    c.drawImage(this.shadow,cen.x-len*1.08,cen.y-len*.31,len*1.98,len*.67);
    c.save();c.translate(p.x,p.y);c.rotate(-g.lean*.02);c.translate(-p.x,-p.y);
    vehicle(c,a,p,q,this.lights,g.t,this.night);
    c.restore()
  }
  hood(g){
    const {W,H,c}=this;
    let color=c.createLinearGradient(0,H*.839,0,H);
    color.addColorStop(0,'#f5822d');color.addColorStop(.59,'#ffab60');color.addColorStop(.9,'#d53c09');color.addColorStop(1,'#4d1a19');
    c.fillStyle=color;c.beginPath();c.moveTo(-W*.1,H*.975);c.quadraticCurveTo(.047*W,.845*H,.237*W,H*.884);c.bezierCurveTo(.34*W,.91*H,.66*W,.91*H,.763*W,.884*H);c.quadraticCurveTo(W*.953,H*.845,W*1.1,H*.975);c.lineTo(W*1.16,H*1.14);c.lineTo(-W*.16,H*1.14);c.fill();
    for(let n of [-1,1])this.line2('#ffcd8f',3,W*(.5+n*.27),H*.887,W*(.5+n*.164),H)
  }
}
