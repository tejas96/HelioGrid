'use client';
import type { PanelRowShown, SteelDrawn } from '@heliogrid/data/react';
import type { ThemePalette } from '@heliogrid/theme';
import { memo, useEffect, useMemo } from 'react';
import { BufferGeometry, DoubleSide, Float32BufferAttribute, MeshBasicMaterial } from 'three';

/**
 * Where a picked purlin may hold its panels (`T-M05-005`, `M10`): a green band across each panel of its
 * row, where the panel's maker lets a clamp hold it, just over the glass. The Panels step's free-path
 * green: no other part of the steel is green.
 */

/** Over the glass by this much, so the band never flickers into it. */
const OVER_M = 0.012;
/** Over the glass panels and under the picked part. */
const ZONE_ORDER = 7;
const OPACITY = 0.55;
const untouched = () => null;
/** Three numbers a point. */
const XYZ = 3;

type Point = readonly [number, number, number];

/** A point of the model as the scene places it: east, up, and north turned to the scene's own way. */
const placed = (east: number, north: number, up: number): Point => [east, up, -north];

/** Two triangles a quad, each band's corners up its panel from the low edge `a` to `b`. */
function bandsOf(row: PanelRowShown, zones: readonly (readonly [number, number])[]): number[] {
  const out: number[] = [];
  const { alongM, upM } = row.size;
  for (const panel of row.model.panels) {
    const side = row.model.sides[panel.side];
    if (side === undefined) continue;
    const { along, up, normal } = side;
    const at = (x: number, y: number): Point =>
      placed(
        panel.at.east + along.east * x + up.east * y + normal.east * OVER_M,
        panel.at.north + along.north * x + up.north * y + normal.north * OVER_M,
        panel.at.up + along.up * x + up.up * y + normal.up * OVER_M,
      );
    for (const [a, b] of zones) {
      const [y0, y1] = [Math.max(0, a) - upM / 2, Math.min(upM, b) - upM / 2];
      if (y1 <= y0) continue;
      const [p, q, r, u] = [
        at(-alongM / 2, y0),
        at(alongM / 2, y0),
        at(alongM / 2, y1),
        at(-alongM / 2, y1),
      ];
      // Two triangles a band.
      out.push(...p, ...q, ...r, ...p, ...r, ...u);
    }
  }
  return out;
}

export const StudioSteelZones = memo(function StudioSteelZones({
  zones,
  rows,
  palette,
}: {
  zones: SteelDrawn['zones'];
  rows: readonly PanelRowShown[];
  palette: ThemePalette;
}) {
  const row = zones === null ? undefined : rows.find((one) => one.id === zones.row);
  const geometry = useMemo(() => {
    if (zones === null || row === undefined) return null;
    const shape = new BufferGeometry();
    shape.setAttribute('position', new Float32BufferAttribute(bandsOf(row, zones.zones), XYZ));
    return shape;
  }, [zones, row]);
  const material = useMemo(
    () =>
      new MeshBasicMaterial({
        color: palette['scene-clear'],
        transparent: true,
        opacity: OPACITY,
        depthWrite: false,
        side: DoubleSide,
      }),
    [palette],
  );
  useEffect(() => () => geometry?.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);
  if (geometry === null) return null;
  return (
    <mesh
      name="steel-zones"
      geometry={geometry}
      material={material}
      renderOrder={ZONE_ORDER}
      raycast={untouched}
    />
  );
});
