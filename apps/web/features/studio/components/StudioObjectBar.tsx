'use client';
import type { ObjectPicked, ObjectsScreen } from '@heliogrid/data/react';
import type { MeasurementSystem, ObjectNumber, SetMetres } from '@heliogrid/domain';
import { type StudioCanvasWords, sliderWords } from '@heliogrid/i18n';
import { useTranslate } from '@heliogrid/i18n/react';
import {
  Button,
  IconButton,
  Pressable,
  ShellGlyph,
  Slider,
  Switch,
  useFormat,
} from '@heliogrid/ui';
import { useState } from 'react';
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
      {words.objectKind(picked.kind)}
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
  return (
    <span className="hg-studio-object-bar">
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
    </span>
  );
}

/** One number's row: its name and value; a tap opens its slider with − and +. */
function NumberLine({
  label,
  number,
  set,
  ends,
  open,
  onOpen,
  objects,
  units,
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
}) {
  const format = useFormat();
  const t = useTranslate();
  const text = (metres: number) => format.roofHeight(metres, units);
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
}: {
  picked: ObjectPicked;
  objects: ObjectsScreen;
  units: MeasurementSystem;
  words: StudioCanvasWords;
  phone: boolean;
}) {
  const [open, setOpen] = useState<ObjectNumber | null>(null);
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
      {line('width', words.objectWidth, picked.width)}
      {picked.round ? null : line('depth', words.objectDepth, picked.depth)}
      {line('height', words.objectHeight, picked.height)}
      {line('keepClear', words.objectKeepClear, picked.keepClear)}
      <div className="hg-studio-object-switches">
        <Switch
          checked={picked.castsShadow}
          label={words.objectCastsShadow}
          toggleAt="end"
          onChange={(on) => moves.switchTo('castsShadow', on)}
        />
        <Switch
          checked={picked.blocksPanels}
          label={words.objectBlocksPanels}
          toggleAt="end"
          onChange={(on) => moves.switchTo('blocksPanels', on)}
        />
      </div>
    </div>
  );
}
