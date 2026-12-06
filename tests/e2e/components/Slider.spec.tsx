import { createTranslator, SETUP_LANGUAGE } from '@heliogrid/i18n';
import { expect, test } from '@playwright/experimental-ct-react';
import { settledBox } from '../support/layout';
import { HeldSlider } from './Slider.story';

/**
 * A finger on the thumb moves the value from its first pixel. A native range ignores a touch until
 * it has travelled the browser's slop (about 15 px), so the thumb stood still under the finger and
 * then jumped: the studio's sliders "stuck at the start" on a phone.
 */
const en = await createTranslator('en');
const LABEL = en.t(SETUP_LANGUAGE.group);

test.use({ hasTouch: true });

test('a touch drag moves the value from the first move', async ({ mount, page }) => {
  const frame = await mount(<HeldSlider label={LABEL} initial={50} min={0} max={100} step={1} />);
  const box = await settledBox(frame.locator('.hg-slider-track'));
  const thumb = 11;
  const x = box.x + thumb + (box.width - 2 * thumb) * 0.5;
  const y = box.y + box.height / 2;
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', at: number) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x: at, y }],
    });

  await touch('touchStart', x);
  await touch('touchMove', x - 4);
  await expect(frame).not.toHaveAttribute('data-value', '50');
  await touch('touchMove', x - 8);
  await touch('touchEnd', x - 8);
  // One drag is one commit, at the value the finger left.
  await expect(frame).toHaveAttribute('data-commits', '1');
  const left = Number(await frame.getAttribute('data-value'));
  expect(left).toBeLessThan(50);
  expect(left).toBeGreaterThan(44);
});

test('a mouse press on the track jumps there and a drag follows it', async ({ mount, page }) => {
  const frame = await mount(<HeldSlider label={LABEL} initial={50} min={0} max={100} step={1} />);
  const box = await settledBox(frame.locator('.hg-slider-track'));
  const y = box.y + box.height / 2;
  const thumb = 11;
  const at = (share: number) => box.x + thumb + (box.width - 2 * thumb) * share;
  await page.mouse.move(at(0.25), y);
  await page.mouse.down();
  await expect(frame).toHaveAttribute('data-value', '25');
  await page.mouse.move(at(0.75), y, { steps: 5 });
  await expect(frame).toHaveAttribute('data-value', '75');
  await page.mouse.up();
  await expect(frame).toHaveAttribute('data-commits', '1');
});

test('a touch the browser takes back for a scroll changes nothing and commits nothing', async ({
  mount,
  page,
}) => {
  const frame = await mount(<HeldSlider label={LABEL} initial={50} min={0} max={100} step={1} />);
  const box = await settledBox(frame.locator('.hg-slider-track'));
  // A finger down far from the knob, then the browser takes the touch for a scroll.
  const x = box.x + box.width * 0.9;
  const y = box.y + box.height / 2;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  // Nothing was asked of the caller: no value in hand to keep or to give back.
  await expect(frame).toHaveAttribute('data-value', '50');
  await expect(frame).toHaveAttribute('data-inputs', '0');
  await expect(frame).toHaveAttribute('data-commits', '0');
});

test('a scroll that starts on the slider changes nothing before the browser takes it', async ({
  mount,
  page,
}) => {
  const frame = await mount(<HeldSlider label={LABEL} initial={50} min={0} max={100} step={1} />);
  const box = await settledBox(frame.locator('.hg-slider-track'));
  const x = box.x + box.width * 0.9;
  const y = box.y + box.height / 2;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  // A few pixels up the screen, as a scroll begins, then the browser takes the touch.
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ x: x + 1, y: y - 3 }],
  });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await expect(frame).toHaveAttribute('data-value', '50');
  await expect(frame).toHaveAttribute('data-inputs', '0');
  await expect(frame).toHaveAttribute('data-commits', '0');
});
