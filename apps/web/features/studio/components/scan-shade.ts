import type { SceneShadeField } from '@heliogrid/data/react';
import { createContext } from 'react';
import {
  ClampToEdgeWrapping,
  DataTexture,
  DataUtils,
  FloatType,
  HalfFloatType,
  LinearFilter,
  NearestFilter,
  RedFormat,
  RGBAFormat,
  ShaderChunk,
  type Texture,
  Vector2,
  Vector4,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import { CAUGHT_AT, SCAN_LIGHT } from './scan-shade-glsl';

/**
 * The height map's shade as every material of the 3D scene reads it (`T-M05-002`, part g, I4): one
 * set of values, filled by `StudioSiteShade` while the sun's shade is shown, read by the picture's
 * catcher and by the drawn roofs' tops and walls. Off (`hgSun.w` 0) it lights everything.
 */
export interface ScanShadeValues {
  readonly hgShade: { value: Texture | null };
  readonly hgShadeSize: { value: Vector2 };
  /** A spot of the baked shade, in metres a side. */
  readonly hgShadeStep: { value: number };
  readonly hgField: { value: Texture | null };
  /** The field's west and south, and one over its width and its depth. */
  readonly hgFrame: { value: Vector4 };
  /** The sun's rise, its height as an angle, the field's lowest, how deep the shade is drawn. */
  readonly hgSun: { value: Vector4 };
  /** One over the sun's whole width in the sky. */
  readonly hgPerSun: { value: number };
  /** Shade on the picture is caught this far over the map. */
  readonly hgOver: { value: number };
}

export function scanShadeValues(): ScanShadeValues {
  return {
    hgShade: { value: null },
    hgShadeSize: { value: new Vector2(1, 1) },
    hgShadeStep: { value: 1 },
    hgField: { value: null },
    hgFrame: { value: new Vector4(0, 0, 1, 1) },
    hgSun: { value: new Vector4(1, 0, 0, 0) },
    hgPerSun: { value: 1 },
    hgOver: { value: 0 },
  };
}

export const ScanShadeContext = createContext<ScanShadeValues | null>(null);

type Shader = WebGLProgramParametersWithUniforms;

const WORLD_VARYING = 'varying vec3 hgWorld;';
const WORLD_SET = 'hgWorld = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;';
const SUN_INFO = 'getDirectionalLightInfo( directionalLight, directLight );';
const SHADE_DRAWN = 'gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );';

/**
 * A piece of three.js's own shader text put in place of another. The text is three.js's, so a new
 * version of it may word it otherwise: a piece not found stops here, never draws a scene with its
 * shade quietly gone.
 */
function swapped(text: string, find: string, put: string): string {
  if (!text.includes(find)) throw new Error(`scan shade: three.js no longer has "${find}"`);
  return text.replace(find, put);
}

/** Every material that reads the shade knows where in the scene each spot of it is drawn. */
function withWorld(shader: Shader, values: ScanShadeValues, pars: string) {
  Object.assign(shader.uniforms, values);
  const common = '#include <common>';
  const project = '#include <project_vertex>';
  shader.vertexShader = swapped(
    swapped(shader.vertexShader, common, `${common}\n${WORLD_VARYING}`),
    project,
    `${project}\n${WORLD_SET}`,
  );
  shader.fragmentShader = swapped(
    shader.fragmentShader,
    common,
    `${common}\n${WORLD_VARYING}\n${pars}`,
  );
}

/** A lit material of the model — a wall, a dressed top: the sun's light on it is cut by the map's shade. */
export function litUnderScan(values: ScanShadeValues) {
  return (shader: Shader) => {
    withWorld(shader, values, SCAN_LIGHT);
    shader.fragmentShader = swapped(
      shader.fragmentShader,
      '#include <lights_fragment_begin>',
      swapped(
        ShaderChunk.lights_fragment_begin,
        SUN_INFO,
        `${SUN_INFO}\ndirectLight.color *= hgScanLight( hgWorld );`,
      ),
    );
  };
}

/** A shade-only material where it stands — a drawn top that wears the photo: the map's shade with the model's. */
export function shadeUnderScan(values: ScanShadeValues) {
  return (shader: Shader) => {
    withWorld(shader, values, SCAN_LIGHT);
    shader.fragmentShader = swapped(
      shader.fragmentShader,
      SHADE_DRAWN,
      'gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() * hgScanLight( hgWorld ) ) );',
    );
  };
}

/**
 * The shade-only material flat on the picture: the picture is a view straight down, so each spot
 * of it catches shade — the map's and the model's — where the map stands there, never on the
 * ground under a top it shows. `after` is drawn code that ends the colour (the picture's edge).
 */
export function shadeOnPicture(values: ScanShadeValues, after: string) {
  return (shader: Shader) => {
    withWorld(shader, values, `${SCAN_LIGHT}\n${CAUGHT_AT}`);
    const caught = swapped(
      ShaderChunk.shadowmask_pars_fragment,
      'vDirectionalShadowCoord[ i ]',
      '( directionalShadowMatrix[ i ] * hgCaught )',
    );
    const drawn = `vec2 hgCatch = hgCatchAt( hgWorld );
  hgCaught = vec4( hgWorld.x, hgCatch.y, hgWorld.z, 1.0 );
  float hgLit = getShadowMask() * hgScanLight( vec3( hgWorld.x, hgCatch.x + hgOver, hgWorld.z ) );
  gl_FragColor = vec4( color, opacity * ( 1.0 - hgLit ) );
  ${after}`;
    shader.fragmentShader = swapped(
      swapped(shader.fragmentShader, '#include <shadowmask_pars_fragment>', caught),
      SHADE_DRAWN,
      drawn,
    );
  };
}

/** A cell's values in the field's texture: what casts, where the map's shade is caught, where the model's is; one spare. */
const PER_CELL = 4;

/**
 * The field as the GPU reads it, each height less the field's lowest: what casts, where the map's
 * shade is caught, and where the drawn roofs' own shade is.
 */
export function fieldTexture({ field }: SceneShadeField): DataTexture {
  const cells = field.cols * field.rows;
  const data = new Uint16Array(cells * PER_CELL);
  for (let i = 0; i < cells; i += 1) {
    const at = i * PER_CELL;
    data[at] = DataUtils.toHalfFloat((field.casts[i] as number) - field.lowM);
    data[at + 1] = DataUtils.toHalfFloat((field.stands[i] as number) - field.lowM);
    data[at + 2] = DataUtils.toHalfFloat((field.feet[i] as number) - field.lowM);
  }
  const made = new DataTexture(data, field.cols, field.rows, RGBAFormat, HalfFloatType);
  made.minFilter = LinearFilter;
  made.magFilter = LinearFilter;
  made.wrapS = ClampToEdgeWrapping;
  made.wrapT = ClampToEdgeWrapping;
  made.needsUpdate = true;
  return made;
}

/**
 * The highest the field stands round each block of its cells (domain's `shadeHighestOf`), less the
 * field's lowest: the march reads it at a stretch's middle and passes a stretch that cannot shade.
 */
export function highestTexture({ field, highest }: SceneShadeField): DataTexture {
  const data = new Float32Array(highest.heights.length);
  for (let i = 0; i < data.length; i += 1) data[i] = (highest.heights[i] as number) - field.lowM;
  const made = new DataTexture(data, highest.cols, highest.rows, RedFormat, FloatType);
  made.minFilter = NearestFilter;
  made.magFilter = NearestFilter;
  made.wrapS = ClampToEdgeWrapping;
  made.wrapT = ClampToEdgeWrapping;
  made.needsUpdate = true;
  return made;
}
