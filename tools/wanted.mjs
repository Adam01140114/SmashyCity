// TEN STARS, AND A GUIDE THAT TELLS THE TRUTH ABOUT THEM.
//
// Robert: "make the maximum 10 stars and think of ways to make the gameplay even more intense and
// crazy as you go past 5 stars and into 10 stars", and "if i click on the stars, then a menu pops up
// explaining the difference between each star level, with icons for each".
//
// Two things rot here and only one of them is visible. The visible one is a ladder with a hole in it.
// The invisible one is a GUIDE THAT DRIFTS: the words say the army lays mines at four, somebody moves
// mines to five, and the game now teaches the player something untrue. That is worse than no guide,
// so every claim the panel makes is checked against the table it came from.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {STARS,levels,caps,budget} from '../city/traffic.js'
import {PURSUIT_PACE} from '../city/pursuit.js'
import {CHAOS} from '../city/chaos.js'
import {WANTED,starText,starFacts} from '../city/wanted.js'
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8')

// 1. THE LADDER REACHES TEN, with no hole in it.
assert.equal(STARS,10,'the top wanted level is '+STARS+' and Robert asked for ten')
for(const [name,arr] of [['levels',levels],['caps',caps],['budget',budget],['pace',PURSUIT_PACE]])
 assert.equal(arr.length,STARS+1,'the '+name+' table has '+arr.length+' entries for '+STARS
  +' stars plus zero - a star with nothing in its own table reads as undefined at the worst moment')
for(let n=2;n<=STARS;n++){
 assert(levels[n]>levels[n-1],'the heat needed for '+n+' stars is not more than for '+(n-1))
 assert(caps[n]>=caps[n-1],'there are fewer police at '+n+' stars than at '+(n-1))
 assert(PURSUIT_PACE[n]>PURSUIT_PACE[n-1],'the police at '+n+' stars are no faster than at '+(n-1))
}
// the top half has to cost more than a bad minute of driving
assert(levels[STARS]>levels[6]*3,'ten stars is '+levels[STARS]+' heat against six at '+levels[6]
 +' - the top of the ladder has to be a thing you hear about, not a thing you fall into')

// 2. PAST FIVE IT IS A DIFFERENT GAME, not the same one with bigger numbers. Each of the top four has
//    to bring something the star below it did not.
{
 const facts=n=>JSON.stringify(starFacts(n))
 for(let n=7;n<=STARS;n++)assert(facts(n)!==facts(n-1),
  n+' stars is identical to '+(n-1)+' in everything this game actually does - more heat for the same '
  +'chase is not "more intense and crazy", it is a longer bar')
 assert(CHAOS.ufo.from>6,'the aliens still arrive at six, so there is nothing left for the top four')
 assert(CHAOS.mine.press.length===STARS+1&&CHAOS.tank.max.length===STARS+1,
  'the chaos tables stop before the top star')
 assert(CHAOS.mine.press[STARS]<CHAOS.mine.press[6],'the mines come no faster at ten than at six')
 assert(CHAOS.tank.max[STARS]>CHAOS.tank.max[6],'there are no more tanks at ten than at six')
}

// 3. THE GUIDE HAS A LINE FOR EVERY STAR, and each line says something.
assert.equal(WANTED.length,STARS+1,'the guide has '+(WANTED.length-1)+' entries for '+STARS+' stars')
for(let n=1;n<=STARS;n++){
 const w=starText(n)
 assert(w&&w.title&&w.text&&w.icon,'star '+n+' has no entry in the guide')
 assert(w.text.length>24,'the line for star '+n+' is too short to tell anybody anything')
 assert(/^w[A-Z]/.test('w'+w.icon[0].toUpperCase()+w.icon.slice(1)),'star '+n+' has no icon')
}
// no two stars share a title, or the panel reads as a list of the same thing
{
 const seen=new Set()
 for(let n=1;n<=STARS;n++){const t=starText(n).title
  assert(!seen.has(t),'two stars are both called "'+t+'"');seen.add(t)}
}

// 4. AND THE WORDS MATCH THE GAME. This is the one that catches drift.
for(let n=1;n<=STARS;n++){
 const w=starText(n),f=starFacts(n),say=w.text.toLowerCase()
 if(/\bmine/.test(say))assert(f.mines,'star '+n+' promises mines and the army does not lay any until '
  +CHAOS.mine.from)
 if(/\btank/.test(say))assert(f.tanks,'star '+n+' promises a tank and none turns up until '+CHAOS.tank.from)
 if(/beam|comes down over the city|alien/.test(say))assert(f.aliens,'star '+n+' promises the aliens '
  +'and they do not arrive until '+CHAOS.ufo.from)
 if(/officers get out on foot/.test(say)){
  const foot=read('city/foot.js'),m=/GUN_FROM=(\d+)/.exec(foot)
  assert(m&&n>=+m[1],'star '+n+' says officers get out and shoot, and they do not until '+(m&&m[1]))
 }
}

// 5. THE PANEL IS BUILT FROM THE TABLE and opens from the stars.
{
 const main=read('city/main.js').replace(/\s+/g,'')
 assert(/for\(letn=1;n<=STARS;n\+\+\)/.test(main),
  'the panel no longer builds a row per star from STARS, so a new level can have no entry')
 assert(/\$\('stars'\)\.onclick=\(\)=>\{fill\(\);dlg\.showModal\(\)\}/.test(main),
  'clicking the stars no longer opens the guide')
 assert(/repeat\(STARS\)/.test(main),'the HUD still draws a fixed number of stars')
 const html=read('index.html')
 assert(/id="wantedDlg"/.test(html),'there is no guide to open')
 for(const ic of new Set(WANTED.filter(Boolean).map(w=>w.icon)))
  assert(new RegExp('id="w'+ic[0].toUpperCase()+ic.slice(1)+'"').test(html),
   'the guide asks for a "'+ic+'" icon that index.html does not define')
}

// ---------------------------------------------------------------- and never two mines together
// Robert: "i notice mines are clustered close together, lets prevent this mines should be far
// apart." The run was 56 m with 9 m of jitter on each, so at six mines the nominal gap was 11 m and
// two could land two metres apart - which is not two mines you steer between, it is one wider mine.
// Measured on the build this was written against: 39 mines down and the closest pair 0.7 m.
//
// Driven, not read: a car runs four thousand steps at ten stars and every pair of live mines is
// measured.
{
 const {MINE_APART,MINE_RUN,chaos}=await import('../city/chaos.js')
 assert(MINE_APART>=12,'mines may be laid '+MINE_APART+' m apart, which is close enough to be one '
  +'obstacle with two bangs in it')
 assert(MINE_RUN>MINE_APART*3,'the run they are strung along is '+MINE_RUN+' m for a '+MINE_APART
  +' m spacing: most of them will be refused and the field will be thin')
 const g={mines:[],cars:[],fx:[],players:[{car:{x:0,y:0,z:0,hp:100}}],level:STARS,t:0,
  world:{surface:()=>'road',near:()=>[]},emit(){},award(){},spray(){},mine(){},traffic:{spawn(){}}}
 const b=g.players[0].car
 for(let i=0;i<4000;i++){b.y+=.6;b.vy=30;b.vx=0;b.a=0;g.t+=.05;try{chaos(g,.05)}catch(e){}}
 const live=g.mines.filter(m=>!m.gone)
 assert(live.length>5,'only '+live.length+' mines were laid in four thousand steps at the top star, '
  +'so this is not measuring a minefield')
 let min=1/0,at=null
 for(let i=0;i<live.length;i++)for(let j=i+1;j<live.length;j++){
  const d=Math.hypot(live[i].x-live[j].x,live[i].y-live[j].y)
  if(d<min){min=d;at=[live[i],live[j]]}
 }
 assert(min>=MINE_APART-.5,'two mines ended up '+min.toFixed(1)+' m apart at '
  +Math.round(at[0].x)+','+Math.round(at[0].y)+' - the rule says '+MINE_APART)
}

console.log('wanted: '+STARS+' stars, every table '+(STARS+1)+' long and climbing · the top four each '
 +'bring something new (mines x'+(1/CHAOS.mine.press[STARS]).toFixed(1)+' at ten, '+CHAOS.tank.max[STARS]
 +' tanks, aliens held to '+CHAOS.ufo.from+') · a guide line per star, each one checked against the '
 +'table it describes')
