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
export function cargoModel(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m)

 if(t==='barrel'){
  const paint=['#4a7a52','#9c5a3c','#3f6fb0','#c9a24a'][s%4]
  B(0,0,0,w*.92,l*.92,.08,'#5a544f')
  B(0,0,.08,w,l,h-.16,paint)
  B(0,0,h*.34,w*1.05,l*1.05,.09,'#d8d2c4');B(0,0,h*.64,w*1.05,l*1.05,.09,'#b3aa9a')
  B(0,0,h-.08,w*.92,l*.92,.08,'#6b6461')
  B(0,0,h-.02,w*.4,l*.4,.04,'#e0a020')                        // the bung
  B(w*.3,0,h*.48,.18,.02,.2,'#2a2530')                        // a stencil mark on the side
  return true
 }
 return false
}
