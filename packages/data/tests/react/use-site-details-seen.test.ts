// @vitest-environment happy-dom

import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { opened, shown, sitesSent } from './site-details-support';
import { answerNext, designId, origin, SANGLI } from './studio-origin';

/**
 * Site details left open while someone else saves the site, through the real client: the save
 * carries the read the form opened from; refused, it writes nothing and the form moves onto the
 * newer site, keeping what the person changed; and a form's own saves never refuse each other.
 */

describe('Site details — someone saved the site while the form was open', () => {
  const HELD = {
    name: 'Sharma residence',
    address: SANGLI.address,
    pin: SANGLI.pin,
    area: { area: 'IN-MH', district: null },
    utilityOperator: 'MSEDCL',
    supplyPhase: 'single',
    sanctionedLoadKw: null,
  } as const;
  /** About 22 m north: the other person put the pin on the right roof. */
  const NEWER_PIN = { latitude: 16.8369, longitude: 74.5966 };
  const openOnHeld = async () => {
    origin.site = HELD;
    return opened();
  };

  it('a save carries the site the form opened from', async () => {
    const world = await openOnHeld();
    act(() => world.view.result.current.acts.name('Mine'));
    act(() => world.view.result.current.start());
    await waitFor(() => expect(world.moved).toEqual([designId(1)]));
    expect(sitesSent()[0]?.body).toMatchObject({ name: 'Mine', seen: { ...HELD, mount: 'roof' } });
  });

  it('is refused, writes nothing, and shows the newer site with what the person changed kept', async () => {
    const world = await openOnHeld();
    act(() => world.view.result.current.acts.load('7'));
    origin.site = { ...HELD, name: 'Sharma house', pin: NEWER_PIN };
    act(() => world.view.result.current.start());
    await waitFor(() => expect(world.view.result.current.failure).toBe('site_changed'));
    await waitFor(() => expect(shown(world).form.pin).toEqual(NEWER_PIN));
    expect(shown(world).form).toMatchObject({ name: 'Sharma house', sanctionedLoad: '7' });
    expect(shown(world).pin).toBe('16.83690, 74.59660');
    expect(origin.site).toMatchObject({ name: 'Sharma house', pin: NEWER_PIN });
    expect(world.moved).toEqual([]);
    expect(world.view.result.current.changed).toBe(true);
  });

  it('the next press saves on the newer site and keeps both changes', async () => {
    const world = await openOnHeld();
    act(() => world.view.result.current.acts.load('7'));
    origin.site = { ...HELD, pin: NEWER_PIN };
    act(() => world.view.result.current.start());
    await waitFor(() => expect(shown(world).form.pin).toEqual(NEWER_PIN));
    act(() => world.view.result.current.start());
    await waitFor(() => expect(world.moved).toEqual([designId(1)]));
    expect(sitesSent()[1]?.body).toMatchObject({
      pin: NEWER_PIN,
      sanctionedLoadKw: 7,
      seen: { pin: NEWER_PIN },
    });
  });

  it('keeps a pin the person moved over the newer one', async () => {
    const world = await openOnHeld();
    const mine = { latitude: 16.8371, longitude: 74.5971 };
    act(() => world.view.result.current.acts.movePin(mine));
    origin.site = { ...HELD, pin: NEWER_PIN, supplyPhase: 'three' };
    act(() => world.view.result.current.start());
    await waitFor(() => expect(shown(world).form.supplyPhase).toBe('three'));
    expect(shown(world).form.pin).toEqual(mine);
  });

  it('a second save of the same form is never refused by its own first one', async () => {
    const world = await openOnHeld();
    act(() => world.view.result.current.acts.name('First'));
    act(() => world.view.result.current.start());
    await waitFor(() => expect(world.moved).toEqual([designId(1)]));
    act(() => world.view.result.current.acts.name('Second'));
    act(() => world.view.result.current.start());
    await waitFor(() => expect(world.moved).toHaveLength(2));
    expect(sitesSent()[1]?.body).toMatchObject({ name: 'Second', seen: { name: 'First' } });
    expect(world.view.result.current.failure).toBeNull();
  });

  it('a save that landed but whose answer was lost is not refused on the next press', async () => {
    const world = await openOnHeld();
    act(() => world.view.result.current.acts.name('Mine'));
    answerNext('site', 'drop');
    // The connection fell after the server wrote the save.
    origin.site = { ...HELD, name: 'Mine' };
    act(() => world.view.result.current.start());
    await waitFor(() => expect(world.view.result.current.failure).toBe('other'));
    await waitFor(() => expect(world.view.result.current.changed).toBe(false));
    act(() => world.view.result.current.start());
    await waitFor(() => expect(world.moved).toEqual([designId(1)]));
    expect(sitesSent()[1]?.body).toMatchObject({ name: 'Mine', seen: { name: 'Mine' } });
  });
});
