/**
 * Harshil Kotadiya — Electrical Engineering Portfolio
 * Handles:
 *  1. Mobile navigation & active section highlighting
 *  2. Scroll-based reveal animations (IntersectionObserver)
 *  3. Copy-to-clipboard email utility
 *  4. Interactive Three.js 3D Flywheel Energy Storage System (FESS) rotor
 *     with automatic WebGL fallback and mobile performance throttling
 */

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ==================== 1. UI & NAVIGATION ==================== */
function initNavigation() {
  const toggleBtn = document.querySelector('.nav-toggle');
  const nav = document.getElementById('primary-nav');
  const navLinks = document.querySelectorAll('.nav-link');

  if (toggleBtn && nav) {
    toggleBtn.addEventListener('click', () => {
      const isOpen = toggleBtn.getAttribute('aria-expanded') === 'true';
      toggleBtn.setAttribute('aria-expanded', String(!isOpen));
      nav.classList.toggle('is-open', !isOpen);
    });

    navLinks.forEach((link) => {
      link.addEventListener('click', () => {
        toggleBtn.setAttribute('aria-expanded', 'false');
        nav.classList.remove('is-open');
      });
    });
  }

  // Highlight active navigation link based on scroll position
  const sections = document.querySelectorAll('main section[id]');
  if ('IntersectionObserver' in window && sections.length) {
    const navObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const activeId = entry.target.getAttribute('id');
          navLinks.forEach((link) => {
            const matches = link.getAttribute('href') === `#${activeId}`;
            link.classList.toggle('is-active', matches);
          });
        });
      },
      { rootMargin: '-40% 0px -50% 0px' }
    );
    sections.forEach((section) => navObserver.observe(section));
  }
}

/* ==================== 2. SCROLL REVEALS ==================== */
function initScrollReveals() {
  const elements = document.querySelectorAll('.reveal');
  if (!elements.length) return;

  if (prefersReducedMotion || !('IntersectionObserver' in window)) {
    elements.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  const revealObserver = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    },
    { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
  );

  elements.forEach((el) => revealObserver.observe(el));
}

/* ==================== 3. CONTACT UTILITIES ==================== */
function initUtilities() {
  const yearEl = document.getElementById('current-year');
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }

  const copyBtn = document.getElementById('copy-email-btn');
  if (!copyBtn) return;

  copyBtn.addEventListener('click', async () => {
    const email = copyBtn.dataset.copy;
    if (!email) return;

    try {
      await navigator.clipboard.writeText(email);
      copyBtn.textContent = 'Copied';
      copyBtn.classList.add('is-copied');
      window.setTimeout(() => {
        copyBtn.textContent = 'Copy';
        copyBtn.classList.remove('is-copied');
      }, 2000);
    } catch {
      copyBtn.textContent = 'Select email';
    }
  });
}

/* ==================== 4. THREE.JS 3D FLYWHEEL ROTOR ==================== */
function hasWebGLSupport() {
  try {
    const testCanvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (testCanvas.getContext('webgl2') || testCanvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

function showFallback(host, fallback) {
  if (host) host.hidden = true;
  if (fallback) fallback.hidden = false;
  const resetBtn = document.getElementById('fess-reset-btn');
  if (resetBtn) resetBtn.hidden = true;
}

/**
 * Generates a lightweight procedural studio environment map so metallic
 * surfaces reflect crisp lab lighting without external HDRI downloads.
 */
function buildStudioEnvironment(THREE, renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x090c10);

  const panelGeo = new THREE.PlaneGeometry(10, 4);

  const topLight = new THREE.Mesh(
    panelGeo,
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
  );
  topLight.position.set(0, 6, 2);
  topLight.rotation.x = Math.PI / 2;
  envScene.add(topLight);

  const limeRim = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 2),
    new THREE.MeshBasicMaterial({ color: 0xc8ff00, side: THREE.DoubleSide })
  );
  limeRim.position.set(6, 1, -3);
  limeRim.lookAt(0, 0, 0);
  envScene.add(limeRim);

  const coolFill = new THREE.Mesh(
    panelGeo,
    new THREE.MeshBasicMaterial({ color: 0x6c8899, side: THREE.DoubleSide })
  );
  coolFill.position.set(-6, -2, 4);
  coolFill.lookAt(0, 0, 0);
  envScene.add(coolFill);

  const envRT = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return envRT.texture;
}

async function initFlywheelScene() {
  const stage = document.getElementById('fess-stage');
  const host = document.getElementById('fess-canvas-host');
  const fallback = document.getElementById('fess-fallback');
  const resetBtn = document.getElementById('fess-reset-btn');

  if (!stage || !host) return;

  if (!hasWebGLSupport()) {
    showFallback(host, fallback);
    return;
  }

  let THREE;
  try {
    THREE = await import('three');
  } catch {
    // Graceful fallback if offline or CDN unreachable
    showFallback(host, fallback);
    return;
  }

  const isMobile = window.innerWidth < 768;
  const radialSegs = isMobile ? 40 : 64;

  // Renderer
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !isMobile,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch {
    showFallback(host, fallback);
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 1.85));
  renderer.setSize(host.clientWidth, host.clientHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  host.appendChild(renderer.domElement);

  // Scene & Camera
  const scene = new THREE.Scene();
  scene.environment = buildStudioEnvironment(THREE, renderer);

  const camera = new THREE.PerspectiveCamera(
    38,
    host.clientWidth / Math.max(host.clientHeight, 1),
    0.1,
    50
  );
  camera.position.set(0, 0.2, isMobile ? 6.4 : 5.6);

  // Lighting Rig
  const keyLight = new THREE.DirectionalLight(0xf4f8ff, 2.1);
  keyLight.position.set(4, 6, 5);
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0x88a8bd, 0.9);
  fillLight.position.set(-5, -2, 3);
  scene.add(fillLight);

  const limePointLight = new THREE.PointLight(0xc8ff00, 4.5, 9, 1.8);
  limePointLight.position.set(0, 0.35, 1.4);
  scene.add(limePointLight);

  // Materials
  const steelRotorMat = new THREE.MeshStandardMaterial({
    color: 0xb8c3cc,
    metalness: 0.92,
    roughness: 0.24,
  });

  const darkAlloyMat = new THREE.MeshStandardMaterial({
    color: 0x20272e,
    metalness: 0.85,
    roughness: 0.42,
  });

  const statorIronMat = new THREE.MeshStandardMaterial({
    color: 0x151a20,
    metalness: 0.78,
    roughness: 0.48,
  });

  const copperCoilMat = new THREE.MeshStandardMaterial({
    color: 0xb87333,
    metalness: 0.88,
    roughness: 0.32,
  });

  const neonLimeMat = new THREE.MeshStandardMaterial({
    color: 0xc8ff00,
    emissive: 0xc8ff00,
    emissiveIntensity: 1.8,
    roughness: 0.2,
    metalness: 0.1,
  });

  const energyRingMat = new THREE.MeshBasicMaterial({
    color: 0xc8ff00,
    transparent: true,
    opacity: 0.72,
  });

  // Root Assembly (rotates with user drag)
  const fessGroup = new THREE.Group();
  const defaultRotX = 0.56;
  const defaultRotY = -0.24;
  fessGroup.rotation.set(defaultRotX, defaultRotY, -0.1);
  scene.add(fessGroup);

  // ------------------------------------------------------------------
  // A. SPINNING RIM-TYPE FLYWHEEL ROTOR (Lathe-turned steel cross-section)
  // ------------------------------------------------------------------
  const rotorGroup = new THREE.Group();
  fessGroup.add(rotorGroup);

  // Cross-section profile of a heavy rim-type steel flywheel
  const profilePoints = [
    new THREE.Vector2(0.22, -0.28),
    new THREE.Vector2(0.46, -0.28),
    new THREE.Vector2(0.50, -0.11),
    new THREE.Vector2(1.06, -0.11),
    new THREE.Vector2(1.12, -0.34),
    new THREE.Vector2(1.48, -0.34),
    new THREE.Vector2(1.54, -0.27),
    new THREE.Vector2(1.54, 0.27),
    new THREE.Vector2(1.48, 0.34),
    new THREE.Vector2(1.12, 0.34),
    new THREE.Vector2(1.06, 0.11),
    new THREE.Vector2(0.50, 0.11),
    new THREE.Vector2(0.46, 0.28),
    new THREE.Vector2(0.22, 0.28),
    new THREE.Vector2(0.22, -0.28),
  ];

  const flywheelGeo = new THREE.LatheGeometry(profilePoints, radialSegs);
  const flywheelMesh = new THREE.Mesh(flywheelGeo, steelRotorMat);
  rotorGroup.add(flywheelMesh);

  // 6 Machined Radial Web Ribs (makes rotational speed clearly legible)
  const ribGeo = new THREE.BoxGeometry(0.62, 0.29, 0.085);
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const rib = new THREE.Mesh(ribGeo, darkAlloyMat);
    rib.position.set(Math.cos(angle) * 0.78, 0, Math.sin(angle) * 0.78);
    rib.rotation.y = -angle;
    rotorGroup.add(rib);

    // Subtle neon balance-index markers on the upper rim
    const marker = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.025, 0.045),
      neonLimeMat
    );
    marker.position.set(Math.cos(angle) * 1.32, 0.352, Math.sin(angle) * 1.32);
    marker.rotation.y = -angle;
    rotorGroup.add(marker);
  }

  // Central Hardened Steel Drive Shaft
  const shaftMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21, 0.21, 1.38, 28),
    steelRotorMat
  );
  rotorGroup.add(shaftMesh);

  // Top & Bottom Shaft End Caps
  const capGeo = new THREE.CylinderGeometry(0.14, 0.19, 0.12, 24);
  const topCap = new THREE.Mesh(capGeo, darkAlloyMat);
  topCap.position.y = 0.74;
  rotorGroup.add(topCap);

  const bottomCap = new THREE.Mesh(capGeo, darkAlloyMat);
  bottomCap.position.y = -0.74;
  bottomCap.rotation.x = Math.PI;
  rotorGroup.add(bottomCap);

  // Glowing Magnetic Bearing Levitation Rings around shaft
  const bearingGeo = new THREE.TorusGeometry(0.26, 0.024, 14, 36);
  const upperBearing = new THREE.Mesh(bearingGeo, neonLimeMat);
  upperBearing.rotation.x = Math.PI / 2;
  upperBearing.position.y = 0.44;
  rotorGroup.add(upperBearing);

  const lowerBearing = new THREE.Mesh(bearingGeo, neonLimeMat);
  lowerBearing.rotation.x = Math.PI / 2;
  lowerBearing.position.y = -0.44;
  rotorGroup.add(lowerBearing);

  // ------------------------------------------------------------------
  // B. STATIONARY STATOR RING, COPPER POLES & CONTAINMENT FRAME
  // ------------------------------------------------------------------
  const statorGroup = new THREE.Group();
  fessGroup.add(statorGroup);

  // Outer Machined Stator Housing Ring
  const outerRingGeo = new THREE.TorusGeometry(1.88, 0.11, 16, radialSegs);
  const outerRingTop = new THREE.Mesh(outerRingGeo, statorIronMat);
  outerRingTop.rotation.x = Math.PI / 2;
  outerRingTop.position.y = 0.24;
  statorGroup.add(outerRingTop);

  const outerRingBottom = new THREE.Mesh(outerRingGeo, statorIronMat);
  outerRingBottom.rotation.x = Math.PI / 2;
  outerRingBottom.position.y = -0.24;
  statorGroup.add(outerRingBottom);

  // 8 Electromagnetic Stator Poles with Copper Windings
  const poleCoreGeo = new THREE.BoxGeometry(0.22, 0.56, 0.24);
  const coilGeo = new THREE.BoxGeometry(0.16, 0.42, 0.31);
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const poleHolder = new THREE.Group();
    poleHolder.position.set(Math.cos(angle) * 1.78, 0, Math.sin(angle) * 1.78);
    poleHolder.rotation.y = -angle;

    const core = new THREE.Mesh(poleCoreGeo, darkAlloyMat);
    const coil = new THREE.Mesh(coilGeo, copperCoilMat);
    coil.position.x = -0.05;

    poleHolder.add(core, coil);
    statorGroup.add(poleHolder);
  }

  // Glowing Neon Air-Gap Energy Rings
  const airGapRingGeo = new THREE.TorusGeometry(1.62, 0.016, 12, radialSegs);
  const airGapRingUpper = new THREE.Mesh(airGapRingGeo, energyRingMat);
  airGapRingUpper.rotation.x = Math.PI / 2;
  airGapRingUpper.position.y = 0.29;
  statorGroup.add(airGapRingUpper);

  const airGapRingLower = new THREE.Mesh(airGapRingGeo, energyRingMat);
  airGapRingLower.rotation.x = Math.PI / 2;
  airGapRingLower.position.y = -0.29;
  statorGroup.add(airGapRingLower);

  // ------------------------------------------------------------------
  // C. ORBITAL ENERGY-FLUX PARTICLES (Charging visual signature)
  // ------------------------------------------------------------------
  const particleCount = isMobile ? 72 : 120;
  const particlePositions = new Float32Array(particleCount * 3);

  for (let i = 0; i < particleCount; i++) {
    const theta = (i / particleCount) * Math.PI * 2;
    const radius = 1.6 + (Math.random() - 0.5) * 0.18;
    const y = (Math.random() - 0.5) * 0.58;
    particlePositions[i * 3] = Math.cos(theta) * radius;
    particlePositions[i * 3 + 1] = y;
    particlePositions[i * 3 + 2] = Math.sin(theta) * radius;
  }

  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));

  const particleMat = new THREE.PointsMaterial({
    color: 0xc8ff00,
    size: isMobile ? 0.055 : 0.045,
    transparent: true,
    opacity: 0.85,
  });

  const fluxParticles = new THREE.Points(particleGeo, particleMat);
  fessGroup.add(fluxParticles);

  // ------------------------------------------------------------------
  // D. POINTER DRAG INTERACTION WITH SMOOTH INERTIA
  // ------------------------------------------------------------------
  let isDragging = false;
  let prevX = 0;
  let prevY = 0;
  let targetRotX = defaultRotX;
  let targetRotY = defaultRotY;

  host.addEventListener('pointerdown', (e) => {
    isDragging = true;
    prevX = e.clientX;
    prevY = e.clientY;
    host.setPointerCapture(e.pointerId);
  });

  host.addEventListener('pointermove', (e) => {
    if (!isDragging) return;
    const dx = e.clientX - prevX;
    const dy = e.clientY - prevY;
    prevX = e.clientX;
    prevY = e.clientY;

    targetRotY += dx * 0.0085;
    targetRotX = Math.max(-1.15, Math.min(1.35, targetRotX + dy * 0.0085));
  });

  const endDrag = () => {
    isDragging = false;
  };
  host.addEventListener('pointerup', endDrag);
  host.addEventListener('pointercancel', endDrag);

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      targetRotX = defaultRotX;
      targetRotY = defaultRotY;
    });
  }

  // Responsive Resize Observer
  const resizeScene = () => {
    const width = host.clientWidth;
    const height = Math.max(host.clientHeight, 1);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
  };

  if ('ResizeObserver' in window) {
    new ResizeObserver(resizeScene).observe(host);
  } else {
    window.addEventListener('resize', resizeScene);
  }

  // Pause rendering when hero is scrolled out of view (mobile battery optimization)
  let isStageVisible = true;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(
      (entries) => {
        isStageVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    ).observe(stage);
  }

  // Animation Loop
  const clock = new THREE.Clock();

  function animate() {
    window.requestAnimationFrame(animate);
    if (!isStageVisible || document.hidden) {
      clock.getDelta();
      return;
    }

    const delta = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;

    // Spin rotor automatically (respects reduced motion)
    const spinRate = prefersReducedMotion ? 0.35 : 3.2;
    rotorGroup.rotation.y += delta * spinRate;
    fluxParticles.rotation.y -= delta * (prefersReducedMotion ? 0.15 : 1.15);

    // Subtle charging pulse on neon energy rings & light
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 2.8);
    energyRingMat.opacity = 0.45 + pulse * 0.45;
    limePointLight.intensity = 3.6 + pulse * 1.8;

    // Gentle idle precession when not dragging
    const idleOffsetY = isDragging || prefersReducedMotion ? 0 : Math.sin(elapsed * 0.45) * 0.08;
    fessGroup.rotation.x += (targetRotX - fessGroup.rotation.x) * 0.085;
    fessGroup.rotation.y += (targetRotY + idleOffsetY - fessGroup.rotation.y) * 0.085;

    renderer.render(scene, camera);
  }

  animate();
}

/* ==================== BOOTSTRAP ==================== */
document.addEventListener('DOMContentLoaded', () => {
  initNavigation();
  initScrollReveals();
  initUtilities();
  initFlywheelScene();
});