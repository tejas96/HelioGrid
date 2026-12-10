'use client';
import type { StudioPicture } from '@heliogrid/data/react';
import type { ThemePalette } from '@heliogrid/theme';
import { Grid } from '@react-three/drei';
import { memo } from 'react';
import { groundSide } from './camera-limits';
import { useGroundTinted } from './ground-tint';
import type { RoofTopPicture } from './photo-reader';
import type { GroundPicture } from './StudioGroundLayer';
import { StudioGroundShift } from './StudioGroundShift';
import { StudioOwnGround } from './StudioOwnGround';
import { StudioPictureGround } from './StudioPictureGround';

/** Compare's sky picture lays no roof top: the roofs wear the photo over it. */
const NO_TOP = () => undefined;

/** How high the grid lies over the ground, so the two never fight. */
const GRID_LIFT_M = 0.02;

/**
 * The scene's ground (`T-M05-002a`): the sky picture, stretched about the pin by the first true
 * length, or plain ground; your own picture laid on it; and the grid where no picture is the
 * ground. LiDAR's scan takes its place (`T-M05-002g`): it hides, still loaded, so the roofs keep
 * the picture their tops wear.
 */
/** How bright the picture is drawn while LiDAR's scan is on its way: dim, as the scan's ground. */
const WAITING_LIGHT = 0.42;

export const StudioGround = memo(function StudioGround({
  picture,
  pictureScale,
  palette,
  hidden,
  dim = false,
  onSharp,
  onAround,
  onOwnTop,
  shift,
  under,
  see,
  underScale,
  glide,
}: {
  /** A move made at once glides the photo there; a drag, or reduced motion, lands at once. */
  glide: boolean;
  picture: StudioPicture;
  pictureScale: number;
  /**
   * The straight-down picture moved by the line-up, east and north, at its true size; `null`: the
   * picture lies at its own place.
   */
  shift: { readonly east: number; readonly north: number } | null;
  /** Compare: the sky picture the roofs were drawn on, under the photo; `null` with none. */
  under: StudioPicture | null;
  /** How much of the photo shows over it: 1 the photo alone. */
  see: number;
  /** The design's own stretch, which the sky picture under the photo keeps. */
  underScale: number;
  palette: ThemePalette;
  hidden: boolean;
  /** LiDAR on, its scan on its way: the picture stays, dim on the dark stage (L12). */
  dim?: boolean;
  onSharp: (picture: GroundPicture | null) => void;
  onAround: (picture: GroundPicture | null) => void;
  onOwnTop: (top: RoofTopPicture | null) => void;
}) {
  // The bare ground takes the hour's tint as a picture does (`GroundTint`).
  const bare = useGroundTinted(palette['canvas-sunken']);
  return (
    <group visible={!hidden}>
      {picture.kind === 'sky' ? (
        // The first true length stretches the picture about the pin with every roof on it; the
        // straight-down picture, true already, is moved by the line-up instead.
        <StudioGroundShift shift={shift} glide={glide}>
          <group scale={[pictureScale, 1, pictureScale]}>
            <StudioPictureGround
              pieces={picture.laid.pieces}
              around={picture.laid.around}
              strip={picture.laid.creditStrip}
              page={palette.canvas}
              onSharp={onSharp}
              onAround={onAround}
              opacity={under === null ? 1 : see}
              light={dim ? WAITING_LIGHT : 1}
            />
          </group>
        </StudioGroundShift>
      ) : (
        <mesh rotation-x={-Math.PI / 2}>
          <planeGeometry args={[groundSide(), groundSide()]} />
          <meshBasicMaterial ref={bare} toneMapped={false} />
        </mesh>
      )}
      {under?.kind === 'sky' ? (
        // Compare: the sky picture under the photo, which tells the roofs nothing of its own.
        <group scale={[underScale, 1, underScale]}>
          <StudioPictureGround
            pieces={under.laid.pieces}
            around={under.laid.around}
            strip={under.laid.creditStrip}
            page={palette.canvas}
            onSharp={NO_TOP}
            onAround={NO_TOP}
            under
          />
        </group>
      ) : null}
      {picture.kind === 'own' ? (
        <StudioOwnGround picture={picture} plaster={palette['scene-wall']} onTop={onOwnTop} />
      ) : null}
      {/* No picture: the grid is the ground. Your own picture lies on it, and it shows round it. */}
      {picture.kind === 'none' || picture.kind === 'own' ? (
        <Grid
          position={[0, GRID_LIFT_M, 0]}
          cellSize={1}
          sectionSize={5}
          cellThickness={0.6}
          sectionThickness={1}
          cellColor={palette['line-soft']}
          sectionColor={palette['line-strong']}
          fadeDistance={160}
          fadeStrength={1.5}
          infiniteGrid
        />
      ) : null}
    </group>
  );
});
