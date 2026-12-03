'use client';
import type { RoadScreen } from '@heliogrid/data/react';
import type { MeasurementSystem } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Button, IconButton, Pressable, ShellGlyph } from '@heliogrid/ui';
import { type Ref, useEffect, useRef, useState } from 'react';
import { useRoadFocus } from '../hooks/use-road-focus';
import type { StreetViewer } from '../hooks/use-street-viewer';
import { RoadSides, StudioRoadBox } from './StudioRoadBox';
import { StudioRoadNote } from './StudioRoadNote';
import { StudioRoadSheet } from './StudioRoadSheet';

/** The big view's own head, where the studio's stands: ×, the sides, Line up. */
function RoadTop({
  road,
  words,
  phone,
  topRef,
  onOff,
}: {
  road: RoadScreen;
  words: StudioCanvasWords;
  phone: boolean;
  topRef: Ref<HTMLDivElement>;
  onOff: (off: boolean) => void;
}) {
  const { view, moves } = road;
  // On its own picture the design never stands beside the photo: × closes the road view.
  const close = road.bigOnly
    ? { label: words.roadClose, onPress: moves.close }
    : { label: words.roadBack, onPress: moves.back };
  // The note offers Line up itself while it says the design is not on the roof yet.
  const lineUp =
    view.photos.kind === 'found' && road.editor && !view.lining && road.note !== 'not_lined_up';
  return (
    <div ref={topRef} className="hg-road-top" data-road-part="top">
      <span className="hg-road-top-close">
        <IconButton label={close.label} variant="surface" onClick={close.onPress}>
          <ShellGlyph name="close" size="md" />
        </IconButton>
      </span>
      <RoadSides road={road} words={words} short={phone} onOff={onOff} />
      {lineUp ? (
        <span className="hg-road-top-act">
          <Button variant="secondary" size="sm" onClick={moves.lineUp}>
            {words.roadLineUp}
          </Button>
        </span>
      ) : null}
    </div>
  );
}

/**
 * The road view (`T-M05-002`, part i; board frames 1 to 10 and 13 to 19): the map provider's street
 * photo of the house with the design drawn on it. Beside the design it is a panel in a desktop's
 * top corner and a box across a phone's foot, which it holds alone; big, it fills the screen with
 * its own head — ×, the sides, Line up — and the design stands small in the corner. It holds how
 * the road view is laid out; every rule is the studio hook's.
 */
export function StudioRoad({
  road,
  viewer,
  words,
  units,
  phone,
  boxRef,
  sheetRef,
}: {
  road: RoadScreen;
  viewer: StreetViewer;
  words: StudioCanvasWords;
  units: MeasurementSystem;
  /** An upright phone: the box holds the foot, and a side is its letter. */
  phone: boolean;
  /** The foot the camera measures, where the box holds it; `null` elsewhere. */
  boxRef: Ref<HTMLDivElement> | null;
  /** The same, for the line-up sheet. */
  sheetRef: Ref<HTMLDivElement> | null;
}) {
  const [hintShut, setHintShut] = useState(false);
  const [sideOff, setSideOff] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  useRoadFocus(road.view, top, head);
  const { view, moves } = road;
  const closed = view.open === 'closed';
  // What a press on an off side said goes with the road view.
  useEffect(() => {
    if (closed) setSideOff(false);
  }, [closed]);
  if (closed) return null;
  const big = view.open === 'big';
  const lining = view.lining && road.editor;
  const box = big ? 'big' : phone ? 'pip' : 'panel';
  // A phone's box shows nothing where the provider holds no photo, or it did not load: the note says it.
  const boxless = box === 'pip' && (view.photos.kind === 'none' || view.photos.kind === 'failed');
  return (
    <>
      {boxless ? null : (
        <StudioRoadBox
          road={road}
          viewer={viewer}
          words={words}
          box={box}
          lining={lining}
          boxRef={boxRef}
          headRef={head}
          onOff={setSideOff}
        />
      )}
      {big ? (
        <RoadTop road={road} words={words} phone={phone} topRef={top} onOff={setSideOff} />
      ) : null}
      {big && !road.bigOnly && !lining ? (
        <Pressable
          className="hg-road-design"
          accessibilityLabel={words.roadDesignBig}
          ripple="none"
          onPress={moves.beside}
        >
          <span className="hg-road-design-swap" aria-hidden="true">
            <ShellGlyph name="expand" size="sm" tone="current" />
          </span>
        </Pressable>
      ) : null}
      {lining ? (
        <StudioRoadSheet
          footRef={sheetRef}
          road={road}
          look={viewer.look}
          words={words}
          units={units}
          phone={phone}
        />
      ) : (
        <StudioRoadNote
          road={road}
          words={words}
          phone={phone}
          sideOff={sideOff && view.photos.kind === 'found'}
          onSideSeen={() => setSideOff(false)}
          hintShut={hintShut}
          onHintShut={() => setHintShut(true)}
        />
      )}
    </>
  );
}
