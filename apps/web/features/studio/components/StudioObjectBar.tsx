'use client';
import type { ObjectsScreen } from '@heliogrid/data/react';
import type { MeasurementSystem, ObjectKind } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Button, IconButton, ShellGlyph, useFormat } from '@heliogrid/ui';

/**
 * The picked thing's one small bar (`T-M05-003`, frame 10): its name and size, then Size, Settings, Turn 90°,
 * Copy, Rows, Mirror, Best spot, Lock and Delete — every act shows, nothing is in a menu, each its icon
 * alone, a full 44 px target. It stands beside the thing (owner 2026-12-05: its controls open next
 * to it; `StudioObjectsOverlay`). A found thing still glass offers Remove and Keep. While a kind
 * waits to be placed, the slim pill at the foot names it, with ×.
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
    return <PlacingPill objects={objects} what={state.job.what} units={units} words={words} />;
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
  // The group says the thing's name: a phone shows only its six acts (frame 10), the name unseen.
  return (
    <fieldset className="hg-studio-object-bar" aria-label={words.objectKind(picked.kind)} data-acts>
      {name}
      <IconButton
        label={words.objectSize}
        pressed={state.panel === 'sheet'}
        onClick={moves.openSheet}
      >
        <ShellGlyph name="ruler" size="md" />
      </IconButton>
      {/* The POC's second sheet: the keep-clear gap and the two switches. */}
      <IconButton
        label={words.objectSettings}
        pressed={state.panel === 'settings'}
        onClick={moves.openSettings}
      >
        <ShellGlyph name="sliders" size="md" />
      </IconButton>
      {/* A quarter turn from beside the thing (owner 2026-12-05); a round thing has no turn. */}
      {picked.turnable ? (
        <IconButton label={words.objectTurnQuarter} onClick={moves.turnQuarter}>
          <ShellGlyph name="turn" size="md" />
        </IconButton>
      ) : null}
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
      {/* The POC's Lock: a locked thing stays put on the map; the sheet still sets its numbers. */}
      <IconButton
        label={words.objectLock}
        pressed={picked.locked}
        onClick={() => moves.lock(!picked.locked)}
      >
        <ShellGlyph name="lock" size="md" />
      </IconButton>
      <IconButton label={words.objectDelete} onClick={moves.remove}>
        <ShellGlyph name="trash" size="md" />
      </IconButton>
    </fieldset>
  );
}

/** The slim pill and its one act (frame 7): the copy waiting is placed where it stands. */
function PlacingPill({
  objects,
  what,
  units,
  words,
}: {
  objects: ObjectsScreen;
  what: ObjectKind;
  units: MeasurementSystem;
  words: StudioCanvasWords;
}) {
  const format = useFormat();
  const { moves, aimed, aimedBlockM } = objects;
  return (
    <fieldset className="hg-studio-object-bar" aria-label={words.objectsPlacing(what)}>
      <IconButton label={words.objectClose} onClick={moves.stop}>
        <ShellGlyph name="close" size="md" />
      </IconButton>
      <Button
        variant="primary"
        size="sm"
        disabled={!aimed}
        icon={<ShellGlyph name="check" size="sm" />}
        onClick={moves.placeHere}
      >
        {aimedBlockM === null
          ? words.objectsPlaceKind(what)
          : words.objectsAddBuilding(format.roofHeight(aimedBlockM, units))}
      </Button>
    </fieldset>
  );
}
