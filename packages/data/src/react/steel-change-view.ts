import type { CardFrame } from '@heliogrid/domain';
import type { SteelLengthView, SteelShown } from './steel-sizes-view';

/**
 * The card over steel that stands ("Change the steel?"): *As now* first, the legs apart at most the
 * new steel takes, and the legs before and after ("Change 64 to 56 legs").
 */
export interface SteelChangeView {
  /** The steel as it stands: its frame, its section, kilos and legs (`null` while the maker works). */
  readonly now: {
    readonly frame: CardFrame | null;
    readonly size: SteelShown | null;
    readonly kg: number | null;
    readonly legs: number | null;
  };
  /** The legs with the steel picked; `null` while it is not made. */
  readonly legsThen: number | null;
  /** The legs apart at most the new steel takes (*Now*: what it stands at); `hand`: set on the card. */
  readonly span: SteelLengthView & { readonly now: number };
}
