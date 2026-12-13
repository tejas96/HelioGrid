import {
  type History,
  historyAfter,
  kindHeld,
  kwpShown,
  objectSpotAt,
  type PanelKind,
  type PanelRow,
  type PanelSetup,
  type PanelsLaid,
  type PanelsStepEvent,
  type PanelsStepState,
  panelsIn,
  panelsLaidOn,
  type RoofScene,
  type RowDraft,
  roofLeftEmpty,
  type SightAt,
  type StudioDocument,
  wayUpSet,
} from '@heliogrid/domain';
import { aKey } from '../client/creation-key';
import { type PanelOffered, panelKindFrom } from './panel-kind-of';
import { choiceOf } from './panels-asks';
import type { CardAsks } from './use-card-asks';
import type { CardNow } from './use-panel-card';

/** The card's yes, a roof left empty, and the place people come up: each one change, one Undo step. */

export interface PlaceContext {
  readonly state: PanelsStepState;
  readonly dispatch: (event: PanelsStepEvent) => void;
  readonly latest: { readonly current: History<StudioDocument> | null };
  readonly change: (next: History<StudioDocument>) => boolean;
  readonly asks: CardAsks;
  readonly card: CardNow | null;
  readonly panel: PanelOffered | null;
  readonly scene: RoofScene;
  /** A change past a limit of the design: it is full. */
  readonly setFull: (full: boolean) => void;
}

/** What the card chose for a roof, as the design keeps it. */
function setupOf(
  on: string,
  context: PlaceContext,
  kind: string,
  rows: readonly RowDraft[],
  before: PanelSetup | undefined,
): PanelSetup {
  const { state, asks } = context;
  const chosen = choiceOf(before, state.card.choices[on]);
  const roof = asks.roofs.find((one) => one.roof.id === on);
  const count = rows.filter((row) => row.on === on).reduce((sum, row) => sum + panelsIn(row), 0);
  const { want } = state.card;
  const byPerson = want?.from === 'person' || want?.from === 'typed';
  const { none: _none, lie: _lie, ...kept } = chosen;
  return {
    ...kept,
    on,
    kind,
    hold: roof?.hold ?? 'blocks',
    want: { count, setBy: byPerson ? 'person' : 'system' },
    ...(roof === undefined || roof.sloped ? {} : { lie: asks.lie }),
  };
}

/** The layout on the card as the design takes it. */
function laidOf(document: StudioDocument, context: PlaceContext): PanelsLaid | null {
  const { card, panel, asks, state } = context;
  if (card === null || card.count === 0 || panel === null) return null;
  const fresh = panelKindFrom(panel, undefined, aKey());
  const own = { ...fresh, filledIn: filledNames(state, panel) };
  const kind: PanelKind = kindHeld(document, own) ?? own;
  const rows = card.rows.map((row): PanelRow => ({ ...row, id: aKey(), kind: kind.id }));
  const setups = new Map((document.panels?.setups ?? []).map((setup) => [setup.on, setup]));
  const { want } = state.card;
  return {
    kind,
    roofs: new Set(asks.asks.map((ask) => ask.on)),
    rows,
    stays: new Set(),
    setups: asks.roofs
      .filter((roof) => roof.hold !== null)
      .map(({ roof }) => setupOf(roof.id, context, kind.id, card.rows, setups.get(roof.id))),
    // A size typed for one roof is that roof's, never the design's.
    ...(want?.from === 'typed' && state.card.on === null ? { askedKwp: kwpShown(want.kwp) } : {}),
  };
}

const filledNames = (state: PanelsStepState, panel: PanelOffered) =>
  Object.keys(state.filled[panel.key] ?? {}) as PanelKind['filledIn'];

export function placeMoves(context: PlaceContext) {
  const { dispatch, latest, change, setFull } = context;
  /** One change of the design; `null`: past a limit. */
  const commit = (make: (now: StudioDocument) => StudioDocument | null): boolean => {
    const at = latest.current;
    if (at === null) return false;
    const next = make(at.present);
    setFull(next === null);
    return next !== null && change(historyAfter(at, next));
  };
  return {
    place: () => {
      const at = latest.current;
      const laid = at === null ? null : laidOf(at.present, context);
      if (laid === null || !commit((now) => panelsLaidOn(now, laid))) return;
      dispatch({ type: 'reset' });
    },
    leaveEmpty: (roof: string) => {
      const { panel } = context;
      if (panel === null) return;
      commit((now) => roofLeftEmpty(now, roof, panelKindFrom(panel, undefined, aKey())));
    },
    /** A tap on the model while it waits for where people come up; `true` when the step used it. */
    wayUpAt: (sight: SightAt): boolean => {
      const spot = objectSpotAt(context.scene, sight);
      const roof = spot === null || spot.roof === null ? null : spot.roof;
      const on = roof === null ? undefined : latest.current?.present.roofs[roof];
      if (spot === null || on === undefined) return false;
      return commit((now) => wayUpSet(now, on.id, spot.at, aKey()));
    },
    commit,
  };
}
