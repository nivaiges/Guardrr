/**
 * Screenshots of the app for the README and for Niv to see what changed:
 * runs the web build in headless Chromium at phone size (390 x 844 pt, 2x)
 * and captures the main screens — ready (over a fake camera), the call,
 * the release, the catch, stats and history, History in edit mode, shared
 * as CSV and filtered to one preset, the call picker, dark theme, and
 * saving, updating and moving a preset of your own, Appearance forced
 * to Dark, the note after leaving the screen mid-practice, and the big
 * practice display (Settings → Appearance → Practice display: Big), and calls
 * said as rotation names (the setting, a named call, the stats naming them, and
 * a preset of your own that keeps the names, and fives & sixes for rifle/sabre),
 * and "Show the and" (the setting, and the "&" lit up mid-toss), and the voice
 * list on an iPhone-like set of voices (novelty voices tucked away, search),
 * calls said in Spanish (the "Calls in" setting and the Spanish voices),
 * and the phone on its side (844 x 390: count and cues side by side, normal
 * and Big), and an iPhone with a Dynamic Island (393 x 852, upright and on its
 * side: the page keeps clear of the island and the home indicator), and a
 * streak goal (the setting, the count towards it, the stop when reached, a
 * preset that keeps it, and History marking the sessions that got there), and
 * "Call the ones I drop more often" naming the calls it brings up, and a set
 * of 10 tosses (the setting, the count through it, the stop at the end), the
 * rest between sets (the setting, the break counting down), and a round of
 * sets (the Sets setting, "All 2 sets done" at the end).
 *
 * Usage: node scripts/screenshots.js <web export dir> [<output dir>]
 * (`npm run screenshots` builds for web and writes to docs/screenshots/.)
 * Audio and speech are stubbed out; Math.random is seeded so the calls (and
 * so the pictures) only change when the app does.
 */

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.wav': 'audio/wav',
  '.ttf': 'font/ttf',
};

function serve(root) {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent((req.url || '/').split('?')[0]);
    let file = path.join(root, url);
    if (!file.startsWith(root)) {
      res.writeHead(403).end();
      return;
    }
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory())
      file = path.join(root, 'index.html');
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

/** Runs in the page before the app: silent audio/speech, seeded random, sample history. */
function setUp(history) {
  HTMLMediaElement.prototype.play = () => Promise.resolve();
  if (window.speechSynthesis) {
    window.speechSynthesis.speak = () => {};
    window.speechSynthesis.cancel = () => {};
  }
  // Chosen so the first call is a "4 count" (not a pop toss, which has no separate release).
  let seed = 6;
  Math.random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  try {
    if (!localStorage.getItem('guardrr.history')) localStorage.setItem('guardrr.history', history);
  } catch {
    // Storage blocked: History just starts empty.
  }
}

/** Runs in the page: an iPhone-like list of English voices, novelty ones included. */
function fakeVoices(voices) {
  const list = voices.map(([name, lang, kind]) => ({
    name,
    lang,
    voiceURI: `com.apple.${kind}.${name.replace(/ /g, '')}`,
    localService: true,
    default: false,
  }));
  window.speechSynthesis.getVoices = () => list;
}

/**
 * Runs in the page: the safe-area insets of an iPhone with a Dynamic Island,
 * with the island and the home indicator drawn over the page. The web
 * safe-area provider measures a hidden element padded with
 * env(safe-area-inset-*); a stylesheet overrides that padding (Chromium
 * reports zero insets).
 */
function fakeSafeArea({ top, right, bottom, left, landscape }) {
  const add = () => {
    const style = document.createElement('style');
    style.textContent = `div[style*="safe-area-inset"] { padding: ${top}px ${right}px ${bottom}px ${left}px !important; }`;
    document.documentElement.appendChild(style);
    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483647';
    const island = document.createElement('div');
    island.style.cssText = landscape
      ? 'position:absolute;left:11px;top:50%;width:37px;height:126px;margin-top:-63px;border-radius:19px;background:#000'
      : 'position:absolute;top:11px;left:50%;width:126px;height:37px;margin-left:-63px;border-radius:19px;background:#000';
    const indicator = document.createElement('div');
    indicator.style.cssText = `position:absolute;bottom:8px;left:50%;width:${landscape ? 200 : 134}px;height:5px;margin-left:-${landscape ? 100 : 67}px;border-radius:3px;background:#111`;
    overlay.append(island, indicator);
    (document.body || document.documentElement).appendChild(overlay);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add);
  else add();
}

/**
 * The countdown while a toss is in the air. A toss caught on the very next
 * "and" (a "1 and", or a single mapped to one) shows 'catch on the "and"'
 * instead of "N to catch"; waiting for "to catch" alone timed out whenever
 * the first toss was one of those.
 */
const IN_THE_AIR = / to catch$|^catch on the "and"$/;

const IPHONE_VOICES = [
  ['Samantha', 'en-US', 'voice.compact.en-US'],
  ['Ava', 'en-US', 'voice.enhanced.en-US'],
  ['Evan', 'en-US', 'voice.compact.en-US'],
  ['Zoe', 'en-US', 'voice.premium.en-US'],
  ['Fred', 'en-US', 'speech.synthesis.voice'],
  ['Daniel', 'en-GB', 'voice.compact.en-GB'],
  ['Serena', 'en-GB', 'voice.compact.en-GB'],
  ['Karen', 'en-AU', 'voice.compact.en-AU'],
  ['Moira', 'en-IE', 'voice.compact.en-IE'],
  ['Rishi', 'en-IN', 'voice.compact.en-IN'],
  ['Bubbles', 'en-US', 'speech.synthesis.voice'],
  ['Bad News', 'en-US', 'speech.synthesis.voice'],
  ['Cellos', 'en-US', 'speech.synthesis.voice'],
  ['Jester', 'en-US', 'speech.synthesis.voice'],
  ['Superstar', 'en-US', 'speech.synthesis.voice'],
  ['Trinoids', 'en-US', 'speech.synthesis.voice'],
  ['Whisper', 'en-US', 'speech.synthesis.voice'],
  ['Zarvox', 'en-US', 'speech.synthesis.voice'],
];

/** A few past sessions so the History card has something to show. */
function sampleHistory(now) {
  const hour = 3_600_000;
  const session = (hoursAgo, tosses, dropped, preset, bpm = 120) => {
    const timesCalled = {};
    const timesDropped = {};
    for (let i = 0; i < tosses; i++) {
      const call = String(1 + ((i * 3) % 7));
      timesCalled[call] = (timesCalled[call] ?? 0) + 1;
    }
    for (const [call, n] of Object.entries(dropped)) timesDropped[call] = n;
    return {
      startedAt: now - hoursAgo * hour,
      durationMs: tosses * 8_000,
      bpm,
      phraseLength: 16,
      tosses,
      drops: Object.values(dropped).reduce((a, b) => a + b, 0),
      timesCalled,
      timesDropped,
      // The oldest session predates preset names (shows tempo and phrase instead).
      ...(preset ? { preset } : {}),
    };
  };
  const sessions = [
    session(2, 24, { 7: 2, 5: 1 }, 'Standard 16'),
    session(26, 40, { 7: 3 }, 'Standard 16'),
    session(30, 20, { 5: 2, 6: 1 }, 'Quads 155', 155),
    session(50, 16, {}),
  ];
  return JSON.stringify({ version: 1, sessions });
}

/**
 * History with a mixed session: a warm-up at 140 BPM (hand-tuned) that
 * switched to Quads 155 part-way, kept as two parts (SessionRecord.parts),
 * and an older 140 BPM session.
 */
function mixedHistory(now) {
  const hour = 3_600_000;
  const part = (bpm, tosses, drops, preset) => ({
    bpm,
    phraseLength: 16,
    ...(preset ? { preset } : {}),
    durationMs: tosses * 6_200,
    tosses,
    drops,
    timesCalled: { 3: Math.ceil(tosses / 2), 4: Math.floor(tosses / 2) },
    timesDropped: drops ? { 4: drops } : {},
  });
  const parts = [part(140, 10, 0), part(155, 18, 4, 'Quads 155')];
  const sum = (key) => parts.reduce((n, p) => n + p[key], 0);
  const mixed = {
    startedAt: now - hour,
    durationMs: sum('durationMs'),
    bpm: 155,
    phraseLength: 16,
    preset: 'Quads 155',
    tosses: sum('tosses'),
    drops: sum('drops'),
    timesCalled: { 3: 14, 4: 14 },
    timesDropped: { 4: 4 },
    parts,
  };
  const older = { ...part(140, 20, 2), startedAt: now - 26 * hour };
  return JSON.stringify({ version: 1, sessions: [mixed, older] });
}

/**
 * Sessions nudged a BPM or two around 155 (one of them mid-practice), plus a
 * 140 BPM warm-up and a 120 BPM run: the close tempos share one chip.
 */
function nudgedHistory(now) {
  const hour = 3_600_000;
  const drill = (bpm, tosses, drops) => ({
    bpm,
    phraseLength: 16,
    durationMs: tosses * 6_200,
    tosses,
    drops,
    timesCalled: { 3: Math.ceil(tosses / 2), 4: Math.floor(tosses / 2) },
    timesDropped: drops ? { 4: drops } : {},
  });
  const parts = [drill(153, 8, 1), drill(155, 12, 2)];
  const nudged = {
    ...drill(155, 20, 3),
    startedAt: now - hour,
    durationMs: parts.reduce((n, p) => n + p.durationMs, 0),
    timesCalled: { 3: 10, 4: 10 },
    timesDropped: { 4: 3 },
    parts,
  };
  return JSON.stringify({
    version: 1,
    sessions: [
      nudged,
      { ...drill(152, 16, 4), startedAt: now - 26 * hour },
      { ...drill(140, 20, 1), startedAt: now - 27 * hour },
      { ...drill(155, 18, 2), startedAt: now - 50 * hour },
      { ...drill(120, 24, 0), startedAt: now - 74 * hour },
    ],
  });
}

/** Sessions worked towards 10 in a row (two got there), and an older one without a goal. */
function goalHistory(now) {
  const hour = 3_600_000;
  const session = (hoursAgo, tosses, drops, bestStreak, goal, preset = 'Quads 155') => ({
    startedAt: now - hoursAgo * hour,
    durationMs: tosses * 6_200,
    bpm: preset ? 155 : 140,
    phraseLength: 16,
    ...(preset ? { preset } : {}),
    tosses,
    drops,
    timesCalled: { 3: Math.ceil(tosses / 2), 4: Math.floor(tosses / 2) },
    timesDropped: drops ? { 4: drops } : {},
    bestStreak,
    ...(goal ? { goal } : {}),
  });
  return JSON.stringify({
    version: 1,
    sessions: [
      session(1, 22, 2, 12, 10),
      session(26, 24, 4, 7, 10),
      session(50, 10, 0, 10, 10),
      session(74, 18, 3, 6, 0, null),
    ],
  });
}

/** Quads 155 sessions where the 5 and the "4 and" get dropped most. */
function dropsHistory(now) {
  const session = (daysAgo, timesDropped) => ({
    startedAt: now - daysAgo * 86_400_000,
    durationMs: 25 * 6_200,
    bpm: 155,
    phraseLength: 16,
    preset: 'Quads 155',
    tosses: 25,
    drops: Object.values(timesDropped).reduce((a, b) => a + b, 0),
    timesCalled: { 3: 5, 3.5: 5, 4: 5, 4.5: 5, 5: 5 },
    timesDropped,
  });
  return JSON.stringify({
    version: 1,
    sessions: [session(1, { 5: 3, 4.5: 1 }), session(2, { 5: 2, 4.5: 1 }), session(4, { 5: 2 })],
  });
}

/**
 * Quads 155 sessions where the newer two leaned towards the dropped calls
 * (more 5s): History marks them, and so does the 5's detail.
 */
function focusHistory(now) {
  const session = (daysAgo, timesCalled, timesDropped, focusDropped) => ({
    startedAt: now - daysAgo * 86_400_000,
    durationMs: 25 * 6_200,
    bpm: 155,
    phraseLength: 16,
    preset: 'Quads 155',
    tosses: Object.values(timesCalled).reduce((a, b) => a + b, 0),
    drops: Object.values(timesDropped).reduce((a, b) => a + b, 0),
    timesCalled,
    timesDropped,
    ...(focusDropped ? { focusDropped: true } : {}),
  });
  const even = { 3: 5, 3.5: 5, 4: 5, 4.5: 5, 5: 5 };
  const leaning = { 3: 4, 3.5: 4, 4: 4, 4.5: 5, 5: 9 };
  return JSON.stringify({
    version: 1,
    sessions: [
      session(0.1, leaning, { 5: 2, 4.5: 1 }, true),
      session(1, leaning, { 5: 3, 4.5: 1 }, true),
      session(2, even, { 5: 2, 4.5: 1 }),
      session(4, even, { 5: 2 }),
    ],
  });
}

/** Sets of 20 and 30 at Quads 155, two rounds among them: one finished, one stopped early. */
function setsHistory(now) {
  const session = (daysAgo, set, timesCalled, timesDropped, round) => ({
    startedAt: now - daysAgo * 86_400_000,
    durationMs: Object.values(timesCalled).reduce((a, b) => a + b, 0) * 6_200,
    bpm: 155,
    phraseLength: 16,
    preset: 'Quads 155',
    tosses: Object.values(timesCalled).reduce((a, b) => a + b, 0),
    drops: Object.values(timesDropped).reduce((a, b) => a + b, 0),
    timesCalled,
    timesDropped,
    ...(set ? { set } : {}),
    ...(round ? { round } : {}),
  });
  return JSON.stringify({
    version: 1,
    sessions: [
      // A round of 3 sets of 20, stopped during the second.
      session(0.1, 20, { 3: 3, 3.5: 2, 4: 3, 4.5: 2, 5: 2 }, { 4.5: 1 }, { set: 2, sets: 3 }),
      session(0.11, 20, { 3: 4, 3.5: 4, 4: 4, 4.5: 4, 5: 4 }, { 5: 1 }, { set: 1, sets: 3 }),
      // A round of 2 sets of 20, both finished.
      session(0.2, 20, { 3: 4, 3.5: 4, 4: 4, 4.5: 4, 5: 4 }, { 5: 2 }, { set: 2, sets: 2 }),
      session(0.21, 20, { 3: 4, 3.5: 4, 4: 4, 4.5: 4, 5: 4 }, { 4: 1 }, { set: 1, sets: 2 }),
      session(1, 30, { 3: 6, 3.5: 6, 4: 6, 4.5: 6, 5: 6 }, { 5: 3, 4.5: 1 }),
      session(2, 0, { 3: 3, 4: 3, 5: 3 }, { 5: 1 }),
    ],
  });
}

async function main() {
  const webDir = path.resolve(process.argv[2] || 'dist');
  const outDir = path.resolve(process.argv[3] || 'docs/screenshots');
  fs.mkdirSync(outDir, { recursive: true });
  const server = await serve(webDir);
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({
    args: [
      '--autoplay-policy=no-user-gesture-required',
      // Chromium's fake camera (a green test pattern) stands in for the phone's camera.
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
    ],
  });
  const shots = [];
  const errors = [];

  const open = async (
    colorScheme,
    {
      clock = false,
      voices = null,
      viewport = { width: 390, height: 844 },
      safeArea = null,
      history = null,
    } = {},
  ) => {
    const context = await browser.newContext({
      viewport,
      deviceScaleFactor: 2,
      colorScheme,
      permissions: ['camera'],
    });
    await context.addInitScript(setUp, history ?? sampleHistory(Date.now()));
    if (voices) await context.addInitScript(fakeVoices, voices);
    if (safeArea) await context.addInitScript(fakeSafeArea, safeArea);
    const page = await context.newPage();
    // A controllable clock (it runs normally until paused) for moments that last one tick.
    if (clock) await page.clock.install();
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(base);
    await page.getByRole('button', { name: 'Start practice' }).waitFor({ timeout: 20_000 });
    return { context, page };
  };
  const shot = async (target, name) => {
    await target.screenshot({ path: path.join(outDir, `${name}.png`), animations: 'disabled' });
    shots.push(name);
    console.log(`✓ ${name}.png`);
  };
  /**
   * Right after a release the toss is in the air for only a count or two, which
   * a busy machine can miss between polls: freeze the page clock and step it
   * until the countdown shows (the page needs `open(…, { clock: true })`).
   */
  const freezeInTheAir = async (page) => {
    await page.clock.pauseAt(new Date(Date.now() + 20));
    for (let i = 0; i < 200; i++) {
      const inAir = await page.evaluate(
        (source) =>
          [...document.querySelectorAll('div')].some((d) =>
            new RegExp(source).test(d.textContent ?? ''),
          ),
        IN_THE_AIR.source,
      );
      if (inAir) break;
      await page.clock.runFor(10);
    }
    await page.waitForTimeout(100);
  };
  const exact = (page, text) => page.getByText(text, { exact: true }).first();
  const scrollTo = (locator) =>
    locator.evaluate((el) => el.scrollIntoView({ block: 'start', behavior: 'instant' }));

  try {
    const { context, page } = await open('light');
    await page.getByTestId('camera-preview-front').waitFor({ timeout: 10_000 });
    await page.waitForTimeout(800);
    await shot(page, '01-ready');

    // Practice: the call during the count-in, the release on 1, the catch.
    await page.getByRole('button', { name: 'Start practice' }).click();
    await page
      .getByText(/^Release in /)
      .first()
      .waitFor({ timeout: 10_000 });
    await shot(page, '02-call');
    await exact(page, 'Release!').waitFor({ timeout: 10_000 });
    await shot(page, '03-release');
    await exact(page, 'Catch!').waitFor({ timeout: 15_000 });
    await shot(page, '04-catch');
    // Right after the next release Drop still marks the toss just caught (or dropped).
    await page.getByTestId('drop-target').waitFor({ timeout: 15_000 });
    await shot(page, '17-drop-previous');
    await page.getByRole('button', { name: 'Drop' }).click();
    await page.waitForTimeout(300);
    await page.getByRole('button', { name: 'Stop practice' }).click();

    // Stats and history after Stop, on the settings page (swipe left / "Settings & stats").
    await page.getByTestId('go-to-settings').click();
    await page.waitForTimeout(600);
    await scrollTo(exact(page, 'Settings & stats'));
    await page.waitForTimeout(200);
    await shot(page, '05-stats-history');
    const historyCard = exact(page, 'History').locator('xpath=../..');
    // Tap a call in the session stats for every session it came up in.
    const statsCard = exact(page, 'Last session').locator('xpath=..');
    await statsCard.locator('[data-testid^="stats-call-"]').first().click();
    await page.waitForTimeout(300);
    await shot(statsCard, '22-stats-call-detail');
    await page.getByTestId('stats-call-detail-close').click();
    await page.getByTestId('history-edit').click();
    await page.getByTestId('history-clear').click();
    await shot(historyCard, '06-history-edit');
    await page.getByTestId('history-clear-cancel').click();
    await page.getByTestId('history-edit').click();
    // Share: headless Chromium has no share sheet, so the CSV downloads.
    await Promise.all([page.waitForEvent('download'), page.getByTestId('history-share').click()]);
    await page.getByTestId('history-share-note').waitFor();
    await shot(historyCard, '13-history-share');
    // Filter History to one preset.
    await page.getByTestId('history-filter-preset:Standard 16').click();
    await page.waitForTimeout(200);
    await shot(historyCard, '14-history-filter');
    await page.getByTestId('history-filter-all').click();
    // Filter History to one tempo (the tempo chips show when sessions differ in tempo).
    await page.getByTestId('history-tempo-tempo:120/16').click();
    await page.waitForTimeout(200);
    await shot(historyCard, '18-history-tempo');
    await page.getByTestId('history-tempo-all').click();
    // Tap a call's trend for every session it came up in.
    // (A taller window for this one: the open card is taller than the phone's screen.)
    await page.getByTestId('history-trend-7').click();
    await page.setViewportSize({ width: 390, height: 1200 });
    await page.waitForTimeout(300);
    await shot(historyCard, '19-call-detail');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByTestId('history-call-detail-close').click();
    // In Quads 155 (one session, so no trend bars yet) tap a call under "Dropped most".
    await page.getByTestId('history-filter-preset:Quads 155').click();
    await page.getByTestId('history-hardest-5').click();
    await page.waitForTimeout(300);
    await shot(historyCard, '21-dropped-detail');
    await page.getByTestId('history-call-detail-close').click();
    await page.getByTestId('history-filter-all').click();

    // Settings → Practice: the spoken count-off over the count-in.
    await page.getByRole('switch', { name: /Speak the count-off/ }).click();
    await scrollTo(page.getByText(/^Call \d+ before release/).first());
    await page.waitForTimeout(200);
    await shot(page, '16-count-off');
    await page.getByRole('radio', { name: 'Straight count: 1 to 8' }).click();
    await page.waitForTimeout(200);
    await shot(page, '20-count-off-straight');
    await page.getByRole('radio', { name: /^Ready, and/ }).click();
    await page.waitForTimeout(200);
    await shot(page, '28-count-off-ready');
    await page.getByRole('radio', { name: /^Your words/ }).click();
    await page.getByTestId('count-off-words').fill('ready - hit it');
    await page.getByTestId('count-off-words').blur();
    await scrollTo(page.getByText('Count-in before the first toss', { exact: false }).first());
    await page.waitForTimeout(200);
    await shot(page, '29-count-off-your-words');
    await page.getByRole('radio', { name: 'Prep count: 5 6, 5 6 7 8' }).click();

    // Settings → Sound: the optional call buzz, then "Buzz the number".
    await page.getByRole('switch', { name: 'Buzz with the call' }).click();
    await scrollTo(page.getByRole('switch', { name: 'Accent count 1' }));
    await page.waitForTimeout(200);
    await shot(page, '23-call-buzz');
    await page.getByRole('radio', { name: /^Buzz the number/ }).click();
    await page.waitForTimeout(200);
    await shot(page, '25-buzz-the-number');
    await page.getByRole('radio', { name: /^Taps in fours/ }).click();
    await page.waitForTimeout(200);
    await shot(page, '26-taps-in-fours');
    await page.getByRole('radio', { name: 'Feel a 4 and', exact: true }).click();
    await scrollTo(page.getByTestId('feel-call-picker'));
    await page.waitForTimeout(200);
    await shot(page, '27-feel-a-call');
    await page.getByRole('radio', { name: /^Double buzz/ }).click();
    await page.getByRole('switch', { name: 'Buzz with the call' }).click();

    // Settings → Calls.
    await page.getByTestId('call-shortcut-odd').click();
    await scrollTo(page.getByText(/^Calls: /).first());
    await page.waitForTimeout(200);
    await shot(page, '07-settings-calls');

    // Presets: save the Odd calls as "Odd drill" — naming it, then the new chip.
    await page.getByTestId('preset-save').click();
    await page.getByTestId('preset-name').fill('Odd drill');
    await scrollTo(exact(page, 'Presets'));
    await page.waitForTimeout(200);
    await shot(page, '09-save-preset');
    await page.getByTestId('preset-save-confirm').click();
    await page.getByTestId('preset-delete').waitFor();
    await page.waitForTimeout(200);
    await shot(page, '10-my-preset');

    // Tweak the preset's calls: Presets offers to update it or save a new one.
    await page.getByTestId('call-shortcut-even').click();
    await page.getByTestId('preset-update').waitFor();
    await scrollTo(exact(page, 'Presets'));
    await page.waitForTimeout(200);
    await shot(page, '11-update-preset');

    // Change the phrase while practicing: the note says which toss it starts with.
    await page.getByTestId('go-to-practice').click();
    await page.getByRole('button', { name: 'Start practice' }).click();
    await page.waitForTimeout(1_500);
    await page.getByTestId('go-to-settings').click();
    await page.waitForTimeout(600);
    await page
      .getByRole('radiogroup', { name: 'Counts per phrase' })
      .getByRole('radio', { name: '8 counts', exact: true })
      .click();
    await page.getByTestId('live-settings-note').waitFor();
    await scrollTo(exact(page, 'Tempo'));
    await page.waitForTimeout(200);
    await shot(page, '12-live-change');
    // A voice can be picked while practicing; the next call is spoken with it.
    await scrollTo(page.getByTestId('voice-picker'));
    await page.getByTestId('voice-picker').click();
    await page.getByTestId('voice-note').waitFor();
    await page.waitForTimeout(200);
    await shot(page, '31-voice-while-practicing');
    await page.getByTestId('voice-picker').click();
    await page.getByTestId('go-to-practice').click();
    await page.getByRole('button', { name: 'Stop practice' }).click();

    // A second preset of your own: it can move earlier, past "Odd drill".
    await page.getByTestId('go-to-settings').click();
    await page.waitForTimeout(600);
    await page.getByTestId('preset-save').click();
    await page.getByTestId('preset-name').fill('Even 8');
    await page.getByTestId('preset-save-confirm').click();
    await page.getByTestId('preset-move-earlier').waitFor();
    await scrollTo(exact(page, 'Presets'));
    await page.waitForTimeout(200);
    await shot(page, '15-move-preset');

    // A preset that keeps its sounds: odd calls with the quiet "and" clicks on, and the save
    // form with "Keep the sounds too" on.
    await page.getByTestId('call-shortcut-odd').click();
    await page.getByRole('switch', { name: 'Quiet click on the "and"s' }).click();
    await page.getByTestId('preset-save').click();
    await page.getByTestId('preset-name').fill('Ands with clicks');
    await page.getByRole('switch', { name: 'Keep the sounds too' }).click();
    await scrollTo(exact(page, 'Presets'));
    await page.waitForTimeout(200);
    await shot(page, '43-preset-keep-sounds');
    await page.getByTestId('preset-save-confirm').click();
    await page.getByTestId('preset-sounds').waitFor();
    await page.waitForTimeout(200);
    await shot(page, '44-preset-with-sounds');
    // Back to plain clicks and no third preset, so the shots after this are unchanged.
    await page.getByTestId('preset-delete').click();
    await page.getByRole('switch', { name: 'Quiet click on the "and"s' }).click();
    await page.getByTestId('call-shortcut-even').click();

    // Settings → Appearance: Dark, with the phone (browser) still light.
    await page.getByRole('radio', { name: 'Always dark' }).click();
    await scrollTo(exact(page, 'Appearance'));
    await page.waitForTimeout(200);
    await shot(page, '24-appearance-dark');
    await context.close();

    // Leaving the screen mid-practice stops the session and says so.
    const away = await open('light');
    await away.page.getByRole('button', { name: 'Start practice' }).click();
    await exact(away.page, 'Release!').waitFor({ timeout: 10_000 });
    await away.page.waitForTimeout(1500);
    for (const state of ['hidden', 'visible']) {
      await away.page.evaluate((v) => {
        Object.defineProperty(document, 'visibilityState', { value: v, configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
      }, state);
    }
    await away.page.getByTestId('interrupted-note').waitFor();
    await away.page.waitForTimeout(300);
    await shot(away.page, '30-left-the-screen');
    // A plain Stop after a toss: Resume is offered for two minutes.
    await away.page.getByRole('button', { name: 'Start practice' }).click();
    await exact(away.page, 'Release!').waitFor({ timeout: 10_000 });
    await away.page.waitForTimeout(1500);
    await away.page.getByRole('button', { name: 'Stop practice' }).click();
    await away.page.getByTestId('resume-practice').waitFor();
    await away.page.waitForTimeout(300);
    await shot(away.page, '77-stopped-resume');
    // A short break, then Resume, one more toss, Stop: History keeps one entry, marked
    // "Resumed · 4 s away".
    await away.page.waitForTimeout(4000);
    await away.page.getByTestId('resume-practice').click();
    await exact(away.page, 'Release!').waitFor({ timeout: 15_000 });
    await away.page.waitForTimeout(1500);
    await away.page.getByRole('button', { name: 'Stop practice' }).click();
    await away.page.getByTestId('go-to-settings').click();
    await away.page.waitForTimeout(600);
    const resumedCard = exact(away.page, 'History').locator('xpath=../..');
    await scrollTo(exact(away.page, 'History'));
    await away.page.locator('[data-testid^="history-resumed-"]').first().waitFor();
    await away.page.waitForTimeout(200);
    await shot(resumedCard, '80-history-resumed');
    await away.context.close();

    // A streak goal: the setting, the count towards it, and the stop at 3 in a row.
    const goal = await open('light');
    await goal.page.getByTestId('go-to-settings').click();
    await goal.page.getByRole('radio', { name: '3 caught in a row' }).click();
    await goal.page.getByRole('switch', { name: 'Stop when I get there' }).click();
    await scrollTo(exact(goal.page, 'Goal'));
    await goal.page.waitForTimeout(200);
    await shot(goal.page, '60-streak-goal');
    await goal.page.getByTestId('go-to-practice').click();
    await goal.page.getByRole('button', { name: 'Start practice' }).click();
    await exact(goal.page, '2 of 3 in a row').waitFor({ timeout: 30_000 });
    await goal.page.waitForTimeout(100);
    await shot(goal.page, '61-streak-goal-progress');
    await goal.page.getByTestId('interrupted-note').waitFor({ timeout: 15_000 });
    await goal.page.waitForTimeout(300);
    await shot(goal.page, '62-streak-goal-reached');
    // On its side the note takes the display's place, clear of the buttons.
    await goal.page.setViewportSize({ width: 844, height: 390 });
    await goal.page.waitForTimeout(300);
    await shot(goal.page, '63-streak-goal-landscape');
    await goal.context.close();

    // Show my streak without a goal: three caught, one marked dropped, one more caught.
    const streak = await open('light');
    await streak.page.getByTestId('go-to-settings').click();
    await streak.page
      .getByRole('radiogroup', { name: 'Counts per phrase' })
      .getByRole('radio', { name: '8 counts', exact: true })
      .click();
    await streak.page.getByRole('switch', { name: 'Show my streak while practicing' }).click();
    await scrollTo(exact(streak.page, 'Goal'));
    await streak.page.waitForTimeout(200);
    await shot(streak.page, '78-show-streak');
    await streak.page.getByTestId('go-to-practice').click();
    await streak.page.getByRole('button', { name: 'Start practice' }).click();
    await exact(streak.page, '3 in a row').waitFor({ timeout: 30_000 });
    await streak.page.getByRole('button', { name: /^Drop/ }).click();
    await exact(streak.page, '1 in a row · best 2').waitFor({ timeout: 15_000 });
    await streak.page.waitForTimeout(100);
    await shot(streak.page, '79-show-streak-practice');
    await streak.context.close();

    // A preset of your own that keeps the goal (and 3 sets of 20 with a minute between),
    // and History marking who got there.
    const kept = await open('light', { history: goalHistory(Date.now()) });
    await kept.page.getByTestId('go-to-settings').click();
    await kept.page.waitForTimeout(600);
    await scrollTo(exact(kept.page, 'History'));
    await kept.page.waitForTimeout(200);
    await shot(exact(kept.page, 'History').locator('xpath=../..'), '66-history-goals');
    await kept.page.getByRole('radio', { name: '10 caught in a row' }).click();
    await kept.page.getByRole('switch', { name: 'Stop when I get there' }).click();
    await kept.page.getByRole('radio', { name: '20 tosses, then stop' }).click();
    await kept.page
      .getByRole('radio', {
        name: '1 minute rest, then the next set starts by itself',
        exact: true,
      })
      .click();
    await kept.page.getByRole('radio', { name: '3 sets, then stop', exact: true }).click();
    await kept.page.getByTestId('call-shortcut-odd').click();
    await kept.page.getByTestId('preset-save').click();
    await kept.page.getByTestId('preset-name').fill('Odd tens');
    await kept.page.getByRole('switch', { name: 'Keep the goal too' }).click();
    await scrollTo(exact(kept.page, 'Presets'));
    await kept.page.waitForTimeout(200);
    await shot(kept.page, '64-preset-keep-goal');
    await kept.page.getByTestId('preset-save-confirm').click();
    await kept.page.getByTestId('preset-goal').waitFor();
    await kept.page.waitForTimeout(200);
    await shot(kept.page, '65-preset-with-goal');
    await kept.context.close();

    // Dark theme, mid-toss.
    const dark = await open('dark');
    await dark.page.getByRole('button', { name: 'Start practice' }).click();
    await exact(dark.page, 'Release!').waitFor({ timeout: 10_000 });
    await shot(dark.page, '08-dark-release');
    await dark.context.close();

    // Settings → Appearance → Practice display: Big, then the big display mid-toss.
    const big = await open('light', { clock: true });
    await big.page.getByTestId('go-to-settings').click();
    await big.page.waitForTimeout(600);
    await big.page
      .getByRole('radio', { name: 'Big practice display, for across the floor' })
      .click();
    await scrollTo(exact(big.page, 'Appearance'));
    await big.page.waitForTimeout(200);
    await shot(big.page, '32-big-display-setting');
    await big.page.getByTestId('go-to-practice').click();
    await big.page.waitForTimeout(600);
    await big.page.getByRole('button', { name: 'Start practice' }).click();
    await exact(big.page, 'Release!').waitFor({ timeout: 10_000 });
    await shot(big.page, '33-big-display-release');
    await freezeInTheAir(big.page);
    await shot(big.page, '34-big-display-in-air');
    await big.context.close();

    // Settings → Calls → Say calls as: Rotations, then a named call while practicing.
    const rot = await open('light', { clock: true });
    await rot.page.getByTestId('go-to-settings').click();
    await rot.page.waitForTimeout(600);
    await rot.page.getByRole('radio', { name: /Say calls as rotations/ }).click();
    await rot.page.getByTestId('use-rotation-calls').click();
    await scrollTo(exact(rot.page, 'Say calls as'));
    await rot.page.waitForTimeout(200);
    await shot(rot.page, '35-rotation-names');
    await rot.page.getByTestId('go-to-practice').click();
    await rot.page.waitForTimeout(600);
    await rot.page.getByRole('button', { name: 'Start practice' }).click();
    await rot.page
      .getByText(/^Release in /)
      .first()
      .waitFor({ timeout: 10_000 });
    await shot(rot.page, '36-rotation-call');
    await exact(rot.page, 'Release!').waitFor({ timeout: 10_000 });
    await freezeInTheAir(rot.page);
    await shot(rot.page, '37-rotation-in-air');
    await rot.page.clock.resume();
    // A few named tosses (one marked dropped), then the stats name them too.
    await rot.page.getByTestId('drop-target').waitFor({ timeout: 15_000 });
    await rot.page.getByRole('button', { name: 'Drop' }).click();
    await rot.page.waitForTimeout(7_000);
    await rot.page.getByRole('button', { name: 'Stop practice' }).click();
    await rot.page.getByTestId('go-to-settings').click();
    await rot.page.waitForTimeout(600);
    const rotStats = exact(rot.page, 'Last session').locator('xpath=..');
    await scrollTo(rotStats);
    await rotStats.locator('[data-testid^="stats-call-"]').first().click();
    await rot.page.waitForTimeout(300);
    await shot(rotStats, '38-rotation-stats');
    // Save the named drill as a preset, then move the quad: Presets offers to save the names.
    await rot.page.getByTestId('preset-save').click();
    await rot.page.getByTestId('preset-name').fill('Rifle 155');
    await rot.page.getByTestId('preset-save-confirm').click();
    await rot.page.getByTestId('preset-delete').waitFor();
    await rot.page.getByRole('button', { name: 'Quad later' }).click();
    await rot.page.getByTestId('preset-update').waitFor();
    await scrollTo(exact(rot.page, 'Presets'));
    await rot.page.waitForTimeout(200);
    await shot(rot.page, '39-preset-rotation-names');
    await rot.context.close();

    // Fives & sixes on (rifle/sabre): two more names after the quad, and the warning that
    // "fives" sounds like the count five that Quads 155 still calls.
    const rifle = await open('light');
    await rifle.page.getByTestId('go-to-settings').click();
    await rifle.page.waitForTimeout(600);
    await rifle.page.getByRole('radio', { name: /Say calls as rotations/ }).click();
    await rifle.page.getByRole('switch', { name: 'Fives & sixes' }).click();
    await rifle.page.getByTestId('sounds-alike-note').waitFor({ timeout: 5_000 });
    await scrollTo(exact(rifle.page, 'Quad'));
    await rifle.page.waitForTimeout(200);
    await shot(rifle.page, '40-fives-sixes');
    await rifle.context.close();

    // Settings → Appearance → Show the "and", then the display on an "and" mid-toss.
    const ands = await open('light', { clock: true });
    await ands.page.getByTestId('go-to-settings').click();
    await ands.page.waitForTimeout(600);
    await ands.page.getByRole('switch', { name: 'Show the "and"' }).click();
    await scrollTo(exact(ands.page, 'Appearance'));
    await ands.page.waitForTimeout(200);
    await shot(ands.page, '41-show-ands-setting');
    await ands.page.getByTestId('go-to-practice').click();
    await ands.page.waitForTimeout(600);
    await ands.page.getByRole('button', { name: 'Start practice' }).click();
    await exact(ands.page, 'Release!').waitFor({ timeout: 10_000 });
    // An "and" lasts a fraction of a second: freeze the page clock and step it to the
    // first "and" in the air, so the screenshot can't land on the next count.
    await ands.page.clock.pauseAt(new Date(Date.now() + 20));
    for (let i = 0; i < 80; i++) {
      const onAnd = await ands.page.evaluate(
        () =>
          getComputedStyle(document.querySelector('[data-testid="display-and"]')).opacity === '1' &&
          [...document.querySelectorAll('div')].some((d) => / to catch$/.test(d.textContent)),
      );
      if (onAnd) break;
      await ands.page.clock.runFor(10);
    }
    await ands.page.waitForTimeout(100);
    await shot(ands.page, '42-show-ands-in-air');
    await ands.context.close();

    // Quads 155 called just 1 count early: "three and" can't be said before the release.
    const late = await open('light');
    await late.page.getByTestId('go-to-settings').click();
    await late.page.waitForTimeout(600);
    for (let i = 0; i < 3; i++) {
      await late.page.getByRole('button', { name: /^Call \d before release .* minus 1$/ }).click();
    }
    const warning = late.page.getByLabel(/^Warning: “three and”/);
    await warning.waitFor({ timeout: 5_000 });
    await scrollTo(exact(late.page, 'Voice'));
    await late.page.waitForTimeout(200);
    await shot(late.page, '45-call-too-long');
    await late.context.close();

    // The voice list on a phone with 18 English voices: the 8 novelty voices are
    // tucked behind one row, and a search field narrows the rest.
    const voices = await open('light', { voices: IPHONE_VOICES });
    await voices.page.getByTestId('go-to-settings').click();
    await voices.page.waitForTimeout(600);
    await scrollTo(voices.page.getByTestId('voice-picker'));
    await voices.page.getByTestId('voice-picker').click();
    await voices.page.getByTestId('voice-novelty-toggle').waitFor({ timeout: 5_000 });
    await scrollTo(voices.page.getByTestId('voice-picker'));
    await voices.page.waitForTimeout(200);
    await shot(voices.page, '46-voice-list');
    await voices.page.getByLabel('Search voices').fill('uk');
    await scrollTo(voices.page.getByTestId('voice-picker'));
    await voices.page.waitForTimeout(200);
    await shot(voices.page, '47-voice-search');
    await voices.context.close();

    // Calls in Spanish: the note says what's translated, the voice list shows
    // only the phone's Spanish voices.
    const spanish = await open('light', {
      voices: [
        ...IPHONE_VOICES,
        ['Mónica', 'es-ES', 'voice.compact.es-ES'],
        ['Paulina', 'es-MX', 'voice.compact.es-MX'],
        ['Jorge', 'es-ES', 'voice.enhanced.es-ES'],
      ],
    });
    await spanish.page.getByTestId('go-to-settings').click();
    await spanish.page.waitForTimeout(600);
    await scrollTo(spanish.page.getByTestId('call-language'));
    await spanish.page.getByRole('radio', { name: 'Spanish' }).click();
    await spanish.page.getByTestId('voice-picker').click();
    await exact(spanish.page, 'Paulina (Mexico)').waitFor({ timeout: 5_000 });
    await scrollTo(spanish.page.getByTestId('call-language'));
    await spanish.page.waitForTimeout(200);
    await shot(spanish.page, '58-calls-in-spanish');
    await spanish.context.close();

    // The phone on its side: count | cues, buttons in a column on the right.
    const landscape = { width: 844, height: 390 };
    const side = await open('light', { viewport: landscape });
    await side.page.getByRole('button', { name: 'Start practice' }).click();
    await exact(side.page, 'Release!').waitFor({ timeout: 10_000 });
    await shot(side.page, '48-landscape-release');
    await side.context.close();

    const sideBig = await open('light', { clock: true, viewport: landscape });
    await sideBig.page.getByTestId('go-to-settings').click();
    await sideBig.page.waitForTimeout(600);
    await sideBig.page
      .getByRole('radio', { name: 'Big practice display, for across the floor' })
      .click();
    await sideBig.page.getByTestId('go-to-practice').click();
    await sideBig.page.waitForTimeout(600);
    await sideBig.page.getByRole('button', { name: 'Start practice' }).click();
    await exact(sideBig.page, 'Release!').waitFor({ timeout: 10_000 });
    await freezeInTheAir(sideBig.page);
    await shot(sideBig.page, '49-landscape-big-in-air');
    await sideBig.context.close();

    // An iPhone with a Dynamic Island: the top bar sits below the island, the
    // page dots and buttons above the home indicator, and on its side the page
    // keeps clear of the island on both sides.
    const island = await open('light', {
      viewport: { width: 393, height: 852 },
      safeArea: { top: 59, right: 0, bottom: 34, left: 0, landscape: false },
    });
    await island.page.getByRole('button', { name: 'Start practice' }).click();
    await exact(island.page, 'Release!').waitFor({ timeout: 10_000 });
    await shot(island.page, '50-dynamic-island');
    await island.context.close();

    const islandSide = await open('light', {
      viewport: { width: 852, height: 393 },
      safeArea: { top: 0, right: 59, bottom: 21, left: 59, landscape: true },
    });
    await islandSide.page.getByRole('button', { name: 'Start practice' }).click();
    await exact(islandSide.page, 'Release!').waitFor({ timeout: 10_000 });
    await shot(islandSide.page, '51-dynamic-island-side');
    await islandSide.context.close();

    // A session that changed drills part-way: the row names the change, and
    // the tempo chip keeps only that drill's tosses.
    const mixed = await open('light', { history: mixedHistory(Date.now()) });
    await mixed.page.getByTestId('go-to-settings').click();
    await mixed.page.waitForTimeout(600);
    const mixedCard = exact(mixed.page, 'History').locator('xpath=../..');
    await scrollTo(exact(mixed.page, 'History'));
    await mixed.page.waitForTimeout(200);
    await shot(mixedCard, '52-history-mixed');
    await mixed.page.getByTestId('history-tempo-tempo:155/16').click();
    await mixed.page.waitForTimeout(200);
    await shot(mixedCard, '53-history-mixed-155');
    // Edit under that filter: ✕ deletes only the 155 BPM part (with Undo).
    await mixed.page.getByTestId('history-edit').click();
    await mixed.page.waitForTimeout(200);
    await shot(mixedCard, '54-history-delete-part');
    await mixed.page.locator('[data-testid^="history-delete-1"]').first().click();
    await mixed.page.waitForTimeout(300);
    await shot(mixedCard, '55-history-part-deleted');
    await mixed.context.close();

    // "Delete these 2" under the 140 BPM chip: the older session goes whole,
    // the mixed one loses just its 140 BPM warm-up.
    const warmUps = await open('light', { history: mixedHistory(Date.now()) });
    await warmUps.page.getByTestId('go-to-settings').click();
    await warmUps.page.waitForTimeout(600);
    const warmUpsCard = exact(warmUps.page, 'History').locator('xpath=../..');
    await warmUps.page.getByTestId('history-tempo-tempo:140/16').click();
    await warmUps.page.getByTestId('history-edit').click();
    await warmUps.page.getByTestId('history-delete-shown').click();
    await scrollTo(exact(warmUps.page, 'History'));
    await warmUps.page.waitForTimeout(200);
    await shot(warmUpsCard, '56-history-delete-shown');
    await warmUps.page.getByTestId('history-delete-shown-confirm').click();
    await warmUps.page.waitForTimeout(300);
    await shot(warmUpsCard, '57-history-shown-deleted');
    await warmUps.context.close();

    // Close tempos share a chip ("152–155 BPM"); under it, Edit has one red link.
    const nudged = await open('light', { history: nudgedHistory(Date.now()) });
    await nudged.page.getByTestId('go-to-settings').click();
    await nudged.page.waitForTimeout(600);
    const nudgedCard = exact(nudged.page, 'History').locator('xpath=../..');
    await nudged.page.getByTestId('history-tempo-tempo:152-155/16').click();
    await nudged.page.getByTestId('history-edit').click();
    await scrollTo(exact(nudged.page, 'History'));
    await nudged.page.waitForTimeout(200);
    await shot(nudgedCard, '59-history-tempo-group');
    await nudged.context.close();

    // The calls dropped most come up more often, and the note says which.
    const focus = await open('light', { history: dropsHistory(Date.now()) });
    await focus.page.getByTestId('go-to-settings').click();
    await focus.page.waitForTimeout(600);
    await focus.page.getByRole('switch', { name: 'Call the ones I drop more often' }).click();
    await scrollTo(exact(focus.page, 'Calls'));
    await focus.page.waitForTimeout(200);
    await shot(focus.page, '67-call-dropped-more');
    await focus.context.close();

    // History marks the sessions practiced that way (their catch rate reads lower).
    const leaned = await open('light', { history: focusHistory(Date.now()) });
    await leaned.page.getByTestId('go-to-settings').click();
    await leaned.page.waitForTimeout(600);
    await leaned.page.getByTestId('history-trend-5').click();
    await scrollTo(exact(leaned.page, 'History'));
    await leaned.page.waitForTimeout(200);
    await shot(exact(leaned.page, 'History').locator('xpath=../..'), '68-history-dropped-more');
    await leaned.context.close();

    // A set of 10 tosses: the setting, the count through it, and the stop at the end.
    const set = await open('light', { clock: true });
    await set.page.getByTestId('go-to-settings').click();
    await set.page.getByRole('radio', { name: '10 tosses, then stop' }).click();
    await scrollTo(exact(set.page, 'Goal'));
    await set.page.waitForTimeout(200);
    await shot(set.page, '69-toss-set');
    await set.page.getByTestId('go-to-practice').click();
    await set.page.getByRole('button', { name: 'Start practice' }).click();
    await exact(set.page, 'Toss 2 of 10').waitFor({ timeout: 30_000 });
    await set.page.waitForTimeout(100);
    await shot(set.page, '70-toss-set-progress');
    // Fast-forward through the rest of the set (about 50 s at 155 BPM).
    await set.page.clock.runFor(60_000);
    await set.page.getByTestId('interrupted-note').waitFor({ timeout: 15_000 });
    await set.page.waitForTimeout(300);
    await shot(set.page, '71-toss-set-done');
    await set.context.close();

    // Rest between sets: the setting, and the break counting down after a set.
    const rest = await open('light', { clock: true });
    await rest.page.getByTestId('go-to-settings').click();
    await rest.page.getByRole('radio', { name: '10 tosses, then stop' }).click();
    await rest.page
      .getByRole('radio', {
        name: '1 minute rest, then the next set starts by itself',
        exact: true,
      })
      .click();
    await scrollTo(exact(rest.page, 'Goal'));
    await rest.page.waitForTimeout(200);
    await shot(rest.page, '73-set-rest');
    await rest.page.getByTestId('go-to-practice').click();
    await rest.page.getByRole('button', { name: 'Start practice' }).click();
    await rest.page.clock.runFor(60_000);
    await rest.page.getByTestId('stay-stopped').waitFor({ timeout: 15_000 });
    await rest.page.clock.runFor(17_000);
    await rest.page.waitForTimeout(300);
    await shot(rest.page, '74-set-resting');
    await rest.context.close();

    // A round of sets: two sets of 10 with 0:30 between, then "All 2 sets done".
    const round = await open('light', { clock: true });
    await round.page.getByTestId('go-to-settings').click();
    await round.page.getByRole('radio', { name: '10 tosses, then stop' }).click();
    await round.page
      .getByRole('radio', {
        name: '30 seconds rest, then the next set starts by itself',
        exact: true,
      })
      .click();
    await round.page.getByRole('radio', { name: '2 sets, then stop', exact: true }).click();
    await scrollTo(round.page.getByTestId('set-rest'));
    await round.page.waitForTimeout(200);
    await shot(round.page, '75-set-count');
    await round.page.getByTestId('go-to-practice').click();
    await round.page.getByRole('button', { name: 'Start practice' }).click();
    // Set 1 (about 70 s at 155 BPM with the count-in), the break, then set 2.
    await round.page.clock.runFor(70_000);
    await round.page.getByTestId('stay-stopped').waitFor({ timeout: 15_000 });
    await round.page.clock.runFor(31_000);
    await round.page.getByRole('button', { name: 'Stop practice' }).waitFor({ timeout: 15_000 });
    await round.page.clock.runFor(75_000);
    await round.page.getByRole('button', { name: 'Start practice' }).waitFor({ timeout: 15_000 });
    await round.page.waitForTimeout(300);
    await shot(round.page, '76-round-done');
    await round.context.close();

    // Building up to tempo: 4 sets of 20, +5 BPM each, the last at Quads 155.
    const build = await open('light', { clock: true });
    await build.page.getByTestId('go-to-settings').click();
    await build.page.getByRole('radio', { name: '20 tosses, then stop' }).click();
    await build.page
      .getByRole('radio', {
        name: '1 minute rest, then the next set starts by itself',
        exact: true,
      })
      .click();
    await build.page.getByRole('radio', { name: '4 sets, then stop', exact: true }).click();
    await build.page
      .getByRole('radio', { name: '5 BPM faster each set, the last set at your tempo' })
      .click();
    await scrollTo(build.page.getByTestId('set-count'));
    await build.page.waitForTimeout(200);
    await shot(build.page, '81-tempo-build');
    await build.page.getByTestId('go-to-practice').click();
    await build.page.getByRole('button', { name: 'Start practice' }).click();
    await build.page.clock.runFor(12_000);
    await build.page.waitForTimeout(300);
    await shot(build.page, '82-tempo-build-practice');
    // Set 1 at 140 BPM runs to its end (about 2:30): the break names set 2's tempo.
    await build.page.clock.runFor(150_000);
    await build.page.getByTestId('stay-stopped').waitFor({ timeout: 15_000 });
    await build.page.waitForTimeout(300);
    await shot(build.page, '84-tempo-build-rest');
    await build.page.getByTestId('stay-stopped').click();
    // A preset of your own keeps the build-up with its round ("Keep the goal too").
    await build.page.getByTestId('go-to-settings').click();
    await build.page.getByTestId('call-shortcut-odd').click();
    await build.page.getByTestId('preset-save').click();
    await build.page.getByTestId('preset-name').fill('Odd build');
    await build.page.getByRole('switch', { name: 'Keep the goal too' }).click();
    await build.page.getByTestId('preset-save-confirm').click();
    await build.page.getByTestId('preset-goal').waitFor();
    await scrollTo(exact(build.page, 'Presets'));
    await build.page.waitForTimeout(200);
    await shot(build.page, '83-preset-build');
    await build.context.close();

    // History: which sets were finished, and how far an early stop got.
    const sets = await open('light', { history: setsHistory(Date.now()) });
    await sets.page.getByTestId('go-to-settings').click();
    await sets.page.waitForTimeout(600);
    await scrollTo(exact(sets.page, 'History'));
    await sets.page.waitForTimeout(200);
    await shot(exact(sets.page, 'History').locator('xpath=../..'), '72-history-sets');
    await sets.context.close();
  } catch (e) {
    errors.push(e instanceof Error ? e.message : String(e));
  } finally {
    await browser.close();
    server.close();
  }

  if (errors.length) {
    console.error(`✗ screenshots failed: ${errors.slice(0, 3).join(' | ')}`);
    process.exit(1);
  }
  console.log(`\n${shots.length} screenshots in ${path.relative(process.cwd(), outDir) || '.'}`);
}

void main();
