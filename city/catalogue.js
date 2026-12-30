// EVERY 3D MODEL IN THE GAME, NAMED AND SORTED.
//
// Robert: "first make a list of all the 3d models in the game. then create a page that shows all of
// them, labelled and organized by category... that way i can see all the assests in our game."
//
// This file is the list. models.html draws from it, and tools/catalogue.mjs holds it to the world:
// anything the world actually places that is not named here fails the suite, so the catalogue cannot
// quietly fall behind the game. That matters more than it sounds - the renovation is going to be
// worked through category by category, and a model missing from the list is a model nobody renovates.
//
// `renovate` is the order Robert asked for, most important first: "cars go first then nature stuff
// then npcs then city stuff, then inside buildings, then eveeything else" - which is the order of how
// much of each a player is looking at, and how close they get to it.

// The vehicles, in the order a player meets them: what you drive, then what you drive past, then what
// you have to go somewhere to find. (The models themselves are in city/models.js auto(); their sizes
// and handling in city/physics.js autos.)
export const VEHICLE_GROUPS=[
 {id:'player',name:'Cars you can own',why:'On screen every second you are driving, filling a third of the frame'},
 {id:'traffic',name:'Street traffic',why:'What the city is made of; you are alongside them constantly'},
 {id:'service',name:'Police, emergency and heavy',why:'The chase is the game, and a cruiser is a metre from your window'},
 {id:'water',name:'Boats and jet skis',why:'Whole zones are water'},
 {id:'air',name:'Aircraft',why:'Seen from below and from the cockpit'},
 {id:'other',name:'Everything else on wheels',why:'Rare, but enterable - every vehicle on the map is'},
]

export const CATEGORIES=[
 {id:'vehicles',name:'Vehicles',rank:1,
  why:'You are inside one for most of the game and looking straight at its back. Nothing else on this list is on screen as long or as close.',
  types:['vehicle','curbCar','barge','bushPlane','sled','tank']},

 {id:'nature',name:'Nature and terrain',rank:2,
  why:'The ground, and everything growing out of it. More of the frame than anything else, in every zone outside the city.',
  types:['oak','pine','palm','snowpine','birchstand','fallenlog','willowrow','deadtree','cypressHill','shrub','cactus','canopy',
   'splitTrunk','fungusStump',
   'boulder','crag','basalt','mesa','butte','volcano','lavacrust','glassflow','island','hillPot','spike','erratic','shalestep',
   'lavaTube','sulphurCrust',
   'hay','bale','cotton','tulipbed','vergeBloom','gardenBed','roseArch','planterRow','hedgewreck','tumbleweed','cow','basin',
   'trough','scarecrow',
   'seaStack','naturalArch','hoodoos',
   'fernClump','bramble','tidePool','driftwood','snowDrift','mudWallow',
   // the cold and the high (city/models-alpine.js): a drystone waymark on a pass, a frozen tarn
   'cairn','frozenPool',
   // The mesa country beyond Windward Downs (city/mesa.js). These were in the world and in no
   // category at all until the catalogue sweep was widened to +-60 and finally reached them.
   'mesaRock','crystal','bloom',
   // the bamboo forest (city/models-bamboo.js): a clump of moso cane, which is the one plant in this
   // game that is many thin verticals with the leaves only at the top rather than a trunk and a
   // canopy, and the pale limestone tower its Karst pillars are named for - added only after the zone
   // was looked at in the game, where the `crag` and `butte` it reused came out volcanic black and
   // desert red with every check still green
   'bambooStand','karstTower',
   // The valley woods (city/models-n-woodland.js): what is actually on a forest floor, as against
   // what stands on it.
   'coppiceStool','hollyBush','nurseLog','bluebellCarpet','charcoalStack','badgerSett','streamCrossing','ivyTrunk','mossBoulder','toadstoolRing',
   // The dry country (city/models-n-dry.js), chosen so that none of the ten reads like the cactus,
   // the tumbleweed or a boulder at speed - including three that are GROUND you drive over, which
   // the desert had none of.
   'ocotillo','joshuaTree','agave','pricklyPear','cholla','deadSaguaro','boneHeap','sandRipples','saltCrust','washStones',
   // the new coast (city/models-n-coast.js): the beach itself, placed on the Breakwater Run's west
   // shore - a marram dune with a blowout, salt marsh turf, a shingle storm bank, a barnacled rock,
   // the kelp wrack line, a shell midden, a timber groyne, a mussel bed, sea holly and a pile of
   // washed-up net floats. Each is a different BAND of a sorted shore, so none of them reads at
   // distance like the seaStack, island, tidePool, driftwood, basin or palm already on this coast
   'marramDune','saltMarsh','shingleBank','barnacleRock','wrackLine','shellMidden','timberGroyne',
   'musselBed','seaHolly','netFloats',
   // the marsh (city/models-n-wetland.js): the river's two margins and the lake shore, placed by
   // city/riverside.js - reeds and bulrush standing in the shallows, lilies and duckweed on the
   // flat of it, a peat pool and a sphagnum hummock on the wet ground behind the line, a drowned
   // willow, and the three things that say people come here: a boardwalk, a sluice and a heron's post
   'reedBed','cattails','bogPool','sphagnumMound','waterLilies','duckweedMat','willowStump',
   'boardwalk','sluiceGate','heronPole',
   // the grassland and the farmland (city/models-n-grass.js), placed by city/outdoors.js foothills():
   // the rough grazing itself, what digs in it, how you get through a boundary and over one, and the
   // fortnight between a hay meadow being cut and the bales standing in it
   'thistleClump','gorseBush','heatherPatch','meadowGrass','antHill','moleRun','rabbitWarren','fieldGate','stile','cutMeadow',
   // the cultivated and garden planting (city/models-n-garden.js), placed by city/gardens.js in the
   // four zones somebody tends: the Orchards, the hillside smallholdings of The Heights, the
   // medieval Fields and the Polder farms. These ten are the only planting in the game laid out in
   // ROWS, clipped to shape or arranged by colour - a vineyard is worth having because it is dead
   // straight across a curved hill, and the straight line is what tells you the hill is a hill. The
   // wild growth already here (gorse, bramble, fern, heather, reed) is all MASS, so none of these
   // reads like any of it at speed.
   'vineRow','laidHedge','topiaryYew','formalBed','allotmentPlot','glassHouse','polyTunnel',
   'espalierWall','pleachedLimes','nurseryRows',
   // the new rock formations (city/models-n-rock.js), on the hillside west of the tram and up the
   // snow slopes of every massif. There were already fourteen ways of saying "rock" in this game and
   // every one of them is a MASS you drive round, so each of these ten had to be a different
   // SILHOUETTE at speed rather than another lump: a pile of slabs that gets wider as it rises, a
   // block on a waist, a lintel on legs with daylight under it, a fan of waste spreading downhill, a
   // long straight wall, a gap you can see into, a cracked floor, a mouth you look into, a line of
   // stones getting smaller, and layers standing on the tilt.
   'tor','balanceRock','dolmen','screeFan','cliffFace','slotMouth','limePavement','rockShelter',
   'erraticTrain','tiltedBeds',
   // the high country (city/models-n-alpine.js): what stands ABOVE the treeline, which until these
   // went in held nothing but bare rock, snow cover and the stumps of trees the altitude rule had
   // already taken out. Placed by city/alpine.js off the same snow line, so every mountain in every
   // region gets them. None of the ten is massed in white, because up there the GROUND is white -
   // they are rock, earth, timber, dirty avalanche snow and saturated ice, and each reads as a
   // different silhouette from the snowpine, snowDrift, cairn, frozenPool, icerock, woodpile, hut
   // and sled the snow already had.
   'krummholz','windSlab','moraine','snowFence','rimeBoulder','marmotBurrow','iceFall','snowBridge',
   'avalancheCone','glacierSnout',
   // the river (city/models-n-river.js), placed by city/riverside.js on the medieval river: 192 chunks
   // whose only furniture was a landing, a boat and a weir - three man-made things and nothing the
   // river itself does. Each of the ten is a different READING rather than a tenth pool: the one
   // vertical water, a bowl you look down into, broken white in open channel, slack water that is not
   // moving, a tangle of timber, architecture built by an animal, the only vertical earth, graded
   // ground you drive over, masonry and iron, and the one thing on the river above your head.
   'cascadeStep','plungePool','riverRapids','eddyPool','logJam','beaverDam','cutBank','gravelSpit',
   'millRace','floodWrack',
   // deadwood, decay and fungi (city/models-n-dead.js), in the valley woods (city/earth.js) and
   // Cathedral Woods (city/scenic.js). Decay is what makes a wood look OLD rather than planted, and
   // the strongest of these read because of what they imply HAPPENED: rings on a stump mean somebody
   // felled it, an ash floor means fire came through, a trunk caught in a fork means a storm, a fence
   // with its wire down means nobody has walked this boundary in twenty years. Five of the obvious
   // ones were already in the game and are not repeated here - fallenlog and nurseLog both draw an
   // upturned root plate, toadstoolRing is the fairy ring, logstack is the strapped pile and deadtree
   // is the standing snag - so these ten are the silhouettes those left: a pale sawn disc with growth
   // rings on it, the only DIAGONAL mass in the game, a log with daylight through the bore, black
   // spars in white ash, a spiky heap of brash, a pit you look down into, a roof over firewood, a
   // fence line gone over, a column of nine bracket fungi, and the only white on a forest floor
   'sawnStump','hungTrunk','hollowLog','burntStand','brashPile','stumpCrater','logShelter',
   'rottenPosts','bracketStep','puffballPatch']},

 {id:'npcs',name:'People and creatures',rank:3,
  why:'The only things in the world that move like you do, and the ones you stand next to. Robert on the army ground: "these tiny men in green, they are super tiny as well." They are drawn by crew.js and foot.js rather than placed as world items, so CREW, FOOT and ANIMALS below are the list - a sweep of the world will never find one.',
  types:[]},

 {id:'street',name:'City streets',rank:4,
  why:'The furniture of every road you drive down, at bonnet height and a metre away.',
  types:['mesaPost','mesaSign','lamp','sign','streetsign','zonesign','markerpost','marker','post','rail','crail','fence','linepole',
   'bin','dumpster','cone','hydrant','busstop','postbox','rlight','signal','adboard','banner','reflector',
   'hazardrail','mesh','wirefence','ironfence','candyfence','sandfence','fieldfence','snowpole',
   'drystone','wall','col','hitch','guard','vent','scraps','glass','solar','ramp','deck','mooring','vista','viewer',
   'directory','guideStone','trailPost','pump','premiumPump','pricesign','helipad','target','grave',
   // the bamboo forest's street lamp (city/models-bamboo.js): a carved stone lantern, lit at night
   'stoneLantern',
   'bench','bollard','jumpPost','startline','strip','railtrack','tideSign','trailSign','windflag','scope','fishStand',
   // The kerb line (city/curb.js): the gutter channel, kerb face, kerb top and edge course that
   // follow a road's longitudinal grade and cross slope, and the retaining wall at the back of a
   // verge where the land behind stands clear of it. FURNITURE OF A STREET, not a building, and
   // this is not a filing preference - tools/scale.mjs measures everything in `buildings` against
   // the player and fails anything over 8 m across that is under two players tall, which a 19.6 m
   // run of kerb 1 m high and a 17.2 m retaining wall are and always will be. They sat in
   // `buildings` and the only thing hiding it was an earlier failure in the same check.
   'kerbRun','vergeBank']},

 {id:'buildings',name:'Buildings and structures',rank:5,
  why:'The skyline, and what you crash into. Robert: "some buildings for example are just like miniuture compared ot the player."',
  types:['dish','house','gable','tudor','cabin','farmhouse','lodge','hut','shop','mart','northShop','ridgeCafe',
   'office','skyscraper','depot','barracks','hangar','terminal','atctower','fueltank','barn','roadbarn','saloon',
   'firehall','policehq','hospital','garage','terrace','haunted','ginger','keep','ruin','playset',
   'watchtower','firetower','watertower','tower','turret','silo','windmill','well','obelisk','column','arch',
   'minipyramid','roofdoor','troof','span','pier','railPier','dock','footbridge','crane','scaffold','girders',
   'pylon','gantry','skilift','tportal',
   // the venues (city/models-venues.js) - these were renovated and then missing from this page for
   // hours, because tools/catalogue.mjs sweeps a fixed set of chunks and none of theirs came up in
   // it. A model nobody can see on the catalogue is a model nobody checks.
   'school','grandstand','pyramid','roadsideInn','shuttered','workbay','bayWall',
   // the bamboo forest's Tea village (city/models-bamboo.js): a timber house under a deep upswept
   // tiled roof, which is the silhouette that says where you are from two hundred metres off
   'teaHouse',
   // NOT 'parkade': models-venues.js draws one, but no generator ever places one. Two independent
   // sweeps agree - 9,211 chunks and 6,561 chunks, no parkade in either. The model is kept (and was
   // renovated) so whoever wires it up gets a finished one, but a page of what is in the game should
   // not show a building the game never builds.
   'adit','beacon','beaconHouse','diner','headframe','icehut','kiln','landing','lock','mast','millWheel','palace','receiver','ridgeHouse','skyarch','staithe','suspension','villa','weir','windpump','oreRail']},

 {id:'interiors',name:'Inside buildings',rank:6,
  why:'Robert: "the staitrs are fake and the elevator is fake... these building dont even have real doors." Every one of these is a room you can walk into.',
  types:['ifurn','iglow']},

 {id:'props',name:'Everything else',rank:7,
  why:'Pick-ups, camp gear, set dressing and the sweet-shop zones. Small, numerous, and usually underfoot.',
  types:['coin','repair','crate','container','barrel','woodpile','logstack','sandbag','stall','farmstall',
   'tent','flag','windsock','umbrella','parasol','snowman','candycane','lollipop','gumdrop','marshmallow',
   'icecream','cupcake',
   'bivouac','campfire','oreCart','rowboat','skiff','tires','trailCache']},
]

// The interior layouts, which are models in every sense that matters even though the world files them
// all under one type. These are the rooms you walk into.
export const INTERIORS=['home','barn','shop','diner','saloon','office','police','hospital','haunted','tower','hall','tomb']

// The characters, and the things on two or four legs that are not you. Drawn by city/crew.js and
// city/foot.js rather than placed as world items, so no sweep of the world will ever find them.
export const CREW=['Bogo','Panda','Jojo','Soto','Bearito','Mormo','DJ Duck']
export const FOOT=['officer','K9 dog','pedestrian','soldier']
export const ANIMALS=['gull','owl','dolphin','duck','horse','fish','coyote','roadrunner','pigeons','strayCat','pelican','seal','goats','geese','guardDogs','jackrabbit','bats','crows','heron','swan','vulture','lavaLizard','wolves','moose','fox','boar','panda','redPanda','butterflies','beeSwarm','dragonflies','mothCloud','fireflies','antTrail','grasshoppers','spiderWeb','locustSwarm','dungBeetle','skein','starlings','swallows','stork','woodpecker','barnOwl','pheasant','magpies','kingfisher','goldenEagle','whale','orca','manta','jellyfish','shark','cormorant','oystercatcher','turtle','puffin','gannet','rabbit','squirrel','hedgehog','badger','weasel','marmot','raccoon','opossum','otter','beaver','hens','cockerel','turkeys','guineaFowl','pigs','donkeys','alpacas','sheepdog','rabbits','ducklings','arcticFox','snowyOwl','arcticHares','ptarmigan','lemmings','ermine','snowGeese','walrus','huskies','ravenKill','rattlesnake','roadSnake','desertIguana','monitorLizard','wallGeckos','tortoise','logTerrapins','lilyFrog','mudCroc','hotSkinks','beaverDam','waterVole','moorhen','bittern','coots','grebe','lapwings','curlew','marshHarrier','brownBear','bearFishing','bison','elk','ibex','yak','mustangs','lynx','cougar','muskOx',
 // the dark and the underground (city/fauna-night.js): twelve animals that are out after sunset or
 // live in a hole, each with a daytime form so a player who never drives at night still meets them
 'mole','rats','nightjar','skunk','porcupine','armadillo','burrowingOwl','toad','tawnyOwl','ghostCrabs','sandMartins','scorpion']

export const byRank=()=>[...CATEGORIES].sort((a,b)=>a.rank-b.rank)
export const categoryOf=type=>CATEGORIES.find(c=>c.types.includes(type))?.id||null
export const ALL_TYPES=CATEGORIES.flatMap(c=>c.types)
