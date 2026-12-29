import {smooth,clamp} from '../drive.js'

// Rear torque fraction, launch traction, breakaway angle (degrees),
// power-on rotation, lateral recovery, suspension travel.
const spec=(drive,rear,launch,edge,yaw,bite,travel)=>({drive,rear,launch,edge,yaw,bite,travel})
export const tires={
 pulse:spec('RWD',1,.91,9,1.15,.97,.85),
 kite:spec('AWD',.55,1.09,14,.93,1.18,.81),
 badlands:spec('4WD',.64,1.08,11,1.04,1.07,1.36),
 finch:spec('FWD',0,.88,13,.87,1.16,.94),
 dune:spec('4WD',.61,1.07,11,.99,1.04,1.41),
 sable:spec('RWD',1,.72,8,1.24,.89,1.16),
 arrow:spec('AWD',.69,1.11,14,.98,1.13,.71),
 tanker:spec('FWD',.1,.62,17,.74,.86,1.52),
 viscount:spec('RWD',.92,.86,11,1.02,1.09,1.14),
 sprint:spec('RWD',1,.97,8,1.21,.94,.76),
 sport:spec('RWD',1,.92,10,1.06,1,1),
 mini:spec('FWD',0,.83,14,.80,1.19,.91),
 pickup:spec('RWD',1,.79,8,1.12,.97,1.08),
 sedan:spec('RWD',1,.97,11,.97,1.07,1.1),
 van:spec('FWD',0,.91,12,.75,1.12,1.16),
 truck:spec('4WD',.55,1.05,10,.86,1.02,1.15),
 moto:spec('Bike',1,.88,16,.54,1.3,.53),
 hopper:spec('RWD',1,.86,9,1.1,.99,1.04),
 thunder:spec('RWD',1,.73,7,1.25,.85,1.16),
 viper:spec('RWD',1,.89,12,1.18,.94,.74),
 phantom:spec('AWD',.64,1.12,13,.96,1.12,.8),
 aurora:spec('AWD',.43,1.08,14,.9,1.14,.86),
 lynx:spec('AWD',.71,1.16,10,1.07,.99,1.23),
 marlin:spec('RWD',1,.82,8,1.18,.91,1.2),
 wrecker:spec('4WD',.63,1.02,10,.91,1.06,1.11),
 cometGT:spec('RWD',1,.96,11,1.12,1.05,.81),
 summit:spec('4WD',.48,1.08,13,.82,1.09,1.34),
 bolt:spec('FWD',0,.78,12,.95,1.09,.96),
 tidal:spec('RWD',1,.94,9,.99,.94,1.24),
 rocket:spec('RWD',1,.68,7,1.32,.83,1.07),
 estate:spec('AWD',.58,1.03,12,.93,1.04,1.19),
 nova:spec('RWD',1,.91,13,1.2,1.03,.68),
 taxi:spec('RWD',1,.85,9,1.03,.96,1.28),
 bus:spec('RWD',1,.99,11,.68,1.1,1.25),
 patrol:spec('RWD',1,.95,10,1.02,1.08,.98),
 ranger:spec('4WD',.6,1.07,11,.92,1.04,1.19),
 chase:spec('AWD',.78,1.09,11,1.11,1.02,.93),
 armor:spec('4WD',.5,1,13,.72,1.16,1.1),
 titan:spec('4WD',.66,1.01,10,.85,1,1.17),
 disco:spec('FWD',0,.81,11,.93,1.04,1.07),
 tank:spec('Tracks',.5,1.03,15,.51,1.31,.61),
 // THE TEN ROBERT ASKED FOR. Every car in the game needs a line here - city/main.js asks
 // handlingLabel() for each one at startup, and a car without a spec is not a car with defaults, it
 // is a TypeError on `t.yaw` and a game that never leaves the loading spinner. Every check passed on
 // the build that did that; the only thing that caught it was starting the game and looking.
 //
 // Each one says the same thing its stats do, in the way the car feels: the Banshee is a drift car so
 // it is rear-driven and loose, the Volt has all its torque at zero revs so it launches hard, the
 // Scout is the only quick car with suspension travel, the Apex is planted and the Riviera is not.
 falcon: spec('RWD',1,.98,11,1.02,1.08,.88),
 talon:  spec('RWD',1,.84,10,1.12,.96,.86),
 vesper: spec('FWD',0,1.02,13,.88,1.16,.9),
 onyx:   spec('AWD',.6,1.06,10,.84,1.14,1.02),
 volt:   spec('AWD',.5,1.24,12,.95,1.12,.92),
 scout:  spec('4WD',.5,1.12,14,1.0,1.05,1.3),
 banshee:spec('RWD',1,.82,9,1.21,.93,1.0),
 zenith: spec('AWD',.52,1.18,13,1.0,1.18,.78),
 riviera:spec('RWD',1,.9,9,1.18,.92,1.05),
 apex:   spec('RWD',1,1.0,15,.92,1.26,.7)
}
const unit=x=>clamp(x,0,1)
export function handlingLabel(t){
 const feel=t.yaw/t.bite
 return t.drive+' · '+(feel>1.27?'Loose':feel>1.04?'Playful':feel>.86?'Balanced':'Planted')
}

// Slip is measured from the actual velocity. Rear traction can stay broken
// after the lever comes up, until the front wheels pull the chassis in line.
export function contact(a,t,f,l,k,hand,turn,h){
 const beta=Math.atan2(-l,Math.max(1,f)),angle=Math.abs(beta)
 const opposition=unit(-turn*Math.sign(beta))
 const speed=unit((f-6)/9)
 const load=clamp((a.pitch||0)*8,-.7,.65)
 const lateral=unit(Math.abs(a.lean)*9)
 const edge=t.edge*Math.PI/180*(1+.26*load-.17*lateral)*k
 // Publish the exact pre-force tire sample, before skid FX smoothing.
 a.tireAngle=beta
 a.gripEdge=edge
 // A keyboard tap trims yaw. Sustained opposite lock reloads the rear.
 a.catchTime=opposition>.28&&angle>.045&&!hand?(a.catchTime||0)+h:0
 const release=unit((opposition-.28)/.37)*unit((a.catchTime-.045)/.065)
 const spin=unit((angle/edge-1+.75*(a.loose||0))/.37)
 const drive=a.gas*(.73+.27*t.rear)
 const loose=speed*spin*(hand?1:unit(drive*1.16)*(1-release))
 a.loose=smooth(a.loose||0,loose,h*(hand?23:release>.5?29:9))
 // Drive and steering share the front contact patch. Rearward load
 // transfer helps a rear-drive launch but takes bite away from the nose.
 const power=1+(t.launch-1)*unit(1-f/22)+.13*load*(2*t.rear-1)*unit(1-f/30)
 const nose=1-.15*load-.14*(1-t.rear)*a.gas*speed
 const rot=Math.sign(beta)*a.loose*t.yaw*drive*(1-release)*unit((.95-angle)/.38)
 return {rot,nose,power,release}
}
