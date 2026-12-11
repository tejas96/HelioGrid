import type { DrawnOnPiece, SiteReaders } from '@heliogrid/data/react/studio';
import { imageOf } from '../components/ground-picture-build';
import { deviceHintsNow } from './use-device-hints';

/** A piece of the picture the roofs were drawn on, with its pixels where the page decoded them. */
export type DecodedPiece = DrawnOnPiece & { readonly bitmap?: ImageBitmap };

/**
 * The web's readers of the site (`T-M05-002`, part g; `T-M05-002g`), each lane on its own Web
 * Worker, started at its first ask and kept, each answer matched to its ask by number. Roof reads
 * and the line-up are light and each one answers. Sunlight, the scan's fits and its mesh are heavy,
 * so they never queue: while one is worked out only the newest ask waits, and every ask it passes
 * is answered empty at once (its asker has moved on). The worker is kept — stopping it on each ask
 * made a fast run of nudges start worker after worker, and one that failed to load read as the
 * scan failing. A worker that breaks answers every ask out with its lane's empty answer, and the
 * next ask starts a new one. The site's height map goes to each worker once per site answer.
 */
type Kind = 'roofs' | 'sunlight' | 'fits' | 'line_up' | 'scan' | 'street';

interface Ask {
  readonly id: number;
  readonly kind: Kind;
  readonly input: unknown;
}

/** A site answer's height map: its areas and buildings, the heavy part of a read's ask. */
interface SiteMap {
  readonly areas: object;
  readonly buildings: unknown;
}

/**
 * Each site answer's map, numbered once by its areas: a lane hands its worker a map once, and each
 * ask after names it by number — the map (up to a few MB) is never copied and decoded again.
 */
const siteNumbers = new WeakMap<object, number>();
let sitesSeen = 0;
function siteNumberOf(areas: object): number {
  const known = siteNumbers.get(areas);
  if (known !== undefined) return known;
  sitesSeen += 1;
  siteNumbers.set(areas, sitesSeen);
  return sitesSeen;
}

function mapOf(input: unknown): SiteMap | null {
  if (typeof input !== 'object' || input === null || !('areas' in input)) return null;
  const { areas, buildings } = input as { areas: unknown; buildings: unknown };
  return typeof areas === 'object' && areas !== null ? { areas, buildings } : null;
}

function lane(latestOnly: boolean, empty: () => unknown) {
  let worker: Worker | null = null;
  let asked = 0;
  const waiting = new Map<number, (answer: unknown) => void>();
  /** A heavy lane's ask being worked out, and the one newest ask waiting behind it. */
  let working: number | null = null;
  let next: Ask | null = null;
  /** The site map the worker holds, by number; `null` until it is handed one. */
  let held: number | null = null;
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
    held = null;
  };
  const post = (ask: Ask) => {
    if (latestOnly) working = ask.id;
    const to = workerNow();
    const map = mapOf(ask.input);
    if (map === null) {
      to.postMessage(ask);
      return;
    }
    const site = siteNumberOf(map.areas);
    if (held !== site) {
      to.postMessage({ id: 0, kind: 'site', input: { site, ...map } });
      held = site;
    }
    const { areas: _areas, buildings: _buildings, ...rest } = ask.input as SiteMap;
    to.postMessage({ ...ask, input: { ...rest, site } });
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
const streetLane = lane(true, () => null);

/**
 * A piece the worker can read: a `data:` picture as sent, else the page decodes it — Google's
 * pictures and tiles, loaded with CORS so their pixels may be read — and hands its pixels over as
 * a bitmap, the same picture with its credit strip in pixels and box alike (`T-M05-002`).
 */
async function decodedOf(piece: DrawnOnPiece): Promise<DecodedPiece> {
  if (piece.image.startsWith('data:')) return piece;
  try {
    return { ...piece, bitmap: await createImageBitmap(await imageOf(piece.image)) };
  } catch {
    return piece;
  }
}

export const workerSiteReaders: SiteReaders = {
  roofs: (input) => roofLane('roofs', input),
  sunlight: (input) => sunlightLane('sunlight', input),
  fits: (input) => fitLane('fits', input),
  lineUp: async (input) =>
    lineUpLane('line_up', { ...input, pieces: await Promise.all(input.pieces.map(decodedOf)) }),
  scan: (layers) => scanLane('scan', layers),
  street: (input) => streetLane('street', input),
  // A small device works Sunlight on the roofs alone (S2.6).
  device: deviceHintsNow(),
};
