/**
 * The design studio's canvas hook, on its own entry (`T-M05-002`, part e): it works a roof's place
 * out with the studio's roof kernel (`@heliogrid/domain/studio-kernel`), which the phone app never
 * bundles — the phone shows the studio in a web view. Its view model's types stay on `./react`.
 */

export type { GroundOutline } from './site-layer';
export {
  type DrawnOnPiece,
  type PanelAsk,
  type SiteFitReader,
  type SiteLineUpReader,
  type SitePanelsReader,
  SiteReaderProvider,
  type SiteReaders,
  type SiteRoofReader,
  type SiteScanReader,
  type SiteSteelReader,
  type SiteStreetReader,
  STEEL_FAILED,
  type SteelFailed,
} from './site-readers';
// A finger on the steel works out the bars on the screen with the maker's own codes.
export {
  STEEL_FINGER_PX,
  type SteelScreenOf,
  steelBarsNear,
  steelBarTapped,
  steelPickOfBar,
} from './steel-pick';
export { useRoofDresses } from './use-roof-dresses';
export type { SiteSunlightReader } from './use-site-sunlight';
export { useStudioScreen } from './use-studio-screen';
