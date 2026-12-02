'use client';
import type { SkyPicturePiece } from '@heliogrid/contracts';
import type { LidarMesh } from '@heliogrid/data/react';
import type { GroundPoint, LidarLook, SiteLineUp } from '@heliogrid/domain';
import type { ThemePalette } from '@heliogrid/theme';
import { Line } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { memo, useEffect, useMemo, useState } from 'react';
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
} from 'three';
import type { StreetTexture } from '../hooks/use-street-texture';
import type { ClearGround } from './camera-limits';
import { cutOf, roofsOf, scanMaterialOf, scanShadowOf, scanUniformsOf } from './lidar-scan-look';
import { LidarPinFollower } from './StudioLidarPins';
import { StudioSunlight } from './StudioSunlight';
import type { SceneScreen } from './scene-screen';

/** What LiDAR's scan shows (`T-M05-002g`). */
export interface LidarScanShown {
  readonly mesh: LidarMesh;
  /** The straight-down photo it wears; `null` until it is in. */
  readonly photo: SkyPicturePiece | null;
  /** Photo, Heights or Sunlight: Sunlight wears the Photo look with the year's sun on the roofs. */
  readonly look: LidarLook;
  /** Where the map is moved onto the picture: the scan moves with it. */
  readonly lineUp: SiteLineUp;
  /** The drawn roofs' outlines: the scan is left out under them. */
  readonly cut: readonly (readonly GroundPoint[])[];
  /** The Heights key's low and high, metres above the ground. */
  readonly key: { readonly lowM: number; readonly highM: number };
  /** Sunlight on the street as it fills in (S2.6); `null` until its first band. */
  readonly street: StreetTexture | null;
  /** Sunlight's key: the roofs' low and full sun, as shares; `null` until every roof cell is in. */
  readonly sunKey: { readonly low: number; readonly high: number } | null;
  /** The site data's building outlines, on the scan's own ground: Sunlight colours inside them. */
  readonly outlines: readonly (readonly GroundPoint[])[];
}

const XYZ = 3;
const ONE = 1;

function geometryOf(mesh: LidarMesh): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(mesh.positions, XYZ));
  geometry.setAttribute('normal', new BufferAttribute(mesh.normals, XYZ));
  geometry.setIndex(new BufferAttribute(mesh.indices, ONE));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

/** The photo's texture, loaded once for its image; `null` until it is drawn. */
function usePhoto(photo: SkyPicturePiece | null): Texture | null {
  const gl = useThree((three) => three.gl);
  const invalidate = useThree((three) => three.invalidate);
  const [texture, setTexture] = useState<Texture | null>(null);
  const image = photo?.image ?? null;
  useEffect(() => {
    if (image === null) return;
    let live = true;
    const loaded = new TextureLoader().load(image, () => {
      if (!live) return;
      setTexture(loaded);
      invalidate();
    });
    loaded.colorSpace = SRGBColorSpace;
    loaded.anisotropy = gl.capabilities.getMaxAnisotropy();
    return () => {
      live = false;
      loaded.dispose();
      setTexture(null);
    };
  }, [image, gl, invalidate]);
  return texture;
}

/**
 * LiDAR's scan in the studio's 3D view (`T-M05-002g`, step 5): Google's height map as one lit mesh,
 * the straight-down photo on its tops and the studio's plaster on its walls, Heights in the key's
 * colours, real shadows from the studio's own sun, fading into the dark stage, and left out under
 * the drawn roofs so the studio's own model stands clean among the scanned neighbours. It moves
 * with the map's line-up. Frames are drawn on demand: a change asks for one.
 */
export function StudioLidarScan({
  shown,
  palette,
}: {
  shown: LidarScanShown;
  palette: ThemePalette;
}) {
  const invalidate = useThree((three) => three.invalidate);
  const uniforms = useMemo(() => scanUniformsOf(palette), [palette]);
  const material = useMemo(() => scanMaterialOf(uniforms), [uniforms]);
  const shadow = useMemo(() => scanShadowOf(uniforms), [uniforms]);
  const geometry = useMemo(() => geometryOf(shown.mesh), [shown.mesh]);
  const cutCanvas = useMemo(() => document.createElement('canvas'), []);
  const cutTexture = useMemo(() => new CanvasTexture(cutCanvas), [cutCanvas]);
  const roofsCanvas = useMemo(() => document.createElement('canvas'), []);
  const roofsTexture = useMemo(() => new CanvasTexture(roofsCanvas), [roofsCanvas]);
  const photo = usePhoto(shown.photo);
  useEffect(
    () => () => {
      geometry.dispose();
    },
    [geometry],
  );
  useEffect(
    () => () => {
      material.dispose();
      shadow.dispose();
      cutTexture.dispose();
      roofsTexture.dispose();
      uniforms.uRamp.value.dispose();
      uniforms.uSunRamp.value.dispose();
    },
    [material, shadow, cutTexture, roofsTexture, uniforms],
  );

  // The cut covers the scan's own ground, where the drawn roofs stand in the world.
  const box = geometry.boundingBox;
  const { lineUp, cut } = shown;
  const cutKey = JSON.stringify(cut);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the cut is drawn again when an outline moves, by value
  useEffect(() => {
    if (box === null) return;
    const ground = {
      west: box.min.x + lineUp.east,
      east: box.max.x + lineUp.east,
      south: -box.max.z + lineUp.north,
      north: -box.min.z + lineUp.north,
    };
    cutOf(cut, ground, cutCanvas, palette['scene-mark']);
    cutTexture.needsUpdate = true;
    uniforms.uCut.value = cutTexture;
    uniforms.uCutBox.value.set(ground.west, ground.south, ground.east, ground.north);
    invalidate();
  }, [
    box,
    cutKey,
    lineUp.east,
    lineUp.north,
    cutCanvas,
    cutTexture,
    uniforms,
    invalidate,
    palette,
  ]);

  // The buildings' outlines on the scan's own ground: they never move with the line-up, the scan
  // and they move together.
  const { outlines } = shown;
  useEffect(() => {
    if (box === null) return;
    const ground = { west: box.min.x, east: box.max.x, south: -box.max.z, north: -box.min.z };
    roofsOf(outlines, ground, roofsCanvas, palette['scene-mark']);
    roofsTexture.needsUpdate = true;
    uniforms.uRoofs.value = roofsTexture;
    uniforms.uRoofBox.value.set(ground.west, ground.south, ground.east, ground.north);
    invalidate();
  }, [box, outlines, roofsCanvas, roofsTexture, uniforms, invalidate, palette]);

  const { look, key, street, sunKey } = shown;
  const { lift } = lineUp;
  const piece = shown.photo;
  useEffect(() => {
    // Sunlight colours once its key is in, every roof cell with it: nothing moves while they come.
    uniforms.uSunOn.value = look === 'sunlight' && sunKey !== null ? 1 : 0;
    uniforms.uStreet.value = street?.texture ?? null;
    uniforms.uStreetOn.value = street === null ? 0 : 1;
    if (street !== null) uniforms.uStreetBox.value.copy(street.box);
    if (sunKey !== null) uniforms.uSunKey.value.set(sunKey.low, sunKey.high);
    invalidate();
  }, [uniforms, look, street, sunKey, invalidate]);
  useEffect(() => {
    uniforms.uLook.value = look === 'heights' ? 1 : 0;
    // The pad lies at the model's ground, wherever the person lifted the map.
    uniforms.uFloor.value = -lift;
    uniforms.uKey.value.set(key.lowM, key.highM);
    uniforms.uPhoto.value = photo;
    uniforms.uPhotoOn.value = photo === null ? 0 : 1;
    if (piece !== null)
      uniforms.uPhotoBox.value.set(piece.west, piece.south, piece.east, piece.north);
    invalidate();
  }, [uniforms, look, key, photo, piece, lift, invalidate]);

  return (
    <group position={[lineUp.east, lineUp.lift, -lineUp.north]}>
      <mesh
        geometry={geometry}
        material={material}
        customDepthMaterial={shadow}
        castShadow
        receiveShadow
        renderOrder={2}
      />
    </group>
  );
}

/**
 * LiDAR in the scene (`T-M05-002g`): on, the stage goes dark and the flat picture steps aside for
 * the scan (`null` until built); the roofs' sunlight while Sunlight shows; the pins on the roofs.
 * Off, nothing of it shows: the scan is LiDAR's alone.
 */
export interface LidarLayerShown {
  readonly on: boolean;
  readonly scan: LidarScanShown | null;
  readonly sunlight: Parameters<typeof StudioSunlight>[0] | null;
  /** The pins on the drawn roofs, which the page draws and each frame places. */
  readonly pins: Omit<Parameters<typeof LidarPinFollower>[0], 'screen'>;
  /** The picked roofs' outlines at their tops: their roof lines stand thick. */
  readonly picked: readonly { readonly corners: readonly GroundPoint[]; readonly topM: number }[];
  /**
   * The ground the scan covers, where it lies now: the camera's room while LiDAR is on, as the sky
   * picture is its room otherwise; `null` until the scan is built.
   */
  readonly ground: ClearGround | null;
}

/** A picked roof's line stands this far over its top, and this wide in CSS pixels. */
const PICKED_LIFT_M = 0.08;
const PICKED_LINE_PX = 4;

export const StudioLidarLayer = memo(function StudioLidarLayer({
  on,
  scan,
  sunlight,
  pins,
  picked,
  screen,
  palette,
}: LidarLayerShown & { readonly screen: SceneScreen; readonly palette: ThemePalette }) {
  // The scan is drawn wherever the layer holds one; the stage, the sunlight and the pins are LiDAR's.
  const scanShown = scan === null ? null : <StudioLidarScan shown={scan} palette={palette} />;
  if (!on) return scanShown;
  return (
    <>
      {scanShown}
      {sunlight === null ? null : <StudioSunlight {...sunlight} />}
      <LidarPinFollower {...pins} screen={screen} />
      {picked.map(({ corners, topM }) => (
        <Line
          key={corners.map((c) => `${c.east},${c.north}`).join(';')}
          points={[...corners, corners[0] ?? { east: 0, north: 0 }].map(
            (c) => [c.east, topM + PICKED_LIFT_M, -c.north] as [number, number, number],
          )}
          color={palette['scene-line']}
          lineWidth={PICKED_LINE_PX}
        />
      ))}
    </>
  );
});
