import {shelter} from './escape.js'
import {VOLCS,DESERTS,CANDIES,SNOWS,MILS,MEDS,WINDS,BAMBOOS} from './world.js'
import {profile} from './feel.js'
import {U,V} from './models.js'

// Relative strength of the half-order rumble, firing pulse, paired second,
// third and upper harmonics. Keep the same oscillators through a car swap.
const timbres={
 hatch:[.55,.88,1.2,1.48,1.12],
 eight:[1.7,1.1,.65,1.42,.56],
 truck:[1.6,1.25,.82,.65,.45],
 race:[.54,.85,1.44,.72,1.39],
 bike:[.52,.78,1.08,1.72,1.2],
 road:[1,1,1,1,1]
}
const families={mini:'hatch',buggy:'hatch',muscle:'eight',pickup:'truck',van:'truck',truck:'truck',suv:'truck',sport:'race',bike:'bike'}
const custom={finch:['hatch',1.09,.36],dune:['truck',.94,.8],sable:['eight',.92,1],arrow:['race',1.22,.1]}
const voices=new Map()
export function engine(p,model){
 if(voices.has(p))return voices.get(p)
 const base=profile(p),[family,pitch,lope]=custom[model]||[families[p.kind]||'road',1,p.mass>2?.65:.24]
 const voice={tone:base.tone*pitch,bass:base.bass,lope,bands:timbres[family]}
 voices.set(p,voice)
 return voice
}

const clamp=x=>Math.max(0,Math.min(1,x))
// Positive closing speed raises the pitch. Project onto screen right,
// which rotates with the listener only in the perspective views.
export const stereo=(x,y,heading)=>(heading==null?U*x+V*y:Math.cos(heading)*x-Math.sin(heading)*y)/Math.hypot(x,y,2)
export function passing(p,a,heading){
 const x=a.x-p.x,y=a.y-p.y,z=(a.G||0)+(a.z||0)-(p.G||0)-(p.z||0)
 const r=Math.hypot(x,y,z,2)
 if(r>=42||Math.abs(z)>7||a.v<1||a.parked||a.hp<=0)return null
 const closing=((p.vx-a.vx)*x+(p.vy-a.vy)*y)/r
 const pan=stereo(x,y,heading)
 const hz=(63+Math.min(33,a.v)*4.3)*engine(a.p,a.model).tone
 return {pan,hz:hz*340/(340-Math.max(-95,Math.min(95,closing))),gain:(1-r/42)**2*(.032+.038*clamp(a.v/18))}
}

// What a country sounds like when nobody has tuned the region by hand. Band centre, wind level, gust
// period, resonance - the same four numbers as the table below, which overrides this where it names a
// region. Derived from the group lists in world.js rather than from a list of region names here, so a
// region added tomorrow has a voice without anybody remembering to give it one.
const WATERY=['Open ocean','Lake','The Sound','Frozen lake','Bluewater Bay','Whale Sound','Breakwater']
const WOODED=['Pine forest','Oak wood','Cathedral Woods','Redwood Hollow','Snowy pines','Giant Fern Park','Lollipop forest']
export function country(z){
 if(WATERY.includes(z))return [330,.14,7.2,1.25]        // surf, long and low
 if(VOLCS.includes(z))return [240,.135,8.4,2.3]         // a roar off the rock, slow and resonant
 if(DESERTS.includes(z))return [720,.115,5.6,1.45]      // dry wind over open sand
 if(SNOWS.includes(z))return [1180,.095,6.1,.82]        // thin, muffled, high
 if(CANDIES.includes(z))return [1880,.062,3.9,.92]      // light and sugary, barely there
 if(MILS.includes(z))return [560,.1,5,1.08]             // flat open ground, nothing to break it
 if(WOODED.includes(z))return [1560,.088,3.6,.95]       // leaves
 if(WINDS.includes(z))return [840,.105,4.4,1.15]        // the windmill country, which is named for it
 if(MEDS.includes(z))return [980,.075,4.6,1]            // fields and a river
 // Cane. A bamboo wood is the loudest quiet place there is - the culms knock against each other in
 // any wind at all - so it is pitched high like the other woods but with a shorter gust and more
 // level than leaves get, because what is moving is wood and not foliage.
 if(BAMBOOS.includes(z))return [1420,.102,3.1,1.1]
 return [620,.055,4.8,1.05]                             // somewhere out of the wind, but not airless
}

// Band centre, wind level, gust period, resonance. Shorter gusts in the
// pass, leaf rustle in the orchard, a narrow whistle in the salt basin.
const air={
 'Downtown':[245,.14,8,.9],
 'Freight yards':[170,.19,9,2],
 'Sunset Strip':[410,.093,5,1],
 'Old town':[325,.081,6,1.1],
 'The Heights':[785,.113,3.8,1.8],
 'Pine forest':[1250,.094,4.6,.82],
 'Orchards':[2010,.062,5,.78],
 'Dry lake':[920,.13,5.7,3],
 'Bluewater Bay':[620,.093,5.1,1.6],
 'Breakwater':[730,.14,3.7,1.3],
 'Port Luma':[380,.115,6.1,1.2],
 'Peach Hollow':[2350,.058,4.2,.85],
 'Vermilion Narrows':[360,.22,2.8,2.8],
 'Starfall Basin':[1060,.112,6.4,7],
 'Windward Downs':[690,.16,4,1.7],
 'Cedar Pass':[450,.17,2.5,2],
 'Cathedral Woods':[1820,.064,5.3,1],
 'Glasswater Falls':[1530,.13,7,.65],
 'Heron Summit':[810,.18,3,3],
 // THE BAMBOO FOREST, tuned per zone rather than left on the country voice above, because its five
 // zones are five different acoustics and that is most of what makes them read as five places.
 'Bamboo grove':[1680,.118,2.6,.9],         // the clack of culms: highest and busiest in the world
 'Misty terraces':[760,.062,6.2,1.15],      // open water on an open hillside - low, slow, still
 'Tea village':[520,.058,5.8,1.3],          // a yard between buildings, which is where the echo is
 'Karst pillars':[690,.152,3.4,2.6],        // wind round bare rock towers: gusty and resonant
 'Stone bridge river':[610,.082,5,1.45]     // water between stone quays
}
export function scene(g,p){
 const cover=shelter(g.world,p),zone=g.world.at(p.x,p.y)?.zone
 const echo=cover==='Tunnel'?1:cover==='Garage'?.42:zone==='Vermilion Narrows'?.2:0
 const [hz,level,period,q]=air[zone]||country(zone)
 const t=g.t/period,gust=.68+.21*Math.sin(t*6.28)+.11*Math.cos(t*3.8)
 const city=zone==='Downtown'||zone==='Freight yards'||zone==='Old town'
 const activity=city?1-.57*(g.night||0):1
 const gain=cover?0:activity*level*gust*(1-.55*clamp((p.v||0)/32))*(1-.38*clamp(g.level/3))
 return {echo,hz:hz*(.87+.22*gust),gain,q}
}
