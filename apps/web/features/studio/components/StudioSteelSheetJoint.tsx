'use client';
import type { SteelBoltOpen, SteelJointView } from '@heliogrid/data/react';
import type { SteelBolt } from '@heliogrid/domain';
import { type StudioCanvasWords, sliderWords } from '@heliogrid/i18n';
import { useTranslate } from '@heliogrid/i18n/react';
import { Pressable, ShellGlyph, Slider, useFormat } from '@heliogrid/ui';
import type { Ref } from 'react';
import { SheetChoice, type SheetStudio, StudioSteelSheetFrame } from './StudioSteelSheetFrame';

/** A bolt by its maker's name: `M12 × 30`. Never translated. */
export const boltName = (bolt: Pick<SteelBolt, 'd' | 'long'>): string =>
  `M${bolt.d} × ${bolt.long}`;

/** One bolt open (`M20`): its thickness, its length — none too short for what it goes through — and how many. */
function BoltOpen({
  open,
  studio,
  words,
}: {
  open: SteelBoltOpen;
  studio: SheetStudio;
  words: StudioCanvasWords;
}) {
  const t = useTranslate();
  const format = useFormat();
  const own = words.steel.rows.bolt;
  const { moves } = studio.steel.hand;
  const { bolt, joint } = open;
  const editable = studio.editing.kind === 'editor';
  const set = (next: Partial<Pick<SteelBolt, 'd' | 'long' | 'n'>>) =>
    moves.bolt(joint, { d: bolt.d, long: bolt.long, n: bolt.n, ...next });
  return (
    <>
      <div className="hg-steel-hand-field">
        <span className="hg-steel-hand-row-name">{own.size}</span>
        <div className="hg-steel-sizes" role="radiogroup" aria-label={own.size}>
          {open.sizes.map((d) => (
            <SheetChoice key={d} on={d === bolt.d} disabled={!editable} onPress={() => set({ d })}>
              {`M${d}`}
            </SheetChoice>
          ))}
        </div>
      </div>
      <div className="hg-steel-hand-field">
        <span className="hg-steel-hand-row-name">{own.long}</span>
        <div className="hg-steel-sizes" role="radiogroup" aria-label={own.long}>
          {open.longs.map((long) => (
            <SheetChoice
              key={long}
              on={long === bolt.long}
              disabled={!editable}
              onPress={() => set({ long })}
            >
              {format.withUnit(long, 'mm')}
            </SheetChoice>
          ))}
        </div>
      </div>
      <div className="hg-sheet-row hg-steel-number" data-open="true">
        <div className="hg-sheet-row-head">
          <span className="hg-sheet-row-label">{own.count}</span>
          <span className="hg-sheet-row-value">
            <span className="hg-sheet-number-value">{bolt.n}</span>
          </span>
        </div>
        <Slider
          value={bolt.n}
          min={1}
          max={open.most}
          step={1}
          label={own.count}
          labelSpokenOnly
          format={(n) => String(n)}
          words={sliderWords(t)}
          disabled={!editable}
          onCommit={(n) => {
            if (n !== bolt.n) set({ n });
          }}
        />
      </div>
      <p className="hg-steel-hand-line">
        {own.torque(bolt.torqueNm === null ? null : format.withUnit(bolt.torqueNm, 'Nm'))}
      </p>
    </>
  );
}

/**
 * The bolts of a joint (`T-M05-005`, `M11`, `M20`): each bolt, what it holds together and how many, the
 * clamp's torque; a tap on a bolt opens its sizes, where one too short for what it goes through is not
 * offered. *This joint · This row · All 11 rows*.
 */
export function StudioSteelSheetJoint({
  joint,
  studio,
  words,
  footRef,
}: {
  joint: SteelJointView;
  studio: SheetStudio;
  words: StudioCanvasWords;
  footRef: Ref<HTMLElement> | null;
}) {
  const format = useFormat();
  const own = words.steel.rows.bolt;
  const { moves } = studio.steel.hand;
  const { open } = joint;
  if (open !== null) {
    return (
      <StudioSteelSheetFrame
        name="bolt"
        title={own.joint(open.joint)}
        sub={boltName(open.bolt)}
        scope={joint.scope}
        part={words.steel.rows.scope.joint}
        back={{ label: own.back, onPress: () => moves.openBolt(null) }}
        {...{ studio, words, footRef }}
      >
        <BoltOpen open={open} studio={studio} words={words} />
      </StudioSteelSheetFrame>
    );
  }
  return (
    <StudioSteelSheetFrame
      name="joint"
      title={own.title}
      scope={joint.scope}
      part={words.steel.rows.scope.joint}
      {...{ studio, words, footRef }}
    >
      <div className="hg-steel-hand-list">
        {joint.bolts.map((line) => (
          <Pressable
            key={line.joint}
            className="hg-steel-more-item"
            accessibilityLabel={own.change(boltName(line.bolt))}
            onPress={() => moves.openBolt(line.joint)}
          >
            <ShellGlyph name="bolt" size="md" tone="current" />
            <span className="hg-steel-more-said">
              <b>{boltName(line.bolt)}</b>
              <span>{`${own.line(line.joint, line.bolt.n)} · ${own.finish(line.bolt.finish)}`}</span>
            </span>
            <ShellGlyph name="chevron-right" size="md" tone="current" />
          </Pressable>
        ))}
      </div>
      {joint.clampNm === null ? null : (
        <div className="hg-steel-hand-row">
          <ShellGlyph name="wrench" size="md" tone="current" />
          <span className="hg-steel-more-said">
            <b>{own.clampNm}</b>
            <span>{own.clampWhy}</span>
          </span>
          <b className="hg-steel-hand-value">{format.withUnit(joint.clampNm, 'Nm')}</b>
        </div>
      )}
    </StudioSteelSheetFrame>
  );
}
