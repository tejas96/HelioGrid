import {
  type SiteWeatherLoadActivities,
  STORMS_REFRESHED_SCHEDULE_ID,
  stormsRefreshedWorkflow,
} from '@heliogrid/contracts/workflows';
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { TemporalActivityHost } from '../../common/temporal/temporal.activity-host';
import { coastRows } from './internal/coast-load';
import { stormRows } from './internal/storm-rows';
import { StudioWeatherAdminRepository } from './studio.weather.admin.repository';

/** IBTrACS rewrites its last three years each week, so a new cyclone shows within one. */
const STORMS_REFRESHED_EVERY = '7 days';

/**
 * The weather tables' loads, the api's steps (`T-M05-005`): registered with the step host, they run
 * here beside the tables. The worker's `stormsLoaded` and `coastlineLoaded` workflows call them when
 * the weather view finds a table empty, and `stormsRefreshed` every week through its schedule, on
 * the studio's own queue.
 */
@Injectable()
export class StudioWeatherActivityRegistration implements OnModuleInit {
  // Explicit tokens: tsx (esbuild) emits no decorator metadata (apps/api/CLAUDE.md landmine).
  constructor(
    @Inject(TemporalActivityHost) private readonly host: TemporalActivityHost,
    @Inject(StudioWeatherAdminRepository) private readonly keeper: StudioWeatherAdminRepository,
  ) {}

  onModuleInit(): void {
    const activities: SiteWeatherLoadActivities = {
      loadStorms: async ({ file }) => ({ rows: await this.keeper.keepStorms(stormRows(file)) }),
      loadCoastline: async () => ({ rows: await this.keeper.replaceCoast(coastRows()) }),
    };
    this.host.register({
      taskQueue: stormsRefreshedWorkflow.taskQueue,
      activities,
      schedule: {
        id: STORMS_REFRESHED_SCHEDULE_ID,
        workflow: stormsRefreshedWorkflow,
        input: {},
        every: STORMS_REFRESHED_EVERY,
      },
    });
  }
}
