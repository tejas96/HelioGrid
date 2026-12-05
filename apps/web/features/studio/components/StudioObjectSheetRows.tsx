'use client';
import type { ObjectPicked, ObjectsScreen } from '@heliogrid/data/react';
import type { NumberEntry } from '@heliogrid/domain';
import { numberFieldWords, type StudioCanvasWords, sliderWords } from '@heliogrid/i18n';
import { useTranslate } from '@heliogrid/i18n/react';
import {
  IconButton,
  NumberField,
  Pressable,
  SegmentedControl,
  ShellGlyph,
  Slider,
  Switch,
  useFormat,
} from '@heliogrid/ui';

/**
 * The picked thing's sheet's own rows beside its numbers (`StudioObjectBar`'s `NumberLine`): where
 * a tank stands, its Turn, and the two switches, Casts shadow and Blocks panels.
 */

/**
 * Stands on, for a kind with types (a water tank: roof, steel stand, concrete base; owner
 * 2026-12-05): one tap swaps the model where it stands, one Undo step.
 */
export function TypeLine({
  picked,
  objects,
  words,
}: {
  picked: ObjectPicked;
  objects: ObjectsScreen;
  words: StudioCanvasWords;
}) {
  const { types } = picked;
  if (types === null) return null;
  return (
    <div className="hg-studio-object-type">
      <SegmentedControl
        label={words.objectStandsOn}
        options={types.map((kind) => ({ value: kind, label: words.objectTypeName(kind) }))}
        value={picked.kind}
        onChange={(value) => {
          const kind = types.find((each) => each === value);
          if (kind !== undefined) objects.moves.setType(kind);
        }}
      />
    </div>
  );
}

/**
 * The picked thing's Turn row in its sheet (`T-M05-003`; owner 2026-12-05: a thing can be turned,
 * as Reslink's Size sheet turns it): its turn from north, a tap opens it — the slider first, with −
 * and +, and the switch to type it — as each number of the sheet does (`T-M05-002` *Values*). A
 * slide is held and kept once, one Undo step.
 */

const HALF_TURN_DEG = 180;

export function TurnLine({
  picked,
  objects,
  open,
  onOpen,
  entry,
  words,
}: {
  picked: ObjectPicked;
  objects: ObjectsScreen;
  open: boolean;
  onOpen: () => void;
  entry: { readonly entry: NumberEntry; readonly choose: (entry: NumberEntry) => void };
  words: StudioCanvasWords;
}) {
  const format = useFormat();
  const t = useTranslate();
  const shown = (degrees: number) => `${format.number(degrees)}°`;
  const typing = entry.entry === 'box';
  const { moves } = objects;
  return (
    <div className="hg-studio-object-row" data-open={open}>
      <Pressable
        className="hg-studio-object-row-head"
        accessibilityState={{ expanded: open }}
        onPress={onOpen}
      >
        <span className="hg-sheet-row-label">{words.turn}</span>
        <span className="hg-sheet-row-value">{shown(picked.turnDeg)}</span>
      </Pressable>
      {open ? (
        <div className="hg-studio-object-row-body">
          {typing ? (
            <NumberField
              label={words.turn as never}
              labelSpokenOnly
              value={picked.turnDeg}
              min={-HALF_TURN_DEG}
              max={HALF_TURN_DEG}
              step={1}
              unit="°"
              density="functional"
              words={numberFieldWords(t)}
              focusRequest={1}
              onCommit={(degrees) => moves.setTurn(degrees)}
            />
          ) : (
            <Slider
              value={picked.turnDeg}
              min={-HALF_TURN_DEG}
              max={HALF_TURN_DEG}
              step={1}
              label={words.turn as never}
              labelSpokenOnly
              format={shown}
              words={sliderWords(t)}
              onInput={(degrees) => moves.slideTurn(degrees)}
              onCommit={() => moves.keep()}
            />
          )}
          <IconButton
            label={typing ? words.objectTurnSlide : words.objectTurnType}
            variant="ghost"
            pressed={typing}
            onClick={() => entry.choose(typing ? 'slider' : 'box')}
          >
            <ShellGlyph name="keyboard" size="md" />
          </IconButton>
        </div>
      ) : null}
    </div>
  );
}

/** Casts shadow and Blocks panels: the kind sets them at the start, a person may turn either off. */
export function SheetSwitches({
  picked,
  objects,
  words,
}: {
  picked: ObjectPicked;
  objects: ObjectsScreen;
  words: StudioCanvasWords;
}) {
  const { moves } = objects;
  return (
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
  );
}
