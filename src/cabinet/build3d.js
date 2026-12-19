// 櫃體 3D：由 cabParts 板件組成；支援開關狀態（門扇繞鉸鏈旋轉、抽屜拉出、拉門滑開、上掀門翻起）
import { getMat } from "../materials/index.js";
import { itemElev } from "../ext/heights.js";
import { cabHandles, cabLayout, cabParts, cabRadii } from "./model.js";
import { bottomAt, outline, topAt } from "../shapes/roundrect.js";
import { openRatio } from "./draw.js";
import { decorMarker, ledBox } from "../shapes/decor.js";

/** BoxGeometry 的 UV 改成以 cm 為單位（材質 repeat = 1/size） */
function cmBox(THREE, sx, sy, sz) {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  const uv = g.attributes.uv;
  const dims = [
    [sz, sy],
    [sz, sy],
    [sx, sz],
    [sx, sz],
    [sx, sy],
    [sx, sy],
  ];
  for (let f = 0; f < 6; f++)
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, uv.getX(i) * dims[f][0], uv.getY(i) * dims[f][1]);
    }
  uv.needsUpdate = true;
  return g;
}

/** 凸多邊形裁切（Sutherland–Hodgman）：subject 與 clip 皆為 [x, z] 點列，clip 為凸多邊形 */
function clipConvex(subject, clip) {
  let area = 0;
  for (let i = 0; i < clip.length; i++) {
    const [x1, z1] = clip[i],
      [x2, z2] = clip[(i + 1) % clip.length];
    area += x1 * z2 - x2 * z1;
  }
  const sgn = area >= 0 ? 1 : -1;
  let out = subject;
  for (let i = 0; i < clip.length && out.length; i++) {
    const a = clip[i],
      b = clip[(i + 1) % clip.length];
    const side = p => sgn * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) >= -1e-9;
    const cut = (p, q) => {
      const dx = q[0] - p[0],
        dz = q[1] - p[1],
        ex = b[0] - a[0],
        ez = b[1] - a[1],
        den = dx * ez - dz * ex;
      const k = den ? ((a[0] - p[0]) * ez - (a[1] - p[1]) * ex) / den : 0;
      return [p[0] + k * dx, p[1] + k * dz];
    };
    const inp = out;
    out = [];
    for (let j = 0; j < inp.length; j++) {
      const p = inp[j],
        q = inp[(j + 1) % inp.length];
      if (side(q)) {
        if (!side(p)) out.push(cut(p, q));
        out.push(q);
      } else if (side(p)) out.push(cut(p, q));
    }
  }
  return out;
}
/**
 * 轉角圓角的板件幾何：板件平面矩形與櫃體圓角外形取交集後垂直擠出（中心在原點，與方塊相同）。
 * 完全在外形內 → null（用一般方塊）；完全在外形外 → "skip"
 */
function roundedPartGeo(THREE, p, rr, w, d) {
  const inside = (x, z) => {
    const v = d - z;
    return v >= bottomAt(rr, w, d, x) - 1e-6 && v <= topAt(rr, w, d, x) + 1e-6;
  };
  const xs = [p.x, p.x + p.sx],
    zs = [p.z, p.z + p.sz];
  if (xs.every(x => zs.every(z => inside(x, z)))) return null;
  const rect = [
    [xs[0], zs[0]],
    [xs[1], zs[0]],
    [xs[1], zs[1]],
    [xs[0], zs[1]],
  ];
  const poly = clipConvex(
    rect,
    outline(rr, w, d, 16).map(([x, v]) => [x, d - v]),
  );
  if (poly.length < 3) return "skip";
  const cx = p.x + p.sx / 2,
    cz = p.z + p.sz / 2;
  const shape = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x - cx, z - cz)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: p.sy, bevelEnabled: false });
  // 形狀在 x–z 平面，沿 y 擠出：(x, s, e) → (x, −e, s)，再把高度置中
  geo.rotateX(Math.PI / 2);
  geo.translate(0, p.sy / 2, 0);
  return geo;
}

/** EXT.build3d：局部座標原點＝平面左上角，地面 y=0，x∈[0,w]、z∈[0,d]（正面 z=d） */
export function buildCab3D(it, ctx) {
  const { THREE } = ctx;
  const E = itemElev(it);
  const ratio = openRatio(it, ctx);
  const L = cabLayout(it);
  const root = new THREE.Group();
  root.name = "cabinet";
  const matOf = (id, role) => {
    let m = ctx.mat ? ctx.mat(id) : new THREE.MeshStandardMaterial({ color: getMat(id).color });
    if (role === "glass" && !(m.transparent && m.opacity < 1)) {
      m = m.clone();
      m.transparent = true;
      m.opacity = 0.35;
      m.roughness = 0.05;
    }
    return m;
  };
  const rr = cabRadii(it);
  const mesh = (p, mat) => {
    const rg = rr ? roundedPartGeo(THREE, p, rr, it.w, it.d) : null;
    if (rg === "skip") return null;
    const m = new THREE.Mesh(rg || cmBox(THREE, p.sx, p.sy, p.sz), mat);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };
  // 門抽的旋轉／平移群組
  const movers = new Map();
  const moverFor = p => {
    const key = `${p.role}|${p.x}|${p.y}|${p.z}`;
    return movers.get(key);
  };
  const parts = cabParts(it);
  const handles = cabHandles(it);
  for (const p of parts) {
    const m = mesh(p, matOf(p.mat, p.role));
    if (!m) continue;
    const cx = p.x + p.sx / 2,
      cy = E + p.y + p.sy / 2,
      cz = p.z + p.sz / 2;
    const isDoor = p.role === "door" || p.role === "glass";
    if (isDoor && ratio > 0.001) {
      const g = new THREE.Group();
      if (p.hinge === "L" || p.hinge === "R") {
        // 鉸鏈軸在門板外側的前緣
        const hx = p.hinge === "L" ? p.x : p.x + p.sx;
        g.position.set(hx, E + p.y, p.z + p.sz);
        m.position.set(cx - hx, p.sy / 2, -p.sz / 2);
        g.rotation.y = (p.hinge === "L" ? -1 : 1) * ratio * ((100 * Math.PI) / 180);
      } else if (p.hinge === "T") {
        g.position.set(p.x, E + p.y + p.sy, p.z + p.sz);
        m.position.set(p.sx / 2, -p.sy / 2, -p.sz / 2);
        g.rotation.x = -ratio * ((95 * Math.PI) / 180);
      } else {
        // 拉門：前軌往左、後軌往右滑
        const backTrack = p.z < L.cd + L.dt + 0.5;
        g.position.set((backTrack ? 1 : -1) * p.sx * 0.95 * ratio, 0, 0);
        m.position.set(cx, cy, cz);
      }
      g.add(m);
      movers.set(`${p.role}|${p.x}|${p.y}|${p.z}`, g);
      root.add(g);
    } else if ((p.role === "drawerFront" || p.role === "drawerSide" || p.role === "drawerBottom") && ratio > 0.001) {
      const pull = ratio * Math.min(0.6 * L.cd, L.cd - 5);
      m.position.set(cx, cy, cz + pull);
      root.add(m);
    } else {
      m.position.set(cx, cy, cz);
      root.add(m);
    }
  }
  // 把手：跟著門扇或抽屜一起動
  const hMat = matOf(L.c.handleMat, "handle");
  const { doors, drawers } = (() => {
    const ps = parts.filter(p => p.role === "door" || p.role === "glass");
    return { doors: ps, drawers: parts.filter(p => p.role === "drawerFront") };
  })();
  for (const h of handles) {
    const hm = new THREE.Mesh(cmBox(THREE, h.sx, h.sy, h.sz), hMat);
    hm.castShadow = true;
    const cx = h.x + h.sx / 2,
      cy = E + h.y + h.sy / 2,
      cz = h.z + h.sz / 2;
    const door = doors.find(
      p => h.x >= p.x - 0.5 && h.x <= p.x + p.sx + 0.5 && h.y >= p.y - 0.5 && h.y <= p.y + p.sy + 0.5,
    );
    const drw = drawers.find(
      p => h.x >= p.x - 0.5 && h.x <= p.x + p.sx + 0.5 && h.y >= p.y - 0.5 && h.y <= p.y + p.sy + 0.5,
    );
    const g = door && moverFor(door);
    if (g) {
      const inv = new THREE.Vector3(cx, cy, cz).sub(g.position);
      if (door.hinge === "S") inv.set(cx, cy, cz);
      hm.position.copy(inv);
      g.add(hm);
    } else {
      const pull = drw && ratio > 0.001 ? ratio * Math.min(0.6 * L.cd, L.cd - 5) : 0;
      hm.position.set(cx, cy, cz + pull);
      root.add(hm);
    }
  }
  // LED 燈條：top 櫃內頂板下前緣（預設）、bottom 櫃底往下（吊櫃／鏡櫃間接燈）、toe 踢腳處往下打地
  if (L.c.lightStrip) {
    const pos = L.c.lightPos || "top",
      cct = +L.c.lightCct || 3000,
      len = Math.max(1, L.W - 2 * L.T),
      cx = L.x0 + L.W / 2;
    const y = pos === "bottom" ? E - 0.8 : pos === "toe" ? E + Math.max(0, L.toe) - 0.8 : E + L.yt - 0.6;
    const z = pos === "toe" ? Math.max(1, L.cd - (+L.c.toeSet || 0) - L.T - 2.5) : L.cd - 3;
    ledBox(THREE, root, cx - len / 2, y, z - 0.6, len, 0.6, 1.2, cct);
    decorMarker(THREE, root, cx, y - 0.2, z, len, 3, [0, -1, 0], [1, 0, 0], cct);
  }
  root.userData.itemId = it.id;
  return root;
}
