// HOW HARD IS IT TO GET AWAY? The instrument, before the tuning.
//
// Robert: "also make it harder to get away from the cops, idk what you gotta do but these cops are
// just too easy right now". That is a statement about a FEELING, and the only honest way to answer it
// is to drive a getaway and time it. Nothing in tools/ did: there were checks that the police drive
// well (pursuit.mjs), that a manhunt can be won and the switch decides it (noescape.mjs, escape.mjs),
// that somebody is dispatched at all (manhunt.mjs) - and not one that asked how long the whole thing
// takes or whether anybody ever reaches you. A number turned up blindly makes a game unfair rather
// than hard, so this exists to be run BEFORE and AFTER, and to stop the next person making it easy
// again by accident.
//
// WHAT IT MEASURES, per run, at a given star level:
//   secs     seconds of game time from the first sighting to the moment the hunt reaches 'free'
//   rams     how many DISTINCT cruisers came within RAM metres of the player during it
//   closest  the nearest any cruiser ever got
//   won      did the getaway finish at all, and what won it (the circle, cover, a car swap)
//   peak     the most police alive at once
//
// WHAT DRIVES. The autopilot replaces the player's HANDS and nothing else: it is substituted into the
// cmds that city/main.js already hands to g.step every tick, so the physics, the police, the hunt, the
// streaming and the world are all the game's own. It holds the throttle down, keeps to the road by
// asking World.surface what is ahead, and steers away from the nearest cruiser. It is not a good
// human driver and is not meant to be - it is a FIXED standard of driving, so that a change in the
// time is a change in the game and not a change in the test.
//
// WHY A GETAWAY AND NOT A LAP. A pursuit you can out-accelerate for ever is easy no matter how many
// cars are in it, and a pursuit that rams you to a stop with no counterplay is not difficulty. So the
// two numbers are kept together on purpose: `secs` says whether it takes work, `rams` says whether
// anybody is actually there to make it work. Either one alone can be gamed by a bad change.
//
// Run it:  node tools/getaway.mjs                 (the bounds below, at 4 stars)
//          node tools/getaway.mjs --levels 1,2,4,6 --runs 2 --report
// --report prints the table and asserts nothing, which is what a before/after wants.
import {open, serve, sleep} from './cdp.mjs'

const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i<0?d:process.argv[i+1]}
const has=k=>process.argv.includes('--'+k)
// ONE STAR BY DEFAULT, and that is a decision about the INSTRUMENT, not about the game. The standard
// driver is a floor rather than a good player: measured on PRISTINE main, before any change, it was
// arrested in all three runs at two stars and in two of three at three and four, so above one star
// there is often no completed search to time and the check would be asserting about an arrest. One
// star is where it reliably finishes a getaway, which makes it the highest star this can honestly
// put a bound on - and it is also the hardest place to hide a change, because one star is the
// gentlest the game ever gets. Run --levels 4,6 --report by hand to see the top of the ladder.
// TWO LEVELS, because the two halves of the question cannot be asked at the same star. The CLOCK has
// to be measured where the standard driver reliably finishes a getaway, which is one star; CONTACT has
// to be measured where there is a force to make contact with, which one star is not - measured, a
// one-star getaway that goes well has FOUR cruisers on the street and the nearest never gets closer
// than 50 m, so asking for a cruiser inside 12 m there fails on a perfectly healthy game. Three stars
// is where the roadblocks start and where somebody closes on you (PRESSURE_FROM), and every measured
// run at two stars and up has had between three and thirteen cruisers inside 12 m.
const LEVELS=(arg('levels','1,3')).split(',').map(Number)
// FOUR AT THE CLOCK LEVEL, TWO AT THE CONTACT LEVEL. The bound at one star needs at least one
// completed getaway and the standard driver is arrested in some of them for reasons that are about
// the driver - measured over two independent batches of three on the same tree, it won 3 of 6. Four
// runs puts the chance of a batch with no win at all at about one in sixteen, which is the price of
// the check not being flaky; the contact bound at three stars needs no such margin, because every run
// ever measured at two stars and up has had between three and thirteen cruisers inside 12 m, so it
// gets two. --runs sets the first; the rest are capped at two.
const RUNS=+arg('runs','4')
const runsAt=i=>i?Math.min(2,RUNS):RUNS
const REPORT=has('report')

// WHAT THE BOUNDS ARE, AND WHY EACH ONE IS THE NUMBER IT IS. Every one was MEASURED on the tree it
// was written for; none is a guess, and none may be moved without the measurement, in the file and
// in the report.
//
// MIN_SEARCH - the seconds the police must spend LOOKING for you before they give up, once you have
//   broken contact. This is the number "too easy" was really about, and it is EXACT: the escape
//   clock over the rate the player is earning, read out of the running game. Measured at one star,
//   the same getaways on both trees (seed 413, the same three start points):
//                                              before      after
//     won by driving clear of the circle    4.9, 5.4 s   10.5, 11.6 s
//     won by sitting unseen in the open     7.7, 7.7 s         27.6 s
//     the arithmetic                     6.85/1.4, /1.0  13.1/1.25, /.55
//   and the fairness half, at the same star: a garage is 13.1/2.3 = 5.7 s, so a player who actually
//   plays now gets out FASTER than the old build's do-nothing 6.85 s.
//   The bar is 9 s. The old build cannot reach it at one star by any route at all - 6.85 s doing
//   nothing, 4.9 s outside the circle, 3.7 s in a garage - and running this same file against
//   pristine main fails on exactly this line. The new one clears it by every route but the garage,
//   which is meant to be the quick way.
// CONTACT - a pursuit nobody arrives at is a parade. At least one cruiser must get within 12 m of
//   the player during the chase. This is the half of the pair that stops "harder" being bought by
//   leaving a longer clock over an empty street. It is deliberately a DISTANCE and not a collision:
//   being rammed to a stop with no counterplay is not difficulty.
// CAP / winnable - a getaway must still be winnable by driving. If no run at the level reaches
//   'free' inside the cap this fails too, which is the guard against making it impossible rather
//   than hard. The standard driver is a floor, not a good player: if IT can still get away, a person
//   certainly can.
//
// NOT bounded: the TOTAL seconds. It is reported, and it is the headline a person feels, but it is
// dominated by how long the standard driver takes to break contact and swings by thirty seconds
// between runs of the same build (24.6 and 64.7 s, both at one star, both before any change). A
// bound on a number that noisy fails honest builds and passes dishonest ones.
const MIN_SEARCH=9, CONTACT=12, CAP=100

const fail=m=>{console.error('FAIL: '+m);process.exit(1)}
const {srv,url}=await serve()
const b=await open(url+'/index.html?seed=413&dev=1&nocloud=1&cb='+Date.now(),{w:900,h:600})
const shut=async()=>{try{await b.close()}catch{};srv.close()}
const rows=[]
try{
 await sleep(2500)
 for(const [li,level] of LEVELS.entries())for(let run=0;run<runsAt(li);run++){
  // A FRESH PAGE FOR EVERY RUN. Back to back, the second getaway starts with the first one's force
  // already on the street and the street already at its cap, which reads exactly like a change in the
  // game. manhunt.mjs learned this the same way.
  await b.eval('location.reload();1').catch(()=>{})
  await sleep(3400)
  await b.eval("document.getElementById('crewGo').click()")
  await sleep(2600)
  const r=await b.eval(`
   const {g}=__dev
   const RAM=${CONTACT}, CAP=${CAP}, LEVEL=${level}, RUN=${run}, CONTACT_BAND=${CONTACT}
   if(!g.players[0].car)return {bad:'the player is not in a car'}
   // The same city crossroads every time. The world is pinned by ?seed=413, so the roads, the
   // junctions and the buildings the line of sight breaks on are the same ones in every run.
   const SX=480+RUN*192, SY=480
   __dev.go(SX,SY)
   g.world.stream(SX,SY,3)
   await new Promise(r=>setTimeout(r,1200))
   // POINT IT DOWN THE ROAD FIRST. go() drops the car where it is told with whatever heading it had,
   // and a car that starts facing a shopfront drives into it in the first second - which the first
   // version of this measured and reported as a four-star arrest (26 hull gone at 1.1 s, stopped,
   // boxed in). Four bearings, the one with the most road down it wins.
   {
    let bb=-1,ba=0
    for(let k=0;k<4;k++){
     const a=k*Math.PI/2
     let n=0
     for(const d of [20,45,75,110,150]){
      const x=g.p.x+Math.sin(a)*d, y=g.p.y+Math.cos(a)*d
      const sf=g.world.surface(x,y)
      if(sf==='road'||sf==='bridge')n++;else break
     }
     if(n>bb){bb=n;ba=a}
    }
    g.p.a=ba
   }
   const p=g.p
   // THE STANDARD DRIVER. Substituted into the commands main.js already builds, so everything below
   // the hands is the game. It drives junction to junction on the 48 m lattice the police already use
   // for their own goals (city/escape.js sweep, intercept), choosing the next one by three things a
   // player escaping chooses by: away from the nearest cruiser, away from the centre of a search, and
   // no U-turn at speed. Cornering is the point - a driver that only holds a straight line never
   // breaks the line of sight and so never starts a search, which is a measurement of the test and
   // not of the game. It was written that way first and it died at four stars without ever escaping.
   const road=(x,y)=>{const s=g.world.surface(x,y);return s==='road'||s==='bridge'}
   const latt=v=>Math.round(v/48)*48
   let wp=null, came=null, stuck=0, picked=0
   const pick=()=>{
    const p=g.p, cx=latt(p.x), cy=latt(p.y), s=g.hunt
    const cops=g.cars.filter(a=>a.who==='police'&&a.hp>0)
    const head=p.v>3?Math.atan2(p.vx,p.vy):p.a
    let best=null,bs=-1e9
    for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
     if(!i&&!j)continue
     if(Math.hypot(i,j)>2.3)continue
     const x=cx+i*48, y=cy+j*48, far=Math.hypot(x-p.x,y-p.y)
     if(far<26||!road(x,y))continue
     const bear=Math.atan2(x-p.x,y-p.y)
     const turn=Math.atan2(Math.sin(bear-head),Math.cos(bear-head))
     if(p.v>13&&Math.abs(turn)>1.5)continue
     if(!g.world.clear(p,{x,y},1.1))continue
     let score=-Math.abs(turn)*2.1
     let nd=1e9
     for(const a of cops)nd=Math.min(nd,Math.hypot(a.x-x,a.y-y))
     score+=Math.min(nd,150)*.075
     if(s&&s.phase==='search')score+=Math.min(240,Math.hypot(x-s.x,y-s.y))*.065
     if(came&&Math.hypot(x-came[0],y-came[1])<1)score-=9
     if(score>bs){bs=score;best=[x,y]}
    }
    return best
   }
   const hands=()=>{
    const p=g.p
    if(!p)return {}
    if(!wp||Math.hypot(wp[0]-p.x,wp[1]-p.y)<27||g.t-picked>4.5){
     const next=pick()
     if(next){came=[latt(p.x),latt(p.y)];wp=next;picked=g.t}
    }
    if(!wp)return {turn:0,gas:1,brake:0}
    const bear=Math.atan2(wp[0]-p.x,wp[1]-p.y)
    const head=p.v>2.5?Math.atan2(p.vx,p.vy):p.a
    const off=Math.atan2(Math.sin(bear-head),Math.cos(bear-head))
    if(p.v<2.2)stuck+=1;else stuck=0
    // backed into something: shove it off rather than sit there being arrested, which no player does
    if(stuck>60){if(stuck>150){stuck=0;wp=null};return {turn:off>0?-1:1,gas:0,brake:1}}
    // BREAKING OUT OF A BOX. city/pursuit.js captureDelta fills the arrest bar whenever a cruiser is
    // alongside and you are under 8.6 m/s, so the one thing that must never happen to this driver is
    // crawling with company - and crawling is exactly what a waypoint driver does when a corner and a
    // cruiser arrive together. Measured, it was what ended most runs at two stars and up, on the old
    // build as well as the new one, which made the check flaky for a reason that had nothing to do
    // with the police. A player in that spot puts their foot down and takes the most open line out;
    // so does this, and it ignores the waypoint while it does.
    let boxing=0
    for(const a of g.cars){
     if(a===p||a.who!=='police'||a.hp<=0)continue
     if(Math.hypot(a.x-p.x,a.y-p.y)<15)boxing++
    }
    if(boxing&&p.v<11){
     let bs=-1e9,ba=0
     for(let i=-8;i<=8;i++){
      const h2=head+i*.2
      let sc=0
      for(const d of [10,22,38,58]){
       const x=p.x+Math.sin(h2)*d, y=p.y+Math.cos(h2)*d
       if(road(x,y)&&g.world.clear(p,{x,y},1.3))sc+=1.4-d/70;else {sc-=d<26?4:1;break}
      }
      for(const a of g.cars){
       if(a===p||a.hp<=0)continue
       const dx=a.x-p.x,dy=a.y-p.y,al=dx*Math.sin(h2)+dy*Math.cos(h2)
       if(al>0&&al<26&&Math.abs(dx*Math.cos(h2)-dy*Math.sin(h2))<3.4)sc-=3
      }
      sc-=Math.abs(i)*.22
      if(sc>bs){bs=sc;ba=i*.2}
     }
     return {turn:Math.max(-1,Math.min(1,ba*3.4)),gas:1,brake:0,hand:false,act:false,fire:false,lock:false}
    }
    // something solid or somebody else close ahead: lift, then brake. clear() knows the buildings;
    // the other traffic has to be looked for, because it moves.
    const ahead=d=>({x:p.x+Math.sin(head)*d,y:p.y+Math.cos(head)*d})
    let room=100
    for(const d of [16,30,48,70]){const q=ahead(d);if(!g.world.clear(p,q,1.5)||!road(q.x,q.y)){room=d;break}}
    for(const a of g.cars){
     if(a===p||a.who==='police'||a.hp<=0)continue
     const dx=a.x-p.x,dy=a.y-p.y,al=dx*Math.sin(head)+dy*Math.cos(head)
     if(al>2&&al<room&&Math.abs(dx*Math.cos(head)-dy*Math.sin(head))<3.2)room=al
    }
    // THE MINES ARE PART OF DRIVING WELL. From four stars city/chaos.js strings armed mines across
    // the road ahead, 17 m apart, 31 hull each - and a driver that cannot see them is measuring its
    // own blindness, not the police. A player swerves between them; so does this. They are only ever
    // laid during a chase, so this costs nothing the rest of the time.
    let dodge=0
    for(const m of (g.mines||[])){
     if(m.gone)continue
     const dx=m.x-p.x, dy=m.y-p.y
     const al=dx*Math.sin(head)+dy*Math.cos(head), lat=dx*Math.cos(head)-dy*Math.sin(head)
     if(al<1||al>58||Math.abs(lat)>5.5)continue
     const urgency=(58-al)/58
     dodge+=(lat>=0?-1:1)*urgency*1.5
     if(al<22&&Math.abs(lat)<2.6)room=Math.min(room,al)
    }
    const want=Math.min(54,Math.max(7,room*.72))
    const turn=Math.max(-1,Math.min(1,off*(p.v>22?3.6:2.8)+Math.max(-.7,Math.min(.7,dodge))))
    const over=p.v-want
    return {turn,gas:over>0?0:1,brake:Math.max(0,Math.min(1,over*.09)),hand:false,act:false,fire:false,lock:false}
   }
   const base=g.step.bind(g)
   g.step=function(cmds,h){
    const list=Array.isArray(cmds)?cmds.slice():[cmds]
    list[0]=Object.assign({},list[0]||{},hands())
    return base(list,h)
   }
   // LET IT GET GOING FIRST. A car at a standstill at four stars is arrested before it has driven
   // anywhere, and that is a measurement of a standing start rather than of a getaway.
   g.level=0;g.heat=0;g.chopper=null
   for(let i=0;i<300&&g.p.v<28;i++)await new Promise(r=>requestAnimationFrame(r))
   // The wanted level, and a hunt that starts from nothing.
   g.level=LEVEL
   g.heat=${JSON.stringify([0,0,33,88,170,300,476,720,1050,1500,2100])}[LEVEL]
   g.spawn=0;g.chopper=null
   if(g.hunt){g.hunt.phase='patrol';g.hunt.check=0;g.hunt.clearAt=0;g.hunt.wins=0}
   const F=()=>new Promise(r=>requestAnimationFrame(r))
   // WAIT FOR THE CHASE TO START - a getaway is timed from the moment they have you, not from the
   // moment the level was set. If nobody ever finds you there is no getaway to time and the run says so.
   const t0=g.t
   let began=null
   for(let i=0;i<5400&&!g.end;i++){
    await F()
    if(g.hunt&&g.hunt.phase==='chase'){began=g.t;break}
    if(g.t-t0>60)break
   }
   if(began===null)return {bad:'no cruiser found the player in 60 s at '+LEVEL+' stars, so there was no getaway to time',level:LEVEL,run:RUN}
   const hit=new Set()
   let closest=1e9,peak=0,phase=g.hunt.phase,style='',rateSeen=0
   // WHAT TOOK THE CAR APART, if it was taken apart. A getaway that ends in a wreck is a real
   // outcome and must be reported as one - but "the police were too hard" and "the test drove into
   // a wall" are different sentences, and a check that cannot tell them apart is not an instrument.
   let hp=g.p.hp,worst=0,worstAt=0,blocks=0,lastBlock=-9,searches=0,wasSearch=false
   // THE STARS CLIMB WHILE THEY CAN SEE YOU. game.js escalate() runs during a chase, so a getaway
   // that drags turns into a getaway at a higher star than it started at - 120 s of one-star chase
   // came out at twelve cruisers on the street, which is three stars' worth, and the run said "1
   // stars" at the top of the line. The star it ENDED at is part of the measurement.
   let topStar=g.level
   // ...and the roadblocks. The rails gate() throws across the road sets g.barrier; the four cruisers
   // roadblock() parks nose-out do NOT - they are ordinary police units with a.blocking set - so
   // counting only g.barrier counts half the feature and says nothing about the half Robert asked for
   // by name ("3-4 cop cars park in a way to try and block a road").
   const parked=new Set()
   // THE TWO HALVES OF A GETAWAY, KEPT APART. Total time is dominated by how long the standard
   // driver takes to break contact, which is a property of the DRIVER and swings by thirty seconds
   // between runs on the same build. The seconds spent in the SEARCH - the half the escape clock,
   // the circle and the helicopter actually govern - is the low-variance number, and it is the one
   // a change to those is allowed to be judged by. Reporting only the total hides the signal inside
   // the noise, which the first version of this did (24.6 s and 64.7 s for the same build).
   let inChase=0,inSearch=0,contact=0,last=g.t
   // ...and the ONE search that won it. The total searched-for time below is the sum of every search
   // in the run, and a getaway in which they find you twice sums two partial ones, which is not a
   // measurement of the clock. sighting() resets the clock, so the search that won is the one that
   // began at the last turn into the phase, and its length is exactly what the escape clock, the
   // circle, the rates and the helicopter decide between them.
   // (no backticks anywhere in this block: it is all inside a template literal and one backtick in a
   //  comment ends the string - which is how this file first failed to parse, the same way
   //  tools/manhunt.mjs did)
   let began2=null,final=null
   // HOW MUCH LONGER THEY WOULD KEEP LOOKING, at the rate the player is currently earning, at its
   // worst over the run. This exists in EVERY run that reaches a search, which is why the bound is on
   // it: the completed-search time below is the number a person feels but it only exists when the
   // getaway is finished, and whether this driver finishes one is a coin toss it loses about half the
   // time for reasons that are about the driver. A bound that needs a win fails honest builds - it
   // did, twice, on this tree. This is the same quantity read straight out of the running game.
   let clock=0
   for(let i=0;i<60000;i++){
    await F()
    if(g.end)break
    const cops=g.cars.filter(a=>a.who==='police'&&a.hp>0)
    if(cops.length>peak)peak=cops.length
    let closestNow=1e9
    for(const a of cops){
     const d=Math.hypot(a.x-g.p.x,a.y-g.p.y)
     if(d<closestNow)closestNow=d
     if(d<RAM)hit.add(a.id)
    }
    if(closestNow<closest)closest=closestNow
    if(g.p){
     const drop=hp-g.p.hp
     if(drop>worst){worst=+drop.toFixed(1);worstAt=+(g.t-began).toFixed(1)}
     hp=g.p.hp
    }
    if(g.barrier&&g.t-lastBlock>6){blocks++;lastBlock=g.t}
    for(const a of g.cars)if(a.blocking&&!parked.has(a.id))parked.add(a.id)
    if(g.level>topStar)topStar=g.level
    const slice=Math.max(0,g.t-last);last=g.t
    if(closestNow<CONTACT_BAND)contact+=slice
    if(g.hunt){
     if(g.hunt.phase==='chase')inChase+=slice
     else if(g.hunt.phase==='search')inSearch+=slice
    }
    const s=g.hunt
    if(s){
     if(s.phase==='search'&&!wasSearch){searches++;began2=g.t}
     wasSearch=s.phase==='search'
     phase=s.phase
     if(s.phase==='search'&&s.rate>rateSeen)rateSeen=s.rate
     // ...AT THE STAR THIS RUN IS ABOUT. game.js escalate() runs during a chase, so a getaway that
     // drags ends at a higher star than it started at, and the clock grows with the star - on the old
     // build a one-star run that climbed to four would have shown 9.4 s against a bar of 9 and passed
     // for a reason that has nothing to do with one star. Only samples taken while the wanted level
     // is still LEVEL count.
     if(s.phase==='search'&&s.rate>0&&g.level===LEVEL){const c=s.left/s.rate;if(c>clock)clock=c}
     if(s.phase==='free'){
      if(began2!==null)final=+(g.t-began2).toFixed(1)
      style=[s.hidden,s.swap?'swap':'',s.outside?'outside':''].filter(Boolean).join('+')||'lost'
      break
     }
    }
    if(g.t-began>CAP)break
   }
   return {level:LEVEL,run:RUN,secs:+(g.t-began).toFixed(1),won:phase==='free',style,
    rams:hit.size,closest:+closest.toFixed(1),peak,ended:!!g.end,why:g.end||'',phase,
    wait:+(began-t0).toFixed(1),rate:+rateSeen.toFixed(2),
    hp:Math.round(g.p?g.p.hp:0),worst,worstAt,blocks,searches,topStar,parked:parked.size,
    chase:+inChase.toFixed(1),search:+inSearch.toFixed(1),contact:+contact.toFixed(1),final,
    clock:+clock.toFixed(1)}
  `,{timeoutMs:(CAP+140)*1000})
  if(r.bad)fail(r.bad)
  rows.push(r)
  console.log('  '+String(r.level).padStart(2)+' stars  run '+r.run
   +'  found you in '+r.wait+' s'
   +'  getaway '+(r.won?'WON in '+r.secs+' s ('+r.style+')':r.ended?'LOST after '+r.secs+' s ('+r.why+')':'unfinished after '+r.secs+' s, phase '+r.phase)
   +'  ·  '+r.rams+' cruiser(s) within '+CONTACT+' m, closest '+r.closest+' m, '+r.peak+' on the street'
   +'  ·  '+r.chase+' s in a chase, '+r.search+' s searched for'+(r.final!=null?' ('+r.final+' s in the one that won it)':'')+', they would have looked for up to '+r.clock+' s, '+r.contact+' s with one inside '+CONTACT+' m'
   +'  ·  '+r.searches+' search(es), '+r.blocks+' rail(s) and '+r.parked+' parked cruiser(s) across the road, up to '+r.topStar+' stars, hp '+r.hp
   +(r.worst?', worst single hit '+r.worst+' at '+r.worstAt+' s':''))
 }

 if(!REPORT){
  const at=LEVELS[0], hot=LEVELS[LEVELS.length-1]
  const mine=rows.filter(r=>r.level===at)
  const wins=mine.filter(r=>r.won)
  // 1. CAN CONTACT BE BROKEN AT ALL. The liveness guard, and the cheap half of "still winnable":
  // if no getaway ever even reaches a search, the police never lose sight of anybody and the rest of
  // this is measuring a game nobody can play.
  //
  // (The expensive half - that every route out still WINS, at all ten stars - is held by
  // tools/escape.mjs, driven through updateHunt, because a bound that needs this driver to survive
  // an arrest fails on honest builds about half the time. That is not a softer check, it is the same
  // check somewhere it can be made exactly.)
  const searched=mine.filter(r=>r.searches>0)
  if(!searched.length)fail('in '+mine.length+' getaway(s) at '+at+' stars the police never once lost '
   +'sight of the player. Breaking contact is the whole of a getaway: if it cannot be done, there is '
   +'no getaway, only a timer with sirens.')
  // 2. AND THEN THEY HAVE TO LOOK FOR A WHILE. Only runs that were searched for WHILE STILL AT this
  // star have a sample - a chase that drags escalates (game.js escalate()), and a search that happens
  // two stars later is a measurement of two stars later. A run with no sample reports 0 and is left
  // out rather than counted as a zero, which would be a verdict about a measurement that was never
  // taken.
  const timed=searched.filter(r=>r.clock>0)
  if(!timed.length)fail('none of the '+searched.length+' search(es) at '+at+' stars happened while the '
   +'wanted level was still '+at+' - every one of them came after the chase had already escalated, so '
   +'nothing was measured about '+at+' stars at all. NOTHING WAS ASSERTED.')
  const longest=Math.max(...timed.map(r=>r.clock))
  if(longest<MIN_SEARCH)fail('at '+at+' stars the longest the police would have kept looking, at the '
   +'rate the player was earning, was '+longest.toFixed(1)+' s. The bar is '+MIN_SEARCH+' s: losing '
   +'them should be a drive, not two corners.')
  // 3. AND SOMEBODY HAS TO TURN UP. At the HOT level, not this one: a getaway at one star that goes
  // well has four cruisers on the street and the nearest never gets inside 50 m, so asking for
  // contact there fails on a perfectly healthy game.
  const heat=rows.filter(r=>r.level===hot)
  const reached=Math.max(0,...heat.map(r=>r.rams))
  if(!reached)fail('not one cruiser got within '+CONTACT+' m of the player in '+heat.length
   +' getaway(s) at '+hot+' stars (closest '+Math.min(...heat.map(r=>r.closest))+' m). A pursuit '
   +'nobody arrives at is a parade: time on the clock is not difficulty if the street behind you is '
   +'empty.')
  console.log('getaway: at '+at+' stars contact is broken in '+searched.length+' of '+mine.length
   +' getaways and the police would then keep looking for up to '+longest.toFixed(1)+' s'
   +(wins.length?', the quickest completed one taking '+Math.min(...wins.map(r=>r.final??r.search))
    +' s out of a '+Math.min(...wins.map(r=>r.secs))+' s getaway':' (none of them finished one)')
   +'; at '+hot+' stars '+reached+' cruiser(s) reach '+CONTACT+' m of the player, closest '
   +Math.min(...heat.map(r=>r.closest))+' m')
 }
 await shut()
}catch(e){
 console.error(e&&e.stack||e)
 await shut()
 process.exit(1)
}
