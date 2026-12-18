/**
 * @heliogrid/ui — the V2 design system. ONE package, both platforms: Metro resolves the
 * .native.tsx halves ahead of .tsx, web bundlers only ever see .tsx.
 * Every export below is a primitive; components compose them and land in
 * src/components/<Name>/, one folder each.
 */

// BEGIN COMPONENT EXPORTS — kept in alphabetical order by hand, like the primitives above. An
// earlier plan regenerated this block from the folder list; no such step exists, so a new
// component is exported HERE, by you, or it is not exported at all.
export * from './components/Accordion';
export * from './components/ActionReason';
export * from './components/AmbientSky';
export * from './components/AppShell';
export * from './components/Avatar';
export * from './components/Banner';
export * from './components/BillingHome';
export * from './components/BillingStrip';
export * from './components/Block';
export * from './components/BootSplash';
export * from './components/BrandBloom';
export * from './components/Button';
export * from './components/Card';
export * from './components/CatalogImport';
export * from './components/CatalogItemForm';
export * from './components/CatalogItems';
export * from './components/Checkbox';
export * from './components/Chip';
export * from './components/ChipGroup';
export * from './components/CoachMark';
export * from './components/CustomerSurface';
export * from './components/DataTable';
export * from './components/DatePicker';
export * from './components/Derivation';
export * from './components/Disclosure';
export * from './components/DoorCodeStep';
export * from './components/DoorLanguage';
export * from './components/DoorLinkStep';
export * from './components/DoorNumberStep';
export * from './components/DoorSwitch';
export * from './components/Dropzone';
export * from './components/EditorSurface';
export * from './components/EmptyScene';
export * from './components/EmptyState';
export * from './components/Explainer';
export * from './components/FactRow';
export * from './components/FieldOverride';
export * from './components/FileChip';
export * from './components/FileChooser';
export * from './components/FilterBar';
export * from './components/HeroPanel';
export * from './components/HueTile';
export * from './components/IconButton';
export * from './components/Import';
export * from './components/Input';
export * from './components/InviteLanding';
export * from './components/LargeTitle';
export * from './components/LeadDetailStates';
export * from './components/LeaveConfirm';
export * from './components/ListRow';
export * from './components/LoadingBars';
export * from './components/LottieMoment';
export * from './components/MarketProvider';
export { useFormat } from './components/MarketProvider';
export * from './components/Menu';
export * from './components/NamedGap';
export * from './components/NoConnection';
export * from './components/NumberField';
export * from './components/OperationProgress';
export * from './components/OptionCardGroup';
export * from './components/PendingAction';
export * from './components/ProgressBar';
export * from './components/ProgressRing';
export * from './components/ProposalBlocks';
export * from './components/ProposalPages';
export * from './components/ProposalPicture';
export * from './components/Provenance';
export * from './components/Radio';
export * from './components/RichText';
export * from './components/RollingNumber';
export * from './components/ScopeNote';
export * from './components/SearchField';
export * from './components/SegmentBar';
export * from './components/SegmentedControl';
export * from './components/Select';
export * from './components/ShareFilter';
export * from './components/Sheet';
export * from './components/SiteDetails';
export * from './components/Slider';
export * from './components/SolarSky';
export * from './components/StateBody';
export * from './components/StatusChip';
export type { StatusMarkProps, StatusTone } from './components/StatusMark';
export { STATUS_GLYPH, StatusMark } from './components/StatusMark';
export * from './components/Stepper';
export * from './components/SuccessDwell';
export * from './components/Switch';
export * from './components/TenantHeader';
export * from './components/Textarea';
export * from './components/Timeline';
export * from './components/TintedBlock';
export * from './components/ToastHost';
export * from './components/UnavailableNote';
export * from './components/UsageMeter';
export * from './components/ValueSource';
export * from './components/Wordmark';
export { colors, type ThemeColor, usePalette } from './primitives/Color';
export type { FieldCommits } from './primitives/FieldCommits';
export { FieldCommitsProvider, useFieldCommits } from './primitives/FieldCommits';
export type { FocusAfter, FocusHandle, LeavingPress } from './primitives/FocusAfter';
export { landFocusOn, useFocusAfter } from './primitives/FocusAfter';
export type { PortalHostProps, PortalProps } from './primitives/Portal';
export { Portal, PortalHost } from './primitives/Portal';
export type { PressableHaptic, PressableProps, PressableRipple } from './primitives/Pressable';
export { MIN_TOUCH_TARGET, Pressable } from './primitives/Pressable';

export type { TextAlign, TextColor, TextProps, TextVariant } from './primitives/Text';
export { Text } from './primitives/Text';
export { useOwnWidth } from './primitives/use-own-width';
export { useReducedMotion } from './primitives/use-reduced-motion';
// END COMPONENT EXPORTS
export * from './proposal-after';
export * from './utils/color-contrast';
/* MarketFormat / IN_FORMAT / useFormat were declared TWICE — once here and once in the
   calendar's own `DatePicker/market-format.ts` — which made a bare `export *` ambiguous (TS2308)
   and had to be resolved by hand. The second declaration is GONE: `utils/format` is the one
   contract and `MarketProvider` the one provider, so the collision it settled no longer exists.
   Named re-exports are kept because they say who owns the contract. */
export type { MarketFormat } from './utils/format';
export * from './utils/format';
export { IN_FORMAT } from './utils/format';
