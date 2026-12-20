// 裝飾燈（LED 燈條、間接照明）：3D 發光條與「夜間模式面光源」標記
// 標記是一個 Object3D：userData.decorLight = { w, h, cct, power }，其局部 −Z 為出光方向、X 為燈條長向；
// 3D 檢視在夜間模式依標記的世界座標建立 RectAreaLight，模擬洗牆、洗地、打天花的光暈。

/** 色溫 → 顏色 */
export const cctHex = k =>
  k <= 2700 ? "#ffc98a" : k <= 3000 ? "#ffd59a" : k <= 3500 ? "#ffe2b8" : k <= 4000 ? "#fff0d8" : "#eef4ff";

/** 發光細條（不投影） */
export function ledBox(THREE, parent, x, y, z, sx, sy, sz, cct = 3000) {
  const c = cctHex(cct);
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(Math.max(sx, 0.1), Math.max(sy, 0.1), Math.max(sz, 0.1)),
    new THREE.MeshStandardMaterial({ color: "#fffaf0", emissive: c, emissiveIntensity: 1.4 }),
  );
  m.position.set(x + sx / 2, y + sy / 2, z + sz / 2);
  m.castShadow = false;
  m.receiveShadow = false;
  m.userData.decorLed = true;
  parent.add(m);
  return m;
}

/**
 * 夜間模式面光源標記：中心 (x,y,z)、長 len、寬 wid（cm），
 * dir＝出光方向、axis＝燈條長向（局部座標，不必正規化）
 */
export function decorMarker(THREE, parent, x, y, z, len, wid, dir, axis, cct = 3000, power = 1) {
  const o = new THREE.Object3D();
  const zA = new THREE.Vector3(...dir).normalize().negate();
  let xA = new THREE.Vector3(...axis);
  xA.sub(zA.clone().multiplyScalar(xA.dot(zA))); // 與出光方向正交
  if (xA.lengthSq() < 1e-6) xA = new THREE.Vector3(1, 0, 0);
  xA.normalize();
  const yA = new THREE.Vector3().crossVectors(zA, xA);
  o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xA, yA, zA));
  o.position.set(x, y, z);
  o.userData.decorLight = { w: Math.max(1, len), h: Math.max(1, wid), cct, power };
  parent.add(o);
  return o;
}

/** 燈條設定字串 → { edges: Set(top|bottom|left|right), back }；相容舊值 outline／sides／top／bottom／back */
export function parseLed(led) {
  const edges = new Set();
  let back = false;
  for (const t of String(led || "")
    .split(/[,\s]+/)
    .filter(Boolean)) {
    if (t === "outline" || t === "all") ["top", "bottom", "left", "right"].forEach(e => edges.add(e));
    else if (t === "sides") (edges.add("left"), edges.add("right"));
    else if (t === "back") (["top", "bottom", "left", "right"].forEach(e => edges.add(e)), (back = true));
    else if (t === "halo") back = true;
    else if (["top", "bottom", "left", "right"].includes(t)) edges.add(t);
  }
  return { edges, back };
}
/** { edges, back } → 設定字串 */
export const ledString = (edges, back) =>
  [...["top", "right", "bottom", "left"].filter(e => edges.has(e)), ...(back && edges.size ? ["halo"] : [])].join(",");

/**
 * 造型牆板燈條的邊段（立面座標：x 由左到右、v 由下到上）。r 為 roundrect 半徑。
 * led：可多選的邊（top/bottom/left/right，逗號分隔；相容舊值）。圓角弧段在相鄰任一邊有燈條時一起亮，
 * 依外框順序排列，連續的邊看起來是一整條燈條。
 * 回傳 [{ pts: [[x,v],…], n: [nx,nv] 外法線（段中點） }]
 */
export function ledEdges(led, r, w, h, seg = 10) {
  const { edges } = parseLed(led);
  const on = e => edges.has(e);
  const out = [];
  const line = (x1, v1, x2, v2, n) => {
    if (Math.hypot(x2 - x1, v2 - v1) > 0.5)
      out.push({
        pts: [
          [x1, v1],
          [x2, v2],
        ],
        n,
      });
  };
  const arc = (cx, cv, rad, a0, a1) => {
    if (rad <= 0) return;
    const pts = [];
    for (let i = 0; i <= seg; i++) {
      const a = a0 + ((a1 - a0) * i) / seg;
      pts.push([cx + rad * Math.cos(a), cv + rad * Math.sin(a)]);
    }
    const am = (a0 + a1) / 2;
    out.push({ pts, n: [Math.cos(am), Math.sin(am)] });
  };
  const H = Math.PI / 2;
  if (on("bottom")) line(r.bl, 0, w - r.br, 0, [0, -1]);
  if (on("bottom") || on("right")) arc(w - r.br, r.br, r.br, -H, 0);
  if (on("right")) line(w, r.br, w, h - r.tr, [1, 0]);
  if (on("top") || on("right")) arc(w - r.tr, h - r.tr, r.tr, 0, H);
  if (on("top")) line(w - r.tr, h, r.tl, h, [0, 1]);
  if (on("top") || on("left")) arc(r.tl, h - r.tl, r.tl, H, Math.PI);
  if (on("left")) line(0, h - r.tl, 0, r.bl, [-1, 0]);
  if (on("bottom") || on("left")) arc(r.bl, r.bl, r.bl, Math.PI, Math.PI + H);
  return out;
}
