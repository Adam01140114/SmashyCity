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
import {wheelSpray,FX_POOL,FX_TICK,loose as LOOSE,shades} from '../city/dynamics.js'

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
// The size bands: grit below, trail above, the body between. They came down with the plume itself -
// Robert, looking at a chase-camera shot: "the big dirt cloud behind us is too big and blocks off a
// lot of the charcters car. we need to make it way smaller". Every check below still passed while it
// did that, because they all measured the plume against ITSELF (is the trail bigger than the body?)
// and never against the car it was supposed to be trailing off. SCREEN is that missing measure.
const GRIT=.45, TRAIL=.75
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
 const all=Object.values(band).flat()
 // How big a puff actually gets ON SCREEN. A smoke particle GROWS as it ages and fades as it goes
 // (third.js: size*(1+age*2.25), scaled by k*.9+.1), so its spawn size is not its size - the old
 // hanging cloud was born 3.3 m across and passed SEVEN METRES halfway through its life, which is
 // wider than the road and sat between the chase camera and the car.
 const screen=f=>{let m=0;for(let t=0;t<f.dur;t+=f.dur/24)m=Math.max(m,f.size*(1+t*2.25)*((1-t/f.dur)*.9+.1));return m}
 return {perSecond:total,lifted,big:Math.max(...[0,...all.map(f=>f.size)]),
  widest:Math.max(...[0,...all.map(screen)]),
  colours:new Set(all.map(f=>f.col)).size,
  longest:Math.max(...[0,...all.map(f=>f.dur)]),
  grit:sum(band.grit),body:sum(band.body),trail:sum(band.trail)}
}

// 1. it scales with speed, which is the difference between disturbing grass and tearing up a field
{
 const slow=plume(8,'grass'), fast=plume(28,'grass')
 assert(fast.perSecond>slow.perSecond*1.8,'a fast run off road throws '+fast.perSecond+' puffs a second '
  +'against '+slow.perSecond+' at a crawl - the plume barely notices how fast you are going')
 assert(fast.big>slow.big*1.9,'the biggest puff at speed is '+fast.big.toFixed(2)+' against '
  +slow.big.toFixed(2)+' at a crawl; a dust cloud gets BIGGER, not just more frequent')
 assert(fast.big>.6,'the biggest puff off a field at speed is only '+fast.big.toFixed(2)+' across - '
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
 assert(f.body.big>f.grit.big*1.6,'the body of the plume ('+f.body.big.toFixed(2)+' m) is barely bigger '
  +'than the grit off the tyre ('+f.grit.big.toFixed(2)+' m)')
 assert(f.trail.big>f.body.big*1.3,'the hanging cloud ('+f.trail.big.toFixed(2)+' m) is barely bigger '
  +'than the body of the plume ('+f.body.big.toFixed(2)+' m)')
 assert(f.trail.dur>f.body.dur&&f.body.dur>f.grit.dur,'the layers do not outlive each other: grit '
  +f.grit.dur.toFixed(2)+'s, body '+f.body.dur.toFixed(2)+'s, hanging cloud '+f.trail.dur.toFixed(2)+'s')
 assert(f.trail.dur>1.15,'the hanging cloud lasts only '+f.trail.dur.toFixed(2)+'s - dust that goes as '
  +'fast as it comes leaves nothing behind you')
 assert(f.lifted>0,'nothing in the plume gets above the wheel arch, so it never billows')
 // the grit is the common layer and the cloud the rare one, or the pool fills with boulders
 assert(f.grit.n>f.trail.n*3,'the hanging clouds ('+f.trail.n+') come almost as often as the grit ('
  +f.grit.n+'), which spends the whole pool on the most expensive layer')
}

// 2b. AND IT HAS TO FIT BEHIND THE CAR. Everything in 2 compares the plume with itself, so a plume
//     four times too big passes all of it. A sedan is 2.14 m wide and 4.49 m long and the chase
//     camera looks past it; a single puff that grows wider than the car is a wall between the two.
{
 const f=plume(28,'grass'),CAR=2.14
 assert(f.widest<CAR*1.35,'at its fattest a single puff reaches '+f.widest.toFixed(1)+' m across the '
  +'screen against a car '+CAR+' m wide. Remember a smoke particle GROWS as it ages - its spawn size '
  +'('+f.big.toFixed(2)+' m) is not what you see. One of these parked between the chase camera and '
  +'the car hides the car, which is what Robert was looking at')
 assert(f.widest>CAR*.5,'the fattest puff only reaches '+f.widest.toFixed(1)+' m - smaller than half '
  +'the car. That is a puff of exhaust, not a field being torn up')
}

// 2c. and it must not be ONE COLOUR. Every puff the same tan overlapped into a single silhouette with
//     no edges anywhere inside it: a lump, not a cloud. Shades of the surface give it an inside.
{
 const f=plume(28,'grass')
 assert(f.colours>=4,'the whole plume is drawn in '+f.colours+' colour(s). Overlapping puffs of one '
  +'value read as a single solid shape - the cloud needs light and dark in it to read as dust')
 // every surface's own palette, not just one - sand's dust is nearly white and grass's is a tan, and
 // a rule that gives one of them an inside can leave the other a flat lump (it did)
 for(const [sur,base] of Object.entries(LOOSE)){
  const p=shades(base)
  const d=(a,b)=>{const h=x=>[1,3,5].map(i=>parseInt(x.slice(i,i+2),16));const u=h(a),v=h(b)
   return Math.hypot(u[0]-v[0],u[1]-v[1],u[2]-v[2])}
  assert(new Set(p).size===p.length,'two of the '+sur+' shades are identical')
  assert(d(p[0],p.at(-1))>45,sur+' dust ('+base+') shades from '+p[0]+' to '+p.at(-1)+' - only '
   +d(p[0],p.at(-1)).toFixed(0)+' apart. On a colour already against one end of the range, shading '
   +'the wrong way does nothing at all and the cloud stays a single flat lump')
 }
 const sh=shades('#d9caa0')
 assert(new Set(sh).size===sh.length,'two of the shades are identical')
 // Spread, not just luminance: the shades only ever lift (section 6 below is why), and lifting an
 // already-pale tan runs into white, so on a colour like this the warm/cool tilt carries as much of
 // the difference as the brightness does. Measure the distance between them in all three channels.
 const far=(a,b)=>{const h=x=>[1,3,5].map(i=>parseInt(x.slice(i,i+2),16));const p=h(a),q=h(b)
  return Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])}
 assert(far(sh[0],sh.at(-1))>45,'the palest shade is only '+far(sh[0],sh.at(-1)).toFixed(0)+' from the '
  +'deepest - not enough to see an edge where two puffs overlap, which is the whole point')
 assert(sh.some(c=>far(c,sh[0])>12&&Math.abs((parseInt(c.slice(1,3),16)-parseInt(c.slice(5,7),16))
  -(parseInt(sh[0].slice(1,3),16)-parseInt(sh[0].slice(5,7),16)))>6),
  'every shade is the same hue at a different brightness - on a pale colour that is almost no '
  +'difference at all once it is lit')
 for(const c of sh)assert(/^#[0-9a-f]{6}$/.test(c),'a shade is not a colour: '+c)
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
 // EVERY shade, not just the one the first puff happened to pick. The plume is drawn in five of them
 // now, and a check that measured one while the code emitted five would be the same blind check this
 // section was written to replace.
 // The BASE colour is the rule, at 52: it is the plume's own value and the one most of it is drawn
 // in. The shades are held to a looser 34, deliberately - a shade is a minority of the puffs and
 // always sits against its neighbours, so it has to be distinguishable rather than legible on its
 // own, and demanding 52 of all five would force every palette to shade the same way, which is the
 // mistake above. Checked for every shade all the same: five colours and a check that reads one is
 // the blind check this section exists to replace.
 for(const [sur,grounds] of Object.entries(against)){
  const pal=shades(LOOSE[sur])
  for(const gnd of grounds){
   assert(far(pal[0],gnd)>52,'dust off '+sur+' is '+pal[0]+' against ground painted '+gnd+' - a '
    +'distance of '+far(pal[0],gnd).toFixed(0)+'. It will not be visible, and every other check here '
    +'will still pass')
   for(const col of pal)
    assert(far(col,gnd)>34,'a shade of '+sur+' dust is '+col+' against ground painted '+gnd+' - '
     +far(col,gnd).toFixed(0)+' apart. That puff is painted the ground it is thrown off')
  }
 }
}

const f=plume(28,'grass')
console.log('dust plume: a second at 28 m/s over grass throws '+f.perSecond+' puffs in '+f.colours
 +' shades, biggest '+f.big.toFixed(2)+' m at birth and '+f.widest.toFixed(1)+' m at its fattest on '
 +'screen (a car is 2.14 m wide), longest '+f.longest.toFixed(2)+'s - about '+Math.round(f.perSecond*1.1)
 +' alive at once of a '+FX_POOL+'-slot pool. At 8 m/s it is '+plume(8,'grass').perSecond+'. Traffic '
 +'throws '+plume(26,'grass',.4).perSecond+' where you throw '+plume(26,'grass',1).perSecond)
