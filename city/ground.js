import {rng} from './physics.js'
// a lake chunk: open water, and on the lake's outer sides the road round it, a curb, the beach, the shallows
function lakeGround(c,lot,detail,rect,r){
 const {ci,cj,island}=lot.lake
 rect(-.12,-.12,48.24,48.24,lot.lake.ocean?'#1384ad':'#1aaecb')
 // a little deeper toward the middle of the lake (the ocean: deep blue all over, lighter only in the shallows)
 if(lot.lake.ocean){
  for(const [on,x0,y0,x1,y1] of [[ci===0,0,0,30,0],[ci===2,48,0,18,0],[cj===0,0,0,0,30],[cj===2,0,48,0,18]])if(on){
   const g=c.createLinearGradient(x0,y0,x1||x0,y1||y0);g.addColorStop(.3,'#1aaecb');g.addColorStop(1,'#1aaecb00');c.fillStyle=g;c.fillRect(0,0,48,48)}
 }else{
  const g=c.createRadialGradient((1-ci)*48+24,(1-cj)*48+24,10,(1-ci)*48+24,(1-cj)*48+24,90);g.addColorStop(0,'#1592b8');g.addColorStop(1,'#1592b800')
  c.fillStyle=g;c.fillRect(0,0,48,48)
 }
 const sides=[[ci===0,'w'],[ci===2,'e'],[cj===0,'s'],[cj===2,'n']].filter(s=>s[0]).map(s=>s[1])
 // (along the side: -.12 to 48.12, over the overlap with the next tile, or the water shows through at the seam)
 const band=(s,a,b,col)=>s==='w'?rect(a,-.12,b-a,48.24,col):s==='e'?rect(48-b,-.12,b-a,48.24,col):s==='s'?rect(-.12,a,48.24,b-a,col):rect(-.12,48-b,48.24,b-a,col)
 for(const s of sides){band(s,12.6,15.4,'#52dacc');band(s,12.4,13.1,'#d3fff4')}
 for(const s of sides)band(s,6.6,12.6,'#ffdf9b')
 for(const s of sides){band(s,-.12,6.6,'#66697a');band(s,6.47,6.85,'#d5cbbc')}     // (from -.12 across too, for the same reason)
 // the road's yellow dashes along the lake's edge (the neighbouring chunk has the other half of the road)
 for(const s of sides)for(let k=0;k<9;k++){const t=8.7+k*3.565;if(s==='w')rect(-.05,t,.22,2.08,'#ffd35c');else if(s==='e')rect(47.83,t,.22,2.08,'#ffd35c');else if(s==='s')rect(t,-.05,2.08,.22,'#ffd35c');else rect(t,47.83,2.08,.22,'#ffd35c')}
 if(island){c.fillStyle='#52dacc';c.beginPath();c.arc(24,24,17,0,Math.PI*2);c.fill();c.fillStyle='#ffdf9b';c.beginPath();c.arc(24,24,15,0,Math.PI*2);c.fill();c.fillStyle='#96d966';c.beginPath();c.arc(24,24,9,0,Math.PI*2);c.fill()}
 // ripples on the open water
 if(detail)for(let k=0;k<26;k++){const x=r()*48,y=r()*48;if(island&&Math.hypot(x-24,y-24)<18)continue;rect(x,y,.9+r()*1.4,.13,lot.lake.ocean?'#7fd3e6':'#8ce7db')}
}
// a desert chunk (world.js): asphalt roads round the edge with sand blown onto them, then sand in soft dune ridges and
// pebbles; a canyon's is redder; a dry wash's channel down the middle; the oasis pond with grass and shallows round it
function desertGround(c,lot,detail,rect,r){
 const z=lot.zone,canyon=z==='Canyon',sand=canyon?'#e9b07a':'#f1d18f'
 rect(-.12,-.12,48.24,48.24,'#6c6e7b')
 for(let k=0;k<4;k++){
  c.save();c.translate(24,24);c.rotate(Math.PI*.5*k);c.translate(-24,-24)
  for(let i=0;i<9;i++)rect(8.7+i*3.565,-.05,2.08,.22,'#ffd35c')
  if(detail)for(let i=0;i<6;i++){c.fillStyle=sand+'aa';c.beginPath();c.ellipse(9+i*6+r()*2,6.4,1.6+r()*1.8,.55+r()*.3,0,0,Math.PI*2);c.fill()}
  c.restore()
 }
 c.fillStyle=sand;c.beginPath();c.roundRect(6.6,6.6,34.8,34.8,1.6);c.fill()
 for(let k=0;k<5;k++){
  const y=10.5+k*6.3+r()*2,a=r()*2.4
  c.strokeStyle=canyon?'#d7965f':'#e2bb74';c.lineWidth=.6;c.beginPath();c.moveTo(7.6,y);c.bezierCurveTo(18,y-3-a,28,y+3+a,40.4,y-1);c.stroke()
  c.strokeStyle=canyon?'#f6c592':'#fbe3a8';c.lineWidth=.32;c.beginPath();c.moveTo(7.6,y-.55);c.bezierCurveTo(18,y-3.55-a,28,y+2.45+a,40.4,y-1.55);c.stroke()
 }
 if(z==='Dry wash'){
  rect(14,6.6,20,34.8,'#dcae6e');rect(14,6.6,.5,34.8,'#c99a5c');rect(33.5,6.6,.5,34.8,'#c99a5c')
  for(let k=0;k<14;k++){c.strokeStyle='#c4925a';c.lineWidth=.12;const x=15+r()*18,y=8+r()*32;c.beginPath();c.moveTo(x,y);c.lineTo(x+r()*3-1.5,y+r()*2);c.lineTo(x+r()*3-1.5,y+r()*3);c.stroke()}
 }
 if(detail)for(let k=0;k<34;k++)rect(7+r()*34,7+r()*34,.22+r()*.2,.22,canyon?'#b8774a':'#d9b26c')
 if(lot.pond){
  for(const [rad,col] of [[14.2,'#a6cf63'],[12.3,'#e8d29a'],[11.6,'#7fd6c4'],[11,'#2bb0c8'],[7,'#2299b8']]){c.fillStyle=col;c.beginPath();c.arc(24,24,rad,0,Math.PI*2);c.fill()}
  if(detail)for(let k=0;k<10;k++){const a=r()*6.28,d=r()*8;rect(24+Math.cos(a)*d,24+Math.sin(a)*d,.9+r(),.12,'#8ce7db')}
 }
}
export function ground(c,lot,detail){
 const {coast,zone:z,rural}=lot,r=rng(527)
 const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
 if(lot.lake)return lakeGround(c,lot,detail,rect,r)
 if(lot.desert)return desertGround(c,lot,detail,rect,r)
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
