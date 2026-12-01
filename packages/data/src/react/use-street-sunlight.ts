'use client';
import type { SiteDataWire } from '@heliogrid/contracts';
import { type Coordinate, type GroundBox, sunlightOnStreet } from '@heliogrid/domain';
import { type SiteGrids, streetBoxOf } from '@heliogrid/domain/studio-kernel';
import { useEffect, useState } from 'react';
import type { SiteReaders } from './site-readers';
import type { StreetSunlight } from './street-sunlight-view';
import type { SunRoofs } from './use-site-sunlight';

/** A band of rows per ask: the street fills in a band at a time, never in one long wait. */
const BAND_ROWS = 16;
/** Numbers each street ask, so a worker builds the shade model once for all its bands. */
let asked = 0;

/** The roofs' box on the ground. */
function roofsBoxOf(drawn: SunRoofs): GroundBox {
  const points = drawn.roofs.flatMap((roof) => roof.corners);
  return {
    west: Math.min(...points.map((point) => point.east)),
    east: Math.max(...points.map((point) => point.east)),
    south: Math.min(...points.map((point) => point.north)),
    north: Math.max(...points.map((point) => point.north)),
  };
}

export function useStreetSunlight(input: {
  readonly on: boolean;
  readonly data: SiteDataWire | null;
  readonly grids: SiteGrids | null;
  /** The drawn roofs as the model reads them; `null` with no design. One object per design. */
  readonly drawn: SunRoofs | null;
  readonly pin: Coordinate | null;
  readonly readers: Pick<SiteReaders, 'street' | 'device'>;
}): StreetSunlight | null {
  const [street, setStreet] = useState<StreetSunlight | null>(null);
  const { on, data, grids, drawn, pin, readers } = input;
  useEffect(() => {
    if (!on || data === null || grids === null || drawn === null || pin === null) return;
    const roofsOnly = !sunlightOnStreet(readers.device);
    // A small device colours the roofs alone: with none drawn, there is nothing to work.
    if (roofsOnly && drawn.roofs.length === 0) return;
    const scan = grids.areas.flatMap((area) => [area.grid, area.surround]);
    const found = streetBoxOf(scan, roofsOnly ? roofsBoxOf(drawn) : null);
    if (found === null) return;
    // The scan's grids stand where the map is lined up, as the shade model's ground does; the
    // roofs' own box is on the design's ground already.
    const shift = roofsOnly ? { east: 0, north: 0 } : drawn.lineUp;
    const box = { ...found, west: found.west + shift.east, south: found.south + shift.north };
    asked += 1;
    const ask = asked;
    const shares = new Float32Array(box.cols * box.rows).fill(Number.NaN);
    let live = true;
    const work = async () => {
      for (let fromRow = 0; fromRow < box.rows; fromRow += BAND_ROWS) {
        const rows = Math.min(BAND_ROWS, box.rows - fromRow);
        const band = await readers.street({
          ...drawn,
          areas: data.areas,
          buildings: data.buildings,
          far: data.farHorizon,
          skyShare: data.skyShare,
          place: pin,
          year: new Date().getUTCFullYear(),
          box,
          fromRow,
          rows,
          drawn: ask,
        });
        if (!live || band === null) return;
        shares.set(band.shares, fromRow * box.cols);
        setStreet({ box, shares, rowsDone: fromRow + rows, roofsOnly });
      }
    };
    void work();
    return () => {
      live = false;
    };
  }, [on, data, grids, drawn, pin, readers]);
  return on ? street : null;
}
