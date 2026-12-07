/* =====================================================================
   主程序：渲染循环、相机与漫游、昼夜过渡、巡览、交互与 UI
   ===================================================================== */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { LANDMARKS, LANDMARK_BY_ID, VIEWS } from './config.js';
import { createMaterials } from './materials.js';
import { createSky } from './sky.js';
import { createArchitecture } from './architecture.js';
import { createWorld } from './world.js';
import { createCityContext } from './context.js';

/* ============================ 渲染器 ============================ */
const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xc98f66, 0.0015);

const camera = new THREE.PerspectiveCamera(43, innerWidth / innerHeight, 0.4, 5000);
camera.position.fromArray(VIEWS.overview.pos);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.fromArray(VIEWS.overview.target);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.rotateSpeed = 0.75;
controls.zoomSpeed = 0.85;
controls.panSpeed = 0.8;
controls.minDistance = 4;
controls.maxDistance = 460;
controls.minPolarAngle = 0.12;
controls.maxPolarAngle = Math.PI * 0.493;
controls.update();

/* ============================ 场景内容 ============================ */
const { mats, T, windowMats } = createMaterials(renderer);
const sky = createSky({ scene, renderer });
const arch = createArchitecture({ scene, mats });
const world = createWorld({ scene, mats });
const city = createCityContext({ scene, mats });
const pickables = [...arch.pickables, ...world.pickables];

/* ============================ 昼夜预设 ============================ */
const C = h => new THREE.Color(h);
const PRESETS = {
  day: {
    sunDir: new THREE.Vector3(-0.3, 0.86, 0.4).normalize(),
    sunColor: C(0xfff4e0), sunI: 3.5,
    moonDir: new THREE.Vector3(0.6, 0.5, -0.5).normalize(), moonColor: C(0xbccdf0), moonI: 0,
    top: C(0x3c74b8), mid: C(0x86b4e4), horizon: C(0xdae7f0), glow: 0.4, night: 0, stars: 0, haze: 0.2,
    hemiSky: C(0xc4d9ef), hemiGround: C(0x8b7a5c), hemiI: 0.9, ambientI: 0.4,
    fog: C(0xccd8e4), fogD: 0.00105, exposure: 0.9,
    lamps: 0, windows: 0,
  },
  dusk: {
    sunDir: new THREE.Vector3(-0.9, 0.155, 0.42).normalize(),
    sunColor: C(0xffa763), sunI: 3.3,
    moonDir: new THREE.Vector3(0.62, 0.52, -0.55).normalize(), moonColor: C(0xcfe0ff), moonI: 0,
    top: C(0x1a2348), mid: C(0x9a5566), horizon: C(0xffa256), glow: 1.2, night: 0, stars: 0.05, haze: 0.6,
    hemiSky: C(0x9aa8bd), hemiGround: C(0x6b4a30), hemiI: 0.85, ambientI: 0.45,
    fog: C(0xc08a63), fogD: 0.0017, exposure: 1.0,
    lamps: 0.22, windows: 0.3,
  },
  night: {
    sunDir: new THREE.Vector3(0.62, 0.56, -0.55).normalize(),
    sunColor: C(0x9db4de), sunI: 0.55,
    moonDir: new THREE.Vector3(0.62, 0.56, -0.55).normalize(), moonColor: C(0xe2eaff), moonI: 0,
    top: C(0x05080f), mid: C(0x0a1120), horizon: C(0x15233c), glow: 0.18, night: 1, stars: 1, haze: 0.16,
    hemiSky: C(0x2c3d60), hemiGround: C(0x0d1116), hemiI: 0.55, ambientI: 0.26,
    fog: C(0x101827), fogD: 0.00145, exposure: 1.25,
    lamps: 1, windows: 1,
  },
};

const st = {
  sunDir: new THREE.Vector3(), sunColor: new THREE.Color(), sunI: 0,
  moonDir: new THREE.Vector3(), moonColor: new THREE.Color(), moonI: 0,
  top: new THREE.Color(), mid: new THREE.Color(), horizon: new THREE.Color(), glow: 0, night: 0, stars: 0, haze: 0,
  hemiSky: new THREE.Color(), hemiGround: new THREE.Color(), hemiI: 0, ambientI: 0,
  fog: new THREE.Color(), fogD: 0, exposure: 1, lamps: 0, windows: 0,
};
const NUM = ['sunI', 'moonI', 'glow', 'night', 'stars', 'haze', 'hemiI', 'ambientI', 'fogD', 'exposure', 'lamps', 'windows'];
const COL = ['sunColor', 'moonColor', 'top', 'mid', 'horizon', 'hemiSky', 'hemiGround', 'fog'];

let target = PRESETS.dusk;
function copyPreset(p) {
  st.sunDir.copy(p.sunDir);
  st.moonDir.copy(p.moonDir);
  COL.forEach(k => st[k].copy(p[k]));
  NUM.forEach(k => { st[k] = p[k]; });
}
copyPreset(PRESETS.dusk);

function lerpToTarget(k) {
  const p = target;
  st.sunDir.lerp(p.sunDir, k).normalize();
  st.moonDir.lerp(p.moonDir, k).normalize();
  COL.forEach(c => st[c].lerp(p[c], k));
  NUM.forEach(n => { st[n] += (p[n] - st[n]) * k; });
}

function applyState() {
  sky.apply(st);
  scene.fog.color.copy(st.fog);
  scene.fog.density = st.fogD;
  renderer.toneMappingExposure = st.exposure;

  mats.win.emissiveIntensity = st.windows * 0.62;
  mats.window.emissiveIntensity = st.windows * 0.5;
  mats.windowCool.emissiveIntensity = st.windows * 0.45;
  mats.lampGlass.emissiveIntensity = 0.1 + st.lamps * 2.6;
  mats.mosaic.emissiveIntensity = 0.28 + st.night * 0.5;
  mats.arcadeGlow.emissiveIntensity = 0.02 + st.night * 0.55;
  // 钟楼在夜里被泛光灯打亮
  mats.brick.emissive.setHex(0xff9d55);
  mats.brick.emissiveIntensity = st.night * 0.14;
  world.setNight(st.lamps);
}

let envTimer = 0;
function scheduleEnvRefresh() {
  clearTimeout(envTimer);
  envTimer = setTimeout(() => sky.refreshEnv(), 1400);
}

/* ============================ 相机运动 ============================ */
const fly = {
  active: false, t: 0, dur: 1.8,
  fromPos: new THREE.Vector3(), fromTarget: new THREE.Vector3(),
  toPos: new THREE.Vector3(), toTarget: new THREE.Vector3(),
};
function flyTo(view, dur = 1.8) {
  fly.fromPos.copy(camera.position);
  fly.fromTarget.copy(controls.target);
  fly.toPos.fromArray(view.pos);
  fly.toTarget.fromArray(view.target);
  fly.t = 0; fly.dur = dur; fly.active = true;
}
const easeInOut = k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

/* ============================ UI ============================ */
const el = id => document.getElementById(id);
const card = el('card');
const cardTitle = el('cardTitle'), cardEn = el('cardEn'), cardText = el('cardText'), cardTags = el('cardTags');
const caption = el('caption'), capTitle = el('capTitle'), capEn = el('capEn');
const lmNav = el('landmarks');

LANDMARKS.forEach((l, i) => {
  const d = document.createElement('div');
  d.className = 'lm';
  d.dataset.id = l.id;
  d.innerHTML = `<i>${String(i + 1).padStart(2, '0')}</i><span>${l.title}</span>`;
  d.onclick = () => selectLandmark(l.id, true);
  lmNav.appendChild(d);
});

function selectLandmark(id, doFly = false) {
  const lm = LANDMARK_BY_ID[id];
  if (!lm) return;
  cardTitle.textContent = lm.title;
  cardEn.textContent = lm.en;
  cardText.textContent = lm.text;
  cardTags.innerHTML = lm.tags.map(t => `<span class="tag">${t}</span>`).join('');
  card.classList.add('show');
  document.querySelectorAll('.lm').forEach(n => n.classList.toggle('on', n.dataset.id === id));
  if (doFly && lm.view) {
    stopTour();
    flyTo(VIEWS[lm.view], 2.0);
  }
}
el('cardClose').onclick = () => {
  card.classList.remove('show');
  document.querySelectorAll('.lm').forEach(n => n.classList.remove('on'));
};

/* 时间预设 */
document.querySelectorAll('#timeSeg button').forEach(b => {
  b.onclick = () => {
    document.querySelectorAll('#timeSeg button').forEach(x => x.classList.toggle('on', x === b));
    target = PRESETS[b.dataset.time];
    scheduleEnvRefresh();
  };
});

/* 漫游 */
let walk = false, yaw = -Math.PI / 2, pitch = 0.02, headBob = 0;
const keys = Object.create(null);
const btnWalk = el('btnWalk');
function enterWalk() {
  if (!renderer.domElement.requestPointerLock) return;
  walk = true;
  fly.active = false;
  stopTour();
  controls.enabled = false;
  camera.position.set(-42, 1.68, 6);
  yaw = -Math.PI / 2;
  pitch = 0.03;
  headBob = 0;
  document.body.classList.add('walking');
  btnWalk.classList.add('on');
  btnWalk.innerHTML = '<span class="ic">⌖</span>退出漫游';
  renderer.domElement.requestPointerLock?.();
}
function exitWalk() {
  if (!walk) return;
  walk = false;
  document.body.classList.remove('walking');
  controls.enabled = true;
  btnWalk.classList.remove('on');
  btnWalk.innerHTML = '<span class="ic">⌖</span>漫游模式';
  if (document.pointerLockElement) document.exitPointerLock();
  flyTo(VIEWS.overview, 1.5);
}
btnWalk.onclick = () => (walk ? exitWalk() : enterWalk());

document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement && walk) exitWalk();
});
document.addEventListener('mousemove', e => {
  if (!walk || !document.pointerLockElement) return;
  yaw -= e.movementX * 0.0022;
  pitch -= e.movementY * 0.0022;
  pitch = Math.max(-1.3, Math.min(1.3, pitch));
});
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'Escape') exitWalk();
  if (walk && ['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) e.preventDefault();
  if (e.code === 'Digit1') document.querySelector('#timeSeg button[data-time="day"]').click();
  if (e.code === 'Digit2') document.querySelector('#timeSeg button[data-time="dusk"]').click();
  if (e.code === 'Digit3') document.querySelector('#timeSeg button[data-time="night"]').click();
});
addEventListener('keyup', e => { keys[e.code] = false; });

/* 巡览 */
const TOUR = ['overview', 'basilica', 'campanile', 'doge', 'columns', 'molo', 'florian', 'procure', 'napoleon']
  .map(v => {
    const lm = LANDMARKS.find(l => l.view === v) || LANDMARKS[0];
    return { view: v, title: lm.title, en: lm.en };
  });
const tour = { on: false, idx: -1, t: 0, phase: 0 };
const btnTour = el('btnTour');

function showCaption(title, en) {
  capTitle.textContent = title;
  capEn.textContent = en;
  caption.classList.add('show');
}
function hideCaption() { caption.classList.remove('show'); }

function tourShot(i) {
  tour.idx = (i + TOUR.length) % TOUR.length;
  const s = TOUR[tour.idx];
  flyTo(VIEWS[s.view], 8.0);
  showCaption(s.title, s.en);
  tour.t = 0;
  tour.phase = 0;
}
function startTour() {
  tour.on = true;
  btnTour.classList.add('on');
  btnTour.innerHTML = '<span class="ic">❚❚</span>停止巡览';
  exitWalk();
  tourShot(0);
}
function stopTour() {
  if (!tour.on) return;
  tour.on = false;
  hideCaption();
  btnTour.classList.remove('on');
  btnTour.innerHTML = '<span class="ic">▶</span>自动巡览';
}
btnTour.onclick = () => (tour.on ? stopTour() : startTour());

/* 涨潮 */
let flood = false;
const btnFlood = el('btnFlood');
btnFlood.onclick = () => {
  flood = !flood;
  btnFlood.classList.toggle('on', flood);
};

/* 鸟瞰 */
el('btnAerial').onclick = () => {
  stopTour();
  flyTo(VIEWS.aerial, 2.4);
};

/* 重置 */
el('btnReset').onclick = () => {
  stopTour();
  exitWalk();
  card.classList.remove('show');
  document.querySelectorAll('.lm').forEach(n => n.classList.remove('on'));
  flyTo(VIEWS.overview, 1.6);
};

/* ============================ 点击拾取 ============================ */
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downPoint = null;

renderer.domElement.addEventListener('pointerdown', e => {
  downPoint = [e.clientX, e.clientY];
  if (tour.on) stopTour();
});
renderer.domElement.addEventListener('wheel', () => { if (tour.on) stopTour(); }, { passive: true });
renderer.domElement.addEventListener('pointerup', e => {
  if (!downPoint) return;
  const dx = e.clientX - downPoint[0], dy = e.clientY - downPoint[1];
  downPoint = null;
  if (walk || dx * dx + dy * dy > 36) return;
  pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(pickables, true);
  if (!hits.length) return;
  let o = hits[0].object;
  while (o && !o.userData.landmark) o = o.parent;
  if (o) selectLandmark(o.userData.landmark, false);
});

/* ============================ 自适应 ============================ */
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

/* ============================ 主循环 ============================ */
const clock = new THREE.Clock();
let frames = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  // 昼夜参数平滑过渡
  lerpToTarget(1 - Math.exp(-dt * 2.1));
  applyState();
  sky.tick(t);
  world.update(t, dt, { flood });
  controls.enabled = !walk && !tour.on;

  // 相机飞行
  if (fly.active) {
    fly.t += dt;
    const k = Math.min(1, fly.t / fly.dur);
    const e = easeInOut(k);
    camera.position.lerpVectors(fly.fromPos, fly.toPos, e);
    controls.target.lerpVectors(fly.fromTarget, fly.toTarget, e);
    camera.lookAt(controls.target);
    if (k >= 1) fly.active = false;
  } else if (walk) {
    const sp = (keys.ShiftLeft || keys.ShiftRight ? 9 : 3.6) * dt;
    const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const mv = new THREE.Vector3();
    if (keys.KeyW) mv.add(fwd);
    if (keys.KeyS) mv.sub(fwd);
    if (keys.KeyD) mv.add(right);
    if (keys.KeyA) mv.sub(right);
    if (mv.lengthSq() > 0) {
      mv.normalize().multiplyScalar(sp);
      camera.position.add(mv);
      headBob += sp * 2.4;
    }
    camera.position.x = THREE.MathUtils.clamp(camera.position.x, -84, 178);
    camera.position.z = THREE.MathUtils.clamp(camera.position.z, -37, 111);
    camera.position.y = 1.66 + Math.sin(headBob) * 0.026;
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
  } else if (tour.on) {
    // 巡览节奏
    tour.t += dt;
    if (tour.phase === 0 && tour.t > 8.3) { tour.phase = 1; tour.t = 0; hideCaption(); }
    else if (tour.phase === 1 && tour.t > 1.0) tourShot(tour.idx + 1);
  } else {
    controls.update();
  }

  renderer.render(scene, camera);

  if (++frames === 3) el('loading').classList.add('hide');
}
animate();

/* 调试接口（便于截图/检查） */
window.__sm = {
  THREE, scene, camera, renderer, controls, sky, world, arch, city, mats,
  setPreset(name) {
    target = PRESETS[name];
    document.querySelectorAll('#timeSeg button').forEach(x => x.classList.toggle('on', x.dataset.time === name));
    scheduleEnvRefresh();
  },
  snapPreset(name) {
    target = PRESETS[name];
    copyPreset(PRESETS[name]);
    applyState();
    sky.refreshEnv();
    document.querySelectorAll('#timeSeg button').forEach(x => x.classList.toggle('on', x.dataset.time === name));
  },
  jumpTo(view) {
    camera.position.fromArray(VIEWS[view].pos);
    controls.target.fromArray(VIEWS[view].target);
    controls.update();
    fly.active = false;
  },
  setFlood(v) { flood = v; btnFlood.classList.toggle('on', v); },
  snapFlood(v) {
    flood = v;
    btnFlood.classList.toggle('on', v);
    world.flood.position.y = v ? 0.13 : -0.9;
    world.floodMat.opacity = v ? 0.72 : 0;
    world.flood.visible = v;
    mats.paving.roughness = v ? 0.16 : 0.88;
    mats.paving.metalness = v ? 0.3 : 0.02;
  },
  selectLandmark,
  state: st,
  presetNames: Object.keys(PRESETS),
};
