/**
 * The CRM's copy (`M02`), re-exported once so the package root names one line for the whole
 * area: the vocabulary and marks every lead surface shares, each screen's words, and the notices
 * and messages the api writes. Each module below is the copy; this file holds none of its own.
 */
export * from './crm-vocabulary';
export {
  type CrmMessageKey,
  crmMessageTemplate,
  installDurationWords,
  type ProposalMessageKey,
  proposalMessageTemplate,
  proposalMoneyLineWords,
} from './customer-messages';
export * from './dedupe-sheet';
export * from './lead-marks';
export { leadAssignedNotice, leadEnquiryNotice, leadUnassignedNotice } from './lead-notices';
export * from './quick-add';
export * from './site-details';
export * from './studio-canvas';
export * from './studio-height';
export * from './studio-length';
export * from './studio-roof';
