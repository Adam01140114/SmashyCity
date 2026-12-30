// The sweep below was widened when the world became city-first: the same window now holds more
// city and fewer of the places these checks are about, so it finds fewer samples. The world's
// make-up INSIDE those biomes did not change - snow regions are still 4.3% of the world and 80%
// of their chunks are snow country - so this is a wider instrument, not a lowered bar. Every
// threshold below is exactly what it was.
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {calls,living,awake,carry,wild,hash,flying,KINDS} from '../city/wildlife.js'
// A BUDGET OF ITS OWN (tools/deadline.mjs). 637.4 s measured on 2026-12-25 at load 5-6 - the slowest
// check in this repo, and HONESTLY slow: sampled through node's own inspector it was progressing the
// whole way, never pinned on one spot. Below are three sweeps of 54,510 chunks (2 seeds x 69
// columns x 395 rows) and three of 19,521 (3 x 27 x 241) - about 222,000 chunks in all. A setTimeout
// cannot stop any of them (the event loop never turns inside a synchronous sweep), so budget() runs
// this check on a worker thread and keeps the clock on the empty main thread. The clock.at() call
// appended to each innermost loop is not the guard - it is how the worker tells that thread where it
// is, through shared memory, so a budget that fires names the exact chunk.
// 2400 s is about four times the honest runtime; inside the suite SUITE_LIMIT (1200 s) still bites
// first, which is unchanged behaviour and is reported as TIMED OUT either way.
import {budget} from './deadline.mjs'
const clock=await budget('wildlife',2400,'six sweeps of herds, flocks and caravans, ~222,000 chunks')

// THE REAL GROUND AND THE REAL WORLD, NOT A FLAT PLANE AND A STUB THAT ANSWERS ONE QUESTION.
//
// The five drawing rigs below called eventArt directly and handed it `()=>0` as its fifth argument -
// a world where the ground is everywhere at zero - together with a `world` of `{surface:()=>'sand'}`,
// a stub whose only answer is the one the rig wanted to hear. Because the ground went in
// POSITIONALLY, the sweep that found `G:()=>0` in six other checks never found these.
//
// city/streets.js paints with ground() from city/terrain.js and with the real World, so these do too.
// The World is built once a seed and streamed only at the chunks that are actually drawn - the sweeps
// themselves stay on generate(), which is what keeps 222,000 chunks affordable.
// See AUDIT.md, "Every fauna check has been measuring a world that does not exist".
import {TERRAIN,ground} from '../city/terrain.js'
const {World:RealWorld,B:CHUNK}=await import('../city/world.js')
const worlds=new Map()
const real=(sd,i,j)=>{
 let w=worlds.get(sd)
 if(!w){w=new RealWorld(sd);worlds.set(sd,w)}
 w.stream(i*CHUNK,j*CHUNK,0)
 return {world:w,b:w.at(i*CHUNK,j*CHUNK)}
}
// WHICH ANIMAL A BOX BELONGS TO. Every painter in city/fauna-herds.js samples the ground once an
// animal, at that animal's own (a,v), and draws every one of its boxes at an offset from it - so the
// only reading of a height that survives real terrain is one taken against ANOTHER BOX OF THE SAME
// ANIMAL. That is the lesson tools/patrol.mjs paid for: an absolute z in a fauna check is a bug
// whatever ground it is driven with. Boxes are assigned to the nearest body box on the ground plane;
// in every herd here the animals stand further apart than any one of them is long.
const mine=(boxes,bodies,bd)=>boxes.filter(k=>
 bodies.reduce((best,o)=>Math.hypot(k.x-o.x,k.y-o.y)<Math.hypot(k.x-best.x,k.y-best.y)?o:best,bodies[0])===bd)

const HOURS=[0,3,5,6,8,11,14,17,19,21,23]
const WOODS='Pine forest', COAST='Bluewater Bay', DESERT='Dune sea', CITY='Downtown'

// Every voice is a complete entry and every home names voices that exist.
for(const k of KINDS)assert(typeof awake(k,12)==='number','no waking hours for '+k)
{
 const src=await readFile(new URL('../city/wildlife.js',import.meta.url),'utf8')
 const homes=[...src.matchAll(/'([A-Za-z ]+)':\[([^\]]*)\]/g)]
 assert(homes.length>12,'only '+homes.length+' places have anything living in them')
 for(const [,place,list] of homes)
  for(const k of list.split(',').map(s=>s.trim().replace(/'/g,'')).filter(Boolean))
   assert(KINDS.includes(k),place+' is home to "'+k+'", which is not a voice')
}
// The roll that decides whether a scheduled call is actually made has to be spread over the whole of
// 0 to 1. It was not: written with plain * instead of Math.imul the multiplies ran past 2^53, dropped
// their low bits, and the result never came out above .62 - so the "stay quiet this time" gate below
// it never fired once and every scheduled call was made. Nothing in the sound of it gave that away;
// the mutation test did, by turning the gate off and changing nothing.
{
 const bins=new Array(10).fill(0)
 let n=0
 for(let a=0;a<400;a++)for(let b=0;b<7;b++)for(const c of [0,1,97,65535,2109170]){
  const r=hash(a,b,c)
  assert(r>=0&&r<1,'the roll came out at '+r)
  bins[Math.min(9,Math.floor(r*10))]++;n++
 }
 for(let k=0;k<10;k++)assert(bins[k]>n/10*.75&&bins[k]<n/10*1.25,
  'the roll is lumpy: '+(bins[k]/n*100).toFixed(1)+'% of it lands in '+(k/10).toFixed(1)+'-'+((k+1)/10).toFixed(1))
}
// The open-country fallback is right for a village and a field and wrong everywhere else, so what it
// covers has to stay a minority - and the places it was plainly wrong about are named here. The sea was
// 477 chunks of this world with a dawn chorus over it.
{
 const {World,B}=await import('../city/world.js')
 const seen=new Map()
 for(const seed of [1,413,9001]){
  const w=new World(seed)
  for(let i=-10;i<=10;i++)for(let j=-6;j<=40;j++){
   w.stream(i*B,j*B,0);const b=w.at(i*B,j*B);if(!b)continue
   seen.set(b.zone,(seen.get(b.zone)||0)+1)
  }
 }
 const open=JSON.stringify(living('zzz an unnamed place'))
 const back=[...seen].filter(([z])=>JSON.stringify(living(z))===open)
 assert(back.length<seen.size*.45,
  back.length+' of '+seen.size+' regions fall back on open country - name the ones it is wrong for')
 // water is gulls and frogs, never a cricket or a dawn chorus
 for(const z of ['Open ocean','Lake','Alder Lake','Bluewater Bay','Port Luma','Pelican Bluffs']){
  const home=living(z)
  assert(home.length,z+' has nothing living on it')
  assert(!home.includes('cricket'),'crickets over the water at '+z)
  assert(home.includes('gull')||home.includes('frog'),z+' is water and has neither gulls nor frogs')
 }
 // the city's own blocks, west district included, are silent
 for(const z of ['Downtown','Old town','Freight yards','Foundry Row','Civic Square','Ironworks','Airport'])
  assert.equal(living(z).length,0,'something is living in '+z)
 // dry country gets cicadas rather than a dawn chorus
 for(const z of ['Dune sea','Dry wash','Pyramids','Dry lake'])
  assert(living(z).includes('cicada')&&!living(z).includes('bird'),z+' has a dawn chorus in it')
 // and the badlands have nothing at all
 for(const z of ['Volcano','Lava fields','Ash plains'])
  assert.equal(living(z).length,0,'something is living on '+z)
}
// The country is never silent and the city never chirps.
{
 const over=(zone,hour)=>{let n=0;for(let b=0;b<600;b++)n+=calls(zone,hour,b).length;return n}
 for(const z of [WOODS,COAST,DESERT])
  assert(HOURS.some(h=>over(z,h)>20),z+' is silent at every hour of the day')
 for(let h=0;h<24;h++)assert.equal(over(CITY,h),0,'something was chirping in Downtown at '+h+'h')
 // and a place nobody listed still gets open country rather than nothing
 assert.deepEqual(living('Somewhere Nobody Named'),living('a different unnamed place'))
 assert(HOURS.some(h=>over('Somewhere Nobody Named',h)>20),'unnamed country came out silent')
}
// Dawn is the loud hour, the middle of the night is the quiet one, and they are not the same sound.
{
 const at=h=>{let n=0;for(let b=0;b<600;b++)n+=calls(WOODS,h,b).length;return n}
 assert(at(6)>at(13),'the dawn chorus is quieter than the afternoon')
 assert(at(13)>at(2),'the middle of the afternoon is quieter than two in the morning')
 assert(at(2)>0,'nothing at all is awake in the woods at night')
 // The gaps are the point. A wood where something calls on every beat is an aviary, not a wood, so
 // even at the loudest hour most quarter-seconds have nothing in them at all.
 for(const [z,h] of [[WOODS,6],[WOODS,13],[COAST,9],[DESERT,14],['The Heights',21]]){
  let quiet=0
  for(let b=0;b<1200;b++)if(!calls(z,h,b).length)quiet++
  assert(quiet/1200>.35,z+' at '+h+'h has something calling in '+(100-quiet/12).toFixed(0)+'% of its quarter-seconds')
 }
 assert(at(6)<1200,'the dawn chorus is '+at(6)+' notes in 150 s - that is a continuous tone')
 // what calls at night is not what calls at dawn
 const kinds=h=>new Set([].concat(...Array.from({length:600},(_,b)=>calls(WOODS,h,b)).flat().map(n=>Math.round(n.hz/100))))
 const dawn=kinds(6),night=kinds(2)
 assert([...night].every(k=>k<9),'something high-pitched is calling at 2am - that is a bird, and birds are asleep')
 assert([...dawn].some(k=>k>18),'nothing high-pitched at dawn - where are the birds')
}
// A call is a call, not a tone: every one is audible, short, quiet, and the pitch moves between them.
{
 const seen=new Set(),gains=[],lens=[]
 for(const z of [WOODS,COAST,DESERT,'The Heights','Glasswater Falls'])for(const h of HOURS)
  for(let b=0;b<400;b++)for(const n of calls(z,h,b)){
   assert(n.hz>80&&n.hz<12000,'a call at '+n.hz.toFixed(0)+' Hz is not a sound an animal makes')
   assert(n.end>80&&n.end<12000,'a call slides to '+n.end.toFixed(0)+' Hz')
   assert(n.len>.02&&n.len<.9,'a call lasting '+n.len+' s')
   assert(n.gain>0&&n.gain<=.04,'a call at gain '+n.gain+' - this is the background, not the radio')
   assert(['sine','square','sawtooth','triangle'].includes(n.type),'odd oscillator '+n.type)
   assert(n.delay>=0&&n.delay<1,'a chirp delayed '+n.delay+' s')
   seen.add(n.hz.toFixed(1));gains.push(n.gain);lens.push(n.len)
  }
 assert(seen.size>200,'only '+seen.size+' different pitches in the whole world - that is an instrument')
 assert(Math.max(...gains)<=.04&&Math.max(...lens)<.9)
}
// Deterministic: the same beat gives the same calls, or the world would seethe as you sat still.
for(const z of [WOODS,COAST,DESERT])for(const h of [6,14,22])for(const b of [0,37,491])
 assert.deepEqual(calls(z,h,b,7),calls(z,h,b,7),z+' is not the same twice at beat '+b)
// and different worlds are not identical
{
 let differs=0
 for(let b=0;b<900;b++)if(JSON.stringify(calls(WOODS,6,b,1))!==JSON.stringify(calls(WOODS,6,b,9)))differs++
 assert(differs>50,'two different worlds sound exactly the same: '+differs+' beats differ')
}
// Nothing calls through a tunnel, and the country goes quiet behind you as you speed up.
{
 assert.equal(carry(0,'Tunnel'),0);assert.equal(carry(40,null),0)
 assert.equal(carry(0,null),1)
 let last=2
 for(let v=0;v<=30;v+=1){const k=carry(v,null);assert(k<=last+1e-9,'the voices got louder as you sped up');last=k}
 let played=0
 const note=()=>played++
 assert.equal(wild(WOODS,6,0,note,0,'Tunnel'),0)
 assert.equal(played,0,'something called inside a tunnel')
 let heard=0
 for(let b=0;b<600;b++)heard+=wild(WOODS,6,b,note,0,null)
 assert(heard>20&&played===heard,'wild() did not play what calls() said: '+played+' of '+heard)
}
// The flocks you can see are the birds you can hear: same regions, same waking hours, and only the two
// that fly in flocks - a cricket is not a thing you watch wheeling over a wood.
{
 assert.deepEqual(flying(WOODS,8),['bird'],'no birds over a wood in the morning')
 assert.deepEqual(flying(COAST,10),['gull'],'no gulls over the bay at ten')
 for(let h=0;h<24;h++)assert.equal(flying(CITY,h).length,0,'something was wheeling over Downtown at '+h+'h')
 for(const h of [0,1,2,3,23])for(const z of [WOODS,COAST,DESERT])
  assert.equal(flying(z,h).length,0,z+' has birds in the air at '+h+'h')
 // nothing that does not fly in flocks ever shows up
 for(const z of [WOODS,COAST,DESERT,'The Heights','Glasswater Falls','Vermilion Narrows'])for(let h=0;h<24;h++)
  for(const k of flying(z,h)){
   assert(['bird','gull'].includes(k),'a '+k+' is being drawn wheeling over '+z)
   assert(awake(k,h)>.3,'a '+k+' is in the air over '+z+' at '+h+'h while its own sound says it is asleep')
   assert(living(z).includes(k),'a '+k+' is in the air over '+z+', which is not its home')
  }
 // an unnamed place gets open country in the air as well as in the ear
 assert.deepEqual(flying('Somewhere Nobody Named',9),flying('a different unnamed place',9))
 assert(flying('Somewhere Nobody Named',9).length>0,'unnamed country has an empty sky')
}
// horizon.js shows them from that, rather than three shapes that follow you everywhere.
{
 const h=await readFile(new URL('../city/horizon.js',import.meta.url),'utf8')
 assert(/import \{flying\}/.test(h),'horizon.js no longer asks what is in the air here')
 assert(/this\.aloft=flying\(/.test(h),'the flocks are not being told where they are')
 assert(/f\.visible=[^\n]*kind/.test(h),'a flock is shown without checking anything is up there')
}
// main.js plays them from the beat loop, whatever the radio is doing.
{
 const main=await readFile(new URL('../city/main.js',import.meta.url),'utf8')
 const beat=main.slice(main.indexOf('if(beat!==Math.floor(t*4)){'),main.indexOf('const on=playing'))
 assert(/wild\(/.test(beat),'the voices are no longer played from the beat loop, or play only with the radio off')
}
console.log('wildlife: '+KINDS.length+' voices over a whole day, flocks that match them, quiet in tunnels - ok')

// Deer, which are drawn by happenings.js rather than sounded by this module, and had the same fault the
// dawn chorus had. `rural` means "not city", not "a deer could live here", and it is true of the lava
// fields, the Dune sea and the Lollipop forest alike: **964 of the world's 2,183 herd chunks - 44% of
// every deer in it - were grazing on cooled lava, on a dune or between the gumdrops.**
{
 const {generate,VOLCS,DESERTS,CANDIES,SNOWS}=await import('../city/world.js')
 const {mix}=await import('../city/region.js')
 // THE HERDS LEFT happenings.js FOR city/fauna-herds.js, and the rest of the animals for ten more
 // city/fauna-*.js. Reading one filename reported the camels as never drawn while they were drawn
 // perfectly well. Read the family, so this keeps working the next time an animal moves house.
 const fdir=new URL('../city/',import.meta.url)
 const hap=[await readFile(new URL('happenings.js',fdir),'utf8')]
  .concat(await Promise.all((await readdir(fdir)).filter(f=>/^fauna.*\.js$/.test(f))
   .map(f=>readFile(new URL(f,fdir),'utf8')))).join('\n')
 const live=hap.split('\n').filter(l=>!l.trim().startsWith('//')).join('\n')
 assert(/const barren=z=>VOLCS\.includes\(z\)\|\|DESERTS\.includes\(z\)\|\|CANDIES\.includes\(z\)/.test(live),
  'happenings.js no longer knows which country is barren')
 assert(/const herd=\(b,n\)=>b\.rural&&!barren\(b\.zone\)/.test(live),'the herds no longer check whether a deer could live there')
 // And measured, not just read: the predicate repeated here against the real world.
 const barren=z=>VOLCS.includes(z)||DESERTS.includes(z)||CANDIES.includes(z)
 const herd=(b,n)=>b.rural&&!barren(b.zone)&&!b.valley&&!b.mil&&!b.hw&&!b.hw2&&!b.bw&&!b.over&&!b.lake&&!b.trail&&n%4===1
 let total=0,wrong=0,snow=0,sawBarren=0
 for(const sd of [7,2])for(let i=-34;i<=34;i++)for(let j=-34;j<=360;j++){clock.at('the barren-country sweep: seed '+sd+', column '+i+', row '+j)
  const b=generate(sd,i,j)
  if(barren(b.zone))sawBarren++
  if(!herd(b,mix(sd,i,j)))continue
  total++
  if(barren(b.zone))wrong++
  if(SNOWS.includes(b.zone))snow++
 }
 assert(sawBarren>400,'the scan saw only '+sawBarren+' barren chunks, so the rule is untested')
 assert.equal(wrong,0,wrong+' deer herds are still grazing on lava, sand or sweets')
 assert(total>600,'only '+total+' herd chunks left, so the deer have been removed from the world')
 // Deer in the snow are right, and were never the problem - the rule must not take those too.
 assert(snow>200,'snow country kept only '+snow+' herds, so the fix was over-applied')
 console.log('deer: '+total+' herd chunks, none on lava, sand or sweets, '+snow+' still in snow country - ok')

 // And what crosses the sand instead. Taking the deer out left 340 chunks of desert with nothing alive
 // on them; a camel is what is actually out there, and it walks in a line. Not in the Western town,
 // which is a desert region with a main street in it.
 assert(/const SANDY=z=>DESERTS\.includes\(z\)&&z!=='Western town'/.test(live),'the camels no longer know which desert is sand')
 assert(/const caravan=\(b,n\)=>SANDY\(b\.zone\)/.test(live),'the caravans no longer check the country')
 // EITHER FORM OF THE BRANCH. The herds were cut out of happenings.js into city/fauna-herds.js and
 // the caravan became the FIRST branch of that file's ladder, so it reads `if(caravan(b,n)){` with
 // no `}else` in front of it - and this assertion, which was pinned to the exact old text, reported
 // 'the caravans are never drawn' while they were being drawn perfectly well. Same shelf-life
 // problem tools/knockdown.mjs had, and the same answer: match the branch, not the whitespace.
 assert(/(\}else )?if\(caravan\(b,n\)\)\{/.test(live),'the caravans are never drawn')
 const SANDY=z=>DESERTS.includes(z)&&z!=='Western town'
 const caravan=(b,n)=>SANDY(b.zone)&&!b.mil&&!b.hw&&!b.hw2&&!b.over&&!b.lake&&!b.trail&&n%5===2
 let camels=0,inTown=0,sawSand=0,zones=new Set()
 for(const sd of [7,2])for(let i=-34;i<=34;i++)for(let j=-34;j<=360;j++){clock.at('the caravan sweep: seed '+sd+', column '+i+', row '+j)
  const b=generate(sd,i,j)
  if(SANDY(b.zone))sawSand++
  if(!caravan(b,mix(sd,i,j)))continue
  camels++;zones.add(b.zone)
  if(b.zone==='Western town')inTown++
  assert(!VOLCS.includes(b.zone)&&!CANDIES.includes(b.zone),'a camel in '+b.zone)
 }
 assert(sawSand>300,'the scan saw only '+sawSand+' sandy chunks')
 assert(camels>120,'only '+camels+' caravans on all that sand')
 assert.equal(inTown,0,inTown+' camels plodding down the Western town main street')
 assert(zones.size>=4,'caravans only reach '+zones.size+' of the sandy regions')
 // The deserts must not have ended up busier than the green country they were emptied in favour of.
 assert(camels<total*.5,camels+' caravans against '+total+' herds - the sand is busier than the fields')
 // What a camel is actually built out of. eventArt draws straight into the scene with s.box(), so a stub
 // that records the calls measures the animal without a camera - and unlike a screenshot it cannot be
 // fooled by distance, light or the thing having already walked out of frame while I drove over to it.
 {
  const {eventArt}=await import('../city/happenings.js')
  let sand=null
  for(const sd of [7,2]){for(let i=-34;i<=34&&!sand;i++)for(let j=-34;j<=360;j++){
   const b=generate(sd,i,j); if(caravan(b,mix(sd,i,j))){sand=[sd,i,j,mix(sd,i,j)];break}} if(sand)break}
  assert(sand,'no caravan chunk to draw')
  const [sd,ci,cj,n]=sand
  const {world,b}=real(sd,ci,cj)
  const drawn=[]
  const s={box:(x,y,z,w,l,h,c)=>drawn.push({x,y,z,w,l,h,c}),person:()=>{},sky:{reduce:false,graphics:'high'}}
  // t chosen so the caravan is mid-crossing: walk(g,n)=mod(t*.62+n%41,41) wants to land around 4
  const t=(4-(n%41)+41*3)/.62
  eventArt(s,{t,seed:sd,cards:new Set(),players:[{}],world},b,n,ground)
  assert(drawn.length>=20,'only '+drawn.length+' boxes drawn for a caravan of four')
  const body=drawn.filter(k=>Math.abs(k.w-.62)<.01&&Math.abs(k.l-1.68)<.01)
  assert(body.length>=3,'only '+body.length+' camel bodies drawn')
  for(const bd of body){
   const hump=drawn.find(k=>Math.abs(k.x-bd.x)<.01&&k.z>bd.z&&Math.abs(k.w-.5)<.01)
   assert(hump,'a camel with no hump, which is a horse')
   const legs=drawn.filter(k=>Math.abs(k.x-bd.x)<.5&&Math.abs(k.h-1.32)<.01)
   assert(legs.length>=4,'a camel standing on '+legs.length+' legs')
   assert(legs[0].z<bd.z,'the legs are above the body')
  }
  // AND IT MUST BE TALLER THAN A DEER, which is the whole reason it reads as a camel at distance -
  // measured from the camel's own lowest box to its own highest, not from zero. This was
  // `Math.max(drawn.map(k=>k.z+k.h/2))>2.3`, an absolute height, which is a statement about the
  // animal only while the sand is at sea level: driven with the real ground the dune this caravan
  // crosses stands metres up and the test is then satisfied by the DUNE - a camel with no legs, or no
  // hump, or drawn flat on the ground, sails through it. The same fault tools/patrol.mjs had in its
  // ear test. Measured against itself a camel is the same height on the plane and on the sand.
  //
  // BY THE CAMEL'S OWN COLOURS, and that is not fussiness. eventArt paints the whole chunk - 41 boxes
  // on this one, of which 8 are camel - and grouping over all of them attached three boxes of a dune
  // feature 25 m away to the nearest camel. On the flat plane that was invisible, because everything
  // in the chunk stood at zero; on the real ground that feature is drawn at 12.01 m and camel 0 then
  // measured 3.78 m tall. It still PASSED - and a camel with no legs would have passed with it.
  const HIDE=new Set([0xd9b27a,0xc89f68,0xe3c088,0xbf9a63])
  const camel=drawn.filter(k=>HIDE.has(k.c))
  for(const bd of body){
   const own=mine(camel,body,bd)
   const tall=Math.max(...own.map(k=>k.z+k.h/2))-Math.min(...own.map(k=>k.z-k.h/2))
   assert(tall>2.3,'a camel stands '+tall.toFixed(2)+' m from its own feet to its own head, which is '
    +'deer height')
  }
 }
 console.log('camels: '+camels+' caravans over '+zones.size+' sandy regions, none in the Western town - ok')

 // And candy country, which lost 209 chunks of deer with the rest. Nothing in a land made of sweets
 // should be a deer; what lives there is a gummy bear, and it hops.
 assert(/const SWEET=z=>CANDIES\.includes\(z\)&&z!=='Chocolate river'/.test(live),'the gummies no longer know which country is sweet')
 // Either form of the branch - sweets is now the FIRST branch of city/fauna-herds.js's ladder, so
 // it reads if(sweets(b,n)){ with no }else in front of it. Same shelf-life fault the caravan
 // assertion three lines up had: a check pinned to whitespace reports a healthy feature as missing.
 assert(/(\}else )?if\(sweets\(b,n\)\)\{/.test(live),'the gummies are never drawn')
 const SWEET=z=>CANDIES.includes(z)&&z!=='Chocolate river'
 const sweets=(b,n)=>SWEET(b.zone)&&!b.mil&&!b.hw&&!b.hw2&&!b.over&&!b.lake&&!b.trail&&n%4===2
 let gum=0,sawSweet=0,gz=new Set()
 for(const sd of [7,2])for(let i=-34;i<=34;i++)for(let j=-34;j<=360;j++){clock.at('the gummy-herd sweep: seed '+sd+', column '+i+', row '+j)
  const b=generate(sd,i,j)
  if(SWEET(b.zone))sawSweet++
  if(!sweets(b,mix(sd,i,j)))continue
  gum++;gz.add(b.zone)
  assert(!VOLCS.includes(b.zone)&&!DESERTS.includes(b.zone),'a gummy bear in '+b.zone)
 }
 assert(sawSweet>300,'the scan saw only '+sawSweet+' sweet chunks')
 assert(gum>80&&gum<total,'gummy chunks '+gum+' against '+total+' herds')
 assert(gz.size>=4,'gummies only reach '+gz.size+' of the sweet regions')

 // What a gummy bear is built out of, off the box() calls, same as the camels.
 {
  const {eventArt}=await import('../city/happenings.js')
  let site=null
  for(const sd of [7,2]){for(let i=-34;i<=34&&!site;i++)for(let j=-34;j<=360;j++){
   const b=generate(sd,i,j); if(sweets(b,mix(sd,i,j))){site=[sd,i,j,mix(sd,i,j)];break}} if(site)break}
  assert(site,'no gummy chunk to draw')
  const [sd,ci,cj,n]=site
  const {world,b}=real(sd,ci,cj)
  const drawn=[]
  const s={box:(x,y,z,w,l,h,c)=>drawn.push({x,y,z,w,l,h,c}),person:()=>{},sky:{reduce:false,graphics:'high'}}
  const t=(3.5-(n%29)+29*3)/.9
  eventArt(s,{t,seed:sd,cards:new Set(),players:[{}],world},b,n,ground)
  const bodies=drawn.filter(k=>Math.abs(k.w-.52)<.01&&Math.abs(k.h-.62)<.01)
  assert(bodies.length>=3,'only '+bodies.length+' gummy bodies drawn')
  for(const bd of bodies){
   const head=drawn.find(k=>Math.abs(k.x-bd.x)<.01&&k.z>bd.z&&Math.abs(k.w-.4)<.01)
   assert(head,'a gummy bear with no head')
   const ears=drawn.filter(k=>Math.abs(k.x-bd.x)<.2&&Math.abs(k.w-.15)<.01)
   assert(ears.length>=2,'a gummy bear with '+ears.length+' ears')
   assert(head.c===bd.c,'the head is a different colour from the body, which a moulded sweet is not')
   const ch=[(bd.c>>16)&255,(bd.c>>8)&255,bd.c&255]
   assert(Math.max(...ch)>150,'a gummy bear coloured #'+bd.c.toString(16).padStart(6,'0')+', which is not a sweet')
   assert(Math.max(...ch)-Math.min(...ch)>40,'a grey gummy bear, which is not a sweet either')
  }
  // They must be small - a bear the size of a deer is a monster, not a sweet.
  const tall=Math.max(...bodies.map(k=>k.h))
  assert(tall<.9,'the gummy bodies are '+tall+' m tall, which is not a sweet')
  // AND THEY MUST BE OFF THE GROUND AT SOME POINT, or they are not hopping. Each bear's lift above
  // the ground UNDER IT: this was the spread of the raw z over the five bodies, which on the real
  // terrain is the spread of the HILLSIDE they are bouncing down plus the hop, and a line of bears
  // frozen solid on a 20 cm slope satisfies a 20 cm bar. fauna-herds.js draws the body at exactly the
  // point it sampled the ground at, so this is the hop and nothing else.
  const zs=bodies.map(k=>k.z-ground(sd,k.x,k.y))
  assert(Math.max(...zs)-Math.min(...zs)>.2,'every gummy bear is the same height off the ground ('
   +Math.max(...zs).toFixed(2)+' m to '+Math.min(...zs).toFixed(2)+'), so none of them is hopping')
 }
 console.log('gummies: '+gum+' chunks over '+gz.size+' sweet regions, built as sweets and hopping - ok')
}

// ---------------------------------------------------------------------------------------------------
// The polder is dairy country and was getting the same deer as everywhere else, because `rural` means
// `not city` and nothing asked what sort of rural. Drawn with the same recording stub as the camels and
// the gummy bears: it measures the animal without a camera, and unlike a screenshot it cannot be fooled
// by distance, light, or the thing having walked out of frame while I drove over to look at it.
{
 const {generate,WINDS}=await import('../city/world.js')
 const {mix}=await import('../city/region.js')
 const {eventArt}=await import('../city/happenings.js')
 const live=await readFile(new URL('../city/happenings.js',import.meta.url),'utf8')
 // Matched against a live line, not a commented-out one: a check that passes on a comment proves nothing.
 assert(/\n *const cattle=\(b,n\)=>b\.rural&&PASTURE\(b\.zone\)/.test(live),'the polder no longer has its own herd, or no longer asks whether the chunk is rural')
 assert(/const PASTURE=z=>z==='Polder farm'\|\|z==='Windmills'\n/.test(live),'the pasture is no longer exactly the two grazing zones')
 assert(/const herd=\(b,n\)=>[^\n]*!PASTURE\(b\.zone\)/.test(live),'the deer are back in the polder as well')
 const PASTURE=z=>z==='Polder farm'||z==='Windmills'
 const cattle=(b,n)=>b.rural&&PASTURE(b.zone)&&!b.mil&&!b.hw&&!b.hw2&&!b.bw&&!b.over&&!b.lake&&!b.trail&&n%4===1
 const DEERHIDE=[0xb67643,0xd39a61,0x794829,0x603e31]
 let pasture=0,herds=0,sawZone=new Set()
 for(const sd of [7,413,9001])for(let i=-13;i<=13;i++)for(let j=0;j<=240;j++){clock.at('the deer/cow roadside sweep: seed '+sd+', column '+i+', row '+j)
  const b=generate(sd,i,j)
  if(!PASTURE(b.zone))continue
  pasture++;sawZone.add(b.zone)
  const n=mix(sd,i,j)
  if(!cattle(b,n))continue
  herds++
  const drawn=[]
  const s={box:(x,y,z,w,l,h,c)=>drawn.push({x,y,z,w,l,h,c}),person:()=>{},sky:{reduce:false,graphics:'high'}}
  // The block the GAME paints is the one the world has streamed, so that is the one painted here.
  const {world,b:rb}=real(sd,i,j)
  assert(rb&&rb.id===b.id,'streamed '+(rb&&rb.id)+' where generate() gave '+b.id)
  eventArt(s,{t:11.3,seed:sd,cards:new Set(),players:[{}],world},rb,n,ground)
  // No deer may be drawn in the polder at all - that is the whole point of the change.
  for(const k of drawn)assert(!DEERHIDE.includes(k.c),'a deer still drawn in '+b.zone+' at '+b.id)
  const bodies=drawn.filter(k=>k.c===0xf1efe8&&k.w>.5)
  const road=b.x+24
  for(const k of bodies)assert(Math.abs(k.x-road)>6,'a cow '+Math.abs(k.x-road).toFixed(1)+' m from the middle of the road in '+b.id)
  // and all on one side of it, because a herd split by a road is two herds
  const sides=new Set(bodies.map(k=>Math.sign(k.x-road)))
  assert.equal(sides.size,1,'the herd in '+b.id+' is split across the road')
  assert.equal(bodies.length,5,'drew '+bodies.length+' cows in '+b.zone+', not five')
  // A Friesian is white with black on it. Without the black it is a pale deer at the same distance.
  const black=drawn.filter(k=>k.c===0x2c2c30)
  assert(black.length>=15,'only '+black.length+' black patches on five cows, which is not a dairy herd')
  // A COW IS A THING THAT STANDS STILL: the deer are what moves, so if these ever walk, both read
  // alike at the distance you see them from. This line collected every leg height into a Set called
  // `heads` and NOTHING EVER READ IT - the measurement was taken, rounded to the millimetre, and
  // thrown away, so the sentence above it was never tested at all. Asked properly now, on the first
  // herd of the sweep: the legs must be in the same place 36 s later, and something about the animal
  // must have moved, or five cows are five statues.
  if(herds===1){
   const late=[]
   const s2={box:(x,y,z,w,l,h,c)=>late.push({x,y,z,w,l,h,c}),person:()=>{},sky:{reduce:false,graphics:'high'}}
   eventArt(s2,{t:47.9,seed:sd,cards:new Set(),players:[{}],world},rb,n,ground)
   const feet=f=>f.filter(k=>k.c===0x3b3b3e).map(k=>k.x.toFixed(4)+','+k.y.toFixed(4)+','+k.z.toFixed(4)).sort().join(' ')
   assert.equal(feet(late),feet(drawn),'the cows in '+b.id+' have walked between 11.3 s and 47.9 s - '
    +'a grazing cow stands still, and the deer are what moves')
   const brow=f=>f.filter(k=>k.c===0x2c2c30&&k.w===.4).map(k=>k.z.toFixed(4)).sort().join(' ')
   assert(brow(late)!==brow(drawn),'nothing about the cows in '+b.id+' moved in 36 s, so they are five '
    +'lawn ornaments rather than five cows')
  }
  // AND SOME HAVE THEIR HEADS DOWN IN THE GRASS WHILE OTHERS ARE UP, or they are five of one statue.
  // Each head against its OWN cow's back, not against the raw z: five cows are scattered over 28 m of
  // field here, so on real terrain the spread of the raw head height is mostly the spread of the
  // field, and five cows all grazing on a gentle slope clear a 30 cm bar without one of them lifting
  // its head. Against its own body every head is +0.30 m up or -0.28 m down, on any ground.
  const rel=drawn.filter(k=>k.c===0x2c2c30&&k.w===.4).map(k=>{
   const own=bodies.reduce((best,o)=>Math.hypot(k.x-o.x,k.y-o.y)<Math.hypot(k.x-best.x,k.y-best.y)?o:best,bodies[0])
   return k.z-own.z
  })
  const spread=Math.max(...rel)-Math.min(...rel)
  assert(spread>.3,'every cow in '+b.id+' holds its head at the same height above its own back '
   +'(spread '+spread.toFixed(3)+' m)')
 }
 assert(pasture>60,'the scan found only '+pasture+' polder chunks, so this rule is untested')
 assert(herds>8,'only '+herds+' cattle chunks in '+pasture+' of polder')
 assert(sawZone.size>=2,'only saw '+[...sawZone]+' of the polder, so the rule is half tested')
 assert(![...sawZone].includes('Canal town'),'cattle in Canal town, which is a town')
 console.log('cattle: '+herds+' herds over '+pasture+' polder chunks ('+[...sawZone].join(', ')+'), no deer among them - ok')
}

// ---------------------------------------------------------------------------------------------------
// The snow is the second-biggest named country and 94 of its herds were the same brown deer that run
// through the orchards. Same recording stub as the camels, the gummy bears and the cattle.
{
 const {generate,SNOWS}=await import('../city/world.js')
 const {mix}=await import('../city/region.js')
 const {eventArt}=await import('../city/happenings.js')
 const live=await readFile(new URL('../city/happenings.js',import.meta.url),'utf8')
 assert(/\n *const reindeer=\(b,n\)=>b\.rural&&SNOWY\(b\.zone\)/.test(live),'the snow no longer has its own herd')
 assert(/const herd=\(b,n\)=>[^\n]*!SNOWY\(b\.zone\)/.test(live),'the brown deer are back in the snow as well')
 assert(/const SNOWY=z=>SNOWS\.includes\(z\)&&z!=='Frozen river'\n/.test(live),'the snow herd country changed')
 const SNOWY=z=>SNOWS.includes(z)&&z!=='Frozen river'
 const reindeer=(b,n)=>b.rural&&SNOWY(b.zone)&&!b.valley&&!b.mil&&!b.hw&&!b.hw2&&!b.bw&&!b.over&&!b.lake&&!b.trail&&n%4===1
 const DEERHIDE=[0xb67643,0xd39a61,0x794829,0x603e31]
 const ANTLER=0x6b5a46
 let snow=0,files=0,zones=new Set()
 for(const sd of [7,413,9001])for(let i=-13;i<=13;i++)for(let j=0;j<=240;j++){clock.at('the brown-deer sweep: seed '+sd+', column '+i+', row '+j)
  const b=generate(sd,i,j)
  if(!SNOWY(b.zone))continue
  snow++
  const n=mix(sd,i,j)
  if(!reindeer(b,n))continue
  // Picked so the file is mid-crossing: plod(g,n)=mod(t*.47+n%43,43) wants to land around 4.
  const t=(4-(n%43)+43*4)/.47
  const drawn=[]
  const s={box:(x,y,z,w,l,h,c)=>drawn.push({x,y,z,w,l,h,c}),person:()=>{},sky:{reduce:false,graphics:'high'}}
  const {world,b:rb}=real(sd,i,j)
  assert(rb&&rb.id===b.id,'streamed '+(rb&&rb.id)+' where generate() gave '+b.id)
  eventArt(s,{t,seed:sd,cards:new Set(),players:[{}],world},rb,n,ground)
  const bodies=drawn.filter(k=>k.c===0x8d7f6e)
  if(!bodies.length)continue
  files++;zones.add(b.zone)
  for(const k of drawn)assert(!DEERHIDE.includes(k.c),'a brown deer still drawn in '+b.zone+' at '+b.id)
  // Antlers are the whole point: without them this is a pale deer.
  const horn=drawn.filter(k=>k.c===ANTLER)
  // Six pieces an animal: a beam, a fork and a tine, twice. Asserted exactly, because a threshold of
  // four let a mutation delete one of the three and still pass.
  assert.equal(horn.length,bodies.length*6,horn.length+' antler pieces for '+bodies.length+' reindeer, not '+(bodies.length*6))
  // EVERY PIECE ABOVE ITS OWN ANIMAL'S BODY, not the highest piece: a max passes while one antler sits
  // at the ankles. Per animal, which it was not: `Math.min(horn)>Math.max(bodies)` compares the lowest
  // antler in the whole FILE against the highest body in the whole file, and a file of four crossing
  // real terrain is spread over 10 m of snow - the one at the back stands lower than the leader's
  // shoulders, so on real ground this went red on four perfectly correct reindeer. Each animal's
  // antlers against its own back is the assertion that was meant, and it holds on any ground.
  for(const bd of bodies){
   const own=mine(horn,bodies,bd)
   assert(own.length===6,own.length+' antler pieces on the reindeer at '+bd.y.toFixed(1)+', not 6')
   const low=Math.min(...own.map(k=>k.z))
   assert(low>bd.z+bd.h,'an antler at '+low.toFixed(2)+' m on a reindeer whose own body tops out at '
    +(bd.z+bd.h).toFixed(2)+' m in '+b.id)
  }
  // Nose to tail: the file must be longer along the crossing than it is wide.
  const xs=bodies.map(k=>k.x),ys=bodies.map(k=>k.y)
  const along=Math.max(...ys)-Math.min(...ys),across=Math.max(...xs)-Math.min(...xs)
  assert(along>across*2,'the reindeer are abreast ('+along.toFixed(1)+' m along, '+across.toFixed(1)+' across), not in a file')
 }
 assert(snow>200,'the scan found only '+snow+' snow chunks, so this rule is untested')
 assert(files>20,'only '+files+' reindeer files in '+snow+' chunks of snow')
 assert(zones.size>=3,'reindeer in only '+zones.size+' snow zones: '+[...zones])
 console.log('reindeer: '+files+' files over '+snow+' snow chunks ('+[...zones].join(', ')+'), antlered and nose to tail - ok')
}

// ---------------------------------------------------------------------------------------------------
// Castle country got a dry stone wall and nothing to put behind it. A flock is a clump - that shape is
// what tells it from the cattle (spread) and the reindeer (a line) before you can see the animal at all,
// so the clump is what this pins.
{
 const {generate,MEDS}=await import('../city/world.js')
 const {mix}=await import('../city/region.js')
 const {eventArt}=await import('../city/happenings.js')
 const live=await readFile(new URL('../city/happenings.js',import.meta.url),'utf8')
 assert(/\n *const flock=\(b,n\)=>b\.rural&&MEADOW\(b\.zone\)/.test(live),'castle country lost its flock')
 assert(/const herd=\(b,n\)=>[^\n]*!MEADOW\(b\.zone\)/.test(live),'the deer are back in castle country as well')
 assert(/const MEADOW=z=>MEDS\.includes\(z\)&&z!=='River'\n/.test(live),'the meadow country changed')
 const MEADOW=z=>MEDS.includes(z)&&z!=='River'
 const flock=(b,n)=>b.rural&&MEADOW(b.zone)&&!b.valley&&!b.mil&&!b.hw&&!b.hw2&&!b.bw&&!b.over&&!b.lake&&!b.trail&&n%4===1
 const DEERHIDE=[0xb67643,0xd39a61,0x794829,0x603e31]
 let meadow=0,flocks=0,zones=new Set(),spreads=[]
 for(const sd of [7,413,9001])for(let i=-13;i<=13;i++)for(let j=0;j<=240;j++){clock.at('the sheep sweep: seed '+sd+', column '+i+', row '+j)
  const b=generate(sd,i,j)
  if(!MEADOW(b.zone))continue
  meadow++
  const n=mix(sd,i,j)
  if(!flock(b,n))continue
  const drawn=[]
  const s={box:(x,y,z,w,l,h,c)=>drawn.push({x,y,z,w,l,h,c}),person:()=>{},sky:{reduce:false,graphics:'high'}}
  const {world,b:rb}=real(sd,i,j)
  assert(rb&&rb.id===b.id,'streamed '+(rb&&rb.id)+' where generate() gave '+b.id)
  eventArt(s,{t:8.4,seed:sd,cards:new Set(),players:[{}],world},rb,n,ground)
  const sheep=drawn.filter(k=>k.c===0xeae4d6)
  if(!sheep.length)continue
  flocks++;zones.add(b.zone)
  for(const k of drawn)assert(!DEERHIDE.includes(k.c),'a deer still drawn in '+b.zone+' at '+b.id)
  assert.equal(sheep.length,6,'drew '+sheep.length+' sheep in '+b.zone+', not six')
  // AND IN SIX PLACES. Six boxes is not six sheep: the placement hash ran i over 0..5 through two
  // moduli of 4 and 2, both of which repeat before six is reached, so sheep 4 landed exactly on
  // sheep 0 and sheep 5 exactly on sheep 1 - the same x, the same y and the same z, two pairs
  // z-fighting in the grass. Every flock in castle country was four sheep with two of them painted
  // twice, measured over 40 flocks on three seeds, and nothing saw it: the count was right, the
  // clump test reads the WIDEST spread and not the narrowest gap, and the height tests read z.
  const places=new Set(sheep.map(k=>k.x.toFixed(3)+','+k.y.toFixed(3)+','+k.z.toFixed(3)))
  assert.equal(places.size,6,'the flock in '+b.id+' draws six sheep in '+places.size+' places, so '
   +(6-places.size)+' of them are standing inside another one')
  // Off the carriageway, the lesson the cattle taught: the road's centre line is where the deer start
  // because the deer are crossing it, and a grazing animal standing there gets hit.
  const road=b.x+24
  // (a road's half width comes off city/terrain.js, so a widening turns this red - see tools/mesa.mjs)
  for(const k of sheep)assert(Math.abs(k.x-road)>TERRAIN.roadEdge,'a sheep '+Math.abs(k.x-road).toFixed(1)+' m from the middle of the road in '+b.id)
  // A CLUMP. Spread them out and this is a small herd of cattle; that is the whole silhouette.
  const xs=sheep.map(k=>k.x),ys=sheep.map(k=>k.y)
  const w=Math.max(...xs)-Math.min(...xs),l=Math.max(...ys)-Math.min(...ys)
  const across=Math.max(w,l)
  spreads.push(across)
  assert(across<7,'the flock in '+b.id+' is spread '+across.toFixed(1)+' m, which is a herd not a flock')
  assert(across>1.5,'the flock in '+b.id+' is '+across.toFixed(1)+' m across, so they are stacked on each other')
  // HEADS DOWN, MOSTLY: a sheep standing with its head up is a sheep that has heard something. Each
  // face against its own fleece, for the reason the cattle above give - the raw z spread of six sheep
  // on a hillside is the hillside.
  const faces=drawn.filter(k=>k.c===0x47423c).map(k=>{
   const own=sheep.reduce((best,o)=>Math.hypot(k.x-o.x,k.y-o.y)<Math.hypot(k.x-best.x,k.y-best.y)?o:best,sheep[0])
   return k.z-own.z
  })
  assert(Math.max(...faces)-Math.min(...faces)>.3,'every sheep in '+b.id+' holds its head at the same '
   +'height above its own back')
 }
 assert(meadow>60,'the scan found only '+meadow+' meadow chunks, so this rule is untested')
 assert(flocks>12,'only '+flocks+' flocks in '+meadow+' chunks of castle country')
 assert(zones.size>=3,'sheep in only '+zones.size+' meadow zones: '+[...zones])
 console.log('sheep: '+flocks+' flocks over '+meadow+' chunks of castle country ('+[...zones].join(', ')
  +'), clumped '+(spreads.reduce((a,b)=>a+b,0)/spreads.length).toFixed(1)+' m across - ok')
}
