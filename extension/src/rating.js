// rating.js: a quiet ask for a rating on the Chrome Web Store, in the Tab
// Mission window, for people who have clearly been using Tab Mission. Once
// the window has opened ASK_AFTER_OPENS times on ASK_AFTER_DAYS different
// days, the next opening asks. Seen and left alone, it asks again no sooner
// than ASK_GAP_DAYS days later, until it has been seen on ASK_SHOWS openings
// or answered (its link or its close button). It thanks and invites, with no
// question first, and the store's rules allow nothing in return for a
// rating. The counts are kept with chrome.storage.local on this computer and
// never sent anywhere; once the ask is over they are no longer written.
//
// The ask is one line under the settings button, in the toolbar's flow: put
// there before the cards are first drawn, it covers neither a card nor the
// search box, and the cards are placed for the room it leaves. Its link and
// button never take focus, so the keys do what they always do. It comes only
// on an opening with no other notice due (main.js), and goes when a tip
// comes (tips.js).
import { t } from './i18n.js';
import { state } from './state.js';

export const RATING_KEY = 'ratingAsk';
export const ASK_AFTER_OPENS = 20;
export const ASK_AFTER_DAYS = 5;
export const ASK_SHOWS = 3;
export const ASK_GAP_DAYS = 7;
// The store's reviews of Tab Mission; utm_source tells the store's own
// statistics that the visit came from this ask (the settings page's link
// says options), and nothing about the person.
export const REVIEWS_URL = 'https://chromewebstore.google.com/detail/hhnkkpdkfhjlmlanebphmmhgkhinijca/reviews?utm_source=ask';

// The day of a time on this computer's calendar, as YYYY-MM-DD.
export function dayOf(time) {
  const date = new Date(time);
  const two = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

const whole = (value) => (Number.isInteger(value) && value > 0 ? value : 0);

// The counts as stored: openings, the days they were on and the last of
// those days, openings that showed the ask and the day of the last of them,
// and whether it was answered. Anything missing or damaged counts as none.
export function readCounts(stored) {
  const s = stored && typeof stored === 'object' ? stored : {};
  return {
    opens: whole(s.opens),
    days: whole(s.days),
    day: typeof s.day === 'string' ? s.day : '',
    shown: whole(s.shown),
    shownDay: typeof s.shownDay === 'string' ? s.shownDay : '',
    done: s.done === true,
  };
}

// Answered, or seen on its last opening: nothing more to ask or count.
export function askOver(counts) {
  return counts.done || counts.shown >= ASK_SHOWS;
}

// The days from one day to a later one, both as dayOf names them, by the
// calendar (a day with a clock change is one day); NaN when either is no day.
export function daysFrom(day, later) {
  const start = (name) => {
    const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(name);
    return parts ? Date.UTC(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3])) : NaN;
  };
  return (start(later) - start(day)) / 86400000;
}

// Whether an opening at this time asks, by the counts from before it: after
// enough use, and ASK_GAP_DAYS days or more after the day it was last seen.
// A clock set back since then makes it wait; a damaged day does not hold it
// back for good.
export function askDue(counts, time) {
  if (askOver(counts) || counts.opens < ASK_AFTER_OPENS || counts.days < ASK_AFTER_DAYS) return false;
  return !(counts.shown > 0 && daysFrom(counts.shownDay, dayOf(time)) < ASK_GAP_DAYS);
}

// The counts with one more opening at this time, which is one more day when
// the last opening was on another day.
export function countOpening(counts, time) {
  const day = dayOf(time);
  return { ...counts, opens: counts.opens + 1, days: counts.days + (day === counts.day ? 0 : 1), day };
}

// null when storage cannot be read: then nothing is counted (a write would
// put the counts back to one) and nothing asks.
export async function readRating() {
  try {
    return readCounts((await chrome.storage.local.get(RATING_KEY))[RATING_KEY]);
  } catch {
    return null;
  }
}

let counts = null; // this window's copy, once it has counted its opening
let ask = null; // the ask in this window, once put in
let seen = false; // whether this opening has used one of its showings

// One write of the whole record; callers do not wait for it. Only one Tab
// Mission window is open at a time, and it writes from its own copy.
function save(next) {
  counts = next;
  try {
    chrome.storage.local.set({ [RATING_KEY]: next }).catch(() => {});
  } catch {}
}

// Called once the window has read what it needs, before the cards are first
// drawn: counts this opening and puts the ask in when it is due and no other
// notice is (quiet), in a window with room for it, and not over a page of
// Tab Mission's own (the welcome page's button opens the window over it).
// close closes the window (events.js). Whether it put the ask in.
export function startRatingAsk(stored, { quiet, close }) {
  if (!stored || askOver(stored)) return false;
  const now = Date.now();
  const due = askDue(stored, now);
  save(countOpening(stored, now));
  if (!due || !quiet) return false;
  const root = document.getElementById('root');
  // As for a tip (tips.js): in a small window it would crowd the cards.
  if (!root || root.clientWidth < 480 || root.clientHeight < 320 || ownPageInFront()) return false;
  ask = makeAsk(close);
  document.querySelector('.toolbar')?.append(ask);
  return true;
}

function ownPageInFront() {
  const url = state.allTabs.find((tab) => tab.id === state.currentTabId)?.url || '';
  try {
    return url.startsWith(chrome.runtime.getURL(''));
  } catch {
    return false;
  }
}

// Once the cards have settled (main.js): the ask, still shown, has been seen
// on this opening, on the day the opening was counted for. A window closed
// before that (the shortcut pressed twice to go back) used none of its
// showings.
export function ratingAskSeen() {
  if (!ask || seen || ask.classList.contains('out') || document.getElementById('root')?.classList.contains('closing')) return;
  seen = true;
  save({ ...counts, shown: counts.shown + 1, shownDay: counts.day });
}

// A tip came (tips.js): the ask goes for this window. Its room stays, so the
// cards do not move.
export function hideRatingAsk() {
  ask?.classList.add('out');
}

// Answered: never asked again.
function answer() {
  hideRatingAsk();
  save({ ...counts, done: true });
}

// The store's page in a new tab of the window the overview is for, next to
// the tab you were on; in front (a click, and the overview closes as the
// settings button closes it) or behind (a middle-click, as for any link).
function openReviews(active) {
  const where = {};
  if (state.currentWindowId) where.windowId = state.currentWindowId;
  const current = state.allTabs.find((tab) => tab.id === state.currentTabId);
  if (current && Number.isInteger(current.index)) where.index = current.index + 1;
  try {
    chrome.tabs.create({ url: REVIEWS_URL, active, ...where }).catch(() => {});
    if (active && where.windowId) chrome.windows.update(where.windowId, { focused: true }).catch(() => {});
  } catch {}
}

const SVG = 'http://www.w3.org/2000/svg';

function makeAsk(close) {
  const link = document.createElement('a');
  link.href = REVIEWS_URL;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.tabIndex = -1;
  link.textContent = t('rateAskLink') || 'Rate it on the Chrome Web Store';
  link.addEventListener('click', (e) => {
    e.preventDefault();
    answer();
    openReviews(true);
    close();
  });
  link.addEventListener('auxclick', (e) => {
    if (e.button !== 1) return;
    e.preventDefault();
    answer();
    openReviews(false);
  });

  // The link inside the sentence, where the language puts it.
  const marker = '%LINK%';
  const [before, after = ''] = (t('rateAsk', [marker]) || `Thanks for using Tab Mission. ${marker}`).split(marker);
  const text = document.createElement('span');
  text.className = 'rate-ask-text';
  text.append(before, link, after);

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'rate-ask-close';
  button.tabIndex = -1;
  button.title = t('rateAskClose') || "Don't ask again";
  button.setAttribute('aria-label', button.title);
  const icon = document.createElementNS(SVG, 'svg');
  icon.setAttribute('viewBox', '0 0 16 16');
  icon.setAttribute('aria-hidden', 'true');
  const cross = document.createElementNS(SVG, 'path');
  cross.setAttribute('d', 'M4 4l8 8M12 4l-8 8');
  icon.append(cross);
  button.append(icon);
  button.addEventListener('click', () => {
    answer();
    document.getElementById('search')?.focus();
  });

  const line = document.createElement('p');
  line.className = 'rate-ask-line';
  line.append(text, button);
  // A press on the link or the button leaves the keyboard in the search box.
  line.addEventListener('mousedown', (e) => e.preventDefault());

  const el = document.createElement('div');
  el.className = 'rate-ask';
  el.append(line);
  return el;
}
