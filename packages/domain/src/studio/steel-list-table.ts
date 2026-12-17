import { barKg, spotKg } from './steel-list';
import { barCodeOf, type SteelMade, type SteelRowMade } from './steel-maker';

/**
 * One table of the steel as its lists count it (`T-M05-005`): its kilos, each bar at its section's
 * weight and each small part at its own, as the whole steel's list counts them, so the rows' kilos and
 * the steel's are one sum; and the rails a frame lying on its roof takes, where it has no legs to count.
 */

/** The rails that lie on a roof: on its feet, under them, and short ones across two ribs. */
const LYING_RAILS: ReadonlySet<number> = new Set(
  (['roof_rail', 'under_rail', 'short_rail'] as const).map(barCodeOf),
);

/**
 * A table's kilos: its bars and its small parts. A roof's share is its own tables' kilos summed, then
 * rounded once, so another roof's tables never move it by a kilo.
 */
export function tableKgOf(made: SteelMade, row: SteelRowMade): number {
  let kg = 0;
  for (let i = row.bars[0]; i < row.bars[1]; i++) kg += barKg(made, i);
  for (let i = row.spots[0]; i < row.spots[1]; i++) kg += spotKg(made, i);
  return kg;
}

/**
 * Each table's kilos, whole, by its place in the answer: together they make the steel's own kilos
 * rounded once, as its bar says them, so the rows of a list add up to it. Each is rounded down, and
 * the kilos left go one each to the tables with the largest rest.
 */
export function tablesKgOf(made: SteelMade): number[] {
  const kg = made.rows.map((row) => tableKgOf(made, row));
  const whole = kg.map(Math.floor);
  const sum = (list: readonly number[]) => list.reduce((total, one) => total + one, 0);
  const left = Math.round(sum(kg)) - sum(whole);
  const rests = kg.map((one, i) => ({ i, rest: one - Math.floor(one) }));
  for (const { i } of rests.sort((a, b) => b.rest - a.rest).slice(0, left))
    whole[i] = (whole[i] ?? 0) + 1;
  return whole;
}

/** The rail pieces of a table that lies on its roof; 0 for a table on legs. */
export function tableRailsOf(made: SteelMade, row: SteelRowMade): number {
  let rails = 0;
  for (let i = row.bars[0]; i < row.bars[1]; i++) {
    if (LYING_RAILS.has(made.bars.kind[i] as number)) rails += 1;
  }
  return rails;
}
