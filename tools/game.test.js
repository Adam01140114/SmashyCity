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
    check('picking a fighter shows its name and what it is good at', await ev(() => /Soto/.test(document.querySelector('#seat0 .cname').textContent) && /twice as fast/.test(document.querySelector('#seat0 .cpower').textContent)));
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
    await page.keyboard.press('KeyE'); await H.sleep(400);
    check('E when stopped: out of the car, on foot beside it', await ev(() => !!window.SC.g.players[0].walker && window.SC.g.players[0].car === null));
    // (no police for this part: one knocking you down would stop you walking)
    const w0 = await ev(() => { const g = window.SC.g; g.cars = g.cars.filter((c) => c.who !== 'police'); g.level = 0; g.p.down = 0; g.p.hp = g.p.maxHp; return { x: g.p.x, y: g.p.y }; });
    await page.keyboard.down('KeyD'); await H.sleep(600); await page.keyboard.up('KeyD');
    const w1 = await ev(() => { const g = window.SC.g, p = g.p; return { x: p.x, y: p.y, walker: !!p.walker, down: p.down, menu: document.getElementById('menu').open, crew: document.getElementById('crew').open, end: g.end, t: g.t, surface: p.surface }; });
    check('...WASD runs (D: to the right of the screen)', Math.hypot(w1.x - w0.x, w1.y - w0.y) > 2, { w0, w1 });
    await page.mouse.move(900, 280); await page.mouse.down();
    // (a tracer lasts a tenth of a second, a shot every sixth: watch for one while the button is held)
    check('...the mouse aims and a click shoots (tracers)', await ev(() => new Promise((res) => { const t0 = Date.now(), iv = setInterval(() => { if (window.SC.g.fx.some((f) => f.tracer)) { clearInterval(iv); res(true); } else if (Date.now() - t0 > 1500) { clearInterval(iv); res(false); } }, 10); })));
    await page.mouse.up(); await H.shot(page, 'test-foot');
    const jack = await ev(() => { const g = window.SC.g, w = g.p, a = g.cars.find((c) => c.who === 'traffic' && c.hp > 0); a.x = w.x + 2.6; a.y = w.y; a.vx = a.vy = 0; a.v = 0; return a.id; });
    await page.keyboard.press('KeyE'); await H.sleep(400);
    check('E by a car: carjacked, it is yours', await ev((id) => { const q = window.SC.g.players[0]; return !!q.car && q.car.id === id && q.car.who === 'player'; }, jack));
    await ev(() => { window.SC.g.players[0].car.hp = 0; }); await H.sleep(400);
    check('a wreck: you climb out, hurt, and the run goes on', await ev(() => { const q = window.SC.g.players[0]; return !!q.walker && q.walker.hp < q.walker.maxHp && !window.SC.g.end; }));

    console.log('Split screen');
    await ev(() => window.SC.pick()); await H.sleep(300);
    await ev(() => document.querySelectorAll('#who button')[1].click());
    check('two seats, two turntables', await ev(() => !document.getElementById('seat1').hidden));
    await ev(() => document.getElementById('crewGo').click()); await H.sleep(500);
    await page.keyboard.down('ArrowUp'); await H.sleep(900); await page.keyboard.up('ArrowUp');
    const sp = await ev(() => ({ n: window.SC.g.players.length, moved: window.SC.g.players[1].car.y > -11, hud: !document.getElementById('phud1').hidden }));
    check('two players, player 2 drives with the arrows, each has a HUD', sp.n === 2 && sp.moved && sp.hud, sp);
    await H.shot(page, 'test-split');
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
      await B.evaluate(() => document.querySelectorAll('#seat1 .roster button')[4].click()); await H.sleep(800);
      check("the host sees the guest's pick", await A.evaluate(() => window.SC.prefs.chars[1] === 4));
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
