// @vitest-environment happy-dom
import { ROAD_VIEW_START, type RoadView, type StudioView } from '@heliogrid/domain';
import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { roadCameraOnDesign, useRoadSight } from '../../src/react/road-frame';

/** A 10 × 6 m roof whose south-west corner is the origin, and two photos on its streets. */
const EDGES = [
  {
    ring: [
      { east: 0, north: 0 },
      { east: 10, north: 0 },
      { east: 10, north: 6 },
      { east: 0, north: 6 },
    ],
    topM: 9,
  },
];
const NORTH = { id: 'north', east: 5, north: 20 };
const WEST = { id: 'west', east: -15, north: 3 };
const NO_SHIFT = { east: 0, north: 0 };
const open = (state: RoadView['open']): RoadView => ({ ...ROAD_VIEW_START, open: state });

interface Props {
  readonly view: StudioView;
  readonly state: RoadView['open'];
  readonly photo: typeof NORTH | null;
  readonly edges: typeof EDGES;
}
const sightOf = (first: Props) =>
  renderHook(
    (props: Props) =>
      useRoadSight(
        { view: open(props.state), photo: props.photo, edges: props.edges, drawnShift: NO_SHIFT },
        props.view,
      ),
    { initialProps: first },
  );
const IN_3D: Props = { view: '3d', state: 'beside', photo: NORTH, edges: EDGES };

describe('the road view’s ask for a frame of the house with its camera (board frame 20)', () => {
  it.each([
    ['the top view keeps its own frame', { ...IN_3D, view: 'top' }],
    ['closed', { ...IN_3D, state: 'closed' }],
    ['no photo yet', { ...IN_3D, photo: null }],
    ['no roof', { ...IN_3D, edges: [] }],
  ] as const)('asks none: %s', (_name, props) => {
    expect(sightOf(props as Props).result.current).toBeNull();
  });

  it('asks once in 3D: the same ask across redraws, the house and the photo in its box', () => {
    const sight = sightOf(IN_3D);
    const first = sight.result.current;
    expect(first?.box).toEqual({ west: 0, east: 10, south: 0, north: 20 });
    sight.rerender({ ...IN_3D });
    expect(sight.result.current).toBe(first);
  });

  it('asks again for a photo walked to', () => {
    const sight = sightOf(IN_3D);
    const first = sight.result.current?.ask;
    sight.rerender({ ...IN_3D, photo: WEST });
    expect(sight.result.current?.ask).not.toBe(first);
    expect(sight.result.current?.box).toEqual({ west: -15, east: 10, south: 0, north: 6 });
  });

  it('keeps its ask when the roofs move (an Undo): the box follows them', () => {
    const sight = sightOf(IN_3D);
    const first = sight.result.current?.ask;
    const moved = EDGES.map((edge) => ({
      ...edge,
      ring: edge.ring.map((at) => ({ ...at, east: at.east + 2 })),
    }));
    sight.rerender({ ...IN_3D, edges: moved });
    expect(sight.result.current?.ask).toBe(first);
    expect(sight.result.current?.box.east).toBe(12);
  });
});

describe('the street photo’s camera on the design', () => {
  it('is drawn back by the shift the picture shown draws the house at; none with no photo', () => {
    expect(roadCameraOnDesign({ photo: NORTH, drawnShift: { east: 1, north: -2 } })).toEqual({
      east: 4,
      north: 22,
    });
    expect(roadCameraOnDesign({ photo: null, drawnShift: NO_SHIFT })).toBeNull();
  });
});
