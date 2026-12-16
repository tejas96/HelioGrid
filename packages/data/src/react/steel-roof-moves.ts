import {
  type CardLine,
  cardLinesOf,
  type FloorSaid,
  panelClampSaid,
  type RoofMaterial,
  roofsMadeOf,
  rowsRaised,
  rowsSlidAlong,
  type SteelStepEvent,
  type StepInHand,
  type StudioDocument,
  steelBeamPut,
  steelFloorsSaid,
  steelPergolaSaid,
  steelSizeOf,
} from '@heliogrid/domain';
import { barCodeOf, legEndOf, type SteelAnswer } from '@heliogrid/domain/studio-kernel';
import type { PanelsCommit } from './panels-commit';
import type { SteelRoofMoves } from './steel-roofs-view';
import { type CardSource, cardFactsOf } from './use-steel-card';
import type { SteelMakers } from './use-steel-makers';

/**
 * The acts of the card's questions and sheets (`T-M05-005`, §13): each answer said of every roof of its
 * line, the floor's facts, a panel's clamp range, the two ways on from an asbestos sheet, a maker's
 * table, a pergola's posts and rain, *Fit to the ribs* and a beam over a thing. Each is one change of
 * the design, one Undo step. Made each render; the caller keeps them stable.
 */
const HALF_TURN = 180;
const FULL_TURN = 360;
const CM = 100;

export interface RoofMovesContext {
  readonly dispatch: (event: SteelStepEvent) => void;
  /** The newest design. */
  readonly document: () => StudioDocument | null;
  readonly source: () => CardSource;
  readonly commitSteel: PanelsCommit;
  readonly commitPanels: PanelsCommit;
  readonly toStep: (step: StepInHand) => boolean;
  readonly makers: SteelMakers;
  /** The line of the question open, by its key; `null` with none. */
  readonly askLine: string | null;
  /** The roof the floor's sheet shows. */
  readonly floorRoof: string | null;
  readonly setFloorRoof: (roof: string) => void;
  /** The design's own steel as the maker made it; `null` while it is not in. */
  readonly own: () => SteelAnswer | null;
  /** The rows under a pergola and the raise its head room asks; the rows to slide onto the ribs. */
  readonly raise: () => { readonly rows: ReadonlySet<string>; readonly toM: number } | null;
  readonly slides: () => ReadonlyMap<string, number>;
}

/** A line of the newest design, by its key. */
function lineOf(context: RoofMovesContext, key: string | null): CardLine | undefined {
  const document = context.document();
  if (document === null || key === null) return undefined;
  return cardLinesOf(document, cardFactsOf(context.source(), document)).find(
    (line) => line.key === key,
  );
}

/** Each roof of a line picked as a material, in one change. */
const materialOn = (document: StudioDocument, line: CardLine, type: RoofMaterial) =>
  roofsMadeOf(document, line.roofs, type);

/** The first table with a note of a kind, and that note. */
function firstNote<Kind extends 'moved' | 'stuck'>(answer: SteelAnswer | null, kind: Kind) {
  for (const table of answer?.made.rows ?? []) {
    const note = table.notes.find((each) => each.kind === kind);
    if (note !== undefined) return { table, note: note as Extract<typeof note, { kind: Kind }> };
  }
  return null;
}

export function steelRoofMoves(context: RoofMovesContext): SteelRoofMoves {
  const { dispatch } = context;
  const sayOn = (roofs: readonly string[], said: FloorSaid) =>
    void context.commitSteel((now) => steelFloorsSaid(now, roofs, said));
  const asked = () => lineOf(context, context.askLine);
  return {
    pickOn: (line, ready) => dispatch({ type: 'pick', line, ready }),
    openLine: (line) => dispatch({ type: 'open_line', line }),
    openAsk: (line, ask) => dispatch({ type: 'open_ask', line, ask }),
    answer: (said) => {
      const line = asked();
      if (line !== undefined) sayOn(line.roofIds, said);
    },
    sayOn: (key, said) => {
      const line = lineOf(context, key);
      if (line !== undefined) sayOn(line.roofIds, said);
    },
    like: (material) => {
      const line = asked();
      if (line === undefined) return;
      sayOn(line.roofIds, { like: material });
      dispatch({ type: 'close' });
    },
    beams: (everyM) => {
      const line = asked();
      const document = context.document();
      if (line === undefined || document === null) return;
      // Each roof's beams run along its first edge, from its first corner, until a person draws them.
      const used = context.commitSteel((now) =>
        line.roofIds.reduce((at, id, i) => {
          const roof = now.roofs[line.roofs[i] ?? -1];
          const [from, to] = roof?.corners ?? [];
          if (from === undefined || to === undefined) return at;
          const deg =
            (Math.atan2(to.east - from.east, to.north - from.north) * HALF_TURN) / Math.PI;
          const every = { metres: Math.round(everyM * CM) / CM, setBy: 'person' as const };
          return steelFloorsSaid(at, [id], {
            beams: { every, from, deg: (deg + FULL_TURN) % FULL_TURN },
          });
        }, now),
      );
      if (used) dispatch({ type: 'close' });
    },
    clampRange: (fromMm, toMm) => {
      const line = asked();
      const document = context.document();
      if (line === undefined || document === null) return;
      const rows = document.panels?.rows.filter((row) => line.rows.includes(row.id)) ?? [];
      const kinds = [...new Set(rows.map((row) => row.kind))];
      void context.commitPanels((now) => panelClampSaid(now, kinds, fromMm, toMm));
    },
    labPaper: (number) => {
      const line = asked();
      if (line === undefined) return;
      const used = context.commitSteel((now) =>
        steelFloorsSaid(materialOn(now, line, 'fibre_cement'), line.roofIds, {
          asbestos: 'no',
          labNumber: number,
        }),
      );
      if (used) dispatch({ type: 'close' });
    },
    newSheet: (key) => {
      const line = lineOf(context, key);
      if (line !== undefined) {
        void context.commitSteel((now) => materialOn(now, line, 'trapezoidal_sheet'));
      }
    },
    openMaker: (ready) => dispatch({ type: 'open_maker', ready }),
    addMaker: (typed) => {
      void context.makers.add(typed).then((kept) => {
        if (kept) dispatch({ type: 'close' });
      });
    },
    openFloor: () => dispatch({ type: 'open_floor' }),
    floorRoof: (roof) => context.setFloorRoof(roof),
    floorSaid: (said) => {
      if (context.floorRoof !== null) sayOn([context.floorRoof], said);
    },
    openFrame: (frame) => dispatch({ type: 'open_frame', frame }),
    pergolaSaid: (change) => void context.commitSteel((now) => steelPergolaSaid(now, change)),
    raise: () => {
      const raise = context.raise();
      if (raise !== null)
        void context.commitPanels((now) => rowsRaised(now, raise.rows, raise.toM));
    },
    fitRibs: () => {
      const slides = context.slides();
      if (slides.size > 0) void context.commitPanels((now) => rowsSlidAlong(now, slides));
    },
    toPanels: () => void context.toStep('panels'),
    lookFeet: () => {
      const moved = firstNote(context.own(), 'moved');
      dispatch({ type: 'feet_seen' });
      if (moved === null) return;
      const pick = {
        row: moved.table.index,
        line: moved.note.line,
        end: 'front' as const,
        mid: 0,
        part: 'bar' as const,
        kind: barCodeOf('leg'),
      };
      dispatch({ type: 'pick_part', pick });
    },
    feetSeen: () => dispatch({ type: 'feet_seen' }),
    beamOver: () => {
      const stuck = firstNote(context.own(), 'stuck');
      const row = stuck?.table.rows[0];
      const end = stuck === null ? null : legEndOf(stuck.note.end);
      const size = steelSizeOf(
        context.source().formats.steel,
        context.source().formats.steel.beamOverThing,
      );
      if (stuck === null || row === undefined || end === null || size === null) return;
      const { table, note } = stuck;
      void context.commitSteel((now) =>
        steelBeamPut(now, row, table.lines, note.line, end.end, size),
      );
    },
  };
}
