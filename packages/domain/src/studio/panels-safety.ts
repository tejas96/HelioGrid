import type { StudioDocument } from './document';
import { type GroundPoint, savedPoint } from './ground';
import {
  PANEL_AREAS_MAX,
  PANEL_LINES_MAX,
  PANEL_RODS_MAX,
  type PanelLine,
  type PanelSafety,
} from './panels';
import { panelsOf } from './panels-edit';

/**
 * Safety and free space (`T-M05-004`, S35): the way's least width, rails, lifelines, lightning rods and
 * the areas a person keeps free. Each takes the design and gives the next, one Undo step; `null` past
 * the most a design holds.
 */

/** What a person puts on a roof here, the walkway aside. */
export const SAFETY_KINDS = ['rail', 'lifeline', 'rod', 'area'] as const;
export type SafetyKind = (typeof SAFETY_KINDS)[number];

/** One of them, by its id. */
export interface SafetyItem {
  readonly kind: SafetyKind;
  readonly id: string;
}

const CM = 100;
const toCm = (metres: number) => Math.round(metres * CM) / CM;
const byPerson = (metres: number) => ({ metres: toCm(metres), setBy: 'person' as const });

const withSafety = (
  document: StudioDocument,
  change: (safety: PanelSafety) => PanelSafety,
): StudioDocument => {
  const panels = panelsOf(document);
  return { ...document, panels: { ...panels, safety: change(panels.safety) } };
};

/** The least way: between rows, to a tank and across. */
export const wayWidthSet = (document: StudioDocument, metres: number): StudioDocument =>
  withSafety(document, (safety) => ({ ...safety, wayM: byPerson(metres) }));

/** Rails or lifelines more. */
export function linesAdded(
  document: StudioDocument,
  lines: readonly Pick<PanelLine, 'id' | 'on' | 'kind' | 'from' | 'to'>[],
): StudioDocument | null {
  const held = panelsOf(document).safety.lines;
  if (held.length + lines.length > PANEL_LINES_MAX) return null;
  const saved = lines.map((line) => ({
    ...line,
    from: savedPoint(line.from),
    to: savedPoint(line.to),
  }));
  return withSafety(document, (safety) => ({ ...safety, lines: [...safety.lines, ...saved] }));
}

export function rodAdded(
  document: StudioDocument,
  rod: {
    readonly id: string;
    readonly on: string;
    readonly at: GroundPoint;
    readonly metres: number;
  },
): StudioDocument | null {
  if (panelsOf(document).safety.rods.length >= PANEL_RODS_MAX) return null;
  const { id, on, at, metres } = rod;
  const made = { id, on, at: savedPoint(at), height: byPerson(metres) };
  return withSafety(document, (safety) => ({ ...safety, rods: [...safety.rods, made] }));
}

export function areaAdded(
  document: StudioDocument,
  area: { readonly id: string; readonly on: string; readonly corners: readonly GroundPoint[] },
): StudioDocument | null {
  const panels = panelsOf(document);
  if (panels.keepFree.length >= PANEL_AREAS_MAX) return null;
  const made = { ...area, corners: area.corners.map(savedPoint) };
  return { ...document, panels: { ...panels, keepFree: [...panels.keepFree, made] } };
}

/** The design without one of them. */
export function safetyRemoved(document: StudioDocument, { kind, id }: SafetyItem): StudioDocument {
  const others = <Item extends { readonly id: string }>(items: readonly Item[]) =>
    items.filter((item) => item.id !== id);
  if (kind === 'area') {
    const panels = panelsOf(document);
    return { ...document, panels: { ...panels, keepFree: others(panels.keepFree) } };
  }
  return withSafety(document, (safety) =>
    kind === 'rod'
      ? { ...safety, rods: others(safety.rods) }
      : { ...safety, lines: others(safety.lines) },
  );
}

/**
 * A rod on its own foot at another place (`T-M05-005`, `E24`): the Structure step shows and moves it,
 * never onto the frame. The same document where it is gone.
 */
export const rodMovedTo = (
  document: StudioDocument,
  id: string,
  at: GroundPoint,
): StudioDocument =>
  panelsOf(document).safety.rods.some((rod) => rod.id === id)
    ? withSafety(document, (safety) => ({
        ...safety,
        rods: safety.rods.map((rod) => (rod.id === id ? { ...rod, at: savedPoint(at) } : rod)),
      }))
    : document;

/** A rail, a lifeline or a rod at another height. */
export const safetyHeightSet = (
  document: StudioDocument,
  { id }: SafetyItem,
  metres: number,
): StudioDocument => {
  const height = byPerson(metres);
  return withSafety(document, (safety) => ({
    ...safety,
    lines: safety.lines.map((line) => (line.id === id ? { ...line, height } : line)),
    rods: safety.rods.map((rod) => (rod.id === id ? { ...rod, height } : rod)),
  }));
};
