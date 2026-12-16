'use client';
import {
  type CardFacts,
  type CardFrame,
  type CardLine,
  type CardPick,
  cardLinesOf,
  type FormatPack,
  type PickKits,
  type RoofFacts,
  type SteelCable,
  type SteelInRoof,
  type SteelTiedWhy,
  type StudioDocument,
  type StudioSteel,
  steelPickedOf,
} from '@heliogrid/domain';
import { useMemo } from 'react';
import { linePickOf, linesTaking, PICKED, tileKey } from './steel-card-of';
import { type SteelMakers, useSteelMakers } from './use-steel-makers';

/** What the card's lines and steels are worked out from. */
export interface CardSource {
  readonly document: StudioDocument | null;
  readonly formats: FormatPack;
  readonly facts: RoofFacts;
  readonly makers: { readonly cable: SteelCable | null; readonly inRoof: SteelInRoof | null };
  /** Block feet start tied into the slab. */
  readonly tied: boolean;
}

/**
 * What the card is worked out from as the step holds it: the design, the market, the makers the company
 * typed (read once the step is in hand for a reader who may change it) and whether feet start tied.
 */
export function useCardSource(input: {
  readonly document: StudioDocument | null;
  readonly formats: FormatPack;
  readonly facts: RoofFacts;
  readonly here: boolean;
  readonly editable: boolean;
  readonly tied: SteelTiedWhy | null;
}): { readonly source: CardSource; readonly makers: SteelMakers } {
  const { document, formats, facts, tied } = input;
  const makers = useSteelMakers(input.here && input.editable, formats.steel);
  const { cable, inRoof } = makers;
  const kits = useMemo(() => ({ cable, inRoof }), [cable, inRoof]);
  const source = useMemo(
    (): CardSource => ({ document, formats, facts, makers: kits, tied: tied !== null }),
    [document, formats, facts, kits, tied],
  );
  return { source, makers };
}

/** The card's facts besides the design: an Indian subsidy job is where the market asks the wind shield. */
export const cardFactsOf = (source: CardSource, document: StudioDocument): CardFacts => ({
  roofFacts: source.facts,
  kinds: document.panels?.kinds ?? [],
  subsidy: source.formats.steel.shield,
  makers: source.makers,
});

export const pickKitsOf = (source: CardSource): PickKits => ({
  ...source.makers,
  tied: source.tied,
});

/** Each line that takes steel with the yes, on its frame now. */
export function cardPicksOf(
  lines: readonly CardLine[],
  picks: Readonly<Record<string, CardFrame>>,
): readonly CardPick[] {
  return linesTaking(lines).flatMap((line) => {
    const ready = linePickOf(line, picks);
    return ready === null ? [] : [{ line, ready }];
  });
}

/**
 * The steels the card asks the maker for: the picks together first, then each frame of each line that
 * takes steel; one line alone shares its pick's steel with the picks together.
 */
function cardOffersOf(
  document: StudioDocument,
  source: CardSource,
  lines: readonly CardLine[],
  picks: Readonly<Record<string, CardFrame>>,
): ReadonlyMap<string, StudioSteel> {
  const facts = source.formats.steel;
  const kits = pickKitsOf(source);
  const made = new Map<string, StudioSteel>();
  const chosen = cardPicksOf(lines, picks);
  const together = steelPickedOf(document, facts, chosen, kits);
  if (together !== null) made.set(PICKED, together);
  const [only, ...more] = chosen;
  for (const line of linesTaking(lines)) {
    for (const offer of line.offers.filter((each) => each.off === null)) {
      const shared = more.length === 0 && only?.line === line && only.ready === offer.ready;
      const steel = shared
        ? together
        : steelPickedOf(document, facts, [{ line, ready: offer.ready }], kits);
      if (steel !== null) made.set(tileKey(line.key, offer.ready), steel);
    }
  }
  return made;
}

/**
 * The card's lines, one a kind of roof, and the steels it asks the maker for (`T-M05-005`, `R11`): the
 * picks together first, which the 3D draws, then each line's frames for their tiles; one line alone
 * shares its pick's steel with the picks together. `null` while the card is not shown.
 */
export function useSteelCard(
  source: CardSource & {
    readonly cardShown: boolean;
    readonly picks: Readonly<Record<string, CardFrame>>;
  },
): {
  readonly lines: readonly CardLine[];
  readonly offers: ReadonlyMap<string, StudioSteel> | null;
} {
  const { document, cardShown, picks, formats, facts, makers, tied } = source;
  const lines = useMemo(
    () =>
      document === null || !cardShown
        ? []
        : cardLinesOf(document, cardFactsOf({ document, formats, facts, makers, tied }, document)),
    [document, cardShown, formats, facts, makers, tied],
  );
  const offers = useMemo(
    () =>
      document === null || !cardShown
        ? null
        : cardOffersOf(document, { document, formats, facts, makers, tied }, lines, picks),
    [document, cardShown, lines, picks, formats, facts, makers, tied],
  );
  return { lines, offers };
}
