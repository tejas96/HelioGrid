'use client';
import type { SteadyStudio, SteelBarView, SteelPlace } from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Button, Pressable, ShellGlyph, type ShellGlyphName, useFormat } from '@heliogrid/ui';
import type { ReactNode } from 'react';
import { useFlashOn } from '../hooks/use-flash-on';
import { SteelSectionGlyph } from './StudioSteelArt';
import { StudioSteelPart } from './StudioSteelPart';

interface BarFacts {
  readonly studio: Pick<SteadyStudio, 'steel' | 'editing' | 'canUndo' | 'moves' | 'units'>;
  readonly words: StudioCanvasWords;
  readonly phone: boolean;
  /** *Done*: back to the lead's designs, saved. */
  readonly onLeave: () => void;
}

const PLACE_GLYPH: Readonly<Record<SteelPlace, ShellGlyphName>> = {
  sizes: 'ruler',
  parts: 'list-bullet',
  plan: 'dots-square',
  weather: 'wind',
};

/** A place on the bar: its glyph over its word, and a count where something waits there. */
function Place({
  glyph,
  label,
  count = 0,
  said,
  on,
  onPress,
}: {
  glyph: ShellGlyphName;
  label: string;
  count?: number;
  /** What the count says to a screen reader. */
  said?: string;
  /** A place that is a switch (*Sizes*): whether it is on; absent for a place that opens. */
  on?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      className="hg-steel-place"
      accessibilityLabel={count > 0 && said !== undefined ? `${label}, ${said}` : label}
      {...(on === undefined ? {} : { accessibilityState: { selected: on } })}
      onPress={onPress}
    >
      <span className="hg-steel-place-glyph">
        <ShellGlyph name={glyph} size="md" tone="current" />
        {count > 0 ? (
          <span className="hg-steel-count" aria-hidden="true">
            {count}
          </span>
        ) : null}
      </span>
      <span>{label}</span>
    </Pressable>
  );
}

/** The steel in one line: its name (a press brings the card again), legs, kilos and bars to buy. */
function SteelSaid({ bar, facts }: { bar: SteelBarView; facts: BarFacts }) {
  const format = useFormat();
  const { words, phone, studio } = facts;
  const flashing = useFlashOn(studio.steel.flash);
  const frame = bar.frame === null ? null : words.steel.frame(bar.frame, bar.material);
  const name = frame === null ? null : words.steel.barName(frame, bar.others);
  const named = (
    <>
      {bar.size === null ? null : <SteelSectionGlyph size={bar.size} />}
      <span className="hg-steel-bar-name">{name}</span>
    </>
  );
  const figure = (shown: string | null, short = false) =>
    shown === null ? <span className="hg-panel-bone" data-short={short} /> : <span>{shown}</span>;
  return (
    <>
      {studio.editing.kind === 'editor' && name !== null ? (
        <Pressable
          className="hg-steel-bar-steel"
          accessibilityLabel={words.steel.chooseAgain(name)}
          onPress={studio.steel.moves.openCard}
        >
          {named}
          <ShellGlyph name="chevron" size="sm" tone="current" />
        </Pressable>
      ) : (
        <span className="hg-steel-bar-steel">{named}</span>
      )}
      <span
        className="hg-steel-bar-figures"
        data-coming={bar.coming}
        data-flash={flashing.size > 0}
        aria-live="polite"
      >
        {figure(bar.legs === null ? null : words.steel.legs(bar.legs), true)}
        {figure(bar.kg === null ? null : format.withUnit(Math.round(bar.kg), 'kg'))}
        {phone
          ? null
          : figure(
              bar.bars === null
                ? null
                : words.steel.bars(bar.bars, format.steelLength(bar.barM, studio.units)),
            )}
      </span>
    </>
  );
}

/**
 * The Structure step at rest (`T-M05-005`, `M02`, `E13`): the steel in one line, its places, and one
 * blue button. A phone puts the places in a second row with Undo first, under the thumb; a laptop holds
 * it all in one line. A place shows once its screen is there: no control is dead (`F7-48`).
 */
function SteelBar({ bar, facts }: { bar: SteelBarView; facts: BarFacts }) {
  const { studio, words, phone, onLeave } = facts;
  const { steel } = studio;
  const editable = studio.editing.kind === 'editor';
  return (
    <span className="hg-steel-bar" data-phone={phone}>
      <SteelSaid bar={bar} facts={facts} />
      <span className="hg-steel-places">
        {phone && editable ? (
          <Place glyph="undo" label={words.undo} onPress={studio.moves.undo} />
        ) : null}
        {steel.places.map((place) => (
          <Place
            key={place}
            glyph={PLACE_GLYPH[place]}
            label={words.steel.place[place]}
            {...(place === 'sizes' && { on: steel.sizesOn })}
            onPress={() => steel.moves.openPlace(place)}
          />
        ))}
        <Place
          glyph="dots"
          label={words.steel.place.more}
          count={bar.notes}
          said={words.steel.notesWaiting(bar.notes)}
          onPress={steel.moves.openMore}
        />
      </span>
      <span className="hg-steel-next">
        <Button variant="primary" size="md" onClick={onLeave}>
          {words.steel.done}
        </Button>
      </span>
    </span>
  );
}

/** One line and its acts, while there is no steel to show. */
function SaidLine({ glyph, line, acts }: { glyph: ReactNode; line: string; acts: ReactNode }) {
  return (
    <span className="hg-panels-pill hg-steel-said">
      {glyph}
      <span className="hg-steel-said-line">{line}</span>
      {acts === null ? null : <span className="hg-steel-said-acts">{acts}</span>}
    </span>
  );
}

/**
 * The foot of the Structure step at rest: its bar, or the one line it says while there is no steel to
 * show — no panels yet (`E06`), making it (`M01`, after 0.4 s), or none chosen (`M23`). `null` while the
 * card or another part holds the foot.
 */
export function StudioSteelBar(facts: BarFacts) {
  const { studio, words, onLeave } = facts;
  const { bar, said, moves, editable, sizes } = studio.steel;
  // A part picked on the steel stands in the bar's own place (`M06`).
  const part = sizes?.part ?? null;
  if (bar !== null && part !== null)
    return <StudioSteelPart {...{ part, studio, words }} phone={facts.phone} />;
  if (bar !== null) return <SteelBar bar={bar} facts={facts} />;
  if (said === null || said.kind === 'failed') return null;
  if (said.kind === 'making') {
    return (
      <SaidLine
        glyph={<span className="hg-steel-spin" aria-hidden="true" />}
        line={words.steel.making}
        acts={null}
      />
    );
  }
  if (said.kind === 'no_panels') {
    return (
      <SaidLine
        glyph={<ShellGlyph name="solar-panel" size="md" tone="current" />}
        line={words.steel.noPanels}
        acts={
          <Button variant="primary" size="md" onClick={moves.toPanels}>
            {words.steel.backTo(words.step('panels'))}
          </Button>
        }
      />
    );
  }
  return (
    <SaidLine
      glyph={<ShellGlyph name="canopy" size="md" tone="accent" />}
      line={words.steel.none(said.panels)}
      acts={
        editable ? (
          <>
            <Button variant="ghost" size="md" onClick={onLeave}>
              {words.steel.without}
            </Button>
            <Button variant="primary" size="md" onClick={moves.openCard}>
              {words.steel.choose}
            </Button>
          </>
        ) : null
      }
    />
  );
}
