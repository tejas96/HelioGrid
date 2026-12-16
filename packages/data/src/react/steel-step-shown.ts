import {
  CARD_FRAMES,
  type CardFrame,
  type SteelStepState,
  type StructureFoot,
  type StudioDocument,
  type StudioSteel,
  steelCardStands,
} from '@heliogrid/domain';
import { STEEL_SPOT_KINDS, type SteelSpotKind } from '@heliogrid/domain/studio-kernel';
import { PICKED } from './steel-card-of';
import { NO_STEEL_DRAWN, type SpotFamily, type SteelDrawn } from './steel-drawn';
import type { SteelSaid } from './steel-screen-view';
import { panelsIn } from './steel-shown';
import { type StepSteels, steelChosen } from './use-steel-made';

/**
 * What stands in the Structure step now (`T-M05-005`): the card or the bar, the one line said while
 * there is no steel to show, and what the 3D draws. Pure: the hook gives it the state and the answers.
 */

/** Whether the card shows: chosen again over the steel, or by itself while there is none. */
export function steelCardShown(facts: {
  readonly here: boolean;
  readonly editable: boolean;
  readonly document: StudioDocument | null;
  readonly state: SteelStepState;
}): boolean {
  const { document, state } = facts;
  if (!facts.here || !facts.editable || (document?.panels?.rows.length ?? 0) === 0) return false;
  if (state.foot !== null) return steelCardStands(state.foot);
  return !steelChosen(document) && !state.declined;
}

export interface SteelNow {
  /** The steel the step waits for first: the card's picks together, or the design's own. */
  readonly primaryIn: boolean;
  /**
   * The card may stand: its picks are in, or its roofs take no steel yet (asbestos, a question not
   * answered), so there is nothing to wait for.
   */
  readonly cardIn: boolean;
  readonly failed: boolean;
  /** Asked, and not in yet. */
  readonly waiting: boolean;
}

/** How the first steel stands: the card's picks together, or the design's own. */
export function steelNowOf(steels: StepSteels, cardShown: boolean): SteelNow {
  const primary = cardShown ? (steels.offers?.has(PICKED) === true ? PICKED : null) : 'steel';
  const got = primary === null ? undefined : steels.answers.get(primary);
  const primaryIn = steels.fresh && got !== undefined;
  return {
    primaryIn,
    cardIn: primaryIn || (steels.offers !== null && primary === null),
    failed: primaryIn && got === 'failed',
    waiting: steels.asking && primary !== null && !primaryIn,
  };
}

/** What the step says while it has no steel to show: no panels, the maker failing or slow, or ×. */
export function steelSaidOf(facts: {
  readonly here: boolean;
  readonly document: StudioDocument | null;
  readonly declined: boolean;
  readonly cardShown: boolean;
  readonly now: SteelNow;
  readonly making: boolean;
}): SteelSaid | null {
  const { document, now } = facts;
  if (!facts.here || document === null) return null;
  if ((document.panels?.rows.length ?? 0) === 0) return { kind: 'no_panels' };
  if (now.failed && !facts.declined) return { kind: 'failed' };
  if (facts.cardShown && !now.primaryIn) return facts.making ? { kind: 'making' } : null;
  if (steelChosen(document) || facts.cardShown) return null;
  return { kind: 'none', panels: panelsIn(document) };
}

/** The foot's notes: of the card's picks, or of the design's own steel. */
export function notesShownOf(foot: StructureFoot | null, steels: StepSteels) {
  if (foot?.kind !== 'notes') return null;
  const figures = foot.from === 'card' ? steels.tiles.get(PICKED) : steels.own;
  return figures?.notes ?? [];
}

/** How the page draws each kind of small part; a kind a later maker brings is a small piece. */
const FAMILY: Partial<Record<SteelSpotKind, SpotFamily>> = {
  block: 'block',
  cap: 'block',
  mat: 'block',
  plate: 'plate',
  roof_foot: 'plate',
  bolt: 'bolt',
  anchor: 'bolt',
  panel_bolt: 'bolt',
  screw: 'bolt',
  mid: 'clamp',
  end: 'clamp',
  seam_clamp: 'clamp',
};
const FAMILIES: readonly SpotFamily[] = STEEL_SPOT_KINDS.map((kind) => FAMILY[kind] ?? 'small');
const NO_ROWS: ReadonlySet<string> = new Set();

/** The card's frame a design's steel was chosen as: the frame most of its first rows stand on. */
export function cardFrameOf(steel: StudioSteel): CardFrame | null {
  const ready = steel.frames[0]?.ready;
  return CARD_FRAMES.find((kind) => kind === ready) ?? null;
}

/**
 * What the 3D draws: the card's picks in blue glass, else the design's own steel — and just after the
 * yes, until it is made, the picks it was chosen as, so nothing blinks. The offer rises again when
 * `frame`, the frame looked at, changes.
 */
export function steelDrawnOf(
  here: boolean,
  answers: StepSteels['answers'],
  frame: CardFrame | null,
  cardShown: boolean,
): Omit<SteelDrawn, 'weather' | 'walks' | 'zones' | 'lit'> {
  if (!here) return NO_STEEL_DRAWN;
  const own = cardShown ? undefined : answers.get('steel');
  const got = own ?? answers.get(PICKED);
  const made = got === undefined || got === 'failed' ? null : got.made;
  return {
    here,
    made,
    families: FAMILIES,
    look: cardShown ? 'offer' : 'steel',
    rise: cardShown ? frame : null,
    rows: made === null ? NO_ROWS : new Set(made.rows.flatMap((row) => row.rows)),
  };
}
