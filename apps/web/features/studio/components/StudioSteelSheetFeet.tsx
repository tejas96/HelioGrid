'use client';
import type { TranslatedText } from '@heliogrid/contracts';
import {
  STEEL_FEET_CHOICES,
  type SteelFeetChoice,
  type SteelFeetView,
} from '@heliogrid/data/react';
import { type MeasurementSystem, STEEL_SLAB_MM } from '@heliogrid/domain';
import { type StudioCanvasWords, sliderWords } from '@heliogrid/i18n';
import { useTranslate } from '@heliogrid/i18n/react';
import { Button, SegmentedControl, ShellGlyph, Slider, Switch, useFormat } from '@heliogrid/ui';
import type { Ref } from 'react';
import { SheetChoice, type SheetStudio, StudioSteelSheetFrame } from './StudioSteelSheetFrame';

/** The slab's picture: its room, the margin round the drawing, and the slab's edge, in its own units. */
const VIEW = { w: 320, h: 96, pad: 12, edge: 4, dim: 16 } as const;
/** The plate's two bolts stand this far apart in the picture, and the plate this far past them. */
const BOLTS_APART = 76;
const PLATE_PAST = 20;
/** The plate's thickness in the picture, and the slab slider's step in mm. */
const PLATE = 5;
const SLAB_STEP_MM = 5;

/** The slab with the bolt in it, true to size: its thickness, the bolt's depth, the plate on top. */
function SlabPicture({
  slabMm,
  depthMm,
  said,
}: {
  slabMm: number;
  depthMm: number;
  said: TranslatedText;
}) {
  const scale = (VIEW.h - VIEW.pad * 2) / Math.max(slabMm, depthMm, 1);
  const top = VIEW.pad;
  const slab = slabMm * scale;
  const bolt = depthMm * scale;
  const left = (VIEW.w - BOLTS_APART) / 2;
  const right = left + BOLTS_APART;
  const far = VIEW.w - VIEW.dim;
  return (
    <svg className="hg-steel-slab" viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} role="img" aria-label={said}>
      <rect
        className="hg-steel-slab-body"
        x={VIEW.edge}
        y={top}
        width={VIEW.w - VIEW.edge * 2}
        height={slab}
      />
      <rect
        className="hg-steel-slab-plate"
        x={left - PLATE_PAST}
        y={top - PLATE}
        width={right - left + PLATE_PAST * 2}
        height={PLATE}
      />
      {[left, right].map((x) => (
        <line key={x} className="hg-steel-slab-bolt" x1={x} x2={x} y1={top} y2={top + bolt} />
      ))}
      <line className="hg-steel-slab-dim" x1={VIEW.dim} x2={VIEW.dim} y1={top} y2={top + slab} />
      <line className="hg-steel-slab-dim" x1={far} x2={far} y1={top} y2={top + bolt} />
    </svg>
  );
}

/** The blocks offered, each its size and own weight, and how they stand on the slab. */
function Blocks({
  feet,
  kind,
  studio,
  words,
}: {
  feet: SteelFeetView;
  kind: 'block' | 'tied';
  studio: SheetStudio;
  words: StudioCanvasWords['steel']['rows']['feet'];
}) {
  const format = useFormat();
  const { moves } = studio.steel.hand;
  const editable = studio.editing.kind === 'editor';
  return (
    <>
      <div className="hg-steel-hand-blocks" role="radiogroup" aria-label={words.title}>
        {feet.blocks.map((block) => (
          <SheetChoice
            key={block.mm.join()}
            on={block.on}
            disabled={!editable}
            onPress={() => moves.foot(kind, block.mm)}
          >
            <span>{block.mm.join(' × ')}</span>
            <small>{format.withUnit(block.kg, 'kg')}</small>
          </SheetChoice>
        ))}
      </div>
      <p className="hg-steel-hand-line">
        {words.blocksSay} {words.tiedSay(feet.tiedBars)}
      </p>
    </>
  );
}

/** The slab the bolts go into: drawn true to size, its thickness, and cables or hollows in it. */
function Slab({
  slab,
  studio,
  words,
}: {
  slab: NonNullable<SteelFeetView['slab']>;
  studio: SheetStudio;
  words: StudioCanvasWords['steel']['rows']['feet'];
}) {
  const t = useTranslate();
  const format = useFormat();
  const { moves } = studio.steel.hand;
  const editable = studio.editing.kind === 'editor';
  const mm = (value: number) => format.withUnit(value, 'mm');
  const thick = slab.mm ?? slab.startMm;
  return (
    <>
      <SlabPicture
        slabMm={thick}
        depthMm={slab.depthMm}
        said={words.slabPicture(mm(thick), mm(slab.depthMm))}
      />
      <p className="hg-steel-hand-line" data-warn={slab.depthMm < slab.anchorMm}>
        <ShellGlyph name="alert-triangle" size="sm" tone="current" />
        {words.depth(mm(slab.depthMm), format.withUnit(slab.sharePct, '%'))}
      </p>
      <div className="hg-sheet-row hg-steel-number" data-open="true">
        <div className="hg-sheet-row-head">
          <span className="hg-sheet-row-label">{words.thickness}</span>
          <span className="hg-sheet-row-value">
            <span className="hg-sheet-number-value">{mm(thick)}</span>
          </span>
        </div>
        <Slider
          value={thick}
          min={STEEL_SLAB_MM.min}
          max={STEEL_SLAB_MM.max}
          step={SLAB_STEP_MM}
          label={words.thickness}
          labelSpokenOnly
          format={mm}
          words={sliderWords(t)}
          disabled={!editable}
          onCommit={(value) => moves.slab(value)}
        />
        {slab.mm === null ? (
          <span className="hg-steel-number-range">{words.notSaid(mm(slab.startMm))}</span>
        ) : null}
      </div>
      <Switch
        checked={slab.has !== null}
        label={words.cables}
        description={words.cablesWhy}
        toggleAt="end"
        disabled={!editable}
        onChange={(on) => moves.slab(slab.mm, on ? 'cables' : null)}
      />
      {slab.has === null || !editable ? null : (
        <Button variant="secondary" size="md" onClick={() => moves.foot('block')}>
          {words.useBlocks}
        </Button>
      )}
    </>
  );
}

/** The line beside *Undo*: the blocks and their weight on the roof, or the feet on bolts. */
function useCountSaid(
  feet: SteelFeetView,
  kind: SteelFeetChoice | null,
  words: StudioCanvasWords['steel']['rows']['feet'],
  units: MeasurementSystem,
): string | null {
  const format = useFormat();
  const { count } = feet;
  if (kind === 'bolt')
    return words.boltsCount(count.feet, format.steelLength(count.longerM, units));
  return count.kg === null ? null : words.blocksCount(count.feet, format.withUnit(count.kg, 'kg'));
}

/**
 * What a leg stands on (`T-M05-005`, `M12`, `M13`): blocks, tied blocks or bolts, a block's size and
 * its own weight; on bolts the slab drawn with the bolt in true size, its thickness, and whether
 * cables or hollows run in it — then bolts go and blocks are offered. *This foot · This row · All 11
 * rows*; blocks or bolts for a row or all write the row's hold with its steel.
 */
export function StudioSteelSheetFeet({
  feet,
  studio,
  words,
  footRef,
}: {
  feet: SteelFeetView;
  studio: SheetStudio;
  words: StudioCanvasWords;
  footRef: Ref<HTMLElement> | null;
}) {
  const format = useFormat();
  const own = words.steel.rows.feet;
  const { moves } = studio.steel.hand;
  const editable = studio.editing.kind === 'editor';
  const kind = STEEL_FEET_CHOICES.find((one) => one === feet.kind) ?? null;
  const said = useCountSaid(feet, kind, own, studio.units);
  // The card's own line for it: "Cyclones passed near here: feet start tied to the slab".
  const why = feet.tied;
  const wind = why?.kind === 'wind' ? format.withUnit(why.kmh, 'km/h') : '';
  const tied = why === null ? null : words.steel.noteLine({ kind: 'cyclones', why }, wind);
  const onSlab = feet.choices.length > 0;
  return (
    <StudioSteelSheetFrame
      name="feet"
      title={own.title}
      scope={onSlab ? feet.scope : null}
      part={words.steel.rows.scope.foot}
      said={said}
      {...{ studio, words, footRef }}
    >
      {onSlab ? (
        <SegmentedControl
          ariaLabel={own.title}
          value={kind ?? ''}
          options={feet.choices.map((one) => ({ value: one, label: own.kind[one] }))}
          onChange={(value) => {
            const choice = STEEL_FEET_CHOICES.find((one) => one === value);
            if (choice !== undefined && editable) moves.foot(choice);
          }}
        />
      ) : (
        <p className="hg-steel-hand-line">{own.other}</p>
      )}
      {tied === null || kind === 'bolt' ? null : <p className="hg-steel-hand-line">{tied}</p>}
      {kind === 'block' || kind === 'tied' ? (
        <Blocks feet={feet} kind={kind} studio={studio} words={own} />
      ) : null}
      {feet.slab === null ? null : <Slab slab={feet.slab} studio={studio} words={own} />}
    </StudioSteelSheetFrame>
  );
}
