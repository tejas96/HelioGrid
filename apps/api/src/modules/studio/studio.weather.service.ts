import type { SiteWeatherWire, WeatherFact } from '@heliogrid/contracts';
import { coastlineLoadedWorkflow, stormsLoadedWorkflow } from '@heliogrid/contracts/workflows';
import type { Coordinate } from '@heliogrid/domain';
import { codeFactTablesOf } from '@heliogrid/domain/server';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { TemporalGateway } from '../../common/temporal/temporal.gateway';
import type { LeadReader } from '../crm/crm.public';
import { SettingsService } from '../settings/settings.public';
import { AtMost } from './internal/at-most';
import { PerMinuteCap } from './internal/per-minute-cap';
import {
  codeFacts,
  gustFact,
  heatFact,
  quakesFact,
  rainDayFact,
  type StationKept,
  snowFact,
  stationsNear,
  windRoseFact,
} from './internal/weather-facts';
import { cyclonesNear, cyclonesSince, seaFrom, stormCellsRound } from './internal/weather-near';
import {
  dayOf,
  keptAnswerSchema,
  WEATHER_SOURCES,
  type WeatherSource,
} from './internal/weather-source';
import { StudioRepository } from './studio.repository';
import { StudioWeatherAdminRepository } from './studio.weather.admin.repository';
import { StudioWeatherReferenceRepository } from './studio.weather.reference.repository';

/** The asks of the outside sources one api process has out at a time. */
const ASKS_AT_ONCE = 5;
/** The places one person may start asking for in a minute. */
const RUNS_PER_MINUTE = 12;
/** An outside answer is asked again once it is this old. */
const KEPT_FOR_MS = 31_536_000_000;
/** A source that failed for a place is left this long before it is asked again. */
const AFTER_FAILURE_MS = 600_000;
/** A table's load is started at most this often, while it stays empty. */
const LOAD_AGAIN_MS = 600_000;

/** The place outside sources are asked and kept by: a tenth of a degree, about 11 km. */
const PLACE_STEPS = 10;
function placeOf(pin: Coordinate): Coordinate {
  // `+ 0` turns -0 into 0, so a place has one key.
  return {
    latitude: Math.round(pin.latitude * PLACE_STEPS) / PLACE_STEPS + 0,
    longitude: Math.round(pin.longitude * PLACE_STEPS) / PLACE_STEPS + 0,
  };
}

/**
 * The weather at a design's site (`T-M05-005`). Facts from our own tables — the code's, the sea, the
 * cyclones — are read from the exact pin at every view. Outside facts are asked for the rounded place
 * once a year, shared by every company there, and the answer never waits for them: the asks go on
 * after it, and the studio asks again for what they brought. A run lost with its process costs a
 * later ask and nothing else, so it is no durable job, as the sun yield's (`07-integrations.md` §1).
 */
@Injectable()
export class StudioWeatherService {
  // Explicit tokens: tsx (esbuild) emits no decorator metadata (apps/api/CLAUDE.md landmine).
  constructor(
    @Inject(StudioRepository) private readonly designs: StudioRepository,
    @Inject(SettingsService) private readonly settings: SettingsService,
    @Inject(StudioWeatherReferenceRepository)
    private readonly tables: StudioWeatherReferenceRepository,
    @Inject(StudioWeatherAdminRepository) private readonly keeper: StudioWeatherAdminRepository,
    @Inject(WEATHER_SOURCES) private readonly sources: readonly WeatherSource[],
    @Inject(TemporalGateway) private readonly temporal: TemporalGateway,
    @Inject(PinoLogger) private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(StudioWeatherService.name);
  }

  /** The place and source pairs being asked for now. */
  private readonly running = new Set<string>();
  /** When a place and source pair last failed. */
  private readonly failedAt = new Map<string, number>();
  /** When each table's load was last started, while it was found empty. */
  private readonly loadStartedAt = new Map<string, number>();
  private readonly turns = new AtMost(ASKS_AT_ONCE);
  private readonly started = new PerMinuteCap(RUNS_PER_MINUTE);

  async weather(reader: LeadReader, designId: string, now = new Date()): Promise<SiteWeatherWire> {
    const facts = await this.designs.factsOf(reader, designId);
    if (facts === null) throw new NotFoundException('No such design.');
    const { pin, area } = facts.site;
    const today = dayOf(now);
    const tables = codeFactTablesOf((await this.settings.packOf(reader.tenantId)).market);
    const place = pin === null ? null : placeOf(pin);
    const kept = place === null ? [] : await this.keptAt(place);
    const asking = place !== null && this.asks(reader.actorId, place, kept, now);

    const rose = kept.find((row) => row.answer.fact === 'wind_rose');
    const quakes = kept.find((row) => row.answer.fact === 'quakes');
    const stations: StationKept[] = kept.flatMap(({ answer, at }) =>
      answer.fact === 'stations' ? answer.value.map((station) => ({ ...station, at })) : [],
    );
    const site = {
      pin,
      area,
      tables,
      near: pin === null ? [] : stationsNear(pin, stations),
      today,
    };
    const heat = heatFact(site);
    const own = pin === null ? null : await this.ownFacts(pin, today);
    return {
      asking,
      asOf: today,
      facts: [
        windRoseFact(
          rose?.answer.fact === 'wind_rose' ? { value: rose.answer.value, at: rose.at } : null,
          today,
        ),
        ...codeFacts(tables, area, today),
        gustFact(site.near, today),
        own?.cyclones ?? {
          key: 'cyclones',
          value: null,
          source: 'IBTrACS',
          at: today,
          oneSource: true,
        },
        rainDayFact(site),
        heat,
        snowFact(site.near, heat, today),
        own?.sea ?? {
          key: 'sea_km',
          value: null,
          source: 'OpenStreetMap',
          at: today,
          oneSource: true,
        },
        quakesFact(
          pin,
          quakes?.answer.fact === 'quakes' ? { value: quakes.answer.value, at: quakes.at } : null,
          today,
        ),
      ],
    };
  }

  /** Every kept answer for the place; one that no longer reads is left out, so it is asked again. */
  private async keptAt(place: Coordinate) {
    const rows = await this.tables.keptAt(place);
    return rows.flatMap((row) => {
      const read = keptAnswerSchema.safeParse({ fact: row.fact, value: row.value });
      return read.success
        ? [{ source: row.source, answer: read.data, askedAt: row.askedAt, at: dayOf(row.askedAt) }]
        : [];
    });
  }

  /** The cyclones and the sea, from our own tables at the exact pin; each `null` until loaded. */
  private async ownFacts(pin: Coordinate, today: string) {
    const said = { at: today, oneSource: true };
    const [storms, coast] = await Promise.all([this.tables.hasStorms(), this.tables.hasCoast()]);
    if (!storms) this.load(stormsLoadedWorkflow);
    if (!coast) this.load(coastlineLoadedWorkflow);
    const cyclones: WeatherFact = {
      key: 'cyclones',
      value: storms
        ? cyclonesNear(pin, await this.tables.stormsIn(stormCellsRound(pin), cyclonesSince()))
        : null,
      source: 'IBTrACS',
      ...said,
      // Each point carries one agency's wind; IBTrACS itself is one source.
    };
    const sea: WeatherFact = {
      key: 'sea_km',
      value: coast ? await seaFrom(pin, (level, cells) => this.tables.coastIn(level, cells)) : null,
      source: 'OpenStreetMap',
      ...said,
    };
    return { cyclones, sea };
  }

  /** Starts a table's load, at most once in a while; a refused start is tried by a later view. */
  private load(workflow: typeof stormsLoadedWorkflow | typeof coastlineLoadedWorkflow): void {
    const last = this.loadStartedAt.get(workflow.name) ?? 0;
    if (Date.now() - last < LOAD_AGAIN_MS) return;
    this.loadStartedAt.set(workflow.name, Date.now());
    this.temporal.start(workflow, {}).catch((error: unknown) => {
      this.logger.warn(
        { err: error, workflow: workflow.name },
        'a weather table load did not start',
      );
    });
  }

  /**
   * Whether outside sources are being asked for the place: by this call, or one before it. A source
   * is asked when it holds nothing for the place or what it held is a year old, unless it failed a
   * short while ago.
   */
  private asks(
    userId: string,
    place: Coordinate,
    kept: readonly { source: string; askedAt: Date }[],
    now: Date,
  ): boolean {
    const due = this.sources.filter((source) => {
      const row = kept.find((each) => each.source === source.name);
      const failed = this.failedAt.get(`${place.latitude},${place.longitude},${source.name}`) ?? 0;
      return (
        (row === undefined || now.getTime() - row.askedAt.getTime() > KEPT_FOR_MS) &&
        now.getTime() - failed > AFTER_FAILURE_MS
      );
    });
    if (due.length === 0) return false;
    const keyOf = (source: WeatherSource) => `${place.latitude},${place.longitude},${source.name}`;
    const fresh = due.filter((source) => !this.running.has(keyOf(source)));
    if (fresh.length === 0) return true;
    if (!this.started.take(userId, now.getTime())) return due.length > fresh.length;
    for (const source of fresh) {
      const key = keyOf(source);
      this.running.add(key);
      // Nothing waits for it, so it must never reject: a failure is logged and remembered.
      void this.turns
        .run(async () => {
          const answer = await source.ask(place, now);
          await this.keeper.keep(place, source.name, answer, new Date());
        })
        .catch((error: unknown) => {
          this.failedAt.set(key, Date.now());
          this.logger.warn(
            { err: error, source: source.name },
            'a weather source was not asked or not kept',
          );
        })
        .finally(() => this.running.delete(key));
    }
    return true;
  }
}
