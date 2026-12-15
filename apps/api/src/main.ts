import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net';
import { createApp } from './app';
import { TemporalActivityHost } from './common/temporal/temporal.activity-host';
import { ENV } from './config/env';

/**
 * How long each of a host's addresses is tried before the next. Node's own 250 ms is shorter than
 * a handshake with a far server — NOAA's, from India, takes about 570 ms — so every address timed
 * out in turn and the ask failed though the server was up.
 */
const CONNECT_ATTEMPT_MS = 2_500;
setDefaultAutoSelectFamilyAttemptTimeout(CONNECT_ATTEMPT_MS);

/**
 * Production's caller of the one boot path: build the app, listen, then host the workflow steps.
 * Only this process hosts them — a test or a script boots the same app and never polls a queue
 * (`temporal.activity-host.ts` says why).
 */
async function bootstrap() {
  const app = await createApp();
  await app.listen(ENV.API_PORT, '0.0.0.0');
  app.get(TemporalActivityHost).start();
}

void bootstrap();
