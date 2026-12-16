import type { ObjectKind } from '@heliogrid/domain';

/** The legs a change in the Objects step put on a thing, as its foot says them. */
export interface ObjectsFeetView {
  readonly legs: number;
  /** Every one of them a leg a person moved: it stays where it was put, and is marked. */
  readonly hand: boolean;
  /** The thing added or moved last. */
  readonly what: ObjectKind;
  /** To Structure, where its own note shows the leg. */
  readonly look: () => void;
  /** ×: said once. */
  readonly seen: () => void;
}
