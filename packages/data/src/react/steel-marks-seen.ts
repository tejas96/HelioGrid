import type { ScreenPoint } from '@heliogrid/domain';
import type { SteelSizeMark, WorldPoint } from './steel-sizes-view';

/**
 * Which sizes the eye sees (`T-M05-005`): mark by mark, or a table at a time — its box first, so a table
 * off the screen or too narrow to open costs one projection of its corners, not one of each size.
 */

/** Where a world point stands on the screen, and how far from the eye; `null` behind it. */
export type SizeScreenOf = (point: WorldPoint) => (ScreenPoint & { readonly far: number }) | null;

/** The screen's room, px. */
type Room = { readonly w: number; readonly h: number };

export interface Seen {
  readonly mark: SteelSizeMark;
  readonly a: ScreenPoint & { readonly far: number };
  readonly b: ScreenPoint | null;
}

/** A size's length on the screen; 0 for a point. */
export const lengthPx = ({ a, b }: Seen) => (b === null ? 0 : Math.hypot(b.x - a.x, b.y - a.y));

/** Each size whose points the eye sees, with at least one of them on the screen. */
export function seenOf(marks: readonly SteelSizeMark[], screenOf: SizeScreenOf, screen: Room) {
  const inside = (p: ScreenPoint) => p.x >= 0 && p.y >= 0 && p.x <= screen.w && p.y <= screen.h;
  return marks.flatMap((mark): Seen[] => {
    const a = screenOf(mark.a);
    const b = mark.b === undefined ? null : screenOf(mark.b);
    if (a === null || (mark.b !== undefined && b === null)) return [];
    return inside(a) || (b !== null && inside(b)) ? [{ mark, a, b }] : [];
  });
}

/** A table's marks, its own row marks among them, and the eight corners of the box round all of them. */
interface TableMarks {
  readonly marks: readonly SteelSizeMark[];
  readonly rows: readonly SteelSizeMark[];
  readonly corners: readonly WorldPoint[];
}

/** Each table's marks and box, worked out once for a list of marks. */
const tablesKnown = new WeakMap<readonly SteelSizeMark[], readonly TableMarks[]>();
function tablesOf(marks: readonly SteelSizeMark[]): readonly TableMarks[] {
  const known = tablesKnown.get(marks);
  if (known !== undefined) return known;
  const by = new Map<number, SteelSizeMark[]>();
  for (const mark of marks) {
    const own = by.get(mark.table);
    if (own === undefined) by.set(mark.table, [mark]);
    else own.push(mark);
  }
  const tables = [...by.values()].map((own): TableMarks => {
    const lo = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY];
    const hi = [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY];
    for (const mark of own)
      for (const p of mark.b === undefined ? [mark.a] : [mark.a, mark.b])
        for (let k = 0; k < 3; k++) {
          lo[k] = Math.min(lo[k] as number, p[k] as number);
          hi[k] = Math.max(hi[k] as number, p[k] as number);
        }
    const corners = [0, 1, 2, 3, 4, 5, 6, 7].map(
      (i): WorldPoint => [
        (i & 1 ? hi[0] : lo[0]) as number,
        (i & 2 ? hi[1] : lo[1]) as number,
        (i & 4 ? hi[2] : lo[2]) as number,
      ],
    );
    return { marks: own, rows: own.filter((mark) => mark.kind === 'row'), corners };
  });
  tablesKnown.set(marks, tables);
  return tables;
}

/**
 * The sizes seen, a table at a time: a table whose box stands wholly off one side of the screen has
 * none seen; one whose box stands narrower than a row opens says only its row marks, as every size of
 * it on the screen is narrower still; the others each size, as `seenOf`. A box with a corner behind
 * the eye is read size by size. The same marks as `seenOf` of all of them, from a projection a table.
 */
export function seenByTable(
  marks: readonly SteelSizeMark[],
  screenOf: SizeScreenOf,
  screen: Room,
  /** The widest a table may stand and say only its row. */
  shutPx: number,
) {
  const seen: Seen[] = [];
  for (const table of tablesOf(marks)) {
    const corners = table.corners.map(screenOf);
    if (corners.some((one) => one === null)) {
      seen.push(...seenOf(table.marks, screenOf, screen));
      continue;
    }
    const at = corners as readonly ScreenPoint[];
    const off =
      at.every((p) => p.x < 0) ||
      at.every((p) => p.y < 0) ||
      at.every((p) => p.x > screen.w) ||
      at.every((p) => p.y > screen.h);
    if (off) continue;
    let wide = 0;
    for (const p of at) for (const q of at) wide = Math.max(wide, Math.hypot(q.x - p.x, q.y - p.y));
    seen.push(...seenOf(wide < shutPx ? table.rows : table.marks, screenOf, screen));
  }
  return seen;
}
