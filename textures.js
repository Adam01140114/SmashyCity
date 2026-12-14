// Procedural surfaces for road, skyline props, lights and signs.
export function surface(w,h,paint){
  let c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h);return c;
}
const random=seed=>()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
export function roadTexture(){
  const rand=random(63849);
  return surface(1792,1024,(ctx,w,h)=>{
    let field=ctx.createImageData(w,h),arr=field.data;
    let bands=[];
    for(const [cols,rows,power] of [[42,8,10],[18,5,14],[110,16,7],[418,26,6],[450,256,14]]){
      let av=Float32Array.from({length:cols*rows},()=>power*(rand()-.5));
      bands.push((x,y)=>{
        const u=x*cols/w,v=y*rows/h;
        const i=u|0,j=v|0,a=u-i,b=v-j,l=j*cols,m=((j+1)%rows)*cols,n=(i+1)%cols;
        return (av[l+i]*(1-a)+av[l+n]*a)*(1-b)+(av[m+i]*(1-a)+av[m+n]*a)*b
      })
    }
    for(let x=0;x<w;x++){
      const off=(x/w-.5)*21.8, lane=Math.abs(off-3.84*Math.round(off/3.84));
      let k=-14*Math.exp(-(((lane-.89)/.42)**2))-5*Math.exp(-(((lane-.87)/.17)**2))+(rand()-.5)*5;
      k-=Math.max(0,(Math.abs(off)-9.68)*28);
      k-=(Math.abs(off)>9.92?8:0);
      for(let y=0;y<h;y++){
        let a=(y*w+x)*4,n=(rand()+rand()+rand()-1.5)*32+k;
        for(let j=0;j<bands.length;j++)n+=bands[j](x,y);
        const v=80+n;
        arr[a]=v*.96;arr[a+1]=v;arr[a+2]=v*1.065+5;arr[a+3]=255;
      }
    }
    ctx.putImageData(field,0,0);
    for(let i=0;i<68;i++){
      let x=rand()*w,y=rand()*h;
      ctx.beginPath();ctx.moveTo(x,y);
      for(let j=0;j<17;j++)ctx.lineTo(x+=(rand()-.5)*3,y+=rand()*7)
      ctx.lineWidth=rand()*1.7;ctx.strokeStyle='rgba(19,18,21,.16)';ctx.stroke()
    }
    for(let k=-2;k<3;k++){
      let x=w*(.5+(k*3.84-1.22)/21.8);
      ctx.fillStyle='#11152438';ctx.fillRect(x,0,1.4,h);
      ctx.fillStyle='#a3a9bd29';ctx.fillRect(x+1.45,0,1.1,h);
    }
  })
}
export const glow=(color,power=.45)=>surface(128,128,(c,w,h)=>{
  let gr=c.createRadialGradient(64,64,0,64,64,64);
  for(let [stop,op] of [[0,1],[.1,.7],[.3,.27],[.57,.09],[1,0]])gr.addColorStop(stop,'rgba('+color+','+op*power+')');
  c.fillStyle=gr;c.fillRect(0,0,w,h)
});
export function shadow(){
  return surface(400,256,(c,w,h)=>{
    for(let [blur,alpha,margin] of [[27,.6,43],[11,.67,62],[4,.62,76]]){
      c.fillStyle='rgba(5,6,12,'+alpha+')';c.filter='blur('+blur+'px)';c.beginPath();c.roundRect(margin,margin*.85,w-2*margin,h-1.7*margin,27);c.fill();
    }
  })
}
export function makeSign(dest,route,sub,exit){
  return surface(720,260,(c,w,h)=>{
    c.beginPath();c.roundRect(4,4,w-8,h-8,14);c.lineWidth=8;c.strokeStyle='#303039';c.stroke();
    const g=c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'#0d5955');g.addColorStop(1,'#08776c');
    c.fillStyle=g;c.fill();c.beginPath();c.roundRect(13,12,w-26,h-24,10);c.strokeStyle='#fff8df';c.lineWidth=5;c.stroke();
    c.textAlign='center';c.fillStyle='#fff9ed';
    if(route){
      c.beginPath();c.moveTo(214,33);c.lineTo(250,38);c.lineTo(276,34);c.quadraticCurveTo(294,94,246,101);c.quadraticCurveTo(198,98,214,33);c.fill();
      c.fillStyle='#192639';c.font='bold 35px Arial';c.fillText(route,245,80);
      c.fillStyle='#fff7e2';c.font='bold 47px Arial';c.fillText(sub,405,86)
    }else{c.font='bold 39px Arial';c.fillText(sub,360,78)}
    c.font='bold 73px Arial';c.fillText(dest,360,169,640);
    if(exit){
      c.font='bold 42px Arial';c.fillText('1 MILE',360,224);
    }else for(let x of [180,540]){
      c.beginPath();c.moveTo(x-10,187);c.lineTo(x+10,187);c.lineTo(x+10,207);c.lineTo(x+41,195);c.lineTo(x+41,208);c.lineTo(x,233);c.lineTo(x-41,208);c.lineTo(x-41,195);c.lineTo(x-10,207);c.fill()
    }
  })
}
export function palm(seed){
  const rand=random(seed);
  return surface(428,810,(c)=>{
    c.translate(215,217);
    let bend=rand()*66-33;
    for(let i=0;i<2;i++){
      c.beginPath();c.moveTo(bend+i*7,600);c.quadraticCurveTo(-7+i*4,120,i*5,0);c.lineWidth=i?3:17;c.strokeStyle=i?'#bc7754':'#382d35';c.stroke()
    }
    for(let j=0;j<46;j++){
      let angle=6.283*j/46+rand()*.15,len=101+rand()*114,dx=Math.cos(angle)*len,dy=Math.sin(angle)*len*.73+20,k=rand()*65+46;
      let at=t=>[dx*t,dy*t-4*t*(1-t)*k];
      c.strokeStyle=['#283133','#283138','#252834','#302526','#4b442d','#393839'][j%6];
      c.lineWidth=2;c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(dx*.5,dy*.5-k*2,dx,dy);c.stroke();
      for(let i=0;i<35;i++){
        let t=rand()*.94,[x,y]=at(t),[u,v]=at(t+.07);
        let q=(rand()-.34)*38*(1-t)+6;
        c.beginPath();c.moveTo(x,y);c.quadraticCurveTo((x+u)*.5+q*.4,(y+v)*.5,u+q, v+(1-t)*(16+rand()*32));c.lineWidth=rand()*2+1.4;c.stroke()
      }
    }
  })
}
export function building(seed){
  let rand=random(647+seed);
  return surface(360,854,(c,w,h)=>{
    let n=seed%3;
    const edge=.61+rand()*.19,b=~~(w*edge),y0=45+seed*7;
    const g=c.createLinearGradient(0,0,w,0);
    g.addColorStop(0,['#272433','#484653','#393947'][n]);
    g.addColorStop(edge-.01,['#544c59','#887974','#6e5d5c'][n]);
    g.addColorStop(edge,['#9a7063','#bf8a66','#58505a'][n]);
    g.addColorStop(1,['#de975f','#f5ab74','#c68053'][n]);
    c.fillStyle=g;c.fillRect(0,y0,w,h-y0);
    c.fillRect(30,y0-14,240,15);c.fillRect(44,y0-26,100,14);
    if(seed%2===0){c.fillStyle='#313341';c.fillRect(123,0,3,y0);c.fillRect(61,18,3,y0)}
    c.fillStyle='#272735';c.fillRect(0,y0,w,7);
    let sz=[14,9,16][n],height=[16,21,12][n];
    for(let y=y0+8;y<h;y+=height){
      for(let x=1;x<w;){
        const step=x<b?sz:sz*.5;
        let a=rand();c.fillStyle=a<.046?'rgba(255,216,153,.66)':a<.082?'rgba(251,139,67,.4)':'rgba(14,25,44,'+(rand()*.28+.32)+')';
        c.fillRect(x,y,step-1,height-(n===1?6:2));x+=step
      }
      if(n===1||rand()<.07){c.fillStyle='#02102e47';c.fillRect(0,y-3,w,3)}
    }
    for(let i=0;i<14;i++){
      c.fillStyle='rgba(22,23,38,.23)';c.fillRect(rand()*w,y0,rand()*23,h)
    }
    c.fillStyle='#efbe8590';c.fillRect(b,y0,2,h);c.fillRect(b+1,y0,w-b,3)
  })
}
