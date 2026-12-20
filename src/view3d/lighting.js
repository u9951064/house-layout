// 燈光控制：依迴路（it.circuit）設定亮度，沒有迴路的燈各自一組
// 亮度存在每個方案的 spec.lightLevels：{ 迴路名稱或 "#id": 0～1 }，沒設定＝1（全亮）

/** 燈的控制鍵：有迴路用迴路名稱，否則用 #id */
export const lightKey = it => (it && it.circuit ? String(it.circuit) : "#" + (it ? it.id : "?"));
/** 燈的亮度 0～1 */
export function levelFor(sp, it) {
  const v = sp && sp.lightLevels && sp.lightLevels[lightKey(it)];
  return v == null ? 1 : Math.max(0, Math.min(1, +v));
}
/**
 * 把會發光的物件分組：{ circuits: [{ key, items }], singles: [{ key, item }] }
 * @param items 全部物件；@param ids 會發光的物件 id（嵌燈、燈條、櫃內燈…）
 */
export function lightGroups(items, ids) {
  const set = new Set(ids);
  const circ = new Map(),
    singles = [];
  for (const it of items) {
    if (!set.has(it.id)) continue;
    if (it.circuit) {
      const k = String(it.circuit);
      if (!circ.has(k)) circ.set(k, []);
      circ.get(k).push(it);
    } else singles.push({ key: "#" + it.id, item: it });
  }
  const circuits = [...circ.entries()]
    .sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }))
    .map(([key, items]) => ({ key, items }));
  return { circuits, singles };
}
/** 物件往上找所屬的 item id */
export function itemIdOf(o) {
  for (let a = o; a; a = a.parent) if (a.userData && a.userData.itemId != null) return a.userData.itemId;
  return null;
}
