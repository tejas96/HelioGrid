import { type History, historyAfter, type StudioDocument } from '@heliogrid/domain';

/** One change of the design; `false` where it was refused: a reader, the save's size, a limit. */
export type PanelsCommit = (make: (now: StudioDocument) => StudioDocument | null) => boolean;

/** Each yes, each release of a hand is one change, one Undo step (`T-M05-004`). */
export const panelsCommitOf =
  (context: {
    readonly latest: { readonly current: History<StudioDocument> | null };
    readonly change: (next: History<StudioDocument>) => boolean;
    /** A change past a limit of the design: it is full. */
    readonly setFull: (full: boolean) => void;
  }): PanelsCommit =>
  (make) => {
    const at = context.latest.current;
    if (at === null) return false;
    const next = make(at.present);
    context.setFull(next === null);
    return next !== null && next !== at.present && context.change(historyAfter(at, next));
  };
