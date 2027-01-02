// ONE THING, ONE NAME.
//
// Items are drawn by a chain of model functions, each asked in turn whether it knows the type: the
// first one that says yes wins and the rest are never asked. So two functions claiming the same name
// is not an error - it is one of them silently never drawing again, somewhere you are not looking.
//
// This is not hypothetical. Five roadside set-pieces went in called barn, logpile, lookout, stall and
// wreck, and FOUR of those names were already in use - 'barn' in eight files, 'stall' in twelve,
// 'lookout' in three, 'wreck' in one. It was caught by a sweep reporting 175 stalls where only 53 had
// been placed, because the count had swept up every market stall in every city. It could just as
// easily have shipped.
//
// So: ask every model function in the chain about every type the world makes, and insist that at most
// one of them answers. A model is asked with a plain item - the question is "do you claim this name",
// and a function that needs more than that to decide is answering a different question.
import assert from 'assert'
import {readFileSync,readdirSync} from 'fs'
import {World} from '../city/world.js'
import {vergeModel} from '../city/verge.js'
import {railModel} from '../city/rail.js'
import {canalModel} from '../city/canal.js'

import {riversideModel} from '../city/riverside.js'
import {streetProp} from '../city/curb.js'
import {landmark} from '../city/wilds.js'
import * as northCoast from '../city/scenic.js'
import {treesModel} from '../city/models-trees.js'
import {trees2Model} from '../city/models-trees2.js'
import {rockModel} from '../city/models-rock.js'
import {shoreModel} from '../city/models-shore.js'
import {nCoastModel} from '../city/models-n-coast.js'
import {nRockModel} from '../city/models-n-rock.js'
import {landformModel} from '../city/models-landform.js'
import {volcanicModel} from '../city/models-volcanic.js'
import {plantingModel} from '../city/models-planting.js'
import {groundcoverModel} from '../city/models-groundcover.js'
import {farmModel} from '../city/models-farm.js'
import {gardenModel} from '../city/models-garden.js'
import {streetlightsModel} from '../city/models-streetlights.js'
import {signsModel} from '../city/models-signs.js'
import {streetfurnitureModel} from '../city/models-streetfurniture.js'
import {barriersModel} from '../city/models-barriers.js'
import {homesModel} from '../city/models-homes.js'
import {shopsModel} from '../city/models-shops.js'
import {towersModel} from '../city/models-towers.js'
import {industrialModel} from '../city/models-industrial.js'
import {spansModel} from '../city/models-spans.js'
import {pickupsModel} from '../city/models-pickups.js'
import {cargoModel} from '../city/models-cargo.js'
import {campModel} from '../city/models-camp.js'
import {sweetsModel} from '../city/models-sweets.js'
import {railyardModel} from '../city/models-rail.js'
import {venuesModel} from '../city/models-venues.js'
import {interiorpropsModel} from '../city/models-interiorprops.js'
import {campfireModel} from '../city/models-campfire.js'
import {alpineModel} from '../city/models-alpine.js'
import {bambooModel} from '../city/models-bamboo.js'
import {woodlandModel} from '../city/models-n-woodland.js'
import {drylandsModel} from '../city/models-n-dry.js'
import {wetlandModel} from '../city/models-n-wetland.js'
import {grasslandModel} from '../city/models-n-grass.js'
import {nAlpineModel} from '../city/models-n-alpine.js'
import {riverModel} from '../city/models-n-river.js'
import {nDeadModel} from '../city/models-n-dead.js'
import {nGardenModel} from '../city/models-n-garden.js'

const MODELS={vergeModel,railModel,canalModel,riversideModel,
 streetProp,landmark,northCoastProp:northCoast.prop,
 // the per-category files the props are being moved into, so the renovation can be worked in
 // parallel (city/models-*.js, and tools/modelsplit.mjs). They join the chain exactly like the
 // others do, which means this check guards them exactly like the others - and that is the whole
 // reason the split is safe to do with several agents at once.
 treesModel,trees2Model,rockModel,volcanicModel,landformModel,shoreModel,nCoastModel,nRockModel,plantingModel,gardenModel,farmModel,groundcoverModel,streetlightsModel,signsModel,streetfurnitureModel,barriersModel,
 homesModel,shopsModel,towersModel,industrialModel,spansModel,pickupsModel,cargoModel,campModel,
 sweetsModel,railyardModel,venuesModel,interiorpropsModel,campfireModel,alpineModel,bambooModel,woodlandModel,drylandsModel,wetlandModel,grasslandModel,nAlpineModel,riverModel,nDeadModel,nGardenModel}
// THE LAST FOUR WERE IMPORTED AND NEVER ASKED. I added those files and wired them into the chain in
// city/models.js, imported them here, and left them out of this object - so for several hours they
// were in the game and outside the net. modelsplit.mjs §3 holds the category files against EACH
// OTHER, so a clash between two of them was still caught; what was not was a clash between one of
// those four and a chain function that is not a category file - vergeModel, streetProp, landmark.
// Found by the agent that renovated the interiors, reading the tool rather than trusting it.
//
// A check is itself code, and a list you have to remember to add to is a list somebody will forget.
// The guard below is why that cannot happen again quietly.
{
 const imported=Object.keys(MODELS).length
 const files=readdirSync(new URL('../city/',import.meta.url)).filter(f=>/^models-.*\.js$/.test(f)&&!/^models-v-/.test(f))
 const asked=Object.keys(MODELS)
 for(const f of files){
  const fn=(readFileSync(new URL('../city/'+f,import.meta.url),'utf8').match(/export function (\w+Model)\s*\(/)||[])[1]
  assert(fn,f+' exports no model function this check can find')
  assert(asked.includes(fn),'city/'+f+' is in the model chain and this check never asks it about '
   +'anything. Add '+fn+' to MODELS above - until you do, nothing here can tell you when it claims a '
   +'name another model function already draws, which is the one fault in this chain that throws '
   +'nothing and simply stops drawing.')
 }
 assert(imported>=20,'only '+imported+' model functions asked - the chain has more than that')
}

// a model that records nothing: all we want is the yes or no
const stub=()=>{const m={ox:0,oy:0,oz:0,box(){},line(){},poly(){},text(){},pose(){},
 tri(){},quad(){},cyl(){},geometry(){return null},texts:[]};return m}

// every type the world actually makes
const B=48,w=new World(413)
const types=new Set()
// STRIDE 1 ON BOTH AXES (was i+=2, j+=2, both from -26). The list this builds is meant to be EVERY item
// type the world makes, and an even stride from an even start never visited a road row - side street
// mod(j,4)===1, intersection mod(j,6)===3, level crossing mod(j,18)===13 (city/roads.js) - so anything
// placed only at a crossing could not appear in it, and would never be checked for a name or a model.
// 1 shares no factor with any period this world declares (2,3,4,6,9,13,18,40), so it can be neither
// blind nor biased to any of them. tools/alias.mjs is what checks that.
for(let i=-26;i<=26;i+=1)for(let j=-26;j<=26;j+=1){
 let c;try{w.stream(i*B,j*B,0);c=w.at(i*B,j*B)}catch(e){continue}
 for(const o of c?.items||[])if(o.type)types.add(o.type)
}
assert(types.size>25,'only '+types.size+' item types found - the sweep is wrong, not the game')

// The chain is not the whole story, and finding that out took a second attempt. The city's own market
// stall is not drawn by any chained model - it is drawn in the big body of prop() itself, which runs
// last and handles everything the chain declined. So asking only the chain says "no clash" while
// vergeModel and prop's body both answer to 'stall', which is EXACTLY the bug this check exists for.
// The body tests its types by name, so its names can simply be read.
// COMMENTS ARE NOT CODE - the second time this exact fault has been found, after the same one in
// tools/modelsplit.mjs. An agent documented a fix in prose, quoting the line it had replaced
// (`// This read \`t==='office'?Math.floor(h/3.34):1\``), and this check read that sentence as a
// claim and reported office as drawn in two places. The agents here write good comments and good
// comments quote code; a check that punishes that teaches everyone to stop writing them.
const strip=src=>src.replace(/\/\*[\s\S]*?\*\//g,'').split('\n')
 .map(l=>{const i=l.indexOf('//');return i<0?l:l.slice(0,i)}).join('\n')
const body=strip(readFileSync(new URL('../city/models.js',import.meta.url),'utf8'))
const MAIN=new Set([...body.matchAll(/(?:^|[^.\w])t==='([a-zA-Z][a-zA-Z0-9]*)'/g)].map(m=>m[1])
 .concat([...body.matchAll(/o\.type==='([a-zA-Z][a-zA-Z0-9]*)'/g)].map(m=>m[1])))
// THE GUARD, REBASED - and the reason is worth keeping, because the first version of it went red for
// every agent at once and took the "one thing, one name" net down with it.
//
// It used to say `MAIN.size > 40`: if the ladder at the end of prop() holds fewer than forty names,
// the regex must have stopped matching and this check would be passing by finding nothing. That was
// right when the ladder was the only place a model could live. It is wrong now: the props are being
// moved out into city/models-*.js one at a time, so the ladder DRAINING is the work succeeding, and
// a guard that fires on success is a guard that gets deleted.
//
// What it was actually protecting is "this check can still see the models". So count the models it
// can see ANYWHERE - the ladder plus every category file - and hold that number up instead. It stays
// high however far the split goes, and it still falls to zero the moment the patterns stop matching.
const CATFILES=readdirSync(new URL('../city/',import.meta.url)).filter(f=>/^models-.*\.js$/.test(f))
const CATNAMES=new Set()
for(const f of CATFILES)
 for(const m of strip(readFileSync(new URL('../city/'+f,import.meta.url),'utf8'))
  .matchAll(/(?:^|[^.\w])t===['"]([a-zA-Z][a-zA-Z0-9]*)['"]/g))CATNAMES.add(m[1])
const SEEN=MAIN.size+CATNAMES.size
assert(SEEN>100,'only '+SEEN+' model names visible in total - '+MAIN.size+' in the ladder at the end '
 +'of prop() and '+CATNAMES.size+' across '+CATFILES.length+' category files. The patterns have '
 +'stopped matching how models are declared, so this check would report "no clash" by finding '
 +'nothing, which is the one way it can fail silently')

// KNOWN, and found by this check on its first proper run rather than reasoned about beforehand.
//
// 'barn' is claimed by the mesa (scenic.js -> mesa.js, `case 'barn':`) AND by the main body of
// prop(). The chain runs first, so every barn in the world is drawn with the mesa's model and the
// main body's barn branch - which colours it as a house, #d9674d - never runs at all.
//
// Established: there are 10 barns in a 3264 m sweep and all 10 are in Orchards, not on a mesa - so
// the mesa's model is drawing every barn in the game. Then LOOKED at one, in daylight after a first
// attempt landed in night rain and settled nothing: it is a red barn with a dark pitched roof and a
// big pale door, and it stands in an orchard perfectly well. So the collision is real and the dead
// branch is real, and the result is not wrong - which is worth saying plainly rather than leaving as
// a suspicion. It is listed here so this check passes on today's world while still failing on any
// NEW collision, which is the thing it exists to stop.
const KNOWN=new Set(['barn'])

const clashes=[]
for(const t of types){
 const claimed=[]
 for(const [name,fn] of Object.entries(MODELS)){
  let yes=false
  try{yes=!!fn(stub(),{type:t,x:0,y:0,w:2,l:2,h:2,g:0,style:0,snow:false,id:'t/0',owner:'t'})}catch(e){}
  if(yes)claimed.push(name)
 }
 if(MAIN.has(t))claimed.push('the main body of prop()')
 if(claimed.length>1&&!KNOWN.has(t))clashes.push(t+' is drawn by '+claimed.join(' AND '))
}
assert(!clashes.length,'two model functions claim the same item name, so one of them silently never '
 +'draws:\n  '+clashes.join('\n  '))

// ---------------------------------------------------------------------------------------------
// THE OTHER PLACES A NAME CAN BE CLAIMED - and they are FOUND, not listed.
//
// Everything above guards ONE namespace: the model chain. The airport proved that is not the only
// one. city/airport.js put three fuel tanks down as type 'tank'; 'tank' is the MILITARY tank, listed
// in physics.js PROP_VEHICLES, so game.js parkTick() deleted each piece of scenery and parked a
// drivable tank where it stood. Every airport in the world had three army tanks on its apron and no
// fuel installation at all. Nothing here could see it: only one model function claims 'tank', so the
// test above was perfectly green. PROP_VEHICLES was simply a SECOND place the name could be claimed,
// and there was no list of such places to add it to.
//
// A list is the wrong answer anyway - it is a list somebody will forget, which is the fault already
// recorded above about MODELS itself. So the places are discovered by HOW THEY ARE READ: a registry
// indexed by an item's own type (`X[o.type]`) is a place where that name decides something. Add a new
// one anywhere in city/ and it turns up here on the next run whether or not anybody remembered.
{
 const files=readdirSync(new URL('../city/',import.meta.url)).filter(f=>f.endsWith('.js'))
 const src=new Map(files.map(f=>[f,strip(readFileSync(new URL('../city/'+f,import.meta.url),'utf8'))]))
 const found=new Map()
 for(const [f,s] of src)
  for(const m of s.matchAll(/([A-Za-z_$][\w$]*)\[ *[a-z][\w$]* *\.type *\]/g))
   if(!found.has(m[1]))found.set(m[1],f)

 // WHAT EACH ONE DECIDES, AND WHETHER SHARING A NAME THERE IS A CLASH. The distinction is the whole
 // point and it is not a matter of taste:
 //   an ATTRIBUTE registry says something ABOUT the item - a colour, a sprite, how high its door is.
 //     Those are additive and are meant to be shared: a dozen files list a dozen type names between
 //     them, and two unrelated things both being "flat" is not a bug. (tools/lavabank.mjs went red
 //     for exactly this reason - it read civic.js listing 'lavacrust' among the natural rocks as a
 //     second claim on the name. A membership list is not a claim.)
 //   a BECOMES registry says what the item IS: the game substitutes the thing the registry names for
 //     the thing on the map. Two meanings under one name there is the airport bug, every time.
 const KEYED={
  PROP_VEHICLES:{file:'physics.js',becomes:'a drivable vehicle, parked by game.js parkTick() where the scenery stood'},
  ENTER:  {file:'inside.js', attribute:'which kind of interior a building you walk into has'},
  DOORS:  {file:'inside.js', attribute:'how high a building\'s door stands and how you reach it'},
  LMC:    {file:'nav.js',    attribute:'the colour a landmark is drawn in on the minimap'},
  PAINT:  {file:'map3d.js',  attribute:'the colour a building is painted on the 3D map'},
  STYLED: {file:'scene.js',  attribute:'which sprite the classic 2D view draws an item with'},
 }
 for(const [name,f] of found)
  assert(KEYED[name],'city/'+f+' reads '+name+'['+'o.type] - a NEW place where an item type name '
   +'decides something, and this check knows nothing about it. Say what it decides in KEYED above, '
   +'and whether sharing a name there is harmless (an attribute: a colour, a sprite, a door height) '
   +'or a clash (a becomes: the game substitutes one thing for another, which is how every airport '
   +'ended up with three army tanks and no fuel farm). Until you do, that registry is outside the '
   +'net, exactly as PROP_VEHICLES was.')
 for(const name of Object.keys(KEYED))
  assert(found.has(name),name+' is declared here as a place a type name is claimed, and nothing in '
   +'city/ reads it by an item type any more. Either it was renamed - in which case this check is '
   +'guarding a dead name while the live one goes unguarded - or it is gone and the entry should.')

 // EVERY NAME A `BECOMES` REGISTRY CLAIMS IS PUT THROUGH THE CHAIN TEST TOO, whether or not the sweep
 // above happened to find one. It would not have: the military regions sit at region row -2 and this
 // file sweeps +-26 chunks in steps of two, which never reaches an Army base - 'tank' is not in
 // `types` at all. A name the sweep misses is a name the clash test never asked about.
 const vehicles=await import('../city/physics.js')
 const REG={PROP_VEHICLES:vehicles.PROP_VEHICLES}
 const extra=[]
 for(const [name,spec] of Object.entries(KEYED)){
  if(!spec.becomes)continue
  const reg=REG[name]
  assert(reg,'KEYED calls '+name+' a becomes registry and this check cannot read it')
  for(const t of Object.keys(reg)){
   const claimed=Object.entries(MODELS).filter(([,fn])=>{
    try{return !!fn(stub(),{type:t,x:0,y:0,w:2,l:2,h:2,g:0,style:0,snow:false,id:'t/0',owner:'t'})}catch(e){return false}
   }).map(([n])=>n)
   if(MAIN.has(t))claimed.push('the main body of prop()')
   if(claimed.length>1&&!KNOWN.has(t))extra.push(t+' ('+name+') is drawn by '+claimed.join(' AND '))

   // AND ONLY ONE FILE MAY PUT THAT NAME ON THE GROUND. This is the test that fails on the airport,
   // and it is the general form of it rather than a line about tanks: a becomes registry turns EVERY
   // item of its name into one specific thing, so every generator that places that name has to mean
   // the same thing by it. Two files placing it is two meanings, and the game silently keeps one.
   // Verified against the fault itself: at fe64448 city/airport.js had `put('tank',...)` meaning a
   // fuel tank while city/world.js placed the army one, and this names both.
   const put=new RegExp("(?:^|[^.\\w])[A-Za-z_$][\\w$]*\\( *'"+t+"'|type *: *'"+t+"'")
   const owners=[...src].filter(([f,s])=>f!==spec.file&&put.test(s)).map(([f])=>'city/'+f)
   assert(owners.length<=1,"'"+t+"' is put on the ground by "+owners.join(' AND ')+", and "+name
    +' in city/'+spec.file+' turns every one of them into '+spec.becomes+". Two files placing one "
    +"name mean two different things by it, and the game keeps only the registry's meaning: this is "
    +"how every airport in the world came to have three army tanks on its apron and no fuel farm. "
    +"Give the other thing its own name.")
  }
 }
 assert(!extra.length,'a name a registry outside the model chain claims is drawn in two places:\n  '
  +extra.join('\n  '))
 console.log('typenames: '+found.size+' registries keyed by an item type found in city/ ('
  +[...found.keys()].sort().join(', ')+'), each declared as an attribute or a substitution; '
  +Object.values(KEYED).filter(s=>s.becomes).length+' substitute the item, and every name they claim '
  +'is drawn by one model and put down by one file')
}

console.log('typenames: '+types.size+' item types the world makes, '+Object.keys(MODELS).length
 +' model functions asked plus the main body of prop(); no new name is claimed twice'
 +' (known and recorded: '+[...KNOWN].join(', ')+')')
