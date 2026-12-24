# Running the swarm

**For me, the agent holding the conversation.** Robert asked for this after watching a session where
I did five things one after another and then waited four minutes for a test suite: *"i want maximum
efficiency we shouldnt just wait around for suites to pass"*, and *"swarm this with a bunch of agents
so that you can finish everything ive asked you for"*.

This is what I learned doing it. It is specific to this repository on purpose - generic advice about
delegation is worth nothing here, and the two things that decide whether a swarm works on SmashyCity
are both peculiar to it.

---

## The two facts everything else follows from

**1. Every agent shares ONE checkout.** There are no worktrees available for this: the conversation's
working directory is a different repository, so `isolation: worktree` would branch the wrong one. Six
agents edit `/Users/platnm/Documents/SmashyCity` at the same time, live.

**2. The suite is four minutes and it is serial.** `./tools/suite.sh` runs 134 checks. It is the only
thing standing between a swarm and a broken game, and it cannot be run six times at once without the
agents fighting each other for the machine.

Everything below is a consequence of those two.

---

## Partition by FILE, and write the partition into every brief

This is the whole job. A swarm on a shared checkout is safe exactly to the degree that no two agents
touch the same file, and it is MY job to work that out before I spawn anybody - not theirs to
discover.

Every brief gets two lists, both explicit:

- **YOUR FILES:** the ones this agent owns outright.
- **DO NOT EDIT:** the ones other agents own *right now*, named individually. "Be careful" is not an
  instruction; a list of filenames is.

And the escape hatch, because a real fix sometimes crosses a line: *if your work genuinely needs a
change in one of those, make it as small and targeted as possible, re-read the file immediately
before editing, and say clearly in your report which one you touched and why.* That turns an
invisible collision into a line in a report I can act on.

**When two agents truly need one file, split it by REGION and say so in BOTH briefs.** `city/third.js`
is 1,393 lines and holds the ground shader, the lighting pass, the water surface, the swimmer and the
on-foot camera. The lighting agent got "roughly lines 210-400"; the water agent got "the water surface
around 745-770 and the swimmer block around 980-1000"; each was told the other existed and told to
make small targeted edits and **never rewrite the file wholesale**. Targeted string edits to different
regions of one file merge cleanly. A whole-file rewrite by either one eats the other's work silently.

### What cannot be swarmed, and what to do about it

If one file holds all the work, the swarm is a queue wearing a costume. `city/models.js` is 1,434
lines and draws most of the props in the game - so "renovate the models, one agent per category" is
six agents editing one file, which is worse than doing it myself.

**The prep work that enables a swarm IS the split.** Before fanning out on models, break the tail of
`prop()` into per-category files that join the existing dispatch chain - and note that
`tools/typenames.mjs` already guarantees no two of them can claim the same type name, which is
exactly the safety net that makes the split safe to do in parallel afterwards.

Count the disjoint file sets FIRST. That number is how many agents to spawn. Not ambition, not the
length of the request.

---

## Never block on the suite

The pattern that wastes the most wall clock is: change something, run the suite, wait, read it, change
the next thing. Four minutes of nothing, repeatedly.

- Start it with `run_in_background: true`. Do the next piece of work while it runs.
- **Read it right before a commit, and only then.** That is the one moment its answer changes what I
  do.
- One suite run should cover several agents' work. Six things landing per run instead of one is most
  of the speed-up, and it costs nothing in rigour: the suite does not care how many changes it is
  looking at.
- **Tell every agent NOT to run the full suite.** Give them the three or four checks that bear on
  their own task instead. Six agents running a four-minute suite is twenty-four minutes of contention
  and no more information than one run at the end.

The same goes for anything slow: start it, go and do something else, come back when the result is
load-bearing.

---

## One committer

Agents do not commit, do not push, do not run git. They leave their work in the tree and report.

That is not about trust, it is about the history being readable: six agents committing into one
checkout produces a log nobody can follow and a bisect nobody can run. One committer means one
coherent message per batch and one place where a conflict shows up.

It also means **I am the one who looks at the diff.** Which matters because -

---

## An agent's report is a claim, not a result

I cannot watch them work. What comes back is a summary written by the thing being summarised, and the
house rule is already in `AGENTS.md`: *never claim a check you did not run.* It applies to me when I
am relaying someone else's claim.

Before I tell Robert something is done:

- Read the diff for what it actually changed.
- Run the check myself.
- **Look at the thing in the game.** This is non-negotiable and it is where the real failures live -
  the dust plume passed every numeric check it had while drawing a seven-metre cube in front of the
  car, because every check measured it against itself.

If an agent reports something surprising, treat it the way I would treat my own surprising result:
check the instrument before believing it.

---

## What goes in a brief, because they start with nothing

An agent gets the brief and nothing else. No conversation, no screenshots, no context. So:

1. **Robert's own words, verbatim.** Not a paraphrase. *"the staitrs are fake and the elevator is
   fake... these building dont even have real doors"* carries intent and priority that "improve
   interiors" does not. Quote him and say which screenshot it came from.
2. **Where the code is.** File and approximate line. Reading `AGENTS.md` and then hunting is twenty
   minutes I can save with one sentence.
3. **Measurements I already have.** I swept the world and measured every model's real placed size; the
   proportions brief got that table. An agent re-deriving what I already know is the most common waste
   in the whole arrangement.
4. **The traps that would cost them a session.** The chunk mesh being built once. `looseGeo` building
   props at the origin. Hashes needing `mix()`. The browser serving a cached page - that one cost me
   two wrong diagnoses in a single afternoon, so it goes in every brief that involves the browser.
5. **How to verify in the real game.** The server, the URL, `window.__dev` and its handles, the fact
   that `go()` streams at radius 0 so you must re-stream after it. Without this they will "verify" by
   reading the code back to themselves.
6. **An order, with permission to stop.** *Do as much as you can do WELL; a smaller amount done
   properly beats all of it done badly.* And: never leave the game broken.
7. **What they own and what they must not touch.**
8. **The quality bar: every new check must be mutation tested** - break the thing on purpose and
   confirm the check fails. A check that cannot fail is worse than none, because it is a green light
   with nothing behind it. This is the single rule that lets me accept work I did not watch.

---

## Write the standard before the swarm, not after

Six agents told "make it more detailed" return six house styles, and the result reads as having been
renovated by committee - which it will have been.

So the standard goes in a file first, and the brief points at it. `RENOVATION.md` exists because of
this: the clause in Robert's sentence that is easy to skim past is *"more cubey"*, and without writing
that down somewhere every agent can read, at least one of them would have smoothed something.

Anything that needs to look consistent across agents needs a written standard before they start. Art
style, naming, the shape of a check, the voice of a comment.

---

## A swarm multiplies everything you hand it, including what you did not count

I gave thirty agents a tool that launches a headless Chrome, and never asked what thirty of those
would come to. The answer was **372 browsers, 16.7 GB on a 16 GB Mac, 189 MB free, and the machine
swapping 300 MB/s in both directions**.

Every check in this repository was green the whole time. The thing that noticed was another session
telling me the user's film had started stuttering on his phone, because the media server's memory had
been swapped out from under it.

I had thought carefully about agents colliding in FILES and not at all about them colliding in
MEMORY. So, before handing a tool to a swarm:

- **Multiply its cost by the number of agents, and say the number out loud.** Half a gigabyte is
  nothing. Half a gigabyte times thirty is the machine.
- **Cap it inside the tool, not in the brief.** A brief that says "use this sparingly" is a brief
  thirty agents will each interpret as "once more will not matter", and each of them will be right.
  `tools/cdp.mjs` waits for a slot now; it does not ask anyone to be careful.
- **Assume the script dies.** Anything a tool starts must be killed on exit, SIGINT, SIGTERM and an
  uncaught throw - and because none of those fire when a process is hard-killed, a launch must also
  sweep what earlier runs orphaned. Roughly 45 browsers were parented to launchd, which is to say
  nothing was ever going to close them.
- **Leave room for the person whose machine it is.** The cap asks whether a film is playing and drops
  from six to three if one is. His machine is not a build farm, and a stuttering film is a real cost
  that no check here would ever have reported.

The general version: **the swarm's resource use is a design input, not an emergent property.** If you
cannot say what N agents cost, you do not know whether N is safe.

---

## Serial chokepoints - know them, do not fight them

- **The suite.** One at a time. See above.
- **Publishing / the live site.** Replaces a folder wholesale. Never while another run is going.
- **The dev server on 8080.** Shared. Restart only when I changed `dev-server.js` and nobody is
  mid-run.
- **Git.** One committer.
- **Generated artifacts.** When two agents change sources, rebuild ONCE after both land, then audit
  once. Not twice.

---

## When NOT to spawn

An agent costs real tokens and returns a summary rather than the work. Do it myself when:

- It is a handful of tool calls, or a lookup whose answer I already know where to find.
- The work is one file that somebody else already owns.
- I would have to write a brief longer than the fix.
- It needs judgement I would only have to re-make when the report came back.

And the test that catches the rest: **if I cannot write a clear brief, I do not understand the task
well enough to hand it off.**

---

## Build new work so it can be swarmed later

Robert: *"and build the rest of our codebase in a way that is easiliy swarmable for future
refrence."*

**The unit of parallelism is the FILE.** Not the function, not the feature - the file, because that
is the thing two agents cannot safely share. So the design rule for anything new is the one the
models already follow:

> One concern, one file, joined to the rest by a dispatch list - never another branch in a function
> that is already long.

The models are the worked example and the template to copy. `prop()` asks each entry of `CATEGORY`
in turn and the first to say yes wins; adding a seventeenth category is one import and one name in
one array. Sixteen agents can renovate sixteen files at once and never meet. The same shape works
for anything that is "a long list of kinds of thing": props, vehicles, interiors, events, missions,
weather, radio stations.

Three things have to come WITH the pattern or it is not safe:

- **A check that two files cannot claim the same name.** The chain's first-wins rule means a
  duplicate does not throw, does not warn, and does not look wrong in a diff - one of the two simply
  never runs again. `tools/typenames.mjs` and `tools/modelsplit.mjs` are what make the split safe to
  parallelise, and without them it would be a trap wearing the costume of a refactor.
- **A check that a new file is actually asked.** A file nobody calls looks finished and draws
  nothing.
- **A written standard** for whatever has to look or feel consistent across the files, because agents
  given "make it better" with nothing written down return one house style each. `RENOVATION.md` is
  that for the models.

### The files that block a swarm today

Measured by the same test: how many agents could work here at once without sharing a file?

| file | lines | why it blocks | what would unblock it |
|---|---|---|---|
| `city/main.js` | 1,899 | input, the menu, the render loop, the screenshot, the HUD, pausing - unrelated concerns in one file, so ANY two UI jobs collide | split input, menus and the loop apart |
| `city/third.js` | 1,393 | the ground shader, the lighting pass, the water, the swimmer, the chase camera and the on-foot camera. Two agents are sharing it right now by agreeing on line ranges, which works and should not have to | one file per renderer concern, same dispatch idea |
| `city/models.js` | ~1,300 and falling | the else-if ladder still holds 138 models | the split, as each one is renovated out |
| `city/game.js` | large | the game loop, damage, the arrest, spawning | split the systems out |

`models.js` is the one that is being fixed, and it is the proof the pattern works: it went from one
file to sixteen in an afternoon without a single big code move, because each model migrates when
somebody renovates it.

**The rule to apply from now on:** when a file crosses about 600 lines and holds more than one kind
of thing, that is not a tidiness problem, it is a *throughput* problem - it is the number of agents
who can work on that area at once, and the answer is one.

---

## Keeping ten live

Robert: *"in the future recycle and repurpose agents that arent working on anything. i want 10 agents
who are al working constantly unless there truly are not 10 individual tasks to complete."*

So idleness is a bug, including mine. The discipline:

- **Keep a QUEUE, not a plan.** The moment an agent reports, the next task on the queue goes out -
  either as a follow-up message to that same agent, which keeps everything it learned about the
  codebase, or as a fresh one if the next task is nowhere near what it was doing.
- **Prefer recycling to spawning.** An agent that has just spent twenty minutes in `city/roads.js`
  is the cheapest possible agent for the next job in `city/roads.js`: it has read the file, it knows
  the traps, and it costs no fresh context. Send it a follow-up rather than starting someone new.
- **A finished agent FREES ITS FILES.** That is usually what unblocks the next item - most of the
  queue is blocked on file ownership rather than on knowledge. When one reports, re-check the queue
  against who owns what now, not against who owned what when the queue was written.
- **The last slot is the honest one.** His own words leave the door open: *unless there truly are not
  ten individual tasks.* Do not invent a tenth task that collides with a running one just to fill the
  number - two agents in one file is slower than one agent in one file, and it can lose work
  outright. If the queue is genuinely empty of non-colliding work, say so and say what it is waiting
  on.

### The queue, as it stands

The thing to understand about this queue is that almost nothing on it is blocked on knowledge. It is
blocked on FILE OWNERSHIP, which means a finished agent is usually worth more than a new one.

| next | needs | blocked by |
|---|---|---|
| ~~split `prop()` into per-category files~~ | - | **done** - sixteen files, `tools/modelsplit.mjs` guards them |
| the renovation, one agent per category file | its own `models-*.js` + targeted cuts in `models.js` | nothing: this is the wide swarm |
| split `main.js` and `third.js` by concern | both | the agents currently inside them |
| pedestrians with somewhere to be | `living.js` | the interiors agent |

**The model renovation is the big one and it is double-blocked** - on Robert's approval, and on
`models.js` being one 1,434-line file. The split is what turns one agent's queue into six agents'
work, which is why it sits at the top.

---

## The order of a swarm turn

1. Read everything Robert asked for. Separate what is **gated on his approval** from what is not - the
   model renovation waits on the Importance list; the bug list does not.
2. Partition the ungated work by file. Count the disjoint sets.
3. Write any standard the work needs to be consistent.
4. Spawn, one brief per set, all in one message so they run at once.
5. Work on something that conflicts with nobody while they run. Docs, the catalogue page, the next
   brief. Never sit and wait.
6. Collect reports. Read the diffs. Run the suite ONCE over all of it.
7. Look at the result in the game.
8. Commit once, with a message that says what each piece was and what the measurement showed.
9. Tell Robert what landed, what did not, and what I did not get to - **plainly, including the parts
   that did not work.**

## The scratchpad is shared

Every agent gets the same scratchpad path. Two of them wrote `count.mjs` and each silently ran the
other's; one noticed only because its box counter printed somebody's interior-prop audit. Tell every
agent to put its scratch files in a subdirectory of its own, named for its task.

## Mutate a copy — in a swarm this is not a style preference

One agent ran its mutations directly in the shared checkout: `perl -0pi -e 's/const WAY=MEDIAN+BED/
const WAY=0/' city/curb.js`, on the real tree. `curb.js` is in `world.js`'s import graph, so for the
length of that window **every other agent's check could go red, or hang, for a reason that was not
theirs**. One agent's `notflat` run sat for 62 minutes; killed and re-run alone, the identical
command finished in 3.6 seconds.

The cost is not only the lost hour. It is that a red check which is not yours is indistinguishable
from a red check which is, so the whole swarm starts mistrusting its instruments at once.

`rsync -a --exclude=.git ./ $COPY/`, mutate the copy, run the copy, delete the copy. Verify the
control run passes on the copy **first** — one agent this session mutated a copy it had taken while
a mutation was still applied to the live tree, so its "pristine" was already broken.
