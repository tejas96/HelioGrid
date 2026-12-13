import {
  filledCells,
  type GroundBox,
  type GroundPoint,
  LEVEL_GROUND,
  objectKindOf,
  objectPlanSize,
  objectsOf,
  type PanelKind,
  type PanelSize,
  panelCorners,
  panelSizeOf,
  type RoofScene,
  type RowDraft,
  type RowGround,
  ringBox,
  roofKindOf,
  rowCorners,
  rowLayOf,
  type SiteObject,
  type StudioDocument,
  standsOn,
} from '@heliogrid/domain';
import type { PanelPlan, Quad } from './panel-card-view';

/** The small pictures of the card (`T-M05-004`): the roofs from above, and the panels on them. */

/** Past this many panels a picture draws whole rows: no eye tells them apart, and it stays quick. */
const EACH_UP_TO = 400;
const DEGREES = 180;

/** A layout's rows with the surface each stands on. */
export interface RowsLaid {
  readonly rows: readonly RowDraft[];
  readonly groundOf: (row: RowDraft) => RowGround;
}

/** The panels of some rows from above: each panel, or each row where they are many. */
export function quadsOf(
  rows: readonly RowDraft[],
  groundOf: (row: RowDraft) => RowGround,
  spec: PanelKind['spec'],
): readonly Quad[] {
  const sizes = new Map<string, PanelSize | null>();
  const sizeOf = (way: string) => {
    if (!sizes.has(way)) sizes.set(way, panelSizeOf(spec, way));
    return sizes.get(way) ?? null;
  };
  const cells = rows.map(filledCells);
  const whole = cells.reduce((sum, each) => sum + each.length, 0) > EACH_UP_TO;
  return rows.flatMap((row, i): readonly Quad[] => {
    const size = sizeOf(row.way);
    if (size === null) return [];
    const lay = rowLayOf(row, size, groundOf(row) ?? LEVEL_GROUND);
    if (whole) return [rowCorners(row, lay)];
    return (cells[i] ?? []).map((cell) => panelCorners(row, lay, cell));
  });
}

/** A thing's footprint as a rectangle at its turn. */
function thingCorners(object: SiteObject): Quad {
  const { width, depth } = objectPlanSize({
    kind: objectKindOf(object.kind),
    width: object.width.metres,
    depth: object.depth.metres,
  });
  const turn = (object.turnDeg * Math.PI) / DEGREES;
  const [s, c] = [Math.sin(turn), Math.cos(turn)];
  return (
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const
  ).map(([a, b]): GroundPoint => {
    const [x, y] = [(a * width) / 2, (b * depth) / 2];
    return { east: object.at.east + x * c + y * s, north: object.at.north - x * s + y * c };
  });
}

/** The margin round the roofs, as a share of their size. */
const MARGIN = 0.04;

/** The roofs, their sides and what stands on them, from above. */
export function planOf(document: StudioDocument, scene: Pick<RoofScene, 'faces'>): PanelPlan {
  const roofs = document.roofs.filter((roof) => roofKindOf(roof) !== 'hole');
  const points = roofs.flatMap((roof) => roof.corners);
  const tight: GroundBox =
    points.length === 0 ? { west: 0, east: 1, south: 0, north: 1 } : ringBox(points);
  const margin = Math.max(tight.east - tight.west, tight.north - tight.south) * MARGIN;
  const on = new Set(roofs.map((roof) => roof.id));
  return {
    box: ringBox(
      [
        { east: tight.west, north: tight.south },
        { east: tight.east, north: tight.north },
      ],
      margin,
    ),
    roofs: roofs.map((roof) => ({
      corners: roof.corners,
      raised: standsOn(document, roof) !== null,
    })),
    faces: scene.faces.map((face) => face.corners),
    things: objectsOf(document)
      .filter((object) => object.on !== undefined && on.has(object.on))
      .map((object) => ({
        corners: thingCorners(object),
        opens: OPENS.has(objectKindOf(object.kind)),
      })),
  };
}

/** What opens to the sky is drawn light, as a lid in the roof; every other thing is drawn solid. */
const OPENS: ReadonlySet<string> = new Set(['roof_hatch', 'skylight']);
