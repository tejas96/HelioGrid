import {
  isSteelPurlinCount,
  type PartTo,
  panelSizeOf,
  type RowsTo,
  rodMovedTo,
  rowLayOf,
  rowsWithLines,
  STEEL_FALL_IN,
  type SteelFrame,
  type SteelJoint,
  type SteelStepEvent,
  type SteelStepState,
  type StudioDocument,
  safetyHeightSet,
  safetyRemoved,
  steelBeamDropped,
  steelBeamMoved,
  steelBoltOf,
  steelBoltSet,
  steelBraceSet,
  steelBracesSet,
  steelFloorsSaid,
  steelFootSet,
  steelHoldSet,
  steelJoinsSet,
  steelNumberSet,
  steelPurlinAdded,
  steelPurlinDropped,
  steelPurlinMoved,
  steelPurlinsSet,
  steelShieldSet,
  steelSpacedAgain,
  steelSplitAtJoint,
} from '@heliogrid/domain';
import { aKey } from '../client/creation-key';
import type { PanelsCommit } from './panels-commit';
import { joinDropFor, type PartTarget, partTargetOf } from './steel-acts-of';
import { footChosen, footUnder } from './steel-joints-of';
import { steelRowAt } from './steel-number-of';
import { firstRodOf } from './steel-rod-of';
import type { SteelRowsMoves } from './steel-rows-moves-view';
import { type RowsSource, rowSheetOf, splitOf } from './steel-rows-of';

/**
 * The acts of the changes by hand to a row, a joint, a leg's feet, the floor's fall, a slab joint and a
 * picked part that is no leg (`T-M05-005`, `M09`–`M15`, `M20`, `E03`, `E04`, `E24`, `E29`). Made each
 * render and kept stable by the caller (`useStableMoves`), so each reads the newest state; each change
 * is one Undo step through the step's one commit.
 */

/** A table's lead panel row, by id. */
const leadOf = (source: RowsSource, table: number): string | undefined =>
  source.made?.rows[table]?.rows[0];

export function steelRowMoves(context: {
  readonly state: SteelStepState;
  readonly dispatch: (event: SteelStepEvent) => void;
  readonly commit: PanelsCommit;
  readonly editable: boolean;
  /** The design now, the steel its sheets were read off, and the market's facts. */
  readonly source: () => RowsSource;
  /** All steel's lit row. */
  readonly light: (table: number | null) => void;
}): Omit<
  SteelRowsMoves,
  'openRows' | 'lightRow' | 'pickRows' | 'changeThem' | 'allAutomatic' | 'keepOwn' | 'noSteel'
> {
  const { state, dispatch, editable } = context;
  const foot = state.foot;
  /** One change, where the reader may make it. */
  const commit = (make: (now: StudioDocument, source: RowsSource) => StudioDocument | null) => {
    if (!editable) return false;
    const source = context.source();
    return context.commit((now) => make(now, source));
  };

  /** The rows the row's sheet changes: the picked ones, the row, or every frame. */
  const rowsTo = (source: RowsSource): RowsTo | null => {
    if (foot?.kind !== 'row') return null;
    if (state.picked !== null) return state.picked.flatMap((table) => leadOf(source, table) ?? []);
    if (foot.scope === 'all') return 'all';
    const lead = leadOf(source, foot.row);
    return lead === undefined ? null : [lead];
  };
  /** The rows a change for every row reaches, by id. */
  const listed = (document: StudioDocument, to: RowsTo) =>
    to === 'all' ? (document.steel?.rows ?? []).map((own) => own.row) : to;
  /** Where the joint's or the feet's change goes, by the switch. */
  const partTo = (source: RowsSource): PartTo | null => {
    if (foot?.kind !== 'joint' && foot?.kind !== 'feet') return null;
    const lead = leadOf(source, foot.pick.row);
    const lines = source.made?.rows[foot.pick.row]?.lines;
    if (lead === undefined || lines === undefined) return null;
    if (foot.scope === 'all') return 'all';
    if (foot.scope === 'row' || foot.pick.line === null) return { rows: [lead] };
    const { line, end, mid } = foot.pick;
    return { at: { row: lead, lines, line, end, mid } };
  };
  /** A frame's spacing as its pack starts it: legs people walk under stand wider apart. */
  const spanStart = (document: StudioDocument, source: RowsSource) => (frame: SteelFrame) => {
    const ids = new Set(
      (document.steel?.rows ?? []).filter((own) => own.frame === frame.id).map((own) => own.row),
    );
    const under = (document.panels?.rows ?? []).some(
      (row) => ids.has(row.id) && row.hold === 'walk_under',
    );
    return under ? source.facts.spanM.walkUnder : source.facts.spanM.low;
  };
  /** A change of the picked part, by what its acts change; a part taken away lets the pick go. */
  const onPart = (
    gone: boolean,
    make: (now: StudioDocument, target: PartTarget) => StudioDocument | null,
  ) => {
    if (foot?.kind !== 'part') return;
    const target = partTargetOf(context.source(), foot.pick);
    if (target === null) return;
    if (commit((now) => make(now, target)) && gone) dispatch({ type: 'close' });
  };
  const rodId = foot?.kind === 'rod' ? foot.id : null;

  return {
    openRow: (table, fromList) =>
      dispatch({ type: 'open_row', row: table, from: fromList ? 'rows' : null }),
    scope: (scope) => dispatch({ type: 'scope', scope }),
    rowNumber: (number, metres, again) =>
      commit((now, source) => {
        const to = rowsTo(source);
        if (to === null) return now;
        const spaced = again ? steelSpacedAgain(now, rowsWithLines(now, to)) : now;
        return steelNumberSet(spaced, to, number, metres, spanStart(now, source));
      }),
    purlins: (by) =>
      commit((now, source) => {
        const to = rowsTo(source);
        const sheet = rowSheetOf(source, foot, foot?.kind === 'row' ? state.picked : null);
        const n = (sheet?.purlins?.n ?? 0) + by;
        return to === null || !isSteelPurlinCount(n) ? now : steelPurlinsSet(now, to, n);
      }),
    braces: (way) =>
      commit((now, source) => {
        const to = rowsTo(source);
        return to === null
          ? now
          : steelBracesSet(now, listed(now, to), way === 'rule' ? null : way);
      }),
    shield: (on) =>
      commit((now, source) => {
        const to = rowsTo(source);
        return to === null ? now : steelShieldSet(now, to, on);
      }),
    openBolt: (joint) => dispatch({ type: 'open_bolt', joint }),
    bolt: (joint, size) =>
      commit((now, source) => {
        const to = boltTo(partTo(source), joint);
        const row = foot?.kind === 'joint' ? foot.pick.row : -1;
        const frame = steelRowAt(source.document, source.made, row)?.frame;
        if (to === null || frame === undefined) return now;
        const bolt = steelBoltOf(source.facts, joint, {
          ...size,
          finish: frame.bolts[joint].finish,
        });
        // A clamp takes the value the panel makers share, an anchor its maker's: never the table's.
        const torqueNm =
          joint === 'clamp'
            ? source.facts.clamp.torqueNm
            : joint === 'anchor'
              ? null
              : bolt.torqueNm;
        return steelBoltSet(now, to, joint, { ...bolt, torqueNm });
      }),
    foot: (choice, blockMm) =>
      commit((now, source) => {
        const to = partTo(source);
        const under = footUnder(source.made, foot);
        if (to === null || under === null) return now;
        const next = footChosen(source.facts, under, choice, blockMm);
        const hold = to !== 'all' && 'at' in to ? null : choice === 'bolt' ? 'bolted' : 'blocks';
        return steelFootSet(now, to, next, hold);
      }),
    slab: (mm, has) =>
      commit((now, source) => {
        const roof = foot?.kind === 'feet' ? leadRoof(now, leadOf(source, foot.pick.row)) : null;
        if (roof === null) return now;
        const slabMm = mm === null ? null : { value: Math.round(mm), setBy: 'person' as const };
        return steelFloorsSaid(now, [roof], { slabMm, ...(has !== undefined && { slabHas: has }) });
      }),
    openSlope: (roof) => dispatch({ type: 'open_slope', roof }),
    fall: (oneIn) =>
      commit((now) => {
        if (foot?.kind !== 'slope') return now;
        const value =
          oneIn === null
            ? null
            : Math.round(Math.min(STEEL_FALL_IN.max, Math.max(STEEL_FALL_IN.min, oneIn)));
        const fallIn = value === null ? null : { value, setBy: 'person' as const };
        return steelFloorsSaid(now, [foot.roof], { fallIn });
      }),
    split: () =>
      commit((now, source) => {
        const offer = splitOf(source, state.notHere);
        const row = now.panels?.rows.find((one) => one.id === offer?.row);
        const spec = now.panels?.kinds.find((kind) => kind.id === row?.kind)?.spec;
        const size = spec === undefined || row === undefined ? null : panelSizeOf(spec, row.way);
        if (offer === null || row === undefined || size === null) return now;
        const lay = rowLayOf(row, size);
        return steelSplitAtJoint(now, row, lay, aKey(), offer.first, offer.apartM);
      }),
    notHere: () => {
      const offer = splitOf(context.source(), state.notHere);
      if (offer !== null) dispatch({ type: 'not_here', key: offer.key });
    },
    purlinBy: (metres) =>
      onPart(false, (now, target) =>
        target.kind === 'purlin'
          ? steelPurlinMoved(
              now,
              target.at,
              target.index,
              (target.at.places[target.index] ?? 0) + metres,
            )
          : now,
      ),
    purlinAdd: () =>
      onPart(false, (now, target) =>
        target.kind === 'purlin' ? steelPurlinAdded(now, target.at, target.index) : now,
      ),
    purlinDrop: () =>
      onPart(true, (now, target) =>
        target.kind === 'purlin' ? steelPurlinDropped(now, target.at, target.index) : now,
      ),
    braceDrop: () =>
      onPart(true, (now, target) =>
        target.kind === 'brace' ? steelBraceSet(now, target.at, target.way, false) : now,
      ),
    braceCopy: () =>
      onPart(false, (now, target) => {
        if (target.kind !== 'brace' || target.at.line + 1 >= target.bays) return now;
        return steelBraceSet(now, { ...target.at, line: target.at.line + 1 }, target.way, true);
      }),
    joinBy: (metres) =>
      onPart(false, (now, target) => {
        if (target.kind !== 'join') return now;
        const joins = target.joins.map((x, i) => (i === target.index ? x + metres : x));
        return steelJoinsSet(now, target.at, target.purlin, joins);
      }),
    joinDrop: () =>
      onPart(true, (now, target) => {
        const drop = target.kind === 'join' ? joinDropFor(target) : null;
        if (target.kind !== 'join' || drop === null) return now;
        const others = target.joins.filter((_, i) => i !== target.index);
        const joins = drop.kind === 'moved' ? [...others, drop.at] : others;
        return steelJoinsSet(now, target.at, target.purlin, joins);
      }),
    beamBy: (by) =>
      onPart(false, (now, target) =>
        target.kind === 'beam' ? steelBeamMoved(now, target.row, target.beam, by) : now,
      ),
    beamDrop: () =>
      onPart(true, (now, target) =>
        target.kind === 'beam' ? steelBeamDropped(now, target.row, target.beam) : now,
      ),
    rodBy: (east, north) =>
      commit((now) => {
        const rod = now.panels?.safety.rods.find((one) => one.id === rodId);
        if (rod === undefined) return now;
        return rodMovedTo(now, rod.id, { east: rod.at.east + east, north: rod.at.north + north });
      }),
    rodHeight: (metres) =>
      commit((now) =>
        rodId === null ? now : safetyHeightSet(now, { kind: 'rod', id: rodId }, metres),
      ),
    rodDrop: () => {
      const id = rodId;
      if (id !== null && commit((now) => safetyRemoved(now, { kind: 'rod', id })))
        dispatch({ type: 'close' });
    },
    holdPanels: (hold) => commit((now) => steelHoldSet(now, hold)),
    openJointOf: (pick) => dispatch({ type: 'open_joint', pick }),
    openFeetOf: (pick) => dispatch({ type: 'open_feet', pick }),
    openRod: () => {
      const id = firstRodOf(context.source().document);
      if (id !== null) dispatch({ type: 'open_rod', id });
    },
  };
}

/** The joints whose bolt a leg's end names; a cleat's and a bar's by their line; the rest by the row. */
const AT_END: ReadonlySet<SteelJoint> = new Set(['leg_rafter', 'leg_plate', 'anchor']);
const ON_LINE: ReadonlySet<SteelJoint> = new Set(['rafter_purlin', 'bar_join']);

/** *This joint* as the maker reads a joint's bolt: at a leg's end, on a line, or for its whole row. */
function boltTo(to: PartTo | null, joint: SteelJoint): PartTo | null {
  if (to === null || to === 'all' || !('at' in to) || AT_END.has(joint)) return to;
  return ON_LINE.has(joint) ? { at: { ...to.at, end: null, mid: 0 } } : { rows: [to.at.row] };
}

/** The roof a row stands on, by its id. */
const leadRoof = (document: StudioDocument, row: string | undefined): string | null =>
  document.panels?.rows.find((one) => one.id === row)?.on ?? null;
