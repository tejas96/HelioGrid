'use client';
import type { WalkEdgeChoice, WalkOneView } from '@heliogrid/data/react';
import { STEEL_WALK_HEIGHT_M, STEEL_WALK_WIDTH_M, type WalkKindName } from '@heliogrid/domain';
import { Button, SegmentedControl, ShellGlyph, useFormat } from '@heliogrid/ui';
import { FaultLine, KindChoice, MadeChoice, WalkNumber } from './StudioSteelWalkChoices';
import type { WalksFacts } from './walks-facts';

/**
 * One walkway's choices (`T-M05-005`, §7.6, `K02`): its kind — only those that fit this roof, the rest behind
 * *Other kinds* with their reason —, what it is made of, its width and height, each edge on its own, its way
 * up, what holds it, and its faults. Each change stands at once and is one Undo; *This walkway · All
 * walkways* stays pinned above *Undo* and *Done*, and starts on this walkway each time.
 */

const EDGE_CHOICES: readonly WalkEdgeChoice[] = ['none', 'rail', 'toe', 'lifeline'];
const UPS = ['ladder', 'stairs', 'door', 'none'] as const;

/** Each edge on its own, the ends of a raised one, and its way up with what the rule asks of it. */
function EdgesAndUp({ one, facts }: { one: WalkOneView; facts: WalksFacts }) {
  const own = facts.words.steel.walks;
  const format = useFormat();
  const { moves } = facts.walks;
  const metres = (value: number) => format.roofLength(value, facts.units, false);
  const edgeOptions = EDGE_CHOICES.map((value) => ({
    value,
    label: {
      none: own.one.noRail,
      rail: own.one.rail,
      toe: own.one.toe,
      lifeline: own.one.lifeline,
    }[value],
  }));
  const upOptions = UPS.map((value) => ({
    value,
    label: {
      ladder: own.one.ladder,
      stairs: own.one.stairs,
      door: own.one.door,
      none: own.one.noUp,
    }[value],
  }));
  const closed = one.edges.start === 'rail' && one.edges.end === 'rail';
  const guarded = one.up !== null && one.up.guard !== 'none' && one.guardFrom !== null;
  return (
    <>
      {(['left', 'right'] as const).map((side) => (
        <div key={side} className="hg-walks-group">
          <SegmentedControl
            label={side === 'left' ? own.one.left : own.one.right}
            value={one.edges[side]}
            options={edgeOptions}
            onChange={(choice) => moves.edge(side, choice as WalkEdgeChoice)}
          />
          {one.guarded[side] ? <span className="hg-panels-line">{own.one.guarded}</span> : null}
        </div>
      ))}
      {one.heightM === null ? null : (
        <SegmentedControl
          label={own.one.ends}
          value={closed ? 'closed' : 'open'}
          options={[
            { value: 'closed', label: own.one.closed },
            { value: 'open', label: own.one.open },
          ]}
          onChange={(value) => moves.end('both', value === 'closed')}
        />
      )}
      <div className="hg-walks-group">
        <SegmentedControl
          label={own.one.up}
          value={one.up?.kind ?? 'none'}
          options={upOptions}
          onChange={(value) =>
            moves.up(value === 'none' ? null : (value as 'ladder' | 'stairs' | 'door'))
          }
        />
        {guarded && one.up !== null && one.guardFrom !== null ? (
          <span className="hg-panels-line">
            {own.one.guard(
              one.up.guard === 'cage',
              metres(one.guardFrom.fromM),
              one.guardFrom.source,
            )}
          </span>
        ) : null}
        {!guarded && one.up?.gate === true ? (
          <span className="hg-panels-line">{own.one.gate}</span>
        ) : null}
      </div>
    </>
  );
}

/** What the roof's slope asks, and the legs that carry a raised walkway on brackets. */
function SlopeAndLegs({ one, facts }: { one: WalkOneView; facts: WalksFacts }) {
  const own = facts.words.steel.walks.one;
  const format = useFormat();
  const { count, slope } = one;
  return (
    <>
      {slope.deg > 0 ? (
        <span className="hg-walks-slope hg-panels-line">
          <span>{own.slope(format.number(Math.round(slope.deg)))}</span>
          {slope.cleats ? <span>{own.cleats}</span> : null}
          {slope.steps ? <span>{own.steps}</span> : null}
          {slope.railBeside ? <span>{own.railBeside}</span> : null}
        </span>
      ) : null}
      {one.onLegs && count.legKg !== null ? (
        <p className="hg-panels-line">
          {own.onLegs(count.legs, format.withUnit(Math.round(count.legKg), 'kg'))}
        </p>
      ) : null}
    </>
  );
}

export function StudioSteelWalkOne({ one, ...facts }: WalksFacts & { one: WalkOneView }) {
  const { walks, words, footRef } = facts;
  const own = words.steel.walks;
  const format = useFormat();
  const { moves } = walks;
  const title = own.one.title(one.number);
  const metres = (value: number) => format.roofLength(value, facts.units, false);
  const { count } = one;
  const kg = one.kind === 'path' ? null : format.withUnit(Math.round(count.kg), 'kg');
  const grating = count.stringerLines > 0 || count.shortRails > 0 || count.clamps > 0;
  const kindNow: WalkKindName = one.kind;
  return (
    <section
      ref={footRef}
      className="hg-studio-glass hg-panels-card hg-steel-sheet hg-walks-sheet"
      data-part="steel-walk"
      aria-label={title}
    >
      <div className="hg-panels-page">
        <div className="hg-panels-head">
          <span className="hg-panels-names">
            <span className="hg-panels-title">{title}</span>
            <span className="hg-panels-line">{own.one.where(kindNow, one.where.rows)}</span>
          </span>
        </div>
        <div className="hg-walks-scroll">
          <KindChoice one={one} facts={facts} />
          <MadeChoice one={one} facts={facts} />
          <WalkNumber
            label={own.one.width}
            metres={one.widthM}
            range={STEEL_WALK_WIDTH_M}
            ticks={[
              { value: one.widths.rare, label: own.one.rare },
              { value: one.widths.busy, label: own.one.often },
            ]}
            onSet={moves.width}
            facts={facts}
          />
          {one.heightM === null ? null : (
            <WalkNumber
              label={own.one.height}
              metres={one.heightM}
              range={STEEL_WALK_HEIGHT_M}
              onSet={moves.height}
              facts={facts}
            />
          )}
          {one.fixes.length > 1 ? (
            <SegmentedControl
              label={own.one.held}
              value={one.fix}
              options={one.fixes.map((fix) => ({ value: fix, label: own.fix(fix) }))}
              onChange={(fix) => moves.fix(fix as WalkOneView['fix'])}
            />
          ) : (
            <p className="hg-walks-held">
              <span className="hg-walks-label">{own.one.held}</span>
              <span>{own.fix(one.fix)}</span>
            </p>
          )}
          <EdgesAndUp one={one} facts={facts} />
          <SlopeAndLegs one={one} facts={facts} />
          {one.faults.length === 0 ? null : (
            <ul className="hg-walks-faults">
              {one.faults.map((fault) => (
                <FaultLine
                  key={`${fault.kind}:${'side' in fault ? fault.side : ''}`}
                  fault={fault}
                  facts={facts}
                />
              ))}
            </ul>
          )}
          <span className="hg-walks-links">
            <Button variant="ghost" size="sm" onClick={moves.shape}>
              {own.one.path}
            </Button>
            <Button variant="ghost" size="sm" onClick={moves.remove}>
              {own.one.remove}
            </Button>
          </span>
        </div>
        {one.many > 1 ? (
          <SegmentedControl
            ariaLabel={own.one.thisOne}
            value={one.all ? 'all' : 'one'}
            options={[
              { value: 'one', label: own.one.thisOne },
              { value: 'all', label: own.one.all },
            ]}
            onChange={(value) => moves.all(value === 'all')}
          />
        ) : null}
        <div className="hg-panels-foot hg-walks-foot">
          <Button
            variant="ghost"
            size="md"
            disabled={!facts.canUndo}
            onClick={facts.undo}
            icon={<ShellGlyph name="undo" size="md" tone="current" />}
          >
            {words.undo}
          </Button>
          <span className="hg-walks-counted">
            {own.one.counted(metres(count.metres), kg, grating)}
          </span>
          <span className="hg-panels-acts">
            <Button variant="primary" size="md" onClick={moves.close}>
              {words.steel.done}
            </Button>
          </span>
        </div>
      </div>
    </section>
  );
}
