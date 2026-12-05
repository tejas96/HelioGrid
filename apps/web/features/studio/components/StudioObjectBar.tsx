'use client';
import { type ObjectPicked, type ObjectsScreen, objectNumberTyped } from '@heliogrid/data/react';
import type { MeasurementSystem, NumberEntry, ObjectNumber, SetMetres } from '@heliogrid/domain';
import { numberFieldWords, type StudioCanvasWords, sliderWords } from '@heliogrid/i18n';
import { useTranslate } from '@heliogrid/i18n/react';
import {
  Button,
  IconButton,
  NumberField,
  Pressable,
  ShellGlyph,
  Slider,
  useFormat,
} from '@heliogrid/ui';
import { useState } from 'react';
import { SheetSwitches, TurnLine } from './StudioObjectSheetRows';
import { StudioPanelHead } from './StudioPanelHead';

/**
 * The picked thing's one small bar at the foot (`T-M05-003`, frame 10): its name and size, then
 * Size, Copy, Rows, Mirror, Best spot and Delete — every act shows, nothing is in a menu. On a phone
 * it stands alone at the foot and each act is its icon alone, a full 44 px target. A found thing
 * still glass offers Remove and Keep. While a kind waits to be placed, the slim pill names it, with ×.
 */
export function StudioObjectBar({
  objects,
  units,
  editable,
  words,
}: {
  objects: ObjectsScreen;
  units: MeasurementSystem;
  editable: boolean;
  words: StudioCanvasWords;
}) {
  const format = useFormat();
  const { picked, moves, state } = objects;
  if (state.job?.kind === 'placing') {
    // The slim pill and its one act (frame 7): the copy waiting is placed where it stands.
    return (
      <fieldset className="hg-studio-object-bar" aria-label={words.objectsPlacing(state.job.what)}>
        <IconButton label={words.objectClose} onClick={moves.stop}>
          <ShellGlyph name="close" size="md" />
        </IconButton>
        <Button
          variant="primary"
          size="sm"
          disabled={!objects.aimed}
          icon={<ShellGlyph name="check" size="sm" />}
          onClick={moves.placeHere}
        >
          {objects.aimedBlockM === null
            ? words.objectsPlaceKind(state.job.what)
            : words.objectsAddBuilding(format.roofHeight(objects.aimedBlockM, units))}
        </Button>
      </fieldset>
    );
  }
  if (picked === null) return null;
  const size = `${format.roofHeight(picked.width.metres, units)} × ${format.roofHeight(picked.height.metres, units)}`;
  const name = (
    <span className="hg-studio-object-bar-name">
      {words.objectKindCount(picked.kind, partsOf(picked))}
      <span className="hg-studio-object-bar-size">{size}</span>
    </span>
  );
  if (picked.found) {
    // A found stair or lift room is the Roof step's: Go to Roof, never Keep.
    return (
      <span className="hg-studio-object-bar">
        {name}
        {editable ? (
          <>
            <Button variant="secondary" size="sm" onClick={moves.removeFound}>
              {words.objectsRemove}
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={picked.roofPart ? moves.toRoof : moves.keepFound}
            >
              {picked.roofPart ? words.objectsToRoof : words.objectsKeep}
            </Button>
          </>
        ) : null}
      </span>
    );
  }
  if (!editable) return <span className="hg-studio-object-bar">{name}</span>;
  // The group says the thing's name: a phone shows only its six acts (frame 10), the name unseen.
  return (
    <fieldset
      className="hg-studio-object-bar"
      aria-label={words.objectKindCount(picked.kind, partsOf(picked))}
      data-acts
    >
      {name}
      <IconButton
        label={words.objectSize}
        pressed={state.panel === 'sheet'}
        onClick={moves.openSheet}
      >
        <ShellGlyph name="ruler" size="md" />
      </IconButton>
      <IconButton label={words.objectCopy} onClick={moves.copy}>
        <ShellGlyph name="copy" size="md" />
      </IconButton>
      <IconButton
        label={words.objectRows}
        pressed={state.panel === 'rows'}
        onClick={moves.openRows}
      >
        <ShellGlyph name="columns" size="md" />
      </IconButton>
      <IconButton
        label={words.objectMirror}
        pressed={state.job?.kind === 'mirror'}
        onClick={moves.mirror}
      >
        <ShellGlyph name="flip" size="md" />
      </IconButton>
      {picked.canMove ? (
        <IconButton
          label={words.objectBestSpot}
          pressed={state.job?.kind === 'best'}
          onClick={moves.bestSpot}
        >
          <ShellGlyph name="spark" size="md" />
        </IconButton>
      ) : null}
      <IconButton label={words.objectDelete} onClick={moves.remove}>
        <ShellGlyph name="trash" size="md" />
      </IconButton>
    </fieldset>
  );
}

/** How many the picked thing stands as: its rows' count, else one. */
const partsOf = (picked: ObjectPicked) =>
  picked.rows === null ? 1 : picked.rows.across * picked.rows.down;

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
 * The picked thing's sheet (`T-M05-003`, frame 11): Width, Height and Keep clear — a tap on a row
 * opens its slider — and the two switches, Casts shadow and Blocks panels. Where the roof's sheet
 * stands: at the foot on a phone, at the side on a desktop.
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
        title={words.objectKindCount(picked.kind, partsOf(picked))}
        closeLabel={words.objectClose}
        onClose={moves.closePanel}
      />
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
