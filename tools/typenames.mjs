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
import {readFileSync} from 'fs'
import {World} from '../city/world.js'
import {vergeModel} from '../city/verge.js'
import {railModel} from '../city/rail.js'
import {canalModel} from '../city/canal.js'
import {tulipsModel} from '../city/tulips.js'
import {lavaBankModel} from '../city/lavabank.js'
import {riversideModel} from '../city/riverside.js'
import {streetProp} from '../city/curb.js'
import {landmark} from '../city/wilds.js'
import * as northCoast from '../city/scenic.js'
import {treesModel} from '../city/models-trees.js'
import {rockModel} from '../city/models-rock.js'
import {plantingModel} from '../city/models-planting.js'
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

const MODELS={vergeModel,railModel,canalModel,tulipsModel,lavaBankModel,riversideModel,
 streetProp,landmark,northCoastProp:northCoast.prop,
 // the per-category files the props are being moved into, so the renovation can be worked in
 // parallel (city/models-*.js, and tools/modelsplit.mjs). They join the chain exactly like the
 // others do, which means this check guards them exactly like the others - and that is the whole
 // reason the split is safe to do with several agents at once.
 treesModel,rockModel,plantingModel,streetlightsModel,signsModel,streetfurnitureModel,barriersModel,homesModel,shopsModel,towersModel,industrialModel,spansModel,pickupsModel,cargoModel,campModel,sweetsModel}

// a model that records nothing: all we want is the yes or no
const stub=()=>{const m={ox:0,oy:0,oz:0,box(){},line(){},poly(){},text(){},pose(){},
 tri(){},quad(){},cyl(){},geometry(){return null},texts:[]};return m}

// every type the world actually makes
const B=48,w=new World(413)
const types=new Set()
for(let i=-26;i<=26;i+=2)for(let j=-26;j<=26;j+=2){
 let c;try{w.stream(i*B,j*B,0);c=w.at(i*B,j*B)}catch(e){continue}
 for(const o of c?.items||[])if(o.type)types.add(o.type)
}
assert(types.size>25,'only '+types.size+' item types found - the sweep is wrong, not the game')

// The chain is not the whole story, and finding that out took a second attempt. The city's own market
// stall is not drawn by any chained model - it is drawn in the big body of prop() itself, which runs
// last and handles everything the chain declined. So asking only the chain says "no clash" while
// vergeModel and prop's body both answer to 'stall', which is EXACTLY the bug this check exists for.
// The body tests its types by name, so its names can simply be read.
const body=readFileSync(new URL('../city/models.js',import.meta.url),'utf8')
const MAIN=new Set([...body.matchAll(/(?:^|[^.\w])t==='([a-zA-Z][a-zA-Z0-9]*)'/g)].map(m=>m[1])
 .concat([...body.matchAll(/o\.type==='([a-zA-Z][a-zA-Z0-9]*)'/g)].map(m=>m[1])))
assert(MAIN.size>40,'only '+MAIN.size+' names read out of the main model body - the pattern is wrong')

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

console.log('typenames: '+types.size+' item types the world makes, '+Object.keys(MODELS).length
 +' model functions asked plus the main body of prop(); no new name is claimed twice'
 +' (known and recorded: '+[...KNOWN].join(', ')+')')
