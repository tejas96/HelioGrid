import { coastline, type Db, siteWeather, stormPoint } from '@heliogrid/db';
import type { Coordinate } from '@heliogrid/domain';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gte, inArray } from 'drizzle-orm';
import { REFERENCE_DB } from '../../common/db/reference.token';
import type { StormAt } from './internal/weather-near';

/** One kept answer of a source for a place, as stored: the api parses `value` by its fact. */
export interface KeptRow {
  readonly source: string;
  readonly fact: string;
  readonly value: unknown;
  readonly askedAt: Date;
}

/**
 * The studio's weather tables, read (`T-M05-005`). No tenant predicate, and that is correct: a place
 * on the map, a cyclone's track and the coast belong to no company and hold nothing of one.
 */
@Injectable()
export class StudioWeatherReferenceRepository {
  // Explicit token: tsx (esbuild) emits no decorator metadata (apps/api/CLAUDE.md landmine).
  constructor(@Inject(REFERENCE_DB) private readonly db: Db) {}

  keptAt(place: Coordinate): Promise<readonly KeptRow[]> {
    return this.db
      .select({
        source: siteWeather.source,
        fact: siteWeather.fact,
        value: siteWeather.value,
        askedAt: siteWeather.askedAt,
      })
      .from(siteWeather)
      .where(
        and(eq(siteWeather.latitude, place.latitude), eq(siteWeather.longitude, place.longitude)),
      );
  }

  stormsIn(cells: readonly number[], since: Date): Promise<readonly StormAt[]> {
    return this.db
      .select({
        stormId: stormPoint.stormId,
        name: stormPoint.name,
        at: stormPoint.at,
        latitude: stormPoint.latitude,
        longitude: stormPoint.longitude,
        windKt: stormPoint.windKt,
        agency: stormPoint.agency,
      })
      .from(stormPoint)
      .where(and(inArray(stormPoint.cell, [...cells]), gte(stormPoint.at, since)));
  }

  async coastIn(level: 'fine' | 'coarse', cells: readonly number[]): Promise<readonly string[]> {
    const rows = await this.db
      .select({ lines: coastline.lines })
      .from(coastline)
      .where(and(eq(coastline.level, level), inArray(coastline.cell, [...cells])));
    return rows.flatMap((row) => row.lines);
  }

  /** Whether the storm table holds anything: a load is all or nothing, so any row means all. */
  async hasStorms(): Promise<boolean> {
    return (await this.db.select({ cell: stormPoint.cell }).from(stormPoint).limit(1)).length > 0;
  }

  /** Whether the coastline is loaded, as `hasStorms`. */
  async hasCoast(): Promise<boolean> {
    return (await this.db.select({ cell: coastline.cell }).from(coastline).limit(1)).length > 0;
  }
}
