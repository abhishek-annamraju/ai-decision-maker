/** A rectangle in the treemap's own units (the caller scales it, e.g. to percentages). */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The worst aspect ratio in a row of areas laid along a side of length `side`. */
function worst(row: number[], side: number): number {
  const sum = row.reduce((t, a) => t + a, 0);
  const max = Math.max(...row);
  const min = Math.min(...row);
  return Math.max((side * side * max) / (sum * sum), (sum * sum) / (side * side * min));
}

/**
 * Squarified treemap (Bruls, Huizing & van Wijk): lays out `values` in `rect` with areas proportional
 * to the values and tiles as close to square as it can. Returns one rect per value, in the input order.
 * Zero or negative values get an empty rect.
 */
export function squarify(values: number[], rect: Rect): Rect[] {
  const out: Rect[] = values.map(() => ({ x: rect.x, y: rect.y, w: 0, h: 0 }));
  const total = values.reduce((t, v) => t + Math.max(v, 0), 0);
  if (total <= 0 || rect.w <= 0 || rect.h <= 0) return out;

  const scale = (rect.w * rect.h) / total;
  const order = values
    .map((v, i) => ({ i, area: Math.max(v, 0) * scale }))
    .filter((d) => d.area > 0)
    .sort((a, b) => b.area - a.area);

  let { x, y, w, h } = rect;
  let row: typeof order = [];

  const place = (items: typeof order) => {
    const sum = items.reduce((t, d) => t + d.area, 0);
    if (w >= h) {
      // A column on the left, full height.
      const cw = sum / h;
      let cy = y;
      for (const d of items) {
        const ch = d.area / cw;
        out[d.i] = { x, y: cy, w: cw, h: ch };
        cy += ch;
      }
      x += cw;
      w -= cw;
    } else {
      // A row along the top, full width.
      const rh = sum / w;
      let cx = x;
      for (const d of items) {
        const cw = d.area / rh;
        out[d.i] = { x: cx, y, w: cw, h: rh };
        cx += cw;
      }
      y += rh;
      h -= rh;
    }
  };

  for (const d of order) {
    const side = Math.min(w, h);
    const areas = row.map((r) => r.area);
    if (row.length === 0 || worst([...areas, d.area], side) <= worst(areas, side)) {
      row.push(d);
    } else {
      place(row);
      row = [d];
    }
  }
  if (row.length) place(row);
  return out;
}
