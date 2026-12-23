// The dust you throw driving off road.
//
// Robert: "when youre driing off road like in the grass or smthn we should have like a dirt cloud
// visual effect".
//
// There WAS one, which is why it needed measuring rather than assuming: a single puff off each rear
// wheel, same size at 7 m/s and at 30. Off a field at speed it read as two specks, not as a car
// tearing up ground. And it was the PLAYER'S alone - every other car got one weak puff from its
// middle, so a police cruiser coming through a field behind you threw nothing.
//
// A plume has three parts and only the first was there:
//   1. grit thrown off the tyre - fast, low, out of the wheel arch
//   2. the body, which billows UP behind the car - this is what reads as a cloud
//   3. what hangs in the air after you have gone - this is what makes it a TRAIL
//
// All three scale with speed, so crawling through a field still only disturbs the grass.
import assert from 'assert'
import {wheelSpray,FX_POOL,FX_TICK,loose as LOOSE} from '../city/dynamics.js'

// A SECOND of driving, in calls. game.js asks for wheel effects on its own interval, not every
// frame, so counting 60 calls as a second (which this check did at first) overstates every rate
// by three and tunes the plume three times too thin.
const PER_SECOND=Math.round(1/FX_TICK)

// a stand-in game: just enough for wheelSpray, recording what it emits
function rig(){
 const g={fx:[],decoration:()=>{g.n=(g.n*1103515245+12345)&0x7fffffff;return g.n/0x7fffffff},n:7,
  spray(x,y,col,count,size=.2,smoke=false,z=.37){
   for(let i=0;i<count;i++)g.fx.push({x,y,z,col,size,smoke,vx:0,vy:0,vz:0,dur:.5})
  }}
 return g
}
const car=(v,surface,over={})=>({x:0,y:0,z:0,a:0,vx:0,vy:v,v,forward:1,slip:0,air:0,flip:0,
 p:{w:2.14,l:4.49,cls:'car'},surface,...over})

// A second of driving, sorted into the three layers a plume is made of. Sorting by SIZE and counting
// each band is the point: measuring only "the biggest puff" let me delete whole layers and still pass,
// because the layer underneath was big enough to carry the threshold on its own.
const GRIT=.55, TRAIL=2.2       // the size bands: grit below, trail above, the body between
function plume(v,surface,rate=1,frames=PER_SECOND){
 const g=rig()
 const band={grit:[],body:[],trail:[]}
 let lifted=0,total=0
 for(let k=0;k<frames;k++){
  g.fx.length=0
  wheelSpray(g,car(v,surface),rate)
  for(const f of g.fx){
   total++
   if(f.z>.4)lifted++
   band[f.size<GRIT?'grit':f.size<TRAIL?'body':'trail'].push(f)
  }
 }
 const sum=a=>({n:a.length,big:a.reduce((m,f)=>Math.max(m,f.size),0),dur:a.reduce((m,f)=>Math.max(m,f.dur),0),col:a[0]&&a[0].col})
 return {perSecond:total,lifted,big:Math.max(...[0,...Object.values(band).flat().map(f=>f.size)]),
  longest:Math.max(...[0,...Object.values(band).flat().map(f=>f.dur)]),
  grit:sum(band.grit),body:sum(band.body),trail:sum(band.trail)}
}

// 1. it scales with speed, which is the difference between disturbing grass and tearing up a field
{
 const slow=plume(8,'grass'), fast=plume(28,'grass')
 assert(fast.perSecond>slow.perSecond*1.8,'a fast run off road throws '+fast.perSecond+' puffs a second '
  +'against '+slow.perSecond+' at a crawl - the plume barely notices how fast you are going')
 assert(fast.big>slow.big*1.9,'the biggest puff at speed is '+fast.big.toFixed(2)+' against '
  +slow.big.toFixed(2)+' at a crawl; a dust cloud gets BIGGER, not just more frequent')
 assert(fast.big>1.2,'the biggest puff off a field at speed is only '+fast.big.toFixed(2)+' across - '
  +'that is a speck, not a cloud')
}

// 2. all THREE layers are actually there, each doing its own job. Checked band by band, because a
//    plume with any one of them missing still has a big particle and a long-lived one somewhere.
{
 const f=plume(28,'grass')
 assert(f.grit.n>0,'no grit comes off the tyres at all')
 assert(f.body.n>0,'the plume has no body: nothing between the grit off the tyre and the cloud left '
  +'hanging, which is the part that actually billows up behind the car')
 assert(f.trail.n>0,'nothing is left hanging in the air behind you, so the dust is a puff and not a trail')
 // and each layer is bigger and longer-lived than the one before it, or they are not layers
 assert(f.body.big>f.grit.big*2,'the body of the plume ('+f.body.big.toFixed(2)+' m) is barely bigger '
  +'than the grit off the tyre ('+f.grit.big.toFixed(2)+' m)')
 assert(f.trail.big>f.body.big*1.4,'the hanging cloud ('+f.trail.big.toFixed(2)+' m) is barely bigger '
  +'than the body of the plume ('+f.body.big.toFixed(2)+' m)')
 assert(f.trail.dur>f.body.dur&&f.body.dur>f.grit.dur,'the layers do not outlive each other: grit '
  +f.grit.dur.toFixed(2)+'s, body '+f.body.dur.toFixed(2)+'s, hanging cloud '+f.trail.dur.toFixed(2)+'s')
 assert(f.trail.dur>1.4,'the hanging cloud lasts only '+f.trail.dur.toFixed(2)+'s - dust that goes as '
  +'fast as it comes leaves nothing behind you')
 assert(f.lifted>0,'nothing in the plume gets above the wheel arch, so it never billows')
 // the grit is the common layer and the cloud the rare one, or the pool fills with boulders
 assert(f.grit.n>f.trail.n*3,'the hanging clouds ('+f.trail.n+') come almost as often as the grit ('
  +f.grit.n+'), which spends the whole pool on the most expensive layer')
}

// 3. the surfaces that should throw dust do, and tarmac does not
{
 for(const sur of ['grass','sand','dirt','snow','mud','gravel'])
  assert(plume(26,sur).perSecond>0,'driving fast over '+sur+' throws nothing')
 assert(plume(26,'road').perSecond===0,'a car rolling straight down tarmac is throwing dust')
 assert(plume(2,'grass').perSecond===0,'a car barely moving is throwing dust')
}

// 4. traffic throws it too, at a fraction - the chase is half the point of having it
{
 const mine=plume(26,'grass',1), theirs=plume(26,'grass',.4)
 assert(theirs.perSecond>0,'cars that are not yours throw no dust at all off road, so a cruiser '
  +'chasing you across a field leaves nothing behind it')
 assert(theirs.perSecond<mine.perSecond,'traffic emits as much as the player does ('+theirs.perSecond
  +' vs '+mine.perSecond+'); the effect pool is shared and 196 slots wide')
}

// 5. and the part that was actually wrong the first time. The pool is shared and the OLDEST particle
//    is dropped, so a plume that emits faster than its own particles live evicts its own tail: the
//    first version threw 385 puffs a second with a 2.7 s life, which meant the lingering cloud it
//    claimed to leave was gone in half a second, and it emptied the pool of everything else too.
//    Dust reads from size, not from count.
{
 const f=plume(28,'grass'), life=1.1       // rough mean life, weighted to the many short grit puffs
 const live=f.perSecond*life
 assert(live<FX_POOL*.45,'at full speed the plume holds about '+Math.round(live)+' live particles of a '
  +FX_POOL+'-slot pool shared with sparks, smoke and explosions. It will evict its own tail, so the '
  +f.longest.toFixed(1)+'s cloud it thinks it leaves will not last, and a gunfight in a field will '
  +'have nothing left to draw with')
 assert(live>FX_POOL*.12,'the plume holds only about '+Math.round(live)+' live particles - too thin to '
  +'read as a cloud at all')
 // the whole point of the budget is that the longest particle can actually live its life
 const span=FX_POOL/Math.max(1,f.perSecond)
 assert(span>f.longest,'the pool turns over every '+span.toFixed(1)+'s but the longest puff is meant to '
  +'last '+f.longest.toFixed(1)+'s, so it is dropped before it fades')
}

// 6. you can SEE it. Every number above passed while the dust was invisible: grass threw #759447,
//    which is grass green, so a car tearing across a green field made a green cloud over it and
//    measuring 22 live particles behind the car told me nothing. What a wheel throws up is the soil
//    UNDER the surface, not the colour the surface is painted. Checked against the ground colours
//    ground.js actually paints, so this cannot drift back by someone matching the two again.
{
 const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16))
 const far=(a,b)=>{const p=hex(a),q=hex(b);return Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])}
 // the ground each surface is drawn on (ground.js / world.js palettes), and what the wheel throws
 // Snow is left out on purpose, not forgotten: snow spray on snow IS white on white, and it reads
 // by the shading on the 3D boxes rather than by hue. Everywhere else the ground is a saturated
 // colour, and dust the same colour as it simply disappears.
 const against={grass:['#88bd66','#9fd46f','#759447'],sand:['#ffdf9b','#e9c98c'],
  dirt:['#a88a5e'],mud:['#5d4a36'],gravel:['#9c8a66','#b9a57c']}
 for(const [sur,grounds] of Object.entries(against)){
  const col=plume(26,sur).grit.col||LOOSE[sur]
  for(const gnd of grounds)
   assert(far(col,gnd)>52,'dust off '+sur+' is '+col+' against ground painted '+gnd+' - a distance of '
    +far(col,gnd).toFixed(0)+'. It will not be visible, and every other check here will still pass')
 }
}

const f=plume(28,'grass')
console.log('dust plume: a second at 28 m/s over grass throws '+f.perSecond+' puffs, biggest '
 +f.big.toFixed(2)+' m across, longest '+f.longest.toFixed(2)+'s - about '+Math.round(f.perSecond*1.1)
 +' alive at once of a '+FX_POOL+'-slot pool. At 8 m/s it is '+plume(8,'grass').perSecond+'. Traffic '
 +'throws '+plume(26,'grass',.4).perSecond+' where you throw '+plume(26,'grass',1).perSecond)
