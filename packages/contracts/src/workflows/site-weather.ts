import { z } from 'zod';
import { defineWorkflow } from './registry';

/*
 * The studio's own weather tables, loaded on our server (`T-M05-005`): the cyclone tracks of IBTrACS
 * and the coastline of OpenStreetMap. Each place question is then a look-up in our own database, and
 * nothing of a site leaves us for it. Their steps run in the api, beside the tables; the worker holds
 * the sequences. The api starts a load when it finds its table empty.
 */

/**
 * The IBTrACS files the storm table is read from: every basin's tracks since 1980, the years a
 * view shows, and the last three years, which IBTrACS rewrites each week as its agencies settle them.
 */
export const STORM_FILES = ['since1980', 'last3years'] as const;
export type StormFile = (typeof STORM_FILES)[number];

const loaded = z.object({ rows: z.number().int().nonnegative() });

/** The first load of the storm table, started by the api when it finds the table empty. */
export const stormsLoadedWorkflow = defineWorkflow({
  name: 'stormsLoaded',
  taskQueue: 'heliogrid-studio',
  input: z.object({}),
  result: loaded,
  signals: {},
  queries: {},
  workflowId: () => 'storms-loaded',
  // A load that failed is started again by the next view that finds the table empty.
  startsAgainAfterFailure: true,
});

/** The weekly refresh: a cyclone IBTrACS adds shows within a week. */
export const stormsRefreshedWorkflow = defineWorkflow({
  name: 'stormsRefreshed',
  taskQueue: 'heliogrid-studio',
  input: z.object({}),
  result: loaded,
  signals: {},
  queries: {},
  workflowId: () => 'storms-refreshed',
});

/** The schedule's permanent id: one per cluster, created by the api when it is absent. */
export const STORMS_REFRESHED_SCHEDULE_ID = 'storms-refreshed';

/** The load of the coastline at its two levels, started by the api when it finds the table empty. */
export const coastlineLoadedWorkflow = defineWorkflow({
  name: 'coastlineLoaded',
  taskQueue: 'heliogrid-studio',
  input: z.object({}),
  result: loaded,
  signals: {},
  queries: {},
  workflowId: () => 'coastline-loaded',
  startsAgainAfterFailure: true,
});

/**
 * The api's steps, by NAME on both sides. Each is safe to run again: a row already kept as the file
 * has it is left untouched.
 */
export interface SiteWeatherLoadActivities {
  loadStorms(input: { readonly file: StormFile }): Promise<z.infer<typeof loaded>>;
  loadCoastline(): Promise<z.infer<typeof loaded>>;
}
