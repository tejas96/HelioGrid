'use client';
import {
  type CardFacts,
  type CardFrame,
  type CardLine,
  type CardPick,
  cardLinesOf,
  type FormatPack,
  type OwnFrameTaken,
  offerWaits,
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
import {
  type CardOwn,
  ownedPicks,
  ownKey,
  ownPickOf,
  ownReadyOf,
  picksWithOwns,
  steelOwnedOf,
} from './steel-card-owns';
import { type SteelMakers, useSteelMakers } from './use-steel-makers';

/** What the card's lines and steels are worked out from. */
export interface CardSource {
  readonly document: StudioDocument | null;
  readonly formats: FormatPack;
  readonly facts: RoofFacts;
  readonly makers: { readonly cable: SteelCable | null; readonly inRoof: SteelInRoof | null };
  /** The company's own frames, each a tile on a line it suits (`steel-card-owns.ts`). */
  readonly owns: readonly OwnFrameTaken[];
  /** Block feet start tied into the slab. */
  readonly tied: boolean;
  /** The legs apart at most set on the card that changes the steel; `null`: each frame's own. */
  readonly spanM: number | null;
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
  readonly spanM: number | null;
}): { readonly source: CardSource; readonly makers: SteelMakers } {
  const { document, formats, facts, tied, spanM } = input;
  const makers = useSteelMakers(input.here && input.editable, formats.steel);
  const { cable, inRoof, frames: owns } = makers;
  const kits = useMemo(() => ({ cable, inRoof }), [cable, inRoof]);
  const source = useMemo(
    (): CardSource => ({
      ...{ document, formats, facts, makers: kits, owns },
      ...{ tied: tied !== null, spanM },
    }),
    [document, formats, facts, kits, owns, tied, spanM],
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
  spanM: source.spanM,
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
 * The company frames that suit each line that takes steel, and each one's steel: the line on the
 * frame's kind, then the company's frame under the line's rows. One the line does not offer, or whose
 * hold the line's steel never takes, has no tile.
 */
function cardOwnsOf(
  document: StudioDocument,
  source: CardSource,
  lines: readonly CardLine[],
): { readonly owns: readonly CardOwn[]; readonly steels: ReadonlyMap<string, StudioSteel> } {
  const owns: CardOwn[] = [];
  const steels = new Map<string, StudioSteel>();
  const kits = pickKitsOf(source);
  for (const line of linesTaking(lines)) {
    for (const own of source.owns) {
      const ready = ownReadyOf(own);
      const offered = line.offers.some(
        (offer) => offer.ready === ready && offer.off === null && !offerWaits(offer),
      );
      if (ready === null || !offered) continue;
      const each = { line, own, ready };
      const picked = steelPickedOf(document, source.formats.steel, ownPickOf(each), kits);
      const steel = steelOwnedOf(document, picked, [each]);
      if (steel === null) continue;
      owns.push(each);
      steels.set(ownKey(line.key, own.id), steel);
    }
  }
  return { owns, steels };
}

/**
 * The steel the card's yes writes: every line on its frame now, a company frame's copy under the rows
 * of each line it was picked on. `null` where no row takes a frame.
 */
export function cardSteelOf(
  document: StudioDocument,
  source: CardSource,
  lines: readonly CardLine[],
  picks: Readonly<Record<string, CardFrame>>,
  ownPicks: Readonly<Record<string, string>>,
): StudioSteel | null {
  const owned = ownedPicks(cardOwnsOf(document, source, lines).owns, ownPicks);
  return togetherOf(document, source, lines, picks, owned);
}

/** The picks together, each company frame picked put under its own line's rows. */
function togetherOf(
  document: StudioDocument,
  source: CardSource,
  lines: readonly CardLine[],
  picks: Readonly<Record<string, CardFrame>>,
  owned: readonly CardOwn[],
): StudioSteel | null {
  const chosen = cardPicksOf(lines, picksWithOwns(picks, owned));
  const steel = steelPickedOf(document, source.formats.steel, chosen, pickKitsOf(source));
  return steelOwnedOf(document, steel, owned);
}

/**
 * The steels the card asks the maker for: the picks together first, then each frame of each line that
 * takes steel, then each company frame that suits a line; one line alone shares its pick's steel with
 * the picks together.
 */
function cardOffersOf(
  document: StudioDocument,
  source: CardSource,
  lines: readonly CardLine[],
  picks: Readonly<Record<string, CardFrame>>,
  owned: readonly CardOwn[],
  ownSteels: ReadonlyMap<string, StudioSteel>,
): ReadonlyMap<string, StudioSteel> {
  const facts = source.formats.steel;
  const kits = pickKitsOf(source);
  const made = new Map<string, StudioSteel>();
  const chosen = cardPicksOf(lines, picksWithOwns(picks, owned));
  const together = togetherOf(document, source, lines, picks, owned);
  if (together !== null) made.set(PICKED, together);
  const [only, ...more] = chosen;
  const alone = more.length === 0 && owned.length === 0;
  for (const line of linesTaking(lines)) {
    for (const offer of line.offers.filter((each) => each.off === null)) {
      const shared = alone && only?.line === line && only.ready === offer.ready;
      const steel = shared
        ? together
        : steelPickedOf(document, facts, [{ line, ready: offer.ready }], kits);
      if (steel !== null) made.set(tileKey(line.key, offer.ready), steel);
    }
  }
  for (const [key, steel] of ownSteels) made.set(key, steel);
  return made;
}

/** What the card holds: its lines, the steels it asks for, and the company frames on its lines. */
export interface SteelCardOffered {
  readonly lines: readonly CardLine[];
  readonly offers: ReadonlyMap<string, StudioSteel> | null;
  readonly owns: readonly CardOwn[];
  /** The company frames picked, among those that suit their line. */
  readonly owned: readonly CardOwn[];
}

const NO_OWNS: readonly CardOwn[] = [];

/**
 * The card's lines, one a kind of roof, and the steels it asks the maker for (`T-M05-005`): the
 * picks together first, which the 3D draws, then each line's frames and company frames for their
 * tiles; one line alone shares its pick's steel with the picks together. Empty while the card is not
 * shown.
 */
export function useSteelCard(
  source: CardSource & {
    readonly cardShown: boolean;
    readonly picks: Readonly<Record<string, CardFrame>>;
    readonly ownPicks: Readonly<Record<string, string>>;
  },
): SteelCardOffered {
  const { document, cardShown, picks, ownPicks, formats, facts, makers, owns, tied, spanM } =
    source;
  const card = useMemo(
    (): CardSource => ({ document, formats, facts, makers, owns, tied, spanM }),
    [document, formats, facts, makers, owns, tied, spanM],
  );
  const lines = useMemo(
    () =>
      document === null || !cardShown ? [] : cardLinesOf(document, cardFactsOf(card, document)),
    [document, cardShown, card],
  );
  const own = useMemo(
    () => (document === null || !cardShown ? null : cardOwnsOf(document, card, lines)),
    [document, cardShown, card, lines],
  );
  const owned = useMemo(
    () => (own === null ? NO_OWNS : ownedPicks(own.owns, ownPicks)),
    [own, ownPicks],
  );
  const offers = useMemo(
    () =>
      document === null || own === null
        ? null
        : cardOffersOf(document, card, lines, picks, owned, own.steels),
    [document, own, card, lines, picks, owned],
  );
  return { lines, offers, owns: own?.owns ?? NO_OWNS, owned };
}
