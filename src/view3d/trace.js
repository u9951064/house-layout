// 寫實算圖：用 WebGPU 路徑追蹤（three-gpu-pathtracer）在同一個場景上算圖，取樣到上限後用 AI 降噪（OIDN）收尾
// 為了速度：用 CSS 像素解析度（Retina 不放大）、取樣 48 次就降噪；陽光調弱、以窗外天光為主，陰影較柔和
// 需要支援 WebGPU 的瀏覽器（Chrome／Edge 113+、Safari 26+）；第一次使用才下載相關模組與降噪權重（約 0.6 MB）
import { t } from "../core/i18n.js";

const OIDN_WEIGHTS = "tex/oidn/rt_hdr_alb_nrm_small.tza"; // OIDN 權重（Apache 2.0，Intel）
const POINT_INTENSITY = 2600; // 夜間嵌燈在路徑追蹤裡的強度（cm 單位、decay 2，實測校正）
export const traceSupported = () => typeof navigator !== "undefined" && !!navigator.gpu;

/**
 * 開始算圖：在 host 上蓋一層畫布
 * @param o { THREE, scene, camera, host, envEquirect（等距柱狀 HDR，可省略）, exposure, onSave(dataURL) }
 * @returns {Promise<{ stop() }>}
 */
export async function startTrace(o) {
  const { THREE, scene, camera, host, envEquirect, exposure = 0.95 } = o;
  const [{ WebGPURenderer, ACESFilmicToneMapping }, { WebGPUPathTracer, OIDNDenoiser }, oidn] = await Promise.all([
    import("three/webgpu"),
    import("three-gpu-pathtracer/webgpu"),
    import("oidn-webgpu").catch(() => null),
  ]);
  const wrap = document.createElement("div");
  wrap.className = "v3d-trace";
  wrap.innerHTML = `<canvas></canvas><div class="v3d-trace-bar"><span class="v3d-trace-st">${t("準備場景…")}</span><span class="grow"></span><button class="tb" data-a="save">💾 ${t("存成圖片")}</button><button class="tb" data-a="close">✕ ${t("結束算圖")}</button></div>`;
  host.appendChild(wrap);
  const canvas = wrap.querySelector("canvas"),
    st = wrap.querySelector(".v3d-trace-st");
  const w = host.clientWidth,
    h = host.clientHeight;
  const renderer = new WebGPURenderer({ canvas, antialias: false });
  await renderer.init();
  renderer.setPixelRatio(1); // Retina 不放大：像素少 4 倍，速度快 4 倍；降噪後依然清楚
  renderer.setSize(w, h, false);
  canvas.style.width = w + "px";
  canvas.style.height = h + "px";
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposure;

  // 路徑追蹤要用等距柱狀環境貼圖（不是 PMREM）
  const prevEnv = scene.environment,
    prevBg = scene.background;
  if (envEquirect) scene.environment = envEquirect;
  // 陽光（方向光）在路徑追蹤裡是無限小的光源，陰影會非常硬：調弱，讓窗外天光主導
  const suns = [];
  scene.traverse(l => l.isDirectionalLight && suns.push([l, l.intensity]));
  for (const [l, i] of suns) l.intensity = i * 0.35;
  // 點光源（夜間嵌燈）：3D 檢視用了簡化的衰減（decay 1、有限距離），路徑追蹤照物理 1/r² 算（單位 cm），
  // 原本的強度會幾乎全黑：改用實測校正過的強度（夜間暖光、暗部仍看得清楚）
  const points = [];
  scene.traverse(l => l.isPointLight && points.push([l, l.intensity, l.decay, l.distance]));
  // 洗牆光暈是即時檢視的假光（加法混合的面），路徑追蹤會當成實體面：暫時隱藏
  const glows = [];
  scene.traverse(o => o.userData.decorGlow && o.visible && glows.push(o));
  for (const o of glows) o.visible = false;
  // 即時檢視的嵌燈是聚光燈；路徑追蹤對聚光燈收斂慢又暗，暫時換成同位置的點光源（反彈光會自然照亮房間）
  const spots = [],
    temps = [];
  scene.traverse(l => l.isSpotLight && l.visible && spots.push(l));
  for (const l of spots) {
    const P = new THREE.PointLight(l.color, 0, 0, 2);
    l.getWorldPosition(P.position);
    P.userData.level = l.userData.level;
    l.visible = false;
    scene.add(P);
    temps.push(P);
    points.push([P, 0, 2, 0]);
  }
  for (const [l] of points) {
    // 即時檢視沒有反彈光，所以強度調得很高；路徑追蹤有真實的反彈光，用校正過的值
    l.intensity = POINT_INTENSITY * (l.userData.level ?? 1);
    l.decay = 2;
    l.distance = 0;
  }

  const pt = new WebGPUPathTracer(renderer);
  const MAX = 48;
  pt.maxBounces = 5;
  pt.maxSamples = MAX;
  pt.renderScale = 1;
  pt.adaptiveFrameBudget = false; // 需要 GPU 時間戳記，多數裝置沒有
  if (oidn && OIDNDenoiser)
    try {
      pt.setDenoiser(new OIDNDenoiser({ initUNetFromURL: oidn.initUNetFromURL, auxWeightsUrl: OIDN_WEIGHTS }));
    } catch (e) {
      console.warn("降噪器無法啟動", e);
    }
  let stopped = false,
    raf = 0,
    done = false;
  const t0 = performance.now();
  const pct = v => Math.max(0, Math.min(100, Math.round(v * 100)));
  pt.addEventListener?.("progress", e => {
    if (stopped || done) return;
    if (e.stage === "rendering" && e.samples) {
      const p = (e.samples.avg || 0) / MAX,
        el = (performance.now() - t0) / 1000,
        left = p > 0.04 ? Math.round((el / p) * (1 - p)) : null;
      st.textContent = t("算圖中 {p}%", { p: pct(p) }) + (left != null ? t("（約剩 {s} 秒）", { s: left }) : "");
    } else if (e.stage === "denoising") st.textContent = t("降噪中 {p}%", { p: pct(e.progress || 0) });
    else st.textContent = t("準備場景…") + (e.progress != null ? ` ${pct(e.progress)}%` : "");
  });
  pt.addEventListener?.("complete", () => {
    done = true;
    st.textContent = t("完成（{s} 秒），可以存成圖片", { s: Math.round((performance.now() - t0) / 1000) });
  });
  await pt.setScene(scene, camera);
  const loop = now => {
    if (stopped) return;
    raf = requestAnimationFrame(loop);
    pt.renderSample();
    void now;
  };
  raf = requestAnimationFrame(loop);

  const stop = () => {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(raf);
    scene.environment = prevEnv;
    for (const [l, i] of suns) l.intensity = i;
    for (const [l, i, d, r] of points) Object.assign(l, { intensity: i, decay: d, distance: r });
    for (const P of temps) scene.remove(P);
    for (const l of spots) l.visible = true;
    for (const o of glows) o.visible = true;
    scene.background = prevBg;
    pt.dispose?.();
    renderer.dispose();
    wrap.remove();
    o.onClose && o.onClose();
  };
  wrap.querySelector('[data-a="close"]').onclick = stop;
  wrap.querySelector('[data-a="save"]').onclick = () => {
    // WebGPU 畫布要在同一個工作內畫完立刻讀取
    pt.renderSample();
    o.onSave && o.onSave(canvas.toDataURL("image/png"));
  };
  return { stop };
}
