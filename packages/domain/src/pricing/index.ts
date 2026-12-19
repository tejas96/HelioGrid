/**
 * `pack.price-book` (`F1-25`–`F1-27`) and the reads of it. The India instance is `IN_PRICE_BOOK`
 * (`F1-60`, `F1-61`, `BM-41`), authored in `india.ts` so the framework half carries no currency
 * and no number (`BM-37`).
 *
 * The billing lifecycle, the usage ledger and the entitlement gates are `M12`'s; the pricing-page
 * copy is `i18n`'s. This supplies the numbers all of them run on, and nothing else defines one.
 */
export { listedPrice, tierRow, trialCapacity } from './book';
export type { PublicPrice, PublicRate } from './public-pricing';
export { publicPricing } from './public-pricing';
