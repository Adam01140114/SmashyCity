// Parking garages you can drive (PLAN-ROADS.md: parking structures): the garage on a parkade block is real now -
// two decks and a roof (decks: roads.js spans with a concrete floor) over the ground floor, ramps between them on
// alternate sides - ground to 1 up the east side going north, 1 to 2 up the west side going south, 2 to the roof up
// the east side going north (over the first, a whole storey above it) - walls along the ramps and round the edges,
// columns, cars parked on every level. Drive in at the south side, wind up to the roof - and off it, if you like.
//
// The 30 x 30 m footprint in three strips: west (x -15..-9), the middle (-9..9), east (9..15).
const LV=[0,3.4,6.8,10.2]
export function garageIn(seed,i,j,b,ground){
 const k=b.items.findIndex(o=>o.type==='parkade');if(k<0)return
 const P=b.items[k],cx=P.x,cy=P.y,g0=ground(seed,cx,cy),id=b.id;let n=0
 // (the old solid block goes; the big P sign stays as a picture: models.js 'garage')
 b.items.splice(k,1,{...P,type:'garage',block:false,mat:undefined,h:LV[3]+1.2,g:g0})
 const put=o=>{o.id=id+'/gr'+(n++);o.owner=id;o.g??=ground(seed,o.x,o.y);b.items.push(o);return o}
 const A=lv=>g0+LV[lv]
 const deck=(x0,x1,y0,y1,a0,a1=a0)=>put({type:'span',x:cx+(x0+x1)/2,y:cy+(y0+y1)/2,w:x1-x0,l:y1-y0,ax:'y',a0,a1,garage:true,floor:'#a9a59c',block:false})
 // a wall a metre high standing on a floor at height `at` (absolute): only things at that height meet it
 const wall=(x0,x1,y0,y1,at)=>{const o=put({type:'guard',x:cx+(x0+x1)/2,y:cy+(y0+y1)/2,w:Math.abs(x1-x0),l:Math.abs(y1-y0),block:true,mat:'stone'});const rel=at-o.g;o.z0=Math.max(0,rel-.4);o.h=rel+1.05;o.top=rel;return o}
 // ... and one along a ramp, in 4 m pieces following its slope
 const side=(x,y0,y1,a0,a1)=>{for(let y=y0;y<y1-.01;y+=4){const e=Math.min(y1,y+4),m=(y+e)/2;wall(x-.2,x+.2,y,e,a0+(a1-a0)*(m-y0)/(y1-y0))}}
 // the floors
 for(const lv of [1,2,3])deck(-9,9,-15,15,A(lv))
 deck(9,15,8,15,A(1));deck(-15,-9,8,15,A(1))           // level 1: where the first ramp arrives, where the second leaves
 deck(-15,-9,-15,-8,A(2));deck(9,15,-15,-8,A(2))        // level 2: where the second arrives, where the third leaves
 deck(-15,-9,-15,15,A(3));deck(9,15,8,15,A(3))           // the roof: all but over the third ramp
 // the ramps
 const entry=ground(seed,cx+12,cy-13)+.04
 deck(9,15,-13,8,entry,A(1))                          // ground -> 1, east, north
 deck(-15,-9,-8,8,A(2),A(1))                            // 1 -> 2, west, south (low end at the north)
 deck(9,15,-8,8,A(2),A(3))                              // 2 -> roof, east, north
 // walls along the ramps (between them and the middle), open where they meet a floor
 side(9,-13,7,entry,A(1));side(-9,-7,7,A(2),A(1));side(9,-7,7,A(2),A(3))
 // round the outside, on every level above the ground (the ramps' outer sides too)
 for(const lv of [1,2,3]){wall(-15,15,14.8,15.2,A(lv));wall(-15,15,-15.2,-14.8,A(lv));wall(-15.2,-14.8,-15,15,A(lv));wall(14.8,15.2,-15,15,A(lv))}
 side(15,-13,8,entry,A(1));side(-15,-8,8,A(2),A(1));side(15,-8,8,A(2),A(3))
 // COLUMNS, GROUND TO ROOF - and the roof is not where the column thought it was. Every other part of
 // this structure is placed at an ABSOLUTE height off g0, the ground at the garage's middle, because a
 // deck is a slab and a slab is level. The columns were the exception: `h:LV[3]+.25` is measured from
 // whatever the terrain does under that particular column, and city/third.js draws and collides a
 // guard from the ground under it (`gnd(o.x,o.y)+(o.z||0)`), not from o.g. So on a flat site they met
 // the roof and on a sloping one they did not - measured over the 30 x 30 m footprint of nine garages
 // on seeds 413 and 4242, the terrain now wanders 1.65 to 6.04 m, which stands a corner column up to
 // 3 m short of the roof it is holding up, or 3 m through it.
 //
 // Flat is a decision here and the decision is right: a parking deck IS level, all four of them, and
 // they stay level. What has to move is the thing that reaches the ground - so the column is hung from
 // the roof and run down to its own footing instead.
 for(const [x,y] of [[-15,-15],[-15,15],[15,15],[15,-15],[-15,0],[0,15]]){
  const foot=ground(seed,cx+x,cy+y)
  put({type:'guard',x:cx+x,y:cy+y,w:.8,l:.8,z0:0,h:A(3)+.25-foot,block:true,mat:'stone',top:A(3)-foot,column:true})
 }
 // Cars parked about (and on the roof). A 'vehicle' item is a spot, not a car: game.js parkTick() stands a
 // real car on it at `o.z` above THE TERRAIN UNDER ITS OWN WHEELS. The storeys above are measured from the
 // ground at the garage's middle, so on a slope the two disagree - the ground floor is terrain while the
 // first floor is a slab 3.4 m over the middle of it, and where the land rises 2 m across the footprint a
 // car parked on the ground has a ceiling 1.4 m over it and stands through its own first floor (three of
 // them on seed 413). A slab in the terrain is terrain.js's to give; until it does, nothing parks where the
 // floor above would not clear it.
 const headroom=(x,y)=>A(1)-ground(seed,cx+x,cy+y)
 for(const [x,y,lv] of [[-6,-8,0],[-2,9,0],[-6,-4,1],[-2,-4,1],[2,4,1],[6,4,2],[-6,4,2],[2,-4,2],[-4,5,3],[5,-6,3]])
  if(lv||headroom(x,y)>2.1)
   put({type:'vehicle',model:['sedan','mini','pickup','van','sport'][(x+y+lv*3+40)%5],x:cx+x,y:cy+y,z:lv?A(lv)-ground(seed,cx+x,cy+y)+.04:0,dir:y>0?Math.PI:0,w:2,l:4.4,h:1.5,block:false})
}
