// WHAT A DESTROYED VEHICLE LOOKS LIKE. One transformation, applied to whatever a model draws.
//
// THE FAULT THIS FIXES. Robert: "there is a glitch where when a plane crashes and explodes, the plane
// model still stays there instead of becoming like a broken ash exploded version or something."
// He was right about the plane and the audit said it was every vehicle in the game. All five vehicle
// category files did exactly one thing at zero health - swapped the paint for a burnt grey - and not
// one of them changed shape:
//
//   city/models-v-aircraft.js  2 x  hp<=0 ? '#514854'   colour only
//   city/models-v-bikes.js     1 x                      colour only
//   city/models-v-boats.js     2 x                      colour only
//   city/models-v-cars.js      1 x  (WRECK)             colour only
//   city/models-v-exotic.js    3 x                      colour only (hull and turret)
//
// So a burnt-out saloon was a showroom saloon painted grey. In the 3D view - which is the view the
// game ships in - it was not even grey: city/third.js carMesh() built every body with `hp:100`
// forced into the object it passed the model, and hp was in neither of its cache keys, so a vehicle
// that died kept the mesh it was born with, paint and all, for ever.
//
// WHY IT IS A TRANSFORMATION AND NOT FIFTY-ONE NEW SHAPES. Every vehicle in the game is drawn
// through one door - Model.auto() in city/models.js, plus the heli() and plane() delegations beside
// it - and every model file draws through `m.box`. So a wreck can be something done TO whatever a
// model draws: fold the height, slump it to one side, spring the panels out of line, char the paint
// and knock the trim off. The same code wrecks all 51 cars, both aircraft, the boats, the bikes, the
// tank and the UFO, and it will wreck whatever anybody adds next. (rule: never write a rule for one
// thing.)
//
// THE FOUR THINGS THAT GOVERN IT:
//
// 1. NO Math.random(). A vehicle mesh is rebuilt every frame in the 2D view, so a wreck that rolled
//    dice would shimmer. Every number below comes out of mix() - the repo's hash - keyed on the
//    box's own position and size, so the same box is bent the same way for ever.
//
// 2. IT IS CACHED PER VARIANT, NOT PER VEHICLE. city/third.js caches a body's geometry by look
//    (`model|paint|who|cop`), one copy shared by every vehicle that looks like that. A wreck keyed
//    on the vehicle's id would need its own geometry per wreck; a wreck with no key at all would be
//    served the intact car's entry, or the intact car would be served the wreck's. So a vehicle
//    picks one of VARIANTS wreck variants out of its id, and the variant - not the id - is both the
//    seed for everything here and the tag that goes in the cache key. Eight ways to be a wreck,
//    shared the way the paint is.
//
// 3. THE SAME MODEL CODE DRAWS THE GARAGE. city/collection.js, city/workshop.js and the car shop in
//    city/main.js paint their previews with the same auto(), so wreckOf() has to say no to anything
//    that is not actually a wreck - which it does by the only honest test there is, `hp<=0`.
//
// 4. IT MUST NOT COST BOXES. Folding and recolouring what is already drawn is free. The only thing
//    here that moves a box somewhere new is the debris, and that is made out of trim that has been
//    knocked off - so the box count goes DOWN, never up.
import {mix} from './region.js'

// How many ways there are to be a wreck. Eight: enough that a row of burnt-out cars is not a row of
// identical burnt-out cars, few enough that the geometry cache still holds them all.
export const VARIANTS=8
// Below the sills a wreck barely settles - that is chassis, wheels, skids, a keel - and above them it
// caves in. One number, in metres, because every vehicle in this game is built from its own floor up.
const SILL=.52
// WHAT A FIRE LEAVES. Six greys and a rust, and the reason there are six rather than one is the same
// one the explosion's smoke learned the hard way (city/air.js boom): overlapping boxes of a single
// value do not read as a burnt-out hulk, they merge into a dark slab with no edges anywhere inside
// it. A wreck needs an inside.
const CHAR=['#241f26','#332d35','#413a42','#4c4249','#574f58','#6a6069']
const RUST='#6b4631'

// IS THIS A WRECK, and if so which one? null for anything with health left, and null for an aircraft
// that has been shot down but has not hit anything yet: that one is still an aircraft. city/air.js
// fall() smokes it and spins it down with its shape, and it becomes a hulk where it lands - which is
// both what Robert described and the only way the fall reads as a fall.
export function wreckOf(a){
 if(!a||!a.p||!(a.hp<=0))return null
 const cls=a.p.cls
 if((cls==='plane'||cls==='heli')&&!a.boomed&&(a.z||0)>.6)return null
 const v=mix(0x7c3b,(a.id|0)*13+5,(a.id|0)*7+29)%VARIANTS
 return variant(v,a.p.armor)
}
// A VARIANT ON ITS OWN, so the checks and the catalogue can ask for one without inventing a vehicle.
// Everything about a wreck comes out of `v` and the armour, and nothing out of the vehicle's id -
// see note 2 at the top of the file.
export function variant(v,armor=1){
 const n=mix(0x51d7,v*977+1,v*31+5)
 // ARMOUR DECIDES HOW FAR IT GOES IN, and in this direction: a tank is six tonnes of plate and
 // keeps most of its shape, a jet ski is a moulded shell and folds flat. `armor` is the number
 // city/game.js damage() already divides a hit by, so this is the same scale and not a new one - it
 // runs .6 (a jet ski) through 1 (a saloon, and the plane) to 4.5 (the tank). The clamp is what
 // stops the two ends being silly: nothing collapses past a quarter of its height, and nothing
 // keeps more than four fifths.
 const hard=Math.max(.5,Math.min(3,armor||1))
 return {
  v,n,
  fold:Math.max(.25,Math.min(.8,.46*hard)),   // what is left of the height above the sills
  lean:((n>>>3&15)/15-.5)*.3,                 // which way the hull slumps, and how far
  sink:.08+((n>>>9&7)/7)*.1                   // down on its rims, and a little into the road
 }
}
// The tag that goes in city/third.js's geometry and mesh cache keys. Empty for anything intact, so an
// intact vehicle's key is the key it always was and nothing in the cache moves.
export const wreckTag=W=>W?'w'+W.v:''

// ---------------------------------------------------------------- the transformation itself
// A box, as the model asked for it, and the same box after the crash and the fire. Returns null when
// the part is gone.
//
// Local axes, the ones every model file in this repo draws in: x across, y forward, z up from the
// vehicle's own floor.
export function wreckBox(W,x,y,z,w,l,h,col){
 if(!col||w<=0||l<=0)return null
 // the box's OWN hash: same box, same damage, every frame, for ever (note 1)
 const n=mix(W.n,Math.round(x*97)+Math.round(z*311),Math.round(y*89)+Math.round(w*53)+Math.round(l*41))
 // THE TRIM GOES FIRST, and it is the cheapest thing here. A light, a handle, a hubcap, an aerial, a
 // rib under a wing, a wing mirror - the small named parts that RENOVATION.md asks every model to
 // have - are exactly what an impact and a fire take off. Three in eight of them are gone, which
 // costs the game boxes rather than spending them.
 if(Math.max(w,l,h)<.34&&(n&7)<3){
  // and one dropped part in eight is not deleted but thrown down beside the hull, flat, charred and
  // clear of the body: debris, at no cost in boxes at all (note 4)
  if((n>>>3&7))return null
  const ang=(n>>>6&63)/64*6.2832, out=1.2+((n>>>12&7)/7)*1.5
  return [(x<0?-1:1)*(Math.abs(x)+out*Math.abs(Math.sin(ang))), y+out*Math.cos(ang)*1.3,
   -.02, Math.max(w,.22), Math.max(l,.22), Math.min(h,.08), char(col,n>>>15)]
  }
 // THE FOLD. Both the bottom and the top of the box go through the same curve, so panels that met
 // before still meet - a wreck with gaps in it reads as a model that has fallen apart in memory,
 // not as one that has been crushed. Below the sills almost nothing moves; above them what is left
 // is W.fold of the height it had, so a roof caves in while the chassis it sits on does not.
 const fold=t=>t<=SILL?t*.95:SILL*.95+(t-SILL)*W.fold
 const z0=fold(z),z1=fold(z+Math.max(h,0)),mid=(z0+z1)*.5
 // THE PANELS SPRING. Every box moves a few centimetres of its own and changes size a little, so no
 // two edges line up any more: door shuts stand open, the roof skin is proud of its pillars, a wing
 // panel is out of true with the one beside it. This is what stops the fold reading as a squashed
 // toy - a toy is smooth and a wreck is not.
 const j=(s,k)=>((n>>>s&31)/31-.5)*k
 return [
  x+j(3,.19)+mid*W.lean,                 // ...and the whole hull slumps to one side as it goes up
  y+j(8,.19),
  Math.max(-.22,z0+j(13,.07)-W.sink),
  w*(1+j(18,.16)),
  l*(1+j(22,.16)),
  Math.max(.02,z1-z0),
  char(col,n>>>26)
 ]
}

// WHAT THE FIRE DOES TO THE PAINT, and the thing it must not do is flatten the model. A hulk painted
// one grey is the fault this file exists to fix wearing a different hat: you cannot see a shape with
// no values in it. So the hue goes - soot has none - the value is pulled most of the way to one of
// the six burnt greys above, and a quarter of what the panel was worth is kept. A cream roof comes
// out pale ash, a tyre stays black, blue glass comes out a dark hole, and one box in sixteen is
// rust, which is the only colour left anywhere on it.
const charred=new Map()
function char(col,n){
 if(typeof col!=='string'||col[0]!=='#')return col
 const key=col+(n&15)
 let out=charred.get(key)
 if(out)return out
 const v=parseInt(col.slice(1,7),16)
 if(!isFinite(v))return col
 const lum=((v>>16&255)*.3+(v>>8&255)*.59+(v&255)*.11)/255
 const base=parseInt(((n&15)===0?RUST:CHAR[n%CHAR.length]).slice(1),16)
 const k=.72+lum*.56
 const px=c=>Math.max(0,Math.min(255,Math.round(c*k))).toString(16).padStart(2,'0')
 out='#'+px(base>>16&255)+px(base>>8&255)+px(base&255)
 if(charred.size>4096)charred.clear()
 charred.set(key,out)
 return out
}
