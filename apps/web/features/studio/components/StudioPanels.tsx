'use client';
import type { PanelRowShown, PanelsDrawn } from '@heliogrid/data/react';
import type { ThemePalette } from '@heliogrid/theme';
import { useThree } from '@react-three/fiber';
import { memo, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import {
  type BufferGeometry,
  type InstancedMesh,
  type Material,
  type Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
} from 'three';
import {
  footMatricesOf,
  frameMatricesOf,
  glassTextureOf,
  type PanelGlass,
  panelBoxOf,
  panelFaceOf,
  panelMatricesOf,
  plainBoxOf,
} from './panel-meshes';
import { StudioPanelSun } from './StudioPanelSun';
import { StudioPanelsFloor } from './StudioPanelsFloor';
import { type RowMarksFacts, StudioRowMarks } from './StudioRowMarks';
import { StudioRowsPicked } from './StudioRowsPicked';
import { StudioSafety } from './StudioSafety';

/**
 * The design's panels in the scene (`T-M05-004`, plan §10): placed ones with their frames and plain
 * legs, offered ones as clear glass; in the top view each lies flat on the map at its true place.
 * A finger finds a panel by the maths on the ground under it, never by these meshes.
 */

/** A panel's frame, and how high a flat one lies over the picture, in metres. */
const THICK_M = 0.035;
const FLAT_M = 0.045;
/** An offered panel is its face alone: thin, never of no thickness, which has no right way up. */
const THIN_M = 0.001;
/** An offered panel lies this much over a placed one it may stand on. */
const OFFER_OVER_M = 0.005;
/** The mark on a panel that no longer fits lies this much over its glass, and lets it show through. */
const CUT_OVER_M = 0.01;
const CUT_OPACITY = 0.62;
const CUT_ORDER = 7;
/**
 * In the top view a row that fits covers the thing it stands over, and one that does not lies under what
 * is in its way; an offered panel lies over everything placed.
 */
const FLAT_ORDER = 4;
const BLOCKED_ORDER = 1;
const OFFER_ORDER = 8;
/** A mesh holds this many more than it needs, so a panel added seldom makes a new one. */
const SPARE = 64;

const untouched = () => null;

/** One shape at each of the matrices: a mesh of its own only when many more come. */
const Instances = memo(function Instances({
  geometry,
  material,
  matrices,
  order = 0,
  shadows = false,
}: {
  geometry: BufferGeometry;
  material: Material | Material[];
  matrices: readonly Matrix4[];
  order?: number;
  shadows?: boolean;
}) {
  const mesh = useRef<InstancedMesh>(null);
  const invalidate = useThree((state) => state.invalidate);
  const room = Math.ceil(matrices.length / SPARE) * SPARE;
  useLayoutEffect(() => {
    const at = mesh.current;
    if (at === null) return;
    for (const [i, matrix] of matrices.entries()) at.setMatrixAt(i, matrix);
    at.count = matrices.length;
    at.instanceMatrix.needsUpdate = true;
    at.computeBoundingSphere();
    invalidate();
  }, [matrices, invalidate]);
  if (matrices.length === 0) return null;
  return (
    <instancedMesh
      key={room}
      ref={mesh}
      args={[geometry, material, room]}
      renderOrder={order}
      castShadow={shadows}
      receiveShadow={shadows}
      raycast={untouched}
    />
  );
});

/** The glass of one look, and what stands round it, made once for the palette. */
function usePanelMaterials(palette: ThemePalette) {
  const made = useMemo(() => {
    const texture = (glass: PanelGlass) => glassTextureOf(glass, palette);
    const placed = texture('real');
    const above = texture('flat');
    const offered = texture('offer');
    return {
      textures: [placed, above, offered],
      real: [
        new MeshStandardMaterial({ map: placed, roughness: 0.28, metalness: 0.25 }),
        new MeshStandardMaterial({
          color: palette['scene-panel-frame'],
          roughness: 0.45,
          metalness: 0.25,
        }),
      ],
      // Drawn with the things' fills, in order: an opaque one is always drawn before them.
      flat: new MeshBasicMaterial({ map: above, transparent: true, toneMapped: false }),
      offer: new MeshBasicMaterial({
        map: offered,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
      frame: new MeshStandardMaterial({
        color: palette['scene-panel-frame'],
        roughness: 0.6,
        metalness: 0.2,
      }),
      cut: new MeshBasicMaterial({
        color: palette['scene-bad'],
        transparent: true,
        opacity: CUT_OPACITY,
        depthWrite: false,
        toneMapped: false,
      }),
      shut: new MeshBasicMaterial({
        color: palette['scene-setback'],
        transparent: true,
        opacity: CUT_OPACITY,
        depthWrite: false,
        toneMapped: false,
      }),
      foot: new MeshStandardMaterial({ color: palette['scene-roof-concrete'], roughness: 0.95 }),
    };
  }, [palette]);
  useEffect(
    () => () => {
      const { textures, real, ...others } = made;
      for (const each of [...textures, ...real, ...Object.values(others)]) each.dispose();
    },
    [made],
  );
  return made;
}

function usePanelShapes() {
  const shapes = useMemo(
    () => ({ box: panelBoxOf(), face: panelFaceOf(), plain: plainBoxOf() }),
    [],
  );
  useEffect(
    () => () => {
      for (const shape of Object.values(shapes)) shape.dispose();
    },
    [shapes],
  );
  return shapes;
}

const lookedAs = (rows: readonly PanelRowShown[], look: PanelRowShown['look']) =>
  rows.filter((row) => row.look === look);

export const StudioPanels = memo(function StudioPanels({
  drawn,
  flat,
  still,
  palette,
  marks,
}: {
  drawn: PanelsDrawn;
  /** The top view: every panel lies on the map. */
  flat: boolean;
  /** The device asks for less motion. */
  still: boolean;
  palette: ThemePalette;
  /** What the marks round the row in hand say and do. */
  marks: Pick<RowMarksFacts, 'units' | 'words' | 'moves' | 'layer'> & {
    readonly saySun: (percent: number) => string;
  };
}) {
  const materials = usePanelMaterials(palette);
  const shapes = usePanelShapes();
  const look = { flat, materials, shapes };
  const { rows, hand } = drawn;
  const inHand = hand?.row ?? null;
  // A row in hand is drawn on its own: the others stay as they are while it moves.
  const held = useMemo(() => (inHand === null ? NO_ROWS : [inHand]), [inHand]);
  return (
    <group name="panels">
      <StudioPanelsFloor {...{ drawn, flat, still, palette }} layer={marks.layer} />
      <StudioSafety drawn={drawn.safety} {...{ flat, palette }} />
      <PanelRows rows={rows} {...look} />
      <PanelRows rows={held} {...look} />
      {drawn.sun === null ? null : (
        <StudioPanelSun
          {...{ rows, flat, palette }}
          drawn={drawn.sun}
          say={marks.saySun}
          layer={marks.layer}
        />
      )}
      <StudioRowsPicked
        {...{ flat, palette }}
        picked={drawn.picked}
        area={drawn.area}
        stays={drawn.stays}
        words={marks.words}
        layer={marks.layer}
      />
      {hand === null ? null : <StudioRowMarks {...{ hand, flat, palette, ...marks }} />}
    </group>
  );
});

const NO_ROWS: readonly PanelRowShown[] = [];

/** Some rows with their frames and feet: a few draws for them all, however many there are. */
const PanelRows = memo(function PanelRows({
  rows,
  flat,
  materials,
  shapes,
}: {
  rows: readonly PanelRowShown[];
  flat: boolean;
  materials: ReturnType<typeof usePanelMaterials>;
  shapes: ReturnType<typeof usePanelShapes>;
}) {
  const laid = useMemo(() => {
    const real = lookedAs(rows, 'real');
    const isCut = ({ cut }: PanelRowShown) => cut.size > 0;
    const offered = lookedAs(rows, 'offer');
    const flatM = flat ? FLAT_M : null;
    const overM = flat ? FLAT_M + OFFER_OVER_M : null;
    const marked = (of: 'cut' | 'shut') =>
      panelMatricesOf(
        rows.filter((row) => row[of].size > 0),
        -CUT_OVER_M,
        flat ? FLAT_M : null,
        (row, cell) => row[of].has(cell),
      );
    return {
      placed: panelMatricesOf(flat ? real.filter((row) => !isCut(row)) : real, THICK_M, flatM),
      blocked: flat ? panelMatricesOf(real.filter(isCut), THICK_M, flatM) : [],
      offered: panelMatricesOf(offered, THIN_M, overM),
      cut: marked('cut'),
      shut: marked('shut'),
      frames: flat ? [] : frameMatricesOf(rows),
      feet: flat ? [] : footMatricesOf(rows),
    };
  }, [rows, flat]);
  return (
    <>
      <Instances
        geometry={flat ? shapes.face : shapes.box}
        material={flat ? materials.flat : materials.real}
        matrices={laid.placed}
        order={flat ? FLAT_ORDER : 0}
        shadows={!flat}
      />
      <Instances
        geometry={shapes.face}
        material={materials.flat}
        matrices={laid.blocked}
        order={BLOCKED_ORDER}
      />
      <Instances
        geometry={shapes.face}
        material={materials.offer}
        matrices={laid.offered}
        order={OFFER_ORDER}
      />
      <Instances
        geometry={shapes.face}
        material={materials.cut}
        matrices={laid.cut}
        order={CUT_ORDER}
      />
      <Instances
        geometry={shapes.face}
        material={materials.shut}
        matrices={laid.shut}
        order={CUT_ORDER}
      />
      <Instances
        geometry={shapes.plain}
        material={materials.frame}
        matrices={laid.frames}
        shadows
      />
      <Instances geometry={shapes.plain} material={materials.foot} matrices={laid.feet} shadows />
    </>
  );
});
