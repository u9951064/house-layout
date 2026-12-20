// 3D 匯出：GLB（公尺、Y 朝上），物件命名「圖層|id|名稱」，燈具清單放在 glTF extras（Blender 等可直接讀）
import * as THREE from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { state } from "../core/store.js";
import { layerOf } from "../ext/plans.js";
import { buildScene, disposeTree } from "./scene.js";
import { texturesPending } from "../materials/index.js";

/**
 * 重新建一份場景（牆到樓板、全部圖層）並匯出成 GLB
 * @param opts buildScene 的選項（doors、M…）
 * @returns {Promise<{ blob: Blob, items: number, lights: number }>}
 */
export async function exportGLB(opts = {}) {
  const byId = new Map(state.items.map(it => [it.id, it]));
  const built = buildScene(THREE, { wallTop: "slab", layers: {}, ...opts });
  // 真實貼圖要先下載完（GLTFExporter 需要圖片）
  for (let i = 0; i < 300 && texturesPending() > 0; i++) await new Promise(r => setTimeout(r, 100));
  const root = new THREE.Scene();
  root.name = "House";
  const g = built.group;
  g.scale.setScalar(0.01); // cm → m
  g.name = "Layout";
  root.add(g);
  let n = 0;
  g.traverse(o => {
    const pk = o.userData && o.userData.pick;
    if (pk && pk.kind === "item" && byId.has(pk.id)) {
      const it = byId.get(pk.id);
      o.name = `${layerOf(it)}|${it.id}|${(it.label || it.type).slice(0, 40)}`;
      n++;
    } else if (pk && pk.kind === "fixture") o.name = `fixture|${o.name || "fixture"}`;
    if (o.userData && o.userData.isCeiling) o.name = "arch-ceiling";
  });
  // 燈具（cm、three 座標：x 右、y 上、z＝平面 y）
  root.userData.lights = built.lights.map(l => {
    const it = byId.get(l.id) || {};
    return { ...l, label: it.label, type: it.type, cct: it.cct };
  });
  root.userData.units = "m";
  try {
    const glb = await new GLTFExporter().parseAsync(root, { binary: true, onlyVisible: true, maxTextureSize: 2048 });
    return { blob: new Blob([glb], { type: "model/gltf-binary" }), items: n, lights: built.lights.length };
  } finally {
    disposeTree(g);
  }
}
