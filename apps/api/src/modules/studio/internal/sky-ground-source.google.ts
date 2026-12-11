import type { SkyGround } from '@heliogrid/contracts';
import {
  type Coordinate,
  cornersOf,
  type DesignMount,
  type GroundBox,
  groundOf,
  reachOf,
  sharpestAt,
  staticPictureOf,
  TILE_ADDRESS_SLOTS,
  TILE_ZOOM_MAX,
  widerZoomOf,
  wideZoomOf,
  type ZoomArea,
  type ZoomCredit,
  zoomAreasBoxOf,
} from '@heliogrid/domain';
import type { SkyGroundSource } from './sky-ground-source';
import { staticMapsAddressOf } from './static-maps-address';

const MAP_TILES = 'https://tile.googleapis.com';
const TIMEOUT_MS = 8_000;
const MS_PER_SECOND = 1_000;
/** A kept tile session is made again once it has less than a day left: an opening never outlives it. */
const RENEW_BEFORE_MS = 24 * 60 * 60 * MS_PER_SECOND;

/** A tile session: its token and when it ends. */
interface TileSession {
  readonly token: string;
  readonly endsAt: number;
}

/** One rectangle of Google's viewport answer and the sharpest zoom it holds. */
interface ZoomRect {
  readonly maxZoom: number;
  readonly north: number;
  readonly south: number;
  readonly east: number;
  readonly west: number;
}

/** Google's viewport answer: the imagery's owners at the zoom asked, and its sharpest areas. */
interface ViewportAnswer {
  readonly copyright?: string;
  readonly maxZoomRects?: readonly ZoomRect[];
}

async function answerOf<T>(address: string, init: RequestInit, service: string): Promise<T> {
  // biome-ignore lint/style/noRestrictedGlobals: the ban is on calling OUR wire, which is packages/data's; this is an outbound call to the map service and no typed client exists for it
  const answer = await fetch(address, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  // The status alone: the address carries the key, which is never put in an error or a log.
  if (!answer.ok) throw new Error(`${service} answered ${answer.status}`);
  return (await answer.json()) as T;
}

const holds = (outer: ZoomArea, inner: ZoomArea) =>
  outer.zoom >= inner.zoom &&
  outer.west <= inner.west &&
  outer.east >= inner.east &&
  outer.south <= inner.south &&
  outer.north >= inner.north;

/**
 * Google's rectangles as areas of the site's ground, cut to the box they were asked for; an area
 * inside another at least as sharp says nothing more and is left out.
 */
function areasOf(pin: Coordinate, rects: readonly ZoomRect[], asked: GroundBox): ZoomArea[] {
  const areas = cutAreasOf(pin, rects, asked);
  return areas.filter(
    (area, i) =>
      !areas.some((other, j) => j !== i && holds(other, area) && (j < i || !holds(area, other))),
  );
}

function cutAreasOf(pin: Coordinate, rects: readonly ZoomRect[], asked: GroundBox): ZoomArea[] {
  return rects.flatMap((rect) => {
    const southWest = groundOf(pin, { latitude: rect.south, longitude: rect.west });
    const northEast = groundOf(pin, { latitude: rect.north, longitude: rect.east });
    const area = {
      zoom: rect.maxZoom,
      west: Math.max(southWest.east, asked.west),
      east: Math.min(northEast.east, asked.east),
      south: Math.max(southWest.north, asked.south),
      north: Math.min(northEast.north, asked.north),
    };
    return area.west < area.east && area.south < area.north ? [area] : [];
  });
}

/**
 * Google's satellite ground plan for a site (`T-M05-002`, the owner's plan of 11 Dec 2026): a
 * wide Static picture sized by the design's mount and one four times wider, addressed with the
 * BROWSER key — which Google locks to our sites — and signed where the api holds the secret; and a
 * Map Tiles session, made with the server key and kept until it has a day left (Google lets one
 * session serve every browser), with the sharpest zoom Google holds across the site's reach and
 * its credit line at each zoom the studio may show. The server key never leaves the api. Nothing
 * is fetched of the pictures themselves: the browser loads them from Google.
 */
export class GoogleSkyGroundSource implements SkyGroundSource {
  readonly setUp = true;
  private session: Promise<TileSession> | null = null;
  private sessionEndsAt = 0;

  constructor(
    private readonly serverKey: string,
    private readonly browserKey: string,
    private readonly signingSecret?: string,
  ) {}

  private async sessionMade(): Promise<TileSession> {
    // Satellite tiles carry no labels: the language and region change nothing shown.
    const body = {
      mapType: 'satellite',
      language: 'en-US',
      region: 'US',
      imageFormat: 'jpeg',
      scale: 'scaleFactor2x',
      highDpi: true,
    };
    const answer = await answerOf<{ session: string; expiry: string }>(
      `${MAP_TILES}/v1/createSession?key=${encodeURIComponent(this.serverKey)}`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      },
      'Map Tiles',
    );
    return { token: answer.session, endsAt: Number(answer.expiry) * MS_PER_SECOND };
  }

  /** The kept session, made again near its end or after a failed making. */
  private sessionAt(now: number): Promise<TileSession> {
    if (this.session !== null && this.sessionEndsAt - now > RENEW_BEFORE_MS) return this.session;
    const made = this.sessionMade();
    this.session = made;
    // Until it answers, the next opening shares this ask; a failed one is asked afresh.
    this.sessionEndsAt = Number.POSITIVE_INFINITY;
    made.then(
      (session) => {
        if (this.session === made) this.sessionEndsAt = session.endsAt;
      },
      () => {
        if (this.session === made) this.session = null;
      },
    );
    return made;
  }

  private viewportAt(token: string, box: GroundBox, pin: Coordinate, zoom: number) {
    const { northEast, southWest } = cornersOf(pin, box);
    const query = new URLSearchParams({
      session: token,
      key: this.serverKey,
      zoom: String(zoom),
      north: String(northEast.latitude),
      south: String(southWest.latitude),
      east: String(northEast.longitude),
      west: String(southWest.longitude),
    });
    return answerOf<ViewportAnswer>(`${MAP_TILES}/tile/v1/viewport?${query}`, {}, 'Map Tiles');
  }

  private pictureAt(pin: Coordinate, zoom: number) {
    const { box, metresPerPixel } = staticPictureOf(pin, zoom);
    const address = staticMapsAddressOf(pin, zoom, this.browserKey, this.signingSecret);
    return { address, zoom, metresPerPixel, ...box };
  }

  async groundAt(pin: Coordinate, mount: DesignMount, now: number): Promise<SkyGround | null> {
    const session = await this.sessionAt(now);
    const reach = reachOf(mount);
    const asked = zoomAreasBoxOf(reach);
    // Every zoom the studio may show, from the wider picture's to the sharpest: Google names the
    // imagery's owners per zoom, and each answer also carries the same sharpest-zoom areas.
    const coarsest = widerZoomOf(wideZoomOf(mount, TILE_ZOOM_MAX));
    const zooms = Array.from({ length: TILE_ZOOM_MAX - coarsest + 1 }, (_, i) => coarsest + i);
    const answers = await Promise.all(
      zooms.map((zoom) => this.viewportAt(session.token, asked, pin, zoom)),
    );
    const zoomAreas = areasOf(pin, answers[0]?.maxZoomRects ?? [], asked);
    const sharpestZoom = sharpestAt(zoomAreas, { east: 0, north: 0 });
    const credits: ZoomCredit[] = answers.flatMap((answer, i) =>
      answer.copyright ? [{ zoom: zooms[i] as number, line: answer.copyright }] : [],
    );
    // No owner named at any zoom, or no area over the pin: Google holds no picture here.
    if (sharpestZoom === null || credits.length === 0) return null;
    const wideZoom = wideZoomOf(mount, sharpestZoom);
    const { zoom, column, row } = TILE_ADDRESS_SLOTS;
    const tileQuery = new URLSearchParams({ session: session.token, key: this.browserKey });
    return {
      kind: 'ground',
      source: 'google',
      pin: { latitude: pin.latitude, longitude: pin.longitude },
      wide: this.pictureAt(pin, wideZoom),
      wider: this.pictureAt(pin, widerZoomOf(wideZoom)),
      reach,
      tiles: {
        address: `${MAP_TILES}/v1/2dtiles/${zoom}/${column}/${row}?${tileQuery}`,
        endsAt: new Date(session.endsAt).toISOString(),
      },
      sharpestZoom,
      zoomAreas,
      credits,
    };
  }
}
