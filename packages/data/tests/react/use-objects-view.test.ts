// @vitest-environment happy-dom

import { act } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { down, withATank } from './objects-tank';
import { stored } from './studio-document-origin';

/**
 * The Objects step's view tools (`T-M05-003`; owner 2026-12-05, the POC's Hide, Dims and Dist):
 * they change what the screen shows and save nothing.
 */
describe('the view tools', () => {
  it('Hide takes the things off the plan and lets go of the picked one; Show brings them back', async () => {
    const view = await withATank();
    const saves = stored.saves.length;
    act(() => view.result.current.objects.moves.toggleHidden());
    expect(view.result.current.objectsDrawn.shown).toHaveLength(0);
    expect(view.result.current.objects.picked).toBeNull();
    act(() => view.result.current.objects.moves.toggleHidden());
    expect(view.result.current.objectsDrawn.shown).toHaveLength(1);
    expect(stored.saves).toHaveLength(saves);
  });

  it('Measure takes two taps and gives the length between them; a tap then places nothing', async () => {
    const view = await withATank();
    const saves = stored.saves.length;
    act(() => view.result.current.objects.moves.measure());
    act(() => {
      view.result.current.objects.moves.tapAt(down(1, 1));
    });
    expect(view.result.current.objectsDrawn.measure?.metres).toBeNull();
    act(() => {
      view.result.current.objects.moves.tapAt(down(4, 5));
    });
    expect(view.result.current.objectsDrawn.measure?.metres).toBeCloseTo(5, 6);
    act(() => view.result.current.objects.moves.stop());
    expect(view.result.current.objectsDrawn.measure).toBeNull();
    expect(stored.saves).toHaveLength(saves);
  });

  it('the edge lengths switch on and off', async () => {
    const view = await withATank();
    act(() => view.result.current.objects.moves.toggleLengths());
    expect(view.result.current.objects.state.lengths).toBe(true);
    act(() => view.result.current.objects.moves.toggleLengths());
    expect(view.result.current.objects.state.lengths).toBe(false);
  });
});
