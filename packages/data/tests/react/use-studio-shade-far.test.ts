// @vitest-environment happy-dom

import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { readSiteInPlace } from '../../src/react/site-readers';
import { opened, personsPlace, scanned, TRACED } from './lidar-origin';
import { origin, SANGLI } from './studio-origin';

/**
 * A roof standing far above or below the height map (D3): its shade, its sun chart and its
 * Sunlight are worked at the height it stands, so the screen says the map's height wherever they
 * are read, with the way to take it.
 */
describe('the shade of a roof far from the height map is in doubt (D3)', () => {
  async function sunOpen() {
    origin.site = { ...origin.site, pin: SANGLI.pin };
    personsPlace(TRACED.id);
    const view = await opened(true, scanned(), readSiteInPlace, TRACED);
    act(() => view.result.current.moves.see('3d'));
    act(() => view.result.current.moves.openSun());
    return view;
  }

  it('a roof a person set far under the scan: its shade is in doubt; the map’s height takes the doubt away, and a height still in hand never comes back over it', async () => {
    // The roof is a person's 4 m, on a block the scan reads 9 m high.
    const view = await sunOpen();
    act(() => view.result.current.moves.pickSunDay('winter'));
    await waitFor(() => expect(view.result.current.sunShade.kind).toBe('known'));
    // The roofs' reads come after the site data: the doubt is said once they are in.
    await waitFor(() =>
      expect(view.result.current.sunShadeFar).toEqual({ roof: 0, line: 'above', mapM: 9, byM: 5 }),
    );
    const shade = view.result.current.sunShade;
    expect(shade.kind === 'known' && shade.heightFar).toBe('above');
    // A height in hand on the open sheet, not kept yet, when "Use" is pressed.
    act(() => view.result.current.moves.openRoof(0));
    act(() => view.result.current.moves.slideHeight(6));
    act(() => view.result.current.moves.takeMapHeight(0));
    act(() => void view.result.current.moves.keep());
    await waitFor(() => expect(view.result.current.sunShadeFar).toBeNull());
    expect(view.result.current.document?.roofs[0]?.height).toMatchObject({
      metres: 9,
      setBy: 'system',
    });
    const after = view.result.current.sunShade;
    expect(after.kind === 'known' && after.heightFar).toBeNull();
  });
});
