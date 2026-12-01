import type { StudioScreen } from '@heliogrid/data/react';
import type { ThemePalette } from '@heliogrid/theme';
import { type RefObject, useCallback, useMemo, useRef } from 'react';
import { rampOf, SUN_KEY } from '../components/lidar-scan-look';
import type { ClearGround } from '../components/StudioCameraRig';
import { pinAnchorsOf } from '../components/StudioLidarPins';
import type { LidarLayerShown, LidarScanShown } from '../components/StudioLidarScan';
import type { SunlightRoof } from '../components/StudioSunlight';
import { useStreetTexture } from './use-street-texture';

/** No picked roof and no pin: one empty list, so a height that slides leaves LiDAR's layer be. */
const NONE: readonly never[] = [];

/**
 * The canvas's part in LiDAR (`T-M05-002g`): the scan as the scene shows it — `null` until its mesh
 * is built, or while LiDAR is off — the roofs' sunlight while Sunlight shows, and the view's turn
 * as the scene last told it, which LiDAR's arrows read so they move the way they point on the screen.
 */
export function useCanvasLidar(
  studio: StudioScreen,
  palette: ThemePalette,
  /** The page's holder of LiDAR's pins, which the scene places each frame. */
  pinsHolder: RefObject<HTMLDivElement | null>,
) {
  const { lidar, site } = studio;
  const { view, mesh } = lidar;
  const roofs = studio.shown?.roofs;
  const levels = studio.scene.levels;
  const cut = useMemo(() => (roofs ?? []).map((roof) => roof.corners), [roofs]);
  const shown = view.on && studio.view !== 'top';
  const { photo, lineUp } = lidar;
  const { look, sunlight: sunlightOn, seeThrough } = view;
  const key = site.key;
  // Sunlight on the street, as one texture the scan and the roofs both read (S2.6).
  const street = useStreetTexture(site.street);
  const scan = useMemo(
    (): LidarScanShown | null =>
      !shown || mesh === null
        ? null
        : {
            mesh,
            photo: photo?.[0] ?? null,
            look,
            sunlight: sunlightOn,
            seeThrough,
            lineUp,
            cut,
            key: key ?? { lowM: 0, highM: 1 },
            street,
            sunKey: site.sunlightKey,
          },
    [shown, mesh, photo, look, sunlightOn, seeThrough, lineUp, cut, key, street, site.sunlightKey],
  );
  const ramp = useMemo(() => rampOf(SUN_KEY.map((name) => palette[name])), [palette]);
  const sunRoofs = useMemo(
    (): SunlightRoof[] =>
      (roofs ?? []).map((roof, index) => ({
        topM: levels[index]?.topM ?? 0,
        corners: roof.corners,
      })),
    [roofs, levels],
  );
  const ground = useScanGround(mesh, lidar.lineUp);
  const turn = useRef(0);
  const turnOf = useCallback(() => turn.current, []);
  const noteTurn = useCallback((now: number) => {
    turn.current = now;
  }, []);
  const picked = useMemo(
    () =>
      lidar.picked.length === 0
        ? NONE
        : lidar.picked.flatMap((index) => {
            const corners = roofs?.[index]?.corners;
            const topM = levels[index]?.topM;
            return corners === undefined || topM === undefined ? [] : [{ corners, topM }];
          }),
    [lidar.picked, roofs, levels],
  );
  const { sunlightKey } = site;
  const lit = view.on && view.sunlight && street !== null && sunlightKey !== null;
  const shade = useMemo(
    () =>
      lit && street !== null && sunlightKey !== null
        ? { roofs: sunRoofs, street, ramp, sunKey: sunlightKey }
        : null,
    [lit, sunRoofs, street, ramp, sunlightKey],
  );
  const anchors = useMemo(
    () => (lidar.pins.length === 0 ? NONE : pinAnchorsOf(lidar.pins, levels)),
    [lidar.pins, levels],
  );
  // What the scene draws of LiDAR: the same object while nothing in it changes.
  const layer = useMemo(
    (): LidarLayerShown => ({
      on: shown,
      picked,
      scan,
      sunlight: shade,
      ground,
      pins: { holder: pinsHolder, anchors },
    }),
    [shown, picked, scan, shade, ground, pinsHolder, anchors],
  );
  return {
    layer,
    turnOf,
    /** Notes the view's turn as the scene tells it, for LiDAR's arrows. */
    noteTurn,
  };
}

const XYZ = 3;

/**
 * The ground the scan's mesh covers, moved by the map's line-up: the mesh is in scene space, x east
 * and z south, and lies where the line-up puts it.
 */
function useScanGround(
  mesh: StudioScreen['lidar']['mesh'],
  lineUp: { readonly east: number; readonly north: number },
): ClearGround | null {
  const box = useMemo(() => {
    if (mesh === null || mesh.positions.length < XYZ) return null;
    let west = Number.POSITIVE_INFINITY;
    let east = Number.NEGATIVE_INFINITY;
    let south = Number.POSITIVE_INFINITY;
    let north = Number.NEGATIVE_INFINITY;
    for (let i = 0; i < mesh.positions.length; i += XYZ) {
      const x = mesh.positions[i] ?? 0;
      const z = mesh.positions[i + 2] ?? 0;
      west = Math.min(west, x);
      east = Math.max(east, x);
      south = Math.min(south, -z);
      north = Math.max(north, -z);
    }
    return { west, east, south, north };
  }, [mesh]);
  return useMemo(
    () =>
      box === null
        ? null
        : {
            west: box.west + lineUp.east,
            east: box.east + lineUp.east,
            south: box.south + lineUp.north,
            north: box.north + lineUp.north,
          },
    [box, lineUp.east, lineUp.north],
  );
}
