'use client';
import type { SteadyStudio, SteelBarView, SteelPlace } from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Button, Pressable, ShellGlyph, type ShellGlyphName, useFormat } from '@heliogrid/ui';
import { type ReactNode, useRef } from 'react';
import { useFlashOn } from '../hooks/use-flash-on';
import { footUndoOf, StudioFootUndo } from './StudioFootUndo';
import { SteelSectionGlyph } from './StudioSteelArt';
import { MORE_OPENER, type MoreStudio, StudioSteelMorePop, useMorePop } from './StudioSteelMore';
import { StudioSteelPart } from './StudioSteelPart';
import { WaitingCount, Working } from './StudioSteelTile';
import { stockLength } from './steel-bar-length';
import { holdsWord } from './steel-holds-word';

interface BarFacts {
  readonly studio: Pick<SteadyStudio, 'steel' | 'editing' | 'canUndo' | 'moves' | 'units'> &
    MoreStudio;
  readonly words: StudioCanvasWords;
  readonly phone: boolean;
  /** *Done*: back to the lead's designs, saved. */
  readonly onLeave: () => void;
}

const PLACE_GLYPH: Readonly<Record<SteelPlace, ShellGlyphName>> = {
  sizes: 'sizes',
  parts: 'list-bullet',
  plan: 'dots-square',
  weather: 'wind',
};

/** A place on the bar: its glyph over its word, and a count where something waits there. */
function Place({
  glyph,
  label,
  count = 0,
  coming = false,
  said,
  on,
  open,
  disabled = false,
  className = '',
  onPress,
}: {
  glyph: ShellGlyphName;
  label: string;
  count?: number;
  /** The steel the count is of is made again: the ring beside the count. */
  coming?: boolean;
  /** What the count says to a screen reader. */
  said?: string;
  /** A place that is a switch (*Sizes*): whether it is on; absent for a place that opens. */
  on?: boolean;
  /** A place whose part opens over it (More on a laptop): whether that part stands open. */
  open?: boolean;
  /** Off for now, still in its place (Undo with nothing to take back). */
  disabled?: boolean;
  className?: string;
  onPress: () => void;
}) {
  const state = {
    ...(on === undefined ? {} : { selected: on }),
    ...(open === undefined ? {} : { expanded: open }),
  };
  return (
    <Pressable
      className={`hg-steel-place ${className}`.trim()}
      accessibilityLabel={count > 0 && said !== undefined ? `${label}, ${said}` : label}
      accessibilityState={state}
      disabled={disabled}
      onPress={onPress}
    >
      <span className="hg-steel-place-glyph">
        <ShellGlyph name={glyph} size="md" tone="current" />
        {count > 0 ? <WaitingCount count={count} coming={coming} /> : null}
      </span>
      <span>{label}</span>
    </Pressable>
  );
}

/**
 * The steel's name: the frame most rows stand on — its legs and its rafters where a hand made them two
 * kinds — and how many other frames there are; `null` with none.
 */
function barNameOf(bar: SteelBarView, words: StudioCanvasWords['steel']) {
  const frame = bar.frame === null ? null : words.frame(bar.frame, bar.material);
  if (frame === null) return null;
  const kind = bar.rafters === null ? frame : words.mixedName(frame, bar.rafters);
  return words.barName(kind, bar.others);
}

/** The steel in one line: its name (a press brings the card again), legs, kilos and bars to buy. */
function SteelSaid({ bar, facts }: { bar: SteelBarView; facts: BarFacts }) {
  const format = useFormat();
  const { words, phone, studio } = facts;
  const flashing = useFlashOn(studio.steel.flash);
  const name = barNameOf(bar, words.steel);
  const named = (
    <>
      {bar.size === null ? null : <SteelSectionGlyph size={bar.size} />}
      <span className="hg-steel-bar-name">{name}</span>
    </>
  );
  const holds = holdsWord(bar, bar.frame, words.steel);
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
        data-flash={flashing.size > 0}
        aria-busy={bar.coming}
        aria-live="polite"
      >
        {/* Legs, or the rails of a frame lying on its roof: never "0 legs". */}
        {bar.legs === null ? figure(null, true) : holds === null ? null : figure(holds)}
        {/* Worked out again after a change: the last figures stand, never faded, the quiet ring beside
            the kilos until the new ones are in. */}
        {bar.kg === null ? (
          figure(null)
        ) : (
          <span className="hg-steel-bar-kg">
            {format.withUnit(Math.round(bar.kg), 'kg')}
            {bar.coming ? <Working /> : null}
          </span>
        )}
        {phone
          ? null
          : figure(
              bar.bars === null
                ? null
                : words.steel.bars(bar.bars, stockLength(format, bar.barM, studio.units)),
            )}
      </span>
    </>
  );
}

/**
 * The Structure step at rest (`T-M05-005`, `M02`, `E13`): the steel in one line, its places, and one
 * blue button. A phone puts the places in a second row with Undo first, under the thumb — always there,
 * off while there is nothing to take back; a laptop holds it all in one line, More opening over
 * its own button. A place shows once its screen is there: no control is dead (`F7-48`). A reader who
 * may only look has no Undo and no blue button: nothing of theirs is changed or saved (`E09`, `E10`);
 * More then holds no orange count, since its notes wait on an editor to set them.
 */
function SteelBar({ bar, facts }: { bar: SteelBarView; facts: BarFacts }) {
  const { studio, words, phone, onLeave } = facts;
  const { steel } = studio;
  const editable = studio.editing.kind === 'editor';
  const moreOpen = steel.held?.kind === 'more';
  const opener = useRef<HTMLSpanElement>(null);
  const pop = useMorePop(moreOpen && !phone, steel.moves.close, opener);
  return (
    <span className="hg-steel-bar" data-phone={phone}>
      <SteelSaid bar={bar} facts={facts} />
      <span className="hg-steel-places">
        {phone && editable ? (
          <Place
            glyph="undo"
            label={words.undo}
            disabled={!studio.canUndo}
            onPress={studio.moves.undo}
          />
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
        <span ref={opener} className="hg-steel-more-at">
          <Place
            glyph="dots"
            label={words.steel.place.more}
            count={editable ? bar.notes : 0}
            coming={bar.coming}
            said={words.steel.notesWaiting(bar.notes)}
            className={MORE_OPENER}
            {...(phone ? {} : { open: moreOpen })}
            onPress={moreOpen ? steel.moves.close : steel.moves.openMore}
          />
        </span>
      </span>
      {editable ? (
        <span className="hg-steel-next">
          <Button variant="primary" size="md" onClick={onLeave}>
            {words.steel.done}
          </Button>
        </span>
      ) : null}
      {moreOpen && !phone ? <StudioSteelMorePop studio={studio} words={words} panel={pop} /> : null}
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
  const { bar, said, moves, editable, sizes, held } = studio.steel;
  // On a phone More is a sheet that holds the foot by itself (`StudioSteelFoot`).
  if (facts.phone && held?.kind === 'more') return null;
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
  // On a phone Undo stands first: one Undo brings back the steel *No steel* took off.
  const undo = footUndoOf(studio, words.undo, facts.phone && editable);
  return (
    <SaidLine
      glyph={<ShellGlyph name="canopy" size="md" tone="accent" />}
      line={words.steel.none(said.panels)}
      acts={
        editable ? (
          <>
            {undo === null ? null : <StudioFootUndo undo={undo} />}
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
