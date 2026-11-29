import type { SiteReaders } from '@heliogrid/data/react/studio';

/**
 * The web's readers of the site (`T-M05-002`, part g; `T-M05-002g`), each lane on its own Web
 * Worker, started at its first ask and kept, each answer matched to its ask by number. Roof reads
 * and the line-up are light and each one answers. Sunlight, the scan's fits and its mesh are heavy,
 * so they never queue: while one is worked out only the newest ask waits, and every ask it passes
 * is answered empty at once (its asker has moved on). The worker is kept — stopping it on each ask
 * made a fast run of nudges start worker after worker, and one that failed to load read as the
 * scan failing. A worker that breaks answers every ask out with its lane's empty answer, and the
 * next ask starts a new one.
 */
type Kind = 'roofs' | 'sunlight' | 'fits' | 'line_up' | 'scan';

interface Ask {
  readonly id: number;
  readonly kind: Kind;
  readonly input: unknown;
}

function lane(latestOnly: boolean, empty: () => unknown) {
  let worker: Worker | null = null;
  let asked = 0;
  const waiting = new Map<number, (answer: unknown) => void>();
  /** A heavy lane's ask being worked out, and the one newest ask waiting behind it. */
  let working: number | null = null;
  let next: Ask | null = null;
  const answer = (id: number, value: unknown) => {
    waiting.get(id)?.(value);
    waiting.delete(id);
  };
  const stop = () => {
    for (const each of waiting.values()) each(empty());
    waiting.clear();
    working = null;
    next = null;
    worker?.terminate();
    worker = null;
  };
  const post = (ask: Ask) => {
    if (latestOnly) working = ask.id;
    workerNow().postMessage(ask);
  };
  const workerNow = () => {
    if (worker !== null) return worker;
    const started = new Worker(new URL('../site-reads.worker.ts', import.meta.url), {
      type: 'module',
    });
    started.onmessage = (
      message: MessageEvent<{ id: number; answer?: unknown; failed?: true }>,
    ) => {
      const { id, answer: value, failed } = message.data;
      answer(id, failed ? empty() : value);
      if (id !== working) return;
      working = null;
      const queued = next;
      next = null;
      if (queued !== null) post(queued);
    };
    started.onerror = stop;
    worker = started;
    return started;
  };
  return <T>(kind: Kind, input: unknown): Promise<T> =>
    new Promise((resolve) => {
      asked += 1;
      const ask: Ask = { id: asked, kind, input };
      waiting.set(ask.id, resolve as (value: unknown) => void);
      if (!latestOnly || working === null) {
        post(ask);
        return;
      }
      // One is being worked out: the newest waits behind it, and the one it passes is answered.
      if (next !== null) answer(next.id, empty());
      next = ask;
    });
}

const roofLane = lane(false, () => ({}));
const sunlightLane = lane(true, () => ({}));
const fitLane = lane(true, () => []);
const lineUpLane = lane(false, () => null);
const scanLane = lane(true, () => null);

export const workerSiteReaders: SiteReaders = {
  roofs: (input) => roofLane('roofs', input),
  sunlight: (input) => sunlightLane('sunlight', input),
  fits: (input) => fitLane('fits', input),
  lineUp: (input) => lineUpLane('line_up', input),
  scan: (layers) => scanLane('scan', layers),
};
