/* =====================================================================
   广场外围城市肌理：用简单体块（墙面 + 坡屋顶 + 烟囱）表现威尼斯街区
   —— 三个 InstancedMesh，几百栋建筑只有 3 个 draw call
   —— 自动避开广场、小广场、码头、总督宫与主街（Merceria）
   ===================================================================== */
import * as THREE from 'three';

/* 可复现的伪随机 */
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* 三角截面屋顶（单位尺寸：x 长 1、z 宽 1、高 1，底面 y=0，屋脊沿 x） */
function roofGeometry() {
  const p = [];
  const quad = (a, b, c, d) => { p.push(...a, ...b, ...c, ...a, ...c, ...d); };
  // 前坡
  quad([-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 1, 0], [-0.5, 1, 0]);
  // 后坡
  quad([0.5, 0, -0.5], [-0.5, 0, -0.5], [-0.5, 1, 0], [0.5, 1, 0]);
  // 两端山墙
  p.push(-0.5, 0, -0.5, -0.5, 0, 0.5, -0.5, 1, 0);
  p.push(0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 1, 0);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}

export function createCityContext({ scene, mats }) {
  const group = new THREE.Group();
  group.name = 'city-context';
  scene.add(group);

  const rnd = mulberry32(20260710);

  /* ---------------- 街区网格（略微倾斜，避免过于规整） ---------------- */
  const ROT = 0.128;
  const cos = Math.cos(ROT), sin = Math.sin(ROT);
  const toWorld = (u, v) => [u * cos - v * sin, u * sin + v * cos];

  const AREA = { x0: -430, x1: 470, z0: -330, z1: 88 };
  const PITCH_U = 34, PITCH_V = 30;
  const BLOCK_U = 28, BLOCK_V = 24;

  // 需要留空的区域（世界坐标 AABB）
  const EXCLUDE = [
    { x0: -106, x1: 192, z0: -68, z1: 116 },   // 广场 / 建筑群 / 小广场 / 码头
    { x0: 80, x1: 100, z0: -400, z1: -60 },    // Merceria 主街（时钟塔拱门向北）
  ];
  const inside = (x, z, r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1;
  const blocked = (x, z) => EXCLUDE.some(r => inside(x, z, r));
  const inArea = (x, z) => x > AREA.x0 && x < AREA.x1 && z > AREA.z0 && z < AREA.z1;

  /* ---------------- 实例数据收集 ---------------- */
  const bodies = [];   // { x,z,w,h,d,ry,color }
  const roofs = [];    // { x,z,y,w,d,ry,color,rh }
  const chims = [];    // { x,z,y,size }

  const WALLS = [
    0xd3b487, 0xc9a06e, 0xdcc9a8, 0xc98f6f, 0xd6b193, 0xc0a07c,
    0xe0d2b6, 0xb98f6a, 0xcbb08a, 0xe3d8c2, 0xd8b9a0, 0xb2856b,
    0xcdb492, 0xd9c3a0, 0xc49a76,
  ];
  const ROOFS = [
    0x9c5b45, 0x8c4a38, 0xa2604a, 0x944f3c, 0xae6b50, 0x7f4335,
    0xa86a52, 0x8f5340, 0x9a5a42,
  ];
  const pick = arr => arr[Math.floor(rnd() * arr.length)];

  for (let u = AREA.x0 - 40; u < AREA.x1 + 40; u += PITCH_U) {
    for (let v = AREA.z0 - 40; v < AREA.z1 + 40; v += PITCH_V) {
      // 街区中心（旋转后）若为小空场（campo）则跳过
      const jitter = (rnd() - 0.5) * 3;
      const cu = u + jitter, cv = v + (rnd() - 0.5) * 2;
      const [cxw, czw] = toWorld(cu, cv);
      if (!inArea(cxw, czw)) continue;
      if (rnd() < 0.035) continue;                       // 小广场 / 庭院空地

      // 街区四角是否与禁建区冲突
      const corners = [
        toWorld(cu - BLOCK_U / 2, cv - BLOCK_V / 2),
        toWorld(cu + BLOCK_U / 2, cv - BLOCK_V / 2),
        toWorld(cu + BLOCK_U / 2, cv + BLOCK_V / 2),
        toWorld(cu - BLOCK_U / 2, cv + BLOCK_V / 2),
      ];
      if (corners.some(([x, z]) => blocked(x, z)) || blocked(...toWorld(cu, cv))) continue;

      // 沿 u 方向把街区切成 2~3 栋相邻建筑
      const n = 2 + (rnd() < 0.45 ? 1 : 0);
      let acc = -BLOCK_U / 2;
      for (let i = 0; i < n; i++) {
        const w = i === n - 1 ? BLOCK_U / 2 - acc : (BLOCK_U / 2 / n) * (0.72 + rnd() * 0.7);
        if (w < 5) { acc += w; continue; }
        const [bx, bz] = toWorld(cu + acc + w / 2, cv);
        const depth = BLOCK_V * (0.86 + rnd() * 0.14);
        const h = 10.5 + rnd() * 6.0 + (rnd() < 0.1 ? 5 : 0);
        const ry = ROT + (rnd() - 0.5) * 0.05;
        bodies.push({ x: bx, z: bz, w, h, d: depth, ry, color: pick(WALLS) });
        const rh = 1.7 + rnd() * 1.5;
        roofs.push({ x: bx, z: bz, y: h, w: w * 1.05, d: depth * 1.06, ry, color: pick(ROOFS), rh });
        if (rnd() < 0.55) {
          const cu2 = (rnd() - 0.5) * w * 0.6;
          const chx = bx + Math.cos(ry) * cu2;
          const chz = bz - Math.sin(ry) * cu2;
          chims.push({ x: chx, z: chz, y: h + rh * 0.8, size: 0.6 + rnd() * 0.5 });
        }
        acc += w;
      }
    }
  }

  /* ---------------- 三个实例化网格 ---------------- */
  const bodyGeo = new THREE.BoxGeometry(1, 1, 1);
  bodyGeo.translate(0, 0.5, 0);
  const bodyMat = new THREE.MeshStandardMaterial({ roughness: 0.93, metalness: 0.0 });
  const bodyMesh = new THREE.InstancedMesh(bodyGeo, bodyMat, bodies.length);
  bodyMesh.castShadow = false;
  bodyMesh.receiveShadow = false;
  bodyMesh.frustumCulled = false;

  const roofMat = new THREE.MeshStandardMaterial({ roughness: 0.86, metalness: 0.0 });
  const roofGeo = roofGeometry();
  const roofMesh = new THREE.InstancedMesh(roofGeo, roofMat, roofs.length);
  roofMesh.castShadow = false;
  roofMesh.receiveShadow = false;
  roofMesh.frustumCulled = false;

  const chimGeo = new THREE.BoxGeometry(1, 1, 1);
  chimGeo.translate(0, 0.5, 0);
  const chimMat = new THREE.MeshStandardMaterial({ color: 0x8c6a52, roughness: 0.95 });
  const chimMesh = new THREE.InstancedMesh(chimGeo, chimMat, chims.length);
  chimMesh.frustumCulled = false;

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const col = new THREE.Color();

  bodies.forEach((b, i) => {
    pos.set(b.x, 0, b.z);
    e.set(0, b.ry, 0);
    q.setFromEuler(e);
    scl.set(b.w, b.h, b.d);
    m4.compose(pos, q, scl);
    bodyMesh.setMatrixAt(i, m4);
    bodyMesh.setColorAt(i, col.setHex(b.color));
  });
  roofs.forEach((r, i) => {
    pos.set(r.x, r.y, r.z);
    e.set(0, r.ry, 0);
    q.setFromEuler(e);
    scl.set(r.w, r.rh, r.d);
    m4.compose(pos, q, scl);
    roofMesh.setMatrixAt(i, m4);
    roofMesh.setColorAt(i, col.setHex(r.color));
  });
  chims.forEach((c, i) => {
    pos.set(c.x, c.y, c.z);
    q.identity();
    scl.set(c.size, c.size * 1.4, c.size);
    m4.compose(pos, q, scl);
    chimMesh.setMatrixAt(i, m4);
  });

  bodyMesh.instanceMatrix.needsUpdate = true;
  roofMesh.instanceMatrix.needsUpdate = true;
  chimMesh.instanceMatrix.needsUpdate = true;
  if (bodyMesh.instanceColor) bodyMesh.instanceColor.needsUpdate = true;
  if (roofMesh.instanceColor) roofMesh.instanceColor.needsUpdate = true;

  group.add(bodyMesh, roofMesh, chimMesh);

  /* ---------------- 城市地面：深色石板街道（与广场铺地互不重叠） ----------------
     广场铺地只覆盖 x -104…192 / z -68…114，这里用三块地面围合，
     彼此不共面，因此不会出现 z-fighting 闪烁。 */
  const streetMat = new THREE.MeshStandardMaterial({
    color: 0x6d675e,
    roughness: 0.96,
    metalness: 0,
  });
  const groundParts = [
    [-1200, 1200, -800, -68],   // 北
    [-1200, -104, -68, 114],    // 西
    [192, 1200, -68, 114],      // 东
  ];
  groundParts.forEach(([x0, x1, z0, z1]) => {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), streetMat);
    g.rotation.x = -Math.PI / 2;
    g.position.set((x0 + x1) / 2, 0.05, (z0 + z1) / 2);
    g.receiveShadow = true;
    group.add(g);
  });

  /* ---------------- 远处几座教堂钟楼，丰富天际线 ---------------- */
  const copper = new THREE.MeshStandardMaterial({ color: 0x4f7f6a, roughness: 0.62, metalness: 0.35 });
  const campanili = [
    [-60, -150, 42], [170, -185, 38], [-300, -45, 46], [320, -35, 40], [250, -230, 34],
  ];
  campanili.forEach(([x, z, h]) => {
    const g = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(7, h, 7), mats.brick);
    shaft.position.y = h / 2;
    g.add(shaft);
    const belfry = new THREE.Mesh(new THREE.BoxGeometry(7.6, 7, 7.6), mats.istrianWarm);
    belfry.position.y = h + 3.5;
    g.add(belfry);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(5.6, 8, 4), copper);
    cap.position.y = h + 11;
    cap.rotation.y = Math.PI / 4;
    g.add(cap);
    g.position.set(x, 0, z);
    g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    group.add(g);
  });

  return { group, count: bodies.length };
}
