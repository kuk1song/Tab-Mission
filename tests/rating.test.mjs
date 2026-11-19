import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  RATING_KEY, ASK_AFTER_OPENS, ASK_AFTER_DAYS, ASK_SHOWS, REVIEWS_URL,
  dayOf, readCounts, countOpening, askDue, askOver, readRating, startRatingAsk,
} from '../extension/src/rating.js';

function fakeChrome() {
  const data = {};
  const local = {
    data,
    get: vi.fn(async (key) => (key in data ? { [key]: data[key] } : {})),
    set: vi.fn(async (items) => { Object.assign(data, items); }),
  };
  return { storage: { local } };
}

let chrome;
beforeEach(() => {
  chrome = fakeChrome();
  vi.stubGlobal('chrome', chrome);
});

// A time on this computer's calendar (month from 1).
const at = (year, month, day, hour = 12, minute = 0) => new Date(year, month - 1, day, hour, minute).getTime();
const none = readCounts(undefined);

describe('rating.js', () => {
  it('asks after 20 openings on 5 days, at most 3 times, and links to the store reviews from this ask', () => {
    expect([ASK_AFTER_OPENS, ASK_AFTER_DAYS, ASK_SHOWS]).toEqual([20, 5, 3]);
    expect(RATING_KEY).toBe('ratingAsk');
    expect(REVIEWS_URL).toBe('https://chromewebstore.google.com/detail/hhnkkpdkfhjlmlanebphmmhgkhinijca/reviews?utm_source=ask');
  });

  it('names a day by the local calendar, so two times of one evening are one day and midnight starts another', () => {
    expect(dayOf(at(2026, 1, 5))).toBe('2026-01-05');
    expect(dayOf(at(2026, 11, 19, 0, 1))).toBe(dayOf(at(2026, 11, 19, 23, 59)));
    expect(dayOf(at(2026, 11, 20, 0, 1))).not.toBe(dayOf(at(2026, 11, 19, 23, 59)));
  });

  it('reads nothing stored, or a damaged record, as no openings', () => {
    expect(none).toEqual({ opens: 0, days: 0, day: '', shown: 0, done: false });
    expect(readCounts('lots')).toEqual(none);
    expect(readCounts({ opens: '20', days: -5, day: 7, shown: 1.5, done: 'yes' })).toEqual(none);
    expect(readCounts({ opens: 21, days: 6, day: '2026-11-19', shown: 2, done: true, other: 1 }))
      .toEqual({ opens: 21, days: 6, day: '2026-11-19', shown: 2, done: true });
  });

  it('counts each opening, and a day only for the first opening on it', () => {
    const first = countOpening(none, at(2026, 11, 19, 9));
    expect(first).toEqual({ opens: 1, days: 1, day: '2026-11-19', shown: 0, done: false });
    const again = countOpening(first, at(2026, 11, 19, 22));
    expect(again).toEqual({ ...first, opens: 2 });
    const nextDay = countOpening(again, at(2026, 11, 20, 8));
    expect(nextDay).toEqual({ ...again, opens: 3, days: 2, day: '2026-11-20' });
    // The record it was given stays as it was, and the ask's own counts go along.
    expect(first.opens).toBe(1);
    expect(countOpening({ ...nextDay, shown: 2 }, at(2026, 11, 21)).shown).toBe(2);
  });

  it('is due from 20 openings on 5 days, counted before the opening', () => {
    const counts = { opens: 20, days: 5, day: '2026-11-19', shown: 0, done: false };
    expect(askDue(counts)).toBe(true);
    expect(askDue({ ...counts, opens: 19 })).toBe(false);
    expect(askDue({ ...counts, days: 4 })).toBe(false);
    expect(askDue({ ...counts, opens: 400, days: 90 })).toBe(true);
  });

  it('is over, and no longer due, once answered or seen on 3 openings', () => {
    const counts = { opens: 30, days: 8, day: '2026-11-19', shown: 0, done: false };
    expect(askDue({ ...counts, shown: 2 })).toBe(true);
    expect(askDue({ ...counts, shown: 3 })).toBe(false);
    expect(askOver({ ...counts, shown: 3 })).toBe(true);
    expect(askDue({ ...counts, done: true })).toBe(false);
    expect(askOver({ ...counts, done: true })).toBe(true);
    expect(askOver(counts)).toBe(false);
  });

  it('first asks on the opening after the 20th, when those were on 5 days', () => {
    // Four openings a day: the ask comes on the 21st, the sixth day's first.
    let counts = none;
    const asked = [];
    for (let day = 0; day < 6; day++) {
      for (let n = 0; n < 4; n++) {
        if (askDue(counts)) asked.push(counts.opens + 1);
        counts = countOpening(counts, at(2026, 11, 16 + day, 9 + n));
      }
    }
    expect(asked[0]).toBe(21);
    // Twenty openings in one day are not enough: the fifth day's first opening counts it, the next one asks.
    counts = none;
    for (let n = 0; n < 20; n++) counts = countOpening(counts, at(2026, 11, 16, 10));
    for (let day = 1; day < 4; day++) counts = countOpening(counts, at(2026, 11, 16 + day));
    expect([counts.opens, counts.days, askDue(counts)]).toEqual([23, 4, false]);
    counts = countOpening(counts, at(2026, 11, 20));
    expect(askDue(counts)).toBe(true);
  });

  it('reads the stored record, and null when storage cannot be read', async () => {
    chrome.storage.local.data[RATING_KEY] = { opens: 3, days: 2, day: '2026-11-18', shown: 0, done: false };
    expect(await readRating()).toEqual({ opens: 3, days: 2, day: '2026-11-18', shown: 0, done: false });
    chrome.storage.local.get.mockRejectedValueOnce(new Error('unavailable'));
    expect(await readRating()).toBeNull();
    vi.stubGlobal('chrome', {});
    expect(await readRating()).toBeNull();
  });

  it('an opening writes its count in one write, and an opening that is not due touches no page', () => {
    vi.useFakeTimers({ now: at(2026, 11, 19, 10) });
    try {
      const stored = { opens: 4, days: 2, day: '2026-11-18', shown: 0, done: false };
      // No document here: an opening that does not ask must not need one.
      expect(startRatingAsk(stored, { quiet: true, close: () => {} })).toBe(false);
      expect(chrome.storage.local.set).toHaveBeenCalledOnce();
      expect(chrome.storage.local.data[RATING_KEY]).toEqual({ opens: 5, days: 3, day: '2026-11-19', shown: 0, done: false });
      // Due, but another notice is: counted all the same, and still no page touched.
      expect(startRatingAsk({ ...stored, opens: 25, days: 6 }, { quiet: false, close: () => {} })).toBe(false);
      expect(chrome.storage.local.data[RATING_KEY].opens).toBe(26);
    } finally {
      vi.useRealTimers();
    }
  });

  it('writes nothing once the ask is over, or when the record could not be read', () => {
    const counts = { opens: 30, days: 8, day: '2026-11-19', shown: 0, done: false };
    expect(startRatingAsk({ ...counts, done: true }, { quiet: true, close: () => {} })).toBe(false);
    expect(startRatingAsk({ ...counts, shown: 3 }, { quiet: true, close: () => {} })).toBe(false);
    expect(startRatingAsk(null, { quiet: true, close: () => {} })).toBe(false);
    expect(chrome.storage.local.set).not.toHaveBeenCalled();
  });

  it('never throws when storage is unavailable or a write fails', () => {
    chrome.storage.local.set.mockRejectedValueOnce(new Error('quota'));
    expect(() => startRatingAsk(none, { quiet: true, close: () => {} })).not.toThrow();
    vi.stubGlobal('chrome', {});
    expect(() => startRatingAsk(none, { quiet: true, close: () => {} })).not.toThrow();
  });
});
