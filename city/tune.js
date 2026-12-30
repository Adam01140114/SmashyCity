// THE DEVELOPER'S KNOBS ON WORLD GENERATION.
//
// Robert: "add a menu where i can edit certain things about the worlds generation like i can
// disbale weather or the night/day cycle or i can adjust how flat i want the roads, ect stufff
// like that. this will give me more control as a developer."
//
// Time of day and weather were already in Settings and already did this. What was not there is the
// GENERATION side: how much relief the land has, how flat the roads are laid, how much traffic and
// street furniture the world is dressed with. Those live in pure functions of the seed, so a knob
// on them is a multiplier read at the point the value is used - not a second code path.
//
// EVERY DEFAULT IS 1, AND 1 MUST BE EXACTLY THE WORLD AS IT WAS. That is the whole discipline here:
// a tuning layer whose neutral setting changes the world by a centimetre is a tuning layer that has
// quietly forked the game, and every measurement in GEOGRAPHY.md would be about a world nobody
// plays. tools/tune.mjs holds it: at the defaults the ground matches the untuned build to 1e-9 over
// thousands of samples, and every knob has to MOVE the world when it is turned, or it is a slider
// wired to nothing.
//
// Terrain is cached per chunk (terrain.js grids), so changing a terrain knob has to throw those
// away. set() does it; nothing else may write these.
export const TUNE={
 relief:1,     // how much height the land has: 0 is a table, 2 is twice today's hills
 roadFlat:1,   // how hard a road is levelled into the land: 0 follows the ground, 2 benches harder
 traffic:1,    // how much traffic the streets carry
 props:1,      // how thickly the kerbs are lined with parked cars
}
const DEFAULTS={...TUNE}
export const TUNE_RANGE={relief:[0,2],roadFlat:[0,2],traffic:[0,2],props:[0,2]}
// what to call each one in a menu, and what it does in a sentence a person can act on
export const TUNE_LABEL={
 relief:['Terrain relief','0 is flat ground, 1 is the world as shipped, 2 is twice the hills'],
 roadFlat:['Road levelling','0 lays roads on the land as it lies, 1 as shipped, 2 benches them harder'],
 traffic:['Traffic density','how many cars the streets carry'],
 props:['Parked cars','how thickly the kerbs are lined with parked cars'],
}
// SWITCHES, as against the dials above. A dial is "how much of this"; a switch is "is this here at
// all", and some of the world is the second kind - a thing is either built or it is not.
//
// Robert, on the highway overpasses: "i change my mind i dont want them. or ya know what leave the
// code since we have it but make it a checkbox in the dveloper menu that i can check/uncheck." That
// is the right instinct and it is why these exist: a feature nobody wants today is not the same as a
// feature nobody will ever want, and deleting it is a decision you cannot take back in a menu.
export const SWITCH={
 overpass:true,     // the elevated highway that runs across the world (city/skyway.js)
 aliens:true,       // the UFO that comes down over the city at the top wanted levels (city/chaos.js)
 // Robert: "i dont know if i really want the ability to lose the cops, lets make it a checkmark in
 // the develope options". Off, the search never ends: the police lose sight of you and hunt for you
 // exactly as they do now, but the manhunt cannot be won and the wanted level never comes down by
 // escaping. You get out of it by being busted, by dying, or by finishing the run.
 escape:true,       // whether a manhunt can be shaken off at all (city/escape.js)
}
const SWITCH_DEFAULTS={...SWITCH}
export const SWITCH_LABEL={
 overpass:['Highway overpasses','the elevated road that crosses the world, its ramps and its benches'],
 aliens:['Aliens','the UFO that comes down at the top wanted levels, its tractor beam and its laser'],
 escape:['Losing the cops','off, a manhunt can never be shaken: they keep hunting until you are busted'],
}
export function setSwitch(k,on){
 if(!(k in SWITCH))return SWITCH[k]
 SWITCH[k]=!!on
 for(const f of listeners)f(k,SWITCH[k])
 return SWITCH[k]
}
export const switchOf=k=>SWITCH[k]
export const switchesTuned=()=>Object.keys(SWITCH_DEFAULTS).some(k=>SWITCH[k]!==SWITCH_DEFAULTS[k])
export const switchState=()=>({...SWITCH})
export function setSwitches(obj){
 for(const k in SWITCH_DEFAULTS)setSwitch(k,SWITCH_DEFAULTS[k])
 if(!obj||typeof obj!=='object')return
 for(const k in obj)if(k in SWITCH&&typeof obj[k]==='boolean')setSwitch(k,obj[k])
}
let listeners=[]
export const onTune=f=>{listeners.push(f)}
export function setTune(k,v){
 if(!(k in TUNE))return TUNE[k]
 const [lo,hi]=TUNE_RANGE[k]
 TUNE[k]=Math.min(hi,Math.max(lo,+v||0))
 for(const f of listeners)f(k,TUNE[k])
 return TUNE[k]
}
export const resetTune=()=>{for(const k in DEFAULTS)setTune(k,DEFAULTS[k]);setSwitches(null)}
export const tuneDefaults=()=>({...DEFAULTS})
// true when nothing has been touched - so a check, a seed share or a bug report can say whether the
// world being looked at is the shipped one
// (named worldTuned, not `tuned`: city/radio.js already exports a `tuned`, and two modules exporting
//  one name is a page that dies on load with "Identifier has already been declared" and no stack
//  worth reading - tools/exports.mjs exists for exactly that and caught this one.)
export const worldTuned=()=>Object.keys(DEFAULTS).some(k=>TUNE[k]!==DEFAULTS[k])||switchesTuned()
