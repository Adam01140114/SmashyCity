// The flat (isometric) view, as numbers rather than as drawing.
//
// This is here, and not in scene.js, for the same reason the swell is not in third.js: scene.js
// reaches characters.js, which wants a `window`, so nothing in it can be checked outside a browser.
// These three are pure geometry and need no page at all, so tools/onfoot.mjs can hold them.
import {U,V} from './models.js'

// how far the flat view turns the world, derived from the projection rather than typed here
export const ISO=Math.atan2(V,U)

// Walking in a flat view. There is no mouse-look to turn your head with, so the keys point you: push
// a direction and you face it, the way the phone's left stick already works. The stick's direction is
// rotated into the world by ISO, so W goes up the screen, S down, A left and D right, on the axes.
export const walkHeading=(f,r)=>Math.atan2(r,f)-ISO

// where a world direction lands on screen; k is the view's own squash (POVS[].k)
export const toScreen=(dx,dy,k=1)=>[U*dx+V*dy,(V*dx-U*dy)*k]
