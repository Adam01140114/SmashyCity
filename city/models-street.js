// CITY STREET MODELS - rank 4 in the renovation order (city/catalogue.js).
//
// The furniture of every road you drive down, at bonnet height and a metre away: lamps, signs, bins,
// railings, hydrants, signals. (The ones already in city/curb.js streetProp stay there - this file is
// for the street furniture that was in models.js's own tail.)
//
// WHY THIS FILE EXISTS, and how to move a model into it: see the note at the top of
// city/models-nature.js. CUT the branch out of models.js, never copy it - tools/modelsplit.mjs is
// what catches a copy, because a copied branch throws nothing and simply never draws again.
//
// Read RENOVATION.md before you change a model's shape: "more cubey" means MORE BOXES, each one a
// part you can name, never a smoother curve.
export function streetModel(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m)
 if(t==='hydrant'){
  B(0,0,0,.52,.52,.1,'#9c2f28');B(0,0,.1,.34,.34,.62,'#c2362c')
  B(0,0,.72,.46,.46,.12,'#9c2f28');B(0,0,.84,.22,.22,.16,'#c2362c')
  for(const side of [-1,1])B(side*.26,0,.34,.14,.2,.2,'#9c2f28')
  return true
 }
 return false
}
