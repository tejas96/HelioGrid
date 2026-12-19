/** The proposal screens' view models (block 8): one per screen pair, the web's and the phone's alike. */

export type { ProposalMarketNames } from './use-proposal-market-names';
export { useProposalMarketNames } from './use-proposal-market-names';
export type {
  ProposalReaderDocumentRead,
  ProposalReaderFormat,
  ProposalReaderSource,
  ProposalReaderWordsInput,
} from './use-proposal-reader-document';
export {
  defaultsSampleSource,
  proposalReaderLanguage,
  useProposalReaderDocument,
} from './use-proposal-reader-document';
