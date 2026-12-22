// The River
// ---------------------------------------------------------------------------------------------------
// The medieval country's river: 192 chunks, and the only things in them were the farm fence and marker
// posts of the fields either side. Its cross-section is the Grand canal's exactly - road out to 6.65,
// grass bank to 15, eighteen metres of water, grass and road again - so the shape of the answer is the
// same and the furniture is not. A canal gets iron bollards and painted narrowboats; a river running
// past a castle, a village and an oak wood gets timber.
//
// A staithe (a plank landing on posts, reaching out over the water) with a rowing boat tied alongside,
// in about one chunk in three. Mid-chunk, which is as far as the corridor gets from the bridges that
// cross it at the chunk ends.
//
// 'jetty' is breakwater.js's and 'skiff' belongs to alder.js and scenic.js, so these are 'staithe' and
// 'rowboat'; the check refuses any name the rest of the city already draws.
import {B} from './world.js'

export const WATER=[15,33]       // measured out of surface(); tools/riverside.mjs pins it
export const DECK=[2.2,5.6]      // the landing: across the bank, and out over the water
export const REACH=3.1           // how far past the bank edge the planks go
export const BOAT=[1.5,4.2]      // beam and length
export const BERTH=2.4           // from the bank edge to the middle of a moored boat

export const TIMBER='#6f5538'
export const PLANK='#8a6e49'
export const HULL=['#7a5a37','#6b4d30','#86643c']

const mix=(s,i,j)=>{let h=Math.imul(s^(i*0x9e37),0x85eb)^Math.imul(j+0x2f1b,0xc2b2)
 h^=h>>>13;h=Math.imul(h,0x27d4);return (h^h>>>16)>>>0}

export function riversideIn(seed,b,groundAt){
 if(b.zone!=='River')return b
 const r=mix(seed^0x14e2,b.i,b.j)
 if(r%3)return b
 const east=(r>>>5)&1
 // The landing straddles the bank edge: half on the grass, half out over the water.
 const edge=east?WATER[1]:WATER[0]
 // Toward the water: the river is below the east bank's edge and above the west's. Getting this backwards
 // does not put the landing on the grass - the deck is 5.6 m long and only offset .3 m, so it straddles
 // either way - it swaps which side gets REACH: 2.5 m over the water and 3.1 m on land instead of the
 // other way round. The check measures the overhang, because nothing else would notice.
 const out=east?-1:1
 const x=b.x+edge+out*(REACH-DECK[1]/2),y=b.y+24
 b.items.push({type:'staithe',owner:b.id,id:b.id+'/s'+b.items.length,x,y,w:DECK[1],l:DECK[0],h:.9,
  g:groundAt(seed,b.x+edge-out*1.2,y),block:true,mat:'wood',face:east?1:0})
 // and something tied to it, most of the time
 if((r>>>9)%4){
  const bx=b.x+(east?WATER[1]-BERTH:WATER[0]+BERTH),by=y+DECK[0]/2+BOAT[0]/2+.5
  b.items.push({type:'rowboat',owner:b.id,id:b.id+'/r'+b.items.length,x:bx,y:by,w:BOAT[0],l:BOAT[1],h:.6,
   g:groundAt(seed,bx,by),block:true,mat:'wood',style:(r>>>13)%HULL.length})
 }
 return b
}

export function riversideModel(m,o){
 if(o.type==='staithe'){
  // planks across posts, reaching out over the water. The posts are what you see from a car; the deck
  // is what you see from the bridge.
  const out=o.face?1:-1
  for(let k=-2;k<=2;k++){
   const u=k*(DECK[1]/5)
   for(const s of [-1,1])m.box(u,s*(DECK[0]/2-.2),.3,.17,.17,.72,TIMBER)
  }
  for(let p=0;p<5;p++)m.box(-DECK[1]/2+.6+p*(DECK[1]-1.2)/4,0,.72,.52,DECK[0],.1,PLANK)
  m.box(-out*(DECK[1]/2-.25),0,.86,.14,DECK[0],.22,TIMBER)   // the end board
  return true
 }
 if(o.type!=='rowboat')return false
 // a clinker-built rowing boat: a hull that narrows at both ends, two thwarts and a pair of oars shipped
 const hull=HULL[o.style%HULL.length]
 m.box(0,0,-.1,BOAT[0],BOAT[1]-1.1,.44,hull)
 for(const e of [-1,1])m.box(0,e*(BOAT[1]/2-.45),-.06,BOAT[0]*.56,.9,.38,hull)
 m.box(0,0,.16,BOAT[0]+.09,BOAT[1]-1,.08,PLANK)             // the gunwale
 for(const t of [-.9,.9])m.box(0,t,.18,BOAT[0]-.22,.2,.07,PLANK)
 for(const s of [-1,1])m.box(s*.3,-.3,.26,.08,2.6,.07,TIMBER)
 return true
}
