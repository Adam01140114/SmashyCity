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

## Two failures from the twenty-agent geography swarm

Both are mine as coordinator, not the agents'. Read these before running a swarm this size again.

### The file partition did not hold, and it cost real work

One agent was told it owned `city/terrain.js` outright. **Four agents edited that file while it held
it** — hydrology, the airport, rail and the alignment earthworks all added code to `height()` and
`under()`. It discovered this only when it went to write its final version and found the file was no
longer what it had left. It ported its work onto theirs rather than overwriting, which was the right
call, and then **dropped two of its own measured improvements rather than fight** — including a
relief-aware shore width it had already proven cut road over 20% gradient from 6.9% of samples to
3.7%, better than the baseline, because the steepest tarmac in this world has always been a shore
bank.

That work is gone unless someone goes and gets it out of a scratchpad.

**Why it happened:** I partitioned by file, but `terrain.js` is not a file, it is an interface. Six
different jobs all legitimately needed to add a term to the same two functions. Naming an owner does
not change that; it just means five agents each make a small edit they correctly believe is in scope.

**What to do instead:** when several jobs must all contribute to one function, do not give that file
an owner and hope. Either serialise those jobs, or define the extension point FIRST — one place where
each contributor's term is registered — so that five agents adding five terms is five independent
edits in five places rather than five edits to one line.

### The swarm ate the machine, and then nobody could measure anything

> **The rules this section argues for are now ENFORCED, and they live in
> [`MACHINE.md`](MACHINE.md).** `tools/suite.sh` holds a lock and refuses a second run; every check
> it runs has a watchdog and a check that is killed is reported as `TIMED OUT - nothing was
> asserted`, kept separate from the failures; and `node tools/reap.mjs` finds orphaned checks by age
> and stops them. Read MACHINE.md for what to do; read on here for how it felt when none of that
> existed, which is the part that makes anyone believe it.

At its worst: **load average 158, 120 concurrent `node tools/*` processes, eleven simultaneous runs of
`notflat.mjs`** (a 3–5 minute check, each run taking over an hour under that load).

What that cost, in the agents' own words:
- *"`notflat` is currently unobtainable."*
- *"SWARM.md's 'never block on the suite' has become 'nobody can run anything'."*
- An agent measured a **stubbed-out build coming back faster than the real one** — the signature of
  pure noise, and a result that would have been believed if it had happened to fall the other way.
- Another measured generation at **25–670x** the recorded baseline and correctly threw the number away.
- Headless pages stopped loading inside their 40 s readiness window, so **several agents produced no
  screenshots at all** — on an update whose entire deliverable is visual.
- One screenshot that did get taken was **a photograph of Chrome's "This site can't be reached" page**,
  because the agent's static server had died and `look.mjs` treats an error page as "loaded".

**The rule that was missing:** a swarm needs a budget for the shared machine, not just for the shared
files. Expensive sweep checks are a contended resource exactly like a file is. Tell agents to run the
cheap check that catches a broken tree (`parses`), make their change, and **hand back with the
regression list marked "not run"** — then verify centrally, once, serially, when the machine is quiet.
An honest unverified list is worth more than a green light nobody watched finish.

And when timing matters under load, **count operations instead of timing them**. The agent that
diagnosed a 5x generation cost did it by counting lattice hashes per height sample (15.3 -> 76.6 ->
16.6 after a one-cell memo). That number is machine-independent and was right, while every wall-clock
measurement taken the same evening was worthless.

### Never kill by name pattern in a shared swarm — and that includes the coordinator

An agent stopped its own runaway sweeps with `pkill -f "tools/sizes.mjs"`, and the same for
`notflat`, `connected` and `rail`. That pattern matches **every agent's** run of those checks, not
just its own: four `sizes.mjs` processes were alive and it killed all four. It reported this
unprompted, which is the only reason anyone knows.

**The coordinator did it first and did not notice.** To bring the machine back from load 158 I killed
the duplicate `notflat`, `throughrock` and `swell` processes by matching their names and keeping one
of each — which means some of the "FAIL, no assertion text" rows that came back in the next hour of
reports were mine, and at least one agent spent time investigating a failure I had caused.

The cost is not the lost run. It is that **a killed process and a real failure look identical** — a
non-zero exit with no assertion text under it — so every phantom spends somebody's time, and worse,
it teaches the swarm to discount red lights.

Kill by the recorded PID of the process you started. If you must sweep by name, say so immediately
and loudly to everyone, the way that agent did, so the phantoms can be discounted rather than chased.

## The coordinator relaying a number is how a wrong number gets authority

In the geography triage swarm I passed measurements between agents in their briefs - it is the single
most useful thing a coordinator does, because it saves each agent the hours the last one spent. But I
passed them on **as fact**, in my own voice, and three of them were wrong:

| what I relayed | what it actually was | who caught it |
|---|---|---|
| "the 392 m corridor is pre-existing - 340 m on the untouched tree" | the frozen tree carries **11.0 m** over that same stretch; the overhaul made it | the coast agent, with one height profile on both trees |
| "the 339 m level run is inland, nowhere near the coast" | **67 m** from the bay channel - a shore road in all but name | the leftovers agent |
| "the 55.79% Fernwood step is identical on the pre-overhaul tree" | **9.14%** before, 55.80% after - the seventh site of a known bug, unlisted | the grain agent |
| "lower SINK to pay for the grain floor" | SINK is where in 0..1 the surrounding land sits, so **lowering it raises the mean** - it had to go up | the grain agent |

Each one came from a real agent's real report, and each was relayed because it was plausible and
saved work. The damage is not that a number was wrong - agents are wrong all day and catch each
other. The damage is that **a number in the coordinator's brief arrives with the coordinator's
authority**, and an agent that has been told something is settled spends its scepticism elsewhere.
The 392 m one was relayed twice before anyone checked it, and the check took a minute.

What to do instead, and it costs almost nothing:

- **Attribute every relayed number to the agent that measured it, in the brief**, and say so plainly:
  *"another agent measured X - verify it yourself, several reports today have corrected each other."*
  Every brief in the second half of that swarm said this, and agents duly refuted four more claims.
- **Verify anything load-bearing yourself before relaying it.** A "before" figure on a frozen
  checkout is two minutes of work. I wrote one 25-line script, pointed it at both trees, and settled
  a disagreement that had already cost three agents' time - and later settled two disputed cliffs the
  same way, finding both already fixed. One script, reusable, pointed at a repo root.
- **A claim of the form "this is pre-existing" is the one to distrust most**, because it is the claim
  that makes everyone stop looking. Three of the four above were that claim. Ask for the profile on
  both trees, not the conclusion.
- **Never relay the direction of a knob you have not read.** The SINK one was not a measurement at
  all; it was me inferring which way a constant pointed from its name.

The general rule: **a coordinator's brief should carry provenance, not just numbers.** "Agent X
measured 4.2 m on bf4cde1 with the check's own section 2" survives being wrong. "It was 4.2 m" does
not - it just becomes the next agent's premise.

### Five more ways the machine costs you a result, all measured in one session

The section above has the budget rule. These are the traps *inside* it — every one of them cost me a
measurement on a run at load average 100–142 on a 10-core machine, where a node check got 2.8–4.4%
of a core and a 90-second check took eight to twenty minutes.

- **A foreground `sleep` does not wait.** The harness moves a command to the background at 180 s, so
  "sleep 890, then poll" actually polls every three minutes and burns a turn doing it. For an hour I
  read that as *the job is stuck* when it was merely starved, and nearly killed a healthy run over
  it. Block on the thing instead and let the completion notification wake you:
  `while pgrep -f "<your own absolute path>" >/dev/null; do sleep 20; done; cat <log>`.
- **Diagnostics are expensive too.** `ps aux` took **over 120 seconds** at load 120 and `uptime`
  reported a clock three minutes stale. Polling the machine to find out why it is slow is part of
  why it is slow. One check, then wait.
- **`rsync` of the shared tree is not atomic, and a corrupt copy fails exactly like a real failure.**
  Two of my mutation rounds were void: one copied a `world.js` another agent had mid-edit (duplicate
  `const`), one a tree with `city/foot.js` missing, because files were being rewritten under the
  copy. Both came back *"RED, no assertion text"* — **the same signature as a killed process**, which
  the section above warns teaches the swarm to discount red lights. So: `--exclude` what you do not
  need, `test -f` every file you are about to mutate, retry the copy, and **run the control on the
  copy before any mutation** — "mutate a copy" is not enough advice if the copy itself can be broken.
  Report a mutation whose control did not go green as *unrun*, never as red.
- **Iterate on a cut-down harness, not the whole check.** A ten-mutation sweep of a 90-second check
  did not finish in ninety minutes. A 40-line harness holding the same two behavioural asserts, with
  the same thresholds, ran the whole sweep. Say in the harness that the thresholds are identical, so
  the next reader can see it is a cheaper instrument and not a lowered bar.
- **A before/after is worthless if the world moved between the halves.** The ground at one point read
  34.71 m and 30.94 m in two runs minutes apart, because another agent was reshaping the height
  field — not because of anything I changed. Shoot or measure both halves back to back, and **print a
  witness in each** (`look.mjs` already prints `groundM`): without it a reader cannot tell your
  before/after from somebody else's terrain edit. Of my four pairs only the one whose two runs agree
  on `groundM` is worth showing, and the report says which.

---

## A copy is stale in its IMPORTS long before it looks stale

I nearly reported a catastrophic bug in my own cache because of this, so it is worth the paragraph.

To prove a cache changed nothing I compared the live `terrain.js` against a cache-free twin of it. The
twin came back **19,971 of 20,280 samples different, worst 13.8 m** - which reads as a cache handing
back the wrong cell, the worst thing it could do. It was not. The twin had been generated hours
earlier from a copy of the tree, and its `import` lines had been rewritten to resolve into that copy.
`terrain.js` had not changed in any way I cared about - **its own profile line was character-for-character
identical, which is what made the diff so convincing** - but `hydrology.js`, `airport.js` and
`scenic.js` had all been edited by other agents in the meantime, and one of those edits moves ground
by metres. I was diffing two different worlds and reading it as a cache fault.

Rebuilt from the live file, the same check reported 0 of 20,280 in three sampling orders.

So: **a generated twin is only valid against the tree it was generated from, and in a swarm that tree
is a few minutes old.** Regenerate it in the same command that uses it, never reuse one from earlier
in the session, and when a comparison comes back wildly wrong, check that both sides are the same
world before you believe it is a bug. Comparing the file you edited is not enough - what it imports
is part of the measurement.

## Keeping the Mac usable, measured

Written after a night where the load average sat between 120 and 170 with sixteen agents on a 16 GB
Mac, free memory was 101 MB, swap was 9.6 GB, and **nothing anybody started finished**. A check that
takes 3.6 seconds alone took an hour. Every one of the rules below cost something that night, and the
first four are about the agents, not the machine.

**Eight agents were running `notflat` at the same time.** That is the single biggest thing that
happened. `notflat` is a four-minute check; eight of them on ten cores is thirty-two minutes of work
and a machine that can do nothing else, and because each one is slow the agents running them conclude
they need to start another. Same for `perf.mjs` and anything that opens a browser.

**And the feedback loop that makes it exponential rather than linear.** A census of what was running
one hour in, by `ps -eo command | grep "[n]ode tools/" | awk '{print $2}' | sort | uniq -c | sort -rn`:

    5 tools/sizes.mjs      4 tools/squad.mjs     4 tools/solar.mjs
    4 tools/sailboat.mjs   4 tools/roadplan.mjs  3 tools/underground.mjs

Five copies of the same check, started 55 minutes apart and all still going. Nobody decided to run
`sizes` five times. Each copy was started because the previous one had not finished — and it had not
finished because of the copies. That is the whole mechanism: **contention looks exactly like a hang,
and the natural response to a hang makes the contention worse.** So when a check is taking far longer
than it should, the first move is `ps`, never a re-run. If yours is already in there, you are waiting
on it whether you like it or not.

- **Before starting a check that takes minutes, look.** `ps -eo pid,etime,command | grep "[n]ode
  tools/"` costs nothing and tells you whether four other people are already running the thing you are
  about to run. If one is already in flight, its answer is about the same tree yours is: wait for the
  manager to relay it rather than starting a ninth.
- **One slow thing at a time, per agent.** Not one per task you have thought of. If you have three
  checks to run, chain them in ONE command with `&&` and let them go serially. Three background jobs
  from one agent is that agent behaving like three.
- **Kill your own duplicates the moment they are superseded.** I had a spectrum run and a ride A/B
  still burning cores after other runs had already answered both questions. `pkill -f` on *your own*
  script name, never on a bare tool name that would take someone else's run with it.
- **Polling is a process.** Every `sleep 120; cat file` is a shell. Waiting on four things with four
  pollers is four more processes on a machine that already cannot breathe. One `until` loop that waits
  for all of them, or `run_in_background` and the notification, costs one.

**And then the half that is about the measurement rather than the machine:**

- **Ask the question of the cheapest thing that can answer it.** An identity check comparing two
  height fields went through `height()` and took 22 minutes; `height()` drags in `alignment.js`'s
  16-iteration `logical()` solve at 190 microseconds a call, which has nothing to do with the question.
  The same check through `under()` with `e` given answers in seconds. Before you start a long run, ask
  which layer actually contains the thing you are testing.
- **A measurement that needs no machine beats one that does.** The question "how much did my change
  cost world generation" was unanswerable by `perf.mjs` all night - it kept declaring its own CPU probe
  UNUSABLE at 55% spread, correctly. Counting lattice hashes settled it exactly, in a second, and was
  immune to the load. Where a cost is arithmetic, count the arithmetic.
- **A number you cannot trust is worse than no number**, because you will act on it. Timings taken at
  load 150 with 9 GB of swap are not slow versions of the right answer; normalising by a CPU probe
  cancels CPU share and does nothing about memory pressure. `PERFORMANCE.md` says this; believe it.

**What the machine should be able to do while you work:** `tools/cdp.mjs` caps browsers at six and
drops to three if a film is playing, which is right, but six browsers plus sixteen `node` processes is
still the whole Mac. The cap that is missing is on the long CPU-bound checks, and until something
enforces it the discipline above is what stands in for it. It is somebody's actual computer.
