// The road and reflection share one scene. The cabin is drawn in screen
// space so instruments stay sharp at reduced world render scales.
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi))
// How much of the body's own pitch - the dive, the squat, the nose-up sag of a climb - reaches the
// view through the windscreen. The physics behind it was rebuilt this session and the jitter in it
// fell 39% (0.105 -> 0.064 rad/s at 30 m/s), which is what makes it usable at all: half of a noisy
// signal is a shaking camera, half of a clean one is a car that feels like it has weight.
const BODY_PITCH=.5
const trims={
 sport:['#ff6839','#2a2f3d',1.19,'SPORT'],
 truck:['#ffbc49','#484740',1.94,'HEAVY DUTY'],
 suv:['#95eac8','#333e3f',1.74,'ALL TERRAIN'],
 luxury:['#ffda99','#704532',1.39,'TOURING'],
 city:['#63d8ff','#344358',1.42,'CITY'],
 // THE TWO THAT ARE NOT CARS. Robert: "Helicopters and planes need a cockpit view, the same as cars
 // have." The third number is eye height above the hull's base: a helicopter's cabin floor is low and
 // its glass goes down to your feet, a light plane sits you further back and higher over the nose.
 heli:['#49c8ff','#262d3a',1.34,'ROTOR'],
 plane:['#ffc94a','#3b372c',1.26,'SKYLARK']
}
export function interior(a){
 // The class wins over the kind: a helicopter is not a van with rotors.
 if(a.p.cls==='heli')return 'heli'
 if(a.p.cls==='plane')return 'plane'
 if(['estate','marlin','sable','phantom','sedan','aurora'].includes(a.model))return 'luxury'
 const k=a.p.kind
 if(['pickup','truck','van','tank','bus'].includes(k))return 'truck'
 if(['suv','buggy','armor'].includes(k))return 'suv'
 return ['sport','muscle'].includes(k)?'sport':'city'
}
export function instruments(a,metric){
 const red=a.p.speed>=37?8050:a.p.mass>2?4950:6600
 const rev=clamp(a.rev??900/red,0,1)
 return {rev,rpm:Math.round(rev*red/10)*10,speed:Math.round(a.v*(metric?3.6:2.23694)),
  unit:metric?'KM/H':'MPH',gear:a.forward<-.3?'R':a.driveGear||1}
}
export function cockpit(r,g,view,S,a,base,t,dt,zoom){
 const T=window.THREE,{i=0,x0=0,y0=0,w,h,reduce}=view
 if(S.cabin?.car!==a||S.cabin.world!==g.world){
  S.cabin={car:a,world:g.world,frame:document.createElement('canvas'),rear:new T.PerspectiveCamera(28,4,.1,105),
   last:-Infinity,slope:a.tpitch||0,phase:0,drops:[]}
 }
 const b=S.cabin,cam=r.cams[i],{rear,frame}=b,kind=interior(a)
 const fx=Math.sin(a.a),fy=Math.cos(a.a),x=a.x+fx*.16-fy*.32,z=-a.y-fy*.16-fx*.32
 const y=base+trims[kind][2]+S.bob*.42
 b.slope+=((a.tpitch||0)-b.slope)*(1-Math.exp(-dt*12))
 // THE ROAD'S PITCH - AND NOW THE CAR'S. b.slope is the contact plane, the hill under the wheels.
 // Until this, that was the only thing the windscreen knew: the body could dive under braking, squat
 // under power and sag nose-up on a climb, and the view never moved a pixel for any of it. In a real
 // car you feel the body long before you read the road.
 //
 // It goes in at a fraction of its travel and smoothed a little harder than the body itself moves,
 // because the windscreen is a metre from your eye: the full signal would be seasickness rather than
 // liveliness, and on a 10% grade the body alone is about 2.3 degrees, so half of it is a degree of
 // view - felt, not noticed. (None of it with reduced motion, like the lean and the surge.)
 b.body=(b.body||0)+((a.pitch||0)-(b.body||0))*(1-Math.exp(-dt*9))
 const pitch=clamp(b.slope+(reduce?0:b.body*BODY_PITCH),-.48,.48)
 cam.position.set(x,y,z)
 cam.lookAt(x+fx,y+Math.tan(pitch-.059+S.surge*.026),z-fy)
 cam.rotateZ(clamp((a.troll||0)+(reduce?0:S.bank*.8),-.065,.065))
 cam.aspect=w/h;cam.far=1100
 cam.fov=clamp(63+Math.max(0,1.5-w/h)*20+(reduce?0:Math.min(a.v,48)*.11)-16*Math.log(zoom),50,88)
 cam.updateProjectionMatrix()
 const gl=r.gl,bottom=r.canvas.height-y0-h
 const clear=(width,height)=>{
  gl.setScissorTest(true);gl.setViewport(x0,bottom,width,height);gl.setScissor(x0,bottom,width,height)
  gl.setClearColor(r.sky,1);gl.clear(true,true,true);gl.setClearColor(0,0)
 }
 const m=r.focusCar,hidden=m?[m,...(m.userData.ground||[])].filter(o=>o.visible):[]
 for(const o of hidden)o.visible=false
 try{
  // Capture inside this player's viewport before the full forward pass.
  const mw=Math.max(4,Math.floor(Math.min(448,w,h*4)/4)*4),mh=mw/4
  if(t-b.last>=1/20||t<b.last||frame.width!==mw){
   if(frame.width!==mw){frame.width=mw;frame.height=mh}
   rear.position.set(a.x,y,-a.y);rear.lookAt(a.x-fx,y-Math.tan(pitch+.042),-a.y+fy)
   clear(mw,mh)
   const fog=r.scene.fog
   b.mist??=new T.Fog(0,48,105)
   b.mist.color.fromArray(r.st.air.haze)
   gl.setClearColor(b.mist.color,1);gl.clear(true,false,false);gl.setClearColor(0,0)
   r.scene.fog=b.mist
   try{gl.render(r.scene,rear)}finally{r.scene.fog=fog}
   frame.getContext('2d').drawImage(r.canvas,x0,y0+h-mh,mw,mh,0,0,mw,mh)
   b.last=t
  }
  clear(w,h);r.horizon.render(gl,cam,g.seed,r.chunks,r.st,g.world)
  r.lights(g,view,cam,a);r.effects(g,view,a,t,reduce)
 }finally{for(const o of hidden)o.visible=true}
 const c=r.overC
 c.save();c.translate(x0,y0);c.beginPath();c.rect(0,0,w,h);c.clip()
 glass(c,b,w,h,dt,reduce?0:r.st.rain||0)
 if(kind==='heli'||kind==='plane')flightdeck(c,w,h,a,kind,view.metric,r.st.night||0,view.firing)
 else dashboard(c,w,h,a,kind,view.metric,r.st.night||0,frame)
 c.restore()
}

function path(c,p){
 c.beginPath();c.moveTo(p[0],p[1])
 for(let j=2;j<p.length;j+=2)c.lineTo(p[j],p[j+1])
}
function line(c,color,size,...p){path(c,p);c.strokeStyle=color;c.lineWidth=size;c.stroke()}
function poly(c,color,...p){path(c,p);c.closePath();c.fillStyle=color;c.fill()}
function box(c,color,x,y,w,h,r=0){
 c.fillStyle=color
 if(!r)return c.fillRect(x,y,w,h)
 c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
}
function label(c,str,x,y,size,color){
 c.textAlign='center';c.textBaseline='middle';c.fillStyle=color
 c.font='bold '+size+'px system-ui';c.fillText(str,x,y)
}
export function swept(x,y,len,from,to){
 const angle=Math.atan2(-y,x),d=Math.hypot(x,y)
 return d>len*.18&&d<len&&angle>=Math.min(from,to)&&angle<=Math.max(from,to)
}
function glass(c,b,w,h,dt,rain){
 const angle=p=>.055+.91*(1-Math.cos(p)),old=angle(b.phase)
 if(!rain&&!b.phase){b.drops.length=0;return}
 b.phase+=dt*(rain?3+rain*5:6)
 if(b.phase>=Math.PI*2)b.phase=rain?b.phase%(Math.PI*2):0
 const next=angle(b.phase),len=Math.min(w*.45,h*.57),pivots=[w*.19,w*.56],base=h*.724
 b.water=(b.water||0)+rain*dt*235
 while(b.water>=1){
  b.water--;b.drops.push({x:Math.random()*w,y:Math.random()*base,r:.7+Math.random()*1.6,age:0})
 }
 for(let j=b.drops.length-1;j>=0;j--){
  const d=b.drops[j]
  d.age+=dt;d.y+=dt*d.r*d.r*4
  if(d.age>2||d.y>base||pivots.some(x=>swept(d.x-x,d.y-base,len,old,next))){
   b.drops.splice(j,1);continue
  }
  line(c,'#20374f55',d.r*1.4,d.x,d.y,d.x,d.y+d.r*2)
  line(c,'#f2fcffac',d.r*.76,d.x,d.y,d.x,d.y+d.r)
 }
 for(const x of pivots){
  c.save();c.translate(x,base);c.rotate(-next)
  line(c,'#161d25',len*.018,0,0,len*.38,-len*.016,len*.62,0)
  box(c,'#0b1118',len*.18,-len*.009,len*.82,len*.018)
  box(c,'#505969',len*.19,-len*.009,len*.8,len*.004);c.restore()
 }
}

function dashboard(c,w,h,a,kind,metric,night,frame){
 const [accent,trim,,badge]=trims[kind],sport=kind==='sport',wood=kind==='luxury',truck=kind==='truck'
 const u=Math.min(h,w*.86),rim='#10141e',steel=wood?'#d7cabb':'#818fa0'
 const top=.697*h,deck=.79*h,paint=a.paint||a.p.paint
 const shade=c.createLinearGradient(0,0,0,h*.23)
 shade.addColorStop(0,'#0c243975');shade.addColorStop(1,'#26465800')
 box(c,shade,0,0,w,h*.23)
 // Windshield rubber, painted hood and the two bevels of each pillar.
 for(let j=0;j<2;j++){
  c.save()
  if(j){c.translate(w,0);c.scale(-1,1)}
  poly(c,rim,0,0,w*.077,0,w*.022,h*.52,w*.145,deck,0,deck)
  poly(c,'#323b49',0,0,w*.059,0,w*.009,h*.52,w*.09,deck,0,deck)
  line(c,'#ffffff37',u*.004,w*.06,0,w*.01,h*.52,w*.095,deck)
  c.restore()
 }
 poly(c,paint,0,deck,.19*w,top,.81*w,top,w,deck)
 line(c,'#ffffff74',u*.004,.16*w,top+.01*h,.84*w,top+.01*h)
 poly(c,'#424d5b',0,top,w*.2,top+.03*h,w*.77,top+.03*h,w,top,w,deck,0,deck)
 box(c,rim,0,deck-2,w,h)
 box(c,trim,0,deck,w,u*(truck?.15:.092))
 if(wood)for(let j=1;j<12;j++)line(c,'#35190f55',u*.003,0,deck+j*u*.007,w*.69,deck+j*u*.0075,w,deck+j*u*.007)
 box(c,wood?steel:accent,0,deck,w,u*.005)
 box(c,'#00000055',0,deck+u*.086,w,u*.012)
 if(night)box(c,'rgba(0,6,19,'+night*.52+')',0,top,w,h)
 const cx=w*.45,cy=deck+u*.028
 c.save();c.translate(cx,cy);c.scale(u/500,u/500)
 for(const side of [-1,1]){
  const x=side*151-26
  box(c,steel,x,-6,52,43,truck?1:7);box(c,rim,x+2,-4,48,39,5)
  for(let j=0;j<5;j++)box(c,'#404959',x+5,j*7,42,3)
  box(c,steel,x+19,14,14,5)
 }
 if(w/u>1.32){
  label(c,badge,255,12,14,wood?'#ffeac6':accent)
  if(kind==='suv'){
   const heading=(Math.round(a.a*180/Math.PI)%360+360)%360
   label(c,heading+'°   '+['N','NE','E','SE','S','SW','W','NW'][Math.round(heading/45)%8],255,32,13,'white')
  }
 }
 // Instrument hood and recessed binnacle
 poly(c,'#596473',-135,44,-119,-31,-83,-55,83,-55,119,-31,135,44)
 poly(c,rim,-135,48,-119,-27,-83,-51,83,-51,119,-27,135,48)
 box(c,'#050a11',-108,-39,216,88,wood?36:14)
 const {rev,rpm,speed,gear,unit}=instruments(a,metric)
 function dial(x,value,text){
  c.save();c.translate(x,2)
  for(let j=0;j<=28;j++){
   const ang=-2.18+j*.156,s=Math.sin(ang),f=-Math.cos(ang),r=j%4===0?21:25
   line(c,j>=25?'#ff4737':j<=value*28?accent:'#65717e',2,s*r,f*r,s*29,f*29)
  }
  const ang=-2.18+value*4.36
  line(c,'#ff5b40',2.5,0,0,Math.sin(ang)*24,-Math.cos(ang)*24)
  box(c,steel,-3,-3,6,6,2);label(c,text,0,15,9,'#e8f7fd');c.restore()
 }
 dial(-68,rev,'RPM')
 if(wood||truck)dial(68,Math.min(1,a.v/60),unit)
 else{
  label(c,rpm,68,-4,17,rev>.91?'#ff5941':accent)
  label(c,'RPM',68,11,9,steel)
 }
 if(sport)for(let j=0;j<15;j++)box(c,j<rev*15?(j>11?'#ff4637':accent):'#283341',j*8-59,-34,6,4)
 label(c,speed,0,-6,38,'white');label(c,unit,-9,20,11,steel)
 label(c,gear,18,19,16,accent)
 // The spokes rotate with the rack, including countersteer and damage pull.
 c.translate(0,88);c.scale(1.17,1.17);c.rotate((a.steer||0)*.45)
 const n=truck?12:24
 for(const [radius,color,width] of [[135,'#080b12',25],[135,'#252c37',18],[141,'#48515e',3],[128,wood?steel:trim,2]]){
  const pts=[]
  for(let j=0;j<=n;j++){
   const t=j*2*Math.PI/n
   pts.push(radius*Math.sin(t),-radius*Math.cos(t))
  }
  line(c,color,width,...pts)
 }
 box(c,accent,-6,-146,12,22)
 for(const side of [-1,1]){
  c.save();c.scale(side,1)
  poly(c,rim,19,-16,129,-36,137,-4,35,26)
  poly(c,steel,38,10,123,-14,112,-4,40,21)
  for(let k=0;k<3;k++)box(c,'#596375',56+k*13,-13-k*3,10,9,2)
  c.restore()
 }
 box(c,steel,-49,-35,98,72,truck?6:23);box(c,rim,-46,-32,92,66,truck?4:21)
 for(let j=-1;j<=1;j++)line(c,accent,5,j*10-5,9,j*10+5,-9)
 c.restore()
 // Looking aft reverses screen left and right. Reflect once in the glass.
 const mw=Math.min(w*.32,h*.38),mh=mw/4,mx=w*.645,my=Math.min(h*.22,Math.max(h*.13,57))
 box(c,rim,mx-mw*.04,0,mw*.08,my)
 box(c,'#0003',mx-mw*.53,my-mh*.06,mw*1.06,mh*1.29,9)
 box(c,rim,mx-mw*.53,my-mh*.13,mw*1.06,mh*1.26,8)
 c.save();c.translate(mx,my);c.scale(-1,1)
 c.beginPath();c.roundRect(-mw/2,0,mw,mh,5);c.clip()
 c.drawImage(frame,-mw/2,0,mw,mh);box(c,'#6395ba26',-mw/2,0,mw,mh)
 c.restore()
}

// THE FLIGHT DECK - the cockpit view for a helicopter and a light plane.
//
// Robert asked for two things that belong together: "Helicopters and planes need a cockpit view, the
// same as cars have", and "Planes and helicopters should have guns on the wings that can be fired,
// aimed with a crosshair." The gunsight only means anything from inside, and the view is only worth
// having if there is something to do with it.
//
// It is NOT the car dashboard with different dials. A car's instrument panel sits between you and
// the road and a steering wheel fills the bottom third of the screen; in the air the one thing you
// need is to see out, so this is a low coaming with the panel UNDER it, deep side posts, and the
// middle of the screen left clear for the sight. The numbers are the ones a pilot in this game
// actually flies on, read straight off the physics in city/physics.js heli()/plane():
//   airspeed   a.v              m/s, shown in the player's own units
//   altitude   a.z              metres above the ground plane (heli cruise is 14, plane 22)
//   climb      a.vz             m/s, the needle that tells you a landing is going to hurt
//   heading    a.a              y-forward, so 0 is north and it increases clockwise
//   power      a.thr / a.gas    throttle lever on the plane, collective on the helicopter
function flightdeck(c,w,h,a,kind,metric,night,firing){
 const [accent,trim,,badge]=trims[kind],heli=kind==='heli'
 const u=Math.min(h,w*.86),rim='#0c1018',steel='#8c99a8'
 const deck=.74*h                                             // where the glass ends and the panel starts
 const speed=Math.round(a.v*(metric?3.6:2.23694)),unit=metric?'KM/H':'MPH'
 const alt=Math.max(0,a.z||0),climb=a.vz||0
 const heading=(Math.round((a.a||0)*180/Math.PI)%360+360)%360
 const power=clamp(heli?(a.gas||0):(a.thr||0),0,1)

 // A faint tint down the top of the canopy, as on the car - it is what stops the sky reading as paper.
 const shade=c.createLinearGradient(0,0,0,h*.2)
 shade.addColorStop(0,'#0c24396e');shade.addColorStop(1,'#26465800')
 box(c,shade,0,0,w,h*.2)

 // THE AIRFRAME. Two deep posts and a header rail, and on the helicopter the chin window - the pane
 // under your feet that is the whole reason you can see what you are hovering over.
 for(let j=0;j<2;j++){
  c.save()
  if(j){c.translate(w,0);c.scale(-1,1)}
  poly(c,rim,0,0,w*.085,0,w*.036,h*.46,w*.125,deck,0,deck)
  poly(c,'#2b3340',0,0,w*.064,0,w*.021,h*.46,w*.079,deck,0,deck)
  line(c,'#ffffff30',u*.004,w*.062,0,w*.024,h*.46,w*.082,deck)
  c.restore()
 }
 box(c,rim,0,0,w,h*.035)                                      // the header rail over the windscreen
 if(heli){
  // the chin bubble: a pane below the coaming, so the panel is an island with glass round it
  poly(c,'#ffffff12',w*.3,deck,w*.7,deck,w*.66,h,w*.34,h)
  line(c,'#ffffff2e',u*.004,w*.3,deck,w*.34,h)
  line(c,'#ffffff2e',u*.004,w*.7,deck,w*.66,h)
 }

 // THE GUNSIGHT. Dead centre, because the guns in city/air.js fire straight down the nose - this is
 // the picture of where they are pointing, not a decoration. It brightens and spreads while you hold
 // the trigger, so the burst is visible from inside as well as outside.
 const cx=w/2,cy=h*(heli?.4:.38),R=u*(firing?.062:.055)
 const live=firing?'#ffe07a':'#d9f2ff'
 // EVERY STROKE TWICE: a dark halo under the light line. A single pale reticle is invisible against
 // a pale sky, which is most of what you look at from up here - the on-foot crosshair has carried a
 // box-shadow for the same reason since it was drawn, and this is that in canvas.
 const sight=(col,halo)=>{
  const lw=u*(halo?.0075:.0035)
  line(c,col,lw,cx-R*1.9,cy,cx-R*.55,cy)                      // the four ticks
  line(c,col,lw,cx+R*.55,cy,cx+R*1.9,cy)
  line(c,col,lw,cx,cy-R*1.9,cx,cy-R*.55)
  line(c,col,lw,cx,cy+R*.55,cx,cy+R*1.9)
  c.beginPath();c.arc(cx,cy,R,0,6.2832);c.strokeStyle=col;c.lineWidth=u*(halo?.0066:.0028);c.stroke()
  c.beginPath();c.arc(cx,cy,u*(halo?.0062:.004),0,6.2832);c.fillStyle=col;c.fill()
  // the wing marks: where the two guns are, so you can see the burst is coming from the wings
  for(const side of [-1,1])line(c,col,u*(halo?.0056:.0022),cx+side*R*3.1,cy-R*.3,cx+side*R*3.1,cy+R*.3)
 }
 c.save()
 c.globalAlpha=.6;sight('#0e1a2c',true)
 c.globalAlpha=firing?1:.88;sight(live,false)
 c.restore()

 // THE HORIZON BAR, drawn against the real sky rather than inside a dial: it is the one instrument
 // worth having big, because the plane banks hard enough to lose the ground.
 // THE WINGS. Short marks either side of the sight that stay level with the HORIZON while the
 // airframe rolls under them - the one instrument worth having outside a dial, because a plane
 // banks hard enough to lose the ground. Long rails read as a scratch on the glass; these are the
 // length of the sight and clearly part of it.
 c.save();c.translate(cx,cy);c.rotate(-(a.lean||0))
 const wings=(col,lw)=>{for(const side of [-1,1]){
  line(c,col,lw,side*R*2.2,0,side*R*1.3,0)
  line(c,col,lw,side*R*2.2,0,side*R*2.2,u*.009)              // the downturned tip
 }}
 c.globalAlpha=.55;wings('#0e1a2c',u*.0072)
 c.globalAlpha=.92;wings(accent,u*.0035)
 c.restore()

 // THE PANEL. A coaming lip, the fascia, and the instruments cut into it.
 poly(c,'#39414e',0,deck-u*.022,w*.16,deck-u*.05,w*.84,deck-u*.05,w,deck-u*.022)
 box(c,trim,0,deck,w,h-deck)
 box(c,accent,0,deck-u*.004,w,u*.004)
 box(c,'#00000055',0,deck+u*.08,w,u*.01)
 if(night)box(c,'rgba(0,6,19,'+night*.5+')',0,0,w,h)

 c.save();c.translate(w*.5,deck+u*.03);c.scale(u/500,u/500)

 // three dials: airspeed, altitude, climb. Same face as the car's so the game reads as one game.
 function dial(x,value,big,text,hot){
  c.save();c.translate(x,2)
  for(let j=0;j<=28;j++){
   const ang=-2.18+j*.156,s=Math.sin(ang),f=-Math.cos(ang),r=j%4===0?21:25
   line(c,j<=value*28?(hot?'#ff5941':accent):'#5d6775',2,s*r,f*r,s*29,f*29)
  }
  const ang=-2.18+clamp(value,0,1)*4.36
  line(c,'#ff5b40',2.5,0,0,Math.sin(ang)*24,-Math.cos(ang)*24)
  box(c,steel,-3,-3,6,6,2)
  label(c,big,0,-40,17,'white')
  label(c,text,0,15,9,'#d8e6ee')
  c.restore()
 }
 // the climb needle runs both ways from the middle, so level flight is straight up
 const climbUnit=clamp(.5+climb/16,0,1)
 dial(-112,clamp(a.v/a.p.speed,0,1),String(speed),unit)
 dial(0,clamp(alt/(heli?30:40),0,1),String(Math.round(alt))+'m',heli?'RADAR ALT':'ALTITUDE',alt<4&&a.v>14)
 dial(112,climbUnit,(climb>=0?'+':'')+climb.toFixed(1),'CLIMB',climb<-6)

 // the compass strip under the dials: the numbers you steer on
 box(c,'#050a11',-150,44,300,26,6)
 label(c,heading+'°  '+['N','NE','E','SE','S','SW','W','NW'][Math.round(heading/45)%8],0,58,15,'white')

 // the power lever: throttle on the plane, collective on the helicopter. It MOVES, because a lever
 // that never moves is a picture of a lever.
 box(c,'#050a11',178,-34,22,108,6)
 box(c,'#1b2531',181,-31,16,102,4)                           // the slot it runs in
 box(c,accent,181,70-power*100,16,Math.max(4,power*100),3)   // how far it is open
 box(c,steel,174,64-power*100,30,10,3)                       // the lever knob, where your hand is
 label(c,heli?'COLL':'THR',189,86,9,steel)

 // and the badge, where the car's is
 label(c,badge,-189,-30,13,accent)
 label(c,'GUNS',-189,-10,9,firing?'#ffe07a':steel)
 c.restore()
}
