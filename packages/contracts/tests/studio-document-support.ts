/** The roofs the design document's tests are written with: the plain one and one holding all it can. */
export const OLD = { schemaVersion: 1, picture: null, drawnOn: null, pictureScale: 1 };
export const ID = (n: number) => `6f1e8c2a-0b7d-4c35-9a51-${String(n).padStart(12, '0')}`;
export const square = (west: number, south: number, side: number) => [
  { east: west, north: south },
  { east: west + side, north: south },
  { east: west + side, north: south + side },
  { east: west, north: south + side },
];
export const roofAt = (n: number, west = 0, south = 0, side = 8) => ({
  id: ID(n),
  corners: square(west, south, side),
  edges: ['traced', 'traced', 'traced', 'traced'],
  tracedOn: 'sky',
  height: null,
});
export const PERSON = { setBy: 'person' };
export const SYSTEM = { setBy: 'system' };

/** Everything one side can hold of its own. */
export const FULL_SIDE = {
  parapet: true,
  parapetM: 1.55,
  parapetBuild: 'railing',
  setbackM: 0.25,
  slopeDeg: 22.5,
  eaveM: 3.25,
  end: 'hip',
  overhangM: 0.45,
  tier: 'measured',
  low: 'system',
  glass: 'person',
  stairsAt: 1.25,
  stairsBy: 'system',
};

/** A roof holding every field part e stores. */
export const fullRoof = (n: number, on: number) => ({
  ...roofAt(n, 2, 2, 3),
  height: { metres: 3, ...SYSTEM, tier: 'derived' },
  kind: { is: 'stair_room', ...SYSTEM },
  on: ID(on),
  partOf: ID(on),
  material: {
    type: 'other',
    name: 'Kota stone on steel',
    fixedLike: 'metal',
    ...PERSON,
    confirmed: true,
  },
  shape: {
    is: 'mansard',
    ...PERSON,
    turned: true,
    teeth: { count: 4, ...PERSON },
    upperSlope: { degrees: 25, ...PERSON },
    breakIn: { metres: 0.6, ...SYSTEM },
    raisedHeight: { metres: 1.2, ...SYSTEM },
    raisedWidth: { metres: 2, ...SYSTEM },
    valleyAt: { share: 0.5, ...SYSTEM },
  },
  slope: { degrees: 60, ...PERSON },
  overhang: { metres: 0.5, ...SYSTEM },
  parapet: {
    allRound: true,
    metres: 1,
    ...SYSTEM,
    build: 'wall',
    thickness: { metres: 0.23, ...SYSTEM },
    lengthsMeasured: 'inside',
  },
  setback: { metres: 0.5, ...SYSTEM },
  sides: [FULL_SIDE, {}, {}, { parapet: false }],
});

export const withRoofs = (...roofs: unknown[]) => ({ ...OLD, roofs });

/** A ring of corners round a circle, in order: its edges never cross. */
export const ring = (n: number, count: number, sides: unknown) => ({
  id: ID(n),
  corners: Array.from({ length: count }, (_, i) => ({
    // To the centimetre, at the far edge of the site's reach: the longest a corner is written.
    east: -1_900 + Math.round(1_000 * Math.cos((2 * Math.PI * i) / count)) / 100 - 0.01,
    north: -1_900 + Math.round(1_000 * Math.sin((2 * Math.PI * i) / count)) / 100 - 0.01,
  })),
  edges: Array.from({ length: count }, () => 'measured'),
  tracedOn: 'none',
  height: null,
  ...(sides === null ? {} : { sides: Array.from({ length: count }, () => sides) }),
});
