'use client';
import type { EngineerScreen, PlaceFact } from '@heliogrid/data/react';
import type { EngineerNote, MeasurementSystem, SteelCardNote } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import {
  Button,
  type MarketFormat,
  ShellGlyph,
  type ShellGlyphName,
  useFormat,
} from '@heliogrid/ui';
import type { ReactNode } from 'react';

/**
 * The lines of the engineer's list (`T-M05-005`, `E25`): each a fact, what it means, and where it comes
 * from; the notes the maker raised, and the facts of the place from the weather route.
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

/** One line: its glyph, the fact, what it means, where it comes from, and a short word beside it. */
export function EngineerLine({
  glyph,
  fact,
  from,
  more = null,
  tag = null,
}: {
  glyph: ShellGlyphName;
  fact: string;
  from: string;
  more?: string | null;
  /** A short word beside the fact: a company's own frame. */
  tag?: string | null;
}) {
  return (
    <li className="hg-steel-engineer-line">
      <ShellGlyph name={glyph} size="md" tone="current" />
      <span className="hg-steel-more-said">
        <b>{fact}</b>
        {more === null ? null : <span>{more}</span>}
        <span className="hg-steel-engineer-from">{from}</span>
      </span>
      {tag === null ? null : <span className="hg-steel-saved">{tag}</span>}
    </li>
  );
}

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
      return { least: format.roofLength(note.leastM, units, false) };
    case 'walk_under':
      return note.freeM === null ? {} : { free: format.roofLength(note.freeM, units, false) };
    case 'railless':
      return { sheet: format.withUnit(note.sheetMm, 'mm'), rib: format.withUnit(note.ribMm, 'mm') };
    case 'cable':
      return note.anchor === null ? {} : { anchor: words.steel.roofs.sheets.pull(note.anchor) };
    default:
      return {};
  }
}

/** A card note's figure: a block's kilos, or the code's wind of a cyclone note. */
function cardFigure(note: SteelCardNote, format: MarketFormat): string {
  if (note.kind === 'blocks') return format.withUnit(note.kg, 'kg');
  if (note.kind === 'cyclones' && note.why.kind === 'wind')
    return format.withUnit(Math.round(note.why.kmh), 'km/h');
  return '';
}

/** Every note the maker and the design raised, the card's own with what each means. */
export function EngineerNotes({
  notes,
  words,
  units,
}: {
  notes: readonly EngineerNote[];
  words: StudioCanvasWords;
  units: MeasurementSystem;
}) {
  const format = useFormat();
  const said = words.steel.follow.engineer;
  if (notes.length === 0) return null;
  return (
    <EngineerGroup head={said.group.notes}>
      {notes.map((note) => {
        if (isCardNote(note))
          return (
            <EngineerLine
              key={note.kind}
              glyph="note"
              fact={words.steel.noteLine(note, cardFigure(note, format))}
              more={words.steel.noteWhy(note)}
              from={said.makerFrom}
            />
          );
        const [fact = '', from = ''] = said.note(note, noteFigures(note, words, format, units));
        return <EngineerLine key={note.kind} glyph="note" fact={fact} from={from} />;
      })}
    </EngineerGroup>
  );
}

/** A fact of the place in words: still read, not known here, or what it is. */
function factOf<Value>(
  fact: PlaceFact<Value>,
  said: StudioCanvasWords['steel']['follow']['engineer'],
  known: (value: Value) => string,
): string {
  if (fact.kind === 'coming') return said.coming;
  return fact.kind === 'unknown' ? said.notKnown : known(fact.value);
}

/**
 * The facts of the place: the code's wind, cyclones, the sea beside the zinc, a factory, the quake zone.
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
        fact={said.codeWind(factOf(codeWind, said, (wind) => wind.kmh.map(kmh).join(', ')))}
        from={
          codeWind.kind !== 'known'
            ? read(codeWind)
            : codeWind.value.version === null
              ? codeWind.value.code
              : said.codeWindFrom(codeWind.value.code, codeWind.value.version)
        }
      />
      <EngineerLine
        glyph="tornado"
        fact={factOf(cyclones, said, (value) => said.cyclones(value.count))}
        from={
          nearest === null
            ? read(cyclones)
            : said.nearest(nearest.name ?? said.notKnown, km(nearest.km), format.date(nearest.day))
        }
      />
      <EngineerLine
        glyph="waves"
        fact={factOf(sea, said, (value) => said.sea(km(value.km), zinc, value.far))}
        from={read(sea)}
      />
      <EngineerLine glyph="building" fact={said.factory(factory)} from={said.factoryFrom} />
      <EngineerLine
        glyph="activity"
        fact={factOf(quake, said, (value) => said.quake(value.zones.join(', '), engineer.weights))}
        from={quake.kind === 'known' ? quake.value.code : read(quake)}
      />
    </EngineerGroup>
  );
}
