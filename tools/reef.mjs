// The reef: what is under the water when you dive.
//
// Robert: "being able to swim under water and see fish and coral and stuff like that. i want the
// water sections to be 3dimensial and filled with life."
//
// There is no sea bed in the world. city/terrain.js puts water AT ZERO, so the painted water of a
// chunk and the ground under it are the same surface and the ordinary chunk machinery has nowhere to
// put anything. city/sea.js therefore works the reef out from the seed and the position alone, with
// no renderer - which is what lets this check look at every piece of it.
//
// Two things here are worth more than the rest:
//  THE HASH. AUDIT.md: a position in metres fed to a hand-rolled `a*K1+b*K2` lands every sample in
//    ONE bucket of four, because the low bits cancel and `%` reads exactly those bits. The reef is
//    keyed on a grid, so this is precisely the shape of mistake that would make a whole ocean of
//    identical coral. The bucket test below is the one from AUDIT.md.
//  PROPORTION. Robert, elsewhere: "make sure veerything is proopeortionall to the player, some things
//    are way too small". A fighter is about 1.9 m tall. Coral four metres across reads as scenery.
import {readFileSync} from 'fs'
import {reefAt,reefHash,reefNear,fishNear,shoalAt,REEF_CELL,REEF_DEPTH,REEF_KINDS,SHOAL_CELL} from '../city/sea.js'
const fail=m=>{console.error('FAIL: '+m);process.exit(1)}
const SEED=413, PLAYER=1.9

// --- there is a reef there at all, and it is not a carpet and not a desert ----------------------
const REACH=30
const near=reefNear(SEED,620,760,REACH)
const perHa=near.length/(Math.PI*REACH*REACH)*10000
if(near.length<25)fail('only '+near.length+' things on the bed within '+REACH+' m - that is not "filled with life"')
if(near.length>400)fail(near.length+' things within '+REACH+' m: the bed is a carpet, and that many meshes a frame is a different problem')
if(near.some(o=>o.d>REACH))fail('reefNear returned something outside the reach it was asked for')
for(let i=1;i<near.length;i++)if(near[i].d<near[i-1].d)fail('reefNear is meant to come back nearest first')

// --- every kind appears, and no kind takes over --------------------------------------------------
const count={}
for(let i=-120;i<120;i++)for(let j=-120;j<120;j++){const o=reefAt(SEED,i,j);if(o)count[o.kind]=(count[o.kind]||0)+1}
const total=Object.values(count).reduce((a,b)=>a+b,0)
for(const k of REEF_KINDS){
 if(!count[k])fail('not one '+k+' anywhere in 240 x 240 cells - the kind is dead code')
 const share=count[k]/total
 if(share<.08)fail(k+' is only '+(share*100).toFixed(1)+'% of the reef')
 if(share>.34)fail(k+' is '+(share*100).toFixed(1)+'% of the reef - it has taken over')
}
const bare=1-total/(240*240)
if(bare<.1)fail('only '+(bare*100).toFixed(0)+'% of the bed is bare: a reef with something in every square is a carpet')
if(bare>.6)fail((bare*100).toFixed(0)+'% of the bed is bare - it is empty down there')

// --- THE HASH (AUDIT.md). Keys on a grid must not all land in the same bucket ---------------------
// The bucket test goes on the RAW hash and reads its LOW bits (`% 4`), because that is the half of
// it that a multiply-only hash cannot mix - multiplication carries bits upward and never down. Done
// on the kinds instead (which come out of bit 3 and up) it passes while the hash is broken.
for(const step of [1,2,3,4,6,8,24,48]){
 const bucket=[0,0,0,0];let present=0,cells=0
 for(let i=0;i<64;i++)for(let j=0;j<64;j++){
  bucket[reefHash(SEED,i*step,j*step)%4]++
  cells++;if(reefAt(SEED,i*step,j*step))present++
 }
 const used=bucket.filter(b=>b>0).length, biggest=Math.max(...bucket)/cells
 if(used<4||biggest>.45)fail('on a grid of '+step+' cells the reef hash lands in '+used+' of 4 buckets '
  +'(biggest '+(biggest*100).toFixed(0)+'%) - it is degenerate exactly as AUDIT.md describes, and a '
  +'whole ocean of bed will come out the same')
 const rate=present/cells
 if(rate<.4||rate>.95)fail('on a grid of '+step+' cells, '+(rate*100).toFixed(0)+'% of cells have '
  +'something in them against about 71% on every other grid - the hash reads the grid, not the place')
}
// and two different seeds must give two different reefs
let same=0,n=0
for(let i=0;i<300;i++){const a=reefAt(413,i,7),b=reefAt(9991,i,7);n++;if((a?.kind||'-')===(b?.kind||'-'))same++}
if(same/n>.55)fail((same/n*100).toFixed(0)+'% of cells are identical between two seeds - the reef barely reads the seed')

// --- PROPORTION against the player ----------------------------------------------------------------
let tallest=0,widest=0
for(const o of near){tallest=Math.max(tallest,o.h);widest=Math.max(widest,o.w)}
if(tallest>PLAYER*2.2)fail('the tallest coral is '+tallest.toFixed(1)+' m against a '+PLAYER+' m fighter')
if(widest>PLAYER)fail('the widest coral is '+widest.toFixed(1)+' m across against a '+PLAYER+' m fighter - it reads as scenery, not as coral')
if(tallest<.8)fail('nothing on the bed is taller than '+tallest.toFixed(1)+' m: there is no structure down there')

// --- the same reef every time you look at it ------------------------------------------------------
const a=reefAt(SEED,12,34),b=reefAt(SEED,12,34)
if(JSON.stringify(a)!==JSON.stringify(b))fail('two reads of the same cell gave two different things')
if(!near.every(o=>Math.abs(o.x-(Math.floor(o.x/REEF_CELL)*REEF_CELL+REEF_CELL/2))<REEF_CELL))
 fail('a piece has wandered outside its own cell, so it will pop as you swim')

// --- FISH -----------------------------------------------------------------------------------------
const f0=fishNear(SEED,620,760,0,27),f1=fishNear(SEED,620,760,2.5,27)
if(f0.length<12)fail('only '+f0.length+' fish within 27 m - the water is empty')
if(f0.length>600)fail(f0.length+' fish in sight at once')
if(f0.length!==f1.length)fail('fish appear and vanish between two moments')
let moved=0
for(let i=0;i<f0.length;i++)moved+=Math.hypot(f0[i].x-f1[i].x,f0[i].y-f1[i].y)
if(moved/f0.length<1)fail('in two and a half seconds the average fish moved '+(moved/f0.length).toFixed(2)+' m - they are an ornament, not life')
// and they are going SOMEWHERE: a fish that only breathes in and out on the spot still moves
let turned=0
for(let i=0;i<f0.length;i++)if(Math.abs(f0[i].a-f1[i].a)>1e-6)turned++
if(turned<f0.length*.9)fail('only '+turned+' of '+f0.length+' fish changed heading in two and a half seconds - the shoal is not going round, it is twitching in place')
if(moved/f0.length>14)fail('the fish are doing '+(moved/f0.length/2.5).toFixed(1)+' m/s - they are torpedoes')
for(const f of f0){
 if(f.z>-.4)fail('a fish is swimming at the surface or above it (z '+f.z.toFixed(2)+')')
 if(f.z<-REEF_DEPTH+.3)fail('a fish is inside the sea bed (z '+f.z.toFixed(2)+' against a bed at '+(-REEF_DEPTH)+')')
 if(f.size>.9)fail('a fish is '+f.size.toFixed(2)+' m - that is a shark, and nobody asked for one')
}
// a shoal holds together: its fish stay near its own middle
const s=shoalAt(SEED,Math.floor(620/SHOAL_CELL),Math.floor(760/SHOAL_CELL))
if(s){
 const mine=fishNear(SEED,s.x,s.y,1.7,s.r+1).filter(f=>Math.hypot(f.x-s.x,f.y-s.y)<s.r+1)
 if(mine.length<4)fail('a shoal of '+mine.length+': they have scattered')
}

// --- and the renderer has to draw it ---------------------------------------------------------------
const third=readFileSync('city/third.js','utf8')
if(!/import\s*\{[^}]*reefNear[^}]*\}\s*from '\.\/sea\.js'/.test(third))fail('third.js does not import the reef at all')
if(!/this\.reef\(g,diver,t\)/.test(third))fail('nothing calls reef() - there is a reef and nobody draws it')
// THE ONE THAT COST A ROUND. sync()'s focus body is `f`, and inside the crew loop `f` is the
// FIGHTER'S MODEL and shadows it - so `b===f` was false every frame and the reef was never built,
// with no error anywhere. The focus has to be taken before the loop.
if(/if\(b===f\|\|w===f\)diver=w/.test(third))
 fail('the diver is picked by comparing against `f` inside the crew loop, where `f` is the fighter model and not the focus body - that is always false and the reef never gets built')
if(!/const crew=new Set,focus=f/.test(third))fail('sync() does not take the focus body before the crew loop shadows it')
if(!/U\.haze|haze/.test(third))fail('there is nothing limiting how far you can see underwater, so the city on the shore hangs over the reef')

console.log('reef: '+near.length+' things within '+REACH+' m ('+perHa.toFixed(0)+' a hectare, '+(bare*100).toFixed(0)+'% bare bed), '
 +REEF_KINDS.length+' kinds all present, tallest '+tallest.toFixed(1)+' m and widest '+widest.toFixed(1)+' m against a '+PLAYER+' m fighter · '
 +f0.length+' fish in sight moving '+(moved/f0.length/2.5).toFixed(1)+' m/s · 4 of 4 hash buckets on every grid tried')
