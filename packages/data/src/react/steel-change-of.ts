import {
  type CardFrame,
  type CardLine,
  frameOnLegs,
  type StudioDocument,
  type StudioSteel,
} from '@heliogrid/domain';
import { tableKgOf, tableRailsOf } from '@heliogrid/domain/studio-kernel';
import { FEWER, PICKED, STANDING } from './steel-card-keys';
import { type CardLeads, steelOnLine } from './steel-card-leads';
import { madeOf } from './steel-card-tiles';
import { type ActedLine, actedHereOf, changeSpanOf } from './steel-change-span';
import type { SteelChangeMade, SteelLead } from './steel-change-view';
import type { SteelTileFigures } from './steel-figures-view';
import type { SteelChangeYes, SteelFewerView } from './steel-roofs-view';
import { type SteelFigures, shownOf, steelBarOf } from './steel-shown';
import type { SteelShown } from './steel-sizes-view';
import { type StepSteels, steelChosen } from './use-steel-made';
import type { SteelGot } from './use-steel-reads';

/**
 * The card over steel that stands as its screen says it (`T-M05-005`, `M18`): the steel as it is, its two
 * leads, the legs apart at most the new steel takes, and what the yes says. Pure: the step's hook hands
 * it the answers and the leads.
 */

/**
 * How *Fewer legs* stands against the steel as it is: by name at the most before a sag rod; at a spacing
 * set on the card, by its legs once both are made. Before that it is named by its spacing alone ("Legs
 * 9′ 9″ apart"): a closer spacing may keep as many legs, so a guess by spacing could name it wrong.
 */
function legsAreOf(
  set: boolean,
  legs: { readonly them: number | null; readonly us: number | null },
): SteelFewerView['legsAre'] {
  if (!set) return 'fewer';
  const { them, us } = legs;
  if (them === null || us === null) return 'same';
  return them < us ? 'fewer' : them > us ? 'more' : 'same';
}

/** What a tile of the two leads weighs. */
type LeadFigures = Pick<SteelFigures, 'kg' | 'legs' | 'rails'>;

/**
 * A line's own share of a made steel: the tables of its rows, their kilos as they are — never each
 * rounded among every roof's tables (`tablesKgOf`), so another roof's change never moves this roof's
 * figure by a kilo, and a roof's share reads as its own steel alone does.
 */
function lineShareOf(got: SteelGot | undefined, line: CardLine): LeadFigures | null {
  if (got === undefined || got === 'failed') return null;
  const rows = new Set(line.rows);
  const share = { kg: 0, legs: 0, rails: 0 };
  for (const table of got.made.rows) {
    if (!table.rows.some((row) => rows.has(row))) continue;
    share.kg += tableKgOf(got.made, table);
    share.legs += table.legs;
    share.rails += tableRailsOf(got.made, table);
  }
  return share;
}

/**
 * What the two leads show: the whole steel, or on a line among several that line's own rows alone, as
 * the line and its frames' tiles weigh them — so every tile of the open line is one roof's.
 */
interface LeadsShown {
  /**
   * The steel as it is; while it is made again, the figures it stood on, shown with its working mark
   * and never decided on (`ownIn`).
   */
  readonly now: Omit<SteelTileFigures, 'made' | 'before'> & { readonly frame: CardFrame | null };
  /**
   * *Fewer legs*'s figures once its own answer is in, what its tile says meanwhile, and whether that is
   * what it showed before its steel changed.
   */
  readonly fewer: {
    readonly made: LeadFigures | null;
    readonly shown: LeadFigures | null;
    readonly before: boolean;
  };
  readonly fewerSize: SteelShown | null;
  /** The rows shown stand on legs: *Fewer legs* moves some. */
  readonly onLegs: boolean;
}

/** *Fewer legs*'s figures: its own once in, else what it showed before its steel changed (`was`). */
function fewerShownOf(
  said: LeadFigures | null,
  was: () => LeadFigures | null,
  fewerIn: boolean,
): LeadsShown['fewer'] {
  const before = said === null ? was() : null;
  return { made: fewerIn ? said : null, shown: said ?? before, before: before !== null };
}

function leadsShownOf(
  document: StudioDocument,
  steel: StudioSteel,
  steels: StepSteels,
  line: CardLine | null,
): LeadsShown {
  const fewerSteel = steels.offers?.get(FEWER);
  // While *Fewer legs* is made again its tile says the figures it stood on: nothing decides on them.
  const fewerIn = !steels.coming.has(FEWER);
  if (line === null) {
    const bar = steelBarOf(document, steel, steels.own, false);
    const said = steels.tiles.get(FEWER) ?? null;
    return {
      now: {
        ...{ frame: bar.frame, size: bar.size, kg: bar.kg, legs: bar.legs },
        rails: bar.rails,
      },
      fewer: fewerShownOf(said, () => steels.before.get(FEWER) ?? null, fewerIn),
      fewerSize: shownOf(fewerSteel?.frames[0]),
      onLegs: true,
    };
  }
  const bar = steelBarOf(document, steelOnLine(steel, line), null, false);
  const share = lineShareOf(steels.answers.get(STANDING), line);
  const said = lineShareOf(steels.answers.get(FEWER), line);
  const respaced =
    fewerSteel === undefined
      ? null
      : steelBarOf(document, steelOnLine(fewerSteel, line), null, false);
  return {
    now: {
      ...{ frame: bar.frame, size: bar.size },
      ...{ kg: share?.kg ?? null, legs: share?.legs ?? null, rails: share?.rails ?? null },
    },
    fewer: fewerShownOf(said, () => lineShareOf(steels.drawn.get(FEWER), line), fewerIn),
    fewerSize: respaced?.size ?? null,
    onLegs: bar.frame !== null && frameOnLegs(bar.frame),
  };
}

/**
 * Each line's figures over steel that stands where its rows stand on *As now* or *Fewer legs*: that
 * lead's own share of the line's rows, as the lead's tile on an open line weighs them, so a line never
 * names a frame's own figures the yes would not write — a line nobody touched says the steel it keeps
 * while another line takes a frame. With one line, the whole steel, as the bar weighs it. A line with
 * no lead says its picked frame's figures; `null` where none has one.
 */
export function leadLinesOf(
  document: StudioDocument | null,
  steels: StepSteels,
  lines: readonly CardLine[],
  change: SteelChangeMade | null,
): ReadonlyMap<string, SteelTileFigures> | null {
  const steel = document?.steel;
  if (document === null || steel === undefined || change === null) return null;
  const one = lines.length === 1;
  return new Map(
    lines.flatMap((line): [string, SteelTileFigures][] => {
      const lead = change.lines[line.key];
      if (lead === undefined) return [];
      const key = lead === 'now' ? STANDING : FEWER;
      const made = madeOf(steels.answers.get(key) === 'failed', steels.coming.has(key));
      const shown = leadsShownOf(document, steel, steels, one ? null : line);
      const said = shown.fewer.shown;
      const { size, kg, legs, rails } =
        lead === 'now'
          ? shown.now
          : {
              size: shown.fewerSize,
              ...{ kg: said?.kg ?? null, legs: said?.legs ?? null, rails: said?.rails ?? null },
            };
      const before = made === 'coming' && lead === 'fewer' && shown.fewer.before;
      return [[line.key, { size, kg, legs, rails, made, before }]];
    }),
  );
}

/**
 * The design's own steel's figures are its own answer's: while a change of it is made they are its last
 * answer's, which its tile shows with the working mark, never what picks *As now* or names the legs.
 */
const ownIn = (steels: StepSteels): boolean => !steels.coming.has(STANDING);

/** Two steels' figures a person cannot tell apart: as many legs, and the same kilos to the kilo. */
const figuresAlike = (
  made: Pick<SteelFigures, 'kg' | 'legs'> | null,
  now: { readonly kg: number | null; readonly legs: number | null },
): boolean =>
  made !== null &&
  now.kg !== null &&
  made.legs === now.legs &&
  Math.round(made.kg) === Math.round(now.kg);

/**
 * A spacing set that makes the steel as it stands is *As now*: nothing would change, so the yes waits.
 * Both steels' own answers decide it (`ownIn`); until both are in, *Fewer legs* stays picked.
 */
const spacedAsNow = (
  set: boolean,
  lead: SteelLead | null,
  steels: StepSteels,
  figures: Parameters<typeof figuresAlike>,
): boolean => set && lead === 'fewer' && ownIn(steels) && figuresAlike(...figures);

/**
 * *Fewer legs* as its tile says it: at the spacing set on its line, else at the most before a sag rod
 * (`metres`); grey where that moves no leg of the rows shown (`fewest`) or where the spacing set makes
 * the steel as it stands (`same`). `null` where the rows shown stand on no legs.
 */
function fewerViewOf(
  steels: StepSteels,
  leads: CardLeads,
  card: { readonly metres: number | null; readonly spanM: number | null; readonly same: boolean },
  shown: LeadsShown,
): SteelFewerView | null {
  const { metres } = card;
  if (metres === null || !shown.onLegs) return null;
  // Its tile says what it showed before while its changed steel is made again; nothing decides on it.
  const { made, shown: said } = shown.fewer;
  const nowLegs = ownIn(steels) ? shown.now.legs : null;
  const set = card.spanM !== null;
  const tile = madeOf(steels.answers.get(FEWER) === 'failed', steels.coming.has(FEWER));
  const fewest =
    !set && (leads.fewerSame || (made !== null && nowLegs !== null && made.legs >= nowLegs));
  return {
    metres,
    legsAre: legsAreOf(set, { them: made?.legs ?? null, us: nowLegs }),
    size: shown.fewerSize,
    kg: said?.kg ?? null,
    legs: said?.legs ?? null,
    rails: said?.rails ?? null,
    made: tile,
    before: tile === 'coming' && shown.fewer.before,
    off: fewest ? 'fewest' : card.same ? 'same' : null,
  };
}

/**
 * What the yes over steel that stands says: nothing would change (it waits); the rows changed by hand
 * taken back (`back`: those on the roofs *Keep the rows I changed* is off on); the legs before and after
 * where they differ; else the card's own words.
 */
function changeYesOf(
  lead: CardLeads['lead'],
  back: number,
  from: number | null,
  to: number | null,
): SteelChangeYes {
  if (lead === 'now') return back === 0 ? { kind: 'same' } : { kind: 'back', rows: back };
  return from !== null && to !== null && from !== to ? { kind: 'legs', from, to } : { kind: 'use' };
}

/**
 * A lead as the card shows it: a spacing set that makes the steel as it stands is *As now*, and *Fewer
 * legs* leads only from its own open tile — grey or not shown, its steel is a frame's own tile's.
 */
function leadShown(
  made: SteelLead | null,
  same: boolean,
  fewer: SteelFewerView | null,
): SteelLead | null {
  if (made !== 'fewer') return made;
  if (same) return 'now';
  return fewer === null || fewer.off !== null ? null : made;
}

/** The lines the yes reads a frame's own steel for: one on *As now* or *Fewer legs* says its share. */
export const linesPicked = (
  change: Pick<SteelChangeMade, 'lines'> | null,
  taking: readonly CardLine[],
): readonly CardLine[] => taking.filter((line) => change?.lines[line.key] === undefined);

/**
 * Each line's lead as the card shows it: the line the card acts on, as its tile shows it (`leadShown`);
 * every other line, its share as made.
 */
function linesShown(
  leads: CardLeads,
  acted: CardLine | null,
  shown: (made: SteelLead | null) => SteelLead | null,
): Readonly<Record<string, SteelLead>> {
  const lines: Record<string, SteelLead> = {};
  for (const [key, made] of leads.lines) {
    const own = key === acted?.key ? shown(made) : made;
    if (own !== null) lines[key] = own;
  }
  return lines;
}

/**
 * What the card over steel that stands changes (`M18`): the steel as it is, *As now* picked while
 * nothing else is, *Fewer legs* and its legs, the legs apart at most the new steel takes on the line the
 * card acts on, and what the yes says; `null` on the first card. On a line among several (`R11`) the two
 * leads and the spacing are that line's alone, as its frames' tiles are; the yes still names the whole
 * steel it writes.
 */
export function changeOf(
  document: StudioDocument | null,
  steels: StepSteels,
  card: {
    /** The legs apart at most set on the card, by line key (`SteelStepState.spans`). */
    readonly spans: Readonly<Record<string, number>>;
    /** The rows whose own changes the yes takes back: the roofs *Keep the rows I changed* is off on. */
    readonly back: ReadonlySet<string>;
    readonly leads: CardLeads | null;
    /** The line open among several; `null` with one line, or none open. */
    readonly line: CardLine | null;
    /** The line the card acts on (`actedLineOf`). */
    readonly acted: ActedLine | null;
  },
): SteelChangeMade | null {
  const steel = document?.steel;
  const { leads } = card;
  if (document === null || steel === undefined || !steelChosen(document) || leads === null) {
    return null;
  }
  const bar = steelBarOf(document, steel, steels.own, false);
  const figures = steels.coming.has(FEWER) ? null : (steels.tiles.get(FEWER) ?? null);
  // The whole steel decides the yes; the line the card acts on, its own tile and lead.
  const spanSet = Object.keys(card.spans).length > 0;
  const same = spacedAsNow(spanSet, leads.lead, steels, [figures, bar]);
  const shown = leadsShownOf(document, steel, steels, card.line);
  const here = actedHereOf(card.acted, card.spans, leads);
  const fewerHere: Parameters<typeof figuresAlike> = [shown.fewer.made, shown.now];
  const sameHere = spacedAsNow(here.spanM !== null, here.lead, steels, fewerHere);
  const { spanM } = here;
  const fewer = fewerViewOf(steels, leads, { metres: here.fewerM, spanM, same: sameHere }, shown);
  const lead = leadShown(leads.lead, same, fewer);
  const acted = card.acted?.line ?? null;
  const lines = linesShown(leads, acted, (made) => leadShown(made, sameHere, fewer));
  const back = steel.rows.filter((row) => row.hand !== undefined && card.back.has(row.row)).length;
  return {
    now: {
      ...shown.now,
      // The design's own steel could not be made: *As now* says so, and the other frames stay to pick.
      made: madeOf(steels.answers.get(STANDING) === 'failed', steels.coming.has(STANDING)),
      // The design's own steel keeps its last answer while a change of it is made (`StepSteels`).
      before: false,
    },
    lead,
    shown: card.line === null ? lead : (lines[card.line.key] ?? null),
    lines,
    fewer,
    yes: changeYesOf(
      lead,
      back,
      ownIn(steels) ? bar.legs : null,
      steels.coming.has(PICKED) ? null : (steels.tiles.get(PICKED)?.legs ?? null),
    ),
    span: changeSpanOf(steel, card.line, card.acted, spanM),
  };
}
