'use client';
import type { TranslatedText } from '@heliogrid/contracts';
import { type SteelLengthTyping, steelLengthTypingOf } from '@heliogrid/data/react';
import type { MeasurementSystem, SteelRange } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Button, IconButton, Input, useFormat } from '@heliogrid/ui';
import { type FocusEvent, type KeyboardEvent, type MouseEvent, useState } from 'react';

/*
 * The small keyboard of a length of the steel (`T-M05-005`, `M24`): the box it is typed in, in metres or in
 * feet and inches, what is typed while it is in hand, and the blue *Done* beside it on a phone.
 */

/** A length this near the one standing is the same: nothing is saved. */
const SAME_M = 1e-4;

/** Two lengths in metres that are the same to the steel: setting one over the other saves nothing. */
export const sameLength = (a: number, b: number): boolean => Math.abs(a - b) <= SAME_M;
const SIGNS = ['′', '″'] as const;

export type Marks = StudioCanvasWords['steel']['marks'];

/** A length as typed in its box: the text in hand (`null`: none typed), and whether it read as none. */
export interface LengthDraft {
  readonly draft: string | null;
  readonly wrong: boolean;
  readonly type: (text: string) => void;
  /** The typed length, set where it reads as one inside the range; `false` where it does not. */
  readonly keep: () => boolean;
  /** The typing taken back. */
  readonly back: () => void;
}

/** The text typed in a length's box, read in the reader's units when it is kept inside `typed`. */
export function useLengthDraft(
  metres: number,
  typed: SteelRange,
  typing: SteelLengthTyping,
  onSet: (metres: number) => void,
): LengthDraft {
  const [draft, setDraft] = useState<string | null>(null);
  const [wrong, setWrong] = useState(false);
  return {
    draft,
    wrong,
    type: setDraft,
    keep: () => {
      if (draft === null) return true;
      const read = typing.read(draft);
      if (read === null || read < typed.min || read > typed.max) {
        setWrong(true);
        return false;
      }
      setWrong(false);
      setDraft(null);
      if (!sameLength(read, metres)) onSet(read);
      return true;
    },
    back: () => {
      setDraft(null);
      setWrong(false);
    },
  };
}

/**
 * The blue *Done* beside a box being typed, drawn only while the phone's keyboard is up (`M24`): the
 * phone's decimal pad has no return key, so this is the way to keep what was typed.
 */
export function TypedDone({ label, onDone }: { label: TranslatedText; onDone: () => void }) {
  return (
    <span className="hg-steel-typed-done">
      <Button variant="primary" size="md" onClick={onDone}>
        {label}
      </Button>
    </span>
  );
}

/**
 * A press on the box's own buttons (′, ″, *Done*) leaves the focus in the box: the phone's keyboard
 * stays up, and the sheet keeps its one row while the press lands.
 */
export const keepFocusInBox = (event: MouseEvent<HTMLElement>) => {
  if (!(event.target instanceof HTMLInputElement)) event.preventDefault();
};

/**
 * The box a length is typed in: metres, or feet and inches with ′ and ″ beside it. It opens with the
 * length selected, so what is typed replaces it. Enter, *Done* or leaving it sets the length; one past
 * the range says the range. Esc takes the typing back, or with nothing typed goes back to the slider:
 * never the whole sheet.
 */
export function LengthBox({
  name,
  metres,
  range,
  typing,
  box,
  marks,
  focus,
  refocus,
  onClose,
}: {
  name: TranslatedText;
  metres: number;
  range: readonly [string, string];
  typing: SteelLengthTyping;
  box: LengthDraft;
  marks: Marks;
  focus: number;
  refocus: () => void;
  /** Back to the slider (or out of the box): after *Done* and Esc with nothing typed. */
  onClose: () => void;
}) {
  const onKey = (event: KeyboardEvent<HTMLFieldSetElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      box.keep();
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      if (box.draft === null) onClose();
      else box.back();
    }
  };
  // A press on ′ or ″ keeps the length half typed; leaving the box altogether sets it.
  const onLeave = (event: FocusEvent<HTMLFieldSetElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) box.keep();
  };
  const text = box.draft ?? typing.text(metres);
  return (
    <fieldset
      className="hg-steel-number-typed"
      onKeyDown={onKey}
      onBlur={onLeave}
      onMouseDown={keepFocusInBox}
    >
      <Input
        label={name}
        labelSpokenOnly
        type="decimal"
        density="functional"
        value={text}
        onChange={box.type}
        focusRequest={focus}
        selectOnFocus={box.draft === null}
        {...(box.wrong && { error: marks.notLength(...range) })}
        {...(typing.feet ? {} : { trailing: <span className="hg-steel-number-unit">m</span> })}
      />
      {typing.feet
        ? SIGNS.map((sign, at) => (
            <IconButton
              key={sign}
              label={at === 0 ? marks.feet : marks.inches}
              variant="ghost"
              onClick={() => {
                box.type(`${text}${sign}`);
                refocus();
              }}
            >
              <span className="hg-steel-number-sign" aria-hidden="true">
                {sign}
              </span>
            </IconButton>
          ))
        : null}
      <TypedDone
        label={marks.done}
        onDone={() => {
          if (box.keep()) onClose();
        }}
      />
    </fieldset>
  );
}

/**
 * The box of a length a question asks (`StudioSteelAskNumber`), typed in the design's units as every
 * other length of the steel is: the heading and the box never show two units.
 */
export function SteelAskLengthBox({
  name,
  metres,
  min,
  max,
  units,
  marks,
  onSet,
  onClose,
}: {
  name: TranslatedText;
  metres: number;
  min: number;
  max: number;
  units: MeasurementSystem;
  marks: Marks;
  onSet: (metres: number) => void;
  /** Back to the question's slider. */
  onClose: () => void;
}) {
  const format = useFormat();
  const typing = steelLengthTypingOf(units);
  const box = useLengthDraft(metres, { min, max }, typing, onSet);
  const [focus, setFocus] = useState(1);
  const range = [format.steelLength(min, units), format.steelLength(max, units)] as const;
  return (
    <LengthBox
      {...{ name, metres, range, typing, box, marks, focus, onClose }}
      refocus={() => setFocus((times) => times + 1)}
    />
  );
}
