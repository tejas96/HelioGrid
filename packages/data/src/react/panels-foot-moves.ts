import type { PanelsStepEvent, PanelsStepState } from '@heliogrid/domain';

/** The part on top closes, and one step back inside it (`T-M05-004`). */
export function footMoves(
  state: PanelsStepState,
  here: boolean,
  dispatch: (event: PanelsStepEvent) => void,
) {
  const close = () => dispatch({ type: 'close' });
  /** A panel's numbers, the phone's search, the card's lines; then the part closes. */
  const back = (): boolean => {
    const { foot } = state;
    if (!here || foot === null) return false;
    if (foot.kind === 'picker' && foot.picker.page !== 'shelf') {
      dispatch({ type: 'picker_page', page: 'shelf' });
    } else if (foot.kind === 'picker' && foot.picker.searching) {
      dispatch({ type: 'search', open: false });
    } else if (foot.kind === 'card' && state.card.page === 'lines') {
      dispatch({ type: 'lines', open: false });
    } else close();
    return true;
  };
  return { close, back };
}
