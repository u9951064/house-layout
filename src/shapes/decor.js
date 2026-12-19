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

/**
 * 造型牆板燈條的邊段（立面座標：x 由左到右、v 由下到上）。r 為 roundrect 半徑。
 * mode：outline 外框、sides 左右側（含上方圓角）、top 上緣（含上方圓角）、bottom 下緣、back 背光（同外框）
 * 回傳 [{ pts: [[x,v],…], n: [nx,nv] 外法線（段中點） }]
 */
export function ledEdges(mode, r, w, h, seg = 10) {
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
  const all = mode === "outline" || mode === "back";
  if (all || mode === "bottom") line(r.bl, 0, w - r.br, 0, [0, -1]);
  if (all) (arc(w - r.br, r.br, r.br, -H, 0), arc(r.bl, r.bl, r.bl, Math.PI, Math.PI + H));
  if (all || mode === "sides") (line(w, r.br, w, h - r.tr, [1, 0]), line(0, r.bl, 0, h - r.tl, [-1, 0]));
  if (all || mode === "sides" || mode === "top")
    (arc(w - r.tr, h - r.tr, r.tr, 0, H), arc(r.tl, h - r.tl, r.tl, H, Math.PI));
  if (all || mode === "top") line(r.tl, h, w - r.tr, h, [0, 1]);
  return out;
}
