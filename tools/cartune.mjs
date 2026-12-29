// THE WORKSHOP: can he change a car, and is the game still the game when he has not?
//
// Robert: "each entry in the CAR COLLECTION should have stats like weight, speed, acceleration,
// handling, traction, ect. for now lets make these adjustable sliders that save to your account so i
// can mess around."
//
// Two things can go wrong here and only one of them is visible. The visible one is a slider that does
// not move the car. The invisible one is the whole game quietly shifting underneath everybody because
// a default was captured after something had already changed it - and then every number in
// GEOGRAPHY.md, every figure in tools/pursuit.mjs and every price in the shop is about a car nobody
// is driving. So the first section here is the one that matters most.
import assert from 'node:assert/strict'
import {autos,garage,roadLimit} from '../city/physics.js'
import {FIELDS,rangeOf,statOf,setStat,resetCar,resetAll,carTuned,anyTuned,tuningState,setTuning,shippedOf}
 from '../city/tuning.js'
import {readFileSync} from 'node:fs'

// 1. UNTOUCHED IS THE SHIPPED GAME, to the last bit. Taken before anything below can touch a car.
const SHOT=new Map()
for(const id of garage)for(const [f] of FIELDS)SHOT.set(id+'/'+f,autos[id][f])
assert(!anyTuned(),'something is already tuned before this check has touched anything')

// 2. EVERY CAR HAS EVERY FIELD, and a range with its own value inside it.
for(const id of garage){
 for(const [f,name] of FIELDS){
  assert(typeof autos[id][f]==='number'&&Number.isFinite(autos[id][f]),
   '"'+id+'" has no numeric '+f+', so its "'+name+'" slider would have nothing to show')
  const [lo,hi]=rangeOf(id,f),base=shippedOf(id,f)
  assert(lo<=base&&base<=hi,'"'+id+'" '+f+' is '+base+' and its slider runs '+lo.toFixed(2)+'..'
   +hi.toFixed(2) +' - a car cannot be set back to what it shipped as')
  assert(hi>lo,'"'+id+'" '+f+' has a slider that cannot move')
  if(f==='mass')assert(lo>0,'a car may not be allowed to weigh nothing')
 }
}

// 3. A SLIDER MOVES THE CAR THE GAME DRIVES - `autos`, which the physics, the traffic, the police and
//    the shop all read - and putting it back is exact.
for(const id of ['sedan','sport','patrol']){
 for(const [f] of FIELDS){
  const base=shippedOf(id,f),[lo,hi]=rangeOf(id,f)
  const got=setStat(id,f,hi)
  assert(Math.abs(got-hi)<1e-9&&Math.abs(autos[id][f]-hi)<1e-9,
   'dragging "'+id+'" '+f+' to the top of its range left autos at '+autos[id][f])
  assert(carTuned(id),'"'+id+'" does not report itself tuned after '+f+' was dragged')
  setStat(id,f,lo)
  assert(Math.abs(autos[id][f]-lo)<1e-9,'the bottom of the range does not take')
  // past either end it clamps rather than throwing the car away
  setStat(id,f,hi*1e6);assert(Math.abs(autos[id][f]-hi)<1e-9,'"'+id+'" '+f+' is not clamped above')
  setStat(id,f,-1e6);assert(Math.abs(autos[id][f]-lo)<1e-9,'"'+id+'" '+f+' is not clamped below')
  resetCar(id)
  assert(autos[id][f]===base,'"'+id+'" '+f+' came back as '+autos[id][f]+' and shipped as '+base)
 }
 assert(!carTuned(id),'"'+id+'" still reports itself tuned after being put back')
}
// and the shop's own figure follows, because it is the same number
{
 const was=Math.round(roadLimit(autos.sedan)*2.237)
 setStat('sedan','speed',rangeOf('sedan','speed')[1])
 const now=Math.round(roadLimit(autos.sedan)*2.237)
 assert(now>was+5,'the mph the card shows did not move with the speed slider ('+was+' -> '+now+')')
 resetCar('sedan')
}

// 4. SETTING A STAT BACK TO WHAT IT SHIPPED AS LEAVES NO TRACE. This is what keeps a profile that was
//    opened and fiddled with indistinguishable from one that never was.
setStat('van','grip',shippedOf('van','grip'))
assert(!carTuned('van'),'setting a stat to its own shipped value counted as an edit')
assert.deepEqual(tuningState(),{},'an untouched game saves something, so every profile carries it')

// 5. THE SAVE ROUND-TRIPS - which is the whole of "save to your account".
setStat('viper','yaw',rangeOf('viper','yaw')[0])
setStat('viper','mass',rangeOf('viper','mass')[1])
setStat('mini','brake',rangeOf('mini','brake')[1])
const saved=JSON.parse(JSON.stringify(tuningState()))
assert.deepEqual(Object.keys(saved).sort(),['mini','viper'],'the save does not carry what was changed')
resetAll()
assert.deepEqual(tuningState(),{},'reset all left something behind')
setTuning(saved)
assert.deepEqual(tuningState(),saved,'what was saved did not come back the same')
for(const id in saved)for(const f in saved[id])
 assert(Math.abs(autos[id][f]-saved[id][f])<1e-9,'loading a profile did not reach the car')
// junk in a profile is ignored rather than fatal - a save can outlive a car or a field
setTuning({notacar:{speed:9},viper:{nosuchfield:3},mini:'rubbish'})
assert(!anyTuned(),'a profile naming cars and fields that do not exist left the game tuned')
setTuning(null);setTuning(undefined)

// 6. AND NOTHING ABOVE CHANGED THE GAME. The same snapshot, compared again at the end.
resetAll()
for(const id of garage)for(const [f] of FIELDS)
 assert(autos[id][f]===SHOT.get(id+'/'+f),'"'+id+'" '+f+' is '+autos[id][f]+' after this check ran '
  +'and was '+SHOT.get(id+'/'+f)+' before it. Every figure in the docs is about the shipped car.')

// 7. THE PANEL BUILDS ITSELF FROM THE TABLE, and the save is wired at both ends.
{
 const col=readFileSync(new URL('../city/collection.js',import.meta.url),'utf8')
 assert(/for\(const \[field,name,show\] of FIELDS\)/.test(col),
  'the stats panel no longer builds its rows from FIELDS, so a stat can exist with no slider')
 assert(/setStat\(focus,field/.test(col),'a slider no longer writes to the car')
 const main=readFileSync(new URL('../city/main.js',import.meta.url),'utf8').replace(/\s+/g,'')
 assert(/prefs\.cars=tuningState\(\)/.test(main),'dragging a stat is not written to the account')
 assert(/setTuning\(prefs\.cars\)/.test(main),'the account\'s stats are never read back at startup')
}

console.log('cartune: '+FIELDS.length+' stats on each of '+garage.length+' cars ('
 +FIELDS.map(([,n])=>n.toLowerCase()).join(', ')+') · sliders reach the car the game drives, clamp at '
 +'both ends and come back exactly · an untouched game saves nothing and is bit-identical to the '
 +'shipped one')
