/**
 * @heliogrid/i18n — ONE Lingui catalog (EN/HI/MR) for Next.js and the api's notices.
 *
 * This entry is REACT-FREE. Two entries, and the split is the point:
 *   `.`      identity-adjacent metadata, catalog loading, and `createTranslator` for
 *            isolated server/background/export work.
 *   `./react` the provider, the hooks, and the Lingui component API.
 *
 * The language SET is not re-exported: it lives in `@heliogrid/contracts`
 * (`UI_LANGUAGES` / `UiLanguage`), and restating it here would be the second list this
 * package exists to prevent.
 */

export type { ApiErrorLike, AttemptFailureLike } from './copy/api-error';
export { apiErrorMessageId, apiErrorRef, attemptFailureMessageId } from './copy/api-error';
export { billingNoticeWords } from './copy/billing-notices';
export { bootLabel } from './copy/boot';
export type { AddItemCaller, AddItemFacts, CatalogAddItemWords } from './copy/catalog-add-item';
export { catalogAddItemWords, catalogItemAddedToast } from './copy/catalog-add-item';
export type { AddItemFieldWords } from './copy/catalog-add-item-fields';
export { catalogItemFailuresOf, catalogItemFailureWords } from './copy/catalog-add-item-fields';
export { CATALOG_EDITOR, releaseChangeWord } from './copy/catalog-editor';
export { catalogImportFields } from './copy/catalog-import-fields';
export { catalogImportNotes } from './copy/catalog-import-notes';
export type { ImportRowSubKind, ImportRowWordsFacts } from './copy/catalog-import-rows';
export { catalogImportRowWords, catalogImportWords } from './copy/catalog-import-rows';
export * from './copy/catalog-settings';
export type { CatalogListFacts, CatalogRowFacts } from './copy/catalog-words';
export {
  catalogItemsWords,
  catalogPriceEditorWords,
  catalogReleaseStripWords,
  catalogReleaseWords,
  catalogRowWords,
} from './copy/catalog-words';
export * from './copy/charts';
export { connectionWords } from './copy/connection';
export * from './copy/crm';
export * from './copy/customer-link-notices';
export * from './copy/data-table';
export * from './copy/date-picker';
export { disclosureLead, disclosureLine } from './copy/disclosure';
export { BASIS_LINE_WORD } from './copy/document-basis';
export { documentDefaults } from './copy/document-defaults';
export * from './copy/dropzone';
export { energySourceLabel } from './copy/energy-source';
export type { ExplainerWords } from './copy/explainer';
export { explainerPagerWords } from './copy/explainer';
export * from './copy/filter-bar';
export { FILTER_PANEL, filterPanelWords } from './copy/filter-panel';
export { freshnessLabel } from './copy/freshness';
export { homeTitle } from './copy/homes';
export { inviteDeclinedNotice, reinviteRequestedNotice } from './copy/invite-answer';
export * from './copy/invoice-document';
export { joinRequestNotice } from './copy/join-request';
export * from './copy/map-surface';
export * from './copy/monthly-summary-notice';
export * from './copy/notifications';
export * from './copy/number-field';
export * from './copy/operation-progress';
export * from './copy/payment-messages';
export * from './copy/phone-field';
export * from './copy/plan-selection';
export * from './copy/price-book';
export * from './copy/project-cancel';
export * from './copy/project-handover';
export * from './copy/project-notices';
export * from './copy/proposal-after';
export * from './copy/proposal-builder';
export * from './copy/proposal-document-pages';
export { provenanceWords, standingLabel, tierLabel } from './copy/provenance';
export * from './copy/search-field';
export * from './copy/select';
export {
  accessRemovedWords,
  accountMenuWords,
  destinationLabel,
  doorTitle,
  firstRunMarkLabels,
  firstRunMarkWords,
  homeBlocksWords,
  homeHeadWords,
  presetLine,
  presetName,
  SHELL,
  todayLine,
  updateOnStoreLabel,
  verbLabel,
} from './copy/shell';
export type { SignInCopyKey } from './copy/sign-in';
export { SIGN_IN } from './copy/sign-in';
export * from './copy/slider';
export * from './copy/stepper';
export { STRUCTURE_DISCLAIMER } from './copy/structure-disclaimer';
export type { TeamClock, TeamRowWords } from './copy/team';
export { TEAM, TEAM_EMPTY_CHIP, teamRowWords, teamStatusWord } from './copy/team';
export * from './copy/toast-host';
export { loadCatalog } from './languages';
export type { I18nRuntime, MessageRef, Translator } from './runtime';
export { createI18nRuntime, createTranslator, packWords, projectPackWords } from './runtime';
