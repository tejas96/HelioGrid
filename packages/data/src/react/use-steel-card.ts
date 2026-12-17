'use client';
import {
  type CardFacts,
  type CardFrame,
  type CardLine,
  type CardLinePick,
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
import { FEWER, linePickOf, linesTaking, PICKED, type SteelKey, tileKey } from './steel-card-keys';
import { asNowOf, type CardLeads, keptRowsOf, leadsOf, picksOver } from './steel-card-leads';
import {
  type CardOwn,
  ownedPicks,
  ownKey,
  ownPickOf,
  ownReadyOf,
  picksApart,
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
  /**
   * The legs apart at most set on the card that changes the steel, by the key of the line it was set on
   * (`SteelStepState.spans`); a line with none, each frame's own.
   */
  readonly spans: Readonly<Record<string, number>>;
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
  readonly spans: Readonly<Record<string, number>>;
}): { readonly source: CardSource; readonly makers: SteelMakers } {
  const { document, formats, facts, tied, spans } = input;
  const makers = useSteelMakers(input.here && input.editable, formats.steel);
  const { cable, inRoof, frames: owns } = makers;
  const kits = useMemo(() => ({ cable, inRoof }), [cable, inRoof]);
  const source = useMemo(
    (): CardSource => ({
      ...{ document, formats, facts, makers: kits, owns },
      ...{ tied: tied !== null, spans },
    }),
    [document, formats, facts, kits, owns, tied, spans],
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

/** What a pick reads besides the market: each row's spacing is the one set on its own roof's line. */
export function pickKitsOf(source: CardSource, lines: readonly CardLine[]): PickKits {
  const spans = new Map(
    lines.flatMap((line) => {
      const metres = source.spans[line.key];
      return metres === undefined ? [] : line.rows.map((row) => [row, metres] as const);
    }),
  );
  return { ...source.makers, tied: source.tied, spans };
}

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
): { readonly owns: readonly CardOwn[]; readonly steels: ReadonlyMap<SteelKey, StudioSteel> } {
  const owns: CardOwn[] = [];
  const steels = new Map<SteelKey, StudioSteel>();
  const kits = pickKitsOf(source, lines);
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
 * The steel the card's yes writes: *As now*, the steel as it stands; else each line a person picked a
 * frame on, on that frame, a company frame's copy under the rows of each line it was picked on, and
 * every other line as it stands, at the spacing set on that line alone. `null` where no row takes a
 * frame.
 */
export function cardSteelOf(
  document: StudioDocument,
  source: CardSource,
  lines: readonly CardLine[],
  linePicks: Readonly<Record<string, CardLinePick>>,
): StudioSteel | null {
  const { ready: picks, own } = picksApart(linePicks);
  const owned = ownedPicks(cardOwnsOf(document, source, lines).owns, own);
  if (asNowOf(document, source.spans, picks, owned)) return document.steel ?? null;
  return togetherOf(document, source, lines, picks, owned).steel;
}

/**
 * The picks a person made together — over steel that stands, each other line as it stands — each company
 * frame picked put under its own line's rows; and the rows kept as they stand.
 */
function togetherOf(
  document: StudioDocument,
  source: CardSource,
  lines: readonly CardLine[],
  picks: Readonly<Record<string, CardFrame>>,
  owned: readonly CardOwn[],
): { readonly steel: StudioSteel | null; readonly kept: ReadonlySet<string> } {
  const chosen = cardPicksOf(lines, picksWithOwns(picksOver(document, lines, picks), owned));
  const kept = keptRowsOf(document, lines, { picks, owned });
  const steel = steelPickedOf(
    document,
    source.formats.steel,
    chosen,
    pickKitsOf(source, lines),
    kept,
  );
  return { steel: steelOwnedOf(document, steel, owned), kept };
}

/**
 * Each frame of each line that takes steel, for its tile; one line alone shares its pick's steel with the
 * picks together, unless it stands as it is there.
 */
function tilesMade(
  document: StudioDocument,
  source: CardSource,
  lines: readonly CardLine[],
  picks: Readonly<Record<string, CardFrame>>,
  owned: readonly CardOwn[],
  together: { readonly steel: StudioSteel | null; readonly kept: ReadonlySet<string> },
): ReadonlyMap<SteelKey, StudioSteel> {
  const kits = pickKitsOf(source, lines);
  const made = new Map<SteelKey, StudioSteel>();
  const [only, ...more] = cardPicksOf(lines, picksWithOwns(picks, owned));
  const alone =
    more.length === 0 &&
    owned.length === 0 &&
    !only?.line.rows.some((row) => together.kept.has(row));
  for (const line of linesTaking(lines)) {
    for (const offer of line.offers.filter((each) => each.off === null)) {
      const shared = alone && only?.line === line && only.ready === offer.ready;
      const steel = shared
        ? together.steel
        : steelPickedOf(document, source.formats.steel, [{ line, ready: offer.ready }], kits);
      if (steel !== null) made.set(tileKey(line.key, offer.ready), steel);
    }
  }
  return made;
}

/**
 * The steels the card asks the maker for: the picks together first — over steel that stands, the steel
 * as it is while nothing is picked — then *Fewer legs*, each frame's tile, and each company frame that
 * suits a line.
 */
function cardOffersOf(
  document: StudioDocument,
  source: CardSource,
  lines: readonly CardLine[],
  picks: Readonly<Record<string, CardFrame>>,
  owned: readonly CardOwn[],
  ownSteels: ReadonlyMap<SteelKey, StudioSteel>,
): { readonly offers: ReadonlyMap<SteelKey, StudioSteel>; readonly leads: CardLeads | null } {
  const over = picksOver(document, lines, picks);
  const together = togetherOf(document, source, lines, picks, owned);
  const asNow = asNowOf(document, source.spans, picks, owned);
  const picked = asNow ? (document.steel ?? null) : together.steel;
  const tiles = new Map(tilesMade(document, source, lines, over, owned, together));
  for (const [key, steel] of ownSteels) tiles.set(key, steel);
  const leads = leadsOf({
    ...{ document, lines, spans: source.spans, picked, together: together.steel, tiles },
    mostM: source.formats.steel.spanM.walkUnder,
    bare: Object.keys(picks).length === 0 && owned.length === 0,
    respaced: (spans) => togetherOf(document, { ...source, spans }, lines, {}, []).steel,
  });
  // *Fewer legs* is the second tile: asked right after the picks together.
  const fewer = leads?.fewer ?? null;
  const offers = new Map<SteelKey, StudioSteel>([
    ...(picked === null ? [] : [[PICKED, picked] as const]),
    ...(fewer === null ? [] : [[FEWER, fewer] as const]),
    ...tiles,
  ]);
  return { offers, leads };
}

/** What the card holds: its lines, the steels it asks for, and the company frames on its lines. */
export interface SteelCardOffered {
  readonly lines: readonly CardLine[];
  readonly offers: ReadonlyMap<SteelKey, StudioSteel> | null;
  readonly owns: readonly CardOwn[];
  /** The company frames picked, among those that suit their line. */
  readonly owned: readonly CardOwn[];
  /** Each line's frame as the steel is made: over steel that stands, its frame now until one is picked. */
  readonly picks: Readonly<Record<string, CardFrame>>;
  /** Over steel that stands, *As now* and *Fewer legs*; `null` on the first card. */
  readonly leads: CardLeads | null;
  /** `CardLeads.repeats`; none on the first card. */
  readonly repeats: ReadonlySet<SteelKey>;
}

const NO_OWNS: readonly CardOwn[] = [];
const NO_REPEATS: ReadonlySet<SteelKey> = new Set();

/**
 * The card's lines, one a kind of roof, and the steels it asks the maker for (`T-M05-005`): the
 * picks together first, which the 3D draws, then each line's frames and company frames for their
 * tiles; one line alone shares its pick's steel with the picks together. Empty while the card is not
 * shown.
 */
export function useSteelCard(
  source: CardSource & {
    readonly cardShown: boolean;
    readonly picks: Readonly<Record<string, CardLinePick>>;
  },
): SteelCardOffered {
  const { document, cardShown, formats, facts, makers, owns, tied, spans } = source;
  const { ready: picks, own: ownPicks } = useMemo(() => picksApart(source.picks), [source.picks]);
  const card = useMemo(
    (): CardSource => ({ document, formats, facts, makers, owns, tied, spans }),
    [document, formats, facts, makers, owns, tied, spans],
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
  const made = useMemo(
    () =>
      document === null || own === null
        ? null
        : cardOffersOf(document, card, lines, picks, owned, own.steels),
    [document, own, card, lines, picks, owned],
  );
  const over = useMemo(
    () => (document === null ? picks : picksOver(document, lines, picks)),
    [document, lines, picks],
  );
  return {
    lines,
    offers: made?.offers ?? null,
    owns: own?.owns ?? NO_OWNS,
    owned,
    picks: over,
    leads: made?.leads ?? null,
    repeats: made?.leads?.repeats ?? NO_REPEATS,
  };
}
