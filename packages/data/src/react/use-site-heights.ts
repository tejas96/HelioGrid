'use client';
import type { SiteDataWire, SkyPicturePiece } from '@heliogrid/contracts';
import {
  automaticOf,
  type Coordinate,
  floorsSet,
  type History,
  heightKeyOf,
  historyAfter,
  historyWithSiteHeights,
  linedUp,
  lineUpCleared,
  lineUpDragged,
  lineUpLifted,
  lineUpNudged,
  lineUpOf,
  pictureSwitched,
  type RoofFacts,
  roofHeightReset,
  roofsOn,
  SITE_DATA_GAPS,
  SITE_DATA_SOURCES,
  type SiteDataGap,
  type SiteDataSource,
  type SiteLineUp,
  type StudioDocument,
  type SunChart,
  siteFitLineOf,
  siteFitOf,
  siteHeightOf,
  siteSayOf,
  sunlightKeyOf,
} from '@heliogrid/domain';
import { type SunBlockers, siteGridsOf } from '@heliogrid/domain/studio-kernel';
import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { SiteReaderContext } from './site-readers';
import { blockersAt, heightLayersOf, sunChartFor, sunRoofsAt } from './site-surface';
import type { StudioSaveState } from './studio-save-queue';
import { useAutomaticLineUp } from './use-automatic-line-up';
import { useSiteData } from './use-site-data';
import { type SunRoofs, useSiteSunlight } from './use-site-sunlight';
import { useStreetSunlight } from './use-street-sunlight';

/**
 * The site data, and each drawn roof standing at the height map's height: laid into every state of
 * the history, never saved for a read alone — the next change saves it with the design (`F4-15`).
 */
export function useSiteHeights(input: {
  readonly designId: string;
  readonly ready: boolean;
  readonly history: History<StudioDocument> | null;
  readonly latest: { current: History<StudioDocument> | null };
  readonly setHistory: (next: History<StudioDocument>) => void;
  readonly saving: StudioSaveState;
  readonly facts: RoofFacts;
  /** A person's change, saved; refused where the reader may not edit. */
  readonly change: (next: History<StudioDocument>) => void;
  /** The design as this opening read it. */
  readonly documentQuery: { readonly data?: { readonly document: StudioDocument } };
  readonly straightDown: boolean;
  /** The person may change the design: a pick of the picture is then saved. */
  readonly editable: boolean;
  /** The site's pin: the sun chart's place. */
  readonly pin: Coordinate | null;
  /**
   * The Google sky picture's pieces, read for the whole opening whichever picture shows: the
   * studio lines the map up with the sky picture the roofs were drawn on. `null` while read, `[]`
   * where there is none.
   */
  readonly plainSky: { readonly pieces: readonly SkyPicturePiece[] | null };
  /** LiDAR shows the year's sunlight on the roofs. */
  readonly sunlightOn: boolean;
}) {
  const { history, latest, setHistory, facts } = input;
  const readers = useContext(SiteReaderContext);
  const document = history?.present ?? null;
  const [straight, setStraight] = useState<{
    readonly grid: SiteDataWire['straightDown'];
    readonly read: boolean;
  }>({ grid: null, read: false });
  const automaticRead = useAutomaticLineUp({
    document,
    sky: input.plainSky.pieces,
    straightDown: straight.grid,
    siteRead: straight.read,
    reader: readers.lineUp,
  });
  const automatic = automaticOf(automaticRead);
  // A drag of the map, in 2D or 3D, shows while the hand moves and is saved once it lifts: the
  // photo and the scan follow it, the roofs' height reads wait for the saved one.
  const [preview, setPreview] = useState<SiteLineUp | null>(null);
  const straightRoofs = useMemo(
    () => (document === null ? null : roofsOn(document, 'straight_down')),
    [document],
  );
  const site = useSiteData({
    designId: input.designId,
    ready: input.ready,
    // The map is read at each roof's straight-down place, the true one, whichever picture shows.
    roofs: straightRoofs,
    lineUp: document === null ? null : lineUpOf(document, automatic),
    saved: input.saving.kind === 'saved',
    reader: readers.roofs,
  });
  const grid = site.read.kind === 'ready' ? site.read.value.straightDown : null;
  const answered = site.read.kind === 'ready';
  useEffect(() => setStraight({ grid, read: answered }), [grid, answered]);
  useEffect(() => {
    if (history === null) return;
    const next = historyWithSiteHeights(history, site.reads, facts);
    if (next === history) return;
    setHistory(next);
  }, [history, site.reads, facts, setHistory]);
  // The site's eaves: the heights a roof's height slider pulls to.
  const data = site.read.kind === 'ready' ? site.read.value : null;
  // Moved with the map by the line-up in force, as the roofs' reads are.
  const lineUp = useMemo(
    () => (document === null ? null : lineUpOf(document, automatic)),
    [document, automatic],
  );
  const eaves = useMemo(() => {
    const by = lineUp ?? NO_SHIFT;
    return (data?.eaves ?? []).map((eave) => ({
      from: linedUp(eave.from, by),
      to: linedUp(eave.to, by),
      heightM: eave.heightM + by.lift,
    }));
  }, [data, lineUp]);
  // The data the heights were made from, as saved before this opening: newer data says so once.
  const stampBefore = input.documentQuery.data?.document.site?.dataStamp;
  const say = useMemo(
    () =>
      document === null || data === null
        ? null
        : siteSayOf({
            document,
            source: isSource(data.source) ? data.source : 'none',
            dataOn: data.dataOn,
            gaps: data.gaps.filter(isGap),
            reads: site.reads,
            ...(stampBefore === undefined ? {} : { stampBefore }),
          }),
    [document, data, site.reads, stampBefore],
  );
  // Every area's grids, read back once: the sun's shadows and LiDAR's scan read them, and the
  // Heights key reads the sharp ones.
  const grids = useMemo(
    () => (data === null ? null : siteGridsOf(data.areas, data.buildings)),
    [data],
  );
  const layers = useMemo(() => (grids === null ? [] : heightLayersOf(grids)), [grids]);
  const key = useMemo(() => {
    const sharp = layers.filter((layer) => layer.skip === null);
    return heightKeyOf(sharp.flatMap((layer) => Array.from(layer.grid.heights)));
  }, [layers]);
  // The drawn roofs where the map is lined up — their Straight-down places — as the shade model
  // reads them, worked out only once Sunlight or the chart asks, then kept for this design.
  const { pin } = input;
  const latitude = pin?.latitude ?? 0;
  const sunRoofsOf = useMemo(() => {
    let made: SunRoofs | null | undefined;
    return (): SunRoofs | null => {
      if (made === undefined) {
        made = sunRoofsAt(document, straightRoofs, facts, latitude, lineUp, grids);
      }
      return made;
    };
  }, [document, straightRoofs, facts, latitude, lineUp, grids]);
  // The site's shade model for the chart, built once for the data and the roofs it was asked of.
  const blockersOf = useMemo(() => {
    let made: SunBlockers | null | undefined;
    return (): SunBlockers | null => {
      if (made === undefined) made = blockersAt(data, grids, sunRoofsOf());
      return made;
    };
  }, [sunRoofsOf, data, grids]);
  // Each roof's chart is worked out once for the model it was asked of.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new map each time the model changes
  const charts = useMemo(() => new Map<number, SunChart | null>(), [blockersOf]);
  const chartOf = useCallback(
    (roof: number) => {
      const corners = straightRoofs?.[roof]?.corners;
      if (corners === undefined || data === null || pin === null) return null;
      if (!charts.has(roof)) {
        const blockers = blockersOf();
        charts.set(
          roof,
          blockers === null ? null : sunChartFor(blockers, roof, corners, data, pin),
        );
      }
      return charts.get(roof) ?? null;
    },
    [charts, blockersOf, straightRoofs, data, pin],
  );
  const asked = { on: input.sunlightOn, data, drawn: input.sunlightOn ? sunRoofsOf() : null, pin };
  const sunlight = useSiteSunlight({ ...asked, reader: readers.sunlight });
  const street = useStreetSunlight({ ...asked, grids, readers });
  const sunlightKey = useMemo(() => sunlightKeyOf(sunlight, street?.shares), [sunlight, street]);
  const sunlightByPvgis = data?.skyShare !== undefined;
  // One object while what it shows and acts on stays: a slider elsewhere leaves the parts that
  // show the site as they were. Its moves read the newest design through `latest` as they run.
  const { change, straightDown, editable } = input;
  const view = useMemo(() => {
    const edit = (made: (now: StudioDocument) => StudioDocument) => {
      const now = latest.current;
      if (now === null) return;
      // An edit that changes nothing (a tap on the map, a drag back where it began) is no change.
      const next = made(now.present);
      if (next !== now.present) change(historyAfter(now, next));
    };
    return {
      ...site,
      /** The buildings' eaves, moved with the map by the person's line-up. */
      eaves,
      say,
      /** "Has the building changed?": the person's yes or no for the data of this date. */
      /** A floors chip: G, G+1, G+2 or G+3 on every roof on the ground. */
      setFloors: (floorsAbove: number) => edit((now) => floorsSet(now, floorsAbove, facts)),
      /** The data's own height for a roof, which Reset brings back; `null` with none. */
      heightOf: (design: StudioDocument, index: number) =>
        siteHeightOf(design, index, site.reads, facts),
      /** What the open sheet says of the map, for roof `roof` standing at `metres`. */
      fitOf: (roof: number, metres: number) => {
        const fit = document === null ? null : siteFitOf(document, roof, metres, site.reads, facts);
        const line = siteFitLineOf(fit);
        return fit === null || line === null ? null : { ...fit, line };
      },
      /** How far the map is moved onto the picture: what the map draws or casts follows it. */
      lineUp: lineUp ?? NO_SHIFT,
      /** The studio's own line-up; `null` where it found none, or has not yet. */
      automatic,
      /** The studio's own line-up as read: pending, found or none. */
      automaticRead,
      /** A drag of the map in hand, before it is saved; `null` with none. */
      preview,
      /** The line-up shown while a hand drags the map: the photo and the scan follow it. */
      shownLineUp: preview ?? lineUp ?? NO_SHIFT,
      /** A drag in hand shows this line-up; `null` when it lifts. */
      previewLineUp: setPreview,
      /** Every area's grids: the height map's shadows are cast from the sharp ones. */
      layers,
      /** The site data's grids, read once; `null` until the data comes. */
      grids,
      /** The Heights key's two ends, in metres above the ground; `null` with no heights. */
      key,
      /** Each roof's sunlight at its straight-down place, where LiDAR draws it; `null` until it comes. */
      sunlight,
      street,
      sunlightKey,
      sunlightByPvgis,
      /** The sun chart seen from roof `roof` as drawn, at its Straight-down place (board G10). */
      sunChartOf: chartOf,
      /** The person lines the map up: lifted, moved by an arrow's way or a drag, or back. */
      liftMap: (lift: number) => edit((now) => lineUpLifted(now, lift, automatic)),
      nudgeMap: (way: { east: number; north: number }, steps = 1) =>
        edit((now) => lineUpNudged(now, way, automatic, steps)),
      dragMap: (to: { east: number; north: number }) =>
        edit((now) => lineUpDragged(now, to, automatic)),
      mapBack: () => edit(lineUpCleared),
      /** Roof `roof` handed back to the data: it stands at the map's height for it (D3). */
      takeMapHeight: (roof: number) => edit((now) => roofHeightReset(now, roof)),
      /** Google's straight-down picture shows; it is a sky picture of Google's. */
      straightDown,
      /** The straight-down picture picked, or the sky picture: each roof at its place there. */
      showStraightDown: (on: boolean) => {
        if (!editable) return;
        edit((now) => pictureSwitched(now, on ? 'straight_down' : 'sky'));
      },
    };
  }, [
    site,
    eaves,
    say,
    facts,
    document,
    lineUp,
    automatic,
    automaticRead,
    preview,
    layers,
    grids,
    key,
    sunlight,
    street,
    sunlightKey,
    sunlightByPvgis,
    chartOf,
    latest,
    change,
    straightDown,
    editable,
  ]);
  return view;
}

/** The map as it came: not moved onto the picture. */
const NO_SHIFT: SiteLineUp = { east: 0, north: 0, lift: 0 };
const isSource = (name: string): name is SiteDataSource =>
  (SITE_DATA_SOURCES as readonly string[]).includes(name);
const isGap = (name: string): name is SiteDataGap =>
  (SITE_DATA_GAPS as readonly string[]).includes(name);
