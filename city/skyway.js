import {skyX,region} from './region.js'
import {ground} from './terrain.js'
import {ATGRADE,benchWeight} from './layers.js'
import {switchOf} from './tune.js'

const DECK=7.5   // the deck's half width: it is 15 m across and LEVEL across, the land under it is not
const TOE=5      // and how far outside it the bench at the ramp feet batters back to the natural land
const APRON=8    // how far BEYOND the end stations the bench reaches, so the street a car arrives on is
                 // level across too: a deck flush with a cross-sloping street is a step in the kerb lane.
                 // EIGHT, not ten, so the window closes at y=432 and y=48 - the far one is where
                 // terrain.js hands the land over to the mountain pass and returns before the earthworks
                 // are applied at all, so a bench still fading there would be a step in the ground on the
                 // region line, which is the one thing a bench must never leave behind.
const Y0=56, Y1=424   // the first and last station of the deck, as skyway() lays them out
// A smooth maximum - roads.js softMin's quadratic blend, the other way up. The deck is a road: lifting it
// clear of the ground must not put a kink in its own longitudinal profile for a car to launch off.
const softMax=(a,b,k)=>{const t=Math.min(1,Math.max(0,.5+(a-b)/(2*k)));return a*t+b*(1-t)+k*t*(1-t)}
const sstep=u=>{const t=Math.min(1,Math.max(0,u));return t*t*(3-2*t)}
// HOW FAR THE DECK STANDS OVER ITS OWN CENTRE LINE: nothing at the two ramp feet, where it is the street.
// ONE definition, because skyGround below has to know where the deck is at grade and a second expression
// for that is the pair that quietly stops agreeing.
const liftAt=(seed,y)=>{
 const t=Math.max(0,Math.min(1,(y-Y0)/(Y1-Y0)))
 return .06+Math.min(1,Math.min(t,1-t)*8)*7.4+(8+region(seed).phase)*Math.sin(Math.PI*t)**2
}
// THE GROUND UNDER THE RAMP FEET IS BENCHED ACROSS THE DECK'S WIDTH - the embankment layers.js says
// terrain owes a deck, given here because here is where this deck's ground is decided (city/hills.js
// gives the avenue's bridge the same thing for the same reason, in the same words).
//
// WHY THE CLEARANCE BELOW COULD NOT DO IT ON ITS OWN. Lifting the deck to clear the ground across its
// width works wherever the deck is in the air, and at the ramp feet it is not: there the deck meets the
// street, so `sstep(lift/ATGRADE)` lets the clearance go to nothing and the height falls back to the
// ground under the CENTRE LINE of a structure fifteen metres wide. On 6-9% of cross slope - which is
// what the land under these two ramps now has - that puts the uphill lane up to half a metre inside the
// hill, and a car in it is on the ground, not on the deck (roads.js deckFloor answers "no deck" when the
// surface is at or below the ground). Measured over 64 seeds: 15 buried lanes with no clearance at all,
// 2 with the clearance alone, 0 with the bench.
//
// It is handed `base` rather than calling ground(), for the reason city/rail.js railGround is: this runs
// INSIDE the height field, so it may not ask the height field anything. And it adds the difference
// between the base field here and on the centre line rather than overwriting the height, so whatever
// road crown, roll and detail the point already carries is kept and only the cross SLOPE is taken out -
// at x on the centre line the term is identically zero, so the bench puts no step down the deck's middle.
export function skyGround(seed,x,y,h,base){
 // SWITCHED OFF MEANS NOT BUILT, not hidden. The bench this lays is the ground the deck stands on,
 // so with the overpass off the land is simply the land - no benched corridor across the world with
 // nothing on it, which is what you get if you only stop drawing the deck.
 if(!switchOf('overpass'))return h
 if(y<Y0-APRON||y>Y1+APRON)return h
 // WHAT THIS COSTS, because it runs once per vertex of every chunk grid in a 384 m band right across
 // the world and the corridor is 25 m of it: about 4% on a chunk grid in that band (five alternating
 // pairs on a machine shared with a swarm: +2.3 to +5.1%, 1.38->1.45 ms at the quiet end, 1.61->1.68
 // at the busy end), and nothing at all outside the band. Two ways of cutting it with a cheaper column
 // test BEFORE skyX were measured and thrown away: through region() and skyColumn() every time it came
 // out inside the noise, and with the per-seed bound memoised in a mutable object it came out WORSE
 // than doing the work. skyX is two sines and a cached region lookup - there is nothing cheaper to put
 // in front of it, and a guard that costs what it saves is a line to delete, not to keep.
 const cx=skyX(seed,y),dx=x-cx
 if(Math.abs(dx)>DECK+TOE)return h
 // the window: on from APRON metres before the first station to APRON past the last, so the street the
 // car arrives on is benched with the deck rather than up to it
 const band=Math.min(1,Math.max(0,(y-(Y0-APRON))/APRON))*Math.min(1,Math.max(0,((Y1+APRON)-y)/APRON))
 const w=benchWeight(dx,DECK,TOE,liftAt(seed,y))*band*band*(3-2*band)
 if(!w)return h
 return h+(base(seed,cx,y)-base(seed,x,y))*w
}
// Both ramps meet street level. Sample every eight metres to follow the rolling city.
export function skyHeight(seed,y){
 const x=skyX(seed,y),g=ground(seed,x,y),lift=liftAt(seed,y)
 // CLEAR THE GROUND ACROSS THE WHOLE DECK, not only under its centre line. This height was read at one
 // point for a 15 m wide structure, which was survivable while the land had 4% of cross slope under it
 // and is not now it has 20%: the uphill half of the deck came out UNDER the ground at the ramp feet -
 // 46 of 2944 spans over 64 seeds, up to 1.05 m deep, a lane you cannot drive on a road that is drawn.
 // The clearance is let in as the deck rises, so the ramp still meets the street at grade (where, by
 // layers.js ATGRADE, the deck IS the ground and there is nothing under it to keep clear of).
 let rise=0
 for(const d of [-DECK,-DECK/2,DECK/2,DECK])rise=softMax(rise,ground(seed,x+d,y)-g,.25)
 return g+lift+rise*sstep(lift/ATGRADE)
}
export function skyway(seed,b){
 if(!switchOf('overpass'))return
 const X=y=>skyX(seed,y),H=y=>skyHeight(seed,y)
 const start=Math.max(Y0,b.y),end=Math.min(Y1,b.y+48)
 b.items=b.items.filter(o=>Math.abs(o.x-X(o.y))>o.w/2+10&&o.type!=='ramp')
 b.hw={ax:'y',x:X(start),a:start,b:end,points:[]}
 let n=0
 function add(type,x,y,w,l,h,data={}){
  const g=ground(seed,x,y)
  b.items.push({type,x,y,w,l,h,g,owner:b.id,id:b.id+'/sky'+n++,block:false,...data})
 }
 for(let a=start;a<end;a+=8){
  const x0=X(a),x1=X(a+8),x=(x0+x1)/2,y=a+4
  const a0=H(a),a1=H(a+8)
  b.hw.points.push([x0,a])
  add('span',x,y,15,8,Math.max(a0,a1)-ground(seed,x,y),{ax:'y',a0,a1,shear:x1-x0,sky:true})
  for(const side of [-1,1])for(const t of [.25,.75]){
   const u=x0+(x1-x0)*t+side*7.68,v=a+8*t
   const top=a0+(a1-a0)*t-ground(seed,u,v)
   add('guard',u,v,.5,4.02,top+.95,{block:true,mat:'stone',top,z0:top>4.5?top-.92:0,sky:true})
  }
 }
 b.hw.points.push([X(end),end])
 const y=b.y+24,x=X(y),top=H(y)-ground(seed,x,y)
 if(b.j===1||b.j===8){
  add('gantry',x,y,16.4,.7,top+7.2,{top,txt:['Skyway','Skyway'],sky:true})
 }else if(b.j===3||b.j===6){
  const stays=[]
  for(const d of [-1,1])for(let k=1;k<=6;k++){
   const v=y+d*k*8
   stays.push([X(v)-x,v-y,H(v)-H(y),k])
  }
  add('skyarch',x,y,19,2,top+26,{top,stays})
  for(const s of [-1,1])add('col',x+s*8.7,y,1.6,2,top+26,{block:true,mat:'stone'})
 }else{
  add('pier',x,y,12,1.5,top-.9)
  for(const s of [-1,1])add('col',x+s*4.6,y,1.5,1.5,top-.9,{block:true,mat:'stone'})
 }
}
