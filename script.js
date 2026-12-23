/* =============================================================================
   HARSHIL KOTADIYA — PORTFOLIO · "POWER IN MOTION"
   Swiss Industrial / Studio CAD Light Theme (Three.js)
   ============================================================================= */

/* ------------------------------------------------------------------ helpers */
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const rand = (a, b) => a + Math.random() * (b - a);

const COLORS = { lime: 0xd94e1f, blue: 0x0055ff, green: 0x10b981, amber: 0xd97706, bg: 0xf6f7f8 };

let _glow = null;
function glowTexture(THREE) {
  if (_glow) return _glow;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.35, 'rgba(255,255,255,.75)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  _glow = new THREE.CanvasTexture(c);
  return _glow;
}

/** Crisp glowing points tuned for light backgrounds (NormalBlending). */
function makePoints(THREE, count, o = {}) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  const mat = new THREE.PointsMaterial({
    map: glowTexture(THREE), color: o.color ?? COLORS.lime, size: o.size ?? 1,
    sizeAttenuation: o.attenuate ?? true, transparent: true, opacity: o.opacity ?? 0.95,
    depthWrite: false, blending: THREE.NormalBlending, fog: o.fog ?? true
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  return pts;
}

function polyline(THREE, pts) {
  const lens = [0]; let total = 0;
  for (let i = 1; i < pts.length; i++) { total += pts[i].distanceTo(pts[i - 1]); lens.push(total); }
  const tmp = new THREE.Vector3();
  return {
    total,
    at(u, out = tmp) {
      const d = (((u % 1) + 1) % 1) * total;
      let i = 1;
      while (i < lens.length - 1 && lens[i] < d) i++;
      const f = (d - lens[i - 1]) / ((lens[i] - lens[i - 1]) || 1);
      return out.lerpVectors(pts[i - 1], pts[i], clamp(f, 0, 1));
    }
  };
}

function instancedSegments(THREE, segs, thickness, material) {
  const n = segs.length / 6;
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(thickness, 1, thickness), material, n);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) {
    a.set(segs[i * 6], segs[i * 6 + 1], segs[i * 6 + 2]);
    b.set(segs[i * 6 + 3], segs[i * 6 + 4], segs[i * 6 + 5]);
    d.subVectors(b, a);
    const len = d.length();
    if (len < 1e-4) s.set(0, 0, 0); else { d.normalize(); q.setFromUnitVectors(up, d); s.set(1, len, 1); }
    p.addVectors(a, b).multiplyScalar(0.5);
    m.compose(p, q, s);
    mesh.setMatrixAt(i, m);
  }
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

function circlePoints(THREE, r, y, n = 96) {
  const pts = [];
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); }
  return pts;
}
const lineOf = (THREE, pts, color, opacity = 1) =>
  new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, transparent: true, opacity }));

/* =============================================================================
   2. THE WORLD — Studio CAD transmission line, substation, turbines, solar
   ============================================================================= */
const TOWER_SPACING = 42, TOWER_COUNT = 7, TOWER_H = 27;
const ARMS = [{ y: TOWER_H - 1.5, L: 4.6 }, { y: TOWER_H - 8, L: 6.4 }, { y: TOWER_H - 14.5, L: 8 }];

const MOODS = {
  hero:       { y: 8,  look: 12, fog: 0.008, blue: 0, flow: 1.0 },
  about:      { y: 10, look: 11, fog: 0.010, blue: 0, flow: 1.1 },
  projects:   { y: 15, look: 6,  fog: 0.011, blue: 0, flow: 1.3 },
  skills:     { y: 7,  look: 13, fog: 0.010, blue: 1, flow: 1.5 },
  experience: { y: 11, look: 10, fog: 0.010, blue: 0, flow: 1.2 },
  contact:    { y: 9,  look: 12, fog: 0.009, blue: 0, flow: 0.9 }
};

function towerGeometry(THREE) {
  const H = TOWER_H, segs = [], ins = [], attach = [];
  const hw = y => lerp(3.4, 0.55, Math.pow(clamp(y / H, 0, 1), 0.8));
  const corner = (y, k) => [((k === 0 || k === 3) ? -1 : 1) * hw(y), y, ((k < 2) ? -1 : 1) * hw(y)];
  const add = (a, b) => segs.push(a[0], a[1], a[2], b[0], b[1], b[2]);
  const ys = [0, 5, 10, 14.5, 18.5, 22, 25, H];
  for (let i = 0; i < ys.length; i++) {
    for (let k = 0; k < 4; k++) {
      add(corner(ys[i], k), corner(ys[i], (k + 1) % 4));
      if (i < ys.length - 1) {
        add(corner(ys[i], k), corner(ys[i + 1], k));
        add(corner(ys[i], k), corner(ys[i + 1], (k + 1) % 4));
        add(corner(ys[i], (k + 1) % 4), corner(ys[i + 1], k));
      }
    }
  }
  ARMS.forEach(({ y, L }) => {
    add([-L, y, -0.35], [L, y, -0.35]); add([-L, y, 0.35], [L, y, 0.35]);
    add([-L, y, -0.35], [-L, y, 0.35]); add([L, y, -0.35], [L, y, 0.35]);
    add([-L, y, 0], [0, y + 2.2, 0]); add([L, y, 0], [0, y + 2.2, 0]);
    add([-L, y, 0], [-hw(y - 2.5), y - 2.5, 0]); add([L, y, 0], [hw(y - 2.5), y - 2.5, 0]);
    ins.push(-L, y, 0, -L, y - 1.1, 0, L, y, 0, L, y - 1.1, 0);
    attach.push(new THREE.Vector3(-L, y - 1.2, 0), new THREE.Vector3(L, y - 1.2, 0));
  });
  add([0, H, 0], [0, H + 3.2, 0]);
  return { segs: new Float32Array(segs), ins: new Float32Array(ins), attach };
}

function makeTurbine(THREE, s, mat, beaconMat) {
  const g = new THREE.Group();
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.5 * s, 0.95 * s, 26 * s, 10), mat);
  tower.position.y = 13 * s; g.add(tower);
  const nac = new THREE.Mesh(new THREE.BoxGeometry(1.5 * s, 1.5 * s, 3.2 * s), mat);
  nac.position.set(0, 26.6 * s, 0.4 * s); g.add(nac);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28 * s, 8, 6), beaconMat);
  beacon.position.set(0, 27.6 * s, 0); g.add(beacon);
  const rotor = new THREE.Group(); rotor.position.set(0, 26.6 * s, 2.1 * s); g.add(rotor);
  rotor.add(new THREE.Mesh(new THREE.SphereGeometry(0.75 * s, 10, 8), mat));
  for (let k = 0; k < 3; k++) {
    const arm = new THREE.Group(); arm.rotation.z = (k * Math.PI * 2) / 3;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.75 * s, 11.5 * s, 0.2 * s), mat);
    blade.position.y = 6.2 * s; arm.add(blade); rotor.add(arm);
  }
  return { group: g, rotor, beacon };
}

function buildSubstation(THREE, low) {
  const g = new THREE.Group();
  g.position.set(24, 0, -20);
  const dark = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.45, roughness: 0.5 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.6, roughness: 0.45 });
  const porc = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.1, roughness: 0.5 });
  const copper = new THREE.MeshStandardMaterial({ color: 0xb4683a, metalness: 0.8, roughness: 0.35 });
  const cast = (m) => { m.castShadow = !low; m.receiveShadow = !low; return m; };

  /* concrete yard + perimeter fence */
  const pad = new THREE.Mesh(new THREE.BoxGeometry(22, 0.2, 18), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.9 }));
  pad.position.y = 0.1; pad.receiveShadow = !low; g.add(pad);
  const fence = [[-11, 9], [11, 9], [11, -9], [-11, -9], [-11, 9]].map(([x, z]) => new THREE.Vector3(x, 1.4, z));
  g.add(lineOf(THREE, fence, 0x94a3b8, 0.9));

  /* main 33/220 kV step-up power transformer */
  const body = cast(new THREE.Mesh(new THREE.BoxGeometry(5, 4.2, 3.6), dark)); body.position.set(0, 2.5, 2.5); g.add(body);
  const plinth = cast(new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.3, 4.2), steel)); plinth.position.set(0, 0.35, 2.5); g.add(plinth);
  const fins = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 3.3, 1.7), steel, 16);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 8; i++) {
    const z = 2.5 - 1.4 + i * 0.4;
    m4.makeTranslation(-3.0, 2.4, z); fins.setMatrixAt(i, m4);
    m4.makeTranslation(3.0, 2.4, z); fins.setMatrixAt(i + 8, m4);
  }
  fins.castShadow = !low; g.add(fins);
  const cons = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 3.6, 16), steel));
  cons.rotation.z = Math.PI / 2; cons.position.set(0, 5.5, 3.5); g.add(cons);
  [-1.4, 1.4].forEach(x => { const l = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.9, 0.2), steel); l.position.set(x, 4.85, 3.5); g.add(l); });

  /* 220 kV HV bushings (outgoing to gantry) */
  const hv = [];
  [-1.5, 0, 1.5].forEach(x => {
    const b = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 2.6, 8), porc)); b.position.set(x, 5.7, 1.5); g.add(b);
    for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.07, 10), porc); s.position.set(x, 4.9 + i * 0.52, 1.5); g.add(s); }
    hv.push(new THREE.Vector3(x, 7.0, 1.5));
  });

  /* 33 kV MV bushings (incoming from Solar & Wind collector bus) */
  const mv = [];
  [-1.2, 0, 1.2].forEach(x => {
    const b = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.5, 8), porc)); b.position.set(x, 5.1, 3.6); g.add(b);
    mv.push(new THREE.Vector3(x, 5.85, 3.6));
  });

  /* 33 kV incoming collector gantry (south/back of substation) */
  const mvGantry = [];
  const mvCol = (x) => { const c = cast(new THREE.Mesh(new THREE.BoxGeometry(0.35, 6.2, 0.35), steel)); c.position.set(x, 3.2, 7.2); g.add(c); };
  mvCol(-3.2); mvCol(3.2);
  const mvBeam = cast(new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.3, 0.3), steel)); mvBeam.position.set(0, 6.2, 7.2); g.add(mvBeam);
  [-1.8, 0, 1.8].forEach((x, idx) => {
    const pt = new THREE.Vector3(x, 5.7, 7.2);
    mvGantry.push(pt);
    g.add(lineOf(THREE, [pt, mv[idx]], 0x64748b, 0.9));
  });

  /* 220 kV circuit breaker / isolator bay between transformer and HV gantry */
  [-1.8, 0, 1.8].forEach(x => {
    const cb = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 2.2, 10), porc));
    cb.position.set(x, 2.1, -1.0); g.add(cb);
    const stand = cast(new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.2, 0.25), steel));
    stand.position.set(x, 0.6, -1.0); g.add(stand);
  });

  /* 220 kV outgoing HV gantry */
  const col = (x) => { const c = cast(new THREE.Mesh(new THREE.BoxGeometry(0.5, 10.6, 0.5), steel)); c.position.set(x, 5.4, -4.5); g.add(c); };
  col(-4.6); col(4.6);
  const beam = cast(new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.4, 0.4), steel)); beam.position.set(0, 10.6, -4.5); g.add(beam);
  const gantry = [];
  [-3, 0, 3].forEach((x, idx) => {
    const i = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.3, 8), porc); i.position.set(x, 9.75, -4.5); g.add(i);
    const pt = new THREE.Vector3(x, 9.1, -4.5);
    gantry.push(pt);
    /* connect HV bushing -> breaker top -> HV gantry */
    const cbTop = new THREE.Vector3(idx === 0 ? -1.8 : idx === 2 ? 1.8 : 0, 3.25, -1.0);
    g.add(lineOf(THREE, [hv[idx], cbTop, pt], 0x64748b, 0.9));
  });

  /* SCADA control house + status lamp */
  const hut = cast(new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.8, 2.8), dark)); hut.position.set(-7.2, 1.5, 3.6); g.add(hut);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.7), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
  win.position.set(-7.2, 1.85, 5.02); g.add(win);
  const lampMat = new THREE.MeshBasicMaterial({ color: COLORS.lime });
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), lampMat); lamp.position.set(2.2, 3.5, 4.35); g.add(lamp);

  return { group: g, gantry, mvGantry, lampMat };
}
function buildPowerPlant(THREE, low) {
  const g = new THREE.Group();
  g.position.set(42, 0, -10);

  const dark = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.45, roughness: 0.5 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.65, roughness: 0.4 });
  const concrete = new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.9 });
  const copper = new THREE.MeshStandardMaterial({ color: 0xb4683a, metalness: 0.85, roughness: 0.3 });
  const accentMat = new THREE.MeshStandardMaterial({ color: COLORS.lime, emissive: COLORS.lime, emissiveIntensity: 0.35 });
  const cast = (m) => { m.castShadow = !low; m.receiveShadow = !low; return m; };

  /* concrete foundation pad */
  const pad = new THREE.Mesh(new THREE.BoxGeometry(16, 0.25, 14), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.95 }));
  pad.position.y = 0.12; pad.receiveShadow = !low; g.add(pad);

  /* turbine hall building */
  const hall = cast(new THREE.Mesh(new THREE.BoxGeometry(8.5, 4.6, 6.2), dark));
  hall.position.set(1.5, 2.55, -2.2); g.add(hall);
  const roof = cast(new THREE.Mesh(new THREE.BoxGeometry(8.9, 0.25, 6.6), steel));
  roof.position.set(1.5, 4.95, -2.2); g.add(roof);

  /* hyperbolic cooling tower (LatheGeometry) */
  const ctPts = [];
  for (let i = 0; i <= 16; i++) {
    const u = i / 16;
    const y = u * 11.5;
    const r = 3.2 - 1.15 * Math.sin(u * Math.PI * 0.88) + 0.35 * Math.pow(u, 2);
    ctPts.push(new THREE.Vector2(r, y));
  }
  const coolingTower = cast(new THREE.Mesh(new THREE.LatheGeometry(ctPts, 28), concrete));
  coolingTower.position.set(3.2, 0.2, 3.4); g.add(coolingTower);

  /* exposed 3-phase synchronous generator skid (front-left, facing substation) */
  const skid = cast(new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.4, 2.8), steel));
  skid.position.set(-3.2, 0.45, 2.6); g.add(skid);

  /* generator stator casing + cooling ribs */
  const stator = cast(new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 3.2, 24), dark));
  stator.rotation.z = Math.PI / 2; stator.position.set(-3.4, 1.8, 2.6); g.add(stator);
  for (let i = -3; i <= 3; i++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.045, 8, 24), steel);
    rib.rotation.y = Math.PI / 2; rib.position.set(-3.4 + i * 0.42, 1.8, 2.6); g.add(rib);
  }

  /* spinning rotor shaft + brushless exciter coupling */
  const rotor = new THREE.Group();
  rotor.position.set(-3.4, 1.8, 2.6); g.add(rotor);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 5.4, 14), steel);
  shaft.rotation.z = Math.PI / 2; rotor.add(shaft);
  for (let k = 0; k < 4; k++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.72, 0.08), accentMat);
    fin.position.x = 2.0; fin.rotation.x = (k * Math.PI) / 4; rotor.add(fin);
  }

  /* exciter housing */
  const exciter = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 1.1, 18), steel));
  exciter.rotation.z = Math.PI / 2; exciter.position.set(-5.6, 1.8, 2.6); g.add(exciter);

  /* generator terminal box + 33 kV output bushing */
  const termBox = cast(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.8, 1.0), steel));
  termBox.position.set(-3.4, 3.2, 2.6); g.add(termBox);
  const bush = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 1.0, 8), copper));
  bush.position.set(-3.4, 4.1, 2.6); g.add(bush);

  const outPoint = new THREE.Vector3(-3.4, 4.6, 2.6);
  return { group: g, rotor, outPoint };
}

function buildSolarInverter(THREE, low) {
  const g = new THREE.Group();
  g.position.set(34, 0, -28.5);

  const dark = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.45, roughness: 0.5 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.65, roughness: 0.4 });
  const whiteMetal = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.25, roughness: 0.45 });
  const porc = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.1, roughness: 0.5 });
  const dcRed = new THREE.MeshStandardMaterial({ color: 0xd94e1f, roughness: 0.5 });
  const cast = (m) => { m.castShadow = !low; m.receiveShadow = !low; return m; };

  /* concrete inverter skid pad */
  const pad = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.2, 4.2), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.9 }));
  pad.position.y = 0.1; pad.receiveShadow = !low; g.add(pad);

  /* 1. DC Combiner Box (receives DC strings from PV array) */
  const comb = cast(new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.3, 0.7), steel));
  comb.position.set(2.4, 0.85, -1.1); g.add(comb);

  /* 2. Central DC/AC Inverter Cabinet (white industrial enclosure + cooling vents) */
  const inv = cast(new THREE.Mesh(new THREE.BoxGeometry(3.0, 2.2, 1.8), whiteMetal));
  inv.position.set(0.2, 1.3, 0); g.add(inv);
  const invTop = cast(new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.15, 2.0), dark));
  invTop.position.set(0.2, 2.45, 0); g.add(invTop);

  /* cooling louver stripes on inverter front */
  for (let i = 0; i < 4; i++) {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.05), dark);
    vent.position.set(0.7, 1.0 + i * 0.22, 0.92); g.add(vent);
  }
  /* status LED on inverter */
  const ledMat = new THREE.MeshBasicMaterial({ color: COLORS.green });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), ledMat);
  led.position.set(-0.8, 1.9, 0.92); g.add(led);

  /* DC cable conduit connecting Combiner Box -> Inverter DC input */
  const dcConduit = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.4, 8), dcRed);
  dcConduit.rotation.z = Math.PI / 2;
  dcConduit.position.set(2.0, 0.9, -0.5); g.add(dcConduit);

  /* 3. Inverter-Duty Step-Up Transformer (0.6 kV -> 33 kV) */
  const tx = cast(new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.8, 1.5), dark));
  tx.position.set(-2.3, 1.1, 0); g.add(tx);
  const bush = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.9, 8), porc));
  bush.position.set(-2.3, 2.45, 0); g.add(bush);

  /* DC input point (from PV rows) and AC output point (to Substation MV Gantry) */
  const dcInPoint = new THREE.Vector3(2.4, 1.0, -1.45);
  const acOutPoint = new THREE.Vector3(-2.3, 2.9, 0);

  return { group: g, dcInPoint, acOutPoint, ledMat };
}

function buildWorld(THREE, opts = {}) {
  const low = !!opts.low, label = opts.label || null;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(COLORS.bg);
  const fog = new THREE.FogExp2(COLORS.bg, 0.008);
  scene.fog = fog;
  const camera = new THREE.PerspectiveCamera(55, 1, 0.5, 700);
  const size = { w: 1, h: 1 };

  /* bright studio CAD lighting */
  scene.add(new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 1.5));
  const sun = new THREE.DirectionalLight(0xffffff, 2.4);
  sun.castShadow = !low;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 170 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0004;
  scene.add(sun, sun.target);

  /* light architectural ground + CAD grid */
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(520, 640), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.95 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, -200); ground.receiveShadow = !low; scene.add(ground);
  const grid = new THREE.GridHelper(520, 104, 0xcbd5e1, 0xe2e8f0);
  grid.position.set(0, 0.03, -200);
  grid.material.transparent = true; grid.material.opacity = 0.85;
  scene.add(grid);

  /* transmission towers */
  const tg = towerGeometry(THREE);
  const insMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.2, roughness: 0.4 });
  const towers = [], hitBoxes = [], towerMats = [], nodeRings = [];
  const wireBase = new THREE.Color(0x64748b), limeC = new THREE.Color(COLORS.lime);
  for (let i = 0; i < TOWER_COUNT; i++) {
    const g = new THREE.Group(); g.position.z = -i * TOWER_SPACING;
    const mat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.45, roughness: 0.55, emissive: COLORS.lime, emissiveIntensity: 0 });
    const lat = instancedSegments(THREE, tg.segs, 0.19, mat); lat.castShadow = !low; g.add(lat);
    g.add(instancedSegments(THREE, tg.ins, 0.28, insMat));
    const hit = new THREE.Mesh(new THREE.BoxGeometry(17, TOWER_H + 5, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    hit.position.y = (TOWER_H + 5) / 2; hit.userData.i = i; g.add(hit);
    const ring = new THREE.Mesh(new THREE.RingGeometry(4.2, 4.5, 40), new THREE.MeshBasicMaterial({ color: COLORS.lime, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; g.add(ring);
    scene.add(g);
    towers.push(g); hitBoxes.push(hit); towerMats.push(mat); nodeRings.push(ring);
  }

  /* 220 kV double-circuit conductors + OPGW overhead shield wire */
  const spanMats = [], spanWires = [];
  for (let s = 0; s < TOWER_COUNT - 1; s++) {
    const mat = new THREE.LineBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.8 });
    spanMats.push(mat);

    /* OPGW ground/shield wire at tower peak (H + 3.2) */
    const peakA = new THREE.Vector3(0, TOWER_H + 3.2, -s * TOWER_SPACING);
    const peakB = new THREE.Vector3(0, TOWER_H + 3.2, -(s + 1) * TOWER_SPACING);
    const opgwPts = [];
    for (let k = 0; k <= 16; k++) { const u = k / 16; const v = new THREE.Vector3().lerpVectors(peakA, peakB, u); v.y -= 0.9 * 4 * u * (1 - u); opgwPts.push(v); }
    scene.add(lineOf(THREE, opgwPts, 0x94a3b8, 0.55));

    /* 6 phase conductors (3 left circuit, 3 right circuit) */
    const wires = tg.attach.map(p => {
      const a = p.clone(); a.z -= s * TOWER_SPACING;
      const b = p.clone(); b.z -= (s + 1) * TOWER_SPACING;
      const w = { a, b, sag: 1.7 };
      const pts = [];
      for (let k = 0; k <= 20; k++) { const u = k / 20; const v = new THREE.Vector3().lerpVectors(a, b, u); v.y -= w.sag * 4 * u * (1 - u); pts.push(v); }
      scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat));
      return w;
    });
    spanWires.push(wires);
  }
  const chains = tg.attach.map((_, j) => spanWires.map(w => w[j]));

  /* substation + 220 kV outgoing feeders (Substation HV Gantry -> Tower 1) */
  const sub = buildSubstation(THREE, low);
  scene.add(sub.group);
  const feeders = [];
  /* Flow direction: from Substation HV Gantry (a) -> Tower 1 right-circuit arms (b) */
  [[1, 0], [3, 1], [5, 2]].forEach(([ai, gi]) => {
    const a = sub.group.position.clone().add(sub.gantry[gi]);
    const b = tg.attach[ai].clone();
    const w = { a, b, sag: 1.3 };
    const pts = [];
    for (let k = 0; k <= 16; k++) { const u = k / 16; const v = new THREE.Vector3().lerpVectors(a, b, u); v.y -= w.sag * 4 * u * (1 - u); pts.push(v); }
    scene.add(lineOf(THREE, pts, 0x64748b, 0.85));
    feeders.push(w);
  });

  /* wind turbines + 33 kV collector line from nearest turbine into Substation MV Gantry */
  const turbMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.5, metalness: 0.25 });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xd94e1f });
  const turbines = [];
  const turbSpots = [[38, -62], [62, -112], [50, -168], [-48, -84], [-74, -134], [-56, -196], [-86, -236], [74, -214]];
  turbSpots.slice(0, low ? 5 : 8).forEach(([x, z], i) => {
    const t = makeTurbine(THREE, 1, turbMat, beaconMat);
    t.group.position.set(x, 0, z); t.group.rotation.y = rand(-0.35, 0.35);
    t.speed = 0.45 + (i % 3) * 0.15; t.rotor.rotation.z = rand(0, 6);
    scene.add(t.group); turbines.push(t);
  });

  /* wind collector line: Turbine 0 base transformer -> Substation MV Gantry (Phase 2) */
  const windStart = new THREE.Vector3(38, 2.5, -62);
  const windEnd = sub.group.position.clone().add(sub.mvGantry[2]);
  const windFeeder = { a: windStart, b: windEnd, sag: 1.1 };
  {
    const pts = [];
    for (let k = 0; k <= 16; k++) { const u = k / 16; const v = new THREE.Vector3().lerpVectors(windStart, windEnd, u); v.y -= windFeeder.sag * 4 * u * (1 - u); pts.push(v); }
    scene.add(lineOf(THREE, pts, 0x94a3b8, 0.75));
  }

  /* solar fields + DC/AC Inverter Skid + 33 kV collector line into Substation MV Gantry */
  const panelMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, metalness: 0.7, roughness: 0.3 });
  const addField = (cx, cz, cols, rows) => {
    const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(4, 0.14, 2.4), panelMat, cols * rows);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5, 0, 0)), p = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
    let n = 0;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { p.set(cx + c * 4.4, 1.3, cz - r * 4.6); m.compose(p, q, sc); inst.setMatrixAt(n++, m); }
    inst.castShadow = false; scene.add(inst);
  };
  addField(30, -34, low ? 6 : 9, low ? 3 : 5);
  addField(-58, -150, low ? 5 : 8, low ? 3 : 4);

  /* solar inverter station: PV Array --(DC)--> Combiner & Inverter --(33 kV AC)--> Substation MV Gantry */
  const solarStation = buildSolarInverter(THREE, low);
  scene.add(solarStation.group);

  /* DC collector cables from front PV rows into the DC Combiner Box */
  const dcTarget = solarStation.group.position.clone().add(solarStation.dcInPoint);
  const solarDcFeeders = [];
  [30, 38.8, 47.6].forEach(px => {
    const pvOut = new THREE.Vector3(px, 1.0, -34);
    const mid = new THREE.Vector3(px, 0.45, -31.2);
    const pts = [pvOut, mid, new THREE.Vector3(dcTarget.x, 0.45, -31.2), dcTarget];
    scene.add(lineOf(THREE, pts, 0xd94e1f, 0.85));
    /* simplified straight DC path for animated DC pulses */
    solarDcFeeders.push({ a: pvOut, b: dcTarget, sag: 0.25 });
  });

  /* 33 kV AC feeder from Inverter Step-Up Transformer -> Substation MV Gantry */
  const solarStart = solarStation.group.position.clone().add(solarStation.acOutPoint);
  const solarEnd = sub.group.position.clone().add(sub.mvGantry[0]);
  const solarFeeder = { a: solarStart, b: solarEnd, sag: 0.65 };
  {
    const pts = [];
    for (let k = 0; k <= 12; k++) { const u = k / 12; const v = new THREE.Vector3().lerpVectors(solarStart, solarEnd, u); v.y -= solarFeeder.sag * 4 * u * (1 - u); pts.push(v); }
    scene.add(lineOf(THREE, pts, 0x64748b, 0.85));
  }
  /* synchronous generator / power plant -> Substation MV Gantry (middle bay) */
  const plant = buildPowerPlant(THREE, low);
  scene.add(plant.group);
  /* interactive hover hitboxes for Substation, Solar Inverter, and Generator */
  const assetHits = [];
  const addAssetHit = (w, h, d, pos, title, id) => {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    box.position.copy(pos);
    box.userData = { isAsset: true, title, id, labelPos: pos.clone().add(new THREE.Vector3(0, h * 0.55, 0)) };
    scene.add(box);
    assetHits.push(box);
  };

  addAssetHit(22, 12, 18, sub.group.position.clone().add(new THREE.Vector3(0, 6, 0)),
    '33/220 kV STEP-UP SUBSTATION', 'TX-01 · 3-PHASE BUS · ISOLATOR BAY');

  addAssetHit(8, 4.5, 5, solarStation.group.position.clone().add(new THREE.Vector3(0, 2.2, 0)),
    'SOLAR PV INVERTER STATION', 'DC COMBINER · CENTRAL INVERTER · 33 kV TX');

  addAssetHit(16, 12, 14, plant.group.position.clone().add(new THREE.Vector3(0, 6, 0)),
    'SYNCHRONOUS GENERATOR UNIT', 'TURBINE HALL · 3-PHASE SYNC GEN · 33 kV');
  const genStart = plant.group.position.clone().add(plant.outPoint);
  const genEnd = sub.group.position.clone().add(sub.mvGantry[1]);
  const genFeeder = { a: genStart, b: genEnd, sag: 0.9 };
  {
    const pts = [];
    for (let k = 0; k <= 14; k++) { const u = k / 14; const v = new THREE.Vector3().lerpVectors(genStart, genEnd, u); v.y -= genFeeder.sag * 4 * u * (1 - u); pts.push(v); }
    scene.add(lineOf(THREE, pts, 0x64748b, 0.85));
  }

  /* synchronized 3-phase power flow along HV transmission line */
  const PULSES_PER_CHAIN = low ? 9 : 20, TRAIL = 3;
  const PULSES = chains.length * PULSES_PER_CHAIN;
  const pulsePts = makePoints(THREE, PULSES * TRAIL, { size: 1.4, color: COLORS.lime });
  scene.add(pulsePts);
  const pulses = [];
  for (let c = 0; c < chains.length; c++) {
    const phaseOffset = (c % 3) / 3; /* 0°, 120°, 240° 3-phase offset */
    for (let k = 0; k < PULSES_PER_CHAIN; k++) {
      pulses.push({
        chain: c,
        span: Math.floor((k / PULSES_PER_CHAIN) * (TOWER_COUNT - 1)),
        t: (k / PULSES_PER_CHAIN + phaseOffset) % 1,
        v: 0.34
      });
    }
  }

  /* directional feeder pulses: Solar & Wind -> Substation -> Tower 1 */
  const allFeeders = [...feeders, ...solarDcFeeders, solarFeeder, windFeeder, genFeeder];
  const FEED = low ? 10 : 20;
  const feedPts = makePoints(THREE, FEED * TRAIL, { size: 1.25, color: COLORS.lime });
  scene.add(feedPts);
  const feedPulses = Array.from({ length: FEED }, (_, i) => ({ w: i % allFeeders.length, t: (i / FEED) % 1, v: 0.42 }));

  /* subtle architectural dust */
  const DUST = low ? 80 : 180;
  const dust = makePoints(THREE, DUST, { size: 2.2, attenuate: false, color: 0x94a3b8, opacity: 0.3 });
  const dp = dust.geometry.attributes.position.array;
  for (let i = 0; i < DUST; i++) { dp[i * 3] = rand(-90, 90); dp[i * 3 + 1] = rand(0.5, 45); dp[i * 3 + 2] = rand(-310, 50); }
  scene.add(dust);

  /* state */
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const hl = new Array(TOWER_COUNT).fill(0);
  let hoverIdx = -1, ps = 0, mx = 0, my = 0, time = 0, camLook = new THREE.Vector3(0, 12, -10);
  const cur = { ...MOODS.hero };
  const pulseColor = new THREE.Color(COLORS.lime), blueC = new THREE.Color(COLORS.blue);
  const START_Z = 36, END_Z = -(TOWER_COUNT - 1) * TOWER_SPACING - 30;

  const wireAt = (w, u, out) => { out.lerpVectors(w.a, w.b, u); out.y -= w.sag * 4 * u * (1 - u); return out; };

  function resize(w, h) { size.w = w; size.h = h; camera.aspect = w / h; camera.updateProjectionMatrix(); }

  function update(dt, t, inp) {
    const still = !!inp.still;
    const dtA = still ? 0 : dt;
    time += dtA;
    const T = still ? 0 : time;

    const target = MOODS[inp.section] || MOODS.hero;
    const k = still ? 1 : 1 - Math.exp(-2 * dt);
    cur.y = lerp(cur.y, target.y, k); cur.look = lerp(cur.look, target.look, k);
    cur.fog = lerp(cur.fog, target.fog, k); cur.blue = lerp(cur.blue, target.blue, k); cur.flow = lerp(cur.flow, target.flow, k);
    fog.density = cur.fog;
    pulseColor.setHex(COLORS.lime).lerp(blueC, cur.blue);
    pulsePts.material.color.copy(pulseColor); feedPts.material.color.copy(pulseColor);

    ps = still ? inp.p : damp(ps, inp.p, 3, dt);
    mx = still ? inp.mx : damp(mx, inp.mx, 3, dt);
    my = still ? inp.my : damp(my, inp.my, 3, dt);
    const z = lerp(START_Z, END_Z, ps);
    const side = -1 + 2 * smooth(50, 76, -z) - 2 * smooth(134, 160, -z) + 2 * smooth(218, 244, -z);
    camera.position.set(side * 12 + mx * 2.2, cur.y + my * 1.1 + Math.sin(T * 0.25) * 0.35, z + Math.sin(T * 0.18) * 0.6);
    camLook.set(side * 8 + mx * 3, cur.look + my * 1.5, z - 46);
    camera.lookAt(camLook);

    sun.position.set(-30, 60, z - 10); sun.target.position.set(0, 0, z - 30);

   let hoveredAsset = null;
    if (inp.canHover) {
      ndc.set(inp.nx, inp.ny);
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObjects([...hitBoxes, ...assetHits], false);
      if (hit.length) {
        if (hit[0].object.userData.isAsset) {
          hoverIdx = -1;
          hoveredAsset = hit[0].object.userData;
        } else {
          hoverIdx = hit[0].object.userData.i;
        }
      } else {
        hoverIdx = -1;
      }
    } else {
      hoverIdx = -1;
    }

    for (let i = 0; i < TOWER_COUNT; i++) {
      hl[i] = still ? (i === hoverIdx ? 1 : 0) : damp(hl[i], i === hoverIdx ? 1 : 0, 9, dt);
      towerMats[i].emissiveIntensity = hl[i] * 0.45;
      nodeRings[i].material.opacity = 0.2 + hl[i] * 0.6 + Math.sin(T * 2 + i) * 0.04;
    }
    for (let s = 0; s < spanMats.length; s++) {
      const v = Math.max(hl[s], hl[s + 1]);
      spanMats[s].color.copy(wireBase).lerp(limeC, v);
      spanMats[s].opacity = 0.75 + v * 0.25;
    }

    if (label) {
      if (hoveredAsset) {
        tmp.copy(hoveredAsset.labelPos).project(camera);
        if (tmp.z < 1) {
          label.style.transform = `translate(${((tmp.x * 0.5 + 0.5) * size.w).toFixed(1)}px,${((-tmp.y * 0.5 + 0.5) * size.h).toFixed(1)}px)`;
          label.textContent = hoveredAsset.title;
          label.dataset.id = hoveredAsset.id;
          label.classList.add('is-on');
        } else label.classList.remove('is-on');
      } else if (hoverIdx >= 0) {
        tmp.set(0, TOWER_H + 3, -hoverIdx * TOWER_SPACING).project(camera);
        if (tmp.z < 1) {
          label.style.transform = `translate(${((tmp.x * 0.5 + 0.5) * size.w).toFixed(1)}px,${((-tmp.y * 0.5 + 0.5) * size.h).toFixed(1)}px)`;
          label.textContent = 'HV TRANSMISSION / POWER SYSTEMS';
          label.dataset.id = hoverIdx === 0 ? 'TWR-01 · 220 kV TERMINAL · OPGW' : `TWR-0${hoverIdx + 1} · 220 kV DOUBLE-CKT`;
          label.classList.add('is-on');
        } else label.classList.remove('is-on');
      } else {
        label.classList.remove('is-on');
      }
    }

    const pa = pulsePts.geometry.attributes.position.array;
    for (let i = 0; i < PULSES; i++) {
      const p = pulses[i];
      const boost = 1 + Math.max(hl[p.span], hl[p.span + 1]) * 1.8;
      p.t += dtA * p.v * cur.flow * boost;
      if (p.t >= 1) { p.t -= 1; p.span = (p.span + 1) % (TOWER_COUNT - 1); }
      for (let r = 0; r < TRAIL; r++) {
        let tt = p.t - r * 0.03, sp = p.span;
        if (tt < 0) { if (sp > 0) { sp--; tt += 1; } else tt = 0; }
        wireAt(chains[p.chain][sp], tt, tmp2);
        const o = (i * TRAIL + r) * 3; pa[o] = tmp2.x; pa[o + 1] = tmp2.y; pa[o + 2] = tmp2.z;
      }
    }
    pulsePts.geometry.attributes.position.needsUpdate = true;

    const fa = feedPts.geometry.attributes.position.array;
    for (let i = 0; i < FEED; i++) {
      const p = feedPulses[i];
      p.t += dtA * p.v * cur.flow; if (p.t >= 1) p.t -= 1;
      for (let r = 0; r < TRAIL; r++) {
        wireAt(allFeeders[p.w], Math.max(0, p.t - r * 0.04), tmp2);
        const o = (i * TRAIL + r) * 3; fa[o] = tmp2.x; fa[o + 1] = tmp2.y; fa[o + 2] = tmp2.z;
      }
    }
    feedPts.geometry.attributes.position.needsUpdate = true;

    for (const tb of turbines) { tb.rotor.rotation.z += dtA * tb.speed; tb.beacon.visible = Math.sin(T * 2.2 + tb.speed * 9) > 0; }
    plant.rotor.rotation.x += dtA * 6.5;
    sub.lampMat.color.setHex(Math.sin(T * 3) > 0 ? COLORS.lime : 0x94a3b8);
    for (let i = 0; i < DUST; i++) {
      dp[i * 3 + 1] += dtA * 0.35;
      dp[i * 3] += Math.sin(T * 0.3 + i) * dtA * 0.15;
      if (dp[i * 3 + 1] > 45) dp[i * 3 + 1] = 0.5;
    }
    dust.geometry.attributes.position.needsUpdate = true;
  }

  return {
    scene, camera, update, resize, sun,
    hoverIndex: () => hoverIdx,
    setLowQuality() { sun.castShadow = false; pulsePts.material.size = 1.1; }
  };
}
/* =============================================================================
   3. MICRO-SCENES — tuned for white Studio CAD cards
   ============================================================================= */

/* ---------- 1 · Industrial induction boiler ---------- */
function sceneInduction(THREE, ctx) {
  const el = ctx.el, q = s => el.querySelector(s);
  const statusEl = q('[data-status]');
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
  camera.position.set(0, 1.4, 10.8); camera.lookAt(0, 0, 0);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 2.8); key.position.set(4, 7, 6); scene.add(key);
  const heatLight = new THREE.PointLight(0xff6a1a, 0, 9, 2); scene.add(heatLight);
  const g = new THREE.Group(); scene.add(g);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.8, 0.3, 56), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.3, roughness: 0.6 }));
  base.position.y = -2.05; g.add(base);
  g.add(lineOf(THREE, circlePoints(THREE, 3.2, -1.89), COLORS.lime, 0.45));
  g.add(lineOf(THREE, circlePoints(THREE, 2.3, -1.89), COLORS.lime, 0.25));

  const turns = 7, R = 1.4, Hc = 3.0, steps = turns * 36, cp = [];
  for (let i = 0; i <= steps; i++) { const a = (i / 36) * Math.PI * 2; cp.push(new THREE.Vector3(Math.cos(a) * R, -Hc / 2 + (Hc * i) / steps, Math.sin(a) * R)); }
  const coilCurve = new THREE.CatmullRomCurve3(cp);
  const coilMat = new THREE.MeshStandardMaterial({ color: 0xc26a3a, metalness: 0.85, roughness: 0.28, emissive: COLORS.lime, emissiveIntensity: 0.15 });
  g.add(new THREE.Mesh(new THREE.TubeGeometry(coilCurve, steps, 0.1, 10, false), coilMat));

  const work = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 3.5, 40), new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.85, roughness: 0.35, emissive: 0xff4a00, emissiveIntensity: 0 }));
  g.add(work);
  const steelC = new THREE.Color(0x64748b), hotC = new THREE.Color(0xd94e1f);
  const heatGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(THREE), color: 0xff6a1a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.NormalBlending }));
  heatGlow.scale.setScalar(4); g.add(heatGlow);

  const igbt = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.4, 1.1), new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.3, roughness: 0.5 }));
  igbt.position.set(-3.1, -1.68, 0); g.add(igbt);
  const chip = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.04, 0.7), new THREE.MeshStandardMaterial({ color: 0x334155, emissive: COLORS.lime, emissiveIntensity: 0.25 }));
  chip.position.set(-3.1, -1.46, 0); g.add(chip);
  const leadMat = new THREE.MeshStandardMaterial({ color: 0xb45e32, metalness: 0.85, roughness: 0.35 });
  const leadA = new THREE.CatmullRomCurve3([cp[0].clone(), new THREE.Vector3(1.9, -1.75, 0.4), new THREE.Vector3(-1.2, -1.8, 1.2), new THREE.Vector3(-2.7, -1.72, 0.35)]);
  const leadB = new THREE.CatmullRomCurve3([cp[cp.length - 1].clone(), new THREE.Vector3(1.4, 2.5, 0), new THREE.Vector3(-1.5, 2.6, 0), new THREE.Vector3(-3.1, 2.0, -0.2), new THREE.Vector3(-3.3, -1.2, -0.3)]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(leadA, 48, 0.055, 8, false), leadMat));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(leadB, 64, 0.055, 8, false), leadMat));

  const rings = [];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.02, 6, 72), new THREE.MeshBasicMaterial({ color: COLORS.lime, transparent: true, opacity: 0, depthWrite: false }));
    m.rotation.x = Math.PI / 2; g.add(m); rings.push({ m, ph: i / 6 });
  }
  const coilPts = makePoints(THREE, 22, { size: 0.28, fog: false }); g.add(coilPts);
  const leadPts = makePoints(THREE, 24, { size: 0.2, fog: false }); g.add(leadPts);

  let heat = 0.15, flow = 0, last = '';
  const v = new THREE.Vector3();

  function update(dt, t, s) {
    const { hv, ac } = s;
    heat = damp(heat, 0.12 + 0.18 * ac + 0.75 * hv, 1.2, dt);
    flow += dt * (0.12 + 0.1 * ac + 0.6 * hv);
    g.rotation.y = 0.55 + Math.sin(t * 0.25) * 0.2 + s.px * 0.5;
    g.rotation.x = s.py * 0.12;

    coilMat.emissiveIntensity = 0.15 + 1.1 * hv + 0.15 * ac;
    work.material.emissiveIntensity = heat * 1.4;
    work.material.color.lerpColors(steelC, hotC, heat);
    heatLight.intensity = heat * 18; heatGlow.material.opacity = heat * 0.35; heatGlow.scale.setScalar(3.4 + heat * 1.4);

    const speed = 0.35 + 0.25 * ac + 1.9 * hv;
    for (const r of rings) {
      r.ph = (r.ph + dt * speed * 0.4) % 1;
      r.m.position.y = -1.6 + 3.2 * r.ph;
      r.m.scale.setScalar(lerp(0.75, 1.25 + hv * 0.2, r.ph));
      r.m.material.opacity = Math.sin(Math.PI * r.ph) * (0.3 + 0.55 * hv);
    }
    const cpA = coilPts.geometry.attributes.position.array;
    for (let i = 0; i < 22; i++) { coilCurve.getPointAt((flow * 0.8 + i / 22) % 1, v); cpA[i * 3] = v.x; cpA[i * 3 + 1] = v.y; cpA[i * 3 + 2] = v.z; }
    coilPts.geometry.attributes.position.needsUpdate = true;
    const lpA = leadPts.geometry.attributes.position.array;
    for (let i = 0; i < 24; i++) {
      const c = i < 12 ? leadA : leadB;
      c.getPointAt(((flow * 1.2 + (i % 12) / 12) % 1), v);
      lpA[i * 3] = v.x; lpA[i * 3 + 1] = v.y; lpA[i * 3 + 2] = v.z;
    }
    leadPts.geometry.attributes.position.needsUpdate = true;
    chip.material.emissiveIntensity = (Math.sin(t * (20 + 40 * hv)) > 0 ? 1 : 0.15) * (0.2 + 0.8 * hv + 0.4 * ac);

    const txt = hv > 0.5 ? 'HEATING' : ac > 0.5 ? 'PREHEAT' : 'STANDBY';
    if (statusEl && txt !== last) { statusEl.textContent = txt; last = txt; }
  }
  return { scene, camera, update };
}

/* ---------- 2 · Flywheel energy storage ---------- */
function sceneFlywheel(THREE, ctx) {
  const el = ctx.el, q = s => el.querySelector(s);
  const rpmEl = q('[data-rpm]'), barEl = q('[data-charge]'), pctEl = q('[data-pct]'), statEl = q('[data-status]');
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
  camera.position.set(0, 2.6, 10.4);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 2.8); key.position.set(5, 8, 6); scene.add(key);
  const mag = new THREE.PointLight(COLORS.lime, 0, 10, 2); scene.add(mag);
  const g = new THREE.Group(); scene.add(g);

  const steel = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.85, roughness: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.5 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.9, 0.4, 56), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.2, roughness: 0.6 })); base.position.y = -1.8; g.add(base);

  const HH = 3.2;
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.12, roughness: 0.1, metalness: 0, side: THREE.DoubleSide, depthWrite: false });
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.25, HH, 56, 1, true), glass));
  const lid = new THREE.Mesh(new THREE.CircleGeometry(2.25, 56), glass); lid.rotation.x = -Math.PI / 2; lid.position.y = HH / 2; g.add(lid);
  g.add(lineOf(THREE, circlePoints(THREE, 2.25, HH / 2), 0x94a3b8, 0.65));
  g.add(lineOf(THREE, circlePoints(THREE, 2.25, -HH / 2), 0x94a3b8, 0.65));
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; g.add(lineOf(THREE, [new THREE.Vector3(Math.cos(a) * 2.25, -HH / 2, Math.sin(a) * 2.25), new THREE.Vector3(Math.cos(a) * 2.25, HH / 2, Math.sin(a) * 2.25)], 0x94a3b8, 0.3)); }

  const rotor = new THREE.Group(); g.add(rotor);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.26, 20, 72), steel); rim.rotation.x = Math.PI / 2; rotor.add(rim);
  rotor.add(new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.18, 56), dark));
  for (let k = 0; k < 6; k++) {
    const sp = new THREE.Group(); sp.rotation.y = (k * Math.PI) / 3;
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.14, 0.2), steel); b.position.x = 0.95; sp.add(b); rotor.add(sp);
  }
  rotor.add(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.8, 32), steel));
  rotor.add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.0, 20), steel));
  const markA = new THREE.MeshStandardMaterial({ color: COLORS.lime, emissive: COLORS.lime, emissiveIntensity: 0.4 });
  const markB = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.3), i % 2 ? markB : markA);
    m.position.set(Math.cos(a) * 1.5, 0.27, Math.sin(a) * 1.5); m.rotation.y = -a; rotor.add(m);
  }

  const fieldMat = new THREE.LineBasicMaterial({ color: COLORS.lime, transparent: true, opacity: 0.65, depthWrite: false });
  const glowRingMat = new THREE.MeshBasicMaterial({ color: COLORS.lime, transparent: true, opacity: 0.75, depthWrite: false });
  [1, -1].forEach(sg => {
    const stator = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.1, 12, 40), dark); stator.rotation.x = Math.PI / 2; stator.position.y = sg * 1.0; g.add(stator);
    const gr = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.03, 8, 48), glowRingMat); gr.rotation.x = Math.PI / 2; gr.position.y = sg * 0.88; g.add(gr);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(c * 0.55, sg * 0.92, s * 0.55), new THREE.Vector3(c * 0.95, sg * 0.62, s * 0.95), new THREE.Vector3(c * 0.3, sg * 0.42, s * 0.3));
      g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(14)), fieldMat));
    }
  });

  const OMEGA_RATED = 14;
  let omega = 3, charge = 0.2, lastRpm = '', lastStat = '', lastPct = '';

  function update(dt, t, s) {
    const { hv, ac } = s;
    omega = damp(omega, 3 + 11 * hv + 1.2 * ac, 2.2, dt);
    rotor.rotation.y += omega * dt;
    charge = clamp(charge + (hv > 0.5 ? 0.07 : -0.012) * dt, 0.2, 1);
    fieldMat.opacity = 0.3 + 0.2 * Math.sin(t * 3) + 0.4 * hv;
    glowRingMat.opacity = 0.35 + 0.5 * hv + 0.1 * Math.sin(t * 4);
    mag.intensity = 2 + 16 * hv;

    camera.position.set(Math.sin(t * 0.2) * 1.2 + s.px * 1.5, 2.6 + s.py * 0.8, 10.4);
    camera.lookAt(0, 0, 0);

    const rpm = Math.round((omega / OMEGA_RATED) * 3600).toLocaleString('en-US');
    if (rpmEl && rpm !== lastRpm) { rpmEl.textContent = rpm; lastRpm = rpm; }
    if (barEl) barEl.style.transform = `scaleX(${charge.toFixed(3)})`;
    const pct = Math.round(charge * 100) + '%';
    if (pctEl && pct !== lastPct) { pctEl.textContent = pct; lastPct = pct; }
    const st = hv > 0.5 ? 'CHARGING' : 'STANDBY';
    if (statEl && st !== lastStat) { statEl.textContent = st; lastStat = st; }
  }
  return { scene, camera, update };
}

/* ---------- 3 · Miniature circuit breaker ---------- */
function sceneMCB(THREE, ctx) {
  const el = ctx.el, q = s => el.querySelector(s);
  const statusEl = q('[data-status]'), tagOver = q('[data-tag="overload"]'), tagShort = q('[data-tag="short"]');
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
  camera.position.set(0.8, 0.5, 10);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 2.8); key.position.set(3, 5, 7); scene.add(key);
  const flash = new THREE.PointLight(0x0055ff, 0, 7, 2); flash.position.set(0, 1.1, 1); scene.add(flash);
  const g = new THREE.Group(); scene.add(g);

  const dark = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.4, roughness: 0.5 });
  const copper = new THREE.MeshStandardMaterial({ color: 0xb4683a, metalness: 0.85, roughness: 0.3 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.85, roughness: 0.3 });

  const plate = new THREE.Mesh(new THREE.BoxGeometry(3.2, 5, 0.15), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 })); plate.position.z = -0.95; g.add(plate);
  [1.2, -1.2].forEach(y => { const r = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.35, 0.1), steel); r.position.set(0, y, -0.82); g.add(r); });

  const bodyGeo = new THREE.BoxGeometry(1.7, 3.4, 1.5);
  g.add(new THREE.Mesh(bodyGeo, new THREE.MeshPhysicalMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.25, roughness: 0.2, depthWrite: false })));
  g.add(new THREE.LineSegments(new THREE.EdgesGeometry(bodyGeo), new THREE.LineBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.6 })));

  [[1.9, 0xb91c1c, 1], [-1.9, 0x1d4ed8, -1]].forEach(([y, col, sg]) => {
    const blk = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.4, 0.9), dark); blk.position.set(0, y, 0); g.add(blk);
    const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 20), steel); screw.rotation.x = Math.PI / 2; screw.position.set(0, y, 0.48); g.add(screw);
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.03), dark); slot.position.set(0, y, 0.54); g.add(slot);
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 1.8, 14), new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 })); wire.position.set(0, y + sg * 1.1, 0); g.add(wire);
  });

  const fixedC = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.3), copper); fixedC.position.set(-0.4, 1.15, 0); g.add(fixedC);
  const armPivot = new THREE.Group(); armPivot.position.set(0.5, 1.15, 0); g.add(armPivot);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.1, 0.18), copper); arm.position.x = -0.5; armPivot.add(arm);
  const movC = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.26), copper); movC.position.x = -0.95; armPivot.add(movC);
  const bimPivot = new THREE.Group(); bimPivot.position.set(0.5, -1.65, 0); g.add(bimPivot);
  const bimMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.85, roughness: 0.35, emissive: 0xff5a00, emissiveIntensity: 0 });
  const bim = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 0.1), bimMat); bim.position.y = 0.45; bimPivot.add(bim);
  const solPts = [];
  for (let i = 0; i <= 8 * 24; i++) { const a = (i / 24) * Math.PI * 2; solPts.push(new THREE.Vector3(-0.4 + Math.cos(a) * 0.22, -1.6 + (0.7 * i) / (8 * 24), Math.sin(a) * 0.22)); }
  const solMat = new THREE.MeshStandardMaterial({ color: 0xb4683a, metalness: 0.85, roughness: 0.3, emissive: COLORS.lime, emissiveIntensity: 0 });
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(solPts), 8 * 24, 0.03, 6, false), solMat));
  const plunger = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.6, 12), steel); plunger.position.set(-0.4, -1.3, 0); g.add(plunger);

  const face = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.6, 0.14), dark); face.position.set(0, -0.2, 0.73); g.add(face);
  const mc = document.createElement('canvas'); mc.width = 64; mc.height = 256;
  const mg = mc.getContext('2d');
  mg.fillStyle = '#0f172a'; mg.fillRect(0, 0, 64, 256);
  mg.fillStyle = '#d94e1f'; mg.font = 'bold 22px monospace'; mg.textAlign = 'center';
  mg.fillText('ON', 32, 40); mg.fillStyle = '#94a3b8'; mg.fillText('OFF', 32, 236);
  const marks = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 1.2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(mc) }));
  marks.position.set(-0.45, -0.2, 0.805); g.add(marks);
  const lever = new THREE.Group(); lever.position.set(0.1, -0.2, 0.85); g.add(lever);
  lever.add(new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.05, 0.34), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.3, roughness: 0.5 })));
  const capMat = new THREE.MeshStandardMaterial({ color: COLORS.lime, emissive: COLORS.lime, emissiveIntensity: 0.4 });
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.2, 0.36), capMat); cap.position.y = 0.42; lever.add(cap);

  const path = polyline(THREE, [[0, 1.9, 0], [0, 1.55, 0], [-0.4, 1.55, 0], [-0.4, 1.2, 0], [0.5, 1.15, 0], [0.5, -1.6, 0], [0, -1.6, 0], [0, -1.9, 0]].map(p => new THREE.Vector3(...p)));
  g.add(lineOf(THREE, [[0, 1.9, 0], [0, 1.55, 0], [-0.4, 1.55, 0], [-0.4, 1.2, 0], [0.5, 1.15, 0], [0.5, -1.6, 0], [0, -1.6, 0], [0, -1.9, 0]].map(p => new THREE.Vector3(...p)), COLORS.lime, 0.45));
  const NP = 14, flowPts = makePoints(THREE, NP, { size: 0.24, fog: false }); g.add(flowPts);

  const ARC_N = 14;
  const arcGeo = new THREE.BufferGeometry(); arcGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ARC_N * 3), 3));
  const arcMat = new THREE.LineBasicMaterial({ color: 0x0055ff, transparent: true, opacity: 0 });
  const arc = new THREE.Line(arcGeo, arcMat); arc.frustumCulled = false; g.add(arc);
  const arcGlow = makePoints(THREE, 2, { size: 0.8, color: 0x0055ff, fog: false, opacity: 0 }); g.add(arcGlow);
  const SP = 30, sparks = makePoints(THREE, SP, { size: 0.16, color: 0xd94e1f, fog: false });
  g.add(sparks);
  const sv = Array.from({ length: SP }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0 }));
  const spA = sparks.geometry.attributes.position.array;
  for (let i = 0; i < SP; i++) spA[i * 3 + 1] = -50;

  const LEVER_ON = 0.5, LEVER_OFF = -0.5;
  let state = 'on', st = 0, type = 'overload', idle = 0, heat = 0, leverA = LEVER_ON, armA = 0, arcT = 0, wasHover = false, tagT = 0, lastStat = '', conduct = 1;
  const fixedPt = new THREE.Vector3(-0.4, 1.25, 0), tip = new THREE.Vector3(), flowV = new THREE.Vector3();

  const setTag = (el2, on) => { if (el2) el2.classList.toggle('lit', on); };
  function trigger() {
    if (state !== 'on') return;
    idle = 0; st = 0;
    state = type === 'overload' ? 'heat' : 'spike';
    setTag(tagOver, type === 'overload'); setTag(tagShort, type === 'short');
    tagT = 0;
  }
  function spawnSparks() {
    for (let i = 0; i < SP; i++) {
      const o = sv[i];
      o.x = tip.x; o.y = tip.y; o.z = tip.z;
      const a = rand(0, Math.PI * 2), sp = rand(1.2, 3.4);
      o.vx = Math.cos(a) * sp; o.vy = rand(0.8, 3.2); o.vz = Math.sin(a) * sp * 0.6; o.life = rand(0.3, 0.7);
    }
  }

  function update(dt, t, s) {
    const { hv, ac } = s;
    if (hv > 0.6 && !wasHover) trigger();
    wasHover = hv > 0.6;
    if (state === 'on') { idle += dt; if (ac > 0.5 && idle > 7) trigger(); }
    st += dt;

    let leverTarget = LEVER_ON, armTarget = 0, snap = 7, vib = 0, status = 'ON';
    conduct = 1;
    if (state === 'heat') {
      heat = clamp(st / 1.5, 0, 1); vib = heat; status = 'OVERLOAD';
      if (st >= 1.5) { state = 'trip'; }
    } else if (state === 'spike') {
      status = 'SHORT-CIRCUIT'; solMat.emissiveIntensity = 1.8; conduct = 5;
      if (st >= 0.3) { state = 'trip'; }
    }
    if (state === 'trip') { state = 'off'; st = 0; arcT = 0.5; flash.intensity = 30; spawnSparks(); }
    if (state === 'off') {
      leverTarget = LEVER_OFF; armTarget = -0.6; snap = 32; conduct = 0; status = 'TRIPPED';
      if (st > 0.9 && tagT === 0) { setTag(tagOver, false); setTag(tagShort, false); tagT = 1; }
      if (st >= 1.5) { state = 'reset'; st = 0; type = type === 'overload' ? 'short' : 'overload'; }
    }
    if (state === 'reset') {
      leverTarget = LEVER_ON; armTarget = 0; snap = 6; conduct = 0; status = 'RESET';
      heat = damp(heat, 0, 4, dt); solMat.emissiveIntensity = damp(solMat.emissiveIntensity, 0, 6, dt);
      if (st >= 0.8) { state = 'on'; idle = 0; }
    }
    if (state === 'on') { heat = damp(heat, 0, 3, dt); solMat.emissiveIntensity = damp(solMat.emissiveIntensity, 0, 6, dt); }

    leverA = damp(leverA, leverTarget, snap, dt);
    armA = damp(armA, armTarget, state === 'off' ? 40 : 9, dt);
    lever.rotation.x = leverA + Math.sin(t * 60) * 0.025 * vib;
    armPivot.rotation.z = armA;
    bimPivot.rotation.z = heat * 0.5;
    bimMat.emissiveIntensity = heat * 1.4;
    capMat.emissive.setHex(heat > 0.05 && state !== 'off' ? COLORS.amber : COLORS.lime);
    capMat.emissiveIntensity = state === 'off' ? 0.05 : 0.5;
    plunger.position.y = -1.3 + (state === 'spike' || (state === 'off' && st < 0.5) ? 0.3 : 0);

    const fa = flowPts.geometry.attributes.position.array;
    for (let i = 0; i < NP; i++) {
      path.at(((t * (0.25 + 0.15 * conduct) * (conduct ? 1 : 0)) + i / NP) % 1, flowV);
      if (conduct === 0) { fa[i * 3] = 0; fa[i * 3 + 1] = -50; fa[i * 3 + 2] = 0; } else { fa[i * 3] = flowV.x; fa[i * 3 + 1] = flowV.y; fa[i * 3 + 2] = flowV.z; }
    }
    flowPts.geometry.attributes.position.needsUpdate = true;

    tip.set(0.5 - 0.95 * Math.cos(armA), 1.15 - 0.95 * Math.sin(armA), 0);
    if (arcT > 0) {
      arcT -= dt;
      const aa = arcGeo.attributes.position.array, amp = 0.16 + 0.1 * (type === 'short' ? 1 : 0.4);
      for (let i = 0; i < ARC_N; i++) {
        const u = i / (ARC_N - 1), j = Math.sin(Math.PI * u) * amp;
        aa[i * 3] = lerp(fixedPt.x, tip.x, u) + rand(-j, j);
        aa[i * 3 + 1] = lerp(fixedPt.y, tip.y, u) + rand(-j, j);
        aa[i * 3 + 2] = rand(-j, j) * 0.6;
      }
      arcGeo.attributes.position.needsUpdate = true;
      arcMat.opacity = clamp(arcT / 0.2, 0, 1) * (0.7 + Math.random() * 0.3);
      const gp = arcGlow.geometry.attributes.position.array;
      gp[0] = fixedPt.x; gp[1] = fixedPt.y; gp[2] = 0.05; gp[3] = tip.x; gp[4] = tip.y; gp[5] = 0.05;
      arcGlow.geometry.attributes.position.needsUpdate = true;
      arcGlow.material.opacity = arcMat.opacity;
    } else { arcMat.opacity = 0; arcGlow.material.opacity = 0; }
    flash.position.set(tip.x, tip.y, 1); flash.intensity = damp(flash.intensity, 0, 9, dt);

    for (let i = 0; i < SP; i++) {
      const o = sv[i];
      if (o.life > 0) {
        o.life -= dt; o.vy -= 7 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt;
        spA[i * 3] = o.x; spA[i * 3 + 1] = o.y; spA[i * 3 + 2] = o.z;
      } else spA[i * 3 + 1] = -50;
    }
    sparks.geometry.attributes.position.needsUpdate = true;

    g.rotation.y = s.px * 0.4 + Math.sin(t * 0.3) * 0.18;
    g.rotation.x = s.py * 0.1;
    if (statusEl && status !== lastStat) { statusEl.textContent = status; lastStat = status; }
  }
  return { scene, camera, update };
}

/* ---------- 4 · Ultrasonic radar ---------- */
function sceneRadar(THREE, ctx) {
  const el = ctx.el;
  const statusEl = el.querySelector('[data-status]'), angEl = el.querySelector('[data-angle]');
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 80);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(3, 6, 5); scene.add(key);
  const g = new THREE.Group(); g.position.set(0, -1, 1.4); scene.add(g);
  const R = 4.4, GREEN = COLORS.green;
  const polar = (a, r, y = 0) => new THREE.Vector3(Math.cos(a) * r, y, -Math.sin(a) * r);

  const floor = new THREE.Mesh(new THREE.BoxGeometry(11, 0.3, 7.6), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.2, roughness: 0.7 }));
  floor.position.set(0, -0.15, -1.6); g.add(floor);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(R, 72, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0xecfdf5, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
  disc.rotation.x = -Math.PI / 2; disc.position.y = 0.01; g.add(disc);
  for (let r = 1.1; r <= R + 0.01; r += 1.1) { const pts = []; for (let i = 0; i <= 60; i++) pts.push(polar((i / 60) * Math.PI, r, 0.02)); g.add(lineOf(THREE, pts, GREEN, 0.55)); }
  for (let d = 0; d <= 180; d += 30) g.add(lineOf(THREE, [new THREE.Vector3(0, 0.02, 0), polar((d * Math.PI) / 180, R, 0.02)], GREEN, 0.35));

  const servo = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.6, 0.8), new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.3, roughness: 0.5 })); servo.position.y = 0.3; g.add(servo);
  const rot = new THREE.Group(); g.add(rot);
  const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 20), new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.3 })); horn.position.y = 0.65; rot.add(horn);
  const armM = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.18), new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.3 })); armM.position.set(0.8, 0.65, 0); rot.add(armM);
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 1.1), new THREE.MeshStandardMaterial({ color: 0x0055ff, roughness: 0.45 })); board.position.set(1.5, 0.82, 0); rot.add(board);
  const sMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.85, roughness: 0.3 });
  [-0.3, 0.3].forEach(z => {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.22, 24), sMat); t.rotation.z = Math.PI / 2; t.position.set(1.62, 0.84, z); rot.add(t);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.24, 20), new THREE.MeshStandardMaterial({ color: 0x0f172a })); c.rotation.z = Math.PI / 2; c.position.set(1.63, 0.84, z); rot.add(c);
  });
  const sweepLine = lineOf(THREE, [new THREE.Vector3(0, 0.03, 0), new THREE.Vector3(R, 0.03, 0)], 0x059669, 1); rot.add(sweepLine);

  const slicesG = new THREE.Group(); rot.add(slicesG);
  const SL = 14, dTh = 0.05;
  for (let k = 0; k < SL; k++) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.05, R, 6, 1, -(k + 1) * dTh, dTh), new THREE.MeshBasicMaterial({ color: GREEN, transparent: true, opacity: (1 - k / SL) * 0.28, side: THREE.DoubleSide, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.02; slicesG.add(m);
  }
  const arcPts = []; for (let i = 0; i <= 16; i++) { const a = -0.15 + (i / 16) * 0.3; arcPts.push(new THREE.Vector3(Math.cos(a), 0, -Math.sin(a))); }
  const waves = [0, 1, 2].map(i => { const l = lineOf(THREE, arcPts, 0x059669, 0); l.position.y = 0.84; rot.add(l); return { l, ph: i / 3 }; });

  const defs = [[24, 2.0], [52, 3.4], [84, 2.6], [112, 3.9], [140, 2.3], [160, 3.2]];
  const targets = defs.map(([deg, r], i) => {
    const grp = new THREE.Group();
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), new THREE.MeshBasicMaterial({ color: 0x059669, transparent: true, opacity: 0.35 }));
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.2, 28), new THREE.MeshBasicMaterial({ color: 0x059669, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = -0.08;
    grp.add(dot, ring); g.add(grp);
    const lab = document.createElement('div'); lab.className = 'dist'; el.appendChild(lab);
    return { grp, dot, ring, lab, ang: (deg * Math.PI) / 180, r, ph: i * 1.7, bright: 0, cm: 0, lastCm: -1 };
  });

  let phase = 0, lastStat = '', lastAng = '';
  const wp = new THREE.Vector3();

  function update(dt, t, s) {
    const { hv, ac } = s;
    phase += dt * (1.1 + 1.5 * hv + 0.3 * ac);
    const a = (Math.sin(phase) * 0.5 + 0.5) * Math.PI;
    const dir = Math.cos(phase) >= 0 ? 1 : -1;
    rot.rotation.y = a; slicesG.scale.z = dir;
    sweepLine.material.opacity = 0.7 + 0.3 * hv;

    waves.forEach(w => {
      w.ph = (w.ph + dt * (0.45 + 0.6 * hv)) % 1;
      const r = lerp(1.9, R, w.ph);
      w.l.scale.set(r, 1, r); w.l.material.opacity = (1 - w.ph) * 0.8;
    });

    const W = el.clientWidth || 1, H = el.clientHeight || 1;
    for (let i = 0; i < targets.length; i++) {
      const tg = targets[i];
      const ang = tg.ang + Math.sin(t * 0.25 + tg.ph) * 0.03;
      const r = tg.r + Math.sin(t * 0.3 + tg.ph) * 0.12;
      tg.grp.position.copy(polar(ang, r, 0.1));
      if (Math.abs(a - ang) < 0.09) { tg.bright = 1; tg.cm = Math.round(10 + (r / R) * 190); }
      tg.bright = Math.max(0, tg.bright - dt * 0.5);
      const b = tg.bright;
      const pulse = b > 0.02 ? 1 + 0.55 * hv * Math.sin(t * 12 + tg.ph) : 1;
      tg.dot.scale.setScalar(pulse);
      tg.dot.material.opacity = 0.25 + 0.75 * b;
      tg.ring.scale.setScalar(1 + (1 - b) * 1.6 + hv * 0.3 * Math.sin(t * 8 + tg.ph));
      tg.ring.material.opacity = b * (0.4 + 0.5 * hv);
      tg.grp.getWorldPosition(wp); wp.project(camera);
      if (tg.cm !== tg.lastCm) { tg.lab.textContent = `${tg.cm} cm`; tg.lastCm = tg.cm; }
      tg.lab.style.transform = `translate(${((wp.x * 0.5 + 0.5) * W).toFixed(1)}px,${((-wp.y * 0.5 + 0.5) * H).toFixed(1)}px)`;
      tg.lab.style.opacity = (b > 0.04 && wp.z < 1 ? Math.min(1, b * 1.6) : 0).toFixed(2);
    }

    const th = Math.sin(t * 0.15) * 0.3 + s.px * 0.5;
    camera.position.set(Math.sin(th) * 7, 5.4 + s.py * 0.7, 6.4 + Math.cos(th) * 2);
    camera.lookAt(0, -0.6, -0.4);

    const st = hv > 0.5 ? 'SCANNING · FAST' : 'SCANNING';
    if (statusEl && st !== lastStat) { statusEl.textContent = st; lastStat = st; }
    const ang = String(Math.round((a * 180) / Math.PI)).padStart(3, '0') + '°';
    if (angEl && ang !== lastAng) { angEl.textContent = ang; lastAng = ang; }
  }
  return { scene, camera, update };
}

const SCENES = { induction: sceneInduction, flywheel: sceneFlywheel, mcb: sceneMCB, radar: sceneRadar };
export const __test = { buildWorld, SCENES };

/* =============================================================================
   4. BOOT — UI, scroll system, render loop, fallbacks
   ============================================================================= */

   
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

const SKILL_BAYS = [
  { id: 'BAY 01 — DESIGN & SIMULATION', items: ['MATLAB', 'Simulink', 'KiCad', 'PLC Programming'] },
  { id: 'BAY 02 — PROGRAMMING', items: ['C', 'HTML', 'CSS', 'JavaScript'] },
  { id: 'BAY 03 — POWER & ENERGY', items: ['Power Systems', 'Electrical Machines', 'Power Electronics', 'Industrial Automation', 'Renewable Energy', 'Energy Storage'] }
];

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) { return false; }
}

const S = { p: 0, section: 'hero', nx: 0, ny: 0, mx: 0, my: 0, canHover: false, scrollY: 0 };

function initUI(reduced) {
  $('#year').textContent = new Date().getFullYear();
  /* Locomotive-style inertial smooth scroll (Lenis) */
  let lenis = null;
  if (!reduced && window.Lenis) {
    lenis = new window.Lenis({
      duration: 1.25,     // Higher = heavier, slower glide (1.1–1.4 is the sweet spot)
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 0.9,
      touchMultiplier: 1.5
    });

    const raf = (time) => {
      lenis.raf(time);
      requestAnimationFrame(raf);
    };
    requestAnimationFrame(raf);

    /* Make navbar & hero anchor links (#projects, #contact, etc.) glide smoothly */
    $$('a[href^="#"]').forEach(a => {
      a.addEventListener('click', (e) => {
        const id = a.getAttribute('href');
        if (id.length > 1 && $(id)) {
          e.preventDefault();
          lenis.scrollTo(id, { offset: -64 });
        }
      });
    });
  }

  const tgl = $('.nav__toggle'), links = $('#navlinks');
  tgl.addEventListener('click', () => { const o = links.classList.toggle('is-open'); tgl.setAttribute('aria-expanded', String(o)); });
  $$('a', links).forEach(a => a.addEventListener('click', () => { links.classList.remove('is-open'); tgl.setAttribute('aria-expanded', 'false'); }));

  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      if (e.target.classList.contains('reveal')) e.target.classList.add('in');
      if (e.target.classList.contains('wire')) e.target.classList.add('live');
      io.unobserve(e.target);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  $$('.reveal, .wire').forEach(n => io.observe(n));

  $$('.datafield').forEach(f => {
    for (let i = 0; i < 16; i++) {
      const d = document.createElement('i');
      d.style.left = `${Math.random() * 96}%`; d.style.top = `${Math.random() * 92}%`;
      d.style.animationDelay = `${(Math.random() * 5).toFixed(2)}s`; d.style.animationDuration = `${(4 + Math.random() * 4).toFixed(2)}s`;
      f.appendChild(d);
    }
  });

  const bays = $('#bays'), count = $('#skillCount'), all = $('#energizeAll');
  const frag = document.createDocumentFragment();
  const paths = ['M0 15H16L24 6H44', 'M0 15H20L28 24H44', 'M0 15H44', 'M0 15H12L20 8H30L38 15H44'];
  let n = 0;
  SKILL_BAYS.forEach(b => {
    const bay = document.createElement('section'); bay.className = 'bay';
    bay.innerHTML = `<h3></h3><i class="bay__bus"></i><ul class="bay__list"></ul>`;
    $('h3', bay).textContent = b.id;
    const ul = $('ul', bay);
    b.items.forEach(name => {
      const d = paths[n++ % paths.length];
      const li = document.createElement('li');
      li.innerHTML = `<button class="skill" type="button" aria-pressed="false"><svg class="trace" viewBox="0 0 44 30" aria-hidden="true"><path class="trace__base" d="${d}"/><path class="trace__flow" d="${d}"/></svg><i class="skill__led"></i><span class="skill__name"></span><i class="skill__sw"></i></button>`;
      $('.skill__name', li).textContent = name;
      ul.appendChild(li);
    });
    frag.appendChild(bay);
  });
  bays.appendChild(frag);
  const skills = $$('.skill', bays);
  const refresh = () => {
    count.textContent = skills.filter(s => s.getAttribute('aria-pressed') === 'true').length;
    $$('.bay', bays).forEach(b => b.classList.toggle('is-hot', !!$('.skill:hover, .skill:focus-visible, .skill[aria-pressed="true"]', b)));
    all.setAttribute('aria-pressed', String(skills.every(s => s.getAttribute('aria-pressed') === 'true')));
  };
  skills.forEach(s => {
    s.addEventListener('click', () => { s.setAttribute('aria-pressed', String(s.getAttribute('aria-pressed') !== 'true')); refresh(); });
    ['pointerenter', 'pointerleave', 'focus', 'blur'].forEach(ev => s.addEventListener(ev, () => requestAnimationFrame(refresh)));
  });
  all.addEventListener('click', () => { const on = all.getAttribute('aria-pressed') !== 'true'; skills.forEach(s => s.setAttribute('aria-pressed', String(on))); refresh(); });

  const copyBtn = $('#copyEmail'), msg = $('#copyMsg');
  copyBtn.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(copyBtn.dataset.email); msg.textContent = 'Email copied to clipboard.'; }
    catch (e) { msg.textContent = copyBtn.dataset.email; }
    setTimeout(() => { msg.textContent = ''; }, 2600);
  });

 /* NEW: Back to top button */
 const toTop = $('#toTop');
  if (toTop) {
    toTop.addEventListener('click', () => {
      if (lenis) lenis.scrollTo(0);
      else window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    });
  }

  const sections = $$('[data-section]');
  const bar = $('.progress i'), rail = $('.rail');
  let ticking = false;
  const onScroll = () => {
    ticking = false;
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    S.scrollY = scrollY; S.p = clamp(scrollY / max, 0, 1);
    if (toTop) toTop.classList.toggle('is-visible', scrollY > 400); /* NEW: Show/hide arrow */
    bar.style.setProperty('--p', S.p.toFixed(4)); rail.style.setProperty('--p', S.p.toFixed(4));
    let cur = sections[0].dataset.section;
    for (const sec of sections) if (sec.getBoundingClientRect().top <= innerHeight * 0.45) cur = sec.dataset.section;
    if (cur !== S.section) {
      S.section = cur; document.body.dataset.section = cur;
      $$('[data-nav]').forEach(a => a.classList.toggle('is-active', a.dataset.nav === cur));
      $$('[data-rail]').forEach(a => a.classList.toggle('is-active', a.dataset.rail === cur));
    }
    S.dirty = true;
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();
}

function initScene(THREE, { reduced, low, coarse }) {
  const root = document.documentElement;
  const canvas = $('#bg');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: low ? 'default' : 'high-performance' });
  } catch (e) { root.classList.add('no-webgl'); root.classList.remove('has-webgl'); return; }
  let pr = Math.min(devicePixelRatio || 1, low ? 1.25 : 1.75);
  renderer.setPixelRatio(pr);
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.shadowMap.enabled = !low;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const world = buildWorld(THREE, { low, label: $('#tower-label') });
  world.resize(innerWidth, innerHeight);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); root.classList.add('no-webgl'); });

  addEventListener('pointermove', e => {
    S.nx = (e.clientX / innerWidth) * 2 - 1; S.ny = -((e.clientY / innerHeight) * 2 - 1);
    S.mx = e.pointerType === 'mouse' ? S.nx : 0; S.my = e.pointerType === 'mouse' ? S.ny : 0;
    S.canHover = e.pointerType !== 'touch' && scrollY < innerHeight * 0.75;
    S.dirty = true;
  }, { passive: true });
  addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch' || scrollY > innerHeight * 0.75) return;
    S.nx = (e.clientX / innerWidth) * 2 - 1; S.ny = -((e.clientY / innerHeight) * 2 - 1);
    S.canHover = true; S.dirty = true;
    clearTimeout(S.tapT); S.tapT = setTimeout(() => { S.canHover = false; S.dirty = true; }, 2600);
  }, { passive: true });
  document.addEventListener('pointerleave', () => { S.canHover = false; });

  const micros = [];
  const visIO = new IntersectionObserver(es => es.forEach(e => { const m = e.target._m; m.visible = e.isIntersecting; m.dirty = true; }), { rootMargin: '120px' });
  const actIO = new IntersectionObserver(es => es.forEach(e => { const m = e.target._m; m.active = e.isIntersecting; m.panel.classList.toggle('is-active', e.isIntersecting); m.dirty = true; }), { rootMargin: '-32% 0px -32% 0px' });

  $$('.project').forEach(panel => {
    const stage = $('.project__stage', panel), canvasEl = $('canvas', stage), factory = SCENES[panel.dataset.scene];
    if (!factory) return;
    const m = { panel, stage, visible: false, active: false, hovering: false, demo: false, hv: 0, ac: 0, px: 0, py: 0, tpx: 0, tpy: 0, t: 0, dirty: true, renderer: null, inst: null, lost: false };
    stage._m = m;

    m.init = () => {
      if (m.renderer) return true;
      try { m.renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: !low, alpha: true }); }
      catch (e) { stage.classList.add('is-fallback'); m.lost = true; return false; }
      m.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, low ? 1.5 : 2));
      m.renderer.setClearColor(0x000000, 0);
      m.inst = factory(THREE, { el: stage, panel, low });
      canvasEl.addEventListener('webglcontextlost', ev => { ev.preventDefault(); stage.classList.add('is-fallback'); m.lost = true; });
      m.resize(); return true;
    };
    m.resize = () => {
      if (!m.renderer) return;
      const r = stage.getBoundingClientRect(), w = Math.max(2, Math.floor(r.width)), h = Math.max(2, Math.floor(r.height));
      m.renderer.setSize(w, h, false); m.inst.camera.aspect = w / h; m.inst.camera.updateProjectionMatrix(); m.dirty = true;
    };
    new ResizeObserver(() => m.resize()).observe(stage);

    const setHover = on => { m.hovering = on; panel.classList.toggle('is-hover', on || m.demo); m.dirty = true; };
    panel.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') setHover(true); });
    panel.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') setHover(false); });
    stage.addEventListener('pointermove', e => {
      const r = stage.getBoundingClientRect();
      m.tpx = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1); m.tpy = clamp(-(((e.clientY - r.top) / r.height) * 2 - 1), -1, 1);
    }, { passive: true });
    stage.addEventListener('pointerleave', () => { m.tpx = 0; m.tpy = 0; });

    const btn = $('[data-demo]', panel);
    const setDemo = on => { m.demo = on; panel.classList.toggle('is-hover', on || m.hovering); if (btn) btn.setAttribute('aria-pressed', String(on)); m.dirty = true; };
    if (btn) btn.addEventListener('click', () => setDemo(!m.demo));
    stage.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'touch') return;
      setDemo(true); clearTimeout(m.demoT); m.demoT = setTimeout(() => setDemo(false), 3800);
    }, { passive: true });

    stage._m = m; panel._m = m;
    visIO.observe(stage); actIO.observe(panel);

    m.frame = dt => {
      if (!m.visible || m.lost) return;
      const want = (m.hovering || m.demo) ? 1 : 0;
      const animating = !reduced || m.hovering || m.demo || Math.abs(m.hv - want) > 0.01;
      if (!animating && !m.dirty) return;
      if (!m.init()) return;
      m.dirty = false;
      m.hv = damp(m.hv, want, 4.5, dt); m.ac = damp(m.ac, m.active ? 1 : 0, 3, dt);
      m.px = damp(m.px, m.tpx, 5, dt); m.py = damp(m.py, m.tpy, 5, dt);
      m.t += (!reduced || m.hovering || m.demo) ? dt : 0;
      m.inst.update(dt, m.t, { hv: m.hv, ac: m.ac, px: m.px, py: m.py, hovering: m.hovering || m.demo });
      m.renderer.render(m.inst.scene, m.inst.camera);
    };
    micros.push(m);
  });

  let rz, lastW = innerWidth, lastH = innerHeight;
  addEventListener('resize', () => {
    clearTimeout(rz);
    rz = setTimeout(() => {
      if (innerWidth === lastW && Math.abs(innerHeight - lastH) < 120) return;
      lastW = innerWidth; lastH = innerHeight;
      renderer.setSize(innerWidth, innerHeight, false); world.resize(innerWidth, innerHeight); S.dirty = true;
    }, 150);
  });

  let last = performance.now(), acc = 0, frames = 0, slow = 0, quality = 0, tower = -2;
  S.dirty = true;
  const loop = now => {
    requestAnimationFrame(loop);
    if (document.hidden) { last = now; return; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now;

    if (!reduced) {
      frames++; slow += dt;
      if (frames === 120) {
        if (slow / frames > 0.028 && quality < 2) {
          quality++;
          pr = Math.max(1, pr - 0.5); renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight, false);
          if (quality === 2) { world.setLowQuality(); renderer.shadowMap.enabled = false; }
        }
        frames = 0; slow = 0;
      }
    }

    acc += dt;
    const interval = (low && S.scrollY > innerHeight * 0.8) ? 1 / 30 : 0;
    if (reduced) {
      if (S.dirty) { world.update(0, 0, { ...S, still: true }); renderer.render(world.scene, world.camera); S.dirty = false; }
    } else if (acc >= interval) {
      world.update(acc, now / 1000, S); renderer.render(world.scene, world.camera); acc = 0;
    }

    const hi = world.hoverIndex();
    if (hi !== tower) { tower = hi; document.body.classList.toggle('is-tower-hover', hi >= 0); }

    for (const m of micros) m.frame(dt);
  };
  requestAnimationFrame(loop);
}

async function boot() {
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const low = coarse || innerWidth < 780;
  initUI(reduced);

  let THREE = null;
  if (hasWebGL()) {
    try { THREE = await import('three'); } catch (e) { console.warn('Three.js could not be loaded — showing the 2D fallback.', e); }
  }
  if (!THREE) { root.classList.add('no-webgl'); return; }
  root.classList.add('has-webgl');
  try { initScene(THREE, { reduced, low, coarse }); }
  catch (e) { console.error(e); root.classList.remove('has-webgl'); root.classList.add('no-webgl'); }
}

if (typeof window !== 'undefined') boot();