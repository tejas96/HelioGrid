/**
 * The sell loop's hooks (`M06`, `F5`): proposals, the company's saved parts, both sides of the
 * customer's link and where a proposal meets its project. Listed here so the adapter's index
 * names them in one line; each hook still lives in its own file beside this one.
 */

export * from './customer-page-hooks';
export type { MovedTo, ProposalActFailure } from './proposal-cache';
export * from './proposal-screen-hooks';
export type {
  CustomerLinkPage,
  CustomerLinkPageOptions,
  CustomerPageRead,
  LinkAct,
  LinkActFailure,
  LinkActKind,
} from './use-customer-link-page';
export { useCustomerLinkPage } from './use-customer-link-page';
export type { MadeFile, MadeFileRead } from './use-made-file';
export type { VersionInForce } from './use-proposal-hand-off';
export {
  useCrewMessage,
  usePrintableProposal,
  useVersionInForce,
  useWonBasis,
} from './use-proposal-hand-off';
