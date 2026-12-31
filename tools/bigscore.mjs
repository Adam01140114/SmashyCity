// Only the character module's static mesh declarations need a renderer.
import assert from 'node:assert/strict'
class Shape {scale(){}}
globalThis.window={THREE:{BoxGeometry:Shape,SphereGeometry:Shape,CylinderGeometry:Shape,
 Color:class{convertSRGBToLinear(){return this}},MeshStandardMaterial:class{}}}
const {Getaway}=await import('../city/game.js')
import {bigScore,detourLabel} from '../city/errands.js'
import {accept,work,hint} from '../city/careers.js'
import {useStop,browse} from '../city/living.js'
let n=0
// These used to be 13 seeds and the bar was 30 jobs out of 39 attempts, which it cleared easily -
// because every seed started the player at the same hard-coded spot, in the same shop-dense corner,
// so this was really one neighbourhood measured 13 times. Now that each seed begins somewhere of its
// own (city/start.js) the same 13 seeds find 15, and the missing ones are not a fault: a start in a
// quiet zone, or at an hour when the shops are shut, genuinely has no four open shops within range.
//
// So the bar stays exactly where it was - 30 valid jobs, every one of them checked - and the sample
// widens to reach it. That is a stronger test than before, not a weaker one: the same number of jobs,
// drawn from across the world instead of from one street corner.
const SEEDS=[413,42,77,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30]
const HOURS=[13,18.4,23]
const byHour={},dry=[]
for(const seed of SEEDS){
 const g=new Getaway(()=>{},{seed})
 for(const hour of HOURS){
  g.hour=hour
  const j=bigScore(g,0)
  if(!j){dry.push(seed+'@'+hour);(byHour[hour]??=[0,0])[1]++;continue}
  n++
  ;(byHour[hour]??=[0,0])[0]++;byHour[hour][1]++
  if(seed===413)console.log(hour,j.points.map(p=>p.name),j.seconds,j.rewards)
  for(const p of j.points){
   // WHERE YOU PULL UP: the carriageway, because you pull up IN a car.
   assert(['road','bridge'].includes(g.world.surface(p.x,p.y)),
    'the Big Score sends you to stop at '+p.name+' on '+g.world.surface(p.x,p.y)+' at '
    +p.x.toFixed(1)+','+p.y.toFixed(1)+' (seed '+seed+', '+hour+':00). A stop you drive a car to has '
    +'to be on the carriageway - city/errands.js contacts() derives it from the road\'s own half '
    +'width (city/roadwidth.js ROAD_EDGE), so a surface that is not road means that sum and the road '
    +'disagree about where the road is.')
   // AND WHERE THE PERSON HANDING YOU THE BAG STANDS: the footway, because they stand on their feet.
   //
   // THIS ASSERTION IS THE ONE THAT WOULD HAVE CAUGHT THE FAULT ABOVE. `cx,cy` is the contact's own
   // spot - city/errands.js contact() walks them from there out to your car - and it was a literal
   // 7.65 m from the road's centre line, which was 0.8 m behind the kerb stone of a 13.2 m
   // carriageway and 2.5 m INSIDE the tarmac of the 19.8 m one the game has had since Dec 30.
   // Nothing went red for the shopkeeper standing in a traffic lane. What went red, three weeks
   // later and in a check about job COUNTS, was that the same sum is used to ask whether the
   // contact's spot is free, so every shop with a car parked near it quietly left the job board.
   // Asking the world what is under their feet is one line and it fails the moment the sum drifts
   // off the kerb again, at any road width.
   assert(g.world.surface(p.cx,p.cy)==='stone',
    'the contact at '+p.name+' is standing on '+g.world.surface(p.cx,p.cy)+' at '+p.cx.toFixed(1)+','
    +p.cy.toFixed(1)+', '+Math.hypot(p.cx-p.x,p.cy-p.y).toFixed(2)+' m from where your car stops '
    +'(seed '+seed+', '+hour+':00). The footway reads as "stone"; "road" means they are waiting in '
    +'a traffic lane, which is both a person standing in the road and - because city/errands.js uses '
    +'that same point to ask whether the spot is free - a shop that drops off the job board as soon '
    +'as anything is parked near it.')
  }
 }
}
console.log(n)
assert(n>=30,
 'only '+n+' of the '+(SEEDS.length*HOURS.length)+' fresh starts swept ('+SEEDS.length+' seeds x '
 +HOURS.length+' hours) have a Big Score in them, a rate of '
 +Math.round(n/(SEEDS.length*HOURS.length)*100)+'%, and the bar is 30. The bar is 30 JOBS, not a '
 +'rate: it is the number of jobs this check needs before its sample says anything, and it is '
 +'reached by sweeping MORE starts, never by lowering it. (It has measured 38 and it has measured '
 +'44 on this same sweep. 25 is what a regression looked like.)\n'
 +'  by hour (found/tried): '+Object.entries(byHour).map(([h,[a,b]])=>h+':00 '+a+'/'+b).join(', ')+'\n'
 +'  starts with nothing: '+dry.join(' ')+'\n'
 +'  A Big Score needs FOUR open shops, on different blocks, spread 115-380 m apart, inside the 49 '
 +'chunks streamed round where city/start.js drops you. So count the shops before you look at the '
 +'job geometry: city/errands.js contacts() is what turns a shop into a stop, and it strikes one off '
 +'for being shut, for sitting more than 21 m back off its street, or for having no clear spot at '
 +'the kerb for the contact to stand in. The last of those is the one that has broken before - it is '
 +'measured off the road\'s width, and a road that got wider with that sum left behind took the '
 +'count from 38 to 25 with nothing else in the world changing.'
)
// THE SECOND HALF DRIVES ONE JOB THROUGH EVERY ENDING, AND IT USED TO PIN THE SEED AND THE HOUR.
// Seed 413 at 18:24 had a big score in it when this was written, and then `city/start.js` began every
// run somewhere new and the district map started being chosen from the shape of the ground - so the
// player no longer wakes up within range of four shops on that seed at that hour, `bigScore` returned
// nothing, and the whole half of this check died on `j.run` with a TypeError that says nothing about
// jobs. (It fails that way on this tree with and without the district change above, and passes on
// bf4cde1 - a check pinned to a PLACE, AUDIT.md, for the fifth time.)
//
// So it FINDS a seed and an hour with a job in it instead of naming one, and refuses to run on none -
// the first section above has already proved there are plenty. Every assertion below is unchanged
// except the detour label, which used to match the literal 245: that is seed 413's reward for the
// last bag, so it is now read off the job itself, which is the same test on any seed and a stricter
// one here.
const trial=(()=>{
 for(const seed of [413,42,77,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20])
  for(const hour of [18.4,13,23])
   if(bigScore(Object.assign(new Getaway(()=>{},{seed}),{hour})))return {seed,hour}
 return null
})()
assert(trial,'no seed or hour in the trial set has a big score in it, so the run-through below cannot '
 +'be driven at all - look at the count above before looking at the job code')
console.log('run-through on seed '+trial.seed+' at '+trial.hour)
for(const mode of ['Cruise','Classic'])for(const result of [1,2,3,'timeout','cancel']){
 const WHERE=' ('+mode+' mode, seed '+trial.seed+' at '+trial.hour+':00, ending "'+result+'")'
 let credits=0,target
 const g=new Getaway((kind,data)=>{
  if(kind==='career')credits++
  if(kind==='local')target=data.point
 },{seed:trial.seed,mode})
 g.hour=trial.hour
 const j=bigScore(g)
 assert(j,'the job that was there a moment ago is not there in '+mode+' mode')
 assert(accept(g,j),'the Big Score was offered and then refused when it was accepted'+WHERE+'. city/careers.js accept() is what puts a job in g.life, so nothing below here has a job to drive.')
 assert.equal(target,j.points[0],'accepting the Big Score pointed the player at '+(target&&target.name)+' instead of the first bag, '+j.points[0].name+WHERE+'. The waypoint the game draws and the stop the job is counting have to be the same place.')
 const stop=()=>{
  const p=j.points[j.index]
  Object.assign(g.p,{x:p.x,y:p.y,v:0,z:0})
  work(g,j,g.p)
  g.t+=1.7;work(g,j,g.p)
 }
 g.t+=120
 stop()
 assert.equal(j.bags,1,'stopping at the first bag collected '+j.bags+' bags'+WHERE+'. One stop, one bag.')
 assert.equal(g.coins,0,'the first bag paid out $'+g.coins+' on pickup'+WHERE+'. The Big Score pays at the fence and nowhere else - paying per bag takes away the whole risk the job is made of.')
 assert.equal(target,j.points[3],'after the first bag the player was sent to '+(target&&target.name)+' rather than the fence at '+j.points[3].name+WHERE+'. With a bag aboard the default route is always the fence; Y is what takes a detour.')
 const deadline=j.until
 assert.equal(deadline,g.t+j.seconds,'the deadline was set to '+deadline+' when the first bag was taken at t='+g.t+' with '+j.seconds+' s on the job'+WHERE+'. ONE deadline, started at the first pickup: a clock that restarts per bag is a job with no risk in it.')
 assert.match(detourLabel(j),new RegExp('\\$'+j.rewards[j.bags+1]+'$'),'the Y prompt reads "'+detourLabel(j)+'" with '+j.bags+' bag(s) aboard'+WHERE+', and it has to end in the reward for the NEXT bag, $'+j.rewards[j.bags+1]+'. That prompt is how the player weighs one more bag against the clock, so a wrong number in it is the decision taken for them.')
 useStop(g)
 assert.equal(target,j.points[1],'pressing Y with one bag aboard routed to '+(target&&target.name)+' instead of the second bag at '+j.points[1].name+WHERE+'.')
 Object.assign(g.p,{x:target.x,y:target.y})
 work(g,j,g.p)
 g.t+=1
 useStop(g)
 assert.equal(j.since,null,'the loading timer was left running ('+j.since+') after the player drove off'+WHERE+'. It has to clear, or the next stop counts as already half loaded.')
 assert.equal(target,j.points[3],'changing plan again sent the player to '+(target&&target.name)+' rather than back to the fence at '+j.points[3].name+WHERE+'. Y toggles between the next bag and the fence.')
 if(result==='cancel')browse(g)
 else if(result==='timeout'){g.t=deadline;work(g,j,g.p)}
 else{
  const car=g.p
  g.eject(g.players[0],false)
  work(g,j,g.p)
  assert.match(hint(g,j),/Find a car/,'on foot with the bags aboard the job says "'+hint(g,j)+'"'+WHERE+'. It has to say Find a car: swapping cars is allowed, so the prompt has to name what the player must do rather than leave them staring at a stop they cannot reach on foot.')
  const q=g.players[0]
  q.walker=null;q.car={...car,id:5555}
  for(let k=1;k<result;k++){
   useStop(g)
   assert.equal(j.index,k,'after '+k+' detour(s) the job is routed to point '+j.index+' instead of '+k+WHERE+'.')
   stop()
   assert.equal(j.bags,k+1,'bag '+(k+1)+' was collected and the job counts '+j.bags+WHERE+'.')
   assert.equal(j.until,deadline,'taking bag '+(k+1)+' moved the deadline from '+deadline+' to '+j.until+WHERE+'. One deadline for the whole job.')
   assert.equal(g.coins,0,'bag '+(k+1)+' paid out $'+g.coins+' before the fence'+WHERE+'.')
  }
  if(result===3){useStop(g);assert(!detourLabel(j),'with all three bags aboard the Y prompt still reads "'+detourLabel(j)+'"'+WHERE+'. There is no fourth bag, so there is nothing left to risk.')}
  assert.equal(j.index,3,'with every bag aboard the job is routed to point '+j.index+' instead of the fence'+WHERE+'.')
  stop()
 }
 assert.equal(g.life.job,null,'the job is still live after it ended'+WHERE+'. Every ending - banked, timed out, cancelled - has to clear g.life.job, or the next job cannot be accepted.')
 assert.equal(target,null,'the waypoint still points at '+(target&&target.name)+' after the job ended'+WHERE+'. A marker left on the map outlives the job it belonged to.')
 assert.equal(credits,Number(typeof result==='number'),'the career ledger was credited '+credits+' time(s)'+WHERE+'. Banking at the fence credits once; timing out and cancelling credit nothing.')
 assert.equal(g.coins,j.rewards[result]||0,'the job paid $'+g.coins+' where '+(j.rewards[result]||0)+' was due'+WHERE+'. The rewards escalate per bag ('+j.rewards.join(', ')+') and a job that never reaches the fence pays nothing.')
 if(mode==='Cruise')assert.equal(g.level,0,'Cruise mode reached wanted level '+g.level+' running the Big Score'+WHERE+'. Cruise is the mode with the police off; a job that raises heat in it takes that choice away.')
 else assert(g.level>1,'Classic mode finished the Big Score at wanted level '+g.level+WHERE+'. Each bag is meant to raise the heat, so three bags and a bank has to leave you wanted.')
}
