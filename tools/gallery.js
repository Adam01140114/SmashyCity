#!/usr/bin/env node
// The gallery's screenshots (gallery/index.html): gameplay round the world, in the default camera (Chase) and the
// Behind camera, taken in headless Chrome (tools/harness.js) into gallery/shots/ as JPEGs - and gallery/shots.json,
// which the page reads. Run it again whenever the game's changed: node tools/gallery.js
'use strict';
const H = require('./harness'), fs = require('fs'), path = require('path');
const OUT = path.join(H.ROOT, 'gallery', 'shots'), W = 1600, Hh = 900;
fs.mkdirSync(OUT, { recursive: true });
const shots = [];
(async () => {
  const t = await H.start({ w: W, h: Hh, query: '?seed=413' }); const page = t.page, ev = (f, ...a) => page.evaluate(f, ...a);
  const snap = async (file, title, cam, note) => { await page.screenshot({ path: path.join(OUT, file + '.jpg'), type: 'jpeg', quality: 82 }); shots.push({ file: file + '.jpg', title, cam, note }); console.log('  ' + file); };
  const cam = (v) => ev((v) => { window.SC.prefs.view = v; window.SC.prefs.zoom[0] = 1; }, v);
  // somewhere to be: the nearest chunk of a zone (or a biome region) - its middle, or a street at its edge
  const find = (want) => ev(async (want) => { const W = await import('./city/world.js'), g = window.SC.g, s = g.seed;
    for (let r = 0; r < 60; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
      if (want.zone && W.zone(s, i, j) !== want.zone) continue;
      if (want.item) { const o = W.generate(s, i, j).items.find((o) => o.type === want.item); if (!o) continue; return { x: o.x, y: o.y, w: o.w, l: o.l, h: o.h, i, j }; }
      return { x: i * 48, y: j * 48, i, j }; }
    return null; }, want);
  // put your car (a new one of model m, if given) at x, y heading a, going v; the police off (or on: level)
  const drive = (x, y, a = 0, v = 0, m = null, level = 0) => ev(async (x, y, a, v, m, level) => { const P = await import('./city/physics.js'), g = window.SC.g, q = g.players[0];
    if (q.walker || (m && q.car && q.car.model !== m)) { const b = q.car || q.walker; const c = P.car(8000 + Math.floor(Math.random() * 999), 'parked', m || 'sport', b.x, b.y, a, 0); g.cars.push(c); if (q.car) g.eject(q, false); g.board(q, c); }
    const c = q.car; Object.assign(c, { x, y, a, vx: Math.sin(a) * v, vy: Math.cos(a) * v, v, forward: v, z: 0, vz: 0, hp: 100, gx: undefined });
    g.level = level; g.heat = [0, 10, 40, 100, 180, 310, 490][level]; window.__level = level; }, x, y, a, v, m, level);
  try {
    await H.sleep(1200);
    await ev(() => { window.SC.prefs.tod = 'noon'; window.SC.prefs.weather = 'clear'; });
    await ev(() => document.getElementById('crewGo').click()); await H.sleep(1200);
    // (no sandstorms but on purpose; the wanted level held where each shot wants it; you can't be busted)
    await ev(() => { const g = window.SC.g; g.stormIn = 1e9; window.__level = 0; setInterval(() => { const q = g.players[0]; q.capture = 0; const b = q.car || q.walker; if (b && b.hp < 50) b.hp = 100; if (window.__level === 0) { g.level = 0; g.heat = 0; for (const c of g.cars) if (c.who === 'police' || c.who === 'sea') c.remove = true; } }, 100); });
    const go = async (ms) => { await page.keyboard.down('KeyW'); await H.sleep(ms); await page.keyboard.up('KeyW'); };

    // 1-2. the start: Bluewater Bay, both cameras
    await drive(2.7, 30, 0, 14); await cam(0); await go(1600); await snap('01-bay-chase', 'Bluewater Bay', 'chase', 'Palm-lined streets along the bay, cash to grab');
    await drive(2.7, 30, 0, 14); await cam(4); await go(1600); await snap('02-bay-behind', 'Bluewater Bay', 'behind', 'The same street from behind the wheel');
    // 3-4. downtown's skyscrapers
    let d = await find({ item: 'skyscraper' });
    if (d) { await drive(Math.round(d.x / 48) * 48 + 2.7, d.y - 30, 0, 16); await cam(0); await go(1400); await snap('03-downtown-chase', 'Downtown', 'chase', 'Skyscrapers with helicopters on their roofs');
      await drive(Math.round(d.x / 48) * 48 + 2.7, d.y - 40, 0, 16); await cam(4); await go(1600); await snap('04-downtown-behind', 'Downtown', 'behind', 'Racing between the towers'); }
    // 5-6. a police chase: three stars
    await drive(2.7, 120, 0, 18, 'viper', 3); await cam(0); await go(4500); await snap('05-chase-chase', 'Three stars', 'chase', 'The Viper from the car shop, the police closing in');
    await cam(4); await go(2500); await snap('06-chase-behind', 'Three stars', 'behind', 'Police in the mirrors');
    // 7. an expressway
    d = await ev(async () => { const R = await import('./city/roads.js'), g = window.SC.g; for (let r = 0; r < 30; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const e = R.expressway(g.seed, i, j); if (e && j > e.j0 + 1 && j < e.j1 - 1) return { x: i * 48 + 24 + 3.7, y: j * 48 }; } return null; });
    if (d) { await drive(d.x, d.y, 0, 22); await ev(() => { const c = window.SC.g.players[0].car; c.z = 7; }); await cam(4); await go(1800); await snap('07-expressway-behind', 'The expressway', 'behind', 'Up on the elevated deck'); await cam(0); await go(1200); await snap('08-expressway-chase', 'The expressway', 'chase', 'Cross streets passing underneath'); }
    // 9-10. out on the ocean in a boat
    d = await ev(async () => { const W = await import('./city/world.js'), g = window.SC.g; for (let r = 0; r < 6; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (W.ocean(g.seed, a, b)) return { x: a * W.OCEAN + 300, y: b * W.OCEAN + 300 }; return null; });
    if (d) { await drive(d.x, d.y, .6, 18, 'boat'); await cam(0); await go(2200); await snap('09-ocean-chase', 'The open ocean', 'chase', 'Swells and whitecaps'); await cam(4); await go(2000); await snap('10-ocean-behind', 'The open ocean', 'behind', 'Riding the swell, islands and the ocean bridge ahead'); }
    // 11. windmill country
    d = await find({ item: 'windmill' });
    if (d) { await drive(Math.round(d.x / 48) * 48 + 2.7, d.y - 40, 0, 14, 'thunder'); await cam(4); await go(2000); await snap('11-windmills-behind', 'Windmill country', 'behind', 'The Thunder muscle car among the windmills'); }
    // 12. the desert's pyramids
    d = await find({ item: 'pyramid' });
    if (d) { await drive(Math.round(d.x / 48) * 48 + 2.7, d.y - 50, 0, 16, 'hopper'); await cam(0); await go(1800); await snap('12-desert-chase', 'The desert', 'chase', 'The Sandhopper buggy past the pyramids'); }
    // 13. snow: the mountain
    d = await find({ zone: 'Ski hill' });
    if (d) { await drive(d.x + 2.7, d.y + 10, 0, 14); await cam(4); await go(2000); await snap('13-snow-behind', 'The snow', 'behind', 'Ski hills and snowy pines'); }
    // 14. volcano land
    d = await find({ item: 'volcano' });
    if (d) { await drive(Math.round(d.x / 48) * 48 + 2.7, d.y - 34, 0, 10); await cam(0); await ev(() => { window.SC.prefs.zoom[0] = .6; }); await go(1500); await snap('14-volcano-chase', 'Volcano land', 'chase', 'A smoking volcano over the lava fields'); await ev(() => { window.SC.prefs.zoom[0] = 1; }); }
    // 15. swimming in the bay
    await drive(2.7, 70, 0, 0); await ev(() => { const g = window.SC.g, c = g.players[0].car; c.vx = c.vy = c.v = c.forward = 0; }); await page.keyboard.press('KeyE'); await H.sleep(500);
    await ev(() => { const w = window.SC.g.players[0].walker; Object.assign(w, { x: 24, y: 60, gx: undefined }); window.SC.looks[0].yaw = 0; window.SC.looks[0].pitch = -.2; });
    await H.sleep(600); await go(1400); await snap('15-swim', 'Swimming', 'foot', 'On foot: the front crawl across the bay');
    // 16-17. six stars: the UFO, and mines and a tank at five
    await drive(2.7, 260, 0, 12, 'phantom', 6); await ev(() => { const g = window.SC.g; g.ufoT = 0; }); await cam(0);
    for (let k = 0; k < 20; k++) { await H.sleep(400); if (await ev(() => { const g = window.SC.g, u = g.cars.find((c) => c.who === 'ufo'), p = g.players[0].car; return u && Math.hypot(u.x - p.x, u.y - p.y) < 8; })) break; }
    await ev(() => { const g = window.SC.g, u = g.cars.find((c) => c.who === 'ufo'), a = g.cars.find((c) => c.who === 'police' && c.hp > 0) || g.cars.find((c) => c.who === 'traffic'); if (u && a) { Object.assign(a, { x: u.x + 3, y: u.y + 2, vx: 0, vy: 0, z: 0, gx: undefined }); u.held = null; u.pick = 0; } });
    await H.sleep(1600); await snap('16-ufo-chase', 'Six stars', 'chase', 'A UFO lifting a car in its tractor beam');
    await ev(() => { const g = window.SC.g; g.cars = g.cars.filter((c) => c.who !== 'ufo'); g.ufoT = 1e9; });
    await drive(2.7, 400, 0, 0, 'phantom', 5); await ev(() => { const g = window.SC.g, p = g.players[0].car; g.mines = [{ x: p.x - 1.5, y: p.y + 16, age: 0, id: 1 }, { x: p.x + 2.5, y: p.y + 19, age: 0, id: 2 }, { x: p.x - 4, y: p.y + 22, age: 0, id: 3 }]; window.__mines = setInterval(() => { for (const m of g.mines) m.age = 0; }, 50); const tk = g.traffic.add('tank', p.x + 7, p.y + 30, Math.PI * 1.1, 0); if (tk) tk.reload = 99; });
    await cam(4); await H.sleep(1500); await snap('17-mines-behind', 'Five stars', 'behind', 'Mines on the road and a tank ahead');
    await cam(0); await H.sleep(800); await snap('18-mines-chase', 'Five stars', 'chase', 'The minefield from above - steer round the red rings');
    await ev(() => { clearInterval(window.__mines); window.SC.g.mines = []; window.__level = 0; });
    // 19-24. Breakwater Run, the coast road south of the start (city/breakwater.js)
    const along = (name, f) => ev(async (name, f) => { const B = await import('./city/breakwater.js'), p = B.bwRoad(window.SC.g.seed, name), k = Math.min(p.length - 5, Math.round(f * (p.length - 1))), q = p[k + 4]; return [p[k][0], p[k][1], Math.atan2(q[0] - p[k][0], q[1] - p[k][1])]; }, name, f);
    for (const [file, title, road, f, v, note] of [['20-coast-waterfront', 'Breakwater Run', 'main', .12, 4, 'The waterfront: shops, palms and the promenade along the harbour'],
      ['21-coast-cliff', 'Breakwater Run', 'main', .64, 4, 'The clifftop road out of the tunnel, the lookout ahead'], ['22-coast-hairpins', 'Breakwater Run', 'main', .79, 0, 'Two hairpins down the headland - or the gravel track straight down'],
      ['23-coast-lighthouse', 'Breakwater Run', 'jetty', .55, 4, 'Out along the breakwater to the lighthouse'], ['24-coast-market', 'Breakwater Run', 'main', .92, 4, 'The fish market on the quay at the headland\'s tip']]) {
      const [x, y, a] = await along(road, f); await drive(x, y, a, 10); await cam(v); await go(1200); await snap(file, title, v ? 'behind' : 'chase', note);
    }
    // 26-28. the light and the weather (city/sky.js): golden hour on the clifftop, night on the waterfront, rain
    for (const [file, title, road, f, tod, weather, note] of [['26-golden-hour', 'Golden hour', 'main', .64, 'golden', 'clear', 'The clifftop road at golden hour'],
      ['27-night', 'Night', 'main', .12, 'night', 'clear', 'The waterfront at night: street lamps, lit windows, headlights'], ['28-rain', 'Rain', 'main', .2, 'noon', 'rain', 'Rain on the coast road - the tarmac a little slippery']]) {
      await ev((tod, weather) => { window.SC.prefs.tod = tod; window.SC.prefs.weather = weather; }, tod, weather);
      const [x, y, a] = await along(road, f); await drive(x, y, a, 10); await cam(4); await go(1300); await snap(file, title, 'behind', note);
    }
    await ev(() => { window.SC.prefs.tod = 'noon'; window.SC.prefs.weather = 'clear'; });
    // 25. the car shop
    await ev(() => { window.SC.prefs.bank = 1250; window.SC.pause(true); }); await H.sleep(600); await snap('25-car-shop', 'The car shop', 'menu', 'Spend the cash you bank on new cars');
    fs.writeFileSync(path.join(H.ROOT, 'gallery', 'shots.json'), JSON.stringify({ taken: new Date().toISOString().slice(0, 10), shots }, null, 1));
    console.log(shots.length + ' shots', 'errors', JSON.stringify(t.errors.slice(0, 4)));
  } catch (e) { console.log('THREW', e.message, JSON.stringify(t.errors.slice(0, 3))); } finally { await t.close(); process.exit(0); }
})();
