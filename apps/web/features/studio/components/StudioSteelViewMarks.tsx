'use client';
import { type SteelPlanView, type SteelPoint, steelPlanLaid } from '@heliogrid/data/react';
import type { MarkAsk, MeasurementSystem, ScreenBox, ScreenPoint } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import type { ThemePalette } from '@heliogrid/theme';
import { useFormat } from '@heliogrid/ui';
import { Html, Line } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { type Camera, type Group, type Matrix4, Vector3 } from 'three';
import type { ChromeRoom } from '../hooks/use-chrome-room';
import { lengthLook } from './StudioObjectMarks';
import { sceneAt } from './scene-point';
import type { SteelInScene } from './steel-in-scene';

/**
 * What a view of the steel writes on the roof (`T-M05-005`): the leg plan's tape lengths from its corner
 * (`P04`) — along the wall, in from it, on past its end, a diagonal — the corner's letter and the start
 * block's star; and the walk's free height to the lowest steel (`P07`). The plan's figures are laid by
 * the studio's one placing rule (`steelPlanLaid`): none covers another or a bar; one with no room hides.
 */

/** Lines stand this far over the floor, so the floor never hides them. */
const LIFT_M = 0.03;
/** Each end of a length has a short tick across it. */
const TICK_M = 0.12;
/** Narrower than this, the screen is a phone's: fewer figures stand. */
const PHONE_PX = 600;
/** A figure's priority: the start block first, then the lengths, the diagonal, the leg numbers. */
const PRIO = { start: 1, along: 2, in: 2, on: 2, diagonal: 3, leg: 6 } as const;

type Words = StudioCanvasWords['steel']['views'];
type At = readonly [number, number, number];

const sceneOf = (p: SteelPoint, lift = LIFT_M): At => sceneAt(p.east, p.north, p.upM + lift);
const middleOf = (a: SteelPoint, b: SteelPoint): SteelPoint => ({
  east: (a.east + b.east) / 2,
  north: (a.north + b.north) / 2,
  upM: (a.upM + b.upM) / 2,
});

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
}

function usePlanMarks(plan: SteelPlanView, words: Words, units: MeasurementSystem): PlanMark[] {
  const format = useFormat();
  return useMemo(() => {
    const length = (metres: number) => format.roofLength(metres, units, false);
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
      });
    return marks;
  }, [plan, words, units, format]);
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
  const point = useRef(new Vector3()).current;
  const look = { lineWidth: lengthLook.widthPx, transparent: true, depthTest: false };
  // Dark lines read on the plain light floor the step draws, as a tape's lengths on a drawing.
  const ink = palette['scene-shade'];
  // Each drawn frame lays the figures again from where the camera stands: none on another, none on a bar.
  useFrame(({ camera, size }) => {
    const at = group.current;
    if (at === null) return;
    const screen = screenOf(at.matrixWorld, camera, size, point);
    const { asks, anchors } = asksOf(marks, screen);
    const keep = [
      { x: 0, y: 0, w: size.width, h: free.top },
      { x: 0, y: size.height - free.bottom, w: size.width, h: free.bottom },
    ];
    const phone = size.width < PHONE_PX;
    const placed = steelPlanLaid(asks, { w: size.width, h: size.height, keep, phone });
    for (const [id, node] of figures.current) moveFigure(node, placed.get(id), anchors.get(id));
  });
  return (
    <group ref={group}>
      {plan.sizes.map((size, i) => {
        const across = tickOf(size.a, size.b);
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: a length's place in the plan is its key
          <group key={i}>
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

type Size = { readonly width: number; readonly height: number };

/** Where a point of the plan stands on the screen, as the camera sees it now; `null` behind it. */
function screenOf(world: Matrix4, camera: Camera, size: Size, point: Vector3) {
  return (p: SteelPoint): ScreenPoint | null => {
    const [x, y, z] = sceneOf(p);
    point.set(x, y, z).applyMatrix4(world).project(camera);
    if (point.z < -1 || point.z > 1) return null;
    return { x: ((point.x + 1) / 2) * size.width, y: ((1 - point.y) / 2) * size.height };
  };
}

/** Each figure the eye sees, as the placing rule asks it, and the point it hangs on. */
function asksOf(marks: readonly PlanMark[], screen: (p: SteelPoint) => ScreenPoint | null) {
  const asks: MarkAsk[] = [];
  const anchors = new Map<string, ScreenPoint>();
  for (const mark of marks) {
    const anchor = screen(mark.at);
    const a = screen(mark.a ?? mark.at);
    const b = mark.b === undefined ? undefined : screen(mark.b);
    if (anchor === null || a === null || b === null) continue;
    anchors.set(mark.id, anchor);
    const ends = b === undefined ? { a } : { a, b };
    asks.push({ id: mark.id, text: mark.text, ...ends, prio: mark.prio, always: mark.always });
  }
  return { asks, anchors };
}

/** A figure moved from the point it hangs on to the box it was laid in; hidden with none. */
function moveFigure(
  node: HTMLElement,
  box: ScreenBox | undefined,
  anchor: ScreenPoint | undefined,
) {
  node.dataset.hidden = String(box === undefined || anchor === undefined);
  if (box === undefined || anchor === undefined) return;
  const dx = Math.round(box.x + box.w / 2 - anchor.x);
  const dy = Math.round(box.y + box.h / 2 - anchor.y);
  node.style.transform = `translate(${dx}px, ${dy}px)`;
}

/** The way across a length, on the floor, a tick's half long. */
function tickOf(a: SteelPoint, b: SteelPoint): { east: number; north: number } {
  const [de, dn] = [b.east - a.east, b.north - a.north];
  const long = Math.hypot(de, dn) || 1;
  return { east: (-dn / long) * (TICK_M / 2), north: (de / long) * (TICK_M / 2) };
}

const shifted = (p: SteelPoint, by: { east: number; north: number }, k: number): SteelPoint => ({
  ...p,
  east: p.east + by.east * k,
  north: p.north + by.north * k,
});

/** The walk's free height: a line from the floor up to the lowest steel, and its figure. */
function FreeMark({
  free,
  words,
  units,
  palette,
}: {
  free: { readonly a: SteelPoint; readonly b: SteelPoint; readonly metres: number };
  words: Words;
  units: MeasurementSystem;
  palette: ThemePalette;
}) {
  const format = useFormat();
  const look = { lineWidth: lengthLook.widthPx, transparent: true, depthTest: false };
  return (
    <group>
      <Line
        points={[sceneOf(free.a, 0), sceneOf(free.b, 0)]}
        color={palette['scene-mark']}
        {...look}
      />
      <Html
        position={[...sceneOf(middleOf(free.a, free.b), 0)]}
        center
        zIndexRange={[...lengthLook.z]}
        className="hg-measure-mark"
      >
        <span className="hg-steel-plan-figure" data-kind="size">
          {words.walk.mark(format.roofLength(free.metres, units, false))}
        </span>
      </Html>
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
      {walkFree === null ? null : <FreeMark free={walkFree} {...{ words, units, palette }} />}
    </>
  );
}
