import { type GroundPoint, savedPoint } from './ground';
import { tiltOf } from './panel-lay';
import type { KnownHold, RowDraft } from './panel-layout';
import type { OfferWork } from './panel-offers';
import { lowsOn, type RoofAsk, turnOn } from './panel-offers-ask';
import { liesIn, meetsShape } from './panel-quads';
import type { PanelRoom, RoofRooms } from './panel-room';
import { panelSizeOf, rowCorners, rowLayOf } from './panel-rows';
import { sunSidesOn } from './panel-sun-side';
import type { PanelKind } from './panels';

/** *Add one panel* (`T-M05-004`): one alone where no two fit, as near the place pressed as it goes. */

/** How far from the place it is looked for, and in which steps, in metres. */
const ROUND_M = 1.2;
const STEP_M = 0.1;

/** The steps round a place, the nearest first. */
const STEPS: readonly GroundPoint[] = (() => {
  const most = Math.round(ROUND_M / STEP_M);
  const line = Array.from({ length: 2 * most + 1 }, (_, i) => (i - most) * STEP_M);
  return line
    .flatMap((east) => line.map((north) => ({ east, north })))
    .sort((a, b) => Math.hypot(a.east, a.north) - Math.hypot(b.east, b.north));
})();

export function oneAlone(
  read: {
    readonly work: OfferWork;
    readonly asked: { readonly at: GroundPoint; readonly kind: PanelKind; readonly ask: RoofAsk };
    readonly rooms: RoofRooms;
    readonly room: PanelRoom;
    readonly hold: KnownHold;
  },
  taken: readonly (readonly GroundPoint[])[],
): RowDraft | null {
  const { work, asked, rooms, room, hold } = read;
  const { panel } = work.input;
  const { at, kind, ask } = asked;
  const flatOn = hold === 'flat_on';
  const lie = ask.lie === 'east_west' ? 'house' : ask.lie;
  const row = {
    ...{ on: room.on, kind: kind.id, form: 'row' as const, hold, across: 1, up: 1, out: [] },
    turnDeg: turnOn(work.input, room, lie, flatOn),
    tilt: { degrees: tiltOf({ flatOn, lie, facts: panel }), setBy: 'system' as const },
    low: { metres: Math.min(...lowsOn(work.input, rooms, ask, hold)), setBy: 'system' as const },
    gap: { metres: panel.gapM, setBy: 'system' as const },
    setBy: 'person' as const,
  };
  const sunSides = sunSidesOn(work, room, lie, flatOn);
  const ways = (['upright', 'sideways'] as const).flatMap((way) => {
    const size = panelSizeOf(kind.spec, way);
    if (size === null) return [];
    const lay = rowLayOf({ ...row, way }, size, room.ground);
    const shaded = sunSides(row.low.metres + lay.riseM).map(({ ring }) => ring);
    return [{ way, lay, off: [...taken, ...shaded] }];
  });
  for (const { east, north } of STEPS) {
    const place = savedPoint({ east: at.east + east, north: at.north + north });
    for (const { way, lay, off } of ways) {
      const corners = rowCorners({ at: place }, lay);
      if (liesIn(corners, room.usable) && !off.some((ring) => meetsShape(corners, ring)))
        return { ...row, way, at: place };
    }
  }
  return null;
}
