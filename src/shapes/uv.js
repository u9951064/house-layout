// 以 cm 為單位的盒狀投影 UV（材質紋理 repeat = 1/size，所以 1 UV 單位 = 1 cm）
// - grain "V"：直紋。側面（法線朝 ±x、±z）的紋理 u 軸改沿高度 y，木紋就會上下走向；"H"（預設）沿水平
// - seed：依物件／板件產生固定的紋理偏移，相鄰門片不會出現一模一樣的木紋
// three 由呼叫端傳入（不在這裡 import），方便純 Node 測試

/** 字串或數字 → 0..1 之間的兩個固定亂數（FNV-1a） */
export function seedOffset(seed, span = 997) {
  if (seed === undefined || seed === null || seed === "" || seed === 0) return [0, 0];
  let h = 2166136261;
  const s = String(seed);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const a = (h >>> 0) / 4294967296;
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  const b = (h >>> 0) / 4294967296;
  return [Math.round(a * span * 10) / 10, Math.round(b * span * 10) / 10];
}

/**
 * 依頂點法線選投影面，UV = 該面兩軸的 cm 座標
 * @param geom BufferGeometry（需要 position、normal）
 * @param opts { grain: "H"|"V", seed, ox, oy, oz }
 */
export function boxUV(THREE, geom, opts = {}) {
  const { grain = "H", seed, ox = 0, oy = 0, oz = 0 } = opts;
  if (!geom.attributes.normal) geom.computeVertexNormals();
  const p = geom.attributes.position,
    n = geom.attributes.normal;
  const [du, dv] = seedOffset(seed);
  const vert = grain === "V";
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + ox,
      y = p.getY(i) + oy,
      z = p.getZ(i) + oz,
      ax = Math.abs(n.getX(i)),
      ay = Math.abs(n.getY(i)),
      az = Math.abs(n.getZ(i));
    let a, b, side;
    if (ax >= ay && ax >= az) [a, b, side] = [z, y, true];
    else if (ay >= az) [a, b, side] = [x, z, false];
    else [a, b, side] = [x, y, true];
    if (vert && side) [a, b] = [b, a];
    uv[i * 2] = a + du;
    uv[i * 2 + 1] = b + dv;
  }
  geom.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geom;
}

/** 方塊（中心在原點），UV 以 cm 為單位 */
export function cmBox(THREE, sx, sy, sz, opts) {
  return boxUV(THREE, new THREE.BoxGeometry(sx, sy, sz), opts);
}
