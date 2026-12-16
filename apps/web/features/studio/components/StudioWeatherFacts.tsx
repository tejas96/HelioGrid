'use client';
import type {
  WeatherFacts,
  WeatherRead,
  WeatherSaid,
  WeatherScreen,
  WeatherValue,
} from '@heliogrid/data/react';
import { WEATHER_CYCLONE_REACH_KM, WEATHER_QUAKE_REACH_KM, type WindWay } from '@heliogrid/domain';
import type { StudioWeatherWords } from '@heliogrid/i18n';
import { IconButton, Pressable, ShellGlyph, type ShellGlyphName, useFormat } from '@heliogrid/ui';
import { type Ref, useId, useState } from 'react';
import { bandWind, celsius, km, mm, type Say } from './weather-units';

/** One fact of the list: its glyph, its name, its source under it, its number at the end. */
interface FactRow {
  readonly key: string;
  readonly glyph: ShellGlyphName;
  readonly name: string;
  /** Still being asked: a grey bar stands where its number goes. */
  readonly coming: boolean;
  readonly value: string;
  readonly under: string | null;
  readonly said: WeatherSaid | null;
}

/** A fact as a row reads it: still asked, or said by someone (`null`: no source names it). */
type Said =
  | { readonly kind: 'coming' }
  | { readonly kind: 'unknown' | 'known'; readonly said: WeatherSaid | null };

const row = (
  key: string,
  glyph: ShellGlyphName,
  name: string,
  read: Said,
  value: string,
  under: string | null = null,
): FactRow => {
  const said = read.kind === 'coming' ? null : read.said;
  return {
    key,
    glyph,
    name,
    coming: read.kind === 'coming',
    value,
    under: under ?? said?.source ?? null,
    said,
  };
};

/** Why the code's facts of the district are not here, in words. */
function codeAbsent(words: StudioWeatherWords, code: WeatherScreen['codeWind']): string | null {
  if (code.kind === 'district') return words.storm.district;
  if (code.kind === 'district_unknown') return words.storm.districtUnknown;
  if (code.kind === 'country_unknown') return words.storm.countryUnknown;
  return null;
}

/** Every fact of the place, the code's first (`W08`). */
function rowsOf(say: Say, screen: WeatherScreen, toWay: (way: WindWay) => string): FactRow[] {
  const { words, format } = say;
  const { facts, codeWind, wind } = screen;
  const { unknown, none } = words;
  const known = <K extends keyof WeatherFacts>(
    read: WeatherRead<K>,
    show: (value: WeatherValue<K>) => string,
  ): string => (read.kind === 'known' ? show(read.value) : unknown);
  const band = codeWind.kind === 'bands' ? codeWind.bands[0] : undefined;
  const absent = codeAbsent(words, codeWind);
  const zone = facts.quake_zone;
  const zoneValue = zone.kind === 'known' && 'zones' in zone.value ? zone.value : null;
  const zones =
    zoneValue === null
      ? unknown
      : zoneValue.zones
          .map((one) =>
            zoneValue.zones.length > 1
              ? words.all.zoneShare(one.zone, format.withUnit(one.share, '%'))
              : one.zone,
          )
          .join(', ');
  const { cyclones, quakes } = facts;
  const nearest = cyclones.kind === 'known' ? cyclones.value[0] : undefined;
  const strongest = quakes.kind === 'known' ? quakes.value[0] : undefined;
  return [
    row(
      'code_wind',
      'wind',
      words.all.codeWind,
      facts.code_wind,
      band === undefined ? unknown : bandWind(say, band.kmh),
      codeWind.kind === 'bands' ? codeWind.code : absent,
    ),
    row(
      'wind_rose',
      'wind',
      words.all.usualWind,
      facts.wind_rose,
      wind === null
        ? unknown
        : words.all.range(format.number(wind.lowKmh), format.withUnit(wind.highKmh, 'km/h')),
      wind === null ? null : toWay(wind.way),
    ),
    row(
      'cyclones',
      'tornado',
      words.all.cyclones(km(say, WEATHER_CYCLONE_REACH_KM)),
      cyclones,
      known(cyclones, (list) => (list.length === 0 ? none : format.number(list.length))),
      nearest === undefined ? null : words.storm.cyclone(nearest.name, km(say, nearest.km)),
    ),
    row(
      'gust',
      'wind',
      words.all.gust,
      facts.gust,
      known(facts.gust, () =>
        screen.storms.gustKmh === null ? none : format.withUnit(screen.storms.gustKmh, 'km/h'),
      ),
    ),
    row(
      'rain_day',
      'droplet',
      words.all.rainDay,
      facts.rain_day,
      known(facts.rain_day, (value) => ('mm' in value ? mm(say, value.mm) : none)),
    ),
    row(
      'rain_hour',
      'droplet',
      words.all.rainHour,
      facts.rain_hour,
      known(facts.rain_hour, (value) => mm(say, value.mm)),
    ),
    row(
      'heat',
      'thermometer',
      words.all.heat,
      facts.heat,
      known(facts.heat, (value) =>
        'highC' in value
          ? words.all.range(celsius(say, value.lowC), celsius(say, value.highC))
          : none,
      ),
    ),
    row(
      'snow',
      'snowflake',
      words.all.snow,
      facts.snow,
      known(facts.snow, (value) => ('cm' in value ? format.withUnit(value.cm, 'cm') : none)),
    ),
    row(
      'sea_km',
      'waves',
      words.all.sea,
      facts.sea_km,
      known(facts.sea_km, (value) =>
        'km' in value ? km(say, value.km) : words.all.seaFar(km(say, value.moreThanKm)),
      ),
    ),
    row(
      'quake_zone',
      'activity',
      words.all.quakeZone,
      zone,
      zones,
      zoneValue === null ? absent : zoneValue.code,
    ),
    row(
      'quakes',
      'activity',
      words.all.quakes(km(say, WEATHER_QUAKE_REACH_KM)),
      quakes,
      known(quakes, () =>
        strongest === undefined ? none : words.all.quake(format.number(strongest.mag)),
      ),
      strongest === undefined
        ? null
        : words.all.quakeSaid(km(say, strongest.km), format.date(strongest.day)),
    ),
  ];
}

/** One fact: a tap shows the day it was read, and whether one source alone holds it. */
function Fact({ fact, words }: { fact: FactRow; words: StudioWeatherWords }) {
  const format = useFormat();
  const [open, setOpen] = useState(false);
  const dayId = useId();
  const { said } = fact;
  const day =
    said === null
      ? null
      : [words.asOf(format.date(said.at)), ...(said.oneSource ? [words.oneSource] : [])].join('. ');
  return (
    <Pressable
      className="hg-weather-fact"
      disabled={said === null}
      aria-expanded={said === null ? undefined : open}
      aria-controls={dayId}
      onPress={() => setOpen((was) => !was)}
    >
      <ShellGlyph name={fact.glyph} size="md" tone="current" />
      <span className="hg-weather-fact-said">
        <span>{fact.name}</span>
        {fact.under === null ? null : <small>{fact.under}</small>}
        {open && day !== null ? <small id={dayId}>{day}</small> : null}
      </span>
      {fact.coming ? <span className="hg-panel-bone" data-short="true" /> : <b>{fact.value}</b>}
    </Pressable>
  );
}

/**
 * All the facts of the place in one list (`W08`), each with its number, its source and its day, and the
 * one question the weather asks: a factory near the house, kept for the engineer's list. × closes the
 * weather, in the same corner as the chips' ×.
 */
export function StudioWeatherFacts({
  weather,
  asOf,
  words,
  toWay,
  footRef,
}: {
  weather: WeatherScreen;
  /** The day of the answer. */
  asOf: string;
  words: StudioWeatherWords;
  /** A wind's side in words. */
  toWay: (way: WindWay) => string;
  footRef: Ref<HTMLElement> | null;
}) {
  const format = useFormat();
  const say = { words, format };
  const { factory, editable, moves } = weather;
  return (
    <section
      ref={footRef}
      className="hg-studio-glass hg-panels-card hg-weather-facts"
      data-part="weather-facts"
      aria-label={words.all.title}
    >
      <div className="hg-panels-page">
        <div className="hg-panels-head">
          <span className="hg-panels-names">
            <span className="hg-panels-title">{words.all.title}</span>
            <span className="hg-panels-line">{words.all.sub(format.date(asOf))}</span>
          </span>
          <IconButton label={words.close} variant="ghost" onClick={moves.close}>
            <ShellGlyph name="close" size="md" />
          </IconButton>
        </div>
        <div className="hg-weather-fact-list">
          {rowsOf(say, weather, toWay).map((fact) => (
            <Fact key={fact.key} fact={fact} words={words} />
          ))}
        </div>
        {editable || factory !== null ? (
          <fieldset className="hg-weather-ask">
            <legend>{words.all.factory}</legend>
            <span className="hg-weather-ask-acts">
              {[true, false].map((yes) => (
                <Pressable
                  key={String(yes)}
                  className="hg-weather-answer"
                  aria-pressed={factory === yes}
                  disabled={!editable}
                  onPress={() => moves.factory(yes)}
                >
                  {yes ? words.all.yes : words.all.no}
                </Pressable>
              ))}
            </span>
            {factory === null ? null : <small>{words.all.kept}</small>}
          </fieldset>
        ) : null}
      </div>
    </section>
  );
}
