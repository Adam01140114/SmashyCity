// What the shape of the land does to how it looks: how high you are, and how steep.
//
// Nothing in this world knew its own altitude. A mountain in a green region was green to the summit,
// trees grew at any height, and the only way to tell you had climbed a thousand feet was the number in
// the corner of the screen. Climbing meant nothing, so there was no reason to climb.
//
// One rule, everywhere: above a line the ground goes to snow, and a little below that the trees give up
// first. It is a rule about height, not about any particular mountain, so every peak in every region
// gets it - including the ones nobody has built yet.
//
// The line wanders. A snow line at a constant height draws a contour round the hill like a bathtub ring,
// which is the one thing real snow never looks like, so three slow waves move it up and down by about
// twenty metres over a few hundred. The same three waves are written into the ground shader in
// city/third.js and tools/alpine.mjs holds the two copies to each other.
// overAt() is city/roads.js's own answer to "is there a road at this point in this chunk", and it is
// IMPORTED rather than copied: the high ground of seed 413 is almost all in chunks that carry road
// overlays - 455 of the 498 chunks with ground above the treeline - so a placer up here that skipped
// those chunks would have had 43 to work with, and one that rolled its own road test would be a second
// copy of a rule that is already written down. (The module cycle this makes - world.js imports this
// file, roads.js imports world.js - is the one roads.js and world.js are already in, and it is safe
// for the same reason: nothing here touches a roads.js binding until a chunk is built.)
import {overAt} from './roads.js'
import {mix} from './region.js'
export const LINE=78        // metres: the middle of the snow line
export const BAND=13        // metres: bare ground to full cover
// Measured against the world rather than guessed: 1.5% of the ground stands above 78 m and 2.4% above
// 60 m, so a line here means snow-capped summits and a bare rocky shoulder under them - rare enough to
// be worth driving up to, which is the point of it.
export const TIMBER=18      // metres: how far below the snow line the last trees stand
export const THIN=22        // metres: the band over which they shrink away to nothing

// The three waves. Keep in step with SNOW_GLSL below.
export const snowline=(x,y)=>LINE+9*Math.sin(x*.013)+7*Math.sin(y*.017+1.7)+4*Math.sin((x+y)*.029)

const clamp=(v)=>v<0?0:v>1?1:v
// How snowy a point is, 0 bare to 1 covered.
export const snowAt=(h,x,y)=>clamp((h-snowline(x,y))/BAND)
// The highest a tree grows here. Above it there is nothing but rock and snow.
export const timber=(x,y)=>snowline(x,y)-TIMBER
// What is left of a tree at this height: 1 full size down to 0, where it does not stand at all. Trees
// do not stop in a line either - they get shorter, then sparse, then absent.
export const standing=(h,x,y)=>clamp((timber(x,y)-h)/THIN)

// Steep ground is rock. Soil holds on a gentle slope and anything growing in it holds the soil; past
// about a one-in-three the lot of it has gone and what is left is the rock underneath. Measured against
// the world: a fifth of the ground is steeper than one in ten, but only a twentieth steeper than ROCK0,
// so this picks out the cliffs, the canyon walls and the mountain faces and leaves the fields alone.
//
// What shows through is not a grey from a palette - it is the ground's own colour with the life taken
// out of it, so a red canyon stays red and a green hill goes to its own grey-green. Faint bands by
// height on top: strata are what makes a rock face read as rock rather than as a steep lawn.
export const ROCK0=.35, ROCK1=.85, STRATA=11   // grade where rock starts and takes over; metres a band
// How much of the ground's colour the rock gives up. Enough to lose the grass, not so much that a red
// canyon turns grey - the banding does more of the work than the desaturation does.
export const BARE=.34
// (STRATA is the band spacing in metres; the shader uses 2*PI/STRATA as the frequency)
export const rockAt=grade=>{
 const t=(grade-ROCK0)/(ROCK1-ROCK0)
 return t<0?0:t>1?1:t*t*(3-2*t)
}

// The same two rules, for the ground shader. One string each so the copies cannot drift apart unnoticed.
// The numbers above are written into the shader rather than typed again beside it, so the two copies
// of each rule cannot drift apart at all. (GLSL needs a decimal point on every float; three.js's world
// y axis is the world's -z, which is why the line reads -vWorld.z where the JS reads y.)
const f=v=>Number.isInteger(v)?v+'.':String(v)
export const SNOW_GLSL=
 'float snowLine='+f(LINE)+'+9.*sin(vWorld.x*.013)+7.*sin(-vWorld.z*.017+1.7)+4.*sin((vWorld.x-vWorld.z)*.029);'+
 'float snow=clamp((vWorld.y-snowLine)/'+f(BAND)+',0.,1.);'
export const ROCK_GLSL=
 'float rock=smoothstep('+f(ROCK0)+','+f(ROCK1)+',vGrade);'+
 'if(rock>0.){'+
 'float lum=dot(gl_FragColor.rgb,vec3(.33,.5,.17));'+
 'vec3 bare=mix(gl_FragColor.rgb,vec3(lum),'+f(BARE)+')*(.86+.11*sin(vWorld.y*'+f(+(Math.PI*2/STRATA).toFixed(4))+'));'+
 'gl_FragColor.rgb=mix(gl_FragColor.rgb,bare,rock);}'

// Nothing grows on the tops. Every module that builds a chunk puts its trees in b.items, so this runs
// over the finished chunk rather than inside any one of them - a rule about height applies to the
// mountain someone adds next year as much as to the ones here now. The ground height comes from the
// caller so this file stays clear of terrain.js, which already imports from world.js.
const TREES=new Set(['pine','snowpine','oak','palm','cypressHill','deadtree','cactus','alpine'])
export function alpineIn(seed,b,groundAt){
 let cut=false
 for(const o of b.items){
  if(!TREES.has(o.type))continue
  const left=standing(o.g??groundAt(seed,o.x,o.y),o.x,o.y)
  if(left>=1)continue
  if(left<=0){o.felled=true;cut=true;continue}
  // in the last band they are stunted rather than full grown: short, and no wider than they are tall
  o.h*=.45+left*.55
  const k=.6+left*.4
  o.w*=k;o.l*=k
 }
 if(cut)b.items=b.items.filter(o=>!o.felled)
 // and then what DOES stand up here goes in, on the finished chunk, for the same reason the tree rule
 // runs here rather than inside any one region's builder. Guarded on the chunk having coordinates at
 // all: tools/alpine.mjs calls this with a bare {items:[...]} to check that the tree rule takes only
 // trees, and a placer has nowhere to put anything in a chunk that is not anywhere.
 if(Number.isFinite(b.i)&&Number.isFinite(b.j))alpineProps(seed,b,groundAt)
 return b
}
// ---------------------------------------------------------------------------------------------
// WHAT STANDS ABOVE THE TREELINE.
//
// Until these ten went in, nothing did. The rule above takes the trees off the tops, and what it
// left behind was the emptiest ground in the game: bare rock, snow cover, and the stumps of a wood
// that stops. You can drive to a summit and there is nothing up there to have driven to.
//
// So the ten high models in city/models-n-alpine.js are placed HERE, off the same snow line, for the
// same reason the tree rule lives here: it is a rule about HEIGHT, not about any particular mountain,
// so every peak in every region gets it - the pass, the divide, the north shore, the valleys, and
// the ones nobody has built yet. The snow country's own eight models (snowpine, snowDrift, cairn,
// frozenPool, icerock, woodpile, hut, sled) are placed by city/world.js off the snow BIOME, which is
// a different question with a confusingly similar answer: a snow region can sit at sea level and a
// summit in a green region is above the line. These ten belong to the line.
//
// THE KINDS ARE STEPPED THROUGH FROM AN INDEX, NOT DRAWN INDEPENDENTLY. RENOVATION.md, "a model
// placed too thinly is a model no check ever measures": tools/connected.mjs, tools/modelsplit.mjs and
// tools/modelcards.mjs each sweep the world for ONE placed example of each type and SKIP a type they
// cannot find, so ten independent draws of about 2% each is ten chances for a model to be in the game
// and outside every instrument with every run green. Stepping the kind from k plus a per-chunk offset
// (the pattern city/earth.js uses for the valley woods) gives a chunk several DIFFERENT kinds, and no
// kind can be systematically absent from a sample of chunks.
//
// THE BLOCKING ONES CLAIM UNDER 6 m2 OF FOOTPRINT, which is the line city/civic.js groundworks() draws:
// anything blocking and bigger than that, standing on a slope, gets masonry courses under it, and a
// concrete standing under a krummholz mat or a marmot burrow is absurd (city/earth.js says the same
// thing about a charcoal clamp). The three wide ones - the burrow, the snow bridge and the wind slab -
// are ground you drive over and carry no `mat` at all, so they are not blocking and get none.
//
// AND EACH ONE DECLARES THE BAND OF SNOW COVER IT BELONGS IN, which is not decoration and was not in
// the first version. The treeline stands 18 m BELOW the snow line (TIMBER above), so "above the
// treeline" is a band that begins on bare rock and only later turns white - and placed on height
// alone, half of these landed on green ground: measured on seed 413, 18 of 54 ice falls and 18 of 43
// glacier snouts were standing on bare hillside with no snow within twenty metres of them. An ice
// fall on green grass is not a near miss, it is the wrong object. Found by driving to one and
// LOOKING, after the counts had all come back green.
//
//   0 to .55   krummholz      the last tree, which is a treeline thing and not a snowfield thing
//   0 to 1     moraine        rubble, which the ice left behind wherever it has been
//   0 to 1     rimeBoulder    rime freezes out of cloud onto bare rock as readily as onto snow
//   0 to .5    marmotBurrow   a marmot digs where there is ground and something growing on it
//   .15 to 1   snowFence      built where the snow drifts, so it wants some snow to drift
//   .45 to 1   avalancheCone  all five of these need a winter's snow above them to exist at all
//   .5 to 1    iceFall
//   .55 to 1   windSlab
//   .55 to 1   snowBridge
//   .75 to 1   glacierSnout   and a glacier is the highest thing in this world
const HIGH=[
 ['krummholz'    ,2.6,2.2,1.3 ,'wood' ,0  ,.55],  // wind-flagged treeline scrub, lying down
 ['windSlab'     ,3.6,3  ,.65 ,null   ,.55,1  ],  // a packed plate with its fracture crown
 ['moraine'      ,4.4,1.3,1.25,'stone',0  ,1  ],  // the unsorted ridge a glacier pushed up
 ['snowFence'    ,3.8,1.5,1.6 ,'wood' ,.15,1  ],  // slatted palings and the drift they make
 ['rimeBoulder'  ,2.6,2.2,2.2 ,'stone',0  ,1  ],  // rime feathers down one face of a block
 ['marmotBurrow' ,3.4,2.8,.8  ,null   ,0  ,.5 ],  // a fan of earth with a black hole in it
 ['iceFall'      ,2.4,2.2,4   ,'stone',.5 ,1  ],  // a cascade caught in the act
 ['snowBridge'   ,4.8,3.2,1.1 ,null   ,.55,1  ],  // a roof over a gully, half fallen in
 ['avalancheCone',2.9,2  ,1.9 ,'stone',.45,1  ],  // the dirty heap at the foot of a chute
 ['glacierSnout' ,2.9,2  ,3   ,'stone',.75,1  ],  // where the ice ends, and the portal under it
]
// Chunks that decide their own surface in ways no placer can see from outside: water, the military's
// gravel, a town's paving, a trail, the vineyard treads. The same list city/fauna-snow.js keeps, for
// the same reason, minus the ones that cannot be high.
// (`over` is NOT on this list. A chunk with road overlays is where nearly all the high ground is, and
// overAt() below answers the only question those overlays raise.)
const plain=b=>b.rural&&!b.lake&&!b.bw&&!b.mil&&!b.site&&!b.trail&&!b.vines&&!b.hw&&!b.hw2
// HOW LEVEL IS LEVEL ENOUGH. An item sits at the ground height under its own MIDDLE, so a 4.8 m snow
// bridge dealt onto a mountainside is a shelf hanging off the slope - the same trap city/world.js hit
// with the frozen tarn. Measured across the model's own footprint, both axes, never one radius off
// both (RENOVATION.md: the lava tube's scree).
//
// AND IT IS A GRADE, NOT A DROP. Held to a fixed drop, a 4.8 m snow bridge was being asked to stand
// on a quarter of the grade a 2.4 m ice fall could - so the longest models were rejected far more
// often than the short ones, and the snow bridge came out at seven in the whole world: below the
// density at which tools/connected.mjs and tools/modelsplit.mjs find an example of it at all, which
// is a model in the game and outside every instrument. One rule, applied to each item's own size.
const bench=(seed,G,x,y,w,l)=>Math.max(
 Math.abs(G(seed,x-w/2,y)-G(seed,x+w/2,y))/w,
 Math.abs(G(seed,x,y-l/2)-G(seed,x,y+l/2))/l)
export function alpineProps(seed,b,groundAt){
 if(!plain(b))return
 // ONE SAMPLE BEFORE ANY OF THE REST. alpineIn runs on every chunk in the game, and the high ground
 // is about one chunk in eight, so the common case has to cost a single ground height. 30 m of
 // margin: measured over a 113 x 113 chunk sweep of seed 413, no chunk holding a qualifying spot has
 // its middle more than 24.6 m below the treeline there.
 const mx=b.x+24,my=b.y+24
 if(groundAt(seed,mx,my)<timber(mx,my)-30)return
 const turn=mix(seed,b.i*3+7,b.j*5+11)>>>0
 // TWENTY DRAWS, which sounds generous and is not: measured over a 113 x 113 chunk sweep of seed
 // 413, 73% of them land below the treeline, 14% on ground too steep to stand on and 10% in the
 // wrong snow band for the kind being offered. Eight draws put the snow bridge at seven in the whole
 // world - below the density at which tools/connected.mjs and tools/modelsplit.mjs find an example
 // of a type at all, which is a model in the game and outside every instrument with every run green
 // (RENOVATION.md, "a model placed too thinly is a model no check ever measures"). It also means
 // every one of the ten kinds is offered in every high chunk rather than eight of them.
 for(let k=0;k<20;k++){
  const n=mix(seed^(k*2654435761),b.i,b.j)>>>0
  const u=10+n%28,v=10+(n>>>9)%28,x=b.x+u,y=b.y+v
  const g=groundAt(seed,x,y)
  if(g<=timber(x,y))continue                              // below the line the trees have it
  const [type,w,l,hgt,mat,lo,hi]=HIGH[(k+(turn>>>5))%HIGH.length]
  const cover=snowAt(g,x,y)
  if(cover<lo||cover>hi)continue                          // the wrong band for this kind
  if(bench(seed,groundAt,x,y,w,l)>ROCK0)continue          // past where the soil has gone there is no stance
  if(b.over&&overAt(b.over,u,v,2.4+Math.max(w,l)/2))continue
  if(b.items.some(o=>(x-o.x)**2+(y-o.y)**2<(3.4+Math.max(w,l)/2+Math.max(o.w||1,o.l||1)/2)**2))continue
  b.items.push({type,x,y,w,l,h:hgt*(.88+((n>>>19)&7)/28),g,
   mat,block:!!mat,style:(n>>>23)%6,owner:b.id,id:b.id+'/a'+b.items.length})
 }
}

