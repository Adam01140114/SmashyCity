# The machine

**One Mac. One dev server. One set of generated artifacts. Up to fifty agents.**

This file is about the shared computer rather than the game. It exists because on
2026-12-24 a swarm brought this Mac to a load average of 42, three agents stalled
in a row at their 600-second watchdogs, Chrome stopped launching at all, and the
cause turned out to be **36 check processes that had been hung for between five
and twenty-three hours** — orphans of agents that had finished long before.

Half of every `node` process on the machine was dead work. Nobody noticed,
because a hung check looks exactly like a slow one.

> **This is the enforcement; [`SWARM.md`](SWARM.md) § "The swarm ate the machine" is the evidence.**
> That section records the worse episode — load average 158, 120 concurrent checks, *eleven
> simultaneous runs of one 4-minute check*, and an agent measuring a stubbed-out build coming back
> **faster** than the real one. Read it when you are tempted to think a rule here is excessive.
> It also holds traps measured at load 100–142 that this file does not repeat: a foreground `sleep`
> does not wait (the harness backgrounds a command at 180 s), `ps aux` took over two minutes and
> `uptime` was three minutes stale, and **an `rsync` of the shared tree is not atomic while other
> agents are writing to it** — a corrupt copy fails exactly like a real failure, so run the control
> on the copy first and report a mutation whose control did not go green as *unrun*, never as red.
> And: **a before/after is worthless if the world moved between the halves.** Print a ground-height
> and region witness in every shot, or take the "before" from `git archive HEAD` rather than from
> memory.

---

## The one-paragraph version

Nothing in this repository times out. A check that waits on something which never
arrives does not fail — it burns a core until a human looks. Checks are launched
in parallel, by many agents, and nothing reaps them. So the default behaviour of
this repo, left alone, is to accumulate dead processes until the machine stops
being able to do work. **Every rule below is a consequence of that one fact.**

Two layers are exceptions since 2026-12-25: **every DevTools call in
`tools/cdp.mjs` now times out**, so a wedged browser rejects instead of waiting
for ever, and **the five slowest pure-node sweeps now carry a budget of their
own** (`tools/deadline.mjs`). The sentence above still holds for everything else.

### …and the correction, because the paragraph above was read too widely

**The 36 of 2026-12-24 were not one fault and this file used to imply they were.**
Only *one* of the processes anybody named — a `perf.mjs` — drives a browser at
all. `acoustics` (six copies), `discovery` (23 h), `midnight` (22 h), `metro`
(seven copies), `wildlife` and `kestrel` never import `cdp.mjs`, so the
library-level timeout at the end of this file could not have bounded a single one
of them, and neither could anything else that was done that night. Diagnosing them
was a separate job; **[What the 36 actually were](#what-the-36-actually-were)**,
below the cost table, is what it found and — the part that matters more — what it
could not find out.

---

## The rules

### 1. One suite at a time, and the coordinator runs it

`tools/suite.sh` begins by clearing its own output directory and writes its
failing list there. Two runs at once therefore **wipe and interleave each
other's logs**, and every failing list read off one is a mixture of several
runs. This is not theoretical: a check was reported broken off such a list while
passing perfectly on its own, and that cost a round of triage.

It also costs about `_NPROCESSORS_ONLN` cores per run. Five concurrent suites
were measured. Five suites is not five times the information; it is one suite's
information, scrambled, at five times the price.

**Enforced:** `suite.sh` now takes a lock (`tools/.out/suite.lock`) and refuses
to start when another run holds it, naming the PID and age of the run in
progress. `SUITE_FORCE=1` overrides it for the rare case where the lock is stale
and you have checked.

**So:** an agent runs `node tools/<name>.mjs` for the checks that bear on its own
change, one at a time, and quotes them. The coordinator runs the full suite
centrally, once, when the machine is quiet, as the gate before a commit.

### 2. Every check that waits must carry its own watchdog

`timeout` does not exist on this Mac and neither does `gtimeout`. You cannot wrap
a check from outside. `tools/cdp.mjs` used to time nothing out, so a
`Runtime.evaluate` whose reply never came waited for ever — one agent sat asleep
for fifteen minutes on a reply that never arrived, while Chrome used 1.09 seconds
of CPU and never ran the page. **That particular hole is closed** (see the end of
this file): each call now rejects at its ceiling.

**This rule is unchanged by that.** The guard bounds a *call*; it does not bound a
*check*. A check that loops over calls which all answer, or that waits on anything
other than the browser, hangs exactly as before — and the guard cannot tell a
wedged renderer from a saturated one, which is why the thing it throws says
"nothing was asserted" rather than naming a fault.

**A watchdog that fires has not found a bug.** It must say **"nothing was
asserted"**, name the phase it died in, and exit non-zero. It must *not* print a
failure message, because a failure message means "I looked and the code is
wrong", and that is a different sentence. Conflating the two is how a check
starts lying — and this repo has a long incident log of checks that passed while
watching nothing.

`tools/thumbreach.mjs` has a nine-minute watchdog built the right way **for a check
that awaits a browser.** Copy it for one of those and for nothing else.

**It does not work in a pure-node sweep, and this line used to say it did.** A sweep
is one synchronous stretch of JavaScript; the event loop does not turn until it ends,
so a `setTimeout` set before it waits in the queue behind the thing it was meant to
interrupt. Measured: a 10-second timer before a 60-second synchronous loop printed at
**60.01 s**. For a sweep use `tools/deadline.mjs`, which puts the check on a worker
thread and keeps the clock on the empty main thread — see
[What the 36 actually were](#what-the-36-actually-were).

**And set the ceiling from a measurement, not from a comment.** The first version of this watchdog
used 600 s, which looked generous against `suite.sh`'s own header claiming the slowest check in the
repo was **43 seconds**. That figure had gone stale by a factor of eighteen. `wildlife.mjs` takes
**12 min 57 s** alone on a quiet machine (604 s of CPU) and `kestrel.mjs` **7 min 08 s** — so the
first central run killed two perfectly honest checks. The watchdog behaved correctly and said
*nothing was asserted*; the number was simply wrong.

The ceiling is 1200 s now, twice the slowest real check, and the cost of that is worth naming
rather than hiding: **a genuinely hung check now burns a core for twenty minutes instead of ten
before anything takes it.** The reaper's threshold moved from 25 to 45 minutes for the same reason —
at a cap of 3 with other work about, `wildlife` can legitimately exceed 25 minutes, and a reaper
that kills it is the loop that creates the pile.

**Enforced:** `suite.sh` now kills any individual check that exceeds
`SUITE_LIMIT` seconds (default 600) and records it in the report as
`TIMED OUT — nothing was asserted`, distinct from a failure.

### 3. Reap before you run, and kill your own by PID

**Enforced:** `suite.sh` calls `node tools/reap.mjs --kill` before it starts, so
every full run clears the orphans first.

By hand, any time the machine feels slow:

```bash
node tools/reap.mjs
```

That lists every `tools/*.mjs` process older than the threshold with its age, and
changes nothing. To stop them:

```bash
node tools/reap.mjs --kill
```

**Never kill by name pattern while other agents are live.** That has already been
done once here and it killed live agents' checks mid-run, producing a page of
"FAILED with no assertion text" reports that are indistinguishable from real
failures and cost a round to untangle. `reap.mjs` only ever selects by age, never
by name, and defaults to a threshold far above the slowest honest check.

~~The slowest legitimate check in this repo is `wildlife.mjs` at 43 seconds. The
whole suite run serially is 299 seconds. **Anything that has been running for more
than a few minutes is hung, not busy.**~~ **Struck out: every figure in that
sentence is the stale one this file warns about two paragraphs below, and the
conclusion drawn from it is wrong.** `wildlife.mjs` is **637 s** measured on
2026-12-25 at load 5–6, `kestrel.mjs` **451 s** and `acoustics.mjs` **242 s**. A
check running for ten minutes is very probably busy. The default threshold is 45
minutes, which is a little over four times the slowest honest check — not
thirty-five times, and not a margin to be trimmed.

If you start something long, record its PID and stop that PID when you are done.

**`ps` FIRST, NEVER A RE-RUN — and age alone is not enough.** The threshold finds orphans, but a
*lone* old check may be a real run being **starved**: at load 38 a 43-second check can take half an
hour. Killing it means somebody starts it again, and that is exactly how the pile forms. An agent's
census put it best: five copies of one check, started 55 minutes apart, all still running — *nobody
chose to run it five times*. Each was started because the previous had not finished, and it had not
finished because of the others. **Contention is indistinguishable from a hang, and the natural
response to a hang makes it worse.**

So the reliable signal is the **duplicate signature**: a check running more than once is contention
and safe to thin; a check running once may be honest work being squeezed. `reap.mjs` labels every
candidate `(N copies - contention)` or `(only copy - may be starved, not hung)`, and
`--duplicates` acts only on the former. This is not hypothetical — on 2026-12-24 the 25-minute
default would have killed a legitimate `notflat.mjs` at 27 minutes, which was the coordinator's own
gate before a push.

### 3a. A mutation test can HANG instead of going red, and that is a bug in the check

The most expensive single process found on 2026-12-24 was not an orphan at all. An agent's mutation
set a derived constant to `0`, a sampling step became `Math.ceil(dist/0)` — **Infinity** — and
`metro.mjs` spun at full tilt. Seven copies of it were live at once, the oldest at 2 h 39 m, because
each new attempt was started while the last was still burning a core.

**Tying a sampling step to the very constant you intend to mutate turns a mutation test into a hang
rather than a red light.** Decouple them. A mutation that hangs tells you nothing, costs a core, and
— worst of all — looks exactly like a check that is merely slow.

The agent then stopped it with `pkill -f "tools/metro.mjs"`, twice, and said so itself: **that
pattern matches every agent's metro run, not just its own.** It checked afterwards and found no sign
it had cost anyone a run, but it could not have known at the time. Kill by PID or by the harness
task id. Never by a command-name pattern on a shared checkout.

### 3b. `tools/.out/suite/failed` is an APPEND log, not current state

It is written to as each check fails and never cleared within a run. A list read out of it mid-run,
or out of a run that has been going for hours against a tree many agents are editing, is a history
of everything that has ever failed in that run — not a verdict on the tree as it stands now. Checks
named in a nine-hour-old `failed` were re-run individually and passed.

**Read the report, not the ledger, and only from a run that finished.**

### 3c. This Mac is not ours alone — the concurrency cap

On 2026-12-24 about **46 `node tools/*.mjs` programs started at once**, held roughly **13.6 GB**
between them, and took the machine to load 40–60 with swap nearly full — **9.8 of 10 GB**. Another
application running on this Mac, BogoFlix, was in use: its searches took over four minutes to open
a page and a recording ran at about **six frames a second**. Its session asked us to cap ourselves
and its user agreed.

So the cap is in the runner, not in anyone's memory (`tools/budget.sh`):

| | at once |
|---|---|
| BogoFlix in use — a player on `127.0.0.1:7777`, or a room on `127.0.0.1:8766` | **3** |
| otherwise | **6** |

and **nothing starts at all** while swap in use is over 6 GB or free memory is under 10%.

Two details that matter more than the numbers:

- **It is re-checked before every single program, not once per batch.** Memory pressure changes
  while a run is going; a batch-level check would have waved all 46 through on the strength of how
  the machine looked before the first one started.
- **The wait is bounded.** After 20 minutes it proceeds anyway with a loud line saying so and
  telling you to treat any timing from that run as worthless. An unbounded wait would be a *new*
  way to hang for ever, which is the exact failure the rest of this file exists to stop.

`sh tools/budget.sh why` prints what the machine looks like right now, and the suite prints it as
its first line.

### 4. Headless Chrome is the expensive one

`look.mjs` and anything built on `cdp.mjs` launches a browser. The suite used to
run `look.mjs` with no arguments, which launched a headless Chrome every run;
that is why a tool declares itself with the word `TOOL` in one of its first three
lines and the suite skips it.

At load 40, Chrome does not merely run slowly — **it fails to start**, and
`busted.mjs` reported `Error: chrome did not start`. A browser check taken at
high load is not a slow measurement, it is a meaningless one.

**So:** take any browser measurement, and any timing measurement at all, when
`uptime` shows the load has come down — and **state the load average you measured
at**. A frame time or a wall-clock duration quoted without the machine's load is
a number nobody can use, and reporting one as fact is the kind of claim this
project does not make.

### 5. Do not measure while a build runs

Publishing replaces a live folder wholesale and a suite saturates every core. Any
timing taken alongside either is noise. If you must, say so in the report.

### 6. Scratch copies exclude the screenshots

```bash
rsync -a --exclude=.git --exclude='tools/.out' ./ "$SCRATCH"/
```

`tools/.out` is 496 MB of accumulated screenshots. Without that second exclude
every mutation test copies half a gigabyte; with it the copy is 10 MB. Several
agents making copies all day is the difference between a few seconds and several
minutes of disk each time.

### 7. Watch the ceiling, not the floor

`uptime` before a long run and after it. This Mac has far fewer cores than the
load averages seen on 2026-12-24, and a load average above the core count means
work is queueing rather than running — every agent gets slower together, and the
first symptom is agents stalling at their watchdogs, which looks like a bug in
the agent rather than a shortage of CPU.

---

## What this cost, so the next agent believes it

| | |
|---|---|
| Hung processes found | 36, aged 5 h to 23 h |
| `acoustics.mjs` instances | 6, concurrent |
| `metro.mjs` instances | 7, oldest 2 h 39 m |
| Load average at the worst | 42 |
| Load after reaping 36 by PID | 13.6 |
| Agents stalled at their 600 s watchdog | 3, consecutively |
| Concurrent full suites | 5, oldest 2 h 25 m |
| Checks a concurrent suite can trust | none — the logs are interleaved |

---

## What the 36 actually were

Three accounts of that night have been written in this repo and all three were too
tidy. The first said *"nothing here times out"* in a way everybody read as a
`cdp.mjs` story. The second, in `PROGRESS-LOOP.md`, says in so many words that the
root cause *"was one line of library code"*. `tools/reap.mjs`'s own header repeats
it. **Only one of the processes anybody named drives a browser.** This section is
what measuring them found, and it does not resolve into one sentence.

### Measured, one at a time, 2026-12-25, load average 4.9–8.2

Each run was sampled through node's own inspector — `node --inspect=<port> <check>`,
then `Debugger.pause`, which interrupts a spinning JS loop and names the function
and line. **That is how you tell spinning from slow, and it takes minutes.** Do not
run one of these and wait: waiting is what made the pile.

| check | wall | CPU | where the samples put it | verdict |
|---|---|---|---|---|
| `midnight.mjs` | **12.2 s** | ≈ wall, 90–95% | advancing through 64 worlds | terminates — and is FAST |
| `discovery.mjs` | **17.4 s** | ≈ wall | advancing through 250 seeds | terminates — and is FAST |
| `acoustics.mjs` | **242.2 s** | 3 m 45 s at 89–91% | `generate → vergeIn → wants → vista → ground`, moving | terminates; honestly slow; ~1 GB resident |
| `kestrel.mjs` | **450.9 s** | ≈ wall, 94% | `generate → stuntsIn → spaced → cellBest → ground`, moving | terminates; honestly slow (MACHINE.md's 7 m 08 s was right) |
| `wildlife.mjs` | **637.4 s** | ≈ wall, 93% | same stunt-placement path, moving | terminates; honestly slow; the slowest check here |

**CPU ≈ wall in every row.** None of them was starving; all of them were doing work.
And none was ever pinned on one spot across repeated samples.

### The part that breaks every tidy story

The same two checks were run against the tree **as it stood the night the pile
formed** (`git archive bf4cde1`, 2026-12-23 22:25, which was HEAD for the first
half of the window those processes were started in):

| | on `bf4cde1` | on `8b3660a` | today |
|---|---|---|---|
| `discovery.mjs` | **2.0 s** | 17.5 s | 17.4 s |
| `midnight.mjs` | **2.7 s** | 9.9 s | 12.2 s |

So the `discovery.mjs` found at **23 hours** was a *two-second* check, and the
`midnight.mjs` found at **22 hours** was a *three-second* one. That is a factor of
roughly **forty thousand**. The worst contention ever measured on this Mac —
`SWARM.md`, load 158, eleven concurrent copies — stretched a 3–5 minute check to
"over an hour", twelve to twenty times. **Contention is not within four orders of
magnitude of explaining those two.** Something genuinely did not terminate.

(The 6–8x step between `bf4cde1` and `8b3660a` is real and is the landscape
overhaul plus stunt placement asking the ground many more questions per chunk. It
is the honest cost of the world, not a fault.)

### So, honestly, in three parts

1. **The duplicates are explained, and not by any bug.** `acoustics` honestly takes
   four minutes and `wildlife` ten. **This harness backgrounds a foreground command
   at 120–180 s.** So a check that honestly runs for minutes *never returns to the
   agent that started it*: the agent gets no result, cannot tell slow from hung, and
   starts it again. `reap.mjs`'s own header already says it — *nobody chose to run it
   five times* — without naming the mechanism. Six copies of a four-minute check at
   ~1 GB each is ~6 GB of the 13.6 GB that filled this Mac. `metro`'s seven had the
   extra cause in rule 3a on top.
2. **The long singletons are NOT explained, and the evidence to explain them is
   gone.** `discovery` at 23 h with 1,133 minutes of CPU burnt was *spinning* — a
   starved process accumulates little CPU. But both committed states on either side
   of that window terminate in seconds, the working tree of the moment (several
   agents mid-swarm, uncommitted) cannot be recovered, and the raw `ps` census was
   never saved. The shape rule 3a describes — an agent's own mutation turning a check
   into a spin — fits, and so does a half-written module being imported mid-edit from
   the shared checkout. **Neither can be shown, so neither is claimed here.**
3. **One of the 36 — the `perf.mjs` — is the one the `cdp.mjs` fix genuinely bounds.**
   One of thirty-six.

### The latent `Math.ceil(dist/0)` family, swept

Rule 3a's shape was grepped for across `city/` and `tools/`. Nothing is reachable
from any seed or world state; what exists is reachable only by a deliberate
mutation, which is the point of rule 3a:

- `city/distance.js:167` — `R=Math.ceil(far/B)`, used directly as a loop bound. Set
  the chunk size `B` to 0 and that loop never ends. **The one unguarded member.**
- `city/relief.js:180` — the same shape, already bounded by `count<24`. Safe.
- `city/rail.js:123` — `pad=Math.ceil(3*sigma/step)*step` with `step` 0 gives `NaN`,
  which throws on the `Float64Array` rather than spinning. An answer, not a hang.
- `city/routes.js:72` — `k+=sign` is already written `Math.sign(...)||1`. Safe.
- `city/roadtrip.js:115` — `for(let j=lo;j!==hi;j+=step)`, the loop that misses its
  exit if the step ever stops dividing the gap. Safe today (indices, step ±1) and
  worth not copying.

None of these was changed. A clamp would turn a mutation's hang into a silent wrong
answer, which is worse; **the general protection is the budget below, which bounds
every such site at once, including the ones this sweep did not find** (`no-hard-coding`).

**And generation itself was fuzzed, since every one of these checks is mostly
`generate()`.** 6,864 chunks timed individually, scattered across 572 seeds and a
140 x 900 chunk window: median **18 ms**, p99 **116 ms**, worst **258 ms** (seed
2059, chunk −68,140). **Nothing took over a second.** There is no seed or chunk in
that sample on which generation fails to terminate. (A useful by-product: those
figures are ~6x a sweep's 2.8 ms a chunk, because a sweep walks neighbours and hits
the memos in `terrain.js` while random access misses every one. A per-chunk cost
measured by jumping about is not the cost a sweep pays.)

### What was actually built: a budget a pure-node sweep can enforce

`tools/deadline.mjs`, wired into all five checks above. Two things in it are worth
knowing before writing another check:

- **A `setTimeout` watchdog CANNOT guard a sweep, and this file used to tell you to
  copy one.** Rule 2 says to copy `tools/thumbreach.mjs`. Copy it into `acoustics.mjs`
  and it will never fire: a sweep is one synchronous stretch of JavaScript, the event
  loop does not turn until it ends, and the timer waits in the queue behind the very
  thing it was meant to interrupt. Measured here, node v25.6.1: a 10-second timer set
  before a 60-second synchronous loop printed at **60.01 s**. A browser check gets
  away with a timer only because it awaits the browser between steps. **That is
  probably why none of these checks ever had a watchdog — the advice on offer did not
  work, and would have looked like it did.**
- **So the check runs on a worker thread and the empty main thread holds the clock.**
  An empty main thread still turns its loop, and `worker.terminate()` stops a thread
  spinning in `for(;;){}` through the same V8 interrupt that lets DevTools pause an
  infinite loop — measured, terminated at **5.00 s** of a 5-second budget. A budget
  checked *inside* the loop would only fire between iterations and would have been
  blind to exactly the `metro` failure in rule 3a. It is still **one process**: worker
  threads live inside the process that made them, so `ps`, `reap.mjs` and
  `budget.sh` see what they always saw.
- A fired budget prints **NOTHING WAS ASSERTED**, names how far it got (read out of
  shared memory, so the position is the one it died at), prints the load average, and
  **exits 3**. `tools/run-one.sh` now files a 3 under `timedout` beside the 137 of its
  own SIGKILL, so the suite reports it as TIMED OUT and never as a failure.
- Budgets: `midnight` 300 s, `discovery` 300 s, `acoustics` 1000 s, `kestrel` 1800 s,
  `wildlife` 2400 s — about four times each measured runtime, floored at 300 s and
  kept under the 45 minutes at which `reap.mjs` would collect them, so the check gets
  to say what it got through before anything kills it silently. `SWEEP_BUDGET=<secs>`
  raises one on purpose for a deliberate long run on a quiet machine.

**The cost, named rather than hidden:** four times is not generous against load 158,
so under that kind of contention these will fire on honest work. That is a re-run,
and a re-run started because the last one had not finished is how the pile forms —
except that a budget **exits**. One extra live process is not an accumulating pile,
and seventeen minutes ending in an honest *nothing was asserted* beats twenty-three
hours ending in nothing at all.

### What is NOT budgeted yet, named so it is a gap and not a surprise

Five checks carry a budget. **Twenty-five more in `tools/` have the same shape** — a
nested sweep three hundred chunks deep or more, pure node, no watchdog of any kind:

> `canal` `chocolate` `cockpit` `composition` `dolphins` `ducks` `frontier` `hearth`
> `hills` `horses` `icefishing` `lavabank` `obsidian` `rail` `reef` `riverside`
> `sailboat` `scale` `searchlight` `sizes` `solar` `squad` `tulips` `tumbleweed`
> `verge`

Wiring one is two lines. **Setting its number is the work**, and it must not be
guessed: this file has set a ceiling from a comment twice and killed honest checks
with it both times. So each of those wants its honest runtime measured the way the
five above were — one at a time, on a quiet machine, sampled through the inspector to
confirm it is progressing — and the measurement written down next to the budget. Do
it a few at a time rather than all at once; measuring twenty-five sweeps in parallel
is the thing this whole file is about.

---

## A program that has FINISHED and not exited looks exactly like a hung one

Every rule above is about work that never finished. This one is the opposite and it
ends in the same pile.

`tools/abshot.mjs` serves each half of a pair on an http server of its own. At the
end it called `srv.close()` on both — which stops a server **accepting** and does
nothing about the keep-alive sockets Chrome already has open. Those sockets hold
node's event loop, so the process printed every witness, every lift number and both
picture paths, and then **sat there** until its own 900-second watchdog killed it at
exit 3, having already done its job perfectly.

Five of them were found alive at once on 2026-12-25, aged 2 to 12 minutes, while
the load average went from 5.5 to 9.5. `reap.mjs` would not have touched them for
45 minutes and would have been right not to — by its rules they were young, and by
the duplicate-signature rule they were five *different* tags, which is the exact
shape of honest parallel work rather than contention.

**So the age-and-duplicates test cannot see this failure at all.** What saw it was
reading `ps` while waiting for a result that had in fact already arrived.

The fix is two lines and belongs in anything here that serves a port:

```js
for(const s of Object.values(servers)){s.srv.closeAllConnections?.();s.srv.close()}
await b.close()
}
process.exit(0)
```

and the rule is: **a tool that holds a socket must exit on purpose.** Finishing is
not the same as leaving, and the watchdog that eventually collects it will report
*nothing was asserted* about a run whose numbers were all correct.

---

## The library-level timeout, done — 2026-12-25

This section used to say that `tools/cdp.mjs` timed nothing out, that fixing it
inside `cdp.mjs` was the right answer, and that it was the first thing to do in a
quiet window. **That window was taken.** What is here now is what was done and
what is still true.

**Every DevTools call is guarded, not just `eval`.** The guard is on `send`, the
one funnel all of them go through, because guarding `eval` alone leaves
`Page.navigate`, `Page.captureScreenshot`, `Emulation.setDeviceMetricsOverride`
and `Runtime.enable` free to hang, and the checks use all of them.
`tools/crewhud.mjs` had a local `Promise.race` around its evals; that is now a
one-liner delegating to the library, so the cover is complete rather than partial.

**A dead socket was the other way to wait for ever.** Every id left in `waiting`
when the connection goes was a promise nobody would ever settle. A close, an
error or Chrome exiting now rejects all of them, and a later call rejects at once.

**A non-answer is its own error type.** `CdpTimeout` and `CdpGone` both answer
true to `noAnswer(e)`; a page that *throws* is a plain `Error`, because that is an
answer. This is the distinction the watchdog rule above is about, now available to
code rather than only to prose: **a timeout asserted nothing, a false is a verdict,
and nothing may report the first as the second.**

**The ceilings are measured.** Worst of every sample, on 2026-12-25 at load 7.7
to 22.1 with three headless browsers up: a trivial eval **115 ms**, a small DOM
read 134 ms, `Page.captureScreenshot` **1.5 s**, `world.stream(r=7)` into virgin
ground 591 ms, chrome launch to page-ready 3.7 s. The real ceiling is set by the
two calls that deliberately ask the *page* to wait: `busted.mjs`'s six hundred
animation frames in one evaluate at **10.2 s**, and `perf.mjs`'s six-second frame
probe at 6.2 s. So `CALL_MS` is **120 s** — eighty times the worst honest round
trip, twelve times the worst honest wait — and `PROBE_MS`, for the inside of a
poll, is **10 s**, eighty-seven times the worst measured `!!window.SC`. Both are
overridable per call and through the environment; a caller that knowingly asks the
page for longer passes its own budget (`perf.mjs` passes its sample length plus the
standard slack, `busted.mjs` passes 300 s for its six hundred frames). Set from
data, because this file already records a watchdog set from a comment killing two
honest checks.

**All fifteen count-bounded polls are gone.** `b.eval` could wait for ever, so
`for(let i=0;i<480;i++){await b.eval(...).catch(()=>false)}` was never a
120-second poll — it was iteration one, for ever. Fourteen such loops across
`look.mjs`, `thumbreach.mjs`, `crewhud.mjs`, `splitcost.mjs`, `abshot.mjs` and
`perf.mjs`, plus `cdp.mjs`'s own readiness loop, are now bounded by the **clock**
through `until()`, which also reports *"the page said no"* and *"chrome never
answered"* as the different things they are.

**`tools/cdpguard.mjs` holds all of it shut** (about 50 s, and it is a check, so
the suite runs it). It asserts the shape — no count-bounded loop anywhere in
`tools/` may poll the page through an evaluate, which fails on the old build in
fourteen places at once — and then six properties of the guard against a renderer
genuinely blocked in `for(;;){}`.

### What is still true

- **A check can still forget its own watchdog.** The guard bounds each *call*; it
  does not bound a check that loops for ever over calls that each answer. Every
  check that waits still needs its own watchdog, so **rule 2 above stands
  unchanged.**
- **A wedged renderer now burns a core for up to `CALL_MS` per call instead of
  for ever.** That is the cost of a ceiling generous enough never to fire on
  honest work, and it is the right trade only because the loops around those
  calls are now bounded too: a check ends at *its* deadline rather than at a human
  noticing tomorrow. Name it rather than hide it.
- **`timeout` and `gtimeout` still do not exist on this Mac**, so a check still
  cannot be wrapped from outside. `suite.sh` killing at `SUITE_LIMIT` remains the
  only outside bound, and it still does not apply to an agent running a check by
  hand.
- **None of this reaps anything.** `reap.mjs` and the cap in `budget.sh` are
  unaffected; a guard that bounds a call does not stop fifty agents starting fifty
  browsers. Rules 1, 3 and 3c are untouched.
- **It cannot save a process that never reaches the library.** A node program
  spinning on `Math.ceil(dist/0)` (rule 3a) answers to nothing here.
