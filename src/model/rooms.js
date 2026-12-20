// 房間範圍：把牆（含門窗開口，視為封閉）與柱子畫進 5 cm 網格，從每個房名標記點往外填滿，得到房間範圍與面積
// 純資料運算，不碰 DOM，可在 Node 測試

const CELL = 5; // cm
const PING = 3.305785; // 1 坪 = 3.3058 m²

function segDist2(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1,
    dy = y2 - y1,
    L = dx * dx + dy * dy;
  let t = L ? ((px - x1) * dx + (py - y1) * dy) / L : 0;
  t = Math.max(0, Math.min(1, t));
  const qx = x1 + t * dx - px,
    qy = y1 + t * dy - py;
  return qx * qx + qy * qy;
}

/**
 * 計算房間範圍
 * @param base { walls:[[x1,y1,x2,y2,thk,…]], columns:[[x1,y1,x2,y2]], rooms:[{n,s,x,y}] }
 * @returns {{ grid, rooms: [{ n, s, x, y, region, cells, m2, ping, bbox, open }] }}
 *   region：所屬區塊編號（同一個封閉空間內的房名共用）；open：沒有被牆圍起來（填滿碰到邊界）
 */
export function computeRooms(base) {
  const walls = (base && base.walls) || [];
  const labels = (base && base.rooms) || [];
  if (!walls.length) return { grid: null, rooms: labels.map(r => ({ ...r, region: -1, open: true, m2: 0, ping: 0 })) };
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  for (const w of walls) {
    x0 = Math.min(x0, w[0], w[2]);
    y0 = Math.min(y0, w[1], w[3]);
    x1 = Math.max(x1, w[0], w[2]);
    y1 = Math.max(y1, w[1], w[3]);
  }
  x0 -= 40;
  y0 -= 40;
  x1 += 40;
  y1 += 40;
  const W = Math.ceil((x1 - x0) / CELL),
    H = Math.ceil((y1 - y0) / CELL);
  const block = new Uint8Array(W * H);
  const cx = i => x0 + (i + 0.5) * CELL,
    cy = j => y0 + (j + 0.5) * CELL;
  for (const w of walls) {
    const [ax, ay, bx, by] = w,
      r = Math.max(3, (+w[4] || 10) / 2);
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - r - x0) / CELL)),
      i1 = Math.min(W - 1, Math.ceil((Math.max(ax, bx) + r - x0) / CELL)),
      j0 = Math.max(0, Math.floor((Math.min(ay, by) - r - y0) / CELL)),
      j1 = Math.min(H - 1, Math.ceil((Math.max(ay, by) + r - y0) / CELL));
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) if (segDist2(cx(i), cy(j), ax, ay, bx, by) <= r * r) block[j * W + i] = 1;
  }
  for (const c of base.columns || []) {
    const [a, b, c2, d] = c;
    for (
      let j = Math.max(0, Math.floor((Math.min(b, d) - y0) / CELL));
      j <= Math.min(H - 1, (Math.max(b, d) - y0) / CELL);
      j++
    )
      for (
        let i = Math.max(0, Math.floor((Math.min(a, c2) - x0) / CELL));
        i <= Math.min(W - 1, (Math.max(a, c2) - x0) / CELL);
        i++
      )
        block[j * W + i] = 1;
  }
  const region = new Int32Array(W * H).fill(-1);
  const regions = []; // { cells, open, bbox }
  const cellOf = (x, y) => {
    const i = Math.floor((x - x0) / CELL),
      j = Math.floor((y - y0) / CELL);
    return i >= 0 && j >= 0 && i < W && j < H ? j * W + i : -1;
  };
  // 房名標記可能剛好落在牆上：往附近找一格空的
  const seedOf = (x, y) => {
    for (let r = 0; r <= 8; r++)
      for (let dj = -r; dj <= r; dj++)
        for (let di = -r; di <= r; di++) {
          if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
          const k = cellOf(x + di * CELL, y + dj * CELL);
          if (k >= 0 && !block[k]) return k;
        }
    return -1;
  };
  const fill = (seed, id) => {
    const st = [seed];
    region[seed] = id;
    let n = 0,
      open = false,
      bx0 = W,
      by0 = H,
      bx1 = 0,
      by1 = 0;
    while (st.length) {
      const k = st.pop(),
        i = k % W,
        j = (k - i) / W;
      n++;
      if (i === 0 || j === 0 || i === W - 1 || j === H - 1) open = true;
      bx0 = Math.min(bx0, i);
      by0 = Math.min(by0, j);
      bx1 = Math.max(bx1, i);
      by1 = Math.max(by1, j);
      for (const q of [i > 0 ? k - 1 : -1, i < W - 1 ? k + 1 : -1, j > 0 ? k - W : -1, j < H - 1 ? k + W : -1])
        if (q >= 0 && !block[q] && region[q] < 0) {
          region[q] = id;
          st.push(q);
        }
    }
    return { cells: n, open, bbox: [x0 + bx0 * CELL, y0 + by0 * CELL, x0 + (bx1 + 1) * CELL, y0 + (by1 + 1) * CELL] };
  };
  const rooms = labels.map(r => {
    const s = seedOf(r.x, r.y);
    if (s < 0) return { ...r, region: -1, open: true, cells: 0, m2: 0, ping: 0 };
    let id = region[s];
    if (id < 0) {
      id = regions.length;
      regions.push(fill(s, id));
    }
    const g = regions[id];
    const m2 = g.open ? 0 : (g.cells * CELL * CELL) / 10000;
    return {
      ...r,
      region: g.open ? -1 : id,
      open: g.open,
      cells: g.cells,
      bbox: g.bbox,
      m2: Math.round(m2 * 100) / 100,
      ping: Math.round((m2 / PING) * 10) / 10,
    };
  });
  return { grid: { x0, y0, W, H, cell: CELL, region }, rooms };
}

/** 點 (x, y) 所在房間名稱；沒有封閉範圍時退回最近的房名標記 */
export function roomAt(info, x, y) {
  const { grid, rooms } = info;
  if (grid) {
    const i = Math.floor((x - grid.x0) / grid.cell),
      j = Math.floor((y - grid.y0) / grid.cell);
    if (i >= 0 && j >= 0 && i < grid.W && j < grid.H) {
      // 物件可能貼牆、壓在牆線上：看附近幾格
      for (let r = 0; r <= 6; r++)
        for (let dj = -r; dj <= r; dj++)
          for (let di = -r; di <= r; di++) {
            if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
            const ii = i + di,
              jj = j + dj;
            if (ii < 0 || jj < 0 || ii >= grid.W || jj >= grid.H) continue;
            const id = grid.region[jj * grid.W + ii];
            if (id >= 0) {
              const hit = rooms.find(q => q.region === id);
              if (hit) return hit.n;
            }
          }
    }
  }
  let best = null,
    bd = Infinity;
  for (const r of rooms) {
    const d = Math.hypot(r.x - x, r.y - y);
    if (d < bd) [best, bd] = [r.n, d];
  }
  return best;
}

let cacheKey = "",
  cacheVal = null;
/** 以底圖內容快取（牆、柱、房名沒變就不重算） */
export function roomsOf(base) {
  const key = base ? JSON.stringify([base.walls, base.columns, base.rooms]) : "";
  if (key !== cacheKey) {
    cacheKey = key;
    cacheVal = computeRooms(base);
  }
  return cacheVal;
}
