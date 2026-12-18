/**
 * HARSHIL KOTADIYA — "POWER IN MOTION" 3D PORTFOLIO ENGINE
 * Modules:
 *  1. Navigation, scroll-synced Power Rail, active section telemetry, & copy utility
 *  2. Full-screen Three.js Power Grid world (Transmission towers, catenary lines,
 *     travelling electricity pulses, substation transformer, wind turbines, solar field,
 *     mouse parallax, raycasted tower hover highlight, and scroll-driven camera travel)
 *  3. Four interactive procedural 3D project micro-scenes:
 *     - Industrial Induction Boiler (35 kW)
 *     - Flywheel Energy Storage System (FESS)
 *     - Miniature Circuit Breaker (MCB) with arc + trip + reset sequence
 *     - Ultrasonic Radar System (180° sweep + target detection)
 *  4. Interactive Control Panel / PCB Circuit Trace matrix for Skills
 */

const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const IS_MOBILE = window.innerWidth < 768;

function hasWebGLSupport() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

/* ==================== 1. UI, SCROLL POWER RAIL & REVEALS ==================== */
function initUI() {
  const yearEl = document.getElementById('footer-year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  // Mobile menu toggle
  const toggleBtn = document.querySelector('.nav-toggle');
  const nav = document.getElementById('primary-nav');
  if (toggleBtn && nav) {
    toggleBtn.addEventListener('click', () => {
      const open = toggleBtn.getAttribute('aria-expanded') === 'true';
      toggleBtn.setAttribute('aria-expanded', String(!open));
      nav.classList.toggle('is-open', !open);
    });
    nav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        toggleBtn.setAttribute('aria-expanded', 'false');
        nav.classList.remove('is-open');
      });
    });
  }

  // Copy email button
  const copyBtn = document.getElementById('copy-email-btn');
  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(copyBtn.dataset.copy || '');
        copyBtn.textContent = 'COPIED';
        copyBtn.classList.add('is-copied');
        window.setTimeout(() => {
          copyBtn.textContent = 'COPY';
          copyBtn.classList.remove('is-copied');
        }, 1800);
      } catch {
        copyBtn.textContent = 'SELECT';
      }
    });
  }

  // Scroll Reveal Observer
  const reveals = document.querySelectorAll('.reveal');
  if (REDUCED_MOTION || !('IntersectionObserver' in window)) {
    reveals.forEach((el) => el.classList.add('is-visible'));
  } else {
    const revealObs = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          obs.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -30px 0px' }
    );
    reveals.forEach((el) => revealObs.observe(el));
  }

  // Power Rail Scroll Sync & Section Telemetry
  const railFill = document.getElementById('rail-fill');
  const railPulse = document.getElementById('rail-pulse');
  const railNodes = document.querySelectorAll('.rail-node');
  const navLinks = document.querySelectorAll('.nav-link');
  const activeNodeLabel = document.getElementById('active-node-label');
  const sections = Array.from(document.querySelectorAll('main section[id]'));

  const updateScrollRail = () => {
    const maxScroll = Math.max(
      document.documentElement.scrollHeight - window.innerHeight,
      1
    );
    const pct = Math.min(100, Math.max(0, (window.scrollY / maxScroll) * 100));
    if (railFill) railFill.style.height = `${pct}%`;
    if (railPulse) railPulse.style.top = `${pct}%`;
  };

  window.addEventListener('scroll', updateScrollRail, { passive: true });
  updateScrollRail();

  if ('IntersectionObserver' in window && sections.length) {
    const secObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = entry.target.id;
          const stageLabel = entry.target.dataset.stageLabel || 'GRID-ONLINE';
          if (activeNodeLabel) activeNodeLabel.textContent = stageLabel;

          railNodes.forEach((n) =>
            n.classList.toggle('is-active', n.dataset.section === id)
          );
          navLinks.forEach((l) =>
            l.classList.toggle('is-active', l.getAttribute('href') === `#${id}`)
          );
        });
      },
      { rootMargin: '-42% 0px -46% 0px' }
    );
    sections.forEach((s) => secObs.observe(s));
  }
}

/* ==================== 2. FULL-SCREEN 3D POWER GRID WORLD ==================== */
function buildTransmissionTower(THREE, scale = 1) {
  const tower = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x3b4652,
    metalness: 0.8,
    roughness: 0.42,
  });
  const braceMat = new THREE.MeshStandardMaterial({
    color: 0x2a333d,
    metalness: 0.72,
    roughness: 0.5,
  });
  const insulatorMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0b3a54,
    roughness: 0.25,
    metalness: 0.3,
  });

  // 4 Tapered Lattice Corner Legs
  const height = 10.5;
  const baseSpread = 1.45;
  const topSpread = 0.28;
  const legCorners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];

  legCorners.forEach(([sx, sz]) => {
    const p0 = new THREE.Vector3(sx * baseSpread, 0, sz * baseSpread);
    const p1 = new THREE.Vector3(sx * topSpread, height, sz * topSpread);
    const dir = new THREE.Vector3().subVectors(p1, p0);
    const len = dir.length();
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.095, len, 6),
      steelMat
    );
    leg.position.copy(p0).addScaledVector(dir, 0.5);
    leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    tower.add(leg);
  });

  // Horizontal Lattice Rings & X-Bracing
  const tiers = [1.8, 3.6, 5.4, 7.2, 9.0];
  tiers.forEach((y) => {
    const t = y / height;
    const spread = THREE.MathUtils.lerp(baseSpread, topSpread, t);
    const ringGeo = new THREE.BoxGeometry(spread * 2, 0.06, 0.06);
    const front = new THREE.Mesh(ringGeo, braceMat);
    front.position.set(0, y, spread);
    const back = front.clone();
    back.position.z = -spread;

    const sideGeo = new THREE.BoxGeometry(0.06, 0.06, spread * 2);
    const left = new THREE.Mesh(sideGeo, braceMat);
    left.position.set(-spread, y, 0);
    const right = left.clone();
    right.position.x = spread;

    tower.add(front, back, left, right);
  });

  // Earth Peak Spire
  const spire = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 1.3, 4),
    steelMat
  );
  spire.position.y = height + 0.65;
  spire.rotation.y = Math.PI / 4;
  tower.add(spire);

  // 3 HV Cross-Arms + Hanging Insulators (Returns attachment points in local coords)
  const armSpecs = [
    { y: 8.8, span: 3.1 },
    { y: 7.0, span: 4.1 },
    { y: 5.2, span: 3.5 },
  ];
  const wireAnchors = [];

  armSpecs.forEach(({ y, span }) => {
    const arm = new THREE.Mesh(
      new THREE.BoxGeometry(span * 2, 0.14, 0.24),
      steelMat
    );
    arm.position.y = y;
    tower.add(arm);

    [-span + 0.25, span - 0.25].forEach((x) => {
      const ins = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.09, 0.62, 8),
        insulatorMat
      );
      ins.position.set(x, y - 0.34, 0);
      tower.add(ins);
      wireAnchors.push(new THREE.Vector3(x, y - 0.65, 0));
    });
  });

  // Invisible generous hover hitbox for effortless tower raycasting
  const hitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 2.4, 12.2, 10),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.y = 6;
  hitMesh.userData.isTowerHitbox = true;
  tower.add(hitMesh);

  tower.scale.setScalar(scale);
  return { tower, wireAnchors, hitMesh };
}

function buildSubstation(THREE) {
  const sub = new THREE.Group();
  const housingMat = new THREE.MeshStandardMaterial({
    color: 0x1b222a,
    metalness: 0.72,
    roughness: 0.48,
  });
  const finMat = new THREE.MeshStandardMaterial({
    color: 0x2c3642,
    metalness: 0.8,
    roughness: 0.38,
  });
  const bushingMat = new THREE.MeshStandardMaterial({
    color: 0x8ea4b5,
    metalness: 0.35,
    roughness: 0.3,
  });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xc8ff00 });

  // Step-down Transformer Tank
  const tank = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.8, 1.5), housingMat);
  tank.position.y = 0.9;
  sub.add(tank);

  // Cooling Radiator Fins
  for (let i = -3; i <= 3; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.3, 1.8), finMat);
    fin.position.set(i * 0.28, 0.85, 0);
    sub.add(fin);
  }

  // 3 HV Porcelain Bushings
  [-0.7, 0, 0.7].forEach((x) => {
    const bush = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.11, 1.15, 8),
      bushingMat
    );
    bush.position.set(x, 2.35, 0);
    sub.add(bush);

    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), glowMat);
    tip.position.set(x, 2.95, 0);
    sub.add(tip);
  });

  // Busbar Gantry Frame
  const pillarGeo = new THREE.BoxGeometry(0.14, 3.6, 0.14);
  [-1.9, 1.9].forEach((x) => {
    const p = new THREE.Mesh(pillarGeo, finMat);
    p.position.set(x, 1.8, -1.2);
    sub.add(p);
  });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.14, 0.14), finMat);
  beam.position.set(0, 3.55, -1.2);
  sub.add(beam);

  return sub;
}

function buildWindTurbine(THREE, scale = 1) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0x394552,
    metalness: 0.5,
    roughness: 0.55,
  });

  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.2, 8.2, 8),
    mat
  );
  mast.position.y = 4.1;
  group.add(mast);

  const hubGroup = new THREE.Group();
  hubGroup.position.set(0, 8.2, 0.18);
  group.add(hubGroup);

  const nacelle = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.3, 0.72), mat);
  nacelle.position.set(0, 8.2, -0.1);
  group.add(nacelle);

  for (let i = 0; i < 3; i++) {
    const bladeWrap = new THREE.Group();
    bladeWrap.rotation.z = (i / 3) * Math.PI * 2;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.1, 0.04), mat);
    blade.position.y = 1.55;
    bladeWrap.add(blade);
    hubGroup.add(bladeWrap);
  }

  group.scale.setScalar(scale);
  return { group, hubGroup };
}

async function initPowerGridWorld(THREE) {
  const canvas = document.getElementById('world-canvas');
  const fallback = document.getElementById('world-fallback');
  const tooltip = document.getElementById('tower-tooltip');
  if (!canvas) return;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !IS_MOBILE,
      alpha: false,
      powerPreference: 'high-performance',
    });
  } catch {
    if (fallback) fallback.hidden = false;
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, IS_MOBILE ? 1.25 : 1.7));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor(0x050709, 1);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x050709, 0.026);

  const camera = new THREE.PerspectiveCamera(
    48,
    window.innerWidth / Math.max(window.innerHeight, 1),
    0.1,
    120
  );
  camera.position.set(-1.5, 5.2, 15.5);

  // Lighting
  scene.add(new THREE.AmbientLight(0x3a4a5e, 1.15));

  const dirLight = new THREE.DirectionalLight(0xdbeafe, 1.65);
  dirLight.position.set(12, 20, 14);
  scene.add(dirLight);

  const limeRimLight = new THREE.PointLight(0xc8ff00, 18, 28, 1.6);
  limeRimLight.position.set(3.8, 7.5, 2.5);
  scene.add(limeRimLight);

  const blueSubLight = new THREE.PointLight(0x38bdf8, 14, 24, 1.6);
  blueSubLight.position.set(-4.5, 3.2, -3.0);
  scene.add(blueSubLight);

  // Ground Plane & Engineering Coordinate Grid
  const gridHelper = new THREE.GridHelper(110, 55, 0x1e2c36, 0x0f161d);
  gridHelper.position.y = 0;
  scene.add(gridHelper);

  // 3 Stylized Transmission Towers along a receding HV corridor
  const towerPositions = [
    new THREE.Vector3(3.8, 0, 2.2),
    new THREE.Vector3(7.2, 0, -14.5),
    new THREE.Vector3(10.8, 0, -32.0),
  ];

  const towers = towerPositions.map((pos, idx) => {
    const built = buildTransmissionTower(THREE, idx === 0 ? 1.0 : 0.94);
    built.tower.position.copy(pos);
    built.tower.rotation.y = -0.22;
    scene.add(built.tower);
    return built;
  });

  // Compute world coordinates of wire attachment points
  scene.updateMatrixWorld(true);
  const getWorldAnchors = (builtTower) =>
    builtTower.wireAnchors.map((v) =>
      v.clone().applyMatrix4(builtTower.tower.matrixWorld)
    );

  const anchorsA = getWorldAnchors(towers[0]);
  const anchorsB = getWorldAnchors(towers[1]);
  const anchorsC = getWorldAnchors(towers[2]);

  // Overhead Power Lines (Catenary Curves) + Electricity Pulses
  const wireMat = new THREE.MeshStandardMaterial({
    color: 0x4b5c6b,
    emissive: 0x1c2f10,
    emissiveIntensity: 0.7,
    metalness: 0.85,
    roughness: 0.35,
  });

  const wireCurves = [];
  const addCatenaryWire = (start, end, sag = 1.45) => {
    const mid = new THREE.Vector3().lerpVectors(start, end, 0.5);
    mid.y -= sag;
    const curve = new THREE.CatmullRomCurve3([start, mid, end]);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, IS_MOBILE ? 14 : 24, 0.026, 5, false),
      wireMat
    );
    scene.add(tube);
    wireCurves.push(curve);
  };

  for (let i = 0; i < anchorsA.length; i++) {
    addCatenaryWire(anchorsA[i], anchorsB[i], 1.55);
    addCatenaryWire(anchorsB[i], anchorsC[i], 1.6);
    // Lead-in span extending toward camera-right
    const leadStart = anchorsA[i].clone().add(new THREE.Vector3(-2.6, 0.4, 15.5));
    addCatenaryWire(leadStart, anchorsA[i], 1.3);
  }

  // Substation Structure + Step-down Feeder Lines
  const substation = buildSubstation(THREE);
  substation.position.set(-4.2, 0, -4.5);
  substation.rotation.y = 0.38;
  scene.add(substation);

  // Connect lower cross-arm of foreground tower down to substation bushings
  const subBusTarget = new THREE.Vector3(-4.2, 2.95, -4.5);
  addCatenaryWire(anchorsA[4], subBusTarget.clone().add(new THREE.Vector3(-0.6, 0, 0)), 1.0);
  addCatenaryWire(anchorsA[5], subBusTarget.clone().add(new THREE.Vector3(0.6, 0, 0)), 1.0);

  // Glowing Electricity Pulses travelling along wires
  const pulseGeo = new THREE.SphereGeometry(0.095, 8, 8);
  const pulseLimeMat = new THREE.MeshBasicMaterial({ color: 0xc8ff00 });
  const pulseBlueMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const pulses = [];

  wireCurves.forEach((curve, idx) => {
    const count = IS_MOBILE ? 1 : 2;
    for (let j = 0; j < count; j++) {
      const mesh = new THREE.Mesh(
        pulseGeo,
        idx % 3 === 0 ? pulseBlueMat : pulseLimeMat
      );
      scene.add(mesh);
      pulses.push({
        mesh,
        curve,
        offset: (idx * 0.17 + j * 0.5) % 1,
        speed: 0.18 + (idx % 4) * 0.045,
      });
    }
  });

  // Distant Wind Turbines
  const turbines = [];
  const turbineCoords = [
    [-16, 0, -28, 1.05],
    [-9, 0, -34, 0.92],
    [-22, 0, -38, 0.88],
  ];
  turbineCoords.forEach(([x, y, z, s], idx) => {
    const t = buildWindTurbine(THREE, s);
    t.group.position.set(x, y, z);
    t.group.rotation.y = 0.35;
    t.hubGroup.rotation.z = idx * 1.1;
    scene.add(t.group);
    turbines.push(t.hubGroup);
  });

  // Distant Solar-Field Array Silhouettes
  const solarMat = new THREE.MeshStandardMaterial({
    color: 0x101c28,
    metalness: 0.78,
    roughness: 0.28,
    emissive: 0x061522,
  });
  const solarGeo = new THREE.BoxGeometry(1.7, 0.06, 1.1);
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 5; col++) {
      const panel = new THREE.Mesh(solarGeo, solarMat);
      panel.position.set(-14 + col * 2.2, 0.65, -13 - row * 2.1);
      panel.rotation.x = 0.42;
      scene.add(panel);
    }
  }

  // Atmospheric Ionized Dust Particles
  const pCount = IS_MOBILE ? 90 : 180;
  const pPositions = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    pPositions[i * 3] = (Math.random() - 0.5) * 44;
    pPositions[i * 3 + 1] = 0.6 + Math.random() * 14;
    pPositions[i * 3 + 2] = -26 + Math.random() * 40;
  }
  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.Float32BufferAttribute(pPositions, 3));
  const particles = new THREE.Points(
    particleGeo,
    new THREE.PointsMaterial({
      color: 0xc8ff00,
      size: 0.08,
      transparent: true,
      opacity: 0.45,
    })
  );
  scene.add(particles);

  // Mouse Parallax + Tower Hover Raycasting
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2(-99, -99);
  const hitTargets = towers.map((t) => t.hitMesh);
  let targetMouseX = 0;
  let targetMouseY = 0;
  let isTowerHovered = false;

  const updatePointer = (clientX, clientY) => {
    const nx = (clientX / window.innerWidth) * 2 - 1;
    const ny = -(clientY / window.innerHeight) * 2 + 1;
    targetMouseX = nx;
    targetMouseY = ny;

    // Only raycast tower tooltip while in upper Hero viewport
    if (window.scrollY < window.innerHeight * 0.72) {
      pointer.set(nx, ny);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(hitTargets, false);
      isTowerHovered = hits.length > 0;

      if (tooltip) {
        tooltip.classList.toggle('is-visible', isTowerHovered);
        if (isTowerHovered) {
          const tx = Math.min(window.innerWidth - 260, clientX + 18);
          const ty = Math.max(82, clientY - 22);
          tooltip.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
        }
      }
    } else if (isTowerHovered) {
      isTowerHovered = false;
      if (tooltip) tooltip.classList.remove('is-visible');
    }
  };

  window.addEventListener('pointermove', (e) => updatePointer(e.clientX, e.clientY), {
    passive: true,
  });

  // Scroll-Linked Camera Path through the Electrical Network
  let scrollProgress = 0;
  window.addEventListener(
    'scroll',
    () => {
      const maxScroll = Math.max(
        document.documentElement.scrollHeight - window.innerHeight,
        1
      );
      scrollProgress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      if (scrollProgress > 0.14 && tooltip) {
        isTowerHovered = false;
        tooltip.classList.remove('is-visible');
      }
    },
    { passive: true }
  );

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / Math.max(window.innerHeight, 1);
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // Animation Loop
  const clock = new THREE.Clock();
  const baseEmissive = new THREE.Color(0x1c2f10);
  const activeEmissive = new THREE.Color(0xc8ff00);

  function animateWorld() {
    window.requestAnimationFrame(animateWorld);
    if (document.hidden) {
      clock.getDelta();
      return;
    }

    const delta = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    const motionScale = REDUCED_MOTION ? 0.2 : 1;

    // Highlight power lines on tower hover
    wireMat.emissive.lerp(isTowerHovered ? activeEmissive : baseEmissive, 0.12);
    wireMat.emissiveIntensity += ((isTowerHovered ? 2.4 : 0.7) - wireMat.emissiveIntensity) * 0.12;
    limeRimLight.intensity += ((isTowerHovered ? 32 : 18) - limeRimLight.intensity) * 0.1;

    // Move glowing electricity pulses along catenary curves
    const pulseBoost = isTowerHovered ? 1.85 : 1.0;
    pulses.forEach((p) => {
      p.offset = (p.offset + delta * p.speed * pulseBoost * motionScale) % 1;
      p.curve.getPointAt(p.offset, p.mesh.position);
      const scale = isTowerHovered ? 1.35 : 1.0;
      p.mesh.scale.setScalar(scale);
    });

    // Rotate distant wind turbines
    turbines.forEach((hub, idx) => {
      hub.rotation.z -= delta * (0.65 + idx * 0.1) * motionScale;
    });

    // Drift particles gently
    particles.rotation.y += delta * 0.015 * motionScale;

    // Smooth camera travel as user scrolls through sections + subtle mouse parallax
    const parallaxX = REDUCED_MOTION ? 0 : targetMouseX * 0.85;
    const parallaxY = REDUCED_MOTION ? 0 : targetMouseY * 0.45;
    const driftX = REDUCED_MOTION ? 0 : Math.sin(t * 0.25) * 0.35;

    const desiredX = -1.6 + scrollProgress * 4.4 + parallaxX + driftX;
    const desiredY = 5.2 + Math.sin(scrollProgress * Math.PI) * 2.2 + parallaxY;
    const desiredZ = 15.5 - scrollProgress * 22.0;

    camera.position.x += (desiredX - camera.position.x) * 0.055;
    camera.position.y += (desiredY - camera.position.y) * 0.055;
    camera.position.z += (desiredZ - camera.position.z) * 0.055;

    const lookX = 1.8 + scrollProgress * 3.8;
    const lookY = 4.6 - scrollProgress * 1.4;
    const lookZ = -2.0 - scrollProgress * 20.0;
    camera.lookAt(lookX, lookY, lookZ);

    renderer.render(scene, camera);
  }

  animateWorld();
}

/* ==================== 3. PROJECT 3D MICRO-SCENES ==================== */
function createMicroController(THREE, canvas, setupFn) {
  const bay = canvas.closest('.project-bay');
  const fallback = bay?.querySelector('.micro-fallback');

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !IS_MOBILE,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch {
    canvas.hidden = true;
    if (fallback) fallback.hidden = false;
    return;
  }

  const host = canvas.parentElement;
  const setSize = () => {
    const w = host.clientWidth;
    const h = Math.max(host.clientHeight, 1);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1.5, 0.1, 40);
  setSize();

  if ('ResizeObserver' in window) {
    new ResizeObserver(setSize).observe(host);
  }

  // Interaction state (hover, focus, tap, or active on scroll)
  const state = {
    active: false,
    visible: false,
    justTriggered: false,
  };

  const setActive = (val) => {
    state.active = val;
    if (bay) bay.classList.toggle('is-energized', val);
    if (val) state.justTriggered = true;
  };

  if (bay) {
    bay.addEventListener('pointerenter', () => setActive(true));
    bay.addEventListener('pointerleave', () => setActive(false));
    bay.addEventListener('focus', () => setActive(true));
    bay.addEventListener('blur', () => setActive(false));
    bay.addEventListener('click', () => setActive(!state.active));
  }

  // Pause rendering when off-screen
  if ('IntersectionObserver' in window && bay) {
    new IntersectionObserver(
      (entries) => {
        state.visible = entries[0]?.isIntersecting ?? false;
      },
      { threshold: 0.08 }
    ).observe(bay);
  } else {
    state.visible = true;
  }

  const updateFn = setupFn(THREE, scene, camera, state);
  const clock = new THREE.Clock();

  function loop() {
    window.requestAnimationFrame(loop);
    if (!state.visible || document.hidden) {
      clock.getDelta();
      return;
    }
    const delta = Math.min(clock.getDelta(), 0.05);
    updateFn(delta, clock.elapsedTime, state);
    state.justTriggered = false;
    renderer.render(scene, camera);
  }

  loop();
}

// 3A. Industrial Induction Boiler (35 kW)
function setupInductionScene(THREE, scene, camera) {
  camera.position.set(0, 1.25, 4.4);
  camera.lookAt(0, 0, 0);

  scene.add(new THREE.AmbientLight(0x475569, 1.1));
  const dir = new THREE.DirectionalLight(0xffffff, 1.6);
  dir.position.set(3, 5, 4);
  scene.add(dir);

  const heatLight = new THREE.PointLight(0xff5500, 3.5, 8);
  scene.add(heatLight);

  const root = new THREE.Group();
  scene.add(root);

  // Custom Helical Copper Induction Coil
  class HelixCurve extends THREE.Curve {
    getPoint(t) {
      const turns = 6.5;
      const angle = t * Math.PI * 2 * turns;
      const r = 0.92;
      const y = (t - 0.5) * 1.9;
      return new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r);
    }
  }

  const coilMat = new THREE.MeshStandardMaterial({
    color: 0xd97d3a,
    emissive: 0x331400,
    emissiveIntensity: 0.5,
    metalness: 0.9,
    roughness: 0.25,
  });
  const coil = new THREE.Mesh(
    new THREE.TubeGeometry(new HelixCurve(), IS_MOBILE ? 90 : 150, 0.068, 8, false),
    coilMat
  );
  root.add(coil);

  // Central Metal Workpiece (Heated Billet)
  const billetMat = new THREE.MeshStandardMaterial({
    color: 0x3a3f46,
    emissive: 0xff3b00,
    emissiveIntensity: 0.85,
    metalness: 0.72,
    roughness: 0.36,
  });
  const billet = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.46, 2.25, 24),
    billetMat
  );
  root.add(billet);

  // Electromagnetic Flux Rings
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xc8ff00,
    transparent: true,
    opacity: 0.65,
  });
  const fluxRings = [];
  for (let i = 0; i < 4; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.015, 8, 42), ringMat);
    r.rotation.x = Math.PI / 2;
    root.add(r);
    fluxRings.push({ mesh: r, phase: i / 4 });
  }

  // IGBT Switching Bus Blocks at base
  const igbtMats = [];
  for (let i = 0; i < 4; i++) {
    const m = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.14), m);
    block.position.set(-0.6 + i * 0.4, -1.25, 0.7);
    root.add(block);
    igbtMats.push(m);
  }

  return (delta, t, state) => {
    const speed = state.active ? 2.4 : 0.85;
    root.rotation.y += delta * (state.active ? 0.75 : 0.32) * (REDUCED_MOTION ? 0.2 : 1);

    const pulse = 0.5 + 0.5 * Math.sin(t * (state.active ? 7 : 3));
    billetMat.emissiveIntensity = (state.active ? 1.65 : 0.8) + pulse * 0.45;
    coilMat.emissiveIntensity = state.active ? 1.15 : 0.3;
    heatLight.intensity = state.active ? 7.5 : 3.2;

    fluxRings.forEach((fr) => {
      fr.phase = (fr.phase + delta * 0.42 * speed) % 1;
      fr.mesh.position.y = (fr.phase - 0.5) * 2.1;
      const scale = 0.92 + Math.sin(fr.phase * Math.PI) * 0.22;
      fr.mesh.scale.setScalar(scale);
    });

    // Alternating IGBT switching pulses
    const activeIdx = Math.floor(t * (state.active ? 14 : 5)) % igbtMats.length;
    igbtMats.forEach((m, idx) => {
      m.color.setHex(idx === activeIdx ? 0xc8ff00 : 0x1e3a4c);
    });
  };
}

// 3B. Flywheel Energy Storage System (FESS)
function setupFlywheelScene(THREE, scene, camera) {
  camera.position.set(0, 1.35, 4.35);
  camera.lookAt(0, 0, 0);

  scene.add(new THREE.AmbientLight(0x52606d, 1.2));
  const key = new THREE.DirectionalLight(0xffffff, 1.9);
  key.position.set(4, 6, 4);
  scene.add(key);

  const limeLight = new THREE.PointLight(0xc8ff00, 4.5, 8);
  limeLight.position.set(0, 0.4, 1.5);
  scene.add(limeLight);

  const root = new THREE.Group();
  root.rotation.x = 0.18;
  scene.add(root);

  // Transparent Protective Containment Housing
  const housingMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.14,
    roughness: 0.15,
    metalness: 0.3,
    depthWrite: false,
  });
  const housing = new THREE.Mesh(
    new THREE.CylinderGeometry(1.52, 1.52, 1.75, 32, 1, true),
    housingMat
  );
  root.add(housing);

  const frameRingMat = new THREE.MeshStandardMaterial({
    color: 0x26313c,
    metalness: 0.85,
    roughness: 0.35,
  });
  [-0.87, 0.87].forEach((y) => {
    const capRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.52, 0.055, 10, 36),
      frameRingMat
    );
    capRing.rotation.x = Math.PI / 2;
    capRing.position.y = y;
    root.add(capRing);
  });

  // Spinning Rim-Type Flywheel Rotor
  const rotor = new THREE.Group();
  root.add(rotor);

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xb6c2cc,
    metalness: 0.92,
    roughness: 0.24,
  });
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.26, 16, 40),
    steelMat
  );
  rim.rotation.x = Math.PI / 2;
  rotor.add(rim);

  const web = new THREE.Mesh(
    new THREE.CylinderGeometry(0.86, 0.86, 0.12, 24),
    frameRingMat
  );
  rotor.add(web);

  // Radial Rotor Spokes for clear speed perception
  const spokeMat = new THREE.MeshStandardMaterial({
    color: 0xc8ff00,
    emissive: 0xc8ff00,
    emissiveIntensity: 0.7,
  });
  for (let i = 0; i < 4; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.15, 0.06), spokeMat);
    spoke.rotation.y = (i / 4) * Math.PI;
    rotor.add(spoke);
  }

  // Central Drive Shaft + Glowing Magnetic Bearing Rings
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 1.95, 20),
    steelMat
  );
  rotor.add(shaft);

  const magMat = new THREE.MeshBasicMaterial({ color: 0xc8ff00 });
  [-0.58, 0.58].forEach((y) => {
    const magRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.022, 10, 32), magMat);
    magRing.rotation.x = Math.PI / 2;
    magRing.position.y = y;
    root.add(magRing);
  });

  const rpmChip = document.getElementById('fess-rpm-chip');
  const chargeFill = document.getElementById('fess-charge-fill');
  let currentRpm = 3600;
  let chargePct = 68;

  return (delta, t, state) => {
    const targetRpm = state.active ? 5400 : 3600;
    currentRpm += (targetRpm - currentRpm) * 0.05;
    const spinRate = (currentRpm / 1100) * (REDUCED_MOTION ? 0.2 : 1);
    rotor.rotation.y += delta * spinRate;

    const targetCharge = state.active ? 96 : 68 + Math.sin(t * 1.4) * 8;
    chargePct += (targetCharge - chargePct) * 0.04;

    if (rpmChip) rpmChip.textContent = `${Math.round(currentRpm).toLocaleString()} RPM`;
    if (chargeFill) chargeFill.style.width = `${Math.round(chargePct)}%`;
  };
}

// 3C. Miniature Circuit Breaker Model (Animated Trip + Arc + Reset)
function setupMcbScene(THREE, scene, camera) {
  camera.position.set(1.9, 1.25, 4.1);
  camera.lookAt(0, 0, 0);

  scene.add(new THREE.AmbientLight(0x52606d, 1.2));
  const key = new THREE.DirectionalLight(0xffffff, 1.75);
  key.position.set(4, 5, 5);
  scene.add(key);

  const arcLight = new THREE.PointLight(0x38bdf8, 0, 6);
  arcLight.position.set(0.35, -0.35, 0.9);
  scene.add(arcLight);

  const mcb = new THREE.Group();
  mcb.rotation.y = -0.38;
  scene.add(mcb);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x1b222a,
    metalness: 0.45,
    roughness: 0.55,
  });
  const frontMat = new THREE.MeshStandardMaterial({
    color: 0x26303b,
    metalness: 0.5,
    roughness: 0.45,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a34a,
    metalness: 0.9,
    roughness: 0.3,
  });

  // MCB Molded Housing & Front Escutcheon
  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.35, 1.45), bodyMat);
  mcb.add(mainBody);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.15, 0.45), frontMat);
  nose.position.set(0, 0.08, 0.85);
  mcb.add(nose);

  // Brass Line & Load Terminals
  [-1.02, 1.02].forEach((y) => {
    const term = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.24, 14), brassMat);
    term.rotation.x = Math.PI / 2;
    term.position.set(0, y, 0.65);
    mcb.add(term);
  });

  // Status Indicator Window (Red ON / Lime-Green TRIPPED)
  const statusMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const statusWindow = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.05), statusMat);
  statusWindow.position.set(0, 0.48, 1.09);
  mcb.add(statusWindow);

  // Articulated Toggle Switch Lever
  const leverPivot = new THREE.Group();
  leverPivot.position.set(0, 0.05, 1.02);
  mcb.add(leverPivot);

  const leverMat = new THREE.MeshStandardMaterial({
    color: 0xc8ff00,
    metalness: 0.25,
    roughness: 0.4,
  });
  const lever = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.22, 0.56), leverMat);
  lever.position.z = 0.28;
  leverPivot.add(lever);

  // Procedural Jagged Electric Arc Line (inside arc chamber viewport)
  const arcPoints = [];
  for (let i = 0; i < 7; i++) {
    arcPoints.push(new THREE.Vector3(0, -0.45 + i * 0.08, 1.12));
  }
  const arcGeo = new THREE.BufferGeometry().setFromPoints(arcPoints);
  const arcMat = new THREE.LineBasicMaterial({ color: 0x7dd3fc });
  const arcLine = new THREE.Line(arcGeo, arcMat);
  arcLine.visible = false;
  mcb.add(arcLine);

  const stateChip = document.getElementById('mcb-state-chip');

  // Trip-Arc-Reset State Machine
  let phase = 'CLOSED'; // CLOSED -> ARC -> TRIPPED -> RESETTING
  let phaseTimer = 0;
  let leverAngle = -0.48; // Up = ON

  return (delta, t, state) => {
    mcb.rotation.y = -0.38 + Math.sin(t * 0.6) * 0.12;

    if ((state.justTriggered || state.active) && phase === 'CLOSED') {
      phase = 'ARC';
      phaseTimer = 0;
    }

    phaseTimer += delta;

    if (phase === 'ARC') {
      arcLine.visible = true;
      arcLight.intensity = 10 + Math.random() * 8;
      // Jitter jagged arc vertices
      const posAttr = arcGeo.attributes.position;
      for (let i = 1; i < 6; i++) {
        posAttr.setXYZ(
          i,
          (Math.random() - 0.5) * 0.45,
          -0.45 + i * 0.08,
          1.14 + Math.random() * 0.12
        );
      }
      posAttr.needsUpdate = true;
      if (stateChip) stateChip.textContent = 'FAULT // ARCING';

      if (phaseTimer > 0.34) {
        phase = 'TRIPPED';
        phaseTimer = 0;
        arcLine.visible = false;
        arcLight.intensity = 0;
      }
    } else if (phase === 'TRIPPED') {
      leverAngle += (0.52 - leverAngle) * 0.35; // Snap lever DOWN
      statusMat.color.setHex(0xc8ff00);
      if (stateChip) stateChip.textContent = 'TRIPPED // SAFE';
      if (phaseTimer > 1.7) {
        phase = 'RESETTING';
        phaseTimer = 0;
      }
    } else if (phase === 'RESETTING') {
      leverAngle += (-0.48 - leverAngle) * 0.14; // Smooth reset UP
      if (stateChip) stateChip.textContent = 'RESETTING...';
      if (phaseTimer > 0.85) {
        phase = 'CLOSED';
        statusMat.color.setHex(0xef4444);
        if (stateChip) stateChip.textContent = 'CLOSED // ON';
      }
    } else {
      leverAngle += (-0.48 - leverAngle) * 0.15;
    }

    leverPivot.rotation.x = leverAngle;
  };
}

// 3D. Ultrasonic Radar System (180° Servo Sweep + Targets)
function setupRadarScene(THREE, scene, camera) {
  camera.position.set(0, 2.95, 3.1);
  camera.lookAt(0, 0, -0.2);

  scene.add(new THREE.AmbientLight(0x475569, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 1.5);
  key.position.set(2, 6, 3);
  scene.add(key);

  const root = new THREE.Group();
  root.position.set(0, -0.35, 0.75);
  scene.add(root);

  // Concentric Semi-Circular Radar Range Rings (180°)
  const ringMat = new THREE.LineBasicMaterial({
    color: 0x2a5738,
    transparent: true,
    opacity: 0.85,
  });
  [0.75, 1.4, 2.05].forEach((radius) => {
    const pts = [];
    for (let i = 0; i <= 36; i++) {
      const a = (i / 36) * Math.PI;
      pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, -Math.sin(a) * radius));
    }
    root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), ringMat));
  });

  // Base Diameter Line
  root.add(
    new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-2.1, 0, 0),
        new THREE.Vector3(2.1, 0, 0),
      ]),
      ringMat
    )
  );

  // Servo Housing Base
  const servoBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.36, 0.3),
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45 })
  );
  servoBody.position.set(0, 0.18, 0);
  root.add(servoBody);

  // Rotating Servo Arm + HC-SR04 Ultrasonic Sensor + Green Radar Sweep Wedge
  const armGroup = new THREE.Group();
  armGroup.position.set(0, 0.42, 0);
  root.add(armGroup);

  const pcb = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.24, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.4 })
  );
  armGroup.add(pcb);

  const transducerMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.88,
    roughness: 0.25,
  });
  [-0.16, 0.16].forEach((x) => {
    const cyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 0.18, 14),
      transducerMat
    );
    cyl.rotation.x = Math.PI / 2;
    cyl.position.set(x, 0, -0.1);
    armGroup.add(cyl);
  });

  // Translucent Green Radar Beam Sector
  const beamGeo = new THREE.CircleGeometry(2.05, 16, Math.PI / 2 - 0.18, 0.36);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xc8ff00,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
  });
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.rotation.x = -Math.PI / 2;
  beam.position.y = -0.39;
  armGroup.add(beam);

  // 3 Detected Target Blips in 180° Arc
  const targetDefs = [
    { angleDeg: 38, radius: 1.05, dist: '18 cm' },
    { angleDeg: 102, radius: 1.5, dist: '34 cm' },
    { angleDeg: 146, radius: 1.85, dist: '52 cm' },
  ];
  const targets = targetDefs.map((def) => {
    const rad = THREE.MathUtils.degToRad(def.angleDeg);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xc8ff00,
      transparent: true,
      opacity: 0.35,
    });
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 12), mat);
    dot.position.set(Math.cos(rad) * def.radius, 0.08, -Math.sin(rad) * def.radius);
    root.add(dot);
    return { ...def, dot, mat, ping: 0 };
  });

  const angleChip = document.getElementById('radar-angle-chip');
  let sweepPhase = 0;

  return (delta, t, state) => {
    const speed = (state.active ? 2.1 : 0.95) * (REDUCED_MOTION ? 0.25 : 1);
    sweepPhase += delta * speed;

    // Smooth 0° to 180° ping-pong sweep
    const norm = 0.5 - 0.5 * Math.cos(sweepPhase);
    const angleDeg = norm * 180;
    // Rotate armGroup around Y so -Z points from +X (0°) to -X (180°)
    armGroup.rotation.y = THREE.MathUtils.degToRad(angleDeg - 90);

    let closestDist = 'CLEAR';
    targets.forEach((tg) => {
      const diff = Math.abs(angleDeg - tg.angleDeg);
      if (diff < 10) {
        tg.ping = 1.0;
        closestDist = tg.dist;
      } else {
        tg.ping = Math.max(0.22, tg.ping - delta * 1.1);
      }
      const hoverPulse = state.active ? 0.25 * Math.sin(t * 10) : 0;
      tg.mat.opacity = Math.min(1, tg.ping + hoverPulse);
      tg.dot.scale.setScalar(0.9 + tg.ping * 0.55);
    });

    if (angleChip) {
      angleChip.textContent = `${Math.round(angleDeg)}° // ${closestDist}`;
    }
  };
}

/* ==================== 4. INTERACTIVE PCB SKILLS CONTROL PANEL ==================== */
function initSkillsControlPanel() {
  const panel = document.getElementById('control-panel');
  const svg = document.getElementById('pcb-traces-svg');
  const busSource = document.getElementById('panel-bus-source');
  const readoutVal = document.querySelector('#panel-readout .readout-value');
  const modules = Array.from(document.querySelectorAll('.skill-module'));

  if (!panel || !svg || !busSource || !modules.length) return;

  const tracePairs = new Map();

  const drawTraces = () => {
    const panelRect = panel.getBoundingClientRect();
    const busRect = busSource.getBoundingClientRect();

    svg.setAttribute('viewBox', `0 0 ${panelRect.width} ${panelRect.height}`);
    svg.innerHTML = '';
    tracePairs.clear();

    const startX = busRect.left - panelRect.left + busRect.width * 0.5;
    const startY = busRect.bottom - panelRect.top + 2;

    modules.forEach((mod, idx) => {
      const r = mod.getBoundingClientRect();
      const endX = r.left - panelRect.left + r.width * 0.5;
      const endY = r.top - panelRect.top;

      // Clean orthogonal PCB trace routing (vertical -> 45° chamfer -> horizontal -> drop)
      const trunkY = startY + 14 + (idx % 4) * 5;
      const d = `M ${startX} ${startY} L ${startX} ${trunkY} L ${endX} ${trunkY} L ${endX} ${endY}`;

      const ns = 'http://www.w3.org/2000/svg';
      const basePath = document.createElementNS(ns, 'path');
      basePath.setAttribute('d', d);
      basePath.setAttribute('class', 'pcb-trace-base');

      const livePath = document.createElementNS(ns, 'path');
      livePath.setAttribute('d', d);
      livePath.setAttribute('class', 'pcb-trace-live');

      svg.appendChild(basePath);
      svg.appendChild(livePath);
      tracePairs.set(mod, livePath);
    });
  };

  drawTraces();
  if ('ResizeObserver' in window) {
    new ResizeObserver(drawTraces).observe(panel);
  } else {
    window.addEventListener('resize', drawTraces);
  }

  let activeMod = null;
  const energizeModule = (mod) => {
    modules.forEach((m) => m.classList.remove('is-active'));
    tracePairs.forEach((p) => p.classList.remove('is-energized'));

    if (!mod) {
      activeMod = null;
      if (readoutVal) readoutVal.textContent = 'STANDBY — SELECT MODULE TO ENERGIZE TRACE';
      return;
    }

    activeMod = mod;
    mod.classList.add('is-active');
    const trace = tracePairs.get(mod);
    if (trace) trace.classList.add('is-energized');

    if (readoutVal) {
      readoutVal.textContent = `${mod.dataset.skill.toUpperCase()} — ${mod.dataset.spec}`;
    }
  };

  modules.forEach((mod) => {
    mod.addEventListener('pointerenter', () => energizeModule(mod));
    mod.addEventListener('focus', () => energizeModule(mod));
    mod.addEventListener('click', () => {
      energizeModule(activeMod === mod ? null : mod);
    });
  });

  panel.addEventListener('pointerleave', () => energizeModule(null));
}

/* ==================== BOOTSTRAP ==================== */
async function boot() {
  initUI();
  initSkillsControlPanel();

  if (!hasWebGLSupport()) {
    const worldFallback = document.getElementById('world-fallback');
    if (worldFallback) worldFallback.hidden = false;
    document.querySelectorAll('.micro-canvas').forEach((c) => {
      c.hidden = true;
      const fb = c.closest('.project-bay')?.querySelector('.micro-fallback');
      if (fb) fb.hidden = false;
    });
    return;
  }

  let THREE;
  try {
    THREE = await import('three');
  } catch {
    const worldFallback = document.getElementById('world-fallback');
    if (worldFallback) worldFallback.hidden = false;
    return;
  }

  initPowerGridWorld(THREE);

  const sceneMap = {
    induction: setupInductionScene,
    flywheel: setupFlywheelScene,
    mcb: setupMcbScene,
    radar: setupRadarScene,
  };

  document.querySelectorAll('.micro-canvas').forEach((canvas) => {
    const key = canvas.dataset.scene;
    if (sceneMap[key]) {
      createMicroController(THREE, canvas, sceneMap[key]);
    }
  });
}

document.addEventListener('DOMContentLoaded', boot);