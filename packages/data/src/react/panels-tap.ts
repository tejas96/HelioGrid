import type { placeMoves } from './panels-place-moves';
import type { PanelsMoves } from './panels-screen-view';
import type { usePanelCatalog } from './use-panel-catalog';
import type { usePanelLayouts } from './use-panel-layouts';
import type { usePanelsAround } from './use-panels-place';
import type { useRowHand } from './use-row-hand';

/** What a tap on the model means in the Panels step (`T-M05-004`), and what is asked again after a failure. */

/** A tap on the model: where people come up, a row, or why a place is empty; it is the step's always. */
export function tappedOn(
  step: {
    readonly around: Pick<ReturnType<typeof usePanelsAround>, 'showsWay'>;
    readonly editable: boolean;
    readonly place: ReturnType<typeof placeMoves>;
    readonly rowHand: ReturnType<typeof useRowHand>;
  },
  ...[sight, near, scale]: Parameters<PanelsMoves['tapAt']>
): true {
  if (!step.editable) return true;
  if (step.around.showsWay) step.place.wayUpAt(sight);
  else if (!step.rowHand.tapped(sight, near)) step.place.askWhy(sight, scale);
  return true;
}

/** What could not be read or worked out is asked again. */
export function retried(
  catalog: ReturnType<typeof usePanelCatalog>,
  layouts: ReturnType<typeof usePanelLayouts>,
): void {
  if (catalog.read.kind === 'failed') catalog.read.retry();
  if (catalog.start.kind === 'failed') catalog.start.retry();
  layouts.retry();
}
