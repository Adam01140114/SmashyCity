// Aligned in perspective at the rear and front axles. All dimensions in metres.
const paints=[
 ['#111621','#37404e','#10161f','#687488','#282733'],
 ['#b0acaa','#f8f3e5','#868693','#fffff7','#766f73'],
 ['#474c58','#848da0','#383c4a','#c7c2bd','#47414a'],
 ['#8b0e18','#ef3023','#600b19','#fa7852','#510c14'],
 ['#0b314b','#1478b0','#10223c','#73b1d3','#112137'],
 ['#25232d','#454452','#181621','#706e7b','#171625'],
 ['#594b3c','#bc986d','#3e312d','#e6b588','#493735'],
 ['#373f47','#5a716b','#182729','#9da397','#243236'],
 // (8: yours - Smashy City orange: scene.js player)
 ['#8a2c06','#ff641c','#5e1d05','#ffb27a','#4a1704']
]
export function vehicle(ctx,a,back,front,lights,t,night){
  let {x:x0,y:y0,f:f0}=back,{x:x1,y:y1,f:f1}=front;
  const b=a.w*.5,sign=x0>x1?-1:1,h=a.h,w=f0*b;
  if(Math.min(x0-w,x1-b*f1)>ctx.canvas.width||Math.max(x0+w,x1+b*f1)<0)return;
  const paint=paints[a.color],suv=a.type===1,truck=a.type===3,pickup=a.type===5,coupe=a.type===2,hatch=a.type===4;
  let c=ctx;
  function poly(col,...points){
    c.fillStyle=col;c.beginPath();c.moveTo(points[0],points[1]);for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);c.closePath();c.fill()
  }
  function grad(y,z,...cols){const g=c.createLinearGradient(0,y,0,z);cols.forEach((k,i)=>g.addColorStop(i/(cols.length-1),k));return g}
  function rect(col,x,y,w,h,r=0){c.fillStyle=col;
    if(r){c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}else c.fillRect(x,y,w,h)
  }
  if(f0<7){
    rect(paint[0],x0-w,y0-f0*h,w*2,h*f0);
    rect('#2b2a35',x0-w*.8,y0-f0*(h-.1),1.6*w,h*f0*.29);
    rect('#ff5736',x0-w*.96,y0-.78*f0,w*.6,1.25);rect('#ff5736',x0+w*.36,y0-.78*f0,w*.6,1.25);return
  }
  let dx=(x1-x0)/f0,dy=(y0-y1)/f0,r=f1/f0;
  c.save();c.translate(x0,y0);c.scale(f0*sign,-f0);
  dx*=sign;
  const X=(u,d)=>u*b*(1+(r-1)*d)+dx*d,Y=(v,d)=>v*(1+(r-1)*d)+dy*d;
  const lower=suv||pickup?1.14:hatch?1:.946;
  const lightSide=sign<0?paint[3]:paint[0];
  const glass=grad(lower,h,'#161622','#35394a','#171d2b','#56586a');
  function side(m,points){
    let out=[];for(const [u,v,d] of points)out.push(X(u,d),Y(v,d));poly(m,...out)
  }
  if(truck){
    side('#343341',[[.8,.17,0],[.98,.17,.95],[1,1.1,1],[1,1.2,0]]);
    side(grad(.4,2.8,'#424658','#bfaa97','#989694'),[[1,.39,.7],[.98,.32,1],[.91,1.88,1],[.84,2.88,.95],[.99,3,.72]]);
    side('#2c2a31',[[1,1.61,.75],[.99,1.6,.99],[.89,2.5,.96],[1,2.56,.75]]);
    side(grad(.75,3.5,'#857d7b',sign<0?'#fcdfba':'#c3b6a7','#92939c'),[[1,.81,0],[1,.8,.735],[1,3.48,.735],[1,3.51,0]]);
    for(let i=0;i<14;i++){
      let d=i*.052;
      side('#27233135',[[1,.8,d],[1,.8,d+.002],[1,3.47,d+.002],[1,3.47,d]]);
    }
  }else{
    let deck=pickup?.42:suv||hatch?.055:coupe?.27:.193,roof=pickup?.47:suv||hatch?.139:coupe?.48:.378;
    let far=pickup?.714:.669;
    side(grad(.12,1.31,'#22202a',paint[2],paint[0],lightSide,paint[1],paint[2]),[[.9,.195,.01],[.94,.164,.89],[.97,.28,1],[1,.735,.98],[.98,lower,.81],[1,lower,.07],[1,.73,0]]);
    side('#15141bd1',[[1,.18,.03],[1,.17,.98],[1,.29,.98],[1,.29,.03]]);
    side(paint[3],[[1,lower-.037,.03],[1,lower-.04,.84],[1,lower-.017,.84],[1,lower-.017,.03]]);
    side(grad(lower,h,paint[1],paint[0],lightSide),[[.87,lower-.046,deck],[.993,lower-.033,.86],[.868,h-.021,far],[.798,h,roof],[.82,h-.11,roof-.04]]);
    side(glass,[[.97,lower+.025,deck+.038],[.977,lower+.032,.827],[.895,h-.09,far],[.88,h-.076,roof+.02]]);
    side('#171924',[[.967,lower+.023,.5],[.967,lower+.023,.543],[.852,h-.052,.544],[.858,h-.052,.51]]);
    side('#17142188',[[1.001,.275,.52],[1,.275,.524],[1,lower,.53],[1,lower,.526]]);
    for(let d of [.318,.56])side(paint[2],[[1,lower-.12,d],[1,lower-.12,d+.048],[1,lower-.087,d+.05],[1,lower-.087,d]]);
    side(grad(lower,h,paint[0],paint[1],paint[3]),[[.85,h-.026,roof],[-.85,h-.026,roof],[-.82,h,far],[.82,h,far]]);
    side('#171624',[[.915,lower+.07,.738],[1.16,lower+.03,.71],[1.15,lower+.153,.704],[.975,lower+.174,.721]]);
    side(paint[1],[[.92,lower+.14,.727],[1.16,lower+.135,.701],[1.13,lower+.192,.702],[.966,lower+.189,.725]]);
    if(pickup){
      side('#15151d',[[.87,1.13,.024],[-.87,1.13,.024],[-.91,1.13,deck],[.91,1.13,deck]]);
      side(paint[3],[[.88,1.16,0],[1,1.16,0],[1,1.16,.42],[.88,1.16,.42]])
    }
    side('#1e1f29',[[-.95,lower,deck],[-.836,h-.022,roof],[.84,h-.022,roof],[.956,lower,deck]]);
    side(grad(lower,h,'#191923','#34333b','#242c3e','#696478'),[[-.86,lower+.052,deck],[-.757,h-.075,roof],[.76,h-.075,roof],[.867,lower+.052,deck]]);
    side(paint[1],[[-.955,lower,deck],[-.822,h-.036,roof],[-.749,h-.036,roof],[-.862,lower,deck]]);
    side(grad(1,1.54,paint[0],paint[3],paint[1]),[[.96,lower,deck],[.861,h-.024,roof],[.744,h-.024,roof],[.854,lower,deck]]);
    side('#ff3828',[[-.245,h-.082,roof],[.245,h-.082,roof],[.245,h-.055,roof],[-.245,h-.055,roof]]);
    if(!pickup)side(grad(lower-.15,lower+.33,paint[2],paint[1],paint[3]),[[-.959,lower-.03,.018],[.968,lower-.03,.018],[.94,lower+.016,deck],[-.94,lower+.016,deck]]);
    if(suv||hatch)side(paint[3],[[-.858,h-.07,.095],[.869,h-.07,.095],[.84,h,.179],[-.84,h,.179]]);
  }
  for(let d of [truck?.86:.825,truck?.24:.183]){
    const scale=1+(r-1)*d,x=X(1,d),y=Y(0,d),R=(truck?.439:suv||pickup?.375:.339)*scale;
    c.save();c.translate(x,y+R);
    const angle=Math.min(.94,Math.abs((x0-x1)/f0)/Math.max(.001,a.l*r)*.9);
    c.scale(Math.max(.16,angle),1);
    for(let [ratio,color] of [[1,'#0f1016'],[.745,'#282732'],[.69,'#949199'],[.63,'#464652'],[.45,'#1b1b25'],[.19,'#71707d']]){
      c.beginPath();c.arc(0,0,R*ratio,0,Math.PI*2);c.fillStyle=color;c.fill();
    }c.restore();
  }
  c.scale(b,1);
  const black='#15151c',chrome='#afa6a1',red=a.braking?'#fff3bc':'#ff4b33';
  for(let p of [-.973,.712])rect('#0a0a11',p,.008,.261,truck?.8:.45,.049);
  if(truck){
    rect('#26242d',-.89,.217,1.8,.812);rect('#8c8987',-1.002,.69,2.004,h-.69,.048);
    rect(grad(.86,h,'#8d8b8a','#d9cec4','#d1c5b8'),-.934,.93,1.868,h-1.02);
    for(let i=0;i<16;i++)rect('#23222b49',-.925,1.015+i*.15,1.85,.018);
    rect('#34333b',-.999,.692,2,.202);
    for(let x of [-.895,.58]){
      rect('#bf1221',x,.695,.316,.13);rect(red,x+.017,.734,.284,.046);
      rect('#57565a',x+.15,.94,.045,2.52);
    }
    rect(chrome,-.987,.267,1.974,.121);rect('#efdbc2',-.21,.692,.42,.155);
  }else{
    rect(grad(.151,lower,'#101117',paint[2],paint[0],paint[1],paint[2]),-.994,.189,1.99,lower-.172,.119);
    rect(grad(.16,.49,'#101019','#272630',paint[2]),-.94,.18,1.88,.189,.045);
    rect(paint[1],-.921,lower-.058,1.852,.063,.031);
    rect('#22212a',-.918,.351,1.836,.024);
    if(suv||hatch||pickup)rect('#37313a86',-.719,.523,1.438,.4,.044);
    else poly('#241e293d',-.77,lower-.129,.77,lower-.129,.52,.552,-.52,.552);
    rect(pickup?'#201e25':chrome,-.56,lower-.216,1.12,.021);
    rect('#13141a',-.243,.465,.486,.209,.012);rect('#dfd6c2',-.218,.482,.436,.166,.012);
    if(w>24){
      c.save();c.scale(sign,-1);c.font='bold .097px Arial';c.textAlign='center';c.fillStyle='#353244';
      c.fillText(String(1+a.color)+'LK'+String(234+a.type*84),0,-.523,.334);
      c.fillStyle='#a63c3d';c.fillRect(-.094,-.621,.188,.014);c.restore()
    }else rect('#5e5660',-.171,.538,.333,.051);
    rect(chrome,-.064,lower-.165,.128,.065,.022);
    for(let n of [-1,1]){
      c.save();c.scale(n,1);
      let y=lower-.21;
      if(pickup||hatch){
        rect('#55101a',.715,y-.144,.254,.368,.032);
        rect(red,.773,y-.111,.153,.301,.017);
        rect('#f3c0a4',.773,y-.008,.141,.045)
      }else{
        const d=coupe?.21:.44;
        poly('#4e0b17',d,y+.048,.747,y+.136,.992,y+.112,.951,y-.054,.578,y-.075);
        poly('#f51b23',d+.03,y+.051,.78,y+.117,.976,y+.089,.946,y-.026,.587,y-.05);
        poly(red,d+.05,y+.058,.82,y+.091,.97,y+.074,.939,y+.013,.786,y+.039);
        rect(a.braking?'#ffac7c':'#e74f41',.65,y-.031,.253,.025);
      }
      rect('#c7291c',.773,.394,.157,.032,.007);
      rect('#86838b',.608,.209,.193,.092,.026);rect('#0a0911',.626,.222,.152,.069,.026);
      if(a.ind===n*sign&&t%1<.48)rect('#ffdb61',.798,y-.04,.186,.138,.022);
      c.restore()
    }
    if(coupe)rect('#ff3222',-.424,.777,.848,.027)
  }
  if(f0>13){
    let y=truck?.761:lower-.161;
    c.globalCompositeOperation='lighter';
    c.globalAlpha=a.braking?.95:night?.67:.41;
    for(let n of [-1,1])c.drawImage(lights.red,n*.806-.722,y-.45,1.444,.9)
  }
  c.restore();
}
