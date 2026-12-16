'use client';
import type { SiteWeatherWire } from '@heliogrid/contracts';
import {
  engineerListOf,
  type FormatPack,
  type SteelCardNote,
  type StudioDocument,
} from '@heliogrid/domain';
import type { SteelAnswer } from '@heliogrid/domain/studio-kernel';
import { useMemo } from 'react';
import { useSameData } from './same-data';
import type { EngineerPlace, EngineerScreen } from './steel-follow-view';
import { codeVersionOf, weatherFactsOf } from './weather-shown';

/**
 * The engineer's list in the Structure step (`T-M05-005`, `E25`): the design's frames, their sources and
 * limits, the start values nobody changed, every note the maker raised, the facts of the place from the
 * weather route, and the weight on the feet with no wind counted. It only shows: who signs, and the
 * papers, are the Result step's.
 */

const KMH_PER_MS = 3.6;
const NO_SAID = { value: null, said: null } as const;

/** The place's facts the list names, from the weather route's answer. */
function placeOf(wire: SiteWeatherWire | null, factory: boolean | null): EngineerPlace {
  const facts = weatherFactsOf(wire);
  const { code_wind: wind, cyclones, sea_km: sea, quake_zone: quake } = facts;
  return {
    codeWind:
      wind.kind === 'known' && 'bands' in wind.value
        ? {
            value: {
              kmh: wind.value.bands.flatMap((band) => band.ms).map((ms) => ms * KMH_PER_MS),
              code: wind.value.code,
              version: codeVersionOf(wire, 'code_wind'),
            },
            said: wind.said,
          }
        : { value: null, said: wind.kind === 'unknown' ? wind.said : null },
    cyclones:
      cyclones.kind === 'known'
        ? {
            value: { count: cyclones.value.length, nearest: cyclones.value[0] ?? null },
            said: cyclones.said,
          }
        : NO_SAID,
    sea:
      sea.kind === 'known'
        ? {
            value:
              'km' in sea.value
                ? { km: sea.value.km, far: false }
                : { km: sea.value.moreThanKm, far: true },
            said: sea.said,
          }
        : NO_SAID,
    quake:
      quake.kind === 'known' && 'zones' in quake.value
        ? {
            value: { zones: quake.value.zones.map((one) => one.zone), code: quake.value.code },
            said: quake.said,
          }
        : NO_SAID,
    factory,
  };
}

/** The most on one foot and on a square metre, from the maker's answer of every row. */
function weightOf(answer: SteelAnswer | null): EngineerScreen['weight'] {
  if (answer === null || answer.feet.length === 0) return null;
  return {
    footKg: Math.max(...answer.feet.map((foot) => foot.kg)),
    feet: answer.feet.length,
    kgM2: Math.max(0, ...answer.tables.map((table) => table.kgM2)),
    panelKg: answer.tables.every((table) => table.panelKgKnown),
  };
}

export function useSteelEngineer(input: {
  readonly open: boolean;
  readonly document: StudioDocument | null;
  readonly formats: FormatPack;
  readonly weather: SiteWeatherWire | null;
  readonly answer: SteelAnswer | null;
  /** The card's notes of the design's own steel. */
  readonly notes: readonly SteelCardNote[];
  readonly close: () => void;
}): EngineerScreen | null {
  const { open, document, formats, weather, answer, notes } = input;
  const facts = formats.steel;
  const list = useSameData(
    open && document !== null
      ? engineerListOf(document, {
          notes,
          shieldAsked: facts.shield,
          walkUnderFreeM: facts.rules.walkUnderFreeM ?? null,
          caps: (answer?.list?.count.cap ?? 0) > 0,
        })
      : null,
  );
  const factory = document?.steel?.land?.factory ?? null;
  const place = useMemo(() => placeOf(weather, factory), [weather, factory]);
  const weight = useSameData(open ? weightOf(answer) : null);
  const frames = document?.steel?.frames ?? [];
  const zincUm = frames.find((frame) => frame.zincUm !== null)?.zincUm ?? null;
  const weights = frames.some((frame) => frame.ready === 'weights');
  const { close } = input;
  return useMemo(
    () => (list === null ? null : { list, place, zincUm, weights, weight, close }),
    [list, place, zincUm, weights, weight, close],
  );
}
