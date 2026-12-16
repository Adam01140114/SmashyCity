#!/usr/bin/env node
// SmashyCity: the crew, on foot, ramps, split screen and online play, in headless Chrome.
//   node tools/game.test.js          (screenshots in tools/.out/; online needs the internet: PeerJS's broker)
// Needs Chrome and puppeteer-core (tools/harness.js says where it looks).
'use strict';
const H = require('./harness');
let fails = 0;
const check = (name, ok, info) => { console.log((ok ? '  ok   ' : '  FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info) : '')); if (!ok) fails++; };
(async () => {
  // (one world every run - the game makes a new one each time you play from the crew screen: ?seed pins it)
  const t = await H.start({ query: '?seed=413' }); const page = t.page, ev = (f, ...a) => page.evaluate(f, ...a);
  try {
    await H.sleep(1000);
    // (noon and clear for all of it: the light and the weather - sky.js - are tested on purpose, below)
    await ev(() => { window.SC.prefs.tod = 'noon'; window.SC.prefs.weather = 'clear'; });
    console.log('The crew screen');
    check('it opens first, with seven fighters turning on a turntable', await ev(() => document.getElementById('crew').open && document.querySelectorAll('#seat0 .roster button').length === 7 && document.querySelector('#seat0 canvas').width > 0));
    check('it\'s called Smashy City (never Slipstream): the page, the menus', await ev(() => document.title === 'Smashy City' && !/slip\s*stream/i.test(document.documentElement.outerHTML) && /Smashy City/.test(document.querySelector('#menu .label')?.textContent || '')));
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

    // (no sandstorms starting by themselves in the tests - one is tested on purpose, below)
    await ev(() => { window.SC.g.stormIn = 1e9; });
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
    // (from a standstill over 0.7 s, getting up to speed: a run is 8.5 m/s - well past a walk; a busy computer drops frames)
    check('...at a run (over 6 m/s)', runs.every((r) => r.speed > 6), runs.map((r) => +r.speed.toFixed(1)));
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
    let jacked = false; for (let k = 0; k < 3 && !jacked; k++) { await page.keyboard.press('KeyE'); await H.sleep(400); jacked = await ev((id) => { const q = window.SC.g.players[0]; return !!q.car && q.car.id === id && q.car.who === 'player'; }, jack); }
    check('E by a car: carjacked, it is yours', jacked);
    await ev(() => { window.SC.g.players[0].car.hp = 0; }); await H.sleep(400);
    check('a wreck: you climb out, hurt, and the run goes on', await ev(() => { const q = window.SC.g.players[0]; return !!q.walker && q.walker.hp < q.walker.maxHp && !window.SC.g.end; }));

    console.log('Bailing out, the map and the way there');
    await ev(() => { const g = window.SC.g, w = g.p, a = g.cars.find((c) => c.who === 'traffic' && c.hp > 0); a.x = w.x + 2.6; a.y = w.y; a.vx = a.vy = 0; a.v = 0; });
    await page.keyboard.press('KeyE'); await H.sleep(300);
    // (at 20 m/s, whatever car the test grabbed: a slow one, or one up against a wall, never gets there)
    const fast = await ev(() => { const a = window.SC.g.players[0].car; if (!a) return 0; const v = 20; a.vx = Math.sin(a.a) * v; a.vy = Math.cos(a.a) * v; a.v = a.forward = v; return v; });
    const was = await ev(() => window.SC.g.players[0].car?.id);
    await page.keyboard.press('KeyE'); await H.sleep(150);
    const bail = await ev((id) => { const g = window.SC.g, q = g.players[0], w = q.walker, a = g.cars.find((c) => c.id === id); return w ? { v: Math.hypot(w.vx, w.vy), down: w.down > 0, rolling: a ? a.v : 0 } : null; }, was);
    check('E at speed: you dive out, tumbling, and the car rolls on', fast > 12 && bail && bail.down && bail.rolling > 8, { fast, bail });
    await H.sleep(1200);
    await page.keyboard.press('Tab'); await H.sleep(400);
    check('Tab opens the map', await ev(() => document.getElementById('mapDlg').open));
    const box = await ev(() => { const r = document.getElementById('mapCanvas').getBoundingClientRect(); return { x: r.left + r.width * .8, y: r.top + r.height * .25 }; });
    await page.mouse.click(box.x, box.y); await H.sleep(300);
    check('...a tap drops a pin there', await ev(() => window.SC.navs[0].pins.length === 1));
    // one destination at a time: a second tap somewhere else moves it there (the first pin goes)
    const pin1 = await ev(() => ({ x: window.SC.navs[0].pins[0].x, y: window.SC.navs[0].pins[0].y }));
    await page.mouse.click(box.x - 160, box.y + 110); await H.sleep(300);
    const pin2 = await ev(() => { const n = window.SC.navs[0], p = n.pins[0]; return { n: n.pins.length, x: p && p.x, y: p && p.y, target: n.target === p }; });
    check('...one destination at a time: a second tap moves the pin there (the old one goes)', pin2.n === 1 && pin2.target && Math.hypot(pin2.x - pin1.x, pin2.y - pin1.y) > 5, { pin1, pin2 });
    // (a friend going down takes its place on the minimap - and when they're back up, your pin comes back)
    const back = await ev(() => { const n = new (window.SC.navs[0].constructor)(), g = window.SC.g; const mine = n.add(10, 20); n.follow(g, 0, 'P1 (down)', true); const during = n.pins.length === 1 && n.target.follow === 0; n.remove(n.pins[0]); return { during, after: n.pins.length === 1 && n.target === mine }; });
    check('...a friend down takes its place till they\'re back up, then your pin comes back', back.during && back.after, back);
    await H.shot(page, 'test-map');
    await page.keyboard.press('Tab'); await H.sleep(600);
    const way = await ev(() => ({ route: window.SC.navs[0].route.length, next: window.SC.navs[0].next, shown: document.querySelector('#phud0 strong').textContent }));
    check('...and the way there: a route on the minimap, the next turn on screen', way.route >= 2 && /m/.test(way.shown), way);
    await ev(() => window.SC.navs[0].clear());

    console.log('Motorcycles, boats, helicopters, planes');
    await ev(() => { const g = window.SC.g; g.cars = g.cars.filter((c) => c.who !== 'police'); g.level = 0; });
    const spots = await ev(async () => { const W = await import('./city/world.js'), g = window.SC.g, out = {};
      for (let r = 0; r < 40; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
        if (['Breakwater', 'The Sound'].includes(W.zone(g.seed, i, j))) continue;
        for (const o of W.generate(g.seed, i, j).items) if (o.type === 'vehicle' && !out[o.model]) out[o.model] = { x: o.x, y: o.y }; }
      return out; });
    check('the world has somewhere each of them waits (kerbs, docks, helipads, the airstrip)', ['moto', 'boat', 'heli', 'plane'].every((m) => spots[m]), spots);
    for (const [model, hold, goal] of [['moto', 2000, (s) => s.v > 15], ['boat', 2500, (s) => s.v > 10], ['heli', 2500, (s) => s.z > 8], ['plane', 6000, (s) => s.z > 3]]) {
      const s = spots[model]; if (!s) continue;
      await ev((s) => { const q = window.SC.g.players[0]; if (q.walker) { q.walker.x = s.x + 3; q.walker.y = s.y; } }, s); await H.sleep(900);
      const id = await ev((m) => { const g = window.SC.g, w = g.players[0].walker, a = w && g.cars.filter((c) => c.model === m && c.parked).sort((p, q) => Math.hypot(p.x - w.x, p.y - w.y) - Math.hypot(q.x - w.x, q.y - w.y))[0]; if (!a || !w) return null; w.x = a.x - 2.8; w.y = a.y; return a.id; }, model);
      await page.keyboard.press('KeyE'); await H.sleep(300);
      const inIt = await ev((id) => window.SC.g.players[0].car?.id === id, id);
      // (the way ahead clear of traffic: one pulling out in front stopped the motorbike short)
      await ev(() => { const g = window.SC.g, a = g.players[0].car; if (a) g.cars = g.cars.filter((c) => c.who !== 'traffic' || Math.hypot(c.x - a.x, c.y - a.y) > 70); });
      await page.keyboard.down('KeyW'); await H.sleep(hold);
      const st = await ev(() => { const a = window.SC.g.players[0].car; return a ? { v: a.v, z: a.z } : { v: 0, z: 0 }; });
      await page.keyboard.up('KeyW'); await H.shot(page, 'test-' + model);
      check(`${model}: stolen (E), and it ${model === 'heli' || model === 'plane' ? 'flies' : 'goes'}`, !!id && inIt && goal(st), { id, inIt, st });
      if (model === 'heli') {
        const rot = await ev(() => { const a = window.SC.g.players[0].car, m = a && [...window.SC.third.cars.entries()].find(([k]) => k.startsWith(a.id + '|'))?.[1], r = m?.userData.rotor, a0 = r?.userData.blades.rotation.y;
          return new Promise((res) => setTimeout(() => res({ has: !!r, turned: !!r && r.userData.blades.rotation.y !== a0, disc: !!r && r.userData.disc.visible }), 250)); });
        check('heli: its rotor whirls while it flies (a blur disc under the blades)', rot.has && rot.turned && rot.disc, rot);
      }
      await page.keyboard.down('KeyS'); await H.sleep(model === 'heli' ? 7000 : model === 'plane' ? 12000 : 2500); await page.keyboard.up('KeyS');
      const down = await ev(() => { const a = window.SC.g.players[0].car; return a ? { z: a.z, v: a.v, hp: a.hp } : null; });
      if (model === 'heli' || model === 'plane') check(`${model}: S brings it down to land`, down && down.z < .1 && down.hp > 0, down);
      await ev(() => { const a = window.SC.g.players[0].car; if (a && a.v > 9) { a.vx = a.vy = 0; a.v = a.forward = 0; } });
      await page.keyboard.press('KeyE'); await H.sleep(300);
      if (!(await ev(() => !!window.SC.g.players[0].walker))) { check(`${model}: and E gets you out`, false); break; }
    }

    console.log('Police boats');
    // in a boat with the police after you: police boats come out on the water, keep to it, close in and shoot your boat
    if (spots.boat) {
      await ev((s) => { const q = window.SC.g.players[0]; if (q.walker) { q.walker.x = s.x + 3; q.walker.y = s.y; q.walker.gx = undefined; } }, spots.boat); await H.sleep(900);
      await ev(() => { const g = window.SC.g, w = g.players[0].walker, a = w && g.cars.filter((c) => c.model === 'boat' && c.parked).sort((p, q) => Math.hypot(p.x - w.x, p.y - w.y) - Math.hypot(q.x - w.x, q.y - w.y))[0]; if (a && w) { w.x = a.x - 2.8; w.y = a.y; } });
      await page.keyboard.press('KeyE'); await H.sleep(400);
      const pb0 = await ev(() => { const g = window.SC.g, a = g.players[0].car; if (!a || a.model !== 'boat') return null;
        // (out in the middle of the water, still; three stars; a police boat due now)
        Object.assign(a, { x: Math.floor(a.x / 48) * 48 + 24, vx: 0, vy: 0, v: 0, forward: 0, hp: 100, gx: undefined }); g.level = 3; g.heat = 120; g.seaT = .3; g.cars = g.cars.filter((c) => c.who !== 'police');
        window.__still = setInterval(() => { const b = g.players[0].car; if (b) { b.vx *= .5; b.vy *= .5; } for (const c of g.cars) if (c.who === 'police') c.remove = true; g.players[0].capture = 0; }, 50); return { x: a.x, y: a.y }; });
      let pb = null; const seen = [];
      for (let k = 0; k < 28; k++) { await H.sleep(400); pb = await ev(() => { const g = window.SC.g, a = g.players[0].car, s = g.cars.filter((c) => c.who === 'sea' && c.hp > 0); return a && { hp: Math.round(a.hp), n: s.length, d: s.length ? Math.round(Math.min(...s.map((c) => Math.hypot(c.x - a.x, c.y - a.y)))) : -1, wet: s.every((c) => ['water', 'bridge'].includes(g.world.surface(c.x, c.y))) }; }); if (pb) seen.push(pb.d); if (pb && pb.n && pb.d < 20 && pb.hp < 100) break; }
      await H.shot(page, 'test-police-boat');
      check('police boats: in a boat with stars, one comes out on the water, keeps to it, closes in and shoots your boat', pb0 && pb && pb.n >= 1 && pb.wet && pb.d < 25 && pb.hp < 100 && Math.max(...seen) > pb.d + 15, { pb, seen: seen.join(' ') });
      // no stars: it stops shooting, turns away and leaves you be (a boat at speed takes a moment to turn)
      const seaNow = () => ev(() => { const g = window.SC.g, a = g.players[0].car, s = g.cars.filter((c) => c.who === 'sea' && c.hp > 0); return { level: g.level, shots: s.reduce((n, c) => n + (c.shots || 0), 0), d: s.length && a ? Math.round(Math.min(...s.map((c) => Math.hypot(c.x - a.x, c.y - a.y)))) : 999 }; });
      await ev(() => { const g = window.SC.g; g.level = 0; g.heat = 0; window.__calm = setInterval(() => { g.level = 0; g.heat = 0; }, 50); }); await H.sleep(200);
      const s1 = await seaNow(); await H.sleep(3500); const s2 = await seaNow(); await H.sleep(3500); const s3 = await seaNow();
      check('...lose the stars and it stops shooting, turns back and heads off', s3.shots === s1.shots && s3.d > s2.d && s3.d > s1.d + 12, { s1, s2, s3 });
      await ev(() => clearInterval(window.__calm));
      // the police helicopter overhead (4 stars): its rotor whirls too
      await ev(() => { const g = window.SC.g; g.level = 4; g.heat = 200; }); await H.sleep(1200);
      const ch = await ev(() => { const r = window.SC.third.heli?.userData.rotor, a0 = r?.userData.blades.rotation.y; return new Promise((res) => setTimeout(() => res({ has: !!r, turned: !!r && r.userData.blades.rotation.y !== a0, shown: !!window.SC.third.heli?.visible }), 250)); });
      check('...and the police helicopter overhead: its rotor whirls', ch.has && ch.turned && ch.shown, ch);
      await ev(() => { const g = window.SC.g; clearInterval(window.__still); g.level = 0; g.heat = 0; g.chopper = null; g.cars = g.cars.filter((c) => c.who !== 'sea' && c.who !== 'police'); const a = g.players[0].car; if (a) { a.vx = a.vy = a.v = a.forward = 0; } });
      await page.keyboard.press('KeyE'); await H.sleep(300);
    }

    console.log('The far view');
    // high up in a plane, zoomed right out: what the view takes in is loaded and built, the land past it a plain relief -
    // never black at the edges
    {
      await ev(async () => { const P = await import('./city/physics.js'), g = window.SC.g, q = g.players[0]; g.level = 0; g.heat = 0; const b = q.car || q.walker; const a = P.car(9971, 'parked', 'plane', b.x, b.y, 0, 0); g.cars.push(a); if (q.car) g.eject(q, false); g.board(q, a); Object.assign(a, { z: 40, vz: 0, vx: 0, vy: 50, v: 50, forward: 50, gx: undefined }); window.SC.prefs.zoom[0] = .45; });
      await page.keyboard.down('KeyW'); await H.sleep(3500);
      const fv = await ev(() => { const g = window.SC.g, th = window.SC.third, cx = window.SC.city.cams[0].x, cy = window.SC.city.cams[0].y, R = Math.max(150, g.viewReach || 0); let missing = 0;
        for (const b of g.world.chunks.values()) if (Math.hypot(b.x + 24 - cx, b.y + 24 - cy) < R - 40 && !th.chunks.has(b.id)) missing++;
        const need = Math.ceil(R / 48); let unloaded = 0; for (let i = -need + 1; i < need; i++) for (let j = -need + 1; j < need; j++) { const x = cx + i * 48, y = cy + j * 48; if (Math.hypot(x - cx, y - cy) < R - 60 && !g.world.at(x, y)) unloaded++; }
        return { reach: Math.round(g.viewReach), loaded: g.world.chunks.size, missing, unloaded, far: !!th.farM }; });
      await page.keyboard.up('KeyW'); await H.shot(page, 'test-far-view');
      check('the far view: zoomed right out high up in a plane, all it takes in is loaded and built (a relief of the land past it)', fv.reach > 170 && fv.loaded > 49 && fv.missing <= 2 && fv.unloaded === 0 && fv.far, fv);
      await ev(() => { const g = window.SC.g, q = g.players[0]; window.SC.prefs.zoom[0] = 1; if (q.car) { q.car.z = 0; q.car.vx = q.car.vy = q.car.v = q.car.forward = 0; } });
      await page.keyboard.press('KeyE'); await H.sleep(300);
    }

    console.log('The see-through hole');
    // the hole round you in the 3D view only when something really hides you: none on an open street or with a
    // building behind you; just round you behind a skyscraper, or under an expressway
    {
      await ev(async () => { const P = await import('./city/physics.js'), g = window.SC.g, q = g.players[0]; g.level = 0; g.heat = 0; if (q.car) g.eject(q, false); const w = q.walker; if (w) { const a = P.car(9973, 'parked', 'sedan', w.x + 2, w.y, 0, 0); g.cars.push(a); g.board(q, a); } });
      const put = (x, y, a) => ev((x, y, a) => { const g = window.SC.g, p = g.players[0].car; g.level = 0; g.heat = 0; Object.assign(p, { x, y, a, vx: 0, vy: 0, v: 0, forward: 0, z: 0, vz: 0, gx: undefined }); }, x, y, a);
      const hole = async () => { await H.sleep(1300); return ev(() => +window.SC.third.cut.uCut.value.toFixed(2)); };
      const sk = await ev(async () => { const M = await import('./city/models.js'), W = await import('./city/world.js'), R = await import('./city/roads.js'), g = window.SC.g, hx = M.V, hy = -M.U, n = Math.hypot(hx, hy), out = {};
        for (let r = 0; r < 30 && !(out.sky && out.hw); r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
          if (!out.sky) { const o = W.generate(g.seed, i, j).items.find((o) => o.type === 'skyscraper' && o.h > 14); if (o) { const d = Math.max(o.w, o.l) / 2 + 5; out.sky = { x: o.x - hx / n * d, y: o.y - hy / n * d, fx: o.x + hx / n * (d + 22), fy: o.y + hy / n * (d + 22) }; } }
          if (!out.hw) { const e = R.expressway(g.seed, i, j); if (e && j > e.j0 + 1 && j < e.j1 - 1) out.hw = { x: i * 48 + 24, y: j * 48 + 48 - 2.7 }; } }
        return out; });
      await put(2.7, 40, 0); const open = await hole();
      await put(sk.sky.x, sk.sky.y, 0); const behind = await hole(); await H.shot(page, 'test-hole-behind');
      await put(sk.sky.fx, sk.sky.fy, 0); const front = await hole();
      await put(sk.hw.x, sk.hw.y, Math.PI / 2); const under = await hole();
      check('the 3D view\'s see-through hole only when something hides you: none on an open street or with a building behind you, just round you behind a skyscraper or under an expressway', open === 0 && front === 0 && behind > 2 && behind < 5 && under > 2, { open, behind, front, under });
      await ev(() => { const g = window.SC.g, q = g.players[0]; if (q.car) { q.car.vx = q.car.vy = q.car.v = q.car.forward = 0; } }); await page.keyboard.press('KeyE'); await H.sleep(300);
    }

    console.log('The Behind camera');
    // the cameras cycle (right click, the view button, Square / X): one of them, Behind, sits low behind the car and
    // looks up the road, swinging round after it as it turns
    {
      await ev(async () => { const P = await import('./city/physics.js'), g = window.SC.g, q = g.players[0]; g.level = 0; g.heat = 0; if (q.car) g.eject(q, false); const w = q.walker; if (w) { const a = P.car(9972, 'parked', 'sedan', 2.7, 30, 0, 0); g.cars.push(a); g.board(q, a); } });
      const names = []; for (let k = 0; k < 6 && !/Behind/.test(names[names.length - 1] || ''); k++) { await ev(() => window.SC.view()); await H.sleep(120); names.push(await ev(() => window.SC.prefs.view + ' ' + document.getElementById('notice')?.textContent)); }
      await ev(() => { const a = window.SC.g.players[0].car; Object.assign(a, { x: 2.7, y: 30, a: 0, vx: 0, vy: 12, v: 12, forward: 12, gx: undefined }); });
      await H.sleep(900);
      const bc = await ev(() => { const c = window.SC.third.cams[0], a = window.SC.g.players[0].car, cx = c.position.x, cy = -c.position.z, d = Math.hypot(cx - a.x, cy - a.y), dir = new window.THREE.Vector3(); c.getWorldDirection(dir);
        return { d: +d.toFixed(1), behind: +((a.y - cy) / (d || 1)).toFixed(2), up: +(c.position.y - window.SC.third.gnd(a.x, a.y)).toFixed(1), looks: +(-dir.z).toFixed(2) }; });
      await H.shot(page, 'test-behind-camera');
      check('cameras: one is Behind - low behind the car, looking up the road the way it goes', names.some((n) => /Behind/.test(n)) && bc.d > 4 && bc.d < 14 && bc.behind > .8 && bc.up > 1.2 && bc.up < 6 && bc.looks > .8, { names, ...bc });
      // (back to the usual camera for the tests after)
      await ev(() => { const P = window.SC.prefs; P.view = 0; const a = window.SC.g.players[0].car; if (a) { a.vx = a.vy = a.v = a.forward = 0; } }); await page.keyboard.press('KeyE'); await H.sleep(300);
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
    // (facing north, up the bay's water: whatever way the test before left you looking)
    await ev(() => { const g = window.SC.g, w = g.players[0].walker; g.cars = g.cars.filter((c) => c.who !== 'police'); g.level = 0; window.SC.looks[0].yaw = 0; if (w) { w.x = 24; w.y = 20; w.vx = w.vy = 0; w.hp = w.maxHp; } });
    await page.keyboard.down('KeyW'); await H.sleep(4000); await page.keyboard.up('KeyW');
    const sw = await ev(() => { const q = window.SC.g.players[0], w = q.walker; return { swim: !!w?.swim, out: q.out, down: !!q.down }; });
    check('into the bay on foot: you swim (and don\'t drown)', sw.swim && !sw.out && !sw.down, sw);
    // ...swimming looks it: the crawl as you go (lying forward, the arms windmilling, the gun put away), and the water
    // moves - its surface has swells, and a boat on it rides them
    await page.keyboard.down('KeyW'); await H.sleep(500);
    const swp = await ev(() => { const th = window.SC.third, q = window.SC.g.players[0], f = th.fighters.get(q.idx + '|' + q.ch + '|' + q.pal); const a0 = f?.swimArms?.[0]?.rotation.x;
      return new Promise((res) => setTimeout(() => res({ lie: f && +f.group.rotation.x.toFixed(2), arms: !!f?.swimArms?.[0]?.visible, stroke: f && f.swimArms?.[0]?.rotation.x !== a0, gun: !!f?.gunRig?.visible, water: !!th.waterMat }), 200)); });
    await page.keyboard.up('KeyW');
    check('...swimming: the front crawl (lying forward in the water, the arms windmilling, the gun put away)', swp.lie < -.8 && swp.arms && swp.stroke && !swp.gun && swp.water, swp);
    const skiAt = await ev(async () => { const W = await import('./city/world.js'), g = window.SC.g;
      for (let r = 0; r < 20; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r || ['Breakwater', 'The Sound'].includes(W.zone(g.seed, i, j))) continue; for (const o of W.generate(g.seed, i, j).items) if (o.type === 'vehicle' && o.model === 'jetski') return { x: o.x, y: o.y }; } return null; });
    await ev((s) => { const w = window.SC.g.players[0].walker; if (w && s) { w.x = s.x + 2.5; w.y = s.y; } }, skiAt); await H.sleep(900);
    await ev(() => { const g = window.SC.g, w = g.players[0].walker, a = w && g.cars.filter((c) => c.model === 'jetski' && c.parked).sort((p, q) => Math.hypot(p.x - w.x, p.y - w.y) - Math.hypot(q.x - w.x, q.y - w.y))[0]; if (a && w) { w.x = a.x - 2; w.y = a.y; } });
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
    // in a vehicle the right stick zooms the camera: down further out, up closer; it's kept; R3 puts it back
    await ev(() => { window.SC.prefs.zoom[0] = 1; }); await H.sleep(600);
    const z0 = await ev(() => ({ z: window.SC.prefs.zoom[0], s: window.SC.city.cams[0].s }));
    await ev(() => { window.__pads[0].axes[3] = 1; }); await H.sleep(700); await ev(() => { window.__pads[0].axes[3] = 0; }); await H.sleep(700);
    const zOut = await ev(() => ({ z: window.SC.prefs.zoom[0], s: window.SC.city.cams[0].s, kept: JSON.parse(localStorage.getItem('smashycity.v2')).zoom[0] }));
    await ev(() => { window.__pads[0].axes[3] = -1; }); await H.sleep(500); await ev(() => { window.__pads[0].axes[3] = 0; }); await H.sleep(100);
    const zIn = await ev(() => window.SC.prefs.zoom[0]);
    await tap(11); const zBack = await ev(() => window.SC.prefs.zoom[0]);
    check('...in a car the right stick zooms the camera out (down) and in (up), kept for next time; R3 puts it back', z0.z === 1 && zOut.z < .75 && zOut.s < z0.s * .8 && zOut.kept === zOut.z && zIn > zOut.z * 1.2 && zBack === 1, { z0, zOut, zIn, zBack });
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
    // a helicopter in the air: triangle jumps out - your parachute opens and you float down unhurt; it comes down by itself
    const heli = await ev(() => { const g = window.SC.g, q = g.players[0], w = q.walker, h = g.cars.find((c) => c.p.cls === 'heli');
      if (!h) return null; Object.assign(h, { x: w.x + 2, y: w.y, z: 14, vz: 0, alt: 14, vx: 0, vy: 0, v: 0, hp: 100 }); g.board(q, h); h.z = 14; h.alt = 14; w.hp = w.maxHp; return h.id; });
    let jump = null;
    if (heli != null) {
      await H.sleep(300);
      const hp0 = await ev(() => document.querySelector('#phud0 small').textContent);
      await tap(3); await H.sleep(150);
      const mid = await ev(() => { const w = window.SC.g.players[0].walker; return w ? +w.z.toFixed(1) + (w.chute ? 1000 : 0) : -1; });
      for (let k = 0; k < 80; k++) { await H.sleep(100); if (await ev(() => { const w = window.SC.g.players[0].walker; return !w || w.z <= 0; })) break; }
      jump = await ev((id) => { const g = window.SC.g, w = g.players[0].walker, h = g.cars.find((c) => c.id === id); return { hp: w && Math.round(w.hp), max: w && w.maxHp, z: w && w.z, heliZ: h && +h.z.toFixed(1), out: g.players[0].out || '' }; }, heli);
      jump.mid = mid; jump.tip = hp0;
    }
    check('...in a helicopter in the air: triangle jumps out, a parachute opens, you land unhurt', jump && /jump out/.test(jump.tip) && jump.mid > 1008 && jump.z === 0 && jump.hp === jump.max && !jump.out, jump);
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
    // the map is a 3D landscape (city/map3d.js): the ground's hills, the map's drawing over it, buildings standing up
    await page.keyboard.press('Tab'); await H.sleep(900);
    const m3 = await ev(() => ({ shown: !window.SC.map3d.canvas.hidden, built: !!window.SC.map3d.built, blocks: window.SC.map3d.blocks.count, A: window.SC.map3d.built?.A }));
    await H.shot(page, 'test-map3d'); await page.keyboard.press('Tab'); await H.sleep(200);
    check('...and it is a 3D map of the area: the ground in hills, the buildings standing up', m3.shown && m3.built && m3.blocks > 50, m3);
    await page.keyboard.press('Tab'); await H.sleep(150);
    const kh = await ev(() => document.getElementById('mapHint').textContent); await page.keyboard.press('Tab'); await H.sleep(150);
    check('...opened from the keyboard it gives the mouse hint again', /^Tap the map/.test(kh), kh);
    // sprint: click the left stick (L3) - 1.7 times a run, off a stamina bar that holds 30 s of it and starts filling
    // again the moment you stop; run it dry and you're out of breath till a little comes back
    // (at the plain inland road from before, running along it: road for 40 m ahead; the fighter is Soto - runs 1.3x)
    await ev((S) => { const q = window.SC.g.players[0]; window.SC.looks[0].yaw = 0; if (q.walker) Object.assign(q.walker, { x: S.x, y: S.y - 8, z: 0, vx: 0, vy: 0, stam: 30, tired: false, hp: q.walker.maxHp, inv: 3, down: 0 }); q.sprinted = false;
      const g = window.SC.g; g.cars = g.cars.filter((c) => Math.hypot(c.x - S.x, c.y - S.y - 15) > 30); }, spot);
    await ev(() => { window.__pads[0].axes[1] = -1; }); await H.sleep(500);
    const run1 = await ev(() => { const w = window.SC.g.players[0].walker; return w ? +w.v.toFixed(1) : -1; });
    const full = await ev(() => { const u = document.querySelector('#phud0 u'); return { shown: !u.hidden, label: getComputedStyle(u, '::after').content }; });
    // (held till the game sees it: on a busy computer a quick tap can fall between frames)
    const holdL3 = async () => { await ev(() => { const x = window.__pads[0].buttons[10]; x.pressed = true; x.value = 1; });
      for (let k = 0; k < 20 && !(await ev(() => window.SC.g.players[0].walker?.sprint)); k++) await H.sleep(100);
      await ev(() => { const x = window.__pads[0].buttons[10]; x.pressed = false; x.value = 0; }); };
    await holdL3(); await H.sleep(400);
    const spr = await ev(() => { const w = window.SC.g.players[0].walker; return { v: +w.v.toFixed(1), sprint: w.sprint, stam: +w.stam.toFixed(1), tip: document.querySelector('#phud0 small').textContent, bar: !document.querySelector('#phud0 u').hidden, k: +document.querySelector('#phud0 u i').style.transform.replace(/[^0-9.]/g, '') }; });
    check('on foot you run at 12.75 m/s (Soto 1.3x), and L3 sprints at 1.7 times that, off a stamina bar always on screen', run1 > 15.5 && run1 < 17.7 && full.shown && /STAMINA/.test(full.label) && spr.sprint && spr.v > run1 * 1.55 && spr.v < run1 * 1.9 && spr.stam < 30 && spr.k < 1 && /^Sprinting$/.test(spr.tip) && spr.bar, { run1, full, ...spr });
    await ev(() => { window.SC.g.players[0].walker.stam = 20; }); await H.sleep(200);
    await tap(10); const s0 = await ev(() => window.SC.g.players[0].walker.stam); await H.sleep(800);
    const fill = await ev(() => { const w = window.SC.g.players[0].walker; return { sprint: w.sprint, stam: +w.stam.toFixed(2), v: +w.v.toFixed(1) }; });
    check('...stop sprinting and the bar starts filling again straight away (full again in about 12 s)', !fill.sprint && fill.stam > s0 + 1 && fill.v < run1 * 1.2, { s0, ...fill });
    await holdL3(); await ev(() => { window.SC.g.players[0].walker.stam = .2; }); await H.sleep(500);
    const tired = await ev(() => { const w = window.SC.g.players[0].walker; return { v: +w.v.toFixed(1), sprint: w.sprint, tired: w.tired, tip: document.querySelector('#phud0 small').textContent }; });
    check('...run the bar dry and you\'re out of breath: back to a run', !tired.sprint && tired.tired && tired.v < run1 * 1.2 && /Out of breath/.test(tired.tip), tired);
    await ev(() => { window.SC.g.players[0].walker.stam = 1; }); await tap(10); await H.sleep(150);
    check('...and L3 does nothing till a little has come back', await ev(() => !window.SC.g.players[0].walker.sprint));
    await ev(() => { window.__pads[0].axes[1] = 0; const w = window.SC.g.players[0].walker; w.stam = 30; w.tired = false; });
    // (on the keyboard: hold left Shift as you run)
    await page.keyboard.down('KeyW'); await page.keyboard.down('ShiftLeft'); await H.sleep(500);
    const kbs = await ev(() => { const w = window.SC.g.players[0].walker; return { sprint: w.sprint, v: +w.v.toFixed(1) }; });
    await page.keyboard.up('ShiftLeft'); await page.keyboard.up('KeyW');
    check('...on the keyboard, holding left Shift sprints', kbs.sprint && kbs.v > run1 * 1.4, kbs);
    await ev(() => { const w = window.SC.g.players[0].walker; w.stam = 30; w.tired = false; w.vx = w.vy = 0; });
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
      // (a car in one piece: one already knocked about can be shot to nothing before its driver's hit twice)
      Object.assign(a, { x: w.x + sx * 14, y: w.y + sy * 14, a: yaw + Math.PI, vx: -sx * 6, vy: -sy * 6, v: 6, who: 'traffic', parked: false, hp: 100, driver: 100, glass: 0 });
      let shots = 0; while (a.who === 'traffic' && shots < 25) { W.shoot(g, w, yaw); shots++; }
      return { id: a.id, who: a.who, shots, glass: a.glass, coast: a.coast };
    });
    check('shooting through the windscreen cracks it and can kill the driver (the car\'s anyone\'s then)', sh.who === 'parked' && sh.glass > .5 && sh.coast > 0, sh);
    await H.sleep(3500);
    const st = await ev((id) => { const a = window.SC.g.cars.find((c) => c.id === id); return a ? { v: +a.v.toFixed(2), who: a.who } : null; }, sh.id);
    check('...it swerves off and rolls to a stop, empty', st && st.v < 1 && st.who === 'parked', st);
    // (nothing else by it to get into instead: E takes the nearest)
    await ev((id) => { const g = window.SC.g, a = g.cars.find((c) => c.id === id), w = g.players[0].walker; if (a && w) { w.x = a.x + 2.5; w.y = a.y; g.cars = g.cars.filter((c) => c === a || Math.hypot(c.x - a.x, c.y - a.y) > 12); } }, sh.id);
    await H.sleep(300); await page.keyboard.press('KeyE'); await H.sleep(500);
    check('...and you can take it', await ev((id) => window.SC.g.players[0].car?.id === id, sh.id));

    console.log('Expressways and bridges (stacked roads)');
    {
      // (in a car of your own, no police about)
      await ev(async () => { const P = await import('./city/physics.js'), g = window.SC.g, q = g.players[0]; g.level = 0; g.heat = 0; for (const c of g.cars) if (c.who === 'police') c.remove = true;
        if (!q.car) { const w = q.walker, a = P.car(9979, 'parked', 'sedan', w.x + 2, w.y, 0, 0); g.cars.push(a); g.board(q, a); } q.car.hp = 100; });
      const gen = await ev(async () => { const R = await import('./city/roads.js'), W = await import('./city/world.js'), s = window.SC.g.world.seed, r = R.expressway(s, 4, 3), b = W.generate(s, 4, 3);
        return { run: r, spans: b.items.filter((o) => o.type === 'span').length, guards: b.items.filter((o) => o.type === 'guard').length }; });
      check('an expressway runs through the city near the start, its deck on piers, with on and off ramps', !!gen.run && gen.run.j1 - gen.run.j0 > 10 && gen.spans >= 3 && gen.guards > 20, gen);
      // up the east on-ramp at chunk (4,3) (its foot at y=152): onto the deck, ~6 m up
      await ev(() => { const g = window.SC.g, p = g.players[0].car; Object.assign(p, { x: 227.25, y: 146, a: 0, vx: 0, vy: 16, v: 16, z: 0, vz: 0, gx: undefined }); });
      await page.keyboard.down('KeyW'); await H.sleep(2300); await page.keyboard.up('KeyW');
      const up = await ev(() => { const p = window.SC.g.players[0].car; return { y: Math.round(p.y), z: +p.z.toFixed(2), floor: +(p.floor || 0).toFixed(2), deck: !!p.deck }; });
      await H.shot(page, 'test-expressway');
      check('...drive up the on-ramp and you are up on the deck (it holds you, ~6 m over the street)', up.deck && up.z > 4.5 && Math.abs(up.z - up.floor) < .1, up);
      // out of the car up there: you stand on the deck
      await ev(() => { const p = window.SC.g.players[0].car; p.vx *= .2; p.vy *= .2; });
      await page.keyboard.press('KeyE'); await H.sleep(700);
      const foot = await ev(() => { const w = window.SC.g.players[0].walker; return w && { z: +w.z.toFixed(2), floor: +(w.floor || 0).toFixed(2) }; });
      check('...get out up there and you stand on the deck', !!foot && foot.z > 4 && Math.abs(foot.z - foot.floor) < .15, foot);
      await page.keyboard.press('KeyE'); await H.sleep(500);
      await ev(async () => { const P = await import('./city/physics.js'), g = window.SC.g, q = g.players[0]; if (!q.car) { const w = q.walker, a = P.car(9978, 'parked', 'sedan', w.x, w.y + 3, 0, 0); g.cars.push(a); g.board(q, a); } });
      // a car on the cross street at y=192 drives under it
      const under = await ev(() => new Promise((res) => { const g = window.SC.g, c = g.cars.find((x) => x.who === 'traffic' && x.hp > 0 && !x.hw), p = g.players[0].car || g.players[0].walker;
        Object.assign(p, { x: 232, y: 230, vx: 0, vy: 0, v: 0, z: 7, gx: undefined });
        // (the street clear ahead of it: another car in the way stops it short)
        for (const o of g.cars) if (o !== c && o !== p && o.y > 176 && o.y < 202 && o.x > 180 && o.x < 280) o.x += 400;
        Object.assign(c, { x: 192, y: 189.3, a: Math.PI / 2, vx: 16, vy: 0, v: 16, z: 0, vz: 0, hp: 100, gx: undefined, stuck: 0 }); c.think = 99; c.ctrl = { turn: 0, gas: .8, brake: 0 };
        const iv = setInterval(() => { c.ctrl = { turn: 0, gas: .8, brake: 0 }; c.think = 99; }, 30);
        setTimeout(() => { clearInterval(iv); c.think = 0; res({ x: Math.round(c.x), z: +c.z.toFixed(2), hit: g.cars.indexOf(c) >= 0 && c.hp }); }, 2700); }));
      check('...and a car on the cross street drives on under it', under.x > 226 && under.z < .2, under);
      // wanted, up there: the police come along the deck after you
      // (far enough from its north end to stay up there - it ends short of a lake: roads.js)
      await ev((r) => { const g = window.SC.g, p = g.players[0].car; Object.assign(p, { x: 218, y: Math.min(390, (r.j1 - 6) * 48), a: 0, vx: 0, vy: 0, v: 0, z: 7, vz: 0, gx: undefined }); g.level = 3; g.heat = 120; }, gen.run);
      await page.keyboard.down('KeyW');
      let cops = 0; for (let k = 0; k < 20 && !cops; k++) { await H.sleep(400); cops = await ev(() => window.SC.g.cars.filter((c) => c.who === 'police' && c.hp > 0 && c.z > 3 && c.deck).length); }
      await page.keyboard.up('KeyW');
      check('...wanted up there: police cars come along the deck after you', cops > 0, cops);
      await ev(() => { const g = window.SC.g; g.level = 0; g.heat = 0; for (const c of g.cars) if (c.who === 'police') c.remove = true; });
      // east-west expressways too, a level up where they cross the north-south ones (the decks stacked)
      const st = await ev(async () => { const R = await import('./city/roads.js'), W = await import('./city/world.js'), s = window.SC.g.world.seed;
        let c = null; for (let j = -30; j < 30 && !c; j++) if (R.expresswayEW(s, 4, j) && R.expressway(s, 4, j)) c = [4, j];
        const sp = W.generate(s, c[0], c[1]).items.filter((o) => o.type === 'span').map((o) => ({ ax: o.ax, h: o.a0 - o.g }));
        return { c, ns: sp.find((o) => o.ax === 'y')?.h, ew: sp.find((o) => o.ax === 'x')?.h }; });
      await ev((c) => { const g = window.SC.g, p = g.players[0].car; g.level = 0; g.heat = 0; Object.assign(p, { x: c[0] * 48 + 2, y: c[1] * 48 + 24 - 2.1, a: Math.PI / 2, vx: 14, vy: 0, v: 14, z: 14, vz: 0, gx: undefined }); }, st.c);
      await H.sleep(800); await page.keyboard.down('KeyW'); let lo = 99;
      for (let k = 0; k < 8; k++) { await H.sleep(150); const f = await ev((c) => { const p = window.SC.g.players[0].car; return p.x > c[0] * 48 + 14 && p.x < c[0] * 48 + 34 ? p.floor : 99; }, st.c); lo = Math.min(lo, f); }
      await page.keyboard.up('KeyW'); await H.shot(page, 'test-stacked');
      check('...and east-west ones cross over them a level up (decks stacked: you drive over the other one)', st.ew - st.ns > 5.5 && lo > st.ns + 5 && lo < 99, { ...st, lo: +lo.toFixed(1) });
      // ...joined: a connector ramp from the upper deck down onto the lower one (an interchange)
      await ev((c) => { const p = window.SC.g.players[0].car; Object.assign(p, { x: c[0] * 48 + 24 + 11.25, y: c[1] * 48 + 34, a: 0, vx: 0, vy: 10, v: 10, z: 13, vz: 0, gx: undefined }); }, st.c);
      await H.sleep(700); await page.keyboard.down('KeyW'); let path = [];
      for (let k = 0; k < 14; k++) { await H.sleep(200); path.push(await ev(() => { const p = window.SC.g.players[0].car; return [Math.round(p.y), +(p.floor || 0).toFixed(1)]; })); }
      await page.keyboard.up('KeyW');
      const fl = path.map((r) => r[1]);
      check('...and joined: a connector ramp leads from the upper deck down onto the lower one', fl[0] > 9 && Math.min(...fl.slice(-4)) > 4.5 && Math.max(...fl.slice(-4)) < 7.5, path.filter((_, k) => k % 3 === 0));
      // an ocean bridge: high over the water, a road on it (not the sea)
      const br = await ev(async () => { const W = await import('./city/world.js'), g = window.SC.g, s = g.world.seed;
        for (let r = 1; r < 12; r++) for (let oi = -r; oi <= r; oi++) for (let oj = -r; oj <= r; oj++) if (W.ocean(s, oi, oj)) return { x: oi * 864 + 300, y: (oj * 18 + 9) * 48 + 24 + 2.5 };
        return null; });
      await ev((b) => { const p = window.SC.g.players[0].car; Object.assign(p, { x: b.x, y: b.y, a: Math.PI / 2, vx: 14, vy: 0, v: 14, z: 20, vz: 0, gx: undefined }); }, br);
      await H.sleep(2200);
      const on = await ev(() => { const g = window.SC.g, p = g.players[0].car; return { z: +p.z.toFixed(1), floor: +(p.floor || 0).toFixed(1), surface: p.surface, below: g.world.surface(p.x, p.y), wet: +p.wet.toFixed(2), hp: Math.round(p.hp) }; });
      await H.shot(page, 'test-bridge');
      check('a bridge across the ocean: high over the water, and you drive on it (dry)', on.floor > 10 && Math.abs(on.z - on.floor) < .2 && on.surface === 'road' && on.below === 'water' && on.wet === 0, on);
      // the map draws them (orange)
      await ev(() => { const g = window.SC.g, p = g.players[0].car; Object.assign(p, { x: 218, y: 100, z: 7, vx: 0, vy: 0, v: 0, gx: undefined }); });
      await H.sleep(600);
    }

    console.log('Roundabouts, avenues, curved streets');
    {
      const pat = await ev(async () => { const R = await import('./city/roads.js'), s = window.SC.g.world.seed, out = {};
        for (let r = 2; r < 30 && !(out.rb && out.av && out.cr); r++) for (let I = -r; I <= r; I++) for (let J = -r; J <= r; J++) {
          if (!out.rb && R.roundabout(s, I, J)) out.rb = [I, J]; if (!out.av && R.diag(s, I, J) & 1) out.av = [I, J]; if (!out.cr && R.crescent(s, I, J) >= 0) out.cr = [I, J, R.crescent(s, I, J)]; }
        return out; });
      const [I, J] = pat.rb, nx = I * 48, ny = J * 48;
      await ev((x, y) => { const g = window.SC.g, p = g.players[0].car; g.level = 0; g.heat = 0; Object.assign(p, { x: x + 20, y: y - 20, a: 0, vx: 0, vy: 0, v: 0, z: 0, vz: 0, gx: undefined }); }, nx, ny);
      await H.sleep(900);
      const under = await ev((x, y) => { const w = window.SC.g.world; return { ring: w.surface(x + 9.5, y), island: w.surface(x + 1, y + 1), isle: w.near(x, y, 2).some((o) => o.type === 'island') }; }, nx, ny);
      await H.shot(page, 'test-roundabout');
      check('roundabouts at some crossroads in town: a ring of road round a planted island', under.ring === 'road' && under.island === 'grass' && under.isle, { at: pat.rb, ...under });
      // a car coming up to it from the south goes round it (anticlockwise, never over the island) and on out
      const went = await ev((x, y) => new Promise((res) => { const g = window.SC.g, c = g.cars.find((a) => a.who === 'traffic' && a.hp > 0 && !a.hw);
        for (const a of g.cars) if (a !== c && a.who === 'traffic' && Math.hypot(a.x - x, a.y - y) < 40) a.remove = true;
        Object.assign(c, { x: x + 2.7, y: y - 34, a: 0, vx: 0, vy: 10, v: 10, z: 0, gx: undefined, dir: 0, node: { x, y }, planned: false, rb: false, stuck: 0, reverse: 0 });
        let round = false, minR = 99, n = 0; const iv = setInterval(() => { const r = Math.hypot(c.x - x, c.y - y); if (r < 16) minR = Math.min(minR, r); if (c.state === 'Roundabout') round = true;
          if (++n > 150 || round && r > 20) { clearInterval(iv); res({ round, minR: +minR.toFixed(1), out: Math.round(r), hp: Math.round(c.hp) }); } }, 100); }), nx, ny);
      check('...traffic drives round it and out the other side, clear of the island', went.round && went.minR > 5.9 && went.out > 18, went);
      // an avenue cuts across the blocks corner to corner
      const [ai, aj] = pat.av;
      await ev((x, y) => { const p = window.SC.g.players[0].car; Object.assign(p, { x, y, vx: 0, vy: 0, v: 0, z: 0, gx: undefined }); }, ai * 48 + 30, aj * 48 + 18);
      await H.sleep(900);
      const av = await ev((x, y) => { const w = window.SC.g.world; return { mid: w.surface(x + 24, y + 24), off: w.surface(x + 34, y + 14), items: w.at(x + 1, y + 1).items.filter((o) => o.block && Math.abs((o.x - x) - (o.y - y)) < 8).length }; }, ai * 48, aj * 48);
      await H.shot(page, 'test-avenue');
      check('...diagonal avenues cut across the blocks (road down the diagonal, the lots either side of it)', av.mid === 'road' && av.off !== 'road' && av.items === 0, { at: pat.av, ...av });
      const [ci, cj] = pat.cr;
      await ev((x, y) => { const p = window.SC.g.players[0].car; Object.assign(p, { x, y, vx: 0, vy: 0, v: 0, z: 0, gx: undefined }); }, ci * 48 + 24, cj * 48 + 3);
      await H.sleep(900);
      const cr = await ev((x, y) => { const b = window.SC.g.world.at(x + 1, y + 1); return { lines: b?.over?.lines.length || 0, key: b?.key }; }, ci * 48, cj * 48);
      await H.shot(page, 'test-crescent');
      check('...and in the suburbs, crescents and cul-de-sacs off the streets', cr.lines > 0, { at: pat.cr, ...cr });
    }

    console.log('Traffic lights');
    {
      const n = await ev(async () => { const R = await import('./city/roads.js'), s = window.SC.g.world.seed; for (let r = 2; r < 40; r++) for (let I = -r; I <= r; I++) for (let J = -r; J <= r; J++) if (Math.max(Math.abs(I), Math.abs(J)) === r && R.signal(s, I, J)) return [I, J]; return null; });
      await ev((n) => { const g = window.SC.g, q = g.players[0], p = q.car || q.walker; g.level = 0; g.heat = 0; Object.assign(p, { x: n[0] * 48 + 14, y: n[1] * 48 - 16, vx: 0, vy: 0, v: 0, z: 0, gx: undefined }); }, n);
      await H.sleep(1500);
      // wait for a red that lasts a while longer, then send a car at it
      const run = await ev((n) => new Promise(async (res) => { const R = await import('./city/roads.js'), g = window.SC.g, [I, J] = n, x = I * 48, y = J * 48;
        let dir = -1; const pick = () => { for (const d of [0, 1]) if (R.light(I, J, d, g.t) === 'red' && R.light(I, J, d, g.t + 3.6) === 'red') return d; return -1; };
        const t0 = Date.now(); while ((dir = pick()) < 0 && Date.now() - t0 < 12000) await new Promise((r) => setTimeout(r, 100));
        const [dx, dy] = [[0, 1], [1, 0]][dir], c = g.cars.find((a) => a.who === 'traffic' && a.hp > 0 && !a.hw);
        for (const a of g.cars) if (a !== c && a.who === 'traffic' && Math.hypot(a.x - x, a.y - y) < 45) a.remove = true;
        Object.assign(c, { x: x - dx * 32 + dy * 2.7, y: y - dy * 32 - dx * 2.7, a: Math.atan2(dx, dy), vx: dx * 11, vy: dy * 11, v: 11, z: 0, gx: undefined, dir, node: { x, y }, planned: true, next: dir, rb: false, stuck: 0, reverse: 0, think: 0 });
        setTimeout(() => { const to = (x - c.x) * dx + (y - c.y) * dy, stopped = { v: +c.v.toFixed(1), to: +to.toFixed(1), light: R.light(I, J, dir, g.t), state: c.state };
          const p0 = { x: c.x, y: c.y }; let k = 0; const iv = setInterval(() => { if (R.light(I, J, dir, g.t) === 'green' && ++k > 20) { clearInterval(iv); res({ stopped, went: +Math.hypot(c.x - p0.x, c.y - p0.y).toFixed(1) }); } }, 100); }, 3200); }), n);
      await H.shot(page, 'test-traffic-lights');
      check('traffic lights in the middle of town: traffic stops at the line on red, and goes on green', run.stopped.light === 'red' && run.stopped.v < 1 && run.stopped.to > 7 && run.stopped.to < 14 && run.went > 4, { at: n, ...run });
    }

    console.log('Going inside');
    {
      const find = (kind) => ev(async (kind) => { const W = await import('./city/world.js'), g = window.SC.g, s = g.world.seed;
        for (let r = 0; r < 40; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const o = W.generate(s, i, j).items.find((o) => o.type === kind); if (o) return { x: o.x, y: o.y, w: o.w, l: o.l, h: o.h, id: o.id }; }
        return null; }, kind);
      // on foot by a house's wall
      const house = await find('house');
      await ev(async (b) => { const P = await import('./city/physics.js'), g = window.SC.g, q = g.players[0]; g.level = 0; g.heat = 0; for (const c of g.cars) if (c.who === 'police') c.remove = true;
        if (!q.car) { const a = P.car(9977, 'parked', 'sedan', b.x + 6, b.y - b.l / 2 - 6, 0, 0); g.cars.push(a); g.board(q, a); }
        Object.assign(q.car, { x: b.x + 6, y: b.y - b.l / 2 - 6, vx: 0, vy: 0, v: 0, z: 0, gx: undefined }); }, house);
      await H.sleep(1200); await page.keyboard.press('KeyE'); await H.sleep(700);
      await ev((b) => { const w = window.SC.g.players[0].walker; Object.assign(w, { x: b.x, y: b.y - b.l / 2 - .8, vx: 0, vy: 0, gx: undefined }); }, house); await H.sleep(500);
      const tipIn = await ev(() => [...document.querySelectorAll('small')].map((e) => e.textContent).join('|'));
      await page.keyboard.press('KeyE'); await H.sleep(900);
      const inn = await ev(() => { const w = window.SC.g.players[0].walker; return w && { inside: w.inside?.kind, z: Math.round(w.z), floor: Math.round(w.floor), rooms: w.inside?.rooms.map((r) => r.name) }; });
      await H.shot(page, 'test-inside-house');
      check('by a building on foot: "Press E to go in" - and in you go (its rooms, built under it)', /to go in/.test(tipIn) && inn?.inside === 'home' && inn.z < -200 && inn.z === inn.floor && inn.rooms.length === 3, { tipIn, ...inn });
      // its walls hold you in: run at the north wall of the living room for a while
      await page.keyboard.down('KeyW'); await H.sleep(2200); await page.keyboard.up('KeyW');
      const held = await ev(() => { const w = window.SC.g.players[0].walker, r = w.inside; return { inside: !!r, y: +w.y.toFixed(1), z: Math.round(w.z), floor: Math.round(w.floor), maxY: Math.max(...r.rooms.map((k) => k.y1)) }; });
      check('...inside, you stay on its floor and its walls hold you in', held.inside && held.y < held.maxY + .1 && held.z === held.floor, held);
      // cash inside: pick it up
      const cash = await ev(() => new Promise((res) => { const g = window.SC.g, w = g.players[0].walker, c0 = g.coins, o = w.inside.items.find((o) => o.type === 'coin' && !o.gone);
        Object.assign(w, { x: o.x, y: o.y + .4, vx: 0, vy: 0 }); setTimeout(() => res({ before: c0, after: g.coins, z: +(o.z).toFixed(0) }), 500); }));
      check('...there is cash to find inside', cash.after > cash.before, cash);
      // and out by the door you came in
      await ev(() => { const w = window.SC.g.players[0].walker, r = w.inside; Object.assign(w, { x: r.exit.x, y: r.exit.y + .3, vx: 0, vy: 0 }); }); await H.sleep(400);
      const tipOut = await ev(() => [...document.querySelectorAll('small')].map((e) => e.textContent).join('|'));
      await page.keyboard.press('KeyE'); await H.sleep(700);
      const out = await ev((b) => { const w = window.SC.g.players[0].walker; return { inside: !!w.inside, z: +w.z.toFixed(2), d: +Math.hypot(w.x - b.x, w.y - (b.y - b.l / 2 - .8)).toFixed(1) }; }, house);
      check('...and "Press E to go out" by its door: back outside where you went in', /to go out/.test(tipOut) && !out.inside && out.z < .2 && out.d < 1.5, { tipOut, ...out });
      // a pyramid: corridors down to a treasure chamber
      const pyr = await find('pyramid');
      if (pyr) {
        await ev((b) => { const g = window.SC.g, w = g.players[0].walker; Object.assign(w, { x: b.x, y: b.y - b.l / 2 - .8, vx: 0, vy: 0, z: 0, gx: undefined }); }, pyr); await H.sleep(1500);
        await page.keyboard.press('KeyE'); await H.sleep(900);
        const tomb = await ev(() => { const w = window.SC.g.players[0].walker, r = w.inside; return r && { kind: r.kind, rooms: r.rooms.map((k) => k.name), cash: r.items.filter((o) => o.type === 'coin').length, torches: r.items.filter((o) => o.type === 'iglow').length }; });
        await ev(() => { const w = window.SC.g.players[0].walker, r = w.inside, t = r.rooms[r.rooms.length - 1]; Object.assign(w, { x: (t.x0 + t.x1) / 2 - 3, y: (t.y0 + t.y1) / 2 + 2, vx: 0, vy: 0 }); window.SC.looks[0].yaw = -Math.PI / 2; }); await H.sleep(700);
        await H.shot(page, 'test-inside-pyramid');
        check('...a pyramid: torch-lit passages down to a treasure chamber full of gold and cash', tomb?.kind === 'tomb' && tomb.rooms.includes('Treasure chamber') && tomb.cash >= 5 && tomb.torches >= 6, tomb);
        await ev(() => { const g = window.SC.g; g.leave(g.players[0]); }); await H.sleep(300);
      }
      // a hospital's beds mend you
      const hos = await find('hospital');
      if (hos) {
        await ev((b) => { const g = window.SC.g, w = g.players[0].walker; Object.assign(w, { x: b.x, y: b.y - b.l / 2 - .8, vx: 0, vy: 0, z: 0, gx: undefined }); }, hos); await H.sleep(1500);
        await page.keyboard.press('KeyE'); await H.sleep(800);
        const mend = await ev(() => new Promise((res) => { const w = window.SC.g.players[0].walker, r = w.inside, bed = r.beds[0]; w.hp = w.maxHp * .4; const h0 = w.hp;
          Object.assign(w, { x: bed.x, y: bed.y - 1.6, vx: 0, vy: 0 }); setTimeout(() => res({ kind: r.kind, h0: Math.round(h0), h1: Math.round(w.hp) }), 1500); }));
        check('...a hospital: stand by a bed and you mend', mend.kind === 'hospital' && mend.h1 > mend.h0 + 15, mend);
        await ev(() => { const g = window.SC.g; g.leave(g.players[0]); }); await H.sleep(300);
      }
      // the police on foot: wanted, on foot, a K9 police car pulls up - an officer and a dog get out and come for you
      await ev((b) => { const g = window.SC.g, w = g.players[0].walker; Object.assign(w, { x: b.x + 2, y: b.y - b.l / 2 - 9, vx: 0, vy: 0, z: 0, down: 0, gx: undefined }); w.hp = w.maxHp; g.foot = []; }, house);
      await H.sleep(1200);
      await ev(() => { window.__nb = setInterval(() => { const g = window.SC.g; for (const q of g.players) q.capture = Math.min(q.capture, .5); }, 50);
        const g = window.SC.g, w = g.players[0].walker; g.level = 3; g.heat = 120; const a = g.traffic.add('patrol', w.x + 15, w.y - 5, -Math.PI / 2, 3); if (a) { a.k9 = true; a.v = 2; a.vx = -2; a.vy = 0; } });
      let pol = null; for (let k = 0; k < 20; k++) { await H.sleep(250); pol = await ev(() => { const g = window.SC.g, w = g.players[0].walker; return { cops: g.foot.filter((f) => f.kind === 'cop').length, dogs: g.foot.filter((f) => f.kind === 'dog').length, near: Math.min(99, ...g.foot.map((f) => Math.hypot(f.x - w.x, f.y - w.y))), cap: g.players[0].capture, down: w.down > 0 || w.hp < w.maxHp }; }); if (pol.cops && pol.dogs && pol.near < 1.6) break; }
      await H.shot(page, 'test-police-on-foot');
      check('the police on foot: out of a K9 car an officer and a dog run you down (the dog knocks you over, the officer holds you)', pol.cops >= 1 && pol.dogs >= 1 && pol.near < 1.6 && (pol.cap > 0 || pol.down), pol);
      const dogM = await ev(() => { const g = window.SC.g, d = g.foot.find((f) => f.kind === 'dog'), m = d && window.SC.third.footM?.get(d.id); return m ? { feet: (m.feet || []).length, legs: !!m.legs, gun: (m.guns || []).some((x) => x.visible) } : null; });
      check('...the police dog stands and runs on two legs like everyone else (never on all fours), no gun', dogM && dogM.feet === 2 && !dogM.legs && !dogM.gun, dogM);
      // into the house: they come in after you, room to room
      await ev((b) => { const g = window.SC.g, w = g.players[0].walker; Object.assign(w, { x: b.x, y: b.y - b.l / 2 - .8, vx: 0, vy: 0, down: 0, gx: undefined }); }, house); await H.sleep(200);
      await page.keyboard.press('KeyE'); await H.sleep(300);
      let follow = 0; for (let k = 0; k < 30 && follow < 1; k++) { await H.sleep(300); follow = await ev(() => { const g = window.SC.g, r = g.players[0].walker.inside; return r ? g.foot.filter((f) => f.inside === r).length : -1; }); }
      check('...go into a building and they follow you in', follow >= 1, follow);
      // shoot: an officer goes down for a while; a shot by a dog sends it running
      const shot = await ev(async () => { const F = await import('./city/foot.js'), g = window.SC.g, c = g.foot.find((f) => f.kind === 'cop'), d = g.foot.find((f) => f.kind === 'dog');
        if (c) for (let k = 0; k < 3; k++) F.hurtFoot(g, c); if (d) F.scareDogs(g, d.x, d.y, d.z); return { down: c ? +c.down.toFixed(1) : null, scared: d ? +d.scared.toFixed(1) : null }; });
      check('...shoot an officer and he goes down a while; a shot by a dog and it runs off scared', shot.down > 5 && shot.scared > 4, shot);
      await ev(() => { clearInterval(window.__nb); const g = window.SC.g; g.level = 0; g.heat = 0; g.foot = []; for (const q of g.players) q.capture = 0; for (const c of g.cars) if (c.who === 'police') c.remove = true; g.leave(g.players[0]); });
      await H.sleep(400);
      // a skyscraper: the lift to the top floor, the stairs up onto the roof, a helicopter waiting there
      const sky = await find('skyscraper');
      if (sky) {
        await ev((b) => { const g = window.SC.g, w = g.players[0].walker; Object.assign(w, { x: b.x, y: b.y - b.l / 2 - .8, vx: 0, vy: 0, z: 0, gx: undefined }); w.hp = w.maxHp; }, sky); await H.sleep(1500);
        await page.keyboard.press('KeyE'); await H.sleep(500);
        // (put by the lift on the floor's own height there - the ground under a tower isn't always level)
        await ev(async () => { const T = await import('./city/terrain.js'), g = window.SC.g, w = g.players[0].walker, r = w.inside, x = r.lift.x, y = r.lift.y - .4; Object.assign(w, { x, y, vx: 0, vy: 0, gx: undefined }); w.z = w.floor = r.FA - T.ground(g.seed, x, y); }); await H.sleep(400);
        const tipLift = await ev(() => [...document.querySelectorAll('small')].map((e) => e.textContent).join('|'));
        await page.keyboard.press('KeyE'); await H.sleep(500);
        const lv = await ev(() => { const r = window.SC.g.players[0].walker.inside; return r?.tower && { level: r.tower.level, top: r.tower.top }; });
        check('a skyscraper downtown: in its lobby, "take the lift to the top floor" - and up you go', /lift to the top floor/.test(tipLift) && lv && lv.level === lv.top && lv.top >= 4, { lv });
        await ev(async () => { const T = await import('./city/terrain.js'), g = window.SC.g, w = g.players[0].walker, r = w.inside, x = r.up.x - .6, y = r.up.y - .5; Object.assign(w, { x, y, vx: 0, vy: 0, gx: undefined }); w.z = w.floor = r.FA - T.ground(g.seed, x, y); }); await H.sleep(400);
        await page.keyboard.press('KeyE'); await H.sleep(800);
        const roof = await ev((b) => { const g = window.SC.g, w = g.players[0].walker, a = g.cars.filter((c) => c.p.cls === 'heli').sort((p, q) => Math.hypot(p.x - w.x, p.y - w.y) - Math.hypot(q.x - w.x, q.y - w.y))[0];
          return { inside: !!w.inside, z: +w.z.toFixed(1), floor: +w.floor.toFixed(1), h: b.h, heli: a && { d: +Math.hypot(a.x - w.x, a.y - w.y).toFixed(1), z: +a.z.toFixed(1) } }; }, sky);
        await H.shot(page, 'test-roof');
        check('...the stairs up from the top floor: out on the roof, a helicopter on its helipad', !roof.inside && Math.abs(roof.z - roof.h) < 1 && Math.abs(roof.floor - roof.h) < 1 && roof.heli && roof.heli.d < 12 && Math.abs(roof.heli.z - roof.h) < 1, roof);
        // an officer below comes in and up after you (lobby, lift, stairs)
        await ev((b) => { window.__nb = setInterval(() => { const g = window.SC.g; for (const q of g.players) q.capture = 0; }, 50); const g = window.SC.g; g.level = 2; g.heat = 60;
          g.foot = [{ id: 999, kind: 'cop', x: b.x - 3, y: b.y - b.l / 2 - 4, z: 0, vx: 0, vy: 0, vz: 0, a: 0, hp: 100, down: 0, inside: null, door: null, phase: 0, moving: false, cool: 0, scared: 0, wait: 0, r: .42, floor: 0, deck: null, born: g.t }]; }, sky);
        let up = null; for (let k = 0; k < 40; k++) { await H.sleep(500); up = await ev(() => { const g = window.SC.g, f = g.foot.find((f) => f.id === 999), w = g.players[0].walker; return f && { inside: !!f.inside, z: +f.z.toFixed(1), d: +Math.hypot(f.x - w.x, f.y - w.y).toFixed(1) }; }); if (up && !up.inside && up.z > roof.h - 2) break; }
        check('...an officer comes in after you and up (the lift, the stairs) onto the roof', up && !up.inside && up.z > roof.h - 2 && up.d < 8, up);
        await ev(() => { clearInterval(window.__nb); const g = window.SC.g; g.level = 0; g.heat = 0; g.foot = []; for (const q of g.players) q.capture = 0; });
        // the helicopter: in, and up off the roof
        await ev(() => { const g = window.SC.g, w = g.players[0].walker, a = g.cars.filter((c) => c.p.cls === 'heli').sort((p, q) => Math.hypot(p.x - w.x, p.y - w.y) - Math.hypot(q.x - w.x, q.y - w.y))[0]; Object.assign(w, { x: a.x + 2.5, y: a.y, vx: 0, vy: 0 }); }); await H.sleep(300);
        await page.keyboard.press('KeyE'); await H.sleep(300);
        await page.keyboard.down('KeyW'); await H.sleep(1500); await page.keyboard.up('KeyW');
        const lift = await ev(() => { const a = window.SC.g.players[0].car; return a && { cls: a.p.cls, z: +a.z.toFixed(1) }; });
        check('...take the helicopter off the roof', lift?.cls === 'heli' && lift.z > roof.h + 2, lift);
        // (out of it, back over the roof, and off the edge: the parachute opens by itself)
        await ev((b) => { const g = window.SC.g, q = g.players[0]; g.eject(q, false); const w = q.walker; Object.assign(w, { x: b.x - b.w * .31 - 1, y: b.y, z: b.h + 2, vx: -3, vy: 0, vz: 0, gx: undefined }); }, sky);
        let chute = false; for (let k = 0; k < 20 && !chute; k++) { await H.sleep(100); chute = await ev(() => !!window.SC.g.players[0].walker?.chute); }
        check('...off the edge of the roof on foot: your parachute opens', chute, chute);
        let landed = false; for (let k = 0; k < 40 && !landed; k++) { await H.sleep(500); landed = await ev(() => { const w = window.SC.g.players[0].walker; return !!w && w.z < .2; }); }
      }
      // (back by the start for what comes next)
      await ev(() => { const g = window.SC.g, q = g.players[0], b = q.walker || q.car; Object.assign(b, { x: 10, y: -20, z: 0, vx: 0, vy: 0, v: 0, gx: undefined }); if (b.walker) b.hp = b.maxHp; });
      await H.sleep(1200);
    }

    console.log('Mountains');
    {
      const M = await ev(async () => { const Mo = await import('./city/mountain.js'), T = await import('./city/terrain.js'), W = await import('./city/world.js'), s = window.SC.g.world.seed; let M = null;
        for (let r = 0; r < 60 && !M; r++) for (let ai = -r; ai <= r && !M; ai++) for (let aj = -r; aj <= r && !M; aj++) { if (Math.max(Math.abs(ai), Math.abs(aj)) !== r) continue; M = Mo.massif(s, ai * 3 + 1, aj * 3 + 1); }
        let gr = 0; for (let k = 1; k < M.pts.length; k++) { const [a, b] = M.pts[k - 1], [c, d] = M.pts[k], L = Math.hypot(c - a, d - b); if (L > .5) gr = Math.max(gr, Math.abs(T.ground(s, c, d) - T.ground(s, a, b)) / L); }
        const items = []; for (let ci = 0; ci < 3; ci++) for (let cj = 0; cj < 3; cj++) items.push(...W.generate(s, M.ai * 3 + ci, M.aj * 3 + cj).items.map((o) => o.type));
        return { x0: M.x0, y0: M.y0, xt: M.xt, xc: M.xc, yc: M.yc, peak: +(T.height(s, M.xc, M.yc) - T.height(s, M.x0 + 1, M.y0 + 1)).toFixed(1), tunnelFloor: +(T.height(s, M.xt, M.yc) - T.height(s, M.xt, M.y0 + 1)).toFixed(1), grade: +(gr * 100).toFixed(1), len: Math.round(M.len),
          roofs: items.filter((t) => t === 'troof').length, portals: items.filter((t) => t === 'tportal').length, mast: items.includes('mast') }; });
      check('mountains in the snow: a peak with the streets round its foot, a serpentine up it (grades under 18%), a lookout on top', M.peak > 40 && M.grade < 18 && M.len > 400 && M.mast, M);
      // (in a car of your own)
      await ev(async (m) => { const P = await import('./city/physics.js'), g = window.SC.g, q = g.players[0]; g.level = 0; g.heat = 0; g.foot = [];
        if (q.walker?.inside) g.leave(q); if (!q.car) { const w = q.walker, a = P.car(9976, 'parked', 'sedan', w.x + 2, w.y, 0, 0); g.cars.push(a); g.board(q, a); }
        Object.assign(q.car, { x: m.xt + 2.7, y: m.y0 - 6, a: 0, vx: 0, vy: 16, v: 16, z: 0, vz: 0, gx: undefined, hp: 100 }); }, M);
      await H.sleep(1500);
      const surf = await ev((m) => { const w = window.SC.g.world; return { tunnel: w.surface(m.xt + 2, m.y0 + 72), closed: w.surface(m.x0 + 96, m.y0 + 72) }; }, M);
      check('...one street goes straight through in a tunnel (roofed by the mountain, portals at its ends); the others round it are gone', surf.tunnel === 'road' && surf.closed === 'snow' && M.roofs >= 6 && M.portals === 2 && Math.abs(M.tunnelFloor) < 3, { ...surf, roofs: M.roofs, portals: M.portals, floor: M.tunnelFloor });
      await ev((m) => { const p = window.SC.g.players[0].car; if (p) Object.assign(p, { x: m.xt + 2.7, y: m.y0 - 4, a: 0, vx: 0, vy: 18, v: 18, z: 0, vz: 0, gx: undefined }); }, M);
      await page.keyboard.down('KeyW'); let maxZ = 0, y1 = M.y0 - 99;
      for (let k = 0; k < 24; k++) { await H.sleep(250); const r = await ev(() => { const p = window.SC.g.players[0].car; return p && { y: p.y, z: p.z }; }); if (!r) break; y1 = r.y; if (r.y < M.y0 + 140) maxZ = Math.max(maxZ, r.z); if (k === 8) await H.shot(page, 'test-tunnel'); if (r.y > M.y0 + 150) break; }
      await page.keyboard.up('KeyW');
      check('...and you drive through it, end to end, on the road (not over the top)', y1 > M.y0 + 140 && y1 < M.y0 + 400 && maxZ < .6, { through: Math.round(y1 - M.y0), maxZ: +maxZ.toFixed(2) });
      // The Heights: a hill of its own, its streets steep as San Francisco's
      const hill = await ev(async () => { const W = await import('./city/world.js'), T = await import('./city/terrain.js'), s = window.SC.g.world.seed; let f = null;
        // (one with its hill: not one an expressway runs through)
        // (a whole block's: two columns of one make a smaller hill, the third column the bay's or the Strip's)
        for (let r = 0; r < 40 && !f; r++) for (let i = -r; i <= r && !f; i++) for (let j = -r; j <= r && !f; j++) if (Math.max(Math.abs(i), Math.abs(j)) === r && W.zone(s, i, j) === 'The Heights') { const h = T.hillAt(s, i, j); if (h && h.rx === 72) f = [h.x - 72, h.y - 72]; }
        let g = 0; for (const lx of [48, 96]) for (let ly = 0; ly < 144; ly += 2) g = Math.max(g, Math.abs(T.ground(s, f[0] + lx, f[1] + ly + 2) - T.ground(s, f[0] + lx, f[1] + ly)) / 2);
        return { rise: +(T.height(s, f[0] + 72, f[1] + 72) - T.height(s, f[0] + 2, f[1] + 72)).toFixed(1), steepest: +(g * 100).toFixed(1) }; });
      check('The Heights: a hilltop neighbourhood, its streets steep (San Francisco steep: crests to fly off)', hill.rise > 10 && hill.steepest > 15 && hill.steepest < 33, hill);
      // no walls on the roads: nowhere does a street step up or tip over - the Heights' hills stop short of the bay's
      // column, a cliff coast comes down to the other water near it, a mountain keeps off the streets round its foot,
      // a canyon off the streets beside it (the Heights' own steep streets are under 45%; the serpentine's measured
      // above; the ground under a deck's end doesn't count). Four seeds, 1.7 km round the start.
      const walls = await ev(async () => { const W = await import('./city/world.js'), T = await import('./city/terrain.js'), BW = await import('./city/breakwater.js'), out = [];
        for (const s of [window.SC.g.world.seed, 1, 7, 2024]) { const w = new W.World(s);
          for (let i = -36; i <= 36; i++) for (let j = -36; j <= 36; j++) for (let t = 8; t <= 40; t += 4) for (const [x, y, dx, dy] of [[i * 48, j * 48 + t, 0, 1], [i * 48 + t, j * 48, 1, 0]]) {
            const along = Math.abs(T.ground(s, x + dx, y + dy) - T.ground(s, x - dx, y - dy)) / 2, across = Math.abs(T.ground(s, x + 5 * dy, y + 5 * dx) - T.ground(s, x - 5 * dy, y - 5 * dx)) / 10;
            if (along < .45 && across < .45) continue;
            const z = W.zone(s, i, j); if (z === 'Mountain' || BW.inner(x, y)) continue;
            w.stream(x, y); if (w.surface(x, y) !== 'road') continue;
            if (w.near(x, y, 12).some((o) => o.type === 'span' && Math.abs(x - o.x) <= o.w / 2 + 2 && Math.abs(y - o.y) <= o.l / 2 + 2)) continue;
            out.push([s, x, y, z, Math.round(along * 100), Math.round(across * 100)]);
          } }
        return out; });
      check('...no walls on the roads: no street steps up or tips over (bay edges, hills, cliff coasts, mountain feet, canyon rims)', walls.length === 0, walls.slice(0, 6));
      // a desert canyon: a gorge ~20 m deep, the streets over it on bridges
      const C = await ev(async () => { const Cn = await import('./city/canyon.js'), T = await import('./city/terrain.js'), s = window.SC.g.world.seed; let G = null;
        for (let r = 0; r < 60 && !G; r++) for (let ai = -r; ai <= r && !G; ai++) for (let aj = -r; aj <= r && !G; aj++) { if (Math.max(Math.abs(ai), Math.abs(aj)) !== r) continue; G = Cn.gorge(s, ai * 3 + 1, aj * 3 + 1); }
        const x = G.x0 + 72, m = G.mid(x); return { cr: Cn.crossings(G), depth: +(T.height(s, x, m - 22) - T.height(s, x, m)).toFixed(1) }; });
      const [bx, ya] = C.cr[0];
      await ev((x, y) => { const p = window.SC.g.players[0].car; Object.assign(p, { x: x + 2.7, y: y - 18, a: 0, vx: 0, vy: 14, v: 14, z: 0, vz: 0, gx: undefined, hp: 100 }); }, bx, ya);
      await H.sleep(1200); await page.keyboard.down('KeyW'); let top = 0, held = true;
      // (held: your real height - the ground's plus yours above it - is the deck's, all the way over)
      for (let k = 0; k < 12; k++) { await H.sleep(200); const r = await ev(async () => { const T = await import('./city/terrain.js'), R = await import('./city/roads.js'), g = window.SC.g, p = g.players[0].car; return { f: p.floor || 0, off: p.deck ? T.ground(g.world.seed, p.x, p.y) + p.z - R.deckAt(p.deck, p.x, p.y) : 0 }; }); top = Math.max(top, r.f); if (r.f > 3 && Math.abs(r.off) > .3) held = false; if (k === 5) await H.shot(page, 'test-canyon'); }
      await page.keyboard.up('KeyW');
      check('a canyon in the desert: a gorge ~20 m deep, and the streets cross it on bridges you drive over', C.depth > 16 && top > 15 && held, { depth: C.depth, top: +top.toFixed(1), held });
      // a parking garage you can drive up: in at the south, up the east ramp to the first deck
      const PG = await ev(async () => { const W = await import('./city/world.js'), g = window.SC.g, s = g.world.seed;
        for (let r = 0; r < 40; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const o = W.generate(s, i, j).items.find((o) => o.type === 'garage'); if (o) return { x: o.x, y: o.y }; }
        return null; });
      await ev((P) => { const p = window.SC.g.players[0].car; Object.assign(p, { x: P.x + 12, y: P.y - 22, a: 0, vx: 0, vy: 8, v: 8, z: 0, vz: 0, gx: undefined, hp: 100 }); }, PG);
      await H.sleep(1200); await page.keyboard.down('KeyW'); await H.sleep(1700); await page.keyboard.up('KeyW');
      const up1 = await ev(() => { const p = window.SC.g.players[0].car; return { z: +p.z.toFixed(2), floor: +(p.floor || 0).toFixed(2), deck: !!p.deck }; });
      await H.shot(page, 'test-garage');
      check('parking garages you can drive: in at the ground, up the ramp to the next deck', up1.deck && up1.z > 3 && Math.abs(up1.z - up1.floor) < .1, up1);
      // a kart race track out on a dry lake: once round it, timed and scored
      const RT = await ev(async () => { const W = await import('./city/world.js'), s = window.SC.g.world.seed;
        for (let r = 0; r < 60; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (Math.max(Math.abs(i), Math.abs(j)) === r && W.landmark(s, i, j, W.zone(s, i, j)) === 'racetrack') return [i * 48, j * 48];
        return null; });
      const lap = await ev((o) => new Promise(async (res) => { const R = await import('./city/roads.js'), g = window.SC.g, p = g.players[0].car, pts = R.raceTrack(0), got = [], emit = g.emit;
        g.emit = function (k, d) { if (k === 'award') got.push(d.label); return emit.apply(this, arguments); };
        let k = 0; Object.assign(p, { x: o[0] + pts[0][0], y: o[1] + pts[0][1], z: 0, vx: 0, vy: 0, v: 0, gx: undefined });
        const route = []; for (let n = 0; n < pts.length - 1; n++) for (let s = 0; s < 3; s++) { const a = pts[n], b = pts[n + 1]; route.push([a[0] + (b[0] - a[0]) * s / 3, a[1] + (b[1] - a[1]) * s / 3]); }
        route.push(...route.slice(0, 8));
        const iv = setInterval(() => { const q = route[k++]; if (!q) { clearInterval(iv); g.emit = emit; res(got); return; } p.x = o[0] + q[0]; p.y = o[1] + q[1]; p.vx = p.vy = 0; p.z = 0; }, 40); }), RT);
      check('a kart race track out on a dry lake: a lap round it is timed and scored', lap.some((l) => /^Lap \d/.test(l)), lap);
      // an airport: a runway down the middle of a dry lake, planes on the apron - take off from it
      const AP = await ev(async () => { const W = await import('./city/world.js'), s = window.SC.g.world.seed;
        for (let r = 0; r < 60; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (Math.max(Math.abs(i), Math.abs(j)) === r && W.zone(s, i, j) === 'Airport') { const ai = Math.floor(i / 3), aj = Math.floor(j / 3), t = {};
          for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) for (const o of W.generate(s, ai * 3 + a, aj * 3 + b).items) t[o.model || o.type] = (t[o.model || o.type] || 0) + 1;
          return { x0: ai * 144, y0: aj * 144, planes: t.plane || 0, terminal: !!t.terminal, tower: !!t.atctower }; }
        return null; });
      const fly = await ev(async (A) => { const P = await import('./city/physics.js'), g = window.SC.g, q = g.players[0];
        const a = P.car(9975, 'parked', 'plane', A.x0 + 16, A.y0 + 80, Math.PI / 2, 0); g.cars.push(a); if (q.car) g.eject(q, false); g.board(q, a); a.gx = undefined;
        await new Promise((r) => setTimeout(r, 900)); return { runway: g.world.surface(A.x0 + 72, A.y0 + 80), grass: g.world.surface(A.x0 + 72, A.y0 + 100) }; }, AP);
      await page.keyboard.down('KeyW'); await H.sleep(6500); await page.keyboard.up('KeyW');
      const up = await ev(() => { const a = window.SC.g.players[0].car; return a && { cls: a.p.cls, z: +a.z.toFixed(1) }; });
      await H.shot(page, 'test-airport');
      check('airports on some dry lakes: a runway, planes on the apron, a terminal and a tower - and you can take off down the runway', AP.planes >= 2 && AP.terminal && AP.tower && fly.runway === 'road' && fly.grass === 'grass' && up?.cls === 'plane' && up.z > 3, { ...AP, ...fly, up });
      await ev(async () => { const P = await import('./city/physics.js'), g = window.SC.g, q = g.players[0]; if (q.car) g.eject(q, false); const w = q.walker; if (w) { Object.assign(w, { z: 0, vz: 0, chute: false }); const a = P.car(9974, 'parked', 'sedan', w.x + 2, w.y, 0, 0); g.cars.push(a); g.board(q, a); } });
      await H.sleep(800);
      // a sandstorm in the desert: the air thick with sand, a notice, a wind (well inside the dunes: the wind can push
      // a parked car a few metres - from the desert's edge, out of it)
      const storm = await ev(async () => { const W = await import('./city/world.js'), g = window.SC.g, s = g.world.seed;
        let d = null; for (let r = 0; r < 60 && !d; r++) for (let i = -r; i <= r && !d; i++) for (let j = -r; j <= r && !d; j++) if (Math.max(Math.abs(i), Math.abs(j)) === r && [-1, 0, 1].every((u) => [-1, 0, 1].every((v) => W.zone(s, i + u, j + v) === 'Dune sea'))) d = [i * 48 + 24, j * 48 + 3];
        const p = g.players[0].car; Object.assign(p, { x: d[0], y: d[1], z: 0, vx: 0, vy: 0, v: 0, gx: undefined }); g.stormIn = 0; g.storm = 0; return d; });
      await H.sleep(3500);
      const st = await ev(() => { const g = window.SC.g; return { k: +g.stormK.toFixed(2), left: +(g.storm || 0).toFixed(1), notice: [...document.querySelectorAll('.notice,#notice')].map((e) => e.textContent).join('|') }; });
      await H.shot(page, 'test-sandstorm');
      check('...and now and then out in the desert, a sandstorm (a notice, the air orange with blowing sand, a wind)', st.k > .5 && st.left > 10, st);
      await ev(() => { const g = window.SC.g; g.storm = 0; g.stormIn = 1e9; });
      // stunts: a long jump with a spin in the air - its length and the 360 are scored, as well as the air
      const aw = await ev(() => new Promise((res) => { const g = window.SC.g, p = g.players[0].car, got = [], emit = g.emit; g.level = 0;
        g.emit = function (k, d) { if (k === 'award') got.push(d.label); return emit.apply(this, arguments); };
        Object.assign(p, { x: 10, y: -60, a: 0, vx: 0, vy: 30, v: 30, z: 3, vz: 9, omega: 13, gx: undefined, hp: 100 });
        setTimeout(() => { g.emit = emit; res(got); }, 2200); }));
      check('stunts: off a jump, its air, its length and a 360 in the air are each scored', aw.includes('Big air') && aw.some((l) => /Long jump/.test(l)) && aw.some((l) => /360/.test(l)), aw);
      await ev(() => { const g = window.SC.g, q = g.players[0], b = q.car || q.walker; Object.assign(b, { x: 10, y: -20, z: 0, vx: 0, vy: 0, v: 0, gx: undefined }); });
      await H.sleep(1200);
    }

    console.log('Oceans, the air war, parachutes, healing');
    // oceans: huge open water (an 18 x 18 area, ~770 m), a road and a beach round it, boats out on the water
    const oc = await ev(async () => { const W = await import('./city/world.js'), g = window.SC.g, s = g.world.seed; let o = null;
      for (let r = 1; r < 6 && !o; r++) for (let oi = -r; oi <= r && !o; oi++) for (let oj = -r; oj <= r && !o; oj++) if (W.ocean(s, oi, oj)) o = { oi, oj };
      if (!o) return null; const x0 = o.oi * W.OCEAN, y0 = o.oj * W.OCEAN, M = W.OCEAN / 2; let open = 0, n = 0, boats = 0;
      for (let k = 0; k < 400; k++) { n++; if (g.world.surface(x0 + 14 + Math.random() * (W.OCEAN - 28), y0 + 14 + Math.random() * (W.OCEAN - 28)) === 'water') open++; }
      for (let i = 1; i < W.OC - 1; i++) for (let j = 1; j < W.OC - 1; j++) boats += W.generate(s, o.oi * W.OC + i, o.oj * W.OC + j).items.filter((it) => it.type === 'vehicle' && (it.model === 'boat' || it.model === 'jetski')).length;
      return { ...o, size: W.OCEAN, water: +(open / n).toFixed(2), shore: g.world.surface(x0 + M, y0 + 3), beach: g.world.surface(x0 + M, y0 + 10), boats }; });
    check('oceans: areas of open sea ~770 m across (nearly all water), a road and a beach round them, boats scattered out on it', oc && oc.size > 700 && oc.water > .9 && oc.shore === 'road' && oc.beach === 'sand' && oc.boats >= 20, oc);
    const nr = oc && await ev(async (O) => { const N = new (await import('./city/nav.js')).Nav(), W = await import('./city/world.js'), g = window.SC.g, x0 = O.oi * W.OCEAN, y0 = O.oj * W.OCEAN, M = W.OCEAN / 2;
      N.add(x0 + M, y0 + W.OCEAN - 3); N.update(g, { x: x0 + M, y: y0 + 3, a: 0, v: 0 }, 1); const r = N.route; let len = 0; for (let i = 1; i < r.length; i++) len += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]);
      return { pts: r.length, len: Math.round(len), straight: Math.round(W.OCEAN - 6) }; }, oc);
    check('...the sat-nav takes you round an ocean on the roads, not across it', nr && nr.pts > 3 && nr.len > nr.straight * 1.4, nr);
    // biomes (PLAN-WORLD.md): the desert - a region of it near the start
    const ds = await ev(async () => { const W = await import('./city/world.js'), g = window.SC.g, s = g.world.seed; let reg = null;
      for (let ri = -2; ri <= 1 && !reg; ri++) for (let rj = -2; rj <= 1 && !reg; rj++) if (W.biome(s, ri, rj) === 'desert') reg = [ri, rj];
      if (!reg) return null; const zones = {}, items = {}, at = {};
      for (let i = reg[0] * W.REG; i < (reg[0] + 1) * W.REG; i++) for (let j = reg[1] * W.REG; j < (reg[1] + 1) * W.REG; j++) {
        const b = W.generate(s, i, j), mid = ((i % 3) + 3) % 3 === 1 && ((j % 3) + 3) % 3 === 1; zones[b.zone] = (zones[b.zone] || 0) + 1;
        for (const o of b.items) items[o.type] = (items[o.type] || 0) + 1; if (mid && !at[b.zone]) at[b.zone] = [i * 48, j * 48]; }
      const S = (z, u, v) => at[z] ? g.world.surface(at[z][0] + u, at[z][1] + v) : null;
      return { reg, zones: Object.keys(zones).sort(), pyramids: items.pyramid || 0, small: items.minipyramid || 0, obelisks: items.obelisk || 0, buildings: items.saloon || 0, rock: (items.mesa || 0) + (items.butte || 0), tents: items.tent || 0,
        road: S('Pyramids', 24, 3), sand: S('Dune sea', 24, 24), pond: S('Oasis', 24, 24), shore: S('Oasis', 24, 37) }; });
    check('the desert: a region near the start - pyramids (great and small, obelisks), a western town, an oasis, red-rock canyons, dunes, a dry wash', ds && ['Pyramids', 'Western town', 'Oasis', 'Canyon', 'Dune sea'].every((z) => ds.zones.includes(z)) && ds.pyramids >= 1 && ds.small >= 1 && ds.buildings >= 2 && ds.rock >= 1 && ds.tents >= 1, ds);
    check('...sand off the road (the roads stay paved), the oasis pond is water', ds && ds.road === 'road' && ds.sand === 'sand' && ds.pond === 'water' && ds.shore === 'sand', ds && { road: ds.road, sand: ds.sand, pond: ds.pond, shore: ds.shore });
    const wall = await ev(async () => { const W = await import('./city/world.js'), g = window.SC.g, s = g.world.seed; let p = null;
      for (let ri = -2; ri <= 1 && !p; ri++) for (let rj = -2; rj <= 1 && !p; rj++) if (W.biome(s, ri, rj) === 'desert') for (let i = ri * W.REG; i < (ri + 1) * W.REG && !p; i++) for (let j = rj * W.REG; j < (rj + 1) * W.REG && !p; j++) { const o = W.generate(s, i, j).items.find((o) => o.type === 'pyramid'); if (o) p = o; }
      return p && { x: p.x, y: p.y, w: p.w }; });
    if (wall) {
      // walk into the great pyramid's side: it stops you (its whole base blocks, not just its middle)
      await ev((P) => { const g = window.SC.g, q = g.players[0], b = q.car || q.walker; b.x = P.x; b.y = P.y - P.w / 2 - 6; b.a = 0; if (q.car) { b.vx = b.vy = b.v = b.forward = 0; g.eject(q, false); } const w = q.walker; Object.assign(w, { x: P.x + 8, y: P.y - P.w / 2 - 4, vx: 0, vy: 0, z: 0 }); window.SC.looks[0].yaw = 0; g.level = 0; g.cars = g.cars.filter((c) => c.who !== 'police'); }, wall);
      await H.sleep(800); await page.keyboard.down('KeyW'); await H.sleep(1600); await page.keyboard.up('KeyW');
      const wy = await ev((P) => { const w = window.SC.g.players[0].walker; return w ? { y: +(w.y - (P.y - P.w / 2)).toFixed(2), x: +(w.x - P.x).toFixed(1) } : null; }, wall);
      check('...a pyramid is solid: walking into its side stops you at the foot', wy && wy.y < .2 && wy.y > -1.5, wy);
      await H.shot(page, 'test-desert-pyramid');
      // (back to the plain road by the start for what's next: a plane taking off by the great pyramid flies into it)
      await ev((S) => { const w = window.SC.g.players[0].walker; if (w) { w.x = S.x; w.y = S.y - 8; } }, spot); await H.sleep(600);
    }
    // the snow: a region near the start - cabins, snowy pines, a frozen lake, a ski hill, frozen rivers; ice is slippery
    const sn = await ev(async () => { const W = await import('./city/world.js'), P = await import('./city/physics.js'), g = window.SC.g, s = g.world.seed; let reg = null;
      for (let ri = -2; ri <= 1 && !reg; ri++) for (let rj = -2; rj <= 1 && !reg; rj++) if (W.biome(s, ri, rj) === 'snow') reg = [ri, rj];
      if (!reg) return null; const zones = {}, items = {}, at = {};
      for (let i = reg[0] * W.REG; i < (reg[0] + 1) * W.REG; i++) for (let j = reg[1] * W.REG; j < (reg[1] + 1) * W.REG; j++) {
        const b = W.generate(s, i, j); zones[b.zone] = 1; for (const o of b.items) items[o.type] = (items[o.type] || 0) + 1; if (!at[b.zone]) at[b.zone] = [i * 48, j * 48]; }
      const S = (z, u, v) => at[z] ? g.world.surface(at[z][0] + u, at[z][1] + v) : null;
      return { reg, zones: Object.keys(zones).sort(), cabins: items.cabin || 0, pines: items.snowpine || 0, snowmen: items.snowman || 0, lifts: items.skilift || 0, huts: items.hut || 0,
        snow: S('Snow village', 24, 24), road: S('Snow village', 24, 3), lake: S('Frozen lake', 24, 24), river: S('Frozen river', 24, 24), grip: [P.traction.road, P.traction.snow, P.traction.ice] }; });
    // (pine forests: some are mountains now - pines all over them: mountain.js)
    check('the snow: a region near the start - a village of cabins with snowmen, snowy pines, a frozen lake with huts, a ski hill, frozen rivers', sn && ['Snow village', 'Frozen lake', 'Ski hill'].every((z) => sn.zones.includes(z)) && (sn.zones.includes('Snowy pines') || sn.zones.includes('Mountain')) && sn.cabins >= 2 && sn.pines >= 10 && sn.snowmen >= 1 && sn.lifts >= 3 && sn.huts >= 1, sn);
    check('...snow off the ploughed roads (slower), ice on the lake and the river (slippery)', sn && sn.road === 'road' && sn.snow === 'snow' && sn.lake === 'ice' && (sn.river === null || sn.river === 'ice') && sn.grip[1] < sn.grip[0] && sn.grip[2] < sn.grip[1] * .5, sn && { road: sn.road, snow: sn.snow, lake: sn.lake, river: sn.river, grip: sn.grip });
    // windmill country: tulip fields, windmills, canal towns, polder farms, the grand canal
    const wc = await ev(async () => { const W = await import('./city/world.js'), g = window.SC.g, s = g.world.seed; let reg = null;
      for (let ri = -2; ri <= 1 && !reg; ri++) for (let rj = -2; rj <= 1 && !reg; rj++) if (W.biome(s, ri, rj) === 'windmill') reg = [ri, rj];
      if (!reg) return null; const zones = {}, items = {}, at = {};
      for (let i = reg[0] * W.REG; i < (reg[0] + 1) * W.REG; i++) for (let j = reg[1] * W.REG; j < (reg[1] + 1) * W.REG; j++) {
        const b = W.generate(s, i, j); zones[b.zone] = 1; for (const o of b.items) items[o.type] = (items[o.type] || 0) + 1; if (!at[b.zone]) at[b.zone] = [i * 48, j * 48]; }
      const S = (z, u, v) => at[z] ? g.world.surface(at[z][0] + u, at[z][1] + v) : null;
      return { reg, zones: Object.keys(zones).sort(), mills: items.windmill || 0, houses: items.gable || 0, farms: items.farmhouse || 0, cows: items.cow || 0,
        field: S('Tulip fields', 24, 24), canal: S('Canal town', 12, 24), bridge: S('Canal town', 24, 24), grand: S('Grand canal', 24, 24) }; });
    check('windmill country: tulip fields, windmills, canal towns of gabled houses, polder farms with cows, the grand canal', wc && ['Tulip fields', 'Windmills', 'Canal town', 'Polder farm'].every((z) => wc.zones.includes(z)) && wc.mills >= 3 && wc.houses >= 8 && wc.farms >= 1 && wc.cows >= 3, wc);
    check('...grass in the fields, water in the canals, a footbridge over each canal town canal', wc && wc.field === 'grass' && wc.canal === 'water' && wc.bridge === 'bridge' && (wc.grand === null || wc.grand === 'water'), wc && { field: wc.field, canal: wc.canal, bridge: wc.bridge, grand: wc.grand });
    // volcano land: volcanoes, lava fields, ash plains, obsidian, lava rivers - and lava burns
    const vl = await ev(async () => { const W = await import('./city/world.js'), g = window.SC.g, s = g.world.seed; let reg = null;
      for (let ri = -2; ri <= 1 && !reg; ri++) for (let rj = -2; rj <= 1 && !reg; rj++) if (W.biome(s, ri, rj) === 'volcano') reg = [ri, rj];
      if (!reg) return null; const zones = {}, items = {}, at = {};
      for (let i = reg[0] * W.REG; i < (reg[0] + 1) * W.REG; i++) for (let j = reg[1] * W.REG; j < (reg[1] + 1) * W.REG; j++) {
        const b = W.generate(s, i, j); zones[b.zone] = 1; for (const o of b.items) items[o.type] = (items[o.type] || 0) + 1; if (!at[b.zone]) at[b.zone] = [i * 48, j * 48]; if (b.pond && !at.pool) at.pool = [i * 48, j * 48]; }
      const S = (z, u, v) => at[z] ? g.world.surface(at[z][0] + u, at[z][1] + v) : null;
      return { reg, zones: Object.keys(zones).sort(), volcanoes: items.volcano || 0, trees: items.deadtree || 0, spikes: items.spike || 0, vents: items.vent || 0,
        river: S('Lava river', 24, 24), bridge: S('Lava river', 24, 3), pool: S('pool', 24, 24), ash: S('Ash plains', 24, 24), at: at['Lava river'] }; });
    check('volcano land: volcanoes, lava fields with pools, ash plains with dead trees and steam vents, obsidian spikes, lava rivers', vl && ['Volcano', 'Lava fields', 'Ash plains', 'Obsidian field'].every((z) => vl.zones.includes(z)) && vl.volcanoes >= 1 && vl.trees >= 3 && vl.spikes >= 3 && vl.vents >= 1, vl);
    check('...lava in the rivers and pools (the road bridges the river)', vl && (vl.river === null || vl.river === 'lava' && vl.bridge === 'road') && vl.pool === 'lava' && vl.ash === 'gravel', vl && { river: vl.river, bridge: vl.bridge, pool: vl.pool, ash: vl.ash });
    if (vl && vl.at) {
      // (the player goes to the river's bridge - cars far from everyone are cleared away - then back)
      const burn = await ev(async (A) => { const P = await import('./city/physics.js'), g = window.SC.g, q = g.players[0], b = q.car || q.walker; Object.assign(b, { x: A[0] + 24, y: A[1] + 2, vx: 0, vy: 0, z: 0 });
        const a = P.car(9988, 'parked', 'sedan', A[0] + 24, A[1] + 20, 0, 0); a.parked = true; g.cars.push(a); g.level = 0; return a.id; }, vl.at);
      await H.sleep(1500);
      const bh = await ev((id) => { const a = window.SC.g.cars.find((c) => c.id === id); return a ? { hp: Math.round(a.hp), surface: a.surface } : null; }, burn);
      check('...a car on lava burns (and is soon a wreck)', bh && bh.surface === 'lava' && bh.hp < 60, bh);
      await ev((S) => { const q = window.SC.g.players[0], b = q.car || q.walker; Object.assign(b, { x: S.x, y: S.y - 8, vx: 0, vy: 0 }); }, spot); await H.sleep(600);
    }
    // candy land: gingerbread towns, lollipop forests, cupcake hills, ice cream parks, chocolate rivers
    const cl = await ev(async () => { const W = await import('./city/world.js'), g = window.SC.g, s = g.world.seed; let reg = null;
      for (let ri = -2; ri <= 1 && !reg; ri++) for (let rj = -2; rj <= 1 && !reg; rj++) if (W.biome(s, ri, rj) === 'candy') reg = [ri, rj];
      if (!reg) return null; const zones = {}, items = {}, at = {};
      for (let i = reg[0] * W.REG; i < (reg[0] + 1) * W.REG; i++) for (let j = reg[1] * W.REG; j < (reg[1] + 1) * W.REG; j++) {
        const b = W.generate(s, i, j); zones[b.zone] = 1; for (const o of b.items) items[o.type] = (items[o.type] || 0) + 1; if (!at[b.zone]) at[b.zone] = [i * 48, j * 48]; }
      const S = (z, u, v) => at[z] ? g.world.surface(at[z][0] + u, at[z][1] + v) : null;
      return { reg, zones: Object.keys(zones).sort(), houses: items.ginger || 0, lollipops: items.lollipop || 0, canes: items.candycane || 0, cupcakes: items.cupcake || 0, cones: items.icecream || 0,
        river: S('Chocolate river', 24, 24), bridge: S('Chocolate river', 24, 3), ground: S('Lollipop forest', 24, 24) }; });
    check('candy land: gingerbread towns, lollipop forests, cupcake hills, ice cream parks, chocolate rivers', cl && ['Gingerbread town', 'Lollipop forest', 'Cupcake hills', 'Ice cream park'].every((z) => cl.zones.includes(z)) && cl.houses >= 3 && cl.lollipops >= 5 && cl.canes >= 5 && cl.cupcakes >= 1 && cl.cones >= 3, cl);
    check('...the chocolate river is water to swim and sail (the road bridges it)', cl && (cl.river === null || cl.river === 'water' && cl.bridge === 'bridge') && cl.ground === 'grass', cl && { river: cl.river, bridge: cl.bridge, ground: cl.ground });
    // the military and the medieval: their kinds of places and things
    const mm = await ev(async () => { const W = await import('./city/world.js'), g = window.SC.g, s = g.world.seed, out = {};
      for (const bio of ['military', 'medieval']) { let reg = null;
        for (let ri = -2; ri <= 1 && !reg; ri++) for (let rj = -2; rj <= 1 && !reg; rj++) if (W.biome(s, ri, rj) === bio) reg = [ri, rj];
        if (!reg) { out[bio] = null; continue; } const zones = {}, items = {};
        for (let i = reg[0] * W.REG; i < (reg[0] + 1) * W.REG; i++) for (let j = reg[1] * W.REG; j < (reg[1] + 1) * W.REG; j++) { const b = W.generate(s, i, j); zones[b.zone] = 1; for (const o of b.items) items[o.type] = (items[o.type] || 0) + 1; }
        out[bio] = { zones: Object.keys(zones).sort(), items }; }
      return out; });
    const mi = mm.military, md = mm.medieval;
    check('the military: army bases (barracks, hangars, watchtowers, tanks, fences), solar farms, training grounds, a rail line with a train', mi && ['Army base', 'Solar farm', 'Training ground'].every((z) => mi.zones.includes(z)) && ['barracks', 'watchtower', 'tank', 'mesh', 'solar', 'sandbag', 'target'].every((t) => mi.items[t] > 0), mi && { zones: mi.zones, items: mi.items });
    check('medieval: a castle (a keep, turrets, curtain walls, banners), villages (half-timbered houses, market stalls), fields, oak woods, a river', md && ['Castle', 'Village', 'Fields', 'Oak wood'].every((z) => md.zones.includes(z)) && ['keep', 'turret', 'wall', 'tudor', 'stall', 'banner'].every((t) => md.items[t] > 0), md && { zones: md.zones, items: md.items });
    // the city's landmarks near the start: police and fire stations, a hospital, a school, a gas station, a
    // construction site, a parking garage, skyscrapers downtown, a haunted house in the hills
    const lmk = await ev(async () => { const W = await import('./city/world.js'), g = window.SC.g, s = g.world.seed, n = {}, at = {};
      for (let i = -40; i <= 40; i++) for (let j = -40; j <= 40; j++) { if (W.biomeAt(s, i, j) !== 'city') continue; const z = W.zone(s, i, j), t = W.landmark(s, i, j, z); if (!t) continue; n[t] = (n[t] || 0) + 1; at[t] ??= [i * 48, j * 48]; }
      return { n, gas: at.gas }; });
    check('city landmarks: police and fire stations, hospitals, schools, gas stations, construction sites, garages, skyscrapers, a haunted house', ['policehq', 'firehall', 'hospital', 'school', 'gas', 'construction', 'parkade', 'skyscraper', 'haunted'].every((t) => lmk.n[t] > 0), lmk.n);
    if (lmk.gas) {
      // drive into a gas pump: it blows up
      await ev(async (G) => { const P = await import('./city/physics.js'), g = window.SC.g, q = g.players[0]; if (!q.car) { const w = q.walker, c = P.car(9987, 'parked', 'sport', w.x, w.y, 0, 0); g.cars.push(c); g.board(q, c); } g.level = 0;
        const a = q.car; Object.assign(a, { x: G[0] + 15, y: G[1] + 7.5, z: 0, a: 0, vx: 0, vy: 24, v: 24, forward: 24, hp: 100 }); }, lmk.gas);
      let boomed = false; for (let k = 0; k < 20 && !boomed; k++) { await H.sleep(80); boomed = await ev(() => window.SC.g.fx.some((f) => f.boom)); }
      check('...smash a gas pump and it blows up', boomed, boomed);
      await ev((S) => { const q = window.SC.g.players[0], b = q.car || q.walker; Object.assign(b, { x: S.x, y: S.y - 8, vx: 0, vy: 0, v: 0, forward: 0 }); }, spot); await H.sleep(600);
    }
    // flying: the view follows a plane up, so it stays in the middle (it used to look at the ground under it)
    const pid = await ev(async () => { const P = await import('./city/physics.js'), g = window.SC.g, q = g.players[0], b = q.car || q.walker;
      const a = P.car(9990, 'parked', 'plane', b.x + 3, b.y, 0, 0); g.cars.push(a); if (q.car) g.eject(q, false); g.board(q, a);
      Object.assign(a, { z: 20, vz: 0, a: 0, vx: 0, vy: 42, v: 42, forward: 42, thr: 1 }); window.SC.city.cams[0] = {}; g.level = 2; g.heat = Math.max(g.heat, 30); g.airT = 1; return a.id; });
    await page.keyboard.down('KeyW'); await H.sleep(1200);
    const ps = await ev(() => { const g = window.SC.g, a = g.players[0].car, c = window.SC.city, [X, Y] = c.map(a.x, a.y, a.z); return { X: Math.round(X), Y: Math.round(Y), w: c.w, h: c.h, z: +a.z.toFixed(1) }; });
    check('a plane up in the air stays in the middle of the screen', ps.z > 10 && Math.abs(ps.X - ps.w / 2) < ps.w * .2 && Math.abs(ps.Y - ps.h / 2) < ps.h * .22, ps);
    // the air war: a police helicopter comes, closes in and shoots
    let air = null; for (let k = 0; k < 40 && !air; k++) { await H.sleep(150); air = await ev(() => { const g = window.SC.g, h = g.cars.find((c) => c.who === 'air'); return h ? { hp: h.hp, notice: document.getElementById('notice')?.textContent || '' } : null; }); }
    check('...police helicopters come after you when you fly (a notice says so)', air && /Police helicopter/.test(air.notice), air);
    let att = null; for (let k = 0; k < 75 && !(att && att.hit); k++) { await H.sleep(200); att = await ev(() => { const g = window.SC.g, a = g.players[0].car, h = g.cars.find((c) => c.who === 'air'); return { d: h ? Math.round(Math.hypot(h.x - a.x, h.y - a.y)) : -1, hit: a.hp < 100, hp: +a.hp.toFixed(1) }; }); }
    check('...it closes in and shoots at you: hits dent your plane', att && att.d >= 0 && att.d < 90 && att.hit, att);
    // shoot back: Q (R1 on a controller) - a helicopter in front of you goes down and explodes where it hits
    const sc0 = await ev(() => window.SC.g.score);
    await page.keyboard.down('KeyQ'); let down = false;
    for (let k = 0; k < 40 && !down; k++) {
      await ev(() => { const g = window.SC.g, a = g.players[0].car, h = g.cars.find((c) => c.who === 'air' && c.hp > 0); a.hp = 100; if (h) Object.assign(h, { x: a.x + Math.sin(a.a) * 30, y: a.y + Math.cos(a.a) * 30, z: a.z + 2, vx: a.vx, vy: a.vy }); });
      await H.sleep(100); down = await ev(() => window.SC.g.cars.some((c) => c.who === 'air' && c.hp <= 0));
    }
    await page.keyboard.up('KeyQ');
    let crashed = null; for (let k = 0; k < 70 && !crashed; k++) { await H.sleep(100); crashed = await ev(() => { const g = window.SC.g, h = g.cars.find((c) => c.who === 'air' && c.hp <= 0); return h && h.boomed ? { z: h.z, boom: g.fx.some((f) => f.boom) } : null; }); }
    const sc1 = await ev(() => window.SC.g.score);
    check('...shoot back (Q / R1): the helicopter goes down and explodes where it hits (+500)', down && crashed && crashed.boom && sc1 - sc0 >= 500, { down, crashed, points: Math.round(sc1 - sc0) });
    await H.shot(page, 'test-air-boom');
    // your plane shot to nothing: the engine dies and it glides down; jump: a parachute
    // (no police from here on: standing about after the landing, they'd bust you and end the run)
    await ev(async () => { const A = await import('./city/air.js'), g = window.SC.g, a = g.players[0].car; for (const h of g.cars) if (h.who === 'air') h.remove = true; g.airT = 99; g.level = 0; g.heat = 0; g.cars = g.cars.filter((c) => c.who !== 'police'); Object.assign(a, { z: 22, hp: 100 }); A.hurt(g, a, 200); });
    await H.sleep(900);
    const eng = await ev(() => { const a = window.SC.g.players[0].car; return { shot: !!a.shot, z: +a.z.toFixed(1), vz: +a.vz.toFixed(1), tip: document.querySelector('#phud0 small').textContent }; });
    check('your plane shot to nothing: the engine dies, it glides down (time to jump), the corner says jump', eng.shot && eng.z > 12 && eng.vz < -2 && eng.vz > -9 && /Engine gone! Press E to jump out/.test(eng.tip), eng);
    // (watch the empty plane from the moment you jump: it crashes while you're still floating down, and a wreck far
    //  from everyone is soon cleared away)
    await ev((id) => { window.__planeBoom = false; clearInterval(window.__pw); window.__pw = setInterval(() => { const a = window.SC.g.cars.find((c) => c.id === id); if (a && a.boomed) { window.__planeBoom = { hp: a.hp, who: a.who }; clearInterval(window.__pw); } }, 40); }, pid);
    await page.keyboard.up('KeyW'); await page.keyboard.press('KeyE'); await H.sleep(600);
    const ch = await ev(() => { const w = window.SC.g.players[0].walker; return w ? { chute: !!w.chute, z: +w.z.toFixed(1), vz: +w.vz.toFixed(1) } : null; });
    let land = null; for (let k = 0; k < 120 && !land; k++) { await H.sleep(100); land = await ev(() => { const w = window.SC.g.players[0].walker; return w && w.z <= 0 ? { hp: Math.round(w.hp), max: w.maxHp, chute: !!w.chute } : null; }); }
    check('...jump out: a parachute opens, you float down at 3.5 m/s and land unhurt', ch && ch.chute && ch.z > 8 && ch.vz >= -3.6 && land && land.hp === land.max && !land.chute, { ch, land });
    let wreck = null; for (let k = 0; k < 60 && !wreck; k++) { await H.sleep(100); wreck = await ev(() => window.__planeBoom || null); }
    check('...and the empty plane goes down and explodes', wreck && wreck.hp === 0, wreck);
    // healed: a green glow on you for a second, the edges of your view flash green
    await ev(() => { const g = window.SC.g, w = g.players[0].walker; w.hp = 40; g.healed(w); });
    await H.sleep(100);
    const hl = await ev(() => ({ healed: +window.SC.g.players[0].walker.healed.toFixed(2), flash: !document.getElementById('heal0').hidden }));
    await H.sleep(1200);
    const hl2 = await ev(() => ({ healed: +window.SC.g.players[0].walker.healed.toFixed(2), flash: !document.getElementById('heal0').hidden }));
    check('healed: your runner (or car) glows green for a second and the edges of your view flash', hl.healed > .7 && hl.flash && hl2.healed <= 0 && !hl2.flash, { hl, hl2 });
    const rk = await ev(() => { const g = window.SC.g, w = g.players[0].walker; let it = null; for (let r = 30; r <= 240 && !it; r += 30) it = g.world.near(w.x, w.y, r).find((o) => o.type === 'repair' && !o.gone); if (!it) return null; Object.assign(w, { x: it.x, y: it.y, vx: 0, vy: 0, hp: 40, healed: 0 }); return { x: Math.round(it.x), y: Math.round(it.y) }; });
    await H.sleep(300);
    const rk2 = await ev(() => { const w = window.SC.g.players[0].walker; return { hp: Math.round(w.hp), healed: w.healed > 0 }; });
    check('...a repair kit heals you and shows it', !rk || rk2.healed && rk2.hp >= 80, { rk, rk2 });
    const kitM = await ev(() => { const th = window.SC.third; return th.kitGeo ? th.kitGeo.attributes.position.count : 0; });
    check('...repair kits look like one in the 3D view: a red case, white crosses, a handle (not a plain block)', kitM > 300, kitM);
    // the frame-rate governor: slow frames (here: 30 ms of busy work in every frame) and it draws fewer pixels; smooth
    // again, and it goes back up
    // (in a car, the 2D view: the 3D view on foot can sit in the band where it neither drops nor rises)
    await ev(async () => { const P = await import('./city/physics.js'), g = window.SC.g, q = g.players[0], w = q.walker; if (w) { const a = P.car(9989, 'parked', 'sedan', w.x + 2, w.y, 0, 0); g.cars.push(a); g.board(q, a); } });
    await H.sleep(1500);
    const q0 = await ev(() => ({ q: window.SC.city.quality ?? 1, w: window.SC.city.w }));
    await ev(() => { window.__slow = true; const burn = () => { if (!window.__slow) return; const t0 = performance.now(); while (performance.now() - t0 < 30); requestAnimationFrame(burn); }; requestAnimationFrame(burn); });
    await H.sleep(3500); const q1 = await ev(() => ({ q: window.SC.city.quality, w: window.SC.city.w })); await ev(() => { window.__slow = false; });
    // (it goes back up after 5 smooth seconds in a row - the first seconds after the slow ones aren't: up to 16 s)
    let q2 = null; for (let k = 0; k < 16; k++) { await H.sleep(1000); q2 = await ev(() => ({ q: window.SC.city.quality, w: window.SC.city.w, gov: window.SC.gov })); if (q2.q > q1.q) break; }
    check('the frame-rate governor: slow frames and it draws fewer pixels, smooth again and it goes back up', q1.q < q0.q && q1.w < q0.w && q2.q > q1.q, { q0, q1, q2 });
    // stay in a plane that's shot down and you go down with it
    await ev(async () => { const P = await import('./city/physics.js'), A = await import('./city/air.js'), g = window.SC.g, q = g.players[0], b = q.walker || q.car;
      const a = P.car(9991, 'parked', 'plane', b.x + 3, b.y, 0, 0); g.cars.push(a); if (q.car) g.eject(q, false); g.board(q, a); Object.assign(a, { z: 8, vz: 0, vx: 0, vy: 30, v: 30, forward: 30 }); A.hurt(g, a, 200); });
    let out = ''; for (let k = 0; k < 60 && !out; k++) { await H.sleep(100); out = await ev(() => window.SC.g.players[0].out || ''); }
    check('...stay in it and you go down with it (Shot down)', out === 'Shot down', out);

    console.log('Wasted');
    // die (not busted) and it's the death camera: black and white, slow motion, the camera round your body, WASTED,
    // then Continue - straight into a new run
    {
      await ev(() => { if (document.getElementById('menu').open || window.SC.g.players[0].out) window.SC.play(true); }); await H.sleep(800);
      await ev(() => { const g = window.SC.g, q = g.players[0]; g.level = 0; g.heat = 0; if (q.car) { q.car.vx = q.car.vy = q.car.v = q.car.forward = 0; } });
      if (await ev(() => !!window.SC.g.players[0].car)) { await page.keyboard.press('KeyE'); await H.sleep(500); }
      await ev(() => { const w = window.SC.g.players[0].walker; if (w) { w.inv = 0; w.hp = 0; } });
      await H.sleep(600);
      const w1 = await ev(() => ({ bw: document.body.classList.contains('wasted'), box: !document.getElementById('wastedBox').hidden, menu: document.getElementById('menu').open, dead: window.SC.third.dead, filter: getComputedStyle(document.querySelector('#game canvas')).filter }));
      await H.sleep(2400);
      const w2 = await ev(() => ({ text: document.querySelector('#wastedBox b').textContent, shown: document.getElementById('wastedBox').classList.contains('show'), ready: document.getElementById('wastedBox').classList.contains('ready') }));
      await H.shot(page, 'test-wasted');
      await page.keyboard.press('Enter'); await H.sleep(700);
      const w3 = await ev(() => ({ end: window.SC.g.end || '', out: window.SC.g.players[0].out || '', bw: document.body.classList.contains('wasted'), box: !document.getElementById('wastedBox').hidden }));
      check('wasted: black and white, the camera on your body, WASTED comes up - then Continue (Enter) starts a new run', w1.bw && w1.box && !w1.menu && w1.dead === 0 && /grayscale/.test(w1.filter) && w2.text === 'WASTED' && w2.shown && w2.ready && !w3.end && !w3.out && !w3.bw && !w3.box, { w1, w2, w3 });
    }

    console.log('Windmills');
    // their sails turn up at the hub, near the top of the tower (they used to sit on the ground: the cash's bobbing
    // took them for a stack of cash)
    {
      await ev(() => { if (document.getElementById('menu').open || window.SC.g.players[0].out) window.SC.play(true); }); await H.sleep(600);
      const mill = await ev(async () => { const W = await import('./city/world.js'), g = window.SC.g; for (let r = 0; r < 40; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const o = W.generate(g.seed, i, j).items.find((o) => o.type === 'windmill' && o.style); if (o) return { x: o.x, y: o.y, h: o.h }; } return null; });
      await ev((m) => { const g = window.SC.g, q = g.players[0], b = q.car || q.walker; Object.assign(b, { x: m.x - 14, y: m.y - 14, vx: 0, vy: 0, v: 0, gx: undefined }); g.level = 0; g.heat = 0; }, mill);
      await H.sleep(1500);
      const sails = await ev((m) => { const th = window.SC.third, out = []; for (const e of th.chunks.values()) for (const s of e.turning || []) if (Math.hypot(s.position.x - m.x, -s.position.z - m.y) < 12) out.push(+(s.position.y - th.gnd(m.x, m.y)).toFixed(1)); return out; }, mill);
      check('windmills: the sails turn at the top of the tower (not on the ground)', mill && sails.length === 1 && sails[0] > mill.h * .7, { mill, sails });
    }

    console.log('The last wanted levels');
    // 4 stars: mines on the road ahead (one under a car goes up); 5 stars: a tank joins the chase and shells you when
    // you're in front of it; 6 stars: a UFO lifts a car in its beam - and shot down, it falls and blows up
    {
      await ev(() => { if (document.getElementById('menu').open || window.SC.g.players[0].out) window.SC.play(true); }); await H.sleep(800);
      await ev(async () => { const P = await import('./city/physics.js'), g = window.SC.g, q = g.players[0]; if (q.walker) { const a = P.car(9970, 'parked', 'sedan', q.walker.x + 2, q.walker.y, 0, 0); g.cars.push(a); g.board(q, a); } const a = q.car; Object.assign(a, { x: 2.7, y: 200, a: 0, vx: 0, vy: 12, v: 12, forward: 12, hp: 100, gx: undefined }); g.mines = []; g.shells = []; g.level = 4; g.heat = 170; g.mineT = 0; window.__hp = setInterval(() => { const c = g.players[0].car; if (c) c.hp = Math.max(c.hp, 60); g.players[0].capture = 0; }, 50); });
      let mines = 0; for (let k = 0; k < 20 && !mines; k++) { await H.sleep(200); mines = await ev(() => (window.SC.g.mines || []).length); }
      const onRoad = await ev(() => (window.SC.g.mines || []).every((m) => window.SC.g.world.surface(m.x, m.y) === 'road'));
      await H.sleep(200);
      const seen = await ev(() => { const th = window.SC.third, v = (th.minePool || []).filter((o) => o.visible); return { shown: v.length, ring: v.every((o) => o.userData.glow && o.userData.glow.visible && o.userData.glow.material.opacity > .3), notice: document.getElementById('notice').textContent }; });
      const went = await ev(() => { const g = window.SC.g, m = g.mines[0], a = g.cars.find((c) => c.who === 'traffic' && c.hp > 0); if (!m || !a) return null; Object.assign(a, { x: m.x, y: m.y, vx: 0, vy: 0, v: 0, z: 0, gx: undefined }); m.age = 1; return { id: a.id, hp: a.hp }; });
      await H.sleep(400);
      const blown = await ev((w) => { const g = window.SC.g, a = g.cars.find((c) => c.id === w?.id); return { hp: a ? Math.round(a.hp) : -1, boom: g.fx.some((f) => f.boom) }; }, went);
      check('4 stars: mines on the road ahead of you - plain to see (a red ring pulsing round each, a warning) - and one under a car goes up', mines >= 3 && onRoad && seen.shown >= mines && seen.ring && /Mines/.test(seen.notice) && went && blown.hp < went.hp - 20 && blown.boom, { mines, onRoad, seen, went, blown });
      await ev(() => { const g = window.SC.g; g.mines = []; g.mineT = 1e9; g.level = 5; g.heat = 300; g.tankT = 0; });
      let tank = null; for (let k = 0; k < 20 && !tank; k++) { await H.sleep(200); tank = await ev(() => { const t = window.SC.g.cars.find((c) => c.model === 'tank'); return t ? { who: t.who, id: t.id } : null; }); }
      await ev(() => { const g = window.SC.g, p = g.players[0].car, t = g.cars.find((c) => c.model === 'tank'); if (t && p) { Object.assign(t, { x: p.x, y: p.y - 40, a: 0, vx: 0, vy: 0, v: 0, gx: undefined, reload: 0 }); Object.assign(p, { vx: 0, vy: 0, v: 0, forward: 0 }); } });
      let shell = false; for (let k = 0; k < 15 && !shell; k++) { await H.sleep(100); shell = await ev(() => (window.SC.g.shells || []).length > 0); }
      await H.sleep(2000);
      const landed = await ev(() => ({ shells: (window.SC.g.shells || []).length, boom: window.SC.g.fx.some((f) => f.boom) }));
      check('5 stars: a tank joins the chase (a police unit) and fires shells at you when you\'re in front of it', tank && tank.who === 'police' && shell && landed.shells === 0, { tank, shell, landed });
      await ev(() => { const g = window.SC.g; g.cars = g.cars.filter((c) => c.model !== 'tank'); g.tankT = 1e9; g.level = 6; g.heat = 480; g.ufoT = 0; });
      let ufo = null; for (let k = 0; k < 30; k++) { await H.sleep(300); ufo = await ev(() => { const g = window.SC.g, u = g.cars.find((c) => c.who === 'ufo'), p = g.players[0].car; return u ? { d: Math.round(Math.hypot(u.x - p.x, u.y - p.y)), z: +u.z.toFixed(1) } : null; }); if (ufo && ufo.d < 10) break; }
      await H.shot(page, 'test-ufo');
      const lift = await ev(() => { const g = window.SC.g, u = g.cars.find((c) => c.who === 'ufo'), a = g.cars.find((c) => c.who === 'traffic' && c.hp > 0); if (!u || !a) return null; Object.assign(a, { x: u.x + 2, y: u.y, vx: 0, vy: 0, v: 0, z: 0, gx: undefined }); u.held = null; u.pick = 0; return a.id; });
      await H.sleep(1500);
      const up = await ev((id) => { const a = window.SC.g.cars.find((c) => c.id === id), u = window.SC.g.cars.find((c) => c.who === 'ufo'); return { z: a ? +a.z.toFixed(1) : -1, beam: u ? +u.beam.toFixed(1) : -1 }; }, lift);
      await ev(() => { const u = window.SC.g.cars.find((c) => c.who === 'ufo'); if (u) u.hp = 0; });
      let gone = false; for (let k = 0; k < 30 && !gone; k++) { await H.sleep(200); gone = await ev(() => !window.SC.g.cars.some((c) => c.who === 'ufo')); }
      await ev(() => { clearInterval(window.__hp); const g = window.SC.g; g.level = 0; g.heat = 0; g.ufoT = 1e9; g.mines = []; g.shells = []; });
      check('6 stars: a UFO comes down over you, its beam lifts a car; shot down it falls and blows up', ufo && ufo.d < 10 && up.z > 2 && up.beam > 0 && gone, { ufo, up, gone });
    }

    console.log('The car shop');
    // the cash you pick up goes in the bank; the shop (G) sells cars for it - press, press again to buy; one you can't
    // afford stays in the shop; the cars you don't own can't be picked on the crew screen. (Kept on this device; the
    // cloud's off in tests.)
    {
      await ev(() => { if (document.getElementById('menu').open) window.SC.play(true); }); await H.sleep(600);
      const b0 = await ev(() => window.SC.prefs.bank); await ev(() => { window.SC.g.coins += 5; }); await H.sleep(300);
      const b1 = await ev(() => window.SC.prefs.bank);
      await ev(() => { window.SC.prefs.bank = 400; window.SC.pause(true); }); await H.sleep(300);
      const shop = await ev(() => ({ title: document.getElementById('title').textContent, cards: document.querySelectorAll('#cars button').length, wallet: document.getElementById('wallet').textContent, cloud: window.SC.cloud.status().state }));
      const press = (k) => ev((k) => [...document.querySelectorAll('#cars button')].find((x) => x.dataset.k === k).click(), k);
      await press('viper'); const mid = await ev(() => window.SC.prefs.owned.includes('viper')); await press('viper'); await H.sleep(200);
      const bought = await ev(() => ({ owned: window.SC.prefs.owned.includes('viper'), bank: window.SC.prefs.bank, model: window.SC.prefs.model, kept: JSON.parse(localStorage.getItem('smashycity.v2')).owned.includes('viper') }));
      await press('phantom'); await press('phantom'); await H.sleep(200);
      const dear = await ev(() => ({ owned: window.SC.prefs.owned.includes('phantom'), bank: window.SC.prefs.bank }));
      const rides = await ev(() => { const r = [...document.querySelectorAll('#seat0 .rides button')], i = window.SC.prefs.owned.length; return { locked: r.filter((b) => b.disabled).length, all: r.length }; });
      check('the car shop: picked-up cash goes in the bank; buy a car with it (press, then again); one too dear stays in the shop', b1 === b0 + 5 && shop.title === 'CAR SHOP' && shop.cards === 11 && shop.wallet === '400' && shop.cloud === 'off' && !mid && bought.owned && bought.bank === 50 && bought.model === 'viper' && bought.kept && !dear.owned && dear.bank === 50 && rides.locked >= 1, { b0, b1, shop, bought, dear, rides });
      await ev(() => { const P = window.SC.prefs; P.model = 'sport'; P.models[0] = 'sport'; document.getElementById('model').value = 'sport'; window.SC.play(); }); await H.sleep(300);
    }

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

    // player 2 the computer: one screen (yours); it follows you, gets out when you're on foot and comes to you, and
    // picks you up when you're down
    await ev(() => window.SC.pick()); await H.sleep(300);
    await ev(() => document.querySelectorAll('#seat1 .p2kind button')[1].click()); await H.sleep(150);
    const cpuCK = await ev(() => ({ shown: !document.querySelector('#seat1 .p2kind').hidden, h3: document.querySelector('#seat1 h3').textContent }));
    await ev(() => document.getElementById('crewGo').click()); await H.sleep(700);
    await ev(() => { const g = window.SC.g; g.level = 0; g.heat = 0; window.__calm2 = setInterval(() => { g.level = 0; g.heat = 0; for (const c of g.cars) if (c.who === 'police') c.remove = true; }, 200); });
    await page.keyboard.down('KeyW'); await H.sleep(3000); await page.keyboard.up('KeyW');
    const cpuC1 = await ev(() => { const g = window.SC.g, A = g.players[0].car || g.players[0].walker, B = g.players[1].car || g.players[1].walker; return { one: document.getElementById('phud1').hidden, cpu: g.cpu, d: Math.round(Math.hypot(A.x - B.x, A.y - B.y)) }; });
    await ev(() => { const a = window.SC.g.players[0].car; if (a) { a.vx = a.vy = a.v = a.forward = 0; } }); await page.keyboard.press('KeyE');
    let cpuC2 = null; for (let k = 0; k < 16; k++) { await H.sleep(500); cpuC2 = await ev(() => { const g = window.SC.g, A = g.players[0].walker, B = g.players[1].walker; return A && B ? { d: +Math.hypot(A.x - B.x, A.y - B.y).toFixed(1) } : null; }); if (cpuC2 && cpuC2.d < 5) break; }
    await ev(() => { const g = window.SC.g; g.lose(g.players[0], 'Wasted'); });
    let cpuC3 = ''; for (let k = 0; k < 16 && cpuC3 !== 'up'; k++) { await H.sleep(500); cpuC3 = await ev(() => { const q = window.SC.g.players[0]; return q.down ? 'down' : q.out ? 'out' : 'up'; }); }
    await ev(() => clearInterval(window.__calm2));
    check('player 2 can be the computer: one screen, it keeps with you, gets out and comes to you on foot, picks you up when you\'re down', cpuCK.shown && /computer/.test(cpuCK.h3) && cpuC1.one && cpuC1.cpu && cpuC1.d < 45 && cpuC2 && cpuC2.d < 5 && cpuC3 === 'up', { cpuCK, cpuC1, cpuC2, cpuC3 });
    await ev(() => { window.SC.prefs.players = 1; window.SC.prefs.p2cpu = false; });

    console.log('Breakwater Run');
    // (the coast south of the start - breakwater.js; its shapes over 100 seeds are tools/breakwater.mjs's)
    {
      const put = (x, y, a, v, z = 0) => ev((x, y, a, v, z) => { const g = window.SC.g, q = g.players[0]; if (!q.car) { const b = q.walker; const c = g.cars.find((c) => c.parked && c.p.cls === 'car' && Math.hypot(c.x - b.x, c.y - b.y) < 30); if (c) g.board(q, c); }
        const c = q.car; Object.assign(c, { x, y, a, vx: Math.sin(a) * v, vy: Math.cos(a) * v, v, forward: v, z, floor: z, vz: 0, hp: 100, gx: undefined }); g.level = 0; g.heat = 0; g.cars = g.cars.filter((k) => k.who !== 'police'); }, x, y, a, v, z);
      const road = await ev(async () => { const B = await import('./city/breakwater.js'); return B.bwRoad(window.SC.g.seed).map((p) => [p[0], p[1]]); });
      const head = (k, d = 1) => Math.atan2(road[k + 3 * d][0] - road[k][0], road[k + 3 * d][1] - road[k][1]);
      await ev(() => { const q = window.SC.g.players[0]; q.road = null; q.roadDone = -9; });
      await put(road[3][0], road[3][1] + 7, head(3), 12); await H.sleep(700);
      const started = await ev(() => { const q = window.SC.g.players[0]; return { on: q.road?.r.id, card: !document.getElementById('circuit').hidden && /Breakwater Run/.test(document.getElementById('circuit').textContent) }; });
      check('Breakwater Run (a road record): drive in past its posts and the clock starts (on the card)', started.on === 'breakwater' && started.card, started);
      const coins0 = await ev(() => { const g = window.SC.g; g.players[0].road.t0 = g.t - 95; return g.coins; });
      const n = road.length - 1; await put(road[n - 4][0], road[n - 4][1], head(n - 7), 12); await H.sleep(700);
      const done = await ev((c0) => { const g = window.SC.g, q = g.players[0], k = Object.keys(g.roads).find((k) => k.includes('|breakwater.')); let saved = null; try { saved = JSON.parse(localStorage.getItem('smashycity.v2')).stats.roads[k]; } catch {} return { on: !!q.road, best: g.roads[k], key: k, saved, cash: g.coins - c0 }; }, coins0);
      check('...out at the far end: your time, your best kept (saved: this world, this way, this kind of car), cash for it', !done.on && done.best > 90 && done.best < 100 && done.saved === done.best && /\|fwd\|/.test(done.key) && done.cash >= 10, done);
      // the waterfront: its name on the minimap, traffic on the coast road (keeping right), the pier a deck to drive
      // (the town's traffic from before cleared: what comes now is the coast's)
      const wf = Math.round(n * .14); await put(road[wf][0], road[wf][1], head(wf), 0); await ev(() => { const g = window.SC.g; g.cars = g.cars.filter((c) => c.who !== 'traffic'); }); await H.sleep(2600);
      const life = await ev(() => { const g = window.SC.g; const cs = g.cars.filter((c) => c.coast && c.curve); return { region: g.region, coast: cs.length, lane: cs.slice(0, 3).map((c) => +Math.min(...c.curve.slice(0, 8).map((p) => Math.hypot(p[0] - c.x, p[1] - c.y))).toFixed(1)) }; });
      check('...the waterfront: its name on the minimap, traffic driving the coast road', life.region === 'Waterfront' && life.coast > 0, life);
      const pier = await ev(async () => { const B = await import('./city/breakwater.js'), g = window.SC.g, P = B.plan(g.seed); return [P.world(P.cove), P.pierY]; });
      await put(pier[0], pier[1], Math.PI / 2, 2, 2.2); await H.sleep(600);
      const onPier = await ev(() => { const c = window.SC.g.p; return { deck: !!c.deck?.pier, z: +c.z.toFixed(2), wet: c.surface }; });
      check('...the pier: a deck over the cove you drive on (not the water under it)', onPier.deck && onPier.z > 1.5 && onPier.wet !== 'water', onPier);
      // the lighthouse found
      const lh = await ev(async () => { const B = await import('./city/breakwater.js'), g = window.SC.g, P = B.plan(g.seed); return [P.world(P.lighthouse.x), P.lighthouse.y]; });
      await put(lh[0] + 6, lh[1] + 14, Math.PI, 0); await H.sleep(500);
      check('...out on the breakwater: you discover the lighthouse', await ev(() => window.SC.g.found.has('bw-lighthouse')));
      await put(2.7, 30, 0, 0); await H.sleep(300);
    }

    console.log('Light and weather');
    {
      const at = (tod, weather) => ev((tod, weather) => new Promise((res) => { const S = window.SC; S.prefs.tod = tod; S.prefs.weather = weather;
        setTimeout(async () => { const P = await import('./city/physics.js'), gl = document.getElementById('glow3d'), c = gl.getContext('2d'), d = c.getImageData(0, 0, gl.width, gl.height).data; let lit = 0; for (let k = 0; k < d.length; k += 64) if (d[k + 3] > 20) lit++;
          res({ grade: getComputedStyle(document.getElementById('grade3d')).backgroundColor, veil: getComputedStyle(document.getElementById('veil3d')).backgroundColor, lit, wet: +P.WET.toFixed(2) }); }, 600); }), tod, weather);
      // (on the waterfront, among the lamps and the shops)
      await ev(async () => { const B = await import('./city/breakwater.js'), g = window.SC.g, p = B.bwRoad(g.seed), k = Math.round(p.length * .12), c = g.players[0].car; if (c) Object.assign(c, { x: p[k][0], y: p[k][1], a: Math.atan2(p[k + 3][0] - p[k][0], p[k + 3][1] - p[k][1]), vx: 0, vy: 0, v: 0, forward: 0, z: 0, gx: undefined }); }); await H.sleep(900);
      const noon = await at('noon', 'clear'), golden = await at('golden', 'clear'), night = await at('night', 'clear'), rain = await at('noon', 'rain'), fog = await at('noon', 'fog');
      await H.shot(page, 'test-fog');
      const dayCycle = await ev(async () => { const S = await import('./city/sky.js'); return [0, 600, 1250, 1300].map((t) => +S.hourOf(t, "cycle").toFixed(1)); });
      await ev(() => { window.SC.prefs.tod = 'noon'; window.SC.prefs.weather = 'clear'; }); await H.sleep(300);
      const rgb = (s) => s.match(/\d+/g).map(Number);
      check('the time of day: noon plain, golden hour warm, night dark blue with the lamps, windows and car lights glowing; the day goes round (16 minutes)', rgb(noon.grade).every((v) => v === 255) && noon.lit === 0 && rgb(golden.grade)[0] > rgb(golden.grade)[2] + 60 && rgb(night.grade)[2] > rgb(night.grade)[0] && rgb(night.grade)[0] < 110 && night.lit > 40 && dayCycle[0] === 16 && dayCycle[2] > 20 && dayCycle[3] < 5, { noon, golden: golden.grade, night: night.grade, lit: night.lit, dayCycle });
      check('...the weather: rain darkens it and wets the roads (a little less grip on the tarmac), fog veils it', rain.wet > .8 && rgb(rain.grade)[0] < 220 && /0\.3/.test(fog.veil) && noon.wet === 0, { rain, fog: fog.veil });
    }
    console.log('Cars that drive differently');
    {
      const h = await ev(async () => { const P = await import('./city/physics.js'), run = (m, v, turn, ground, n) => { const a = P.car(1, 'player', m, 0, 0, 0, v); let peak = 0; for (let k = 0; k < n; k++) { P.move(a, { turn, gas: 1, brake: 0 }, ground); peak = Math.max(peak, a.drift); } return { a, peak }; };
        const circle = (m) => { const a = P.car(1, 'player', m, 0, 0, 0, 6); let d = 0; const a0 = a.a; for (let k = 0; k < 240; k++) { P.move(a, { turn: 1, gas: .25, brake: 0 }, 'road'); d += a.v / 120; } return +(d / Math.abs(a.a - a0)).toFixed(2); };
        return { turnMini: circle('mini'), turnSedan: circle('sedan'), slideMuscle: +run('thunder', 28, 1, 'road', 180).peak.toFixed(1), slideHyper: +run('viper', 28, 1, 'road', 180).peak.toFixed(1), dirtPickup: +run('pickup', 18, 1, 'gravel', 120).peak.toFixed(1), dirtSedan: +run('sedan', 18, 1, 'gravel', 120).peak.toFixed(1), leanPickup: Math.abs(run('pickup', 12, 1, 'road', 120).a.lean), leanSedan: Math.abs(run('sedan', 12, 1, 'road', 120).a.lean) }; });
      check('each car handles its own way: the compact turns tightest, the muscle car slides, the hypercar holds on, the pickup grips the dirt and leans on soft springs', h.turnMini < h.turnSedan * .8 && h.slideMuscle > h.slideHyper * 1.4 && h.dirtPickup < h.dirtSedan && h.leanPickup > h.leanSedan * 1.3, h);
    }

    console.log('Quiet free roam');
    {
      const q = await ev(() => new Promise((res) => { const S = window.SC, g = S.g, mode = g.mode; S.prefs.quiet = true; g.mode = 'Cruise';
        setTimeout(() => { const shown = (id) => getComputedStyle(document.getElementById(id)).display !== 'none'; const out = { score: shown('points'), clock: shown('heat'), speed: shown('status'), map: shown('radarWrap') };
          S.prefs.quiet = false; g.mode = mode; setTimeout(() => res({ ...out, back: shown('points') }), 300); }, 300); }));
      check('quiet free roam: no score, clock or pop-ups - just your speed and the map (and back when it\'s off)', !q.score && !q.clock && q.speed && q.map && q.back, q);
    }

    console.log('The original highway mode');
    // your car's there (it was a sprite sheet cut short when uploaded: only its shadow showed), and the road, the
    // city and the traffic are drawn far ahead - not popping in close
    {
      const hw = await t.open({ query: 'highway.html' }); await H.sleep(2500);
      await hw.keyboard.down('KeyW'); await H.sleep(2500);
      const hv = await hw.evaluate(() => { const c = document.getElementById('road'), x = c.getContext('2d'), W = c.width, Hh = c.height; let orange = 0;
        const d = x.getImageData(Math.round(W * .38), Math.round(Hh * .6), Math.round(W * .24), Math.round(Hh * .25)).data; for (let k = 0; k < d.length; k += 4) if (d[k] > 190 && d[k + 1] > 60 && d[k + 1] < 150 && d[k + 2] < 70) orange++;
        const g = window.HW.game; return { orange, far: Math.round(Math.max(...g.cars.map((a) => a.s - g.s))), cars: g.cars.length }; });
      await hw.keyboard.up('KeyW'); await hw.close();
      check('the original highway mode: your car shows (not just its shadow), and the traffic\'s there far up the road', hv.orange > 3000 && hv.far > 900, hv);
    }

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
