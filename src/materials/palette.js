// 配色方案：把「材質角色」（牆、地、櫃門、檯面、布料…）對應到材質庫，一鍵套用到全屋或單一房間
// 套用規則：只改「沒被手動指定」的材質——空值、元件預設值、或等於上一個方案的值；勾選「覆蓋」才全部換掉
// 方案記在每個設計方案的 spec（spec.palette、spec.paletteRoles），可以復原，不同方案分頁可以各自比較

import { t } from "../core/i18n.js";
import { S, state } from "../core/store.js";
import { CEIL_TYPES, CURTAIN_TYPES, DOOR_TYPES, FLOOR_TYPES, WALLFIN_TYPES } from "../arch/helpers.js";
import { roomAt, roomsOf } from "../model/rooms.js";
import { getMat } from "./index.js";

/** 材質角色 */
export const ROLES = [
  ["floor", "地板"],
  ["wall", "牆面"],
  ["ceiling", "天花板"],
  ["skirt", "踢腳板"],
  ["feature", "造型牆（木作）"],
  ["cabDoor", "櫃門"],
  ["cabBody", "櫃體箱身"],
  ["counter", "檯面"],
  ["handle", "把手五金"],
  ["roomDoor", "房門門片"],
  ["frame", "門框"],
  ["fabric", "布料（沙發、床、窗簾）"],
  ["furnWood", "家具木頭"],
  ["accent", "點綴（單椅、坐墩、抱枕）"],
];
export const roleName = k => t((ROLES.find(r => r[0] === k) || [k, k])[1]);

/** 內建風格 */
export const PALETTES = [
  {
    id: "muji",
    name: "日式無印",
    note: "淺橡木、暖白牆、米色亞麻，低對比、自然",
    roles: {
      floor: "floor-oak-light",
      wall: "paint-warm-white",
      ceiling: "ceil-white",
      skirt: "skirt-oak",
      feature: "wood-ash",
      cabDoor: "lam-light-wood",
      cabBody: "lam-white",
      counter: "ct-solid-surface",
      handle: "metal-alu",
      roomDoor: "lam-light-wood",
      frame: "wood-white",
      fabric: "fab-linen",
      furnWood: "wood-ash",
      accent: "fab-boucle",
    },
  },
  {
    id: "japandi",
    name: "Japandi 日式北歐",
    note: "自然橡木、奶茶灰牆、炭灰點綴",
    roles: {
      floor: "floor-oak-natural",
      wall: "paint-greige",
      ceiling: "ceil-white",
      skirt: "skirt-oak",
      feature: "wood-oak",
      cabDoor: "wood-oak",
      cabBody: "lam-white",
      counter: "ct-quartz-white",
      handle: "metal-black",
      roomDoor: "wood-oak",
      frame: "wood-white",
      fabric: "fab-linen",
      furnWood: "wood-oak",
      accent: "fab-blackout",
    },
  },
  {
    id: "nordic",
    name: "北歐清新",
    note: "白牆、淺木地板、白色櫃體、綠色點綴",
    roles: {
      floor: "floor-oak-light",
      wall: "paint-white",
      ceiling: "ceil-white",
      skirt: "skirt-white",
      feature: "wood-oak",
      cabDoor: "lam-white",
      cabBody: "lam-white",
      counter: "ct-quartz-white",
      handle: "metal-alu",
      roomDoor: "wood-white",
      frame: "wood-white",
      fabric: "fab-boucle",
      furnWood: "wood-ash",
      accent: "fab-velvet",
    },
  },
  {
    id: "modern",
    name: "現代黑白灰",
    note: "灰橡地板、淺灰牆、白色烤漆櫃、黑色五金",
    roles: {
      floor: "floor-gray-oak",
      wall: "paint-light-gray",
      ceiling: "ceil-white",
      skirt: "skirt-alu",
      feature: "lam-dark-wood",
      cabDoor: "lacquer-white",
      cabBody: "lam-white",
      counter: "ct-quartz-calacatta",
      handle: "metal-black",
      roomDoor: "lam-gray",
      frame: "metal-alu-black",
      fabric: "fab-blackout",
      furnWood: "wood-walnut",
      accent: "fab-leather",
    },
  },
  {
    id: "luxe",
    name: "輕奢",
    note: "大理石紋、白色烤漆、鍍鈦金五金、絨布",
    roles: {
      floor: "tile-polish-80",
      wall: "paint-greige",
      ceiling: "ceil-white",
      skirt: "skirt-alu",
      feature: "wood-walnut",
      cabDoor: "lacquer-white",
      cabBody: "lam-white",
      counter: "ct-quartz-calacatta",
      handle: "metal-titanium",
      roomDoor: "lacquer-white",
      frame: "metal-titanium",
      fabric: "fab-velvet",
      furnWood: "wood-walnut",
      accent: "fab-leather",
    },
  },
  {
    id: "industrial",
    name: "工業風",
    note: "水泥粉光、深木紋、黑鐵、皮革",
    roles: {
      floor: "floor-trowel",
      wall: "paint-light-gray",
      ceiling: "ceil-white",
      skirt: "metal-black",
      feature: "wood-teak",
      cabDoor: "lam-dark-wood",
      cabBody: "lam-gray",
      counter: "ct-steel",
      handle: "metal-black",
      roomDoor: "lam-dark-wood",
      frame: "metal-black",
      fabric: "fab-blackout",
      furnWood: "wood-walnut",
      accent: "fab-leather",
    },
  },
  {
    id: "walnut",
    name: "暖木胡桃",
    note: "煙燻橡木地板、胡桃木櫃與門、毛圈布",
    roles: {
      floor: "floor-oak-smoke",
      wall: "paint-warm-white",
      ceiling: "ceil-white",
      skirt: "skirt-oak",
      feature: "wood-walnut",
      cabDoor: "wood-walnut",
      cabBody: "lam-white",
      counter: "ct-quartz-white",
      handle: "metal-black",
      roomDoor: "wood-walnut",
      frame: "wood-white",
      fabric: "fab-boucle",
      furnWood: "wood-walnut",
      accent: "fab-leather",
    },
  },
];

/** 元件的預設材質（等於這些值視為「沒被手動指定」） */
const DEFAULTS_OF = {
  floor: ["floor-oak-natural"],
  wall: ["paint-white"],
  ceiling: ["ceil-white"],
  skirt: ["wood-white"],
  feature: ["wood-oak", "wood-white"],
  cabDoor: ["lam-light-wood", "lam-white"],
  cabBody: ["lam-white"],
  counter: ["ct-quartz-white"],
  handle: ["metal-black"],
  roomDoor: ["wood-oak"],
  frame: ["wood-white"],
  fabric: ["fabric-linen", "fabric-blackout", "fabric-sheer", "fab-linen", "fab-blackout"],
  furnWood: [],
  accent: [],
};
// 角色可以取代的材質分類（避免把磁磚地坪換成木地板、把造型石材牆換成木皮）
const ROLE_CATS = {
  floor: ["floor"],
  wall: ["paint"],
  ceiling: ["ceiling", "paint"],
  feature: ["wood", "laminate"],
  fabric: ["fabric"],
};
const FABRIC_FURN = new Set(["sofa", "sofaL", "sofabed", "bed2", "bed1", "bedSingle", "armchair", "chaise", "beanbag"]);
const ACCENT_FURN = new Set(["ottoman", "pouf", "petbed"]);
const WOOD_FURN = new Set([
  "dining",
  "table",
  "coffee",
  "sideTable",
  "nightstand",
  "sideboard",
  "deskFixed",
  "bookshelf",
  "tvStand",
  "screenCab",
]);

/** 平面上某點所在房間；沒有房間資料回傳 null */
const roomOfPoint = (x, y) => (S.BASE && (S.BASE.rooms || []).length ? roomAt(roomsOf(S.BASE), x, y) : null);
/** 牆面某一面朝向的房間 */
function roomOfFace(i, face) {
  const w = S.BASE.walls[i];
  const [x1, y1, x2, y2, thk = 10] = w,
    dx = x2 - x1,
    dy = y2 - y1,
    L = Math.hypot(dx, dy) || 1;
  const nx = (-dy / L) * face,
    ny = (dx / L) * face,
    off = thk / 2 + 25;
  return roomOfPoint((x1 + x2) / 2 + nx * off, (y1 + y2) / 2 + ny * off);
}

/**
 * 列出可以套用配色的「材質欄位」
 * @returns [{ role, where, get, set, cat }]
 */
export function paletteSlots(room = null) {
  const out = [];
  const add = (role, where, get, set) => out.push({ role, where, get, set });
  const sp = (state.spec = state.spec || {});
  const all = !room;
  const inRoom = it => all || roomOfPoint(it.x + it.w / 2, it.y + it.d / 2) === room;
  // 規格：整層的預設地板、牆、天花、踢腳（只在全屋套用時改）
  if (all) {
    add(
      "floor",
      t("整層地板"),
      () => sp.floorMat || "floor-oak-natural",
      v => (sp.floorMat = v),
    );
    add(
      "wall",
      t("整層牆面"),
      () => sp.wallMat || "paint-white",
      v => (sp.wallMat = v),
    );
    add(
      "ceiling",
      t("整層天花"),
      () => sp.ceilMat || "ceil-white",
      v => (sp.ceilMat = v),
    );
    add(
      "skirt",
      t("踢腳板"),
      () => sp.skirtMat || "wood-white",
      v => (sp.skirtMat = v),
    );
  }
  // 牆面個別指定的材質
  if (S.BASE)
    S.BASE.walls.forEach((w, i) =>
      [1, -1].forEach(f => {
        const k = `${i}:${f}`,
          cur = (sp.wallFin || {})[k];
        if (all ? !cur : roomOfFace(i, f) !== room) return;
        add(
          "wall",
          t("牆 {i} 面 {f}", { i, f }),
          () => (sp.wallFin || {})[k] || sp.wallMat || "paint-white",
          v => (sp.wallFin = { ...(sp.wallFin || {}), [k]: v }),
        );
      }),
    );
  for (const it of state.items) {
    if (!inRoom(it)) continue;
    const nm = it.label || it.name || it.type;
    const prop = (role, key, dflt) =>
      add(
        role,
        nm,
        () => it[key] || dflt,
        v => (it[key] = v),
      );
    if (FLOOR_TYPES.includes(it.type)) prop("floor", "mat");
    else if (CEIL_TYPES.includes(it.type)) prop("ceiling", "mat");
    else if (WALLFIN_TYPES.includes(it.type)) prop("feature", "mat");
    else if (CURTAIN_TYPES.includes(it.type)) prop("fabric", "mat");
    else if (DOOR_TYPES.includes(it.type)) {
      prop("roomDoor", "leafMat", "wood-oak");
      prop("frame", "frameMat", "wood-white");
    } else if (it.cab) {
      const c = it.cab;
      add(
        "cabDoor",
        nm,
        () => c.doorMat,
        v => (c.doorMat = v),
      );
      add(
        "cabBody",
        nm,
        () => c.carcassMat,
        v => (c.carcassMat = v),
      );
      add(
        "cabBody",
        nm,
        () => c.interiorMat || c.carcassMat,
        v => (c.interiorMat = v),
      );
      if (c.top)
        add(
          "counter",
          nm,
          () => c.top.mat,
          v => (c.top.mat = v),
        );
      if (c.handle !== "none" && c.handle !== "groove" && c.handle !== "push")
        add(
          "handle",
          nm,
          () => c.handleMat,
          v => (c.handleMat = v),
        );
    } else if (it.mat) {
      // 家具有指定材質才列入（沒指定的跟著方案的預設家具材質，見 paletteKit）
      if (FABRIC_FURN.has(it.type)) prop("fabric", "mat");
      else if (ACCENT_FURN.has(it.type)) prop("accent", "mat");
      else if (WOOD_FURN.has(it.type)) prop("furnWood", "mat");
    }
  }
  return out;
}

/** 這個值可以被方案取代嗎（沒被手動指定） */
function replaceable(role, cur, prevRoles) {
  if (!cur) return true;
  if (prevRoles && prevRoles[role] === cur) return true;
  return (DEFAULTS_OF[role] || []).includes(cur);
}

/**
 * 套用配色方案
 * @param pal 方案（PALETTES 之一或自訂 {id,name,roles}）
 * @param opts { room：只套用到這個房間, overwrite：連手動指定的也換掉, dry：只預覽不修改 }
 * @returns { changed, kept, byRole: {role: n} }
 */
export function applyPalette(pal, opts = {}) {
  const { room = null, overwrite = false, dry = false } = opts;
  const sp = (state.spec = state.spec || {});
  const prev = sp.paletteRoles || null;
  let changed = 0,
    kept = 0;
  const byRole = {};
  for (const s of paletteSlots(room)) {
    const v = pal.roles[s.role];
    if (!v) continue;
    const cur = s.get();
    if (cur === v) continue;
    const cats = ROLE_CATS[s.role];
    if (cur && cats && !cats.includes(getMat(cur).cat) && !overwrite) {
      kept++;
      continue;
    }
    if (!overwrite && !replaceable(s.role, cur, prev)) {
      kept++;
      continue;
    }
    if (!dry) s.set(v);
    changed++;
    byRole[s.role] = (byRole[s.role] || 0) + 1;
  }
  if (!dry && !room) {
    sp.palette = pal.id;
    sp.paletteRoles = { ...pal.roles };
  }
  return { changed, kept, byRole };
}

/** 依方案取代 3D 家具的預設材質（沒有指定材質的沙發、桌子…） */
export function paletteKit(M, mat, sp) {
  const r = sp && sp.paletteRoles;
  if (!r) return M;
  const o = { ...M };
  const set = (keys, id) => id && keys.forEach(k => (o[k] = mat(id)));
  set(["fabric", "cushion"], r.fabric);
  set(["fabricWarm"], r.accent);
  set(["wood", "woodLight"], r.furnWood);
  set(["door"], r.roomDoor);
  return o;
}

/** 方案的代表色（UI 色票用） */
export const paletteSwatches = pal =>
  ["wall", "floor", "cabDoor", "counter", "fabric", "accent"].map(k => ({ role: k, id: pal.roles[k] }));
