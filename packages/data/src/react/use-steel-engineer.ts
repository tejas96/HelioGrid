'use client';
import type { SiteWeatherWire } from '@heliogrid/contracts';
import {
  codeWindKmhOf,
  engineerListOf,
  type FormatPack,
  type Read,
  type RoofFacts,
  type RoofScene,
  type SteelCardNote,
  type StudioDocument,
} from '@heliogrid/domain';
import type { SteelAnswer } from '@heliogrid/domain/studio-kernel';
import { useMemo, useState } from 'react';
import { useSameData } from './same-data';
import type {
  EngineerLookAt,
  EngineerLooked,
  EngineerPlace,
  EngineerScreen,
} from './steel-follow-view';
import { walkNumberOf } from './steel-walks-shown';
import type { WalkCounted } from './steel-walks-view';
import { roofsWithPanels, weatherEdgesOf } from './weather-roofs';
import { codeVersionOf, weatherFactsOf } from './weather-shown';
import type { WeatherSaid } from './weather-view';

/**
 * The engineer's list in the Structure step (`T-M05-005`): the design's frames, their sources and
 * limits, the start values nobody changed, every note the maker raised, the facts of the place from the
 * weather route, and the weight on the feet with no wind counted. It only shows: who signs, and the
 * papers, are the Result step's.
 */

const COMING = { kind: 'coming', value: null, said: null } as const;

/** A fact the route did not give: not known, with who would hold it where it names one. */
const unknownOf = (fact: { readonly kind: string; readonly said: WeatherSaid | null }) =>
  fact.kind === 'coming' ? COMING : ({ kind: 'unknown', value: null, said: fact.said } as const);

/** The place's facts the list names, from the weather route's answer. */
function placeOf(wire: SiteWeatherWire | null, factory: boolean | null): EngineerPlace {
  const facts = weatherFactsOf(wire);
  const { code_wind: wind, cyclones, sea_km: sea, quake_zone: quake } = facts;
  return {
    codeWind:
      wind.kind === 'known' && 'bands' in wind.value
        ? {
            kind: 'known',
            value: {
              kmh: codeWindKmhOf(wind.value.bands),
              code: wind.value.code,
              version: codeVersionOf(wire, 'code_wind'),
            },
            said: wind.said,
          }
        : unknownOf(wind),
    cyclones:
      cyclones.kind === 'known'
        ? {
            kind: 'known',
            value: { count: cyclones.value.length, nearest: cyclones.value[0] ?? null },
            said: cyclones.said,
          }
        : cyclones,
    sea:
      sea.kind === 'known'
        ? {
            kind: 'known',
            value:
              'km' in sea.value
                ? { km: sea.value.km, far: false }
                : { km: sea.value.moreThanKm, far: true },
            said: sea.said,
          }
        : sea,
    quake:
      quake.kind === 'known' && 'zones' in quake.value
        ? {
            kind: 'known',
            value: { zones: quake.value.zones.map((one) => one.zone), code: quake.value.code },
            said: quake.said,
          }
        : unknownOf(quake),
    factory,
  };
}

/**
 * The most on one foot and on a square metre, from the maker's answer of every row, a raised walkway's
 * kilos on the legs that carry it.
 */
function weightOf(
  answer: SteelAnswer | null,
  loads: ReadonlyMap<number, number>,
): EngineerScreen['weight'] {
  if (answer === null || answer.feet.length === 0) return null;
  return {
    footKg: Math.max(...answer.feet.map((foot) => foot.kg + (loads.get(foot.bar) ?? 0))),
    feet: answer.feet.length,
    kgM2: Math.max(0, ...answer.tables.map((table) => table.kgM2)),
    panelKg: answer.tables.every((table) => table.panelKgKnown),
  };
}

/** The place a line flies to, read from the design as it is now. */
function lookedOf(document: StudioDocument, at: EngineerLookAt, ask: object): EngineerLooked {
  const steel = document.steel;
  if (at.kind === 'frame') {
    const rows = (steel?.rows ?? []).filter((row) => row.frame === at.id).map((row) => row.row);
    return { ask, rows, walk: null };
  }
  if (at.kind === 'walk') {
    const walk = steel?.walks?.find((one) => walkNumberOf(one.id) === at.number) ?? null;
    return { ask, rows: null, walk };
  }
  return { ask, rows: null, walk: null };
}

export function useSteelEngineer(input: {
  readonly open: boolean;
  readonly document: StudioDocument | null;
  readonly formats: FormatPack;
  /** The roofs as drawn and their facts: the edge strip reads each roof's true size. */
  readonly scene: RoofScene;
  readonly facts: RoofFacts;
  /** The weather route's answer itself: failed and still asking each read as such, never not known. */
  readonly weather: Read<SiteWeatherWire>;
  readonly answer: SteelAnswer | null;
  /** The card's notes of the design's own steel. */
  readonly notes: readonly SteelCardNote[];
  /** Each walkway's count, and the kilos raised walkways put on their legs' feet. */
  readonly walks: readonly WalkCounted[];
  readonly loads: ReadonlyMap<number, number>;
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
  const wire = weather.kind === 'ready' ? weather.value : null;
  const place = useMemo(() => placeOf(wire, factory), [wire, factory]);
  const weatherRetry = weather.kind === 'failed' ? weather.retry : null;
  const made = answer !== null;
  const { loads, walks } = input;
  const weight = useSameData(open ? weightOf(answer, loads) : null);
  const frames = document?.steel?.frames ?? [];
  const zincUm = frames.find((frame) => frame.zincUm !== null)?.zincUm ?? null;
  const weights = frames.some((frame) => frame.ready === 'weights');
  const { close, scene } = input;
  const rule = facts.edgeStrip;
  const roofFacts = input.facts;
  const edges =
    open && document !== null
      ? weatherEdgesOf(document, scene, roofFacts, rule, roofsWithPanels(document)).shown
      : null;
  const strip = useSameData(
    edges === null ? null : { inStrip: edges.inStrip, panels: edges.panels, source: edges.source },
  );
  const [lookAt, setLookAt] = useState<{
    readonly at: EngineerLookAt;
    readonly ask: object;
  } | null>(null);
  // Each tap is its own ask, so a second tap on the same line flies there again.
  const look = useMemo(() => (at: EngineerLookAt) => setLookAt({ at, ask: {} }), []);
  const looked = useMemo(
    () => (lookAt === null || document === null ? null : lookedOf(document, lookAt.at, lookAt.ask)),
    [lookAt, document],
  );
  return useMemo(
    () =>
      list === null
        ? null
        : {
            ...{ list, place, zincUm, weights, weight, made, weatherRetry, walks, close },
            strip,
            looked,
            look,
          },
    [list, place, zincUm, weights, weight, made, weatherRetry, walks, close, strip, looked, look],
  );
}
