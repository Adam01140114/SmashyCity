// WHAT KIND OF PLACE IS THIS?
//
// One classification, used by everything that should differ from district to district. It started in
// traffic.js when the cars got local - haulage in the yards, cabs downtown, surf campers on the
// coast - and moved here the moment a second thing wanted the same question answered. A world where
// the cars know where they are and the people do not is half a world.
//
// Matched on the zone's NAME by pattern rather than on a list of exact zones, so a district added
// later is covered without anybody remembering to come back here.
const PLACE=[
 [/freight|yard|airport|airfield|army|base|depot|industr|docks|works/i,'yard'],
 [/downtown|midtown|crown|heights|west end|financial/i,'city'],
 [/strip|bay|beach|coast|breakwater|harbour|harbor|pier|luma/i,'coast'],
 [/old town|village|chinatown|lisbon|quarter/i,'old'],
 // Order matters here, and these two earned their line. "Lava fields" and "Solar farm" both match
 // the farm pattern on the word in them, so a silo turned up in a lava field and a windpump on a
 // solar farm. Lava is nobody's farm, and a solar farm is an industrial site with no barn on it.
 [/lava|volcan|magma|cinder|ash field/i,'volcanic'],
 [/solar|wind farm|turbine|substation|refinery/i,'yard'],
 [/field|orchard|polder|farm|meadow|pasture|vineyard|tulip/i,'farm'],
 [/snow|ski|frozen|alpine|divide|glacier|summit/i,'snow'],
 [/desert|dune|dry lake|mesa|badland|oasis|pyramid|western/i,'desert'],
]
export const placeOf=zone=>{
 if(!zone)return null
 for(const [re,key] of PLACE)if(re.test(zone))return key
 return null
}
export const PLACE_KINDS=['yard','city','coast','old','farm','snow','desert','volcanic']

// WHAT PEOPLE WEAR THERE.
//
// Everyone in the world wore the same seven shirts - a 7-colour palette indexed by the figure's own
// number - whether they were on a beach, in a freight yard or downtown at night. It is the same
// fault the traffic had: plenty of variety, none of it meaning anything about where you are.
//
// The lean is the same two thirds, and for the same reason: a yard where every single person is in
// hi-vis is a safety video, not a place. The last third comes from the ordinary palette, so there is
// always somebody who just walked in from somewhere else.
const EVERYDAY=[0xe45061,0x39bbc2,0xefe4ca,0x7363ba,0xffaf2b,0x296381,0xef8a65]
const WEAR={
 yard:[0xf4c020,0xff8a2b,0xe8e14a,0xf4c020,0x3a4350],    // hi-vis, and the odd dark boiler suit
 coast:[0x2ec4c6,0xffd23f,0xff6b6b,0xf7f3e8,0x7ad7f0],   // swimwear and sun colours
 city:[0x2b3a52,0x4a4f63,0xefe4ca,0x7a3b45,0x33455e],    // coats and office shirts, darker
 snow:[0xd94f3d,0x2f6fa8,0x2e3340,0xe8e4d8,0x7a4fa8],    // parkas, which are loud on purpose
 desert:[0xe8dcc0,0xd8b88a,0xc8a06a,0xefe4ca,0xb8946a],  // pale against the heat
 farm:[0x4a6b3c,0x8a6a42,0x2f4858,0xd8cdb4,0x7a4a32],    // greens and browns, worn
 old:EVERYDAY, city_default:EVERYDAY,
}
// n is the figure's own number, so the same person always wears the same thing.
export function shirtOf(zone,n){
 const set=WEAR[placeOf(zone)]
 if(set&&n%3)return set[(n>>>2)%set.length]
 return EVERYDAY[n%7]
}
export {EVERYDAY as EVERYDAY_SHIRTS}
