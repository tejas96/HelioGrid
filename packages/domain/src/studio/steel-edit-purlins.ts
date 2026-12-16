import type { StudioDocument } from './document';
import { type PanelSize, panelSizeOf } from './panel-rows';
import type { PanelFacts, PanelRow } from './panels';
import { panelsOf } from './panels-edit';
import {
  type PartId,
  partIdOf,
  type SteelFrame,
  type SteelHand,
  type SteelHold,
  type SteelPurlinCount,
} from './steel';
import { frameOfRow, type RowsTo, steelFramesChanged, steelHandsChanged } from './steel-edit-rows';

/**
 * A row's purlins by hand (`T-M05-005`, §5, `M09`, `M10`): how many under each panel, for every frame
 * or for these rows, and the places a hand writes them down at, each with an id it keeps, so a join on
 * a purlin and a purlin pulled by hand stay on it.
 */

const MM = 1_000;

/**
 * Where the purlins under one tier of panels stand, metres up the table from its low edge (§7.1 rule
 * 2): under a bolted upright panel's own holes, else between the frame's clamp shares, `n` of them.
 * The maker lays a row nobody changed by the same rule.
 */
export function purlinsUnderTier(
  frame: Pick<SteelFrame, 'hold' | 'clampShare'>,
  size: PanelSize,
  holesM: number | null,
  low: number,
  n: number,
): number[] {
  const { upM, alongM } = size;
  if (frame.hold === 'bolts' && holesM !== null && alongM <= upM && holesM < upM)
    return [low + (upM - holesM) / 2, low + (upM + holesM) / 2];
  const share = frame.clampShare.share;
  return Array.from({ length: n }, (_, i) => low + upM * (share + ((1 - 2 * share) * i) / (n - 1)));
}

/** Every purlin of a row as its frame lays it, `n` under each tier; `null` without the panel's size. */
export function purlinPlacesOf(
  frame: Pick<SteelFrame, 'hold' | 'clampShare' | 'purlins'>,
  row: Pick<PanelRow, 'way' | 'up' | 'gap'>,
  spec: Pick<PanelFacts, 'lengthMm' | 'widthMm' | 'holeSpacingMm'> | undefined,
  n: number = frame.purlins,
): number[] | null {
  const size = spec === undefined ? null : panelSizeOf(spec, row.way);
  if (size === null || spec === undefined) return null;
  const holes = spec.holeSpacingMm == null ? null : spec.holeSpacingMm / MM;
  const pitch = size.upM + row.gap.metres;
  return Array.from({ length: row.up }, (_, tier) =>
    purlinsUnderTier(frame, size, holes, tier * pitch, n),
  ).flat();
}

/** The id after the last a row gave out; `null` past the last one there is. */
export function nextPartIdOf(hand: Pick<SteelHand, 'last'>): PartId | null {
  for (let n = 0; ; n++) {
    const id = partIdOf(n);
    if (id === null) return null;
    if (hand.last === undefined) return id;
    if (id === hand.last) return partIdOf(n + 1);
  }
}

/** The hand with its purlins written down at `places`, each with an id it keeps; `null` past the ids. */
export function handWithPurlins(hand: SteelHand, places: readonly number[]): SteelHand | null {
  if (hand.purlins !== undefined) return hand;
  let now: SteelHand = hand;
  const purlins: { readonly id: PartId; readonly at: number }[] = [];
  for (const at of [...places].sort((a, b) => a - b)) {
    const id = nextPartIdOf(now);
    if (id === null) return null;
    purlins.push({ id, at: Math.round(at * MM) / MM });
    now = { ...now, last: id };
  }
  return { ...now, purlins };
}

/** Purlins under each panel (`M09`): every frame's count, or these rows' purlins laid by it. */
export function steelPurlinsSet(
  document: StudioDocument,
  to: RowsTo,
  n: SteelPurlinCount,
): StudioDocument {
  if (to === 'all')
    return steelFramesChanged(document, (frame) =>
      frame.purlins === n ? frame : { ...frame, purlins: n },
    );
  const panels = panelsOf(document);
  const frameOf = frameOfRow(document);
  return steelHandsChanged(document, to, (hand, row) => {
    const frame = frameOf(row.id);
    const spec = panels.kinds.find((kind) => kind.id === row.kind)?.spec;
    const places = frame === undefined ? null : purlinPlacesOf(frame, row, spec, n);
    if (places === null) return null;
    const { purlins: _old, ...rest } = hand;
    return handWithPurlins(rest, places);
  });
}

/**
 * How every panel is held (§7.1, decision 4): clamps on the purlins, or bolts through the panel's own
 * holes — then the purlins stand at its hole spacing. One choice for the design, on every frame.
 */
export const steelHoldSet = (document: StudioDocument, hold: SteelHold): StudioDocument =>
  steelFramesChanged(document, (frame) => (frame.hold === hold ? frame : { ...frame, hold }));
