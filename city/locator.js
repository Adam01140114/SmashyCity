// Draw above the scene, so a truck or roof cannot hide the newly selected car.
export function locator(c,g,q,x,y,w,h){
 if(!q?.car||q.out||!Number.isFinite(x+y))return
 const a=q.car,age=g.t-(q.boarded??-10)
 const busy=g.cars.some(b=>b!==a&&Math.abs(a.z-b.z)<2.5&&Math.hypot(b.x-a.x,b.y-a.y)<6.5)
 if(busy)q.markUntil=g.t+.75
 const fade=Math.min(1,Math.max(0,(4.5-age)*2,((q.markUntil||0)-g.t)*3))
 if(!fade)return
 c.save()
 const s=Math.max(.76,Math.min(1.55,Math.min(w,h)/620))
 c.translate(x,y);c.scale(s,s);c.globalAlpha=fade
 c.lineJoin='round';c.strokeStyle='#102039';c.lineWidth=3
 c.fillStyle=q.idx?'#6ccaff':'#ffd047'
 c.beginPath();c.moveTo(-10,-11);c.lineTo(0,0);c.lineTo(10,-11);c.closePath();c.stroke();c.fill()
 if(age<4){
  c.beginPath();c.roundRect(-23,-35,46,21,7);c.fill();c.stroke()
  c.textAlign='center';c.textBaseline='middle';c.font='900 13px Arial'
  c.fillStyle='#102039';c.fillText('YOU',0,-24)
 }
 c.restore()
}
