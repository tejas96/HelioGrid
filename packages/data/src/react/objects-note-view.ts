import type { ObjectFoundGroup, ObjectKind } from '@heliogrid/domain';

/** What the foot's one note says in this step. */
export type ObjectsNote =
  /** Found things wait as glass: Add all, Check one by one. */
  | { readonly kind: 'found'; readonly counts: FoundCounts }
  /** Check one by one: which, of how many, how tall, and why it needs a look. */
  | {
      readonly kind: 'checking';
      readonly at: number;
      readonly of: number;
      readonly what: ObjectKind;
      readonly heightM: number;
      readonly check: boolean;
    }
  /** A found stair or lift room: it is the Roof step's. */
  | { readonly kind: 'roof_part'; readonly what: ObjectKind }
  /** Tap a bump: what the scan shows raised where the tap landed, and its true size. */
  | {
      readonly kind: 'bump';
      readonly what: ObjectKind;
      readonly widthM: number;
      readonly heightM: number;
    }
  | { readonly kind: 'nothing_found' }
  | { readonly kind: 'no_height_data' }
  /** A kind is picked: the next tap places it. */
  | { readonly kind: 'placing'; readonly what: ObjectKind }
  /** The design holds all it can: the add was refused. */
  | { readonly kind: 'full' };

/** What the Found note counts, by its groups (domain's `objectFoundGroup`). */
export type FoundCounts = Readonly<Record<ObjectFoundGroup, number>>;
