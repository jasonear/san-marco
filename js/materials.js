/* =====================================================================
   程序化材质库：全部纹理用 Canvas 现场生成，不依赖任何外部贴图
   ===================================================================== */
import * as THREE from 'three';

/* ============================ 噪声工具 ============================ */
function ihash(x, y) {
  let h = (x | 0) * 374761393 + (y | 0) * 668265263;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = ihash(xi, yi), b = ihash(xi + 1, yi), c = ihash(xi, yi + 1), d = ihash(xi + 1, yi + 1);
  return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
}
function fbm(x, y, oct = 4) {
  let s = 0, amp = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { s += amp * vnoise(x * f, y * f); f *= 2.02; amp *= 0.5; }
  return s;
}

/* ============================ Canvas 工具 ============================ */
function pixelCanvas(w, h, fn) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const col = fn(x, y);
      d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}
function drawCanvas(w, h, fn) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  fn(c.getContext('2d'), w, h);
  return c;
}
const clamp255 = v => v < 0 ? 0 : v > 255 ? 255 : v | 0;

/* ============================ 纹理绘制 ============================ */
/* 广场铺地：深灰火山岩 + 白石条带，一块贴图 = 24m × 24m */
function pavingCanvas() {
  const S = 1024, M = S / 24;          // 每米像素
  const bandW = 0.55 * M;
  const cell = 12 * M;
  const slabM = 2.4 * M;
  const isBand = v => { const m = ((v % cell) + cell) % cell; return m < bandW || m >= cell - bandW; };
  return pixelCanvas(S, S, (x, y) => {
    const bx = isBand(x), by = isBand(y);
    const grain = (Math.random() - 0.5) * 8;
    if (bx || by) {
      // 白石条带，沿条带方向每 1.5m 一道接缝
      const along = bx ? y : x;
      const seam = (along % (1.5 * M)) < 1.2;
      let v = 176 + fbm(x / 30, y / 30, 3) * 22 + grain;
      if (seam) v *= 0.9;
      return [clamp255(v + 5), clamp255(v + 1), clamp255(v - 10)];
    }
    // 火山岩板 2.4m×2.4m
    const sx = Math.floor(x / slabM), sy = Math.floor(y / slabM);
    const sv = ihash(sx * 7 + 13, sy * 3 + 5);
    const stain = fbm(x / 170, y / 170, 3);
    let v = 150 + sv * 10 + stain * 14 + grain - 5;
    const jx = (x % slabM) < 1.1, jy = (y % slabM) < 1.1;
    if (jx || jy) v *= 0.95;
    return [clamp255(v * 1.04), clamp255(v * 1.0), clamp255(v * 0.95)];
  });
}

/* 伊斯特拉白石 */
function istrianCanvas() {
  const S = 512;
  return pixelCanvas(S, S, (x, y) => {
    const n = fbm(x / 90, y / 90, 4) * 34 + fbm(x / 14, y / 14, 3) * 12;
    const pore = ihash(x * 3 + 1, y * 5 + 7) > 0.994 ? -34 : 0;
    const vein = Math.abs(fbm(x / 46 + 9, y / 46 + 3, 4) - 0.52) < 0.012 ? -26 : 0;
    const v = 196 + n + pore + vein;
    return [clamp255(v + 10), clamp255(v + 2), clamp255(v - 14)];
  });
}

/* 彩色大理石板 */
function marbleCanvas() {
  const S = 512;
  return pixelCanvas(S, S, (x, y) => {
    const t = fbm(x / 70 + 3, y / 70 + 11, 5);
    const v = Math.abs(t - 0.5);
    const vein = Math.max(0, 1 - v * 46);
    const base = 226 + fbm(x / 30, y / 30, 3) * 20;
    return [
      clamp255(base - vein * 62),
      clamp255(base - vein * 52 - 4),
      clamp255(base - vein * 44 - 16),
    ];
  });
}

/* 砖 */
function brickCanvas() {
  const S = 512, hRow = 15, wBrick = 34, mortar = 3;
  return pixelCanvas(S, S, (x, y) => {
    const row = Math.floor(y / hRow);
    const off = (row % 2) * (wBrick / 2);
    const bx = Math.floor((x + off) / wBrick);
    const inMortar = (y % hRow) < mortar || ((x + off) % wBrick) < mortar;
    const tint = ihash(bx * 3, row * 5);
    if (inMortar) {
      const v = 150 + fbm(x / 10, y / 10, 3) * 22;
      return [clamp255(v + 8), clamp255(v), clamp255(v - 18)];
    }
    let v = 112 + tint * 40 + fbm(x / 20, y / 20, 3) * 20;
    return [clamp255(v * 1.14), clamp255(v * 0.9), clamp255(v * 0.79)];
  });
}

/* 屋顶陶瓦 */
function tileCanvas() {
  const S = 512;
  return pixelCanvas(S, S, (x, y) => {
    const row = y % 26;
    const rib = x % 20;
    let shade = 1;
    shade *= 0.9 + 0.28 * Math.sin((rib / 20) * Math.PI);      // 筒瓦弧面
    if (row < 3) shade *= 0.62;                                 // 瓦缝
    shade *= 0.88 + fbm(x / 22, y / 22, 3) * 0.28;
    const v = 150 * shade;
    return [clamp255(v * 1.05), clamp255(v * 0.68), clamp255(v * 0.52)];
  });
}

/* 铅皮穹顶 */
function leadCanvas() {
  const S = 256;
  return pixelCanvas(S, S, (x, y) => {
    let v = 116 + fbm(x / 40, y / 40, 4) * 26;
    const rib = x % 32;
    if (rib < 2) v *= 0.66;
    else if (rib < 4) v *= 1.12;
    const patina = fbm(x / 12 + 5, y / 12 + 2, 3);
    return [clamp255(v * 0.9), clamp255(v * 0.97 + patina * 8), clamp255(v * 1.04)];
  });
}

/* 金底马赛克（教堂拱门上方） */
function mosaicCanvas() {
  const S = 512, T = 10;
  return pixelCanvas(S, S, (x, y) => {
    const tx = Math.floor(x / T), ty = Math.floor(y / T);
    const grout = (x % T) < 1.6 || (y % T) < 1.6;
    const h = ihash(tx * 5, ty * 7);
    if (grout) return [58, 42, 18];
    const v = 0.72 + h * 0.38;
    const wave = fbm(x / 60, y / 60, 3) * 0.3;
    return [clamp255(198 * v + wave * 40), clamp255(150 * v + wave * 26), clamp255(58 * v + wave * 10)];
  });
}

/* 总督宫上层：粉白菱形图案 */
function dogeCanvas() {
  const S = 512, cell = 132;
  return pixelCanvas(S, S, (x, y) => {
    const g = (Math.random() - 0.5) * 6;
    const d1 = Math.abs(((x + y) % cell) - cell / 2);
    const d2 = Math.abs(((x - y + 1000) % cell) - cell / 2);
    const line = Math.min(d1, d2);
    let v = 206 + fbm(x / 40, y / 40, 3) * 18 + g;
    if (line < 3.5) {
      return [clamp255(224 + g), clamp255(214 + g), clamp255(200 + g)];
    }
    if (line < 6) v *= 0.97;
    return [clamp255(v + 6), clamp255(v - 14), clamp255(v - 22)];
  });
}

/* 抹灰墙 */
function plasterCanvas() {
  const S = 256;
  return pixelCanvas(S, S, (x, y) => {
    const v = 212 + fbm(x / 50, y / 50, 4) * 30 + (Math.random() - 0.5) * 6;
    return [clamp255(v + 8), clamp255(v), clamp255(v - 18)];
  });
}

/* 金色铜面（马、天使、雕像） */
function goldCanvas() {
  const S = 256;
  return pixelCanvas(S, S, (x, y) => {
    const n = fbm(x / 40 + 2, y / 40 + 7, 4);
    const v = 0.7 + n * 0.55;
    return [clamp255(212 * v), clamp255(158 * v), clamp255(66 * v)];
  });
}

/* 威尼斯共和国旗：红底金边 + 飞狮 */
function flagCanvas() {
  return drawCanvas(512, 344, (g, w, h) => {
    g.fillStyle = '#8d1b2c';
    g.fillRect(0, 0, w, h);
    // 金色流苏边
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#d8a84a'); grd.addColorStop(0.5, '#f0cf86'); grd.addColorStop(1, '#c9932f');
    g.strokeStyle = grd; g.lineWidth = 12;
    g.strokeRect(6, 6, w - 12, h - 12);
    // 飞狮
    g.save();
    g.translate(w / 2, h / 2 + 8);
    g.fillStyle = '#e8c46a';
    // 身体
    g.beginPath();
    g.ellipse(0, 22, 62, 40, 0, 0, Math.PI * 2);
    g.fill();
    // 后腿 + 尾
    g.beginPath(); g.moveTo(-56, 44); g.quadraticCurveTo(-96, 66, -104, 26);
    g.quadraticCurveTo(-96, 52, -70, 30); g.closePath(); g.fill();
    // 前腿
    g.fillRect(-34, 48, 14, 26); g.fillRect(-8, 50, 14, 26); g.fillRect(20, 48, 14, 24);
    // 头
    g.beginPath(); g.ellipse(58, -12, 26, 22, -0.15, 0, Math.PI * 2); g.fill();
    // 鬃毛
    g.beginPath(); g.arc(58, -12, 31, 0, Math.PI * 2); g.fillStyle = '#f4d790'; g.fill();
    g.fillStyle = '#e8c46a';
    g.beginPath(); g.ellipse(58, -12, 25, 20, -0.15, 0, Math.PI * 2); g.fill();
    // 翅膀
    for (let i = 0; i < 4; i++) {
      g.save();
      g.translate(-10 + i * 7, -6);
      g.rotate(-0.55 - i * 0.16);
      g.beginPath(); g.ellipse(-26, -26, 40, 11, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    // 书
    g.fillStyle = '#f6e7b8';
    g.fillRect(62, 6, 40, 30);
    g.strokeStyle = '#8d1b2c'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(82, 8); g.lineTo(82, 34); g.stroke();
    g.restore();
  });
}

/* 拱形窗（带白石窗套）：RGBA，拱外透明，可 alphaTest 裁切 */
function archPath(g, x, y, w, h) {
  const r = w / 2;
  g.beginPath();
  g.moveTo(x, y + h);
  g.lineTo(x, y + r);
  g.arc(x + r, y + r, r, Math.PI, 0);
  g.lineTo(x + w, y + h);
  g.closePath();
}
function windowCanvas() {
  return drawCanvas(256, 384, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    // 白石窗套
    archPath(g, 8, 8, w - 16, h - 12);
    g.fillStyle = '#ded3bd'; g.fill();
    g.strokeStyle = 'rgba(90,80,64,.55)'; g.lineWidth = 3; g.stroke();
    // 玻璃
    const gl = g.createLinearGradient(0, 20, w, h);
    gl.addColorStop(0, '#33414f'); gl.addColorStop(0.45, '#1b2430'); gl.addColorStop(1, '#0d1319');
    archPath(g, 26, 26, w - 52, h - 44);
    g.fillStyle = gl; g.fill();
    // 高光斜带
    g.save();
    archPath(g, 26, 26, w - 52, h - 44); g.clip();
    const hl = g.createLinearGradient(0, 0, w, h);
    hl.addColorStop(0, 'rgba(180,205,230,.16)'); hl.addColorStop(0.5, 'rgba(180,205,230,0)');
    g.fillStyle = hl; g.fillRect(0, 0, w, h);
    g.restore();
    // 窗棂
    g.strokeStyle = '#cfc3ac'; g.lineWidth = 7;
    g.beginPath(); g.moveTo(w / 2, 40); g.lineTo(w / 2, h - 20); g.stroke();
    g.lineWidth = 5;
    g.beginPath(); g.moveTo(30, h * 0.52); g.lineTo(w - 30, h * 0.52); g.stroke();
    // 窗台
    g.fillStyle = '#d5c9b2'; g.fillRect(4, h - 22, w - 8, 14);
  });
}
function windowGlowCanvas() {
  return drawCanvas(256, 384, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    const gl = g.createRadialGradient(w / 2, h * 0.55, 10, w / 2, h * 0.55, w * 0.8);
    gl.addColorStop(0, '#ffe0a8'); gl.addColorStop(0.55, '#ffb45e'); gl.addColorStop(1, '#7a4413');
    archPath(g, 26, 26, w - 52, h - 44);
    g.fillStyle = gl; g.fill();
    // 窗棂遮黑
    g.strokeStyle = '#000'; g.lineWidth = 7;
    g.beginPath(); g.moveTo(w / 2, 40); g.lineTo(w / 2, h - 20); g.stroke();
    g.lineWidth = 5;
    g.beginPath(); g.moveTo(30, h * 0.52); g.lineTo(w - 30, h * 0.52); g.stroke();
  });
}

/* 咖啡馆条纹遮阳篷 */
function awningCanvas() {
  return pixelCanvas(512, 256, (x, y) => {
    const stripe = Math.floor(x / 44) % 2 === 0;
    const v = 0.92 + fbm(x / 40, y / 40, 3) * 0.14 + (Math.random() - 0.5) * 0.05;
    return stripe
      ? [clamp255(150 * v), clamp255(38 * v), clamp255(40 * v)]
      : [clamp255(232 * v), clamp255(220 * v), clamp255(198 * v)];
  });
}

/* 时钟塔天文钟表盘 */
function clockCanvas() {
  return drawCanvas(512, 512, (g, w, h) => {
    const cx = w / 2, cy = h / 2;
    g.clearRect(0, 0, w, h);
    // 外圈金色
    const ring = g.createRadialGradient(cx, cy, 150, cx, cy, 250);
    ring.addColorStop(0, '#1d4d86'); ring.addColorStop(0.86, '#153a66'); ring.addColorStop(1, '#2a5b96');
    g.fillStyle = ring;
    g.beginPath(); g.arc(cx, cy, 246, 0, Math.PI * 2); g.fill();
    g.lineWidth = 10; g.strokeStyle = '#c79a3e';
    g.beginPath(); g.arc(cx, cy, 240, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(cx, cy, 196, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(cx, cy, 118, 0, Math.PI * 2); g.stroke();
    // 两圈刻度：外圈 24 时，内圈黄道十二宫
    g.strokeStyle = '#e3c378'; g.fillStyle = '#ead08a';
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 - Math.PI / 2;
      const r0 = i % 2 ? 208 : 200;
      g.lineWidth = i % 6 === 0 ? 5 : 2;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      g.lineTo(cx + Math.cos(a) * 236, cy + Math.sin(a) * 236);
      g.stroke();
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      g.save();
      g.translate(cx + Math.cos(a) * 158, cy + Math.sin(a) * 158);
      g.rotate(a + Math.PI / 2);
      g.fillStyle = '#e8cd84';
      g.beginPath();
      g.moveTo(0, -15); g.lineTo(11, 4); g.lineTo(-11, 4);
      g.closePath(); g.fill();
      g.restore();
    }
    // 中心：金色太阳
    const sun = g.createRadialGradient(cx, cy, 4, cx, cy, 108);
    sun.addColorStop(0, '#ffe9a8'); sun.addColorStop(0.55, '#e0ad4c'); sun.addColorStop(1, '#8c6320');
    g.fillStyle = sun;
    g.beginPath(); g.arc(cx, cy, 106, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#f2d795'; g.lineWidth = 4;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * 72, cy + Math.sin(a) * 72);
      g.lineTo(cx + Math.cos(a) * 102, cy + Math.sin(a) * 102);
      g.stroke();
    }
    // 指针
    g.strokeStyle = '#3a2a12'; g.lineWidth = 7;
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + 60, cy - 44); g.stroke();
    g.fillStyle = '#f6e3ad';
    g.beginPath(); g.arc(cx, cy, 11, 0, Math.PI * 2); g.fill();
    // 月亮小圆
    g.fillStyle = '#e9d3a0';
    g.beginPath(); g.arc(cx - 74, cy + 62, 26, 0, Math.PI * 2); g.fill();
  });
}

/* ============================ 材质装配 ============================ */
export function createMaterials(renderer) {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  function tex(canvas, rx = 1, ry = 1) {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = aniso;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  function texOnce(canvas) {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = aniso;
    return t;
  }

  const c = {
    paving: pavingCanvas(), istrian: istrianCanvas(), marble: marbleCanvas(),
    brick: brickCanvas(), tile: tileCanvas(), lead: leadCanvas(),
    mosaic: mosaicCanvas(), doge: dogeCanvas(), plaster: plasterCanvas(),
    gold: goldCanvas(), flag: flagCanvas(), clock: clockCanvas(),
    win: windowCanvas(), winGlow: windowGlowCanvas(), awning: awningCanvas(),
  };

  const T = {
    paving: tex(c.paving, 172 / 24, 1),
    istrian: tex(c.istrian, 2, 2),
    marble: tex(c.marble, 2, 2),
    brick: tex(c.brick, 3, 3),
    tile: tex(c.tile, 3, 3),
    lead: tex(c.lead, 4, 2),
    mosaic: tex(c.mosaic, 2, 2),
    doge: tex(c.doge, 3, 2.2),
    plaster: tex(c.plaster, 2, 2),
    gold: tex(c.gold, 1, 1),
    flag: texOnce(c.flag),
    clock: texOnce(c.clock),
    win: texOnce(c.win),
    winGlow: texOnce(c.winGlow),
  };
  T.awning = tex(c.awning, 2, 1);

  const std = o => new THREE.MeshStandardMaterial(o);

  const mats = {
    paving: std({ map: T.paving, roughness: 0.88, metalness: 0.02, color: 0xffffff }),
    istrian: std({ map: T.istrian, roughness: 0.8, color: 0xffffff }),
    istrianWarm: std({ map: T.istrian, roughness: 0.78, color: 0xf0e0c8 }),
    marble: std({ map: T.marble, roughness: 0.42, metalness: 0.03, color: 0xfff6e8 }),
    marbleWarm: std({ map: T.marble, roughness: 0.4, color: 0xf2ddc4 }),
    brick: std({ map: T.brick, roughness: 0.94, color: 0xffffff }),
    tile: std({ map: T.tile, roughness: 0.86, color: 0xffffff }),
    lead: std({ map: T.lead, roughness: 0.6, metalness: 0.18, color: 0xd8dce0, envMapIntensity: 1.0 }),
    mosaic: std({
      map: T.mosaic, roughness: 0.46, metalness: 0.3,
      emissive: new THREE.Color(0xffb347), emissiveMap: T.mosaic, emissiveIntensity: 0.45,
    }),
    doge: std({ map: T.doge, roughness: 0.74, color: 0xffffff }),
    plaster: std({ map: T.plaster, roughness: 0.9, color: 0xf4e8d2 }),
    plasterWarm: std({ map: T.plaster, roughness: 0.9, color: 0xe8cfa8 }),
    gold: std({ map: T.gold, color: 0xf0c25c, metalness: 0.88, roughness: 0.3, envMapIntensity: 2.2 }),
    bronze: std({ color: 0x7d6234, metalness: 0.92, roughness: 0.4, envMapIntensity: 1.2 }),
    darkBronze: std({ color: 0x4a3c26, metalness: 0.85, roughness: 0.55 }),
    iron: std({ color: 0x23262b, metalness: 0.75, roughness: 0.55 }),
    darkWood: std({ color: 0x2c2119, roughness: 0.82 }),
    redWood: std({ color: 0x5a1f22, roughness: 0.75 }),
    whiteStone: std({ color: 0xe4dccb, roughness: 0.62 }),
    stone: std({ map: T.istrian, color: 0xb8b0a0, roughness: 0.9 }),
    darkStone: std({ color: 0x3a3833, roughness: 0.85 }),
    reveal: std({ color: 0x33261a, roughness: 1.0 }),
    // 拱廊内侧：夜里像被店内灯光染暖
    arcadeGlow: std({ color: 0x2a1d12, roughness: 1.0, emissive: new THREE.Color(0xff9a4a), emissiveIntensity: 0.02 }),
    hole: new THREE.MeshBasicMaterial({ color: 0x090a0d }),
    glass: std({ color: 0x16202c, roughness: 0.16, metalness: 0.6 }),
    // 夜晚会点亮的窗（白石窗套 + 玻璃发光）
    win: std({
      map: T.win, alphaTest: 0.45, roughness: 0.62, metalness: 0.05,
      emissive: new THREE.Color(0xffb266), emissiveMap: T.winGlow, emissiveIntensity: 0,
    }),
    window: std({ color: 0x1a1f26, roughness: 0.3, metalness: 0.2, emissive: new THREE.Color(0xffb463), emissiveIntensity: 0 }),
    windowCool: std({ color: 0x1a1f26, roughness: 0.3, metalness: 0.2, emissive: new THREE.Color(0xffd9a0), emissiveIntensity: 0 }),
    // 咖啡馆遮阳篷
    awning: std({ map: T.awning, roughness: 0.88, side: THREE.DoubleSide }),
    cloth: std({ color: 0xe8dfcb, roughness: 0.95 }),
    lampGlass: std({ color: 0xfff0c8, emissive: new THREE.Color(0xffb45a), emissiveIntensity: 0 }),
    cushion: std({ color: 0x7a1e2a, roughness: 0.8 }),
    flag: std({ map: T.flag, side: THREE.DoubleSide, roughness: 0.9 }),
    clock: std({ map: T.clock, roughness: 0.5, metalness: 0.3, emissive: new THREE.Color(0x2a4a7a), emissiveMap: T.clock, emissiveIntensity: 0.25 }),
  };

  const windowMats = [mats.win, mats.window, mats.windowCool];
  const lampMats = [mats.lampGlass];

  return { mats, T, windowMats, lampMats };
}
