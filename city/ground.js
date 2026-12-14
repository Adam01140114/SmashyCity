import {rng} from './physics.js'
export function ground(c,lot,detail){
 const {coast,zone:z,rural}=lot,r=rng(527)
 const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
 rect(-.12,-.12,48.24,48.24,'#66697a')
 for(let k=0;k<4;k++){
  c.save();c.translate(24,24);c.rotate(Math.PI*.5*k);c.translate(-24,-24)
  for(let i=0;i<9;i++)rect(8.7+i*3.565,-.05,2.08,.22,'#ffd35c')
  rect(7.26,5.96,33.48,.112,'#dad6cb');rect(0,2.92,48,.77,'#3234470e')
  if(!rural){
   for(let t=0;t<6;t++){rect(6.66,.32+t*.976,1.88,.59,'#f4efdd');rect(39.46,.32+t*.976,1.88,.59,'#f4efdd')}
   rect(9,0,.154,6,'#ece6d9');rect(38.85,0,.154,6,'#ece6d9')
  }
  if(detail){rect(18,5.4,1.1,.49,'#42495d');for(let i=0;i<5;i++)rect(18+i*.22,5.43,.075,.45,'#858699')}
  c.restore()
 }
 for(let [v,k] of [[6.47,'#4d5264'],[6.61,'#f7ead4'],[6.85,'#d5cbbc'],[9,z==='Dry lake'?'#ffdf9b':z==='Freight yards'?'#b8b1a0':rural?'#88bd66':coast?'#96d966':'#9fd265']]){
  c.fillStyle=k;c.beginPath();c.roundRect(v,v,48-2*v,48-2*v,1.1);c.fill()
 }
 if(detail)for(let j=0;j<16;j++)for(let v of [6.92,39]){
  let q=7.6+j*2.19;rect(v,q,2.1,.035,'#aaa7a1');rect(q,v,.035,2.1,'#aaa7a1')
 }
 if(!rural&&!coast){
  rect(9,22.5,30,3.44,'#c3b9a7');rect(22.5,9,3.47,30,'#c3b9a7')
  for(let x of [9.55,25.45])for(let y of [9.67,25.66])rect(x,y,13.4,12.8,'#c4bca9')
 }
 if(z==='Orchards'){rect(9,9,30,2.56,'#a97850');for(let j=0;j<6;j++)rect(10,29+j*1.62,16,1.28,j%2?'#9bbc46':'#bbc456')}
 if(coast){
  for(let [v,col] of [[12,'#ffdf9b'],[18,'#d3fff4'],[18.56,'#52dacc'],[19.64,'#27c8ce'],[21,'#1bb8ce']])rect(v,6.6,48-2*v,34.8,col)
  for(let j=0;j<29;j++){
   let x=j%2?18.07:29.4,a=7+j*1.19
   rect(x+r()*.64-.33,a,.36,1.95,'#f7fff0');rect(20+r()*7,a,r()*.792,.145,'#8ce7db')
  }
 }
 if(detail)for(let i=0;i<120;i++){
  let x=r()*48,y=r()*48
  if(coast&&x>17.7&&x<30.3)continue
  rect(x,y,.14+r()*.28,.1+r()*.1,r()<.4?'#fffbbd65':'#52494925')
 }
}
