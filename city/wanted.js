// WHAT EACH STAR MEANS.
//
// Robert: "if i click on the stars, then a menu pops up explaining the difference between each star
// level, with icons for each. like an icon for 1/10 stars then a description below it".
//
// The descriptions are not prose written beside the code - every one of them names the thing the game
// actually does at that level, and tools/wanted.mjs checks the claims against the tables they come
// from (city/traffic.js caps, city/chaos.js thresholds, city/pursuit.js pace). A guide that drifts
// from the game is worse than no guide: it teaches the player something that is not true.
import {caps,levels,STARS} from './traffic.js'
import {CHAOS} from './chaos.js'
import {PURSUIT_PACE} from './pursuit.js'

// one short line a player can act on, and the icon that goes over it
export const WANTED=[
 null,
 {icon:'car',   title:'Noticed',      text:'One patrol car comes looking. Turn a few corners and it loses you.'},
 {icon:'car',   title:'Chased',       text:'They call it in. More cars, and officers get out on foot and shoot at yours.'},
 {icon:'block', title:'Blocked',      text:'Cruisers park across the road to stop you. Find another way round.'},
 {icon:'mine',  title:'Mined',        text:'The army lays mines on the road ahead. Watch for the blinking red.'},
 {icon:'tank',  title:'Shelled',      text:'A tank joins in. Slow, heavy, and it fires at you from a long way off.'},
 {icon:'tank',  title:'Hunted',       text:'The whole shift is out. Nothing you own outruns them in a straight line.'},
 {icon:'mine',  title:'Saturated',    text:'Mines go down almost as fast as you clear them. The road ahead is never safe.'},
 {icon:'tank',  title:'Overrun',      text:'Tanks in pairs, reloading quicker. Open ground is where you die.'},
 {icon:'ufo',   title:'Visited',      text:'Something comes down over the city. Its beam lifts whatever is under it.'},
 {icon:'ufo',   title:'Condemned',    text:'All of it, at once, and it does not let up. Nobody is coming to help.'},
]
export const starText=n=>WANTED[Math.max(1,Math.min(STARS,n|0))]
// what the guide claims, as numbers, so a check can hold the words to the tables
export const starFacts=n=>({
 cars:caps[Math.min(caps.length-1,n)],
 at:levels[Math.min(levels.length-1,n)],
 pace:PURSUIT_PACE[Math.min(PURSUIT_PACE.length-1,n)],
 mines:n>=CHAOS.mine.from,
 tanks:n>=CHAOS.tank.from,
 aliens:n>=CHAOS.ufo.from,
})
