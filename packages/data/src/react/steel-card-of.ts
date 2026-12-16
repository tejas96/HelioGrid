import {
  type CardFrame,
  type CardLine,
  type CardOffer,
  filledCells,
  lineBlocked,
  lineStartOf,
  offerWaits,
  type ReadyAsk,
  roofNameOf,
  type SteelTiedWhy,
  type StudioDocument,
  type StudioSteel,
} from '@heliogrid/domain';
import { type CardOwnShown, ownKey } from './steel-card-owns';
import type {
  SteelAskStarts,
  SteelCardAsk,
  SteelCardLine,
  SteelCardView,
  SteelChangeView,
  SteelKitView,
  SteelTile,
  SteelYes,
} from './steel-roofs-view';
import { codeOf, type SteelFigures, shownOf } from './steel-shown';
import type { SteelMakers } from './use-steel-makers';

/**
 * The card as its screen says it (`T-M05-005`): each kind of roof a line with its picked
 * frame's numbers, the open line's frames, the question that comes first, and one yes for every roof
 * that can take steel. Pure: the hook hands it the lines, the picks and the maker's figures.
 */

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
  /** The steels the maker could not make, by key: said as such, never as still coming. */
  readonly failed: ReadonlySet<string>;
  readonly windKmh: readonly number[] | null;
  readonly tied: SteelTiedWhy | null;
  readonly storm: 'asking' | 'failed' | null;
  readonly starts: SteelAskStarts;
  readonly makers: Pick<SteelMakers, 'cable' | 'inRoof' | 'read'>;
  /** Over steel that stands: what the card changes. */
  readonly change: SteelChangeView | null;
  /** The company frames that suit a line, each a tile after the line's ready frames. */
  readonly owns: readonly CardOwnShown[];
  /** The company frame picked on a line, by the line's key; `picks` holds its kind there. */
  readonly ownPicked: Readonly<Record<string, string>>;
}

/** The steel a line's numbers come from: its company frame's, else its picked frame's. */
function lineKeyOf(input: CardInput, line: CardLine): string | null {
  const own = input.ownPicked[line.key];
  if (own !== undefined) return ownKey(line.key, own);
  const picked = linePickOf(line, input.picks);
  return picked === null ? null : tileKey(line.key, picked);
}

/** A line of the card with its picked frame's numbers. */
function lineOf(input: CardInput, line: CardLine): SteelCardLine {
  const picked = linePickOf(line, input.picks);
  const key = lineKeyOf(input, line);
  const figures = key === null ? null : (input.figures.get(key) ?? null);
  const index = line.roofs[0];
  const own = input.owns.find(
    (each) => each.line === line.key && each.id === input.ownPicked[line.key],
  );
  return {
    key: line.key,
    material: line.material,
    roof: index === undefined ? null : roofNameOf(input.document, index),
    panels: line.panels,
    picked,
    name: own?.name ?? null,
    size: key === null ? null : shownOf(input.offers.get(key)?.frames[0]),
    kg: figures?.kg ?? null,
    legs: figures?.legs ?? null,
    none: line.none,
    blocked: lineBlocked(line),
  };
}

/** The company frames that suit a line, after its ready frames: *Saved*, and the limits it goes past. */
function ownTilesOf(input: CardInput, line: CardLine): SteelTile[] {
  return input.owns
    .filter((each) => each.line === line.key)
    .map((each) => {
      const key = ownKey(line.key, each.id);
      const figures = input.figures.get(key) ?? null;
      return {
        ready: each.ready,
        size: shownOf(input.offers.get(key)?.frames[0]),
        kg: figures?.kg ?? null,
        legs: figures?.legs ?? null,
        lightest: false,
        picked: input.ownPicked[line.key] === each.id,
        off: null,
        ask: null,
        waits: false,
        says: [],
        failed: input.failed.has(key),
        own: { id: each.id, name: each.name, past: each.past },
      };
    });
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
      picked: offer.ready === picked && input.ownPicked[line.key] === undefined,
      off: offer.off,
      ask: offer.ask,
      // A line that blocks all steel makes none for its tiles: each waits on the answer.
      waits: offerWaits(offer) || blocked,
      says: offer.says,
      failed: input.failed.has(tileKey(line.key, offer.ready)),
      own: null,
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
    const key = lineKeyOf(input, line);
    if (key === null || offer === undefined || offerWaits(offer)) return false;
    return (input.figures.get(key) ?? null) !== null;
  });
}

/** A steel the yes takes could not be made: the picks together, or a line's own pick. */
function failedOf(input: CardInput, taking: readonly CardLine[]): boolean {
  if (input.failed.has(PICKED)) return true;
  return taking.some((line) => {
    const key = lineKeyOf(input, line);
    return key !== null && input.failed.has(key);
  });
}

/** A maker's system picked on the open line: its own card; `null` for any other frame. */
function kitOf(input: CardInput, line: CardLine | undefined): SteelKitView | null {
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
  };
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
    tiles:
      openLine === undefined ? [] : [...tilesOf(input, openLine), ...ownTilesOf(input, openLine)],
    notes: input.figures.get(PICKED)?.notes ?? [],
    first: firstAsk(lines, input.picks, input.starts),
    code: codeOf(input.offers.get(PICKED) ?? null),
    windKmh: input.windKmh,
    tied: input.tied,
    storm: input.storm,
    yes,
    ready: readyOf(input, taking, yes),
    failed: failedOf(input, taking),
    turn:
      turning === undefined
        ? null
        : {
            panels: turning.panels,
            kwp: lineKwp(document, turning),
            rows: turning.rows,
            turned: null,
          },
    kit: kitOf(input, openLine),
    change: input.change,
  };
}
