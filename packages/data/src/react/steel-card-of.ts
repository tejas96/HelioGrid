import {
  type CardFrame,
  type CardLine,
  type CardOffer,
  filledCells,
  lineBlocked,
  lineStartOf,
  offerWaits,
  type ReadyAsk,
  roofFrameOf,
  roofNameOf,
  type SteelCable,
  type SteelInRoof,
  type SteelMarketFacts,
  type SteelTiedWhy,
  type StudioDocument,
  type StudioSteel,
  steelFrameIdOf,
} from '@heliogrid/domain';
import type {
  SteelAskStarts,
  SteelCardAsk,
  SteelCardLine,
  SteelCardView,
  SteelKitView,
  SteelTile,
  SteelYes,
} from './steel-roofs-view';
import { codeOf, type SteelFigures, shownOf } from './steel-shown';

/**
 * The card as its screen says it (`T-M05-005`, §13, `R11`): each kind of roof a line with its picked
 * frame's numbers, the open line's frames, the question that comes first, and one yes for every roof
 * that can take steel. Pure: the hook hands it the lines, the picks and the maker's figures.
 */

/** A rib and a rib's crown a question starts at where the pack names none: S-5!'s brochure. */
const RIB_START_M = 0.25;
const RIB_WIDE_START_MM = 50;
/** Slab, tile and screed, coba and the beams below, where nothing is said (ours, confirm). */
const SLAB_START_MM = 150;
const TILE_START_MM = 50;
const COBA_START_MM = 125;
const SLAB_BEAMS_M = 3;
/** A stone slab's beams stand 30 to 80 cm apart (IS 2792). */
const STONE_BEAMS_M = 0.6;

/** The values the card's questions start at, from the market's facts and the rail-less bracket's own. */
export function steelAskStartsOf(facts: SteelMarketFacts): SteelAskStarts {
  // A frame made only to read the bracket's own start values.
  const id = steelFrameIdOf(1);
  const railless = id === null ? undefined : roofFrameOf('railless', facts, id)?.railless;
  return {
    purlinsM: facts.sheetPurlinsM,
    raftersM: facts.rules.hookM,
    ribM: RIB_START_M,
    ribWideMm: RIB_WIDE_START_MM,
    ribMostMm: railless?.ribMostMm.value ?? RIB_WIDE_START_MM,
    sheetMm: facts.sheetRail.sheetLeastMm,
    sheetLeastMm: railless?.sheetLeastMm.value ?? facts.sheetRail.sheetLeastMm,
    slabMm: SLAB_START_MM,
    tileMm: TILE_START_MM,
    cobaMm: COBA_START_MM,
    beamsM: SLAB_BEAMS_M,
    stoneBeamsM: STONE_BEAMS_M,
  };
}

/** The steel of every line's pick together: what the 3D draws and the notes speak of. */
export const PICKED = 'picked';
/** The steel of one frame on one line: its tile's numbers. */
export const tileKey = (line: string, ready: CardFrame): string => `${line}#${ready}`;

/** A line's frame now: the person's pick where the line still offers it, else its start. */
export function linePickOf(
  line: CardLine,
  picks: Readonly<Record<string, CardFrame>>,
): CardFrame | null {
  const pick = picks[line.key];
  const open = line.offers.some((offer) => offer.ready === pick && offer.off === null);
  return open && pick !== undefined ? pick : lineStartOf(line);
}

/** The lines that take steel with the yes: a roof with no word of its own and no blocking question. */
export const linesTaking = (lines: readonly CardLine[]): readonly CardLine[] =>
  lines.filter((line) => line.none === null && !lineBlocked(line) && line.offers.length > 0);

/** The questions in the order the card puts them: those that block, then those a yes waits on. */
function askRank(ask: ReadyAsk, line: CardLine, ready: CardFrame | null): number {
  if (lineBlocked(line)) return 0;
  return ready !== null && offerWaits({ ask, ready }) ? 1 : 2;
}

/** The value a question's steel stands on until it is answered, where the market names one. */
function startOf(ask: ReadyAsk, starts: SteelAskStarts): number | null {
  if (ask === 'purlins') return starts.purlinsM;
  return ask === 'rafters' ? starts.raftersM : null;
}

/** The first question of the card: a line's own, else each line's picked frame's, the most serious first. */
function firstAsk(
  lines: readonly CardLine[],
  picks: Readonly<Record<string, CardFrame>>,
  starts: SteelAskStarts,
): SteelCardAsk | null {
  type Asked = { line: CardLine; ask: ReadyAsk; ready: CardFrame | null };
  const asked = lines.flatMap((line): Asked[] => {
    const pick = linePickOf(line, picks);
    if (line.ask !== null) return [{ line, ask: line.ask, ready: pick }];
    const offer = line.offers.find((each) => each.ready === pick);
    if (offer?.ask != null) return [{ line, ask: offer.ask, ready: pick }];
    const blocking = line.offers.find((each) => each.ask === 'asbestos' || each.ask === 'beams');
    return lineBlocked(line) && blocking?.ask != null
      ? [{ line, ask: blocking.ask, ready: blocking.ready }]
      : [];
  });
  const rank = (each: Asked) => askRank(each.ask, each.line, each.ready);
  const [first] = asked.sort((a, b) => rank(a) - rank(b));
  if (first === undefined) return null;
  return {
    line: first.line.key,
    ask: first.ask,
    waits: rank(first) < 2,
    start: startOf(first.ask, starts),
  };
}

/** A line's panels and their kWp, from its rows' panels. */
function lineKwp(document: StudioDocument, line: CardLine): number | null {
  const kinds = new Map((document.panels?.kinds ?? []).map((kind) => [kind.id, kind.spec.watt]));
  let watts = 0;
  for (const row of document.panels?.rows ?? []) {
    if (!line.rows.includes(row.id)) continue;
    const watt = kinds.get(row.kind);
    if (watt == null) return null;
    watts += watt * filledCells(row).length;
  }
  return watts / 1_000;
}

export interface CardInput {
  readonly document: StudioDocument;
  readonly lines: readonly CardLine[];
  readonly picks: Readonly<Record<string, CardFrame>>;
  /** The line a person opened; one line stands open by itself. */
  readonly open: string | null;
  readonly offers: ReadonlyMap<string, StudioSteel>;
  readonly figures: ReadonlyMap<string, SteelFigures | null>;
  readonly windKmh: readonly number[] | null;
  readonly tied: SteelTiedWhy | null;
  readonly starts: SteelAskStarts;
  readonly makers: { readonly cable: SteelCable | null; readonly inRoof: SteelInRoof | null };
}

/** A line of the card with its picked frame's numbers. */
function lineOf(input: CardInput, line: CardLine): SteelCardLine {
  const picked = linePickOf(line, input.picks);
  const key = picked === null ? null : tileKey(line.key, picked);
  const figures = key === null ? null : (input.figures.get(key) ?? null);
  const index = line.roofs[0];
  return {
    key: line.key,
    material: line.material,
    roof: index === undefined ? null : roofNameOf(input.document, index),
    panels: line.panels,
    picked,
    size: key === null ? null : shownOf(input.offers.get(key)?.frames[0]),
    kg: figures?.kg ?? null,
    legs: figures?.legs ?? null,
    none: line.none,
    blocked: lineBlocked(line),
  };
}

/** The open line's frames, the lightest marked once every weight is in. */
function tilesOf(input: CardInput, line: CardLine): SteelTile[] {
  const picked = linePickOf(line, input.picks);
  const blocked = lineBlocked(line);
  const figuresOf = (offer: CardOffer) => input.figures.get(tileKey(line.key, offer.ready)) ?? null;
  const open = line.offers.filter((offer) => offer.off === null && !offerWaits(offer));
  const weights = open.map((offer) => figuresOf(offer)?.kg ?? null);
  const known = weights.length > 1 && weights.every((kg) => kg !== null);
  const lightest = known ? Math.min(...weights.map((kg) => kg ?? Infinity)) : null;
  return line.offers.map((offer) => {
    const figures = figuresOf(offer);
    return {
      ready: offer.ready,
      size: shownOf(input.offers.get(tileKey(line.key, offer.ready))?.frames[0]),
      kg: figures?.kg ?? null,
      legs: figures?.legs ?? null,
      lightest: figures !== null && figures.kg === lightest && open.includes(offer),
      picked: offer.ready === picked,
      off: offer.off,
      ask: offer.ask,
      // A line that blocks all steel makes none for its tiles: each waits on the answer.
      waits: offerWaits(offer) || blocked,
      says: offer.says,
    };
  });
}

/** The yes: one line, several, the others of a roof that holds none, or turning the panels first. */
function yesOf(input: CardInput, taking: readonly CardLine[]): SteelYes | null {
  const [only, ...more] = taking;
  if (only === undefined) return null;
  if (more.length > 0) return { kind: 'all', lines: taking.length };
  if (input.lines.length > 1) return { kind: 'for', material: only.material };
  const picked = linePickOf(only, input.picks);
  const offer = only.offers.find((each) => each.ready === picked);
  if (picked === null) return null;
  return picked === 'railless' && offer?.says.includes('turn_panels') === true
    ? { kind: 'turn' }
    : { kind: 'use', ready: picked };
}

/** Every steel the yes takes is made, and none of its frames waits on a question. */
function readyOf(input: CardInput, taking: readonly CardLine[], yes: SteelYes | null): boolean {
  if (yes === null) return false;
  if (yes.kind === 'turn') return true;
  return taking.every((line) => {
    const picked = linePickOf(line, input.picks);
    const offer = line.offers.find((each) => each.ready === picked);
    if (picked === null || offer === undefined || offerWaits(offer)) return false;
    return (input.figures.get(tileKey(line.key, picked)) ?? null) !== null;
  });
}

/** A maker's system picked on the open line: its own card (`R16`, `R17`); `null` for any other frame. */
function kitOf(input: CardInput, line: CardLine | undefined): SteelKitView | null {
  if (line === undefined) return null;
  const picked = linePickOf(line, input.picks);
  if (picked !== 'cable' && picked !== 'in_roof') return null;
  const kit = picked === 'cable' ? input.makers.cable : input.makers.inRoof;
  const floor = input.document.steel?.floors.find((each) => each.on === line.roofIds[0]);
  return { ready: picked, maker: kit?.maker ?? null, floor: floor ?? null, line: line.key };
}

/** The card; `null` with no roof that has panels. */
export function steelCardOf(input: CardInput): SteelCardView | null {
  const { lines, document } = input;
  if (lines.length === 0) return null;
  const views = lines.map((line) => lineOf(input, line));
  const openLine = lines.length === 1 ? lines[0] : lines.find((line) => line.key === input.open);
  const open = openLine === undefined ? null : (views[lines.indexOf(openLine)] ?? null);
  const taking = linesTaking(lines);
  const yes = yesOf(input, taking);
  const turning = yes?.kind === 'turn' ? openLine : undefined;
  return {
    panels: lines.reduce((sum, line) => sum + line.panels, 0),
    lines: views,
    open,
    tiles: openLine === undefined ? [] : tilesOf(input, openLine),
    notes: input.figures.get(PICKED)?.notes ?? [],
    first: firstAsk(lines, input.picks, input.starts),
    code: codeOf(input.offers.get(PICKED) ?? null),
    windKmh: input.windKmh,
    tied: input.tied,
    yes,
    ready: readyOf(input, taking, yes),
    turn:
      turning === undefined ? null : { panels: turning.panels, kwp: lineKwp(document, turning) },
    kit: kitOf(input, openLine),
  };
}
