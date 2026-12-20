// 造型牆板圓角、櫃體轉角圓角、新元件（冷氣室外機、滾筒洗衣機）、局部天花高度、裝飾燈
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { serve } from "../scripts/serve.mjs";
import { chromium } from "playwright";

const PORT = (+process.env.TEST_PORT || 4199) + 9,
  URL = `http://127.0.0.1:${PORT}/index.html`;
const SAMPLE = JSON.parse(fs.readFileSync(path.resolve("examples/sample-project.json"), "utf8"));

let server, browser, page;
const errors = [];
test.before(async () => {
  server = await serve(PORT, process.env.TEST_ROOT ? path.resolve(process.env.TEST_ROOT) : undefined);
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => {
    if (m.type() === "error" && !/favicon/.test(m.text())) errors.push(m.text());
  });
  page.on("dialog", d => d.accept(d.type() === "prompt" ? d.defaultValue() || "測試" : undefined));
  await page.goto(URL);
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem("hl-tip-off", "1");
  });
  await page.reload();
  await page.evaluate(d => window.__fp.loadData(d, "範例"), SAMPLE);
  await page.waitForFunction(() => window.__fp.base);
  await page.evaluate(() => window.__fp.state.items.splice(0));
});
test.after(async () => {
  await browser?.close();
  server?.close();
});
const ev = (fn, arg) => page.evaluate(fn, arg);
// 建置版（TEST_ROOT=dist）沒有原始碼模組，需要 import("/src/…") 的測試只在原始碼版執行
const SRC_ONLY = { skip: !!process.env.TEST_ROOT };
/** 加入物件並覆寫屬性（cab 參數深度合併） */
const add = (type, o, cab) =>
  ev(
    ([type, o, cab]) => {
      const fp = window.__fp,
        it = fp.addItem(fp.DEFAULTS[type], 50, 50);
      Object.assign(it, o);
      if (cab) Object.assign(it.cab, cab);
      return it.id;
    },
    [type, o, cab],
  );
// 0 號牆面 1（室內側 y≈10）的立面
const showElev = async () => {
  await page.click('[data-view="elev"]');
  await page.waitForSelector("#evSvg #evDraw .ev-floor", { state: "attached" });
  await page.click('.ev-face:not([data-k="0:1"])');
  await page.click('.ev-face[data-k="0:1"]');
};

test("元件庫有冷氣室外機、滾筒洗衣機（含平面圖示與預設尺寸）", SRC_ONLY, async () => {
  const r = await ev(() => {
    const D = window.__fp.DEFAULTS;
    return {
      odu: D.acOutdoor && [D.acOutdoor.w, D.acOutdoor.h],
      wf: D.washerFront && [D.washerFront.w, D.washerFront.h],
    };
  });
  assert.deepEqual(r.odu, [80, 60]);
  assert.deepEqual(r.wf, [60, 85]);
  const reg = await ev(async () => {
    const { EXT } = await import("/src/ext/registry.js");
    return ["acOutdoor", "washerFront"].map(k => !!(EXT.draw2d[k] && EXT.build3d[k]));
  });
  assert.deepEqual(reg, [true, true]);
  const id = await add("washerFront", { x: 250, y: 300 });
  await page.click('[data-view="plan"]');
  assert.ok(await ev(id => !!document.querySelector(`#itemLayer .item[data-id="${id}"] path`), id));
});

test("造型牆板圓角：立面畫出圓弧，燈條畫成點鏈線", async () => {
  const id = await add("wallPanel", {
    x: 520,
    y: 10,
    w: 330,
    d: 5,
    rot: 0,
    h: 212,
    elev: 0,
    rTL: 80,
    style: "plain",
    led: "sides",
  });
  await showElev();
  const r = await ev(id => {
    const g = document.querySelector(`#evDraw .ev-obj[data-id="${id}"]`);
    const ps = [...g.querySelectorAll("path")].map(p => p.getAttribute("d"));
    return {
      arc: ps.some(d => /A80 80/.test(d)),
      led: [...g.querySelectorAll("path")].filter(p => p.getAttribute("stroke") === "#f59e0b").length,
    };
  }, id);
  assert.ok(r.arc, "R80 圓弧");
  assert.equal(r.led, 3);
});

test("櫃體轉角圓角：平面外框為圓角路徑", SRC_ONLY, async () => {
  const id = await add(
    "cabTV",
    { x: 100, y: 400, w: 200, d: 35, rot: 0 },
    { rFL: 5, rFR: 5, lightStrip: true, lightPos: "bottom" },
  );
  // 直接改屬性後要重畫平面
  await ev(async () => (await import("/src/canvas/items.js")).renderItems());
  await page.click('[data-view="plan"]');
  const ds = await ev(
    id => [...document.querySelectorAll(`#itemLayer .item[data-id="${id}"] path`)].map(p => p.getAttribute("d")),
    id,
  );
  assert.ok(
    ds.some(d => (d.match(/A5 5/g) || []).length === 2),
    "paths " + ds.join(" | "),
  );
});

test("局部天花：降板區的嵌燈貼齊降板天花，主天花區貼齊主天花", SRC_ONLY, async () => {
  const r = await ev(async () => {
    const fp = window.__fp,
      H = await import("/src/ext/heights.js");
    fp.state.spec.ceilH = 284;
    const c = fp.addItem(fp.DEFAULTS.ceilFlat, 0, 0);
    Object.assign(c, { x: 100, y: 450, w: 200, d: 150, elev: 242 });
    const a = fp.addItem(fp.DEFAULTS.downlight, 0, 0);
    Object.assign(a, { x: 194, y: 519 });
    const b = fp.addItem(fp.DEFAULTS.downlight, 0, 0);
    Object.assign(b, { x: 600, y: 519 });
    return [H.itemElev(a), H.itemElev(b)];
  });
  assert.deepEqual(r, [239, 281]);
});

test("3D：圓角板件、燈條標記與夜間模式面光源", async () => {
  // 自備一個有燈條（櫃底）的圓角櫃，不依賴前面的測試
  await add("cabTV", { x: 100, y: 600, w: 160, d: 35, rot: 0 }, { rFL: 5, lightStrip: true, lightPos: "bottom" });
  await page.click('[data-view="3d"]');
  await page.waitForFunction(() => window.__fp3d && window.__fp3d.meshCount() > 0, null, { timeout: 30000 });
  const n = await ev(() => {
    let marks = 0;
    window.__fp3d.built.group.traverse(o => o.userData.decorLight && marks++);
    return marks;
  });
  // 至少有電視櫃底部燈條；牆板燈條的直線段也有標記（圓弧段改由洗牆光暈呈現，不放面光源）
  assert.ok(n >= 1, "markers " + n);
  await page.locator("#v3Night").check();
  await page.waitForTimeout(300);
  const r = await ev(() => {
    let k = 0,
      glow = 0;
    window.__fp3d.scene.traverse(o => {
      if (o.isRectAreaLight) k++;
      if (o.userData.decorGlow && o.visible) glow++;
    });
    return { k, glow };
  });
  assert.equal(r.k, Math.min(n, 48), "每個燈條標記在夜間都有面光源");
  await page.locator("#v3Night").uncheck();
  await page.waitForTimeout(200);
  const glowDay = await ev(() => {
    let g = 0;
    window.__fp3d.scene.traverse(o => o.userData.decorGlow && o.visible && g++);
    return g;
  });
  assert.equal(glowDay, 0, "白天不顯示洗牆光暈");
  await page.locator("#v3Night").check();
  await page.waitForTimeout(100);
  await page.locator("#v3Night").uncheck();
});

test("3D 漫遊時方向鍵、R 不會移動或旋轉選取的物件；回到平面仍可微調", SRC_ONLY, async () => {
  const id = await add("cabWall", { x: 300, y: 300, w: 80, d: 35, rot: 0 });
  await ev(id => {
    window.__fp.state.sel = id;
  }, id);
  await page.click('[data-view="3d"]');
  await page.waitForFunction(() => window.__fp3d && window.__fp3d.meshCount() > 0, null, { timeout: 30000 });
  // 在 3D 裡點選物件（同 3D 點選的 setSel）後進入漫遊
  await ev(async id => (await import("/src/canvas/selection.js")).setSel([id]), id);
  await ev(() => window.__fp3d.setMode("walk"));
  for (const k of ["ArrowLeft", "ArrowUp", "r"]) await page.keyboard.press(k);
  await ev(() => window.__fp3d.setMode("orbit"));
  let it = await ev(id => window.__fp.state.items.find(i => i.id === id), id);
  assert.deepEqual([it.x, it.y, it.rot], [300, 300, 0]);
  await page.click('[data-view="plan"]');
  await ev(id => {
    window.__fp.state.sel = id;
  }, id);
  await page.keyboard.press("ArrowRight");
  it = await ev(id => window.__fp.state.items.find(i => i.id === id), id);
  assert.ok(it.x > 300, "x " + it.x);
});

test("開關面板預設橫式：立面面板 12×7、按鍵左右並排", async () => {
  const id = await add("sw2", { x: 100, y: 10, w: 16, d: 10, rot: 0, elev: 120 });
  await showElev();
  const rects = await ev(
    id =>
      [...document.querySelectorAll(`#evDraw .ev-obj[data-id="${id}"] rect`)].map(r => [
        +r.getAttribute("width"),
        +r.getAttribute("height"),
      ]),
    id,
  );
  assert.ok(
    rects.some(([w, h]) => w === 12 && h === 7),
    JSON.stringify(rects),
  );
  assert.equal(rects.filter(([w, h]) => w < 6 && h === 4).length, 2, JSON.stringify(rects));
});

test("下崁水槽：檯面依水槽開孔（3D 檯面為有孔的擠出幾何）", SRC_ONLY, async () => {
  await page.click('[data-view="plan"]');
  const base = await add("cabBase", { x: 100, y: 500, w: 160, d: 60, rot: 0 });
  await add("kitchenSink", { x: 140, y: 505, w: 60, d: 45, rot: 0, under: true, faucet: "R", drinkTap: true });
  const r = await ev(async id => {
    const { buildCab3D } = await import("/src/cabinet/build3d.js");
    const THREE = await import("three");
    const it = window.__fp.state.items.find(i => i.id === id);
    const g = buildCab3D(it, { THREE, mat: () => new THREE.MeshStandardMaterial() });
    const types = [];
    g.traverse(o => o.isMesh && types.push(o.geometry.type));
    return types.filter(t => t === "ExtrudeGeometry").length;
  }, base);
  assert.equal(r, 1);
});

test("門開口可用鋁框玻璃門（中橫料）：立面畫上下兩片玻璃", async () => {
  const n = await ev(async () => {
    const B = window.__fp.base;
    const w = B.walls.findIndex(w => (w[5] || []).some(o => o[2] === "door"));
    const op = B.walls[w][5].find(o => o[2] === "door");
    op[3] = { ...(op[3] || {}), leafStyle: "glass2", leafMat: "metal-alu-black" };
    return w;
  });
  await page.click('[data-view="elev"]');
  await page.waitForSelector("#evSvg #evDraw .ev-floor", { state: "attached" });
  const faces = await ev(() => [...document.querySelectorAll(".ev-face")].map(e => e.dataset.k));
  let found = 0;
  for (const k of faces.filter(k => k.startsWith(n + ":"))) {
    await page.click(`.ev-face[data-k="${k}"]`);
    found = Math.max(found, await ev(() => document.querySelectorAll("#evDraw .ev-glass").length));
  }
  assert.ok(found >= 2, "glass panes " + found);
});

test("沒有頁面錯誤", () => {
  assert.deepEqual(errors, []);
});
