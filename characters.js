// SmashyCity: the fighters, from Squirrel Commando (github.com/Adam01140114/squirrel, index.html) - the same models,
// built the same way: buildCritter(kind, palette). Used for the character select's turning previews and, rendered
// from the game's camera angle, for the crew on foot (city/walker.js). Needs window.THREE (three r128, index.html).
// (Copied, not imported: Squirrel Commando is one page with no modules. Keep in step by hand if its models change.)
const THREE=window.THREE
const PALS = [
  { name: 'Red', fur: 0xc8692a, light: 0xe09a55, dark: 0x8a4318, cream: 0xf6e2bf, band: 0xd8342c, css: '#f08a24' },
  { name: 'Gray', fur: 0x8d9099, light: 0xc9ccd3, dark: 0x555861, cream: 0xeef0f2, band: 0x2f6fd0, css: '#6fb7ff' },
  { name: 'Gold', fur: 0xc99a2e, light: 0xe8c56a, dark: 0x8a6614, cream: 0xfbf0cf, band: 0xe0a81c, css: '#ffd23f' },
  { name: 'Green', fur: 0x6f9a4a, light: 0xa6cf7e, dark: 0x3f5f2a, cream: 0xeaf3d8, band: 0x2f9e44, css: '#8fd14f' }
];

const lin = (hex) => new THREE.Color(hex).convertSRGBToLinear();
const matCache = new Map();
function M(hex, o){
  if (!o && matCache.has(hex)) return matCache.get(hex);
  const m = new THREE.MeshStandardMaterial(Object.assign({ color: lin(hex), roughness: 0.85, metalness: 0, flatShading: true }, o || {}));
  if (!o) matCache.set(hex, m);
  return m;
}
function MU(hex, o){ return new THREE.MeshStandardMaterial(Object.assign({ color: lin(hex), roughness: 0.8, metalness: 0, flatShading: true }, o || {})); }
function mk(geo, mat, x, y, z, parent, shadow){
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x || 0, y || 0, z || 0);
  m.castShadow = shadow !== false; m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
}

const TAU=Math.PI*2
const GEO={box:new THREE.BoxGeometry(1,1,1)}
const AG = {
  nut: (() => { const g = new THREE.SphereGeometry(0.15, 12, 10); g.scale(1, 1.2, 1); return g; })(),
  cap: new THREE.SphereGeometry(0.165, 12, 6, 0, TAU, 0, Math.PI / 2),
  stem: new THREE.CylinderGeometry(0.02, 0.025, 0.08, 5)
};
const acornMats = {
  nut: M(0xb8732f), cap: M(0x6e4a26),
  gnut: new THREE.MeshStandardMaterial({ color: lin(0xffcf3a), emissive: lin(0xb07a00), emissiveIntensity: 0.7, metalness: 0.5, roughness: 0.3, flatShading: true }),
  gcap: new THREE.MeshStandardMaterial({ color: lin(0xc9921a), emissive: lin(0x6a4a00), emissiveIntensity: 0.5, metalness: 0.6, roughness: 0.35, flatShading: true })
};
function buildGunRig(body, pawMat, armMat, offhand){
  const gunMetal = M(0x2d343e, { roughness: 0.45, metalness: 0.4 }), steel = M(0x8a95a1, { roughness: 0.3, metalness: 0.7 });
  const orange = M(0xff8a1e, { roughness: 0.5 }), wood = M(0x7a4a24);
  const gunRig = new THREE.Group(); gunRig.position.set(0.2, 0.84, -0.32); body.add(gunRig);
  const cyl = (r1, r2, len, mat, x, y, z, parent, seg) => { const m = mk(new THREE.CylinderGeometry(r1, r2, len, seg || 10), mat, x, y, z, parent); m.rotation.x = Math.PI / 2; return m; };
  const guns = [], muzzles = [];
  const addMuzzle = (g, z, y) => { const m = new THREE.Object3D(); m.position.set(0, y || 0.025, z); g.add(m); muzzles.push(m); };
  // 1. acorn blaster
  {
    const g = new THREE.Group(); gunRig.add(g); guns.push(g);
    mk(new THREE.BoxGeometry(0.13, 0.16, 0.44), gunMetal, 0, 0, -0.06, g);
    mk(new THREE.BoxGeometry(0.14, 0.03, 0.3), orange, 0, 0, -0.08, g);
    cyl(0.038, 0.038, 0.34, steel, 0, 0.025, -0.42, g);
    cyl(0.056, 0.05, 0.07, orange, 0, 0.025, -0.6, g);
    cyl(0.036, 0.036, 0.2, gunMetal, 0, 0.125, -0.06, g);
    mk(new THREE.BoxGeometry(0.08, 0.18, 0.09), wood, 0, -0.13, 0.06, g).rotation.x = 0.3;
    mk(new THREE.BoxGeometry(0.09, 0.12, 0.2), wood, 0, -0.02, 0.24, g);
    mk(AG.nut, acornMats.nut, 0, -0.13, -0.14, g).scale.setScalar(0.6);
    mk(AG.cap, acornMats.cap, 0, -0.085, -0.14, g).scale.setScalar(0.6);
    addMuzzle(g, -0.66);
  }
  // 2. nutshot (double-barrel shotgun)
  {
    const g = new THREE.Group(); gunRig.add(g); guns.push(g);
    const dark = M(0x3a3f46, { roughness: 0.4, metalness: 0.6 });
    for (const s of [-1, 1]) cyl(0.045, 0.045, 0.62, dark, 0.05 * s, 0.03, -0.42, g);
    mk(new THREE.BoxGeometry(0.18, 0.15, 0.3), gunMetal, 0, 0, -0.02, g);
    mk(new THREE.BoxGeometry(0.16, 0.1, 0.24), wood, 0, -0.06, -0.38, g);
    mk(new THREE.BoxGeometry(0.11, 0.15, 0.3), wood, 0, -0.04, 0.27, g).rotation.x = -0.12;
    for (let i = 0; i < 3; i++) cyl(0.025, 0.025, 0.08, M(0xd8342c), 0.095, -0.02, -0.06 + i * 0.07, g, 8).rotation.set(0, 0, Math.PI / 2);
    cyl(0.1, 0.1, 0.03, orange, 0, 0.03, -0.73, g, 12).scale.set(1.15, 1, 0.6);
    addMuzzle(g, -0.76);
  }
  // 3. pinecone launcher
  {
    const g = new THREE.Group(); gunRig.add(g); guns.push(g);
    const olive = M(0x5c7a3a), oliveDark = M(0x40592a);
    cyl(0.1, 0.1, 0.82, olive, 0, 0.04, -0.2, g, 12);
    cyl(0.118, 0.118, 0.07, orange, 0, 0.04, -0.6, g, 12);
    cyl(0.13, 0.1, 0.12, oliveDark, 0, 0.04, 0.24, g, 12);
    mk(new THREE.BoxGeometry(0.05, 0.08, 0.12), gunMetal, 0, 0.18, -0.1, g);
    mk(new THREE.BoxGeometry(0.07, 0.18, 0.08), gunMetal, 0, -0.12, 0.02, g).rotation.x = 0.25;
    const cone = mk(new THREE.ConeGeometry(0.08, 0.2, 7), M(0x7a4a24), 0, 0.04, -0.62, g); cone.rotation.x = -Math.PI / 2;
    addMuzzle(g, -0.68, 0.04);
  }
  // 4. seed spitter (minigun)
  {
    const g = new THREE.Group(); gunRig.add(g); guns.push(g);
    const yel = M(0xf2b632, { roughness: 0.5 });
    mk(new THREE.BoxGeometry(0.2, 0.2, 0.32), yel, 0, 0, 0.04, g);
    mk(new THREE.BoxGeometry(0.205, 0.05, 0.33), gunMetal, 0, 0.02, 0.04, g);
    mk(new THREE.BoxGeometry(0.05, 0.05, 0.22), gunMetal, 0, 0.14, 0.04, g);
    cyl(0.12, 0.12, 0.12, M(0x3a9a4a), -0.16, -0.02, 0.06, g, 12).rotation.set(0, 0, Math.PI / 2);
    const spin = new THREE.Group(); spin.position.set(0, 0.0, -0.36); g.add(spin);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; cyl(0.024, 0.024, 0.6, steel, Math.cos(a) * 0.06, Math.sin(a) * 0.06, 0, spin, 6); }
    cyl(0.1, 0.1, 0.04, gunMetal, 0, 0, -0.22, spin, 12); cyl(0.1, 0.1, 0.04, gunMetal, 0, 0, 0.2, spin, 12);
    g.userData.spin = spin;
    addMuzzle(g, -0.68, 0);
  }
  // 5. pine needle rifle: long barrel, scope
  {
    const g = new THREE.Group(); gunRig.add(g); guns.push(g);
    const pine = M(0x2f5a3a), needle = M(0xcfd8c4, { roughness: 0.3, metalness: 0.5 });
    mk(new THREE.BoxGeometry(0.11, 0.13, 0.5), pine, 0, 0, -0.04, g);
    cyl(0.026, 0.03, 0.62, needle, 0, 0.02, -0.6, g, 8);
    cyl(0.045, 0.045, 0.26, gunMetal, 0, 0.13, -0.08, g, 10);
    cyl(0.055, 0.055, 0.03, orange, 0, 0.13, -0.22, g, 10); cyl(0.055, 0.055, 0.03, orange, 0, 0.13, 0.06, g, 10);
    mk(new THREE.BoxGeometry(0.09, 0.14, 0.26), wood, 0, -0.04, 0.3, g).rotation.x = -0.1;
    mk(new THREE.BoxGeometry(0.07, 0.15, 0.08), gunMetal, 0, -0.12, 0.04, g).rotation.x = 0.25;
    addMuzzle(g, -0.93, 0.02);
  }
  // 6. berry burst: compact, a round berry drum
  {
    const g = new THREE.Group(); gunRig.add(g); guns.push(g);
    const berry = M(0x7a2f8a, { roughness: 0.35 }), leaf = M(0x4c9a3a);
    mk(new THREE.BoxGeometry(0.14, 0.15, 0.36), gunMetal, 0, 0, -0.06, g);
    cyl(0.032, 0.032, 0.24, steel, 0, 0.02, -0.34, g, 8);
    mk(new THREE.SphereGeometry(0.1, 12, 10), berry, 0, -0.11, -0.12, g);
    mk(new THREE.ConeGeometry(0.04, 0.07, 5), leaf, 0, -0.01, -0.12, g);
    mk(new THREE.BoxGeometry(0.08, 0.16, 0.09), wood, 0, -0.12, 0.08, g).rotation.x = 0.3;
    mk(new THREE.BoxGeometry(0.15, 0.025, 0.2), orange, 0, 0.085, -0.06, g);
    addMuzzle(g, -0.48, 0.02);
  }
  // 7. walnut cannon: a fat short barrel with a walnut on top
  {
    const g = new THREE.Group(); gunRig.add(g); guns.push(g);
    const bronze = M(0x8a6a3a, { roughness: 0.35, metalness: 0.6 }), shell = M(0x9a6a3e, { roughness: 0.8 });
    cyl(0.15, 0.13, 0.7, bronze, 0, 0.05, -0.22, g, 14);
    cyl(0.17, 0.17, 0.06, gunMetal, 0, 0.05, -0.58, g, 14);
    cyl(0.17, 0.17, 0.06, gunMetal, 0, 0.05, 0.12, g, 14);
    const nut = mk(new THREE.IcosahedronGeometry(0.09, 1), shell, 0, 0.22, -0.12, g); nut.scale.set(1, 0.85, 1.1);
    mk(new THREE.BoxGeometry(0.08, 0.18, 0.09), wood, 0, -0.14, 0.02, g).rotation.x = 0.25;
    addMuzzle(g, -0.64, 0.05);
  }
  mk(new THREE.SphereGeometry(0.075, 10, 8), pawMat, 0, -0.12, 0.02, gunRig);
  mk(new THREE.SphereGeometry(0.075, 10, 8), pawMat, -0.02, -0.06, -0.3, gunRig);
  guns.forEach((g, i) => { g.visible = i === 0; });
  if (offhand) { gunRig.position.x = -0.2; return { gunRig, guns, muzzles }; }
  const armL = mk(new THREE.SphereGeometry(0.08, 10, 8), armMat, -0.03, 0.83, -0.36, body); armL.scale.set(4.2, 1, 1); armL.rotation.y = 0.88;
  const armR = mk(new THREE.SphereGeometry(0.08, 10, 8), armMat, 0.23, 0.8, -0.2, body); armR.scale.set(1, 1, 1.8);
  return { gunRig, guns, muzzles };
}
function buildSquirrel(pal){
  pal = pal || PALS[0];
  const g = new THREE.Group();
  const fur = M(pal.fur), furLight = M(pal.light), furDark = M(pal.dark), cream = M(pal.cream);
  const black = M(0x1a120c, { roughness: 0.35 }), white = M(0xffffff, { roughness: 0.3 }), pink = M(0xe99a9a);
  const body = new THREE.Group(); g.add(body);

  mk(new THREE.SphereGeometry(0.42, 18, 14), fur, 0, 0.66, 0, body).scale.set(0.9, 1.1, 0.92);
  mk(new THREE.SphereGeometry(0.3, 16, 12), cream, 0, 0.62, -0.2, body).scale.set(0.85, 1.1, 0.6);
  for (const s of [-1, 1]) mk(new THREE.SphereGeometry(0.22, 12, 10), fur, 0.22 * s, 0.38, 0.08, body).scale.set(0.7, 0.9, 1);

  const head = new THREE.Group(); head.position.set(0, 1.16, -0.05); body.add(head);
  mk(new THREE.SphereGeometry(0.31, 18, 14), fur, 0, 0, 0, head);
  mk(new THREE.SphereGeometry(0.17, 14, 10), cream, 0, -0.08, -0.23, head).scale.set(1.15, 0.8, 1);
  mk(new THREE.SphereGeometry(0.055, 10, 8), black, 0, -0.02, -0.39, head);
  mk(new THREE.BoxGeometry(0.07, 0.06, 0.02), white, 0, -0.17, -0.33, head);
  for (const s of [-1, 1]) {
    mk(new THREE.SphereGeometry(0.085, 12, 10), white, 0.13 * s, 0.07, -0.22, head);
    mk(new THREE.SphereGeometry(0.05, 10, 8), black, 0.135 * s, 0.07, -0.29, head);
    mk(new THREE.SphereGeometry(0.016, 6, 4), white, 0.125 * s, 0.095, -0.335, head, false);
    const ear = mk(new THREE.ConeGeometry(0.09, 0.26, 6), fur, 0.17 * s, 0.29, 0.02, head); ear.rotation.z = -0.28 * s;
    const inner = mk(new THREE.ConeGeometry(0.05, 0.15, 6), pink, 0.172 * s, 0.28, -0.03, head); inner.rotation.z = -0.28 * s;
    const tuft = mk(new THREE.ConeGeometry(0.035, 0.14, 5), furDark, 0.215 * s, 0.44, 0.02, head); tuft.rotation.z = -0.4 * s;
    mk(new THREE.SphereGeometry(0.1, 10, 8), cream, 0.17 * s, -0.09, -0.13, head);
  }

  const feet = [];
  for (const s of [-1, 1]) { const f = mk(new THREE.SphereGeometry(0.13, 10, 8), furDark, 0.19 * s, 0.09, -0.06, body); f.scale.set(0.8, 0.6, 1.4); feet.push(f); }

  const { gunRig, guns, muzzles } = buildGunRig(body, furDark, fur);

  // big bushy tail
  const tail = new THREE.Group(); tail.position.set(0, 0.4, 0.32); body.add(tail);
  const tailMats = [MU(pal.fur, { transparent: true }), MU(pal.light, { transparent: true })];
  const segs = [], N = 12;
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    const r = 0.14 + Math.sin(Math.min(t * 1.15, 1) * Math.PI) * 0.17 + t * 0.05;
    const m = mk(new THREE.IcosahedronGeometry(r, 1), tailMats[i % 3 === 0 || i === N - 1 ? 1 : 0], 0, t * 1.25, Math.sin(t * Math.PI * 0.9) * 0.85, tail);
    m.userData.base = m.position.clone(); m.userData.t = t; segs.push(m);
  }
  return { group: g, body, head, feet, gunRig, tail, segs, tailMats, guns, muzzles, wag: 1, colors: [pal.fur, pal.light, pal.cream, pal.band] };
}

// Panda, German Shepherd, Jack Russell, Bear and Orange Cat share the squirrel's skeleton:
// body group, head at y 1.16, two feet, the gun rig and a tail made of segments.
function buildCritter(kind, pal){
  if (kind === 'squirrel' || !kind) return buildSquirrel(pal);
  const S = (r, w, h) => new THREE.SphereGeometry(r, w || 16, h || 12);
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const head = new THREE.Group(); head.position.set(0, 1.16, -0.05); body.add(head);
  const black = M(0x1a120c, { roughness: 0.35 }), white = M(0xffffff, { roughness: 0.3 }), band = M(pal.band), pink = M(0xe8848c);
  const blob = (r, mat, x, y, z, sx, sy, sz, parent) => { const m = mk(S(r), mat, x, y, z, parent || body); m.scale.set(sx || 1, sy || 1, sz || 1); return m; };
  const eyes = (x, y, z, r, iris) => {
    for (const s of [-1, 1]) {
      mk(S(r, 12, 10), white, x * s, y, z, head);
      mk(S(r * 0.62, 10, 8), iris || black, x * s * 1.03, y, z - r * 0.72, head);
      mk(S(r * 0.2, 6, 4), white, x * s * 0.94, y + r * 0.3, z - r * 1.05, head, false);
    }
  };
  const feetOf = (mat) => [-1, 1].map(s => { const f = mk(S(0.14, 10, 8), mat, 0.2 * s, 0.09, -0.06, body); f.scale.set(0.85, 0.6, 1.4); return f; });
  const tail = new THREE.Group(); tail.position.set(0, 0.45, 0.36); body.add(tail);
  const tailMats = [], segs = [];
  const tailMat = (hex) => { const m = MU(hex, { transparent: true }); tailMats.push(m); return m; };
  const addSeg = (r, mat, x, y, z, t) => { const m = mk(new THREE.IcosahedronGeometry(r, 1), mat, x, y, z, tail); m.userData.base = m.position.clone(); m.userData.t = t; segs.push(m); };
  let feet, rig, off = null, wings = null, colors, wag = 0.6, scale = 1;

  if (kind === 'panda') {
    const wh = M(0xf4f4f0), bk = M(0x222326);
    blob(0.47, wh, 0, 0.66, 0, 0.95, 1.08, 0.92);
    blob(0.48, bk, 0, 0.88, 0.02, 0.97, 0.42, 0.95);
    for (const s of [-1, 1]) blob(0.23, bk, 0.23 * s, 0.37, 0.06, 0.75, 0.9, 1);
    mk(S(0.34), wh, 0, 0, 0, head);
    blob(0.16, wh, 0, -0.1, -0.26, 1.15, 0.8, 1, head);
    mk(S(0.065, 10, 8), bk, 0, -0.04, -0.41, head);
    for (const s of [-1, 1]) {
      const p = blob(0.11, bk, 0.13 * s, 0.05, -0.26, 0.8, 1.15, 0.5, head); p.rotation.z = 0.5 * s;
      blob(0.12, bk, 0.24 * s, 0.27, 0, 1, 1, 0.6, head);
    }
    eyes(0.135, 0.07, -0.3, 0.05);
    feet = feetOf(bk); rig = buildGunRig(body, bk, bk);
    addSeg(0.11, tailMat(0xf4f4f0), 0, 0.02, 0.08, 1);
    colors = [0xf4f4f0, 0x222326, 0xf4f4f0, pal.band]; wag = 0.4;
  } else if (kind === 'bear') {
    const fur = M(0x7a4a2a), light = M(0xc8955e), dark = M(0x4e2e18);
    blob(0.48, fur, 0, 0.66, 0, 0.98, 1.08, 0.95);
    blob(0.32, light, 0, 0.62, -0.22, 0.85, 1.05, 0.55);
    for (const s of [-1, 1]) blob(0.24, fur, 0.23 * s, 0.37, 0.06, 0.75, 0.9, 1);
    mk(S(0.34), fur, 0, 0, 0, head);
    blob(0.17, light, 0, -0.1, -0.26, 1.15, 0.85, 1.05, head);
    mk(S(0.07, 10, 8), black, 0, -0.04, -0.42, head);
    for (const s of [-1, 1]) { blob(0.12, fur, 0.24 * s, 0.27, 0, 1, 1, 0.6, head); blob(0.07, light, 0.24 * s, 0.27, -0.05, 1, 1, 0.4, head); }
    for (const s of [-1, 1]) { mk(S(0.05, 10, 8), black, 0.12 * s, 0.08, -0.29, head); mk(S(0.014, 6, 4), white, 0.11 * s, 0.1, -0.335, head, false); }
    feet = feetOf(dark); rig = buildGunRig(body, dark, fur);
    addSeg(0.1, tailMat(0x7a4a2a), 0, 0.02, 0.06, 1);
    colors = [0x7a4a2a, 0xc8955e, 0x4e2e18, pal.band]; wag = 0.4; scale = 1.06;
  } else if (kind === 'shepherd') {
    const tan = M(0xc48a48), bk = M(0x2a2420), cream = M(0xe8c48e);
    blob(0.44, tan, 0, 0.66, 0, 0.9, 1.1, 0.92);
    blob(0.42, bk, 0, 0.84, 0.1, 0.95, 0.7, 0.85);
    blob(0.3, cream, 0, 0.66, -0.2, 0.8, 1, 0.55);
    for (const s of [-1, 1]) blob(0.22, tan, 0.22 * s, 0.38, 0.08, 0.7, 0.9, 1);
    mk(S(0.3), tan, 0, 0, 0, head);
    blob(0.15, tan, 0, -0.08, -0.32, 0.9, 0.8, 1.8, head);
    blob(0.12, bk, 0, -0.04, -0.47, 0.85, 0.7, 1.2, head);
    mk(S(0.06, 10, 8), black, 0, -0.01, -0.6, head);
    blob(0.1, cream, 0, -0.16, -0.36, 0.9, 0.5, 1.3, head);
    for (const s of [-1, 1]) {
      const ear = mk(new THREE.ConeGeometry(0.11, 0.34, 6), bk, 0.16 * s, 0.32, 0.02, head); ear.rotation.z = -0.22 * s;
      const inn = mk(new THREE.ConeGeometry(0.06, 0.2, 6), M(0xd9a46a), 0.16 * s, 0.3, -0.03, head); inn.rotation.z = -0.22 * s;
    }
    eyes(0.12, 0.08, -0.22, 0.06, M(0x4a2c12));
    feet = feetOf(tan); rig = buildGunRig(body, bk, tan); off = buildGunRig(body, bk, tan, true);
    const tm = tailMat(0xc48a48), tb = tailMat(0x2a2420);
    for (let i = 0; i < 8; i++) { const t = i / 7; addSeg(0.1 + Math.sin(t * Math.PI) * 0.06, i % 2 ? tb : tm, 0, -t * 0.3 + Math.sin(t * Math.PI) * 0.12, t * 0.8, t); }
    colors = [0xc48a48, 0x2a2420, 0xe8c48e, pal.band]; wag = 2.2;
  } else if (kind === 'jack') {
    const wh = M(0xf6f3ee), tan = M(0xc8803c), brown = M(0x8a5426);
    blob(0.42, wh, 0, 0.64, 0, 0.9, 1.08, 0.92);
    blob(0.25, tan, 0.1, 0.9, 0.18, 1, 0.7, 1);
    for (const s of [-1, 1]) blob(0.21, wh, 0.21 * s, 0.37, 0.07, 0.7, 0.9, 1);
    mk(S(0.29), wh, 0, 0, 0, head);
    blob(0.21, tan, 0.12, 0.09, -0.04, 1, 1, 1, head);
    blob(0.13, wh, 0, -0.08, -0.29, 0.9, 0.8, 1.45, head);
    mk(S(0.05, 10, 8), black, 0, -0.04, -0.47, head);
    mk(new THREE.BoxGeometry(0.06, 0.02, 0.08), pink, 0, -0.17, -0.37, head);
    for (const s of [-1, 1]) {
      const ear = mk(new THREE.BoxGeometry(0.16, 0.04, 0.15), s > 0 ? brown : tan, 0.23 * s, 0.2, -0.04, head); ear.rotation.z = 1.05 * s;
    }
    eyes(0.11, 0.07, -0.23, 0.055, M(0x3a2410));
    feet = feetOf(wh); rig = buildGunRig(body, wh, wh);
    const tw = tailMat(0xf6f3ee), tt = tailMat(0xc8803c);
    for (let i = 0; i < 5; i++) { const t = i / 4; addSeg(0.065, i === 4 ? tt : tw, 0, t * 0.5, 0.05 + t * 0.15, t); }
    colors = [0xf6f3ee, 0xc8803c, 0x8a5426, pal.band]; wag = 3; scale = 0.94;
  } else if (kind === 'cat') {
    // an orange tabby: darker stripes on the back and head, cream chest and muzzle, green eyes,
    // pointed ears and a long striped tail that curls up at the tip
    const orange = M(0xe8862e), stripe = M(0xb4561a), cream = M(0xfbe6c8);
    blob(0.42, orange, 0, 0.64, 0, 0.88, 1.06, 0.9);
    blob(0.28, cream, 0, 0.62, -0.2, 0.8, 1, 0.5);
    for (let i = 0; i < 3; i++) blob(0.2, stripe, 0, 0.98 - i * 0.17, 0.3 - i * 0.02, 1.8, 0.22, 0.6);
    for (const s of [-1, 1]) blob(0.2, orange, 0.2 * s, 0.37, 0.07, 0.7, 0.9, 1);
    mk(S(0.3), orange, 0, 0, 0, head);
    blob(0.14, cream, 0, -0.1, -0.24, 1.2, 0.75, 0.9, head);
    for (let i = 0; i < 3; i++) blob(0.05, stripe, (i - 1) * 0.08, 0.26 - Math.abs(i - 1) * 0.02, -0.18, 0.6, 1.4, 0.5, head);
    const nose = mk(new THREE.ConeGeometry(0.035, 0.04, 3), pink, 0, -0.05, -0.37, head); nose.rotation.x = Math.PI / 2 + Math.PI;
    for (const s of [-1, 1]) {
      const ear = mk(new THREE.ConeGeometry(0.1, 0.22, 4), orange, 0.17 * s, 0.28, 0, head); ear.rotation.z = -0.3 * s;
      const inn = mk(new THREE.ConeGeometry(0.055, 0.13, 4), pink, 0.165 * s, 0.26, -0.035, head); inn.rotation.z = -0.3 * s;
      for (const k of [-1, 1]) {
        const w = mk(new THREE.BoxGeometry(0.2, 0.006, 0.006), white, 0.17 * s, -0.08 + k * 0.025, -0.3, head, false); w.rotation.z = k * 0.12 * s;
      }
    }
    eyes(0.12, 0.06, -0.22, 0.06, M(0x6fbf3a));
    feet = feetOf(cream); rig = buildGunRig(body, cream, orange);
    const to = tailMat(0xe8862e), ts = tailMat(0xb4561a);
    for (let i = 0; i < 9; i++) { const t = i / 8; addSeg(0.07 - t * 0.012, i % 2 ? ts : to, 0, t * 0.75 + Math.max(0, t - 0.6) * 0.4, 0.1 + Math.sin(t * Math.PI * 0.6) * 0.45 - Math.max(0, t - 0.75) * 0.5, t); }
    colors = [0xe8862e, 0xb4561a, 0xfbe6c8, pal.band]; wag = 1.2; scale = 0.92;
  } else if (kind === 'duck') {
    // DJ Duck: a mallard drake (glossy green head, white neck ring, chestnut chest, grey sides,
    // brown back, grey-brown wings with the blue patch, yellow bill, orange feet and the curled
    // black tail feathers) in big headphones and shades, with a gold chain and wings that flap as he flies
    const green = M(0x1d6b3c, { roughness: 0.22, metalness: 0.35 }), ring = M(0xf4f4ee), chest = M(0x7a3b26);
    const grey = M(0xb9b5ad), back = M(0x7c6b58), wing = M(0x958a7c), blue = M(0x2f55d4, { roughness: 0.25, metalness: 0.35 });
    const bill = M(0xe8c63a), nail = M(0x2a2a22), feetM = M(0xff8a1e);
    const shade = M(0x15151a, { roughness: 0.2, metalness: 0.4 });
    const pads = M(0x2a2a33), red = M(0xe8452e), gold = M(0xffc23a, { roughness: 0.3, metalness: 0.7 });
    // body: grey sides and belly, a brown back, the chestnut chest in front
    blob(0.44, grey, 0, 0.62, 0, 0.95, 1, 1.05);
    blob(0.44, back, 0, 0.7, 0.05, 0.97, 0.9, 1.04);
    blob(0.33, chest, 0, 0.68, -0.28, 0.9, 0.8, 0.66);
    for (const s of [-1, 1]) blob(0.2, grey, 0.2 * s, 0.36, 0.08, 0.7, 0.85, 1);
    // the green neck, and the white ring where it meets the chest
    const collar = mk(new THREE.TorusGeometry(0.265, 0.045, 8, 28), ring, 0, 0.97, -0.06, body); collar.rotation.x = Math.PI / 2;
    // the glossy green head, the yellow bill with its dark tip
    mk(S(0.3), green, 0, 0, 0, head);
    blob(0.13, bill, 0, -0.07, -0.3, 1.3, 0.42, 1.35, head);
    blob(0.11, bill, 0, -0.12, -0.28, 1.15, 0.3, 1.2, head);
    blob(0.045, nail, 0, -0.07, -0.46, 1.3, 0.45, 0.6, head);
    eyes(0.11, 0.07, -0.22, 0.05, M(0x3a2410));
    // shades over the eyes
    for (const s of [-1, 1]) { const l = mk(GEO.box, shade, 0.11 * s, 0.08, -0.29, head); l.scale.set(0.15, 0.08, 0.03); }
    const bridge = mk(GEO.box, shade, 0, 0.09, -0.3, head); bridge.scale.set(0.08, 0.02, 0.02);
    // headphones: a band over the head and a cup on each side
    mk(new THREE.TorusGeometry(0.31, 0.03, 6, 20, Math.PI), pads, 0, 0.02, 0, head);
    for (const s of [-1, 1]) {
      const cup = mk(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 14), pads, 0.31 * s, 0.02, 0, head); cup.rotation.z = Math.PI / 2;
      const dot = mk(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 12), red, 0.355 * s, 0.02, 0, head, false); dot.rotation.z = Math.PI / 2;
    }
    const chain = mk(new THREE.TorusGeometry(0.2, 0.022, 6, 20), gold, 0, 0.92, -0.08, body); chain.rotation.x = Math.PI / 2 + 0.35;
    mk(S(0.05, 10, 8), gold, 0, 0.76, -0.3, body);
    // wings on pivots at the shoulders, so they can flap: grey-brown, with the blue patch
    // (edged in white) towards the back
    wings = [-1, 1].map(s => {
      const pv = new THREE.Group(); pv.position.set(0.36 * s, 0.84, 0.06); body.add(pv);
      blob(0.22, wing, 0.06 * s, -0.16, 0, 0.35, 0.95, 1, pv);
      blob(0.1, ring, 0.105 * s, -0.2, 0.09, 0.3, 0.8, 1.1, pv);
      blob(0.1, blue, 0.115 * s, -0.2, 0.09, 0.3, 0.5, 1, pv);
      return pv;
    });
    feet = feetOf(feetM); rig = buildGunRig(body, wing, wing);
    // the tail: pale grey feathers, black above them, and the drake's black curl on top
    const tPale = tailMat(0xd9d6cf), tBlack = tailMat(0x1b1b1e);
    addSeg(0.11, tPale, 0, 0.05, 0.17, 1);
    addSeg(0.09, tBlack, 0, 0.17, 0.12, 1);
    addSeg(0.06, tBlack, 0, 0.29, 0.13, 1);
    addSeg(0.05, tBlack, 0, 0.36, 0.07, 1);
    addSeg(0.04, tBlack, 0, 0.37, 0.01, 1);
    colors = [0x1d6b3c, 0xb9b5ad, 0x7a3b26, pal.band]; wag = 0.8; scale = 0.95;
  }
  g.scale.setScalar(scale);
  return { group: g, body, head, feet, gunRig: rig.gunRig, tail, segs, tailMats, guns: rig.guns, muzzles: rig.muzzles, off, wings, wag, colors };
}

function holdGun(m, i){
  m.guns.forEach((g, k) => { g.visible = k === i; });
  if (m.off) m.off.guns.forEach((g, k) => { g.visible = k === i; });
}
// Jojo's left-paw gun copies the right one's pose, mirrored

// the fighters, and what each one is good at in SmashyCity (city/walker.js applies these)
export const CHARS=[
 {id:'squirrel',name:'Bogo',kind:'Squirrel',sw:'linear-gradient(135deg,#c8692a 55%,#f6e2bf 55%)',power:'Every stack of cash counts twice'},
 {id:'panda',name:'Panda',kind:'Panda',sw:'linear-gradient(135deg,#f4f4f0 55%,#222326 55%)',power:'2.5 times the health on foot'},
 {id:'shepherd',name:'Jojo',kind:'German Shepherd',sw:'linear-gradient(135deg,#c48a48 55%,#2a2420 55%)',power:'Two guns at once: every shot is two'},
 {id:'jack',name:'Soto',kind:'Jack Russell',sw:'linear-gradient(135deg,#f6f3ee 55%,#c8803c 55%)',power:'The fastest runner: a third again as fast on foot'},
 {id:'bear',name:'Bearito',kind:'Bear',sw:'linear-gradient(135deg,#7a4a2a 55%,#c8955e 55%)',power:'Scary: the police take twice as long to bust him'},
 {id:'cat',name:'Mormo',kind:'Orange Cat',sw:'linear-gradient(135deg,#e8862e 55%,#fbe6c8 55%)',power:'Nine lives: walks away from his first wreck'},
 {id:'duck',name:'DJ Duck',kind:'Mallard',sw:'linear-gradient(135deg,#1d6b3c 46%,#f4f4ee 46% 53%,#7a3b26 53% 74%,#b9b5ad 74%)',power:'Hops over cars on foot (Space)'}
]
export {PALS,buildCritter,holdGun}
