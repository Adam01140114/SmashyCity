// One patch per broken fixture. Coordinates, not particles or references to
// streamed objects, survive for the run. Navigation uses the same footprints.
export function remains(o,t=0){
 const {type,x,y}=o
 if(o.inner)return
 if(type==='signal'||type==='lamp'){
  const sx=x-Math.round(x/48)*48,sy=y-Math.round(y/48)*48
  const across=type==='signal'?o.dir%2===0:Math.abs(sx)<Math.abs(sy)
  const sign=type==='signal'?(o.dir===0||o.dir===3?-1:1):-Math.sign(across?sx:sy)||1
  const length=type==='signal'?5.85:Math.min(6,o.h)
  return {type,x,y,t,dx:across?length*sign:0,dy:across?0:length*sign,r:.48}
 }
 if(type==='hydrant')return {type,x,y,t,dx:0,dy:0,r:1.06}
 if(type==='stall')return {type,x,y,t,dx:0,dy:0,r:1.72}
 if(['shop','diner','office'].includes(type))
  return {type:'glass',x:x-o.w*.32,y:y-o.l/2-.86,t,dx:o.w*.64,dy:0,r:.61}
}
export function drawSites(world,time,focus,box,reduce=false){
 for(const q of world.sites?.values()||[]){
  const {type,x,y,dx,dy}=q
  if(Math.abs(x-focus.x)>104||Math.abs(y-focus.y)>104)continue
  const age=Math.max(0,time-q.t)
  if(dx||dy){
   const glass=type==='glass'
   const count=glass?14:7
   const angle=glass||reduce?0:Math.max(0,1-(age/.62)**2)*1.57
   const h=Math.sin(angle)*Math.hypot(dx,dy),scale=Math.cos(angle)
   for(let i=0;i<count;i++){
    const k=(i+.5)/count,u=x+k*dx*scale,v=y+k*dy*scale
    if(glass){
     box(u,v+.44*Math.sin(i*5),.08,.32,.19,.09,i%2?0xbdeffa:0x5e8c9e,i)
     if(i%4===0)box(u,v-.19,.18,.76,.41,.31,i%8?0xb67959:0x5d5351,.28*i)
    }else box(u,v,.22+k*h,dx?.88:.24,dy?.88:.24,.26,i===0?0xede3be:0x596273)
   }
   if(glass)continue
   const u=x+dx*scale,v=y+dy*scale
   box(x,y,.14,.56,.56,.28,0x373d4a)
   box(u,v,.34+h,dx?.72:1.56,dy?.72:1.56,.52,0x242936)
   if(type==='signal'){
    for(let i=-1;i<=1;i++)box(u+(dy?i*.47:0),v+(dx?i*.47:0),.62+h,.32,.32,.06,[0xa63632,0xcd8d31,0x286450][i+1])
    box(u-dx*.28,v-dy*.28,.43+h*.72,dx?.14:2.3,dy?.14:2.3,.15,0x646979)
   }else box(u,v,.61+h,dx?.51:1.28,dy?.51:1.28,.06,0xcec4ac)
  }else if(type==='hydrant'){
   box(x,y,.035,2.65,2.12,.04,0x49869e,.21)
   box(x,y,.19,.49,.49,.38,0x832c27)
   box(x+.83,y-.4,.28,.48,.84,.49,0xe64433,.7)
   for(let i=0;i<17;i++){
    const f=((reduce?0:age*1.38)+i*.379)%1
    box(x+f*Math.sin(i*3)*1.1,y+f*Math.cos(i*3),.42+f*(1-f)*(age<6?14:7),.16,.16,.38,i%3?0x86dcff:0xf1fcff)
   }
  }else{
   for(let i=-3;i<=3;i++)box(x+i*.41,y,.31+.08*Math.cos(i),.44,1.75,.22,i%2?0xe04d36:0xfff1bd,.12)
   for(const k of [-1,1])box(x,y+k*.97,.23,3.4,.17,.23,0x83502f,k*.16)
   for(let i=0;i<12;i++)box(x+1.94*Math.sin(i*2),y+1.36*Math.cos(i*3),.19,.31,.32,.34,[0xffba35,0x8da44a,0xba382e][i%3],i)
  }
 }
}

// Bend a walker's path around the ends of each obstacle in the walker's
// own travel coordinates. Start turning before the obstacle and rejoin
// the original route on the other side.
export function footPath(world,x,y,axis){
 if(!world.sites?.size)return
 const start={x,y}
 for(const q of world.sites.values()){
  if(Math.abs(x-q.x)>12||Math.abs(y-q.y)>12)continue
  const u=x-q.x-q.dx/2,v=y-q.y-q.dy/2
  const approach=Math.abs(axis?v:u)-Math.abs(axis?q.dy:q.dx)/2-q.r
  if(approach>2.6)continue
  const side=axis?u:v,edge=Math.abs(axis?q.dx:q.dy)/2+q.r+.48
  if(Math.abs(side)>=edge)continue
  const f=Math.min(1,Math.max(0,1-approach/2.6)),weight=f*f*(3-2*f)
  const first=q.type==='glass'&&!axis?-1:side<0?-1:1
  // WHICH WAY ROUND IS A FACT ABOUT THE OBSTACLE AND THE LINE, NOT ABOUT HOW FAR ALONG IT YOU ARE.
  //
  // This is called once per figure per frame (city/streets.js person) and what it returns is ADDED TO
  // THE DRAWN POSITION, so it has to be continuous in x and y or a pedestrian teleports. It was not.
  // The clearance test used to run against the PARTIAL step - `start` to `x + shift * weight` - so the
  // answer changed as the walker came on, and the moment the near way round stopped being clear the
  // function switched to the far way round at whatever weight it had reached by then. Measured at seed
  // 413, the fallen signal at (155.26, 85.43) with a car parked at the kerb behind it: a figure walking
  // north was eased 0.96 m to the near side, and then in one 10 cm step of travel its offset went from
  // +0.68 m to -4.49 m - 5.17 m sideways between two frames, straight across the street. Then, two
  // metres on, both ways round were blocked at the weight it had and the offset snapped from -0.39 to
  // 0. Nothing about either decision was wrong; both were taken at the wrong moment.
  //
  // So the side is chosen from the step the walker will ACTUALLY take - the full one, taken ABREAST of
  // the obstacle, which is where the detour is at its widest and where it either fits or does not.
  // That probe does not move as the walker approaches, so the side is settled before the ramp starts
  // and `weight` is then the only thing that varies: the offset eases out from nothing, holds, and
  // eases back. Same two ways round, same preference, same clearance rule - and no frame in which the
  // answer changes its mind.
  const abreast=axis?{x,y:q.y+q.dy/2}:{x:q.x+q.dx/2,y}
  for(const sign of [first,-first]){
   const full=sign*edge-side
   const to=axis?{x:abreast.x+full,y:abreast.y}:{x:abreast.x,y:abreast.y+full}
   if(!world.clear(abreast,to,.24))continue
   const shift=full*weight
   x+=axis?shift:0;y+=axis?0:shift
   break
  }
 }
 if(x!==start.x||y!==start.y)return {dx:x-start.x,dy:y-start.y}
}

// Debris is low enough to drive over. Deliver a single suspension kick
// on contact, not continuous damage or a second score for the same wreck.
export function rollOver(g,a){
 const sites=g.world.sites
 if(!sites?.size||a.deck||a.z>.35||a.air||Math.abs(a.v)<2)return
 for(const [id,q] of sites){
  if(Math.abs(a.x-q.x)>10||Math.abs(a.y-q.y)>10||g.t-q.t<.64)continue
  const dx=a.x-q.x,dy=a.y-q.y
  const k=Math.max(0,Math.min(1,(dx*q.dx+dy*q.dy)/(q.dx*q.dx+q.dy*q.dy||1)))
  if(Math.hypot(dx-k*q.dx,dy-k*q.dy)>q.r+a.p.w*.4)continue
  if(a.overSite===id)return
  a.overSite=id
  const water=q.type==='hydrant',glass=q.type==='glass'
  const force=Math.min(.26,.05+Math.abs(a.v)*.009)*(water||glass?.45:1)
  a.springV=Math.max(-2,(a.springV||0)-force*6)
  g.spray(a.x,a.y,water?'#b1eeff':glass?'#beebf9':'#edbe77',water?9:4,.15)
  if(g.mine(a)){
   g.shake=Math.max(g.shake,force*.6)
   g.emit('hit',{force,who:a})
  }
  return
 }
 a.overSite=null
}
