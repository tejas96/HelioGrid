'use client';
import {
  type GroundTile,
  type SkyGroundLaid,
  viewTilesOfGround,
  widerWantedFor,
} from '@heliogrid/data/react';
import { memo, useEffect, useMemo, useState } from 'react';
import { useGroundView } from '../hooks/use-ground-view';
import type { GroundPicture } from './StudioGroundLayer';
import { StudioGroundTiles } from './StudioGroundTiles';
import { StudioPictureGround, sharpOrderOf } from './StudioPictureGround';

const NO_TILES: readonly GroundTile[] = [];

/**
 * The site's ground from its ground plan (`T-M05-002`, the owner's plan of 11 Dec 2026): Google's
 * wide picture, the picture four times wider round it once the view shows ground past the wide
 * one, and Google's sharp tiles where the top view stretches the picture under them. It lies at
 * the sky picture's place, stretched about the pin by the design's own scale (`scale`); laid
 * `under` another picture (the straight-down one, or your own in Compare) it is drawn first.
 */
export const StudioSkyGround = memo(function StudioSkyGround({
  laid,
  scale,
  page,
  side,
  under,
  top,
  small,
  still,
  light = 1,
  onSharp,
  onAround,
  onFailed,
  onShownZooms,
}: {
  laid: SkyGroundLaid;
  scale: number;
  page: string;
  /** The plain ground's side (`sceneRoomOf`). */
  side: number;
  under: boolean;
  /** The top view: only it loads tiles for the view. */
  top: boolean;
  small: boolean;
  still: boolean;
  light?: number;
  onSharp: (picture: GroundPicture | null) => void;
  onAround: (picture: GroundPicture | null) => void;
  /** Google refused the wide picture: the studio falls back for this opening. */
  onFailed: () => void;
  /** Told the zooms on screen past the wide picture's (the wider one's, the sharpest tiles'). */
  onShownZooms: (zooms: readonly number[]) => void;
}) {
  const view = useGroundView(top, scale);
  // The wider picture is one more Google picture: asked only once ground past the wide one shows,
  // then kept for the opening.
  const [widerShown, setWiderShown] = useState(false);
  const wanted = view !== null && widerWantedFor(laid, view);
  useEffect(() => {
    if (wanted) setWiderShown(true);
  }, [wanted]);
  const wide = useMemo(() => [laid.wide], [laid]);
  const around = useMemo(() => (widerShown ? [laid.wider] : []), [laid, widerShown]);
  const tiles = useMemo(
    () => (view === null ? NO_TILES : viewTilesOfGround(laid, view)),
    [laid, view],
  );
  const [sharpest, setSharpest] = useState<number | null>(null);
  const widerZoom = wanted ? laid.plan.wider.zoom : null;
  useEffect(() => {
    onShownZooms([widerZoom, sharpest].filter((zoom): zoom is number => zoom !== null));
  }, [widerZoom, sharpest, onShownZooms]);
  return (
    <>
      <StudioPictureGround
        pieces={wide}
        around={around}
        strip={laid.creditStrip}
        page={page}
        side={side}
        seeThrough
        under={under}
        light={light}
        onSharp={onSharp}
        onAround={onAround}
        onFailed={onFailed}
      />
      <StudioGroundTiles
        tiles={tiles}
        session={laid.plan.tiles.address}
        wideZoom={laid.plan.wide.zoom}
        sharpOrder={sharpOrderOf(under)}
        light={light}
        small={small}
        still={still}
        onSharpest={setSharpest}
      />
    </>
  );
});
