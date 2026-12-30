// Running somebody over.
//
// Robert: "ALSO YOU SHOULD BE ABLE TO RUN OVER NPC'S AND WILDLIFE AND SEE THEM FALL OVER/RAG DOLL".
// And later, plainly: "im running over npcs and police with my car but they do not fall over or
// ragdoll".
//
// He was right about the crowds and I was wrong about the police. Foot officers ARE entities and have
// had a knock-down for a long time (foot.js sets down=6, third.js lays them flat). The CROWDS are the
// ones that could never be touched: they are drawn, not simulated - there is no entity to knock over,
// only an index `n` and a position handed to the renderer each frame, so a car passed straight through
// them while they politely dodged.
//
// A knock-down is now kept the way a flinch is (reactions.js): a record keyed by that index, holding
// when the figure was hit and which way it went, with the renderer toppling it out of that. Local
// visual state only - nothing here moves a car or consumes the world's RNG, so a second viewport in
// split screen recomputes the same fall instead of disagreeing with the first.
import assert from 'assert'
import {readFileSync,readdirSync} from 'fs'
import {prepare,struck,react,DOWN,UP} from '../city/reactions.js'
import {GROUND_ANIMALS} from '../city/happenings.js'

// a stand-in world: a clock, one car, and a figure standing where you put it
function rig(){
 const g={t:0,life:{},cars:[],world:{clear:()=>true},emit(){}}
 const s={focus:{x:0,y:0}}
 return {g,s,
  car(x,y,vx,vy,a=0){g.cars=[{x,y,vx,vy,a,p:{w:2.14,l:4.49},z:0,hp:100}];prepare(s,g,s.focus);return g.cars[0]},
  tick(dt){g.t+=dt;prepare(s,g,s.focus)}}
}
const SPEED=20

// 1. a car that drives through somebody knocks them down, and one that misses does not
{
 const r=rig()
 r.car(0,-4,0,SPEED)                       // coming up the y axis towards a figure at the origin
 assert(!struck(r.s,r.g,0,0,1),'struck before the car has reached them')
 r.car(0,0,0,SPEED)
 const k=struck(r.s,r.g,0,0,1)
 assert(k,'a car driving straight through somebody at '+SPEED+' m/s did not knock them down')
 const miss=rig(); miss.car(0,0,0,SPEED)
 assert(!struck(miss.s,miss.g,9,0,2),'somebody 9 m to the side of the car was knocked down')
 // the car's BOX, not a circle: a long car clips people its centre is nowhere near
 const long=rig(); long.car(0,0,0,SPEED)
 assert(long.car&&struck(long.s,long.g,0,2,3),'somebody under the far end of a 4.5 m car was missed')
}

// 2. they end up FLAT ON THE GROUND, which is the whole of what was asked for. Checked as the pose
//    the renderer will draw - tilt 0 is upright, PI/2 is lying down - because "a record exists" is
//    not the same as "you can see them fall".
{
 const r=rig(); r.car(0,0,0,SPEED)
 const first=struck(r.s,r.g,0,0,1)
 assert(first.tilt<.5,'they are already flat on the frame they are hit, with no fall to watch')
 r.tick(.5)
 const down=struck(r.s,r.g,0,0,1)
 assert(down.tilt>Math.PI*.45,'half a second after being hit they are still at '+down.tilt.toFixed(2)
  +' radians - they never actually go down')
 // and they are thrown the way the car was going, not left standing where they were
 r.tick(.4)
 const slid=struck(r.s,r.g,0,0,1)
 assert(slid.dy>1.4,'they slid '+slid.dy.toFixed(2)+' m along the path of the car - a hit at '+SPEED
  +' m/s should throw somebody, not nudge them')
 assert(Math.abs(slid.dx)<Math.abs(slid.dy),'they were thrown sideways rather than along the car')
}

// 3. it is a HIT, not a scrape: a car creeping past does not flatten the street
{
 const crawl=rig(); crawl.car(0,0,0,3)
 assert(!struck(crawl.s,crawl.g,0,0,1),'a car rolling past at 3 m/s knocked somebody down')
 const slow=rig(); slow.car(0,0,0,6.6)      // a threat to prepare(), but under the knock-down's floor
 assert(!struck(slow.s,slow.g,0,0,1),'a car nudging past at 6.6 m/s flattened somebody; at a crawl a '
  +'car NUDGES people, and a street where everyone falls over looks broken rather than dangerous')
 const fast=rig(); fast.car(0,0,0,SPEED)
 assert(struck(fast.s,fast.g,0,0,1),'a car at '+SPEED+' m/s did not')
 // harder hits throw further
 const hard=rig(); hard.car(0,0,0,30); struck(hard.s,hard.g,0,0,1)
 const soft=rig(); soft.car(0,0,0,9); struck(soft.s,soft.g,0,0,1)
 hard.g.cars=[]; soft.g.cars=[]
 hard.tick(.6); soft.tick(.6)
 const H=struck(hard.s,hard.g,0,0,1), S=struck(soft.s,soft.g,0,0,1)
 assert(H.dy>S.dy*1.6,'a 30 m/s hit throws '+H.dy.toFixed(2)+' m and a 9 m/s one '+S.dy.toFixed(2)
  +' - the speed barely matters')
}

// 4. they get back up, so a street you drove down once is not strewn with bodies for the rest of the
//    run, and the record is released rather than growing without bound
{
 const r=rig(); r.car(0,0,0,SPEED)
 struck(r.s,r.g,0,0,1)
 assert(r.s.struck.size===1,'the knock-down was not recorded')
 r.g.cars=[]
 r.tick(DOWN+UP+.2)
 assert(!struck(r.s,r.g,0,0,1),'still down '+(DOWN+UP).toFixed(1)+'s later')
 assert(r.s.struck.size===0,'the record was kept after the figure got up')
 // and one who is hit and then never drawn again, because you drove on
 const gone=rig(); gone.car(0,0,0,SPEED)
 struck(gone.s,gone.g,0,0,7)
 assert(gone.s.struck.size===1,'the knock-down was not recorded')
 gone.g.cars=[]
 gone.tick(DOWN+UP+.5)                       // prepare() runs; struck() is never called for 7 again
 assert(gone.s.struck.size===0,'a figure knocked down and then left behind is held for the rest of '
  +'the run - every pedestrian you ever hit stays in the map')
}

// 5. somebody who has been hit is no longer dodging. Without this they flinch and fall at once, and
//    the two offsets fight each other.
{
 const r=rig(); r.car(0,-3.2,0,SPEED)
 react(r.s,r.g,0,0,1)
 r.tick(.12); r.car(0,-3.2,0,SPEED)
 const dodging=react(r.s,r.g,0,0,1)
 assert(dodging,'a figure in front of a moving car is not dodging it at all')
 r.car(0,0,0,SPEED)
 assert(struck(r.s,r.g,0,0,1),'and then is not hit by it')
}

// 6. the renderer actually uses it
{
 const src=readFileSync(new URL('../city/streets.js',import.meta.url),'utf8')
 const at=src.indexOf('  person(g,x,y,phase,n')
 assert(at>=0,'person() is not in streets.js under the name this check knows')
 const body=src.slice(at,src.indexOf('\n  }\n',at))
 assert(/\bstruck\(this,g,x,y,n\)/.test(body),'person() never asks reactions.js whether this figure '
  +'has been run over, so nobody will ever be seen to fall however good the state behind it is')
 assert(/hit\.tilt/.test(body),'person() gets the knock-down but never reads its tilt, so the figure '
  +'stays bolt upright while it slides down the road')
 assert(/hit\.dx/.test(body)&&/hit\.dy/.test(body),'person() never applies where the body was thrown')
 const guard=body.slice(body.indexOf('const hit='),body.indexOf('const hit=')+120)
 assert(/struck\(/.test(guard),'the knock-down is assigned from something other than struck(): '+guard.slice(0,70))
}

// 7. wildlife. Same problem as the crowds and the same answer: the animals are drawn from the clock
//    and the chunk index with no entity behind them, so they borrow the crowds' record under a name
//    of their own. What this holds is that the DRAWING asks for it - the painter has to name each
//    animal and pivot its boxes, and the helper has to exist and be general rather than deer-shaped.
//
//    THIS USED TO READ city/happenings.js AND TWO SPECIES. The herds moved out to city/fauna-herds.js
//    and twenty more animals arrived in ten more city/fauna-*.js files, and this check went on
//    reading the file they had left - so it failed with "deer are never named to knocked()" while
//    the deer were perfectly fine, and would have gone on passing if they had NOT been fine as long
//    as the string stayed in the old file. A check pinned to a filename is a check with a shelf life.
//
//    So it reads the whole family now, and it asks the question of EVERY animal file rather than of
//    two species: if a file draws animals, something in it must go through knocked(). That is the
//    actual request - "you should be able to run over npcs and wildlife and SEE THEM FALL OVER" -
//    and it covers twenty-eight animals instead of two.
{
 const src=readFileSync(new URL('../city/happenings.js',import.meta.url),'utf8')
 assert(/export function knocked\(s,g,key,x,y,ground\)/.test(src),'happenings.js has no general '
  +'knocked() helper, so any animal that topples is doing it with geometry of its own')
 const helper=src.slice(src.indexOf('export function knocked'),src.indexOf('\n}',src.indexOf('export function knocked')))
 assert(/struck\(s,g,x,y,key\)/.test(helper),'knocked() never asks reactions.js whether this animal was hit')
 assert(!/deer|sheep|ewe|cattle/i.test(helper),'knocked() names a species, so it is a rule for one '
  +'animal rather than for wildlife')

 const dir=new URL('../city/',import.meta.url)
 const files=readdirSync(dir).filter(f=>/^fauna-.*\.js$/.test(f))
 assert(files.length>=1,'no city/fauna-*.js files found, so this check is looking at nothing')
 const all=files.map(f=>[f,readFileSync(new URL(f,dir),'utf8')])

 // the two the original named, wherever they now live
 for(const [what,key] of [['deer',"'/deer'"],['sheep',"'/ewe'"]]){
  const where=all.find(([,t])=>t.includes(key))||(src.includes(key)?['happenings.js',src]:null)
  assert(where,what+' are never named to knocked() in happenings.js or any city/fauna-*.js, so they '
   +'cannot be run over')
 }
 // and the boxes really go through it, rather than the helper being called and ignored
 const [,deerSrc]=all.find(([,t])=>t.includes("'/deer'"))||['',src]
 const deerAt=deerSrc.indexOf("'/deer'")
 assert(/put\(a,v,h\+\.83/.test(deerSrc.slice(deerAt,deerAt+700)),'a deer is still drawn straight to '
  +'s.box, so it stays upright however hard it was hit')

 // EVERY animal file, not two species. A file may opt out in words - a bat eight metres up and a
 // vulture circling cannot be hit by a car - but it has to SAY so, where the next person will read it.
 const notHittable=[]
 for(const [f,t] of all){
  if(/knocked\(/.test(t))continue
  assert(/cannot be hit|not be hit|never hit|out of reach|too high|no knocked/i.test(t),
   f+' draws animals and never calls knocked(), and says nothing about why. Either put it through '
   +'knocked() so a car can knock it over, or write down in the file why this one cannot be hit.')
  notHittable.push(f)
 }
 console.log('  wildlife: '+files.length+' animal file(s), '+(files.length-notHittable.length)
  +' of them knock over'+(notHittable.length?' ('+notHittable.join(', ')+' say why they do not)':''))
}

// 8. the motorcycle rider. "CRASHING INTO SOMEBODY ON A MOTORCYLE SHOULD CAUSE THEM TO GET EJECTED OFF
//    THE HIKE AND RAG DOLL". The rider is three boxes drawn WITH the bike (models.js moto), so there
//    is no body to throw - what is recorded is that the rider has left, and the model draws them
//    leaving. Comes off well before the bike is wrecked: you part company long before it does.
{
 const game=readFileSync(new URL('../city/game.js',import.meta.url),'utf8')
 const m=game.match(/a\.p\.cls==='bike'&&a\.who==='traffic'&&!a\.ejected&&\(v>(\d+)\|\|!a\.hp\)/)
 assert(m,'nothing in game.js ever ejects a motorcycle rider')
 const bar=+m[1]
 assert(bar>7&&bar<16,'a rider comes off at '+bar+' m/s, which is either every bump or never')
 const models=readFileSync(new URL('../city/models.js',import.meta.url),'utf8')
 // FIND THE FILE THAT CLAIMS THE BIKE, rather than assuming it is models.js.
 //
 // This used to slice models.js between ' moto(a,t,detail){' and '\n jetski(' - and when the vehicle
 // models were split into city/models-v-*.js both of those went missing, indexOf returned -1 twice,
 // and slice handed back an EMPTY STRING. All four assertions below then ran against nothing.
 //
 // The failure mode is worth more than the fix. It went RED here, loudly, which is lucky: it had
 // already been silently measuring an empty string from the moment `jetski(` moved out, one agent
 // earlier, and if the bike had moved in the same pass this check would have gone green while
 // testing nothing at all. A locator that assumes which file holds the code is a check with a
 // silent off switch in it.
 //
 // So: ask every model file which one claims the bike. Two claimants means one of them silently
 // never draws, which is the very fault tools/typenames.mjs exists for - fail. No claimant means
 // nobody draws a bike - fail. Either way it fails loudly instead of passing at nothing.
 const mdir=new URL('../city/',import.meta.url)
 const claims=readdirSync(mdir).filter(n=>/^models.*\.js$/.test(n))
  .map(n=>[n,readFileSync(new URL(n,mdir),'utf8')])
  // `cls==='bike'` or `cls!=='bike'` - a bang and TWO equals, not three, which the first version of
  // this pattern got wrong and so found no claimant at all
  .filter(([,src])=>/cls\s*[!=]==\s*['"]bike['"]/.test(src))
 assert(claims.length,'no file in city/ claims the bike at all, so nothing draws one - and this '
  +'check would have measured an empty string and passed')
 assert(claims.length===1,'the bike is claimed by '+claims.map(c=>c[0]).join(' and ')+'. The model '
  +'chain asks each in turn and the first to say yes wins, so one of them silently never draws')
 const moto=claims[0][1]
 assert(/a\.ejected/.test(moto),'the bike still draws its rider seated whatever has happened to them')
 assert(/const age=Math.max\(0,t-e\.at\)/.test(moto),'the ejection is not played out over time, so '
  +'the rider teleports instead of being thrown')
 // they must leave the bike and come down, not just blink out
 assert(/ahead=/.test(moto)&&/up=/.test(moto)&&/down=/.test(moto),'the thrown rider has no arc: they '
  +'need to go over the bars, up, and then down onto the road')
}

const r=rig(); r.car(0,0,0,SPEED); struck(r.s,r.g,0,0,1); r.tick(.5)
const k=struck(r.s,r.g,0,0,1)
console.log('knockdown: hit at '+SPEED+' m/s, half a second later they are '+(k.tilt/Math.PI*180).toFixed(0)
 +' degrees over and '+Math.hypot(k.dx,k.dy).toFixed(2)+' m down the road; up again after '
 +(DOWN+UP).toFixed(1)+'s')

// EVERY ANIMAL THAT STANDS ON THE GROUND, not just the two that happened to get it first.
//
// Sheep and deer toppled for a while; the camels, the reindeer and the cattle did not, because the
// knock-down was wired animal by animal and nobody went back to the rest. You could drive a truck
// through a herd of Friesians and they would not move. So the rule is now written down - the list of
// ground animals lives in happenings.js - and this reads the source and insists every one of them is
// actually wired to it. Add a species to the world, add it to the list, and this fails until it falls
// over like the others.
{
 // The whole family, not one file: the herds moved to city/fauna-herds.js and the rest of the
 // animals to ten more city/fauna-*.js, so reading happenings.js alone reported every one of them
 // as un-knockable while they were all perfectly fine.
 const fdir=new URL('../city/',import.meta.url)
 const src=[readFileSync(new URL('happenings.js',fdir),'utf8')]
  .concat(readdirSync(fdir).filter(f=>/^fauna-.*\.js$/.test(f)).map(f=>readFileSync(new URL(f,fdir),'utf8')))
  .join('\n')
 assert(GROUND_ANIMALS.length>=5,'only '+GROUND_ANIMALS.length+' ground animals listed')
 const missing=GROUND_ANIMALS.filter(k=>!src.includes("knocked(s,g,b.id+'/"+k))
 assert(!missing.length,missing.join(', ')+' can be driven through without falling over: '
  +(missing.length===1?'it is':'they are')+' listed as a ground animal but never passed to knocked()')
 // and each one must actually DRAW through the returned function, or the call is decoration
 for(const k of GROUND_ANIMALS){
  const at=src.indexOf("knocked(s,g,b.id+'/"+k)
  const body=src.slice(at,at+1400)
  const end=body.indexOf("\n  }")
  assert(/\bput\(/.test(end>0?body.slice(0,end):body),
   k+" calls knocked() but still draws itself with s.box, so it is hit and never moves")
 }
 console.log('       every ground animal falls over: '+GROUND_ANIMALS.join(', '))
}
