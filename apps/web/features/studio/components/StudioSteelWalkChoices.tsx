'use client';
import type { TranslatedText } from '@heliogrid/contracts';
import type { WalkOneView } from '@heliogrid/data/react';
import { STEEL_KG_M2, STEEL_WALK_WIDTH_M, type WalkFault } from '@heliogrid/domain';
import { sliderWords } from '@heliogrid/i18n';
import { useTranslate } from '@heliogrid/i18n/react';
import {
  Button,
  Chip,
  IconButton,
  Input,
  Pressable,
  ShellGlyph,
  Slider,
  useFormat,
} from '@heliogrid/ui';
import { useState } from 'react';
import type { WalksFacts } from './walks-facts';

/**
 * The parts of one walkway's sheet (`T-M05-005`, §7.6, `K02`): a number as a slider with − and + and a
 * switch to type it, the kinds that fit with the rest behind *Other kinds*, what it is made of with a
 * person's own, and one fault with the act that answers it.
 */

/** Widths and heights move by 5 cm. */
const STEP_M = 0.05;

/** A number as a slider with − and +, and a small switch to type it. */
export function WalkNumber({
  label,
  metres,
  range,
  ticks,
  onSet,
  facts,
}: {
  label: TranslatedText;
  metres: number;
  range: { readonly min: number; readonly max: number };
  ticks?: readonly { readonly value: number; readonly label: TranslatedText }[];
  onSet: (metres: number) => void;
  facts: WalksFacts;
}) {
  const t = useTranslate();
  const format = useFormat();
  const [typing, setTyping] = useState(false);
  const [held, setHeld] = useState<number | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const text = (value: number) => format.roofLength(value, facts.units, false);
  const typed = (given: string) => {
    const value = Number.parseFloat(given.replace(',', '.'));
    if (Number.isFinite(value) && value >= range.min && value <= range.max) onSet(value);
    setDraft(null);
    setTyping(false);
  };
  return (
    <div className="hg-walks-number">
      <span className="hg-walks-number-head">
        <span className="hg-walks-label">{label}</span>
        <b>{text(held ?? metres)}</b>
        <IconButton
          label={typing ? facts.words.slideIt(label) : facts.words.typeIt(label)}
          variant="ghost"
          pressed={typing}
          onClick={() => setTyping((now) => !now)}
        >
          <ShellGlyph name="keyboard" size="md" />
        </IconButton>
      </span>
      {typing ? (
        <Input
          label={label}
          labelSpokenOnly
          type="decimal"
          density="functional"
          value={draft ?? String(metres)}
          onChange={setDraft}
          onCommit={typed}
          focusRequest={1}
        />
      ) : (
        <Slider
          value={held ?? metres}
          min={range.min}
          max={range.max}
          step={STEP_M}
          label={label}
          labelSpokenOnly
          format={text}
          words={sliderWords(t)}
          {...(ticks === undefined ? {} : { ticks, nudge: 'step' as const })}
          onInput={setHeld}
          onCommit={(value) => {
            setHeld(null);
            onSet(value);
          }}
        />
      )}
    </div>
  );
}

/** The kinds that fit, and behind one quiet line the rest, each with why it does not fit. */
export function KindChoice({ one, facts }: { one: WalkOneView; facts: WalksFacts }) {
  const own = facts.words.steel.walks;
  const format = useFormat();
  const [others, setOthers] = useState(false);
  const fitting = one.kinds.filter((kind) => kind.fits);
  const rest = one.kinds.filter((kind) => !kind.fits);
  return (
    <div className="hg-walks-group">
      <span className="hg-walks-label">{own.one.kind}</span>
      <span className="hg-walks-chips">
        {fitting.map(({ kind }) => (
          <Chip key={kind} active={one.kind === kind} onClick={() => facts.walks.moves.kind(kind)}>
            {own.kind(kind)}
          </Chip>
        ))}
      </span>
      {rest.length === 0 ? null : (
        <Pressable className="hg-walks-other" onPress={() => setOthers((now) => !now)}>
          {own.one.otherKinds}
        </Pressable>
      )}
      {others ? (
        <ul className="hg-walks-misfits">
          {rest.map((fit) => (
            <li key={fit.kind}>
              <b>{own.kind(fit.kind)}</b>
              <span className="hg-panels-line">
                {fit.why === null
                  ? null
                  : own.misfit(fit.why, format.roofLength(fit.needM ?? 0, facts.units, false))}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** What it is made of: the kind's materials, or a person's own with its name, kilos and width. */
export function MadeChoice({ one, facts }: { one: WalkOneView; facts: WalksFacts }) {
  const own = facts.words.steel.walks;
  const [form, setForm] = useState(false);
  const [name, setName] = useState('');
  const [kg, setKg] = useState('');
  const [width, setWidth] = useState(String(one.widthM));
  const isOwn = typeof one.made === 'object';
  if (one.kind === 'path') return null;
  const kgM2 = Number.parseFloat(kg.replace(',', '.'));
  const widthM = Number.parseFloat(width.replace(',', '.'));
  const ready =
    name.trim().length > 0 &&
    kgM2 > 0 &&
    kgM2 <= STEEL_KG_M2.max &&
    widthM >= STEEL_WALK_WIDTH_M.min &&
    widthM <= STEEL_WALK_WIDTH_M.max;
  return (
    <div className="hg-walks-group">
      <span className="hg-walks-label">{own.one.made}</span>
      <span className="hg-walks-chips">
        {one.mades.map((made) => (
          <Chip key={made} active={one.made === made} onClick={() => facts.walks.moves.made(made)}>
            {own.made(made)}
          </Chip>
        ))}
        <Chip active={isOwn || form} onClick={() => setForm((now) => !now)}>
          {isOwn && typeof one.made === 'object' ? one.made.own : own.one.own}
        </Chip>
      </span>
      {form ? (
        <span className="hg-walks-own">
          <Input
            label={own.one.ownName}
            value={name}
            onChange={setName}
            maxLength={60}
            density="functional"
          />
          <Input
            label={own.one.ownKg}
            type="decimal"
            value={kg}
            onChange={setKg}
            density="functional"
          />
          <Input
            label={own.one.ownWidth}
            type="decimal"
            value={width}
            onChange={setWidth}
            density="functional"
          />
          <Button
            variant="secondary"
            size="md"
            disabled={!ready}
            onClick={() => {
              facts.walks.moves.own({ name, kgM2, widthM });
              setForm(false);
            }}
          >
            {own.one.ownUse}
          </Button>
        </span>
      ) : null}
    </div>
  );
}

/** One fault, in plain words, with the one act that answers it where there is one. */
export function FaultLine({ fault, facts }: { fault: WalkFault; facts: WalksFacts }) {
  const format = useFormat();
  const own = facts.words.steel.walks;
  const metres = (value: number) => format.roofLength(value, facts.units, false);
  const { moves } = facts.walks;
  const line = (() => {
    switch (fault.kind) {
      case 'no_rail': {
        const clause = fault.source.split(/[,;]/)[0]?.trim() ?? fault.source;
        const from = fault.fromM === null ? null : metres(fault.fromM);
        return own.fault.rail(fault.side, metres(fault.fallM), fault.toGround, clause, from);
      }
      case 'no_rule':
        return own.fault.noRule(metres(fault.fallM));
      case 'fragile':
        return own.fault.fragile(metres(2));
      case 'under_glass':
        return own.fault.underGlass(fault.row);
      case 'head_room':
        return own.fault.headRoom(metres(fault.headM), metres(fault.leastM));
      case 'span':
        return own.fault.span(metres(fault.spanM), metres(fault.mostM));
      case 'no_way_up':
        return own.fault.noWayUp;
      case 'loose_in_strip':
        return own.fault.loose;
    }
  })();
  const rail = fault.kind === 'no_rail' ? fault.side : null;
  return (
    <li className="hg-walks-fault">
      <ShellGlyph name="alert-triangle" size="sm" tone="current" />
      <span>{line}</span>
      {rail === null ? null : (
        <Button
          variant="ghost"
          size="sm"
          onClick={() =>
            rail === 'left' || rail === 'right' ? moves.edge(rail, 'rail') : moves.end(rail, true)
          }
        >
          {own.line.addRail}
        </Button>
      )}
    </li>
  );
}
