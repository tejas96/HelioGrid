import {
  floorIsSlab,
  type RoofScene,
  type SightAt,
  type SteelMarketFacts,
  type SteelTapRefusal,
  type StudioDocument,
  steelTapSnapped,
} from '@heliogrid/domain';
import { roofMaterialLike, steelTapped } from '@heliogrid/domain/studio-kernel';
import type { PanelsCommit } from './panels-commit';
import { roofTapped } from './steel-walks-page';

/**
 * Rain's drains (`T-M05-005`, `W05`): a tap on a slab's floor while Rain shows sets a drain there, as
 * *The floor*'s drain taps do, one change and one Undo step. Only a slab with panels takes one; a
 * sheet roof's water runs off its own slope.
 */

/** Whether a roof of the design takes a drain: its floor is a slab. */
const takesDrains = (document: StudioDocument, roof: number): boolean => {
  const one = document.roofs[roof];
  return one !== undefined && floorIsSlab(roofMaterialLike(one, document.steel?.floors));
};

/** Whether any of these roofs takes a drain, so a tap on the floor sets one. */
export const drainsTaken = (document: StudioDocument, roofs: readonly number[]): boolean =>
  roofs.some((roof) => takesDrains(document, roof));

/**
 * A tap on the floor, where it landed on a slab of `roofs`: a drain set (`refused` `null`), or none and
 * why — the roof keeps the most a floor takes. `null` where it landed on none of those slabs.
 */
export function drainTapped(input: {
  readonly now: StudioDocument;
  readonly scene: RoofScene;
  readonly sight: SightAt;
  readonly roofs: readonly number[];
  readonly facts: SteelMarketFacts;
  readonly commit: PanelsCommit;
}): { readonly refused: SteelTapRefusal | null } | null {
  const { now, scene, facts } = input;
  const hit = roofTapped(now, scene, input.sight);
  const roof = hit === null ? -1 : now.roofs.findIndex((one) => one.id === hit.on);
  const corners = now.roofs[roof]?.corners;
  if (hit === null || corners === undefined) return null;
  if (!input.roofs.includes(roof) || !takesDrains(now, roof)) return null;
  const taps = [steelTapSnapped('drains', corners, hit.at)];
  const tapped = (doc: StudioDocument) =>
    steelTapped(doc, scene, { tap: 'drains', roof, taps }, facts);
  const told = tapped(now);
  if (told.kind === 'refused') return { refused: told.refusal };
  if (told.kind !== 'kept' || told.document === now) return { refused: null };
  input.commit((doc) => {
    const again = doc === now ? told : tapped(doc);
    return again.kind === 'kept' ? again.document : doc;
  });
  return { refused: null };
}
