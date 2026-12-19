// 圓角矩形幾何（純函式，無相依）：造型牆板的立面圓角、櫃體的平面轉角共用
// 座標：x∈[0,w] 由左到右、v∈[0,h] 由下到上；四角 tl tr bl br 為半徑（cm）

/** 讀物件上的圓角參數（keys 依序為 左上、右上、左下、右下），回傳 {tl,tr,bl,br} */
export function readRadii(o, keys = ["rTL", "rTR", "rBL", "rBR"]) {
  const v = k => Math.max(0, +(o && o[k]) || 0);
  return { tl: v(keys[0]), tr: v(keys[1]), bl: v(keys[2]), br: v(keys[3]) };
}
export const hasRadii = r => !!(r && (r.tl > 0 || r.tr > 0 || r.bl > 0 || r.br > 0));

/** 半徑相加超過邊長時等比縮小（同 CSS border-radius 規則） */
export function fitRadii(r, w, h) {
  const lim = (len, sum) => (sum > 0 ? len / sum : Infinity);
  const f = Math.min(1, lim(w, r.tl + r.tr), lim(w, r.bl + r.br), lim(h, r.tl + r.bl), lim(h, r.tr + r.br));
  return { tl: r.tl * f, tr: r.tr * f, bl: r.bl * f, br: r.br * f };
}

/** 在 x 處的上緣高度（0..h） */
export function topAt(r, w, h, x) {
  x = Math.max(0, Math.min(w, x));
  if (r.tl > 0 && x < r.tl) return h - r.tl + Math.sqrt(Math.max(0, r.tl ** 2 - (r.tl - x) ** 2));
  if (r.tr > 0 && x > w - r.tr) return h - r.tr + Math.sqrt(Math.max(0, r.tr ** 2 - (x - (w - r.tr)) ** 2));
  return h;
}
/** 在 x 處的下緣高度（0..h） */
export function bottomAt(r, w, h, x) {
  x = Math.max(0, Math.min(w, x));
  if (r.bl > 0 && x < r.bl) return r.bl - Math.sqrt(Math.max(0, r.bl ** 2 - (r.bl - x) ** 2));
  if (r.br > 0 && x > w - r.br) return r.br - Math.sqrt(Math.max(0, r.br ** 2 - (x - (w - r.br)) ** 2));
  return 0;
}
/** x0..x1 區段內完全落在外形中的高度範圍 [lo, hi]（上下緣在區段內單調，取兩端點即可） */
export function spanAt(r, w, h, x0, x1) {
  const hi = Math.min(topAt(r, w, h, x0), topAt(r, w, h, x1)),
    lo = Math.max(bottomAt(r, w, h, x0), bottomAt(r, w, h, x1));
  return [lo, Math.max(lo, hi)];
}

/** 外形多邊形（逆時針，v 向上），每個圓角 seg 段 */
export function outline(r, w, h, seg = 12) {
  const pts = [];
  const arc = (cx, cy, rad, a0, a1) => {
    if (rad <= 0) return pts.push([cx, cy]);
    for (let i = 0; i <= seg; i++) {
      const a = a0 + ((a1 - a0) * i) / seg;
      pts.push([cx + rad * Math.cos(a), cy + rad * Math.sin(a)]);
    }
  };
  const H = Math.PI / 2;
  arc(r.bl, r.bl, r.bl, Math.PI, Math.PI + H); // 左下
  arc(w - r.br, r.br, r.br, -H, 0); // 右下
  arc(w - r.tr, h - r.tr, r.tr, 0, H); // 右上
  arc(r.tl, h - r.tl, r.tl, H, Math.PI); // 左上
  return pts;
}

/** SVG path（y 向下）：左下角在 (x0, yBase)，向上高 h */
export function svgPath(r, w, h, x0 = 0, yBase = 0) {
  const X = x => x0 + x,
    Y = v => yBase - v;
  const a = (rad, x, v) => (rad > 0 ? `A${rad} ${rad} 0 0 0 ${X(x)} ${Y(v)}` : "");
  return [
    `M${X(r.bl)} ${Y(0)}`,
    `L${X(w - r.br)} ${Y(0)}`,
    a(r.br, w, r.br),
    `L${X(w)} ${Y(h - r.tr)}`,
    a(r.tr, w - r.tr, h),
    `L${X(r.tl)} ${Y(h)}`,
    a(r.tl, 0, h - r.tl),
    `L${X(0)} ${Y(r.bl)}`,
    a(r.bl, r.bl, 0),
    "Z",
  ].join(" ");
}

/** 面積（cm²） */
export const area = (r, w, h) => w * h - (1 - Math.PI / 4) * (r.tl ** 2 + r.tr ** 2 + r.bl ** 2 + r.br ** 2);
