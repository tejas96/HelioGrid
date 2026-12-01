'use client';
import type { SteadyStudio, StudioScreen } from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { type FocusAfter, landFocusOn, useFormat } from '@heliogrid/ui';
import { type Ref, useId, useMemo } from 'react';
import { NudgeCross } from './NudgeCross';
import { LidarFootMessage } from './StudioLidarFootMessage';
import { StudioPanelHead } from './StudioPanelHead';
import { HeightRow } from './StudioSheetHeight';

const PER_CENT = 100;
const TENTHS = 10;

/**
 * A roof's sheet in LiDAR (`T-M05-002`, LiDAR made simple): the studio's own roof sheet, opened by
 * a tap on a roof, drawn small at the foot. Row 1 is the roof sheet's own height row; row 2 moves
 * the roof, or its whole building, 10 cm. One status line when needed. A reader gets the facts only.
 */
export function StudioLidarSheet({
  footRef,
  studio,
  steady,
  words,
  map,
  turnOf,
}: {
  footRef: Ref<HTMLDivElement> | null;
  studio: StudioScreen;
  steady: SteadyStudio;
  words: StudioCanvasWords;
  /** The map, where focus goes when the sheet closes. */
  map: FocusAfter;
  /** The view's turn from north up, in radians: an arrow's way on the ground. */
  turnOf: () => number;
}) {
  const format = useFormat();
  const title = useId();
  const { units, sheetRows: rows, roofSheet } = studio;
  const facts = useMemo(() => ({ studio: steady, units, words }), [steady, units, words]);
  const { lidar } = steady;
  const shown = lidar.sheet;
  if (shown === null || rows === null || roofSheet === null) return null;
  const heightOf = (metres: number) => format.roofHeight(metres, units);
  const distance = (metres: number) =>
    format.roofHeight(Math.round(metres * TENTHS) / TENTHS, units);
  const close = () => {
    studio.moves.closeRoof();
    landFocusOn(map);
  };
  const status = shown.status === null ? null : words.lidarStatus(shown.status, distance, heightOf);
  return (
    <div ref={footRef} className="hg-lidar-sheet">
      <LidarFootMessage studio={steady} words={words} />
      <section
        className="hg-studio-glass hg-studio-view-panel hg-lidar-move"
        aria-labelledby={title}
      >
        <div className="hg-lidar-move-head">
          <StudioPanelHead
            id={title}
            title={words.lidarRoofName(shown.name)}
            closeLabel={words.sheetClose}
            onClose={close}
          />
        </div>
        <div className="hg-lidar-move-body hg-lidar-part">
          {status === null ? null : (
            <p className="hg-lidar-status" role="status">
              {status}
            </p>
          )}
          {!lidar.canEdit ? (
            <dl className="hg-lidar-facts">
              <dt>{words.lidarCardHeight}</dt>
              <dd>{heightOf(shown.heightM)}</dd>
              <dt>{words.lidarCardScan}</dt>
              <dd>{shown.scanM === null ? words.lidarCardNoRoof : heightOf(shown.scanM)}</dd>
              {lidar.view.sunlight && shown.share !== null ? (
                <>
                  <dt>{words.lidarCardSun}</dt>
                  <dd>{words.sitePercent(format.number(Math.round(shown.share * PER_CENT)))}</dd>
                </>
              ) : null}
            </dl>
          ) : (
            <>
              {shown.flat ? (
                <HeightRow facts={facts} rows={rows} sheet={roofSheet} entry={studio.heightEntry} />
              ) : (
                <p className="hg-lidar-stack">
                  <span>{words.lidarSloped}</span>
                  <span>
                    {shown.range === null
                      ? words.lidarNoScanRoof
                      : words.lidarScanRange(
                          heightOf(shown.range.lowM),
                          heightOf(shown.range.highM),
                        )}
                  </span>
                </p>
              )}
              <NudgeCross
                name={words.lidarMoveName(shown.moves)}
                labels={words.lidarMoveArrows(shown.moves)}
                turnOf={turnOf}
                onNudge={lidar.moves.nudge}
              />
            </>
          )}
        </div>
      </section>
    </div>
  );
}
