import {
  ladderGuardOf,
  type SteelMarketFacts,
  type SteelUse,
  type SteelWalk,
  sideGuarded,
  WALK_KIND_PARTS,
  type WalkCount,
  type WalkFault,
  type WalkId,
  type WalkKindName,
  type WalkMadeName,
  type WalkOffer,
  type WalkOffers,
  type WalkSite,
  walkKindsOf,
  walkLengthOf,
  walkSlopeOf,
  walkStartOf,
} from '@heliogrid/domain';
import type {
  WalkEdgeChoice,
  WalkOfferView,
  WalkOneView,
  WalkShapeView,
  WalksLine,
  WalksOffersView,
} from './steel-walks-view';

/** The views of the walkways (`T-M05-005`): the list offered, one walkway's sheet, its shape, the line at the top. */

type Walkway = SteelMarketFacts['walkway'];

const TWO_SIDED = new Set([
  'gable',
  'hip',
  'butterfly',
  'mansard',
  'gambrel',
  'monitor',
  'sawtooth',
]);

export const walkNumberOf = (id: WalkId): number => Number.parseInt(id.slice(1), 10);

const madeOf = (made: SteelWalk['made']): WalkMadeName | 'own' =>
  typeof made === 'object' ? 'own' : (made as WalkMadeName);

function offerViewOf(
  offer: WalkOffer,
  site: WalkSite,
  walkway: Walkway,
  unticked: ReadonlySet<string>,
): WalkOfferView {
  const { draft } = offer;
  const roof = site.roofs.find((one) => one.id === draft.on);
  const wayIn = walkway.rule?.wayIn ?? null;
  return {
    key: offer.key,
    why: offer.why,
    rows: offer.rows,
    lengthM: offer.lengthM,
    freeM: offer.freeM,
    narrow: offer.freeM !== null && offer.freeM < walkway.busyWidthM,
    brings: offer.brings,
    ticked: !unticked.has(offer.key),
    wayIn: offer.wayIn && wayIn !== null ? wayIn : null,
    kind: draft.kind as WalkKindName,
    made: madeOf(draft.made),
    widthM: draft.widthM.metres,
    heightM: draft.heightM?.metres ?? null,
    fix: draft.fix as WalkOfferView['fix'],
    ridge: offer.why === 'behind' && roof !== undefined && TWO_SIDED.has(roof.shape),
  };
}

export function offersViewOf(input: {
  readonly offers: WalkOffers;
  readonly site: WalkSite;
  readonly facts: SteelMarketFacts;
  readonly use: SteelUse | undefined;
  readonly unticked: ReadonlySet<string>;
  readonly raised: { readonly rails: boolean; readonly up: 'stairs' | 'ladder' | null };
  readonly first: boolean;
}): WalksOffersView {
  const { offers, site, facts, unticked, use } = input;
  const start = walkStartOf(use, facts.walkway);
  const anyRaised = offers.offers.some((offer) => offer.draft.heightM !== undefined);
  return {
    look: offers.look,
    first: input.first,
    offers: offers.offers.map((offer) => offerViewOf(offer, site, facts.walkway, unticked)),
    panels: offers.panels,
    inFirst: offers.inFirst,
    inAll: offers.inAll,
    reachM: facts.cleaningReachM,
    use: use ?? null,
    start,
    raised: anyRaised ? { rails: input.raised.rails, up: input.raised.up ?? start.up } : null,
    noRule: facts.walkway.rule === null,
    none: offers.offers.length === 0,
  };
}

const choiceOf = (walk: SteelWalk, side: 'left' | 'right'): WalkEdgeChoice => {
  if (walk.edges[side] === 'rail') return walk.edges.toe[side] ? 'toe' : 'rail';
  return walk.restraint !== undefined ? 'lifeline' : 'none';
};

export function oneViewOf(input: {
  readonly walk: SteelWalk;
  readonly walks: readonly SteelWalk[];
  readonly site: WalkSite;
  readonly facts: SteelMarketFacts;
  readonly headRoomM: number;
  readonly count: WalkCount;
  readonly faults: readonly WalkFault[];
  readonly where: WalkOneView['where'];
  readonly all: boolean;
}): WalkOneView {
  const { walk, site, facts } = input;
  const kind = walk.kind as WalkKindName;
  const roof = site.roofs.find((one) => one.id === walk.on);
  const kinds = roof === undefined ? [] : walkKindsOf(roof, site.rows, input.headRoomM);
  const parts = WALK_KIND_PARTS[kind] ?? WALK_KIND_PARTS.path;
  const slopeDeg = roof?.slopeDeg ?? 0;
  const rule = facts.walkway.rule;
  return {
    id: walk.id,
    number: walkNumberOf(walk.id),
    kind,
    kinds: [...kinds].sort((a, b) => Number(b.fits) - Number(a.fits)),
    made: typeof walk.made === 'object' ? walk.made : (walk.made as WalkMadeName),
    mades: parts.made,
    widthM: walk.widthM.metres,
    widths: { rare: facts.walkway.widthM, busy: facts.walkway.busyWidthM },
    heightM: walk.heightM?.metres ?? null,
    fixes: parts.fixes,
    fix: walk.fix as WalkOneView['fix'],
    edges: {
      left: choiceOf(walk, 'left'),
      right: choiceOf(walk, 'right'),
      start: walk.edges.start,
      end: walk.edges.end,
    },
    guarded: {
      left: sideGuarded(walk, -1, site.guards),
      right: sideGuarded(walk, 1, site.guards),
    },
    up:
      walk.up === undefined
        ? null
        : { kind: walk.up.kind, guard: walk.up.guard, gate: walk.up.gate },
    guardFrom: rule === null ? null : ladderGuardOf(rule),
    where: input.where,
    count: input.count,
    faults: input.faults.filter((fault) => fault.walk === walk.id),
    slope: { deg: slopeDeg, ...walkSlopeOf(slopeDeg, facts.walkway.build) },
    all: input.all,
    many: input.walks.length,
    onLegs: walk.kind === 'raised' && walk.fix === 'legs',
  };
}

export function shapeViewOf(input: {
  readonly walk: SteelWalk;
  readonly at: number | null;
  readonly splitting: boolean;
  readonly canAdd: boolean;
}): WalkShapeView {
  const { walk } = input;
  return {
    id: walk.id,
    number: walkNumberOf(walk.id),
    corners: walk.line.length,
    lengthM: walkLengthOf(walk.line),
    joins: (walk.joins ?? [])
      .filter((join) => join.piece === undefined)
      .map((join) => walkNumberOf(join.walk)),
    at: input.at,
    splitting: input.splitting,
    canAdd: input.canAdd,
  };
}

/** The rule's own clause, short: its first part (`IS 4912 cl. 5.2`). */
const clauseOf = (source: string): string => source.split(/[,;]/)[0]?.trim() ?? source;

/**
 * The line at the top while the walkways rest: a rail the rule asks that is not there first, then a
 * market with no rule, then the legs that carry a raised walkway.
 */
export function walksLineOf(
  walks: readonly SteelWalk[],
  faults: readonly WalkFault[],
  code: string | null,
  hidden: ReadonlySet<string>,
): WalksLine | null {
  // Each rail is its own line: × on one leaves the next walkway's to show.
  const rail = faults.find(
    (fault) => fault.kind === 'no_rail' && !hidden.has(`${fault.walk}:${fault.side}`),
  );
  if (rail?.kind === 'no_rail')
    return {
      kind: 'no_rail',
      walk: rail.walk,
      side: rail.side,
      fallM: rail.fallM,
      toGround: rail.toGround,
      fromM: rail.fromM,
      clause: clauseOf(rail.source),
    };
  const unknown = faults.find(
    (fault) => fault.kind === 'no_rule' && !hidden.has(`${fault.walk}:rule`),
  );
  if (unknown?.kind === 'no_rule')
    return { kind: 'no_rule', walk: unknown.walk, fallM: unknown.fallM };
  if (walks.some((walk) => walk.kind === 'raised' && walk.fix === 'legs'))
    return { kind: 'legs', code: code === null ? null : (code.split(' ')[0] ?? code) };
  return null;
}
