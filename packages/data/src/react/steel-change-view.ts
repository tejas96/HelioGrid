import type { CardFrame, SteelLegsAre } from '@heliogrid/domain';
import type { SteelTileFigures } from './steel-figures-view';
import type { SteelLengthView } from './steel-sizes-view';

/** What the yes over steel that stands says, and whether it waits (`M18`). */
export type SteelChangeYes =
  /** *As now* with nothing to take back (the rows changed by hand kept, or none): the yes waits. */
  | { readonly kind: 'same' }
  /** "Change 46 to 52 legs". */
  | { readonly kind: 'legs'; readonly from: number; readonly to: number }
  /** *As now* with *Keep the rows I changed* off: the yes takes those rows back. */
  | { readonly kind: 'back'; readonly rows: number }
  /** As many legs, or the new steel not made yet: the card's own yes. */
  | { readonly kind: 'use' };

/**
 * The steel as it stands with its legs moved apart (`M18`, *Fewer legs*): at the legs apart at most the
 * card is set to, else at the most before a sag rod.
 */
export interface SteelFewerView extends SteelTileFigures {
  readonly metres: number;
  /**
   * At the most before a sag rod it is *Fewer legs* by name; at a spacing set on the card, its legs
   * against now once both are made, before that named by its spacing alone.
   */
  readonly legsAre: SteelLegsAre;
  readonly picked: boolean;
  /**
   * Why it stands grey, never picked: `fewest`, the most before a sag rod takes no leg away ("Already
   * the fewest legs"); `same`, the spacing set makes the steel as it stands, so *As now* is picked.
   */
  readonly off: 'fewest' | 'same' | null;
}

/**
 * The card over steel that stands ("Change the steel?"): *As now* first and picked when the card opens,
 * *Fewer legs* beside it, the legs apart at most the new steel takes, and what the yes says.
 */
export interface SteelChangeView {
  /**
   * The steel as it stands: its frame, and its figures (`null` while the maker works; `failed` where it
   * could not make it, so *As now* says so and the other frames stay to pick).
   */
  readonly now: SteelTileFigures & { readonly frame: CardFrame | null };
  /** *As now* is picked: the steel the yes writes is the steel as it stands. */
  readonly asNow: boolean;
  /** `null` where the steel stands on no legs, so their spacing changes nothing. */
  readonly fewer: SteelFewerView | null;
  readonly yes: SteelChangeYes;
  /** The legs apart at most the new steel takes (*Now*: what it stands at); `hand`: set on the card. */
  readonly span: SteelLengthView & { readonly now: number };
  /**
   * The lead that weighs least among the open line's tiles that may be picked, once every weight shows
   * (*Lightest*); `null`: a frame's own tile does.
   */
  readonly lightest: 'now' | 'fewer' | null;
}

/** The card over steel that stands as the step works it out, before its tiles are weighed. */
export type SteelChangeMade = Omit<SteelChangeView, 'lightest'>;
