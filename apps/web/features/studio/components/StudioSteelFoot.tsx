'use client';
import type { SteelScreen, StudioScreen } from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Button } from '@heliogrid/ui';
import type { Ref } from 'react';
import { StudioPanelsNotice } from './StudioPanelsNotice';
import { awayAtFoot, StudioSteelAwayFoot } from './StudioSteelAway';
import { StudioSteelCard } from './StudioSteelCard';
import { StudioSteelEngineer } from './StudioSteelEngineer';
import { StudioSteelFrames } from './StudioSteelFrames';
import { StudioSteelMore } from './StudioSteelMore';
import { StudioSteelNotes } from './StudioSteelNotes';
import { steelLegSheet } from './StudioSteelPartSheets';
import { steelRoofSheet } from './StudioSteelRoofSheets';
import { StudioSteelRowNumber } from './StudioSteelRowNumber';
import { StudioSteelSheetChange } from './StudioSteelSheetChange';
import { steelHandSheet } from './StudioSteelSheets';
import { StudioSteelViews } from './StudioSteelViews';
import { StudioSteelWalkFootLine, walkLineAtFoot } from './StudioSteelWalkLine';
import { StudioSteelWalks } from './StudioSteelWalks';
import { StudioWeather } from './StudioWeather';

type SteelStudio = Pick<
  StudioScreen,
  | 'steel'
  | 'canRedo'
  | 'moves'
  | 'measure'
  | 'editing'
  | 'units'
  | 'numberEntry'
  | 'canUndo'
  | 'panels'
>;

/**
 * What stands open at the foot of the Structure step (`T-M05-005`), one part at a time, by what holds
 * it (`SteelScreen.held`): the card, More, the notes, a view, the weather, a row's number, the
 * company's frames, the engineer's list, a part's sheet, a question of the card, the walkways, or the
 * line that says the steel could not be made (`E07`). `null` with none, where the step's bar stands.
 * What changed while away and a rail the rule asks hold the foot on a phone only.
 */
export function StudioSteelFoot({
  studio,
  words,
  phone,
  footRef,
  onSite,
}: {
  studio: SteelStudio;
  words: StudioCanvasWords;
  phone: boolean;
  footRef: Ref<HTMLElement> | null;
  /** Site details, where the weather's district is set; `null` for a reader who may not change it. */
  onSite: (() => void) | null;
}) {
  const { steel, units } = studio;
  const { held, moves } = steel;
  if (!steel.here || held === null) return null;
  const facts = { studio, words, footRef };
  switch (held.kind) {
    case 'card':
      return (
        <StudioSteelCard
          {...{ moves, words, phone, units, footRef }}
          card={held.card}
          roofs={steel.roofs.moves}
          change={
            <StudioSteelSheetChange hand={steel.hand} words={words} editable={steel.editable} />
          }
        />
      );
    case 'more':
      return <StudioSteelMore {...{ studio, words, phone, footRef }} />;
    case 'notes':
      return <StudioSteelNotes notes={held.notes} {...{ moves, words, footRef }} />;
    case 'view':
      return <StudioSteelViews {...{ studio, words, phone, footRef }} />;
    case 'weather':
      return <StudioWeather weather={held.weather} {...{ words, phone, footRef, onSite }} />;
    case 'number':
      return <StudioSteelRowNumber {...{ studio, words, footRef }} />;
    case 'frames':
      return <StudioSteelFrames frames={held.frames} {...{ words, phone, units, footRef }} />;
    case 'engineer':
      return <StudioSteelEngineer engineer={held.engineer} {...{ words, units, footRef }} />;
    case 'legs':
      return steelLegSheet(facts);
    case 'hand':
      return steelHandSheet(facts);
    case 'roofs':
      return steelRoofSheet(facts);
    case 'walks':
      return (
        <StudioSteelWalks
          walks={steel.walks}
          undo={studio.moves.undo}
          {...{ words, phone, units, footRef }}
          canUndo={studio.canUndo}
        />
      );
    case 'failed':
      return <SteelFailed said={steel.said} {...{ moves, words, footRef }} />;
    case 'away':
      return awayAtFoot(steel, phone) ? (
        <StudioSteelAwayFoot steel={steel} words={words} footRef={footRef} />
      ) : null;
    case 'walk_line':
      return walkLineAtFoot(steel, phone) ? (
        <StudioSteelWalkFootLine steel={steel} words={words} units={units} footRef={footRef} />
      ) : null;
  }
}

/**
 * The steel could not be made (`E07`): the panels stay. Before any steel is chosen *Go on without* puts
 * the card aside; with steel chosen it stays saved, so *Try again* is the only way on.
 */
function SteelFailed({
  said,
  moves,
  words,
  footRef,
}: {
  said: SteelScreen['said'];
  moves: SteelScreen['moves'];
  words: StudioCanvasWords;
  footRef: Ref<HTMLElement> | null;
}) {
  const chosen = said?.kind === 'failed' && said.chosen;
  return (
    <StudioPanelsNotice
      title={words.steel.failed}
      lines={[chosen ? words.steel.failedKept : words.steel.failedWhy]}
      words={words}
      footRef={footRef}
      onClose={chosen ? null : moves.goWithout}
      wide
      act={
        <>
          {chosen ? null : (
            <Button variant="ghost" size="md" onClick={moves.goWithout}>
              {words.steel.without}
            </Button>
          )}
          <Button variant="primary" size="md" onClick={moves.retry}>
            {words.steel.retry}
          </Button>
        </>
      }
    />
  );
}
