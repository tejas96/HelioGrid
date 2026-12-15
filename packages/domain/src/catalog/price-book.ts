import { type BasisPoints, basisPoints } from '../money/basis-points';

/**
 * The price book (`M01-48`): a tenant's rates for everything that is not a catalog item, kept as
 * immutable versions. Contracts derives its `z.enum` from the tuple and the database mirrors it as
 * a pgEnum, so a basis added here is added to both in the same change.
 */

/**
 * How a rate applies to a job — what Quick mode and the money block multiply it by. A rate's name
 * is the tenant's own words; its basis is this closed set, because ₹1,450 per kW and ₹1,450 per
 * job are different businesses (`SCR-M01-15`). `per_kg_steel` is a kg of the studio's steel
 * (`T-M05-005`): the basis, not the name, is how the steel price is found, so a version holds at
 * most one rate with it.
 *
 * Every basis a stored rate may have, and so every basis a reader knows.
 */
export const PRICE_BOOK_RATE_BASES = [
  'per_job',
  'per_kw',
  'per_visit',
  'per_metre',
  'per_kg_steel',
] as const;
export type PriceBookRateBasis = (typeof PRICE_BOOK_RATE_BASES)[number];

/**
 * The bases the rate picker offers and a publish takes. A new basis is read one release before it
 * is offered, so no page in use meets a rate it does not know (`CLAUDE.md` §8): `per_kg_steel`
 * joins this list with the Structure step.
 */
export const PRICE_BOOK_RATE_BASES_OFFERED = [
  'per_job',
  'per_kw',
  'per_visit',
  'per_metre',
] as const satisfies readonly PriceBookRateBasis[];
export type OfferedRateBasis = (typeof PRICE_BOOK_RATE_BASES_OFFERED)[number];

/** Whether a publish takes a rate with this basis. */
export function isOfferedRateBasis(basis: PriceBookRateBasis): basis is OfferedRateBasis {
  return PRICE_BOOK_RATE_BASES_OFFERED.some((offered) => offered === basis);
}

/** The basis of the company's price for a kg of steel (`T-M05-005`). */
export const STEEL_RATE_BASIS = 'per_kg_steel' satisfies PriceBookRateBasis;

/**
 * The builder's starting margin for a company that has published no price-book version
 * (§M01.5, `M01-28`): with no version, nothing else supplies one.
 */
export const PLATFORM_DEFAULT_MARGIN: BasisPoints = basisPoints(1800);

/**
 * The highest margin the builder accepts (`M05-69`: editable 0–60). A version's default margin
 * above it would start every proposal at a margin the builder cannot hold.
 */
export const MAX_MARGIN: BasisPoints = basisPoints(6000);
