'use client';
import type { DesignSubjectWire } from '@heliogrid/contracts';
import {
  countWanted,
  kwBeside,
  kwpShown,
  PANEL_LIES,
  type PanelLayout,
  type PanelLie,
  type PanelMarketFacts,
  type PanelNeed,
  type PanelsStepState,
  type PanelWant,
  panelStartOf,
  panelTicksOf,
  type RoofFacts,
  type RoofScene,
  type RowDraft,
  rowsOffered,
  type StudioDocument,
  wantStarted,
} from '@heliogrid/domain';
import { holdsFor, roofMountingOf } from '@heliogrid/domain/studio-kernel';
import {
  countedOf,
  coverOf,
  kwhPerPanelOf,
  linesOf,
  madeOf,
  needOf,
  noneOf,
  nothingFitsOn,
} from './panel-card-of';
import { planOf } from './panel-card-plan';
import { energyOf, picturesOf, sideTilesOf } from './panel-card-tiles';
import type { PanelCardView } from './panel-card-view';
import type { PanelOffered } from './panel-kind-of';
import type { RoofChoices, RoofToLay } from './panels-asks';
import type { Standing } from './panels-total';
import type { CardAsks } from './use-card-asks';
import { type MoreAsk, moreGainsOf, moreRoomOf } from './use-more-room';
import type { PanelCatalog } from './use-panel-catalog';
import type { LayoutRead, LayoutWanted } from './use-panel-layouts';
import type { SunYieldRead } from './use-sun-yield';

/**
 * The card that offers a layout (`T-M05-004`): which layouts it needs, how many panels it shows, and
 * everything it says of them. It changes nothing of the design; its yes does (`use-panels-step.ts`).
 */
export interface CardInput {
  readonly state: PanelsStepState;
  readonly document: StudioDocument | null;
  readonly scene: RoofScene;
  readonly roofFacts: RoofFacts;
  readonly facts: PanelMarketFacts;
  readonly subject: DesignSubjectWire | null;
  readonly loadKw: number | null;
  /** What stands on the roofs this card does not lay. */
  readonly standing: Standing;
  /** The panel the step lays with, what a person filled in laid over it. */
  readonly panel: PanelOffered | null;
  readonly catalog: PanelCatalog;
  readonly marksFirst: readonly string[];
  readonly sun: SunYieldRead;
  /** The site lies south of the equator. */
  readonly southern: boolean;
}

/** The card as far as its layout is known: how many panels, and the rows they make. */
export interface CardNow {
  readonly view: PanelCardView;
  readonly layout: PanelLayout | null;
  /** The panels on offer as rows; they have no id until they are placed. */
  readonly rows: readonly RowDraft[];
  readonly count: number;
  /** What the way to make more room chose for each roof, over the card's own choices. */
  readonly choices: RoofChoices;
}

type LayoutOf = (wanted: LayoutWanted) => LayoutRead;

/** How many panels the need comes to on the picked layout; `null` while it is not known yet. */
export function cardStartOf(input: CardInput, asks: CardAsks, layoutOf: LayoutOf) {
  const [picked] = asks.lies;
  const layout = picked === undefined ? 'coming' : layoutOf(picked.wanted);
  const watt = input.panel?.spec.watt ?? null;
  if (typeof layout === 'string' || watt === null) return null;
  const need = needOf(input.subject, input.loadKw);
  const perPanel = kwhPerPanelOf(watt, input.sun.value?.kwhPerKwp ?? null);
  return wantStarted(
    panelStartOf(need, countedOf(layout, watt, perPanel, input.standing), input.facts.loadRaise),
  );
}

const NO_ROWS: readonly RowDraft[] = [];
const NO_CHOICES: RoofChoices = {};

/** The picked layout and the number of its panels on offer, as far as they are known. */
interface Counted {
  readonly reads: readonly { readonly lie: PanelLie; readonly layout: LayoutRead }[];
  readonly layout: PanelLayout | null;
  readonly want: PanelWant | null;
  readonly watt: number;
  readonly perPanel: number | null;
  readonly fits: number;
  readonly count: number;
  readonly need: PanelNeed;
}

function countedIn(input: CardInput, asks: CardAsks, layoutOf: LayoutOf): Counted {
  const reads = asks.lies.map(({ lie, wanted }) => ({ lie, layout: layoutOf(wanted) }));
  const read = reads[0]?.layout ?? 'coming';
  const layout = typeof read === 'string' ? null : read;
  const watt = input.panel?.spec.watt ?? 0;
  const fits = layout?.order.length ?? 0;
  const want = input.state.card.want ?? cardStartOf(input, asks, layoutOf);
  return {
    ...{ reads, layout, want, watt, fits },
    perPanel: kwhPerPanelOf(watt, input.sun.value?.kwhPerKwp ?? null),
    count: want === null ? 0 : countWanted(want, { fits, watt }),
    need: needOf(input.subject, input.loadKw),
  };
}

const LIE_ORDER: ReadonlyMap<PanelLie, number> = new Map(PANEL_LIES.map((lie, i) => [lie, i]));

/** The card's choices: a flat roof's four pictures and its holds, or a sloped roof's sides and ways. */
function choicesIn(
  input: CardInput,
  asks: CardAsks,
  { reads, layout, count, perPanel }: Counted,
  rows: readonly RowDraft[],
): Pick<PanelCardView, 'pictures' | 'sides' | 'holds' | 'ways'> {
  const flat = asks.roofs.filter((roof) => !roof.sloped && roof.hold !== null);
  const { document, scene } = input;
  const { kind } = asks;
  const none = { pictures: [], sides: [], holds: holdsShown(flat), ways: null };
  if (kind === null || document === null) return none;
  if (flat.length > 0) {
    const pictures = picturesOf({
      lies: reads,
      picked: asks.lie,
      count,
      kind,
      kwhPerPanel: perPanel,
    });
    const inOrder = [...pictures].sort(
      (a, b) => (LIE_ORDER.get(a.lie) ?? 0) - (LIE_ORDER.get(b.lie) ?? 0),
    );
    return { ...none, pictures: inOrder };
  }
  if (layout === null) return none;
  return {
    ...none,
    sides: sideTilesOf({ layout, count, kind, document, scene }),
    ways: wayMost(asks, rows),
  };
}

/** The numbers of the card: how many, what size, what it makes, and what that does for the customer. */
function figuresIn(
  input: CardInput,
  { layout, want, watt, fits, perPanel, count, need }: Counted,
): Pick<
  PanelCardView,
  | 'count'
  | 'fits'
  | 'ticks'
  | 'typing'
  | 'typedKwp'
  | 'fitsKwp'
  | 'kwp'
  | 'kwh'
  | 'energyComing'
  | 'covers'
> {
  const { sun, facts, subject, state, standing } = input;
  const kw = kwBeside(count, watt);
  const kwp = kwpShown(kw);
  const fitsKwp = kwpShown(kwBeside(fits, watt));
  const kwh = layout === null ? null : energyOf(layout, count, perPanel);
  const together = kwh === null || standing.kwh === null ? null : kwh + standing.kwh;
  // With no bill and no load the offer opened on the first count that reaches the incentive's size.
  const reaches = need.monthlyUnitsKwh === null && need.loadKw === null;
  return {
    ...{ count, fits, fitsKwp, kwp, kwh, typing: state.card.typing },
    typedKwp: want?.from === 'typed' ? Math.min(want.kwp, fitsKwp) : kwp,
    ticks:
      layout === null
        ? []
        : panelTicksOf(
            need,
            countedOf(layout, watt, perPanel, input.standing),
            facts.loadRaise,
            reaches,
          ),
    energyComing: sun.coming && perPanel === null,
    covers: coverOf(subject, need, kw + standing.kw, together, count === fits),
  };
}

/** The card as it stands now; `null` while it is closed. */
export function cardOf(
  input: CardInput,
  asks: CardAsks,
  more: readonly MoreAsk[],
  layoutOf: LayoutOf,
): CardNow | null {
  const { state, document, panel, facts, roofFacts } = input;
  if (!asks.open || document === null) return null;
  const counted = countedIn(input, asks, layoutOf);
  const { layout, count, need } = counted;
  const spec = asks.kind?.spec;
  const rows = layout === null || spec === undefined ? NO_ROWS : rowsOffered(layout, count, spec);
  const room = moreRoomOf({
    gains: layout === null || count < counted.fits ? [] : moreGainsOf(more, counted.fits, layoutOf),
    ...{ pick: state.card.more, fits: counted.fits, watt: counted.watt, document },
    perPanel: counted.perPanel,
  });
  const shown = state.card.page === 'more' ? room : null;
  const held = asks.roofs.filter((roof) => roof.hold !== null);
  const over = new Set(
    asks.asks
      .filter((ask) => ask.over === true || ask.levelWith !== undefined)
      .map((ask) => ask.on),
  );
  const view: PanelCardView = {
    page: state.card.page === 'more' && room === null ? 'offer' : state.card.page,
    more: room?.view ?? null,
    status: statusOf(counted),
    panel,
    made: madeOf(held, roofFacts, layout),
    none: noneOf(layout, document),
    noRoof: held.length === 0,
    nothingFits: nothingFitsOn(layout, document),
    plan: planOf(document, input.scene),
    sunNorth: input.southern,
    ...choicesIn(input, asks, counted, rows),
    ...figuresIn(input, counted),
    lines:
      layout === null || panel === null
        ? []
        : linesOf({
            ...{
              layout,
              count,
              panel,
              need,
              facts,
              document,
              roofFacts,
              over,
              standingKw: input.standing.kw,
            },
            ...{ catalog: input.catalog, marksFirst: input.marksFirst },
          }),
  };
  if (shown === null) return { view, layout, rows, count, choices: NO_CHOICES };
  const { rows: all, order } = shown.picked.layout;
  return { view, layout, rows: all, count: order.length, choices: shown.picked.choices };
}

const statusOf = ({ reads, layout }: Counted): PanelCardView['status'] =>
  reads[0]?.layout === 'failed' ? 'failed' : layout === null ? 'placing' : 'laid';

/** The ways a flat roof may hold its panels; `null` with none to choose and nothing to say. */
function holdsShown(flat: readonly RoofToLay[]): PanelCardView['holds'] {
  const [first] = flat;
  if (first === undefined || first.hold === null || first.hold === 'flat_on') return null;
  const options = [...new Set(flat.flatMap(({ roof }) => holdsFor(roofMountingOf(roof), false)))];
  return { now: first.hold, options: options.filter((hold) => hold !== 'flat_on') };
}

/** Upright or sideways on a sloped roof: a person's choice, else what most of its panels are. */
function wayMost(asks: CardAsks, rows: readonly RowDraft[]): 'upright' | 'sideways' {
  const chosen = asks.asks.find((ask) => ask.way !== undefined)?.way;
  if (chosen !== undefined) return chosen === 'sideways' ? 'sideways' : 'upright';
  const of = (way: string) =>
    rows
      .filter((row) => row.way === way)
      .reduce((sum, row) => sum + row.across * row.up - row.out.length, 0);
  return of('sideways') > of('upright') ? 'sideways' : 'upright';
}
