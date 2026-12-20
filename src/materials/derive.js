// 從紋理推導法線貼圖（凹凸）：亮度當高度，深色的磚縫、溝槽會凹下去
// 用在程序化紋理（磁磚、磚牆、馬賽克、格柵…）與自訂照片材質；邊界循環取樣，貼圖重複時接縫連續
// 「縫線模式」（JOINTED）：只有和面材底色差很多的像素（磚縫、板縫）才算凹下，面材本身的紋路（石紋）保持平整

/** 每種圖樣的凹凸強度（0 = 不產生） */
export const RELIEF = {
  tile: 2.5,
  brick: 3,
  mosaic: 2,
  hex: 2.5,
  chevron: 1.6,
  slat: 3,
  reeded: 3,
  stone: 3,
  marble: 0, // 拋光石材是平的
  terrazzo: 0.3,
  brushed: 0.5,
  herringbone: 1.6,
  plank: 1.2,
  wood: 0.6,
  fabric: 1.2,
  concrete: 0.8,
};

/**
 * 依亮度產生切線空間法線貼圖（OpenGL 慣例，+Y 朝上）
 * @param {ImageData|{width,height,data}} img 來源像素（RGBA）
 * @param {number} strength 凹凸強度
 * @returns {Uint8ClampedArray} RGBA 法線像素
 */
export function normalFromPixels(img, strength = 2, joint = null) {
  const { width: W, height: H, data } = img;
  const h = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++)
    h[i] = (0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]) / 255;
  if (joint !== null) {
    // 縫線模式：與底色亮度差 < 0.06 算平面（1），差 > 0.16 算縫（0），中間平滑過渡
    for (let i = 0; i < W * H; i++) {
      const d = Math.abs(h[i] - joint);
      h[i] = d < 0.06 ? 1 : d > 0.16 ? 0 : 1 - (d - 0.06) / 0.1;
    }
  }
  const at = (x, y) => h[((y + H) % H) * W + ((x + W) % W)];
  const out = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      // Sobel
      const dx =
        at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1);
      const dy =
        at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1);
      // 畫布 y 向下、貼圖 v 向上：dh/dv = −dy
      let nx = -dx * strength,
        ny = dy * strength,
        nz = 1;
      const L = Math.hypot(nx, ny, nz);
      nx /= L;
      ny /= L;
      nz /= L;
      const o = (y * W + x) * 4;
      out[o] = (nx * 0.5 + 0.5) * 255;
      out[o + 1] = (ny * 0.5 + 0.5) * 255;
      out[o + 2] = (nz * 0.5 + 0.5) * 255;
      out[o + 3] = 255;
    }
  return out;
}

/** 有縫線的圖樣：凹凸只算縫 */
export const JOINTED = new Set(["tile", "brick", "mosaic", "hex", "chevron", "herringbone", "plank", "slat"]);
/** 色碼 → 亮度 0..1 */
export function lumOf(c) {
  const s = String(c || "#cccccc").replace("#", "");
  const f = s.length === 3 ? s.replace(/./g, "$&$&") : s.padEnd(6, "0");
  const [r, g, b] = [0, 2, 4].map(i => parseInt(f.slice(i, i + 2), 16) / 255);
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

/** 畫布 → 法線貼圖畫布（瀏覽器用）；joint：面材底色亮度（縫線模式） */
export function normalCanvas(src, strength = 2, px = 256, joint = null) {
  const c = document.createElement("canvas");
  c.width = c.height = px;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(src, 0, 0, px, px);
  const img = ctx.getImageData(0, 0, px, px);
  img.data.set(normalFromPixels(img, strength * (px / 256), joint));
  ctx.putImageData(img, 0, 0);
  return c;
}

/**
 * 讓照片可以無縫重複：把影像位移半張，接縫處用原圖交叉淡化
 * @returns {HTMLCanvasElement}
 */
export function seamlessCanvas(src, px = 512) {
  const c = document.createElement("canvas");
  c.width = c.height = px;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(src, 0, 0, px, px);
  const a = ctx.getImageData(0, 0, px, px);
  const out = ctx.createImageData(px, px);
  out.data.set(seamlessPixels(a));
  ctx.putImageData(out, 0, 0);
  return c;
}

/**
 * 無縫化（純像素運算，可在 Node 測試）。分兩軸做：先水平再垂直。
 * 每一軸：原圖 O 與位移半張的 S 混合，靠近邊緣用 S（S 的邊緣是原圖中段，左右相接連續），
 * 靠近中央用 O（S 的接縫在中央，被 O 蓋掉）。
 */
export function seamlessPixels(img) {
  const { width: W, height: H } = img;
  const pass = (src, horiz) => {
    const out = new Uint8ClampedArray(W * H * 4);
    const N = horiz ? W : H;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const t = horiz ? x : y;
        const wO = Math.min(1, Math.min(t, N - 1 - t) / (N * 0.25));
        const sx = horiz ? (x + W / 2) % W : x,
          sy = horiz ? y : (y + H / 2) % H;
        const o = (y * W + x) * 4,
          s = (sy * W + sx) * 4;
        for (let k = 0; k < 4; k++) out[o + k] = src[o + k] * wO + src[s + k] * (1 - wO);
      }
    return out;
  };
  return pass(pass(img.data, true), false);
}
