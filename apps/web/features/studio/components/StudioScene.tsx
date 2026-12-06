'use client';
import {
  type PlanShown,
  type SceneLightView,
  type StudioPicture,
  type StudioScreen,
  useSceneDetail,
} from '@heliogrid/data/react';
import type { GroundPoint, RoofScene, SceneMotion, StudioView, ZoomEnds } from '@heliogrid/domain';
import type { ThemePalette } from '@heliogrid/theme';
import { Canvas } from '@react-three/fiber';
import { type ReactNode, type RefObject, useMemo, useRef, useState } from 'react';
import { deviceHintsNow } from '../hooks/use-device-hints';
import type { SunSkyShown } from '../hooks/use-sun-sky';
import type { SceneFit } from './camera-poses';
import type { Reveal } from './camera-reveal';
import type { ObjectsInScene } from './objects-bar-note';
import { ObjectsFollower } from './objects-follower';
import type { RoofTopPicture } from './photo-reader';
import { StudioCameraRig, type StudioDrive } from './StudioCameraRig';
import { type LidarLayerShown, StudioLidarLayer } from './StudioLidarLayer';
import { type MatchCorner, StudioLineUpMarks } from './StudioLineUpMarks';
import { StudioObjects } from './StudioObjects';
import { StudioObjectsFlat } from './StudioObjectsFlat';
import { StudioPlanLines } from './StudioPlanLines';
import { type RoadMarkShown, StudioRoadMark } from './StudioRoadMark';
import { type RoofMarksHandle, type RoofRise, StudioRoofs } from './StudioRoofs';
import { StudioScaleTween } from './StudioScaleTween';
import { StudioGround } from './StudioSceneGround';
import { StudioSunLight, useShadowBox } from './StudioSceneLight';
import { SceneSun } from './StudioSceneSun';
import { StageColour, StudioSceneSky, stageColourOf } from './StudioSkyDome';
import { useSunPath } from './StudioSunSky';
import { ScanShadeContext, scanShadeValues } from './scan-shade';
import { SceneCannotStart } from './scene-cannot-start';
import { ContextKept } from './scene-context-kept';
import { FrameClock, PinFollower } from './scene-followers';
import {
  cameraRoomOf,
  type GroundShift,
  groundScaleOf,
  pictureComing,
  roofsOnSharpIn,
  roofsPictureComing,
  roofTopIn,
  sharpnessOf,
} from './scene-pictures';
import type { SceneScreen } from './scene-screen';

/** The camera before its first view is set: the rig flies it from here. */
const CAMERA_START = { near: 0.5, far: 3_000, position: [0, 60, 60] as [number, number, number] };

export interface StudioSceneProps {
  picture: StudioPicture;
  view: StudioView;
  /** The scene's light (`SceneLightView`): where it comes from, how strong, how warm. */
  light: SceneLightView;
  palette: ThemePalette;
  /** What stands on and round the roof (`T-M05-003`), and the picked thing's Sun label. */
  objects: ObjectsInScene;
  /** The room the bars take at the top and the foot, in CSS pixels: the view frames the rest. */
  free: { readonly top: number; readonly bottom: number };
  still: boolean;
  /** The view stays still as the bars change (drawing, Roofs, the picker) while `clear` is in sight. */
  heldView: StudioScreen['heldView'];
  /** The page's pin marker, which the scene keeps on the pin as the camera moves. */
  pinLabel: RefObject<HTMLElement | null>;
  /** What shows where the device cannot draw 3D. */
  fallback: ReactNode;
  /** Filled with what the page's own controls ask of the camera. */
  drive: RefObject<StudioDrive | null>;
  /** Told the view's turn from north up, in radians, each time it changes. */
  onTurn: (turn: number) => void;
  /** Told when the camera reaches or leaves a zoom limit. */
  onZoomEnds: (ends: ZoomEnds) => void;
  /** The 3D model of the roofs: the design's, or the preview of what is in hand. */
  roofScene: RoofScene;
  /** How the model moves into the last change. */
  roofMotion: (SceneMotion & { readonly id: number }) | null;
  /** How much the picture is stretched about the pin to its true size. */
  /** `null` until the design is read: its stored stretch then lands, never grown into. */
  pictureScale: number | null;
  /** The roofs' ground, which the view frames; `null` before a roof. */
  fit: SceneFit | null;
  /** What the camera frames: the roofs' `fit`, or the road view's frame of the house with its camera. */
  rigFit: SceneFit | null;
  /** A roof closed: the camera frames the roofs once for each new value. */
  frameOn: object | null;
  /** A roof just closed, kept in view by the smallest move (`camera-reveal.ts`). */
  reveal: Reveal | null;
  /** An arrow on the model is held: the camera holds still until it is let go. */
  arrowHeld: boolean;
  /** The height the roofs stand at now, shared with the page's marks. */
  rise: RoofRise;
  /** The page's marks on the roofs, told each frame where the model lands. */
  roofMarks: RefObject<RoofMarksHandle | null>;
  /** The plan over the ground (`T-M05-002d`), drawn in the top view alone; `null` with none. */
  plan: PlanShown | null;
  /** The street photo's camera on the design (part i), in the top view; `null` with no photo. */
  road: RoadMarkShown | null;
  /** Where a scene point lands on the screen: every mark on the model is placed through it. */
  screen: SceneScreen;
  /**
   * LiDAR (`T-M05-002g`): on, its scan (`null` until built) and the roofs' sunlight; the stage
   * goes dark and the flat picture steps aside for the scan.
   */
  lidar: LidarLayerShown;
  /** The time strip's sky and the day's path (part g); `null` while the bar is closed. */
  sunSky: SunSkyShown | null;
  /**
   * Line up the picture: the straight-down picture's move, laid at its true size (`null`: the
   * picture lies at its own place), and Compare's sky picture under it with the photo's share.
   */
  lineUp: {
    readonly shift: GroundShift | null;
    readonly under: StudioPicture | null;
    readonly see: number;
    /** A move made at once glides the photo; a drag, or reduced motion, lands at once. */
    readonly glide: boolean;
    /** Match a corner's marks: the photo's corner tapped, and the lines' corners to aim at. */
    readonly marks: {
      readonly photo: GroundPoint | null;
      readonly corners: readonly MatchCorner[];
    };
  };
}

/**
 * The studio's one canvas (`T-M05-002a`): the site's ground with its picture, the pin, the real sun
 * for the place and the hour, and a camera that flies between the top view, the 3D view and the
 * side views. It draws only when something changes, and as much detail as the device keeps smooth.
 */
export function StudioScene({
  picture,
  view,
  light,
  palette,
  objects,
  free,
  still,
  heldView,
  pinLabel,
  fallback,
  drive,
  onTurn,
  onZoomEnds,
  roofScene,
  roofMotion,
  pictureScale: readScale,
  fit,
  rigFit,
  frameOn,
  reveal,
  arrowHeld,
  rise,
  roofMarks,
  plan,
  road,
  screen,
  lidar,
  sunSky,
  lineUp,
}: StudioSceneProps) {
  const [sharp, setSharp] = useState<RoofTopPicture | null>(null);
  const [around, setAround] = useState<RoofTopPicture | null>(null);
  const [ownTop, setOwnTop] = useState<RoofTopPicture | null>(null);
  const designScale = readScale ?? 1;
  const { shift } = lineUp;
  const pictureScale = groundScaleOf(shift, designScale);
  // One picture for the roofs while nothing about it changes: a new one rebuilds every roof.
  // A yes or no, so a roof moved on the sharp centre keeps the same picture and rebuilds nothing.
  const onSharp = roofsOnSharpIn(sharp, pictureScale, fit, shift);
  const roofTop = useMemo(
    () => roofTopIn(picture.kind, { sharp, around }, ownTop, pictureScale, onSharp, shift),
    [picture.kind, sharp, around, ownTop, pictureScale, onSharp, shift],
  );
  // The share of its new size the model stands at while the first length grows it: 1 at rest.
  const sizing = useRef(1);
  // A weak device draws less detail and the same numbers (G034).
  const detail = useSceneDetail(deviceHintsNow());
  const { look } = detail;
  // LiDAR's dark stage, in every mode (owner ruling 2026-11-26): the scan reads against it. While
  // the picture comes the stage is dark too, so the head's white marks read over it; out of the top
  // view the calm sky stands over the ground, and the far ground fades into its horizon.
  const waiting = pictureComing(picture.kind, sharp, ownTop) || picture.kind === 'waiting';
  const skyShown = view !== 'top' && !lidar.on;
  // The sky by the hour while the sun shows (R17); the calm sky every other 3D view shares.
  const daySky = sunSky?.now.sky ?? null;
  const stage = useMemo(
    () => stageColourOf(palette, lidar.on || waiting, view === 'top', daySky),
    [palette, lidar.on, waiting, view, daySky],
  );
  // The colour the stage is made with; from then on it is set in place.
  const [stageStart] = useState(stage);
  const sunPath = useSunPath(fit, sunSky);
  // The same room while the picture, its stretch and the scan's ground stay.
  const scanGround = lidar.ground;
  const sharpness = useMemo(() => sharpnessOf(picture, pictureScale), [picture, pictureScale]);
  // The height map's shade, as every material of this scene reads it: one set for the canvas.
  const scanShade = useMemo(scanShadeValues, []);
  const clear = useMemo(
    () => cameraRoomOf(scanGround, picture, pictureScale),
    [scanGround, picture, pictureScale],
  );
  const shadowRoom = useShadowBox(roofScene, designScale, scanGround);
  // The words for a 3D that cannot start are in the page only until it starts: a screen reader
  // never reads them over a running map.
  const [started, setStarted] = useState(false);
  return (
    <SceneCannotStart fallback={fallback}>
      <Canvas
        onCreated={() => setStarted(true)}
        frameloop="demand"
        // Soft edges are variance shadows: on the iOS simulator's web view (iOS 26.5), three.js's
        // 'soft' depth-comparison read drew dark squares turning with the sun across LiDAR's scan;
        // a variance map read right there and on Chrome. A mesh that only receives shade casts
        // none (`RECEIVE_ONLY_DEPTH`), since a variance map draws receivers too.
        shadows={look.softShadows ? 'variance' : 'basic'}
        dpr={[1, look.maxPixelRatio]}
        camera={CAMERA_START}
        fallback={started ? null : fallback}
        data-scene-detail={detail.detail}
      >
        <ContextKept />
        <FrameClock onFrame={detail.frameDrawn} judging={lidar.compare === null} />
        {/* The stage's colour is set in place on these two (`StageColour`), never by a new one. */}
        <color attach="background" args={[stageStart]} />
        {/* The far ground fades into the page; the camera rig sets how far, from its own distance. */}
        <fog attach="fog" args={[stageStart, CAMERA_START.far, CAMERA_START.far]} />
        <StageColour colour={stage} />
        <ScanShadeContext value={scanShade}>
          <StudioSunLight
            key={look.shadowMapPx}
            light={light}
            palette={palette}
            shadowMapPx={look.shadowMapPx}
            room={shadowRoom}
            sunOpen={sunSky !== null}
            lidar={lidar.on}
          />
          <StudioSceneSky shown={skyShown} sky={daySky} palette={palette} />
          <SceneSun
            sunSky={sunSky}
            light={light}
            path={sunPath}
            free={free}
            clear={clear}
            palette={palette}
            scanShown={lidar.scan !== null}
          />
          <StudioScaleTween scale={readScale} still={still} factor={sizing}>
            <StudioGround
              picture={picture}
              pictureScale={pictureScale}
              palette={palette}
              hidden={scanGround !== null}
              dim={lidar.on}
              onSharp={setSharp}
              onAround={setAround}
              onOwnTop={setOwnTop}
              shift={shift}
              under={lineUp.under}
              see={lineUp.see}
              underScale={designScale}
              glide={lineUp.glide}
            />
            {plan !== null && view === 'top' ? (
              <StudioPlanLines
                plan={plan}
                ink={picture.kind === 'none' ? palette['text-primary'] : palette['scene-mark']}
                halo={picture.kind === 'none' ? null : palette['scene-shade']}
                glow={palette['scene-line']}
              />
            ) : null}
            <PinFollower label={pinLabel} screen={screen} />
            <StudioRoofs
              scene={roofScene}
              view={view}
              still={still}
              palette={palette}
              top={roofTop}
              pictureComing={roofsPictureComing(picture, { sharp, around }, ownTop, onSharp)}
              rise={rise}
              sizing={sizing}
              marks={roofMarks}
              screen={screen}
              motion={roofMotion}
            />
            {objects.flat ? (
              <StudioObjectsFlat objects={objects} palette={palette} />
            ) : (
              <StudioObjects
                things={objects.shown}
                palette={palette}
                sunLabel={objects.sunLabel}
                lengths={objects.lengths}
                openLength={objects.openLength}
                guides={objects.guides}
                guidesUpM={objects.guidesUpM}
                measure={objects.measure}
              />
            )}
            <ObjectsFollower nodes={objects.nodes} objects={objects} screen={screen} free={free} />
            <StudioLineUpMarks {...lineUp.marks} />
            {/* In the top view and the 3D view alike (board frames 2 and 21): the road view lives in both. */}
            {road === null ? null : <StudioRoadMark road={road} screen={screen} />}
          </StudioScaleTween>
          <StudioLidarLayer
            {...lidar}
            screen={screen}
            palette={palette}
            seeThrough={look.seeThroughScan}
          />
          <StudioCameraRig
            view={view}
            free={free}
            still={still}
            heldView={heldView}
            clear={clear}
            sharpness={sharpness}
            drive={drive}
            onTurn={onTurn}
            onZoomEnds={onZoomEnds}
            fit={rigFit}
            frameOn={frameOn}
            reveal={reveal}
            arrowHeld={arrowHeld}
            lidar={lidar.on}
            sun={sunPath.frame}
          />
        </ScanShadeContext>
      </Canvas>
    </SceneCannotStart>
  );
}
