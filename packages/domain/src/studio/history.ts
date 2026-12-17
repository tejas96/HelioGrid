/**
 * Undo and Redo: every change a person made since the design opened, with no limit. A change made
 * after an undo drops what could have been redone.
 */
export interface History<State> {
  readonly past: readonly State[];
  readonly present: State;
  readonly future: readonly State[];
  /**
   * Something was undone since the design opened: Redo has come, and keeps its place in the tools
   * for the rest of the session, dim while nothing waits to be redone (`undoSlotsOf`).
   */
  readonly undone?: true;
}

/** A history that starts at what the design holds when it opens. */
export function historyOf<State>(present: State): History<State> {
  return { past: [], present, future: [] };
}

/** One more change. */
export function historyAfter<State>(history: History<State>, next: State): History<State> {
  return {
    past: [...history.past, history.present],
    present: next,
    future: [],
    ...(history.undone ? { undone: true as const } : {}),
  };
}

/**
 * Each state of a history as `write` leaves it, in its place — a quiet write that is no step of its own,
 * so an Undo or a Redo never lands on a state without it. The same history where every state stays.
 */
export function historyEveryState<State>(
  history: History<State>,
  write: (state: State) => State,
): History<State> {
  let changed = false;
  const each = (state: State) => {
    const next = write(state);
    changed ||= next !== state;
    return next;
  };
  const next = {
    ...history,
    past: history.past.map(each),
    present: each(history.present),
    future: history.future.map(each),
  };
  return changed ? next : history;
}

/** One change back; the same history when there is none. */
export function historyUndone<State>(history: History<State>): History<State> {
  const previous = history.past.at(-1);
  if (previous === undefined) return history;
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
    undone: true,
  };
}

/** One undone change made again; the same history when there is none. */
export function historyRedone<State>(history: History<State>): History<State> {
  const [next, ...later] = history.future;
  if (next === undefined) return history;
  return {
    past: [...history.past, history.present],
    present: next,
    future: later,
    ...(history.undone ? { undone: true as const } : {}),
  };
}
