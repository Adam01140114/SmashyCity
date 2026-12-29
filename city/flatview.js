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

// WHERE THE KEYS ACTUALLY SEND YOU, in world terms. ONE copy of this, because the two that existed
// disagreed and only one of them shipped.
//
// main.js used to work the direction out itself as (sin a * f + cos a * r, cos a * f - sin a * r),
// where `a` is walkHeading(f, r) - so the rotation was applied TWICE. Straight ahead survived it by
// luck; sideways came out as (V, -U), which through toScreen below is screen x = U*V - V*U = 0 and
// screen y = V*V + U*U = 1: straight down. Measured in the running game, D and A BOTH went straight
// down the screen and W and S both straight up - the two axes collapsed into one.
//
// tools/onfoot.mjs could not see it, because it checked walkHeading + toScreen rather than the
// expression main.js actually shipped. It goes through this now, and so does main.js.
export const walkWorld=(f,r)=>({x:U*r-V*f,y:V*r+U*f})

// where a world direction lands on screen; k is the view's own squash (POVS[].k)
export const toScreen=(dx,dy,k=1)=>[U*dx+V*dy,(V*dx-U*dy)*k]
