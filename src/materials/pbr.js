// 真實掃描材質（PBR 貼圖）：顏色、法線（凹凸）、粗糙度三張貼圖，放在 tex/pbr/<名稱>/{base,normal,rough}.webp
// 來源：Poly Haven（CC0），見 tex/CREDITS.md。貼圖只提供「細節」，色調仍由材質本身的顏色決定：
// 3D 會把貼圖乘上一個色調，讓貼圖的平均色剛好等於材質顏色，所以同一張木紋可以變成白橡、胡桃、灰橡。
// 這個檔案不 import three，可在 Node 測試。

/** 貼圖庫：[平均色（sRGB）, 平均粗糙度, 實際尺寸 cm, 法線強度] */
export const PBR = {
  laminate_floor_02: ["#9b8163", 0.38, 170, 1],
  oak_wood_planks: ["#a27654", 0.44, 120, 1],
  herringbone_parquet: ["#93704d", 0.1, 340, 1],
  marble_01: ["#b19d79", 0.51, 150, 0.5],
  long_white_tiles: ["#cec6b6", 0.24, 127, 1],
  concrete_floor_01: ["#766c59", 0.53, 200, 0.6],
  oak_veneer_01: ["#a17e57", 0.53, 183, 0.5],
  grey_oak_veneer_01: ["#cdb7a3", 0.58, 100, 0.5],
  mocha_oak_veneer: ["#a29888", 0.57, 100, 0.5],
  european_walnut_veneer_04: ["#ab896f", 0.59, 100, 0.5],
  plaster_grey_04: ["#948f80", 0.83, 150, 0.5],
  white_stucco: ["#d7d3d0", 0.88, 200, 0.6],
  rough_linen: ["#d1d1d1", 0.72, 27, 1],
  curly_teddy_natural: ["#d1d1d1", 0.7, 34, 1],
  brown_leather: ["#512d10", 0.66, 40, 0.8],
};
export const PBR_DIR = "tex/pbr";

const hex = c => {
  const s = String(c || "#cccccc").replace("#", "");
  const f = s.length === 3 ? s.replace(/./g, "$&$&") : s.padEnd(6, "0");
  return [0, 2, 4].map(i => parseInt(f.slice(i, i + 2), 16) / 255);
};
/** sRGB 0..1 → 線性 */
export const toLinear = v => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
/** 色相飽和度與亮度（0..1） */
function sat(c) {
  const [r, g, b] = hex(c),
    mx = Math.max(r, g, b),
    mn = Math.min(r, g, b);
  return { l: (mx + mn) / 2, s: mx === 0 ? 0 : (mx - mn) / mx };
}

// 特定材質指定貼圖
const BY_ID = {
  "fab-leather": "brown_leather",
  "fab-boucle": "curly_teddy_natural",
  "wood-walnut": "european_walnut_veneer_04",
  "lam-dark-wood": "european_walnut_veneer_04",
  "floor-solid-rosewood": "oak_wood_planks",
  "floor-engineered-teak": "oak_wood_planks",
  "ct-butcher": "oak_wood_planks",
  "stone-travertine": "marble_01",
  "stone-granite": "concrete_floor_01",
  "floor-terrazzo": "concrete_floor_01",
};

/**
 * 材質要用哪一組貼圖：{ name, size, normal, avg, rough, detail }；不用貼圖回傳 null
 * - m.tex：指定貼圖名稱；"none" 停用
 * - 沒指定時依圖樣自動選：木地板、木皮、礦物塗料、布紋…
 * - detail：只加法線（凹凸）與粗糙度，不改顏色（乳膠漆、天花板的細微質感）
 */
export function pbrFor(m) {
  if (!m || m.img || m.tex === "none" || m.cat === "glass" || m.cat === "metal") return null;
  let name = m.tex && PBR[m.tex] ? m.tex : BY_ID[m.id];
  let detail = false;
  if (!name)
    switch (m.pattern) {
      case "plank":
        name = "laminate_floor_02";
        break;
      case "herringbone":
        name = "herringbone_parquet";
        break;
      case "wood": {
        const { l, s } = sat(m.color);
        name = s < 0.12 ? "mocha_oak_veneer" : l > 0.68 ? "grey_oak_veneer_01" : "oak_veneer_01";
        break;
      }
      case "concrete":
        name = "plaster_grey_04";
        break;
      case "fabric":
        name = "rough_linen";
        break;
      case "plain":
        if (m.cat === "paint" || m.cat === "ceiling") [name, detail] = ["white_stucco", true];
        break;
    }
  if (!name) return null;
  const [avg, rough, size, normal] = PBR[name];
  return { name, avg, rough, size: +m.texSize || size, normal: detail ? 0.18 : normal, detail };
}

/** 三張貼圖的網址 */
export const pbrURL = (name, kind) => `${PBR_DIR}/${name}/${kind}.webp`;

/** 讓貼圖平均色等於材質顏色的色調（線性 RGB 乘數，可大於 1） */
export function pbrTint(m, p) {
  const want = hex(m.color).map(toLinear),
    have = hex(p.avg).map(toLinear);
  return want.map((w, i) => Math.min(4, w / Math.max(0.02, have[i])));
}
/** 粗糙度：貼圖平均值乘上這個倍率 ＝ 材質設定的粗糙度 */
export const pbrRoughScale = (m, p) => Math.min(4, (m.rough ?? 0.7) / Math.max(0.05, p.rough));
