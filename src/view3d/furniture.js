// 通用家具 3D 模型：現有元件庫所有類型的簡化模型（局部座標：原點＝平面左上角、x∈[0,w]、z∈[0,d]、正面朝 +z、地面 y=0）
import { curveGeom, subPath } from "../shapes/curve.js";

/**
 * 建立通用模型；回傳 THREE.Group（已套用離地高度 elev），不支援的類型回傳 null。
 * ctx：{ THREE, K（kit）, M（通用材質）, mat(id), spec, itemH, itemElev, doors（0 關～1 全開） }
 */
export function buildGeneric(it, ctx) {
  const { THREE, M } = ctx;
  const f = GEN[it.type];
  const g = new THREE.Group();
  const w = it.w,
    d = it.d,
    h = ctx.itemH(it);
  const main = it.mat ? ctx.mat(it.mat) : null;
  if (f) {
    const r = f(g, w, d, h, it, ctx, main);
    if (r === null) return null;
  } else if (h > 0) ctx.K.boxAt(g, 0, 0, 0, w, h, d, main || M.offwhite);
  else return null;
  g.position.y = ctx.itemElev(it);
  return g;
}

// 共用零件
function legs(g, K, w, d, h, mat, s = 4, inset = 3) {
  for (const [x, z] of [
    [inset, inset],
    [w - inset - s, inset],
    [inset, d - inset - s],
    [w - inset - s, d - inset - s],
  ])
    K.boxAt(g, x, 0, z, s, h, s, mat);
}
function table(g, ctx, w, d, h, main, top = 3) {
  const { K, M } = ctx;
  K.boxAt(g, 0, h - top, 0, w, top, d, main || M.wood);
  legs(g, K, w, d, h - top, M.woodDark, 4.5, 4);
}
/** 櫃體：門片分割線與把手；opts.open 開放層架、opts.glass 玻璃門、opts.drawers 抽屜數、opts.slide 拉門 */
function casework(g, ctx, w, d, h, main, opts = {}) {
  const { K, M } = ctx;
  const body = main || M.white;
  const toe = opts.toe ?? (h > 60 ? 6 : 0);
  if (toe) K.boxAt(g, 2, 0, 2, w - 4, toe, d - 6, M.groove);
  if (opts.open) {
    const t = 1.8;
    K.boxAt(g, 0, toe, 0, t, h - toe, d, body);
    K.boxAt(g, w - t, toe, 0, t, h - toe, d, body);
    K.boxAt(g, 0, toe, 0, w, t, d, body);
    K.boxAt(g, 0, h - t, 0, w, t, d, body);
    K.boxAt(g, 0, toe, 0, w, h - toe, 1, body);
    const n = Math.max(1, Math.round((h - toe) / 35));
    for (let i = 1; i < n; i++) K.boxAt(g, t, toe + ((h - toe) * i) / n, 1, w - 2 * t, t, d - 1, body);
    const cols = Math.max(1, Math.round(w / 80));
    for (let i = 1; i < cols; i++) K.boxAt(g, (w * i) / cols - t / 2, toe, 1, t, h - toe, d - 1, body);
    return;
  }
  K.boxAt(g, 0, toe, 0, w, h - toe, d - 1.8, body);
  const doors = opts.drawers ? 1 : Math.max(1, Math.round(w / (opts.slide ? 90 : 45)));
  const fh = h - toe - 0.6;
  const open = Math.max(0, Math.min(1, ctx.doors || 0));
  if (opts.drawers) {
    const n = opts.drawers;
    for (let i = 0; i < n; i++) {
      const y = toe + (fh * i) / n + 0.3,
        hh = fh / n - 0.6,
        pull = open * Math.min(d * 0.6, 40) * (i === n - 1 ? 1 : 0.5);
      K.boxAt(g, 0.3, y, d - 1.8 + pull, w - 0.6, hh, 1.8, body);
      K.boxAt(g, w / 2 - 8, y + hh - 5, d + pull, 16, 1.4, 1.6, M.handle);
    }
    return;
  }
  const dw = w / doors;
  for (let i = 0; i < doors; i++) {
    const x0 = i * dw + 0.3,
      ww = dw - 0.6;
    const left = i % 2 === 0;
    const leafMat = opts.glass ? M.glassDoor : body;
    if (opts.slide) {
      const sl = (i % 2 ? -1 : 1) * open * ww * 0.5;
      K.boxAt(g, x0 + sl, toe + 0.3, d - (i % 2 ? 1.8 : 3.6), ww, fh, 1.8, leafMat);
      continue;
    }
    // 開門：以外側為鉸鏈
    const pivot = new ctx.THREE.Group();
    pivot.position.set(left ? x0 : x0 + ww, toe + 0.3, d);
    pivot.rotation.y = (left ? -1 : 1) * open * (Math.PI / 2) * 0.95;
    const leaf = K.box(ww, fh, 1.8, leafMat);
    leaf.position.set(left ? 0 : -ww, 0, -1.8);
    pivot.add(leaf);
    if (opts.glass) K.boxAt(pivot, left ? 0 : -ww, 0, -1.9, ww, 3, 2, body);
    K.boxAt(pivot, left ? ww - 4 : -ww + 2.6, fh * (h > 150 ? 0.45 : 0.75), 0, 1.4, 14, 1.6, M.handle);
    g.add(pivot);
  }
}
function bedBase(g, ctx, w, d, h, n, it, main) {
  const { K, M } = ctx;
  // 床架（木或布）、軟包床頭板、床墊、被子、枕頭、床尾毯
  const frameH = Math.max(14, h - 24),
    head = 8;
  const frame = main || M.wood;
  K.soft(g, 0, 4, head, w, frameH - 4, d - head, frame, { r: 2, seg: 4 });
  for (const [x, z] of [
    [5, head + 5],
    [w - 5, head + 5],
    [5, d - 5],
    [w - 5, d - 5],
  ])
    K.leg(g, x, z, 5, 2.2, 1.8, M.woodDark);
  K.soft(g, 0, 0, 0, w, Math.min(110, h + 55), head, main || M.fabricLight, { r: 3.5, bulge: 0, seg: 8 });
  // 軟包床頭：分成兩三塊直條
  const nb = w > 150 ? 3 : 2,
    bw = (w - 6) / nb;
  for (let i = 0; i < nb; i++)
    K.soft(g, 3 + i * bw + 0.5, frameH + 8, head - 1, bw - 1, Math.min(70, h + 40), 6, M.fabricLight, {
      r: 2.5,
      bulge: 0,
      seg: 6,
    }).scale.z = 1.25;
  const mH = h - frameH;
  K.soft(g, 2, frameH, head + 1, w - 4, mH, d - head - 3, M.mattress, { r: 5, bulge: 1.2, seg: 10 });
  // 被子：蓋住床尾 2/3，兩側垂下
  const dz = (d - head) * 0.36 + head;
  K.soft(g, -1.5, frameH + mH * 0.35, dz, w + 3, mH * 0.65 + 4, d - dz + 1.5, M.fabricLight, {
    r: 4,
    bulge: 2.5,
    seg: 12,
  });
  // 床尾毯（點綴色）
  K.soft(g, -2, frameH + mH * 0.35 + 1, d - 52, w + 4, mH * 0.65 + 5, 34, M.fabricWarm, { r: 3.5, bulge: 1.5, seg: 8 });
  // 枕頭：圓鼓鼓、靠著床頭微微傾斜
  const pw = n === 2 ? Math.min(70, (w - 18) / 2) : Math.min(62, w - 16);
  const gap = (w - n * pw) / (n + 1);
  for (let i = 0; i < n; i++) {
    const p = K.soft(g, gap + i * (pw + gap), h - 2, head + 3, pw, 14, 42, M.pillow, {
      r: 6,
      bulge: 3,
      sag: 1,
      seg: 10,
    });
    p.rotation.x = -0.35;
  }
}
function sofaGen(g, ctx, w, d, h, seats, main) {
  const { K, M } = ctx;
  const fab = main || M.fabric;
  const legH = 10,
    arm = Math.min(18, w * 0.12),
    back = Math.min(22, d * 0.26),
    seatH = 44,
    armH = 62;
  // 木腳
  for (const [x, z] of [
    [6, 6],
    [w - 6, 6],
    [6, d - 6],
    [w - 6, d - 6],
  ])
    K.leg(g, x, z, legH, 2, 1.4, M.woodDark);
  // 底座、扶手、靠背框
  K.soft(g, 0, legH, 0, w, seatH - legH - 12, d, fab, { r: 3, seg: 6 });
  K.soft(g, 0, legH, 0, arm, armH - legH, d, fab, { r: arm * 0.42, bulge: 1.5, seg: 8 });
  K.soft(g, w - arm, legH, 0, arm, armH - legH, d, fab, { r: arm * 0.42, bulge: 1.5, seg: 8 });
  K.soft(g, arm - 1, legH, 0, w - 2 * arm + 2, h - legH - 4, back, fab, { r: 5, bulge: 1, seg: 8 });
  // 坐墊與靠墊：鼓鼓的、靠墊往後傾
  const n = seats || Math.max(1, Math.round((w - 2 * arm) / 65));
  const cw = (w - 2 * arm) / n;
  for (let i = 0; i < n; i++) {
    K.soft(g, arm + i * cw + 0.6, seatH - 13, back - 1, cw - 1.2, 15, d - back - 1, M.cushion, {
      r: 5,
      bulge: 2.2,
      sag: 0.5,
      seg: 10,
    });
    const b = K.soft(g, arm + i * cw + 1, seatH + 1, back - 3, cw - 2, h - seatH + 2, 17, M.cushion, {
      r: 7,
      bulge: 0,
      seg: 10,
    });
    b.rotation.x = -0.16;
    b.scale.z = 1.1;
  }
  // 抱枕（兩端，點綴色）
  if (w >= 120)
    for (const x of [arm + 4, w - arm - 46]) {
      const p = K.soft(g, x, seatH + 2, back + 6, 42, 40, 13, M.fabricWarm, { r: 6, bulge: 0, seg: 10 });
      p.rotation.x = -0.28;
      p.rotation.z = x < w / 2 ? 0.12 : -0.12;
      p.scale.z = 1.35;
    }
}
function chairGen(g, ctx, w, d, h, main, office = false) {
  const { K, M, THREE } = ctx;
  if (office) {
    // 人體工學椅：五爪腳＋輪子、氣壓棒、坐墊、網布椅背、扶手、頭枕
    const cx = w / 2,
      cz = d / 2,
      R = Math.min(w, d) * 0.46,
      seat = 47;
    // 有指定材質（例如白色網布）：坐墊、椅背、頭枕用該材質，椅架、五爪、扶手改成白色塑料；沒指定是全黑款
    const frame = main ? M.white : M.black,
      mesh = main || M.black;
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + Math.PI / 2;
      const arm = K.box(R, 3.2, 4, frame);
      arm.geometry.translate(0, -1.6, -2);
      arm.position.set(cx, 7, cz);
      arm.rotation.y = -a;
      arm.rotation.z = -0.08;
      g.add(arm);
      K.sphere(g, cx + Math.cos(a) * R, 3, cz + Math.sin(a) * R, 3, 3, 3, M.frameDark);
    }
    K.cyl(g, cx, 6, cz, 5.5, 4, frame);
    K.cyl(g, cx, 9, cz, 2.6, seat - 16, M.steel);
    K.soft(g, cx - 18, seat - 9, cz - 16, 36, 7, 30, frame, { r: 2, seg: 4 });
    K.soft(g, Math.max(2, cx - 26), seat - 5, Math.max(2, cz - 22), Math.min(w - 4, 52), 8, Math.min(d - 4, 48), mesh, {
      r: 3.5,
      bulge: 1.6,
      sag: 0.4,
      seg: 10,
    });
    // 椅背：腰靠弧度（兩段）
    const bw = Math.min(w - 8, 48),
      bz = Math.max(1, cz - 25);
    const low = K.soft(g, cx - bw / 2, seat + 4, bz, bw, 30, 5, frame, { r: 2.4, seg: 8 });
    low.rotation.x = 0.06;
    const up = K.soft(g, cx - bw / 2 + 1, seat + 32, bz - 2.5, bw - 2, Math.max(20, h - seat - 50), 3.5, mesh, {
      r: 2.4,
      seg: 8,
    });
    up.rotation.x = -0.12;
    K.soft(g, cx - 14, h - 14, bz - 6, 28, 12, 5, mesh, { r: 2.4, seg: 6 }).rotation.x = -0.25;
    // 扶手
    for (const sx of [-1, 1]) {
      const x = cx + sx * (Math.min(w, 60) / 2 - 3);
      K.cyl(g, x, seat - 4, cz, 1.6, 22, frame);
      K.soft(g, x - 3.5, seat + 18, cz - 13, 7, 3, 26, frame, { r: 1.2, seg: 4 });
    }
    return;
  }
  // 餐椅：錐形木腳、軟坐墊、微後傾靠背
  const seat = 46;
  for (const [x, z] of [
    [3, 3],
    [w - 3, 3],
    [3, d - 3],
    [w - 3, d - 3],
  ])
    K.leg(g, x, z, seat - 4, 1.8, 1.3, main || M.wood);
  K.soft(g, 0, seat - 5, 0, w, 3, d, main || M.wood, { r: 1.2, seg: 4 });
  K.soft(g, 2, seat - 2.5, 3, w - 4, 4, d - 5, M.cushion, { r: 1.8, bulge: 1.2, seg: 8 });
  const back = K.soft(g, 1, seat + 12, 0.5, w - 2, Math.max(12, h - seat - 14), 2.5, main || M.wood, {
    r: 1.2,
    seg: 6,
  });
  back.rotation.x = -0.12;
  for (const x of [3, w - 3]) {
    const post = K.leg(g, x, 2, h - seat, 1.4, 1.4, main || M.wood, seat - 2);
    post.rotation.x = -0.12;
  }
  void THREE;
}
function door3d(g, ctx, w, h, hingeLeft, open, leafMat, th = 4) {
  const { K, M, THREE } = ctx;
  const p = new THREE.Group();
  p.position.set(hingeLeft ? 0 : w, 0, 0);
  // 平面圖的門向 -z（上方）開
  p.rotation.y = (hingeLeft ? 1 : -1) * open * (Math.PI / 2);
  const leaf = K.box(w, h, th, leafMat || M.door);
  leaf.position.set(hingeLeft ? 0 : -w, 0, -th / 2);
  p.add(leaf);
  K.cyl(p, hingeLeft ? w - 7 : -w + 7, 100, th / 2 + 1, 1.2, 2, M.handle).rotation.x = Math.PI / 2;
  g.add(p);
  return p;
}
const quarter = (w, d, n = 24) => {
  const pts = [[0, 0]];
  for (let i = 0; i <= n; i++) {
    const a = ((i / n) * Math.PI) / 2;
    pts.push([w * Math.cos(a), d * Math.sin(a)]);
  }
  return pts;
};
const Lshape = (w, d, dp) => [
  [0, 0],
  [w, 0],
  [w, dp],
  [dp, dp],
  [dp, d],
  [0, d],
];

const GEN = {
  bed2: (g, w, d, h, it, c, m) => bedBase(g, c, w, d, h, 2, it, m),
  bed1: (g, w, d, h, it, c, m) => bedBase(g, c, w, d, h, 1, it, m),
  bunk(g, w, d, h, it, c, m) {
    const { K, M } = c;
    for (const [x, z] of [
      [0, 0],
      [w - 5, 0],
      [0, d - 5],
      [w - 5, d - 5],
    ])
      K.boxAt(g, x, 0, z, 5, h, 5, m || M.wood);
    for (const y of [20, 110]) {
      K.boxAt(g, 0, y, 0, w, 6, d, m || M.wood);
      K.boxAt(g, 3, y + 6, 3, w - 6, 16, d - 6, M.mattress);
    }
    K.boxAt(g, 0, 140, 0, w, 14, 3, m || M.wood);
    for (let y = 30; y < 110; y += 25) K.boxAt(g, w - 4, y, d * 0.4, 4, 3, d * 0.3, M.woodDark);
  },
  crib(g, w, d, h, it, c, m) {
    const { K, M } = c;
    K.boxAt(g, 0, 30, 0, w, 4, d, m || M.white);
    K.boxAt(g, 3, 34, 3, w - 6, 10, d - 6, M.mattress);
    for (const [x, z, sx, sz] of [
      [0, 0, w, 3],
      [0, d - 3, w, 3],
      [0, 0, 3, d],
      [w - 3, 0, 3, d],
    ])
      K.boxAt(g, x, h - 4, z, sx, 4, sz, m || M.white);
    for (let x = 6; x < w - 3; x += 9) for (const z of [0.5, d - 2.5]) K.boxAt(g, x, 30, z, 2, h - 30, 2, m || M.white);
    legs(g, K, w, d, 30, m || M.white, 4, 0);
  },
  mattress: (g, w, d, h, it, c, m) => c.K.boxAt(g, 0, 0, 0, w, h, d, m || c.M.mattress),
  tatami(g, w, d, h, it, c, m) {
    const { K, M } = c;
    K.boxAt(g, 0, 0, 0, w, h - 5, d, m || M.woodLight);
    for (let x = 0; x < w - 1; x += 90)
      for (let z = 0; z < d - 1; z += 90)
        K.boxAt(g, x + 0.5, h - 5, z + 0.5, Math.min(90, w - x) - 1, 5, Math.min(90, d - z) - 1, M.tatami);
  },
  nightstand: (g, w, d, h, it, c, m) => casework(g, c, w, d, h, m || c.M.wood, { drawers: 2, toe: 0 }),
  wardrobe: (g, w, d, h, it, c, m) => casework(g, c, w, d, h, m, {}),
  wardrobeSlide: (g, w, d, h, it, c, m) => casework(g, c, w, d, h, m, { slide: true }),
  wardrobeL(g, w, d, h, it, c, m) {
    const dp = Math.min(60, w * 0.45, d * 0.45);
    c.K.extrude(g, Lshape(w, d, dp), h, m || c.M.white);
  },
  rack(g, w, d, h, it, c, m) {
    const { K, M } = c;
    for (const x of [0, w - 3]) {
      K.boxAt(g, x, 0, 0, 3, 3, d, M.metal);
      K.boxAt(g, x, 0, d / 2 - 1.5, 3, h, 3, M.metal);
    }
    K.boxAt(g, 0, h - 4, d / 2 - 1.5, w, 3, 3, m || M.metal);
    for (let x = 10; x < w - 10; x += 14) K.boxAt(g, x, h - 90, d / 2 - 15, 4, 82, 30, M.fabricWarm);
  },
  mirror(g, w, d, h, it, c) {
    c.K.boxAt(g, 0, 0, 0, w, h, d, c.M.frameDark);
    c.K.boxAt(g, 2, 2, d, w - 4, h - 4, 0.4, c.M.mirror);
  },
  vanity(g, w, d, h, it, c, m) {
    const { K, M } = c;
    table(g, c, w, d, h, m || M.white);
    K.boxAt(g, w * 0.2, h, 0, w * 0.6, 60, 2, M.frameDark);
    K.boxAt(g, w * 0.2 + 2, h + 2, 2, w * 0.6 - 4, 56, 0.4, M.mirror);
  },
  vanityArc(g, w, d, h, it, c, m) {
    c.K.extrude(g, quarter(w, d), 4, m || c.M.white, h - 4);
    c.K.extrude(g, quarter(w * 0.9, d * 0.9), h - 4, c.M.offwhite);
  },
  sofa: (g, w, d, h, it, c, m) => sofaGen(g, c, w, d, h, it.seats, m),
  sofabed: (g, w, d, h, it, c, m) => sofaGen(g, c, w, d, h, 3, m),
  armchair: (g, w, d, h, it, c, m) => sofaGen(g, c, w, d, h, 1, m),
  sofaL(g, w, d, h, it, c, m) {
    const { K, M } = c;
    const fab = m || M.fabric;
    const dep = Math.min(95, w * 0.4, d * 0.6),
      arm = 16,
      back = 20,
      legH = 10,
      seatH = 44;
    for (const [x, z] of [
      [6, 6],
      [w - 6, 6],
      [6, d - 6],
      [w - 6, dep - 6],
      [dep - 6, d - 6],
    ])
      K.leg(g, x, z, legH, 2, 1.4, M.woodDark);
    // 底座（兩塊）、靠背（兩面）、扶手
    K.soft(g, 0, legH, 0, w, seatH - legH - 12, dep, fab, { r: 3, seg: 6 });
    K.soft(g, 0, legH, dep - 4, dep, seatH - legH - 12, d - dep + 4, fab, { r: 3, seg: 6 });
    K.soft(g, 0, legH, 0, w - arm + 2, h - legH - 4, back, fab, { r: 5, seg: 8 });
    K.soft(g, 0, legH, 0, back, h - legH - 4, d - arm + 2, fab, { r: 5, seg: 8 });
    K.soft(g, w - arm, legH, 0, arm, 62 - legH, dep, fab, { r: 7, bulge: 1.5, seg: 8 });
    K.soft(g, 0, legH, d - arm, dep, 62 - legH, arm, fab, { r: 7, bulge: 1.5, seg: 8 });
    // 坐墊
    const n = Math.max(1, Math.round((w - back - arm) / 70)),
      cw = (w - back - arm) / n;
    for (let i = 0; i < n; i++)
      K.soft(g, back + i * cw + 0.6, seatH - 13, back - 1, cw - 1.2, 15, dep - back + 1, M.cushion, {
        r: 5,
        bulge: 2.2,
        seg: 10,
      });
    K.soft(g, back - 1, seatH - 13, dep + 0.6, dep - back + 1, 15, d - dep - arm - 1.2, M.cushion, {
      r: 5,
      bulge: 2.2,
      seg: 10,
    });
    // 靠墊
    for (let i = 0; i < n; i++) {
      const b = K.soft(g, back + i * cw + 1, seatH + 1, back - 3, cw - 2, h - seatH + 2, 16, M.cushion, {
        r: 7,
        seg: 10,
      });
      b.rotation.x = -0.16;
    }
    const b2 = K.soft(g, back - 3, seatH + 1, back + 2, 16, h - seatH + 2, d - back - arm - 4, M.cushion, {
      r: 7,
      seg: 10,
    });
    b2.rotation.z = 0.16;
    for (const [x, z, ry] of [
      [back + 6, back + 3, 0.2],
      [w - arm - 48, back + 3, -0.1],
    ]) {
      const p = K.soft(g, x, seatH + 2, z, 42, 40, 13, M.fabricWarm, { r: 6, seg: 10 });
      p.rotation.x = -0.28;
      p.rotation.y = ry;
      p.scale.z = 1.35;
    }
  },
  chaise(g, w, d, h, it, c, m) {
    const { K, M } = c;
    const fab = m || M.fabric;
    for (const [x, z] of [
      [6, 6],
      [w - 6, 6],
      [6, d - 6],
      [w - 6, d - 6],
    ])
      K.leg(g, x, z, 10, 2, 1.4, M.woodDark);
    K.soft(g, 0, 10, 0, w, 26, d, fab, { r: 4, bulge: 2, seg: 10 });
    const b = K.soft(g, 1, 32, 4, w - 2, 50, 14, fab, { r: 6, bulge: 0, seg: 10 });
    b.rotation.x = -0.45;
    K.soft(g, w * 0.2, 36, d - 30, w * 0.6, 12, 18, M.cushion, { r: 5, bulge: 0, seg: 8 });
  },
  beanbag: (g, w, d, h, it, c, m) => c.K.sphere(g, w / 2, h * 0.45, d / 2, w / 2, h * 0.55, d / 2, m || c.M.fabricWarm),
  ottoman: (g, w, d, h, it, c, m) => c.K.cyl(g, w / 2, 0, d / 2, w / 2, h, m || c.M.fabricWarm, d / 2),
  coffee: (g, w, d, h, it, c, m) => table(g, c, w, d, h, m, 4),
  side: (g, w, d, h, it, c, m) => table(g, c, w, d, h, m, 3),
  tv(g, w, d, h, it, c, m) {
    const { K, M } = c;
    casework(g, c, w, d, h, m || M.wood, { drawers: 1, toe: 4 });
    const tw = Math.min(w * 0.85, 125);
    K.boxAt(g, w / 2 - 12, h, d * 0.3, 24, 2, 16, M.black);
    K.boxAt(g, w / 2 - 2, h + 2, d * 0.45, 4, 8, 3, M.black);
    K.boxAt(g, (w - tw) / 2, h + 8, d * 0.45, tw, tw * 0.57, 3, M.screen);
  },
  tvwall: (g, w, d, h, it, c) => c.K.boxAt(g, 0, 0, 0, w, h, d, c.M.screen),
  screen(g, w, d, h, it, c) {
    const { K, M } = c;
    K.boxAt(g, 0, 0, 0, w, Math.max(h, 6), d, M.white);
    K.boxAt(g, 6, -150, d / 2, w - 12, 150, 0.3, M.mattress);
  },
  rug: (g, w, d, h, it, c, m) => c.K.boxAt(g, 0, 0, 0, w, Math.max(h, 0.8), d, m || c.M.rug),
  rugRound: (g, w, d, h, it, c, m) => c.K.cyl(g, w / 2, 0, d / 2, w / 2, Math.max(h, 0.8), m || c.M.rug, d / 2, 40),
  plant(g, w, d, h, it, c, m) {
    const { K, M } = c;
    const r = Math.min(w, d) * 0.32;
    K.cyl(g, w / 2, 0, d / 2, r, 32, m || M.pot, r, 20, 1.15);
    K.sphere(g, w / 2, 32 + (h - 32) * 0.45, d / 2, r * 1.5, (h - 32) * 0.45, r * 1.5, M.plant);
    K.sphere(g, w / 2 + r * 0.4, 32 + (h - 32) * 0.75, d / 2 - r * 0.2, r, (h - 32) * 0.28, r, M.plant2);
  },
  floorLamp(g, w, d, h, it, c) {
    const { K, M } = c;
    K.cyl(g, w / 2, 0, d / 2, Math.min(w, d) * 0.4, 3, M.black);
    K.cyl(g, w / 2, 3, d / 2, 1.2, h - 30, M.metal);
    K.cyl(g, w / 2, h - 30, d / 2, Math.min(w, d) * 0.5, 28, M.lampShade, Math.min(w, d) * 0.5, 24, 0.7);
  },
  fridge(g, w, d, h, it, c, m) {
    const { K, M } = c;
    const mat = m || M.steel;
    K.boxAt(g, 0, 0, 0, w, h, d - 3, mat);
    const sp = h * 0.62;
    const open = Math.max(0, Math.min(1, c.doors || 0));
    const p = new c.THREE.Group();
    p.position.set(w, 0, d - 3);
    p.rotation.y = open * Math.PI * 0.45;
    K.boxAt(p, -w + 0.3, 0.3, 0, w - 0.6, sp - 0.6, 3, mat);
    K.boxAt(p, -w + 0.3, sp + 0.3, 0, w - 0.6, h - sp - 0.6, 3, mat);
    K.boxAt(p, -w + 4, sp - 40, 3, 2, 30, 2, M.handle);
    K.boxAt(p, -w + 4, sp + 6, 3, 2, 22, 2, M.handle);
    g.add(p);
  },
  appliance: (g, w, d, h, it, c, m) => casework(g, c, w, d, h, m, { drawers: 0 }),
  counter(g, w, d, h, it, c, m) {
    const { K, M } = c;
    casework(g, c, w, d - 2, h - 4, m || M.white, {});
    K.boxAt(g, 0, h - 4, 0, w, 4, d, M.offwhite);
    if (w > 150) {
      K.boxAt(g, w * 0.55, h - 3.5, d * 0.2, Math.min(70, w * 0.3), 0.5, d * 0.6, M.steel);
      K.cyl(g, w * 0.55 + Math.min(35, w * 0.15), h, d * 0.12, 1.5, 28, M.steel);
      for (const x of [w * 0.12, w * 0.3]) K.cyl(g, x, h, d * 0.5, 10, 0.6, M.black);
    }
  },
  island(g, w, d, h, it, c, m) {
    const { K, M } = c;
    casework(g, c, w, d - 25, h - 4, m || M.white, {});
    K.boxAt(g, 0, h - 4, 0, w, 4, d, M.offwhite);
  },
  dining(g, w, d, h, it, c, m) {
    table(g, c, w, d, h, m, 3);
    const n = it.chairs ?? 4,
      top = Math.ceil(n / 2),
      bot = n - top;
    const ch = (x, z, rot) => {
      const p = new c.THREE.Group();
      chairGen(p, c, 44, 46, 85);
      const q = new c.THREE.Group();
      p.position.set(-22, 0, -23);
      q.add(p);
      q.position.set(x, 0, z);
      q.rotation.y = rot;
      return c.K.shadow(q);
    };
    for (let i = 0; i < top; i++) g.add(ch(((i + 0.5) * w) / top, -14, 0));
    for (let i = 0; i < bot; i++) g.add(ch(((i + 0.5) * w) / bot, d + 14, Math.PI));
  },
  rollTable(g, w, d, h, it, c, m) {
    // 移動摺疊餐桌：中央框架＋輪子；展開時兩側桌板平放，收合時桌板垂下
    const { K, M } = c,
      mat = m || M.wood,
      top = 2.5,
      fold = !!it.fold,
      z0 = fold ? 0 : d * 0.3,
      z1 = fold ? d : d * 0.7,
      cz = z1 - z0;
    for (const x of [4, w - 7]) K.boxAt(g, x, 6, z0 + 2, 3, h - top - 6, cz - 4, mat);
    K.boxAt(g, 4, 6, z0 + 2, w - 8, 3, cz - 4, mat);
    for (const x of [4, w - 8]) for (const z of [z0 + 2, z1 - 6]) K.boxAt(g, x, 0, z, 4, 6, 4, M.metal);
    if (!fold) K.boxAt(g, 0, h - top, 0, w, top, d, mat);
    else {
      const leaf = it.leaf || 25;
      K.boxAt(g, 0, h - top, 0, w, top, d, mat);
      K.boxAt(g, 0, h - top - leaf, -1.5, w, leaf, 1.5, mat);
      K.boxAt(g, 0, h - top - leaf, d, w, leaf, 1.5, mat);
    }
  },
  diningRound(g, w, d, h, it, c, m) {
    const { K, M } = c;
    K.cyl(g, w / 2, h - 3, d / 2, w / 2, 3, m || M.wood, d / 2, 40);
    K.cyl(g, w / 2, 0, d / 2, 4, h - 3, M.woodDark);
    K.cyl(g, w / 2, 0, d / 2, w * 0.25, 2, M.woodDark, d * 0.25);
    const n = it.chairs ?? 4;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const p = new c.THREE.Group();
      chairGen(p, c, 44, 46, 85);
      p.position.set(-22, 0, -23);
      const q = new c.THREE.Group();
      q.add(p);
      q.position.set(w / 2 + Math.sin(a) * (w / 2 + 14), 0, d / 2 + Math.cos(a) * (d / 2 + 14));
      q.rotation.y = a + Math.PI;
      g.add(q);
    }
  },
  dchair: (g, w, d, h, it, c, m) => chairGen(g, c, w, d, h, m),
  chair: (g, w, d, h, it, c, m) => chairGen(g, c, w, d, h, m, true),
  benchSeat: (g, w, d, h, it, c, m) => table(g, c, w, d, h, m, 4),
  bench(g, w, d, h, it, c, m) {
    casework(g, c, w, d, h - 8, m || c.M.white, { drawers: 1, toe: 0 });
    c.K.boxAt(g, 0, h - 8, 0, w, 8, d, c.M.fabricLight);
  },
  stool(g, w, d, h, it, c, m) {
    const { K, M } = c;
    K.cyl(g, w / 2, 0, d / 2, w * 0.4, 2, M.metal, d * 0.4);
    K.cyl(g, w / 2, 2, d / 2, 2, h - 6, M.metal);
    K.cyl(g, w / 2, h - 5, d / 2, w / 2, 5, m || M.wood, d / 2);
  },
  sideboard: (g, w, d, h, it, c, m) => casework(g, c, w, d, h, m || c.M.wood, {}),
  trash: (g, w, d, h, it, c, m) => c.K.cyl(g, w / 2, 0, d / 2, w / 2, h, m || c.M.steel, d / 2),
  desk: (g, w, d, h, it, c, m) => table(g, c, w, d, h, m || c.M.white, 2.5),
  deskFixed: (g, w, d, h, it, c, m) => table(g, c, w, d, h, m || c.M.wood, 3),
  monitorArm(g, w, d, h, it, c, m) {
    // 局部原點＝桌面（離地高由 itemElev 處理）；z=0 是桌子後緣（夾具），螢幕朝 +z（坐的人）
    const { K, M } = c;
    const arm = m || M.black,
      cx = w / 2,
      zs = d - 6; // 螢幕正面
    K.soft(g, cx - 4.5, -7, -1.5, 9, 11, 7, arm, { r: 0.8, seg: 3 }); // C 型夾具（夾住桌板）
    K.cyl(g, cx, 0, 2, 1.7, 42, arm); // 立柱
    // 兩段手臂（氣壓式）：從立柱上方往前伸到螢幕背後
    const a1 = K.soft(g, cx - 1.6, 33, 2, 3.2, 3.6, (zs - 14) / 2 + 2, arm, { r: 1.2, seg: 4 });
    a1.rotation.x = 0.12;
    K.cyl(g, cx, 28, (zs - 14) / 2 + 3, 1.9, 7, arm);
    K.soft(g, cx - 1.6, 28.5, (zs - 14) / 2 + 3, 3.2, 3.4, (zs - 14) / 2 + 1, arm, { r: 1.2, seg: 4 });
    K.soft(g, cx - 6, 23, zs - 11, 12, 12, 2, arm, { r: 0.8, seg: 3 }); // VESA 背板
    // 螢幕：24 吋 16:9（53×30 cm 顯示區）、窄邊框、機身約 4 cm 厚
    K.soft(g, 0, 13, zs - 4, w, 33, 3.8, M.black, { r: 1, seg: 4 });
    K.boxAt(g, 0.8, 13.8, zs - 0.25, w - 1.6, 31.4, 0.3, M.screen);
  },
  deskLift(g, w, d, h, it, c, m) {
    const { K, M } = c;
    K.boxAt(g, 0, h - 3, 0, w, 3, d, m || M.wood);
    for (const x of [8, w - 14]) {
      K.boxAt(g, x, 0, 4, 6, 3, d - 8, M.black);
      K.boxAt(g, x, 3, d / 2 - 3, 6, h - 6, 6, M.black);
    }
    K.boxAt(g, 8, h - 8, d / 2 - 2, w - 16, 5, 4, M.black);
  },
  deskL(g, w, d, h, it, c, m) {
    const { K, M } = c;
    const dp = Math.min(60, w * 0.45, d * 0.45);
    K.extrude(g, Lshape(w, d, dp), 3, m || M.white, h - 3);
    for (const [x, z] of [
      [2, 2],
      [w - 6, 2],
      [w - 6, dp - 6],
      [2, d - 6],
      [dp - 6, d - 6],
    ])
      K.boxAt(g, x, 0, z, 4, h - 3, 4, M.metal);
  },
  bookshelf: (g, w, d, h, it, c, m) => casework(g, c, w, d, h, m || c.M.wood, { open: true, toe: 0 }),
  openShelf: (g, w, d, h, it, c, m) => casework(g, c, w, d, h, m || c.M.white, { open: true, toe: 0 }),
  drawer: (g, w, d, h, it, c, m) => casework(g, c, w, d, h, m, { drawers: 3, toe: 4 }),
  cabinet: (g, w, d, h, it, c, m) => casework(g, c, w, d, h, m, {}),
  lowcab: (g, w, d, h, it, c, m) => casework(g, c, w, d, h, m, {}),
  upper: (g, w, d, h, it, c, m) => casework(g, c, w, d, h, m, { toe: 0 }),
  shoe: (g, w, d, h, it, c, m) => casework(g, c, w, d, h, m, { toe: 10 }),
  display: (g, w, d, h, it, c, m) => casework(g, c, w, d, h, m, { glass: true }),
  screenCab: (g, w, d, h, it, c, m) => casework(g, c, w, d, h, m || c.M.wood, { open: true, toe: 0 }),
  cabinetArc(g, w, d, h, it, c, m) {
    c.K.extrude(g, quarter(w, d), h, m || c.M.white);
  },
  yogamat: (g, w, d, h, it, c, m) => c.K.boxAt(g, 0, 0, 0, w, Math.max(h, 0.6), d, m || c.M.purple),
  treadmill(g, w, d, h, it, c) {
    const { K, M } = c;
    K.boxAt(g, 0, 0, 0, w, 18, d, M.black);
    K.boxAt(g, 6, 18, 20, w - 12, 1, d - 30, M.frameDark);
    for (const x of [2, w - 6]) K.boxAt(g, x, 18, 4, 4, h - 18, 4, M.metal);
    K.boxAt(g, 0, h - 10, 0, w, 10, 18, M.black);
  },
  bike(g, w, d, h, it, c) {
    const { K, M } = c;
    K.boxAt(g, w / 2 - 20, 0, 4, 40, 4, 8, M.black);
    K.boxAt(g, w / 2 - 20, 0, d - 12, 40, 4, 8, M.black);
    K.boxAt(g, w / 2 - 3, 4, 8, 6, 6, d - 16, M.black);
    const fw = K.cyl(g, w / 2 - 2, 45, 22, 22, 4, M.metal);
    fw.rotation.z = Math.PI / 2;
    K.boxAt(g, w / 2 - 3, 10, d * 0.55, 6, h - 30, 6, M.black);
    K.boxAt(g, w / 2 - 12, h - 22, d * 0.55, 24, 6, 14, M.black);
    K.boxAt(g, w / 2 - 3, 10, 10, 6, h - 10, 6, M.black);
    K.boxAt(g, w / 2 - 22, h - 4, 6, 44, 4, 6, M.black);
  },
  dumbbell(g, w, d, h, it, c) {
    const { K, M } = c;
    K.boxAt(g, 0, 0, 0, w, 4, d, M.black);
    for (const x of [2, w - 6]) K.boxAt(g, x, 0, d / 2 - 2, 4, h, 4, M.black);
    for (const y of [h * 0.45, h * 0.85]) K.boxAt(g, 0, y, 2, w, 3, d - 4, M.black);
  },
  petbed: (g, w, d, h, it, c, m) => c.K.cyl(g, w / 2, 0, d / 2, w / 2, h, m || c.M.fabricWarm, d / 2),
  ac(g, w, d, h, it, c, m) {
    const { K, M } = c;
    K.boxAt(g, 0, 0, 0, w, h, d, m || M.white);
    K.boxAt(g, 4, 3, d, w - 8, 4, 0.5, M.groove);
  },
  curtain(g, w, d, h, it, c, m) {
    const { THREE } = c;
    const seg = Math.max(8, Math.round(w / 6));
    const geo = new THREE.PlaneGeometry(w, h, seg, 1);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / 6) * Math.PI) * Math.min(5, d * 0.35));
    geo.translate(w / 2, h / 2, d / 2);
    geo.computeVertexNormals();
    const mm = (m || c.M.fabricLight).clone();
    mm.side = THREE.DoubleSide;
    const mesh = c.K.shadow(new THREE.Mesh(geo, mm));
    mesh.userData.ownMat = true;
    g.add(mesh);
  },
  swingDoor(g, w, d, h, it, c, m) {
    door3d(g, c, w, h, true, 0.12 + 0.88 * (c.doors || 0), m);
  },
  doubleDoor(g, w, d, h, it, c, m) {
    door3d(g, c, w / 2, h, true, 0.12 + 0.88 * (c.doors || 0), m);
    const r = new c.THREE.Group();
    r.position.x = w / 2;
    door3d(r, c, w / 2, h, false, 0.12 + 0.88 * (c.doors || 0), m);
    g.add(r);
  },
  slideDoor(g, w, d, h, it, c, m) {
    const { K, M } = c;
    const o = (c.doors || 0) * w * 0.45;
    K.boxAt(g, 0, 0, d * 0.3 - 2, w * 0.55, h, 3.5, m || M.door);
    K.boxAt(g, w * 0.45 - o, 0, d * 0.7 - 1.5, w * 0.55, h, 3.5, m || M.door);
    K.boxAt(g, 0, h, 0, w, 4, d, M.frame);
  },
  pocketDoor(g, w, d, h, it, c, m) {
    const { K, M } = c;
    const o = (c.doors || 0) * w * 0.9;
    K.boxAt(g, -o, 0, d * 0.3, w * 0.98, h, d * 0.4, m || M.door);
    K.boxAt(g, -w * 0.5, 0, 0, w * 0.5, h + 20, d, M.offwhite);
  },
  foldDoor(g, w, d, h, it, c, m) {
    const { K, M } = c;
    const n = 4,
      fold = 0.15 + 0.75 * (c.doors || 0),
      pw = w / n;
    let x = 0;
    for (let i = 0; i < n; i++) {
      const a = (i % 2 ? -1 : 1) * fold;
      const p = K.box(pw, h, 2.5, m || M.door);
      p.position.set(x, 0, i % 2 ? -Math.sin(fold) * pw : 0);
      p.rotation.y = a;
      g.add(p);
      x += pw * Math.cos(fold);
    }
  },
  slideDoorArc(g, w, d, h, it, c, m) {
    const pt = (u, k) => {
      const a = (u * Math.PI) / 2;
      return [(w - k) * Math.sin(a), d - (d - k) * Math.cos(a)];
    };
    const arc = (u1, u2, k) => Array.from({ length: 25 }, (_, i) => pt(u1 + ((u2 - u1) * i) / 24, k));
    const s = (c.doors || 0) * 0.4;
    c.K.strip(g, arc(0, 0.56 - s, 3), 3, h, m || c.M.door);
    c.K.strip(g, arc(0.44 + s, 1, 9), 3, h, m || c.M.door);
  },
  curveSlide(g, w, d, h, it, c, m) {
    const cg = curveGeom(it),
      o = cg.t * 0.22,
      L = cg.len,
      s = (c.doors || 0) * 0.4;
    c.K.strip(g, subPath(cg.pts, 0, L * (0.56 - s), o), 3, h, m || c.M.door);
    c.K.strip(g, subPath(cg.pts, L * (0.44 + s), L, -o), 3, h, m || c.M.door);
    c.K.strip(g, cg.pts, cg.t, 4, c.M.frame, h);
  },
  curveWall(g, w, d, h, it, c, m) {
    const cg = curveGeom(it);
    c.K.strip(g, cg.pts, cg.t, h, m || c.mat(c.spec.wallMat));
  },
  curveGlass(g, w, d, h, it, c) {
    const cg = curveGeom(it);
    c.K.strip(g, cg.pts, Math.max(1, cg.t - 4), h - 8, c.M.glassClear, 4);
    c.K.strip(g, cg.pts, cg.t, 4, c.M.frameDark);
    c.K.strip(g, cg.pts, cg.t, 4, c.M.frameDark, h - 4);
  },
  wallArc(g, w, d, h, it, c, m) {
    const t = Math.min(it.thick || 12, w - 1, d - 1),
      n = 32,
      pts = [];
    for (let i = 0; i <= n; i++) {
      const a = ((i / n) * Math.PI) / 2;
      pts.push([w * Math.sin(a), d - d * Math.cos(a)]);
    }
    for (let i = n; i >= 0; i--) {
      const a = ((i / n) * Math.PI) / 2;
      pts.push([(w - t) * Math.sin(a), d - (d - t) * Math.cos(a)]);
    }
    c.K.extrude(g, pts, h, m || c.mat(c.spec.wallMat));
  },
  wall: (g, w, d, h, it, c, m) => c.K.boxAt(g, 0, 0, 0, w, h, d, m || c.mat(c.spec.wallMat)),
  halfWall: (g, w, d, h, it, c, m) => c.K.boxAt(g, 0, 0, 0, w, h, d, m || c.mat(c.spec.wallMat)),
  column: (g, w, d, h, it, c, m) => c.K.boxAt(g, 0, 0, 0, w, h, d, m || c.M.column),
  glassWall(g, w, d, h, it, c, m) {
    // 框材：物件材質（例如鋁框），沒指定用深色框；玻璃：it.glassMat（例如長虹玻璃），沒指定用清玻璃
    const { K, M } = c,
      fr = m || M.frameDark,
      glass = it.glassMat ? c.mat(it.glassMat) : M.glassClear;
    K.boxAt(g, 0, 0, 0, w, 4, d, fr);
    K.boxAt(g, 0, h - 4, 0, w, 4, d, fr);
    K.boxAt(g, 0, 4, d / 2 - 0.6, w, h - 8, 1.2, glass);
    const n = Math.max(1, Math.round(w / 100));
    for (let i = 0; i <= n; i++) K.boxAt(g, Math.min(w - 4, (w * i) / n - (i ? 2 : 0)), 4, 0, 4, h - 8, d, fr);
  },
  dimension: () => null,
  text: () => null,
};
