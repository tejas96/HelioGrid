'use client';
import type { TranslatedText } from '@heliogrid/contracts';
import { STEEL_NAME_MAX, STEEL_SIGNER_NUMBER_MAX, type SteelLimits } from '@heliogrid/domain';
import { datePickerWords, numberFieldWords, type StudioCanvasWords } from '@heliogrid/i18n';
import { useTranslate } from '@heliogrid/i18n/react';
import {
  Button,
  type CalendarValue,
  DatePicker,
  Input,
  NumberField,
  SegmentedControl,
} from '@heliogrid/ui';
import type { ReactNode, RefObject } from 'react';

/**
 * The fields of a company frame's form (`T-M05-005`, `E21`, `E37`): who signed, and every limit its
 * signer named, each a field. On a phone the field typed in stands alone over the keyboard, with *Next*.
 */

const KMH_PER_MS = 3.6;
export const NUMBER_LIMITS = [
  'panelLongM',
  'lowM',
  'spanM',
  'tiltDeg',
  'windMs',
  'houseM',
] as const;
type NumberLimit = (typeof NUMBER_LIMITS)[number];
const UNIT: Readonly<Record<NumberLimit, string>> = {
  panelLongM: 'm',
  lowM: 'm',
  spanM: 'm',
  tiltDeg: '°',
  windMs: 'km/h',
  houseM: 'm',
};
const MOST: Readonly<Record<NumberLimit, number>> = {
  panelLongM: 3,
  lowM: 8,
  spanM: 8,
  tiltDeg: 60,
  windMs: 400,
  houseM: 300,
};
/** Whole numbers: degrees, km/h and the house's metres. */
const WHOLE: ReadonlySet<NumberLimit> = new Set(['tiltDeg', 'windMs', 'houseM']);
/** A field a phone types in alone, in the order *Next* goes. */
type Typed = 'name' | 'by' | 'number' | NumberLimit | 'ground';

/** A limit as its field shows it: wind in km/h, the rest as named. */
function shownOf(limits: SteelLimits, key: NumberLimit): number | undefined {
  const value = key === 'windMs' ? limits.windMs : limits[key];
  if (value === null || value === undefined) return undefined;
  return key === 'windMs' ? Math.round(value * KMH_PER_MS) : value;
}

/** The limits with one changed; `null` clears it, as its source names none. */
function limitSet(limits: SteelLimits, key: NumberLimit, value: number | null): SteelLimits {
  if (key === 'windMs') return { ...limits, windMs: value === null ? null : value / KMH_PER_MS };
  const { [key]: _was, ...rest } = limits;
  return value === null ? rest : { ...rest, [key]: value };
}

/** What a phone types now: one field at a time over the keyboard, its *Next* going to the one after. */
export interface Typing {
  readonly on: Typed | null;
  readonly order: readonly Typed[];
  readonly phone: boolean;
  readonly set: (on: Typed | null) => void;
  readonly holder: RefObject<HTMLDivElement | null>;
  readonly words: { readonly next: TranslatedText; readonly done: TranslatedText };
}

/** *Next* to the field after, on the same keyboard; *Done* after the last puts the keyboard away. */
function typedNext(typing: Typing, key: Typed) {
  const after = typing.order[typing.order.indexOf(key) + 1];
  const input =
    after === undefined
      ? null
      : typing.holder.current?.querySelector<HTMLInputElement>(`[data-field="${after}"] input`);
  if (after === undefined || input === null || input === undefined) {
    typing.set(null);
    (document.activeElement as HTMLElement | null)?.blur();
    return;
  }
  typing.set(after);
  input.focus();
}

/** A field: on a phone a tap shrinks the sheet to it, with its *Next* or *Done* beside it. */
export function FrameField({
  field,
  label,
  typing,
  hint = null,
  children,
}: {
  field: Typed;
  label: string;
  typing: Typing;
  hint?: string | null;
  children: ReactNode;
}) {
  const on = typing.on === field;
  return (
    <fieldset
      aria-label={label}
      className="hg-steel-frame-field"
      data-field={field}
      data-on={on}
      onFocus={() => typing.phone && typing.set(field)}
      onBlur={(event) => {
        if (!typing.holder.current?.contains(event.relatedTarget as Node | null)) typing.set(null);
      }}
      // A press on *Next* keeps the keyboard: focus stays in the field until *Next* moves it.
      onMouseDown={(event) => {
        if ((event.target as Element).closest('.hg-steel-frame-next')) event.preventDefault();
      }}
    >
      {children}
      {on ? (
        <span className="hg-steel-frame-next">
          <Button variant="primary" size="md" onClick={() => typedNext(typing, field)}>
            {field === typing.order.at(-1) ? typing.words.done : typing.words.next}
          </Button>
        </span>
      ) : null}
      {hint === null ? null : <span className="hg-steel-frame-hint">{hint}</span>}
    </fieldset>
  );
}

/** The limits the signer named, each a field: the six numbers, the land, and the edge strip. */
export function LimitFields({
  limits,
  setLimits,
  typing,
  words,
}: {
  limits: SteelLimits;
  setLimits: (change: (now: SteelLimits) => SteelLimits) => void;
  typing: Typing;
  words: StudioCanvasWords;
}) {
  const t = useTranslate();
  const said = words.steel.follow.frames;
  return (
    <div className="hg-steel-frame-grid">
      {NUMBER_LIMITS.map((key) => {
        const value = shownOf(limits, key);
        const set = (next: number | null) => setLimits((now) => limitSet(now, key, next));
        return (
          <FrameField key={key} field={key} label={said.field(key)} typing={typing}>
            <NumberField
              label={said.field(key)}
              words={numberFieldWords(t)}
              {...(value === undefined ? {} : { value })}
              min={0}
              max={MOST[key]}
              precision={WHOLE.has(key) ? 0 : 2}
              unit={UNIT[key]}
              density="functional"
              steppers={false}
              onCommit={set}
              onClear={() => set(null)}
            />
          </FrameField>
        );
      })}
      <FrameField field="ground" label={said.field('ground')} typing={typing}>
        <Input
          label={said.field('ground')}
          value={limits.ground ?? ''}
          maxLength={STEEL_NAME_MAX}
          onChange={(text) =>
            setLimits(({ ground: _was, ...rest }) =>
              text.trim() === '' ? rest : { ...rest, ground: text },
            )
          }
        />
      </FrameField>
      <div className="hg-steel-frame-field" data-field="edgeStrip">
        <SegmentedControl
          ariaLabel={said.field('edgeStrip')}
          value={limits.edgeStrip === true ? 'yes' : 'no'}
          options={[
            { value: 'no', label: said.strip(false) },
            { value: 'yes', label: said.strip(true) },
          ]}
          onChange={(value) => setLimits((now) => ({ ...now, edgeStrip: value === 'yes' }))}
        />
      </div>
    </div>
  );
}

/** Who signed, their number and the day, as on the engineer's paper: an approver's to type. */
export function SignerFields({
  typing,
  words,
  by,
  setBy,
  number,
  setNumber,
  on,
  setOn,
}: {
  typing: Typing;
  words: StudioCanvasWords;
  by: string;
  setBy: (by: string) => void;
  number: string;
  setNumber: (number: string) => void;
  on: string | null;
  setOn: (on: string | null) => void;
}) {
  const t = useTranslate();
  const { keep } = words.steel.follow.frames;
  const { phone } = typing;
  return (
    <>
      <FrameField
        field="by"
        label={keep.signer}
        typing={typing}
        hint={phone ? keep.signerHint : null}
      >
        <Input label={keep.signer} value={by} onChange={setBy} maxLength={STEEL_NAME_MAX} />
      </FrameField>
      <div className="hg-steel-frame-pair">
        <FrameField
          field="number"
          label={keep.number}
          typing={typing}
          hint={phone ? keep.numberHint : null}
        >
          <Input
            label={keep.number}
            value={number}
            onChange={setNumber}
            maxLength={STEEL_SIGNER_NUMBER_MAX}
          />
        </FrameField>
        <div className="hg-steel-frame-field" data-field="on">
          <DatePicker
            label={keep.on}
            words={datePickerWords(t)}
            {...(on === null ? {} : { value: on })}
            onChange={(value: CalendarValue) => setOn(typeof value === 'string' ? value : null)}
          />
        </div>
      </div>
    </>
  );
}
