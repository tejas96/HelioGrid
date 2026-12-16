'use client';
import type { SteelRoofMoves, SteelThingsView } from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Button, useFormat } from '@heliogrid/ui';
import type { Ref } from 'react';
import { StudioPanelsNote } from './StudioPanelsNote';
import { StudioPanelsNotice } from './StudioPanelsNotice';

/** A leg moves by centimetres: the line says it so. */
const CM = 100;

/**
 * The legs that met a thing on the floor (`T-M05-005`, `E01`, `E02`), once the steel stands: a leg
 * with no free place first — its two ways on, a beam over it from the legs beside it, or the row moved
 * in Panels — else one line for the legs that moved off a thing, with *Show*. × lets it be until the
 * next yes; the engineer's list keeps every place.
 */
export function StudioSteelFeet({
  feet,
  moves,
  words,
  footRef,
}: {
  feet: SteelThingsView;
  moves: SteelRoofMoves;
  words: StudioCanvasWords;
  footRef: Ref<HTMLElement> | null;
}) {
  const format = useFormat();
  const said = words.steel.roofs.sheets.feet;
  const { stuck, moved } = feet;
  if (stuck !== null) {
    return (
      <StudioPanelsNotice
        title={said.stuck(stuck.legs, said.thing(stuck.thing))}
        lines={[stuck.beam ? said.stuckWhy : said.stuckEnd]}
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
  const by = format.withUnit(Math.round(moved.byM * CM), 'cm');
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
