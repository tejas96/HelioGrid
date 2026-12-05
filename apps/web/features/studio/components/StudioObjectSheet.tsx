'use client';
import { type ObjectPicked, type ObjectsScreen, objectNumberTyped } from '@heliogrid/data/react';
import type { MeasurementSystem, NumberEntry, ObjectNumber, SetMetres } from '@heliogrid/domain';
import { numberFieldWords, type StudioCanvasWords, sliderWords } from '@heliogrid/i18n';
import { useTranslate } from '@heliogrid/i18n/react';
import { IconButton, NumberField, Pressable, ShellGlyph, Slider, useFormat } from '@heliogrid/ui';
import { useState } from 'react';
import { SheetSwitches, TurnLine, TypeLine } from './StudioObjectSheetRows';
import { StudioPanelHead } from './StudioPanelHead';

/** Slider or box, as the person picked last (`T-M05-002` *Values*), and how to change it. */
interface Entry {
  readonly entry: NumberEntry;
  readonly choose: (entry: NumberEntry) => void;
}

/**
 * One number's row: its name and value; a tap opens it — the slider first, with − and +, and the
 * small switch beside it that turns it into a box to type, and back (`T-M05-002` *Values*).
 */
function NumberLine({
  label,
  number,
  set,
  ends,
  open,
  onOpen,
  objects,
  units,
  entry,
  words,
}: {
  label: string;
  number: ObjectNumber;
  set: SetMetres;
  /** The slider's ends round the value (`objectSlideEnds`). */
  ends: readonly [number, number];
  open: boolean;
  onOpen: () => void;
  objects: ObjectsScreen;
  units: MeasurementSystem;
  entry: Entry;
  words: StudioCanvasWords;
}) {
  const format = useFormat();
  const t = useTranslate();
  const text = (metres: number) => format.roofHeight(metres, units);
  // A value past the slider's ends is typed: the slider would cut it to an end.
  const outside = set.metres < ends[0] || set.metres > ends[1];
  const typing = entry.entry === 'box' || outside;
  const typed = objectNumberTyped(number, set.metres, units);
  return (
    <div className="hg-studio-object-row" data-open={open}>
      <Pressable
        className="hg-studio-object-row-head"
        accessibilityState={{ expanded: open }}
        onPress={onOpen}
      >
        <span className="hg-sheet-row-label">{label}</span>
        <span className="hg-sheet-row-value">{text(set.metres)}</span>
      </Pressable>
      {open ? (
        <div className="hg-studio-object-row-body">
          {typing ? (
            <NumberField
              label={label as never}
              labelSpokenOnly
              value={typed.value}
              min={typed.min}
              max={typed.max}
              step={typed.step}
              unit={typed.unit}
              density="functional"
              words={numberFieldWords(t)}
              focusRequest={1}
              onCommit={(value) => objects.moves.set(number, typed.back(value))}
            />
          ) : (
            <Slider
              value={set.metres}
              min={ends[0]}
              max={ends[1]}
              step={0.05}
              label={label as never}
              labelSpokenOnly
              format={text}
              words={sliderWords(t)}
              onInput={(value) => objects.moves.slide(number, value)}
              onCommit={() => objects.moves.keep()}
            />
          )}
          <IconButton
            label={typing ? words.slideLength : words.typeLength}
            variant="ghost"
            pressed={typing}
            disabled={outside}
            onClick={() => entry.choose(typing ? 'slider' : 'box')}
          >
            <ShellGlyph name="keyboard" size="md" />
          </IconButton>
        </div>
      ) : null}
    </div>
  );
}

/**
 * The picked thing's sheet (`T-M05-003`, frame 11): a tank's Stands on, then Width, Height and Keep
 * clear — a tap on a row opens its slider — and the two switches, Casts shadow and Blocks panels.
 * Where the roof's sheet stands: at the foot on a phone, at the side on a desktop.
 */
export function StudioObjectSheet({
  picked,
  objects,
  units,
  words,
  phone,
  entry,
}: {
  picked: ObjectPicked;
  objects: ObjectsScreen;
  units: MeasurementSystem;
  words: StudioCanvasWords;
  phone: boolean;
  /** Each number's slider or box, as the person picked last. */
  entry: Entry;
}) {
  const [open, setOpen] = useState<ObjectNumber | 'turn' | null>(null);
  const { moves } = objects;
  const line = (number: ObjectNumber, label: string, set: SetMetres) => (
    <NumberLine
      key={number}
      label={label}
      number={number}
      set={set}
      ends={picked.ends[number]}
      open={open === number}
      onOpen={() => setOpen(open === number ? null : number)}
      objects={objects}
      units={units}
      entry={entry}
      words={words}
    />
  );
  return (
    <div
      className="hg-studio-glass hg-studio-object-sheet"
      data-room={phone ? 'phone' : 'desktop'}
      role="dialog"
      aria-label={words.objectSize}
    >
      <StudioPanelHead
        id="hg-object-sheet"
        title={words.objectKind(picked.kind)}
        closeLabel={words.objectClose}
        onClose={moves.closePanel}
      />
      <TypeLine picked={picked} objects={objects} words={words} />
      {line('width', words.objectWidth, picked.width)}
      {picked.round ? null : line('depth', words.objectDepth, picked.depth)}
      {line('height', words.objectHeight, picked.height)}
      {line('keepClear', words.objectKeepClear, picked.keepClear)}
      {/* A thing round in plan looks the same at any turn, and a find is turned by the scan. */}
      {picked.turnable ? (
        <TurnLine
          {...{ picked, objects, entry, words }}
          open={open === 'turn'}
          onOpen={() => setOpen(open === 'turn' ? null : 'turn')}
        />
      ) : null}
      <SheetSwitches picked={picked} objects={objects} words={words} />
    </div>
  );
}
