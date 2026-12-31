// A ROUNDABOUT YOU CAN SMASH.
//
// Robert, with a photograph of one: "have these roundabouts be smashable". They were not, and the
// reason was one word - the two crossed boxes that give an island its footprint were `mat:'stone'`,
// and city/game.js's material table gives stone `[Infinity, Infinity]`: the entry that means this
// never breaks, at any speed, for anyone. In a city where you can flatten a bus shelter, the
// roundabout was the one thing that simply stopped you.
//
// This drives a car into one and asks the three things that make "smashable" true:
//   1. it breaks - the island's own items are gone afterwards
//   2. the car gets THROUGH, rather than being stopped dead by a flowerbed
//   3. and it is a hit, not a hole: at a crawl the kerb still stops you, because a kerb that lets a
//      parked car roll over it is not a kerb
//
// The third is the one worth having. Making something smashable by making it not there is the easy
// mistake, and nothing else in the repo would have noticed.
import {open, serve, sleep} from './cdp.mjs'

const fail = m => { console.error('FAIL: ' + m); process.exit(1) }
const {srv, url} = await serve()
const b = await open(url + '/index.html?seed=413&dev=1&nocloud=1&cb=' + Date.now(), {w: 1100, h: 760})
const shut = async () => { await b.close(); srv.close() }
try {
 await sleep(2500)
 await b.eval("document.getElementById('crewGo').click()")
 await sleep(2600)

 const r = await b.eval(`
  const {g}=__dev
  const F=n=>new Promise(async s=>{for(let i=0;i<n;i++)await new Promise(r=>requestAnimationFrame(r));s()})
  const q=g.players[0]
  if(!q.car)return {bad:'the player is not in a car'}

  // find a roundabout near the start, by asking the world for the items that make one
  // walk out from the player in chunk steps and ask the world what is at each point - g.world.at()
  // is the accessor the game itself uses (city/main.js __dev.go), and it streams what it needs
  let found=null
  const B=48,c0=q.car
  for(let ring=0;ring<16&&!found;ring++)
   for(let dx=-ring;dx<=ring&&!found;dx++)for(let dy=-ring;dy<=ring&&!found;dy++){
    if(Math.max(Math.abs(dx),Math.abs(dy))!==ring)continue
    const x=c0.x+dx*B,y=c0.y+dy*B
    g.world.stream&&g.world.stream(x,y,0)
    const bb=g.world.at(x,y)
    if(!bb||!bb.items)continue
    const isl=bb.items.find(o=>o.type==='island')
    if(isl)found={isl,cols:bb.items.filter(o=>o.type==='col')}
   }
  if(!found)return {bad:'no roundabout found near the start'}
  const isl=found.isl
  const before={mat:isl.mat,block:!!isl.block,cols:found.cols.map(c=>c.mat),
   gone:!!isl.gone,colsGone:found.cols.filter(c=>c.gone).length}

  // 3. FIRST, THE CRAWL. A kerb that a creeping car rolls over is not a kerb, and this has to be
  //    measured BEFORE anything is broken.
  const park=(dist,speed)=>{const a=Math.atan2(isl.x-0,isl.y-0)
   Object.assign(q.car,{x:isl.x,y:isl.y-dist,a:0,v:speed,vx:0,vy:speed,hp:100})}
  park(11,1.2)
  await F(100)
  const crawlY=q.car.y, crawlThrough=q.car.y>isl.y+1
  const crawlBroke=!!isl.gone

  // 1 and 2. NOW HIT IT PROPERLY
  g.world.restore&&0
  park(22,30)
  let maxV=0
  for(let n=0;n<160;n++){await new Promise(r=>requestAnimationFrame(r))
   maxV=Math.max(maxV,Math.abs(q.car?.v||0))}
  const after={gone:!!isl.gone,colsGone:found.cols.filter(c=>c.gone).length,
   y:q.car?.y,v:+Math.abs(q.car?.v||0).toFixed(2),hp:q.car?.hp}
  const through=after.y>isl.y+1
  return {before,after,through,crawlThrough,crawlBroke,crawlY:+crawlY.toFixed(1),
   islY:+isl.y.toFixed(1),maxV:+maxV.toFixed(1)}
 `, {timeoutMs: 180000})

 if (r.bad) fail(r.bad + ', so nothing about roundabouts was proved')

 // the island has to be made of something that CAN break
 if (r.before.mat === 'stone' || r.before.cols.includes('stone'))
  fail('a roundabout island is still made of stone (island "' + r.before.mat + '", kerb '
   + JSON.stringify(r.before.cols) + '). city/game.js gives stone Infinity hp - it is the material '
   + 'that means "never breaks", so nothing you do to it at any speed will ever smash it.')

 // 1. IT BREAKS
 if (!r.after.gone && !r.after.colsGone)
  fail('a car hit the roundabout at ' + r.maxV + ' m/s and nothing broke: the island is '
   + (r.after.gone ? 'gone' : 'still there') + ' and ' + r.after.colsGone + ' of its kerb boxes '
   + 'went. That is the photograph Robert sent.')

 // 2. AND YOU GO THROUGH IT
 if (!r.through) fail('the car smashed the island and still did not get past it - it stopped at y '
  + r.after.y + ' against an island at ' + r.islY + ', doing ' + r.after.v + ' m/s. Smashable '
  + 'means you go through.')

 // 3. BUT A KERB IS STILL A KERB
 if (r.crawlThrough) fail('a car creeping at 1.2 m/s rolled straight over the island (y '
  + r.crawlY + ' past ' + r.islY + '). Making something smashable by making it not there is the '
  + 'easy mistake: at a crawl the kerb has to stop you.')

 console.log('roundabouts: island "' + r.before.mat + '" on a ' + r.before.cols[0] + ' kerb · a hit '
  + 'at ' + r.maxV + ' m/s breaks it (island gone: ' + r.after.gone + ', kerb boxes gone: '
  + r.after.colsGone + ') and the car carries on through at ' + r.after.v + ' m/s · a crawl at '
  + '1.2 m/s is still stopped by the kerb')
 await shut()
} catch (e) {
 console.error(e && e.stack || e)
 await shut()
 process.exit(1)
}
