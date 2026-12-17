import {
  type CardFrame,
  type CardLine,
  type SteelCardNote,
  type SteelMakerSaid,
  type StudioDocument,
  steelNoteKeyOf,
} from '@heliogrid/domain';
import { linePickOf, PICKED } from './steel-card-keys';
import type { SteelKitView } from './steel-roofs-view';
import type { SteelFigures } from './steel-shown';
import type { SteelMakers } from './use-steel-makers';

/** What the kit's card reads of the card's own input. */
interface KitInput {
  readonly document: StudioDocument;
  readonly picks: Readonly<Record<string, CardFrame>>;
  readonly makers: Pick<SteelMakers, 'cable' | 'inRoof' | 'read'>;
  readonly figures: ReadonlyMap<string, SteelFigures | null>;
}

/**
 * A maker's system on the card (`T-M05-005`, `R16`, `R17`): the maker the company typed, what its table
 * counts on the rows, and what it says of them — rows it cannot hold or close, a table short of anchors
 * — each with the way on.
 */

/** A maker's system picked on the open line: its own card; `null` for any other frame. */
export function kitOf(input: KitInput, line: CardLine | undefined): SteelKitView | null {
  if (line === undefined) return null;
  const picked = linePickOf(line, input.picks);
  if (picked !== 'cable' && picked !== 'in_roof') return null;
  const kit = picked === 'cable' ? input.makers.cable : input.makers.inRoof;
  const floor = input.document.steel?.floors.find((each) => each.on === line.roofIds[0]);
  return {
    ready: picked,
    maker: kit?.maker ?? null,
    read: input.makers.read,
    floor: floor ?? null,
    line: line.key,
    counted: input.figures.get(PICKED)?.kit ?? null,
    notes: kitNotesOf(input.figures.get(PICKED)?.notes ?? []),
  };
}

/** What a maker's system says of its rows on its card, each with the Panels step's move where rows move. */
const KIT_SAYS = {
  cable_anchors: null,
  cable_cannot: 'move',
  cable_crosses: null,
  block_open: 'close',
  block_margin: 'close',
} as const satisfies Partial<Record<SteelMakerSaid['kind'], 'move' | 'close' | null>>;
const isKitSay = (kind: string): kind is keyof typeof KIT_SAYS => Object.hasOwn(KIT_SAYS, kind);

function kitNotesOf(notes: readonly SteelCardNote[]): SteelKitView['notes'] {
  return notes.flatMap((note) =>
    (note.kind === 'engineer' || note.kind === 'said') && isKitSay(note.say.kind)
      ? [{ note, key: steelNoteKeyOf(note), act: KIT_SAYS[note.say.kind] }]
      : [],
  );
}

/**
 * Rows the picked frame cannot hold, with no other frame for them (§7.7, `R16`): no steel stands under
 * them, so the yes waits until each has a frame or is moved in Panels, which their note offers.
 */
export const kitLeavesRows = (figures: SteelFigures | null | undefined): boolean =>
  (figures?.notes ?? []).some(
    (note) =>
      (note.kind === 'engineer' || note.kind === 'said') && note.say.kind === 'cable_cannot',
  );
