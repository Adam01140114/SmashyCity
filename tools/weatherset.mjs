// WHAT THE WEATHER SETTING IS FOR, AND WHAT THE CORNER OF THE PAUSE PANEL DOES.
//
// Robert: "i set weather to always clear and yet it still shows its snowing." He was in Snow village
// with Weather on Always clear, and it was snowing on him. The reason is worth keeping: the falling
// snow asked the CHUNK whether it was a snow chunk and never asked the setting at all, so a setting
// in the menu did nothing in half the world. The snow ON THE GROUND is the landscape and stays under
// Always clear; what stops is the stuff coming out of the sky, which is the only thing the word
// weather can mean.
//
// And: "turn this fullscreen icon into an X icon to close out of the menu."
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8')
const scene=read('city/scene.js'),main=read('city/main.js'),page=read('index.html')
const flat=s=>s.replace(/\s+/g,'')

// 1. THE GATE EXISTS, and the snow asks it.
assert(/constfalling=g=>/.test(flat(scene)),'city/scene.js no longer has one place that decides '
 +'whether anything is coming out of the sky')
assert(/\?\.snow&&!prefs\.reduce&&falling\(g\)/.test(flat(scene)),
 'the falling snow is drawn without asking the weather setting again - which is exactly the bug: a '
 +'snow region snowed on you however the menu was set')

// 2. AND IT SAYS WHAT IT SHOULD SAY. Run the real expression rather than trust the text of it.
{
 const src=/const falling=(g=>[^\n]+)/.exec(scene)
 assert(src,'cannot find the gate to test it')
 const falling=eval('('+src[1]+')')
 assert.equal(falling({weather:'clear'}),false,'"Always clear" still lets snow fall')
 for(const w of ['changing','rain','storm','fog'])
  assert.equal(falling({weather:w}),true,'"'+w+'" stops the snow, and it should not')
 // a scripted event carries its own weather and that wins, exactly as it does for the sky itself
 assert.equal(falling({weather:'clear',tour:{weather:'storm'}}),true,
  'a scenic drive with its own weather is overruled by the player\'s setting')
 assert.equal(falling({weather:'storm',midnight:true,race:{weather:'clear'}}),false,
  'a midnight race with its own clear weather still snows')
}

// 3. THE CORNER OF THE PAUSE PANEL CLOSES IT, and does not toggle fullscreen any more.
assert(/id="closeBtn"/.test(page),'the pause panel has no close button in its corner')
assert(!/id="fullBtn"/.test(page),'the fullscreen button is still in the corner of the pause panel')
assert(/id="close"viewBox/.test(flat(page)),'there is no X icon for it to draw')
assert(/\$\('closeBtn'\)\.onclick=dismiss/.test(flat(main)),
 'the X in the corner does not close the menu')
assert(/code==='KeyF'\)full\(\)/.test(flat(main)),
 'F no longer toggles fullscreen, and taking the button away was supposed to leave the key')
assert(!/fullBtn/.test(main),'city/main.js still reaches for a button that no longer exists')

console.log('weatherset: "Always clear" stops what falls out of the sky and leaves the snow on the '
 +'ground; changing, rain, storm and fog do not; a tour or a midnight race still carries its own '
 +'weather · the pause panel closes from its corner and F still goes fullscreen')
