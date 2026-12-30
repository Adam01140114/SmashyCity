// Venues, yards and car parks - rank 5 in the renovation order (city/catalogue.js, category "buildings").
//
// The models this file is responsible for:
// school parkade grandstand roadsideInn workbay shuttered bayWall pyramid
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
//
// ---------------------------------------------------------------------------------------------
// WHAT WAS WRONG WITH ALL EIGHT OF THESE, measured before anything was changed (the same recorder
// tools/modelsplit.mjs section 5 uses, run over a 6 x 6 grid of world positions rather than at one):
//
//   school       22 boxes  8 colours        grandstand   83 boxes  7 colours
//   roadsideInn  30 boxes 10 colours        workbay      16 boxes  7 colours
//   shuttered    49 boxes  9 colours        bayWall       2 boxes  2 colours  (under the five-colour floor)
//   pyramid       0 boxes 14 colours        parkade      not placed - see its section below
//
// and EVERY ONE of them drew exactly the same boxes in exactly the same colours at all 36 positions.
// Rule 4 of RENOVATION.md - "two of the same building on one street must not be identical" - was not
// so much broken here as never attempted. So the first thing in this file is one hash, and every
// model below keys at least one visible decision off it.
//
// WHERE THE FRONT IS. third.js draws every prop with `m.pose(0)`, so a prop is never turned: -y is
// the front of everything in the game (it is where city/inside.js puts the door). Every facade below
// faces -y, and anything that belongs on one face only is wrapped in facing(), so the 2D view does
// not paint the far wall over the near one.
import {mix} from './region.js'

// --- the small shared parts -------------------------------------------------------------------
// (local copies on purpose, the same as city/models-towers.js: models.js does not export
// shade/ring/point/facing, and adding exports to it would be an edit to a file thirty other agents
// are cutting branches out of right now)
const shades=new Map()
function shade(col,k){
 const key=col+k
 if(!shades.has(key)){
  const n=parseInt(col.slice(1),16)
  shades.set(key,'#'+[16,8,0].map(i=>Math.min(255,Math.floor((n>>i&255)*k+(i?3:10))).toString(16).padStart(2,'0')).join(''))
 }
 return shades.get(key)
}
// does a face with this outward direction face the camera? In 2D a box stuck on the far wall would
// paint over the body in front of it; in 3D there is no canvas and the depth buffer sorts everything.
const facing=(m,nx,ny)=>!m.c||nx*m.ax+ny*m.ay>0
// a band of trim round a box - a string course, a parapet coping, a deck edge: thin strips on its
// four sides, only the ones facing the camera in 2D.
//
// cx, cy ARE THE BOX'S CENTRE, and they exist because leaving them out is a trap rather than a
// convenience: every ring here used to be drawn at the origin, so ringing a part that stands
// somewhere else on the plot - a tower over the entrance, a kiosk in a corner - silently drew the
// band in mid-air above the middle of the building instead, metres from the thing it belonged to.
// That is RENOVATION.md's "if you ring a box, ring the box", and the school's clock tower had it:
// the cap ring sat 5 m from its own tower and nothing but tools/connected.mjs could see it.
const ring=(m,w,l,z,h,col,p=.06,cx=0,cy=0)=>{
 for(const [nx,ny] of [[0,-1],[0,1],[-1,0],[1,0]])if(facing(m,nx,ny))
  m.box(cx+nx*(w/2+p/2),cy+ny*(l/2+p/2),z,ny?w+2*p:p,nx?l+2*p:p,h,col)
}
// parts drawn far to near, for the sloped shapes box() cannot order for us
const sorted=(m,parts)=>{const sy=p=>p[0]*m.ax+p[1]*m.ay-p[2]*m.lift;parts.sort((a,b)=>sy(a.c)-sy(b.c));for(const p of parts)p.draw()}
// a four-sided point - a capstone, a spire: base hw x hl at z0, apex at z1
const point=(m,hw,hl,z0,z1,cols,each)=>sorted(m,[[-hw,-hl,hw,-hl],[hw,-hl,hw,hl],[hw,hl,-hw,hl],[-hw,hl,-hw,-hl]]
 .map(([ax,ay,bx,by],k)=>({c:[(ax+bx)/3,(ay+by)/3,z0+(z1-z0)/3],draw(){m.poly(cols[k],ax,ay,z0,bx,by,z0,0,0,z1);each?.(ax,ay,bx,by,cols[k],k)}})))

// A STABLE PER-POSITION HASH. Two schools in one city must not be identical (RENOVATION.md rule 4),
// and the variation has to depend on WHERE a thing is and never on WHEN: the chunk mesh is built
// once and kept, so Math.random() would be frozen at whatever it happened to roll on the frame that
// chunk was built. World coordinates are multiples of a metre grid, so they go through mix() - a
// hand-rolled hash ending in a multiply leaves the low bits unmixed, and `% 4` reads exactly the
// bits a multiply can never carry down into (AUDIT.md, "Hashing a position").
//
// mix() hands back an UNSIGNED 32-bit number, so everything below masks with & or shifts with >>>
// and never with a bare >>: for every value above 2^31 a bare >> goes negative, `% 3` of that is 0,
// -1 or -2, and indexing a palette with -1 gives undefined - which Model.box silently skips, so the
// part simply is not drawn (AUDIT.md, the cone that lost its orange on 31% of positions).
const H=(o,k)=>mix(Math.imul(k,2654435761)|0,Math.round(o.x*8),Math.round(o.y*8))
// one of a list, chosen by the hash
const pick=(o,k,list)=>list[H(o,k)%list.length]
// a small signed wobble, so nothing is perfectly straight or perfectly uniform
const wob=(o,k,amp)=>((H(o,k)%2001)/1000-1)*amp

export function venuesModel(m,o){
 const {type:t,w,l,h}=o,B=m.box.bind(m)

 // ============================================================================= SCHOOL
 // 26 x 14 x 7.5 m, one per 'school' landmark block (city/world.js), which also gives it a flag and
 // a parked van in the yard and a painted playground under it (city/ground.js). You walk up to the
 // door, so it is worth the parts.
 //
 // BEFORE: 22 boxes, 8 colours - a brick slab with one painted band round it, a flat grey lid, a
 // stub with a four-sided spire on it, and a facade of twelve identical blue rectangles. What made
 // it read as a model of a school rather than as a school was the ROOF: a 26 m building with a 0.3 m
 // flat top has no silhouette at all. AUDIT.md's "A facade tells you how big a building is" is about
 // exactly this - the eye sizes a building off the storey it can see.
 //
 // AFTER: a plinth, a two-tone brick body hashed off the position, a string course at first-floor
 // level, an eaves board doubling as the gutter, a FOUR-STEP PITCHED ROOF (stepped boxes, not a
 // sloped poly - more cubey, and it gives the building a ridge you can see from the next block), a
 // ridge cap, a chimney with two pots, two downpipes, a clock tower with belfry louvres, a dial,
 // hands set to a time hashed off the position and a stepped spire with a finial, a porch on two
 // posts with a fascia and two steps up to it, a pair of red doors with a transom and handles, a
 // sign band, twelve window bays in two rows each with its own sill - which is what makes two
 // storeys read as two storeys - a tall stair window on each end wall and a yard door at the back.
 //
 // SCALE. h is 7.5 m to the eaves, so the two storeys are 3.75 m each, inside RENOVATION.md's
 // 3.2-3.6 m with a little over for a school's higher ground floor. The porch head is 3.3 m, the
 // doors are 2.12 m in a 2.6 m frame - a 1.7 m player walks through with room. The dimensions come
 // from city/world.js `sizes` and ANOTHER AGENT IS WORKING ON PROPORTIONS, so nothing here is keyed
 // to the number 26 or the number 7.5: every part is placed off w, l and h.
 if(t==='school'){
  const brick=pick(o,101,['#c26b4a','#b35f3f','#cb7452']),stone='#f3efe4',slate='#5d6675',dark='#39424f'
  const glass='#bfe2f0',frame='#26324a',door='#b8432f',face='#fffce9'
  const eaves=h-.34,fx=w*.5,fy=l*.5
  const over=.275                                             // how far the plinth overhangs the wall, each side
  B(0,0,-.3,w+over*2,l+over*2,.75,stone)                      // the plinth, stepping out at the ground
  B(0,0,.45,w,l,eaves-.45,brick)                              // the body, two storeys to the eaves
  ring(m,w,l,h*.47,.26,stone,.08)                             // the string course between the floors
  ring(m,w,l,eaves,.34,dark,.14)                              // the eaves board, doubling as the gutter
  for(let q=0;q<4;q++)                                        // the pitch, four courses of slate
   B(0,0,h+q*.62,w+.5-q*.1,l+.5-q*(l*.28),.62,q%2?slate:shade(slate,1.1))
  B(0,0,h+2.48,w+.3,1.1,.34,dark)                             // the ridge cap along the top
  const cx=(H(o,107)&1?1:-1)*w*.32                            // which end the chimney stands on
  B(cx,fy*.3,h+.4,1.5,1.5,3.1,brick);B(cx,fy*.3,h+3.5,1.9,1.9,.34,stone)
  for(const d of [-1,1])B(cx+d*.42,fy*.3,h+3.84,.52,.52,.62,dark)      // the two pots
  // (the downpipes and the whole porch below are IN FRONT of the -y wall, so they go inside a
  //  facing() guard: in 2D a part standing off the far wall is painted over the near one, and the
  //  porch steps came out as two white slabs lying on the roof)
  const front=facing(m,0,-1)
  if(front)for(const d of [-1,1])B(d*(fx+.16),-fy+.9,.45,.3,.3,eaves-.45,dark)  // the downpipes
  // the clock tower over the entrance
  const ty=-fy+2.0, tw=4.4, tl=4.0, troof=eaves+4.1       // the tower, and the level of its roof
  B(0,ty,eaves-.5,tw,tl,4.6,brick)
  ring(m,tw,tl,troof,.34,stone,.12,0,ty)                  // the cornice, round the TOWER and not the building
  B(0,ty,troof,tw,tl,.34,slate)                           // the lead roof inside it, which the spire stands on
  if(facing(m,0,-1)){
   for(let q=1;q<3;q++)B(0,ty-2.05,eaves+.5+q*.62,2.8,.14,.36,dark)    // the belfry louvres - the
   //                      lowest of three was behind the main roof, which still reaches the tower there
   B(0,ty-2.02,eaves+2.42,2.7,.14,2.7,stone)                           // the dial surround
   B(0,ty-2.12,eaves+2.52,2.1,.14,2.1,face)                            // the dial
   const hr=H(o,113)%12                                                // the time, hashed - no two schools agree
   B(Math.sin(hr)*.34,ty-2.2,eaves+3.5,.18,.1,.86,frame)               // the hands
   B(.46+wob(o,117,.1),ty-2.2,eaves+3.52,.82,.1,.16,frame)
  }
  const sp=troof+.34                                                               // the top of that roof
  for(let q=0;q<4;q++)B(0,ty,sp+q*.6,3.6-q*.76,3.3-q*.7,.6,q%2?slate:dark)         // the stepped spire
  B(0,ty,sp+2.4,.34,.34,.9,stone);B(0,ty,sp+3.3,.6,.6,.5,door)                     // the finial
  if(front){                                                                        // the porch
   B(0,-fy-1.6,3.3,6.6,3.4,.34,slate)
   B(0,-fy-3.25,3.0,6.6,.24,.46,stone)
   for(const d of [-1,1])B(d*2.9,-fy-3.05,0,.38,.38,3.0,stone)
   // THE STEPS BUTT AGAINST THE PLINTH, off its own overhang. Pinned to -fy-.9 they stood 27 cm clear
   // of it - the author had used the plinth's full step-out (.55) where the overhang per side is half
   // that - so the two steps up to the front door were a separate object lying on the grass.
   B(0,-fy-over-.35,0,5.6,.7,.36,stone);B(0,-fy-over-1.0,0,6.0,.7,.19,stone)         // two steps up to it
  }
  if(front){
   B(0,-fy-.12,.36,3.4,.24,2.6,frame)                                               // the door frame
   for(const d of [-1,1])B(d*.74,-fy-.24,.36,1.32,.12,2.12,door)                    // the two leaves
   B(0,-fy-.24,2.56,3.0,.12,.48,glass)                                              // the transom over them
   for(const d of [-1,1])B(d*.18,-fy-.32,1.32,.16,.1,.16,stone)                     // the handles
   B(0,-fy-.12,3.0,7.2,.16,.84,stone)                                               // the sign band
   m.text('SCHOOL',0,-fy-.22,3.42,.82,frame,6.6)
   for(const d of [-1,1])for(let q=0;q<3;q++)for(const z of [1.1,h*.6]){            // twelve window bays
    const x=d*(fx*.35+q*fx*.23)
    B(x,-fy-.07,z,2.1,.14,1.9,glass)
    B(x,-fy-.14,z-.24,2.5,.28,.24,stone)                                            // each with its own sill
   }
  }
  for(const d of [-1,1])if(facing(m,d,0)){                                          // the stair window on each end
   B(d*(fx+.07),wob(o,131,.8),1.1,.14,2.2,eaves-1.6,glass)
   B(d*(fx+.14),0,.86,.28,2.6,.24,stone)
  }
  if(facing(m,0,1)){                                                                // the yard door at the back
   B(0,fy+.1,.4,2.2,.2,2.3,door);B(0,fy+.18,2.7,2.6,.2,.3,stone)
  }
  return true
 }

 // ============================================================================= PARKADE
 // 30 x 30 x 10 m.
 //
 // READ THIS BEFORE YOU SPEND TIME HERE. In the world as it stands, THIS MODEL DOES NOT DRAW.
 // city/garage.js `garageIn()` finds the 'parkade' item on a parkade block and splices it out,
 // replacing it with a 'garage' item plus real spans, ramps, walls, columns and parked cars - so the
 // garage you drive up is built out of world items and the picture of it is models-shops.js 'garage'.
 // Checked, not assumed: a sweep of 9,211 chunks of seed 413 (every chunk from i -30..30, j -10..140)
 // found a 'parkade' item in none of them, and the Skyline Garage block at chunk 1,-3 holds a
 // 'garage' and no parkade.
 //
 // It is renovated anyway, and moved here rather than left in the ladder, for two reasons: this
 // file's header claims the name, so a live branch left in models.js would let the next agent
 // renovate the copy that loses - the exact trap tools/modelsplit.mjs exists for - and the type is
 // still the one the item is CREATED as, so anything that stops calling garageIn, or any block that
 // gets a parkade without one, draws this. It is deliberately the leanest renovation in the file for
 // the same reason: boxes spent on a model nobody sees are boxes wasted.
 //
 // BEFORE: 3 plain slabs, a 3 x 3 grid of pillars, cars drawn as one coloured box each, a ring round
 // the roof. AFTER: deck edges you can count the storeys by, a kerb and a hazard stripe at each deck
 // edge (red at the roof, yellow below), a RAMP you can see climbing the side and changing ends
 // every storey - which is what garage.js actually builds - cars with a cabin and a windscreen
 // instead of one box, a lift core with its doors and a floor indicator, a stair tower with landing
 // windows, a level number painted on each deck edge, and the green entry light the game's own hint
 // tells you to drive under ("Skyline Garage - Enter under the green light", city/metro.js).
 //
 // SCALE. Three decks in 10 m is 3.33 m a storey: a 2.8 m clear height under a 0.5 m slab, which is
 // what a real deck is and comfortably over a van. The cars are 2.1 x 4.5 x 1.5 m, the same as the
 // ones garage.js parks.
 if(t==='parkade'){
  const conc='#bdb8ad',cdk='#938d83',edge='#dcd7ca',stripe='#f2c230',core='#4e5a6b'
  const pane='#9fc6d8',red='#d8402f',green='#3ecf6a'
  const lv=3,dh=h/lv,fx=w/2,fy=l/2,body=[red,core,edge,stripe,green]
  for(let k=0;k<=lv;k++){
   const z=k*dh
   B(0,0,z,w,l,.5,k?conc:shade(conc,.92))                     // the slab
   ring(m,w,l,z+.5,.34,edge,.1)                               // the deck edge standing proud of it
   ring(m,w,l,z+.84,.12,k===lv?red:stripe,.12)                // and a hazard stripe along the top of it
   if(k<lv){
    for(let a=0;a<3;a++)for(let b=0;b<3;b++)                  // the pillars, 3 x 3 under every deck
     B((a-1)*(fx-1.2),(b-1)*(fy-1.2),z+.5,.8,.8,dh-.5,cdk)
    for(let q=0;q<2;q++){                                     // the cars, two to a level
     const cxx=-fx+5+(H(o,211+k*7+q)%4)*(w-10)/3,cyy=(q?1:-1)*(fy-4.2)
     const col=body[(H(o,223+k*5+q)+q)%body.length]
     B(cxx,cyy,z+.5,2.1,4.5,.9,col)                           // the body
     B(cxx,cyy+(q?.5:-.5),z+1.4,1.9,2.4,.6,col)               // the cabin
     B(cxx,cyy+(q?-.7:.7),z+1.42,1.7,.5,.5,pane)              // and the windscreen
    }
    const side=k%2?-1:1                                       // the ramp, changing ends every storey
    for(let q=0;q<5;q++)B(side*(fx-3.1),-fy+3+q*(l-6)/5,z+.5+q*dh/5,5.6,(l-6)/5,.4,q%2?cdk:conc)
    if(facing(m,0,-1))m.text(String(k+1),-fx+3.4,-fy-.3,z+.52,1.5,stripe,2.2)
   }
  }
  const kx=(H(o,229)&1?1:-1)*(fx-4.0)                         // the lift core and the stair tower, opposite corners
  B(kx,fy-4.0,0,5.4,5.4,h+2.4,core);B(kx,fy-4.0,h+2.4,6.0,6.0,.4,edge)
  B(kx,fy-6.75,0,2.4,.3,2.4,edge);B(kx,fy-6.8,2.5,1.4,.3,.5,green)     // the lift doors, indicator over them
  B(-kx,fy-3.4,0,4.2,4.2,h+1.2,cdk);B(-kx,fy-3.4,h+1.2,4.8,4.8,.4,edge)
  for(let q=0;q<4;q++)B(-kx,fy-5.6,1.0+q*1.1,3.0,.3,.26,pane)          // the stair's landing windows
  if(facing(m,0,-1)){                                                  // the green light you enter under
   B(fx-5.0,-fy-.45,3.4,4.6,.3,.5,green);B(fx-5.0,-fy-.5,3.9,5.0,.4,.22,cdk)
  }
  return true
 }

 // ============================================================================= GRANDSTAND
 // 20 x 4 x 4.2 m, one along the far straight of every kart track (city/world.js racetrack). You go
 // past it at 20 m a second and you also stop beside it, so it has to read both ways.
 //
 // BEFORE: 83 boxes and 7 colours - which sounds renovated and was not. Four plain grey risers, a
 // roof slab on two posts, and SEVENTY-SEVEN single cubes standing in rows for the crowd. There was
 // nothing to sit on: the cubes floated on bare steps, there were no seats, no gangway, no handrail
 // and no way up to the back. Most of the box budget was already being spent, on the one part that
 // needed it least.
 //
 // AFTER: the same budget, on parts you can name. Four tiers, each with a riser and a lighter
 // nosing; benches in three blocks with a back to each; two gangways of four steps cut through them
 // with a handrail either side; a roof with a front fascia, two side fascias and four rafters over
 // it; three posts with a brace apiece; a back wall. The crowd is half as many people and twice the
 // boxes each - a body and a head - so they read as people rather than as bricks, and WHICH seats
 // are filled is hashed off the position, so the stand at one track is not the stand at the next.
 //
 // SCALE. The seat is .3 m above a tread .95 m deep, the back is .42 m, and a spectator is .94 m
 // tall sitting (.62 body, .32 head) - a seated 1.7 m person. The roof clears the top row by 1.5 m.
 if(t==='grandstand'){
  const deck='#9aa3ad',tread='#c3cad2',seat='#2f6fb0',frame='#4a5464',roof='#e8473d'
  const shirt=['#f2c94c','#f2efe6','#4f9a5a'],skin='#d9a06a'
  const tiers=4,rise=h/tiers,depth=l/tiers,fx=w/2,fy=l/2,n=H(o,307),bw=(w-2.4)/3
  for(let k=0;k<tiers;k++){
   const y=-fy+depth/2+k*depth,z=k*rise
   B(0,y,z,w,depth,rise,deck)                                 // the riser
   B(0,y-depth/2+.1,z+rise,w,.3,.1,tread)                     // its nosing, a shade lighter
   for(let q=0;q<3;q++){                                      // three blocks of bench per tier
    const bx=(q-1)*(bw+1.1)
    B(bx,y+.06,z+rise,bw,depth*.5,.3,seat)                    // the bench
    // ...and its back - except on the top row, where the stand's own back wall stands in exactly
    // that place and sealed all three of them inside it.
    if(k<tiers-1)B(bx,y+depth*.34,z+rise+.3,bw,.16,.42,seat)
   }
  }
  for(const gx of [-(bw/2+.55),bw/2+.55]){                     // the two gangways, four steps each
   for(let k=0;k<tiers;k++)B(gx,-fy+depth/2+k*depth,k*rise,1.0,depth,rise+.08,tread)
   for(const d of [-1,1]){
    B(gx+d*.56,0,0,.12,l,h+.9,frame)                           // the handrail up each side of them
    for(let k=0;k<2;k++)B(gx+d*.56,-fy+1+k*2,k*rise*2,.18,.18,h*.6,frame)
   }
  }
  for(let q=0;q<12;q++){                                       // the crowd: a body and a head apiece
   if(!((n>>>(q&15))&1)&&q%3)continue
   const k=q%tiers,bx=-fx+1.6+q*(w-3.2)/11,y=-fy+depth/2+k*depth+.06,z=k*rise+rise+.3
   B(bx,y,z,.5,.42,.62,shirt[(q+k)%3]);B(bx,y,z+.62,.34,.34,.32,skin)
  }
  B(0,fy-.2,0,w,.4,h+.9,deck)                                  // the back wall behind the top tier
  for(const x of [-fx+.4,0,fx-.4]){                            // the posts, with a brace to the back wall
   B(x,fy-.5,0,.32,.32,h+1.5,frame)
   B(x,fy-.9,h+.6,.2,.9,.5,frame)
  }
  B(0,0,h+1.5,w+.7,l+.9,.26,roof)                              // the roof
  B(0,-fy-.4,h+1.1,w+.7,.3,.46,roof)                           // its fascia, over the front row
  for(const d of [-1,1])B(d*(fx+.3),0,h+1.1,.3,l+.9,.46,roof)  // and one on each side
  for(let q=0;q<4;q++)B(-fx+2+q*(w-4)/3,.1,h+1.26,.3,l+.8,.2,frame)  // the rafters over it
  return true
 }

 // ============================================================================= ROADSIDE INN
 // 21 x 10 x 6 m, a motel on a country road (city/world.js). You pull up right outside a room door.
 //
 // BEFORE: 30 boxes and TEN colours - already at the ceiling RENOVATION.md sets, so the only way to
 // renovate this one was to spend the palette it already had better rather than add to it. It was a
 // stucco slab, a roof slab, one teal band, five doors, five windows, five posts, blinds in three of
 // the five windows, and a sign.
 //
 // AFTER: nine colours and seventy-odd boxes. A kerb and a walkway slab you step up onto, a stucco
 // body hashed between three tones, an awning band at door-head height, a roof with a parapet and
 // its own coping, five room units that each have a door, a numbered plate over it, a window with a
 // sill and an air-conditioner hung below, a walkway rail on five posts, a reception bay at one end
 // (hashed which end) with its own glass and roof, a sign on two posts with a border, three arrow
 // lamps and a NO VACANCY plate, an ice machine, two flues and a water tank on the roof. WHICH rooms
 // are lit and how far the arrow has run are hashed, so no two motels are the same motel.
 //
 // SCALE. The eaves are at 4.7 m with the parapet over them: one tall storey, a 2.15 m door and a
 // 2.95 m walkway head - a 1.7 m player walks the balcony without ducking.
 if(t==='roadsideInn'){
  const wall=pick(o,401,['#e0a066','#d9975e','#e7aa72']),base='#8a6a4e',roof='#8b3c31',trim='#4e9b96'
  const door='#2b4a6b',pane='#2a4f58',neon='#ffd36a',sign='#9e3a2b',post='#6a4a3a'
  const fy=l/2,fx=w/2,top=h-1.3,n=H(o,409)
  B(0,0,-1,w+.6,l+.5,1.1,base)                                // the kerb the whole thing stands on
  B(0,-fy-1.5,.1,w+.6,3.0,.22,base)                           // the walkway along the front
  B(0,0,.1,w,l,top,wall)                                      // the body
  ring(m,w,l,3.1,.22,trim,.09)                                // the awning band at door-head height
  B(0,0,top+.1,w+.7,l+.7,.4,roof)                             // the roof slab
  ring(m,w+.7,l+.7,top+.5,.5,roof,.1)                         // the parapet over it
  ring(m,w+.9,l+.9,top+1.0,.18,base,.1)                       // and the coping on top of the parapet
  // EVERYTHING FROM HERE TO THE ICE MACHINE STANDS IN FRONT OF THE -y WALL - the walkway posts and
  // rails, the reception bay, the sign on its posts - so it all goes inside one facing() guard. In 2D
  // a part standing off the FAR wall is painted straight over the near one, and the motel sign came
  // out lying flat across the roof.
  const front=facing(m,0,-1)
  const rx=(H(o,419)&1?1:-1)*(fx-2.6)                             // the reception bay, at one end or the other
  // THERE IS NO ROOM WHERE THE OFFICE IS. The five bays were laid out across the whole front and the
  // office bay then built on top of one end of them, so that room's door, number plate, window, sill
  // and air-conditioner were all sealed inside the reception - and which end it happened at is
  // hashed, so half the motels in the world lost the other one.
  if(front)for(let k=-2;k<=2;k++){
   const x=k*(w/5)+wob(o,413+k,.12)
   if(Math.abs(x+.9-rx)>2.9){
    B(x-1.5,-fy-.1,.32,1.4,.2,2.15,door)                      // the room door
    B(x-1.5,-fy-.2,2.1,.5,.14,.3,neon)                        // its number plate, over the door
    B(x+.9,-fy-.07,1.15,1.8,.16,1.5,(n>>>(k+2)&1)?neon:pane)  // the window - lit in some, dark in others
    B(x+.9,-fy-.16,.95,2.1,.26,.2,trim)                       // the sill under it
    B(x+.9,-fy-.4,1.5,1.0,.5,.5,base)                         // the air-conditioner under the sill
   }
   B(x+2,-fy-2.8,.32,.22,.24,2.95,post)                       // the walkway post - the walkway runs
   B(x+2,-fy-2.8,.9,.3,.3,.1,trim)                            // the whole front, office included
  }
  if(front){
   B(0,-fy-2.8,1.0,w,.14,.12,post);B(0,-fy-2.8,.55,w,.1,.1,post) // the two rails of the walkway
   B(rx,-fy-1.0,.32,4.4,2.0,2.9,wall);B(rx,-fy-2.0,.32,3.4,.2,2.0,pane)
   B(rx,-fy-1.0,3.22,5.0,2.6,.3,roof);B(rx,-fy-2.2,2.9,5.0,.22,.34,trim)
   m.text('OFFICE',rx,-fy-2.35,3.06,.5,neon,4.2)
   for(const d of [-1,1])B(d*2.3,-fy-3.4,.32,.26,.26,4.4,post)    // the sign, out at the front
   B(0,-fy-3.4,4.7,10.4,.34,2.6,sign);ring(m,10.4,.34,4.7,.16,neon,.1,0,-fy-3.4)  // RING THE BOX
   for(let q=0;q<3;q++)B(-3.6+q*3.6,-fy-3.62,4.0,1.0,.16,.4,(n>>>(q+8)&1)?neon:sign)  // the arrow lamps under it
   m.text('S U N   M O T E L',0,-fy-3.6,6.1,1.0,neon,9.4)
   B(0,-fy-3.62,3.1,4.6,.16,.8,sign);m.text('NO VACANCY',0,-fy-3.72,3.5,.6,neon,4.2)
   // THE ICE MACHINE stands ON the walkway at the end away from the office. Against the wall it was
   // inside whatever stood at that end - the reception at one end, a room's air-conditioner at the other.
   const icx=-Math.sign(rx)*(fx-1.2)
   B(icx,-fy-2.25,.32,1.3,1.1,2.0,trim);B(icx,-fy-2.81,.6,.9,.14,.9,pane)
  }
  for(const d of [-1,1])B(d*(fx-3.5),2.2,top+.5,.7,.7,1.3,base)                       // the flues on the roof
  B(0,2.8,top+.5,1.6,1.6,.9,base);B(0,2.8,top+1.4,2.0,2.0,.22,roof)                   // and the water tank
  return true
 }

 // ============================================================================= WORKBAY
 // 16 x 14 x 6 m: YOUR garage, on the dealer lot in the west districts (city/living.js). The one
 // building in this file you are guaranteed to walk around inside, and the walls either side of it
 // and behind it are separate items ('bayWall', below) - so what is drawn here is the floor, the
 // roof, and everything standing between them.
 //
 // BEFORE: 16 boxes, 7 colours - a floor, two painted lines, two red pads, eight strip lights, a
 // roof, a lintel and two signs. An empty shed with a name on it.
 //
 // AFTER: it is a workshop. Four corner columns carrying the roof, four trusses across it, the
 // lintel and the fascia sign, the same strip lights over each bay, and the things that say somebody
 // works here: a bench with three drawer fronts, a tool rack over it, two stacks of tyres, three oil
 // drums, a two-post hoist, a trolley jack, a creeper lying on the floor and two roof vents.
 //
 // NOTHING HERE COLLIDES. The item carries no material (`workbay:[16,14,6]` in city/world.js has no
 // `mat`, so `block` is false), which means every box below is scenery the car drives straight
 // through. That is why the clutter can stand where it reads best instead of where it would be safe -
 // and it is also why nobody should ever give this item a material without moving the clutter first.
 if(t==='workbay'){
  const floor='#38465b',line='#ffba36',bay='#d3433a',lamp='#b8fffc'
  const roofc='#253048',beam='#13243b',steel='#7d879b',tyre='#23262e'
  const fx=w/2,fy=l/2,n=H(o,503)
  B(0,0,.01,w,l,.05,floor)                                    // the slab
  for(const j of [-1,1]){
   B(j*3,0,.08,.14,l-2,.03,line)                              // the bay line painted on it
   B(j*6,1,.06,2,7,1.1,bay)                                   // the bay pad
   for(let k=0;k<4;k++)B(j*4,-4+3*k,5.5,5,.36,.16,lamp)       // the strip lights over each bay
  }
  for(const d of [-1,1])for(const e of [-1,1])                 // the four columns
   B(d*(fx-.5),e*(fy-.5),.06,.7,.7,5.44,steel)
  B(0,0,5.5,w+.9,l+1.0,.4,roofc)                              // the roof
  for(let q=0;q<4;q++)B(-fx+2.4+q*(w-4.8)/3,0,5.2,.34,l,.3,beam)    // the trusses under it
  B(0,-fy-.38,4.3,w+.7,.42,1.5,beam)                          // the lintel over the opening
  B(0,-fy-.61,4.3,w+.6,.1,.14,line)                           // the stripe along its edge
  m.text('WEST MOTORS',0,-fy-.65,5.15,1.1,'#fffce9',12)
  m.text('YOUR GARAGE',0,fy-.32,3.4,1.22,'#fffce9',11)
  B(-2.4,fy-1.2,.06,7.0,1.1,.95,steel)                        // the bench along the back wall
  for(let q=0;q<3;q++)B(-4.6+q*2.2,fy-1.78,.2,1.8,.14,.66,bay)      // with three drawer fronts
  for(let q=0;q<5;q++)B(-5.2+q*1.4,fy-.5,2.0+(q%2)*.3,1.0,.3,.14,steel)  // and the tool rack over it
  for(let q=0;q<2;q++)for(let k=0;k<3;k++)                     // two stacks of tyres
   B(fx-1.6-q*1.5,fy-1.6+wob(o,509+q,.2),.06+k*.42,1.3,1.3,.42,k%2?tyre:shade(tyre,1.6))
  for(let q=0;q<3;q++)B(fx-1.4,-fy+2.0+q*1.1,.06,.9,.9,1.2,(n>>>q&1)?line:bay)  // the oil drums
  for(const d of [-1,1]){                                      // the two-post hoist over the left bay
   B(-6+d*1.5,1,.06,.5,.5,3.4,steel);B(-6+d*1.5,1,3.4,.6,2.6,.3,steel)
  }
  B(5.4,-3.2,.06,.5,1.4,.4,steel)                              // the trolley jack
  B(2.8,-4.4,.06,1.6,.6,.12,tyre)                              // and the creeper lying on the floor
  for(const d of [-1,1])B(d*4,2.4,5.9,1.2,1.2,.6,roofc)        // the roof vents
  return true
 }

 // ============================================================================= SHUTTERED SHOP
 // 14 x 12 x 7 m, the closed unit on Foundry Row (city/living.js theme 5). It is also the sign that
 // a hidden loading yard is here, which is why the painted fox on its side has to stay exactly as it
 // is: it is a landmark, not decoration.
 //
 // BEFORE: 49 boxes, 9 colours - a brick slab, a parapet, two roller shutters with three bands
 // apiece, two drainpipes, a door with eight slats, CLOSED across it, and the 28-cell fox.
 //
 // AFTER: 9 colours still - it was one off the ceiling, so every new part is painted in a colour
 // that was already there - and about eighty boxes. The brick is hashed between three tones; it
 // gains a plinth, a sill course, a parapet coping, a shutter box over each roller and tracks either
 // side of it, a boarded-up window over the door with four planks nailed across it at angles hashed
 // off the position and a nail in each, a dead sign hanging off one corner of its bracket, a fire
 // escape up the east wall (two stiles, five rungs, a platform and its rail), three roof vents, a
 // bent aerial, and - on half of all positions - a dumped crate against the front.
 if(t==='shuttered'){
  const wall=pick(o,601,['#8c6256','#7f5649','#996b5c']),parapet='#464652',ink='#1b2840'
  const rust='#bf8654',pipe='#463939',door='#504958',slat='#282f40',white='#fffce9',tag='#ff7031'
  const fx=w/2,fy=l/2,n=H(o,607)
  B(0,0,-.35,w+.5,l+.5,.45,parapet)                           // the plinth
  B(0,0,.1,w,l,h-.1,wall)                                     // the body
  ring(m,w,l,h*.41,.18,parapet,.07)                           // the sill course round it
  B(0,0,h,w+.44,l+.4,.35,parapet)                             // the parapet
  ring(m,w+.44,l+.4,h+.35,.16,rust,.08)                       // its coping
  for(const d of [-1,1]){
   B(d*4,-fy-.02,.1,3.0,.18,2.44,ink)                         // the roller shutter
   for(let k=0;k<3;k++)B(d*4,-fy-.15,3.22+k*.72,3.4,.16,.37,rust)   // the bands above it
   B(d*4,-fy-.2,2.54,3.5,.34,.6,slat)                         // the box the roller winds into
   for(const e of [-1,1])B(d*4+e*1.65,-fy-.14,.1,.22,.22,2.5,pipe)  // the tracks either side
   B(d*6.8,-fy-.05,0,.24,.34,6.9,pipe)                        // the drainpipe
   B(d*6.8,-fy-.05,6.9,.4,.5,.3,parapet)                      // and its hopper head
  }
  B(0,-fy,.1,4.4,.23,4.6,door)                                // the centre door
  for(let k=0;k<8;k++)B(0,-fy-.15,.24+k*.54,4.32,.08,.07,slat)
  m.text('CLOSED',0,-fy-.24,3.72,.68,white,3.85)
  if(facing(m,0,-1)){
   B(0,-fy-.07,5.0,4.8,.14,1.5,slat)                          // the boarded-up window over the door
   for(let q=0;q<4;q++)B(wob(o,613+q,.5),-fy-.18,5.05+q*.38,5.2,.12,.26,rust)   // the planks nailed across it
   for(let q=0;q<4;q++)B(-2.1+q*1.4,-fy-.26,5.05+q*.38,.16,.1,.16,pipe)         // and the nails
   B(-5.2,-fy-.3,5.6,.2,.9,.2,pipe)                           // the dead sign, hanging off its bracket
   B(-5.2,-fy-.9,4.6,2.6,.2,1.0,door)
   B(-5.2,-fy-1.0,4.7,2.2,.14,.7,parapet)
  }
  if(facing(m,1,0)){                                          // the fire escape up the east wall
   for(const e of [-1,1])B(fx+.2,2.2+e*.5,.1,.16,.16,5.4,pipe)
   for(let k=0;k<5;k++)B(fx+.2,2.2,1.0+k*.9,.2,1.2,.12,rust)
   B(fx+.6,2.2,5.5,1.0,1.8,.14,pipe);B(fx+1.0,2.2,5.64,.14,1.8,.9,pipe)
  }
  // The painted fox marks the hidden loading yard. Leave it exactly as it is: it is how you know the
  // yard is here, and the discovery hint reads as nonsense without it.
  // (it is wrapped in facing() now, which it was not before: in 2D a 28-cell picture on the FAR wall
  //  is painted straight over the near one, and the fox came out lying across the roof)
  const fox=['1000001','1100011','1111111','1211121','0113110','0033300']
  if(facing(m,0,1))for(let j=0;j<fox.length;j++)for(let k=0;k<7;k++){
   const q=Number(fox[j][k])
   if(q)B((k-3)*.66,fy+.01,4.7-j*.62,.67,.17,.65,[ink,tag,ink,white][q])
  }
  for(let q=0;q<3;q++)B(-3.4+q*3.4,1.6+wob(o,619+q,.6),h+.35,1.0,1.0,.5,parapet)   // the roof vents
  B(4.6,3.2,h+.35,.14,.14,2.4,pipe)                                                // the aerial
  for(let q=0;q<3;q++)B(4.6+wob(o,623,.3),3.2,h+1.6+q*.3,1.4-q*.3,.12,.1,pipe)
  if(n&1)B(-4.4,-fy-.6,.1,1.1,.9,1.3,rust)                                         // a dumped crate, sometimes
  return true
 }

 // ============================================================================= BAY WALL
 // The wall either side of your garage bay, and behind it (city/living.js: two at 0.45 x 14 and one
 // turned the other way at 16 x 0.45). It is 5.8 m tall and you stand a metre from it.
 //
 // BEFORE: TWO boxes and TWO colours - a slab and a yellow band. It was the worst model in the file
 // by a distance and the only one in the group under RENOVATION.md's five-colour floor, which is the
 // rule that stops a renovated model reading as one colour with detail scratched into it.
 //
 // AFTER: six colours and twenty-four boxes. Blockwork you can count - six horizontal mortar courses
 // and five vertical perpends, staggered by a hash so the bond is not a grid - a plinth, three
 // pilasters standing proud of the face, the hazard coping it already had with a kerb under it, a
 // conduit with a junction box, a wall light on a bracket over one of the three bays, and a bay
 // number painted under it.
 //
 // IT COMES BOTH WAYS ROUND, which is the only awkward thing about this model: the thin axis is x on
 // the two side walls and y on the back one. Everything below is written in terms of `span` (how long
 // the wall is), `th` (half its thickness) and `A`, which places a box in whichever orientation this
 // wall happens to be. So there is one description of a wall and not two, which is the point of the
 // no-hard-coding rule: never write a rule for one case.
 if(t==='bayWall'){
  const block='#374963',mortar='#2a3650',cap='#f7aa23',steel='#8d97a8',lamp='#ffe6a3',tag='#d3433a'
  const thinX=w<l,span=thinX?l:w,th=(thinX?w:l)/2,n=H(o,701)
  // place a box: `u` runs along the wall, `v` out of its face, `along`/`across` are its sizes
  const A=(u,v,z,along,across,hh,col)=>thinX?B(v,u,z,across,along,hh,col):B(u,v,z,along,across,hh,col)
  A(0,0,0,span,th*2,h,block)                                   // the wall itself
  A(0,0,-.3,span+.3,th*2+.5,.42,block)                         // the plinth at its foot
  for(let k=1;k<7;k++)                                         // six mortar courses - one box does both faces
   A(wob(o,703+k,.08),0,k*(h/7.5),span,th*2+.14,.07,mortar)
  for(let k=0;k<5;k++)                                         // the perpends between the blocks, staggered
   A(-span/2+span*(k+.5)/5+wob(o,711+k,.5),0,(k%2?1:2)*(h/7.5),.1,th*2+.12,h/7.5,mortar)
  for(let k=0;k<3;k++)                                         // three pilasters standing proud of the face
   A(-span/2+span*(k+.5)/3,0,0,.8,th*2+.24,h-.5,block)
  A(0,0,h-.5,span+.2,th*2+.3,.26,steel)                        // the kerb under the coping
  A(0,0,h-.24,span+.3,th*2+.4,.32,block)                       // the coping, in the wall's own colour
  // THE HAZARD STRIPE GOES BACK WHERE IT WAS, at bumper height. The first version of this model put
  // it on top as a yellow coping, which is what a coping usually is - and looking at the garage from
  // above, the three walls then drew a thick yellow outline round the whole bay, because the coping
  // and the workbay's roof are at the same height. A stripe on a garage wall is there for the car to
  // see, so it belongs at 1.2 m, which is where the two-box original had it.
  A(0,0,1.2,span+.08,th*2+.08,.32,cap)                         // the hazard stripe, at bumper height
  A(span*.18,th+.1,.4,.16,.2,h-1.4,steel)                      // the conduit, up the face and along
  A(0,th+.1,h-1.0,span*.7,.2,.16,steel)
  A(span*.18,th+.16,2.2,.5,.3,.7,steel)                        // its junction box
  const lx=-span/2+span*((n%3)+.5)/3                           // the wall light, over one of the three bays
  A(lx,th+.22,4.3,.24,.44,.24,steel)
  A(lx,th+.44,4.0,.7,.3,.4,lamp)
  A(lx,th+.14,1.2,1.0,.1,1.0,tag)                              // and the bay number painted under it
  if(facing(m,thinX?1:0,thinX?0:1))
   m.text(String((n>>>4)%3+1),thinX?th+.2:lx,thinX?lx:th+.2,1.7,.9,block,.9)
  return true
 }

 // ============================================================================= PYRAMID
 // 33 x 33 x 22 m, the great pyramid in the middle of the Pyramids zone (city/world.js), and the
 // biggest single model in this file. PLAN-WORLD stage 2 has you going inside it; city/inside.js
 // already treats it as the big tomb.
 //
 // BEFORE: it drew NO BOXES AT ALL - 58 polygons and FOURTEEN colours, four sloping faces with
 // course lines scored across them. Two things were wrong with that. It was over RENOVATION.md's
 // ten-colour ceiling by four, and it was the one answer the standard rules out: "the answer to 'make
 // it more detailed' in this game is never a smoother curve - it is MORE BOXES." A smooth-sided
 // pyramid in a cubey game is the one shape in the world that is not made of cubes.
 //
 // AFTER: a STEP pyramid of eleven stacked courses, the way minipyramid went (models-towers.js), so
 // the two read as the same architecture at two sizes - with a mortar line on every other course, a
 // grand staircase of twenty-two separate treads up the front with a balustrade either side, a
 // doorway with a lintel and two jambs, two flanking plinths with offering blocks on them, five
 // blocks lying at the foot where they fell, and a gold capstone. The capstone is the one piece that
 // stays a four-sided point, because a pyramidion IS a pyramid and ending 22 m of steps in another
 // step would read as an unfinished building rather than a finished one. Nine colours, and they are
 // minipyramid's nine, deliberately.
 //
 // WHICH side the stair runs down, which colour each course is, and how far each course is nudged off
 // centre are all hashed off the position, so the pyramid in one zone is not the pyramid in the next.
 if(t==='pyramid'){
  const s1='#ecc982',s2='#d9ae68',s3='#c8995a',mortar='#b9975c',door='#3a2716'
  const lintel='#a8803f',gold='#ffd65e',gdk='#e9b93e',sand='#e8d6a8'
  const steps=11,cap=h*.9,sh=cap/steps,n=H(o,801),skin=[s1,s2,s3]
  for(let q=0;q<steps;q++){
   const f=1-q*.082,z=q*sh
   B(wob(o,803+q,.12),wob(o,811+q,.12),z,w*f,l*f,sh,skin[(q+n)%3])
   if(q%2===0)ring(m,w*f,l*f,z+sh-.22,.24,mortar,.07)          // a mortar line on every other course
  }
  // WHICH WAY THE GRAND STAIR RUNS - and the doorway at the foot of it does NOT follow it. city/inside.js
  // walks you in at the middle of the -y face of every enterable building in the game, and a pyramid is
  // enterable (ENTER.pyramid = 'tomb'), so with the doorway on `side` half of every pyramid in the world
  // had its only door on the face opposite the one the game opens. That is the same fault city/models-homes.js
  // records at the top of its file - the painted door and the walkable door being different doors - and the
  // same answer: the extras may move with the hash, the DOOR may not. tools/doorway.mjs fails on it.
  const side=(n>>>5&1)?-1:1
  // EVERYTHING FROM HERE TO THE CAPSTONE IS ON ONE FACE, so it is wrapped in facing(). In 2D a stair
  // drawn on the far face is painted straight over the near face, and the doorway - drawn after all
  // eleven courses - came out as a dark hole two thirds of the way up the side nearest the camera.
  // In 3D there is no canvas, facing() is always true, and the depth buffer sorts it.
  const front=facing(m,0,side)
  if(front)for(let q=0;q<22;q++){                              // every tread its own box
   const f=1-(q/22)*.82
   B(0,side*(l/2*f+.6),q*cap/22,5.2,1.3,cap/22,q%2?s2:s1)
  }
  // The balustrade either side of the stair: a LOW parapet that steps with the treads, one block
  // every other tread, each .95 m above the step it stands on. Two earlier tries are worth recording
  // because both looked fine as numbers and wrong in a picture: one box of cap*.46 a side is a NINE
  // METRE post next to the door (it read as two flagpoles), and six tall blocks climbing the stair
  // read as a comb. A parapet is waist height on every step, so it has to be drawn step by step.
  if(front)for(const d of [-1,1])for(let q=0;q<22;q+=2){
   const f=1-(q/22)*.82
   B(d*3.3,side*(l/2*f+.6),q*cap/22+cap/22,1.0,2.6,.95,q%4?s3:s2)
  }
  // THE DOORWAY IS ON -y WHICHEVER WAY THE STAIR RUNS, because that is where the game opens it. Its
  // flanking plinths go with it, so the entrance still reads as one composition.
  if(facing(m,0,-1)){
   B(0,-(l/2+.12),0,3.0,.3,3.4,door)                                // the doorway at the foot
   B(0,-(l/2+.22),3.4,4.2,.34,.7,lintel)                            // its lintel
   for(const d of [-1,1])B(d*1.8,-(l/2+.2),0,.6,.3,3.4,lintel)      // and the jambs
   for(const d of [-1,1]){                                          // the flanking plinths, with their offerings
    B(d*6.4,-(l/2+1.6),0,2.2,2.2,1.5,s3)
    B(d*6.4,-(l/2+1.6),1.5,2.6,2.6,.4,lintel)
    B(d*6.4,-(l/2+1.6),1.9,1.1,1.1,1.4,sand)
   }
  }
  if(facing(m,0,-side))for(let q=0;q<5;q++)                         // blocks lying where they fell, round the back
   B(-w*.42+q*w*.21+wob(o,821+q,.8),-side*(l/2+1.2+(q%2)*.9),0,2.0,1.4,.5+(q%3)*.22,q%2?sand:s3)
  B(0,0,cap,w*.14,l*.14,.5,gdk)                                     // the capstone's own plinth
  point(m,w*.062,l*.062,cap+.5,h,[gold,gdk,gold,gdk])               // and the gold pyramidion
  return true
 }

 return false
}
