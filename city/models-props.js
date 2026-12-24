// EVERYTHING ELSE - rank 7, the catch-all, in the renovation order (city/catalogue.js).
//
// Pick-ups, camp gear, set dressing and the sweet-shop zones. Small, numerous and usually underfoot -
// which means box count matters here more than anywhere: some of these appear over a thousand times.
//
// WHY THIS FILE EXISTS, and how to move a model into it: see the note at the top of
// city/models-nature.js. CUT the branch out of models.js, never copy it - tools/modelsplit.mjs is
// what catches a copy, because a copied branch throws nothing and simply never draws again.
//
// Read RENOVATION.md before you change a model's shape: "more cubey" means MORE BOXES, each one a
// part you can name, never a smoother curve.
export function propModel(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m)
 if(t==='barrel'){
  const paint=['#4a7a52','#9c5a3c','#3f6fb0','#c9a24a'][s%4]
  B(0,0,0,w*.92,l*.92,.08,'#5a544f')
  B(0,0,.08,w,l,h-.16,paint)
  B(0,0,h*.34,w*1.05,l*1.05,.09,'#d8d2c4');B(0,0,h*.64,w*1.05,l*1.05,.09,'#d8d2c4')
  B(0,0,h-.08,w*.92,l*.92,.08,'#5a544f')
  return true
 }
 return false
}
