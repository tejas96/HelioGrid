'use client';
import type { SceneLightView, SceneShadeField } from '@heliogrid/data/react';
import { useFrame, useThree } from '@react-three/fiber';
import { memo, useContext, useEffect, useMemo, useRef } from 'react';
import {
  HalfFloatType,
  Mesh,
  NearestFilter,
  OrthographicCamera,
  PlaneGeometry,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import type { ClearGround } from './camera-limits';
import { PictureShadeMaterial } from './PictureShadeMaterial';
import {
  fieldTexture,
  highestTexture,
  ScanShadeContext,
  type ScanShadeValues,
  shadeOnPicture,
} from './scan-shade';
import { BAKE_FRAGMENT, BAKE_VERTEX } from './scan-shade-glsl';
import { RECEIVE_ONLY_DEPTH } from './shadow-receive-only';

/** The shadow catcher's reach each way from the pin, and its lift over the picture. */
const CATCHER_REACH_M = 120;
const CATCHER_LIFT_M = 0.04;
/** Past the picture's sharp ground its edge fades out: the shade on it fades out over this far. */
const EDGE_FADE_M = 12;
const glsl = (metres: number) => metres.toFixed(2);

/**
 * The shade's top is worked at two sizes. While the sun moves — a play, a slide — once a frame at
 * the field's own cells, which any phone draws in a frame. Once the sun rests, once more this many
 * times as fine each way (up to the most a side), so a shadow's edge lies between the field's cells
 * where the march finds it.
 */
const FINER = 2;
const SIDE_MOST = 2048;
/** The sun has rested once it has stood still this long, in milliseconds. */
const REST_AFTER = 180;
/** A sun this near straight up has no way along the ground: it shades nothing. */
const FLAT_LEAST = 1e-6;
const OVERHEAD_RISE = 1e6;

/**
 * Shade is drawn on the picture alone: past its sharp ground it fades out with the picture's own
 * edge, so a far neighbour's shadow never lies on the empty stage round it.
 */
function edgeFade(clear: ClearGround | null): string {
  if (clear === null) return '';
  return `vec2 hgEast = vec2( hgWorld.x, -hgWorld.z );
  vec2 hgPast = max( max( vec2( ${glsl(clear.west)}, ${glsl(clear.south)} ) - hgEast, hgEast - vec2( ${glsl(clear.east)}, ${glsl(clear.north)} ) ), vec2( 0.0 ) );
  gl_FragColor.a *= 1.0 - smoothstep( 0.0, ${glsl(EDGE_FADE_M)}, max( hgPast.x, hgPast.y ) );`;
}

const targetOf = (cols: number, rows: number) =>
  new WebGLRenderTarget(cols, rows, {
    type: HalfFloatType,
    format: RGBAFormat,
    minFilter: NearestFilter,
    magFilter: NearestFilter,
    depthBuffer: false,
  });

/** What the GPU works the shade's top with: the field's textures, the pass that marches it, its targets. */
function bakeOf(shade: SceneShadeField) {
  const { field, highest } = shade;
  const fieldMap = fieldTexture(shade);
  const highestMap = highestTexture(shade);
  const finer = Math.max(
    1,
    Math.min(FINER, Math.floor(SIDE_MOST / Math.max(field.cols, field.rows))),
  );
  const quick = targetOf(field.cols, field.rows);
  // A field too wide to be worked finer has the one size.
  const fine = finer === 1 ? quick : targetOf(field.cols * finer, field.rows * finer);
  const widthM = field.cols * field.stepM;
  const depthM = field.rows * field.stepM;
  const frame = [field.west, field.south, 1 / widthM, 1 / depthM] as const;
  const stretchM = shade.strideM * shade.stretchReads;
  const sunWay = { value: [0, 1, 1] };
  const material = new ShaderMaterial({
    vertexShader: BAKE_VERTEX,
    fragmentShader: BAKE_FRAGMENT,
    defines: {
      STRETCH_READS: shade.stretchReads,
      STRETCHES_MOST: Math.ceil(shade.reachM / stretchM),
    },
    uniforms: {
      hgField: { value: fieldMap },
      hgHighest: { value: highestMap },
      // The field's place as the highest grid's: its blocks may run past the field's last cell.
      hgHighestScale: {
        value: [
          field.cols / (highest.cols * highest.blockCells),
          field.rows / (highest.rows * highest.blockCells),
        ],
      },
      hgFrame: { value: frame },
      hgWay: sunWay,
      hgMarch: {
        value: [shade.startM, shade.strideM, shade.reachM, field.topM - field.lowM],
      },
    },
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const quad = new Mesh(new PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const scene = new Scene();
  scene.add(quad);
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  return {
    ...{ fieldMap, quick, fine, frame, sunWay, scene, camera },
    dispose() {
      fieldMap.dispose();
      highestMap.dispose();
      quick.dispose();
      fine.dispose();
      material.dispose();
      quad.geometry.dispose();
    },
  };
}

type Bake = ReturnType<typeof bakeOf>;

/** The sun's way along the ground and its rise, from a step toward it (x east, y up, z south). */
function sunWayOf([east, up, south]: SceneLightView['toward']) {
  const flat = Math.hypot(east, south);
  if (flat < FLAT_LEAST) return { east: 0, north: 1, rise: OVERHEAD_RISE };
  return { east: east / flat, north: -south / flat, rise: up / flat };
}

/** Sets what every material reads of the shade; `deep` 0 turns the map's shade off. */
function show(
  values: ScanShadeValues,
  shade: SceneShadeField,
  bake: Bake,
  top: WebGLRenderTarget,
  sun: { readonly rise: number; readonly deep: number },
) {
  values.hgShade.value = top.texture;
  values.hgShadeSize.value.set(top.width, top.height);
  values.hgShadeStep.value = (shade.field.cols * shade.field.stepM) / top.width;
  values.hgField.value = bake.fieldMap;
  values.hgFrame.value.set(...bake.frame);
  values.hgSun.value.set(sun.rise, Math.atan(sun.rise), shade.field.lowM, sun.deep);
  values.hgPerSun.value = 1 / (2 * shade.sunHalfRad);
  values.hgOver.value = shade.overM;
}

/** The shade's top as last worked: for which sun, by which pass, into which of its two sizes. */
interface Worked {
  readonly bake: Bake;
  readonly east: number;
  readonly north: number;
  readonly rise: number;
  readonly top: WebGLRenderTarget;
  /** When that sun was first seen: it has rested once it has stood `REST_AFTER` since. */
  readonly sinceMs: number;
}

/** Whether the top last worked is this pass's, for this sun. */
const worksFor = (last: Worked | null, bake: Bake, way: ReturnType<typeof sunWayOf>) =>
  last !== null &&
  last.bake === bake &&
  last.east === way.east &&
  last.north === way.north &&
  last.rise === way.rise;

/**
 * The shade's top for this sun, worked now where it is not yet: at once at the field's cells for a
 * sun that moves, once more finer for one that has rested. Called from the frame alone.
 */
function workedTop(
  gl: WebGLRenderer,
  bake: Bake,
  way: ReturnType<typeof sunWayOf>,
  worked: { current: Worked | null },
): WebGLRenderTarget {
  const nowMs = performance.now();
  const last = worksFor(worked.current, bake, way) ? worked.current : null;
  const sinceMs = last?.sinceMs ?? nowMs;
  const top = nowMs - sinceMs >= REST_AFTER ? bake.fine : bake.quick;
  if (last?.top === top) return top;
  bake.sunWay.value = [way.east, way.north, way.rise];
  const before = gl.getRenderTarget();
  gl.setRenderTarget(top);
  gl.render(bake.scene, bake.camera);
  gl.setRenderTarget(before);
  worked.current = { bake, ...way, top, sinceMs };
  return top;
}

/**
 * The whole site's shadows while the sun is shown (`T-M05-002`, part g, board G9, I4): the height
 * map itself casts — each building, wall and tree at the shape the scan reads, out to the shade
 * model's reach — and the drawn roofs cast their own from the model. The shade's top is worked on
 * the GPU for each sun (`BAKE_FRAGMENT`); the see-through catcher draws it on the picture, and
 * the model's materials read the same values, so one shadow crosses the ground, a wall and a top.
 */
export const StudioSiteShade = memo(function StudioSiteShade({
  shade,
  light,
  clear,
}: {
  /** The height map as what casts; `null` until the site's grids come. */
  shade: SceneShadeField | null;
  /** Where the sun's light comes from, and how deep its shade is. */
  light: SceneLightView;
  /** The picture's sharp ground: shade is drawn on the picture alone. `null` with no picture. */
  clear: ClearGround | null;
}) {
  const values = useContext(ScanShadeContext);
  const gl = useThree((state) => state.gl);
  const invalidate = useThree((state) => state.invalidate);
  // The shade's top is worked into a texture of half floats: a GPU that cannot draw into one
  // (none of the phones the studio runs on, by WebGL 2's own lists) shows no shade of the map.
  const able =
    gl.extensions.has('EXT_color_buffer_half_float') || gl.extensions.has('EXT_color_buffer_float');
  const bake = useMemo(() => (shade === null || !able ? null : bakeOf(shade)), [shade, able]);
  const worked = useRef<Worked | null>(null);
  // A new field is drawn at once: the scene draws on demand, and nothing else of it changed.
  useEffect(() => {
    invalidate();
    return () => bake?.dispose();
  }, [bake, invalidate]);
  // A context the device took back comes back with empty textures: the top is worked again.
  useEffect(() => {
    const canvas = gl.domElement;
    const again = () => {
      worked.current = null;
    };
    canvas.addEventListener('webglcontextrestored', again);
    return () => canvas.removeEventListener('webglcontextrestored', again);
  }, [gl]);
  // The map's shade is off once this leaves the scene: the model's materials light as before.
  useEffect(
    () => () => {
      if (values === null) return;
      values.hgSun.value.w = 0;
      values.hgShade.value = null;
      values.hgField.value = null;
    },
    [values],
  );
  const way = sunWayOf(light.toward);
  const deep = light.up ? light.shade : 0;
  useFrame(() => {
    if (values === null) return;
    if (shade === null || bake === null || deep === 0) {
      values.hgSun.value.w = 0;
      return;
    }
    const top = workedTop(gl, bake, way, worked);
    show(values, shade, bake, top, { rise: way.rise, deep });
    // The scene draws on demand: its frames go on until the sun has rested and the finer top is worked.
    if (top !== bake.fine) invalidate();
  });
  // three.js keeps a compiled shader by its key: the picture's ground is written into this one.
  const edge = clear === null ? 'none' : [clear.west, clear.south, clear.east, clear.north].join();
  const patch = useMemo(
    () => (values === null ? undefined : shadeOnPicture(values, edgeFade(clear))),
    [values, clear],
  );
  if (patch === undefined) return null;
  return (
    <mesh
      rotation-x={-Math.PI / 2}
      position-y={CATCHER_LIFT_M}
      receiveShadow
      customDepthMaterial={RECEIVE_ONLY_DEPTH}
      frustumCulled={false}
    >
      <planeGeometry args={[CATCHER_REACH_M * 2, CATCHER_REACH_M * 2]} />
      <PictureShadeMaterial
        key={edge}
        onBeforeCompile={patch}
        customProgramCacheKey={() => `site-shade:${edge}`}
      />
    </mesh>
  );
});
