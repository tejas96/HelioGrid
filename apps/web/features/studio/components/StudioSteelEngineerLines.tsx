'use client';
import type { EngineerLookAt, EngineerScreen, PlaceFact } from '@heliogrid/data/react';
import {
  type EngineerNote,
  type MeasurementSystem,
  type SteelCardNote,
  WEATHER_CYCLONE_REACH_KM,
} from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import {
  Button,
  type MarketFormat,
  Pressable,
  ShellGlyph,
  type ShellGlyphName,
  useFormat,
} from '@heliogrid/ui';
import type { ReactNode } from 'react';
import { noteFigureOf } from './steel-note-line';

/**
 * The lines of the engineer's list (`T-M05-005`, `E25`): each a fact, what it means, and where it comes
 * from; the notes the design raised, and the facts of the place from the weather route. A line with a
 * place is one tap that flies the camera there, the list kept open.
 */

const CARD_NOTES: ReadonlySet<string> = new Set([
  'beams',
  'tall',
  'slab',
  'blocks',
  'moved',
  'stuck',
  'not_made',
  'floor_level',
  'coat',
  'cyclones',
]);
const isCardNote = (note: EngineerNote): note is SteelCardNote => CARD_NOTES.has(note.kind);

/** Where a line flies to: the roofs, unless it names its own place. */
const ROOFS: EngineerLookAt = { kind: 'roofs' };

/**
 * One line: its glyph, the fact, what it means, where it comes from, and a short word beside it. With
 * `onLook` the whole line is the tap that flies to its place, a chevron at its end.
 */
export function EngineerLine({
  glyph,
  fact,
  from,
  more = null,
  tag = null,
  onLook = null,
}: {
  glyph: ShellGlyphName;
  fact: string;
  from: string;
  more?: string | null;
  /** A short word beside the fact: a company's own frame. */
  tag?: string | null;
  onLook?: (() => void) | null;
}) {
  const said = (
    <>
      <ShellGlyph name={glyph} size="md" tone="current" />
      <span className="hg-steel-more-said">
        <b>{fact}</b>
        {more === null ? null : <span>{more}</span>}
        <span className="hg-steel-engineer-from">{from}</span>
      </span>
      {tag === null ? null : <span className="hg-steel-saved">{tag}</span>}
    </>
  );
  return (
    <li className="hg-steel-engineer-line">
      {onLook === null ? (
        said
      ) : (
        <Pressable className="hg-steel-engineer-look" onPress={onLook}>
          {said}
          <ShellGlyph name="chevron-right" size="sm" tone="current" />
        </Pressable>
      )}
    </li>
  );
}

/** The tap of a line that flies to `at`, the roofs unless it names its own place. */
export const lookOf =
  (engineer: EngineerScreen, at: EngineerLookAt = ROOFS) =>
  () =>
    engineer.look(at);

export function EngineerGroup({ head, children }: { head: string; children: ReactNode }) {
  return (
    <section className="hg-steel-more-group">
      <h3 className="hg-steel-more-head">{head}</h3>
      <ul className="hg-steel-engineer-lines">{children}</ul>
    </section>
  );
}

/** An extra note's figures, in the reader's format, by the names its words read. */
function noteFigures(
  note: EngineerNote,
  words: StudioCanvasWords,
  format: MarketFormat,
  units: MeasurementSystem,
): Readonly<Record<string, string>> {
  switch (note.kind) {
    case 'low_edge':
      return { least: format.steelLength(note.leastM, units) };
    case 'walk_under':
      return note.freeM === null ? {} : { free: format.steelLength(note.freeM, units) };
    case 'railless':
      return { sheet: format.withUnit(note.sheetMm, 'mm'), rib: format.withUnit(note.ribMm, 'mm') };
    case 'cable':
      return note.anchor === null ? {} : { anchor: words.steel.roofs.sheets.pull(note.anchor) };
    default:
      return {};
  }
}

/** Every note the design raised, the card's own with what each means and what raised it. */
export function EngineerNotes({
  engineer,
  words,
  units,
}: {
  engineer: EngineerScreen;
  words: StudioCanvasWords;
  units: MeasurementSystem;
}) {
  const format = useFormat();
  const said = words.steel.follow.engineer;
  const { notes } = engineer.list;
  if (notes.length === 0) return null;
  return (
    <EngineerGroup head={said.group.notes}>
      {notes.map((note) => {
        if (isCardNote(note))
          return (
            <EngineerLine
              key={note.kind}
              glyph="note"
              fact={words.steel.noteLine(note, noteFigureOf(note, format, units))}
              more={words.steel.noteWhy(note)}
              from={said.noteFrom(note.kind)}
              onLook={lookOf(engineer)}
            />
          );
        const [fact = '', from = ''] = said.note(note, noteFigures(note, words, format, units));
        return (
          <EngineerLine
            key={note.kind}
            glyph="note"
            fact={fact}
            from={from}
            onLook={lookOf(engineer)}
          />
        );
      })}
    </EngineerGroup>
  );
}

/** A fact of the place in words, by its name while still read or not known here, else what it is. */
function factOf<Value>(
  fact: PlaceFact<Value>,
  said: StudioCanvasWords['steel']['follow']['engineer'],
  name: string,
  known: (value: Value) => string,
): string {
  if (fact.kind === 'coming') return said.comingNamed(name);
  return fact.kind === 'unknown' ? said.unknownNamed(name) : known(fact.value);
}

/**
 * The facts of the place: the code's wind, its edge strip, cyclones, the sea beside the zinc, a factory,
 * the quake zone.
 * A fact still asked reads as not read yet, never as not known; where the weather could not be read
 * the group says so first, with *Try again*.
 */
export function EngineerPlace({
  engineer,
  words,
}: {
  engineer: EngineerScreen;
  words: StudioCanvasWords;
}) {
  const format = useFormat();
  const said = words.steel.follow.engineer;
  const { codeWind, cyclones, sea, quake, factory } = engineer.place;
  const read = (fact: PlaceFact<unknown>) => {
    if (fact.kind === 'coming') return said.coming;
    return fact.said === null
      ? said.notKnownHere
      : said.factFrom(fact.said.source, format.date(fact.said.at));
  };
  const kmh = (value: number) => format.withUnit(Math.round(value), 'km/h');
  const km = (value: number) => format.withUnit(Math.round(value), 'km');
  const zinc = engineer.zincUm === null ? said.notKnown : format.withUnit(engineer.zincUm, 'µm');
  const nearest = cyclones.value?.nearest ?? null;
  const retry = engineer.weatherRetry;
  // Each fact by the name the weather's own list gives it, so none stands unnamed while not known.
  const named = words.weather.all;
  const { strip } = engineer;
  const look = lookOf(engineer);
  return (
    <EngineerGroup head={said.group.place}>
      {retry === null ? null : (
        <li className="hg-steel-engineer-line" role="alert">
          <ShellGlyph name="cloud-off" size="md" tone="current" />
          <span className="hg-steel-more-said">
            <b>{said.weatherFailed}</b>
          </span>
          <Button variant="ghost" size="sm" onClick={retry}>
            {words.steel.retry}
          </Button>
        </li>
      )}
      <EngineerLine
        glyph="wind"
        fact={factOf(codeWind, said, named.codeWind, (wind) =>
          said.codeWind(wind.kmh.map(kmh).join(', ')),
        )}
        from={
          codeWind.kind !== 'known'
            ? read(codeWind)
            : codeWind.value.version === null
              ? codeWind.value.code
              : said.codeWindFrom(codeWind.value.code, codeWind.value.version)
        }
        onLook={look}
      />
      {strip === null ? null : (
        <EngineerLine
          glyph="box-select"
          fact={said.strip(strip.inStrip, strip.panels)}
          from={strip.source}
          onLook={look}
        />
      )}
      <EngineerLine
        glyph="tornado"
        fact={factOf(cyclones, said, named.cyclones(km(WEATHER_CYCLONE_REACH_KM)), (value) =>
          said.cyclones(value.count),
        )}
        from={
          nearest === null
            ? read(cyclones)
            : said.nearest(nearest.name ?? said.notKnown, km(nearest.km), format.date(nearest.day))
        }
        onLook={look}
      />
      <EngineerLine
        glyph="waves"
        fact={factOf(sea, said, named.sea, (value) => said.sea(km(value.km), zinc, value.far))}
        from={read(sea)}
        onLook={look}
      />
      <EngineerLine
        glyph="building"
        fact={said.factory(factory)}
        from={said.factoryFrom}
        onLook={look}
      />
      <EngineerLine
        glyph="activity"
        fact={factOf(quake, said, named.quakeZone, (value) =>
          said.quake(value.zones.join(', '), engineer.weights),
        )}
        from={quake.kind === 'known' ? quake.value.code : read(quake)}
        onLook={look}
      />
    </EngineerGroup>
  );
}
