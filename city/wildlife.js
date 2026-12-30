// What you hear out of the window, other than the wind.
//
// city/acoustics.js already gives every region its own air - a band of filtered noise with gusts, a
// resonance, an echo in the tunnels. What it has no notion of is anything being alive. A pine forest
// and a dry lake sound like the same weather at different pitches, which is the one thing open country
// never does: the country is loud, and all of it is animals.
//
// So: a voice per place, and the place is quiet or not depending on the hour. Birds at dawn and through
// the morning, cicadas in the heat, crickets after dark, gulls on the coast at any hour, an owl now and
// then at night. Nothing here is a tune - it is a call every few seconds at a slightly different pitch
// each time, which is what makes it read as an animal rather than as a instrument.
//
// Pure: calls(zone, hour, beat, seed) returns the notes for that quarter-second, the same ones every
// time, so tools/wildlife.mjs can listen to a whole day without a browser.

// Each voice: how many quarter-seconds between calls, the pitch it sits at, how far it wanders, how
// long a call lasts, how loud, and the oscillator. Gain is kept well under the radio's, because this
// is the background and the moment you notice it as sound it has gone wrong.
const VOICES={
 bird:   {every:8,  hz:2300, spread:.26, len:.1,  gain:.028, type:'sine',     chirps:2},
 dawn:   {every:6,  hz:2750, spread:.33, len:.085,gain:.034, type:'sine',     chirps:3},
 cicada: {every:5,  hz:1750, spread:.06, len:.4,  gain:.016, type:'sawtooth', chirps:1},
 cricket:{every:4,  hz:3100, spread:.04, len:.045,gain:.013, type:'triangle', chirps:2},
 gull:   {every:17, hz:1250, spread:.19, len:.26, gain:.03,  type:'sawtooth', chirps:2},
 owl:    {every:41, hz:420,  spread:.05, len:.42, gain:.035, type:'sine',     chirps:2},
 frog:   {every:9,  hz:330,  spread:.08, len:.13, gain:.022, type:'square',   chirps:1}
}
export const KINDS=Object.keys(VOICES)

// What lives where. The same regions acoustics.js gives air to, so the two agree about what a place is;
// anything not named falls back on open country, which is birds by day and crickets by night.
const HOME={
 'Pine forest':['bird','owl'], 'Cathedral Woods':['bird','owl'], 'Orchards':['bird','cicada'],
 'Peach Hollow':['bird','cicada'], 'The Heights':['bird','cricket'], 'Glasswater Falls':['bird','frog'],
 'Bluewater Bay':['gull'], 'Breakwater':['gull'], 'Port Luma':['gull'], 'Heron Summit':['gull','bird'],
 'Dry lake':['cicada'], 'Vermilion Narrows':['cicada','owl'], 'Dune sea':['cicada'],
 'Starfall Basin':['cricket'], 'Windward Downs':['bird','cricket'], 'Cedar Pass':['bird','owl'],
 'Downtown':[], 'Freight yards':[], 'Old town':[], 'Sunset Strip':[], 'West End':[],
 'Volcano':[], 'Lava fields':[], 'Lava river':[], 'Ash plains':[], 'Obsidian field':[],
 // Water and the coast. 'Open ocean' is 477 chunks of this world and was falling back on open country,
 // which put crickets and a dawn chorus in the middle of the sea.
 'Open ocean':['gull'], 'Lake':['gull','frog'], 'Alder Lake':['gull','frog'], 'Grand canal':['frog'],
 'Cypress Cliffs':['gull','bird'], 'Pelican Bluffs':['gull'], 'Moss Landing':['gull','bird'],
 'Pacific Steps':['gull'], 'Oasis':['bird','frog'],
 // Woods, which the default under-served: it gave them crickets at night instead of an owl.
 'Redwood Hollow':['bird','owl'], 'Oak wood':['bird','owl'], 'Lollipop forest':['bird','owl'],
 'Amber Falls':['bird','frog'], 'Garden Hills':['bird'], 'Mountain':['bird'],
 // Dry country: cicadas in the heat, not a dawn chorus.
 'Pyramids':['cicada'], 'Dry wash':['cicada'], 'Canyon':['cicada','owl'],
 // The bamboo forest. A cane wood is a wood, so it gets the woods' bird-and-owl; the terraces are
 // standing water on a warm hillside, which is frogs before it is anything else; the village is a
 // lived-in place with gardens round it; the limestone towers are what raptors and owls nest on, and
 // the river is frogs again. Named rather than left on open country for the same reason Open ocean
 // was: a dawn chorus over a flooded paddy at 3am is the fault this table exists to stop.
 'Bamboo grove':['bird','owl'], 'Misty terraces':['frog','bird'], 'Tea village':['bird','cricket'],
 'Karst pillars':['bird','owl'], 'Stone bridge river':['frog','bird'],
 // The west district's own neighbourhoods are city blocks and belong with the city.
 'Foundry Row':[], 'Civic Square':[], 'The Arcade':[], 'Old Quarter':[], 'Ironworks':[],
 'Crown Heights':[], 'Airport':[]
}
const OPEN=['bird','cricket']

// When each voice is awake, as a share of its full strength over the 24 hours. Dawn is the loud hour -
// anyone who has camped knows the birds start before it is light and stop by mid-morning.
const AWAKE={
 bird:   h=>h>=5&&h<11?1:h>=11&&h<18?.58:h>=18&&h<20?.34:0,
 dawn:   h=>h>=5&&h<8?1:0,
 cicada: h=>h>=10&&h<18?1:h>=18&&h<21?.4:0,
 cricket:h=>h>=20||h<5?1:h>=18&&h<20?.5:0,
 gull:   h=>h>=6&&h<20?1:.25,
 owl:    h=>h>=21||h<5?1:0,
 frog:   h=>h>=19||h<6?1:.15
}
export const awake=(kind,hour)=>AWAKE[kind]?AWAKE[kind](((hour%24)+24)%24):0
export const living=zone=>HOME[zone]??OPEN

// A call is a few notes a fraction of a second apart, at a pitch that moves a little each time, so no
// two are quite the same. Dawn gets its own busier voice on top of the ordinary birds.
export const hash=(a,b,c)=>{
 let h=(Math.imul(a,374761393)+Math.imul(b,668265263)+Math.imul(c,2654435761))>>>0
 h=Math.imul(h^h>>>13,1274126177)>>>0
 return ((h^h>>>16)>>>0)/4294967296
}
export function calls(zone,hour,beat,seed=0){
 const out=[]
 const kinds=living(zone)
 if(!kinds.length)return out
 const h=((hour%24)+24)%24
 for(const kind of (h>=5&&h<8&&kinds.includes('bird')?[...kinds,'dawn']:kinds)){
  const v=VOICES[kind],strength=awake(kind,h)
  if(!strength)continue
  // Spread the voices against each other so they do not all call on the same beat.
  const phase=KINDS.indexOf(kind)*3
  if((beat+phase)%v.every)continue
  const r=hash(beat,KINDS.indexOf(kind),seed|0)
  // Half the time a bird says nothing at all, which is most of what makes it sound unplanned.
  if(r>.62)continue
  const pitch=v.hz*(1+(r-.5)*2*v.spread)
  for(let k=0;k<v.chirps;k++)
   out.push({hz:pitch*(1+k*.045*(kind==='gull'?-1:1)), len:v.len, gain:v.gain*strength,
    delay:k*(v.len+.03), type:v.type, end:pitch*(kind==='gull'?.72:kind==='owl'?.93:1.04)})
 }
 return out
}
// What is actually in the air here, for the flocks you can see (city/horizon.js). The same regions and
// the same waking hours as the sound, so you see them when you hear them and the sky is empty over a
// city at any hour and over anywhere at night. Only the two that fly in flocks count: a cricket is not
// a thing you watch wheeling over a wood.
const FLYING=['bird','gull']
export function flying(zone,hour){
 return living(zone).filter(k=>FLYING.includes(k)&&awake(k,hour)>.3)
}

// Nothing calls from inside a tunnel or over the noise of your own engine at speed, and the sound is
// the place's, not the car's - so it fades out as you go faster rather than being pinned to the wheels.
export const carry=(speed,cover)=>cover?0:Math.max(0,1-Math.max(0,speed||0)/26)
export function wild(zone,hour,beat,note,speed=0,cover=null,seed=0){
 const k=carry(speed,cover)
 if(k<=0)return 0
 const list=calls(zone,hour,beat,seed)
 for(const n of list)note(n.hz,n.len,n.gain*k,n.delay,n.type,n.end)
 return list.length
}
