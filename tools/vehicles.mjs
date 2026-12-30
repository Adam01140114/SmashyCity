// EVERY CAR IN THE GARAGE IS COMPLETE, OR THE GAME DOES NOT START.
//
// This check exists because of a session that was lost to it. Ten sports cars were added - entries
// in `autos`, prices in the shop, names, colours, handling numbers, all correct - and the game
// would not load. It sat on the loading spinner, forever, with no error anybody read. The cause was
// that none of the ten had an entry in `city/tires.js`, and the first thing the physics does with a
// car is read `t.yaw` off its tyre spec: `undefined.yaw` throws inside the first frame, before
// anything is drawn.
//
// Every static check in the repository passed on that build. modelsplit counted boxes, roster
// compared handling, catalogue counted types, and not one of them asked the only question that
// mattered - is this car WHOLE. The fault was found by opening the game, which is the slowest
// instrument there is and the one that was needed.
//
// So: for every car the garage offers, assert it has all five of the things a car needs, and then
// assert its model actually puts boxes on the ground. Twenty more cars are about to be added by
// four agents at once, and this is what stops any of them shipping half a car.
import assert from 'node:assert/strict'
import {readFileSync, readdirSync} from 'node:fs'
import {garage, autos, car, units} from '../city/physics.js'
import {tires} from '../city/tires.js'
import {prices} from '../city/collection.js'

// three.js is not here, and the model code reaches for it when it builds geometry
class Shape {scale () {return this} translate () {return this}}
globalThis.window = {THREE: {BoxGeometry: Shape, SphereGeometry: Shape, CylinderGeometry: Shape,
 Color: class {setStyle () {return this} convertSRGBToLinear () {return this}}, MeshStandardMaterial: class {}}}

const {Model} = await import('../city/models.js')

assert(garage.length > 20, 'the garage has only ' + garage.length + ' cars - this check is not looking at anything')

// 1. THE FIVE THINGS A CAR NEEDS. Each one is a different way to ship half a car.
const missing = {autos: [], tires: [], price: []}
for (const k of garage) {
 if (!autos[k]) missing.autos.push(k)
 if (!tires[k]) missing.tires.push(k)
 if (prices[k] === undefined) missing.price.push(k)
}
assert.equal(missing.autos.length, 0,
 missing.autos.join(', ') + ' are offered in the garage and have no entry in autos (city/physics.js)')
assert.equal(missing.tires.length, 0,
 missing.tires.join(', ') + ' are offered in the garage and have NO TYRE SPEC in city/tires.js.\n'
 + 'This is the one that does not fail loudly: the physics reads t.yaw off the spec in the first '
 + 'frame, so the game sits on the loading spinner for ever with nothing in the console worth '
 + 'reading, and every other check in this repository passes.')
assert.equal(missing.price.length, 0,
 missing.price.join(', ') + ' are offered in the garage and have no price in city/collection.js, so '
 + 'the shop cannot sell them')

// 2. THE TYRE SPEC IS A TYRE SPEC, not an empty object that happens to exist.
const FIELDS = ['drive', 'rear', 'launch', 'edge', 'yaw', 'bite', 'travel']
const DRIVES = ['FWD', 'RWD', 'AWD', '4WD', 'Bike', 'Tracks']
for (const k of garage) {
 for (const f of FIELDS) {
  assert(tires[k][f] !== undefined,
   "'" + k + "' has a tyre spec with no " + f + ". The physics reads every one of these in the first "
   + 'frame and an undefined is a NaN that spreads through the whole car.')
 }
 // Bike and Tracks are real: a motorcycle and the tank are not front- or rear-wheel drive, and an
 // earlier version of this line asserted the four car layouts and failed on the Zipper. Read the
 // set the game actually uses rather than the set a car magazine would.
 assert(DRIVES.includes(tires[k].drive),
  "'" + k + "' drives its wheels via '" + tires[k].drive + "', which is none of " + DRIVES.join(', '))
 assert(Number.isFinite(tires[k].yaw) && tires[k].yaw > 0,
  "'" + k + "' has yaw " + tires[k].yaw + ' - a car that cannot rotate is not drivable')
}

// 3. THE HANDLING NUMBERS ARE NUMBERS. autos entries are positional arrays and a shifted comma puts
//    a colour where a mass goes, which produces a car that behaves like a bug rather than a car.
for (const k of garage) {
 const p = autos[k]
 // The real field list, read off a real entry rather than guessed: an autos row is
 // [name, w, l, mass, speed, accel, brake, yaw, grip, offroad, armor, paint, label]. There is no
 // height in it - an earlier version of this line asserted one and failed on every car in the game.
 for (const f of ['w', 'l', 'mass', 'speed', 'accel', 'brake', 'yaw', 'grip', 'armor']) {
  assert(Number.isFinite(p[f]) && p[f] > 0,
   "'" + k + "' has " + f + '=' + JSON.stringify(p[f]) + ', which is not a positive number. An autos '
   + 'entry is a positional array - check the commas.')
 }
 // offroad is legitimately 0: a boat has no business on grass.
 assert(Number.isFinite(p.offroad) && p.offroad >= 0,
  "'" + k + "' has offroad=" + JSON.stringify(p.offroad) + ', which is not a number')
 assert(typeof p.name === 'string' && p.name.length,
  "'" + k + "' has no name, so the shop and the pause menu show a blank row")
 assert(/^#[0-9a-f]{6}$/i.test(p.paint || ''),
  "'" + k + "' has paint " + JSON.stringify(p.paint) + ', which is not a colour')
}

// 4. AND IT DRAWS. A car with every number right and no model is an invisible car you can drive.
//
// The chain is asked directly with a recording painter, the way tools/modelsplit.mjs does it for
// props. NOT through Model.auto(): that is the 2D canvas path and it wants a real CanvasRenderingContext
// (an earlier version of this block handed it a recorder and every car "threw while being drawn" with
// `c.beginPath is not a function`, which is the check being wrong rather than the cars).
const {carsVehicle} = await import('../city/models-v-cars.js')
const {bikesVehicle} = await import('../city/models-v-bikes.js')
const {boatsVehicle} = await import('../city/models-v-boats.js')
const {aircraftVehicle} = await import('../city/models-v-aircraft.js')
const {exoticVehicle} = await import('../city/models-v-exotic.js')
const CHAIN = [carsVehicle, bikesVehicle, boatsVehicle, aircraftVehicle, exoticVehicle]

const rec = () => ({ox: 0, oy: 0, oz: 0, k: .666, lift: .746, out: [],
 box (x, y, z, w, l, h, col) { if (col && w > 0 && l > 0) this.out.push([x, y, z, w, l, h, col]) },
 line (col, wd, ...p) { if (col) this.out.push([0, 0, 0, .1, .1, .1, col]) },
 poly (col, ...p) { if (col) this.out.push([0, 0, 0, .1, .1, .1, col]) },
 text () {}, pose () {}, tri () {}, quad () {}, cyl () {}, geometry () { return null }, texts: [],
 wheel () {}, shadow () {}, glass () {}, sails () {}})

const thin = [], undrawn = []
for (const k of garage) {
 const a = car(1, 'player', k, 0, 0, 0, 0)
 const r = rec()
 let drew = false
 for (const f of CHAIN) {
  try { if (f(r, a, 0, true)) { drew = true; break } } catch (e) {
   assert.fail("'" + k + "' threw while being drawn: " + e.message
    + '\nA car that throws in the model code is a car that stops the frame it appears in.')
  }
 }
 if (!drew) { undrawn.push(k); continue }
 const boxes = r.out.length
 const colours = new Set(r.out.map(b => b[6]).filter(Boolean))
 if (boxes < 8) thin.push(k + ' (' + boxes + ' boxes)')
 assert(colours.size >= 2,
  "'" + k + "' is drawn in " + colours.size + ' colour(s), so it is a single flat silhouette')
}
assert.equal(undrawn.length, 0,
 undrawn.join(', ') + ' are offered in the garage and NO vehicle file claims them, so they are '
 + 'invisible cars you can get into and drive')
assert.equal(thin.length, 0,
 'these cars are drawn in fewer than eight boxes: ' + thin.join(', ')
 + '\nEvery other vehicle in this game is a shape you can recognise from a wing mirror.')

// 5. ONE FILE DRAWS EACH ONE. Same rule the models and the fauna live under: two claims on a name
//    means one of them silently never draws again, and nothing else notices.
const dir = new URL('../city/', import.meta.url)
const files = readdirSync(dir).filter(f => /^models-v-.*\.js$/.test(f))
assert(files.length >= 3, 'only ' + files.length + ' vehicle model file(s) found')
const chain = readFileSync(new URL('models.js', dir), 'utf8')
const arr = /const VEHICLE=\[([^\]]*)\]/.exec(chain)
assert(arr, 'city/models.js has no VEHICLE chain')
const wired = arr[1].split(',').map(x => x.trim())
for (const f of files) {
 const src = readFileSync(new URL(f, dir), 'utf8')
 const fn = /export function ([A-Za-z0-9_]+Vehicle)\s*\(/.exec(src)
 assert(fn, f + ' exports no *Vehicle painter')
 assert(wired.includes(fn[1]),
  fn[1] + ' (' + f + ') is not in the VEHICLE chain in city/models.js, so it is never asked and '
  + 'draws nothing. Every other check in this repo passes on that.')
}

console.log('vehicles: ' + garage.length + ' cars in the garage, every one with an autos entry, a tyre '
 + 'spec with all seven fields, a price and a model that draws')
console.log('          ' + files.length + ' vehicle model files, all wired into the VEHICLE chain')
