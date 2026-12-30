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

// ONE STATS PANEL, SHOWN IN TWO PLACES. Robert asked to be able to change a car's stats from the
// CAR SHOP as well as from the garage, which is plainly right: the shop is where you are already
// choosing the paint, the wheels and the upgrades, so being sent back to the collection to move a
// slider is a trip for nothing.
//
// The garage's copy grew up inside city/collection.js, tangled with that page's `focus`, its spec
// line and its repaint. Rather than write a second one for the shop - two panels built from one
// table is how a stat ends up adjustable in one place and not the other, and nobody notices until
// it is wrong - this is the panel itself, and each page hands it the car it is about and what to do
// when a slider moves.
//
// Nothing here knows which page it is on. That is the point.
export function statPanel({rows,resetBtn,carId,onInput=()=>{},onCommit=()=>{}}){
 function render(){
  const id=carId()
  if(!rows||!id)return
  rows.textContent=''
  for(const [field,name,show] of FIELDS){
   const [lo,hi]=rangeOf(id,field)
   const row=document.createElement('div');row.className='statRow'
   const lab=document.createElement('label');lab.setAttribute('for','shopstat_'+field);lab.textContent=name
   const out=document.createElement('b');out.textContent=show(statOf(id,field))
   const sl=document.createElement('input')
   Object.assign(sl,{type:'range',id:'shopstat_'+field,min:lo,max:hi,step:(hi-lo)/120,value:statOf(id,field)})
   // input while dragging, change when the thumb is let go: the first is for the numbers on screen
   // to follow your finger, the second is for the save, so a drag is one write and not a hundred.
   // THE RESET BUTTON'S STATE HAS TO FOLLOW THE SLIDERS, NOT THE LAST FULL REBUILD.
   // It was set only inside render(), which runs when the page refreshes - so after dragging a
   // slider the button kept whatever state it had before the drag. On a car that started untouched
   // that state was DISABLED, and the button then did nothing when you pressed it: the stats were
   // changed and there was no way to put them back, which is worse than not offering the button.
   // Updated in place here instead of re-rendering, because rebuilding the rows mid-drag would pull
   // the slider out from under the thumb.
   const live=()=>{if(resetBtn)resetBtn.disabled=!carTuned(id)}
   sl.oninput=()=>{out.textContent=show(setStat(id,field,sl.value));live();onInput()}
   sl.onchange=()=>{live();onCommit()}
   // and the same number, typed
   typeable(out,{lo,hi,value:()=>statOf(id,field),show,
    apply:v=>{setStat(id,field,v);sl.value=v;live();onInput()},done:onCommit})
   row.append(lab,sl,out);rows.append(row)
  }
  if(resetBtn)resetBtn.disabled=!carTuned(id)
 }
 if(resetBtn)resetBtn.onclick=()=>{const id=carId();if(!id)return;resetCar(id);render();onInput();onCommit()}
 return render
}

// TYPE A NUMBER STRAIGHT IN. Robert: "i should be able to double click the number of any of these
// and change it by typing."
//
// A slider is good for feeling out a value and useless for setting one: there is no way to drag a
// handling figure to exactly 2.05, and a player who knows the number they want has to hunt for it a
// pixel at a time. So the readout beside each slider is editable - double-click it (or double-tap
// on a touch screen), type, press Enter.
//
// Lives here rather than in either panel because BOTH panels show these numbers - the garage's and
// the car shop's - and a readout you can type into in one place and not the other is exactly the
// drift that putting statPanel() here was meant to stop.
//
// Behaviour worth knowing, each of which is a decision rather than an accident:
//  - the typed value is CLAMPED to the same range the slider has, not rejected. Someone typing 999
//    into Top speed means "as fast as it goes", and refusing them an answer teaches them nothing;
//    the number snapping to the ceiling tells them where the ceiling is.
//  - rubbish (empty, letters, NaN) restores the old value rather than writing zero.
//  - Escape cancels, Enter and clicking away both commit. A field you cannot back out of is a trap.
//  - the units come off the field's own formatter, so the box shows "1.30" and not "1.30 t" - you
//    are typing a number, and making someone retype the unit is a way to make them get it wrong.
export function typeable(out,{lo,hi,value,show,apply,done}){
 out.title='Double-click to type a value'
 out.classList.add('typeable')
 out.ondblclick=()=>{
  if(out.querySelector('input'))return
  const was=value()
  const box=document.createElement('input')
  Object.assign(box,{type:'text',inputMode:'decimal',value:(+was).toFixed(String(show(was)).includes('.')?2:0)})
  box.className='statType'
  out.textContent='';out.append(box)
  box.focus();box.select()
  let settled=false
  const finish=(keep)=>{
   if(settled)return
   settled=true
   const typed=parseFloat(box.value)
   const v=keep&&Number.isFinite(typed)?Math.min(hi,Math.max(lo,typed)):was
   apply(v)
   out.textContent=show(v)
   done&&done()
  }
  box.onkeydown=e=>{
   if(e.key==='Enter'){e.preventDefault();finish(true)}
   else if(e.key==='Escape'){e.preventDefault();finish(false)}
   e.stopPropagation()          // the game listens on the window; typing must not drive the car
  }
  box.onkeyup=e=>e.stopPropagation()
  box.onblur=()=>finish(true)
 }
}
