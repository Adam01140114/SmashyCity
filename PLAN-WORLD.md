# The big world: every kind of place, and going inside (plan, Dec 14 2026)

What the owner asked: every kind of place the Smashy Road games have, in SmashyCity's own style and in full detail
(for example, deserts with pyramids); and a bigger on-foot world: open doors and go inside buildings and pyramids,
police dogs that follow you, cities with skyscrapers where you take an elevator or the stairs, and the cops follow you.
SmashyCity's art stays its own: the same chunky boxes and colors (models.js), nothing copied from those games.

## What the series has (from the Smashy Road wiki, read Dec 14)
- **Wanted:** rural (houses, rocks; sometimes a military base, a construction site, a race track or an airport),
  city (schools, parking lots, police and fire stations, hospitals, restaurants, a post office, garages), desert
  (pyramids and mystery structures); rivers.
- **Wanted 2:** that world plus a western town in the desert, a haunted house, airports, race tracks, the sea with
  boats, a full map with biomes on it.
- **Arena maps:** modern city, desert, snow village, Holland, lava land (lava lakes, volcanoes), candy land (chocolate
  rivers), military base (soldiers, solar panel fields, military trains, wooden bridges), medieval, the old map.

## What SmashyCity has (Dec 14)
Downtown, Old town, Sunset Strip, The Heights, Freight yards, Orchards, Pine forest, Dry lake (cactus, airstrip),
Bluewater Bay, lakes, oceans.

## Stage 1: biomes (DONE: f687e4d, 18bffe7, 1b9bc5b) - each a big region (about a kilometre or more), driving and on foot, 2D and 3D, map colors
1. **Desert:** dunes and sand, pyramids (big, enterable in stage 2), an oasis with palms, canyons and mesas, a western
   town (saloon, water tower, wooden boardwalks, hitching posts), cacti, sandstorms now and then.
2. **Snow:** snow on the ground and roofs, snowy pines, a frozen lake (ice is slippery), cabins, a ski lift, snowmen,
   snow falling.
3. **Windmill country:** tulip fields in colored stripes, canals with little bridges, turning windmills, farmhouses.
4. **Volcano land:** dark rock, lava rivers and lakes (deadly like deep water), smoking volcanoes, ash.
5. **Candy land:** pastel ground, candy-cane posts, lollipop trees, gingerbread houses, chocolate rivers.
6. **Military base:** fences and gates, barracks, hangars, solar panel fields, watchtowers, parked tanks and jeeps.
7. **Medieval:** a castle with walls and a gate, stone houses, market stalls.
8. **City landmarks** in the existing city: police station (where patrols come from), fire station, hospital (heals
   you), school, gas station, construction site, race track, parking garages, a skyscraper district downtown.
9. **A haunted house** on a hill.

## Stage 2: going inside (on foot) - done 8095b57
- Doors: walk up to one and "Press △ to go in": the inside, in 3D (shops, houses, the police station's cells, a
  hospital that heals, a pyramid's tomb corridors with treasure).
- Police on foot: officers get out of their cars and chase you on foot, follow you in through doors, bust you if they
  catch you; shoot to slow them.
- Police dogs: K9 cars let a dog out; dogs are fast, follow your trail (through doors too), knock you down; scare them
  off or outrun them in a car. (Owner, Dec 15: dogs stand and run on two legs like everyone in the city - never on
  all fours.)

## Stage 1 leftovers (found missing Dec 15): race tracks, airports, sandstorms - done in iteration 8

## Stage 3: skyscrapers - done 4430169
- Tall buildings downtown with lobbies; an elevator (call it, pick a floor or the roof) and stairs floor by floor.
- Cops follow by the stairs or the next elevator; a rooftop helipad with a helicopter to escape, or a parachute off
  the roof.

## Also asked (Dec 15)
- The map menu shows an actual geographic 3D map of the area; move about and zoom with the control sticks.
- The terrain overhaul (PLAN-TERRAIN.md) and the road network overhaul (PLAN-ROADS.md). Order: PROGRESS-LOOP.md.

## Play-test round (Dec 15, after the loop)
- Repair kits drawn as kits in 3D (red case, white crosses, handle - models.js medkit), not a plain pink block.
- Running slower (8.5 m/s, sprint 1.7x; officers 7.4, dogs 12.6) and a stamina bar: 30 s of sprinting, refilling the
  moment you stop (full in 12 s); run dry and you're out of breath till 3 s' worth is back. Left Shift sprints on the
  keyboard (it never reached the game before).
- Police boats (city/sea.js): in a boat or on a jet ski with stars, they come out on the water, keep to it, ram and
  shoot your boat; lose the stars or the water and they turn back.
- Helicopter rotors turn in 3D (the police chopper overhead had its blades baked into its body), with a blur disc.
- The 3D view's see-through hole round you only when something really hides you (rays from five points on you toward
  the camera against the boxes of what stands near - over 1.6 m - and the ground: third.js hidden), sized to you and
  fading in and out. It used to be a 7.5 m circle all the time, eating anything near you (owner: as the early 2D
  versions did - only what's in the way).
- A fifth driving camera, Behind (C / right click / the camera button cycles to it): the 3D view's perspective camera
  low behind the car looking up the road, swinging round after it on turns, further back and wider with speed; boats
  and aircraft further back (third.js chase). Only in the 3D view; the right stick's zoom moves it in and out.
- No black at the edges zoomed right out up in a plane: the world loads as far as the views see (World.stream R from
  g.viewReach, 3-7 chunks), the 3D view builds that far, and a plain coloured relief of the land lies under it all
  (third.js far).
- The water moves (third.js waterOf): swells rolling through - big out on the ocean, whitecaps on their crests -
  a chop of ripples and sun glints; boats and jet skis ride the swell, swimmers bob on it. (Its blending leaves the
  canvas alpha alone: an alpha under 1 shows the 2D canvas under the 3D one - it swallowed a swimmer.)
- Swimming has its own animation (crew.js swimPose): the front crawl as you go, treading water when you don't.

## Owner's asks, Dec 15 (later)
- Player 2 can be the computer (crew screen, two players: Person / Computer; X on a pad): one screen, yours; it
  keeps with you on the streets, gets out and runs after you on foot, takes a car when you drive off, picks you up
  when you're down, shoots at the police near; left behind it turns up near you (city/buddy.js).
- The car shop (the car button / G): the cash you pick up goes in the bank as you get it; cars cost 25-500 (the Comet
  and the Cruiser are yours from the start); four of the shop's own - Sandhopper (dune buggy), Thunder (muscle car),
  Viper (hypercar), Phantom (gold edition). Progress (bank, cars, bests, totals) kept on the device always, and in
  the owner's Firebase (city/cloud.js: anonymous sign-in + Realtime Database) once its console allows it - until then
  the shop says it's saved on this device. No analytics.

- The last wanted levels get crazy (city/chaos.js): from 4 stars mines on the road ahead of you (blinking red, they
  go up under anything that drives or runs over them); from 5 stars tanks join the chase (police units) and shell you
  when you're in front of them; at 6 stars a UFO comes down - its tractor beam lifts cars (yours too) and drops them,
  its laser zaps police cars; shoot it down from a plane or a helicopter for 2,500.

## How each piece ships
World generation + 2D tiles + 3D + map colors, tests in tools/game.test.js, screenshots looked at, pushed to main
one piece at a time (then tools/refresh-live.sh and the Adam Arcade copy).
