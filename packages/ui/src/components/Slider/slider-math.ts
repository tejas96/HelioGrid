import type { SliderNudge } from './Slider.types';

/**
 * Snap to the step, keeping the step's own decimal precision — 0.1 steps must not accumulate
 * float dust into "1.7000000000000002" on a value a surveyor reads.
 */
export function roundToStep(value: number, step: number): number {
  const decimals = (String(step).split('.')[1] ?? '').length;
  return Number((Math.round(value / step) * step).toFixed(decimals));
}

/** Snap, then hold inside the permitted range. */
export function clampToRange(value: number, min: number, max: number, step: number): number {
  return Math.min(max, Math.max(min, roundToStep(value, step)));
}

/**
 * The value under a point of the track: `start` and `length` are the track's, `inset` how far the
 * knob's centre stands from each end at the ends of the range (its half width; none where the
 * knob may reach the edge). Past either end it holds at that end.
 */
export function valueAtPoint(
  point: number,
  start: number,
  length: number,
  inset: number,
  range: { readonly min: number; readonly max: number; readonly step: number },
): number {
  const { min, max, step } = range;
  const span = length - 2 * inset;
  const share = span <= 0 ? 0 : Math.max(0, Math.min(1, (point - start - inset) / span));
  return clampToRange(min + share * (max - min), min, max, step);
}

/** How much of the track is filled, 0–100. A degenerate range reads as empty, never as NaN. */
export function fillPercent(value: number, min: number, max: number): number {
  const span = max - min;
  const raw = ((value - min) / (span === 0 ? 1 : span)) * 100;
  return Number.isFinite(raw) ? Math.max(0, Math.min(100, raw)) : 0;
}

/** The words beside the label — the formatter wins, else the value with its unit. */
export function formatValue(
  value: number,
  unit: string | undefined,
  format: ((value: number) => string) | undefined,
): string {
  if (format !== undefined) {
    return format(value);
  }
  return unit === undefined ? String(value) : `${value} ${unit}`;
}

/** One step from `value` in `direction` (−1 or +1), snapped and held inside the range. */
function nudged(value: number, direction: number, min: number, max: number, step: number): number {
  return clampToRange(value + direction * step, min, max, step);
}

/** A stepper is off when the slider is, or when the value already sits at its end of the range. */
export function stepperOff(
  direction: -1 | 1,
  value: number,
  min: number,
  max: number,
  disabled: boolean,
): boolean {
  return disabled || (direction < 0 ? value <= min : value >= max);
}

/** Where the system's mark sits on the track, as a share in percent; `null` with none, or off it. */
export function markPercent(mark: number | undefined, min: number, max: number): number | null {
  if (mark === undefined || mark < min || mark > max) return null;
  return fillPercent(mark, min, max);
}

/** Within half a step a value stands on a tick. */
const ON_TICK = 0.5;

/**
 * − or + where the track has named ticks: the next tick beyond the value that way; `null` past
 * the last, so the stepper rests.
 */
function tickNudged(
  value: number,
  direction: number,
  ticks: readonly { readonly value: number }[],
  step: number,
): number | null {
  const near = step * ON_TICK;
  const values = ticks.map((tick) => tick.value).sort((a, b) => a - b);
  const next =
    direction > 0
      ? values.find((tick) => tick > value + near)
      : values.reverse().find((tick) => tick < value - near);
  return next ?? null;
}

/**
 * Where − or + takes the value: to the next tick where the track has them and `nudge` follows them,
 * else by one step; `null` past the last tick.
 */
export function stepped(
  value: number,
  direction: -1 | 1,
  track: {
    readonly ticks: readonly { readonly value: number }[] | undefined;
    readonly nudge: SliderNudge;
    readonly min: number;
    readonly max: number;
    readonly step: number;
  },
): number | null {
  const { ticks, nudge, min, max, step } = track;
  if (nudge === 'step' || ticks === undefined || ticks.length === 0) {
    return nudged(value, direction, min, max, step);
  }
  return tickNudged(value, direction, ticks, step);
}

/** Half the knob's width (`Slider.css`, the thumb's 22px): its centre's inset at either end. */
export const KNOB_HALF_PX = 11;

/**
 * Where the knob's middle stands for a share of the range, `percent`, along a row: its half width in
 * from either end, so `fixed` pixels plus `share` of the row's length. A tick, its word and the mark
 * stand there too.
 */
export function knobCentre(percent: number): { readonly fixed: number; readonly share: number } {
  const share = percent / 100;
  return { fixed: KNOB_HALF_PX * (1 - 2 * share), share };
}

/** The knob's middle as a CSS length, for a part laid inside the track's row. */
export function underKnob(percent: number): string {
  const { fixed, share } = knobCentre(percent);
  return `calc(${fixed}px + ${share * 100}%)`;
}

/** A tick on the track, with its place in percent. */
export interface TickOnTrack<Tick> {
  readonly tick: Tick;
  readonly percent: number;
}

/** The ticks on the track, each with its place in percent; a tick off the track is left out. */
export function ticksOnTrack<Tick extends { readonly value: number }>(
  ticks: readonly Tick[] | undefined,
  min: number,
  max: number,
): TickOnTrack<Tick>[] {
  return (ticks ?? [])
    .filter((tick) => tick.value >= min && tick.value <= max)
    .map((tick) => ({ tick, percent: fillPercent(tick.value, min, max) }));
}

/**
 * Where each tick's word starts on its row, so none touches another or leaves the row: each centred
 * under its tick where it can; words that would touch move apart as one group, centred where their
 * ticks are, `gap` kept between two, and the group kept inside the row. `centres` and `widths` in the
 * ticks' order along the track; a group wider than the row starts at the row's start and runs past
 * its end, still with no two words touching.
 */
export function wordsApart(
  centres: readonly number[],
  widths: readonly number[],
  row: number,
  gap: number,
): number[] {
  /**
   * Words side by side from `first`: `shift` sums, over its words, the group start that puts each at its
   * own place; `shift / count` is the start they want on average.
   */
  interface Group {
    readonly first: number;
    readonly count: number;
    readonly wide: number;
    readonly shift: number;
  }
  const wide = (i: number) => widths[i] ?? 0;
  const startOf = ({ count, wide: w, shift }: Group) =>
    Math.max(0, Math.min(shift / count, row - w));
  const groups: Group[] = [];
  centres.forEach((centre, i) => {
    let group: Group = { first: i, count: 1, wide: wide(i), shift: centre - wide(i) / 2 };
    for (let before = groups.at(-1); before !== undefined; before = groups.at(-1)) {
      if (startOf(before) + before.wide + gap <= startOf(group)) break;
      groups.pop();
      // Each word of the later group sits that much farther along inside the joined one.
      const along = before.wide + gap;
      group = {
        first: before.first,
        count: before.count + group.count,
        wide: along + group.wide,
        shift: before.shift + group.shift - along * group.count,
      };
    }
    groups.push(group);
  });
  const lefts: number[] = [];
  for (const group of groups) {
    let at = startOf(group);
    for (let i = group.first; i < group.first + group.count; i++) {
      lefts.push(at);
      at += wide(i) + gap;
    }
  }
  return lefts;
}
