// GROUND COVER.
//
// Robert, with a screenshot of the city beside one of Cedar Pass: "you see how colorful and vibrant
// and filled the world looks? ... now compare this to the second screenshot of the forrest, you see
// how much emptier it looks? ... ideally id expect grass and flowers instead of flat monogreen ground".
//
// He is right, and the reason is structural rather than artistic. A city chunk is full of things that
// were each worth modelling - signs, stalls, parked cars, markings, awnings - while a rural chunk gets
// a 4x4 grid of trees with a third of them skipped, on one flat colour. The trees are fine. What is
// missing is everything UNDER them.
//
// This draws straight into the chunk's mesh, the way the roadside walls and the masonry do, rather
// than adding items: it is built once when the chunk is built and costs nothing per frame, and it
// stays out of `b.items` so the loops that walk items every frame do not grow.
//
// Everything here asks the world what the ground is before it draws. A tuft of grass on the tarmac
// would be worse than bare ground.

// Greens that are near each other but not the same: the point is to break up one flat colour, so the
// spread matters more than any single value.
const BLADES=['#3f7a3e','#4b8c45','#356b38','#56994d','#2f6033']
const DRY=['#8a8a4a','#9c9455','#7a7a44']
const SAND_SCRUB=['#8c8358','#9a9065','#7d7550']
const SNOW_SCRUB=['#5e7a6a','#6d8a78']
const PETALS=['#e8e2a0','#e6b8d6','#f0d68a','#dcdcee','#f2a0a0','#c8b0e0']
const MUSH=['#c86a52','#e0d8c4']
const LOG='#6b543c', MOSS='#4a7a46', STONE='#8d8d92'

// a tiny deterministic generator: the same chunk always grows the same plants
// mix() comes from region.js because the undergrowth below keys on a tree's position, and a
// hand-rolled hash on world coordinates read with % does not mix its high bits down - that cost a
// whole session once, with cabins coming out 0 of 76 because they sit on a grid.
import {mix} from './region.js'
const rnd=s=>{let t=s+0x6D2B79F5;return()=>{t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}

// Which plants a zone grows. The ground type decides whether anything grows at all; this decides what
// it looks like when it does, so a desert gets scrub and a wood gets ferns without either needing a
// list of zone names.
// THE STREET'S OWN NEAR LAYER.
//
// The city has the best middle layer in the game - signs, stalls, awnings, parked cars - and the
// worst near layer: bare tarmac from kerb to kerb, the same shade for miles. Everything below is
// flat (a few centimetres at most, so nothing to drive over) and most of it is barely a shade off
// the asphalt, because a road reads as worn, not as decorated. The bright things - litter, a drifted
// leaf - are small, rare, and kept in the gutter where they would actually collect.
const TARMAC=['#3b3b40','#36363b','#414147','#333338']     // patches, a shade either side of the road
const STAIN=['#2e2e32','#2a2a2d']                          // oil, down the middle of a lane
const IRON='#4a4a4e', IRON_DARK='#3a3a3d'                  // drain covers and manholes
const LITTER=['#d8d2c4','#c4b9a6','#9fb0c0','#c08a6a']     // paper, card, a cup
const LEAVES=['#9a7a3c','#8a6a34','#a88a46','#7c6a3a']     // what gathers along a kerb
const PAINT='#d8d2b8'                                      // a worn-off patch of old marking

const HARD=new Set(['road','bridge','stone','gravel','ballast','concrete'])

// Industrial ground - a freight yard, an airfield apron, a depot - is a large flat expanse that was
// getting the same marks as a high street. It is not a street: it is painted into bays, things are
// stacked on it, and it holds water where it has settled. WHICH zones those are is now the COUNTRY
// table below ('yard'), not a second regex over the name: the one that used to be here matched
// "Ironworks" on /works/ and missed "Foundry Row", which is the same place built from the same
// branch of living.js.
const BAY=['#c8b43c','#d8c850','#b8a434']                  // the yellow bay markings, faded unevenly
const PALLET=['#9a7a4c','#8a6c42','#a8865a']
const PUDDLE=['#3a4248','#333a40']
const CRATE=['#7a6a52','#6a5c48','#8a7a60']

// Ice and lava were the last two ground types in the world with nothing on them at all.
const ICE_CRACK=['#bcd8e4','#a8c8d8','#cfe4ee']
const ICE_SNOW=['#eef4f8','#e2ecf2']
const ICE_THIN=['#5c7a88','#4e6c7a']
const CRUST=['#2a2226','#201a1e','#332a2e']                 // cooled lava, which is nearly black
const GLOW=['#ff7a28','#ff9c3c','#e85a18']

// VOLCANIC COUNTRY, which had 24 boxes in a 48 m square - one fortieth of what a wood carries.
// Colours taken from city/ground.js volcGround() so the things standing on the ground are in the
// same family as the ground they stand on: ash plains paint '#9b9696' pale to '#cfc9c6', the
// volcano '#352f31', a lava field '#3f3a3d', obsidian '#1d1a22', and the cracks '#ff5a1a'/'#ffc04a'.
// CLOSE TO THE GROUND IT LIES ON, and this is the third set of values. ground.js paints ash plains
// '#9b9696'; the first attempt here spread 0.15 of lightness either side of that and the result was
// a scatter of pale plates that read as dropped paper rather than as dust lying on dust. A drift is
// the same stuff as the ground - it is just deeper - so it may be a shade off and no more. What
// makes this country read as solid is the things that STAND on it, below, not the flats.
const ASH=['#a09b9b','#948f8f','#a7a2a2','#8c8787','#9b9696']   // what has settled out of the air
const BASALT=['#403a3d','#363034','#4a4348','#2e2a2e','#554e52'] // the rock itself, five to a family
const SCORIA=['#5a3a30','#4a2e26','#6b453a','#3f2a24']          // cinder, rust-black where it oxidised
const PUMICE=['#c4bdb6','#d2cbc4','#b3aca6']                    // the froth, pale and light
const SULPHUR=['#b09a42','#9c8634','#c2ae56']                   // what a fumarole leaves round its lip
                                                                // (dulled after looking at it: the
                                                                // first values read as lane paint)
const OBSIDIAN=['#1d1a22','#15131a']                            // glass, where it cooled fast

// CANDY COUNTRY. Colours taken from candyGround(): the ground is '#ffc9de', '#c4f5dd' or '#e2d2ff'
// with '#fffdf6' pale and '#e8a0c0' bare, and the sprinkles it paints are exactly SPRINKLE below.
// Nothing here is brown except the wafer and the chocolate, which are meant to be.
// Tinted towards the ground after looking at it: at #fff3fa these read as sheets of PAPER on the
// pink, not as sugar. Pulling each one towards the pastel it lies on fixes it and costs nothing.
const SUGAR=['#ffe4f1','#ffd6e9','#eee6ff','#dff4ea','#fff0cf']   // icing and caster sugar, drifted
const SPRINKLE=['#ff4d6d','#4dd9ff','#ffd23f','#7cff6b','#9b5de5','#ffffff']
const GUMDROP=['#ff7aa8','#7ce0c0','#b48cff','#ffd36a','#ff9f6b'] // jelly, in lumps
const WAFER=['#e8c48a','#d8ae72','#f0d5a2']                       // biscuit - the candy fallen log
const CHOC=['#6b3f24','#7d4a2a','#5a3420']                        // chocolate, as the painter mixes it
const FLOSS=['#ffb3d9','#ffd1e8','#c7f0ff','#e6ccff','#fff0b3']   // cotton candy, the candy grass

// BARE ROCK COUNTRY. Starfall Basin is 94% stone, Vermilion Narrows 93% gravel, Kestrel Canyon 85%
// and Karst pillars 54% - and every one of them was getting STREET WEAR, because `HARD` holds
// 'stone' and 'gravel' and nothing asked whether anybody had laid them. Manhole covers on a scenic
// basin. Same fault as the candy wood, one surface along.
const SCREE=['#9a958c','#8b8780','#a8a299','#7d7a74','#b2aca2']
// ...and its own grit and its own tuft. The obvious thing was to reuse PEBBLE and SCALP, and that is
// wrong for the reason written against SANDFALL: tools/landform.mjs NAMES A MARK BY ITS COLOUR, and
// PEBBLE and SCALP are two of the seven names it owns. Bare rock country is 85-94% stone on mesa
// faces that fall vertically, so every scree stone was being counted as a watercourse's grit lying
// five metres off the ground. Rock country keeps its own values.
const GRIT=['#8a857c','#79756d','#978f86']                      // what a rock slope sheds
const ROCKTUFT=['#8e8460','#9c9169','#807757']                  // a tuft in a crack in the rock

// WHAT KIND OF COUNTRY A ZONE IS. A TABLE, BECAUSE A NAME TEST IS NOT A DECISION.
//
// This used to be  /forest|wood|pines|cedar|redwood|cypress|hollow/i  over the zone NAME, and it
// dressed three zones as a wood that are not one:
//
//   Lollipop forest   the candy biome. Brown leaf litter, ferns, fallen logs, moss and toadstools
//                     on pink candy ground, at 640 boxes a chunk. The khaki rectangles in Robert's
//                     screenshot of it are forest leaf-fall. Nobody wrote that down as a decision.
//   Peach Hollow      a red-rock mesa bench - 84% grass, 0 trees in 36 chunks, blooms and a barn.
//                     Matched on "hollow", and grew toadstools.
//   Copper Hollow     a glacial valley - moraine, rime boulders, a glacier snout, 0 trees. Ferns.
//
// Four separate checks in this repository have been lost to regexes pinned to spelling. A fifth one
// deciding what the ground LOOKS LIKE is the same fault wearing a different hat, so this is a table
// and `countryOf` complains out loud about a name that is not in it. The precedent is TREED in
// city/distance.js, which is a table for the same reason: "colour cannot tell a tree from a lawn",
// and a name cannot tell a wood from a sweetshop.
//
// EVERY NAME HERE WAS CLASSIFIED FROM MEASUREMENT, not from what it is called. Each zone was
// generated over three seeds and asked what its ground is made of and what stands on it, and
// tools/groundcover-country.mjs re-does exactly that and fails if the answer has moved. The kinds:
//
//   city      built-up: streets, blocks, lawns and verges
//   yard      hard standing somebody LAID - a freight yard, an apron, a depot
//   wood      a woodland floor: ferns, fallen logs, moss, toadstools, leaf-fall
//   open      open countryside. The GROUND TYPE tells grass from sand from snow, so one kind covers
//             a field, a dune sea and a snowfield - that is the point of asking the world first
//   rock      bare rock and scree, which is natural ground and not a road
//   candy     the candy biome
//   volcanic  the volcanic biome
//   water     mostly water, and nothing stands on water
const COUNTRY={
 // the city and the districts cut into it
 'Downtown':'city','Old town':'city','Sunset Strip':'city','The Heights':'city','West End':'city',
 'Crown Heights':'city','Ribbon Street':'city','Pacific Steps':'city','Breakwater':'city',
 // the West End's neighbourhoods, which arrive as b.zone through block.neighborhood (living.js)
 'Garden Hills':'city','Old Quarter':'city','The Arcade':'city','Civic Square':'city',
 'Ironworks':'yard','Foundry Row':'yard',
 // hard standing somebody laid
 'Freight yards':'yard','Airport':'yard','Army base':'yard','Training ground':'yard',
 'Rail line':'yard','Solar farm':'yard',
 // woods, every one of them measured as growing trees
 'Pine forest':'wood','Oak wood':'wood','Snowy pines':'wood','Cathedral Woods':'wood',
 'Redwood Hollow':'wood','Fernwood':'wood','Cedar Pass':'wood','Cypress Cliffs':'wood',
 'Giant Fern Park':'wood','Moss Landing':'wood','Amber Falls':'wood','Bamboo grove':'wood',
 // measured, not guessed: Whale Sound grows 6.6 pines a chunk on 96% grass and Driftwood Cove 3.0 on
 // 59% - both are woods, and the old name test called neither one
 'Whale Sound':'wood','Driftwood Cove':'wood',
 // open country - field, down, dune, snowfield, terrace, river bank
 'Orchards':'open','Dry lake':'open','Mountain':'open','Fields':'open','Village':'open',
 'Castle':'open','Polder farm':'open','Windmills':'open','Canal town':'open','Tulip fields':'open',
 'Grand canal':'open','River':'open','Snow village':'open','Ski hill':'open',
 'Snowcap Divide':'open','Dune sea':'open','Pyramids':'open','Western town':'open','Oasis':'open',
 'Dry wash':'open','Canyon':'open','Misty terraces':'open','Tea village':'open',
 'Stone bridge river':'open','Heron Summit':'open','Glasswater Falls':'open','Twin Forks':'open',
 'Lupine Valley':'open','Copper Gorge':'open','Copper Hollow':'open','Kestrel Coast':'open',
 'Juniper Point':'open','Juniper Ranch':'open','Windward Downs':'open','Pelican Bluffs':'open',
 'Peach Hollow':'open','Port Luma':'open','Bluewater Bay':'open',
 // 91% grass with 1.9 pines a chunk: a lakeSIDE, which is land
 'Alder Lake':'open',
 // bare rock
 'Karst pillars':'rock','Kestrel Canyon':'rock','Vermilion Narrows':'rock','Starfall Basin':'rock',
 // the candy biome (world.js CANDIES)
 'Gingerbread town':'candy','Lollipop forest':'candy','Cupcake hills':'candy',
 'Ice cream park':'candy','Chocolate river':'candy',
 // the volcanic biome (world.js VOLCS)
 'Volcano':'volcanic','Lava fields':'volcanic','Ash plains':'volcanic','Obsidian field':'volcanic',
 'Lava river':'volcanic',
 // water, where the land is the exception rather than the rule
 'Open ocean':'water','Lake':'water','The Sound':'water','Frozen lake':'water',
 'Frozen river':'water',
}
export const COUNTRIES=COUNTRY
// A zone this table has never heard of gets the open-country palette so the chunk still has a near
// layer - but it SAYS SO, once per name, on the console. A palette chosen by accident is exactly
// what the regex above was, and the whole point of a table is that nothing falls through it
// quietly. tools/groundcover-country.mjs sweeps the world and fails if this set is not empty, so a
// zone added without a line here is caught by a check and not only by a message nobody reads.
export const UNKNOWN=new Set()
export function countryOf(zone){
 const k=COUNTRY[zone||'']
 if(k)return k
 if(!UNKNOWN.has(zone||'')){
  UNKNOWN.add(zone||'')
  console.error('groundcover: zone '+JSON.stringify(zone)+' is not in COUNTRY, so its ground cover '
   +'is being guessed. Add it to the table in city/groundcover.js - the palette decides whether this '
   +'place reads as a wood, a sweetshop or a lava field, and guessing is how the candy biome came to '
   +'be dressed as a forest.')
 }
 return 'open'
}

// Which plants a zone grows. The ground type decides whether anything grows at all; the country
// above decides what it looks like when it does, so a desert gets scrub and a wood gets ferns
// without either needing a list of zone names.
//
// Density, which is the whole argument for the street. The first attempt used n:1, the same as open
// grass, and the street came out BLOTCHY - about 190 placements in a 48 m chunk, half of them
// patches, which reads as a rash rather than as worn tarmac. A real street has a handful of repairs
// and a drain or two, so that is a tenth of the vegetation rate: roughly 22 things per chunk, of
// which about seven are patches. Looked at before and after; the number came from the screenshot,
// not from taste.
function palette(ground,zone){
 const land=countryOf(zone)
 if(ground==='ice')return {ice:true,n:.1}
 if(ground==='lava')return {lava:true,n:.16}
 // A ROAD IS A ROAD IN EVERY COUNTRY. The two branches below take natural rock away from the
 // street-wear palette, and they must not take the carriageway with it: a road through the volcano
 // is still asphalt somebody laid, and it gets repairs and oil like any other.
 const laid=ground==='road'||ground==='bridge'
 if(HARD.has(ground)&&!laid){
  // basalt, ash and clinker - ground the mountain laid, not a contractor
  if(land==='volcanic')return {volcanic:true,n:1.05}
  // scree, outcrop and grit - the same argument one surface along
  if(land==='rock')return {scree:true,n:.7}
 }
 if(HARD.has(ground)){
  const yard=land==='yard'&&!laid
  return {hard:true,yard,n:yard?.14:laid?.12:.07}
 }
 // A FORD IS A STREAMBED, and it was the one surface in the game with nothing on it at all. It fell
 // through every branch here to the `return null` below, so a creek crossing was a bare band of paint
 // between two banks covered in grass, stones and logs - on a surface the car visibly wades through
 // (city/physics.js gives it a flood level, a sink depth and its own grip, and city/freight.js prints
 // "High water" over it when the runoff is up).
 //
 // IT WAS INVISIBLE TO THE CHECK FOR A MEASURABLE REASON, not by oversight alone. A ford only happens
 // where a road crosses a watercourse, every watercourse in this world runs on the nine-column lattice,
 // and tools/groundcover.mjs swept `i+=3` from -34 - so every column it ever looked at was 2 mod 3 and
 // it never once landed on a channel. Same aliasing as tools/composition.mjs. Both sweeps now read
 // every chunk.
 //
 // Stones, not grass: `rock` at 1.2 is more than double the open-country rate, because what is in a
 // creek bed is rounded stones. A little fern and weed at the edges, almost no flowers (they do not
 // grow in moving water) and few logs.
 if(ground==='ford')return {blade:DRY,n:.5,flower:.02,fern:.18,log:.2,rock:1.2}
 if(ground==='sand')return {blade:SAND_SCRUB,n:.5,flower:.04,fern:0,log:.1,rock:.5}
 if(ground==='snow')return {blade:SNOW_SCRUB,n:.55,flower:.02,fern:.1,log:.3,rock:.4}
 if(ground==='dirt'||ground==='mud')return {blade:DRY,n:.7,flower:.06,fern:.1,log:.4,rock:.5}
 if(ground!=='grass')return null
 // sugar, not soil: the candy biome's grass is candy, and nothing brown falls on it
 if(land==='candy')return {candy:true,blade:FLOSS,n:1.25}
 return land==='wood'
  ? {blade:BLADES,n:1.25,flower:.1,fern:.5,log:.7,rock:.45,mush:.3}   // under trees: ferns, logs, moss
  : {blade:BLADES,n:1,flower:.3,fern:.08,log:.2,rock:.3}              // open ground: flowers
}
// ORDINARY SOIL - the ground the weather has been working on, which is the only ground the landform
// layer below applies to. ONE definition, used everywhere that question is asked, because the list
// of exceptions has grown twice and a second copy of it is how a new surface quietly starts growing
// rushes. A road, an apron, ice, lava, candy and basalt are all surfaces somebody or something
// LAID; a field is not.
const SOIL=p=>!!p&&!p.hard&&!p.ice&&!p.lava&&!p.candy&&!p.volcanic&&!p.scree

// THE SCENIC DISTRICTS, which are the emptiest places in the game and the best-looking.
//
// Measured: Glasswater Falls, Heron Summit and Twin Forks are 94%, 94% and 87% GRASS, with 5-7% road
// threading through, and 1.2 to 6.0 items in a whole chunk - against 30 in an Old town chunk. They
// are also excluded from the roadside furniture (every one of the ten thinnest zones is 0%
// roadside), because they are hand-built landscapes where the road wanders rather than running down
// a chunk edge, so the verge machinery has nothing to attach to.
//
// What they have is a near layer and nothing at EYE HEIGHT. So the open ones get what open upland
// actually has standing in it: boulders the size of a car, low rock outcrops, and the odd leaning
// slab. Drawn into the chunk mesh like the rest of the ground cover, so it costs nothing per frame,
// and keyed on the chunk's own flags rather than on a list of names - a district added later is
// covered without anyone remembering to add it.
const BOULDER=['#7d7a82','#6e6b74','#8b8790','#656069']
const LICHEN=['#8a9a72','#9aa884']
// The undergrowth greens, a little darker and bluer than open grass so a ring reads as shade.
// Fallen needles and leaves: duller and browner than any living green, so it never reads as a
// plant drawn too flat. NOT called LITTER - that name is taken, forty lines up, by street litter
// (paper, card, a cup). The file would not even load with two of them, which is the cheap version
// of this mistake; the expensive version is a name that collides silently.
const LEAFFALL=['#5d5438','#6b5f3c','#4f4a31','#6f6442','#58502f']
export const BUSH=['#3c7049','#45804d','#599444','#4a7a52','#6a9f4a']
// AND WHAT FALLS AND GROWS UNDER A TREE THAT IS NOT IN A WOOD. The ring below used LEAFFALL and
// BUSH whatever the tree was standing in, so a palm on an oasis dune and a pine on the Snowcap
// Divide each got four brown rectangles of forest leaf-litter and a bright green shrub, and the
// candy biome got the same thing on pink. Under a conifer in snow what you see is the snow; on sand
// it is bleached fronds the colour of the sand; in the candy biome it is sugar.
const SNOWFALL=['#e8f0f6','#dde8f0','#f2f7fb','#d4e1ea','#eaf2f8']
// NOT SCALP's values, though they are the same idea one surface along. tools/landform.mjs names a
// landform mark by its COLOUR - "a check pinned to a spelling has a silent off switch" - so sharing
// hexes with SCALP made every palm's sand litter count as a worn crest, and that check went red
// over fifteen of them beside a lake. The same rule the PEBBLE/STONE comment states, twice bitten.
const SANDFALL=['#a4976a','#b2a476','#95895e','#bdaf82','#877c55']
const ROCKFALL=['#827e76','#8f8a82','#6e6c64','#9d9890','#625f59'] // needles in grit, on rock. Not
                                                                  // SCREE's values, for the reason
                                                                  // written against SANDFALL above.
const SNOWBUSH=['#2f4a3c','#365442','#28402f','#3a5a46']       // evergreen, with snow lying on it
const SANDBUSH=['#6e7a4a','#7d8a55','#5e6a40','#8a9460']       // desert scrub
export const wildChunk=b=>!!(b&&(b.hills||b.north||b.valley||b.pass!=null||b.bw||b.landmark))

// WHAT THE LAND IS DOING HERE.
//
// GEOGRAPHY.md's roughness table asks for a field and a forest floor to be "naturally varied" and
// "rough", and the brief puts it plainly: "even a relatively empty field should feel like a natural
// piece of land rather than a flat green rectangle".
//
// The ground cover was asking the world ONE question - what is the surface here, grass or tarmac or
// sand - and never the second one: what SHAPE is the ground in. So the hollow that collects every
// drop of rain that falls on a field, and the crest the wind dries out, grew exactly the same grass
// in exactly the same density, and an empty lot read as a flat green sheet however the land under it
// rolled. Nothing on the ground answered the ground.
//
// Three numbers, all read off the very height field the car drives on. Nothing here MOVES the
// ground by a millimetre - GEOGRAPHY.md and section 24 of the brief both forbid unrestricted noise
// on vertices, and this is the opposite of that: the cover reads the land and answers it, so a wet
// patch has a reason, a dry patch has a reason, and a run of pebbles runs the way water would.
//
//   fall  how steep the ground is here, metres per metre
//   dip   how far this point sits BELOW the mean of its four neighbours LOOK m away, in metres.
//         Positive in a hollow, negative on a crest - what a surveyor means by a depression.
//   dx,dy the unit vector pointing downhill, so anything that runs with the water runs downhill
//
// Measured over 12,922 points of undeveloped ground on seed 413 (procedural chunks): fall is 0.13
// at the median and 0.27 at the ninth decile; dip is -0.11 to +0.09 over the middle eighty per
// cent and reaches +-0.3 at the first and ninety-ninth. The scenic districts are four times that.
// The thresholds below are those numbers, not a guess - and they are ABSOLUTE rather than scaled to
// each chunk on purpose: ground that really is level should grow nothing special, and as the height
// field gains relief this layer answers it harder without anyone retuning it.
const LAND_CELL=4      // the height field's own sample spacing (TERRAIN.cells over a 48 m chunk)
const LAND_LOOK=8      // how far out a point looks to decide whether it is in a hollow
// A sampler for one chunk, built once. The samples land on the GLOBAL 4 m lattice - the margin is a
// whole number of cells - so two neighbouring chunks read identical values for the ground they
// share and no seam can open at a chunk edge, which a per-chunk sample window would not promise.
function landOf(G,x0,y0,B){
 // Reach: a swale steps up to 7.75 m downhill of its clump and lays a 3.4 m bed there, so this has
 // to cover about 10 m outside the chunk at both ends or low() clamps to the edge node and hands
 // back a height that is metres wrong. -12 m to +64 m, on the same global 4 m lattice.
 const o=-3*LAND_CELL, n=Math.round(B/LAND_CELL)+8
 const h=new Float64Array(n*n)
 for(let a=0;a<n;a++)for(let b=0;b<n;b++)h[a*n+b]=G(x0+o+b*LAND_CELL,y0+o+a*LAND_CELL)
 const at=(x,y)=>{
  const u=(x-x0-o)/LAND_CELL,v=(y-y0-o)/LAND_CELL
  const b=Math.max(0,Math.min(n-2,Math.floor(u))),a=Math.max(0,Math.min(n-2,Math.floor(v)))
  const s=Math.max(0,Math.min(1,u-b)),t=Math.max(0,Math.min(1,v-a))
  return h[a*n+b]*(1-s)*(1-t)+h[a*n+b+1]*s*(1-t)+h[(a+1)*n+b]*(1-s)*t+h[(a+1)*n+b+1]*s*t
 }
 const L=LAND_LOOK
 const F=(x,y)=>{
  const c=at(x,y),e=at(x+L,y),w=at(x-L,y),nn=at(x,y+L),ss=at(x,y-L)
  const gx=(e-w)/(2*L),gy=(nn-ss)/(2*L),f=Math.hypot(gx,gy)
  return {fall:f,dip:(e+w+nn+ss)/4-c,dx:f>1e-4?-gx/f:0,dy:f>1e-4?-gy/f:0}
 }
 // THE LOWEST GROUND UNDER A FOOTPRINT, which is the question anything laid flat has to ask.
 //
 // A box cannot be pitched, so a slab laid at the height of its own CENTRE stands clear of the
 // ground at its downhill end - and measured over seed 413 at +-26 chunks, 39 of 62 zones did
 // exactly that, the worst of them a swale 10.0 m off the ground in Cathedral Woods. Sinking is
 // invisible and floating is the fault (tools/hangs.mjs, the husky sled's runner), so this returns
 // the LOWEST point under the box rather than a sample of it.
 //
 // IT READS THE LATTICE THIS SAMPLER ALREADY BUILT, and that is the whole reason it is affordable.
 // city/terrain.js ground() costs 3.4 us a call - measured, 200,000 calls - and a forest chunk lays
 // 500 slabs, so nine calls each is 15 ms of chunk build against the 2.5 ms the whole near layer
 // costs today. These samples are already paid for: they land on the SAME global 4 m lattice the
 // terrain grid is built on (terrain.js grid(), TERRAIN.cells 12 over a 48 m chunk), so a node here
 // is a node of the drawn mesh, read exactly.
 //
 // Corners and centre, plus every lattice node inside the footprint. The drawn surface over a cell
 // is a plane spanned by its four nodes, so a node inside the box is where the minimum can hide -
 // the corners alone miss a slab straddling a dip.
 // ...and it reads the cell the way the MESH does, which is not the way at() does. terrain.js
 // ground() splits every 4 m cell into the same two triangles the mesh is built from, corner (0,0)
 // to (1,1); at() above interpolates the cell as a quad, which is right for a gradient and wrong
 // for a height. Inside one cell the two differ by a quarter of the cell's twist, and on the
 // volcano's amp:36 relief that was leaving 1.7 m of apparent hang on a swale that was in fact
 // sitting correctly - a measurement of the sampler, not of the ground. at() is left alone because
 // every fall/dip threshold in this file was tuned against it.
 const tri=(x,y)=>{
  const u=(x-x0-o)/LAND_CELL,v=(y-y0-o)/LAND_CELL
  const b=Math.max(0,Math.min(n-2,Math.floor(u))),a=Math.max(0,Math.min(n-2,Math.floor(v)))
  const s=Math.max(0,Math.min(1,u-b)),t=Math.max(0,Math.min(1,v-a))
  const h00=h[a*n+b],h10=h[a*n+b+1],h01=h[(a+1)*n+b],h11=h[(a+1)*n+b+1]
  return s>=t?h00+(h10-h00)*s+(h11-h10)*t:h00+(h01-h00)*t+(h11-h01)*s
 }
 // A BIG SLAB ASKS THE WORLD DIRECTLY, and only a big one. terrain.js ground() remaps a point near
 // a road so the carriageway lies flat across it (logical(), the lattice warp), which puts a KINK in
 // the height field inside a 4 m cell - and no interpolation of that cell's corners can see it. A
 // 3 m slab straddling a kerb was still coming out 0.74 m clear of the ground in Old town, Downtown
 // and Sunset Strip, which are exactly the chunks the warp is in. So anything over 1.5 m across pays
 // for nine real ground() calls; everything smaller reads the lattice. Measured: the big ones are a
 // fifth of a city chunk's slabs, so this costs about a third of a millisecond a chunk, against the
 // 15 ms it would cost to do every box this way.
 // THREE TIERS, AND THE MIDDLE ONE IS WHY. ground() is 3.4 us a call and the lattice is free, so the
 // nine-real-samples version is affordable only for the big slabs. The middle tier - a leaf-fall
 // quad half a metre across, which is the commonest slab in the game and the one that sits under
 // every street tree in Old town - gets the lattice's nine PLUS the four real corners, where a kerb
 // kink shows. Measured at +-26 chunks on seeds 413, 7 and 99: worst hang 0.32 m, and the whole near
 // layer costs 2.3 ms a chunk against the 2.5 ms it cost before any of this.
 const BIG=1.5, MID=.45
 // THE BOX'S OWN FOOTPRINT, TURNED THE WAY THE BOX IS TURNED - its real corners, not the axis-
 // aligned box around them. The bounding box of a 1 x 3 m mark at 45 degrees is 2.8 m square, more
 // than twice the ground the mark covers, and taking the lowest point of THAT buries the mark on a
 // slope. It is the difference between a mark sitting on the ground and a mark five metres under it.
 // THE SLOPE RIGHT HERE, at the scale a mark is drawn at - not the 8 m reading F() returns. The
 // two are different things and confusing them is why marks were still ending up a metre out: F()
 // averages over LAND_LOOK to decide whether a point is in a hollow, and at the lip of a cliff that
 // average is gentle while the cell under your feet falls away. Same 0.75 m arm terrain.js slope()
 // uses, off the same lattice, so it costs nothing.
 F.grade=(x,y)=>{const e=.75
  const gx=(tri(x+e,y)-tri(x-e,y))/(2*e), gy=(tri(x,y+e)-tri(x,y-e))/(2*e)
  return Math.hypot(gx,gy)}
 F.low=(x,y,w,l,a)=>{
  const ca=Math.cos(a||0), sa=Math.sin(a||0)
  // the Mesher's own mapping from a posed box's local frame into the world (third.js at())
  const px=(u,v)=>x+u*ca+v*sa, py=(u,v)=>y-u*sa+v*ca
  let lo=1e9
  const big=Math.max(w,l)
  const sample=big>BIG?G:tri
  for(const u of [-w/2,0,w/2])for(const v of [-l/2,0,l/2]){const q=sample(px(u,v),py(u,v));if(q<lo)lo=q}
  if(big>MID&&big<=BIG)for(const u of [-w/2,w/2])for(const v of [-l/2,l/2]){const q=G(px(u,v),py(u,v));if(q<lo)lo=q}
  // ...and the lattice nodes that fall INSIDE the turned rectangle, found by taking each candidate
  // node back into the box's own frame rather than by trusting the bounding box
  const R=Math.hypot(w,l)/2
  const b0=Math.max(0,Math.ceil((x-R-x0-o)/LAND_CELL)), b1=Math.min(n-1,Math.floor((x+R-x0-o)/LAND_CELL))
  const a0=Math.max(0,Math.ceil((y-R-y0-o)/LAND_CELL)), a1=Math.min(n-1,Math.floor((y+R-y0-o)/LAND_CELL))
  for(let ai=a0;ai<=a1;ai++)for(let bi=b0;bi<=b1;bi++){
   const dx=x0+o+bi*LAND_CELL-x, dy=y0+o+ai*LAND_CELL-y
   if(Math.abs(dx*ca-dy*sa)>w/2||Math.abs(dx*sa+dy*ca)>l/2)continue
   const q=h[ai*n+bi];if(q<lo)lo=q
  }
  return lo
 }
 return F
}
const ramp=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)}

// The colours the land itself comes in, as against the things growing on it. Damp earth is darker
// and browner than any living green; dried-out turf is paler and yellower; a bank that has lost its
// soil shows the subsoil under it. Five to a family, as RENOVATION.md asks.
const DAMP=['#4a4733','#55503a','#413f2e','#5c5540']        // wet ground in a hollow
const STANDING=['#39414a','#333b43']                        // standing water, flat and dark (PUDDLE is
                                                            // taken, forty lines up, by a yard's)
const RUSH=['#3e6b4a','#47784f','#35603f']                  // what grows where water stands
const SCALP=['#9a8f63','#a89a6e','#8b8158']                 // turf worn off a crest
const SUBSOIL=['#8a6a44','#7a5c3c','#97764e']               // what a bank shows when it sheds
const PEBBLE=['#8e8e94','#7c7c82','#9b9ba0']                // what a watercourse leaves behind
                                                            // (#8e8e94, not STONE's #8d8d92: two
                                                            // things that mean different things
                                                            // must not share a colour, or nothing
                                                            // can ever count them apart)
const SILT=['#6f6450','#7d705a']

// B is the chunk size; surface(x,y) tells us what the ground is at a point.
export function groundCover(m,b,G,B,surface,reduce){
 const zone=b.zone||''
 const r=rnd((b.i*73856093^b.j*19349663)>>>0)
 // How many clumps to try. A clump is a few blades together - scattering single blades reads as noise,
 // and a clump reads as a plant. Halved when the player has asked for less detail.
 const tries=reduce?90:240
 const wild=wildChunk(b)
 const country=countryOf(zone)
 const wood=country==='wood'
 // PLACE what stands up, LAY what lies flat. place() reads the ground at the clump's own point,
 // which is right for a tuft or a boulder and wrong for a slab: a box cannot be pitched, so a wide
 // flat one laid at its centre height hangs in the air at its downhill end. Every thin wide box
 // below goes through lay() with its own width and length, and lay() puts its underside on the
 // LOWEST ground inside that footprint.
 const place=(x,y)=>{m.ox=x;m.oy=y;m.oz=G(x,y);m.pose(0)}
 const land=landOf(G,b.x,b.y,B)
 // AND IT POSES THE ANGLE, which until now nothing did. Mesher.box (third.js) takes SEVEN
 // arguments - x, y, z, w, l, h, colour - and the yaw that this file has been handing it as an
 // eighth was silently dropped on the floor. Every mark in here whose comment says it runs downhill
 // or along the contour - the swale beds, the soil-creep treads, the rills, the ice cracks, the lava
 // glow lines - has been drawn square to the world axes for as long as the file has existed, which
 // is its own small contribution to the "flat colour blocks" complaint. Rotation comes from
 // m.pose(), so lay() poses it, and land.low() below reads the footprint that really results.
 const lay=(x,y,w,l,a)=>{m.ox=x;m.oy=y;m.oz=land.low(x,y,w,l,a||0);m.pose(a||0)}
 // A FLAT MARK LONGER THAN ABOUT A METRE IS DRAWN AS TILES, and this is the only answer that is not
 // a trade. A box cannot be pitched, so one long slab must choose: sit at the height of its own
 // middle and FLOAT at its downhill end, or sit on the lowest ground under it and SINK at the uphill
 // end. This repository has a check on each side of that choice - tools/hangs.mjs fails the first,
 // tools/landform.mjs section 5 fails the second ("nothing floats and nothing sinks", measured
 // against the ground under the mark's own middle) - and no single box can pass both on a slope.
 // hangs.mjs already says the answer in a sentence: "tile anything over about a metre". Each tile
 // reads its own ground, so a run of them follows the slope the way a flight of steps does, and the
 // mark stays within a few centimetres of the ground along its whole length.
 //
 // Tiles both ways, because a hollow floor is 4 m by 4 m and a swale bed is 1 m by 3.4 m. The pieces
 // overlap by a hair (TILE_LAP) so no seam of bare ground opens between two tiles at different
 // heights, and a mark under the tile size is still drawn as one box, which is most of them.
 // THE PIECE SIZE FOLLOWS THE SLOPE, because a tile spans its own diagonal of fall. A 1.15 m piece
 // on a 20% grade leaves its underside 13 cm from the ground at the corners and nobody sees that; on
 // a mountain face at 200% the same piece is 1.6 m out. Both checks hold a mark to under 0.45 m -
 // tools/landform.mjs measures it against the ground under the mark's middle, this file's own check
 // against the lowest ground under its footprint - so the piece shrinks until it fits, down to a
 // floor, and no mark is cut into more than four by four however steep the ground gets.
 const TILE_MAX=6, TILE_MIN=.24, TILES_MAX=4, TILE_LAP=1.06
 // Above 45 degrees there is no soil mantle, so nothing the landform layer draws belongs there.
 const CLIFF=1.0
 // z0 lifts the whole mark: a tussock is a hummock with a tuft ON it, and the tuft has to follow
 // the hummock, which follows the ground.
 const slab=(x,y,w,l,h,c,a,z0)=>{
  // the STEEPEST ground the mark covers, not the slope at its middle. A mark that straddles the lip
  // of a bank is gentle where it is measured and falling away at one end, and sizing the pieces by
  // the middle put a creep tread two and a half metres into a mountain.
  let g=land.grade(x,y)
  for(const dx of [-w/2,w/2])for(const dy of [-l/2,l/2]){const q=land.grade(x+dx,y+dy);if(q>g)g=q}
  const tile=Math.max(TILE_MIN,Math.min(TILE_MAX,.34/Math.max(.05,g)))
  const nw=Math.min(TILES_MAX,Math.max(1,Math.ceil(w/tile))), nl=Math.min(TILES_MAX,Math.max(1,Math.ceil(l/tile)))
  if(nw===1&&nl===1&&w<=tile&&l<=tile){lay(x,y,w,l,a);m.box(0,0,z0||0,w,l,h,c,a);return}
  // WHEN THE CAP BITES THE MARK SHRINKS, it does not get coarser. Four pieces of a 4.6 m hollow are
  // 1.15 m each, and on a mountain face that is 1.6 m of fall under one piece - worse than not
  // tiling at all. So the piece keeps the size the slope asks for and the mark covers less ground,
  // which is also what a hollow on a steep bank really does: there is less of it.
  const tw=Math.min(tile,w/nw), tl=Math.min(tile,l/nl), ca=Math.cos(a||0), sa=Math.sin(a||0)
  for(let i=0;i<nw;i++)for(let j=0;j<nl;j++){
   // the tile's centre in the box's own frame, turned into the world the way m.box's pose turns it
   const u=(i-(nw-1)/2)*tw, v=(j-(nl-1)/2)*tl
   const cx=x+u*ca+v*sa, cy=y-u*sa+v*ca
   lay(cx,cy,tw*TILE_LAP,tl*TILE_LAP,a)
   m.box(0,0,z0||0,tw*TILE_LAP,tl*TILE_LAP,h,c,a)
  }
 }
 // WHAT FALLS UNDER A TREE AND WHAT GROWS UNDER IT, by country and by ground. See SNOWFALL above
 // for why these exist: the answer used to be forest leaf-litter and a green shrub everywhere.
 // the GROUND is asked first and the country second, because a pine standing on the shoulder of a
 // limestone tower drops its needles into grit, not onto a forest floor - which is where the
 // Karst pillars were drawing leaf-fall on 56% stone.
 const fallOf=g=>g==='snow'?SNOWFALL:g==='sand'?SANDFALL
  :g==='stone'||g==='gravel'?(country==='volcanic'?ASH:ROCKFALL)
  :country==='candy'?SUGAR:country==='volcanic'?ASH:LEAFFALL
 const shrubOf=g=>g==='snow'?SNOWBUSH:g==='sand'?SANDBUSH:country==='candy'?FLOSS:BUSH
 for(let k=0;k<tries;k++){
  const x=b.x+r()*B,y=b.y+r()*B
  const g=surface(x,y)
  const pal=palette(g,zone)
  if(!pal)continue
  if(r()>pal.n*.78)continue
  place(x,y)
  const pick=a=>a[(r()*a.length)|0]
  const roll=r()
  // HIGH SNOW COUNTRY. Snowcap Divide is 84% snow with 1.9 items in a whole chunk, and snow has the
  // thinnest near layer of any surface in the game (n .35, against 1 for open grass) - because what
  // grows in snow is almost nothing, which is true and still leaves a white sheet with a road on it.
  // What high ground actually has is ROCK coming through the snow, and the snow itself carved into
  // ridges by wind. Neither of them grows, so neither was there.
  if(wild&&g==='snow'){
   if(roll<.09){
    // a boulder standing out of the drift, snow lying on its top
    const w2=.9+r()*1.9, l2=w2*(.7+r()*.6), h2=w2*(.55+r()*.5)
    m.box(0,0,0,w2,l2,h2,pick(BOULDER))
    m.box(0,0,h2,w2*.8,l2*.8,.12+r()*.1,'#f4f8fb')
    continue
   }
   if(roll<.2){
    // a wind ridge: snow scoured into a long low bank, which is what a snowfield looks like close up
    const l3=2.6+r()*4.2, a2=r()*Math.PI, w3=.7+r()*1.1, w4=.5+r()*.8
    lay(x+Math.cos(a2)*.2,y+Math.sin(a2)*.2,w3,l3)
    m.box(0,0,0,w3,l3,.18+r()*.26,'#eef4f8')
    lay(x,y,w4,l3*.7)
    m.box(0,0,0,w4,l3*.7,.1+r()*.16,'#e2ecf2')
    continue
   }
   if(roll<.26){
    // dark rock scoured bare where the wind keeps the snow off it
    {const w3=1+r()*2.2, l3=.9+r()*1.8
     lay(x,y,w3,l3);m.box(0,0,0,w3,l3,.07,'#5a5560')}
    continue
   }
  }
  // a boulder field in open upland: big enough to read from the road, and lichened on top
  if(wild&&!wood&&g==='grass'&&roll<.055){
   const w2=1.1+r()*2.1, l2=w2*(.7+r()*.6), h2=w2*(.5+r()*.5)
   m.box(0,0,0,w2,l2,h2,pick(BOULDER))
   m.box(0,0,h2,w2*.72,l2*.72,h2*.3,pick(BOULDER))
   if(r()<.5)m.box(0,0,h2*1.22,w2*.5,l2*.5,.1,pick(LICHEN))
   // A couple of smaller ones at its foot, which is how boulders actually sit - and each one put
   // down on the ground UNDER ITSELF. These sit up to 3 m from the big one, and on the 25% bank
   // that is the ninetieth centile of open ground that is 75 cm of floating or of being buried.
   // On the flat the two readings are the same and nothing showed; this is the same mistake as
   // "two grounds, not one" in AUDIT.md, one scale down.
   for(let i=0;i<2;i++){
    const ox=(r()-.5)*w2*1.9, oy=(r()-.5)*l2*1.9
    place(x+ox,y+oy)
    m.box(0,0,0,.3+r()*.5,.28+r()*.45,.24+r()*.4,pick(BOULDER))
   }
   continue
  }
  // a low outcrop breaking the turf - a long slab rather than a lump
  if(wild&&!wood&&g==='grass'&&roll<.085){
   const l3=2.4+r()*3.6
   m.box(0,0,0,.7+r()*1.1,l3,.3+r()*.45,pick(BOULDER))
   m.box(0,l3*.3,.3,.5+r()*.8,l3*.5,.2+r()*.3,pick(BOULDER))
   continue
  }
  // THE LANDFORM LAYER. It sits after the upland rock above - a boulder field is a landform too and
  // it was here first - and before everything that grows, because the order is geographical rather
  // than artistic: a bank sheds its soil, a hollow collects what the bank shed and the water that
  // carried it, and a crest keeps neither. Growing things come last and take what is left.
  //
  // Hard ground is excluded outright. A road beside a rough field may not become rough because of
  // it (GEOGRAPHY.md) - and the same goes for an apron, a yard, ice and lava, which are surfaces
  // somebody laid rather than ground the weather has been working on. `pal.hard` already covers
  // every one of them, so this needs no list of names.
  // THE SOIL LAYER IS LEFT EXACTLY AS IT WAS, AND THAT IS A DECISION WORTH READING.
  //
  // Every flat mark below - the creep treads, the rills, the swale beds, the hollow floors, the
  // scalped crests - is placed at the height of the point it was put down at, and a box cannot be
  // pitched, so on a slope its downhill end stands clear of the ground. Measured with
  // tools/groundcover-country.mjs's section D over seed 413 at +-26 chunks: 43 of 62 zones do it,
  // the worst a swale 9.5 m off the ground in Copper Gorge, and the scenic districts are the worst
  // of them because they are the steepest and the most furnished.
  //
  // IT WAS FIXED AND THEN PUT BACK, which is why this is written down rather than left to be
  // rediscovered. Laying each mark on the lowest ground under its own footprint cures the hanging
  // (0 of 62) but then the mark SINKS at its uphill end, and tools/landform.mjs section 5 measures
  // exactly that and fails it. The only thing that satisfies both is to cut every mark into pieces
  // small enough that the ground does not move much under one - and sized by the slope, as it must
  // be, that costs 1.74x the chunk's near-layer build time and takes Amber Falls from 1,120 ground
  // cover boxes a chunk to 3,081, Redwood Hollow from 1,252 to 2,235. Trebling the geometry in the
  // most furnished country in the game, to fix something nobody has reported, in the same week the
  // brief is about frame rate, is not a call to slip in at the end of another piece of work.
  //
  // So: left alone, measured, and written up. Everything this change ADDED - the volcanic and rock
  // countries, the candy ground, the leaf-fall under a tree - does sit on its own footprint, and
  // section D holds it there. The two checks disagree about these particular boxes on purpose, and
  // the note in groundcover-country.mjs says which one owns them.
  const soil=SOIL(pal)
  if(soil){
   const L=land(x,y)
   const wet=ramp(.07,.30,L.dip), dry=ramp(.07,.30,-L.dip), steep=ramp(.17,.45,L.fall)
   // water runs where the ground is BOTH falling and slightly hollowed: that is a watercourse, and
   // it is a different thing from a hollow, which is where the running stops
   const flow=ramp(.03,.13,L.dip)*ramp(.06,.24,L.fall)
   // A step away from here - downhill by `step`, anywhere by `put` - that does two things before
   // it draws anything. It RE-PLACES on the ground under the new point, because on the 25% bank
   // that is the ninetieth centile of open ground three metres of offset is 75 cm of floating or
   // of burial ("two grounds, not one", AUDIT.md, at the scale of a pebble). And it asks the world
   // what the surface is THERE: the point this clump started at is soft, and three metres downhill
   // of it may be a runway. A swale beside an apron walked its silt straight onto the tarmac until
   // tools/landform.mjs counted 5,848 of them - a field may be rough, and the road beside it may
   // not become rough because of it. Both return falsy when the step leaves soft ground, and every
   // caller stops rather than drawing.
   const put=(sx,sy)=>{const q=palette(surface(sx,sy),zone);if(!SOIL(q))return false
    place(sx,sy);return true}
   const step=(i,d)=>{const sx=x+L.dx*d*i,sy=y+L.dy*d*i;return put(sx,sy)?[sx,sy]:null}
   const snowy=g==='snow', sandy=g==='sand'
   if(steep>.5&&roll<steep*.30){
    if(r()<.45&&!snowy){
     // SOIL CREEP. A grassed bank does not stay smooth: it slumps into low steps that run ACROSS
     // the slope, because that is the one direction that does not shed. Three of them, each a flat
     // tread of subsoil with the turf still hanging over its lip.
     const n=2+((r()*2)|0)
     for(let i=0;i<n;i++){
      if(!step(i-(n-1)/2,2.3+r()*1.1))break
      const a=Math.atan2(L.dy,L.dx)
      m.box(0,0,0,.5+r()*.5,1.9+r()*1.9,.10+r()*.09,pick(SUBSOIL),a)
      m.box(L.dx*.35,L.dy*.35,.06,.3+r()*.3,1.7+r()*1.6,.07,pick(pal.blade),a)
     }
     continue
    }
    if(r()<.5){
     // AN ERODED RILL. Rain cuts a thin groove straight down a bank and carries the grit to the
     // bottom of it, so the groove is dark earth and the foot of it is a little fan of pebbles.
     for(let i=0;i<3;i++){
      if(!step(i,1.5+r()*.7))break
      m.box(0,0,0,.22+r()*.16,.9+r()*.8,.03,pick(DAMP),Math.atan2(L.dy,L.dx))
     }
     const foot=step(3.1,1.5)
     if(foot)for(let i=0;i<3;i++){
      if(!put(foot[0]+(r()-.5)*1.4,foot[1]+(r()-.5)*1.1))continue
      m.box(0,0,0,.2+r()*.26,.18+r()*.22,.1+r()*.12,pick(PEBBLE))
     }
     continue
    }
    // STONES THAT HAVE ROLLED. Anything loose on a bank ends up at the foot of it, so they are
    // placed downhill of where they came from rather than in a ring round it.
    for(let i=0;i<4;i++){
     const at=step(.4+i*.75,1.3)
     if(!at)break
     const w=.22+r()*.5
     if(!put(at[0]+(r()-.5)*1.2,at[1]+(r()-.5)*1.2))continue
     m.box(0,0,0,w,w*(.7+r()*.5),.12+r()*.2,pick(PEBBLE))
    }
    continue
   }
   if(flow>.28&&roll<flow*.9&&!snowy){
    // A SWALE: the shallow course the rain takes across a field. Not a stream - there is no water
    // in it most of the year - but the grass in it is greener and coarser, the middle of it is
    // scoured to grit, and it runs DOWNHILL, which is the whole point of drawing it at all. In
    // sand the same shape is a DRY wash: whatever cut it came through once this year and left only
    // the gravel it was too tired to carry, so no reeds stand in it.
    const a=Math.atan2(L.dy,L.dx)
    for(let i=0;i<4;i++){
     const at=step(i-1.5,2.2+r()*.9)
     if(!at)break
     m.box(0,0,0,.75+r()*.7,2+r()*1.4,.035,pick(SILT),a)
     if(r()<.55&&put(at[0]+(r()-.5)*.7,at[1]+(r()-.5)*1.4))m.box(0,0,.035,.16+r()*.2,.14+r()*.18,.08,pick(PEBBLE))
     if(!sandy&&r()<.5&&put(at[0]+(r()-.5)*1.5,at[1]+(r()-.5)*1.8))m.box(0,0,0,.12,.12,.34+r()*.4,pick(RUSH))
    }
    continue
   }
   if(wet>.45&&roll<wet*.5){
    if(snowy){
     // snow lies deepest where the ground is lowest, and the wind packs it level
     m.box(0,0,0,1.5+r()*2.4,1.3+r()*2,.16+r()*.2,'#eef4f8')
     m.box(0,0,0,1+r()*1.6,.9+r()*1.4,.24+r()*.2,'#f6f9fc')
     continue
    }
    // A DAMP HOLLOW. Everything that runs off the field round it stops here, so the ground is dark
    // and bare in the middle, the rushes stand round the rim, and after rain there is water in it.
    // In sand there is no "after rain": a desert hollow is a blow-out, floored with the coarse grit
    // the wind could not lift, and the only thing standing in it is scrub.
    const floor=sandy?SILT:DAMP
    m.box(0,0,0,2+r()*2.6,1.8+r()*2.2,.02,pick(floor))
    const in2=[x+(r()-.5)*.9,y+(r()-.5)*.9]
    if(put(...in2))m.box(0,0,.02,1.1+r()*1.5,1+r()*1.3,.02,pick(floor))
    place(x,y)
    if(!sandy&&r()<.3+wet*.3)m.box(0,0,.04,.9+r()*1.3,.8+r()*1.1,.015,pick(STANDING))
    const n=3+((r()*4)|0)
    for(let i=0;i<n;i++){
     const a=i/n*6.283+r(),d=1+r()*1.5
     if(!put(x+Math.cos(a)*d,y+Math.sin(a)*d))continue
     m.box(0,0,0,.1,.1,.5+r()*.6,sandy?pick(pal.blade):pick(RUSH))
    }
    continue
   }
   if(dry>.45&&roll<dry*.45&&!snowy){
    if(r()<.42){
     // A TUSSOCK. Grass on a dry rise grows in hummocks with bare ground between them, and in a
     // cubey world a hummock is two boxes. Kept under half a metre on purpose: ground cover is
     // decoration and has no collision, so nothing here may be big enough that driving through it
     // reads as driving through a hill.
     const w=1.4+r()*2.1, h2=.16+r()*.14
     m.box(0,0,0,w,w*(.75+r()*.45),h2,pick(SCALP))
     m.box((r()-.5)*.5,(r()-.5)*.5,h2,w*.66,w*.6,.1+r()*.13,pick(pal.blade))
     const n=3+((r()*3)|0)
     for(let i=0;i<n;i++){
      if(!put(x+(r()-.5)*w,y+(r()-.5)*w))continue
      m.box(0,0,0,.12,.12,.22+r()*.3,pick(pal.blade))
     }
     continue
    }
    // SCALPED TURF. The top of a rise is where the soil is thinnest, so the grass gives out and
    // what shows through is pale dry ground with the stones in it.
    m.box(0,0,0,1.4+r()*2.2,1.2+r()*1.9,.02,pick(SCALP))
    for(let i=0;i<2;i++){
     if(!put(x+(r()-.5)*2,y+(r()-.5)*1.8))continue
     m.box(0,0,.02,.18+r()*.3,.16+r()*.26,.07+r()*.1,pick(PEBBLE))
    }
    continue
   }
   // ...and where nothing dramatic is happening, the land still leans on what grows: grass is
   // greener and longer in the damp and shorter and yellower on the dry, which is the gradual half
   // of the same idea and covers far more ground than the features above.
   if(wet>.12&&roll<.3+wet*.45){
    const col=sandy?pick(pal.blade):pick(RUSH), n=3+((r()*4)|0)
    for(let i=0;i<n;i++){
     if(!put(x+(r()-.5)*.9,y+(r()-.5)*.9))continue
     m.box(0,0,0,.13,.13,.4+r()*.7+wet*.3,col)
    }
    continue
   }
   if(dry>.12&&roll<.26+dry*.4){
    const col=pick(DRY), n=2+((r()*3)|0)
    for(let i=0;i<n;i++)m.box((r()-.5)*.85,(r()-.5)*.85,0,.12,.12,.2+r()*.3,col)
    continue
   }
  }
  if(pal.volcanic){
   // VOLCANIC COUNTRY, which is the emptiest country in the game and the reason it reads as a flat
   // plane. Measured on the game's real terrain, 12 chunks a zone across seeds 413, 7 and 99:
   // Volcano 22.7 boxes in a 48 m square, Ash plains 24.8, Obsidian field 25.4, Lava fields 26.1,
   // Lava river 26.3 - against 820 for an oak wood and 1,251 for Redwood Hollow. ONE FORTIETH.
   // Not the colour: the emptiness.
   //
   // And every one of those 24 was STREET WEAR - tarmac patches, oil stains and manhole covers -
   // because `HARD` holds 'stone' and 'gravel' and nothing asked who laid them. A lava field is 50%
   // stone. So this branch is both halves of the same fix: the right things, and enough of them.
   //
   // IT READS THE LAND. city/terrain.js gives the volcano amp:36 - the most relief in the world -
   // and nothing was using it. Ash settles in the hollows and is scoured off the crests, the crust
   // breaks into plates and the cracks between them run ACROSS the fall, columns stand where the
   // ground is steep enough to have broken away, and anything loose ends up downhill. Same three
   // numbers the soil layer reads, off the same height field the car drives on.
   const L=land(x,y)
   const steep=ramp(.17,.45,L.fall), sink=ramp(.05,.26,L.dip), crest=ramp(.05,.26,-L.dip)
   const a=Math.atan2(L.dy,L.dx)                 // downhill, so anything loose runs the right way
   const across=a+Math.PI/2                      // along the contour, which is how crust cracks
   const ashy=zone==='Ash plains', glassy=zone==='Obsidian field'
   // the ground this country is painted (ground.js volcGround): pale grey ash, near-black volcano,
   // dark basalt everywhere else - so what stands on it is picked from the same family
   // ...and on the ash plains it keeps NEAR the ground's own grey. ASH's two pale values are the
   // drift and the ripple, which are meant to stand out; a whole field of crust plates in them
   // reads as paving slabs. Three rolls in four take one of the three middle greys.
   const ASH_PLATE=['#948f8f','#8c8787','#9b9696']
   const rock=()=>ashy?(r()<.75?pick(ASH_PLATE):pick(ASH)):glassy&&r()<.4?pick(OBSIDIAN):pick(BASALT)

   // BASALT COLUMNS. Where the ground is steep it has broken away, and what breaks away from a lava
   // flow is columns: a cluster of five-and-six-sided prisms of different heights, standing upright.
   // The one thing here that exists BECAUSE of the relief rather than in spite of it.
   if(steep>.42&&roll<steep*.42){
    const n=3+((r()*4)|0), w=.3+r()*.3
    for(let i=0;i<n;i++){
     const o=a+Math.PI+ (i/n)*6.283
     const cx=x+Math.cos(o)*(.2+r()*.9), cy=y+Math.sin(o)*(.2+r()*.9)
     place(cx,cy)
     const h2=.42+r()*.85
     m.box(0,0,0,w*(.8+r()*.5),w*(.8+r()*.5),h2,rock(),r()*Math.PI)
     if(r()<.35)m.box(0,0,h2,w*.6,w*.6,.06+r()*.07,pick(ASH))   // ash caught on a flat top
    }
    continue
   }

   // AN ASH DRIFT. Ash is dust: it settles out of the air and then the wind moves it, so it banks up
   // in the hollows and lies deepest where the ground is lowest. Two overlapping slabs rather than
   // one, each laid on the LOWEST ground under its own footprint, so a drift across a slope follows
   // the slope instead of hanging off the downhill lip of it.
   if(sink>.35&&roll<sink*.75){
    const w=1.6+r()*2.3, l=1.4+r()*2, o2=across+(r()-.5)*.9
    slab(x,y,w,l,.05+r()*.09,pick(ASH),o2)
    const ox=(r()-.5)*w*.7, oy=(r()-.5)*l*.7
    slab(x+ox,y+oy,w*.7,l*.7,.10+r()*.12,pick(ASH),o2)
    // pumice floats on the drift: the froth the eruption threw, pale and much lighter than the rock
    for(let i=0;i<2;i++){
     const px=x+(r()-.5)*w, py=y+(r()-.5)*l
     place(px,py);m.box(0,0,0,.2+r()*.3,.18+r()*.26,.14+r()*.18,pick(PUMICE))
    }
    continue
   }

   // SCOURED BASALT ON A CREST. The wind takes the ash off the high ground, so what shows there is
   // the rock under it with the grit left in the lee of every lump.
   if(crest>.35&&roll<crest*.55){
    const w=1.2+r()*1.8, l=1+r()*1.5, o2=across+(r()-.5)*.9
    slab(x,y,w,l,.04,pick(BASALT),o2)
    const n=2+((r()*3)|0)
    for(let i=0;i<n;i++){
     const px=x+L.dx*(.5+i*.6)+(r()-.5)*.8, py=y+L.dy*(.5+i*.6)+(r()-.5)*.8
     place(px,py);m.box(0,0,0,.16+r()*.22,.14+r()*.2,.09+r()*.13,pick(SCORIA))
    }
    continue
   }

   // A COOLED CRUST PLATE, which is what most of this country IS. A lava surface cools into plates
   // with the heat still showing in the cracks between them - and a plate is BIG, so it is tiled
   // along the contour and each tile is laid on the lowest ground under itself. A single 3 m slab at
   // one sampled height is the husky sled's runner again.
   if(roll<(ashy?.16:.46)){
    const n=1+((r()*3)|0), w=1.1+r()*1.3, l=.9+r()*1.1
    for(let i=0;i<n;i++){
     const cx=x+Math.cos(across)*i*l*.92, cy=y+Math.sin(across)*i*l*.92
     // each plate a few degrees off the contour: plates that all share one angle read as tiling,
     // which is the flat-quad complaint this whole exercise is about
     const o2=across+(r()-.5)*.55
     slab(cx,cy,w,l,.05+r()*.07,rock(),o2)
    }
    // the crack between this plate and the next one, glowing where it is still hot. Never in the ash
    // plains, which has no lava in it at all - 38% gravel and not one lava sample in 3,721 chunks.
    if(!ashy&&r()<.42){
     const cx=x+Math.cos(a)*w*.55, cy=y+Math.sin(a)*w*.55, cw=.1+r()*.08, cl=l*(.8+r()*.7)
     lay(cx,cy,cw,cl,across)
     m.box(0,0,.01,cw,cl,.03,pick(GLOW),across)
    }
    continue
   }

   // A SPATTER CONE OR A FUMAROLE. A vent throws its own rim up round itself and stains the ground
   // yellow with what comes out of it - the one thing in this country that is not grey or black.
   if(roll<(ashy?.23:.6)){
    const R2=.5+r()*.6
    // the stain only where it has really been venting, and smaller than the rim
    const so=r()*Math.PI
    if(r()<.45){lay(x,y,R2*1.5,R2*1.5,so);m.box(0,0,0,R2*1.5,R2*1.5,.03,pick(SULPHUR),so)}
    const n=4+((r()*3)|0)
    for(let i=0;i<n;i++){
     const o=i/n*6.283+r()*.5
     const px=x+Math.cos(o)*R2, py=y+Math.sin(o)*R2
     place(px,py);m.box(0,0,0,.2+r()*.24,.18+r()*.22,.18+r()*.26,pick(SCORIA))
    }
    lay(x,y,R2*.7,R2*.7,so);m.box(0,0,.03,R2*.7,R2*.7,.04,pick(OBSIDIAN),so)  // the hole, dark
    continue
   }

   // A VOLCANIC BOMB: a lump thrown out molten, rounded in the air, landed hard enough to throw a
   // thin apron of ash out round where it hit. The apron is wide and flat, so it is laid; the bomb
   // is upright, so it is placed.
   if(roll<(ashy?.34:.7)){
    const w=.5+r()*.8
    slab(x,y,w*2.6,w*2.4,.035,pick(ASH))
    place(x,y)
    m.box(0,0,.035,w,w*(.8+r()*.4),w*(.5+r()*.35),rock())
    m.box(0,0,.035+w*.5,w*.66,w*.6,w*.3,rock())
    continue
   }

   // AN OBSIDIAN SHARD, in the field that is made of them: glass cooled too fast to grow crystals,
   // so it breaks into blades rather than blocks. Only where the painter already draws the glassy
   // patches, which is the one zone of the six that is named for them.
   if(glassy&&roll<.82){
    const n=2+((r()*3)|0)
    for(let i=0;i<n;i++){
     const px=x+(r()-.5)*1.4, py=y+(r()-.5)*1.4
     place(px,py);m.box(0,0,0,.1+r()*.1,.3+r()*.5,.2+r()*.34,pick(OBSIDIAN),r()*Math.PI)
    }
    continue
   }

   // WIND-COMBED ASH, which is what an ash plain really looks like close up: dust worked into long
   // low ridges, the same shape the wind makes in a snowfield. The emptiest zone of the six gets the
   // thing that covers the most ground, because Ash plains has twice as many chunks as Lava fields
   // and nothing in it that moves.
   if(ashy&&roll<.56){
    // SHORTER AND WIDER THAN THE FIRST ATTEMPT, which was 2.4-6.0 m long and 0.7-1.6 m across.
    // Now that lay() actually poses the angle those turned up on screen for the first time, and at
    // that aspect ratio they read as PLANKS scattered on the ground rather than as banks of dust.
    // A wind ridge in ash is a low broad swell, so: 1.8-3.4 long, 1.1-2.3 across, and flatter.
    const l=1.8+r()*1.6, o=across+(r()-.5)*.5, w1=1.1+r()*1.2, w2=.8+r()*.8
    slab(x,y,w1,l,.05+r()*.07,pick(ASH),o)
    slab(x+Math.cos(o+1.57)*.5,y+Math.sin(o+1.57)*.5,w2,l*.8,.03+r()*.05,pick(ASH),o)
    continue
   }

   // CLINKER. Whatever is left over is the rubble a flow pushes ahead of itself, running downhill
   // because that is where loose things go.
   {
    // CLINKER, and on the ash plains it is most of what you see. Lumps, not flats: a field of flat
    // quads is still a flat plane however many of them there are, and what makes this country read
    // as solid at eye level is the rubble standing in it. Four to eight, each on its own ground,
    // and a third of them the rusty black of oxidised cinder so the grey is broken.
    const n=(ashy?4:3)+((r()*(ashy?5:3))|0)
    for(let i=0;i<n;i++){
     const px=x+L.dx*(i*.6)+(r()-.5)*1.6, py=y+L.dy*(i*.6)+(r()-.5)*1.6
     place(px,py)
     const w=.16+r()*.34
     m.box(0,0,0,w,w*(.7+r()*.5),.12+r()*.26,r()<.35?pick(SCORIA):rock())
     if(r()<.3)m.box(0,0,.12+r()*.26,w*.6,w*.5,.07+r()*.1,pick(SCORIA))
    }
   }
   continue
  }

  if(pal.scree){
   // BARE ROCK COUNTRY. Starfall Basin 19.4 boxes a chunk, Kestrel Canyon 20.1, Karst pillars 23.8,
   // Vermilion Narrows 17.0 - the four lowest in the world, under even the volcano - and all of it
   // street wear, for exactly the same reason: their ground is 85-94% stone or gravel, `HARD` holds
   // both, and nothing asked whether a contractor had laid it. Oil stains and manhole covers on a
   // scenic basin.
   //
   // What bare rock has on it is the rock breaking up: blocks standing out of the grit, slabs that
   // have not moved yet, and everything smaller running downhill away from them.
   const L=land(x,y)
   const a=Math.atan2(L.dy,L.dx)
   const steep=ramp(.14,.42,L.fall)
   if(roll<.14){
    // a block standing clear of the scree, lichened where it has been still long enough
    const w=.8+r()*1.5, l=w*(.7+r()*.6), h2=w*(.45+r()*.45)
    m.box(0,0,0,w,l,h2,pick(BOULDER))
    if(r()<.45)m.box(0,0,h2,w*.6,l*.6,.08+r()*.08,pick(LICHEN))
    for(let i=0;i<2;i++){
     const px=x+L.dx*(.8+i*.7)+(r()-.5)*1.1, py=y+L.dy*(.8+i*.7)+(r()-.5)*1.1
     const sw=.2+r()*.32, sl=.18+r()*.28
     lay(px,py,sw,sl);m.box(0,0,0,sw,sl,.12+r()*.2,pick(SCREE))
    }
    continue
   }
   if(roll<.3){
    // a slab of the bedrock still in place, tiled along the contour so it follows the ground
    const n=1+((r()*2)|0), w=1+r()*1.4, l=.9+r()*1.2, o=a+Math.PI/2
    for(let i=0;i<n;i++){
     const cx=x+Math.cos(o)*i*l*.9, cy=y+Math.sin(o)*i*l*.9
     slab(cx,cy,w,l,.06+r()*.1,pick(SCREE),o)
    }
    continue
   }
   if(steep>.4&&roll<.3+steep*.3){
    // a scree run: everything loose on a rock slope is on its way to the bottom of it
    for(let i=0;i<5;i++){
     const px=x+L.dx*(i*.8)+(r()-.5)*1.2, py=y+L.dy*(i*.8)+(r()-.5)*1.2
     const w=.14+r()*.26, pl=w*(.7+r()*.5)
     // a mesa face is near vertical, and 36 cm of footprint across one is half a metre of fall
     lay(px,py,w,pl)
     m.box(0,0,0,w,pl,.08+r()*.16,pick(GRIT))
    }
    continue
   }
   if(roll<.72){
    // a patch of grit, with the bigger pieces sitting on it
    const w=1.1+r()*1.8, l=.9+r()*1.5
    slab(x,y,w,l,.03,pick(SCREE))
    const n=2+((r()*3)|0)
    for(let i=0;i<n;i++){
     const px=x+(r()-.5)*w, py=y+(r()-.5)*l, pw=.15+r()*.24, pl=.13+r()*.2
     lay(px,py,pw,pl);m.box(0,0,.03,pw,pl,.1+r()*.15,pick(GRIT))
    }
    continue
   }
   if(roll<.88){
    // the odd tuft, where enough grit has rotted down in a crack to hold a root
    const col=pick(DRY), n=2+((r()*3)|0)
    const tw2=.5+r()*.5, tl2=.45+r()*.45
    lay(x,y,tw2,tl2);m.box(0,0,0,tw2,tl2,.03,pick(ROCKTUFT))
    for(let i=0;i<n;i++)m.box((r()-.5)*.6,(r()-.5)*.6,.03,.11,.11,.17+r()*.26,col)
    continue
   }
   // and a bare flat shelf where the rock has split clean
   {const w=.6+r()*1, l=.5+r()*.9
    lay(x,y,w,l);m.box(0,0,0,w,l,.02,STONE)}
   continue
  }

  if(pal.candy){
   // THE CANDY BIOME, which was being dressed as a WOOD - brown leaf litter, fallen logs, moss and
   // toadstools on pink candy ground, 640 boxes a chunk of forest floor, because the zone is called
   // "Lollipop forest" and the test was a regex. The khaki rectangles in Robert's screenshot are
   // forest leaf-fall. Nothing here is brown now except the wafer and the chocolate, which are meant
   // to be, and the colours come from candyGround()'s own sprinkle list so the near layer and the
   // ground it lies on are the same sweetshop.
   const L=land(x,y)
   const sink=ramp(.06,.28,L.dip)
   // ICING POOLS where the ground is lowest, the way water does, and dries off the high ground:
   // the candy answer to the damp hollow, and the only place this biome reads the land at all.
   if(sink>.4&&roll<sink*.6){
    const w=1.5+r()*2.2, l=1.3+r()*1.9
    slab(x,y,w,l,.035,pick(SUGAR))
    slab(x+(r()-.5)*w*.6,y+(r()-.5)*l*.6,w*.6,l*.6,.06+r()*.05,pick(SUGAR))
    for(let i=0;i<3;i++){
     const px=x+(r()-.5)*w, py=y+(r()-.5)*l
     place(px,py);m.box(0,0,0,.22+r()*.2,.2+r()*.18,.2+r()*.2,pick(GUMDROP))
    }
    continue
   }
   if(roll<.26){
    // SPRINKLES. candyGround() paints sixty of them flat; these are the ones that landed on top of
    // each other, which is what makes them read as sprinkles rather than as a pattern.
    const n=4+((r()*5)|0)
    for(let i=0;i<n;i++){
     const px=x+(r()-.5)*1.3, py=y+(r()-.5)*1.3, sl=.3+r()*.22, so=r()*Math.PI
     lay(px,py,.09,sl,so);m.box(0,0,0,.09,sl,.08,pick(SPRINKLE),so)
    }
    continue
   }
   if(roll<.46){
    // A COTTON-CANDY TUFT - the candy biome's grass, and what the BLADES clumps should have been
    // all along. Pastel, soft-edged, and taller than it is wide.
    const col=pick(FLOSS), n=3+((r()*4)|0)
    for(let i=0;i<n;i++){
     const o=(r()-.5)*.8, p=(r()-.5)*.8, h2=.26+r()*.5
     m.box(o,p,0,.15,.15,h2,col)
     if(r()<.3)m.box(o,p,h2,.24,.24,.12,pick(FLOSS))
    }
    continue
   }
   if(roll<.6){
    // A GUMDROP, which is a jelly lump: wide at the bottom, narrower on top, and glossy.
    const w=.3+r()*.4
    m.box(0,0,0,w,w*(.85+r()*.3),w*.55,pick(GUMDROP))
    m.box(0,0,w*.55,w*.64,w*.6,w*.4,pick(GUMDROP))
    if(r()<.4)m.box(0,0,w*.95,w*.3,w*.3,.06,pick(SUGAR))      // sugar dusted on the top
    continue
   }
   if(roll<.72){
    // A SUGAR DRIFT: the candy answer to leaf-fall. Flat, pale, laid on the lowest ground under it,
    // and two overlapping squares rather than one, because one reads as a tile.
    const w=.7+r()*1.1, l=.6+r()*.9
    lay(x,y,w,l);m.box(0,0,.02,w,l,.04,pick(SUGAR))
    lay(x+w*.4,y+l*.35,w*.8,l*.8);m.box(0,0,.03,w*.8,l*.8,.04,pick(SUGAR))
    continue
   }
   if(roll<.82){
    // A WAFER SLAB, or a snapped candy cane: the thing that lies on the ground here instead of a
    // fallen log. Tiled so a long one follows the ground, same as the crust plates.
    const l=1+r()*1.6, o=r()*Math.PI, cane=r()<.45
    if(cane)for(let i=0;i<4;i++){
     const cx=x+Math.cos(o)*(i-1.5)*.34, cy=y+Math.sin(o)*(i-1.5)*.34
     lay(cx,cy,.22,.34,o);m.box(0,0,0,.22,.34,.19,i%2?'#ff3b4e':'#fff7f0',o)
    }
    else for(let i=0;i<2;i++){
     const cx=x+Math.cos(o)*(i-.5)*l*.5, cy=y+Math.sin(o)*(i-.5)*l*.5
     const ww=.5+r()*.3               // ONE roll. Rolling it twice lays the ground for one box and
     lay(cx,cy,ww,l*.5,o)             // then draws a different one.
     m.box(0,0,0,ww,l*.5,.1+r()*.08,pick(WAFER),o)
    }
    continue
   }
   if(roll<.92){
    // CHOCOLATE: buttons and chips, the dark note a page of pastel needs to read as anything at all.
    const n=2+((r()*3)|0)
    for(let i=0;i<n;i++){
     const px=x+(r()-.5)*1.1, py=y+(r()-.5)*1.1
     place(px,py);m.box(0,0,0,.22+r()*.2,.2+r()*.18,.07+r()*.08,pick(CHOC))
    }
    continue
   }
   // A MARSHMALLOW, left where somebody dropped it.
   m.box(0,0,0,.26+r()*.14,.26+r()*.14,.22+r()*.14,r()<.4?'#ffd1e8':'#fffdf6')
   continue
  }

  if(pal.ice){
   // A frozen lake was flat white from shore to shore. Pressure cracks run across it in long lines,
   // snow drifts where the wind left it, and the thin dark patches are the ones worth avoiding.
   if(roll<.4){
    const a2=r()*Math.PI
    for(let i=0;i<3;i++){
     const cl=1.1+r()*1.4, cx=x+Math.cos(a2)*(i-1)*1.3, cy=y+Math.sin(a2)*(i-1)*1.3
     lay(cx,cy,.1,cl,a2);m.box(0,0,0,.1,cl,.012,pick(ICE_CRACK),a2)
    }
   }else if(roll<.72){
    const w=1.1+r()*2.2, l=.9+r()*1.8
    slab(x,y,w,l,.03,pick(ICE_SNOW))                         // a drift, slightly proud of the ice
   }else if(roll<.88){
    const w=.8+r()*1.6, l=.7+r()*1.4
    lay(x,y,w,l);m.box(0,0,0,w,l,.01,pick(ICE_THIN))         // thin ice, darker
   }else{
    m.box(0,0,0,.3+r()*.4,.28+r()*.4,.07,pick(ICE_SNOW))     // a lump of broken ice
   }
   continue
  }
  if(pal.lava){
   // Lava was one flat orange. What it should be is mostly black crust with the heat showing
   // through the cracks between the plates.
   if(roll<.58){
    const w=1.2+r()*2.4, l=1+r()*2
    lay(x,y,w,l);m.box(0,0,0,w,l,.05,pick(CRUST))            // a cooled plate
   }else if(roll<.86){
    const a2=r()*Math.PI
    for(const t of [-1,1]){
     const gl=.8+r()*1.3, gx=x+Math.cos(a2)*t*.7, gy=y+Math.sin(a2)*t*.7
     lay(gx,gy,.14,gl,a2);m.box(0,0,.01,.14,gl,.02,pick(GLOW),a2)
    }
   }else{
    m.box(0,0,0,.26+r()*.4,.24+r()*.36,.12,pick(CRUST))      // a clinker standing proud
   }
   continue
  }
  if(pal.yard){
   // A yard, not a street: painted bays, things stacked on the ground, and water where it settled.
   if(roll<.26){
    // bay markings, in a long straight line rather than scattered
    const across=r()<.5, bl=3.4+r()*2.2
    const bw2=across?bl:.16, bl2=across?.16:bl
    lay(x,y,bw2,bl2);m.box(0,0,0,bw2,bl2,.012,pick(BAY))
   }else if(roll<.44){
    // a stack of pallets, low enough to be scenery rather than an obstacle
    const n=1+((r()*3)|0)
    lay(x,y,1.1,.9)
    for(let i=0;i<n;i++)m.box(0,0,i*.14,1.1,.9,.12,pick(PALLET))
   }else if(roll<.56){
    const w=1.3+r()*2.4, l=1+r()*1.8
    lay(x,y,w,l);m.box(0,0,0,w,l,.01,pick(PUDDLE))           // standing water on a flat apron
   }else if(roll<.68){
    m.box(0,0,0,.7+r()*.5,.6+r()*.4,.5+r()*.4,pick(CRATE))   // a crate left out
   }else if(roll<.8){
    const w=.9+r()*1.4, l=.8+r()*1.2
    lay(x,y,w,l);m.box(0,0,0,w,l,.015,pick(TARMAC))          // a patched apron
   }else{
    const w=.4+r()*.9, l=1.1+r()*1.8
    lay(x,y,w,l);m.box(0,0,0,w,l,.012,pick(STAIN))           // oil, which a yard has plenty of
   }
   continue
  }
  if(pal.hard){
   // EVERY MARK THAT STEPS AWAY FROM ITS CLUMP ASKS THE WORLD WHAT THE GROUND IS THERE, which is
   // this file's first rule and the one the gutter was breaking. A drift of leaves banked against a
   // kerb is spread over a metre, and a metre off a road through the volcano is basalt - so the
   // street's wear was spilling onto the country beside it, the mirror image of the swale that
   // walked its silt onto an apron (5,848 of them, tools/landform.mjs). Found by the colour test in
   // tools/groundcover-country.mjs: Volcano and Obsidian field were drawing kerb leaves and oil on
   // stone, and Ice cream park was drawing them on candy.
   const putLaid=(sx,sy,w2,l2,a3)=>{const q=palette(surface(sx,sy),zone);if(!q||!q.hard)return false
    lay(sx,sy,w2,l2,a3);return true}
   // how far this point is from the nearest kerb line: litter and leaves collect in the gutter, oil
   // runs down the middle of a lane, and a drain cover sits at the edge where one actually is
   const u=((x%B)+B)%B, v=((y%B)+B)%B, edge=Math.min(u,v,B-u,B-v)
   const gutter=edge>4.9&&edge<6.7
   if(gutter&&roll<.3){
    // leaves and grit banked against the kerb, in a short drift rather than one at a time
    const n=2+((r()*4)|0)
    for(let i=0;i<n;i++){
     const lw=.12+r()*.16, ll=.1+r()*.14, lx=x+(r()-.5)*1.1, ly=y+(r()-.5)*2.2
     if(putLaid(lx,ly,lw,ll))m.box(0,0,0,lw,ll,.02,pick(LEAVES))
    }
   }else if(gutter&&roll<.36){
    const w=.16+r()*.12, l=.12+r()*.1
    lay(x,y,w,l);m.box(0,0,0,w,l,.025,pick(LITTER))            // a cup, a flattened carton
   }else if(gutter&&roll<.42){
    // a drain cover against the kerb, its iron frame a touch darker
    lay(x,y,.62,.46);m.box(0,0,0,.62,.46,.03,IRON_DARK);m.box(0,0,.03,.5,.34,.02,IRON)
   }else if(roll<.62){
    // a patch where the road was dug up and filled in - the commonest thing on any street, and
    // smaller than the first attempt made it: a repair is the size of a trench, not of a lane
    const w=.7+r()*1.1, l=.6+r()*1.4
    lay(x,y,w,l);m.box(0,0,0,w,l,.015,pick(TARMAC))
   }else if(roll<.74){
    const w=.4+r()*.7, l=1.2+r()*2.2
    // NOT slab(): a road is flat on purpose, so there is nothing to follow, and a tiled mark
    // spreads - which put an oil stain a metre and a half off a Cupcake hills road onto the candy.
    lay(x,y,w,l);m.box(0,0,0,w,l,.012,pick(STAIN))             // oil, long and thin down a lane
   }else if(roll<.8){
    // a manhole: a square of iron with a lighter ring, which is what reads at this scale
    lay(x,y,.74,.74);m.box(0,0,0,.74,.74,.035,IRON_DARK);m.box(0,0,.035,.56,.56,.02,IRON)
   }else if(roll<.86){
    const w=.22+r()*.5
    lay(x,y,w,.1);m.box(0,0,0,w,.1,.012,PAINT)                 // the ghost of an old marking
   }else{
    // a crack, as two thin dark lines that do not quite meet
    const a2=r()*Math.PI
    for(const t of [-1,1]){
     const cl=.5+r()*.9, cx=x+Math.cos(a2)*t*.5, cy=y+Math.sin(a2)*t*.5
     if(putLaid(cx,cy,.07,cl,a2))m.box(0,0,0,.07,cl,.012,STAIN[0],a2)
    }
   }
   continue
  }
  if(roll<pal.rock*.1){
   // a stone, half sunk
   const w=.3+r()*.55
   m.box(0,0,0,w,w*.8,.14+r()*.16,STONE)
  }else if(pal.mush&&roll<pal.rock*.1+pal.mush*.06){
   // toadstools, in twos and threes
   const n=1+((r()*3)|0)
   for(let i=0;i<n;i++){const o=(i-1)*.22
    m.box(o,o*.6,0,.07,.07,.16,'#e8e2d2');m.box(o,o*.6,.16,.26,.26,.1,pick(MUSH))}
  }else if(roll<pal.rock*.1+(pal.mush||0)*.06+pal.log*.05){
   // a fallen log, mossed on top
   const len=1.8+r()*2.4, a=r()*Math.PI
   m.box(0,0,0,.42,len,.4,LOG,a)
   m.box(0,0,.33,.3,len*.86,.1,MOSS,a)
  }else if(roll<pal.rock*.1+(pal.mush||0)*.06+pal.log*.05+pal.fern*.2){
   // a fern: fronds leaning out from a centre
   const col=pick(pal.blade)
   for(let i=0;i<5;i++){const a=i/5*Math.PI*2
    m.box(Math.sin(a)*.22,Math.cos(a)*.22,.12,.16,.62,.1,col,a)}
   m.box(0,0,0,.2,.2,.3,col)
  }else{
   // a clump of blades, and sometimes a flower standing in it
   const col=pick(pal.blade), n=3+((r()*4)|0)
   for(let i=0;i<n;i++){
    const o=(r()-.5)*.8, p=(r()-.5)*.8, h=.3+r()*.55
    m.box(o,p,0,.13,.13,h,col)
   }
   if(r()<pal.flower){
    const o=(r()-.5)*.5, p=(r()-.5)*.5, h=.4+r()*.3
    m.box(o,p,0,.07,.07,h,'#4b7a3a')
    m.box(o,p,h,.26,.26,.12,pick(PETALS))
   }
  }
 }

 // UNDERGROWTH ROUND THE TREES.
 //
 // CORRECTION, and it matters because the wrong version is in this repo's history. This code used
 // to live in models.js inside the tree's own model, and I moved it here saying the position hash
 // was "dead in the cache" - that third.js builds a tree once at x:0,y:0 so o.x and o.y are always
 // zero. **That was wrong.** The cache I cited (looseGeo) is only for g.loose, things knocked
 // flying. Static chunk items go through a different path that passes the real item:
 //   m.ox=o.x; m.oy=o.y; m.oz=z; m.pose(0); prop(m,o)
 // so o.x and o.y inside prop() are true world coordinates, and the hash worked all along.
 //
 // The REAL reason the undergrowth was never seen is the second thing I found and then buried
 // under the wrong first one: a bush .75 m from the trunk sits under a 9 m pine's skirt, which
 // reaches about 2.4 m, and this camera looks down. It was drawn and hidden, not never drawn.
 //
 // The move here is still right, for the reason that survives: at the drip line, where it can be
 // seen, a bush inside the tree's own model fails tools/sizes.mjs - a pine's item box is
 // trunk-sized and the check rightly objects to a model drawn far wider at car height than the
 // thing you can hit. Ground cover is decoration that never claimed to be solid, so it has room.
 //
 // Radius comes from the same expression the pine canopy uses, so the ring lands just outside the
 // foliage rather than at a number guessed per species.
 for(const o of b.items||[]){
  if(o.gone)continue
  if(o.type!=='pine'&&o.type!=='oak'&&o.type!=='palm')continue
  // Three in four, so a wood has clearings in it. Keyed on the item's own grid position through
  // mix(), never a hand-rolled hash on metres - see the cabin smoke in happenings.js for why.
  const seed=mix(b.i*2654435761^b.j,Math.round(o.x/3),Math.round(o.y/3))
  if(seed%4===0)continue
  const R=Math.max(1.7,(3.1+(o.h||8)*.18)*.5+.6)
  const n=3+seed%3
  for(let k=0;k<n;k++){
   const a=seed*.7+k*(6.283/n)+(seed>>>5&7)*.19
   const x=o.x+Math.cos(a)*R,y=o.y+Math.sin(a)*R
   const g=surface(x,y)
   // Only on ground that would grow something. A bush on tarmac or sand is worse than no bush.
   const pal=palette(g,zone)
   if(!pal||pal.n<.3)continue
   place(x,y)
   // LITTER FIRST, then the bush. Flat patches of fallen needles and leaves, spread wider than the
   // bushes and lying on the ground rather than standing on it. A forest floor is mostly litter;
   // the bushes are the exception. Being flat, these read from above where anything upright at
   // this radius would be hidden under the canopy, and they cost one box each.
   // Four small scatters rather than two big ones. The first attempt used 1.5-2.7 m patches and
   // they read as door mats - rectangles that size, laid flat on open grass, look tilled rather
   // than fallen. Smaller and more numerous reads as litter, and overlapping pairs break the
   // rectangle, which is what stops a cubey game's flat quad from looking like a placed object.
   for(let q=0;q<4;q++){
    const a2=a+(q-1.5)*.84, r2=R*(.68+q*.23)
    const lx=o.x+Math.cos(a2)*r2, ly=o.y+Math.sin(a2)*r2
    const lg=surface(lx,ly)
    if(!palette(lg,zone))continue
    // WHAT FALLS HERE, which is a question about the country and the ground and not about trees.
    const F=fallOf(lg)
    const lit=F[(seed+k*3+q)%F.length]
    const lw=.6+((seed>>>q)&3)*.22, ll=.5+((seed>>>(q+4))&3)*.2
    // LAID, not placed. These are 0.6-1.3 m across and 5 cm thick - thin, wide, and meant to be
    // part of the surface, which is exactly tools/hangs.mjs's definition of a slab. Sampled at the
    // centre they stand clear of the ground at their downhill end wherever the ground falls, and
    // these are drawn in Cathedral Woods and on the Divide.
    lay(lx,ly,lw,ll)
    m.box(0,0,.02,lw,ll,.05,lit)
    // A second, offset square on top of the first: two overlapping quads read as a drift of
    // leaves, where one reads as a tile.
    if((seed>>>(q+2)&1)&&palette(surface(lx+.34,ly+.28),zone)){
     const sw=.5+((seed>>>q)&1)*.3
     lay(lx+.34,ly+.28,sw,.42)
     m.box(0,0,.03,sw,.42,.05,lit)      // lay() already moved the origin: do not offset it twice
    }
   }
   place(x,y)
   const tall=.42+((seed>>>(k+2))&3)*.14
   const S=shrubOf(g)
   m.box(0,0,0,.62,.58,tall,S[(seed+k)%S.length])
   m.box(0,0,tall,.42,.4,.16,S[(seed+k+1)%S.length])
   // and what sits on top of it: snow on an evergreen, a berry in a wood, a sprinkle on candy
   if(g==='snow')m.box(0,0,tall+.16,.5,.48,.11,'#f4f8fb')
   else if((seed>>>k&3)===0)m.box(.1,.1,tall+.16,.17,.16,.15,
    country==='candy'?SPRINKLE[(seed+k)%SPRINKLE.length]:(seed+k)%2?'#ffe28b':'#ff9268')
  }
 }
}

// THE COLOUR FAMILIES, BY NAME, for tools/groundcover-country.mjs. AT THE END OF THE FILE on
// purpose: a const is not hoisted, and LEAFFALL and BUSH are declared below palette(), so writing
// this up there threw 'Cannot access LEAFFALL before initialization' on import. The check asserts that no
// biome's colours turn up on another biome's ground - forest leaf-fall on candy, street tarmac on
// basalt - and it has to know which hex belongs to which family to do that. Hard-coding the hexes
// in the check would let the two drift apart silently, which is the whole failure mode here.
export const FAMILIES={
 LEAFFALL,BLADES,MUSH,BUSH,LOG:[LOG],MOSS:[MOSS],PETALS,
 TARMAC,STAIN,LITTER,LEAVES,IRON:[IRON,IRON_DARK],PAINT:[PAINT],
 BAY,PALLET,PUDDLE,CRATE,
 ASH,BASALT,SCORIA,PUMICE,SULPHUR,OBSIDIAN,CRUST,GLOW,
 SUGAR,SPRINKLE,GUMDROP,WAFER,CHOC,FLOSS,
 SCREE,GRIT,ROCKTUFT,BOULDER,PEBBLE,LICHEN,STONE:[STONE],SCALP,
 ICE_CRACK,ICE_SNOW,ICE_THIN,
 SAND_SCRUB,SNOW_SCRUB,DRY,DAMP,RUSH,SUBSOIL,SILT,STANDING,
 SNOWFALL,SANDFALL,ROCKFALL,SNOWBUSH,SANDBUSH,
}
