# Working on Smashy City

**For every agent working on this repository.** Read this first. It is short on purpose: it says
where everything is, what never to do, and what "done" means.

Smashy City is a cubey, low-poly open-world driving game: plain JavaScript modules and three.js r128,
no build step, no bundler. Open `index.html` and it runs. The goal Robert has set is "a cubey version
of GTA 6" - a world detailed enough that you would spend thirty minutes driving around it with the
police off and the HUD hidden, purely out of curiosity about what is round the next corner.

---

## Read, in this order

1. **This file.**
2. [`AUDIT.md`](AUDIT.md) - **the traps.** How to take an honest before/after, how to pin the world,
   what a chunk mesh can and cannot do, and the incidents that each cost a session. Read it before
   you believe a measurement.
3. [`RENOVATION.md`](RENOVATION.md) - **before you change any model's shape.** The definition of
   "more detailed, still cubey", and what done means for a single model.
4. [`GEOGRAPHY.md`](GEOGRAPHY.md) - **before touching anything that decides where the ground is.**
   The elevation standard: the four scales, the gradient budget, the measured baseline, and what is
   already built so you do not rebuild it.
5. [`SWARM.md`](SWARM.md) - how several agents work here at once without overwriting each other.
   Written for whoever is coordinating, but read the file-ownership part if you are one of several.
6. [`PROGRESS-LOOP.md`](PROGRESS-LOOP.md) - what has been done and why, newest at the end. The
   reasoning behind a decision is usually in here rather than in the code.
7. [`MACHINE.md`](MACHINE.md) - **the shared Mac.** One suite at a time, why every waiting check
   needs its own watchdog, and how to reap the orphans. Read it before you run anything long or
   quote any timing. Nothing here times out, so left alone this repo fills the machine with dead
   processes until agents start stalling - which is not a bug in the agent.

---

## The world is a landscape, not a table (permanent)

**All terrain, transportation infrastructure, and environmental development must incorporate
geographically coherent three-dimensional elevation variation. Perfectly flat surfaces require
deliberate architectural or gameplay justification. Roads must support longitudinal elevation
profiles, appropriate cross slopes, smooth vertical curvature, and natural integration with
surrounding terrain. Visual geometry, collision geometry, navigation, and environmental placement
must remain consistent. This requirement applies to all existing and future world-generation
systems.**

This is not a graphical update that finished. It is how this project builds worlds from now on: a
naturally occurring landscape that civilisation has been built upon, never a flat platform with
buildings standing on it. Flatness is a decision somebody makes for a reason, never a shortcut the
generator takes by default.

Elevation and roughness are different things, and confusing them is the easiest way to ruin a world:
a highway can climb a mountain and still be glass-smooth. [`GEOGRAPHY.md`](GEOGRAPHY.md) has the
scales, the gradient budget and what is already built. `tools/notflat.mjs` and `tools/geography.mjs`
enforce this; any new world-generation system is expected to pass them.

## You can always see your car (permanent)

**Almost nothing in this world goes see-through. The cutaway exists so that a player never loses
sight of their own car, and that is the whole of its licence: only a thing genuinely big enough to
hide the car may fade — a tall building, a full-grown tree. Cars never fade. Street furniture never
fades. Nor do houses, shops, barns, walls, fences, hydrants, bins, benches or parked vehicles.**

Robert: *"add a new rule where cars never go transparent. same with most city models. also buildings
only go transparent if they are above a certain height"*, and then *"make it so basically almost
nothing goes transparent unless its a really big building or a really big tree."*

The fault this replaces is worth remembering because nothing in the code was ever *wrong*: the
cutaway picks the items standing between you and the camera and fades those, but the fade itself is
per-fragment and geometric, so anything whose pixels fall inside a faded item's box went with it. A
car parked against a building did not fade because anybody decided it should. It stood in the wrong
box. **When a rule is enforced by geometry rather than by identity, ask what else is inside the
geometry.**

Two numbers carry it, both in `city/tune.js`, both sliders: `seeThroughFloor` (how far above the car
the fade may start) and `seeThroughMin` (how tall a thing must stand to fade at all).
`tools/seesolid.mjs` holds it, in pixels, using the slider itself as its own mutation.

## Every number a player might want to feel is a slider (permanent)

**When you add a number that changes how the world is built or how it is drawn, put it in
`city/tune.js` — a dial in `TUNE` or a checkbox in `SWITCH` — in the same change. Not afterwards,
not when somebody asks. The developer panel builds itself from those tables, so a number added there
is a slider with no further work, and a number not added there is a decision taken away from Robert.**

Robert: *"always add these sorta things into the variable tools as like a slider or smthn so i can
adjust it accordingly."*

**There are two kinds of knob and they obey different laws.** `TUNE_KIND` says which, and
`tools/tune.mjs` refuses a knob that declares neither:

| | a **world** knob | a **view** knob |
|---|---|---|
| what it is | a multiplier on world GENERATION | a measurement, in metres, of how the world is DRAWN |
| its default | exactly 1, and 1 is the shipped world to the last bit | whatever the right measurement is |
| turning it must | move the ground | leave the ground exactly where it is |
| and must be read by | the generator | something that draws |

A world knob and a view knob may agree on a number. **They may never be the same number**: wire the
world to a view knob and which trees exist starts depending on a camera setting.

A switch means NOT BUILT, never "built and hidden". Turning off the skyscrapers leaves ordinary city
blocks, not towers that are merely not drawn with their forecourts, kerb rules and horizon
silhouettes left behind. Turning off the big trees drops them at the one door every chunk's items
come through, not with a flag in each of the dozen files that plant trees.

## Never


- **Never hand Robert a problem instead of a fix.** A diagnosis is an INPUT to your work, not an
  output to him. "I found the cause, it is in `alignment.js`, it needs the full suite behind it" is
  not a result - it is the part that comes *before* a result. He has said this three times, the last
  time: *"i am sick and tired of you telling me whats wrong and not actually fixing it."*
  - "It is a big change", "it needs a suite run", "it needs retuning", "it is risky" are **not**
    reasons to stop. They are the job. He has said so outright: *"i dont care if you need to do a
    full suite and havy coding and rework eveyrhting, thats your job."*
  - If you break something doing it, that is yours to find and fix, not his to be warned about.
  - The ONLY unfinished thing worth raising is one you are genuinely **blocked** on - something only
    he can decide or only he has access to. Record it in `REQUESTS.json` as `blocked` with a
    `needs_from_robert` field saying exactly what you need. Anything else is `open` and you keep
    working.
  - `node tools/requests.mjs` enforces this and runs in the suite: a request that is neither `done`
    nor properly `blocked` fails the build, so "diagnosed but not fixed" cannot be left behind
    quietly.


- **Never claim a check you did not run**, or describe a result you did not see.
- **Never write a rule for one thing.** Every fix is general.
- **Never leave the game broken.** A piece of work that is half done must still run.
- **Never trust two model functions with one name.** The model chain asks each in turn and the first
  one to say yes wins, so a shared name means the other silently never draws again. `tools/typenames.mjs`
  is the only thing that catches it.
- **Never pin a check to the spelling of an expression.** `tools/spellbound.mjs` is the ledger that
  keeps this from spreading: it counts every place a check matches against the text of a source file
  (34 checks, 193 sites on 2026-12-30) and fails when a file JOINS the list or grows. When you
  rewrite one to test behaviour instead, lower its count there - the check tells you to. **Six** went
  red in one day for this, each
  about code that was right: `missiles.mjs` grepped `city/air.js` for the literal `missile(g,a)` and
  broke when the rockets learned to follow the crosshair and the call became `missile(g,a,A)`;
  `roofcut.mjs` asked for `uFocus.y-.6` and broke when that floor became a developer slider; a
  `modelsplit.mjs` assertion read `auto()`'s own body and broke when `auto()` was wrapped and the
  dispatch moved one function along. Then `aliens.mjs` grepped a palette that had moved file,
  `turbo.mjs` wanted `mouse.fire&&walking` after Robert asked to shoot from a plane made it
  `mouse.fire&&(walking||airborne)`, and `lookstick.mjs` demanded a FIRE button by id that a design
  change he kept had replaced with a tap. A test tied to the punctuation of an argument list or the text
  of a sum **fails on every improvement to the thing it guards**, which teaches the next person to
  stop reading it. Ask what the line has to be TRUE OF: that the call passes a heading at all, that
  the band's lower edge is derived from the car rather than the box, that the chain is asked before
  anything handles a class itself. Where the answer is really about behaviour, drive the function
  and measure what comes out - `roadmarks.mjs` asks whether the stop bar FOLLOWS the white it is
  given by calling it twice with two whites, and so never names a colour at all.
- **Never add a check that cannot fail.** Every new check is mutation tested: break the thing on
  purpose and confirm the check goes red. A green light with nothing behind it is worse than no light.
- **Never commit or push unless asked.** When several agents are working, ONE of them commits.
- **Never run `./tools/suite.sh` while other agents are working.** It clears its own output
  directory, so two runs wipe and interleave each other's logs and every failing list read off one
  is a mixture. Run `node tools/<name>.mjs` for the checks that bear on your change; the
  coordinator runs the suite centrally. The script now holds a lock and will refuse you, which is
  the rule being enforced rather than remembered. [`MACHINE.md`](MACHINE.md).
- **Never leave a process running when you finish.** `timeout` does not exist on this Mac, nothing
  in this repo times out, and a check waiting on a reply that never comes burns a core until a
  human notices - 36 were once found hung for 5 to 23 hours, half of every node process on the
  machine. Record the PID of anything long and stop that PID. `node tools/reap.mjs` lists the
  orphans, `--kill` stops them. Never kill by name pattern while others are live: that has already
  killed live checks mid-run and produced a page of failures that did not exist.
- **Never let a watchdog report a failure.** A check that times out ASSERTED NOTHING, which is not
  the same as finding a bug. Say "nothing was asserted" and name the phase it died in.
- **Never guard a sweep with a `setTimeout`.** A sweep is one synchronous stretch of JavaScript, so
  the event loop never turns and the timer waits behind the very thing it was meant to interrupt -
  measured, a 10 s timer before a 60 s loop fired at 60.01 s. It looks exactly like a guard that was
  never needed. Use `tools/deadline.mjs`, which holds the clock on another thread, and
  **mutation-test the guard itself**: make it hang on purpose and watch it fire.

---

## Where things are

| | |
|---|---|
| The game | `index.html`, modules under `city/` |
| Every check | `tools/*.mjs`, all of them run by `./tools/suite.sh` (about four minutes) |
| The model catalogue | `models.html` - every model in the game, rendered live, grouped and ranked. Reachable from the pause menu |
| The model list itself | `city/catalogue.js`, held to the world by `tools/catalogue.mjs` |
| A local server | `node tools/serve.mjs` (port 5502) from the repo root |
| Live | https://adam01140114.github.io/SmashyCity/ |

### The dev handles

Open `index.html?seed=413&dev=1` and click Play. Then `window.__dev` gives you
`{g, city, prefs, third, go, at, face, clock, drive}`:

- `__dev.g` is the game. `g.p` is the player's car (not `g.car`). `g.players[0]` is the player.
- `__dev.go(x,y)` teleports - but it streams at radius 0, so call `g.world.stream(x,y,3)` afterwards.
- `__dev.clock('night')` or `'noon'` pins the hour. Setting `g.hour` does not - the sky overwrites it.
- `__dev.prefs.view=4` is the behind-the-car camera.
- `?seed=413` pins the world. **Without it every reload is a different city**, and a before/after
  compares two different places.

---

## Done means

1. The change is made, and anything downstream of it still works.
2. The checks that bear on it pass, and you ran them.
3. **You looked at it in the game** - the real thing, in the state a player would meet it. Numbers
   that agree can agree on the same mistake; the dust plume passed every check it had while drawing a
   seven-metre cube in front of the car, because every check measured it against itself.
4. Anything you learned the hard way is written into the docs, where the next agent will find it.
5. You reported what you ran, what it found, and what you did not do.

---

## How Robert works

- **Check back every five minutes, not every twenty-five.** Robert: *"instead of a 25 minute wakeup
  use 5 mins."* When work is running in the background - agents, checks, a build - the loop's
  fallback wakeup is **300 seconds**. He is following along and sending new requests while the work
  runs; a long quiet gap means a request of his sits unread, and a merge that is ready sits unpushed.
  Agents and checks still wake the loop the moment they finish; this is only the floor under that.

- Requests are short and often several at once. Take the obvious reading, do it, say what you did.
- He plays the game and sends screenshots. What he is looking at is the specification.
- When something he found got past you, he will ask how you missed it. Answer plainly: what you
  checked, what he saw, and where the two differ. Then close the gap for good - a fix, a check that
  fails on the old build, and a note in `PROGRESS-LOOP.md`.
- Explanations in plain English. He reads the result, not the code.

## Traps

- **Serve with `node tools/serve.mjs`, not `python3 -m http.server`.** Python sends no cache headers,
  so a browser keeps whatever it has: `index.html` comes back fresh while `city/rhythm.js` is the
  copy from an hour ago, and the page dies on *"does not provide an export named ambulanceSolid"* for
  code that is correct on disk. Worse when it does not die - the game runs and your change simply is
  not in it. That has cost this project two sessions: a correct walking fix reverted on the strength
  of a cached `city/main.js`, and an hour chasing a dead module export. `serve.mjs` sends
  `no-store`.
- **Port 5502 is whoever started first, and it may not be your repository at all.** The trap above is
  one step worse than it reads on a machine running a swarm. `tools/look.mjs` connected to 5502,
  loaded the page, teleported, and handed back a green 60 fps screenshot of **another agent's
  world** - a `python3 -m http.server` was holding the port from a different checkout, and the
  picture contained ten models that do not exist in this worktree (`waterLilies`, `cattails`,
  `duckweedMat`, `sluiceGate`, `willowStump`) and none of this worktree's own. Nothing said so: the
  page loaded, the zone was right, the frame rate was right. So **serve your own worktree and name
  its port**: `node tools/serve.mjs 5841 &` then `node tools/look.mjs --name x --port 5841 --at ...`.
  Check the port is free first (`lsof -nP -iTCP:5841 -sTCP:LISTEN`) - serve.mjs exits on EADDRINUSE
  and `look.mjs` will then photograph whoever does hold it. `--url` is not the answer: it
  deliberately does not click Play, teleport, set the clock or set the camera.
