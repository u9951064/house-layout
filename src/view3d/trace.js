// 寫實算圖：用 WebGPU 路徑追蹤（three-gpu-pathtracer）在同一個場景上漸進式算圖，越等越清楚
// 需要支援 WebGPU 的瀏覽器（Chrome／Edge 113+、Safari 26+）；第一次使用才下載相關模組
import { t } from "../core/i18n.js";

export const traceSupported = () => typeof navigator !== "undefined" && !!navigator.gpu;

/**
 * 開始算圖：在 host 上蓋一層畫布
 * @param o { THREE, scene, camera, host, envEquirect（等距柱狀 HDR，可省略）, exposure, onSave(dataURL) }
 * @returns {Promise<{ stop() }>}
 */
export async function startTrace(o) {
  const { scene, camera, host, envEquirect, exposure = 0.95 } = o;
  const [{ WebGPURenderer, ACESFilmicToneMapping }, { WebGPUPathTracer }] = await Promise.all([
    import("three/webgpu"),
    import("three-gpu-pathtracer/webgpu"),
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
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h, false);
  canvas.style.width = w + "px";
  canvas.style.height = h + "px";
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposure;

  // 路徑追蹤要用等距柱狀環境貼圖（不是 PMREM）
  const prevEnv = scene.environment,
    prevBg = scene.background;
  if (envEquirect) scene.environment = envEquirect;

  const pt = new WebGPUPathTracer(renderer);
  pt.maxBounces = 6;
  pt.maxSamples = 1024;
  pt.renderScale = 1;
  pt.adaptiveFrameBudget = false; // 需要 GPU 時間戳記，多數裝置沒有
  let stopped = false,
    raf = 0,
    samples = 0,
    lastCount = 0;
  pt.addEventListener?.("progress", e => {
    if (e.stage !== "rendering")
      st.textContent = t("準備場景…") + (e.progress != null ? ` ${Math.round(e.progress * 100)}%` : "");
    else if (e.samples) samples = Math.round(e.samples.avg || 0);
  });
  await pt.setScene(scene, camera);
  const loop = now => {
    if (stopped) return;
    raf = requestAnimationFrame(loop);
    pt.renderSample();
    if (now - lastCount > 800) {
      lastCount = now;
      pt.getSampleCountsAsync?.().then(c => {
        if (c && !stopped) samples = Math.round(c.avg || 0);
        st.textContent = pt.complete
          ? t("完成（{n} 次取樣）", { n: samples })
          : t("算圖中… {n} 次取樣", { n: samples });
      });
    }
  };
  raf = requestAnimationFrame(loop);

  const stop = () => {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(raf);
    scene.environment = prevEnv;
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
