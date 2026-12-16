'use client';
import {
  floorOn,
  type GroundPoint,
  type History,
  type ModelPoint,
  type RoofScene,
  roofMaterialNow,
  type SightAt,
  type SteelFloor,
  type SteelTap,
  type StructureFoot,
  type StudioDocument,
  steelTapSecond,
  steelTapSnapped,
  steelTapWaits,
} from '@heliogrid/domain';
import { steelTapped } from '@heliogrid/domain/studio-kernel';
import { useMemo, useRef, useState } from 'react';
import type { PanelsCommit } from './panels-commit';
import type { SteelTapsDrawn } from './steel-drawn';
import type { SteelAskStarts } from './steel-roofs-view';
import type { SteelTapView } from './steel-taps-view';
import { roofTapped } from './steel-walks-page';
import { floorUpAt } from './steel-walks-site-of';
import { useDesignWalked } from './use-design-walked';

/**
 * Taps on the 3D that mark a thing of the floor (`T-M05-005`, `R09`, `R12`, `R13`, `R15`, `E32`): where
 * each lands, on which roof, snapped to its edges where it helps, and written on that roof's floor as
 * one change. What the 3D shows is read from the floor itself, so an Undo shows at once; the run keeps
 * only the taps of a line or a pair not yet whole, and starts again whenever the design walks.
 */

type TapFoot = Extract<StructureFoot, { readonly kind: 'tap' }>;

/** The taps of this run on one roof, the newest last. */
interface TapRun {
  readonly key: string;
  readonly roof: string | null;
  readonly taps: readonly GroundPoint[];
}

const NO_RUN: TapRun = { key: '', roof: null, taps: [] };
const keyOf = (foot: TapFoot) => `${foot.tap}|${foot.on.join(',')}`;

/** What a floor keeps of a kind of tap, as points and lines of two. */
function marksOf(tap: SteelTap, floor: SteelFloor | undefined) {
  const points: GroundPoint[] = [];
  const lines: (readonly GroundPoint[])[] = [];
  switch (tap) {
    case 'screws':
      break;
    case 'beams':
      if (floor?.beams !== undefined) points.push(floor.beams.from);
      break;
    case 'ribs':
    case 'rib':
      if (floor?.ribAt !== undefined) points.push(floor.ribAt);
      break;
    case 'lap':
      if (floor?.lapAt !== undefined) points.push(floor.lapAt);
      break;
    case 'drains':
      points.push(...(floor?.drains ?? []));
      break;
    case 'joints':
      lines.push(...(floor?.joints ?? []));
      break;
    case 'ends':
      lines.push(...(floor?.ends ?? []));
      break;
  }
  return { points, lines };
}

/** The marks of the roofs a run taps, raised onto each roof's floor, and how many there are. */
function drawnOf(
  document: StudioDocument,
  scene: RoofScene,
  foot: TapFoot,
  waiting: { readonly roof: string; readonly at: GroundPoint } | null,
) {
  const points: ModelPoint[] = [];
  const lines: (readonly [ModelPoint, ModelPoint])[] = [];
  let marked = 0;
  let waits: ModelPoint | null = null;
  document.roofs.forEach((roof, index) => {
    if (!foot.on.includes(roof.id)) return;
    const up = (at: GroundPoint): ModelPoint => ({ ...at, up: floorUpAt(scene, index, at) });
    const floor = floorOn(document, roof.id);
    const own = marksOf(foot.tap, floor);
    points.push(...own.points.map(up));
    for (const [a, b] of own.lines)
      if (a !== undefined && b !== undefined) lines.push([up(a), up(b)]);
    marked +=
      own.points.length + own.lines.length + (foot.tap === 'screws' && floor?.lowBars ? 1 : 0);
    if (waiting?.roof === roof.id) waits = up(waiting.at);
  });
  return { drawn: { points, lines, waits } satisfies SteelTapsDrawn, marked };
}

export function useSteelTaps(input: {
  readonly foot: StructureFoot | null;
  readonly document: StudioDocument | null;
  readonly latest: () => StudioDocument | null;
  readonly history: { readonly current: History<StudioDocument> | null };
  readonly scene: RoofScene;
  readonly editable: boolean;
  readonly starts: SteelAskStarts;
  readonly commit: PanelsCommit;
}) {
  const { foot: open, document, scene, starts, commit } = input;
  const foot = open?.kind === 'tap' ? open : null;
  const [kept, setKept] = useState<TapRun>(NO_RUN);
  // What a tap reads at the moment it lands, never a render behind: two quick taps make a line.
  const newest = useRef<TapRun>(NO_RUN);
  const setRun = useRef((next: TapRun) => {
    newest.current = next;
    setKept(next);
  }).current;
  const runOf = (one: TapRun) => (foot !== null && one.key === keyOf(foot) ? one : NO_RUN);
  const run = runOf(kept);
  // An Undo or a Redo walks the design: the run starts again.
  useDesignWalked(input.history, document, () => setRun(NO_RUN));
  const waits = foot !== null && run.roof !== null && steelTapWaits(foot.tap, run.taps.length);
  const waitRoof = waits ? run.roof : null;
  const waitAt = waits ? (run.taps.at(-1) ?? null) : null;
  const shown = useMemo(() => {
    if (foot === null || document === null) return null;
    const waiting = waitRoof === null || waitAt === null ? null : { roof: waitRoof, at: waitAt };
    return drawnOf(document, scene, foot, waiting);
  }, [foot, document, scene, waitRoof, waitAt]);
  const second = foot !== null && run.roof !== null && steelTapSecond(foot.tap, run.taps.length);
  const view = useMemo(
    (): SteelTapView | null =>
      foot === null || shown === null
        ? null
        : { tap: foot.tap, marked: shown.marked, waits, second },
    [foot, shown, waits, second],
  );
  const tapAt = (sight: SightAt): boolean => {
    const now = input.latest();
    if (foot === null) return false;
    if (!input.editable || now === null) return true;
    const hit = roofTapped(now, scene, sight);
    const index = hit === null ? -1 : now.roofs.findIndex((roof) => roof.id === hit.on);
    const roof = now.roofs[index];
    if (hit === null || roof === undefined || !foot.on.includes(hit.on)) return true;
    const at = steelTapSnapped(foot.tap, roof.corners, hit.at);
    const before = runOf(newest.current);
    const taps = before.roof === hit.on ? [...before.taps, at] : [at];
    setRun({ key: keyOf(foot), roof: hit.on, taps });
    const stone = roofMaterialNow(roof) === 'stone_slab';
    const spaced = {
      purlinsM: starts.purlinsM,
      beamsM: stone ? starts.stoneBeamsM : starts.beamsM,
    };
    void commit((doc) => {
      const at2 = doc.roofs.findIndex((one) => one.id === hit.on);
      return at2 < 0 ? null : steelTapped(doc, scene, { tap: foot.tap, roof: at2, taps }, spaced);
    });
    return true;
  };
  const tapBack = (): boolean => {
    const before = runOf(newest.current);
    if (foot === null || before.roof === null || !steelTapWaits(foot.tap, before.taps.length))
      return false;
    setRun({ ...before, taps: before.taps.slice(0, -1) });
    return true;
  };
  return { view, drawn: shown?.drawn ?? null, tapAt, tapBack };
}
