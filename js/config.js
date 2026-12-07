/* =====================================================================
   圣马可广场 · 共享常量 / 真实尺度（1 单位 = 1 米）
   广场长轴沿 X 轴：西端 x=-86，东端 x=+86（大教堂立面）
   北侧为旧行政官邸，南侧为新行政官邸，东端南侧接小广场与潟湖
   ===================================================================== */

export const P = {
  westX: -86,
  eastX: 86,
  westHalfZ: 40,   // 西端半宽（总宽 80m，实际约 82m）
  eastHalfZ: 27,   // 东端半宽（总宽 54m，实际约 57m）
};

P.length = P.eastX - P.westX;                 // 172
P.taper = (P.westHalfZ - P.eastHalfZ) / P.length; // 0.0756（每向前 1m 收 7.6cm）

/** 广场南北边缘相对中轴的收分量 */
function edge(x) {
  return (x - P.westX) * P.taper;
}
/** 北侧立面线 z(x)：-40 → -27 */
export function northZ(x) {
  return -P.westHalfZ + edge(x);
}
/** 南侧立面线 z(x)：40 → 27 */
export function southZ(x) {
  return P.westHalfZ - edge(x);
}

/* 主要体量的定位 */
export const BASILICA = {
  facadeX: 86,          // 正立面所在平面
  halfW: 26,            // 立面总宽 52m
  bodyDepth: 74,        // 主体进深
  facadeH: 24.5,        // 立面总高
  roofY: 25.5,
};

export const CAMPANILE = {
  x: 58, z: 40, size: 12, height: 98.6,
};

export const PALACE = {          // 总督宫
  x0: 96, x1: 176,
  z0: 40, z1: 100,
  h: 25,
};

export const CLOCK = {           // 时钟塔
  x: 88, z: -32, w: 11, d: 12, h: 27,
};

export const PROC_N = {          // 旧行政官邸（北）
  x0: -86, x1: 84, depth: 21, h: 17.4, bays: 50,
};

export const PROC_S = {          // 新行政官邸（南）
  x0: -86, x1: 50, depth: 21, h: 19.2, bays: 40,
};

export const NAPOLEON = {        // 拿破仑翼楼（西端封闭）
  x: -86, depth: 11, halfZ: 40, h: 23,
};

export const PIAZZETTA = { x0: 50, x1: 96, z0: 30, z1: 100 };
export const MOLO = { z0: 100, z1: 114 };

/* 相机预设视角 */
export const VIEWS = {
  overview:  { pos: [-66, 20, 20], target: [78, 14, -5] },
  aerial:    { pos: [-196, 156, 168], target: [56, 0, 16] },
  basilica:  { pos: [20, 8.5, 5], target: [92, 17, 0] },
  campanile: { pos: [-2, 3.6, 86], target: [58, 50, 40] },
  doge:      { pos: [52, 10, 42], target: [134, 17, 86] },
  clock:     { pos: [46, 10, -8], target: [88, 18, -32] },
  columns:   { pos: [42, 3.4, 58], target: [72, 12, 92] },
  florian:   { pos: [4, 3.4, 14], target: [32, 5, 36] },
  procure:   { pos: [22, 9, 10], target: [-24, 13, -30] },
  molo:      { pos: [24, 5.5, 130], target: [74, 11, 44] },
  napoleon:  { pos: [14, 12, 3], target: [-90, 14, 0] },
};

/* 地标：点击讲解 + 相机预设 */
export const LANDMARKS = [
  {
    id: 'piazza', title: '圣马可广场', en: 'Piazza San Marco',
    anchor: [0, 1, 0], view: 'overview',
    tags: ['约 175m × 82m', '梯形平面', '欧洲最美客厅'],
    text: '威尼斯政治、宗教与社交的中心。广场呈梯形：西端宽约 82 米，向东收窄至约 57 米；铺地由深灰火山岩与白色伊斯特拉石条带拼成几何图案。拿破仑曾称它为“欧洲最美的客厅”。',
  },
  {
    id: 'basilica', title: '圣马可大教堂', en: 'Basilica di San Marco',
    anchor: [86, 20, 0], view: 'basilica',
    tags: ['1063–1094 重建', '五穹顶', '8000㎡ 金马赛克'],
    text: '828 年为安放从亚历山大港迎回的圣马可遗骨而建，现存建筑 1063 年动工、1094 年祝圣，为拜占庭式五穹顶形制。立面上方的四匹镀金青铜马，是 1204 年第四次十字军东征自君士坦丁堡掠来（原件今存教堂博物馆）。',
  },
  {
    id: 'campanile', title: '圣马可钟楼', en: 'Campanile di San Marco',
    anchor: [58, 66, 40], view: 'campanile',
    tags: ['高 98.6m', '1514 完成', '1912 原样重建'],
    text: '威尼斯最高建筑之一，高 98.6 米。1514 年建成，1902 年 7 月 14 日整体倒塌，1912 年依照“dov\'era, com\'era”（在何处、如何）的原则原样重建。塔顶立金色加百列天使，砖砌方塔与绿色铜尖顶是潟湖上的地标。',
  },
  {
    id: 'doge', title: '总督宫', en: 'Palazzo Ducale',
    anchor: [100, 16, 70], view: 'doge',
    tags: ['哥特式', '威尼斯共和国', '丁托列托《天堂》'],
    text: '威尼斯共和国元首官邸与权力中心。14–15 世纪重建的哥特式立面：下两层为白色石造尖拱廊，上层是粉色与白色菱形图案的墙体；大议会厅内有丁托列托的巨幅《天堂》。叹息桥由此连接新监狱。',
  },
  {
    id: 'clock', title: '时钟塔', en: 'Torre dell\'Orologio',
    anchor: [88, 20, -32], view: 'clock',
    tags: ['1496–1499', '天文钟', '青铜摩尔人'],
    text: '1496–1499 年建造，底层拱门通向梅尔切里亚街。天文钟同时显示时辰、月相与黄道十二宫；顶层露台上两尊青铜“摩尔人”按点敲钟，正中是圣马可飞狮与金色星辰。',
  },
  {
    id: 'columns', title: '两根石柱', en: 'Le Colonne di San Marco',
    anchor: [72, 10, 92], view: 'columns',
    tags: ['花岗岩', '飞狮', '圣托达洛'],
    text: '小广场临水处的两根花岗岩石柱：东侧柱顶是圣马可飞狮——威尼斯的守护神，西侧是圣托达洛。两柱之间的空地在中世纪曾是公开行刑之处，因此威尼斯人至今忌讳从两柱之间走过。',
  },
  {
    id: 'florian', title: '花神咖啡馆', en: 'Caffè Florian',
    anchor: [26, 4, 37], view: 'florian',
    tags: ['1720 年开业', '最古老咖啡馆之一', '拱廊下'],
    text: '1720 年 12 月 29 日开业，是欧洲持续营业最久的咖啡馆之一。坐落于新行政官邸拱廊下，十八世纪起便是威尼斯社交客厅，卡萨诺瓦、拜伦、普鲁斯特都曾是座上客。',
  },
  {
    id: 'procure', title: '新旧行政官邸', en: 'Procuratie',
    anchor: [-30, 12, -30], view: 'procure',
    tags: ['约 50 孔拱廊', '1514 起建', '拿破仑翼楼'],
    text: '环绕广场三面的行政官邸：北侧旧行政官邸（1514 年起建，约 50 孔连续拱廊），南侧新行政官邸（1583–1640）。西端由拿破仑翼楼（1807–1814）封闭，广场因此成为一个完整的长方形“客厅”。',
  },
  {
    id: 'molo', title: '小广场与码头', en: 'Piazzetta & Molo',
    anchor: [42, 2, 106], view: 'molo',
    tags: ['潟湖', '贡多拉', '圣乔治岛'],
    text: '广场与潟湖之间的过渡空间。码头边系着贡多拉与水上巴士，对岸可见圣乔治·马焦雷岛（San Giorgio Maggiore）的教堂穹顶与钟楼。这里也是从水上进入圣马可广场的仪式性入口。',
  },
  {
    id: 'napoleon', title: '拿破仑翼楼', en: 'Ala Napoleonica',
    anchor: [-86, 14, 0], view: 'napoleon',
    tags: ['1807–1814', '封闭西端', '凯旋门'],
    text: '1807–1814 年间由拿破仑下令建造，连接南北两侧行政官邸、封闭广场西端，中央设三券凯旋门式入口。如今的科雷尔博物馆入口便在此处。',
  },
];

export const LANDMARK_BY_ID = Object.fromEntries(LANDMARKS.map(l => [l.id, l]));
