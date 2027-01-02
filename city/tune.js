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
 // ---- SEEING YOUR CAR: the two numbers behind the cutaway. These are METRES, not multipliers.
 //
 // Robert: "add a new rule where cars never go transparent. same with most city models. also
 // buildings only go transparent if they are above a certain height. use your best judgment, but
 // always add these sorta things into the variable tools as like a slider or smthn so i can adjust
 // it accordingly."
 //
 // Two separate questions, and the old code answered neither on purpose. `seeThroughMin` is what a
 // thing must STAND to be allowed to fade at all - the hard-coded 1.6 m was there to skip railings
 // and kerbs, not to say "this is tall enough to hide a car". `seeThroughFloor` is how far above
 // your car the fade may START: it was -0.6 m, BELOW the car, which is why a parked car standing
 // inside a faded building's box dithered away with the building. Nothing about a car was ever
 // decided; it simply stood in the wrong box.
 seeThroughFloor:1.6, // metres above the car before anything may fade. A parked car is 1.48 m tall
 // Robert, refining it: "make it so basically almost nothing goes transparent unless its a really
 // big building or a really big tree." 12 m is about four storeys. A house (10 m drawn), a shop, a
 // barn, a cabin, every tree but the full-grown ones, and all the street furniture now stay solid;
 // the towers, the offices and the big oaks and pines still fade, because those genuinely do hide
 // you. It is a slider, so the taste is his to change without touching the code.
 seeThroughMin:12,    // metres a thing must stand before it may fade at all
 // Robert: "add a default zoom slider in the developer tools, i want to change it so the game
 // starts out being more zoomed out." This is the zoom a run BEGINS at and the one the pad's reset
 // button returns to - the wheel and the stick still move you off it whenever you like. Below 1 is
 // further out; the range is the same [.45, 1.8] the wheel has always been clamped to, so the
 // slider cannot put you anywhere the wheel could not.
 startZoom:1,         // the camera zoom a run starts at: below 1 is further out
 // Robert: "as you approach top speed, your camera zooms out up to 20% then zooms back in as you
 // slow down. Fully stopped means default zoom." It is the oldest trick in an arcade racer and it
 // does two jobs at once - it SAYS fast without touching the speedometer, and it gives you back the
 // road you need to see at the speed you are seeing it at. Measured against the car's own top
 // speed, not an absolute one, so a slow car pulls the camera as far at its own flat out as a fast
 // one does at its.
 speedZoom:.2,        // how far out the camera pulls at top speed, as a fraction. 0 turns it off
 // How many cubes an explosion is built of. Robert asked for explosions "cubey and vibrant and
 // charmingly detailed" like Smashy Road's, and they are now made of solid shaded cubes rather than
 // a pair of see-through spheres - which costs one draw call and fewer triangles than it replaced,
 // but a phone that is struggling should be able to turn it down. 0 is no cubes at all.
 blastCubes:1,        // how many cubes an explosion is built of: 0 none, 1 as shipped, 2 twice
 // Robert, off a video of what makes a blocky driving game read as real: "sparks, smoke, spray".
 // All three come off the cars rather than out of the world - the sparks a car throws grinding along
 // a barrier, the sheet of water four tyres push off a wet road, and the cloud a drift leaves
 // standing in the street after the car has gone (city/dynamics.js). They share the one effect pool,
 // so a phone that is struggling should be able to turn them down without losing the dust plume or
 // the explosions. 0 is none of the three at all.
 sparks:1,            // how much spark, spray and lingering smoke the cars throw: 0 none, 1 as shipped, 2 twice
 // ---- THE TWO KNOBS ON SMOOTHNESS. Robert: "a smooth 60fps at all times." The median is the easy
 // half of that and it is nearly there; what a player feels is the TAIL - one frame in twenty, which
 // on a phone-class budget was 44 ms while the median was 20. Measured driving, 2,543 frames, these
 // two cover most of what the long frames were doing. Neither takes anything out of the picture.
 //
 // How many frames of world time one slow frame is allowed to replay. The simulation steps at a fixed
 // 1/120 s off an accumulator, so a 257 ms frame used to hand the next one thirty steps and the next
 // one a dozen more: fifty spikes in a minute, each dragging 4.16 slow frames behind it. At 3 a
 // one-off hitch replays three frames of world and the remainder is lost, which is what a hitch
 // already looks like. At 15 it is the old flat quarter of a second on a 60 fps device - the
 // behaviour this replaces. A device whose ORDINARY frame is already 83 ms or worse gets 0.25 s
 // either way, so a genuinely slow phone still keeps real time exactly as before (city/main.js).
 catchUp:3,           // frames of world time one slow frame may replay: lower is smoother after a hitch
 // How many chunks of world may be GENERATED in one frame. Crossing a chunk boundary brings a whole
 // row of seven into range at once and they were all generated inside the step that noticed:
 // measured 45-100 ms in a single frame, every 48 m, which at 18 m/s is every 2.7 seconds. The row
 // arrives 144-192 m ahead and no view builds a mesh past 150 m, so there are a hundred frames of
 // slack to spend it over; at 2 a row costs four frames instead of one. 16 is more than a row, which
 // is the old behaviour. It changes WHEN a chunk is generated, never what is generated
 // (city/world.js stream, city/main.js).
 chunkRate:2,         // chunks of world generated per frame: lower is smoother, higher arrives sooner
 // How many rows of the distant relief are rebuilt per frame. far() in city/third.js lays an 81x81
 // grid over the land past the chunks and recentres it every 200 m; the five frames that did that in
 // a 2,543-frame driving run averaged 176 ms and held the two worst frames in it. The relief being
 // prepared sits 440 m beyond anything the fog lets you see, so spreading it costs no draw distance
 // at all - the mesh on screen stays where it is until the new one is finished. At 2 a rebuild takes
 // about 81 frames, which at 18 m/s is 30 m of travel. 81 is the whole grid in one frame, which is
 // the old behaviour.
 reliefRows:2,        // rows of the distant relief rebuilt per frame: lower is smoother
 // How far past the far corner of the picture a car has to be before it drops off the full physics
 // step, as a MULTIPLE of how far the live views actually draw (city/third.js sync() works the radius
 // out of `viewReach` and hands it to the simulation as `g.coastFrom`). It is a multiple rather than
 // a distance on purpose: the drive view sees about 80 m of ground and the chase camera 264, so any
 // fixed number of metres would be generous in one and wrong in the other.
 //
 // A car past it is NOT frozen - it keeps reading its own route and driving along it on a cheap
 // kinematic update at its own acceleration and yaw rate (city/traffic.js coast()). What it stops
 // paying for is the ground under its wheels, the suspension, the deck search and the collision
 // sweeps, none of which decides where a car you cannot see ends up. At 8 the radius is further than
 // traffic is ever kept at all (KEEP is 222 m), so every body gets the full step and the game is
 // exactly what it was - the top of the range is the old behaviour.
 farCoast:1,          // multiples of the view's own draw distance before a car coasts: higher steps more bodies
}
const DEFAULTS={...TUNE}
// WHICH KIND OF KNOB EACH ONE IS, because the two kinds obey different laws and tools/tune.mjs
// enforces them separately. A 'world' knob is a multiplier on world GENERATION: its default is 1,
// 1 is the shipped world to the last bit, and turning it must move the ground. A 'view' knob is a
// measurement in metres of how the world is DRAWN: it generates nothing, so the ground must NOT
// move when it is turned, and what must change is the picture.
export const TUNE_KIND={relief:'world',roadFlat:'world',traffic:'world',props:'world',
 seeThroughFloor:'view',seeThroughMin:'view',startZoom:'view',blastCubes:'view',speedZoom:'view',sparks:'view',
 // Neither of these generates anything and neither moves the ground - they say WHEN work the game was
 // already going to do is allowed to happen, which is a statement about how the world is drawn and
 // played, not about what is in it. Both are read by city/main.js.
 catchUp:'view',chunkRate:'view',reliefRows:'view',
 // Generates nothing and moves no ground: it says which BODIES the simulation pays full price for,
 // and the radius it is a multiple of is worked out by city/third.js out of how far that view draws.
 farCoast:'view'}
export const TUNE_RANGE={relief:[0,2],roadFlat:[0,2],traffic:[0,2],props:[0,2],
 // THE BOTTOM OF THIS RANGE IS A RULE, NOT A TASTE. The band's lower edge is
 // max(occluder base + 0.35, your car + this), so at a floor below the height of a parked car the
 // second term stops protecting anything and a car standing inside a faded building's box dithers
 // away with the building - which is the exact fault Robert reported and the comment above describes.
 // A parked car is 1.48 m (h:1.48 in city/curb.js), so the floor may not go below 1.5. Raising it is
 // free and is what the slider is for; lowering it past here cannot make the game look better, it can
 // only break a rule Robert made permanent. tools/seesolid.mjs holds this to the car's own height.
 seeThroughFloor:[1.5,6],seeThroughMin:[1.6,24],startZoom:[.45,1.8],blastCubes:[0,2],speedZoom:[0,.6],sparks:[0,2],
 // The TOP of each of these two is the old behaviour, deliberately: 15 frames of catch-up is the flat
 // quarter of a second a 60 fps device used to get, and 16 chunks is more than a row, so nothing is
 // held back. The bottom is one, because nought would be a game whose world never arrives.
 catchUp:[1,15],chunkRate:[1,16],reliefRows:[1,81],
 // 8 x the drive view's ~80 m reach is 640 m, and traffic is never kept past 222 (traffic.js KEEP),
 // so the top of this range steps every body exactly as the game did before it existed.
 //
 // AND THE BOTTOM IS BELOW THE DEFAULT, WHICH IS SAFE BECAUSE THE RADIUS IS ONLY THE MARGIN. The
 // hard guarantee that a car on screen keeps its full physics is not this number at all - it is
 // g.inView, the renderer's own on-screen test, which traffic.js unseen() asks FIRST and which no
 // setting of this dial can talk round. So turning it below 1 narrows the margin and cannot put a
 // visible car on the cheap update. (A view knob's range has to contain its own default strictly -
 // tools/tune.mjs - and that is how a slider with a dead end gets noticed.)
 farCoast:[.75,8]}
// what to call each one in a menu, and what it does in a sentence a person can act on
export const TUNE_LABEL={
 relief:['Terrain relief','0 is flat ground, 1 is the world as shipped, 2 is twice the hills'],
 roadFlat:['Road levelling','0 lays roads on the land as it lies, 1 as shipped, 2 benches them harder'],
 traffic:['Traffic density','how many cars the streets carry'],
 props:['Parked cars','how thickly the kerbs are lined with parked cars'],
 seeThroughFloor:['See-through starts at','metres above your car before anything may fade. Raise it and more of what is in front of you stays solid'],
 seeThroughMin:['Only fade things taller than','metres a building, tree or wall must stand before it is allowed to go see-through at all'],
 startZoom:['Starting camera zoom','the zoom a run begins at and the one the reset button returns to. Below 1 starts you further out'],
 speedZoom:['Zoom out with speed','how far the camera pulls back as you approach your car\'s top speed. 0.2 is a fifth further out flat out; 0 holds it still'],
 sparks:['Sparks, spray and smoke','how much a car throws when it grinds along something, drives through standing water, or leaves a drift hanging in the street - 0 is none of it, 1 as shipped, 2 twice as much'],
 blastCubes:['Explosion cubes','how many cubes an explosion is built of - 0 is none at all, 1 as shipped, 2 is twice as many. Turn it down if explosions cost you frames'],
 catchUp:['Catch-up after a hitch','how many frames of world time the game replays after one slow frame. Lower is smoother afterwards - the hitch stays one frame instead of dragging four behind it; higher keeps the world exactly on real time'],
 chunkRate:['World built per frame','how many chunks of world may be generated in one frame. Lower spreads the row that arrives every 48 m over more frames; higher brings it in sooner'],
 reliefRows:['Distant relief per frame','how many rows of the far-off land are rebuilt in one frame when it recentres. Lower spreads the rebuild over more frames; nothing on screen changes either way'],
 farCoast:['Full physics out to','how far past the edge of the picture a car keeps its full physics, as a multiple of how far this view draws. Cars beyond it still drive their routes, they just stop paying for suspension and collision nobody can see. Turn it up to step every car in the world exactly as before'],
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
 // Robert: "make sky scrapers a checkbox so i can disable them in the world generation if i wanted
 // too." Off, Downtown is built without them - the blocks that would have been towers become
 // ordinary city blocks, rather than towers that are merely not drawn. That includes the named one
 // the tower mission uses, because a mission that sends you to a building that is not there is
 // worse than no mission; city/metro.js skips it when the switch is off.
 skyscrapers:true,  // the Downtown towers, Meridian Tower among them (city/world.js landmark)
 // Robert: "i wanna mess around and see what the play might feel like without being obstructed by
 // things that need to be transparent." Off, no tree tall enough to hide a car is planted at all -
 // one filter on the door every chunk's items come through (city/world.js), not a flag in each of
 // the dozen files that plant trees.
 bigTrees:true,     // trees tall enough to hide you: off, they are never planted (city/world.js)
 // Robert asked for a checkbox for the boost. Off, no car has a turbo at all: the bar does not
 // fill, the button does nothing and the strip that shows it is not drawn - a gauge for something
 // that cannot happen is worse than no gauge. It is one gate on the command (city/main.js), not a
 // flag in the physics, so a car that is already boosting when it is switched off coasts down
 // through its own drain rather than stopping dead.
 boost:true,        // the turbo: off, no car has one (city/main.js, city/physics.js)
 // Robert, with a photograph of a 120 m white slope in Cathedral Woods: "add a checkbox for huge
 // mountains like this". That is the SNOW biome's amplitude - 78 m against 38 for the next tallest
 // and 5 for the city - so off, no biome rises further than the second tallest already does. It is
 // written as a cap rather than as "snow becomes 38" so that a biome added later cannot quietly
 // out-climb the switch, which is the rule about never writing a rule for one thing.
 bigMountains:true, // off, the land is capped at the second-tallest biome's relief (city/terrain.js)
}
const SWITCH_DEFAULTS={...SWITCH}
export const SWITCH_LABEL={
 overpass:['Highway overpasses','the elevated road that crosses the world, its ramps and its benches'],
 aliens:['Aliens','the UFO that comes down at the top wanted levels, its tractor beam and its laser'],
 escape:['Losing the cops','off, a manhunt can never be shaken: they keep hunting until you are busted'],
 skyscrapers:['Skyscrapers','off, Downtown is built without its towers - ordinary blocks stand where they would have been'],
 bigTrees:['Big trees','off, no tree tall enough to hide your car is planted anywhere - the small ones stay'],
 bigMountains:['Huge mountains','off, no part of the world rises higher than ordinary hill country - the alpine snow country becomes rolling instead of towering'],
 boost:['Turbo boost','off, no car has a turbo: the bar is gone, the button does nothing, and nothing on screen offers it'],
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
