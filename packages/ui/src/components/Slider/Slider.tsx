import type { TranslatedText } from '@heliogrid/contracts';
import type { CSSProperties, PointerEvent } from 'react';
import { useId, useRef } from 'react';
import { classNames } from '../../primitives/class-names';
import { useFocusRequest } from '../../primitives/use-focus-request';
import type { ShellGlyphName } from '../AppShell/AppShell.types';
import { ShellGlyph } from '../AppShell/ShellGlyph';
import { renderProvenance } from '../Provenance';
import type { SliderProps } from './Slider.types';
import {
  clampToRange,
  fillPercent,
  formatValue,
  markPercent,
  stepped,
  stepperOff,
  ticksOnTrack,
  valueAtPoint,
} from './slider-math';
import { useHeldValue } from './use-held-value';

interface WebSliderProps extends SliderProps {
  className?: string;
  style?: CSSProperties;
}

/** Half the knob's width (`Slider.css`, the thumb's 22px): its centre's inset at either end. */
const KNOB_HALF_PX = 11;

/** Where the knob's middle stands for a share of the range: a tick, its word and the mark stand there too. */
const underKnob = (percent: number) =>
  `calc(${KNOB_HALF_PX}px + (100% - ${2 * KNOB_HALF_PX}px) * ${percent / 100})`;

interface StepButtonProps {
  disabled: boolean;
  glyph: ShellGlyphName;
  label: TranslatedText;
  onPress: () => void;
}

/** A 44px minus/plus either side of the track. */
function StepButton({ disabled, glyph, label, onPress }: StepButtonProps) {
  return (
    <button
      className="hg-slider-step"
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onPress}
    >
      <ShellGlyph name={glyph} size="sm" tone="current" />
    </button>
  );
}

/**
 * Slider with stepper buttons. The step-wide law (MS3-27): a drag reports live via `onInput` and
 * commits exactly once via `onCommit`, so one drag is one undo entry. A component with a single
 * callback forces every studio screen to invent its own debounce, and they diverge.
 */
export function Slider({
  value = 0,
  onInput,
  onCommit,
  min = 0,
  max = 100,
  step = 1,
  label,
  labelSpokenOnly = false,
  unit,
  hint,
  words,
  mark,
  ticks,
  nudge = 'tick',
  format,
  steppers = true,
  disabled = false,
  focusRequest,
  provenance,
  density = 'expressive',
  id,
  className,
  style,
}: WebSliderProps) {
  const range = useRef<HTMLInputElement>(null);
  useFocusRequest(range, focusRequest);
  const autoId = useId();
  const sid = id ?? autoId;
  const held = useHeldValue(value);
  const percent = fillPercent(held.shown, min, max);
  const marked = markPercent(mark, min, max);
  const shown = formatValue(held.shown, unit, format);

  const live = (next: number) => {
    if (held.hold(next)) onInput?.(clampToRange(next, min, max, step));
  };
  const commit = (next: number) => {
    held.let();
    onCommit?.(clampToRange(next, min, max, step));
  };
  /* The track reads the pointer itself, from its first pixel. A native range waits until a finger
     has travelled the browser's touch slop (about 15px) before it moves, so the knob stood still
     under the finger, then jumped. The input keeps the keyboard, the focus and what is spoken. A
     mouse press jumps at once; a finger moves the value from its first move, or on a tap's lift, so
     a touch the browser takes back for a scroll has asked nothing of the caller. */
  const pressed = useRef<{
    readonly pointer: number;
    readonly x: number;
    readonly y: number;
    moved: boolean;
  } | null>(null);
  const under = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return valueAtPoint(event.clientX, box.left, box.width, KNOB_HALF_PX, { min, max, step });
  };
  const take = (event: PointerEvent<HTMLDivElement>) => {
    const press = pressed.current;
    if (press !== null && !press.moved) {
      press.moved = true;
      range.current?.focus({ preventScroll: true });
    }
    live(under(event));
  };
  /* A finger's first move is the slider's only when it goes more sideways than up or down: the
     start of a scroll asks nothing of the caller before the browser takes the touch back. */
  const sideways = (event: PointerEvent<HTMLDivElement>) => {
    const press = pressed.current;
    if (press === null || press.moved || event.pointerType === 'mouse') return true;
    return Math.abs(event.clientX - press.x) > Math.abs(event.clientY - press.y);
  };
  const onPress = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled || (event.pointerType === 'mouse' && event.button !== 0)) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    pressed.current = {
      pointer: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      moved: false,
    };
    if (event.pointerType === 'mouse') take(event);
  };
  const onDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (pressed.current?.pointer === event.pointerId && sideways(event)) take(event);
  };
  const onLift = (event: PointerEvent<HTMLDivElement>) => {
    if (pressed.current?.pointer !== event.pointerId) return;
    // A tap that never moved jumps where it lifted.
    if (!pressed.current.moved) take(event);
    pressed.current = null;
    commit(under(event));
  };
  // A touch the browser took back (a scroll) saves nothing: the given value shows again, and a
  // caller that showed a held value live is handed the given one back — only when the touch moved
  // it, so a caller is never sent a value it did not ask for.
  const onTakenBack = (event: PointerEvent<HTMLDivElement>) => {
    const press = pressed.current;
    if (press?.pointer !== event.pointerId) return;
    pressed.current = null;
    if (!press.moved) return;
    const was = held.shown;
    held.let();
    if (was !== value) onInput?.(value);
  };
  const nextOf = (direction: -1 | 1) => stepped(value, direction, { ticks, nudge, min, max, step });
  const press = (direction: -1 | 1) => {
    const next = nextOf(direction);
    if (next === null) return;
    live(next);
    commit(next);
  };
  const off = (direction: -1 | 1) =>
    stepperOff(direction, value, min, max, disabled) || nextOf(direction) === null;
  const onTrack = ticksOnTrack(ticks, min, max);
  const named = onTrack.filter(({ tick }) => tick.label !== undefined);
  /* A props object or a bare tier — `Provenance`'s own resolver decides, at the
     12px type floor. `"unmarked"` comes back null and the slot collapses. */
  const provenanceNode = renderProvenance(provenance, { size: 12 });

  return (
    <div className={classNames('hg-slider', className)} style={style}>
      {labelSpokenOnly ? (
        <label className="hg-spoken-only" htmlFor={sid}>
          {label}
        </label>
      ) : label !== undefined || unit !== undefined || hint !== undefined ? (
        <div className="hg-slider-head" data-density={density}>
          <label className="hg-slider-label" htmlFor={sid}>
            {label}
          </label>
          <span className="hg-slider-value" data-disabled={disabled}>
            {shown}
          </span>
        </div>
      ) : null}
      <div className="hg-slider-row" data-steppers={steppers}>
        {steppers ? (
          <StepButton
            disabled={off(-1)}
            glyph="minus"
            label={words.decrease(label)}
            onPress={() => press(-1)}
          />
        ) : null}
        <div
          className="hg-slider-track"
          data-disabled={disabled}
          onPointerDown={onPress}
          onPointerMove={onDrag}
          onPointerUp={onLift}
          onPointerCancel={onTakenBack}
        >
          {/* The unfilled rail carries --track-edge: an OUTSET hairline in field mode, `none`
              otherwise. Not the inset --control-edge — on 6px that reads as a filled track. */}
          <span className="hg-slider-rail" aria-hidden="true" />
          <span
            className="hg-slider-fill"
            aria-hidden="true"
            data-disabled={disabled}
            style={{ width: `${percent}%` }}
          />
          {marked === null ? null : (
            <span
              className="hg-slider-mark"
              aria-hidden="true"
              style={{ left: underKnob(marked) }}
            />
          )}
          {onTrack.map(({ tick, percent: at }) => (
            <span
              key={tick.value}
              className="hg-slider-tick"
              aria-hidden="true"
              style={{ left: underKnob(at) }}
            />
          ))}
          <input
            ref={range}
            className="hg-slider-range"
            id={sid}
            type="range"
            min={min}
            max={max}
            step={step}
            value={held.shown}
            disabled={disabled}
            aria-valuetext={shown}
            onChange={(event) => live(Number(event.target.value))}
            onKeyUp={(event) => commit(Number(event.currentTarget.value))}
            onBlur={(event) => commit(Number(event.currentTarget.value))}
          />
        </div>
        {steppers ? (
          <StepButton
            disabled={off(1)}
            glyph="plus"
            label={words.increase(label)}
            onPress={() => press(1)}
          />
        ) : null}
        {named.length === 0 ? null : (
          <div className="hg-slider-ticks" aria-hidden="true">
            {named.map(({ tick, percent: at }) => (
              <span
                key={tick.value}
                className="hg-slider-tick-word"
                style={{ left: underKnob(at) }}
              >
                {tick.label}
              </span>
            ))}
          </div>
        )}
      </div>
      {provenanceNode === null ? null : (
        <div className="hg-slider-provenance">{provenanceNode}</div>
      )}
      {hint !== undefined ? <p className="hg-slider-hint">{hint}</p> : null}
    </div>
  );
}
