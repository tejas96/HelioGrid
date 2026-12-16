'use client';
import type { StudioScreen } from '@heliogrid/data/react';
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
import { StudioSteelViews, steelViewOpen } from './StudioSteelViews';
import { StudioSteelWalkFootLine, walkLineAtFoot } from './StudioSteelWalkLine';
import { StudioSteelWalks } from './StudioSteelWalks';
import { StudioWeather } from './StudioWeather';

type SteelStudio = Pick<
  StudioScreen,
  'steel' | 'canRedo' | 'moves' | 'measure' | 'editing' | 'units' | 'numberEntry' | 'canUndo'
>;

/**
 * What stands open at the foot of the Structure step (`T-M05-005`), one part at a time: the card,
 * More, the notes, or the line that says the steel could not be made (`E07`). `null` with none, where
 * the step's bar stands. A later part of the step — a part's sheet, Sizes, Parts, the leg plan — adds its
 * own case here, by the foot's kind (`StructureFoot`).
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
  const { steel } = studio;
  const { here, card, notes, said, foot, moves } = steel;
  if (!here) return null;
  if (notes !== null) return <StudioSteelNotes {...{ notes, moves, words, footRef }} />;
  if (foot?.kind === 'more') return <StudioSteelMore {...{ studio, words, phone, footRef }} />;
  if (steelViewOpen(foot)) return <StudioSteelViews {...{ studio, words, phone, footRef }} />;
  if (steel.weather !== null) {
    return <StudioWeather weather={steel.weather} {...{ words, phone, footRef, onSite }} />;
  }
  if (steel.number !== null) return <StudioSteelRowNumber {...{ studio, words, footRef }} />;
  if (steel.frames !== null) {
    const { units } = studio;
    return <StudioSteelFrames frames={steel.frames} {...{ words, phone, units, footRef }} />;
  }
  if (steel.engineer !== null) {
    const { units } = studio;
    return <StudioSteelEngineer engineer={steel.engineer} {...{ words, units, footRef }} />;
  }
  const facts = { studio, words, footRef };
  // A leg's sheet, a row's, a joint's or a foot's, then the card's questions and the floor.
  const sheet = steelLegSheet(facts) ?? steelHandSheet(facts) ?? steelRoofSheet(facts);
  if (sheet !== null) return sheet;
  if (steel.walks.open !== null) {
    const { units, canUndo } = studio;
    const undo = studio.moves.undo;
    return (
      <StudioSteelWalks walks={steel.walks} {...{ words, phone, units, footRef, undo, canUndo }} />
    );
  }
  if (card !== null) {
    return (
      <StudioSteelCard
        {...{ card, moves, words, phone, footRef }}
        roofs={steel.roofs.moves}
        change={
          <StudioSteelSheetChange hand={steel.hand} words={words} editable={steel.editable} />
        }
      />
    );
  }
  if (awayAtFoot(steel, phone))
    return <StudioSteelAwayFoot steel={steel} words={words} footRef={footRef} />;
  if (walkLineAtFoot(steel, phone))
    return (
      <StudioSteelWalkFootLine steel={steel} words={words} units={studio.units} footRef={footRef} />
    );
  if (said?.kind !== 'failed') return null;
  return (
    <StudioPanelsNotice
      title={words.steel.failed}
      lines={[words.steel.failedWhy]}
      words={words}
      footRef={footRef}
      onClose={moves.goWithout}
      wide
      act={
        <>
          <Button variant="ghost" size="md" onClick={moves.goWithout}>
            {words.steel.without}
          </Button>
          <Button variant="primary" size="md" onClick={moves.retry}>
            {words.steel.retry}
          </Button>
        </>
      }
    />
  );
}
