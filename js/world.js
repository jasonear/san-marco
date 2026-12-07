/* =====================================================================
   场景环境：地面铺装、小广场、码头、潟湖、灯柱、花神咖啡馆、
   石柱、贡多拉、人群、鸽子、远景圣乔治岛、涨潮水面
   ===================================================================== */
import * as THREE from 'three';
import { P, northZ, southZ, PALACE } from './config.js';

const TAU = Math.PI * 2;

/* 水面波纹法线贴图（可平铺） */
function waterNormalTexture() {
  const S = 256;
  const H = (x, y) => {
    const u = (x / S) * TAU, v = (y / S) * TAU;
    return Math.sin(u * 3 + v * 2) * 0.5
      + Math.sin(u * 7 - v * 5) * 0.25
      + Math.sin(u * 2 - v * 9) * 0.16
      + Math.sin(u * 11 + v * 3) * 0.09;
  };
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = (H(x + 1, y) - H(x - 1, y)) * 0.5;
      const dy = (H(x, y + 1) - H(x, y - 1)) * 0.5;
      let nx = -dx * 1.6, ny = -dy * 1.6, nz = 1;
      const l = Math.hypot(nx, ny, nz);
      nx /= l; ny /= l; nz /= l;
      const i = (y * S + x) * 4;
      img.data[i] = (nx * 0.5 + 0.5) * 255;
      img.data[i + 1] = (ny * 0.5 + 0.5) * 255;
      img.data[i + 2] = (nz * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

export function createWorld({ scene, mats }) {
  const root = new THREE.Group();
  root.name = 'world';
  scene.add(root);

  const pickables = [];
  const lampLights = [];
  const uplights = [];
  const animated = [];      // 每帧更新回调
  const tag = (obj, id) => { obj.userData.landmark = id; pickables.push(obj); return obj; };

  const box = (w, h, d, mat, x, y, z, ry = 0, parent = root) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); m.rotation.y = ry;
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m); return m;
  };
  const cyl = (rt, rb, h, seg, mat, x, y, z, parent = root) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
    parent.add(m); return m;
  };

  /* ============================ 地面 ============================ */
  // 广场地面只覆盖广场本体（与外围街区地面不重叠，避免共面闪烁）
  const groundW = 296, groundD = 182;          // x: -104…192, z: -68…114
  if (mats.paving.map) {
    mats.paving.map.repeat.set(groundW / 24, groundD / 24);
    mats.paving.map.offset.set(0.31, 0.17);
  }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(groundW, groundD), mats.paving);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(44, 0, 23);
  ground.receiveShadow = true;
  const groundGroup = tag(new THREE.Group(), 'piazza');
  groundGroup.add(ground);
  root.add(groundGroup);

  // 广场中轴的石材条带（强化透视）
  const axisMat = new THREE.MeshStandardMaterial({
    color: 0xbdb5a2,
    roughness: 0.85,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const axis = new THREE.Mesh(new THREE.PlaneGeometry(172, 1.1), axisMat);
  axis.rotation.x = -Math.PI / 2;
  axis.position.set(0, 0.04, 0);
  axis.receiveShadow = true;
  groundGroup.add(axis);

  /* ============================ 码头 ============================ */
  const molo = tag(new THREE.Group(), 'molo');
  root.add(molo);
  // 岸墙
  box(1500, 0.75, 1.8, mats.istrian, 0, 0.37, 113.6, 0, molo);
  box(1500, 0.16, 2.6, mats.whiteStone, 0, 0.03, 112.4, 0, molo);
  // 台阶
  for (let i = 0; i < 3; i++) {
    box(26, 0.2, 1.1, mats.istrian, 108, 0.1 + i * 0.0, 112.9 - i * 1.1, 0, molo);
  }
  // 系船桩
  const poles = [];
  [[22, 118.5], [30, 119.2], [52, 118.2], [60, 119.4], [88, 118.6], [96, 119.0], [128, 118.8]].forEach(([x, z], i) => {
    poles.push({ x, y: 1.4, z, ry: i * 0.7 });
  });
  const poleGeo = new THREE.CylinderGeometry(0.13, 0.16, 3.6, 8);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b3026, roughness: 0.95 });
  const poleIM = new THREE.InstancedMesh(poleGeo, poleMat, poles.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  poles.forEach((p, i) => {
    e.set(0.05, p.ry, 0.04);
    q.setFromEuler(e);
    m4.compose(new THREE.Vector3(p.x, p.y, p.z), q, new THREE.Vector3(1, 1, 1));
    poleIM.setMatrixAt(i, m4);
  });
  poleIM.castShadow = true;
  molo.add(poleIM);

  /* ============================ 水面 ============================ */
  const waterNormal = waterNormalTexture();
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x0d211d,
    roughness: 0.13,
    metalness: 0.5,
    envMapIntensity: 1.25,
    normalMap: waterNormal,
    normalScale: new THREE.Vector2(0.3, 0.3),
  });
  waterMat.normalMap = waterNormal.clone();
  waterMat.normalMap.needsUpdate = true;
  waterMat.normalMap.wrapS = waterMat.normalMap.wrapT = THREE.RepeatWrapping;
  waterMat.normalMap.repeat.set(320, 140);
  waterMat.normalMap.colorSpace = THREE.NoColorSpace;

  const lagoon = new THREE.Mesh(new THREE.PlaneGeometry(2600, 1100), waterMat);
  lagoon.rotation.x = -Math.PI / 2;
  lagoon.position.set(0, -0.55, 114 + 550);
  lagoon.receiveShadow = false;
  root.add(lagoon);

  // 涨潮水面（覆盖广场）
  const floodNormal = waterNormal.clone();
  floodNormal.needsUpdate = true;
  floodNormal.wrapS = floodNormal.wrapT = THREE.RepeatWrapping;
  floodNormal.repeat.set(60, 45);
  floodNormal.colorSpace = THREE.NoColorSpace;
  const floodMat = new THREE.MeshStandardMaterial({
    color: 0x14332c,
    roughness: 0.04,
    metalness: 0.62,
    envMapIntensity: 2.1,
    normalMap: floodNormal,
    normalScale: new THREE.Vector2(0.22, 0.22),
    transparent: true,
    opacity: 0,
  });
  const flood = new THREE.Mesh(new THREE.PlaneGeometry(260, 200), floodMat);
  flood.rotation.x = -Math.PI / 2;
  flood.position.set(4, -0.9, 24);
  flood.visible = false;
  root.add(flood);

  /* ============================ 岸边贡多拉 ============================ */
  function makeGondola(px, pz, ry, phase) {
    const g = new THREE.Group();
    const hullGeo = new THREE.SphereGeometry(1, 20, 12);
    const hull = new THREE.Mesh(hullGeo, mats.darkWood);
    hull.scale.set(0.68, 0.42, 5.2);
    hull.castShadow = true;
    g.add(hull);
    // 黑色船身外壳
    const shell = new THREE.Mesh(hullGeo, mats.iron);
    shell.scale.set(0.72, 0.3, 5.3);
    shell.position.y = 0.06;
    g.add(shell);
    // 红色座垫
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.25, 1.6), mats.cushion);
    seat.position.set(0, 0.36, -0.5);
    g.add(seat);
    // 船头铁饰（ferro）
    const ferro = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.95, 0.5), mats.gold);
    ferro.position.set(0, 0.45, 4.4);
    g.add(ferro);
    g.position.set(px, -0.25, pz);
    g.rotation.y = ry;
    root.add(g);
    animated.push(t => {
      g.position.y = -0.25 + Math.sin(t * 0.8 + phase) * 0.055;
      g.rotation.z = Math.sin(t * 0.62 + phase) * 0.022;
      g.rotation.x = Math.sin(t * 0.51 + phase * 1.7) * 0.012;
    });
    return g;
  }
  makeGondola(24, 119.5, 0.06, 0);
  makeGondola(34, 120.2, -0.05, 1.4);
  makeGondola(56, 119.8, 0.09, 2.9);
  makeGondola(92, 120.5, -0.02, 4.1);

  /* 水上巴士 + 小船 */
  (function boats() {
    const vap = new THREE.Group();
    box(17, 2.4, 4.2, mats.whiteStone, 0, 0.6, 0, 0, vap);
    box(16, 1.1, 4.0, mats.window, 0, 2.3, 0, 0, vap);
    box(17.6, 0.3, 4.6, mats.darkStone, 0, 2.9, 0, 0, vap);
    vap.position.set(150, -0.4, 160);
    vap.rotation.y = 1.1;
    root.add(vap);
    animated.push(t => { vap.position.y = -0.4 + Math.sin(t * 0.5) * 0.05; });

    for (let i = 0; i < 3; i++) {
      const b = new THREE.Group();
      box(5.5, 0.9, 1.9, mats.whiteStone, 0, 0.2, 0, 0, b);
      const mast = cyl(0.06, 0.06, 3.4, 6, mats.iron, 0, 2, 0, b);
      b.position.set(-70 + i * 55, -0.45, 210 + i * 40);
      b.rotation.y = i * 1.7;
      root.add(b);
      animated.push(t => { b.position.y = -0.45 + Math.sin(t * 0.6 + i) * 0.04; });
    }
  })();

  /* ============================ 两根石柱 ============================ */
  const columns = tag(new THREE.Group(), 'columns');
  root.add(columns);
  const granite = new THREE.MeshStandardMaterial({ color: 0x9d8f88, roughness: 0.55, metalness: 0.05 });
  function buildColumn(x, z, lion) {
    const g = new THREE.Group();
    box(3.4, 0.9, 3.4, mats.istrian, 0, 0.45, 0, 0, g);
    box(2.6, 1.5, 2.6, mats.istrianWarm, 0, 1.65, 0, 0, g);
    // 柱础
    box(2.2, 0.5, 2.2, granite, 0, 2.55, 0, 0, g);
    cyl(0.66, 0.8, 10.2, 20, granite, 0, 8.0, 0, g);
    // 柱头
    box(1.7, 0.45, 1.7, mats.istrianWarm, 0, 13.4, 0, 0, g);
    box(1.1, 1.1, 1.1, mats.istrianWarm, 0, 14.15, 0, 0, g);
    if (lion) {
      const lg = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 1.3), mats.bronze);
      body.position.y = 0.48; lg.add(body);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.5), mats.bronze);
      head.position.set(0, 0.95, 0.55); lg.add(head);
      for (let s = -1; s <= 1; s += 2) {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.9, 0.62), mats.bronze);
        wing.position.set(s * 0.12, 0.95, -0.28);
        wing.rotation.x = 0.5; wing.rotation.z = -0.2 * s;
        lg.add(wing);
      }
      lg.traverse(o => { if (o.isMesh) o.castShadow = true; });
      lg.position.y = 14.4;
      g.add(lg);
    } else {
      // 圣托达洛：立像
      const s = new THREE.Group();
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 1.9, 8), mats.bronze);
      b.position.y = 0.95; s.add(b);
      const hd = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), mats.bronze);
      hd.position.y = 2.0; s.add(hd);
      const spear = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.0, 6), mats.iron);
      spear.position.set(0.42, 1.5, 0); s.add(spear);
      s.traverse(o => { if (o.isMesh) o.castShadow = true; });
      s.position.y = 14.7;
      g.add(s);
    }
    g.position.set(x, 0, z);
    columns.add(g);
    return g;
  }
  buildColumn(62, 91, true);
  buildColumn(86, 91, false);

  /* ============================ 灯柱 ============================ */
  const lampGroup = new THREE.Group();
  root.add(lampGroup);
  const lampGlassMat = mats.lampGlass;
  function lampPost(x, z, h = 3.9) {
    const g = new THREE.Group();
    cyl(0.34, 0.42, 0.5, 8, mats.iron, 0, 0.25, 0, g);
    cyl(0.09, 0.12, h, 8, mats.iron, 0, h / 2 + 0.4, 0, g);
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.24, 0.75, 6), lampGlassMat);
    lantern.position.y = h + 0.55;
    g.add(lantern);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.3, 6), mats.iron);
    cap.position.y = h + 1.05;
    g.add(cap);
    const arm = cyl(0.05, 0.05, 1.2, 6, mats.iron, 0.5, h - 0.1, 0, g);
    arm.rotation.z = Math.PI / 2;
    g.position.set(x, 0, z);
    lampGroup.add(g);
    const light = new THREE.PointLight(0xffb96a, 0, 30, 1.8);
    light.position.set(x, h + 0.5, z);
    scene.add(light);
    lampLights.push({ light, base: 62 });
    return g;
  }
  lampPost(-52, 33.0); lampPost(4, 29.5); lampPost(42, 26.5);
  lampPost(-52, -33.0); lampPost(4, -29.5); lampPost(42, -26.5);
  lampPost(56, 58); lampPost(88, 58); lampPost(56, 84); lampPost(88, 84);

  // 教堂前的三根旗杆（带威尼斯旗）
  (function flagpoles() {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x3a2f22, roughness: 0.9 });
    for (let i = -1; i <= 1; i++) {
      const x = 83.6, z = i * 11;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 0.6, 12), mats.marbleWarm);
      base.position.set(x, 0.3, z); base.castShadow = true;
      root.add(base);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 12.5, 8), poleMat);
      pole.position.set(x, 6.9, z); pole.castShadow = true;
      root.add(pole);
      const flagGeo = new THREE.PlaneGeometry(2.7, 1.75, 8, 4);
      const flag = new THREE.Mesh(flagGeo, mats.flag);
      flag.position.set(x, 11.6, z);
      flag.rotation.y = -Math.PI / 2;
      flag.castShadow = true;
      root.add(flag);
      const basePos = Float32Array.from(flagGeo.attributes.position.array);
      animated.push(t => {
        const pos = flag.geometry.attributes.position;
        for (let k = 0; k < pos.count; k++) {
          const fz = basePos[k * 3];
          pos.setZ(k, Math.sin(t * 3.0 + fz * 2.2) * 0.11 * ((fz + 1.35) / 2.7));
        }
        pos.needsUpdate = true;
      });
    }
  })();

  /* ============================ 花神咖啡馆 ============================ */
  (function cafe() {
    const g = new THREE.Group();
    const dir = new THREE.Vector3(1, 0, -0.0756).normalize();
    const start = new THREE.Vector3(13, 0, southZ(13));

    // 条纹遮阳篷：一端挂在新行政官邸立面，向广场倾斜
    const awningGeo = new THREE.BoxGeometry(4.3, 0.09, 3.4);
    for (let i = 0; i < 4; i++) {
      const p = start.clone().addScaledVector(dir, i * 4.45);
      const aw = new THREE.Mesh(awningGeo, mats.awning);
      aw.position.set(p.x, 3.5, p.z - 1.55);
      aw.rotation.x = 0.25;
      aw.castShadow = true;
      g.add(aw);
      // 垂边
      const val = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 0.45), mats.awning);
      val.position.set(p.x, 3.02, p.z - 3.1);
      g.add(val);
      // 支杆
      [-1, 1].forEach(s => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.2, 6), mats.iron);
        post.position.set(p.x + s * 2.05, 1.6, p.z - 3.1);
        post.castShadow = true;
        g.add(post);
      });
    }

    // 圆桌与椅子
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 7; i++) {
        const p = start.clone().addScaledVector(dir, i * 2.55 + row * 0.3);
        const zz = p.z - 0.4 - row * 1.7;
        const table = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.5, 0.07, 14), mats.whiteStone);
        table.position.set(p.x, 0.76, zz);
        table.castShadow = true; table.receiveShadow = true;
        g.add(table);
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.75, 8), mats.iron);
        stem.position.set(p.x, 0.38, zz);
        g.add(stem);
        for (let s = -1; s <= 1; s += 2) {
          const chair = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.07, 0.44), mats.darkWood);
          chair.position.set(p.x + s * 0.72, 0.46, zz + 0.12);
          chair.castShadow = true;
          g.add(chair);
          const back = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.55, 0.06), mats.darkWood);
          back.position.set(p.x + s * 0.94, 0.72, zz + 0.12);
          back.rotation.z = s * 0.1;
          g.add(back);
        }
      }
    }

    // 咖啡馆暖光
    const cl1 = new THREE.PointLight(0xffa957, 0, 18, 1.6);
    cl1.position.set(20, 2.4, 30.2);
    scene.add(cl1);
    const cl2 = new THREE.PointLight(0xffa957, 0, 18, 1.6);
    cl2.position.set(33, 2.4, 29.4);
    scene.add(cl2);
    lampLights.push({ light: cl1, base: 40 }, { light: cl2, base: 40 });
    root.add(g);
  })();

  /* ============================ 教堂泛光灯 ============================ */
  [
    [82.5, 3.0, -13, 220], [82.5, 3.0, 13, 220], [82.5, 12.0, 0, 100],
    [58, 2.0, 30, 190], [-84, 3, 0, 170],
  ].forEach(([x, y, z, base]) => {
    const l = new THREE.PointLight(0xffb066, 0, 70, 1.5);
    l.position.set(x, y, z);
    scene.add(l);
    uplights.push({ light: l, base });
  });

  /* ============================ 人群 ============================ */
  (function people() {
    const N = 84;
    const bodyGeo = new THREE.CapsuleGeometry(0.19, 1.06, 4, 8);
    const headGeo = new THREE.SphereGeometry(0.145, 8, 8);
    const bodyMat = new THREE.MeshStandardMaterial({ roughness: 0.85 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0xc9a184, roughness: 0.8 });
    const bodyIM = new THREE.InstancedMesh(bodyGeo, bodyMat, N);
    const headIM = new THREE.InstancedMesh(headGeo, headMat, N);
    bodyIM.castShadow = headIM.castShadow = true;
    bodyIM.receiveShadow = true;

    const people = [];
    const palette = [0x2b3444, 0x3d3a36, 0x6b5a4c, 0x8a3b3b, 0x23303a, 0x767066, 0x4a3f56, 0x9a8f7e, 0x1f2429];
    const c = new THREE.Color();
    for (let i = 0; i < N; i++) {
      const inPiazzetta = Math.random() < 0.28;
      let x, z;
      if (inPiazzetta) {
        x = 52 + Math.random() * 40;
        z = 40 + Math.random() * 52;
      } else {
        x = -80 + Math.random() * 158;
        const half = Math.abs(z ? 0 : 0);
        const lim = 36 - (x + 86) * 0.0756;
        z = (Math.random() * 2 - 1) * Math.max(6, lim - 4);
      }
      const ry = Math.random() * TAU;
      people.push({ x, z, ry, phase: Math.random() * TAU, speed: 0.6 + Math.random() * 0.9 });
      bodyIM.setColorAt(i, c.setHex(palette[i % palette.length]));
    }
    // 咖啡馆一带更密集
    for (let i = 0; i < 16; i++) {
      const x = 14 + Math.random() * 26;
      const z = southZ(x) - 2.5 - Math.random() * 3.4;
      const ry = Math.random() * TAU;
      const k = i % N;
      people[k].x = x; people[k].z = z; people[k].ry = ry;
    }
    bodyIM.instanceColor.needsUpdate = true;
    root.add(bodyIM, headIM);

    const mat4 = new THREE.Matrix4(), quat = new THREE.Quaternion(), eul = new THREE.Euler();
    const pos = new THREE.Vector3(), scl = new THREE.Vector3(1, 1, 1);
    animated.push(t => {
      for (let i = 0; i < N; i++) {
        const p = people[i];
        const bob = Math.sin(t * p.speed + p.phase) * 0.012;
        pos.set(p.x, 0.72 + bob, p.z);
        eul.set(0, p.ry + Math.sin(t * 0.35 + p.phase) * 0.14, 0);
        quat.setFromEuler(eul);
        mat4.compose(pos, quat, scl);
        bodyIM.setMatrixAt(i, mat4);
        pos.y = 1.56 + bob;
        mat4.compose(pos, quat, scl);
        headIM.setMatrixAt(i, mat4);
      }
      bodyIM.instanceMatrix.needsUpdate = true;
      headIM.instanceMatrix.needsUpdate = true;
    });
  })();

  /* ============================ 鸽子 ============================ */
  (function pigeons() {
    const N = 70;
    const geo = new THREE.SphereGeometry(0.11, 6, 5);
    geo.scale(1, 0.8, 1.5);
    const mat = new THREE.MeshStandardMaterial({ color: 0x8d8f93, roughness: 0.9 });
    const im = new THREE.InstancedMesh(geo, mat, N);
    im.castShadow = true;
    const flock = [];
    for (let i = 0; i < N; i++) {
      const inPiazzetta = Math.random() < 0.3;
      const x = inPiazzetta ? 52 + Math.random() * 38 : -78 + Math.random() * 156;
      const z = inPiazzetta ? 36 + Math.random() * 50 : (Math.random() * 2 - 1) * 26;
      flock.push({
        x, z, a: Math.random() * TAU, sp: 0.25 + Math.random() * 0.5,
        phase: Math.random() * TAU, pause: Math.random() * 5,
      });
    }
    root.add(im);
    const mat4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    const pos = new THREE.Vector3(), scl = new THREE.Vector3(1, 1, 1);
    animated.push((t, dt) => {
      for (let i = 0; i < N; i++) {
        const f = flock[i];
        f.pause -= dt;
        if (f.pause < 0) {
          f.x += Math.cos(f.a) * f.sp * dt * 2.2;
          f.z += Math.sin(f.a) * f.sp * dt * 2.2;
          if (Math.random() < 0.01) f.a += (Math.random() - 0.5) * 2.4;
        } else {
          // 啄食小动作
          f.a += Math.sin(t * 3 + f.phase) * 0.004;
        }
        f.x = Math.max(-82, Math.min(92, f.x));
        f.z = Math.max(-37, Math.min(108, f.z));
        const bob = Math.abs(Math.sin(t * 6 + f.phase)) * 0.03;
        pos.set(f.x, 0.12 + bob, f.z);
        e.set(0, -f.a + Math.PI / 2, 0);
        q.setFromEuler(e);
        mat4.compose(pos, q, scl);
        im.setMatrixAt(i, mat4);
      }
      im.instanceMatrix.needsUpdate = true;
    });
  })();

  /* ============================ 远景：圣乔治·马焦雷岛 ============================ */
  (function distant() {
    const far = new THREE.MeshStandardMaterial({ color: 0x6a6a72, roughness: 1, metalness: 0 });
    const domeMat = new THREE.MeshStandardMaterial({ color: 0x5d6068, roughness: 1 });
    const g = new THREE.Group();
    // 教堂主体
    box(34, 16, 26, far, 0, 8, 0, 0, g);
    box(9, 12, 10, far, -14, 6, 0, 0, g);
    box(9, 12, 10, far, 14, 6, 0, 0, g);
    // 穹顶
    const dome = new THREE.Mesh(new THREE.SphereGeometry(7, 16, 10, 0, TAU, 0, Math.PI / 2), domeMat);
    dome.position.set(0, 22, 0);
    g.add(dome);
    cyl(1.4, 1.8, 6, 8, far, 0, 26, 0, g);
    // 钟楼
    box(8, 40, 8, far, 26, 20, 6, 0, g);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(5.6, 10, 4), domeMat);
    cone.position.set(26, 44, 6);
    cone.rotation.y = Math.PI / 4;
    g.add(cone);
    // 修道院长条建筑
    box(90, 12, 16, far, -10, 6, -22, 0, g);
    box(150, 3.2, 110, far, 0, -1.4, 0, 0, g);
    g.position.set(330, 0, 470);
    g.rotation.y = -0.35;
    root.add(g);

    // 更远的城市天际线
    const skyline = new THREE.Group();
    for (let i = 0; i < 26; i++) {
      const w = 8 + Math.random() * 16;
      const h = 6 + Math.random() * 14;
      box(w, h, 10, far, -420 + i * 34, h / 2, 0, 0, skyline);
    }
    skyline.position.set(0, 0, 760);
    box(1000, 3, 80, far, 0, -1.4, 0, 0, skyline);
    root.add(skyline);

    // 另一侧的岛
    const isl = new THREE.Group();
    box(70, 8, 30, far, 0, 4, 0, 0, isl);
    box(10, 22, 10, far, -18, 11, 0, 0, isl);
    isl.position.set(-430, 0, 620);
    isl.rotation.y = 0.4;
    root.add(isl);
  })();

  /* ============================ 每帧更新 ============================ */
  function update(t, dt, state) {
    for (let i = 0; i < animated.length; i++) animated[i](t, dt);

    // 水面流动
    if (waterMat.normalMap) {
      waterMat.normalMap.offset.x = t * 0.006;
      waterMat.normalMap.offset.y = t * 0.004;
      floodNormal.offset.x = -t * 0.012;
      floodNormal.offset.y = t * 0.008;
    }

    // 涨潮
    const floodOn = state.flood ? 1 : 0;
    const targetY = floodOn ? 0.13 : -0.9;
    flood.position.y += (targetY - flood.position.y) * Math.min(1, dt * 1.6);
    floodMat.opacity += ((floodOn ? 0.72 : 0) - floodMat.opacity) * Math.min(1, dt * 1.8);
    flood.visible = floodMat.opacity > 0.01;
    // 湿地面
    const wet = THREE.MathUtils.clamp((flood.position.y + 0.9) / 1.0, 0, 1);
    mats.paving.roughness = 0.88 - wet * 0.74;
    mats.paving.metalness = 0.02 + wet * 0.3;
  }

  function setNight(night) {
    for (const l of lampLights) l.light.intensity = l.base * night;
    for (const l of uplights) l.light.intensity = l.base * night;
  }

  return { root, pickables, lampLights, uplights, update, setNight, waterMat, floodMat, lagoon, flood };
}
