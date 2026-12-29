// THE WORKSHOP: every car's numbers, adjustable, and kept.
//
// Robert: "each entry in the CAR COLLECTION should have stats like weight, speed, acceleration,
// handling, traction, ect. for now lets make these adjustable sliders that save to your account so i
// can mess around."
//
// Two halves, and the second is the one with the trap in it. Showing the numbers is easy. Letting
// them be CHANGED means the car the game drives is no longer the car the table declares, and
// everything downstream - the shop's mph figure, the police ladder in tools/pursuit.mjs, the roster
// rules in tools/roster.mjs - reads that table. So:
//
//   * the shipped value of every field is captured ONCE, before anything can have changed it, and is
//     what reset goes back to. Not a second copy of the table that can drift: the live values, read
//     the first time this module is asked about a car.
//   * an untouched car has NO entry here at all, so a saved profile from before this existed, or one
//     where nothing was dragged, is the game exactly as it shipped. tools/cartune.mjs holds that.
//   * the overrides are applied by writing into `autos`, which is what physics.js, the shop, the
//     traffic and the police all read. There is no second path where a tuned car drives differently
//     from the one the shop describes.
import {autos} from './physics.js'

// what a card shows, in the order it shows it: the field in `autos`, what to call it, and how to
// print it. `mass` is in tonnes, `speed` is the raw figure the table carries (the shop turns it into
// mph through roadLimit, which is the number that actually matters and moves with it).
export const FIELDS=[
 ['mass','Weight',v=>v.toFixed(2)+' t'],
 ['speed','Top speed',v=>v.toFixed(1)],
 ['accel','Acceleration',v=>v.toFixed(1)],
 ['brake','Braking',v=>v.toFixed(1)],
 ['yaw','Handling',v=>v.toFixed(2)],
 ['grip','Traction',v=>v.toFixed(1)],
 ['offroad','Off-road',v=>v.toFixed(2)],
 ['armor','Toughness',v=>v.toFixed(2)],
]
// How far a slider may go, as a fraction of the car's own shipped value, with a floor so a car whose
// shipped value is near zero (offroad on a track car is .15) still has somewhere to go. Wide enough
// to be worth dragging and not so wide that a slider can make a car the game cannot simulate.
const SPAN=.6, LEAST=.04
export function rangeOf(id,field){
 const base=shippedOf(id,field)
 const reach=Math.max(Math.abs(base)*SPAN,LEAST)
 // a car may not weigh nothing, and nothing else may go negative
 return [Math.max(field==='mass'?.2:0,base-reach),base+reach]
}

const shipped=new Map()      // "id/field" -> the value the game shipped with
const edits=new Map()        // "id/field" -> what Robert dragged it to
const K=(id,f)=>id+'/'+f

export function shippedOf(id,field){
 const k=K(id,field)
 if(!shipped.has(k))shipped.set(k,autos[id]?autos[id][field]:0)
 return shipped.get(k)
}
// Capture every car's every field before anything is applied. Called by setTuning below, so a saved
// profile cannot be loaded "over" a value it already changed and have that count as shipped.
function captureAll(){for(const id in autos)for(const [f] of FIELDS)shippedOf(id,f)}

export function statOf(id,field){
 const k=K(id,field)
 return edits.has(k)?edits.get(k):shippedOf(id,field)
}
export function setStat(id,field,value){
 if(!autos[id]||!FIELDS.some(([f])=>f===field))return
 captureAll()
 const [lo,hi]=rangeOf(id,field)
 const v=Math.min(hi,Math.max(lo,+value))
 const base=shippedOf(id,field)
 // back at the shipped value is NOT an edit - it is the car as it came, and it leaves no trace in
 // the save, which is what keeps an untouched profile byte-identical to the shipped game
 if(Math.abs(v-base)<1e-9)edits.delete(K(id,field))
 else edits.set(K(id,field),v)
 autos[id][field]=v
 return v
}
export const isTuned=(id,field)=>edits.has(K(id,field))
export const carTuned=id=>FIELDS.some(([f])=>isTuned(id,f))
export const anyTuned=()=>edits.size>0
export function resetCar(id){
 for(const [f] of FIELDS)if(edits.has(K(id,f))){edits.delete(K(id,f));autos[id][f]=shippedOf(id,f)}
}
export function resetAll(){for(const id in autos)resetCar(id)}

// WHAT GOES IN THE SAVE, and what comes back out of it. A plain object of only what was changed, so
// it is small, readable in a profile, and absent entirely for a player who never opened the panel.
export function tuningState(){
 const out={}
 for(const [k,v] of edits){const [id,f]=k.split('/');(out[id]??={})[f]=v}
 return out
}
export function setTuning(obj){
 captureAll()
 resetAll()
 if(!obj||typeof obj!=='object')return
 for(const id in obj){
  if(!autos[id])continue           // a car that no longer exists just goes away
  const row=obj[id];if(!row||typeof row!=='object')continue
  for(const [f] of FIELDS)if(typeof row[f]==='number'&&Number.isFinite(row[f]))setStat(id,f,row[f])
 }
}
