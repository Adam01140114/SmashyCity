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
 const deck=(x0,x1,y0,y1,a0,a1=a0)=>put({type:'span',x:cx+(x0+x1)/2,y:cy+(y0+y1)/2,w:x1-x0,l:y1-y0,ax:'y',a0,a1,floor:'#a9a59c',block:false})
 // a wall a metre high standing on a floor at height `at` (absolute): only things at that height meet it
 const wall=(x0,x1,y0,y1,at)=>{const o=put({type:'guard',x:cx+(x0+x1)/2,y:cy+(y0+y1)/2,w:Math.abs(x1-x0),l:Math.abs(y1-y0),block:true,mat:'stone'});const rel=at-o.g;o.z0=Math.max(0,rel-.4);o.h=rel+1.05;o.top=rel;return o}
 // ... and one along a ramp, in 4 m pieces following its slope
 const side=(x,y0,y1,a0,a1)=>{for(let y=y0;y<y1-.01;y+=4){const e=Math.min(y1,y+4),m=(y+e)/2;wall(x-.2,x+.2,y,e,a0+(a1-a0)*(m-y0)/(y1-y0))}}
 // the floors
 for(const lv of [1,2,3])deck(-9,9,-15,15,A(lv))
 deck(9,15,13,15,A(1));deck(-15,-9,11,15,A(1))           // level 1: where the first ramp arrives, where the second leaves
 deck(-15,-9,-15,-13,A(2));deck(9,15,-15,-11,A(2))        // level 2: where the second arrives, where the third leaves
 deck(-15,-9,-15,15,A(3));deck(9,15,13,15,A(3))           // the roof: all but over the third ramp
 // the ramps
 deck(9,15,-13,13,A(0)+.04,A(1))                          // ground -> 1, east, north
 deck(-15,-9,-13,11,A(2),A(1))                            // 1 -> 2, west, south (low end at the north)
 deck(9,15,-11,13,A(2),A(3))                              // 2 -> roof, east, north
 // walls along the ramps (between them and the middle), open where they meet a floor
 side(9,-13,11,A(0),A(1)*.92+A(0)*.08);side(-9,-11,11,A(2),A(1));side(9,-11,11,A(2),A(3)*.9+A(2)*.1)
 // round the outside, on every level above the ground (the ramps' outer sides too)
 for(const lv of [1,2,3]){wall(-15,15,14.8,15.2,A(lv));wall(-15,15,-15.2,-14.8,A(lv));wall(-15.2,-14.8,-15,15,A(lv));wall(14.8,15.2,-15,15,A(lv))}
 side(15,-13,13,A(0),A(1));side(-15,-13,11,A(2),A(1));side(15,-11,13,A(2),A(3))
 // columns, ground to roof (corners, the middle of the north and west sides)
 for(const [x,y] of [[-15,-15],[-15,15],[15,15],[15,-15],[-15,0],[0,15]])put({type:'guard',x:cx+x,y:cy+y,w:.8,l:.8,z0:0,h:LV[3]+.25,block:true,mat:'stone',top:LV[3]})
 // cars parked about (and on the roof)
 for(const [x,y,lv] of [[-6,-8,0],[-2,9,0],[-6,-8,1],[-2,-8,1],[2,8,1],[6,8,2],[-6,8,2],[2,-8,2],[-4,8,3],[5,-8,3]])
  put({type:'vehicle',model:['sedan','mini','pickup','van','sport'][(x+y+lv*3+40)%5],x:cx+x,y:cy+y,z:LV[lv]+.04,dir:y>0?Math.PI:0,w:2,l:4.4,h:1.5,block:false})
}
