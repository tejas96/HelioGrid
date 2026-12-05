'use client';
import type { ObjectShown } from '@heliogrid/data/react';
import type { GroundPoint } from '@heliogrid/domain';
import type { ThemePalette } from '@heliogrid/theme';
import { Line } from '@react-three/drei';
import { memo, useEffect, useMemo } from 'react';
import { type BufferGeometry, Shape, ShapeGeometry } from 'three';
import type { ObjectsInScene } from './objects-bar-note';
import { drawnKeyOf, edgeSegments, footprintOf, mergedFills } from './objects-flat-shapes';
import { ThingMarks } from './StudioObjectMarks';

/**
 * The things in the top view (`T-M05-003`; owner 2026-12-05: "a 2D view like Reslink's, no 3D
 * thing in it"): each lies flat on the picture as its footprint, as every roof does there — a
 * round thing and a tree a circle, every other thing a rectangle at its turn, a neighbour its own
 * outline — filled dark and edged in white, as Reslink draws them; a found thing not yet added is
 * lighter, its edge sure or dashed to check, and the picked one is edged in the picked blue.
 */

/** Its fill and its edge lie a hair over the picture, under every mark (ring, band, length). */
const FILL_LIFT_M = 0.03;
const EDGE_LIFT_M = 0.04;
const FILL_ORDER = 2;
const EDGE_ORDER = 3;
/** Filled as Reslink fills a placed obstruction; a find waiting for an answer shows the picture through. */
const FILL_OPACITY = 0.75;
const FOUND_OPACITY = 0.3;
const EDGE_PX = 1.5;
const PICKED_EDGE_PX = 2.5;
const DASH_M = 0.35;
const DASH_GAP_M = 0.25;

/**
 * Every thing not in hand, merged: their fills in two draws (added, and found waiting) and their
 * edges in two (sure, and dashed to check), worked again only when one of them changes — never on
 * a pointer move that changes only the thing in hand. 500 things cost four draws.
 */
const SteadyThings = memo(function SteadyThings({
  things,
  palette,
}: {
  things: readonly ObjectShown[];
  palette: ThemePalette;
}) {
  const key = things.map(drawnKeyOf).join(';');
  // biome-ignore lint/correctness/useExhaustiveDependencies: the key holds what these are made of
  const drawn = useMemo(() => {
    const laid = things.map((thing) => ({ thing, corners: footprintOf(thing) }));
    const of = (keep: (thing: ObjectShown) => boolean) =>
      laid.filter((each) => keep(each.thing)).map((each) => each.corners);
    return {
      added: mergedFills(of((t) => t.look !== 'glass')),
      found: mergedFills(of((t) => t.look === 'glass')),
      sure: edgeSegments(
        of((t) => t.ring !== 'check'),
        EDGE_LIFT_M,
      ),
      check: edgeSegments(
        of((t) => t.ring === 'check'),
        EDGE_LIFT_M,
      ),
    };
  }, [key]);
  useEffect(
    () => () => {
      drawn.added.dispose();
      drawn.found.dispose();
    },
    [drawn],
  );
  const fill = (geometry: BufferGeometry, opacity: number) => (
    <mesh
      geometry={geometry}
      position-y={FILL_LIFT_M}
      rotation-x={-Math.PI / 2}
      renderOrder={FILL_ORDER}
    >
      <meshBasicMaterial
        color={palette['scene-shade']}
        transparent
        opacity={opacity}
        depthWrite={false}
        depthTest={false}
      />
    </mesh>
  );
  return (
    <group>
      {fill(drawn.added, FILL_OPACITY)}
      {fill(drawn.found, FOUND_OPACITY)}
      {drawn.sure.length === 0 ? null : (
        <Line
          points={drawn.sure}
          segments
          color={palette['scene-mark']}
          lineWidth={EDGE_PX}
          depthTest={false}
          renderOrder={EDGE_ORDER}
        />
      )}
      {drawn.check.length === 0 ? null : (
        <Line
          points={drawn.check}
          segments
          color={palette['scene-sun-gold']}
          lineWidth={EDGE_PX}
          dashed
          dashSize={DASH_M}
          gapSize={DASH_GAP_M}
          depthTest={false}
          renderOrder={EDGE_ORDER}
        />
      )}
    </group>
  );
});

const FlatThing = memo(function FlatThing({
  thing,
  palette,
}: {
  thing: ObjectShown;
  palette: ThemePalette;
}) {
  const { at, width, depth, turnDeg, outline, roundInPlan } = thing;
  // biome-ignore lint/correctness/useExhaustiveDependencies: the footprint is what these make
  const corners = useMemo(
    () => footprintOf(thing),
    [at, width, depth, turnDeg, outline, roundInPlan],
  );
  const geometry = useMemo(() => {
    const shape = new Shape();
    corners.forEach((p, i) => {
      if (i === 0) shape.moveTo(p.east, p.north);
      else shape.lineTo(p.east, p.north);
    });
    shape.closePath();
    return new ShapeGeometry(shape);
  }, [corners]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const edge = useMemo(
    () =>
      [...corners, corners[0] as GroundPoint].map(
        (p) => [p.east, EDGE_LIFT_M, -p.north] as [number, number, number],
      ),
    [corners],
  );
  const found = thing.look === 'glass';
  const tone =
    thing.ring === 'picked'
      ? palette['scene-line']
      : thing.ring === 'check'
        ? palette['scene-sun-gold']
        : palette['scene-mark'];
  return (
    <group>
      {/* The plan's own plane: east along x, north along −z. */}
      <mesh
        geometry={geometry}
        position-y={FILL_LIFT_M}
        rotation-x={-Math.PI / 2}
        renderOrder={FILL_ORDER}
      >
        <meshBasicMaterial
          color={palette['scene-shade']}
          transparent
          opacity={found ? FOUND_OPACITY : FILL_OPACITY}
          depthWrite={false}
          depthTest={false}
        />
      </mesh>
      <Line
        points={edge}
        color={tone}
        lineWidth={thing.ring === 'picked' ? PICKED_EDGE_PX : EDGE_PX}
        dashed={thing.ring === 'check'}
        dashSize={DASH_M}
        gapSize={DASH_GAP_M}
        depthTest={false}
        renderOrder={EDGE_ORDER}
      />
    </group>
  );
});

/** The turn handle's round mark, its radius on the ground, and the dashed line to the thing. */
const HANDLE_RADIUS_M = 0.3;
const HANDLE_SIDES = 24;
const HANDLE_ORDER = 5;

/** The picked thing's turn handle (`objects-turn-handle.ts`): a round mark joined to its middle. */
function TurnHandle({
  handle,
  middle,
  palette,
}: {
  handle: GroundPoint;
  middle: GroundPoint;
  palette: ThemePalette;
}) {
  const ring = useMemo(
    () =>
      Array.from({ length: HANDLE_SIDES + 1 }, (_, i) => {
        const a = (2 * Math.PI * i) / HANDLE_SIDES;
        return [
          handle.east + HANDLE_RADIUS_M * Math.cos(a),
          EDGE_LIFT_M,
          -(handle.north + HANDLE_RADIUS_M * Math.sin(a)),
        ] as [number, number, number];
      }),
    [handle],
  );
  const stem = useMemo(
    () =>
      [
        [middle.east, EDGE_LIFT_M, -middle.north],
        [handle.east, EDGE_LIFT_M, -handle.north],
      ] as [number, number, number][],
    [middle, handle],
  );
  return (
    <group>
      <Line
        points={stem}
        color={palette['scene-line']}
        lineWidth={EDGE_PX}
        dashed
        dashSize={DASH_M}
        gapSize={DASH_GAP_M}
        depthTest={false}
        renderOrder={HANDLE_ORDER}
      />
      <mesh position={[handle.east, EDGE_LIFT_M, -handle.north]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[HANDLE_RADIUS_M, HANDLE_SIDES]} />
        <meshBasicMaterial color={palette['scene-mark']} depthTest={false} />
      </mesh>
      <Line
        points={ring}
        color={palette['scene-line']}
        lineWidth={PICKED_EDGE_PX}
        depthTest={false}
        renderOrder={HANDLE_ORDER}
      />
    </group>
  );
}

/** Every thing flat on the plan — the ghost waiting for a tap and the glass copies too — and the
 * picked thing's turn handle, where it has one. */
export const FlatThings = memo(function FlatThings({
  things,
  palette,
  turn,
}: {
  things: readonly ObjectShown[];
  palette: ThemePalette;
  turn: { readonly handle: GroundPoint; readonly middle: GroundPoint } | null;
}) {
  // The thing in hand (picked, or the copy waiting for a tap) moves with the pointer: drawn alone.
  const inHand = things.filter((thing) => thing.ring === 'picked' || thing.id === 'ghost');
  const steady = things.filter((thing) => thing.ring !== 'picked' && thing.id !== 'ghost');
  return (
    <group>
      <SteadyThings things={steady} palette={palette} />
      {inHand.map((thing) => (
        <FlatThing key={thing.id} thing={thing} palette={palette} />
      ))}
      {turn === null ? null : (
        <TurnHandle handle={turn.handle} middle={turn.middle} palette={palette} />
      )}
    </group>
  );
});

/** The step in the top view: every thing flat, and the marks round the one in hand. */
export const StudioObjectsFlat = memo(function StudioObjectsFlat({
  objects,
  palette,
}: {
  objects: ObjectsInScene;
  palette: ThemePalette;
}) {
  const { shown, sunLabel, lengths, openLength, guides, guidesUpM, turn } = objects;
  return (
    <group>
      <FlatThings things={shown} palette={palette} turn={turn} />
      <ThingMarks
        {...{ things: shown, palette, sunLabel, lengths, openLength, guides, guidesUpM }}
      />
    </group>
  );
});
