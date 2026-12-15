# SmashyCity | The long way home

Design proposal for the next releases. The new movement, car marker, tire trails and streaming changes ship separately from the ideas below.

## What the first drive should feel like

You clear the familiar ramp and catch a lighthouse blinking across the water. A bus turns off the main road, revealing a tunnel cut into the headland. Follow the bus and you hear the engine echo, then the tunnel opens onto a sunlit cliff road. Across the bay you can see the bridge you just drove under. A narrow service road dips below the main route and rejoins it at a fish market. You can spend ten minutes following interesting sights without ever opening the map.

Keep the original starter ramp and simple controls. Build this sequence from interchangeable pieces. Every seed changes the road geometry, sight lines, landmark positions and detours. Keep a saved seed replayable. Never require a race, a police chase or a menu to enjoy a drive.

## 1. Build one memorable drive first

**First release candidate | Breakwater Run.** Build a continuous 2 to 3 km coastal loop around the starting region before expanding every biome. The coast suits the existing bay, lighthouse, Skyway, boats and low-poly silhouettes. Give it two usable directions and three crossovers. Target two minutes at cruising speed and a much faster return via the Skyway.

| Stretch | Driving decision | Visual or sound cue |
| --- | --- | --- |
| Waterfront | Cruise behind buses or take the pier shortcut | Ferry horn, bollards, changing shop awnings, sea birds |
| Headland | Climb the ridge or enter the tunnel | Lighthouse beam briefly crosses the retaining wall, engine echo starts inside |
| Clifftop | Carry speed through a banked sweeper or stop at the turnout | Guardrail opens to a wide view of a bridge and a moving ferry below |
| Switchbacks | Brake into two hairpins or take the gravel descent | Reflectors trace the next bend, loose stones give way to asphalt |
| Fish market | Thread through delivery traffic or use the upper bypass | Market stalls, forklifts, refrigerated vans, dock machinery |
| Return | Rejoin the bay or continue inland | The same lighthouse appears from the opposite side |

**Implementation order**

1. In region.js choose a loop, elevation profile and sight lines from the seed before filling individual blocks. Reserve approach lanes, tunnel mouths, bridges and building setbacks. Keep the tutorial block intact.
2. In roads.js and terrain.js sample a continuous centerline across chunk boundaries. Use gradual changes in curvature and grade. Project both road edges, markings and guardrails from the same samples. Carve a level shoulder into the slope. Protect the street above a tunnel from the tunnel floor below.
3. Feed those samples to traffic, navigation, the map and collision. Remove redundant grid streets only after checking that every remaining intersection has a route out. Keep every visible destination reachable.
4. Place the lighthouse, bridge and market first. Check line of sight from car height at each reveal. Place trees and buildings afterward. Use mature trees or rock faces to conceal transitions between districts.
5. Build at least three variations of every major stretch. Rotate the order where physically possible. Reject a broken layout locally and substitute a tested connector using the same seed.

**Release checks.** Generate 100 seeds. Drive each loop in both directions with a compact car and a pickup. Fail on missing pavement, blocked lanes, broken navigation, unintended launches, floating rails, or a viewpoint facing a wall. Review 10 seeds manually from Behind at dusk and midday. On a blind run, a player should be able to find the coast and return without map guidance.

## 2. Give each car a reason to exist

- Tune the starter car for forgiving steering at speed and an easy recovery after a handbrake slide. Give the compact a tighter turning circle, the pickup a softer suspension and better dirt traction, and the sports car a higher cornering limit with a sharper breakaway.
- Tie tire sound, small smoke puffs, skid darkness and steering vibration to one slip measurement. Let gravel ping against the underside, expansion joints thump under the wheels and tires hiss on wet pavement.
- Give the Behind camera a small amount of look-ahead into a bend. Dampen vertical motion over bumps. Ease the camera back after obstacles instead of snapping. Disable shake and aggressive field-of-view changes with reduced motion.
- Test the same slalom, downhill braking zone, drift corner, jump and dirt shortcut with keyboard, touch and controller. Compare stopping distance, time to recover steering and spinouts. Make sure the starter car can complete every public road.

## 3. Build places that make sense up close

**Art rule.** Keep the bold shapes and simple colors. Put fine detail where the driver can actually see it. At 300 m use distinctive rooflines, rock profiles, cranes and moving landmarks. At 100 m use awnings, balconies, loading bays, retaining walls and streetlights. Within 30 m add window interiors, patched pavement, drain grates, tire wear, puddles, fencing and curb paint.

- **Harbor** uses weathered teal, faded red and salt-stained concrete. Working cranes load a ferry that travels between two real docks.
- **Old town** uses warm plaster, tiled roofs, narrow lanes, courtyards, cafe tables and delivery alleys. A bell tower gives a reliable direction home.
- **Ash Plains** gets an abandoned geothermal plant, black rock cuts, steam vents and a road that crosses its own valley on a viaduct. Keep long quiet stretches so the plant feels immense when it appears.
- **High country** starts with foothills and scattered farms. Trees get denser before the first switchback. Snow collects on shaded faces before it reaches the road. The ski lift passes above the route.
- Give each block one dominant purpose. A shop needs a door facing a sidewalk, a delivery bay and a nearby place to park. Vary these relationships before randomizing signs or colors.

## 4. Make the city move without the player

1. Create origin and destination pairs such as depot to shop, hotel to beach, or ferry to downtown. Vary the traffic mix and pedestrian density with time of day.
2. Give drivers a queue, yield and overtaking decision. Wait at a red light, check the next lane around a stalled vehicle and reroute if both lanes stay blocked. Test a stopped van for 60 seconds at a two-lane junction. Vehicles should make progress without clipping through it or disappearing.
3. Make pedestrians walk between doors, bus stops and marked crossings. Groups wait together and move when traffic gives way. Replace sudden sidesteps with a short turn and evasive animation.
4. Schedule small scenes with a start, middle and end. A ferry unloads, a line of cars clears the pier, then the deck closes. A delivery van leaves its loading bay, freeing a shortcut. Persist the scene clock when a block unloads so returning feels consistent.
5. Use directional sound as a clue. The waves get louder near the shore, a tunnel muffles outdoor ambience, and a distant outdoor concert can be found by following the music.

## 5. Reward curiosity without interrupting a drive

- **Road records.** Enter a signed stretch from either end for an optional personal best. Also track smooth driving, controlled drifts and clean overtakes. Show one small result on exit. Store times by seed, route revision, direction and car class. Never compare dissimilar roads.
- **Scenic drives.** Offer a sunset coast tour, a storm-chasing highland run and an industrial night route. Capture a postcard automatically from designated views. A player can leave mid-tour and keep discoveries.
- **Local secrets.** A radio mast glimpsed above the trees leads to a turnout. Follow tire tracks behind the market to a workshop. Use visual clues before adding map icons.
- **Garage rewards.** Award paint finishes, wheel styles, engine sounds and vehicle variants through different activities. A player who avoids races should still be able to earn a favorite car.
- **Quiet mode.** In Cruise, let the player hide timers, pickup prompts and score graphics while keeping only speed, navigation and the vehicle locator. Preserve a favorite world and offer a separate new-world button.

## 6. Light, weather and a performance budget

Start with a fixed golden-hour preset and compare it to noon using identical camera positions. Add warm directional light, cool shadows, long silhouettes, sunlit water and illuminated windows. Then introduce gradual time changes, coastal fog, rain, wet-road highlights and localized spray. Keep bend markers legible through every weather state. Avoid making all roads equally slippery.

Measure before scaling up. Record the same 10-minute drive at low and high speed with an abrupt U-turn, a bridge crossing, a car swap, a busy market and a return trip. Include split screen. Profile on a named desktop and a midrange phone. Target 60 fps on desktop and 30 fps on mobile. Track the 95th and 99th percentile frame times, worst stall, draw calls, visible object appearances, active traffic and memory after three laps.

- Generate coarse buildings from the exact same footprints as nearby geometry. Crossfade the two representations. Reuse materials, batch static details and pool traffic.
- Prioritize geometry toward the road ahead and around blind corners. Leave recently visited blocks available for U-turns. Spawn moving traffic behind occluders or at distant intersections, then simulate it into view.
- Reduce reflections, particles and shadow resolution before shortening road visibility. Keep physics and traffic rules identical at every setting.
- Treat any full building appearing within 100 m on a clear straight, an unexplained car appearing in the next intersection, a visible pedestrian teleport or steadily increasing memory after warm-up as a release blocker.

## Playtest decision

Give five players ten minutes in Cruise without directions. Ask what they wanted to drive toward, where they turned back, which road they remember and which detail broke the illusion. Aim for four of five to choose at least one unprompted detour and remember two landmarks. If they mostly follow the HUD, improve the scenery and route layout before adding another activity.

## Design references

- [Forza Horizon 5's biomes and seasons](https://news.xbox.com/en-us/2021/07/26/exploring-the-biomes-and-seasons-of-forza-horizon-5/) informed the regional art and weather direction.
- [Burnout Paradise road rules](https://eaassets-a.akamaihd.net/eahelp/manuals/bpr-manuals_ps4_en.pdf#page=8) inspired optional records on ordinary roads.
- [The Crew Motorfest's tour of Hawaii](https://news.ubisoft.com/en-gb/article/LvR7FeHcrqrzVw0CzispA/the-crew-motorfest-reveals-new-porsche-playlist-electric-supercars-and-a-tour-of-hawaii) inspired scenic drives and automatic postcards.
