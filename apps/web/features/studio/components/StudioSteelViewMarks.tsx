'use client';
import { type SteelPlanView, type SteelPoint, steelPlanLaid } from '@heliogrid/data/react';
import type { MarkAsk, MeasurementSystem, ScreenPoint } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import type { ThemePalette } from '@heliogrid/theme';
import { useFormat } from '@heliogrid/ui';
import { Html, Line } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { type Group, Vector3 } from 'three';
import type { ChromeRoom } from '../hooks/use-chrome-room';
import { lengthLook } from './StudioObjectMarks';
import { StudioSteelWalkFree } from './StudioSteelWalkFree';
import type { SteelInScene } from './steel-in-scene';
import {
  barsKept,
  middleOf,
  moveFigure,
  phoneWide,
  sceneOf,
  screenOf,
  shifted,
  tickOf,
} from './steel-view-marks';

/**
 * What a view of the steel writes on the roof (`T-M05-005`): the leg plan's tape lengths from its corner
 * (`P04`) — along the wall, in from it, on past its end, a diagonal — the corner's letter, the start
 * block's star and each leg's number; and the walk's free height to the lowest steel (`P07`). The plan's
 * figures are laid by the studio's one placing rule (`steelPlanLaid`): none covers another or a bar; one
 * with no room hides. A leg's number names a point, so the cap on sizes never holds it back.
 */

/** A figure's priority: the start block first, then the lengths, the diagonal, the leg numbers. */
const PRIO = { start: 1, along: 2, in: 2, on: 2, diagonal: 3, leg: 6 } as const;
/**
 * The lengths along the wall stand off it by screen pixels, the first this far and each next one a
 * figure's height and its gaps further, so every figure keeps to its own line at any zoom.
 */
const ALONG_FIRST_PX = 20;
const ALONG_STEP_PX = 32;
/** A metre shorter than this on the screen is no scale to stand lengths off by. */
const LEAST_PX = 1e-3;

type Words = StudioCanvasWords['steel']['views'];

/** A figure of the plan: its words, the point it hangs on, and the length it names. */
interface PlanMark {
  readonly id: string;
  readonly text: string;
  readonly kind: 'size' | 'corner' | 'start' | 'leg';
  readonly at: SteelPoint;
  readonly a?: SteelPoint;
  readonly b?: SteelPoint;
  readonly prio: number;
  readonly always?: boolean;
  /** A length along the wall: its place off it. */
  readonly tier?: number;
  readonly counted?: boolean;
}

function usePlanMarks(plan: SteelPlanView, words: Words, units: MeasurementSystem): PlanMark[] {
  const format = useFormat();
  return useMemo(() => {
    const length = (metres: number) => format.steelLength(metres, units);
    const marks: PlanMark[] = plan.sizes.map((size, i) => ({
      id: `size-${i}`,
      text:
        size.kind === 'on' && size.from !== undefined
          ? words.plan.on(size.from, length(size.metres))
          : length(size.metres),
      kind: 'size',
      at: middleOf(size.a, size.b),
      a: size.a,
      b: size.b,
      prio: PRIO[size.kind],
      ...(size.tier !== undefined && { tier: size.tier }),
    }));
    if (plan.corner !== null)
      marks.push({
        id: 'corner',
        text: plan.corner.letter,
        kind: 'corner',
        at: plan.corner.at,
        prio: 0,
        always: true,
      });
    if (plan.start !== null) {
      const mm = plan.start.mm === null ? null : format.withUnit(plan.start.mm, 'mm');
      marks.push({
        id: 'start',
        text: words.plan.start(mm),
        kind: 'start',
        at: plan.start.at,
        prio: PRIO.start,
      });
    }
    for (const leg of plan.legs)
      marks.push({
        id: `leg-${leg.n}`,
        text: String(leg.n),
        kind: 'leg',
        at: leg.at,
        prio: PRIO.leg,
        counted: false,
      });
    return marks;
  }, [plan, words, units, format]);
}

type Screen = (p: SteelPoint) => ScreenPoint | null;

/** How many metres one pixel is, off the wall at the corner, as the camera stands now; 0 with no corner. */
function metresAPixel(plan: SteelPlanView, screen: Screen): number {
  const { corner, off } = plan;
  const p = corner === null ? null : screen(corner.at);
  const q = corner === null || off === null ? null : screen(shifted(corner.at, off, 1));
  const px = p === null || q === null ? 0 : Math.hypot(q.x - p.x, q.y - p.y);
  return px < LEAST_PX ? 0 : 1 / px;
}

/** Each figure the eye sees, as the placing rule asks it, and the point it hangs on. */
function asksOf(
  marks: readonly PlanMark[],
  screen: Screen,
  moved: (mark: PlanMark, p: SteelPoint) => SteelPoint,
) {
  const asks: MarkAsk[] = [];
  const anchors = new Map<string, ScreenPoint>();
  for (const mark of marks) {
    const anchor = screen(mark.at);
    const a = screen(moved(mark, mark.a ?? mark.at));
    const b = mark.b === undefined ? undefined : screen(moved(mark, mark.b));
    if (anchor === null || a === null || b === null) continue;
    anchors.set(mark.id, anchor);
    const ends = b === undefined ? { a } : { a, b };
    const { id, text, prio, always, counted } = mark;
    asks.push({ id, text, ...ends, prio, always, counted });
  }
  return { asks, anchors };
}

/** The leg plan's lengths on the roof, and their figures placed clear of each other. */
function PlanMarks({
  plan,
  words,
  units,
  palette,
  free,
}: {
  plan: SteelPlanView;
  words: Words;
  units: MeasurementSystem;
  palette: ThemePalette;
  free: ChromeRoom;
}) {
  const marks = usePlanMarks(plan, words, units);
  const group = useRef<Group>(null);
  const figures = useRef(new Map<string, HTMLElement>());
  const tiers = useRef(new Map<number, Group>());
  const point = useRef(new Vector3()).current;
  const look = { lineWidth: lengthLook.widthPx, transparent: true, depthTest: false };
  // Dark lines read on the plain light floor the step draws, as a tape's lengths on a drawing.
  const ink = palette['scene-shade'];
  // Each drawn frame stands the lengths along the wall off it by the screen's pixels, then lays the
  // figures again from where the camera stands: none on another, none on a bar.
  useFrame(({ camera, size }) => {
    const at = group.current;
    if (at === null) return;
    const screen = screenOf(at.matrixWorld, camera, size, point);
    const perPx = metresAPixel(plan, screen);
    const offM = (tier: number) => (ALONG_FIRST_PX + ALONG_STEP_PX * tier) * perPx;
    const off = plan.off ?? { east: 0, north: 0 };
    for (const [i, node] of tiers.current) {
      const k = offM(plan.sizes[i]?.tier ?? 0);
      node.position.set(off.east * k, 0, -off.north * k);
    }
    const moved = (mark: PlanMark, p: SteelPoint) =>
      mark.tier === undefined ? p : shifted(p, off, offM(mark.tier));
    const { asks, anchors } = asksOf(marks, screen, moved);
    const keep = barsKept(size, free);
    const phone = phoneWide(size);
    const placed = steelPlanLaid(asks, { w: size.width, h: size.height, keep, phone });
    for (const [id, node] of figures.current) moveFigure(node, placed.get(id), anchors.get(id));
  });
  return (
    <group ref={group}>
      {plan.sizes.map((size, i) => {
        const across = tickOf(size.a, size.b);
        return (
          <group
            // biome-ignore lint/suspicious/noArrayIndexKey: a length's place in the plan is its key
            key={i}
            ref={(node) => {
              if (node === null || size.tier === undefined) tiers.current.delete(i);
              else tiers.current.set(i, node);
            }}
          >
            <Line points={[sceneOf(size.a), sceneOf(size.b)]} color={ink} {...look} />
            {[size.a, size.b].map((end) => (
              <Line
                key={`${end.east},${end.north}`}
                points={[sceneOf(shifted(end, across, 1)), sceneOf(shifted(end, across, -1))]}
                color={ink}
                {...look}
              />
            ))}
          </group>
        );
      })}
      {marks.map((mark) => (
        <Html
          key={mark.id}
          position={[...sceneOf(mark.at)]}
          center
          zIndexRange={[...lengthLook.z]}
          className="hg-measure-mark"
        >
          <span
            ref={(node) => {
              if (node === null) figures.current.delete(mark.id);
              else figures.current.set(mark.id, node);
            }}
            className="hg-steel-plan-figure"
            data-kind={mark.kind}
            data-hidden="true"
          >
            {mark.text}
          </span>
        </Html>
      ))}
    </group>
  );
}

export function StudioSteelViewMarks({
  steel,
  palette,
  free,
}: {
  steel: SteelInScene;
  palette: ThemePalette;
  free: ChromeRoom;
}) {
  const { view, words, units } = steel;
  if (view === null) return null;
  const walkFree = view.camera?.kind === 'walk' ? view.camera.free : null;
  return (
    <>
      {view.plan === null ? null : (
        <PlanMarks plan={view.plan} {...{ words, units, palette, free }} />
      )}
      {walkFree === null ? null : (
        <StudioSteelWalkFree free={walkFree} room={free} {...{ words, units, palette }} />
      )}
    </>
  );
}
