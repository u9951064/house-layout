// 圓角矩形幾何與裝飾燈邊段（純函式，不需瀏覽器）
import { test } from "node:test";
import assert from "node:assert/strict";
import { area, fitRadii, outline, readRadii, spanAt, svgPath, topAt } from "../src/shapes/roundrect.js";
import { ledEdges, ledString, parseLed } from "../src/shapes/decor.js";

test("圓角：只有一個角有半徑時不會被縮成 0", () => {
  const r = fitRadii({ tl: 80, tr: 0, bl: 0, br: 0 }, 330, 212);
  assert.equal(r.tl, 80);
  assert.equal(r.tr + r.bl + r.br, 0);
});

test("圓角：半徑相加超過邊長時等比縮小", () => {
  const r = fitRadii({ tl: 60, tr: 60, bl: 0, br: 0 }, 100, 300);
  assert.equal(r.tl, 50);
  assert.equal(r.tr, 50);
});

test("圓角：上緣高度、可用區段與面積", () => {
  const r = { tl: 80, tr: 0, bl: 0, br: 0 },
    w = 330,
    h = 212;
  assert.equal(topAt(r, w, h, 0), h - 80);
  assert.equal(topAt(r, w, h, 80), h);
  assert.equal(topAt(r, w, h, 200), h);
  const [lo, hi] = spanAt(r, w, h, 0, 10);
  assert.equal(lo, 0);
  assert.equal(hi, h - 80);
  const [, hi2] = spanAt(r, w, h, 40, 50);
  assert.ok(hi2 > h - 80 && hi2 < h, "hi2 " + hi2);
  assert.ok(Math.abs(area(r, w, h) - (w * h - (1 - Math.PI / 4) * 6400)) < 1e-6);
});

test("圓角：外形多邊形與 SVG 路徑", () => {
  const r = readRadii({ rTL: 30, rBR: 10 });
  const pts = outline(fitRadii(r, 100, 80), 100, 80, 8);
  assert.ok(pts.length > 10);
  for (const [x, v] of pts) assert.ok(x >= -1e-9 && x <= 100 + 1e-9 && v >= -1e-9 && v <= 80 + 1e-9);
  const d = svgPath(fitRadii(r, 100, 80), 100, 80);
  assert.equal((d.match(/A/g) || []).length, 2);
  assert.ok(!/NaN/.test(d));
});

test("LED 燈條邊段：側邊含上方圓角、上緣、外框", () => {
  const r = { tl: 80, tr: 0, bl: 0, br: 0 };
  const sides = ledEdges("sides", r, 330, 212);
  // 左右兩條直邊＋左上圓弧
  assert.equal(sides.length, 3);
  assert.ok(
    sides.some(e => e.pts.length > 2),
    "有圓弧段",
  );
  assert.equal(ledEdges("top", r, 330, 212).length, 2);
  assert.equal(ledEdges("outline", { tl: 0, tr: 0, bl: 0, br: 0 }, 100, 100).length, 4);
  assert.equal(ledEdges("", r, 330, 212).length, 0);
});

test("LED 燈條可多選：上＋右會沿右上圓角連成一條，並相容舊值", () => {
  const r = { tl: 0, tr: 80, bl: 0, br: 0 };
  const es = ledEdges("top,right", r, 330, 212);
  assert.equal(es.length, 3);
  // 依外框順序：右側直邊 → 右上圓弧 → 頂邊，前一段終點接下一段起點
  for (let i = 1; i < es.length; i++) {
    const a = es[i - 1].pts.at(-1),
      b = es[i].pts[0];
    assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6, `段 ${i} 不連續`);
  }
  assert.deepEqual([...parseLed("sides").edges].sort(), ["left", "right"]);
  assert.equal(parseLed("back").back, true);
  assert.equal(parseLed("back").edges.size, 4);
  assert.equal(ledString(new Set(["left", "top"]), true), "top,left,halo");
  assert.equal(ledString(new Set(), true), "");
});
