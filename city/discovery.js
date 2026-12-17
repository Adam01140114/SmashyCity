// A clue names a silhouette, never a GPS coordinate. Cash is once per run.
export const secrets=[
 {name:'Copperline Works',hint:'Twin striped stacks · drive into the yard',cash:45,model:'phantom'},
 {name:'Sunset Relay',hint:'Broken satellite dish · enter the compound',cash:55,model:'aurora'},
 {name:'Cloud Nine',hint:'Gold pennants · stop between the flags',cash:65},
 {name:'Afterburn',hint:'Orange gate · jump north and land straight',cash:85,range:9,width:3.7},
 {name:'Needle Eye',hint:'Aqua gates · clear both and land straight',cash:135,range:15,width:2.55}
]
export function furnish(site,add){
 const n=site.n,s=secrets[n]
 const put=(type,u,v,style=n)=>Object.assign(add(type,u,v,style),{secret:n})
 if(s.model){
  const a=put('vehicle',24,28)
  Object.assign(a,{model:s.model,dir:Math.PI})
  if(!n){
   put('kiln',14,31);put('kiln',34,35,1)
   put('container',15,18);put('girders',34,14)
   for(let i=0;i<4;i++)put('barrel',32+i*1.6,25)
  }else{
   put('receiver',33,31);put('solar',14,18);put('solar',14,24)
   put('mesh',34,15);put('crate',36,18);put('crate',34,18)
  }
  for(const x of [19,29])put('ruin',x,36)
 }else if(!s.range){
  for(const x of [17,31]){
   put('windflag',x,24);put('pine',x===17?12:36,14)
   put('scope',x,32)
  }
 }else{
  put('ramp',24,12)
  const gates=n===3?[24]:[22,30]
  for(const y of gates)for(const d of [-1,1]){
   const post=put('jumpPost',24+d*(s.width+.65),y)
   post.side=d
  }
  for(const x of [16,32])for(const y of [12,19,37])put('tires',x,y)
 }
}
function take(g,n){
 const s=secrets[n],id='secret'+n
 if(g.found.has(id))return
 g.found.add(id);g.coins+=s.cash
 g.award(800+s.cash*6,s.name)
 g.emit('dispatch',{text:s.name+' · +$'+s.cash})
}
export function explore(g){
 for(const q of g.players){
  const a=q.car||q.walker
  if(!a||q.out||q.down||a.hp<=0)continue
  const site=g.world.at(a.x,a.y)?.secret
  if(!site||site.n>2||a.z>1||a.inside||a.deck)continue
  if(site.n===2&&a.v>2)continue
  if(Math.hypot(a.x-site.x,a.y-site.y)<(site.n===2?6:9))take(g,site.n)
 }
}
// Arm only at the lip of a real ramp. Both wheels must fit inside each
// gate; driving through it on the ground or swapping drivers won't count.
export function launch(g,a,ramp){
 a.trial=null
 if(ramp.secret==null||!g.mine(a)||g.found.has('secret'+ramp.secret))return
 a.trial={n:ramp.secret,x:ramp.x,y:ramp.y,passed:0,driver:g.players.findIndex(q=>q.car===a)}
}
export function flight(g,a,land,clean){
 const t=a.trial
 if(!t)return
 const s=secrets[t.n],dy=a.y-t.y
 if(g.players[t.driver]?.car!==a||a.vy<=0||a.flip||a.hp<=0||a.hit){a.trial=null;return}
 const gates=t.n===3?[12]:[10,18]
 if(dy>=gates[t.passed]){
  if(a.z<.65||Math.abs(a.x-t.x)+a.r>s.width){a.trial=null;return}
  t.passed++
 }
 if(land){
  if(clean&&t.passed===gates.length&&dy>=s.range+3)take(g,t.n)
  a.trial=null
 }else if(dy>65||a.z<=0)a.trial=null
}

export function discoveryProp(m,o){
 const B=m.box.bind(m),iron='#354356',gold='#ffb733',cream='#ffedcb',rust='#ac4c38'
 switch(o.type){
 case 'kiln':
  B(0,0,-3,6,6,9,iron)
  for(let i=0;i<7;i++)B(0,0,6+i*3,4-i*.22,4-i*.22,3.05,i%2?cream:rust)
  B(0,0,27,3.4,3.4,.55,iron)
  for(let i=0;i<5;i++)B(0,-3.04,.5+i,3,.13,.44,i===2?gold:'#1d2634')
  break
 case 'receiver':
  B(0,0,-2,6,6,5,iron);B(0,0,3,2,2,10,rust)
  B(0,0,11,10,.55,.6,iron)
  for(let k=-4;k<=4;k++){
   if(k===2)continue
   B(k*1.22,0,11,.35,.46,1.4+k*k*.2+k*.65,iron)
   B(k*1.22,0,12+k*k*.2+k*.65,1.26,11-Math.abs(k)*1.7,1.2,k%2?cream:'#a2b7bc')
  }
  B(0,0,12,.4,.4,7,iron);B(0,0,19,1,1,1,gold)
  break
 case 'windflag':
  B(0,0,-1,.24,.24,12,iron)
  for(let i=0;i<4;i++)B(.48+i*.94,0,8+i*.42,.95,.16,3-i*.66,i===1?cream:gold)
  break
 case 'scope':
  B(0,0,-.5,.35,.35,2,iron);B(0,0,1.5,.8,1.5,.75,gold)
  for(const x of [-.22,.22])B(x,0,1.56,.32,1.92,.32,iron)
  break
 case 'jumpPost':{
  const col=o.secret===3?'#ff6629':'#24ead7'
  B(0,0,-1,1,1,10,iron)
  for(let k=0;k<6;k++)B(0,0,k*1.4,1.04,1.04,.67,k%2?cream:col)
  B(-o.side*1.22,0,8,3.5,1,.82,col)
  B(0,0,9,.58,.58,.8,cream)
  break
 }
 default:return false
 }
 return true
}

// Signal a successful landing on the return drive without adding HUD pins.
export function signalLights(s,g,b,ground){
 const n=b.secret.n,done=g.found.has('secret'+n)
 for(const o of b.items){
  const h={kiln:27.8,receiver:19.6,jumpPost:10,scope:2.15}[o.type]
  if(!h)continue
  const beacon=o.type==='kiln'||o.type==='receiver'
  if(beacon&&!s.sky.reduce&&Math.sin(g.t*2.5+o.x*.02)<-.25)continue
  const col=done?0x53ff99:beacon?0xff4932:n===4?0x41fbff:0xffbf35
  s.box(o.x,o.y,ground(g.seed,o.x,o.y)+h,.62,.54,.49,col)
 }
}
