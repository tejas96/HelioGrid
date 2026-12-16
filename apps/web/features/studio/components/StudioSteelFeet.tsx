'use client';
import type { SteelRoofMoves, SteelThingsView } from '@heliogrid/data/react';
import type { MeasurementSystem } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Button, useFormat } from '@heliogrid/ui';
import type { Ref } from 'react';
import { StudioPanelsNote } from './StudioPanelsNote';
import { StudioPanelsNotice } from './StudioPanelsNotice';

/**
 * The legs that met a thing on the floor (`T-M05-005`, `E01`, `E02`), once the steel stands: legs with
 * no free place first — the thing the first stands on named as the 3D names it, the camera there, and
 * its two ways on, a beam over it from the legs beside it, or the row moved in Panels — else one line
 * for the legs that moved off a thing, with *Show*. × lets it be until the next yes; the engineer's
 * list keeps every place.
 */
export function StudioSteelFeet({
  feet,
  moves,
  words,
  units,
  footRef,
}: {
  feet: SteelThingsView;
  moves: SteelRoofMoves;
  words: StudioCanvasWords;
  units: MeasurementSystem;
  footRef: Ref<HTMLElement> | null;
}) {
  const format = useFormat();
  const said = words.steel.roofs.sheets.feet;
  const { stuck, moved } = feet;
  if (stuck !== null) {
    const thing =
      stuck.named === null ? said.thing(stuck.thing) : said.named(words.objectKind(stuck.named));
    return (
      <StudioPanelsNotice
        title={said.stuck(stuck.legs, thing, stuck.others)}
        lines={[stuck.beam ? said.stuckWhy(stuck.legs) : said.stuckEnd(stuck.legs)]}
        words={words}
        footRef={footRef}
        onClose={moves.feetSeen}
        wide
        act={
          <>
            <Button variant={stuck.beam ? 'ghost' : 'primary'} size="md" onClick={moves.toPanels}>
              {said.moveRow}
            </Button>
            {stuck.beam ? (
              <Button variant="primary" size="md" onClick={moves.beamOver}>
                {said.beam}
              </Button>
            ) : null}
          </>
        }
      />
    );
  }
  if (moved === null) return null;
  const by = format.steelLength(moved.byM, units);
  return (
    <StudioPanelsNote
      title={said.show}
      glyph="info"
      line={said.moved(moved.lines, by, said.thing(moved.thing))}
      act={
        <Button variant="ghost" size="md" onClick={moves.lookFeet}>
          {said.show}
        </Button>
      }
      close={words.closeCard}
      onClose={moves.feetSeen}
      footRef={footRef}
    />
  );
}
