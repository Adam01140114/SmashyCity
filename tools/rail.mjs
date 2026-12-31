// This sweep was widened when the world became city-first: the same window now holds more city and
// fewer of the places this check is about. Checked before widening - Training ground, Rail line and
// Army base all still occur in quantity (2455, 939 and 3724 chunks in a 600x300 sweep), so this is a
// wider instrument, not a lowered bar. Every threshold below is exactly what it was.
// The Rail line's track.
//
// The region was named 'Rail line', the ground returned gravel across a sixteen-metre bed down the middle
// of it, happenings.js ran a freight train along that bed and made it solid enough to shove a car off the
// crossing - and there was no rail anywhere in it. The train ran on bare gravel through 114 chunks.
//
// The one thing here that must never drift: the track and the train have to be on the same line. The train
// is drawn and collided at `b.x+24` in happenings.js; the track is laid at `b.x+CENTRE`. If either moves
// without the other, the freight runs beside its own rails and nothing in the game will complain.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {World,B,generate} from '../city/world.js'
import {ground} from '../city/terrain.js'
import {CENTRE,BED,TIES,GAUGE,SPANS,RAILTOP,CORR} from '../city/rail.js'

// Where happenings.js puts the train, read out of the file rather than copied into this one.
const hap=await readFile(new URL('../city/happenings.js',import.meta.url),'utf8')
const drawn=hap.match(/const t=g\.t,x=b\.x\+(\d+)/)
assert(drawn,'happenings.js no longer draws the train at a fixed offset across the chunk')
assert.equal(+drawn[1],CENTRE,'the train is drawn at b.x+'+drawn[1]+' and the track is laid at b.x+'+CENTRE)
const hit=hap.match(/id:'freight'\+b\.i,x:b\.x\+(\d+)/)
assert(hit,'happenings.js no longer collides the train at a fixed offset')
assert.equal(+hit[1],CENTRE,'the train collides at b.x+'+hit[1]+' and the track is laid at b.x+'+CENTRE)
assert(CENTRE>BED[0]&&CENTRE<BED[1],'the track is laid outside its own ballast bed')
// Absolute bounds, from mutating every exported constant and seeing which no check noticed: GAUGE,
// SPANS and RAILTOP could all be tripled without a murmur, because every assertion about them compared
// them to themselves.
assert(GAUGE>1.2&&GAUGE<2,'a '+GAUGE+' m gauge is not a railway')
assert(RAILTOP>.08&&RAILTOP<.4,'a rail standing '+RAILTOP+' m proud of the sleepers is a wall')
assert(SPANS>=4&&SPANS<=24,SPANS+' pieces to a 48 m rail is a staircase or a straight line')

// TIES is a free choice - sleepers every 2.4 m rather than every 3 - and a check that imports the constant
// it asserts against cannot see it change. What it can see is the two users falling out of step: the array
// of ground heights and the loop that lays sleepers on them must both count by TIES. Hardcode 21 in either
// and the model reads past the end of the array, silently laying the last sleepers flat at zero.
{
 const src=await readFile(new URL('../city/rail.js',import.meta.url),'utf8')
 // READ THE CODE AND NOT THE PROSE. `\b2[01]\b` over the whole text of a function matches "20%" in a
 // comment as readily as a sleeper count in a loop, and it did: a note added to city/rail.js about the
 // 20 chunks of three seeds that are steeper than one in two turned this red while the code it is about
 // was correct. That is tools/spellbound.mjs's whole subject - a test tied to the punctuation of a file
 // fails on every improvement to it - and the answer here is cheap, because the assertion was never
 // about the comments: strip them first. It still catches the thing it exists for, which is mutation-
 // tested below.
 const body=src.slice(src.indexOf('export function railModel'))
  .replace(/^\s*\/\/.*$/gm,'').replace(/\/\*[\s\S]*?\*\//g,'')
 assert(/for\(let k=0;k<TIES;k\+\+\)/.test(body),'the model no longer counts its sleepers by TIES')
 assert(!/\b2[01]\b/.test(body),'the model has a sleeper count written into it instead of using TIES')
 assert(/n=TIES/.test(src),'fallAlong no longer defaults to TIES heights')
const PITCH=48/(TIES-1)
assert(PITCH>1.2&&PITCH<4,'a sleeper every '+PITCH.toFixed(1)+' m, which is not track. '
 +'TIES is a free choice but not a free-for-all: real sleepers are under a metre apart and this world '
 +'lays them every 2.4, so anything past 4 m is a ladder lying in the gravel.')
}

let chunks=0,tracks=0,offBed=0,sampled=0
for(const seed of [7,2,11]){
 const w=new World(seed)
 for(let i=-32;i<=32;i++)for(let j=-40;j<=400;j++){
  const b=generate(seed,i,j)
  const rails=b.items.filter(o=>o.type==='railtrack')
  if(b.zone!=='Rail line'){
   assert.equal(rails.length,0,'a railtrack in '+b.zone+', which is not the rail line')
   continue
  }
  chunks++
  assert.equal(rails.length,1,'the rail line chunk '+b.id+' has '+rails.length+' tracks, not one')
  const r=rails[0]
  assert.equal(r.x,b.x+CENTRE,'the track at '+b.id+' is off the line the train runs on')
  assert.equal(r.l,B,'the track at '+b.id+' does not span its chunk, so there is a gap at the join')
  // A track you cannot cross would cut the world in half down every ninth column.
  assert.equal(r.block,false,'the track at '+b.id+' blocks, so a level crossing is a wall')
  assert.equal(r.fall.length,TIES,'the track at '+b.id+' has '+r.fall.length+' sleeper heights, not '+TIES)
  // Each sleeper sits on the ground under it, not on the height of the chunk's middle.
  const mid=ground(seed,r.x,b.y+CENTRE)
  for(let k=0;k<TIES;k++){
   const want=ground(seed,r.x,b.y+k*(B/(TIES-1)))-mid
   assert(Math.abs(r.fall[k]-want)<.002,'sleeper '+k+' at '+b.id+' is '+(r.fall[k]-want).toFixed(2)+' m off the ground')
  }
  // The rails must stand on the ballast the ground already draws, not out on the grass beside it.
  for(const s of [-1,1]){
   const sx=r.x+s*GAUGE/2
   sampled++
   if(w.surface(sx,b.y+CENTRE)!=='gravel')offBed++
  }
  tracks++
 }
}
assert(chunks>20,'only '+chunks+' rail line chunks were seen, so none of this is really tested')
assert.equal(tracks,chunks,'some rail line chunks have no track')
// The bed is 16 m wide and the rails are 1.5 m apart down the middle of it, so every sample should land on
// gravel. A few may not where a road crosses and takes the surface back - that is the crossing, not a fault.
assert(offBed<sampled*.25,offBed+' of '+sampled+' rail samples are off the ballast bed')
console.log('rail: '+chunks+' rail line chunks, a '+B+' m track in each on the line the freight runs, '+(sampled-offBed)+' of '+sampled+' rail samples on ballast - ok')

// ---------------------------------------------------------------------------------------------------
// The level crossing. It had no test at all, and that is how I came to spend half an iteration building
// a second one: the signals, the lamps and the barrier are DRAWN every frame in happenings.js, not
// placed as items, so grepping rail.js for what it makes shows a track and nothing else. A drawn feature
// with no test is a feature the next agent cannot find. The recording stub below is the same one the
// camels and the reindeer use.
{
 const {eventArt}=await import('../city/happenings.js')
 const {mix}=await import('../city/region.js')
 const POST=0x454451, LIT=0xff4335, DARK=0x472e32
 // train(g,b) = mod(g.t*15 + g.seed%360 - b.y + 60, 360) - 60, and warn is -42 < u < 54. Solved for t
 // rather than searched for, so the check says which moment it is looking at.
 const when=(seed,b,u)=>(((u-seed%360+b.y)%360)+360)%360/15
 const draw=(seed,b,n,t)=>{
  const out=[]
  const s={box:(x,y,z,w,l,h,c)=>out.push({x,y,z,w,l,h,c}),person:()=>{},sky:{reduce:false,graphics:'high'}}
  eventArt(s,{t,seed,cards:new Set(),players:[{}],world:{surface:()=>'gravel'}},b,n,()=>0)
  return out
 }
 let crossings=0
 for(const seed of [7,413,9001]){
  let b=null
  for(let i=-32;i<=32&&!b;i++)for(let j=-40;j<=400;j++){
   const c=generate(seed,i,j); if(c.zone==='Rail line'){b=c;break}
  }
  assert(b,'no Rail line chunk for seed '+seed)
  crossings++
  const n=mix(seed,b.i,b.j)
  // Far away: the signals stand there, dark, and nothing is across the road.
  const quiet=draw(seed,b,n,when(seed,b,200))
  assert(quiet.filter(k=>k.c===POST).length===2,'a crossing without its two posts')
  assert(quiet.some(k=>k.c===DARK),'the lamp heads vanish when no train is coming')
  assert(!quiet.some(k=>k.c===LIT),'a crossing lamp lit with the train 200 m away')
  // A barrier across the road when nothing is coming would stop the traffic for good.
  assert(!quiet.some(k=>k.c===0xd94436),'the barrier is down with no train coming')
  // Near: lit, and the barrier across.
  const near=draw(seed,b,n,when(seed,b,10))
  assert(near.some(k=>k.c===LIT),'the train is at the crossing and no lamp is lit')
  assert(near.some(k=>k.c===0xd94436),'the train is at the crossing and the barrier is up')
  // The pair ALTERNATE. Lit together they read as the hazards on a stalled lorry, not as a railway - so
  // at any moment exactly one of the two is lit, and which one changes with the quarter-second.
  const t0=when(seed,b,10)
  const sides=new Set()
  for(let k=0;k<4;k++){
   const got=draw(seed,b,n,t0+k*.25).filter(q=>q.c===LIT)
   assert.equal(got.length,1,got.length+' of the two heads lit at once, which is not a crossing')
   sides.add(Math.sign(got[0].x-(b.x+24)))
  }
  assert.equal(sides.size,2,'the same head lights every time, so the pair does not alternate')
 }
 console.log('crossing: '+crossings+' checked - two posts, dark when clear, alternating and barred when the train is near - ok')
}

// ---------------------------------------------------------------------------------------------------
// 3. THE LINE IS ENGINEERED, AND IT IS GENTLER THAN THE ROADS IT CROSSES.
//
// This is the whole point of the corridor and the only statement about it worth making: a railway is
// defined by its ruling gradient. If the line simply follows the ground - which is what it did until
// now - then it is a decal, whatever else is drawn on it. So: measure the formation's own longitudinal
// gradient, measure the gradient of the roads around it in the SAME place, and require the first to be
// a fraction of the second. Measuring it against a fixed number would pass a world where the roads had
// gone flat too, which is why the roads are in the comparison.
//
// MEASURED OVER THE BODY OF THE RUN, and that is stated here rather than hidden in a slice: at each end
// a run meets the water (the Rail line replaces the bay's channel, and the regions either side of it are
// ocean), where the shore mask brings the land down 30 m in 170 m. Neither a cut nor a fill of the size
// that needs is possible without a viaduct, so the last 200 m at each end is the line following the
// land. That limitation is real, it is in the report, and it is not what this assertion is about.
{
 const {ground,under}=await import('../city/terrain.js')
 const {zone}=await import('../city/world.js')
 const pct=(a,p)=>a.slice().sort((x,y)=>x-y)[Math.min(a.length-1,Math.floor(p*a.length))]
 const SKIP=200, STEP=4
 const runs=[]
 for(const seed of [413,7,4242]){
  for(let i=-36;i<=36;i+=9){
   let j=-60
   while(j<=120){
    if(zone(seed,i,j)==='Rail line'){const a=j;while(zone(seed,i,j+1)==='Rail line')j++
     if((j-a+1)*B>2*SKIP+300)runs.push({seed,x:i*B+CENTRE,y0:a*B,y1:(j+1)*B})}
    j++
   }
  }
 }
 assert(runs.length>=6,'only '+runs.length+' rail runs long enough to measure - nothing here is tested')
 const rail=[],road=[],land=[]
 let fills=0,cuts=0,worstFill=0,worstCut=0
 for(const r of runs){
  let p=ground(r.seed,r.x,r.y0+SKIP),q=under(r.seed,r.x,r.y0+SKIP)
  for(let y=r.y0+SKIP+STEP;y<=r.y1-SKIP;y+=STEP){
   const z=ground(r.seed,r.x,y);rail.push(Math.abs(z-p)/STEP*100);p=z
   // the country the line is laid across, on the same line, with no railway in it: the one comparison
   // that cannot be gamed by the railway itself
   const u=under(r.seed,r.x,y);land.push(Math.abs(u-q)/STEP*100);q=u
   // how much earth the line is standing on or cut into, read the way the model reads it: the country
   // beside the formation against the formation itself
   const side=(ground(r.seed,r.x-15,y)+ground(r.seed,r.x+15,y))/2-z
   if(-side>1)fills++;if(side>.6)cuts++
   worstFill=Math.max(worstFill,-side);worstCut=Math.max(worstCut,side)
  }
  // the roads in the same place: the two that run alongside, and a cut across every crossing
  for(const dx of [-CENTRE,CENTRE]){
   let q=ground(r.seed,r.x+dx,r.y0+SKIP)
   for(let y=r.y0+SKIP+STEP;y<=r.y1-SKIP;y+=STEP){const z=ground(r.seed,r.x+dx,y);road.push(Math.abs(z-q)/STEP*100);q=z}
  }
 }
 const rp=pct(rail,.9),dp=pct(road,.9),lp=pct(land,.9)
 const rm=pct(rail,.5),lm=pct(land,.5)
 console.log('gradient: the line runs at a median '+rm.toFixed(2)+'%, p90 '+rp.toFixed(2)
  +'%, worst '+Math.max(...rail).toFixed(2)+'% through the body of '+runs.length+' runs; the country it '
  +'crosses, on the same line, median '+lm.toFixed(2)+'%, p90 '+lp.toFixed(2)+'%, worst '
  +Math.max(...land).toFixed(2)+'%; the roads beside and across it median '+pct(road,.5).toFixed(2)
  +'%, p90 '+dp.toFixed(2)+'%, worst '+Math.max(...road).toFixed(2)+'%')
 console.log('earthworks: up to '+worstFill.toFixed(2)+' m of embankment and '+worstCut.toFixed(2)
  +' m of cutting; '+fills+' stations on fill over a metre, '+cuts+' in cut over 60 cm')
 // THE COMPARISON IS AGAINST THE LAND, not against the roads, and that is deliberate. The crossing
 // ramps are part of this work and they lift the roads beside the line, so a railway-against-roads
 // test partly measures its own change - it read 4.31 against 7.58 with the corridor in and 6.73
 // against 4.84 with it out, which is the right answer for a slightly wrong reason. The country has no
 // railway in it and cannot move.
 assert(rp<lp*.8&&rm<lm*.8,'the line runs at '+rm.toFixed(2)+'% median / '+rp.toFixed(2)+'% p90 across '
  +'country that runs at '+lm.toFixed(2)+'% / '+lp.toFixed(2)+'%. It is following the ground again '
  +'rather than being surveyed over it - GEOGRAPHY.md asks for a railway gentler than anything around it')
 assert(rp<dp,'the railway is steeper at p90 ('+rp.toFixed(2)+'%) than the roads around it ('
  +dp.toFixed(2)+'%), which is the one thing a railway may never be')
 assert(fills>150&&cuts>150,'the line stands on fill at '+fills+' stations and sits in cut at '+cuts
  +': the corridor is barely moving any earth, so the track is lying on the country rather than crossing '
  +'it (with the corridor taken out of terrain.js this reads 45 and 3)')
 assert(worstFill>1.6&&worstCut>1.2,'the biggest earthwork anywhere on the line is '+worstFill.toFixed(2)
  +' m of fill and '+worstCut.toFixed(2)+' m of cut, which is a kerb, not a railway')
}

// ---------------------------------------------------------------------------------------------------
// 4. A LEVEL CROSSING IS ONE CONTINUOUS PHYSICAL SURFACE.
//
// Robert's words for the whole update are that the world must stop feeling like a flat tabletop, and the
// one place a railway can ruin that in a single frame is where a road crosses it: a step, a lip or a
// gap at the rails, and the car is thrown. So this asks the question three ways, because any one of them
// alone has a way of being green about nothing:
//
//  (a) THE STEP IS ZERO. Not "small" - zero, and provably so, because there is only ONE surface here.
//      The formation the sleepers sit on and the road the car drives on are the same height field, so
//      the step is the difference between a number and itself. The check reads them through the two
//      separate paths that the game reads them through - the item's own `fall`, which is what the model
//      draws the sleepers on, and world.surface/ground, which is what the car stands on - and requires
//      them to agree to the millimetre. Lay the track on anything else and this is the line that goes
//      red.
//  (b) THERE IS NO DISCONTINUITY ANYWHERE ACROSS IT. A step of a centimetre and a half is enough to
//      launch a car (AUDIT.md), and it would not show up in (a) because (a) looks at one point. So the
//      ground is sampled across the crossing at a centimetre and the biggest jump is compared against
//      what the local slope alone would give.
//  (c) A CAR CROSSING IT IS NOT LAUNCHED. Through physics.js crestLift, at the step game.js calls it at,
//      with the axle grade game.js feeds it - the same instrument tools/notflat.mjs uses, not a second
//      copy of the rule.
{
 const {ground}=await import('../city/terrain.js')
 const {zone}=await import('../city/world.js')
 const {axlePose,crestLift}=await import('../city/physics.js')
 const SPEED=22, PHYS=1/120            // 80 km/h at a rural level crossing is already pushing it
 let crossings=0,worstStep=0,worstJump=0,launched=0,where=null;const flew=[]
 for(const seed of [413,7,4242]){
  const w=new World(seed)
  for(let i=-36;i<=36;i+=9){
   let done=0
   for(let j=-60;j<=120&&done<6;j++){
    if(zone(seed,i,j)!=='Rail line')continue
    const b=generate(seed,i,j),x=b.x+CENTRE,y=b.y          // the road runs down the chunk's near edge
    const r=b.items.find(o=>o.type==='railtrack')
    assert(r,'no track in '+b.id)
    done++;crossings++
    // (a) the sleeper at the crossing against the road the car drives on, through both paths
    const sleeper=(r.g??ground(seed,r.x,r.y))+r.fall[0]
    const step=Math.abs(sleeper-ground(seed,x,y))
    if(step>worstStep){worstStep=step;where=b.id}
    // (b) continuity straight across, through the ballast and out the other side
    for(let u=-26;u<=26;u+=.25){
     const a=ground(seed,x+u,y),c=ground(seed,x+u+.01,y)
     const slope=Math.abs(ground(seed,x+u+.5,y)-ground(seed,x+u-.5,y))/1
     const jump=Math.abs(c-a)-slope*.01
     if(jump>worstJump)worstJump=jump
    }
    // (c) drive across it, both ways.
    // A CAR CROSSING A RAILWAY IS POINTED AT THE RAILWAY. The line runs down a column (constant x) and
    // the crossing road runs along the chunk edge (constant y), so a car crossing it travels along x -
    // and `a` is its heading, which physics.js axlePose reads to decide WHICH WAY its wheelbase lies:
    // a=0 is +y (tools/notflat.mjs drives along y with a=0, which is why that one is right). Left at 0
    // while the body is moved along x, this drove the car sideways and `pose.grade` came back as the
    // ground's gradient ALONG THE TRACK - the thing a car crossing the line never feels. On the three
    // crossings this check failed at, all three on the first chunk of a run where the corridor's taper
    // is zero and the earthworks move no earth at all, that cross-axis slope was the bay's shoreline
    // behind the track: 7 launches that CORR.ramp and CORR.cap could not have changed by a centimetre.
    // Pointed where it is going - and turned round for the return run, or it reads the hill backwards -
    // the same 66 crossings launch a car 0 times. (AUDIT.md, "A check driven by a cruise control".)
    for(const dir of [1,-1]){
     let was=false
     const body={age:0,a:dir>0?Math.PI/2:-Math.PI/2,x:x-dir*34,y,p:{l:4.49,w:2.14}}
     for(let d=0;d<=68;d+=SPEED*PHYS){
      body.x=x-dir*34+dir*d;body.y=y;body.age=d/SPEED
      const pose=axlePose(body,(px,py)=>ground(seed,px,py),ground(seed,body.x,body.y))
      const off=crestLift(body,pose.grade,SPEED,PHYS)!==null
      if(off&&!was){launched++;flew.push(b.id+' at '+(body.x-x).toFixed(1)+' m from the track');if(!where)where=b.id}
      was=off
     }
    }
    w.stream(x,y,0)
   }
  }
 }
 assert(crossings>=40,'only '+crossings+' level crossings looked at - that is not a sample')
 console.log('crossing surface: '+crossings+' crossings, worst step between the track and the road '
  +worstStep.toFixed(4)+' m, worst discontinuity across one '+worstJump.toFixed(4)
  +' m, cars launched crossing at '+SPEED+' m/s: '+launched)
 assert(worstStep<.002,'the track at '+where+' stands '+worstStep.toFixed(3)+' m off the road it crosses. '
  +'A level crossing has to be ONE surface: the sleepers and the carriageway are the same height field, '
  +'and anything else is a lip the car hits at speed')
 assert(worstJump<.004,'the ground across a level crossing jumps '+worstJump.toFixed(4)+' m between two '
  +'samples a centimetre apart, over and above its own slope. That is a step, and game.js launches a car '
  +'over a step of a centimetre and a half')
 // AND THE MESSAGE SAYS WHERE, because the levers it used to name are only the right ones for a launch
 // ON the hump. The corridor reaches HB+CORR.ramp either side of the line, so a launch beyond that is the
 // road's own geometry and no setting in city/rail.js will touch it - say which it was rather than sending
 // the next reader to the wrong knob.
 assert.equal(launched,0,'a car crossing the railway at '+SPEED+' m/s left the ground '+launched
  +' times: '+flew.join('; ')+'. Within '+(CORR.halfBed+CORR.ramp).toFixed(0)+' m of the line that is the crossing hump '
  +'- lengthen CORR.ramp or lower CORR.cap in city/rail.js. Further out than that the corridor moves no '
  +'earth at all and it is the crossing ROAD\'s own profile, which those two settings cannot reach.')
}

// ---------------------------------------------------------------------------------------------------
// 5. THE TRACK IS ONE OBJECT, AND ITS PALETTE IS INSIDE RENOVATION.md's FLOOR AND CEILING.
//
// Two defects that no count can see, both of which this model had while every number about it was right:
// the solar array shipped as seven floating pieces, and a renovated model drifts into eleven colours
// because somebody else draws into the same chunk mesh. The connectivity half is union-find over the
// boxes, never a pairwise "does this touch anything" test - that passes a whole detached cluster.
//
// It is built at SEVERAL positions on purpose. Everything in this model varies by a hash of where it is -
// which side the cable route runs down, which lineside furniture the chunk gets, whether there is a
// retaining wall - so one position measures one variant, and AUDIT.md has four separate incidents of a
// census that was green about a thing it never built.
{
 globalThis.window??={THREE:{}}
 const pct=(a,p)=>a.slice().sort((x,y)=>x-y)[Math.min(a.length-1,Math.floor(p*a.length))]
 const {prop}=await import('../city/models.js')
 const {zone}=await import('../city/world.js')
 const rec=()=>({ox:0,oy:0,oz:0,out:[],pose(){},
  box(x,y,z,bw,bl,bh,col){if(col&&bw>0&&bl>0)this.out.push([x,y,z,bw,bl,bh,col])},
  line(){},poly(){},person(){}})
 let built=0,worstPieces=1,minCol=99,maxCol=0,minBox=1e9,proud=0
 let worstGrade=0,steepSeen=0,worstWhere='',maxBox=0
 const apart=[]
 // the MEDIAN railhead, not the tallest. Each length of rail is laid at the mean height of the span it
 // covers, so on a gradient the ends of a length read half a span's fall high or low - that is the rail
 // being straight between two points, which is what rail is, and a max would be measuring the gradient
 // rather than the rail.
 const heads=[]
 const seen=new Set()
 // read out of the model rather than copied into this file, so renaming a colour cannot quietly turn
 // this half of the check off (AUDIT.md, "a check pinned to a spelling has a silent off switch")
 const src=await (await import('node:fs/promises')).readFile(new URL('../city/rail.js',import.meta.url),'utf8')
 const pal=Object.fromEntries([...src.matchAll(/(\w+)='(#[0-9a-f]{6})'/g)].map(m=>[m[1],m[2]]))
 const TIE=pal.tie,TIMBER=pal.timber,STEEL=pal.steel
 assert(TIE&&TIMBER&&STEEL,'the track model no longer names its sleeper, timber and steel colours, so '
  +'this check cannot tell which box is which')
 // EVERY RAIL CHUNK, NOT EVERY THIRD OF THEM, AND ON FOUR SEEDS. This is the check reporting a fault in
 // itself, and it is the same one section 5's own comment warns about two paragraphs up: it sampled
 // `j+=3` and stopped at the 26th model built, so it was looking at 26 of the 372 rail chunks that
 // exist on these seeds - 7% of the line. The connectivity fault it was built to catch lives at the
 // ENDS of runs, where the corridor cannot lift the land and the track really is on a one-in-one
 // hillside (section 3 above skips those 200 m for its gradient statement, and says so). A sweep that
 // steps three chunks at a time steps over run ends, which are one or two chunks long: it reported
 // "worst 2 piece(s)" while a sweep of every chunk found a chunk in SIX. Nothing is skipped now - 372
 // chunks over four seeds, 59 of them steeper than 20% - and the whole section costs 9 s.
 for(const seed of [413,7,4242,32]){
  const w=new World(seed)
  // and the j range reaches the whole of the line rather than its first third: -60..20 held 198 of the
  // 372 rail chunks these seeds have, and the ends of runs are not evenly spread.
  for(let i=-36;i<=36;i+=9)for(let j=-60;j<=120;j++){
   if(zone(seed,i,j)!=='Rail line')continue
   const b=generate(seed,i,j)
   const o=b.items.find(k=>k.type==='railtrack');if(!o)continue
   const m=rec();m.ox=o.x;m.oy=o.y
   prop(m,o)
   built++
   const cols=new Set(m.out.map(r=>r[6]))
   for(const c of cols)seen.add(c)
   minCol=Math.min(minCol,cols.size);maxCol=Math.max(maxCol,cols.size)
   minBox=Math.min(minBox,m.out.length);maxBox=Math.max(maxBox,m.out.length)
   // union-find: two boxes are joined when their bounds overlap in all three axes, grown by 12 cm
   const P=m.out.map((_,k)=>k),find=a=>P[a]===a?a:(P[a]=find(P[a]))
   const E=.12,bb=r=>[r[0]-r[3]/2,r[0]+r[3]/2,r[1]-r[4]/2,r[1]+r[4]/2,r[2],r[2]+r[5]]
   const bs=m.out.map(bb)
   for(let a=0;a<bs.length;a++)for(let c=a+1;c<bs.length;c++){
    const p=bs[a],q=bs[c]
    if(p[0]<=q[1]+E&&q[0]<=p[1]+E&&p[2]<=q[3]+E&&q[2]<=p[3]+E&&p[4]<=q[5]+E&&q[4]<=p[5]+E){
     const u=find(a),v=find(c);if(u!==v)P[u]=v}
   }
   const pieces=new Set(P.map((_,k)=>find(k))).size
   // AND WHERE, AND HOW STEEP. The old message named the symptom and the knob and no place at all, so
   // the first thing anybody could do with it was write a sweep of their own to find the chunk.
   let g=0;for(let q=1;q<(o.fall||[]).length;q++)g=Math.max(g,Math.abs(o.fall[q]-o.fall[q-1])/(B/(TIES-1)))
   if(g>.2)steepSeen++
   if(g>worstGrade)worstGrade=g
   if(pieces>1&&apart.length<8)apart.push('seed '+seed+' chunk '+i+','+j+': '+pieces+' pieces at a worst '
    +(100*g).toFixed(1)+'% along the chunk')
   if(pieces>worstPieces){worstPieces=pieces;worstWhere='seed '+seed+' chunk '+i+','+j+' at '
    +(100*g).toFixed(1)+'%'}
   // NOTHING BUT THE RAILHEAD STANDS OVER THE FORMATION. The sleepers are laid IN the ballast and the
   // crossing panels are surfacing - that is what makes a level crossing flush, and a sleeper sitting on
   // top of the ground instead is 26 cm of lip for a car at speed, which is the old model coming back.
   // Measured against the fall interpolated at the box's own position, not at the nearest sleeper: on a
   // gradient those are different numbers by half a span, which is bigger than everything being measured.
   const fallAt=v=>{
    const t=Math.min(TIES-1.0001,Math.max(0,(v+B/2)/(B/(TIES-1)))),k=Math.floor(t)
    const a=o.fall?.[k]??0,b=o.fall?.[k+1]??a
    return a+(b-a)*(t-k)
   }
   for(const r of m.out){
    if(Math.abs(r[0])>2.5)continue
    const over=r[2]+r[5]-fallAt(r[1])
    if((r[6]===TIE||r[6]===TIMBER)&&over>.09)proud++
    if(r[6]===STEEL)heads.push(over)
   }
  }
 }
 assert(built>=300,'only built '+built+' tracks of the 372 these four seeds hold. This section is about '
  +'a fault that lives at the ends of runs, which are one chunk long, so a sweep that misses chunks '
  +'misses the thing it is for')
 assert(steepSeen>=30,'only '+steepSeen+' of the '+built+' chunks swept are steeper than 20% along their '
  +'length, and 59 of the 372 are. The steep ones ARE the test: on a surveyed 1.5% nothing in this model '
  +'can come apart whatever its skirt is, so a sweep that holds no steep chunk asserts nothing at all')
 console.log('track model: '+built+' built, '+minBox+' boxes at the fewest, '+minCol+'-'+maxCol
  +' colours ('+seen.size+' across all of them), '+maxBox+' at the most, worst '+worstPieces+' piece(s)'
  +(worstWhere?' ('+worstWhere+')':'')+', steepest chunk '+(100*worstGrade).toFixed(1)+'%, '+steepSeen
  +' of them over 20%, railhead '
  +pct(heads,.5).toFixed(3)+' m proud of the formation (median of '+heads.length+'), '+proud
  +' sleeper or crossing-panel boxes standing over it')
 assert.equal(worstPieces,1,'the track comes apart into '+worstPieces+' pieces:\n   '+apart.join('\n   ')
  +'\n  Every part of it is drawn in lengths that each sit at their own height, so on a gradient one '
  +'length ends below the next one begins. DEEP in city/rail.js is the skirt that holds them together '
  +'and IT IS NOT A CONSTANT: it is the fall over one length, so the two boxes overlap by the part\u2019s '
  +'own thickness at any gradient. A fixed .75 held the model only to about one in five, which is right '
  +'for the line\u2019s surveyed gradient (median 1.47%) and wrong for the line - the last 200 m of every '
  +'run is the track following the land down to the water, where 20 chunks of three seeds are steeper '
  +'than one in two and the worst is 103.8%. If this is red again, print the chunk above and ask whether '
  +'DEEP still comes off the fall; cutting the lengths SHORTER does not help and makes it worse, because '
  +'a length of rail is held by the sleeper at its middle and the sleepers are 2.4 m apart.')
 assert(minCol>=5&&maxCol<=10,'the track draws '+minCol+'-'+maxCol+' colours, and RENOVATION.md asks for '
  +'five to ten: below five it reads as one object with scratches on it, above ten it stops reading as '
  +'one object at all')
 assert(minBox>=120,'the track is down to '+minBox+' boxes - the formation, the cess, the cable route, the '
  +'drainage and the crossing have gone back to being two stripes on a ladder')
 assert.equal(proud,0,proud+' sleeper or crossing-panel boxes stand more than 9 cm over the formation. '
  +'Ballasted track is laid IN the stone, not on it, and the crossing panels are surfacing: a sleeper '
  +'sitting on top of the ground is 26 cm of lip for a car to cross at speed')
 const rh=pct(heads,.5)
 assert(rh>.1&&rh<.22,'the railhead stands '+rh.toFixed(3)+' m over the formation. Under '
  +'about 10 cm it is a stripe painted on the ground; over about 20 cm it is a kerb across every level '
  +'crossing on the line')
}

// ---------------------------------------------------------------------------------------------------
// 6. THE TRAIN STAYS ON THE LINE IT IS GIVEN.
//
// Nothing - train, rails or sleepers - may float over the ground or sink into it, and now that the
// ground under the line is an engineered formation rather than the raw country, that is a thing that
// can break: the consist is drawn in happenings.js from raw boxes, and it reads the ground five times,
// once per vehicle. Read it once for the whole train and the back of it hangs in the air on every
// gradient. The crossing test above stubs the ground at zero on purpose, so it cannot see this at all;
// this one hands eventArt the real height field over a run with real cut and fill in it.
{
 const {eventArt}=await import('../city/happenings.js')
 const {mix}=await import('../city/region.js')
 const {ground}=await import('../city/terrain.js')
 const {zone}=await import('../city/world.js')
 let trains=0,worstOver=0,worstUnder=0,where=null
 for(const seed of [413,7]){
  for(let i=-36;i<=36;i+=9){
   let done=0
   for(let j=-50;j<=60&&done<4;j++){
    if(zone(seed,i,j)!=='Rail line')continue
    const b=generate(seed,i,j),n=mix(seed,b.i,b.j)
    // train(g,b) = mod(g.t*15 + seed%360 - b.y + 60, 360) - 60; solve for the moment it is on us
    const when=u=>(((u-seed%360+b.y)%360)+360)%360/15
    for(const u of [4,18,32]){
     const out=[]
     const s={box:(x,y,z,w,l,h,c)=>out.push({x,y,z,w,l,h,c}),person:()=>{},sky:{reduce:false,graphics:'high'}}
     eventArt(s,{t:when(u),seed,cards:new Set(),players:[{}],world:{surface:()=>'gravel'}},b,n,
      (sd,px,py)=>ground(sd,px,py))
     // the consist: the underframes, which are the boxes that sit on the rails
     const cars=out.filter(k=>k.c===0x252f43&&k.l>8)
     if(!cars.length)continue
     trains++
     for(const k of cars){
      const g0=ground(seed,k.x,k.y),over=k.z-g0
      if(over>worstOver){worstOver=over;where=b.id}
      if(-over>worstUnder)worstUnder=-over
     }
     done++
    }
   }
  }
 }
 assert(trains>=20,'only saw '+trains+' trains - nothing here is tested')
 console.log('rolling stock: '+trains+' consists, every underframe between '+(-worstUnder).toFixed(3)
  +' m and '+worstOver.toFixed(3)+' m over the ground beneath ITSELF')
 assert(worstOver<1.1&&worstUnder<.1,'a freight vehicle sits '+worstOver.toFixed(2)+' m over / '
  +worstUnder.toFixed(2)+' m under the ground beneath it near '+where+'. The consist has to read the '
  +'ground once per vehicle (AUDIT.md, "two grounds, not one") or it hangs in the air on every gradient '
  +'the new corridor puts under it')
}
