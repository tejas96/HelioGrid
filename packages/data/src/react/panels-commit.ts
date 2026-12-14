import { type History, historyAfter, panelsReadable, type StudioDocument } from '@heliogrid/domain';

/** One change of the design; `false` where it was refused: a reader, the save's size, a limit. */
export type PanelsCommit = (make: (now: StudioDocument) => StudioDocument | null) => boolean;

/** The panels as a person sees them: who set a number changes nothing on the screen. */
const seen = ({ panels }: StudioDocument): string =>
  JSON.stringify(panels ?? null, (key, value) => (key === 'setBy' ? undefined : value));

/** Only the panels were made anew, and they are what they were: a slider moved and put back. */
const sameSeen = (was: StudioDocument, next: StudioDocument): boolean =>
  (Object.keys(next) as (keyof StudioDocument)[]).every(
    (key) => key === 'panels' || was[key] === next[key],
  ) && seen(was) === seen(next);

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
    const made = make(at.present);
    const next = made !== null && panelsReadable(made) ? made : null;
    context.setFull(next === null);
    if (next === null || next === at.present) return false;
    return sameSeen(at.present, next) || context.change(historyAfter(at, next));
  };
