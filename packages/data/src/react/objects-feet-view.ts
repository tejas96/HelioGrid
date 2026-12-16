import type { ObjectKind } from '@heliogrid/domain';

/**
 * The legs a change in the Objects step put on a thing, as its foot says them: how many, or that the
 * steel could not be made to check them (*Try again*).
 */
export type ObjectsFeetView = (
  | {
      readonly kind: 'legs';
      readonly legs: number;
      /** Every one of them a leg a person moved: it stays where it was put, and is marked. */
      readonly hand: boolean;
    }
  | { readonly kind: 'failed' }
) & {
  /** The thing added or moved last. */
  readonly what: ObjectKind;
  /** To Structure, where its own note shows the leg. */
  readonly look: () => void;
  /** The steel made again to check the legs, after it could not be. */
  readonly again: () => void;
  /** ×: said once. */
  readonly seen: () => void;
};
