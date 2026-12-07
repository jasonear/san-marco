/* =====================================================================
   建筑群：大教堂 / 钟楼 / 总督宫 / 新旧行政官邸 / 拿破仑翼楼 / 时钟塔
   全部为程序化几何，尺度单位 = 米
   ===================================================================== */
import * as THREE from 'three';
import {
  P, northZ, southZ, BASILICA, CAMPANILE, PALACE, CLOCK,
  PROC_N, PROC_S, NAPOLEON,
} from './config.js';

const TAU = Math.PI * 2;

export function createArchitecture({ scene, mats }) {
  const root = new THREE.Group();
  root.name = 'architecture';
  scene.add(root);

  const pickables = [];

  function tag(obj, id) {
    obj.userData.landmark = id;
    pickables.push(obj);
    return obj;
  }

  /* ==================== 通用几何工具 ==================== */
  function box(w, h, d, mat, x, y, z, ry = 0, parent = root) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  function cyl(rt, rb, h, seg, mat, x, y, z, ry = 0, parent = root) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  function scaleUV(geo, s) {
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * s, uv.getY(i) * s);
    uv.needsUpdate = true;
    return geo;
  }

  /** 带拱洞的墙体：holes = [{cx, w, spring, type}] */
  function wallGeo(w, h, holes, thick, bottom = -2) {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, bottom);
    s.lineTo(w / 2, bottom);
    s.lineTo(w / 2, h);
    s.lineTo(-w / 2, h);
    s.closePath();
    holes.forEach(hh => {
      const hw = hh.w / 2, cx = hh.cx || 0;
      const hole = new THREE.Path();
      hole.moveTo(cx - hw, 0);
      hole.lineTo(cx - hw, hh.spring);
      if (hh.type === 'pointed') {
        hole.absarc(cx + hw, hh.spring, hw * 2, Math.PI, Math.PI * 2 / 3, true);
        hole.absarc(cx - hw, hh.spring, hw * 2, Math.PI / 3, 0, true);
      } else {
        hole.absarc(cx, hh.spring, hw, Math.PI, 0, true);
      }
      hole.lineTo(cx + hw, 0);
      hole.closePath();
      s.holes.push(hole);
    });
    const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 16 });
    g.translate(0, 0, -thick / 2);
    scaleUV(g, 0.22);
    g.computeVertexNormals();
    return g;
  }
  const archPanel = (w, h, aw, spring, type, thick) =>
    wallGeo(w, h, [{ cx: 0, w: aw, spring, type }], thick);

  function inst(geo, mat, list, parent = root) {
    if (!list.length) return null;
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const sv = new THREE.Vector3(1, 1, 1);
    const pv = new THREE.Vector3();
    list.forEach((it, i) => {
      pv.set(it.x, it.y, it.z);
      e.set(0, it.ry || 0, 0);
      q.setFromEuler(e);
      m4.compose(pv, q, sv);
      mesh.setMatrixAt(i, m4);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    parent.add(mesh);
    return mesh;
  }

  /* 双坡屋顶（屋脊沿立面方向） */
  function gableRoof(parent, f, len, depth, h, pitch) {
    const grp = new THREE.Group();
    const c = f.at(len / 2, -depth / 2);
    grp.position.set(c.x, 0, c.z);
    grp.rotation.y = f.ry;
    const a = Math.atan2(pitch, depth / 2);
    const slopeLen = Math.hypot(depth / 2, pitch) + 0.9;
    [-1, 1].forEach(s => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(len + 1.0, 0.4, slopeLen), mats.tile);
      m.position.set(0, h + pitch / 2 + 0.15, (s * depth) / 4);
      m.rotation.x = s * a;
      m.castShadow = true;
      m.receiveShadow = true;
      grp.add(m);
    });
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(len + 1.0, 0.38, 0.55), mats.tile);
    ridge.position.set(0, h + pitch + 0.1, 0);
    ridge.castShadow = true;
    grp.add(ridge);
    parent.add(grp);
    return grp;
  }

  /* 立面坐标系：p0 → p1 为沿立面方向，normal 指向广场 */
  function frame(p0, p1) {
    const dir = new THREE.Vector3(p1[0] - p0[0], 0, p1[2] - p0[2]);
    const len = dir.length();
    dir.normalize();
    const normal = new THREE.Vector3(-dir.z, 0, dir.x);
    return {
      p0: new THREE.Vector3(p0[0], 0, p0[2]),
      dir, normal, len,
      ry: Math.atan2(normal.x, normal.z),      // 面板/盒子朝向
      at(t, out = 0, y = 0) {
        return new THREE.Vector3(
          this.p0.x + this.dir.x * t + this.normal.x * out, y,
          this.p0.z + this.dir.z * t + this.normal.z * out,
        );
      },
    };
  }

  const WIN = new THREE.PlaneGeometry(2.55, 4.0);
  const WIN_S = new THREE.PlaneGeometry(1.9, 3.1);
  const WIN_L = new THREE.PlaneGeometry(3.2, 4.8);

  /* =================================================================
     一、圣马可大教堂
     ================================================================= */
  const basilica = tag(new THREE.Group(), 'basilica');
  basilica.name = 'basilica';
  root.add(basilica);

  (function buildBasilica() {
    const g = basilica;
    const fx = BASILICA.facadeX, half = BASILICA.halfW, H = BASILICA.facadeH;

    // 主体与屋顶（退后，形成立面前的空间）
    box(74, 22, 52, mats.plasterWarm, fx + 42, 11, 0, 0, g);
    box(76, 1.2, 54, mats.lead, fx + 42, 22.2, 0, 0, g);
    // 立面两端的回墙
    box(4.4, 22, 0.9, mats.plasterWarm, fx + 2.2, 11, half, 0, g);
    box(4.4, 22, 0.9, mats.plasterWarm, fx + 2.2, 11, -half, 0, g);
    // 南北侧墙脚线
    box(74, 2.4, 0.6, mats.istrian, fx + 38, 1.2, half, 0, g);
    box(74, 2.4, 0.6, mats.istrian, fx + 38, 1.2, -half, 0, g);

    // 正立面（朝 -X）：五个拱门
    const f = frame([fx, 0, -half], [fx, 0, half]);
    const bays = [
      { w: 7, aw: 5.2, spring: 6.0 },
      { w: 8, aw: 6.0, spring: 6.6 },
      { w: 14, aw: 9.6, spring: 8.6 },
      { w: 8, aw: 6.0, spring: 6.6 },
      { w: 7, aw: 5.2, spring: 6.0 },
    ];
    let t = 0;
    const pierCenters = [];
    const bayCenters = [];
    bays.forEach((b, i) => {
      const c = t + b.w / 2;
      bayCenters.push(c - 26);
      const geo = archPanel(b.w, H, b.aw, b.spring, 'round', 2.2);
      const mesh = new THREE.Mesh(geo, mats.istrianWarm);
      const p = f.at(c);
      mesh.position.copy(p);
      mesh.rotation.y = f.ry;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      g.add(mesh);

      const archTop = b.spring + b.aw / 2;
      // 门洞暗部（退到主体墙面）
      const rv = new THREE.Mesh(new THREE.PlaneGeometry(b.aw, archTop + 0.7), mats.reveal);
      const rvp = f.at(c, -4.72);
      rv.position.set(rvp.x, archTop * 0.5, rvp.z);
      rv.rotation.y = f.ry;
      g.add(rv);

      // 金色马赛克半月楣
      const lun = new THREE.Mesh(new THREE.CircleGeometry(b.aw * 0.47, 24, 0, Math.PI), mats.mosaic);
      const lp = f.at(c, -4.3);
      lun.position.set(lp.x, b.spring, lp.z);
      lun.rotation.y = f.ry;
      g.add(lun);

      // 木门 + 铜饰条
      const doorW = b.aw * 0.7, doorH = b.spring * 0.94;
      const door = new THREE.Mesh(new THREE.PlaneGeometry(doorW, doorH), mats.darkWood);
      const dp = f.at(c, -4.34);
      door.position.set(dp.x, doorH / 2, dp.z);
      door.rotation.y = f.ry;
      g.add(door);
      for (let k = -1; k <= 1; k++) {
        const sp = f.at(c + (k * doorW) / 3.4, -4.3);
        box(0.07, doorH * 0.9, 0.06, mats.gold, sp.x, doorH / 2, sp.z, f.ry, g);
      }
      // 白石门框
      [-1, 1].forEach(s => {
        const jp = f.at(c + s * (doorW / 2 + 0.3), -4.05);
        box(0.6, doorH + 0.7, 0.7, mats.marbleWarm, jp.x, (doorH + 0.7) / 2, jp.z, f.ry, g);
      });
      // 拱边石带
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(b.aw / 2 + 0.28, 0.26, 8, 26, Math.PI), mats.istrianWarm,
      );
      const bp = f.at(c, 1.28);
      band.position.set(bp.x, b.spring, bp.z);
      band.rotation.y = f.ry;
      band.castShadow = true;
      g.add(band);
      // 台基踏步
      const stp = f.at(c, 1.55);
      box(b.w * 0.84, 0.32, 1.7, mats.istrian, stp.x, 0.16, stp.z, f.ry, g);

      t += b.w;
      if (i < bays.length - 1) { pierCenters.push(t + 1); t += 2; }
    });

    // 壁柱与白石半柱
    pierCenters.forEach(pc => {
      const p = f.at(pc, 0.55);
      box(2.4, H, 2.0, mats.marbleWarm, p.x, H / 2, p.z, f.ry, g);
      const cp = f.at(pc, 1.4);
      box(2.9, 0.9, 2.4, mats.istrian, cp.x, 16.1, cp.z, f.ry, g);
      cyl(0.52, 0.58, 11.2, 14, mats.marbleWarm, cp.x, 5.7, cp.z, 0, g);
      cyl(0.72, 0.72, 0.5, 14, mats.istrian, cp.x, 11.6, cp.z, 0, g);
      cyl(0.8, 0.7, 0.42, 14, mats.istrian, cp.x, 0.21, cp.z, 0, g);
    });

    // 横向大理石饰带
    [12.9, 15.7].forEach((y, i) => {
      const p = f.at(26, 1.18);
      box(52.4, i === 0 ? 0.85 : 0.55, 0.7, i === 0 ? mats.marbleWarm : mats.istrian, p.x, y, p.z, f.ry, g);
    });

    // 上层金色马赛克嵌板（含四面石框）
    bayCenters.forEach((cz, i) => {
      const p = f.at(cz + 26, 1.34);
      const w = i === 2 ? 8.6 : 4.8;
      const h = i === 2 ? 5.4 : 4.4;
      const y = 20.0;
      const mp = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mats.mosaic);
      mp.position.set(p.x, y, p.z);
      mp.rotation.y = f.ry;
      g.add(mp);
      box(w + 0.9, 0.5, 0.55, mats.marbleWarm, p.x, y + h / 2 + 0.3, p.z, f.ry, g);
      box(w + 0.9, 0.5, 0.55, mats.marbleWarm, p.x, y - h / 2 - 0.3, p.z, f.ry, g);
      [-1, 1].forEach(s => {
        const ep = f.at(cz + 26 + s * (w / 2 + 0.32), 1.3);
        box(0.5, h + 0.9, 0.5, mats.marbleWarm, ep.x, y, ep.z, f.ry, g);
      });
    });

    // 檐口 + 顶部栏杆 + 雕像
    const cor = f.at(26, 1.1);
    box(54.5, 1.0, 3.2, mats.istrian, cor.x, 23.8, cor.z, f.ry, g);
    box(54.0, 0.45, 2.6, mats.marbleWarm, cor.x, 24.6, cor.z, f.ry, g);
    const topPosts = [];
    for (let i = 0; i <= 26; i++) {
      const p = f.at(i * 2 + 0.5, 2.5);
      topPosts.push({ x: p.x, y: 25.35, z: p.z, ry: f.ry });
    }
    inst(new THREE.BoxGeometry(0.18, 1.1, 0.18), mats.whiteStone, topPosts, g);
    const topRail = f.at(26, 2.5);
    box(53.6, 0.2, 0.45, mats.whiteStone, topRail.x, 25.95, topRail.z, f.ry, g);
    // 檐上雕像
    [-21, -14.5, 14.5, 21].forEach(cz => {
      const p = f.at(cz + 26, 2.5);
      const s = new THREE.Group();
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.34, 1.6, 8), mats.whiteStone);
      b.position.y = 0.8; s.add(b);
      const hd = new THREE.Mesh(new THREE.SphereGeometry(0.23, 10, 8), mats.whiteStone);
      hd.position.y = 1.78; s.add(hd);
      s.traverse(o => { if (o.isMesh) o.castShadow = true; });
      s.position.set(p.x, 26.0, p.z);
      s.rotation.y = f.ry;
      g.add(s);
    });
    // 立面两端尖饰
    [-26.2, 26.2].forEach(cz => {
      const p = f.at(cz + 26, 1.4);
      box(2.6, 1.0, 2.6, mats.istrian, p.x, 25.0, p.z, f.ry, g);
      const ob = new THREE.Mesh(new THREE.ConeGeometry(0.7, 3.6, 4), mats.whiteStone);
      ob.position.set(p.x, 27.3, p.z);
      ob.rotation.y = f.ry;
      ob.castShadow = true;
      g.add(ob);
    });

    // 中央三角山花
    const pedShape = new THREE.Shape();
    pedShape.moveTo(-7, 0); pedShape.lineTo(7, 0); pedShape.lineTo(0, 3.4); pedShape.closePath();
    const pedGeo = new THREE.ExtrudeGeometry(pedShape, { depth: 1.4, bevelEnabled: false });
    scaleUV(pedGeo, 0.25);
    const ped = new THREE.Mesh(pedGeo, mats.istrianWarm);
    const pp = f.at(26, 0.7);
    ped.position.set(pp.x, 25.0, pp.z);
    ped.rotation.y = f.ry;
    ped.castShadow = true;
    g.add(ped);
    // 山顶十字
    cyl(0.12, 0.12, 2.2, 8, mats.gold, pp.x - 0.3, 29.9, pp.z, 0, g);
    cyl(0.1, 0.1, 1.4, 8, mats.gold, pp.x - 0.3, 30.3, pp.z, 0, g).rotation.x = Math.PI / 2;

    // 平台 + 栏杆 + 四马
    const bal = f.at(26, 1.15);
    box(53, 0.55, 3.4, mats.istrian, bal.x, 16.25, bal.z, f.ry, g);
    const posts = [];
    for (let i = 0; i <= 26; i++) {
      const p = f.at(i * 2 + 0.6, 2.35);
      posts.push({ x: p.x, y: 17.2, z: p.z, ry: f.ry });
    }
    inst(new THREE.BoxGeometry(0.2, 1.35, 0.2), mats.whiteStone, posts, g);
    const rail = f.at(26, 2.35);
    box(53, 0.22, 0.5, mats.whiteStone, rail.x, 17.92, rail.z, f.ry, g);

    // 四马（镀金青铜，立于中央平台）
    function horse(px, pz, ry) {
      const h = new THREE.Group();
      const gold = mats.gold;
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 1.5, 6, 10), gold);
      body.rotation.z = Math.PI / 2;
      body.scale.set(1, 0.92, 0.92);
      body.position.y = 1.3;
      h.add(body);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 1.05, 10), gold);
      neck.position.set(0.86, 1.92, 0);
      neck.rotation.z = -0.7;
      h.add(neck);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.3, 0.3), gold);
      head.position.set(1.3, 2.3, 0);
      head.rotation.z = 0.4;
      h.add(head);
      [-1, 1].forEach(s => {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.22, 6), gold);
        ear.position.set(1.22, 2.56, s * 0.09);
        ear.rotation.z = 0.28;
        h.add(ear);
      });
      const mane = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.8, 0.2), gold);
      mane.position.set(0.68, 2.16, 0);
      mane.rotation.z = -0.55;
      h.add(mane);
      [[-0.72, 0.2], [-0.46, -0.2], [0.48, 0.2], [0.74, -0.2]].forEach(([lx, lz], i) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 1.1, 8), gold);
        leg.position.set(lx, 0.56, lz);
        if (i === 2) { leg.rotation.x = 0.35; leg.position.y = 0.72; }
        h.add(leg);
      });
      const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.05, 0.95, 8), gold);
      tail.position.set(-1.05, 1.48, 0);
      tail.rotation.z = 0.55;
      h.add(tail);
      h.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      h.position.set(px, 16.6, pz);
      h.rotation.y = ry;
      return h;
    }
    [-5.1, -1.7, 1.7, 5.1].forEach(z => {
      const p = f.at(26 + z, 2.2);
      g.add(horse(p.x, p.z, 0.14));
    });

    // 五穹顶（拜占庭式十字布局）
    function dome(cx, cz, r, baseY, drumH, withCross) {
      cyl(r * 0.97, r * 1.0, drumH, 28, mats.istrianWarm, cx, baseY + drumH / 2, cz, 0, g);
      const dp = [];
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        dp.push({ x: cx + Math.sin(a) * r * 0.99, y: baseY + drumH / 2, z: cz + Math.cos(a) * r * 0.99, ry: a });
      }
      inst(new THREE.BoxGeometry(0.36, drumH * 0.9, 0.3), mats.marbleWarm, dp, g);
      const dw = [];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + 0.26;
        dw.push({ x: cx + Math.sin(a) * r, y: baseY + drumH * 0.5, z: cz + Math.cos(a) * r, ry: a });
      }
      inst(WIN_S, mats.win, dw, g);
      cyl(r * 1.12, r * 1.14, 0.55, 28, mats.istrian, cx, baseY + drumH + 0.12, cz, 0, g);
      const hemi = new THREE.Mesh(
        new THREE.SphereGeometry(r, 44, 22, 0, TAU, 0, Math.PI / 2), mats.lead,
      );
      hemi.position.set(cx, baseY + drumH + 0.2, cz);
      hemi.castShadow = true; hemi.receiveShadow = true;
      g.add(hemi);
      const lantY = baseY + drumH + 0.2 + r * 0.84;
      cyl(r * 0.15, r * 0.19, r * 0.5, 12, mats.istrian, cx, lantY + r * 0.12, cz, 0, g);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.24, r * 0.42, 12), mats.lead);
      cap.position.set(cx, lantY + r * 0.6, cz);
      cap.castShadow = true; g.add(cap);
      if (withCross) {
        const cr = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.7, 6), mats.gold);
        cr.position.set(cx, lantY + r * 0.95, cz); g.add(cr);
        const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.95, 6), mats.gold);
        ch.position.set(cx, lantY + r * 0.88, cz); ch.rotation.x = Math.PI / 2; g.add(ch);
      }
    }
    dome(96, 0, 6.0, 23.0, 6.4, false);
    dome(132, 0, 6.0, 23.0, 6.4, false);
    dome(114, -17, 5.8, 23.2, 6.6, false);
    dome(114, 17, 5.8, 23.2, 6.6, false);
    dome(114, 0, 9.0, 23.6, 7.2, true);
  })();

  /* =================================================================
     二、圣马可钟楼（含底层 Loggetta）
     ================================================================= */
  const campanile = tag(new THREE.Group(), 'campanile');
  campanile.name = 'campanile';
  root.add(campanile);

  (function buildCampanile() {
    const g = campanile;
    const { x, z, size } = CAMPANILE;
    const halfS = size / 2;

    // 台基
    box(size + 1.8, 2.8, size + 1.8, mats.istrian, x, 1.4, z, 0, g);
    // 砖砌塔身（到 56m）
    box(size, 53, size, mats.brick, x, 3 + 26.5, z, 0, g);

    // 四角白石壁柱
    const pil = [];
    const midPil = [];
    for (let sx = -1; sx <= 1; sx += 2) {
      for (let sz = -1; sz <= 1; sz += 2) {
        pil.push({ x: x + sx * (halfS - 0.35), y: 29.5, z: z + sz * (halfS - 0.35) });
      }
    }
    inst(new THREE.BoxGeometry(1.1, 53, 1.1), mats.istrian, pil, g);
    // 每面中间两道细壁柱
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU;
      const px = Math.sin(a) * halfS, pz = Math.cos(a) * halfS;
      for (let m = -1; m <= 1; m += 2) {
        midPil.push({
          x: x + px + Math.cos(a) * m * 3.2, y: 29.5,
          z: z + pz - Math.sin(a) * m * 3.2, ry: a,
        });
      }
    }
    inst(new THREE.BoxGeometry(0.45, 53, 0.42), mats.istrian, midPil, g);
    // 白石楼层线
    [10, 27, 45].forEach(y => {
      box(size + 0.45, 0.42, size + 0.45, mats.istrian, x, y, z, 0, g);
    });

    // 钟楼（belfry）：y 56..71
    const belY = 56.2, belH = 14.6;
    const belfryGeo = wallGeo(size, belH, [
      { cx: -4.5, w: 2.4, spring: 9.4 },
      { cx: -1.5, w: 2.4, spring: 9.4 },
      { cx: 1.5, w: 2.4, spring: 9.4 },
      { cx: 4.5, w: 2.4, spring: 9.4 },
    ], 1.0);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU;
      const m = new THREE.Mesh(belfryGeo, mats.istrianWarm);
      m.position.set(x + Math.sin(a) * halfS, belY, z + Math.cos(a) * halfS);
      m.rotation.y = a;
      m.castShadow = true; m.receiveShadow = true;
      g.add(m);
    }
    // 钟室内部暗块 + 大钟
    box(size - 2, belH - 2, size - 2, mats.hole, x, belY + belH / 2 - 1, z, 0, g);
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.05, 2.4, 16, 1, true), mats.bronze);
    bell.position.set(x, belY + 8.4, z); bell.castShadow = true; g.add(bell);
    box(size + 1.2, 0.7, size + 1.2, mats.istrian, x, belY + belH + 0.35, z, 0, g);

    // 顶层小阁（砖 + 白石带）
    box(size, 6.0, size, mats.brick, x, 74.4, z, 0, g);
    [71.6, 74.0, 76.6].forEach(y => box(size + 0.4, 0.4, size + 0.4, mats.istrian, x, y, z, 0, g));

    // 绿色铜尖顶
    const copper = new THREE.MeshStandardMaterial({ color: 0x4f7f6a, roughness: 0.62, metalness: 0.35 });
    const spire = new THREE.Mesh(new THREE.ConeGeometry(size * 0.72, 18.5, 4), copper);
    spire.position.set(x, 77.6 + 9.25, z);
    spire.rotation.y = Math.PI / 4;
    spire.castShadow = true;
    g.add(spire);
    // 尖顶上的小穹顶与天使
    cyl(0.5, 0.7, 1.4, 8, mats.gold, x, 96.6, z, 0, g);
    const angel = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.38, 2.0, 8), mats.gold);
    body.position.y = 1.0; angel.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), mats.gold);
    head.position.y = 2.2; angel.add(head);
    for (let s = -1; s <= 1; s += 2) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.25, 0.85), mats.gold);
      wing.position.set(0, 1.35, s * 0.5);
      wing.rotation.x = s * 0.35;
      angel.add(wing);
    }
    angel.traverse(o => { if (o.isMesh) o.castShadow = true; });
    angel.position.set(x, 97.3, z);
    g.add(angel);

    // 底层 Loggetta（面向广场的小敞廊）
    const lg = new THREE.Group();
    const lx = x - halfS - 3.6, lz = z;
    box(7.4, 1.0, 13.0, mats.istrian, lx + 3.7, 0.5, lz, 0, lg);
    box(7.2, 6.6, 12.6, mats.marbleWarm, lx + 3.6, 4.3, lz, 0, lg);
    const logGeo = wallGeo(11.6, 6.2, [
      { cx: -3.7, w: 2.2, spring: 3.4 },
      { cx: 0, w: 2.6, spring: 3.6 },
      { cx: 3.7, w: 2.2, spring: 3.4 },
    ], 0.7);
    const logM = new THREE.Mesh(logGeo, mats.istrianWarm);
    logM.position.set(lx + 0.05, 1.0, lz);
    logM.rotation.y = -Math.PI / 2;
    logM.castShadow = true;
    lg.add(logM);
    // 廊柱
    [-5.4, -2.4, 2.4, 5.4].forEach(cz => {
      cyl(0.3, 0.34, 5.4, 10, mats.marbleWarm, lx - 0.4, 3.6, lz + cz, 0, lg);
    });
    box(8.6, 0.8, 13.4, mats.istrian, lx + 3.4, 7.6, lz, 0, lg);
    box(8.0, 0.9, 12.8, mats.marbleWarm, lx + 3.4, 8.4, lz, 0, lg);
    // 顶部栏杆与雕像
    const balus = [];
    for (let i = -6; i <= 6; i += 1.2) balus.push({ x: lx - 0.1, y: 9.3, z: lz + i });
    inst(new THREE.BoxGeometry(0.22, 1.0, 0.22), mats.whiteStone, balus, lg);
    box(0.5, 0.22, 12.6, mats.whiteStone, lx - 0.1, 9.9, lz, 0, lg);
    g.add(lg);
  })();

  /* =================================================================
     三、新旧行政官邸
     ================================================================= */
  function buildProcuratie({ p0, p1, h, bays, tagId, arcadeH = 6.4, name }) {
    const g = tag(new THREE.Group(), tagId);
    g.name = name;
    root.add(g);
    const f = frame(p0, p1);
    const u = f.len / bays;

    // 主体体量（退后，形成拱廊进深）
    const mid = f.at(f.len / 2, -12.1);
    box(f.len, h + 1.2, 21, mats.plaster, mid.x, (h + 1.2) / 2, mid.z, f.ry, g);

    // 底层连拱廊
    const panels = [];
    for (let i = 0; i < bays; i++) {
      const p = f.at(u * (i + 0.5), 0.35);
      panels.push({ x: p.x, y: 0, z: p.z, ry: f.ry });
    }
    const aw = u * 0.66;
    inst(archPanel(u, arcadeH, aw, arcadeH - 0.5 - aw / 2, 'round', 1.1), mats.istrianWarm, panels, g);

    // 拱廊立柱（增加层次）
    const colList = [];
    for (let i = 0; i <= bays; i++) {
      const p = f.at(u * i, 1.15);
      colList.push({ x: p.x, y: arcadeH / 2, z: p.z, ry: f.ry });
    }
    inst(new THREE.CylinderGeometry(0.3, 0.34, arcadeH - 0.6, 10), mats.istrianWarm, colList, g);
    inst(new THREE.BoxGeometry(0.8, 0.28, 0.8), mats.istrian, colList.map(c => ({
      x: c.x, y: arcadeH - 0.3, z: c.z, ry: c.ry,
    })), g);

    // 拱廊里的暗部
    const backs = [];
    for (let i = 0; i < bays; i++) {
      const p = f.at(u * (i + 0.5), -0.55);
      backs.push({ x: p.x, y: arcadeH / 2, z: p.z, ry: f.ry });
    }
    inst(new THREE.PlaneGeometry(u * 0.9, arcadeH * 0.96), mats.arcadeGlow, backs, g);

    // 上部墙体
    const ws = f.at(f.len / 2, 0.25);
    box(f.len, h - arcadeH, 0.9, mats.plasterWarm, ws.x, arcadeH + (h - arcadeH) / 2, ws.z, f.ry, g);

    // 两层拱窗
    const floorH = (h - arcadeH) / 2;
    const wins = [], sills = [], pilasters = [];
    for (let k = 0; k < 2; k++) {
      const y = arcadeH + floorH * k + floorH * 0.55;
      for (let i = 0; i < bays; i++) {
        const p = f.at(u * (i + 0.5), 0.75);
        wins.push({ x: p.x, y, z: p.z, ry: f.ry });
        sills.push({ x: p.x, y: y - 2.2, z: p.z, ry: f.ry });
      }
      // 楼层线
      const cp = f.at(f.len / 2, 0.5);
      box(f.len + 0.4, 0.32, 0.9, mats.istrian, cp.x, arcadeH + floorH * k, cp.z, f.ry, g);
    }
    inst(WIN, mats.win, wins, g);
    inst(new THREE.BoxGeometry(3.0, 0.22, 0.45), mats.istrian, sills, g);
    // 壁柱
    for (let i = 0; i <= bays; i++) {
      const p = f.at(u * i, 0.88);
      pilasters.push({ x: p.x, y: arcadeH + (h - arcadeH) / 2, z: p.z, ry: f.ry });
    }
    inst(new THREE.BoxGeometry(0.5, h - arcadeH, 0.5), mats.istrian, pilasters, g);

    // 檐口与女儿墙
    const c1 = f.at(f.len / 2, 0.9);
    box(f.len + 0.8, 0.75, 1.9, mats.istrian, c1.x, h + 0.3, c1.z, f.ry, g);
    box(f.len + 0.4, 0.9, 1.0, mats.marbleWarm, c1.x, h + 1.1, c1.z, f.ry, g);
    // 屋顶（双坡）
    gableRoof(g, f, f.len, 22, h + 0.4, 4.8);

    // 屋顶烟囱（增加天际线细节）
    for (let i = 3; i < bays; i += 9) {
      const p = f.at(u * i, -6.5);
      box(1.1, 2.2, 1.1, mats.plasterWarm, p.x, h + 2.6, p.z, f.ry, g);
    }
    return { group: g, frame: f };
  }

  buildProcuratie({
    p0: [PROC_N.x0, 0, northZ(PROC_N.x0)], p1: [PROC_N.x1, 0, northZ(PROC_N.x1)],
    h: PROC_N.h, bays: PROC_N.bays, tagId: 'procure', arcadeH: 6.2, name: 'procuratie-north',
  });
  buildProcuratie({
    p0: [PROC_S.x1, 0, southZ(PROC_S.x1)], p1: [PROC_S.x0, 0, southZ(PROC_S.x0)],
    h: PROC_S.h, bays: PROC_S.bays, tagId: 'procure', arcadeH: 6.6, name: 'procuratie-south',
  });

  /* =================================================================
     四、拿破仑翼楼（封闭广场西端）
     ================================================================= */
  (function buildNapoleon() {
    const g = tag(new THREE.Group(), 'napoleon');
    g.name = 'napoleon';
    const f = frame([-86, 0, 40], [-86, 0, -40]);   // 法线 +X
    const H = NAPOLEON.h;
    const L = f.len;

    // 主体
    const mid = f.at(L / 2, -7.7);
    box(L, H + 1.4, 13, mats.plaster, mid.x, (H + 1.4) / 2, mid.z, f.ry, g);

    // 底层三座大拱门（中央为凯旋门式）
    const bays = [
      { w: 18, aw: 4.4, spring: 4.6, h: 10 },
      { w: 20, aw: 12.6, spring: 6.4, h: 14 },
      { w: 18, aw: 4.4, spring: 4.6, h: 10 },
      { w: 24, aw: 3.4, spring: 3.4, h: 7 },
    ];
    let t = 0;
    bays.forEach((b, i) => {
      const c = t + b.w / 2;
      const geo = archPanel(b.w, b.h + (i === 1 ? 6 : 0), b.aw, b.spring, 'round', 1.8);
      const m = new THREE.Mesh(geo, mats.istrianWarm);
      const p = f.at(c, 0.5);
      m.position.set(p.x, 0, p.z);
      m.rotation.y = f.ry;
      m.castShadow = true; m.receiveShadow = true;
      g.add(m);
      // 门洞暗部
      const dp = f.at(c, -0.3);
      const dm = new THREE.Mesh(new THREE.PlaneGeometry(b.aw * 0.92, b.spring), mats.hole);
      dm.position.set(dp.x, b.spring * 0.5, dp.z);
      dm.rotation.y = f.ry;
      g.add(dm);
      t += b.w;
    });

    // 上部墙体 + 窗
    const ws = f.at(L / 2, 0.4);
    box(L, H - 14, 1.0, mats.plasterWarm, ws.x, 14 + (H - 14) / 2, ws.z, f.ry, g);
    const wins = [];
    for (let i = 0; i < 15; i++) {
      const p = f.at(4 + i * 5.2, 0.95);
      wins.push({ x: p.x, y: 18.6, z: p.z, ry: f.ry });
    }
    inst(WIN_L, mats.win, wins, g);
    // 楼层线
    [14, 20.5].forEach(y => {
      const cp = f.at(L / 2, 0.7);
      box(L + 0.5, 0.35, 1.1, mats.istrian, cp.x, y, cp.z, f.ry, g);
    });
    // 檐口与女儿墙
    const c1 = f.at(L / 2, 1.0);
    box(L + 1.0, 0.9, 2.2, mats.istrian, c1.x, H + 0.2, c1.z, f.ry, g);
    box(L + 0.6, 1.0, 1.2, mats.marbleWarm, c1.x, H + 1.1, c1.z, f.ry, g);
    // 屋顶（双坡）
    gableRoof(g, f, L, 14, H + 0.6, 3.8);

    // 女儿墙上的雕像
    for (let i = 0; i < 8; i++) {
      const p = f.at(6 + i * 9.8, 1.6);
      const s = new THREE.Group();
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.4, 1.7, 8), mats.whiteStone);
      b.position.y = 0.85; s.add(b);
      const hd = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), mats.whiteStone);
      hd.position.y = 1.9; s.add(hd);
      s.traverse(o => { if (o.isMesh) o.castShadow = true; });
      s.position.set(p.x, H + 1.7, p.z);
      s.rotation.y = f.ry;
      g.add(s);
    }
  })();

  /* =================================================================
     五、总督宫
     ================================================================= */
  const doge = tag(new THREE.Group(), 'doge');
  doge.name = 'doge';
  root.add(doge);

  (function buildDoge() {
    const g = doge;
    const { x0, x1, z0, z1, h } = PALACE;

    // 主体
    box(x1 - x0, h, z1 - z0, mats.plasterWarm, (x0 + x1) / 2, h / 2, (z0 + z1) / 2, 0, g);
    // 屋顶（沿潟湖立面的双坡）
    const roofF = frame([x0, 0, z1], [x1, 0, z1]);
    gableRoof(g, roofF, x1 - x0, z1 - z0, h + 0.3, 4.2);

    // 两段立面
    const facades = [
      { f: frame([x0, 0, z0], [x0, 0, z1]), bays: 12 },  // 西：面向小广场，法线 -X
      { f: frame([x0, 0, z1], [x1, 0, z1]), bays: 16 },  // 南：面向潟湖，法线 +Z
    ];

    facades.forEach(({ f, bays }) => {
      const u = f.len / bays;

      // 底层尖拱廊
      const panels = [];
      for (let i = 0; i < bays; i++) {
        const p = f.at(u * (i + 0.5), 0.55);
        panels.push({ x: p.x, y: 0, z: p.z, ry: f.ry });
      }
      const aw = u * 0.64;
      inst(archPanel(u, 7.0, aw, 7.0 - 0.6 - aw * 1.05, 'pointed', 1.4), mats.istrianWarm, panels, g);

      // 上层敞廊（更细的尖拱）
      const panels2 = [];
      for (let i = 0; i < bays; i++) {
        const p = f.at(u * (i + 0.5), 0.55);
        panels2.push({ x: p.x, y: 7.4, z: p.z, ry: f.ry });
      }
      const aw2 = u * 0.74;
      inst(archPanel(u, 6.2, aw2, 6.2 - 0.55 - aw2 * 1.05, 'pointed', 1.2), mats.istrianWarm, panels2, g);

      // 廊内暗部
      const backs = [];
      for (let i = 0; i < bays; i++) {
        const p = f.at(u * (i + 0.5), 0.08);
        backs.push({ x: p.x, y: 6.4, z: p.z, ry: f.ry });
      }
      inst(new THREE.PlaneGeometry(u * 0.92, 12.0), mats.arcadeGlow, backs, g);

      // 上层墙体：粉白菱形
      const ws = f.at(f.len / 2, 0.3);
      box(f.len, 10.2, 1.4, mats.doge, ws.x, 18.8, ws.z, f.ry, g);

      // 敞廊细柱
      const cols = [];
      for (let i = 0; i <= bays; i++) {
        const p = f.at(u * i, 1.5);
        cols.push({ x: p.x, y: 10.4, z: p.z, ry: f.ry });
      }
      inst(new THREE.CylinderGeometry(0.17, 0.2, 5.9, 8), mats.istrianWarm, cols, g);

      // 上层窗（两排）
      const wins = [];
      for (let i = 0; i < bays; i++) {
        const p = f.at(u * (i + 0.5), 1.05);
        wins.push({ x: p.x, y: 17.6, z: p.z, ry: f.ry });
      }
      inst(WIN, mats.win, wins, g);
      // 小圆窗一排
      const oculi = [];
      for (let i = 0; i < bays; i++) {
        const p = f.at(u * (i + 0.5), 1.05);
        oculi.push({ x: p.x, y: 21.4, z: p.z, ry: f.ry });
      }
      inst(new THREE.CircleGeometry(0.55, 12), mats.win, oculi, g);

      // 城垛
      const merlons = [];
      const step = 1.6;
      const n = Math.floor(f.len / step);
      for (let i = 0; i < n; i++) {
        if (i % 2) continue;
        const p = f.at(i * step + step / 2, 0.45);
        merlons.push({ x: p.x, y: 24.9, z: p.z, ry: f.ry });
      }
      inst(new THREE.BoxGeometry(1.0, 1.3, 0.5), mats.istrianWarm, merlons, g);
      // 檐口
      const cp = f.at(f.len / 2, 0.55);
      box(f.len, 0.45, 1.3, mats.istrian, cp.x, 24.1, cp.z, f.ry, g);
    });

    // Porta della Carta（大教堂与总督宫之间的哥特式门楼）
    const pg = new THREE.Group();
    const px = x0 - 0.2, pz = z0 + 2.0;
    box(7.4, 16.5, 5.2, mats.marbleWarm, px - 2.4, 8.25, pz, 0, pg);
    const pgeo = wallGeo(7.0, 15.6, [{ cx: 0, w: 3.0, spring: 6.8, type: 'pointed' }], 0.9);
    const pm = new THREE.Mesh(pgeo, mats.istrianWarm);
    pm.position.set(px, 0, pz + 0.1);
    pm.rotation.y = -Math.PI / 2;
    pm.castShadow = true;
    pg.add(pm);
    // 顶部尖饰与小尖塔
    for (let i = -1; i <= 1; i++) {
      const pin = new THREE.Mesh(new THREE.ConeGeometry(0.55, 3.0, 4), mats.whiteStone);
      pin.position.set(px + 0.2, 17.2, pz + i * 2.6);
      pin.castShadow = true;
      pg.add(pin);
    }
    const lion = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.5, 1.5), mats.gold);
    lion.position.set(px - 0.1, 16.0, pz);
    pg.add(lion);
    g.add(pg);
  })();

  /* =================================================================
     六、时钟塔
     ================================================================= */
  const clockTower = tag(new THREE.Group(), 'clock');
  clockTower.name = 'clock';
  root.add(clockTower);

  (function buildClock() {
    const g = clockTower;
    const { x, z, w, d, h } = CLOCK;

    // 底层过街拱门
    const front = wallGeo(w + 2, 9.5, [{ cx: 0, w: 4.2, spring: 5.6 }], 1.6);
    const bm = new THREE.Mesh(front, mats.istrianWarm);
    bm.position.set(x, 0, z + d / 2);
    bm.castShadow = true; bm.receiveShadow = true;
    g.add(bm);
    const bm2 = bm.clone();
    bm2.position.z = z - d / 2;
    g.add(bm2);
    // 两侧墙
    box(w + 2, 9.5, 1.2, mats.istrianWarm, x, 4.75, z - d / 2 + 0.6, 0, g);
    box(w + 2, 9.5, 1.2, mats.istrianWarm, x, 4.75, z + d / 2 - 0.6, 0, g);
    box(1.2, 9.5, d, mats.istrianWarm, x - w / 2, 4.75, z, 0, g);
    box(1.2, 9.5, d, mats.istrianWarm, x + w / 2, 4.75, z, 0, g);
    // 通道暗部
    box(w - 1, 9.0, d - 1, mats.reveal, x, 4.5, z, 0, g);

    // 上部塔身
    box(w + 1.4, 17.5, d, mats.marbleWarm, x, 9.5 + 8.75, z, 0, g);
    box(w + 2.0, 0.7, d + 0.8, mats.istrian, x, 18.1, z, 0, g);
    box(w + 2.0, 0.7, d + 0.8, mats.istrian, x, 23.4, z, 0, g);

    // 天文钟盘（朝广场 -X）
    const dial = new THREE.Mesh(new THREE.CircleGeometry(2.5, 40), mats.clock);
    dial.position.set(x - w / 2 - 0.72, 14.6, z);
    dial.rotation.y = -Math.PI / 2;
    g.add(dial);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.62, 0.16, 8, 40), mats.gold);
    ring.position.copy(dial.position);
    ring.rotation.y = -Math.PI / 2;
    g.add(ring);
    // 钟盘下的蓝色横带
    box(0.4, 1.1, w + 1.2, mats.clock, x - w / 2 - 0.55, 11.9, z, 0, g);

    // 顶部露台 + 钟 + 两个铜人 + 飞狮
    box(w + 2.4, 0.6, d + 1.2, mats.istrian, x, 24.0, z, 0, g);
    const arch2 = wallGeo(w + 1.0, 3.4, [{ cx: 0, w: 3.4, spring: 2.0 }], 0.6);
    const am = new THREE.Mesh(arch2, mats.istrianWarm);
    am.position.set(x, 24.3, z);
    am.rotation.y = -Math.PI / 2;
    am.castShadow = true;
    g.add(am);
    // 铜人
    [-1.2, 1.2].forEach(dz => {
      const fig = new THREE.Group();
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 1.5, 8), mats.darkBronze);
      b.position.y = 0.75; fig.add(b);
      const hd = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), mats.darkBronze);
      hd.position.y = 1.66; fig.add(hd);
      const hm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 6), mats.darkBronze);
      hm.position.set(0.3, 1.2, 0); hm.rotation.z = -0.5; fig.add(hm);
      fig.traverse(o => { if (o.isMesh) o.castShadow = true; });
      fig.position.set(x, 24.4, z + dz);
      g.add(fig);
    });
    // 钟
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.4, 0.9, 12, 1, true), mats.bronze);
    bell.position.set(x, 24.9, z);
    g.add(bell);
    // 顶上飞狮 + 星辰
    const lionBox = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.2, 1.8), mats.gold);
    lionBox.position.set(x, 26.9, z);
    g.add(lionBox);
    const star = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), mats.gold);
    star.position.set(x - 0.8, 25.6, z);
    g.add(star);
  })();

  return { root, pickables };
}
