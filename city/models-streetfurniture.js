// Street furniture - rank 4 in the renovation order (city/catalogue.js, category "street").
//
// The models this file is responsible for:
// bin dumpster cone hydrant busstop postbox post vent scraps grave pump premiumPump helipad target mooring deck ramp solar glass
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
export function streetfurnitureModel(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m)

 if(t==='hydrant'){
  B(0,0,0,.52,.52,.08,'#6b6461')                              // the flange it is bolted to
  B(0,0,.08,.34,.34,.62,'#c2362c')
  B(0,0,.7,.46,.46,.1,'#9c2f28');B(0,0,.8,.24,.24,.14,'#c2362c');B(0,0,.94,.3,.3,.06,'#e0a020')
  for(const side of [-1,1]){B(side*.25,0,.34,.14,.2,.2,'#9c2f28');B(side*.33,0,.34,.06,.14,.14,'#d8d2c4')}
  B(0,0,.3,.38,.38,.04,'#e0a020')                             // the painted band
  B(.2,.2,.14,.1,.1,.26,'#5a544f')                            // the chain pin
  return true
 }
 return false
}
