// DRIVING THROUGH A BUSH, AND THE BUSH GOING EVERYWHERE.
//
// Robert: "the green nature road dividers should be bushes that you can drive through and it would
// have a cool visual effect as you drive through it showing that the bush went everywhere after
// being collided".
//
// Two halves, and the first one is the half a screenshot cannot answer. A car that has just been
// STOPPED by a bush and a car that has just DRIVEN THROUGH one are the same picture one frame later,
// so "it does not feel like a collision" has to be measured: the car's velocity, before and after,
// through the hook game.js actually calls.
//
// The second half is "a few leaves is a failure". That is a look, and a look is judged in the game -
// but the things that would quietly make it NOT a look are all numbers: how many pieces, how big the
// biggest one is (the dust plume passed every check it had while drawing a seven-metre cube in front
// of the car), how many colours, whether they are the bush's own colours, whether they are thrown
// the way the car was going, and whether they land rather than float away.
//
// Everything here goes through the real entry points - sceneCollision(), which is what game.js calls
// for every car on the ground, and eventArt(), which is what streets.js calls for every chunk in
// sight - so deleting either call site fails this check rather than passing it with the feature dead.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {generate} from '../city/world.js'
import {ground} from '../city/terrain.js'
import {autos} from '../city/physics.js'
import {sceneCollision,eventArt} from '../city/happenings.js'
import {leafAt,LEAF_LIFE,LEAF_AGAIN,LEAF_PIECES,LEAF_BURSTS} from '../city/destruction.js'
import {shrubPalette} from '../city/models-planting.js'
import {LEAF_AGAIN_SCALE} from '../city/destruction.js'
import {Model,prop} from '../city/models.js'

const SEED=413

// --- the world the test drives in: real chunks, real divider beds -------------------------------
// A stub world rather than the game's: all brushThrough asks of one is near(), base() and the clock,
// and the ITEMS are the real ones out of generate(), so a divider that stopped being planted, or
// went back to blocking, or moved its beds apart, fails here.
function pinned(){
 const chunks=new Map()
 for(let i=-16;i<16;i++)for(let j=-16;j<16;j++){
  const b=generate(SEED,i,j)
  if(b.items.some(o=>o.id?.includes('/med')))chunks.set(i+','+j,b)
 }
 assert(chunks.size>20,'only '+chunks.size+' chunks in 32x32 have a planted divider at all')
 return chunks
}
const chunks=pinned()
// a chunk with a divider down its SOUTH edge, which runs east-west, so a car driving east runs the length of it
let bed=null,chunk=null
for(const b of chunks.values()){
 const row=b.items.filter(o=>o.id?.includes('/med')&&Math.abs(o.y-b.y)<2)
 if(row.length>8){chunk=b;bed=row.sort((p,q)=>p.x-q.x);break}
}
assert(bed,'no chunk in 32x32 has a run of divider beds down its south edge')

const world={
 seed:SEED,
 base:o=>(o.gz??=ground(SEED,o.x,o.y))+(o.z||0),
 near(x,y,r){const out=[];for(const o of chunk.items)if(!o.gone&&Math.abs(o.x-x)<r+o.w&&Math.abs(o.y-y)<r+o.l)out.push(o);return out},
 at:()=>chunk,
 surface:()=>'road'
}
const driver=(x,y,ang,v)=>{
 const p=autos.sedan
 return {id:1,who:'player',hp:100,z:0,a:ang,x,y,vx:Math.sin(ang)*v,vy:Math.cos(ang)*v,v,p,ext:p.l*.3,r:p.w*.5}
}
const game=()=>{
 // a bush remembers when it was last burst (o.brush) and whether it has been FLATTENED (o.squash),
 // and these are the real shared items, so each section starts by forgetting both - otherwise
 // section 2 is testing section 1's cooldown, and now its wreckage too
 for(const o of chunk.items){delete o.brush;delete o.squash}
 const g={t:0,seed:SEED,world,cars:[],players:[],hour:13,mine:()=>true,emit(){},spray(){}}
 g.nearest=()=>g.cars[0]
 return g
}

// --- 1. the bed does not block, and driving through it is free ----------------------------------
{
 for(const o of bed)assert(!o.block,'a divider bed still blocks: game.js resolves a contact against it')
 const g=game(),a=driver(bed[0].x-6,bed[0].y,Math.PI/2,16)   // heading east, along the row
 g.cars.push(a)
 let bursts=0,moved=0
 for(let k=0;k<120;k++){
  g.t=k/60
  const vx=a.vx,vy=a.vy,spin=a.spin,z=a.z
  sceneCollision(g,a)
  // THE WHOLE POINT. Nothing in the pass-through may touch the car.
  if(a.vx!==vx||a.vy!==vy||a.spin!==spin||a.z!==z)moved++
  bursts=Math.max(bursts,(g.leaves||[]).length)
  a.x+=a.vx/60;a.y+=a.vy/60
 }
 assert(!moved,'driving through a bush changed the car '+moved+' times: it is a collision, not a pass-through')
 assert(bursts>=3,'driving 32 m along a divider burst only '+bursts+' bushes')
 assert(bursts<=LEAF_BURSTS,bursts+' bursts live at once against a cap of '+LEAF_BURSTS)
 console.log('bushburst: 32 m along a divider = '+bursts+' bushes in the air at once, and the car '
  +'lost no speed, no yaw and no height to any of them')
}

// --- 2. one burst: how many pieces, what size, what colour --------------------------------------
{
 // ACROSS the row, which is how a divider is normally met: the car is 2.14 m wide and the beds are
 // 2.3 m apart, so its flanks reach exactly one of them. (Driving ALONG the row, as section 1 does,
 // puts four under a 4.49 m car at once, which is right and is not what this section is measuring.)
 const g=game(),o=bed[4],a=driver(o.x,o.y,0,18)
 g.cars.push(a)
 g.t=1
 sceneCollision(g,a)
 const L=(g.leaves||[]).find(q=>q.x===o.x&&q.y===o.y)
 assert(L,'driving into a bush made no burst for it at all ('+(g.leaves||[]).length+' bursts in total)')
 assert(L.pieces.length>=20&&L.pieces.length<=LEAF_PIECES,
  'a bush came apart into '+L.pieces.length+' pieces; "a few leaves is a failure" and '+LEAF_PIECES+' is the design')
 // IT MUST NOT BE THE DUST PLUME: small pieces, many colours, and the bush's OWN colours
 // Measured as BULK, not as length: a 0.57 m twig is a twig, and the thing that would be wrong is a
 // slab or a cube. (The dust plume that got through every check it had was a seven-metre cube.)
 const mid=Math.max(...L.pieces.map(p=>[p.w,p.l,p.h].sort((x,y)=>y-x)[1]))
 const vol=Math.max(...L.pieces.map(p=>p.w*p.l*p.h))
 const big=Math.max(...L.pieces.map(p=>Math.max(p.w,p.l,p.h)))
 assert(mid<.42,'a piece is '+mid.toFixed(2)+' m across its second axis: that is a slab, not a leaf')
 assert(vol<.09,'a piece is '+vol.toFixed(3)+' cubic metres: that is a plume, not a leaf')
 assert(big<.7,'a piece is '+big.toFixed(2)+' m long, which is most of the bush')
 const cols=new Set(L.pieces.map(p=>p.col))
 assert(cols.size>=5&&cols.size<=10,'a burst is '+cols.size+' colours; the house rule is five to ten')
 const pal=shrubPalette(o.x,o.y)
 const own=new Set([...pal.greens,pal.bloom,pal.twig,pal.soil])
 for(const c of cols)assert(own.has(c),'a burst threw '+c+', which is not a colour this bush is drawn in')
 const greens=[...cols].filter(c=>pal.greens.includes(c))
 assert(greens.length>=3,'only '+greens.length+' of the bush\'s greens are in the air: it reads as one colour')
 assert(cols.has(pal.twig),'no twig brown in the burst: it is all leaves and no wood')
 // varied sizes, not one size repeated
 const sizes=new Set(L.pieces.map(p=>p.w.toFixed(3)))
 assert(sizes.size>=6,'only '+sizes.size+' distinct piece sizes: the burst is uniform')
 console.log('bushburst: one bush = '+L.pieces.length+' pieces, '+cols.size+' of its own colours ('
  +greens.length+' greens, twig brown, bloom), biggest '+big.toFixed(2)+' m, '+sizes.size+' sizes')
}

// --- 3. they go the way the car was going, they tumble, and they land ---------------------------
{
 const g=game(),o=bed[5]
 for(const ang of [0,Math.PI/2]){                       // driven at from the north and from the west
  g.leaves=[];g.t=10
  const a=driver(o.x,o.y,ang,20)
  g.cars=[a]
  delete o.brush
  sceneCollision(g,a)
  const L=g.leaves[0]
  const ux=Math.sin(ang),uy=Math.cos(ang)
  const along=L.pieces.reduce((s,p)=>s+p.vx*ux+p.vy*uy,0)/L.pieces.length
  const side=L.pieces.reduce((s,p)=>s+Math.abs(p.vx*uy-p.vy*ux),0)/L.pieces.length
  assert(along>side,'the leaves went '+along.toFixed(1)+' m/s down the road and '+side.toFixed(1)
   +' m/s across it: they are not thrown the way the car was going')
  assert(L.pieces.every(p=>Math.abs(p.sp)>2),'a piece is not tumbling')
  // every piece gets off the ground, comes back down, and is at rest well before its life is out
  let highest=0,airborne=0
  for(const p of L.pieces){
   let top=0
   for(let u=0;u<=LEAF_LIFE;u+=1/60){
    const q=leafAt(L,p,u)
    assert(q,'a piece vanished at '+u.toFixed(2)+' s, inside its '+LEAF_LIFE+' s life')
    assert(q.z>=L.z-.01,'a piece fell through the ground to '+q.z.toFixed(2))
    top=Math.max(top,q.z-L.z)
   }
   highest=Math.max(highest,top)
   if(top>.6)airborne++
   const end=leafAt(L,p,LEAF_LIFE*.92)
   assert(end.z-L.z<.35,'a piece is still '+(end.z-L.z).toFixed(2)+' m up at the end of its life: it floats')
   assert(end.w<p.w&&end.l<p.l,'a piece does not shrink away at the end: it will pop out of existence')
  }
  assert(leafAt(L,L.pieces[0],LEAF_LIFE+.01)===null,'a piece outlives LEAF_LIFE')
  assert(highest>1.2,'the burst only reached '+highest.toFixed(2)+' m: it does not go everywhere')
  assert(airborne>L.pieces.length*.6,'only '+airborne+' of '+L.pieces.length+' pieces left the ground')
 }
 console.log('bushburst: thrown the way the car was going from both approaches, every piece tumbles, '
  +'leaves the ground, lands, and shrinks away before its life is out')
}

// --- 4. the same bush is not burst twice in a frame, and can be burst again later ----------------
{
 const g=game(),o=bed[6],a=driver(o.x,o.y,0,15)
 const mine=()=>(g.leaves||[]).filter(q=>q.x===o.x&&q.y===o.y).length
 g.cars.push(a)
 g.t=100;sceneCollision(g,a)
 assert.equal(mine(),1,'one pass did not make one burst')
 g.t=100+LEAF_AGAIN*.5;sceneCollision(g,a)
 assert.equal(mine(),1,'the same bush burst twice within '+LEAF_AGAIN+' s: a car sitting in one would burst it for ever')
 g.t=100+LEAF_AGAIN*1.5;sceneCollision(g,a)
 assert.equal(mine(),2,'the bush could not be burst again after '+LEAF_AGAIN+' s: the effect is not repeatable')
 // and a car at a crawl parts the branches rather than exploding them
 g.leaves=[];for(const q of chunk.items)delete q.brush
 const slow=driver(o.x,o.y,0,.6)
 g.cars=[slow];g.t=200;sceneCollision(g,slow)
 assert.equal(g.leaves.length,0,'a car at 0.6 m/s burst a bush')
 console.log('bushburst: one burst per pass, repeatable after '+LEAF_AGAIN+' s, and nothing at a crawl')
}

// --- 5. the painter draws it, through the call streets.js makes ----------------------------------
// This is the half that proves the feature is REACHED. eventArt() is what streets.js calls per chunk;
// if the draw were deleted, or keyed on a chunk the bush is not in, the boxes would not come out.
{
 const g=game(),o=bed[7],a=driver(o.x,o.y,Math.PI/2,19)
 g.cars.push(a);delete o.brush
 g.t=50
 sceneCollision(g,a)
 const L=g.leaves[0]
 const paint=(b,t)=>{
  g.t=t
  const boxes=[]
  const s={count:0,threats:[],box(x,y,z,w,l,h,col,yaw){boxes.push({x,y,z,w,l,h,col,yaw});this.count++}}
  eventArt(s,g,b,1,ground)
  return boxes.filter(q=>L.pieces.some(p=>p.col===q.col)&&q.w<.5&&q.h<.5)
 }
 const drawn=paint(chunk,50.25)
 assert(drawn.length>=20,'the painter drew '+drawn.length+' pieces of a '+L.pieces.length+'-piece burst')
 assert(drawn.some(q=>q.yaw!==0),'nothing the painter drew is turned: the pieces are not tumbling on screen')
 // ...and the chunk NEXT DOOR does not draw the same burst again
 const neighbour=generate(SEED,chunk.i+1,chunk.j)
 assert.equal(paint(neighbour,50.25).length,0,'the chunk next door drew the same burst over again')
 // ...and when the burst is over, nothing is drawn at all
 assert.equal(paint(chunk,50+LEAF_LIFE+.1).length,0,'the painter is still drawing a burst that is over')
 console.log('bushburst: eventArt drew '+drawn.length+' tumbling pieces for the chunk the bush stands in, '
  +'none for its neighbour, and none once the burst is over')
}


// --- 5. AND THE BUSH IS A FLATTENED PILE AFTERWARDS ---------------------------------------------
//
// Robert: "when i hit a bush that bush should turn into a squshied pile of sticks/leaves, right now
// the bush just stays."
//
// The burst above is 2.4 seconds of leaves in the air. What it never did was change the bush they
// came off, so ploughing a whole divider left it exactly as it was found. Three things have to hold
// and none of them is visible in a screenshot one frame later:
//   - the hit marks the bush
//   - the MODEL draws something different for a marked bush, and draws it LOW
//   - the chunk is re-drawn, or the flat version is never seen
{
 // what the model actually draws, standing and flattened
 class Shape extends Model{
  constructor(){super(null,.666);this.top=-1e9;this.wide=0;this.n=0}
  box(x,y,z,w,l,h,c){if(!c||w<=0||l<=0)return;this.n++
   this.top=Math.max(this.top,z+Math.max(h,0))
   this.wide=Math.max(this.wide,Math.abs(x)+w/2,Math.abs(y)+l/2)}
  poly(c,...p){this.n++;for(let i=2;i<p.length;i+=3)this.top=Math.max(this.top,p[i])}
  line(c,w,x,y,z,a,b,d){this.n++;this.top=Math.max(this.top,z,d)}
  text(){}
 }
 const g=game(),o=bed[5],a=driver(o.x,o.y,0,18)
 g.cars.push(a);g.t=1

 const up=new Shape();prop(up,o)
 assert(up.n>8,'a standing bush draws only '+up.n+' boxes')

 assert(!o.squash,'a bush is marked as flattened before anything has touched it')
 sceneCollision(g,a)
 assert(o.squash,'driving through a bush left no mark on it at all - it is still standing')

 const down=new Shape();prop(down,o)
 assert(down.n>6,'a flattened bush draws '+down.n+' boxes - it has been deleted, not squashed')
 assert(down.n<=up.n,'the flattened bush costs MORE than the standing one ('+down.n+' against '+up.n+')')
 // LOW. This is the whole look, and it is the one thing a box count cannot tell you.
 assert(down.top<up.top*.45,'the flattened bush still stands '+down.top.toFixed(2)+' m, against '
  +up.top.toFixed(2)+' standing - that is a shorter bush, not a squashed one')
 // AND SPREAD. Something driven over goes outwards as well as down; a pile that is narrower than the
 // bush was is a bush that shrank.
 assert(down.wide>up.wide*.9,'the flattened bush is narrower ('+down.wide.toFixed(2)+' m) than the '
  +'bush was ('+up.wide.toFixed(2)+' m) - it shrank rather than spread')

 // THE CHUNK HAS TO BE RE-DRAWN, or none of the above is ever seen. third.js keeps one mesh per
 // chunk and rebuilds it when ver() changes; ver() has counted `gone` and `wreck` for a long time,
 // and the squash flag has to be in there with them. Read for it: a model that draws a perfect pile
 // into a mesh nobody rebuilds is a bush that still stands.
 const third=readFileSync(new URL('../city/third.js',import.meta.url),'utf8')
 const ver=third.slice(third.indexOf(' ver(b){'),third.indexOf(' ver(b){')+260)
 assert(/squash/.test(ver),'city/third.js ver() does not count the squash flag, so the chunk is '
  +'never rebuilt and the flattened bush is never drawn')

 // AND A SECOND PASS STILL THROWS SOMETHING, which is what made this effect worth having in the
 // first place - a divider you have been down once is still worth going down again.
 g.t+=LEAF_AGAIN+.1
 const before=(g.leaves||[]).length
 sceneCollision(g,a)
 const L2=(g.leaves||[]).filter(q=>q.x===o.x&&q.y===o.y).pop()
 assert(L2,'a flattened bush throws nothing at all when you hit it again')
 assert(L2.pieces.length>=10,'the second pass threw only '+L2.pieces.length+' pieces')
 assert(L2.pieces.length<LEAF_PIECES*.8,'the second pass threw '+L2.pieces.length+' pieces, as much '
  +'as the first - the bush is not being taken by the first pass')
 console.log('bushburst: a hit flattens the bush from '+up.top.toFixed(2)+' m to '+down.top.toFixed(2)
  +' m and spreads it from '+up.wide.toFixed(2)+' to '+down.wide.toFixed(2)+' m ('+up.n+' boxes -> '+down.n
  +'), the chunk is rebuilt for it, and a second pass still throws '+L2.pieces.length+' pieces')
}
