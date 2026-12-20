// 寫實化相關的純函式：cm UV（木紋方向、偏移）、真實貼圖挑選與調色、無縫化與法線、房間範圍與面積
import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { boxUV, cmBox, seedOffset } from "../src/shapes/uv.js";
import { PBR, pbrFor, pbrRoughScale, pbrTint, toLinear } from "../src/materials/pbr.js";
import { lumOf, normalFromPixels, seamlessPixels } from "../src/materials/derive.js";
import { computeRooms, roomAt } from "../src/model/rooms.js";

test("cm UV：直紋把側面的 u 軸轉到高度方向；seed 產生固定偏移", () => {
  const h = cmBox(THREE, 40, 200, 2);
  const v = cmBox(THREE, 40, 200, 2, { grain: "V" });
  // 正面（法線 +z，第 5 面）四個頂點：橫紋 u 範圍＝寬 40，直紋 u 範圍＝高 200
  const span = (g, axis) => {
    const uv = g.attributes.uv,
      n = g.attributes.normal,
      vals = [];
    for (let i = 0; i < uv.count; i++) if (n.getZ(i) > 0.9) vals.push(axis ? uv.getY(i) : uv.getX(i));
    return Math.max(...vals) - Math.min(...vals);
  };
  assert.equal(Math.round(span(h, 0)), 40);
  assert.equal(Math.round(span(v, 0)), 200);
  assert.deepEqual(seedOffset(0), [0, 0]);
  assert.deepEqual(seedOffset("3|door|0"), seedOffset("3|door|0"));
  assert.notDeepEqual(seedOffset("3|door|0"), seedOffset("3|door|40"));
  const g = boxUV(THREE, new THREE.BoxGeometry(10, 10, 10), { seed: "x" });
  assert.equal(g.attributes.uv.count, 24);
});

test("真實貼圖：依圖樣自動挑、指定 tex、停用；調色讓平均色等於材質顏色", () => {
  assert.equal(pbrFor({ pattern: "plank", color: "#c8a678", cat: "floor" }).name, "laminate_floor_02");
  assert.equal(pbrFor({ pattern: "wood", color: "#8f8780", cat: "laminate" }).name, "mocha_oak_veneer"); // 灰木紋（低彩度）
  assert.equal(pbrFor({ pattern: "wood", color: "#e6d6bd", cat: "laminate" }).name, "grey_oak_veneer_01");
  assert.equal(
    pbrFor({ id: "fab-leather", pattern: "concrete", color: "#9a5b34", cat: "fabric" }).name,
    "brown_leather",
  );
  assert.equal(pbrFor({ pattern: "plank", tex: "none", color: "#fff", cat: "floor" }), null);
  assert.equal(pbrFor({ pattern: "plain", color: "#fff", cat: "glass" }), null);
  assert.equal(pbrFor({ pattern: "wood", color: "#ccc", cat: "wood", img: "data:" }), null);
  const paint = pbrFor({ pattern: "plain", color: "#ffffff", cat: "paint" });
  assert.ok(paint.detail && paint.normal < 0.3);
  const m = { pattern: "plank", color: "#9b8163", rough: 0.38 };
  const p = pbrFor(m);
  assert.ok(pbrTint(m, p).every(v => Math.abs(v - 1) < 1e-6)); // 顏色等於貼圖平均 → 不調色
  assert.ok(Math.abs(pbrRoughScale(m, p) - 1) < 1e-6);
  const dark = pbrTint({ color: "#4d4031" }, p);
  assert.ok(dark.every(v => v < 0.5));
  assert.ok(toLinear(1) === 1 && toLinear(0) === 0);
  for (const [k, v] of Object.entries(PBR)) assert.equal(v.length, 4, k);
});

test("無縫化：左右、上下相接處連續；縫線模式只讓磚縫凹下", () => {
  const W = 32,
    H = 32,
    d = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 4;
      d[o] = x * 8;
      d[o + 1] = y * 8;
      d[o + 3] = 255;
    }
  const s = seamlessPixels({ width: W, height: H, data: d });
  for (let y = 0; y < H; y++) assert.ok(Math.abs(s[y * W * 4] - s[(y * W + W - 1) * 4]) <= 8);
  for (let x = 0; x < W; x++) assert.ok(Math.abs(s[x * 4 + 1] - s[((H - 1) * W + x) * 4 + 1]) <= 8);
  // 白磚、灰縫（x = 16 那一欄），磚面有淡淡的紋路
  const t = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 4,
        v = x === 16 ? 140 : 240 - (y % 4) * 6;
      t[o] = t[o + 1] = t[o + 2] = v;
      t[o + 3] = 255;
    }
  const n = normalFromPixels({ width: W, height: H, data: t }, 3, lumOf("#f0f0f0"));
  const flat = (x, y) => n[(y * W + x) * 4 + 2] > 250; // 法線朝上
  assert.ok(flat(5, 5) && flat(25, 9), "磚面平整");
  assert.ok(!flat(15, 5) && !flat(17, 5), "磚縫兩側有斜面");
});

test("房間範圍：牆圍出的房間、面積坪數、點所在房間；沒封閉的房間退回最近標記", () => {
  const base = {
    walls: [
      [0, 0, 400, 0, 10],
      [400, 0, 400, 300, 10],
      [400, 300, 0, 300, 10],
      [0, 300, 0, 0, 10],
      [200, 0, 200, 300, 10, [[100, 190, "door", {}]]],
    ],
    rooms: [
      { n: "A", x: 100, y: 150 },
      { n: "B", x: 300, y: 150 },
    ],
  };
  const r = computeRooms(base);
  const [a, b] = r.rooms;
  assert.ok(!a.open && !b.open);
  assert.notEqual(a.region, b.region, "門開口視為封閉，兩間分開");
  assert.ok(Math.abs(a.m2 - 5.6) < 0.4, `A ≈ 190×290 cm：${a.m2}`);
  assert.ok(Math.abs(a.ping - a.m2 / 3.3058) < 0.1);
  assert.equal(roomAt(r, 50, 50), "A");
  assert.equal(roomAt(r, 350, 250), "B");
  assert.equal(roomAt(r, 197, 150), "A"); // 壓在牆線上（偏 A 側）：找附近的房間
  assert.equal(roomAt(r, 203, 150), "B");
  const open = computeRooms({ walls: [[0, 0, 400, 0, 10]], rooms: [{ n: "X", x: 100, y: 100 }] });
  assert.ok(open.rooms[0].open);
  assert.equal(roomAt(open, 120, 90), "X");
});

test("燈光控制：依迴路分組、沒有迴路的燈各自一組；亮度預設全亮", async () => {
  const { levelFor, lightGroups, lightKey } = await import("../src/view3d/lighting.js");
  const items = [
    { id: 1, circuit: "L2" },
    { id: 2, circuit: "L10" },
    { id: 3, circuit: "L2" },
    { id: 4 },
    { id: 5 }, // 不發光
  ];
  const g = lightGroups(items, [1, 2, 3, 4]);
  assert.deepEqual(
    g.circuits.map(c => [c.key, c.items.length]),
    [
      ["L2", 2],
      ["L10", 1],
    ],
  );
  assert.deepEqual(
    g.singles.map(s => s.key),
    ["#4"],
  );
  assert.equal(lightKey(items[0]), "L2");
  assert.equal(levelFor({}, items[0]), 1);
  assert.equal(levelFor({ lightLevels: { L2: 0.3 } }, items[2]), 0.3);
  assert.equal(levelFor({ lightLevels: { "#4": 0 } }, items[3]), 0);
});
