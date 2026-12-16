'use client';
import type { SteelDrawn, SteelRodDrawn } from '@heliogrid/data/react';
import type { ThemePalette } from '@heliogrid/theme';
import { Line } from '@react-three/drei';
import { memo, useEffect, useMemo } from 'react';
import { BoxGeometry, CylinderGeometry, MeshStandardMaterial } from 'three';
import { type PartPullHeld, useLegHeld } from '../hooks/steel-leg-held';
import { sceneAt } from './scene-point';

/**
 * The lightning rods in the Structure step (`T-M05-005`, `E24`): each on its own foot on the roof's
 * floor — never on the frame — with its earth strip across the roof to the nearest edge and down the
 * wall to the ground. The rod open at the foot stands in the studio blue, and while a finger drags it,
 * where it would stand. The rod's own mast is the Panels step's (`StudioSafety`).
 */

/** Its foot: a small concrete block under the mast, this wide each way and this high. */
const FOOT_SIDE_M = 0.3;
const FOOT_HIGH_M = 0.12;
/** The mast's shape is one metre high and one wide: each rod scales it to its own. */
const UNIT_RADIUS = 0.5;
/** The picked mast, a little wider than the Panels step's, so the blue shows round it. */
const PICKED_M = 0.08;
const ROUND = 10;
/** The strip is drawn this wide on the screen, so it never thins away far off. */
const STRIP_PX = 2;
const PICKED_PX = 3;
const untouched = () => null;

type Point = readonly [number, number, number];

/** A rod where a drag would put it: its foot and strip moved together, the strip's ground end too. */
function movedOf(rod: SteelRodDrawn, part: PartPullHeld | null): SteelRodDrawn {
  if (part === null || part.facts.kind !== 'rod' || part.way === null || !rod.picked) return rod;
  const [we, wn] = part.facts.ways[part.way] ?? [0, 0, 0];
  const by = (p: Point): Point => [p[0] + we * part.by, p[1] + wn * part.by, p[2]];
  return { ...rod, foot: by(rod.foot), strip: rod.strip.map((p, i) => (i === 0 ? by(p) : p)) };
}

export const StudioSteelRods = memo(function StudioSteelRods({
  rods,
  palette,
}: {
  rods: SteelDrawn['rods'];
  palette: ThemePalette;
}) {
  const { part } = useLegHeld();
  const shapes = useMemo(
    () => ({
      foot: new BoxGeometry(FOOT_SIDE_M, FOOT_HIGH_M, FOOT_SIDE_M),
      mast: new CylinderGeometry(UNIT_RADIUS, UNIT_RADIUS, 1, ROUND),
    }),
    [],
  );
  const looks = useMemo(
    () => ({
      foot: new MeshStandardMaterial({ color: palette['scene-roof-concrete'], roughness: 0.9 }),
      picked: new MeshStandardMaterial({ color: palette['scene-line'], roughness: 0.4 }),
    }),
    [palette],
  );
  useEffect(
    () => () => {
      for (const each of Object.values(shapes)) each.dispose();
    },
    [shapes],
  );
  useEffect(
    () => () => {
      for (const each of Object.values(looks)) each.dispose();
    },
    [looks],
  );
  return (
    <group name="steel-rods">
      {rods.map((drawn) => {
        const rod = movedOf(drawn, part);
        const [e, n, u] = rod.foot;
        return (
          <group key={rod.id}>
            <mesh
              geometry={shapes.foot}
              material={rod.picked ? looks.picked : looks.foot}
              position={sceneAt(e, n, u + FOOT_HIGH_M / 2)}
              castShadow
              raycast={untouched}
            />
            {rod.picked ? (
              <mesh
                geometry={shapes.mast}
                material={looks.picked}
                position={sceneAt(e, n, u + rod.heightM / 2)}
                scale={[PICKED_M, rod.heightM, PICKED_M]}
                raycast={untouched}
              />
            ) : null}
            <Line
              points={rod.strip.map((p) => sceneAt(p[0], p[1], p[2]))}
              color={palette[rod.picked ? 'scene-line' : 'scene-roof-galvanised']}
              lineWidth={rod.picked ? PICKED_PX : STRIP_PX}
            />
          </group>
        );
      })}
    </group>
  );
});
