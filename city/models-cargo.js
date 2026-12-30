// Crates, cargo and timber - rank 7 in the renovation order (city/catalogue.js, category "props").
//
// The models this file is responsible for:
// crate container barrel woodpile logstack sandbag
//
// WHY THIS FILE EXISTS. Every prop in the game used to be drawn by one 1,434-line function in
// models.js, so the visual renovation could only ever be done by one agent at a time - several
// agents in one file is slower than one agent in it, and it can lose work outright. The props are
// moving out one group at a time so the renovation can be worked in parallel, one agent per file.
//
// HOW TO MOVE ONE IN. CUT the branch out of wherever it is drawn now (usually the else-if ladder at
// the end of models.js) and write the better version here. Do NOT copy it: the model chain asks each
// function in turn and the FIRST to say yes wins, so a branch claimed in two places means one of
// them silently never draws again - no error, nothing wrong-looking in the diff - and renovating the
// dead one loses the work. tools/modelsplit.mjs is what catches that; tools/typenames.mjs catches
// two chain functions claiming one name.
//
// Read RENOVATION.md before you change a shape. The short version: "more cubey" means MORE BOXES,
// each one a part you can NAME, never a smoother curve. Five to ten colours. Nothing perfectly flat,
// straight or uniform - vary by a hash of the position, never Math.random(), because the chunk mesh
// is built once and kept.
import {mix} from './region.js'
// logstack is named in this file's list above but is NOT here: it is drawn by city/verge.js (the
// roadside dressing, `if(o.type==='logstack')`), along with the farm stalls and hedges it is placed
// with, and verge.js belongs to another agent. Leaving it in one place is the whole point of
// tools/modelsplit.mjs - a branch claimed twice is a branch one of whose copies silently never draws.
export function cargoModel(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m)

 if(t==='crate'){
  // 517 of them in the model catalogue's count (1,172 over a wider sweep of seed 413), and the player
  // drives straight THROUGH stacks of them - crates and containers are the two props you meet at bonnet
  // height more than any other. It was never even given a branch: it fell through to the fallback box
  // at the end of prop(), one brown cube and two battens, three boxes and two colours.
  //
  // The wood tone is keyed on the STYLE, not on the position, and that is deliberate: a crate can be
  // knocked flying (city/game.js loose), and third.js caches a loose prop's shape under
  // type|style%4|w>l, built at the origin. Anything keyed on o.x/o.y therefore snaps to whatever the
  // origin's hash gives the moment it leaves the ground. So the thing you would notice changing -
  // the colour - rides on the style, which IS in that key; the position hash only moves millimetres
  // (the plank gaps, how far the lid sits over, which face wears the stencil).
  const n=mix(11,Math.round(o.x*4),Math.round(o.y*4))
  const wood=['#c48744','#b0763b','#d0954f','#a66a37'][s%4]        // the planked body
  const seam='#8e5c2f',batten='#9c6835',lid='#e0a862',lip='#ffd487',strap='#6f6459',stencil='#2f3b4a'
  const bh=h-.17                                                   // the body, under the lid
  B(0,0,0,w*.9,l*.9,bh,wood)
  for(let k=0;k<2;k++)B(0,0,bh*(.3+k*.33),w*.93,l*.93,.035+(n>>k&1)*.012,seam)   // two plank seams
  for(const sx of [-1,1])for(const sy of [-1,1])                   // four corner battens
   B(sx*w*.43,sy*l*.43,0,w*.15,l*.15,bh+.02,batten)
  B(0,0,bh*.52,w*.95,l*.95,.055,strap)                             // the steel strap round the middle
  const ox=((n>>4&3)-1.5)*.018,oy=((n>>6&3)-1.5)*.018              // the lid, never quite square on
  B(ox,oy,bh,w*.99,l*.99,.13,lid)
  B(ox,oy,bh+.13,w*1.03,l*1.03,.045,lip)                           // its lip, proud all round
  const fy=(n>>8&1)?1:-1                                           // the stencil, on one face or the other
  B(w*.07,fy*l*.46,bh*.42,w*.42,.03,.26,stencil)
  B(-w*.29,fy*l*.46,bh*.42,w*.1,.03,.1,stencil)                    // and the single mark beside it
  return true
 }

 if(t==='container'){
  // 320 of them in the catalogue's count (602 over a wider sweep), eight metres long, and you drive
  // down avenues of them at the freight yards. It had a body, a roof plate and twenty-two ribs all in
  // ONE colour: 31 boxes, 3 colours. It now has the parts a container actually has, and the ones that
  // tell you at a glance which way round it is - corrugation, the eight corner castings, a pair of
  // doors with their locking bars and handles at one end, top rails, forklift pockets along the foot,
  // a placard and a rust streak. Not mobile, so the position hash works properly here: which end the
  // doors face, where the rust is, which of the nine ribs is dented in.
  const n=mix(13,Math.round(o.x*4),Math.round(o.y*4))
  const k5=s%5
  const paint=['#d75537','#198f9a','#42579a','#eb9f32','#a83b42'][k5]
  const rib=['#b44327','#117680','#33457c','#c4821f','#8a2f36'][k5]
  const roof=['#e8704c','#2aa8b2','#5a73b8','#f6b54d','#bd4e55'][k5]
  const steel='#c3ced2',iron='#4b525a',cream='#f5e9cd',rust='#8c5330'
  B(0,0,0,w,l,h,paint)
  // the corrugation: nine ribs a side, one of them dented in (a rib that stops short)
  const ribs=9,dent=n%ribs
  for(const side of [-1,1])for(let i=0;i<ribs;i++)
   B(-w/2+.6+i*(w-1.2)/(ribs-1),side*(l/2-.02),.2,.19,.13,h-.55-(i===dent?.5:0),rib)
  B(0,0,h,w+.12,l+.12,.13,roof)                                    // the roof plate, proud all round
  for(const side of [-1,1])B(0,side*(l/2+.04),h-.08,w+.1,.11,.17,steel)    // the two top rails
  for(const sx of [-1,1])for(const sy of [-1,1])for(const z of [.02,h-.36]) // the eight corner castings
   B(sx*(w/2-.18),sy*(l/2-.12),z,.42,.32,.34,steel)
  const e=(n>>5&1)?1:-1                                            // the doors, at one end or the other
  for(const j of [-1,1]){
   B(e*(w/2+.04),j*l*.235,.22,.08,l*.44,h-.5,rib)                  // the leaf
   for(const b of [-1,1])B(e*(w/2+.09),j*l*.235+b*l*.13,.22,.09,.11,h-.56,iron)   // its two locking bars
   B(e*(w/2+.13),j*l*.235,h*.44,.11,.34,.12,steel)                 // and its handle
  }
  for(let i=0;i<3;i++)B(-e*(w/2+.03),(i-1)*l*.3,.3,.07,l*.2,h-.7,rib)       // ribs on the blind end
  for(const sy of [-1,1])B(0,sy*(l/2-.04),.02,w*.78,.1,.19,iron)   // the forklift pockets along the foot
  B(-w*.2+(n>>7&3)*w*.13,-(l/2+.03),h*.52,w*.14,.04,.5,cream)      // the placard
  B(w*.31,(n>>9&1?1:-1)*(l/2+.03),.25,.16,.04,h*.4,rust)           // a rust streak down one side
  return true
 }

 if(t==='barrel'){
  const paint=['#4a7a52','#9c5a3c','#3f6fb0','#c9a24a'][s%4]
  B(0,0,0,w*.92,l*.92,.08,'#5a544f')
  B(0,0,.08,w,l,h-.16,paint)
  B(0,0,h*.34,w*1.05,l*1.05,.09,'#d8d2c4');B(0,0,h*.64,w*1.05,l*1.05,.09,'#b3aa9a')
  B(0,0,h-.08,w*.92,l*.92,.08,'#6b6461')
  B(0,0,h-.02,w*.4,l*.4,.04,'#e0a020')                        // the bung
  B(0,-l/2-.015,h*.48,.18,.02,.2,'#2a2530')                   // a stencil mark ON the side: at x=w*.3
  //                                   this 2 cm plate stood inside the drum, which is w across
  return true
 }

 if(t==='woodpile'){
  // 121 of them over a wide sweep, beside cabins and on the forest floor. It was three stepped
  // slabs and a cap: four boxes, three colours, and no way to tell it was made of logs. It is now nine logs in three tiers
  // with their sawn ends showing, two stakes holding the pile in, a cover, a split log on top and
  // the chips underneath.
  //
  // THE COVER IS NOT SNOW UNLESS THE WORLD SAYS SO (o.snow), and that cost a session once: the cap
  // used to be snow unconditionally, because the only woodpile in the game stood beside a cabin in a
  // snow village, and putting log piles on the forest floor of the temperate and autumn woods made
  // every one of them snow-capped in high summer. Everything else gets a tarp, which is what is
  // actually over a woodpile that is not under snow.
  //
  // Which face the sawn ends show on comes off the position hash, so the piles do not all face one
  // way; the bark tone comes off the style, because a woodpile is mobile and third.js's looseGeo
  // keys a loose prop by type|style%4|w>l - the position part is rebuilt at the origin mid-air.
  const n=mix(17,Math.round(o.x*4),Math.round(o.y*4))
  const bark=['#8a5a36','#9b6a42','#7b4e30','#a5764c'][s%4]
  const bark2=['#6f4729','#7f5334','#633c24','#8a6039'][s%4]
  const cut='#d9b57e',heart='#b2854f',stake='#5f4228',cover=o.snow?'#f4f8fc':'#6e6a59',chips='#c9a877'
  // Three tiers of three, the logs lying ALONG l so their sawn ends face out, spread across w. Keep
  // every box inside the item's own box: this is block:true, and anything drawn outside it is a part
  // the car drives straight through. The extents are checked, not eyeballed.
  const tier=h*.26,d=w*.28,fy=(n&1)?1:-1                           // fy: the end the saw cuts face
  for(let k=0;k<3;k++)for(let i=0;i<3;i++){
   const x=(i-1)*w*.3,jig=((n>>(k*3+i))&1)*.022
   B(x,0,k*tier,d-jig,l*.94,tier*.97,(k+i)%2?bark:bark2)           // the log
   B(x,fy*(l*.45),k*tier,d*.8-jig,.05,tier*.84,(k*3+i)%4?cut:heart)// its sawn end
  }
  for(const sx of [-1,1])B(sx*(w*.47),0,0,w*.055,l*.84,h*.8,stake) // the two stakes holding it in
  B(0,0,tier*3,w*.9,l*.92,.12,cover)                               // the cover
  B(((n>>6&3)-1.5)*w*.13,l*.06,tier*3+.12,d*1.05,l*.46,d*.34,bark) // a split log left on top
  B(-w*.18+((n>>8&3))*w*.1,-fy*l*.34,-.02,w*.28,l*.24,.1,chips)    // the chips at the foot
  return true
 }

 if(t==='sandbag'){
  // 840 of them on the army training ground, so this is a HIGH-count model and the budget is tight.
  // It was two courses of three identical blocks: six boxes, two colours, and a perfectly flat wall.
  // It is now three courses laid staggered the way sandbags actually are, each bag a slightly
  // different size off the position hash, one bag slumped at the end, the sand that spilled out of
  // it, a duckboard along the front and a stencil on one bag. Not mobile, so the hash is honest.
  const n=mix(19,Math.round(o.x*4),Math.round(o.y*4))
  const hes=['#c7b089','#b9a27a','#cdb892'],damp='#a08e6b',sand='#e0cb9c',board='#8a7049',mark='#4a4634'
  // A bag is the SAME size in every course - the middle course is laid half a bag over, so it has
  // two of them and the ends of the course below show through. (Sizing a bag as w/bags instead was
  // the first version, and it made the middle course's two bags half as wide again as the rest.)
  const course=h/3.2,bw=w/3-.07
  for(let k=0;k<3;k++){
   const bags=k===1?2:3,off=k===1?w/6:0
   for(let i=0;i<bags;i++){
    const u=-w/2+off+(i+.5)*(w-off*2)/bags,g=((n>>(k*3+i))&3)*.014
    B(u,((n>>(k+i))&1)*.03,k*course,bw+g,l*.94-g,course*.97,
      (n>>(k*2+i)&7)===0?damp:hes[(k+i)%3])
   }
  }
  const e=(n>>9&1)?1:-1
  B(e*(w*.61),l*.08,0,w*.22,l*.78,course*.8,hes[2])                // the bag slumped OFF one end - at
  //                              w*.38 it was inside the end bag of the bottom course
  B(e*(w*.67),-l*.16,-.01,w*.15,l*.46,.07,sand)                    // the sand that came out of it
  B(0,-l*.52,-.02,w*.88,l*.2,.09,board)                            // the duckboard along the front
  B(-e*(w*.2),-l*.48,course*1.2,w*.16,.04,.1,mark)                 // a stencil on one bag
  return true
 }

 return false
}
