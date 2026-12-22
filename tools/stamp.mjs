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
const d=new Date().toISOString().slice(0,10)
const v=`${d}.${n}`
writeFileSync('city/version.js',
`// Written by tools/stamp.mjs - do not edit by hand. Run \`node tools/stamp.mjs\` before committing.
export const VERSION='${v}'
export const BUILT_FROM='${sha}'
`)
console.log('stamped '+v+' (on top of '+sha+')')
