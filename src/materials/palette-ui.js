// 配色方案視窗：選風格、選範圍（全屋／房間）、預覽會改幾處，一鍵套用（可復原）
import { t } from "../core/i18n.js";
import { S, state } from "../core/store.js";
import { esc, toast } from "../core/dom.js";
import { commit } from "../core/history.js";
import { renderItems } from "../canvas/items.js";
import { renderProps } from "../ui/props.js";
import { curDesign } from "../project/project.js";
import { roomsOf } from "../model/rooms.js";
import { getMat, matSwatchURL } from "./index.js";
import { PALETTES, applyPalette, paletteSwatches, roleName } from "./palette.js";

let modal = null;
const opt = { room: "", overwrite: false };

function ensure() {
  if (modal) return modal;
  modal = document.createElement("div");
  modal.id = "palModal";
  modal.innerHTML = `<div class="gcard palcard" role="dialog" aria-modal="true">
    <h2>🎨 ${t("配色方案")}</h2>
    <p class="muted">${t("一鍵把牆、地板、櫃門、檯面、布料換成同一種風格。手動指定過的材質會保留（勾選「覆蓋」才換掉）；套用後可以「復原」。")}</p>
    <div class="palopts">
      <label>${t("套用範圍")} <select id="palRoom"></select></label>
      <label><input type="checkbox" id="palOver"> ${t("覆蓋手動指定的材質")}</label>
    </div>
    <div id="palList"></div>
    <div class="actions"><button id="palClose">${t("關閉")}</button></div>
  </div>`;
  document.body.appendChild(modal);
  modal.addEventListener("pointerdown", e => {
    if (e.target === modal) close();
  });
  modal.querySelector("#palClose").onclick = close;
  modal.querySelector("#palRoom").onchange = e => {
    opt.room = e.target.value;
    render();
  };
  modal.querySelector("#palOver").onchange = e => {
    opt.overwrite = e.target.checked;
    render();
  };
  return modal;
}
function close() {
  modal && modal.classList.remove("show");
}

function render() {
  const sel = modal.querySelector("#palRoom");
  const rooms = S.BASE ? [...new Set(roomsOf(S.BASE).rooms.map(r => r.n))] : [];
  sel.innerHTML =
    `<option value="">${t("全屋")}</option>` +
    rooms.map(n => `<option value="${esc(n)}" ${n === opt.room ? "selected" : ""}>${esc(n)}</option>`).join("");
  modal.querySelector("#palOver").checked = opt.overwrite;
  const cur = (state.spec || {}).palette;
  const L = modal.querySelector("#palList");
  L.innerHTML = PALETTES.map(p => {
    const pv = applyPalette(p, { room: opt.room || null, overwrite: opt.overwrite, dry: true });
    const sw = paletteSwatches(p)
      .map(
        s =>
          `<span class="palsw" title="${esc(roleName(s.role))}：${esc(getMat(s.id).name)}" style="background-image:url('${matSwatchURL(s.id)}')"></span>`,
      )
      .join("");
    return `<div class="palrow${cur === p.id ? " on" : ""}">
      <div class="palsws">${sw}</div>
      <div class="palinfo"><b>${esc(t(p.name))}</b>${cur === p.id ? ` <span class="muted">${t("（目前）")}</span>` : ""}<br><small class="muted">${esc(t(p.note))}</small><br><small>${t("會改 {n} 處、保留 {k} 處", { n: pv.changed, k: pv.kept })}</small></div>
      <button class="primary" data-pal="${p.id}" ${pv.changed ? "" : "disabled"}>${t("套用")}</button>
    </div>`;
  }).join("");
  L.querySelectorAll("button[data-pal]").forEach(b => (b.onclick = () => apply(b.dataset.pal)));
}

function apply(id) {
  const p = PALETTES.find(x => x.id === id);
  if (!p) return;
  const r = applyPalette(p, { room: opt.room || null, overwrite: opt.overwrite });
  if (S.PROJ) curDesign().spec = state.spec;
  renderItems();
  renderProps();
  commit();
  toast(t("已套用「{p}」：改了 {n} 處", { p: t(p.name), n: r.changed }));
  render();
}

export function openPalette() {
  if (!S.BASE) return toast(t("請先建立專案"));
  ensure();
  render();
  modal.classList.add("show");
}
