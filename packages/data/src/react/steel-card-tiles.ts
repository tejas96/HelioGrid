import {
  type CardFrame,
  type CardLine,
  type CardOffer,
  lineBlocked,
  offerWaits,
  type StudioSteel,
} from '@heliogrid/domain';
import { linePickOf, tileKey } from './steel-card-keys';
import { type CardOwnShown, ownKey } from './steel-card-owns';
import type { SteelTile } from './steel-card-view';
import type { SteelChangeMade } from './steel-change-view';
import type { SteelTileFigures } from './steel-figures-view';
import { type SteelFigures, shownOf } from './steel-shown';

/**
 * The open line's frames on the card (`T-M05-005`, `A1`, `R01`): each ready frame and company frame a
 * tile with its section, its figures, whether they are still worked out or could not be made, and the
 * lightest marked once every weight is in. Pure: the card hands it the maker's figures.
 */

/** What the card's tiles are worked out from. */
export interface CardTilesInput {
  readonly picks: Readonly<Record<string, CardFrame>>;
  readonly offers: ReadonlyMap<string, StudioSteel>;
  readonly figures: ReadonlyMap<string, SteelFigures | null>;
  /** The steels the maker could not make, by key: said as such, never as still coming. */
  readonly failed: ReadonlySet<string>;
  /** The steels whose own answer is not in yet, by key: their figures are still worked out. */
  readonly coming: ReadonlySet<string>;
  /** `StepSteels.before`: what a tile whose steel changed showed, said until its own figures come. */
  readonly before: ReadonlyMap<string, SteelFigures>;
  /** Over steel that stands: what the card changes. */
  readonly change: SteelChangeMade | null;
  /** The steels of tiles that are *As now* or *Fewer legs* again: each shows once, as that lead. */
  readonly repeats: ReadonlySet<string>;
  /** The company frames that suit a line, each a tile after the line's ready frames. */
  readonly owns: readonly CardOwnShown[];
  /** The company frame picked on a line, by the line's key; `picks` holds its kind there. */
  readonly ownPicked: Readonly<Record<string, string>>;
}

/**
 * A steel's figures as its tile or line says them, by its key: while a changed steel is made again, the
 * ones it showed before, marked as coming, so a tile never goes blank.
 */
export function figuresOn(input: CardTilesInput, key: string | null): SteelTileFigures {
  const figures = key === null ? null : (input.figures.get(key) ?? input.before.get(key) ?? null);
  return {
    size: key === null ? null : shownOf(input.offers.get(key)?.frames[0]),
    kg: figures?.kg ?? null,
    legs: figures?.legs ?? null,
    rails: figures?.rails ?? null,
    coming: key !== null && input.coming.has(key),
    failed: key !== null && input.failed.has(key),
  };
}

/** *As now* or *Fewer legs* is picked over steel that stands: no frame's own tile is. */
const leadPicked = ({ change }: CardTilesInput): boolean =>
  change !== null && (change.asNow || change.fewer?.picked === true);

/** The company frames that suit a line, after its ready frames: *Saved*, and the limits it goes past. */
function ownTilesOf(input: CardTilesInput, line: CardLine): SteelTile[] {
  return input.owns
    .filter((each) => each.line === line.key && !input.repeats.has(ownKey(line.key, each.id)))
    .map(
      (each): SteelTile => ({
        ...figuresOn(input, ownKey(line.key, each.id)),
        kind: 'own',
        ready: each.ready,
        picked: !leadPicked(input) && input.ownPicked[line.key] === each.id,
        id: each.id,
        name: each.name,
        past: each.past,
      }),
    );
}

/**
 * The lightest weight among the frames that may be picked, once every one is shown — a changed steel's
 * by what it showed until its own comes, so the tag stays while the weights are made again; a frame
 * that weighs nothing (none of its steel was made) is no weight to compare.
 */
function lightestOf(weights: readonly (number | null)[]): number | null {
  if (weights.some((kg) => kg === null)) return null;
  const real = weights.filter((kg): kg is number => kg !== null && kg > 0);
  return real.length > 1 ? Math.min(...real) : null;
}

/** A lead of the card over steel that stands, with its weight. */
export interface LeadWeight {
  readonly lead: 'now' | 'fewer';
  readonly kg: number | null;
}

/**
 * Over steel that stands, the leads weighed with the frames: *As now*, and *Fewer legs* unless it stands
 * grey; one that could not be made is no weight. On a line among several both weigh that line's own
 * rows, as its frames do (`changeOf`).
 */
export function leadWeightsOf(change: SteelChangeMade | null): readonly LeadWeight[] {
  if (change === null) return [];
  const { now, fewer } = change;
  const weighs = fewer !== null && fewer.off === null && !fewer.failed;
  return [
    ...(now.failed ? [] : [{ lead: 'now' as const, kg: now.kg }]),
    ...(weighs ? [{ lead: 'fewer' as const, kg: fewer.kg }] : []),
  ];
}

/** The open line's frames on show: a frame whose steel is a lead again shows once, as that lead. */
function shownOffers(input: CardTilesInput, line: CardLine): readonly CardOffer[] {
  return line.offers.filter((offer) => !input.repeats.has(tileKey(line.key, offer.ready)));
}

/** The lightest weight of the open line's frames that may be picked and of the leads, once all show. */
export function lightestKgOf(
  input: CardTilesInput,
  line: CardLine,
  leads: readonly LeadWeight[],
): number | null {
  const open = shownOffers(input, line).filter((offer) => offer.off === null && !offerWaits(offer));
  const frames = open.map((offer) => figuresOn(input, tileKey(line.key, offer.ready)).kg);
  return lightestOf([...frames, ...leads.map((each) => each.kg)]);
}

/** The open line's frames, ready ones first, then the company's own that suit it. */
export function tilesOf(
  input: CardTilesInput,
  line: CardLine,
  leads: readonly LeadWeight[],
): SteelTile[] {
  const picked = linePickOf(line, input.picks);
  const blocked = lineBlocked(line);
  const keyOf = (offer: CardOffer) => tileKey(line.key, offer.ready);
  const shown = shownOffers(input, line);
  const lightest = lightestKgOf(input, line, leads);
  const lead = leadPicked(input);
  const ready = shown.map((offer): SteelTile => {
    const figures = figuresOn(input, keyOf(offer));
    return {
      ...figures,
      kind: 'ready',
      ready: offer.ready,
      lightest:
        lightest !== null && figures.kg === lightest && offer.off === null && !offerWaits(offer),
      picked: !lead && offer.ready === picked && input.ownPicked[line.key] === undefined,
      off: offer.off,
      // A line that blocks all steel makes none for its tiles: each waits on the answer.
      waits: offerWaits(offer) || blocked,
      says: offer.says,
    };
  });
  return [...ready, ...ownTilesOf(input, line)];
}
