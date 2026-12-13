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

/** The ticks on the track, each with its place in percent; a tick off the track is left out. */
export function ticksOnTrack<Tick extends { readonly value: number }>(
  ticks: readonly Tick[] | undefined,
  min: number,
  max: number,
): { readonly tick: Tick; readonly percent: number }[] {
  return (ticks ?? [])
    .filter((tick) => tick.value >= min && tick.value <= max)
    .map((tick) => ({ tick, percent: fillPercent(tick.value, min, max) }));
}
