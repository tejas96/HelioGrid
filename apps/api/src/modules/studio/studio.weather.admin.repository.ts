import { coastline, type Db, siteWeather, stormPoint } from '@heliogrid/db';
import type { Coordinate } from '@heliogrid/domain';
import { Inject, Injectable } from '@nestjs/common';
import { or, sql } from 'drizzle-orm';
import { ADMIN_DB } from '../../common/db/admin.token';
import type { CoastRow } from './internal/coast-load';
import type { StormRow } from './internal/storm-rows';
import type { KeptAnswer, WeatherSourceName } from './internal/weather-source';

const excluded = (column: { name: string }) => sql.raw(`excluded."${column.name}"`);

/**
 * Rows in one statement: Postgres takes at most 65,535 values in one, and a storm point has nine,
 * so a batch of 10,000 goes in two.
 */
const ROWS_A_STATEMENT = 5_000;

function* piecesOf<T>(rows: readonly T[]): Generator<T[]> {
  for (let at = 0; at < rows.length; at += ROWS_A_STATEMENT) {
    yield rows.slice(at, at + ROWS_A_STATEMENT);
  }
}

/**
 * Writes the studio's weather tables (`T-M05-005`): global reference data the runtime role may only
 * read, so the server's own fill and loads write it on the admin path.
 */
@Injectable()
export class StudioWeatherAdminRepository {
  // Explicit token: tsx (esbuild) emits no decorator metadata (apps/api/CLAUDE.md landmine).
  constructor(@Inject(ADMIN_DB) private readonly db: Db) {}

  /** A source's answer for a place, kept a year: one asked again writes over the old. */
  async keep(place: Coordinate, source: WeatherSourceName, answer: KeptAnswer, askedAt: Date) {
    await this.db
      .insert(siteWeather)
      .values({
        latitude: place.latitude,
        longitude: place.longitude,
        source,
        fact: answer.fact,
        value: answer.value,
        askedAt,
      })
      .onConflictDoUpdate({
        target: [siteWeather.latitude, siteWeather.longitude, siteWeather.source, siteWeather.fact],
        set: { value: excluded(siteWeather.value), askedAt: excluded(siteWeather.askedAt) },
      });
  }

  /**
   * A file's storm points, in one transaction, so a view sees all of a load or none of it. A point
   * kept as the file has it is left untouched, so a second run of the same file changes no row.
   * Answers how many rows it wrote.
   */
  keepStorms(batches: AsyncIterable<readonly StormRow[]>): Promise<number> {
    const changed = ['name', 'latitude', 'longitude', 'windKt', 'agency', 'basin', 'cell'] as const;
    return this.db.transaction(async (tx) => {
      let written = 0;
      for await (const batch of batches) {
        for (const piece of piecesOf(batch)) {
          const rows = await tx
            .insert(stormPoint)
            .values(piece)
            .onConflictDoUpdate({
              target: [stormPoint.stormId, stormPoint.at],
              set: Object.fromEntries(changed.map((key) => [key, excluded(stormPoint[key])])),
              setWhere: or(
                ...changed.map(
                  (key) => sql`${stormPoint[key]} is distinct from ${excluded(stormPoint[key])}`,
                ),
              ),
            })
            .returning({ cell: stormPoint.cell });
          written += rows.length;
        }
      }
      return written;
    });
  }

  /**
   * The whole coastline put in afresh, in one transaction: a view sees the old coast or the new one,
   * never half of either. A cell met again in a later batch gets the new pieces beside its own.
   * Answers how many cells it holds.
   */
  replaceCoast(batches: AsyncIterable<readonly CoastRow[]>): Promise<number> {
    return this.db.transaction(async (tx) => {
      await tx.delete(coastline);
      const cells = new Set<string>();
      for await (const batch of batches) {
        for (const piece of piecesOf(batch)) {
          await tx
            .insert(coastline)
            .values(piece.map((row) => ({ ...row, lines: [...row.lines] })))
            .onConflictDoUpdate({
              target: [coastline.level, coastline.cell],
              set: { lines: sql`${coastline.lines} || ${excluded(coastline.lines)}` },
            });
        }
        for (const row of batch) cells.add(`${row.level}:${row.cell}`);
      }
      return cells.size;
    });
  }
}
