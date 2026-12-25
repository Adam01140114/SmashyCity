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
a check from outside. `tools/cdp.mjs` times nothing out, so a `Runtime.evaluate`
whose reply never comes waits for ever — one agent sat asleep for fifteen minutes
on a reply that never arrived, while Chrome used 1.09 seconds of CPU and never
ran the page.

**A watchdog that fires has not found a bug.** It must say **"nothing was
asserted"**, name the phase it died in, and exit non-zero. It must *not* print a
failure message, because a failure message means "I looked and the code is
wrong", and that is a different sentence. Conflating the two is how a check
starts lying — and this repo has a long incident log of checks that passed while
watching nothing.

`tools/thumbreach.mjs` has a nine-minute watchdog built the right way. Copy it.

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

The slowest legitimate check in this repo is `wildlife.mjs` at 43 seconds. The
whole suite run serially is 299 seconds. **Anything that has been running for
more than a few minutes is hung, not busy.** The default threshold is 25 minutes,
which is roughly thirty-five times the slowest honest check — deliberately far
out, so reaping is never a judgement call.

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

## The honest limitation

`tools/cdp.mjs` still times nothing out at the library level, so an individual
check that forgets its watchdog can still hang — the suite will now kill it at
`SUITE_LIMIT`, but an agent running that check by hand will not. Fixing it inside
`cdp.mjs` is the right answer and was deliberately **not** done on 2026-12-24,
because several agents were using that file at that moment and changing it under
them would have broken runs in flight. It is the first thing to do in a quiet
window.
