import { test, expect, pointAt, selectedTitle } from './fixtures.mjs';
import { REVIEWS_URL, dayOf } from '../../extension/src/rating.js';

// The ask for a rating (src/rating.js): one quiet line under the settings
// button, on the opening after 20 openings on 5 days, until it has been seen
// on 3 openings, 7 days apart at least, or answered; never with another notice. The counts are
// seeded here rather than made by opening Tab Mission 20 times.
const VISITED = ['alpha', 'beta', 'gamma'];
// A window that fits the Windows runner's 1024 px screen (as in spread.spec
// and open-as.spec). Spread out, the overview takes the place of the browser
// window, so that window gets the size too.
const SIZE = { width: 800, height: 600 };

const stored = (ext) => ext.sw.evaluate(() => chrome.storage.local.get('ratingAsk').then((all) => all.ratingAsk));
// The counts of someone who has used Tab Mission on 5 days, 20 times: the
// next opening asks. Their last day is long gone, so that opening counts a day.
function seed(ext, more = {}) {
  return ext.sw.evaluate((record) => chrome.storage.local.set({ ratingAsk: record }),
    { opens: 20, days: 5, day: '2000-01-01', shown: 0, shownDay: '', done: false, ...more });
}
const message = (page, key, substitutions) => page.evaluate(([key, substitutions]) => chrome.i18n.getMessage(key, substitutions), [key, substitutions]);
const settle = (page) => page.locator('#grid:not(.entering)').waitFor();
const pageOf = (context, id) => context.pages().find((page) => new URL(page.url()).pathname === `/${id}.html`);
const frameOn = (page) => page.frames().find((frame) => frame.url().includes('/overlay.html'));

// The three ways a user can have it: the grid in its own window (the
// fixture's baseline), the cards spread out in their own window, and spread
// out on the page in front (the default).
const LOOKS = {
  'the grid in its own window': {},
  'the cards spread out in their own window': { spread: true },
  'the cards spread out on the page': { spread: true, openAs: 'page' },
};
async function choose(ext, settings) {
  await ext.sw.evaluate(async ({ settings, size }) => {
    await chrome.storage.local.set({ overviewBounds: size, ...settings });
    const browser = await chrome.windows.getLastFocused({ windowTypes: ['normal'] });
    await chrome.windows.update(browser.id, { left: 0, top: 0, ...size });
  }, { settings, size: SIZE });
}
// Open Tab Mission as chosen and return its page (or frame, on a page) once
// the cards have settled; with close, a function that closes it with Esc.
async function open(ext, context, settings) {
  if (settings.openAs !== 'page') {
    const page = await ext.open();
    await settle(page);
    return { view: page, close: () => ext.pressToClose(page, 'Escape') };
  }
  const page = pageOf(context, 'gamma');
  await ext.press();
  await expect.poll(() => Boolean(frameOn(page))).toBe(true);
  const frame = frameOn(page);
  await frame.locator('#grid .tile').first().waitFor();
  await settle(frame);
  return {
    view: frame,
    close: async () => {
      await frame.locator('#search').press('Escape');
      await expect.poll(() => Boolean(frameOn(page))).toBe(false);
    },
  };
}

// The ask's line and what it must not cover, in the window's coordinates.
const layout = (view) => view.evaluate(() => {
  const box = (el) => {
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
  };
  return {
    ask: box(document.querySelector('.rate-ask-line')),
    settings: box(document.getElementById('open-settings')),
    search: box(document.querySelector('.search-field')),
    grid: box(document.getElementById('grid')),
    cards: [...document.querySelectorAll('#grid .tile .preview, #grid .tile .meta')].map(box),
    view: { width: innerWidth, height: innerHeight },
    focused: document.activeElement?.id,
  };
});
const overlap = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;

for (const [look, settings] of Object.entries(LOOKS)) {
  test(`with ${look}, the ask is one line under the settings button, over no card and not on the search box, and seen once the cards settle`, async ({ ext, context }) => {
    await ext.openWindow(VISITED);
    await choose(ext, settings);
    await seed(ext);
    const { view } = await open(ext, context, settings);
    const ask = view.locator('.rate-ask');
    await expect(ask).toBeVisible();
    await expect(ask.locator('.rate-ask-text')).toHaveText(await message(view, 'rateAsk', [await message(view, 'rateAskLink')]));
    const link = ask.locator('a');
    await expect(link).toHaveText(await message(view, 'rateAskLink'));
    await expect(link).toHaveAttribute('href', REVIEWS_URL);
    await expect(ask.locator('button')).toHaveAttribute('aria-label', await message(view, 'rateAskClose'));
    // Neither takes the keyboard on its own.
    await expect(link).toHaveAttribute('tabindex', '-1');
    await expect(ask.locator('button')).toHaveAttribute('tabindex', '-1');

    const shown = await layout(view);
    expect(shown.focused).toBe('search');
    // Under the settings button, in the toolbar above the cards, inside the view.
    expect(shown.ask.top).toBeGreaterThanOrEqual(shown.settings.bottom);
    const gear = (shown.settings.left + shown.settings.right) / 2;
    expect(shown.ask.left).toBeLessThanOrEqual(gear);
    expect(shown.ask.right).toBeGreaterThanOrEqual(gear);
    expect(shown.ask.bottom).toBeLessThanOrEqual(shown.grid.top + 0.5);
    expect(shown.ask.left).toBeGreaterThanOrEqual(0);
    expect(shown.ask.right).toBeLessThanOrEqual(shown.view.width);
    expect(overlap(shown.ask, shown.search)).toBe(false);
    expect(shown.cards.length).toBeGreaterThanOrEqual(VISITED.length);
    expect(shown.cards.filter((card) => overlap(shown.ask, card))).toEqual([]);
    // This opening is counted, on a new day, and has used one showing.
    await expect.poll(() => stored(ext)).toEqual({ opens: 21, days: 6, day: dayOf(Date.now()), shown: 1, shownDay: dayOf(Date.now()), done: false });
  });
}

test('not before 20 openings on 5 days: then the next opening asks', async ({ ext, context }) => {
  await ext.openWindow(VISITED);
  // Nineteen openings: this one is the twentieth, and does not ask.
  await seed(ext, { opens: 19 });
  let { view, close } = await open(ext, context, {});
  await expect(view.locator('.rate-ask')).toHaveCount(0);
  await expect.poll(() => stored(ext)).toMatchObject({ opens: 20, days: 6, shown: 0 });
  await close();
  ({ view, close } = await open(ext, context, {}));
  await expect(view.locator('.rate-ask')).toBeVisible();
  await close();

  // Many openings on four days: another opening today adds no day.
  await seed(ext, { opens: 60, days: 4, day: dayOf(Date.now()) });
  ({ view } = await open(ext, context, {}));
  await expect(view.locator('.rate-ask')).toHaveCount(0);
  await expect.poll(() => stored(ext)).toMatchObject({ opens: 61, days: 4, shown: 0 });
});

for (const look of ['the grid in its own window', 'the cards spread out on the page']) {
  test(`with ${look}, a click on the link opens the store's reviews in a new tab next to the current one, closes Tab Mission, and the ask never comes back`, async ({ ext, context }) => {
    const settings = LOOKS[look];
    const { windowId, tabIds } = await ext.openWindow(VISITED);
    await choose(ext, settings);
    await seed(ext);
    const { view } = await open(ext, context, settings);
    const before = await ext.sw.evaluate((id) => chrome.tabs.get(id).then((tab) => tab.index), tabIds.gamma);
    await view.locator('.rate-ask a').click();
    if (settings.openAs === 'page') await expect.poll(() => Boolean(frameOn(pageOf(context, 'gamma')))).toBe(false);
    else await ext.expectClosed();
    // The store's page is the only request: here every host is the local
    // server, so it goes nowhere (fixtures.mjs).
    await expect.poll(() => ext.sw.evaluate(({ windowId, url }) => chrome.tabs.query({ windowId })
      .then((tabs) => tabs.filter((tab) => (tab.pendingUrl || tab.url) === url).map((tab) => ({ index: tab.index, active: tab.active }))), { windowId, url: REVIEWS_URL }))
      .toEqual([{ index: before + 1, active: true }]);
    await expect.poll(() => stored(ext)).toMatchObject({ opens: 21, done: true });

    await ext.sw.evaluate((id) => chrome.tabs.update(id, { active: true }), tabIds.gamma);
    const again = await open(ext, context, settings);
    await expect(again.view.locator('.rate-ask')).toHaveCount(0);
    // Over: no longer counted.
    expect(await stored(ext)).toMatchObject({ opens: 21, done: true });
  });
}

test('a middle-click on the link opens the reviews behind, as for any link, and the ask goes for good', async ({ ext, context }) => {
  const { windowId } = await ext.openWindow(VISITED);
  await seed(ext);
  const { view, close } = await open(ext, context, {});
  await view.locator('.rate-ask a').click({ button: 'middle' });
  await expect.poll(() => ext.sw.evaluate(({ windowId, url }) => chrome.tabs.query({ windowId })
    .then((tabs) => tabs.filter((tab) => (tab.pendingUrl || tab.url) === url).map((tab) => tab.active)), { windowId, url: REVIEWS_URL }))
    .toEqual([false]);
  await expect(view.locator('.rate-ask-line')).toBeHidden();
  expect(ext.overviewPages()).toHaveLength(1);
  await expect.poll(() => stored(ext)).toMatchObject({ done: true });
  await close();
  const again = await open(ext, context, {});
  await expect(again.view.locator('.rate-ask')).toHaveCount(0);
});

test('its close button hides it for good, leaving the keyboard in the search box and the cards where they are', async ({ ext, context }) => {
  await ext.openWindow(VISITED);
  await choose(ext, { spread: true });
  await seed(ext);
  const { view, close } = await open(ext, context, { spread: true });
  const before = await layout(view);
  await view.locator('.rate-ask button').click();
  await expect(view.locator('.rate-ask-line')).toBeHidden();
  const after = await layout(view);
  expect(after.focused).toBe('search');
  expect(after.cards).toEqual(before.cards);
  await expect.poll(() => stored(ext)).toMatchObject({ opens: 21, shown: 1, done: true });
  await close();
  const again = await open(ext, context, { spread: true });
  await expect(again.view.locator('.rate-ask')).toHaveCount(0);
  expect(await stored(ext)).toMatchObject({ opens: 21, done: true });
});

test('seen, it waits 7 days before it asks again; seen on 3 openings, it asks no more, and nothing more is counted', async ({ ext, context }) => {
  await ext.openWindow(VISITED);
  await seed(ext);
  let opens = 20;
  for (let shown = 1; shown <= 3; shown++) {
    const { view, close } = await open(ext, context, {});
    await expect(view.locator('.rate-ask')).toBeVisible();
    opens += 1;
    await expect.poll(() => stored(ext)).toMatchObject({ opens, shown });
    // Seen on the day this opening was counted for.
    const seen = await stored(ext);
    expect(seen.shownDay).toBe(seen.day);
    await close();
    if (shown === 3) break;
    // The next opening, the same day: no ask, and none of its showings used.
    const soon = await open(ext, context, {});
    await expect(soon.view.locator('.rate-ask')).toHaveCount(0);
    opens += 1;
    await expect.poll(() => stored(ext)).toMatchObject({ opens, shown, shownDay: seen.shownDay });
    await soon.close();
    // As if that showing were long ago (the days in between are in tests/rating.test.mjs).
    await seed(ext, { ...await stored(ext), shownDay: '2000-01-01' });
  }
  const { view } = await open(ext, context, {});
  await expect(view.locator('.rate-ask')).toHaveCount(0);
  expect(await stored(ext)).toMatchObject({ opens: 25, shown: 3, done: false });
});

test('never with the notice of the new look: the notice wins, and the ask comes on a later opening', async ({ ext, context }) => {
  await ext.openWindow(VISITED);
  const settings = LOOKS['the cards spread out on the page'];
  await choose(ext, settings);
  await ext.sw.evaluate(() => chrome.storage.local.set({ lookNotice: true }));
  await seed(ext);
  let { view, close } = await open(ext, context, settings);
  await expect(view.locator('.tip')).toHaveAttribute('data-anchor', 'settings');
  await expect(view.locator('.rate-ask')).toHaveCount(0);
  // Counted, but not seen.
  await expect.poll(() => stored(ext)).toMatchObject({ opens: 21, shown: 0 });
  await close();
  ({ view } = await open(ext, context, settings));
  await expect(view.locator('.tip')).toHaveCount(0);
  await expect(view.locator('.rate-ask')).toBeVisible();
});

test("never with a tip: the opening's tip wins, and a card's tip, coming later, sends the ask away", async ({ ext, context }) => {
  await ext.openWindow(VISITED);
  // Opened with the welcome page's button, the window would teach the shortcut.
  await ext.sw.evaluate(() => chrome.storage.local.set({ tipsLeft: { open: 3, back: 0, point: 0 } }));
  await seed(ext);
  let { view, close } = await open(ext, context, {});
  await expect(view.locator('.tip')).toHaveAttribute('data-anchor', 'badge');
  await expect(view.locator('.rate-ask')).toHaveCount(0);
  await close();

  await ext.sw.evaluate(() => chrome.storage.local.set({ tipsLeft: { open: 0, back: 0, point: 3 } }));
  ({ view } = await open(ext, context, {}));
  await expect(view.locator('.rate-ask-line')).toBeVisible();
  await expect.poll(() => stored(ext)).toMatchObject({ shown: 1 });
  // A card the pointer stays on gets its tip (not the current tab's, second).
  const cardsBefore = (await layout(view)).cards;
  await pointAt(view, view.locator('.tile').nth(2));
  await expect(view.locator('.tip')).toHaveAttribute('data-anchor', 'card');
  await expect(view.locator('.rate-ask-line')).toBeHidden();
  expect((await layout(view)).cards).toEqual(cardsBefore);
  // Not answered: it may come again.
  expect(await stored(ext)).toMatchObject({ shown: 1, done: false });
});

test('while it shows, the keys do what they do without it', async ({ ext, context }) => {
  const { windowId } = await ext.openWindow(VISITED);
  // The same keys, without the ask and then with it: what each one did.
  async function keys(view) {
    const did = [];
    const frame = () => view.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
    const now = () => view.evaluate(() => ({
      selected: document.querySelector('.tile.selected .title')?.textContent ?? null,
      cards: document.querySelectorAll('#grid .tile').length,
      search: document.getElementById('search').value,
      site: !document.getElementById('scope-token').hidden,
      focused: document.activeElement?.id,
    }));
    for (const key of ['ArrowRight', 'ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp']) {
      await view.keyboard.press(key);
      did.push({ key, ...await now() });
    }
    await view.keyboard.type('beta');
    await frame(); // the search runs on the next frame
    did.push({ key: 'beta', ...await now() });
    for (const key of ['Escape', 'Tab', 'Tab']) {
      await view.keyboard.press(key);
      await frame();
      did.push({ key, ...await now() });
    }
    return did;
  }
  await seed(ext, { opens: 0, days: 0 });
  let { view, close } = await open(ext, context, {});
  await expect(view.locator('.rate-ask')).toHaveCount(0);
  const without = await keys(view);
  await close();

  await seed(ext);
  ({ view } = await open(ext, context, {}));
  await expect(view.locator('.rate-ask-line')).toBeVisible();
  const withAsk = await keys(view);
  expect(withAsk).toEqual(without);
  // The keys did not send it away; Enter still goes to the selected tab.
  await expect(view.locator('.rate-ask-line')).toBeVisible();
  const selected = await selectedTitle(view);
  expect(selected).not.toBeNull();
  await ext.pressToClose(view, 'Enter');
  expect(await ext.activeTitle(windowId)).toBe(selected);
  expect(await stored(ext)).toMatchObject({ shown: 1, done: false });
});

test("never over a page of Tab Mission's own, such as the welcome page a new user opens it from", async ({ ext, context }) => {
  // No other window: the welcome page is the tab in front.
  await seed(ext);
  const { view } = await open(ext, context, {});
  await expect(view.locator('.rate-ask')).toHaveCount(0);
  await expect.poll(() => stored(ext)).toMatchObject({ opens: 21, shown: 0 });
});

test('no ask in a window too small to have it without crowding the cards', async ({ ext, context }) => {
  await ext.openWindow(VISITED);
  await ext.sw.evaluate(() => chrome.storage.local.set({ overviewBounds: { width: 460, height: 360 } }));
  await seed(ext);
  const { view } = await open(ext, context, {});
  await expect(view.locator('.rate-ask')).toHaveCount(0);
  await expect.poll(() => stored(ext)).toMatchObject({ opens: 21, shown: 0 });
});
