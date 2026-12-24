// Industrial and farm buildings - rank 5 in the renovation order (city/catalogue.js, category "buildings").
//
// The models this file is responsible for:
// depot barracks hangar terminal barn roadbarn silo windmill well crane scaffold girders gantry skilift tportal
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
export function industrialModel(m,o){
 const {type:t,w,l,h,style:s}=o,B=m.box.bind(m)

 if(t==='well'){
  // the first worked example of what these files are for. It had six boxes: a drum, the water, two
  // posts, a beam and a ridge. It has stone courses you can count, a timbered roof with eaves, a
  // cranked handle and a bucket on the rope - parts you can NAME, which is the test in RENOVATION.md.
  const stone='#b9a58a',dark='#9c8a72',wood='#7a5232',beam='#8b5a36',iron='#5d4030'
  for(let k=0;k<3;k++)B(0,0,k*.3,w-k*.06,l-k*.06,.3,k%2?dark:stone)
  B(0,0,.9,w*.78,l*.78,.05,'#2e5a70')
  B(0,0,.86,w*.9,l*.9,.06,'#6f8a74')                          // the mossy lip above the water
  for(const x of [-1,1])B(x*1.05,0,.9,.2,.2,1.55,wood)
  B(0,0,2.45,w*1.02,.7,.14,beam)
  for(const k of [-1,1])B(k*.42,0,2.3,w*.56,.62,.16,'#a06a40')  // the eaves, stepping out under the ridge
  B(0,0,1.9,1.9,.1,.1,iron)                                     // the winding bar
  B(1.12,0,1.62,.34,.1,.1,iron);B(1.3,0,1.5,.1,.1,.34,iron)     // the handle, cranked
  B(0,0,1.42,.42,.42,.34,wood);B(0,0,1.76,.46,.46,.06,'#d8d2c4')// the bucket, with a bright rim
  return true
 }
 return false
}
