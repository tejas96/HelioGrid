import type { GroundPoint } from './ground';
import { between, cornerAfter } from './roof-shape';

const toCm = (metres: number) => Math.round(metres * 100) / 100;
/** A moved end's choices: the centimetre it rounds to first, then the eight round it. */
const NUDGES_M = [0, -0.01, 0.01];

/**
 * The roof's corners kept to the centimetre, as the wire keeps them (E032), so a length set reads
 * as set after a save and a load: each moved end of the set edge takes, of the centimetres round
 * it, the one that keeps the edge closest to its length.
 */
export function edgeToCentimetre(
  before: readonly GroundPoint[],
  corners: readonly GroundPoint[],
  edge: number,
  metres: number,
): GroundPoint[] {
  const rounded = corners.map((c) => ({ east: toCm(c.east), north: toCm(c.north) }));
  const moved = [edge, (edge + 1) % corners.length].filter(
    (i) => before[i]?.east !== corners[i]?.east || before[i]?.north !== corners[i]?.north,
  );
  let options: GroundPoint[][] = [rounded];
  for (const i of moved) {
    const at = rounded[i] as GroundPoint;
    options = options.flatMap((option) =>
      NUDGES_M.flatMap((east) =>
        NUDGES_M.map((north) =>
          option.map((c, k) =>
            k === i ? { east: toCm(at.east + east), north: toCm(at.north + north) } : c,
          ),
        ),
      ),
    );
  }
  const off = (option: readonly GroundPoint[]) =>
    Math.abs(between(option[edge] as GroundPoint, cornerAfter(option, edge)) - metres);
  // The first of the closest: no nudge where none is needed.
  return options.reduce((best, option) => (off(option) < off(best) - 1e-9 ? option : best));
}
