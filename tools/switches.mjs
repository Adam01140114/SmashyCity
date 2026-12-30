// A SWITCH IN THE DEVELOPER MENU IS A THING THAT IS BUILT OR IS NOT.
//
// Robert, on the highway overpasses: "i change my mind i dont want them. or ya know what leave the
// code since we have it but make it a checkbox in the dveloper menu that i can check/uncheck."
//
// That is the right instinct and it is why this exists rather than a deletion: a feature nobody wants
// today is not a feature nobody will ever want, and a delete is a decision you cannot take back from
// a menu. What a switch has to be, though, is HONEST - off has to mean not built, not merely not
// drawn, or you get a benched corridor running across the world with nothing standing on it.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {SWITCH,SWITCH_LABEL,setSwitch,switchState,setSwitches,switchesTuned} from '../city/tune.js'
import {generate} from '../city/world.js'
import {ground} from '../city/terrain.js'

const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8')

// 1. ON IS THE DEFAULT, and the default is the game as it ships.
for(const k of Object.keys(SWITCH))assert.equal(SWITCH[k],true,'"'+k+'" does not default to on')
assert(!switchesTuned(),'something is already switched off before this check touched anything')
for(const k of Object.keys(SWITCH)){
 assert(Array.isArray(SWITCH_LABEL[k])&&SWITCH_LABEL[k][0]&&SWITCH_LABEL[k][1],
  '"'+k+'" has no name and sentence for the menu, so it would be a nameless tickbox')
}

// 2. OFF MEANS NOT BUILT. Counted over real chunks, not read out of the source.
const decks=()=>{let n=0;for(let i=-8;i<8;i++)for(let j=-2;j<12;j++)if(generate(413,i,j).hw)n++;return n}
const on=decks()
assert(on>6,'seed 413 has only '+on+' elevated highway chunks with the switch ON, so this check is '
 +'not looking at anything')
setSwitch('overpass',false)
const off=decks()
assert.equal(off,0,'with the overpass switched off, '+off+' chunks still carry an elevated deck')
setSwitch('overpass',true)
assert.equal(decks(),on,'switching the overpass back on did not bring it back: '+decks()+' against '+on)

// 3. AND THE GROUND UNDER IT GOES TOO. The bench the deck stands on is part of the LAND - leave that
//    behind and the world has a flattened corridor running across it with nothing on top.
{
 const sky=read('city/skyway.js')
 assert(/switchOf\('overpass'\)\)return h/.test(sky),
  'city/skyway.js still benches the ground for a highway that is switched off')
 const roads=read('city/roads.js')
 assert((roads.match(/if\(!switchOf\('overpass'\)\)return null/g)||[]).length>=2,
  'the expressway is not gated at its source, so the things that ask where the highway is - the '
  +'streets that leave room for it, the traffic, the nav graph - still think it is there')
}

// 4. IT IS IN THE MENU, BUILT FROM THE TABLE, and it is saved like everything else.
{
 const main=read('city/main.js').replace(/\s+/g,'')
 assert(/for\(constkofObject\.keys\(SWITCH\)\)/.test(main),
  'the menu no longer builds its checkboxes from the SWITCH table, so one can exist with no tickbox')
 assert(/prefs\.switches=switchState\(\)/.test(main),'a switch is not written to the account')
 assert(/setSwitches\(prefs\.switches\)/.test(main),'the account\'s switches are never read back')
 assert(/box\.onchange=\(\)=>\{setSwitch\(k,box\.checked\);rebuild\(\)/.test(main),
  'ticking the box does not rebuild the world, so half the chunks would be of the other world')
 const html=read('index.html')
 assert(/id="tuneRows"/.test(html),'the developer section is gone from the settings dialog')
}

// 5. AND A SAVED PROFILE ROUND-TRIPS.
setSwitch('overpass',false)
const saved=JSON.parse(JSON.stringify(switchState()))
setSwitches(null)
assert.equal(SWITCH.overpass,true,'clearing the switches did not put them back to the default')
setSwitches(saved)
assert.equal(SWITCH.overpass,false,'a saved profile did not restore the switch')
setSwitches({notaswitch:false,overpass:'rubbish'})
assert.equal(SWITCH.overpass,true,'nonsense in a profile left a switch in a nonsense state')

// 6. THE ELEVATION BADGE IS GONE. Robert: "i want it gone regardless."
{
 const scene=read('city/scene.js')
 assert(!/reliefChip\(/.test(scene),'the elevation badge is back on the minimap')
 const relief=read('city/relief.js')
 assert(/export function reliefChip/.test(relief),
  'reliefChip itself was deleted rather than just taken off the map - keep the code, it may be wanted')
}

console.log('switches: '+Object.keys(SWITCH).length+' switch(es) ('+Object.keys(SWITCH).join(', ')
 +'), all defaulting on · off means not built - '+on+' elevated highway chunks become 0 and come '
 +'back · saved to the account and rebuilt when ticked · the elevation badge is off the minimap')
