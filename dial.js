export function drawDial(canvas,rpm){
  const c=canvas.getContext('2d'),u=Math.PI/180;
  c.clearRect(0,0,600,600);
  c.save();c.translate(300,300);
  const g=c.createRadialGradient(0,0,16,0,0,294);
  g.addColorStop(0,'#0a0b1190');g.addColorStop(.7,'#090e1666');g.addColorStop(.94,'#06091629');g.addColorStop(1,'#07081800');
  c.fillStyle=g;c.fillRect(-300,-300,600,600);
  const start=138,range=264,angle=n=>(start+range*n/9)*u;
  const arc=(r,w,color,a,b)=>{
    c.beginPath();c.arc(0,0,r,angle(a),angle(b));c.lineWidth=w;c.strokeStyle=color;c.stroke()
  };
  arc(278,3,'#ffffff54',0,9);
  arc(256,13,'#ffffff40',0,9);
  arc(256,13,'#ff4a1f',7.5,9);
  arc(256,13,'#fff',0,Math.min(rpm/1000,7.5));
  if(rpm>7500)arc(256,13,'#ff914a',7.5,rpm/1000);
  for(let n=0;n<=45;n++){
    const a=angle(n*.2),big=n%5===0,r=big?207:223;
    c.beginPath();c.moveTo(Math.cos(a)*241,Math.sin(a)*241);c.lineTo(Math.cos(a)*r,Math.sin(a)*r);
    c.strokeStyle=n>37?'#ff582a':big?'#fff':'#ffffffce';
    c.lineWidth=big?5:2.85;c.stroke();
    if(big){
      c.font='700 28px Mont,Arial';c.textBaseline='middle';c.textAlign='center';c.fillStyle=n>37?'#ff6941':'#fff';c.fillText(n/5,Math.cos(a)*182,Math.sin(a)*182)
    }
  }
  c.rotate(angle(rpm/1000));c.fillStyle='#ff631c';
  c.shadowColor='#ff4211';c.shadowBlur=12;
  c.beginPath();c.moveTo(289,-7);c.lineTo(192,0);c.lineTo(289,7);c.fill();
  c.restore()
}
