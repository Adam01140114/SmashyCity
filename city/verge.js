import {rng} from './physics.js'
import {placeOf} from './places.js'
import {mix} from './region.js'
import {project} from './alignment.js'
import {standing,snowAt} from './alpine.js'
import {SNOWS,DESERTS,VOLCS,CANDIES,MILS,MEDS,WINDS} from './world.js'
const B=48

// The side of a country road.
//
// Towns got kerbs, bins, parked cars and street furniture (city/curb.js). Out of town the verge was
// bare: tarmac, then grass, then whatever the region grows, for mile after mile. Nothing marked the
// road as a made thing that somebody built and maintains, and nothing led the eye along it.
//
// So: a line of poles carrying wire down one side, and marker posts down the other. Both are what you
// actually look at from a car for most of a drive - the poles give the road a spine and a sense of
// speed as they go by, and they carry on over the hill, which is the whole point of them.
//
// Where the road is: rural chunks that are on the road grid have one down their west edge - checked
// against the world, 21 of 21 once the lakes, landmarks, overlays and highways are left out. The
// carriageway is 6.6 m either side of the chunk edge (TERRAIN.roadEdge), so the verge is just past it.
// Two poles a chunk, twelve metres in from each end: the span is twenty-four metres whether the next
// pole is in this chunk or the next one, and both stand well clear of the cross street that runs along
// the chunk's other edge. (The first attempt put one at six metres, which is inside that road - the
// check caught it standing in the carriageway of an Orchards lane.)
const EDGE=6.6, SPAN=24          // metres: half the carriageway, and the gap between poles
const POLES=[12,36]
// A viewpoint needs a view. Measured against the world, then tuned by counting what came out: at 18 m
// of fall there were two lay-bys in three worlds, which is not worth the code; at 13 there are fifteen,
// about five a world. Below 11 the number stops moving, because what limits it then is finding a clear
// spot rather than finding a view.
export const VIEW=13
// Whether the chunk at (i, j) is one of the spots a lay-by goes: it has the view, and it is every
// other chunk of however far the view runs back down the road. Pure, and taking the chunk rather than
// a block, so a chunk can ask the same question about its neighbours.
export function wants(seed,i,j,groundAt){
 const spot=(a,b)=>project(seed,a*B+EDGE+5.2,b*B+24)
 const [vx,vy]=spot(i,j)
 if(vista(seed,vx,vy,groundAt)<VIEW)return false
 let back=0
 while(back<12){
  const [px,py]=spot(i,j-back-1)
  if(vista(seed,px,py,groundAt)<VIEW)break
  back++
 }
 return back%2===0
}
export function vista(seed,x,y,groundAt){
 const h=groundAt(seed,x,y)
 let low=h
 for(let d=40;d<=220;d+=30)low=Math.min(low,groundAt(seed,x+d,y))
 return h-low
}

// project() of an absolute point - and never the chunk's own `aligned` flag, which is what city/curb.js
// branches on. project() consults the street lattice at the point it is given and returns the point
// unchanged where there is none, so it is already the identity on an unaligned chunk; branching on the
// *asking* chunk's flag instead is what put an 18 cm kink in the wire where an aligned chunk met an
// unaligned one. Asked this way both poles work out the same point and the line joins with no seam.
const at=(seed,b,u,v)=>project(seed,b.x+u,b.y+v)
// Room for a thing of this size at this spot. The first version took only a pad and measured against
// the *other* item's half width, the way city/curb.js does for parked cars - which is fine for a bin
// and wrong for a six-metre fence section, because the section can clear the other item's centre by a
// metre and still have three metres of itself inside a barn. One did. Both sizes go in now.
const clear=(b,x,y,w,l,pad=0)=>!b.items.some(o=>!o.gone&&
 Math.abs(x-o.x)<(w+o.w)/2+pad&&Math.abs(y-o.y)<(l+o.l)/2+pad)

export const roadside=b=>!!b.rural&&!b.lake&&!b.landmark&&!b.over&&!b.secret&&!b.hw&&!b.hw2&&!b.bw&&
 !b.merge&&!b.trail&&!b.vines&&b.pass==null&&!b.neighborhood

export function vergeIn(seed,b,groundAt,zoneAt){
 if(!roadside(b))return b
 // Snow lies on what is standing in it, not only on the ground round it. A region that is snowy at any
 // height (SNOWS - the snowfields have their own white ground whatever the altitude) or a spot above
 // the snow line (city/alpine.js) gets a cap on everything put down here.
 const snowy=SNOWS.includes(b.zone)||snowAt(groundAt(seed,b.x+24,b.y+24),b.x+24,b.y+24)>.35
 // Nothing in dry country is baled, because nothing in dry country grows enough to bale. The gate and
 // its post box stay - a desert ranch has both - but the stack of hay beside them was the farmland
 // default turning up in the Dune sea, the Pyramids and the dry washes, which is the same mistake as
 // songbirds over a lava field.
 const volc=VOLCS.includes(b.zone),desert=DESERTS.includes(b.zone),dry=volc||desert
 const candy=CANDIES.includes(b.zone)
 const mil=MILS.includes(b.zone)
 // Castle, Village, Fields, Oak wood - 1,206 chunks of it, edged with 4,888 sections of modern wooden
 // field fencing, because every country that is not desert, lava, sweets or army inherits the farmland
 // default. Same for the 928 chunks of Dutch polder: tulip fields, windmills and canal towns behind a
 // fence that belongs in a different country.
 const med=MEDS.includes(b.zone)
 const wind=WINDS.includes(b.zone)
 // Where the country changes its name, say so. The world is full of good names - Vermilion Narrows,
 // Glasswater Falls, Cathedral Woods - and every one of them only ever appeared in the corner of the
 // screen. On a sign at the edge of the road they become somewhere you arrived at, and the name of the
 // place beyond the next hill is a reason to keep going. The zone is a pure function of the chunk, so
 // the boundary is simply where this chunk's name differs from the one behind it; one post carries the
 // name ahead on the face you meet and the name behind on the other, like the gantries on the
 // expressway (city/roads.js).
 const here=zoneAt&&zoneAt(seed,b.i,b.j),back=zoneAt&&zoneAt(seed,b.i,b.j-1)
 if(here&&back&&here!==back){
  const [sx,sy]=at(seed,b,EDGE+3.4,7)
  if(clear(b,sx,sy,5.4,.5,.6))
   b.items.push({type:'zonesign',snow:snowy,owner:b.id,id:b.id+'/z'+b.items.length,x:sx,y:sy,w:5.4,l:.5,h:4.2,
    g:groundAt(seed,sx,sy),block:true,mat:'metal',txt:[here,back]})
 }
 const r=rng(mix(seed^0x7e46,b.i,b.j))
 // One side carries the wire, the other the posts, and which is which is settled per chunk column so
 // the line does not hop across the road halfway along it.
 const side=mix(seed^0x15e,b.i,0)&1?1:-1
 const u=EDGE+2.6
 for(const v of POLES){
  const [x,y]=at(seed,b,u,v)
  const g=groundAt(seed,x,y)
  if(!clear(b,x,y,.46,.46,.7))continue
  // Each pole carries half a span each way, ending at the true midpoint - which both poles can work
  // out, because everything here is a function of position. Where the line goes on, the two halves meet
  // exactly; where the run ends, the wire stops in mid-span and reads as a line going out of sight,
  // rather than as a cut cable hanging off the last pole.
  const [nx,ny]=at(seed,b,u,v+SPAN),[bx,by]=at(seed,b,u,v-SPAN)
  b.items.push({type:'linepole',snow:snowy,owner:b.id,id:b.id+'/w'+b.items.length,x,y,w:.46,l:.46,h:8.4,
   g,block:true,mat:'wood',side,style:r()<.22?1:0,
   nx:nx-x,ny:ny-y,nz:groundAt(seed,nx,ny)-g,
   px:bx-x,py:by-y,pz:groundAt(seed,bx,by)-g})
 }
 // Somewhere to pull over where the road has earned it: a wall to lean on, a bench, and one of the
 // coin telescopes from the headlands. The point of a view is that somebody built a place to look at
 // it from - an empty verge over a drop is just a verge.
 {
  let vx,vy,room=false
  // the lay-by is 9 m long, so with both sizes measured honestly it often does not fit at the middle
  // of the chunk; it tries either side of that before giving up
  for(const along of [24,17,31]){
   ;[vx,vy]=at(seed,b,EDGE+5.2,along)
   if(clear(b,vx,vy,2.2,9.4,1.1)){room=true;break}
  }
  // A ridge runs both ways. Thinning only along the road left three lay-bys 48 m apart across three
  // neighbouring columns of the same escarpment, which is the same car park turned sideways: the
  // westernmost of a row takes it.
  if(room&&wants(seed,b.i,b.j,groundAt)&&!wants(seed,b.i-1,b.j,groundAt)){
   b.items.push({type:'vista',snow:snowy,owner:b.id,id:b.id+'/v'+b.items.length,x:vx,y:vy,w:2.2,l:9.4,h:.95,
    g:groundAt(seed,vx,vy),block:true,mat:'stone'})
   let scope=null
   for(const along of [19.5,28.5,16]){
    const [tx,ty]=at(seed,b,EDGE+3.6,along)
    if(clear(b,tx,ty,.8,.8,.6)){scope=[tx,ty];break}
   }
   if(scope)b.items.push({type:'viewer',owner:b.id,id:b.id+'/t'+b.items.length,x:scope[0],y:scope[1],w:.8,l:.8,h:1.7,
    g:groundAt(seed,scope[0],scope[1]),block:true,mat:'metal'})
   else b.items.pop()   // no room for the telescope: a lay-by with nothing to look through is not one
  }
 }
 // ROADSIDE SET-PIECES - the plan's Stage C.
 //
 // Measured before writing any of it: an Old town chunk carries 30.3 items across 32 kinds, a
 // Cathedral Woods chunk 6.3 across 2, and Twin Forks 1.5 across 2. The countryside is not empty -
 // it has pines, posts, drystone, fences - but almost nothing in it was PUT there by anyone. A road
 // through farmland with no barn on it is scenery; a road with a barn, a stack of logs and somebody's
 // dead car in the hedge is a place where people live.
 //
 // One per chunk at most, well back from the carriageway, and only where the country suits it: a barn
 // and a produce stall belong on farmland, a log stack and a fire lookout in the woods, and a car
 // nobody came back for can rust almost anywhere that is not desert or lava.
 // NAMES. Every one of these is prefixed or compounded, and that is not decoration. The first
 // version called them barn, logpile, lookout, stall and wreck - and FOUR of those five already
 // existed elsewhere in the world: 'barn' in eight files, 'stall' in twelve, 'lookout' in three,
 // 'wreck' in one. The sweep said 175 stalls where only 53 had been placed, which is how it was
 // caught: the count included every market stall in every city. Taking a name that is already in use
 // does not error - it quietly means something else, somewhere you are not looking. The warning is
 // forty lines below this one, about 'fence', and I walked straight into it anyway.
 if(!mil&&!candy){
  const wooded=/forest|wood|pines|cedar|redwood|cypress|hollow/i.test(b.zone||'')
  // FARM MEANS FARM. The first version read it as "not desert and not wooded", which is most of the
  // world: looked at one of the new windpumps and found it standing on a MOUNTAIN, with others in a
  // snow village. city/places.js already answers this question precisely and is used by the traffic
  // and the clothing, so it answers it here too.
  const farm=placeOf(b.zone)==='farm'
  const pick=[]
  if(farm){pick.push('roadbarn','roadbarn','farmstall','silo','windpump')}
  if(wooded){pick.push('logstack','logstack','firetower')}
  // MOST COUNTRY ROADS ARE NEITHER - 1060 of 1639, once farm means farm and wood means wood. They
  // were left with nothing but the rusting car, which came out as 62% of every set-piece in the
  // world: the countryside would have been one thing repeated. Cut wood and a roadside stall are
  // plausible on any country road, so they fill it without needing anything new drawn.
  if(!farm&&!wooded)pick.push('logstack','farmstall')
  if(!dry)pick.push('hedgewreck')
  if(pick.length){
   const q=rng(mix(seed^0x5ce9,b.i,b.j))
   // sparse on purpose: about one roadside piece every four or five chunks, so meeting one is an
   // event rather than wallpaper
   if(q()<.22){
    const kind=pick[(q()*pick.length)|0]
    const size={roadbarn:[9.4,13.2,6.6],farmstall:[3.2,2.4,2.6],logstack:[2.4,5.6,1.9],
     firetower:[3.2,3.2,9.4],hedgewreck:[2.1,4.4,1.3],silo:[3.6,3.6,12],windpump:[2.8,2.8,8.6]}[kind]
    // Set back from the road - a barn does not stand on the verge - and tried at several points
    // along it AND at several distances back. The first version tried three points at one distance
    // and placed only 16% of what it chose: a barn is 9.4 by 13.2 m and simply did not fit beside a
    // road already carrying poles, fences and marker posts. Big things need somewhere to stand, and
    // the field behind the verge is where it is.
    // HOW FAR BACK IT MAY STAND. A chunk is 48 m with a carriageway down each edge, so the field
    // between them is only B - 2*EDGE wide. The first version tried setbacks up to 24 m regardless of
    // the thing's own size, which for a 9.4 m barn put its far wall 41 m across the chunk - INSIDE
    // the road on the other side. network.mjs caught it by name: a point that must be drivable had
    // "-9,-7/s27" standing on it. So the setback is bounded by the room that actually exists.
    const maxBack=B-2*EDGE-size[0]-7.5
    let done=false
    for(const back of [0,7,15,24].filter(v=>v<=maxBack)){
     for(const along of [30,14,40,22,36,9]){
      const [sx,sy]=at(seed,b,EDGE+6+size[0]*.5+back,along)
      if(!clear(b,sx,sy,size[0],size[1],1.4))continue
      b.items.push({type:kind,snow:snowy,owner:b.id,id:b.id+'/s'+b.items.length,x:sx,y:sy,
       w:size[0],l:size[1],h:size[2],g:groundAt(seed,sx,sy),style:(q()*3)|0,
       block:kind!=='hedgewreck',mat:kind==='logstack'||kind==='roadbarn'?'wood':kind==='silo'?'stone':kind==='hedgewreck'||kind==='windpump'?'metal':'wood'})
      done=true;break
     }
     if(done)break
    }
   }
  }
 }
 // The field boundary (fieldfence, not fence: this world already has a 'fence' in the orchards and
 // the old town, and taking that name quietly replaced every one of them with a 48 m field boundary).
 // After the poles, a fence is the other line a road in open country is drawn
 // with, and this world had nothing at all between the verge and the horizon. One run a chunk, laid on
 // the plain grid rather than on the bent street line, because a road wanders and a field boundary does
 // not - which is exactly how the two look beside each other in real country.
 //
 // In eight six-metre sections rather than one long item, so each is a solid wooden thing in its own
 // right: wood in game.js's materials table has 14 points of strength, which means you go through a
 // fence at speed and leave a hole in it. The first version was a single 48 m item - cheaper, but a
 // box that long cannot be solid without being a wall, so you passed through it as though it were
 // painted on. In a game called Smashy City that was the wrong trade.
 {
  const gate=volc?-1:mix(seed^0x3fe,b.i,b.j)%7===0?mix(seed^0x11,b.i,b.j)%5:-1
  for(let k=0;k<5;k++){
   const fx=b.x+EDGE+8.4,fy=b.y+10.5+k*6
   // What the road is edged with depends on the country, because a wooden field boundary in the Dune sea
   // or across a lava river is the farmland default turning up where there is no field to bound - the
   // same mistake as the hay, and 2,478 sections of it. A desert road gets a slatted sand fence, which is
   // what really holds drifting sand off the tarmac: mostly gaps, lower than a field fence. A road over a
   // lava field gets a low steel guard rail with a reflector on each post. The gate section stays a wooden
   // gate whatever the country, because a gate in a sand fence or a rail is a normal thing and the
   // smallholding at it - the post box - should keep working.
   // Old country keeps its fields in with a dry stone wall - lower than a fence and much heavier to
   // look at, which is most of what tells you at speed that you have crossed into it. In the polder
   // the boundary is a line of pollarded willows: the one thing that says Netherlands from a moving
   // car, and taller than anything else edging a road here.
   const edging=k===gate?['fieldfence',.34,1.3,'wood']
    :volc?['hazardrail',.3,.92,'metal']
    :desert?['sandfence',.26,1.04,'wood']
    :candy?['candyfence',.3,1.15,'wood']
    :mil?['wirefence',.22,1.98,'metal']
    :med?['drystone',.52,.94,'drystone']
    :wind?['willowrow',.44,2.42,'wood']
    :['fieldfence',.34,1.3,'wood']
   if(!clear(b,fx,fy,edging[1],6,0))continue
   b.items.push({type:edging[0],snow:snowy,owner:b.id,id:b.id+'/f'+b.items.length,x:fx,y:fy,w:edging[1],l:6,h:edging[2],
    g:groundAt(seed,fx,fy),block:true,mat:edging[3],style:k===gate?1:0,
    rise:groundAt(seed,fx,fy+3)-groundAt(seed,fx,fy-3)})
   // A gate is a gate to somewhere. Whoever opens it has a post box out at the road and leaves their
   // bales by it, so the one chunk in seven that has one gets the rest of the smallholding too - and
   // all of it is wood and plastic, which is to say all of it comes apart when you hit it.
   if(k!==gate)continue
   const kit=[['postbox',-7.4,-1.6,.42,.3,1.35,'wood']]
   if(!dry&&!candy&&!mil)kit.push(['bale',2.6,-2.4,1.5,1.5,1.2,'wood'],
    ['bale',3.1,.9,1.5,1.5,1.2,'wood'],['bale',1.1,2.6,1.5,1.5,1.2,'wood'])
   for(const [type,du,dv,w,l,h,mat] of kit){
    const [ix,iy]=[fx+du,fy+dv]
    if(!clear(b,ix,iy,w,l,.4))continue
    b.items.push({type,snow:snowy,owner:b.id,id:b.id+'/g'+b.items.length,x:ix,y:iy,w,l,h,
     g:groundAt(seed,ix,iy),block:true,mat,style:mix(seed^0x8a,b.i,b.j+k)%3})
   }
  }
 }
 // A stop. The country road has poles, fences and a gate to somebody's field, and nothing at all that
 // says people live along it and wait here. One chunk in nine gets a shelter and a flag on a pole, set
 // back on the near verge - and because it is wood and plastic it comes apart like everything else.
 if(!volc&&mix(seed^0x5b0,b.i,b.j)%5===0){
  for(const along of [30,20,40]){
   const [sx,sy]=at(seed,b,EDGE+4.4,along)
   if(!clear(b,sx,sy,1.9,3.4,.6))continue
   b.items.push({type:'busstop',snow:snowy,owner:b.id,id:b.id+'/b'+b.items.length,x:sx,y:sy,w:1.9,l:3.4,h:2.5,
    g:groundAt(seed,sx,sy),block:true,mat:'wood',style:mix(seed^0x1b,b.i,b.j)%3})
   break
  }
 }
 // Marker posts on the far verge, closer together on the bends - they are there to show you the edge.
 for(let k=0;k<5;k++){
  const v=10+k*7
  const [x,y]=at(seed,b,48-u+1.1,v)
  if(!clear(b,x,y,.22,.22,.5))continue
  const pole=SNOWS.includes(b.zone)
  b.items.push({type:pole?'snowpole':'markerpost',snow:snowy,owner:b.id,id:b.id+'/m'+b.items.length,
   x,y,w:.22,l:.22,h:pole?2.35:1.05,
   g:groundAt(seed,x,y),block:false,mat:null,style:k&1})
 }
 return b
}

const SNOWCAP='#eef3f8'
// Drawn in the same model space as everything else: the item's own foot at the origin.
export function vergeModel(m,o){
 if(o.type==='bale'&&o.snow)m.box(0,0,1.34,1.14,1.14,.1,SNOWCAP)
 // A SILO. The tallest thing for a mile and the reason you can see a farm before you reach it - a
 // pale cylinder, which at this scale is a stepped column, with a domed cap and a ladder up one side.
 if(o.type==='silo'){
  const pale=['#d8d2c2','#cdc6b4','#e2ddcd'][o.style||0], cap='#8d8d92', rust='#8a6a52'
  // the stepping is what turns a box into something round at a distance
  for(let k=0;k<5;k++){const w2=o.w*(k===0?1:k===4?.86:.94)
   m.box(0,0,k*(o.h-1.4)/5,w2,w2,(o.h-1.4)/5+.02,pale)}
  m.box(0,0,o.h-1.4,o.w*.92,o.w*.92,.5,cap)
  m.box(0,0,o.h-.9,o.w*.62,o.w*.62,.5,cap)
  m.box(0,0,o.h-.4,o.w*.3,o.w*.3,.4,cap)
  for(let k=0;k<Math.floor(o.h/1.1);k++)m.box(o.w*.52,0,.5+k*1.1,.1,.46,.1,rust)   // the ladder
  m.box(0,-o.w*.5,.4,o.w*.5,.2,1.9,rust)                                           // the chute at the foot
  if(o.snow)m.box(0,0,o.h,o.w*.34,o.w*.34,.12,SNOWCAP)
  return true
 }
 // A WINDPUMP - the skeleton tower and the fan on top, which is the most recognisable thing in open
 // farmland and costs about a dozen boxes.
 if(o.type==='windpump'){
  const steel='#8d8d92', vane='#dfe4e8'
  for(const dx of [-1,1])for(const dy of [-1,1]){
   m.box(dx*o.w*.3,dy*o.w*.3,0,.12,.12,o.h*.78,steel)
   m.box(dx*o.w*.3,0,o.h*.33,.08,o.w*.56,.08,steel)
   m.box(0,dy*o.w*.3,o.h*.58,o.w*.56,.08,.08,steel)
  }
  m.box(0,0,o.h*.78,.5,.5,.44,steel)
  // the fan: six vanes round a hub, flat to the wind
  for(let k=0;k<6;k++){const a2=k/6*Math.PI*2
   m.box(Math.cos(a2)*.72,.12,o.h*.78+.22+Math.sin(a2)*.72,.42,.07,.42,vane)}
  m.box(0,.3,o.h*.78+.22,.26,.5,.26,steel)
  m.box(0,-.9,o.h*.78+.1,.1,1.3,.62,vane)                 // the tail that keeps it facing the wind
  if(o.snow)m.box(0,0,o.h*.78+.44,.48,.48,.1,SNOWCAP)
  return true
 }
 // A BARN. The silhouette is the whole thing at the distance you pass one: a long gabled shed with
 // big doors in the end, standing in its own yard. Red where the farm is tidy, grey where it is not.
 if(o.type==='roadbarn'){
  const red=['#9c4038','#8a3a33','#6e5a4a'][o.style||0], roof='#4a4c52', trim='#e4ddc8'
  m.box(0,0,0,o.w,o.l,4.2,red)
  // The gable. Three steps read as a ziggurat when you stand next to one - looked at it, and the
  // layers were separately visible. Five thinner ones read as a pitch at the distance you pass a
  // barn and still as a roof when you are beside it.
  for(let k=0;k<5;k++)m.box(0,0,4.2+k*.42,o.w*(1-k*.15),o.l+.5,.42,roof)
  m.box(0,o.l*.5,0,o.w*.46,.2,3.2,trim)                    // the big doors in the end
  m.box(0,o.l*.5,0,.14,.24,3.2,red)                        // their centre join
  m.box(0,o.l*.5,3.5,.9,.3,.9,trim)                        // the hay door above them
  for(const d of [-1,1])m.box(d*o.w*.5,0,1.1,.16,o.l*.8,.2,trim)   // a rail down each side
  if(o.snow)for(let k=0;k<5;k++)m.box(0,0,4.62+k*.42,o.w*(1-k*.15)-.1,o.l+.4,.1,SNOWCAP)
  return true
 }
 // A STACK OF LOGS at the roadside, cut and waiting for the lorry. Two courses of trunks end-on,
 // which is how a stack actually looks, with a post at each end holding them in.
 if(o.type==='logstack'){
  const bark='#6b543c', cut='#c8a877'
  for(let row=0;row<3;row++)for(let k=0;k<4-row;k++){
   const z=.3+row*.62, y=(k-(3-row)/2)*.66+.33
   m.box(0,y,z,2.2,.6,.6,bark)
   m.box(1.1,y,z,.04,.56,.56,cut)                          // the sawn end, pale against the bark
  }
  for(const d of [-1,1])m.box(d*1.25,0,0,.16,.16,2.1,bark)  // the uprights
  if(o.snow)m.box(0,.33,2.16,2.1,1.4,.12,SNOWCAP)
  return true
 }
 // A FIRE LOOKOUT on the ridge - four legs, a cabin and a rail. Tall enough to see over the trees,
 // which is the point of it and the reason it reads from a long way off.
 if(o.type==='firetower'){
  const leg='#6b5238', cab='#8a7a5e', roof='#55504a'
  for(const dx of [-1,1])for(const dy of [-1,1]){
   m.box(dx*1.2,dy*1.2,0,.2,.2,7,leg)
   m.box(dx*1.2,0,3.4,.16,2.4,.12,leg)                     // the cross-bracing, which says "tower"
  }
  m.box(0,0,7,3.2,3.2,.16,cab)                             // the deck
  m.box(0,0,7.16,2.4,2.4,1.5,cab)                          // the cabin
  m.box(0,0,8.66,3.4,3.4,.3,roof)
  for(const d of [-1,1]){m.box(d*1.55,0,7.16,.08,3.1,.7,leg);m.box(0,d*1.55,7.16,3.1,.08,.7,leg)}
  if(o.snow)m.box(0,0,8.96,3.3,3.3,.12,SNOWCAP)
  return true
 }
 // A ROADSIDE STALL - a trestle under an awning with the day's produce on it. The awning stripe is
 // what you see; the fruit is what tells you it is a stall and not a bus shelter.
 if(o.type==='farmstall'){
  const stripe=['#c8453c','#2f6f84','#4a7a3c'][o.style||0]
  for(const dx of [-1,1])for(const dy of [-1,1])m.box(dx*1.4,dy*1,0,.1,.1,2.1,'#7a6448')
  m.box(0,0,2.1,3.2,2.3,.12,'#efe6d2')
  for(let k=-2;k<=2;k++)m.box(k*.62,0,2.22,.4,2.4,.08,k%2?stripe:'#efe6d2')
  m.box(0,-.2,.9,2.8,1.1,.12,'#9a7a4c')                    // the trestle
  const fruit=['#d8622c','#c8a82c','#7a9a3c','#b43c4c']
  for(let k=0;k<6;k++)m.box(-1.1+k*.44,-.2,1.02,.3,.5,.26,fruit[k%4])
  m.box(0,.9,0,2.4,.18,1.1,'#8a7458')                      // crates stacked behind
  return true
 }
 // A CAR NOBODY CAME BACK FOR, down in the grass with the roof caved and the wheels gone. Every
 // country road has one, and it is the cheapest story in the game.
 if(o.type==='hedgewreck'){
  const rust=['#7a4a32','#6a5240','#5e4a3e'][o.style||0]
  m.box(0,0,.18,1.9,4.2,.8,rust)
  m.box(0,-.3,.98,1.7,2,.5,rust)                           // the cabin, sitting low
  m.box(0,-.3,1.4,1.5,1.7,.08,'#4a3c34')                   // the roof, caved in
  m.box(0,2.2,.5,1.5,.2,.4,'#3e342e')                      // where the grille was
  for(const d of [-1,1])m.box(d*.95,1.2,.5,.1,.5,.4,'#4a3c34')
  m.box(.7,-1.6,.6,.5,.5,.5,'#3e342e')                     // a wheel arch with nothing in it
  if(o.snow)m.box(0,-.3,1.48,1.44,1.64,.1,SNOWCAP)
  return true
 }
 if(o.type==='busstop'){
  // an open shelter - back wall, roof, a bench in it - and the flag on its pole out at the kerb
  const post='#53606f',panel=['#dfe3e6','#e8dfcc','#d9e6e2'][o.style||0]
  for(const d of [-1,1])m.box(.78,d*1.5,0,.14,.14,2.3,post)
  m.box(.84,0,0,.1,3.2,2.1,panel)
  m.box(.55,0,2.3,1.9,3.5,.14,'#6c7784')
  if(o.snow)m.box(.55,0,2.44,1.86,3.44,.1,SNOWCAP)
  m.box(.62,0,.42,.5,2.7,.12,'#8a6a4e')
  for(const d of [-1,1])m.box(.62,d*1.1,0,.12,.12,.42,'#6b5238')
  m.box(-.95,0,0,.12,.12,2.2,post)
  m.box(-.95,0,1.72,.09,.62,.44,'#2f6f54')
  m.text('STOP',-1.02,0,1.94,.2,'#f4f7fb',.56)
  return true
 }
 if(o.type==='postbox'){
  // a post box on a leaning wooden stake, the flag up or down
  m.box(0,0,0,.13,.13,1.06,'#6b5238')
  m.box(0,0,1.04,.42,.3,.31,o.style===1?'#2f6f54':o.style===2?'#8d3b35':'#49566a')
  m.box(.22,0,1.1,.06,.2,.2,'#d8d2c4')
  if(o.style!==2)m.box(-.2,.1,1.2,.05,.05,.34,'#c8302c')
  return true
 }
 if(o.type==='bale'){
  // a round bale, cubey: a stack of squares turned a little against each other
  const straw=['#d8b865','#cfae5c','#e0c078'][o.style||0]
  for(let k=0;k<4;k++){const w=1.5-Math.abs(k-1.5)*.26
   m.box(0,0,k*.3,w,1.46,.3,k%2?straw:'#c9a654')}
  m.box(0,0,1.2,1.1,1.1,.14,'#bb9a4c')
  return true
 }
 if(o.type==='wirefence'){
  // Chain link on steel posts: the mesh is drawn as the wires you actually see from a car - the line
  // posts, the top and bottom rails and a few strands between - rather than as a solid panel, which at
  // this scale would read as a wall. A cranked arm at the top, leaning out, with two strands on it.
  const post='#8e9298',wire='#a9aeb4',rise=o.rise||0
  const z=t=>rise*(t/6)
  for(const t of [-3,0,3]){
   m.box(0,t,z(t)+.95,.13,.13,1.9,post)
   m.box(.07,t,z(t)+1.96,.18,.1,.34,post)   // the cranked arm, leaning out over the verge
  }
  for(const h of [.14,.94,1.78])m.poly(wire,0,-3,z(-3)+h,0,3,z(3)+h,0,3,z(3)+h+.05,0,-3,z(-3)+h+.05)
  for(let k=-2;k<=2;k++)m.box(0,k*1.2,z(k*1.2)+.96,.04,.04,1.64,wire)
  for(const h of [2.04,2.16])m.poly(wire,.13,-3,z(-3)+h,.13,3,z(3)+h,.13,3,z(3)+h+.04,.13,-3,z(-3)+h+.04)
  if(o.snow){
   m.poly(SNOWCAP,0,-3,z(-3)+1.83,0,3,z(3)+1.83,0,3,z(3)+1.9,0,-3,z(-3)+1.9)
   for(const t of [-3,0,3])m.box(0,t,z(t)+1.91,.17,.17,.06,SNOWCAP)
  }
  return true
 }
 if(o.type==='candyfence'){
  // Barley-sugar posts - white with a red twist - and a liquorice rail between them. The twist is three
  // short bands rather than a spiral, because a spiral on a 15 cm post is invisible from a car and three
  // bands read as one from any distance.
  const white='#f6eee4',red='#d8402f',liq='#3a2b31',rise=o.rise||0
  const z=t=>rise*(t/6)
  for(const t of [-3,0,3]){
   for(let k=0;k<4;k++)m.box(0,t,z(t)+k*.29,.15,.15,.29,k%2?red:white)
   m.box(0,t,z(t)+1.16,.21,.21,.08,red)
  }
  for(const h of [.44,.92])m.poly(liq,0,-3,z(-3)+h,0,3,z(3)+h,0,3,z(3)+h+.1,0,-3,z(-3)+h+.1)
  if(o.snow){
   m.poly(SNOWCAP,0,-3,z(-3)+1.02,0,3,z(3)+1.02,0,3,z(3)+1.09,0,-3,z(-3)+1.09)
   for(const t of [-3,0,3])m.box(0,t,z(t)+1.24,.23,.23,.07,SNOWCAP)
  }
  return true
 }
 if(o.type==='sandfence'){
  // A desert road is edged with a slatted sand fence, not a field boundary: upright slats with daylight
  // between them, which is what lets it slow the wind and drop the sand instead of being buried by it.
  // Pale and sun-bleached, and lower than a fence meant to hold stock in.
  const post='#b49c76',slat='#d9c7a0',rise=o.rise||0
  const z=t=>rise*(t/6)
  for(const t of [-3,0,3])m.box(0,t,z(t),.13,.13,1.04,post)
  for(let v=-2.72;v<=2.72;v+=.44)m.box(0,v,z(v)+.1,.07,.19,.82,slat)
  for(const h of [.34,.9])m.poly(post,0,-3,z(-3)+h,0,3,z(3)+h,0,3,z(3)+h+.08,0,-3,z(-3)+h+.08)
  if(o.snow){
   m.poly(SNOWCAP,0,-3,z(-3)+.98,0,3,z(3)+.98,0,3,z(3)+1.05,0,-3,z(-3)+1.05)
   for(const t of [-3,0,3])m.box(0,t,z(t)+1.04,.17,.17,.07,SNOWCAP)
  }
  return true
 }
 if(o.type==='hazardrail'){
  // A road across a lava field is edged with a low steel guard rail, with a reflector on each post -
  // the one thing that is actually there on a road over cooled lava, and the only warning you get at
  // night. Metal, so it takes more than a fence post to flatten, but it still goes.
  const post='#6b7380',rail='#9fa8b4',rise=o.rise||0
  const z=t=>rise*(t/6)
  for(const t of [-3,0,3]){
   m.box(0,t,z(t),.12,.12,.92,post)
   m.box(0,t,z(t)+.84,.15,.15,.11,'#ff8f3c')
  }
  m.poly(rail,0,-3,z(-3)+.5,0,3,z(3)+.5,0,3,z(3)+.78,0,-3,z(-3)+.78)
  if(o.snow){
   m.poly(SNOWCAP,0,-3,z(-3)+.78,0,3,z(3)+.78,0,3,z(3)+.85,0,-3,z(-3)+.85)
   for(const t of [-3,0,3])m.box(0,t,z(t)+.95,.16,.16,.07,SNOWCAP)
  }
  return true
 }
 if(o.type==='drystone'){
  // One six-metre run of dry wall, laid as fourteen stones of three heights in two courses, each one a
  // little proud or shy of the line and shaded from one of three greys - which is the whole trick, since
  // a wall built of one box at one colour reads as a kerb. Follows the fall of the ground like the fence.
  const rise=o.rise||0,z=t=>rise*(t/6)
  const GREY=['#b4ae9d','#a9a392','#bdb7a6']
  for(let k=0;k<14;k++){
   const t=-3+k*(6/14)+.21,n=(k*7)%3,hi=.44+((k*5)%3)*.11
   m.box(((k%2)?.055:-.055),t,z(t),.52,6/14*.94,hi,GREY[n])
  }
  for(let k=0;k<9;k++){
   const t=-3+k*(6/9)+.33,n=(k*4)%3
   m.box(((k%2)?-.05:.05),t,z(t)+.52,.46,6/9*.9,.3,GREY[n])
  }
  // The capstones a dry wall is finished with, set on edge across the top.
  for(let k=0;k<7;k++){const t=-3+k*(6/7)+.43
   m.box(0,t,z(t)+.82,.56,6/7*.8,.12,(k%2)?'#c3bcab':'#b8b1a0')}
  if(o.snow)for(let k=0;k<7;k++){const t=-3+k*(6/7)+.43
   m.box(0,t,z(t)+.94,.6,6/7*.82,.07,SNOWCAP)}
  return true
 }
 if(o.type==='willowrow'){
  // Two pollarded willows in a six-metre run: a short fat trunk, the knuckle where it has been cut back
  // to the same place for fifty years, and a crown of thin shoots out of the knuckle. Pollarding is why
  // they look like that, and why two of them beside a road is unmistakably the Low Countries.
  const rise=o.rise||0,z=t=>rise*(t/6)
  const BARK='#6f6350',KNUCK='#5e5342',SHOOT='#8fa84e'
  for(const t of [-1.5,1.5]){
   const b0=z(t)
   m.box(0,t,b0,.44,.44,1.26,BARK)
   m.box(0,t,b0+1.26,.62,.62,.34,KNUCK)
   // the shoots, fanned out of the knuckle - thin, so the crown reads as twigs and not as a hedge
   for(let k=0;k<7;k++){
    const a=k*.9,dx=Math.cos(a)*.22,dy=Math.sin(a)*.22
    m.box(dx,t+dy,b0+1.6,.1,.1,.62+((k*3)%3)*.14,SHOOT)
   }
   m.box(0,t,b0+2.18,.78,.78,.24,SHOOT)
  }
  if(o.snow)for(const t of [-1.5,1.5])m.box(0,t,z(t)+1.6,.66,.66,.07,SNOWCAP)
  return true
 }
 if(o.type==='fieldfence'){
  // one six-metre section: posts at each end and the middle, two rails, following the fall of the
  // ground across it. The gate section gets taller posts and a third bar.
  const wood='#7d6248',rail='#8f7357',rise=o.rise||0,gate=o.style===1
  const z=t=>rise*(t/6)
  for(const t of [-3,0,3]){
   if(gate&&!t)continue
   m.box(0,t,z(t),gate&&Math.abs(t)===3?.26:.15,gate&&Math.abs(t)===3?.26:.15,gate?1.52:1.26,gate&&Math.abs(t)===3?'#6b5238':wood)
  }
  for(const h of gate?[.42,.88,1.34]:[.55,1.06])
   m.poly(gate?'#a8906e':rail,0,-3,z(-3)+h,0,3,z(3)+h,0,3,z(3)+h+(gate?.09:.11),0,-3,z(-3)+h+(gate?.09:.11))
  // a line of snow along the top rail, and a cap on each post
  if(o.snow){
   const top=gate?1.43:1.17
   m.poly(SNOWCAP,0,-3,z(-3)+top,0,3,z(3)+top,0,3,z(3)+top+.07,0,-3,z(-3)+top+.07)
   for(const t of [-3,0,3]){if(gate&&!t)continue;m.box(0,t,z(t)+(gate?1.52:1.26),.19,.19,.07,SNOWCAP)}
  }
  return true
 }
 if(o.type==='vista'){
  // a low drystone wall along the lip, and a bench set back from it facing out
  for(let k=0;k<7;k++){const t=-4.2+k*1.4
   m.box(.7,t,0,1.1,1.36,.78+(k%3)*.09,k%2?'#8d8779':'#9b9487')}
  m.box(.7,0,.87,1.24,9.3,.16,'#a9a295')
  for(const d of [-1,1]){m.box(.7,d*4.7,0,1.2,1.2,1.15,'#948d80');m.box(.7,d*4.7,1.15,1.3,1.3,.18,'#b3ab9d')}
  for(const d of [-1,1])m.box(-1.1,d*1.05,0,.16,.16,.45,'#6d5340')
  m.box(-1.1,0,.45,1.26,2.5,.13,'#8a6a4e')
  m.box(-1.55,0,.58,.16,2.5,.46,'#8a6a4e')
  return true
 }
 if(o.type==='zonesign'){
  // The board faces the driver, so it is wide across x and thin along y - the way city/models.js draws
  // a street sign's blade. Built the other way round first, which left the lettering on a 30 cm edge
  // nobody can see: a sign the width of the road with nothing on it.
  const white='#f4f7fb'
  for(const d of [-1,1])m.box(d*2.3,0,0,.2,.2,2.7,'#4b5361')
  if(o.snow)m.box(0,0,4.05,5.3,.3,.08,SNOWCAP)
  m.box(0,0,2.55,5.4,.26,1.5,'#1b6b53')
  m.box(0,0,2.63,5.08,.32,1.3,'#2a8566')
  m.text(o.txt[0],0,-.19,3.3,.6,white,4.7)
  m.pose(Math.PI);m.text(o.txt[1],0,-.19,3.3,.6,white,4.7);m.pose(0)
  return true
 }
 if(o.type!=='linepole'&&o.type!=='markerpost')return false
 const B=m.box.bind(m),pole='#6b4a32',dark='#4e3523',steel='#9aa3ae'
 if(o.snow&&o.type==='linepole')B(0,0,7.24,.16,2.6,.09,SNOWCAP)
 if(o.type==='snowpole'){
  // Tall enough to stand clear of a ploughed bank, banded so it reads against white rather than
  // disappearing into it, with an orange reflector near the top. Eight bands rather than a stripe
  // because a stripe on a 14 cm pole is a smudge at any distance you would actually see it from.
  for(let k=0;k<8;k++)B(0,0,k*.28,.14,.14,.28,k%2?'#d94f3a':'#f3f1ea')
  B(0,0,2.1,.18,.18,.16,'#ff8a3c')
  if(o.snow)B(0,0,2.28,.2,.2,.07,SNOWCAP)
  return true
 }
 if(o.type==='markerpost'){
  B(0,0,0,.14,.14,1.05,'#eceadf')
  B(0,0,.78,.17,.17,.2,o.style?'#d94f3a':'#f2f2ef')
  return true
 }
 // a wooden pole, its crossarm turned across the road, and the wire sagging away to the next one
 B(0,0,0,.26,.26,8.4,pole)
 B(0,0,7.1,.1,2.5,.14,dark)
 for(const d of [-1,1]){
  B(0,d*.92,7.3,.13,.13,.3,steel)
  if(o.style)B(0,d*.42,6.2,.5,.12,.5,'#3d4654')
 }
 // Half a span each way. Sag is a fraction of the span, so the wire hangs the same whatever the poles
 // are standing on, and the half stops at the midpoint with the dip a full span would have there.
 const half=(dx,dy,dz)=>{
  if(!dx&&!dy)return
  const span=Math.hypot(dx,dy),sag=span*.055
  for(const d of [-1,1]){
   const ox=-dy/span*d*.92,oy=dx/span*d*.92
   let ax=ox,ay=oy,az=7.3
   for(let k=1;k<=4;k++){
    const t=k/8                      // only as far as the midpoint
    const qx=ox+dx*t,qy=oy+dy*t,qz=7.3+dz*t-sag*4*t*(1-t)
    m.poly('#2b2f38',ax,ay,az,qx,qy,qz,qx,qy,qz-.09,ax,ay,az-.09)
    ax=qx;ay=qy;az=qz
   }
  }
 }
 half(o.nx||0,o.ny||0,o.nz||0)
 half(o.px||0,o.py||0,o.pz||0)
 return true
}
