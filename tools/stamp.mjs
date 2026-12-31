// Stamps city/version.js so Robert can tell which build he is playing.
//
// He asked for this after reporting a fix that was already pushed - "how come im playing on my laptop
// and yet the car still moves forward on its own" - where neither of us could tell whether he was on
// the new code or a cached old one. A version on screen settles that in a glance.
//
// The number is the commit count plus one, because this runs BEFORE the commit it is stamping for.
import {execSync} from 'child_process'
import {writeFileSync} from 'fs'
const sha=execSync('git rev-parse --short HEAD').toString().trim()
const n=+execSync('git rev-list --count HEAD').toString().trim()+1
// CALIFORNIA TIME, AND THE TIME OF DAY WITH IT. Robert: "the timestamp next to the version number
// should include the time too in cali time". He is in California, he pushes and reloads within the
// minute, and a date alone cannot tell two builds from the same day apart - which is the whole
// reason this stamp exists.
//
// ONE instant, read once, for both lines. This used to take the UTC date for the version and build
// the readable date from the same string, with a note saying the two must never disagree across
// midnight - that note is still right, and the hazard is now bigger, because UTC and Pacific are on
// different DAYS for eight hours of every one. So the parts come from a single Date through a
// single formatter, and the version's date is the Pacific date too.
const now=new Date()
const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',
 year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false})
 .formatToParts(now).filter(p=>p.type!=='literal').map(p=>[p.type,p.value]))
// (hour12:false gives 24 at midnight in some engines, which would print "24:07am")
const H24=+parts.hour%24
const d=`${parts.year}-${parts.month}-${parts.day}`
const v=`${d}.${n}`
// ...and PST or PDT, worked out rather than assumed: California is on daylight time for most of the
// year, and a stamp that says the wrong one is worse than a stamp with no zone at all.
const zone=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',timeZoneName:'short'})
 .formatToParts(now).find(p=>p.type==='timeZoneName').value
const MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
const h12=H24%12===0?12:H24%12, ampm=H24<12?'am':'pm'
const released=`${MONTHS[+parts.month-1]} ${+parts.day}, ${parts.year} · ${h12}:${parts.minute}${ampm} ${zone}`
writeFileSync('city/version.js',
`// Written by tools/stamp.mjs - do not edit by hand. Run \`node tools/stamp.mjs\` before committing.
export const VERSION='${v}'
export const RELEASED='${released}'
export const BUILT_FROM='${sha}'
`)
console.log('stamped '+v+' ('+released+') on top of '+sha)
