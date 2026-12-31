// THE DEVELOPER'S KNOBS, AND THE TWO WAYS A TUNING LAYER LIES.
//
// Robert: "add a menu where i can edit certain things about the worlds generation ... this will
// give me more control as a developer."
//
// A knob can be wrong in exactly two directions and both are silent:
//
//   1. ITS DEFAULT IS NOT THE GAME. If 1 is a hair away from the untuned build, the world everyone
//      plays has quietly forked, and every figure in GEOGRAPHY.md is about a world that no longer
//      exists. This is the one that would never be noticed by playing.
//   2. IT DOES NOTHING. A slider wired to a variable nothing reads moves, shows a number, and
//      changes the world not at all - and it looks exactly like a slider that works.
//
// So: every default is compared against values measured from the shipped build and frozen here,
// and every knob has to MOVE the world when it is turned.
import assert from 'node:assert/strict'
import {TUNE,TUNE_KIND,TUNE_RANGE,TUNE_LABEL,setTune,resetTune,tuneDefaults,worldTuned} from '../city/tune.js'
import {ground} from '../city/terrain.js'
import {generate} from '../city/world.js'
import {readFileSync} from 'node:fs'

const SEED=413
// The last one is chosen, not arbitrary: ROAD LEVELLING only moves the world where land slopes
// across a road, and the first six are all flat enough that turning it to 0 changed nothing. A
// knob measured only where it cannot act is a knob this check would call dead.
const spots=[[620,430],[900,1200],[-400,-300],[2056,16],[120,-840],[-1200,640],[960,1032]]
const land=()=>spots.map(([x,y])=>+ground(SEED,x,y).toFixed(6))
const parked=()=>{let n=0;for(let i=0;i<6;i++)for(let j=0;j<6;j++)n+=generate(SEED,i,j).items.filter(o=>o.type==='curbCar').length;return n}

resetTune()
assert(!worldTuned(),'tuned() says the world is tuned when nothing has been touched')

// 1. EVERY DEFAULT IS 1, and 1 is the shipped world. These heights were measured on the build
//    before tune.js existed; if a knob's neutral value drifts, or a multiplier is applied where it
//    should not be, they move.
const D=tuneDefaults()
// TWO KINDS OF KNOB, TWO LAWS, and conflating them is how a tuning layer forks the game quietly.
//
// A 'world' knob is a multiplier on world GENERATION: its default is 1, 1 is the shipped world to
// the last bit, and turning it must move the ground. A 'view' knob is a measurement in METRES of
// how the world is DRAWN - "fade nothing below 1.6 m above the car" - so a default of 1 would be
// meaningless and moving it must NOT move the ground at all. Every knob must say which it is, or
// it gets neither set of guarantees and nobody notices.
for(const k of Object.keys(D)){
 const kind=TUNE_KIND[k]
 assert(kind==='world'||kind==='view','"'+k+'" does not say in TUNE_KIND whether it is a world knob '
  +'or a view knob, so neither law below can be applied to it')
 if(kind==='world')assert.equal(D[k],1,'the default for world knob "'+k+'" is '+D[k]+', not 1')
}
const WORLD=Object.keys(D).filter(k=>TUNE_KIND[k]==='world')
const VIEW=Object.keys(D).filter(k=>TUNE_KIND[k]==='view')
assert(VIEW.length,'no view knobs at all - if they have been removed, remove their law with them')
// These are not numbers I typed from a screen: they were taken from the COMMITTED build, exported
// read-only with `git archive HEAD`, and compared against this one at the defaults. Max difference
// across the six: 0.00e+0 - bit identical. If a neutral setting ever stops being free, they move.
// RE-TAKEN after the carriageway was widened from 13.2 m to 19.8 m. Four of the seven moved - the
// earthworks are benched to the road, so a wider road grades more ground, and 620,430 went 6.9566
// to 6.9594. That is the world changing on purpose, not a knob leaking: this array's job is to say
// "the neutral setting is the committed build", so after a deliberate change it is re-measured
// FROM the committed build (git archive HEAD into a clean tree, ask terrain.js) rather than typed
// off a screen or nudged until the check passes.
// RE-TAKEN again after the terrain work of Dec 30 (the shore mask's water list, the oasis's own water
// and the canyon's geometry - see PROGRESS-LOOP.md). ONE of the seven moved, by one part in ten million:
// 960,1032 went 10.469148 to 10.469147. Taken the way the paragraph above says, from `git archive HEAD`
// into a clean tree, not nudged until the check passed.
// RE-TAKEN again after the shoreline work of Dec 30-31 (the sound's own rectangle, the still waters'
// inset derived from the built platform, and the shore mask's ring field made a real distance - see
// PROGRESS-LOOP.md and tools/shoreline.mjs). THREE of the seven moved and every one of them moved UP,
// which is the direction that work had to move them: a Chebyshev ring COUNT under-states how far the
// water is, so the mask had been pulling the land down too hard near every water in the world.
// -400,-300 went 12.498949 -> 12.499116 (a sixth of a millimetre, three chunks of ring away from any
// water), -1200,640 went 13.611219 -> 14.187339 and 960,1032 went 10.469147 -> 11.225247. Taken the
// way the paragraph above says, from the tree that is being committed, not nudged until this passed.
// RE-TAKEN again after the airfield siting work of Dec 31 (city/world.js `airfieldSite`: an airfield
// is only named where all nine chunks of its 3 x 3 area are the airfield's, and the three-in-four hash
// is gone with it - see PROGRESS-LOOP.md). ONE of the seven moved, and it is the only one of them with
// an airfield in reach: -1200,640 went 14.187339 -> 13.952079. The spot itself is Dry lake in both
// builds and nothing on its own chunk changed; the area three chunks south stopped being an airfield
// (the bay runs down its west column) and the area three chunks east became one, so the basin that
// reaches 136 m from a field's centre moved. Taken from `git archive HEAD` into a clean tree, as the
// paragraph above requires, not from the working copy and not nudged until this passed.
const SHIPPED=[6.959399,0.684023,12.499116,58.510098,0.000000,13.952079,11.225247]
const now=land()
now.forEach((v,i)=>assert(Math.abs(v-SHIPPED[i])<1e-9,
 'at the defaults the ground at '+spots[i]+' is '+v+', and the build this was measured from says '
 +SHIPPED[i]+' - the neutral setting is not the shipped world any more'))

// 1b. AND THE NEUTRAL SETTING IS FREE BY CONSTRUCTION, not by luck. Multiplying by 1 is an
//     identity; `Math.min(1, on*1)` is one only because `on` is itself 0..1, which is worth saying
//     out loud because it is the line that would stop being free if `on` ever grew past 1.
{
 const t=readFileSync(new URL('../city/terrain.js',import.meta.url),'utf8')
 assert(/\*TUNE\.relief/.test(t),'terrain.js does not apply TUNE.relief - the slider is dead')
 assert(/Math\.min\(1,on\*TUNE\.roadFlat\)/.test(t.replace(/\s+/g,'')),
  'the road-levelling knob is applied in some other way than min(1, on*roadFlat) - check by hand '
  +'that its neutral setting is still exactly the shipped world')
 const al=readFileSync(new URL('../city/alignment.js',import.meta.url),'utf8')
 assert(/lift\*TUNE\.roadFlat/.test(al.replace(/\s+/g,'')),
  'the road-levelling knob no longer scales the EARTHWORK, which is most of what it means - on the '
  +'water-mask bench alone its whole range moves the ground by 0.278 m')
}

// 2. EVERY KNOB MOVES THE WORLD. A slider wired to nothing is the whole failure mode.
const moved={}
for(const k of WORLD){
 const [lo,hi]=TUNE_RANGE[k]
 assert(lo<1&&hi>1,'"'+k+'" ranges '+lo+'..'+hi+', which does not have its own default inside it')
 const before=k==='props'?[parked()]:land()
 setTune(k,k==='traffic'?hi:lo)
 const after=k==='props'?[parked()]:k==='traffic'?before:land()
 if(k!=='traffic')assert(JSON.stringify(after)!==JSON.stringify(before),
  'turning "'+k+'" to '+(k==='props'?lo:lo)+' changed nothing at all - the slider is wired to a '
  +'variable nothing reads')
 moved[k]=true
 resetTune()
 const back=k==='props'?[parked()]:land()
 assert.deepEqual(back,before,'"'+k+'" does not come back: resetting it left the world different')
}

// traffic is read per frame by the spawner rather than baked into the world, so it is read for
// rather than sampled - the same rule the other call-site checks in this repo use
{
 const t=readFileSync(new URL('../city/traffic.js',import.meta.url),'utf8')
 assert(/\*TUNE\.traffic/.test(t),'city/traffic.js does not use TUNE.traffic - the slider is dead')
}

// 2b. A VIEW KNOB MOVES THE PICTURE AND NOT THE WORLD. Two halves, and the second is the one that
//     matters: a knob about how the world is DRAWN must leave the ground where it is, or it is a
//     world knob wearing the wrong label and every measurement in GEOGRAPHY.md is about a world
//     that depends on a camera setting.
for(const k of VIEW){
 const [lo,hi]=TUNE_RANGE[k]
 assert(lo<D[k]&&hi>D[k],'"'+k+'" ranges '+lo+'..'+hi+', which does not have its own default ('+D[k]+') inside it')
 const before=land()
 setTune(k,lo)
 assert.deepEqual(land(),before,'turning view knob "'+k+'" to '+lo+' MOVED THE GROUND. It is a '
  +'world knob, not a view knob - say so in TUNE_KIND, or stop reading it in world generation')
 setTune(k,hi)
 assert.deepEqual(land(),before,'view knob "'+k+'" at '+hi+' moved the ground')
 resetTune()
}
// ...and it has to be read by the thing that draws, or it is a slider wired to nothing. Which file
// reads it is not fixed here - only that SOME drawing file does, by name, outside tune.js itself.
{
 const drawn=['third.js','scene.js','main.js','cockpit.js','models.js']
  .map(f=>{try{return readFileSync(new URL('../city/'+f,import.meta.url),'utf8')}catch{return ''}}).join('\n')
 for(const k of VIEW)assert(drawn.includes(k),'nothing that draws reads view knob "'+k+'" - it is a '
  +'slider wired to a variable no renderer has ever looked at')
}

// 3. CLAMPED, so a typed-in value cannot build a world nobody can drive on.
for(const k of Object.keys(TUNE)){
 const [lo,hi]=TUNE_RANGE[k]
 assert.equal(setTune(k,-99),lo,'"'+k+'" is not clamped below')
 assert.equal(setTune(k,999),hi,'"'+k+'" is not clamped above')
 setTune(k,'nonsense');assert(Number.isFinite(TUNE[k]),'"'+k+'" accepted nonsense and is now '+TUNE[k])
 resetTune()
}

// 3b. AND THEY SURVIVE A RELOAD. A developer's menu that forgets its four sliders every time the page
//     reloads is one you cannot work with.
{
 const main=readFileSync(new URL('../city/main.js',import.meta.url),'utf8').replace(/\s+/g,'')
 assert(/prefs\.tune=\{\.\.\.TUNE\}/.test(main),'save() no longer writes the knobs, so they are lost on reload')
 assert(/consttune?=?prefs\.tune|constt=prefs\.tune/.test(main),'nothing reads the knobs back at startup')
 assert(/rebuild\(\);save\(\)/.test(main),'moving a knob no longer saves it')
}

// 4. EVERY KNOB IS IN THE MENU, and the menu builds itself from the table - so one added here
//    appears without anybody remembering, and one removed cannot leave a slider behind.
for(const k of Object.keys(TUNE)){
 assert(Array.isArray(TUNE_LABEL[k])&&TUNE_LABEL[k][0]&&TUNE_LABEL[k][1],
  '"'+k+'" has no name and sentence for the menu')
}
{
 const main=readFileSync(new URL('../city/main.js',import.meta.url),'utf8')
 assert(/for\(const k of Object\.keys\(TUNE\)\)/.test(main),
  'the menu no longer builds its rows from the TUNE table - a knob can now exist with no slider')
 assert(/world\.rebuild\(/.test(main),'the menu does not rebuild the world when a knob moves - half '
  +'the chunks would be the old world and they meet at a cliff')
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8')
 assert(/id="tuneRows"/.test(html)&&/id="tuneReset"/.test(html),'the settings dialog has no world-generation section')
}

resetTune()
console.log('tune: '+Object.keys(TUNE).length+' knobs - '+WORLD.length+' world ('+WORLD.join(', ')+'), '
 +VIEW.length+' view ('+VIEW.join(', ')+'). Every world default 1 and the ground at '+spots.length+' places '
 +'matching the committed build exactly, every world knob moving the world when turned and coming back when '
 +'reset, every view knob leaving the ground alone and read by something that draws, all clamped, all in the menu')
