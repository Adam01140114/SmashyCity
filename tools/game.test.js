#!/usr/bin/env node
// SmashyCity: the crew, on foot, ramps, split screen and online play, in headless Chrome.
//   node tools/game.test.js          (screenshots in tools/.out/; online needs the internet: PeerJS's broker)
// Needs Chrome and puppeteer-core (tools/harness.js says where it looks).
'use strict';
const H = require('./harness');
let fails = 0;
const check = (name, ok, info) => { console.log((ok ? '  ok   ' : '  FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info) : '')); if (!ok) fails++; };
(async () => {
  const t = await H.start(); const page = t.page, ev = (f, ...a) => page.evaluate(f, ...a);
  try {
    await H.sleep(1000);
    console.log('The crew screen');
    check('it opens first, with seven fighters turning on a turntable', await ev(() => document.getElementById('crew').open && document.querySelectorAll('#seat0 .roster button').length === 7 && document.querySelector('#seat0 canvas').width > 0));
    await ev(() => document.querySelectorAll('#seat0 .roster button')[3].click());
    check('picking a fighter shows its name and what it is good at', await ev(() => /Soto/.test(document.querySelector('#seat0 .cname').textContent) && /fastest runner/.test(document.querySelector('#seat0 .cpower').textContent)));
    await H.sleep(1200);
    await ev(() => document.querySelectorAll('#seat0 .roster button')[0].click());
    check('...and every new pick turns to face you first', await ev(() => { const sp = window.SC.seats?.[0]?.spin; return !sp || Math.abs(sp.yaw - Math.PI) < .05; }));
    await ev(() => document.querySelectorAll('#seat0 .roster button')[3].click());
    // a controller on the crew screen: right for the next fighter, down to the cars, A down to Play, A to play
    await ev(() => { const pad = (id) => ({ id, connected: true, index: 0, buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), axes: [0, 0, 0, 0] });
      window.__pads = [pad('Xbox Wireless Controller (STANDARD GAMEPAD)')]; navigator.getGamepads = () => window.__pads; });
    const tap0 = async (b) => { await ev((b) => { const x = window.__pads[0].buttons[b]; x.pressed = true; x.value = 1; }, b); await H.sleep(120); await ev((b) => { const x = window.__pads[0].buttons[b]; x.pressed = false; x.value = 0; }, b); await H.sleep(120); };
    const c0 = await ev(() => window.SC.prefs.chars[0]); await tap0(15);
    const c1 = await ev(() => window.SC.prefs.chars[0]); await tap0(14);
    check('the crew screen with a controller: the d-pad picks your fighter', c1 === (c0 + 1) % 7, { c0, c1 });
    await ev(() => { delete window.__pads; navigator.getGamepads = Navigator.prototype.getGamepads.bind(navigator); });
    await ev(() => document.getElementById('crewGo').click()); await H.sleep(500);

    console.log('Ramps');
    await page.keyboard.down('KeyW');
    const ramp = await ev(() => new Promise((res) => { const g = window.SC.g, p = g.p, seen = []; const iv = setInterval(() => { seen.push([p.y, p.z]); if (p.y > 36) { clearInterval(iv); res(seen); } }, 8); setTimeout(() => { clearInterval(iv); res(seen); }, 6000); }));
    const onRamp = ramp.filter(([y]) => y > 21.6 && y < 26.4), lifted = onRamp.filter(([, z]) => z > .15);
    check('the first ramp: the car rides up its slope (off the ground while over it, not driving through it)', onRamp.length > 2 && lifted.length >= onRamp.length - 1, onRamp.slice(0, 6));
    check('...and leaves the lip in the air', ramp.some(([y, z]) => y > 27.5 && z > 1.2));
    await page.keyboard.up('KeyW');

    console.log('On foot');
    await page.keyboard.down('KeyS'); await H.sleep(2200); await page.keyboard.up('KeyS');
    await page.keyboard.press('KeyE'); await H.sleep(100);
    // (no police for the on-foot part: standing still beside one gets you busted in a couple of seconds)
    await ev(() => { const g = window.SC.g; g.cars = g.cars.filter((c) => c.who !== 'police'); g.level = 0; g.players[0].capture = 0; });
    await H.sleep(300);
    check('E when stopped: out of the car, on foot beside it', await ev(() => !!window.SC.g.players[0].walker && window.SC.g.players[0].car === null));
    await H.sleep(800);
    check('...the view drops down behind your shoulder (the 3D view), crosshair in the middle', await ev(() => !window.SC.third.canvas.hidden && !document.getElementById('cross0').hidden && window.SC.third.chunks.size > 10));
    // (no police for this part: one knocking you down would stop you walking)
    // (traffic kept clear too: a passing car knocking you over would spoil the timing)
    await ev(() => { const g = window.SC.g; window.__clear = setInterval(() => { const p = g.players[0].walker; if (p) g.cars = g.cars.filter((c) => c.who === 'player' || c.parked || Math.hypot(c.x - p.x, c.y - p.y) > 45); }, 100); });
    const w0 = await ev(() => { const g = window.SC.g; g.cars = g.cars.filter((c) => c.who !== 'police'); g.level = 0; g.p.down = 0; g.p.hp = g.p.maxHp; return { x: g.p.x, y: g.p.y }; });
    // (A: a step to your left - you got out on the car's left, so it's on your right)
    await page.keyboard.down('KeyA'); await H.sleep(600); await page.keyboard.up('KeyA');
    const w1 = await ev(() => { const g = window.SC.g, p = g.p; return { x: p.x, y: p.y, walker: !!p.walker, down: p.down, menu: document.getElementById('menu').open, crew: document.getElementById('crew').open, end: g.end, t: g.t, surface: p.surface }; });
    check('...WASD runs (A: a step to your left)', Math.hypot(w1.x - w0.x, w1.y - w0.y) > 2, { w0, w1 });
    // W goes where you look: turn the head (the mouse's job), W again
    const runs = [];
    // (turned right round: back the way you came is always clear; a quarter turn can face a wall)
    for (const turn of [0, Math.PI]) {
      const a = await ev((turn) => { window.SC.looks[0].yaw -= turn; const p = window.SC.g.p; return { x: p.x, y: p.y, aim: -window.SC.looks[0].yaw }; }, turn);
      await page.keyboard.down('KeyW'); await H.sleep(700); await page.keyboard.up('KeyW');
      const b = await ev(() => ({ x: window.SC.g.p.x, y: window.SC.g.p.y }));
      runs.push({ dir: Math.atan2(b.x - a.x, b.y - a.y), aim: a.aim, speed: Math.hypot(b.x - a.x, b.y - a.y) / .7 });
    }
    const off = (r) => Math.abs(Math.atan2(Math.sin(r.dir - r.aim), Math.cos(r.dir - r.aim)));
    check('...W runs the way you look, whichever way that is (turned round, it follows)', runs.every((r) => off(r) < .35), runs);
    check('...at a run (over 7.5 m/s)', runs.every((r) => r.speed > 7.5), runs.map((r) => +r.speed.toFixed(1)));
    // hit by a car: hurt, then a moment when nothing touches you
    await ev(() => clearInterval(window.__clear));
    const hit = await ev(() => new Promise((res) => { const g = window.SC.g, w = g.p, c = g.cars.find((x) => x.who === 'traffic' && x.hp > 0);
      const hp0 = w.hp; c.x = w.x; c.y = w.y - 6; c.a = 0; c.vx = 0; c.vy = 18; c.v = 18;
      setTimeout(() => { const hp1 = w.hp, inv = w.inv; c.x = w.x; c.y = w.y - 5; c.vx = 0; c.vy = 18; c.v = 18; const x0 = w.x, y0 = w.y;
        setTimeout(() => res({ hp0: Math.round(hp0), hp1: Math.round(hp1), inv: +inv.toFixed(2), hp2: Math.round(w.hp), pushed: +Math.hypot(w.x - x0, w.y - y0).toFixed(2) }), 400); }, 600); }));
    check('a car hits you: it hurts, then for a couple of seconds you flicker and cars pass straight through', hit.hp1 < hit.hp0 && hit.inv > 1 && hit.hp2 === hit.hp1, hit);
    await ev(() => { const p = window.SC.g.p; p.hp = p.maxHp; p.inv = 0; p.down = 0; p.hit = 0; });
    await page.mouse.move(900, 280); await page.mouse.down();
    // (a tracer lasts a tenth of a second, a shot every sixth: watch for one while the button is held)
    check('...the mouse aims and a click shoots (tracers)', await ev(() => new Promise((res) => { const t0 = Date.now(), iv = setInterval(() => { if (window.SC.g.fx.some((f) => f.tracer)) { clearInterval(iv); res(true); } else if (Date.now() - t0 > 1500) { clearInterval(iv); res(false); } }, 10); })));
    await page.mouse.up(); await H.shot(page, 'test-foot');
    const jack = await ev(() => { const g = window.SC.g, w = g.p, a = g.cars.find((c) => c.who === 'traffic' && c.hp > 0); a.x = w.x + 2.6; a.y = w.y; a.vx = a.vy = 0; a.v = 0; return a.id; });
    await page.keyboard.press('KeyE'); await H.sleep(400);
    check('E by a car: carjacked, it is yours', await ev((id) => { const q = window.SC.g.players[0]; return !!q.car && q.car.id === id && q.car.who === 'player'; }, jack));
    await ev(() => { window.SC.g.players[0].car.hp = 0; }); await H.sleep(400);
    check('a wreck: you climb out, hurt, and the run goes on', await ev(() => { const q = window.SC.g.players[0]; return !!q.walker && q.walker.hp < q.walker.maxHp && !window.SC.g.end; }));

    console.log('Bailing out, the map and the way there');
    await ev(() => { const g = window.SC.g, w = g.p, a = g.cars.find((c) => c.who === 'traffic' && c.hp > 0); a.x = w.x + 2.6; a.y = w.y; a.vx = a.vy = 0; a.v = 0; });
    await page.keyboard.press('KeyE'); await H.sleep(300);
    // (at 20 m/s, whatever car the test grabbed: a slow one, or one up against a wall, never gets there)
    const fast = await ev(() => { const a = window.SC.g.players[0].car; if (!a) return 0; const v = 20; a.vx = Math.sin(a.a) * v; a.vy = Math.cos(a.a) * v; a.v = a.forward = v; return v; });
    await page.keyboard.press('KeyE'); await H.sleep(150);
    const bail = await ev(() => { const g = window.SC.g, q = g.players[0], w = q.walker, a = g.cars.find((c) => c.parked && c.coast > 0); return w ? { v: Math.hypot(w.vx, w.vy), down: w.down > 0, rolling: a ? a.v : 0 } : null; });
    check('E at speed: you dive out, tumbling, and the car rolls on', fast > 12 && bail && bail.down && bail.rolling > 8, { fast, bail });
    await H.sleep(1200);
    await page.keyboard.press('Tab'); await H.sleep(400);
    check('Tab opens the map', await ev(() => document.getElementById('mapDlg').open));
    const box = await ev(() => { const r = document.getElementById('mapCanvas').getBoundingClientRect(); return { x: r.left + r.width * .8, y: r.top + r.height * .25 }; });
    await page.mouse.click(box.x, box.y); await H.sleep(300);
    check('...a tap drops a pin there', await ev(() => window.SC.navs[0].pins.length === 1));
    await H.shot(page, 'test-map');
    await page.keyboard.press('Tab'); await H.sleep(600);
    const way = await ev(() => ({ route: window.SC.navs[0].route.length, next: window.SC.navs[0].next, shown: document.querySelector('#phud0 strong').textContent }));
    check('...and the way there: a route on the minimap, the next turn on screen', way.route >= 2 && /m/.test(way.shown), way);
    await ev(() => window.SC.navs[0].clear());

    console.log('Motorcycles, boats, helicopters, planes');
    await ev(() => { const g = window.SC.g; g.cars = g.cars.filter((c) => c.who !== 'police'); g.level = 0; });
    const spots = await ev(async () => { const W = await import('./city/world.js'), g = window.SC.g, out = {};
      for (let r = 0; r < 40; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
        for (const o of W.generate(g.seed, i, j).items) if (o.type === 'vehicle' && !out[o.model]) out[o.model] = { x: o.x, y: o.y }; }
      return out; });
    check('the world has somewhere each of them waits (kerbs, docks, helipads, the airstrip)', ['moto', 'boat', 'heli', 'plane'].every((m) => spots[m]), spots);
    for (const [model, hold, goal] of [['moto', 2000, (s) => s.v > 15], ['boat', 2500, (s) => s.v > 10], ['heli', 2500, (s) => s.z > 8], ['plane', 6000, (s) => s.z > 3]]) {
      const s = spots[model]; if (!s) continue;
      await ev((s) => { const q = window.SC.g.players[0]; if (q.walker) { q.walker.x = s.x + 3; q.walker.y = s.y; } }, s); await H.sleep(900);
      const id = await ev((m) => { const g = window.SC.g, w = g.players[0].walker, a = g.cars.find((c) => c.model === m && c.parked); if (!a || !w) return null; w.x = a.x - 2.8; w.y = a.y; return a.id; }, model);
      await page.keyboard.press('KeyE'); await H.sleep(300);
      const inIt = await ev((id) => window.SC.g.players[0].car?.id === id, id);
      await page.keyboard.down('KeyW'); await H.sleep(hold);
      const st = await ev(() => { const a = window.SC.g.players[0].car; return a ? { v: a.v, z: a.z } : { v: 0, z: 0 }; });
      await page.keyboard.up('KeyW'); await H.shot(page, 'test-' + model);
      check(`${model}: stolen (E), and it ${model === 'heli' || model === 'plane' ? 'flies' : 'goes'}`, !!id && inIt && goal(st), { id, inIt, st });
      await page.keyboard.down('KeyS'); await H.sleep(model === 'heli' ? 7000 : model === 'plane' ? 12000 : 2500); await page.keyboard.up('KeyS');
      const down = await ev(() => { const a = window.SC.g.players[0].car; return a ? { z: a.z, v: a.v, hp: a.hp } : null; });
      if (model === 'heli' || model === 'plane') check(`${model}: S brings it down to land`, down && down.z < .1 && down.hp > 0, down);
      await ev(() => { const a = window.SC.g.players[0].car; if (a && a.v > 9) { a.vx = a.vy = 0; a.v = a.forward = 0; } });
      await page.keyboard.press('KeyE'); await H.sleep(300);
      if (!(await ev(() => !!window.SC.g.players[0].walker))) { check(`${model}: and E gets you out`, false); break; }
    }

    console.log('Lakes');
    const lk = await ev(async () => { const W = await import('./city/world.js'), g = window.SC.g; let n = 0, best = null;
      for (let bi = -12; bi <= 12; bi++) for (let bj = -12; bj <= 12; bj++) if (W.lake(g.seed, bi, bj)) { n++; const d = Math.hypot(bi, bj); if (!best || d < best.d) best = { bi, bj, d }; }
      if (!best) return { n };
      const x = (best.bi * 3 + 1.5) * 48, y = (best.bj * 3 + 1.5) * 48, S = 144; let water = 0, cells = 0;
      for (let u = 20; u < S - 20; u += 8) for (let v = 20; v < S - 20; v += 8) { cells++; if (W.lakeSurface(g.seed, x - 72 + u, y - 72 + v) === 'water') water++; }
      const items = []; for (let i = best.bi * 3; i < best.bi * 3 + 3; i++) for (let j = best.bj * 3; j < best.bj * 3 + 3; j++) items.push(...W.generate(g.seed, i, j).items);
      return { n, x, y, open: water / cells, boats: items.filter((o) => o.type === 'vehicle').length, docks: items.filter((o) => o.type === 'dock').length }; });
    check('lakes: wide open water (about one area in ten, ~120 m across), docks with boats and jet skis round them', lk.n >= 20 && lk.open > .75 && lk.docks >= 2 && lk.boats >= 3, lk);
    const round = await ev((L) => { const g = window.SC.g, n = window.SC.navs[0], b = g.players[0].car || g.players[0].walker; const keep = { x: b.x, y: b.y }; b.x = L.x - 30; b.y = L.y - 72 + 2.7;
      n.add(L.x + 10, L.y + 72 + 2); n.t = 0; n.update(g, b, 1); let wet = 0;
      for (let k = 1; k < n.route.length - 1; k++) { const a = n.route[k - 1], c = n.route[k]; for (let t = .2; t < 1; t += .2) if (g.world.surface(a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t) === 'water') wet++; }
      const out = { pts: n.route.length, wet }; n.clear(); b.x = keep.x; b.y = keep.y; return out; }, lk);
    check('...the sat-nav goes round a lake, not across it', round.pts > 2 && round.wet === 0, round);

    console.log('Swimming and jet skis');
    await ev(() => { const g = window.SC.g, q = g.players[0]; if (!q.walker && q.car) { q.car.vx = q.car.vy = 0; q.car.v = q.car.forward = 0; } });
    if (!(await ev(() => !!window.SC.g.players[0].walker))) { await page.keyboard.press('KeyE'); await H.sleep(300); }
    await ev(() => { const g = window.SC.g, w = g.players[0].walker; g.cars = g.cars.filter((c) => c.who !== 'police'); g.level = 0; if (w) { w.x = 24; w.y = 20; w.vx = w.vy = 0; w.hp = w.maxHp; } });
    await page.keyboard.down('KeyW'); await H.sleep(4000); await page.keyboard.up('KeyW');
    const sw = await ev(() => { const q = window.SC.g.players[0], w = q.walker; return { swim: !!w?.swim, out: q.out, down: !!q.down }; });
    check('into the bay on foot: you swim (and don\'t drown)', sw.swim && !sw.out && !sw.down, sw);
    const skiAt = await ev(async () => { const W = await import('./city/world.js'), g = window.SC.g;
      for (let r = 0; r < 20; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; for (const o of W.generate(g.seed, i, j).items) if (o.type === 'vehicle' && o.model === 'jetski') return { x: o.x, y: o.y }; } return null; });
    await ev((s) => { const w = window.SC.g.players[0].walker; if (w && s) { w.x = s.x + 2.5; w.y = s.y; } }, skiAt); await H.sleep(900);
    await ev(() => { const g = window.SC.g, w = g.players[0].walker, a = g.cars.find((c) => c.model === 'jetski' && c.parked); if (a && w) { w.x = a.x - 2; w.y = a.y; } });
    await page.keyboard.press('KeyE'); await H.sleep(300); await page.keyboard.down('KeyW'); await H.sleep(1800); await page.keyboard.up('KeyW');
    const ski = await ev(() => { const a = window.SC.g.players[0].car; return a ? { model: a.model, v: a.v, surf: a.surface } : null; });
    check('a jet ski: swim or walk up to one, E, and away across the water', ski && ski.model === 'jetski' && ski.v > 12, ski);
    await ev(() => { const a = window.SC.g.players[0].car; if (a) { a.vx = a.vy = 0; a.v = a.forward = 0; } }); await page.keyboard.press('KeyE'); await H.sleep(200);

    console.log('A controller on every screen (like the arcade)');
    await ev(() => { const pad = (id) => ({ id, connected: true, index: 0, buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), axes: [0, 0, 0, 0] });
      window.__pads = [pad('Xbox Wireless Controller (STANDARD GAMEPAD)')]; navigator.getGamepads = () => window.__pads; });
    const tap = async (b) => { await ev((b) => { const x = window.__pads[0].buttons[b]; x.pressed = true; x.value = 1; }, b); await H.sleep(120); await ev((b) => { const x = window.__pads[0].buttons[b]; x.pressed = false; x.value = 0; }, b); await H.sleep(120); };
    await tap(9); check('Start pauses', await ev(() => document.getElementById('menu').open));
    await tap(13); check('...the d-pad moves about the menu', await ev(() => document.activeElement && document.getElementById('menu').contains(document.activeElement)));
    await tap(1); check('...B goes back to the game', await ev(() => !document.getElementById('menu').open));
    await tap(8); check('Back opens the map', await ev(() => document.getElementById('mapDlg').open));
    await ev(() => { window.__pads[0].axes[0] = 1; }); await H.sleep(400); await ev(() => { window.__pads[0].axes[0] = 0; });
    await tap(0); check('...the stick looks about, A drops a pin in the middle', await ev(() => window.SC.navs[0].pins.length === 1));
    await tap(1); check('...B closes it', await ev(() => !document.getElementById('mapDlg').open));
    await ev(() => { window.__pads[0].id = 'Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)'; });
    await tap(9); await tap(0);
    check('a Nintendo controller: buttons by their letters (B, the bottom one, goes back)', await ev(() => !document.getElementById('menu').open));
    // triangle (the top button) gets in and out - it used to restart the run. (On a plain road inland, away from the bay.)
    const spot = await ev(() => { const g = window.SC.g, w = g.world;
      for (let i = 2; i < 40; i++) { if (i % 9 === 0) continue; const x = i * 48; for (let y = 60; y < 400; y += 48) { let ok = true; for (let d = -8; d < 40; d += 2) if (w.surface(x, y + d) !== 'road') ok = false; if (ok) return { x, y }; } } return null; });
    await ev((S) => { const g = window.SC.g, q = g.players[0], b = q.car || q.walker; b.x = S.x; b.y = S.y; if (q.car) { b.a = 0; b.vx = b.vy = b.v = b.forward = 0; }
      window.SC.looks[0].yaw = 0; g.cars = g.cars.filter((c) => c.who !== 'police' && (c === q.car || Math.hypot(c.x - S.x, c.y - S.y) > 40)); g.level = 0;
      window.__pads[0].id = 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)'; }, spot);
    await H.sleep(300);
    if (await ev(() => !!window.SC.g.players[0].car)) await tap(3);
    const run0 = await ev(() => window.SC.g.t); await H.sleep(500);
    check('triangle gets out of the car (and doesn\'t restart the run)', await ev((t0) => !!window.SC.g.players[0].walker && window.SC.g.t > t0, run0), spot);
    await ev(() => { const g = window.SC.g, w = g.players[0].walker, ok = (c) => c.p.cls === 'car' && c.hp > 0 && c !== g.players[0].car, a = g.cars.find((c) => ok(c) && c.who === 'parked') || g.cars.find((c) => ok(c) && c.who === 'traffic'); window.SC.looks[0].yaw = 0;
      // (not a wreck left from earlier - a car that sank or burned can't be got into)
      Object.assign(a, { x: w.x, y: w.y + 3.2, z: 0, a: 0, vx: 0, vy: 0, v: 0, who: 'parked', parked: true, wet: 0, coast: 0 }); });
    await H.sleep(600);
    const tip = await ev(() => { const e = document.getElementById('enter0'); return e.hidden ? '' : e.textContent; });
    check('...a car near you says "Press △ to enter" over it (the button of what you\'re playing with)', /^Press △ to enter$/.test(tip), tip);
    await tap(3); await H.sleep(300);
    check('...triangle gets in', await ev(() => !!window.SC.g.players[0].car && document.getElementById('enter0').hidden));
    // driving: triangle is still the way out - the corner says so the whole time, and at speed you dive out
    await ev(() => { const a = window.SC.g.players[0].car; a.a = 0; a.vx = 0; a.vy = 20; a.v = a.forward = 20; });
    await H.sleep(150);
    const drv = await ev(() => document.querySelector('#phud0 small').textContent);
    check('...while driving the corner says "Press △ to jump out"', /Press △ to jump out/.test(drv), drv);
    await ev(() => { const a = window.SC.g.players[0].car; a.vx = 0; a.vy = 20; a.v = a.forward = 20; });
    await tap(3); await H.sleep(200);
    const dive = await ev(() => { const g = window.SC.g, q = g.players[0], left = g.cars.find((c) => c.who === 'parked' && c.v > 5); return { foot: !!q.walker, carGoes: !!left }; });
    check('...and triangle at full speed dives out (the car rolls on)', dive.foot && dive.carGoes, dive);
    await H.sleep(1800);
    // a helicopter in the air: triangle jumps out - you fall, the landing hurts but you live; it comes down by itself
    const heli = await ev(() => { const g = window.SC.g, q = g.players[0], w = q.walker, h = g.cars.find((c) => c.p.cls === 'heli');
      if (!h) return null; Object.assign(h, { x: w.x + 2, y: w.y, z: 14, vz: 0, alt: 14, vx: 0, vy: 0, v: 0, hp: 100 }); g.board(q, h); h.z = 14; h.alt = 14; w.hp = w.maxHp; return h.id; });
    let jump = null;
    if (heli != null) {
      await H.sleep(300);
      const hp0 = await ev(() => document.querySelector('#phud0 small').textContent);
      await tap(3); await H.sleep(150);
      const mid = await ev(() => { const w = window.SC.g.players[0].walker; return w ? +w.z.toFixed(1) : -1; });
      await H.sleep(2600);
      jump = await ev((id) => { const g = window.SC.g, w = g.players[0].walker, h = g.cars.find((c) => c.id === id); return { hp: w && Math.round(w.hp), max: w && w.maxHp, z: w && w.z, heliZ: h && +h.z.toFixed(1), out: g.players[0].out || '' }; }, heli);
      jump.mid = mid; jump.tip = hp0;
    }
    check('...in a helicopter in the air: triangle jumps out, you fall and the landing hurts (you live)', jump && /jump out/.test(jump.tip) && jump.mid > 8 && jump.z === 0 && jump.hp > 0 && jump.hp < jump.max && !jump.out, jump);
    // the touchpad (the big middle button: Chrome's button 17 on a PlayStation controller) opens the map, and there
    // the right stick zooms
    await ev(() => { const b = window.__pads[0].buttons; while (b.length < 18) b.push({ pressed: false, value: 0 }); window.SC.maps.s = 1.6; });
    await tap(17);
    const tp = await ev(() => ({ open: document.getElementById('mapDlg').open, hint: document.getElementById('mapHint').textContent, s: window.SC.maps.s }));
    check('the touchpad opens the map (and it tells you the controller\'s buttons)', tp.open && /right stick zooms/.test(tp.hint) && /✕ drops a pin/.test(tp.hint) && /touchpad/.test(tp.hint), tp);
    await ev(() => { window.__pads[0].axes[3] = -1; }); await H.sleep(600); await ev(() => { window.__pads[0].axes[3] = 0; });
    const zin = await ev(() => window.SC.maps.s);
    await ev(() => { window.__pads[0].axes[3] = 1; }); await H.sleep(600); await ev(() => { window.__pads[0].axes[3] = 0; });
    const zout = await ev(() => window.SC.maps.s);
    check('...the right stick zooms: up in, down out', zin > tp.s * 1.3 && zout < zin / 1.3, { s: tp.s, zin, zout });
    await tap(17); check('...the touchpad closes it', await ev(() => !document.getElementById('mapDlg').open));
    await page.keyboard.press('Tab'); await H.sleep(150);
    const kh = await ev(() => document.getElementById('mapHint').textContent); await page.keyboard.press('Tab'); await H.sleep(150);
    check('...opened from the keyboard it gives the mouse hint again', /^Tap the map/.test(kh), kh);
    // sprint: click the left stick (L3) - twice as fast, a minute of it, then you're out of breath till it fills a bit
    // (at the plain inland road from before, running along it: road for 40 m ahead)
    await ev((S) => { const q = window.SC.g.players[0]; window.SC.looks[0].yaw = 0; if (q.walker) Object.assign(q.walker, { x: S.x, y: S.y - 8, z: 0, vx: 0, vy: 0, stam: 60, tired: false, hp: q.walker.maxHp, inv: 3, down: 0 }); q.sprinted = false;
      const g = window.SC.g; g.cars = g.cars.filter((c) => Math.hypot(c.x - S.x, c.y - S.y - 15) > 30); }, spot);
    await ev(() => { window.__pads[0].axes[1] = -1; }); await H.sleep(500);
    const run1 = await ev(() => { const w = window.SC.g.players[0].walker; return w ? +w.v.toFixed(1) : -1; });
    // (held till the game sees it: on a busy computer a quick tap can fall between frames)
    await ev(() => { const x = window.__pads[0].buttons[10]; x.pressed = true; x.value = 1; });
    for (let k = 0; k < 20 && !(await ev(() => window.SC.g.players[0].walker?.sprint)); k++) await H.sleep(100);
    await ev(() => { const x = window.__pads[0].buttons[10]; x.pressed = false; x.value = 0; }); await H.sleep(400);
    const spr = await ev(() => { const w = window.SC.g.players[0].walker; return { v: +w.v.toFixed(1), sprint: w.sprint, stam: +w.stam.toFixed(1), tip: document.querySelector('#phud0 small').textContent, bar: !document.querySelector('#phud0 u').hidden }; });
    check('on foot you run at 12 m/s, and L3 sprints at twice that (the corner counts down a minute)', run1 > 11 && spr.sprint && spr.v > run1 * 1.8 && spr.stam < 60 && /Sprinting · \d+ s left/.test(spr.tip) && spr.bar, { run1, ...spr });
    await ev(() => { window.SC.g.players[0].walker.stam = .2; }); await H.sleep(500);
    const tired = await ev(() => { const w = window.SC.g.players[0].walker; return { v: +w.v.toFixed(1), sprint: w.sprint, tired: w.tired, tip: document.querySelector('#phud0 small').textContent }; });
    check('...after the minute you\'re out of breath: back to a run till it fills up again', !tired.sprint && tired.tired && tired.v < run1 * 1.2 && /Out of breath/.test(tired.tip), tired);
    await tap(10); await H.sleep(300);
    check('...and L3 does nothing till then', await ev(() => !window.SC.g.players[0].walker.sprint));
    await ev(() => { window.__pads[0].axes[1] = 0; const w = window.SC.g.players[0].walker; w.stam = 60; w.tired = false; });
    // police cars hit hard, but you can take a few: at most 18 a hit (it used to be two hits and you were dead)
    const hits = await ev(async () => { const P = await import('./city/physics.js'), W = await import('./city/walker.js'), g = window.SC.g, w = g.players[0].walker;
      const hp0 = w.hp = w.maxHp, out = [], cop = P.car(9999, 'police', 'patrol', 0, 0, 0, 30), G = Object.create(g); G.cars = [cop];
      for (let k = 0; k < 6 && w.hp > 0; k++) { Object.assign(w, { inv: 0, down: 0, z: 0, vz: 0, vx: 0, vy: 0 }); Object.assign(cop, { x: w.x, y: w.y - 1.6, a: 0, vx: 0, vy: 30, v: 30, z: 0 }); const b = w.hp; W.step(G, w, {}, 1 / 60); out.push(Math.round(b - w.hp)); }
      const left = Math.round(w.hp); Object.assign(w, { hp: hp0, inv: 2, down: 0 }); return { hits: out, left }; });
    check('...a police car at full speed: about 18 a hit, so five hits and you\'re still standing', hits.hits.length >= 5 && hits.hits.slice(0, 5).every((d) => d > 0 && d <= 18) && hits.hits.slice(0, 5).reduce((a, b) => a + b, 0) < 100, hits);
    // a stolen police car is still a police car: its colors, its light bar, and its lights going while you drive it
    const stolen = await ev(async () => { const M = await import('./city/models.js'), P = await import('./city/physics.js'), g = window.SC.g, q = g.players[0], w = q.walker;
      // (the police were cleared off this road earlier: one of our own)
      const a = P.car(9998, 'police', 'patrol', 0, 0, 0, 0); g.cars.push(a);
      if (!w) return null; Object.assign(a, { x: w.x + 2.5, y: w.y, vx: 0, vy: 0, v: 0, z: 0 }); g.board(q, a);
      const r = { who: a.who, cop: a.cop, lit: M.siren(a, 20) }; g.eject(q, false); r.parkedLit = M.siren(a, 20); r.parkedCop = a.cop; return r; });
    check('a stolen police car keeps its police look, lights flashing while you drive it (off once you leave it)', stolen && stolen.who === 'player' && stolen.cop && stolen.lit && !stolen.parkedLit && stolen.parkedCop, stolen);
    // the coins are stacks of cash now (the counter's icon too)
    check('...the coin counter is a stack of cash', await ev(() => { const i = document.querySelector('.coins i'), s = getComputedStyle(i); return s.backgroundColor === 'rgb(76, 184, 94)' && parseFloat(s.width) > parseFloat(s.height); }));
    await ev(() => { window.SC.navs[0].clear(); delete window.__pads; navigator.getGamepads = Navigator.prototype.getGamepads.bind(navigator); });

    console.log('Shooting the driver');
    await ev((S) => { const g = window.SC.g, q = g.players[0], b = q.car || q.walker; b.x = S.x; b.y = S.y; if (q.car) { b.a = 0; b.vx = b.vy = b.v = b.forward = 0; }
      window.SC.looks[0].yaw = 0; g.cars = g.cars.filter((c) => c.who !== 'police' && (c === q.car || Math.hypot(c.x - S.x, c.y - S.y) > 40)); g.level = 0; }, spot);
    await H.sleep(300);
    if (await ev(() => !!window.SC.g.players[0].car)) { await page.keyboard.press('KeyE'); await H.sleep(500); }
    await page.keyboard.down('KeyW'); await page.keyboard.up('KeyW'); await H.sleep(300);
    await ev(() => { const g = window.SC.g, w = g.players[0].walker, ok = (c) => c.p.cls === 'car' && c.hp > 0 && c !== g.players[0].car, a = g.cars.find((c) => ok(c) && c.who === 'parked') || g.cars.find((c) => ok(c) && c.who === 'traffic'); window.SC.looks[0].yaw = 0;
      // (not a wreck left from earlier - a car that sank or burned can't be got into)
      Object.assign(a, { x: w.x, y: w.y + 3.2, z: 0, a: 0, vx: 0, vy: 0, v: 0, who: 'parked', parked: true, wet: 0, coast: 0 }); });
    await H.sleep(600);
    const kt = await ev(() => { const e = document.getElementById('enter0'); return e.hidden ? '' : e.textContent; });
    const ks = await ev(async () => { const W = await import('./city/walker.js'), g = window.SC.g, q = g.players[0], w = q.walker, n = w && W.carNear(g, w);
      return { walker: !!w, hp: w && Math.round(w.hp), down: q.down || false, wdown: w && +(w.down || 0).toFixed(2), out: q.out || '', blend: window.SC.looks[0].blend, near: n ? n.id : null, map: document.getElementById('mapDlg').open, menu: document.getElementById('menu').open }; });
    check('...on the keyboard the car says "Press E to ..."', /Press E to/.test(kt), { kt, ...ks });
    const sh = await ev(async () => {
      const W = await import('./city/walker.js'), g = window.SC.g, w = g.players[0].walker, yaw = -window.SC.looks[0].yaw, sx = Math.sin(yaw), sy = Math.cos(yaw);
      const a = g.cars.find((c) => c.who === 'traffic' && c.p.cls === 'car');
      for (const c of g.cars) if (c !== a && c !== g.players[0].car && Math.hypot(c.x - w.x, c.y - w.y) < 30) c.x += 200;
      Object.assign(a, { x: w.x + sx * 14, y: w.y + sy * 14, a: yaw + Math.PI, vx: -sx * 6, vy: -sy * 6, v: 6, who: 'traffic', parked: false });
      let shots = 0; while (a.who === 'traffic' && shots < 25) { W.shoot(g, w, yaw); shots++; }
      return { id: a.id, who: a.who, shots, glass: a.glass, coast: a.coast };
    });
    check('shooting through the windscreen cracks it and can kill the driver (the car\'s anyone\'s then)', sh.who === 'parked' && sh.glass > .5 && sh.coast > 0, sh);
    await H.sleep(3500);
    const st = await ev((id) => { const a = window.SC.g.cars.find((c) => c.id === id); return a ? { v: +a.v.toFixed(2), who: a.who } : null; }, sh.id);
    check('...it swerves off and rolls to a stop, empty', st && st.v < 1 && st.who === 'parked', st);
    await ev((id) => { const a = window.SC.g.cars.find((c) => c.id === id), w = window.SC.g.players[0].walker; if (a && w) { w.x = a.x + 2.5; w.y = a.y; } }, sh.id);
    await H.sleep(300); await page.keyboard.press('KeyE'); await H.sleep(500);
    check('...and you can take it', await ev((id) => window.SC.g.players[0].car?.id === id, sh.id));

    console.log('Split screen');
    await ev(() => window.SC.pick()); await H.sleep(300);
    await ev(() => document.querySelectorAll('#who button')[1].click());
    check('two seats, two turntables', await ev(() => !document.getElementById('seat1').hidden));
    await ev(() => document.getElementById('crewGo').click()); await H.sleep(500);
    await page.keyboard.down('ArrowUp'); await H.sleep(900); await page.keyboard.up('ArrowUp');
    const sp = await ev(() => ({ n: window.SC.g.players.length, moved: window.SC.g.players[1].car.y > -11, hud: !document.getElementById('phud1').hidden }));
    check('two players, player 2 drives with the arrows, each has a HUD', sp.n === 2 && sp.moved && sp.hud, sp);
    await H.shot(page, 'test-split');
    // player 2 goes down: player 1 is shown the way, stands beside them, picks them up
    await ev(() => { const g = window.SC.g; g.cars = g.cars.filter((c) => c.who !== 'police'); g.level = 0; });
    await page.keyboard.down('KeyS'); await page.keyboard.down('ArrowDown'); await H.sleep(2200); await page.keyboard.up('KeyS'); await page.keyboard.up('ArrowDown');
    await page.keyboard.press('KeyE'); await page.keyboard.press('Enter'); await H.sleep(400);
    await ev(() => { const w = window.SC.g.players[1].walker; if (w) { w.x += 30; w.hp = 0; } }); await H.sleep(300);
    const dn = await ev(() => ({ down: !!window.SC.g.players[1].down, out: window.SC.g.players[1].out, route: window.SC.navs[0].route.length }));
    check('co-op: player 2 goes down (not out), and player 1 gets the way to them', dn.down && !dn.out && dn.route >= 2, dn);
    await ev(() => { const g = window.SC.g, a = g.players[0].walker, b = g.players[1].walker; if (a && b) { a.x = b.x + 1.5; a.y = b.y; a.vx = a.vy = 0; }
      window.__clear2 = setInterval(() => { const w = g.players[0].walker; if (w) { w.vx = w.vy = 0; g.cars = g.cars.filter((c) => c.who === 'player' || c.parked || Math.hypot(c.x - w.x, c.y - w.y) > 30); } }, 50); });
    await H.sleep(3000); await ev(() => clearInterval(window.__clear2));
    const rv = await ev(() => { const g = window.SC.g, q = g.players[1], a = g.players[0]; const A = a.walker || a.car, B = q.walker;
      return { up: !q.down && !q.out && !!B && B.hp > 0, down: q.down, out: q.out, p1: { walker: !!a.walker, out: a.out, down: !!a.down }, d: A && B ? +Math.hypot(A.x - B.x, A.y - B.y).toFixed(2) : null, end: g.end }; });
    check('...staying beside them picks them up', rv.up, rv);
    await ev(() => { window.SC.prefs.players = 1; });

    console.log('Online');
    const A = await t.open({ own: true });
    await H.sleep(800);
    await A.evaluate(() => { document.querySelectorAll('#who button')[2].click(); document.getElementById('netHost').click(); });
    let code = ''; for (let k = 0; k < 40 && !code; k++) { await H.sleep(500); code = await A.evaluate(() => window.SC.net.peer && window.SC.net.peer.open ? window.SC.net.code : ''); }
    check('a room is made (4 letters)', /^[A-Z]{4}$/.test(code), code);
    if (code) {
      const B = await t.open({ query: '?room=' + code, own: true });
      let here = false; for (let k = 0; k < 40 && !here; k++) { await H.sleep(500); here = await A.evaluate(() => window.SC.net.peerHere); }
      check('the link joins it', here);
      await B.evaluate(() => document.querySelectorAll('#seat1 .roster button')[4].click());
      // (it comes over the network: up to 8 s on a busy computer)
      let pick = false; for (let k = 0; k < 32 && !pick; k++) { await H.sleep(250); pick = await A.evaluate(() => window.SC.prefs.chars[1] === 4); }
      check("the host sees the guest's pick", pick);
      await A.evaluate(() => document.getElementById('crewGo').click()); await H.sleep(2000);
      await B.keyboard.down('KeyW'); await H.sleep(1800); await B.keyboard.up('KeyW');
      const h = await A.evaluate(() => { const b = window.SC.g.players[1].car || window.SC.g.players[1].walker; return { x: b.x, y: b.y }; });
      const gb = await B.evaluate(() => { const b = window.SC.g.players[1].car || window.SC.g.players[1].walker; return { x: b.x, y: b.y, cars: window.SC.g.cars.length }; });
      check('the guest drives player 2 on the host; both screens agree where it is', h.y > -10 && Math.hypot(h.x - gb.x, h.y - gb.y) < 6 && gb.cars > 5, { h, gb });
      await H.shot(B, 'test-online-guest');
    }
    check('no page errors', !t.errors.length, t.errors.slice(0, 5));
  } catch (e) { console.log('  FAIL threw', e && e.stack || e); fails++; }
  await t.close();
  console.log(fails ? `\n${fails} FAILED` : '\nALL OK');
  process.exit(fails ? 1 : 0);
})();
