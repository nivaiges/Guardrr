/**
 * Morning smoke test: runs the real app (web build) in headless Chromium and
 * practices for a few seconds, checking what the unit tests can't — that the
 * whole thing boots, the metronome keeps time in a real JS runtime, the call
 * is spoken at the right moment, and the buttons and saved settings work.
 *
 * Usage: node e2e/smoke.js <web export dir> [<output dir>]
 * Writes screenshots and smoke-report.json to the output dir; exits 1 on any
 * failed check. Audio and speech are recorded, not played (headless).
 */

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const BPM = 120;
const MS_PER_COUNT = 60_000 / BPM;
const COUNT_IN = 8; // default count-in
const LEAD_COUNTS = 4; // default: call on the 5th click of the count-in
const NUMBER_WORDS =
  /^(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen)( and)?$/;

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

/** Records clicks (HTMLMediaElement.play) and spoken calls instead of playing them. */
function instrument() {
  window.__plays = [];
  window.__speech = [];
  HTMLMediaElement.prototype.play = function play() {
    const src = this.currentSrc || this.src || '';
    const kind = /accent/.test(src) ? 'accent' : /click-and/.test(src) ? 'and' : 'count';
    window.__plays.push({ t: performance.now(), kind });
    return Promise.resolve();
  };
  const synth = window.speechSynthesis;
  if (synth) {
    synth.speak = (u) => window.__speech.push({ t: performance.now(), text: u.text, lang: u.lang });
    synth.cancel = () => {};
  }
}

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : NaN;
};

async function main() {
  const webDir = path.resolve(process.argv[2] || 'dist');
  const outDir = path.resolve(process.argv[3] || 'test-results/morning');
  fs.mkdirSync(outDir, { recursive: true });
  const results = [];
  const check = (name, ok, detail = '') => {
    results.push({ name, ok: Boolean(ok), detail });
    console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`);
  };

  const server = await serve(webDir);
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({
    args: [
      '--autoplay-policy=no-user-gesture-required',
      // A fake camera (test pattern) that needs no permission prompt.
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
    ],
  });
  const errors = [];
  try {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      permissions: ['camera'],
    });
    await context.addInitScript(instrument);
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(`console: ${m.text()}`);
    });

    // 1. Boots.
    await page.goto(base);
    const startButton = page.getByRole('button', { name: 'Start practice' });
    await startButton.waitFor({ timeout: 20_000 });
    check('app boots and shows Start', true);
    check('defaults are Quads 155', await page.getByText('155 BPM').first().isVisible());
    check(
      'the Quads 155 preset is selected',
      (await page.getByRole('radio', { name: 'Quads 155' }).getAttribute('aria-checked')) ===
        'true',
    );
    const preview = page.getByTestId('camera-preview-front');
    await preview.waitFor({ timeout: 10_000 }).catch(() => {});
    check('the front camera shows by default', await preview.isVisible());
    await page.getByTestId('camera-flip').click();
    check(
      'the flip button switches to the back camera',
      await page.getByTestId('camera-preview-back').isVisible(),
    );
    await page.getByTestId('camera-flip').click();
    const dots = page.getByTestId('page-dots');
    const link = page.getByTestId('go-to-settings');
    check(
      'first open: page dots and a swipe hint',
      (await dots.getAttribute('aria-label')) === 'Page 1 of 2: Practice' &&
        (await link.textContent()) === 'Swipe left for settings & stats ›',
    );
    // The rest of the test runs at Standard 16 (120 BPM, calls 1–7) on the settings page.
    await link.click();
    await page.getByRole('radio', { name: 'Standard 16' }).click();
    check(
      'the dots follow the page and the hint goes away',
      (await dots.getAttribute('aria-label')) === 'Page 2 of 2: Settings & stats' &&
        (await link.textContent()) === 'Settings & stats ›',
    );
    await dots.click();
    await page.waitForTimeout(800); // the pager scrolls (animated)
    const startBox = await startButton.boundingBox();
    check(
      'tapping the page dots goes back to practice',
      (await dots.getAttribute('aria-label')) === 'Page 1 of 2: Practice' &&
        startBox !== null &&
        startBox.x >= 0 &&
        startBox.x < 390,
      startBox ? `Start at x=${Math.round(startBox.x)}` : 'Start not found',
    );
    check('Standard 16 sets 120 BPM', await page.getByText(`${BPM} BPM`).first().isVisible());
    const stripRows = await page.locator('[data-testid="phrase-strip-row"]').count();
    check('16-count phrase strip fits on one row', stripRows === 1, `${stripRows} row(s)`);
    await page.screenshot({ path: path.join(outDir, 'home.png'), fullPage: true });

    // 2. Practice: count-in, the call, the first release and a few more counts.
    await startButton.click();
    const practiceMs = (COUNT_IN + 6) * MS_PER_COUNT;
    await page.waitForTimeout(practiceMs);
    await page.screenshot({ path: path.join(outDir, 'practicing.png'), fullPage: true });
    const plays = await page.evaluate(() => window.__plays);
    const speech = await page.evaluate(() => window.__speech);
    const counts = plays.filter((p) => p.kind !== 'and');
    check('metronome clicks', counts.length >= COUNT_IN + 4, `${counts.length} clicks`);

    const t0 = counts[0]?.t ?? 0;
    const offsets = counts.map((p, i) => p.t - t0 - i * MS_PER_COUNT);
    const drift = Math.max(...offsets.map(Math.abs));
    const gaps = counts.slice(1).map((p, i) => p.t - counts[i].t);
    check(
      'tempo is 120 BPM',
      Math.abs(median(gaps) - MS_PER_COUNT) < 10,
      `median gap ${median(gaps).toFixed(1)} ms`,
    );
    check(
      'no drift (every click within 40 ms of its slot)',
      drift < 40,
      `worst ${drift.toFixed(1)} ms`,
    );

    check('first click is an unaccented count-in click', counts[0]?.kind === 'count');
    const firstAccent = counts.findIndex((p) => p.kind === 'accent');
    check(
      `first release (accent) on click ${COUNT_IN + 1}`,
      firstAccent === COUNT_IN,
      `accent on click ${firstAccent + 1}`,
    );

    const call = speech[0];
    check(
      'a toss call is spoken',
      call && NUMBER_WORDS.test(call.text),
      call ? `"${call.text}"` : 'none',
    );
    if (call) {
      const callClick = (call.t - t0) / MS_PER_COUNT + 1;
      const expected = COUNT_IN - LEAD_COUNTS + 1;
      check(
        `call spoken on click ${expected}`,
        Math.abs(callClick - expected) < 0.25,
        `on click ${callClick.toFixed(2)}`,
      );
    }

    // 3. Drop and undo.
    const drop = page.getByRole('button', { name: 'Drop', exact: true });
    check('Drop button appears after the first release', await drop.isVisible());
    await drop.click();
    const undo = page.getByRole('button', { name: 'Undo drop' });
    check('Drop turns into Undo drop', await undo.isVisible());
    check(
      'catch rate shows after a drop',
      await page.getByText('caught', { exact: true }).isVisible(),
    );

    // 4. Stop: stats stay.
    await page.getByRole('button', { name: 'Stop practice' }).click();
    check('Stop shows the last session', await page.getByText('Last session').isVisible());
    const playsAtStop = (await page.evaluate(() => window.__plays)).length;
    await page.waitForTimeout(3 * MS_PER_COUNT);
    const playsAfter = (await page.evaluate(() => window.__plays)).length;
    check('metronome is silent after Stop', playsAfter === playsAtStop);
    await page.screenshot({ path: path.join(outDir, 'stopped.png'), fullPage: true });
    check(
      'no catch streak when the only toss was dropped',
      (await page.getByTestId('stats-streak').count()) === 0,
    );

    // 4b. A call in the session stats opens every session it came up in.
    const statsCall = page.locator(
      '[data-testid^="stats-call-"]:not([data-testid^="stats-call-detail"])',
    );
    check("the session's call is tappable in the stats", (await statsCall.count()) === 1);
    await statsCall.first().click();
    const statsDetail = page.getByTestId('stats-call-detail');
    check(
      'tapping it lists the session under the call — 0 of 1',
      (await statsDetail.isVisible()) && (await statsDetail.getByText('0 of 1').isVisible()),
    );
    await page.getByTestId('stats-call-detail-close').click();
    check('Close hides the stats call detail', (await statsDetail.count()) === 0);

    // 5. Settings survive a reload.
    await page.getByRole('button', { name: 'BPM plus 1' }).click();
    await page.waitForTimeout(1500); // settings are saved debounced
    await page.reload();
    await page.getByRole('button', { name: 'Start practice' }).waitFor();
    check(
      'BPM change survives a reload',
      await page
        .getByText(`${BPM + 1} BPM`)
        .first()
        .isVisible(),
    );
    const historyRow = page.getByLabel(/^Today .*: 1 toss, 1 dropped, 0% caught/);
    check('the session is in History after a reload', await historyRow.isVisible());
    check(
      'the History row names the preset and the tempo it was practiced at (not the new tempo)',
      (await historyRow.getAttribute('aria-label'))?.includes(`Standard 16, ${BPM} BPM`) &&
        (await page.getByText(`Standard 16 · ${BPM} BPM`).first().isVisible()),
      await historyRow.getAttribute('aria-label'),
    );
    // Share: no share sheet in headless Chromium, so the CSV downloads.
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 5000 }),
      page.getByTestId('history-share').click(),
    ]);
    const csv = fs.readFileSync(await download.path(), 'utf8').split('\r\n');
    check(
      'Share history downloads a CSV with the session',
      /^guardrr-history-\d{4}-\d{2}-\d{2}\.csv$/.test(download.suggestedFilename()) &&
        csv[0].startsWith('Date,Time,Preset,BPM') &&
        new RegExp(`^\\d{4}-\\d{2}-\\d{2},\\d{2}:\\d{2},Standard 16,${BPM},16,`).test(csv[1]),
      `${download.suggestedFilename()}: ${csv[1]}`,
    );
    check(
      'History says where the CSV went',
      (await page.getByTestId('history-share-note').textContent())?.startsWith(
        'Saved guardrr-history-',
      ),
    );
    check(
      'the swipe hint stays gone after a reload',
      (await link.textContent()) === 'Settings & stats ›',
    );

    // 5b. Hand-pick calls 3, 5 and 7: only those are called, and the set is saved.
    for (const call of [1, 2, 4, 6]) await page.getByTestId(`call-chip-${call}`).click();
    check('hand-picked calls show as 3, 5, 7', await page.getByText('Calls: 3, 5, 7').isVisible());
    await page.waitForTimeout(1500);
    await page.reload();
    await page.getByRole('button', { name: 'Start practice' }).waitFor();
    check('hand-picked calls survive a reload', await page.getByText('Calls: 3, 5, 7').isVisible());
    await page.getByRole('button', { name: 'Start practice' }).click();
    // Stop after the call but before the release, so no session is recorded.
    await page.waitForTimeout((COUNT_IN - LEAD_COUNTS + 1.5) * (60_000 / (BPM + 1)));
    await page.getByRole('button', { name: 'Stop practice' }).click();
    const picked = await page.evaluate(() => window.__speech.map((u) => u.text));
    check(
      'only a hand-picked call is spoken',
      picked.length === 1 && ['three', 'five', 'seven'].includes(picked[0]),
      picked.map((t) => `"${t}"`).join(', ') || 'none',
    );
    await page.screenshot({ path: path.join(outDir, 'calls.png'), fullPage: true });

    // 5c. Call shortcuts: Odd and All pick whole groups in one tap.
    await page.getByTestId('call-shortcut-odd').click();
    check(
      'Odd picks the odd counts',
      await page.getByText('Calls: 1, 3, 5, 7, 9, 11, 13, 15').isVisible(),
    );
    check(
      'the note under the chips names the Odd shortcut',
      await page.getByText(/^Odd counts only\./).isVisible(),
    );
    await page.getByTestId('call-shortcut-all').click();
    check('All picks every call', await page.getByText('Calls: 1–16').isVisible());

    // 5c1. Say calls as rotations: the named calls only, spoken by name, saved.
    await page.getByRole('radio', { name: /Say calls as rotations/ }).click();
    await page.getByTestId('use-rotation-calls').click();
    check(
      '"Use these calls" picks the named calls (2, 2&, 3, 3&)',
      await page.getByText('Calls: 2, 2 and, 3, 3 and').isVisible(),
    );
    await page.evaluate(() => (window.__speech.length = 0));
    await page.getByRole('button', { name: 'Start practice' }).click();
    // Stop after the call but before the release, so no session is recorded.
    await page.waitForTimeout((COUNT_IN - LEAD_COUNTS + 1.5) * (60_000 / (BPM + 1)));
    await page.getByRole('button', { name: 'Stop practice' }).click();
    const named = await page.evaluate(() => window.__speech.map((u) => u.text));
    check(
      'a named call is spoken by its rotation name',
      named.length === 1 && ['single', 'double', 'triple', 'quad'].includes(named[0]),
      named.map((t) => `"${t}"`).join(', ') || 'none',
    );
    const savedNaming = await page
      .waitForFunction(
        () =>
          JSON.parse(localStorage.getItem('guardrr.settings') ?? '{}').cue?.callNaming ===
          'rotations',
        null,
        { timeout: 3000 },
      )
      .then(() => true)
      .catch(() => false);
    check('"Say calls as: Rotations" is saved', savedNaming);
    const [namedDownload] = await Promise.all([
      page.waitForEvent('download', { timeout: 5000 }),
      page.getByTestId('history-share').click(),
    ]);
    const namedCsv = fs.readFileSync(await namedDownload.path(), 'utf8').split('\r\n');
    check(
      'with rotation names the shared CSV adds "Calls by name" / "Drops by name"',
      namedCsv[0].endsWith(',Drops by call,Calls by name,Drops by name') &&
        namedCsv[1].split(',').length === 13,
      `${namedCsv[0]} | ${namedCsv[1]}`,
    );
    // 5c2. A preset saved with rotation names brings them back.
    await page.getByTestId('preset-save').click();
    await page.getByTestId('preset-name').fill('Named drill');
    await page.getByTestId('preset-save-confirm').click();
    check(
      'a preset saved with rotation names says so',
      await page
        .getByText(/said as rotations · \d+ BPM to start$/)
        .isVisible()
        .catch(() => false),
    );
    await page.getByRole('radio', { name: /Say calls as counts/ }).click();
    await page.getByRole('radio', { name: 'Quick 8', exact: true }).click();
    await page.getByRole('radio', { name: 'Named drill, your preset' }).click();
    check(
      'applying it says calls as rotations again',
      (await page
        .getByRole('radio', { name: /Say calls as rotations/ })
        .getAttribute('aria-checked')) === 'true',
    );
    await page.getByTestId('preset-delete').click();
    // 5c2b. A preset saved with "Keep the sounds too" brings the clicks back.
    await page.getByRole('switch', { name: 'Accent count 1' }).click();
    await page.getByTestId('preset-save').click();
    await page.getByTestId('preset-name').fill('No accent drill');
    await page.getByRole('switch', { name: 'Keep the sounds too' }).click();
    await page.getByTestId('preset-save-confirm').click();
    check(
      'a preset saved with its sounds lists them',
      ((await page.getByTestId('preset-sounds').textContent()) ?? '').startsWith(
        'Sounds: No accent',
      ),
    );
    await page.getByRole('switch', { name: 'Accent count 1' }).click();
    const soundsOffer = (await page.getByTestId('preset-update').textContent()) ?? '';
    await page.getByRole('radio', { name: 'Quick 8', exact: true }).click();
    await page.getByRole('radio', { name: 'No accent drill, your preset' }).click();
    check(
      'changed sounds are offered, and applying the preset turns the accent off again',
      soundsOffer === 'Save sounds to “No accent drill”' &&
        !(await page.getByRole('switch', { name: 'Accent count 1' }).isChecked()),
      soundsOffer,
    );
    await page.getByRole('switch', { name: 'Accent count 1' }).click();
    await page.getByTestId('preset-delete').click();
    // 5c3. Fives & sixes (rifle / sabre): two more names after the quad, saved.
    await page.getByRole('switch', { name: 'Fives & sixes' }).click();
    await page.getByTestId('use-rotation-calls').click();
    check(
      'Fives & sixes add 4 and 4& to the named calls',
      await page.getByText('Calls: 2, 2 and, 3, 3 and, 4, 4 and').isVisible(),
    );
    const savedFives = await page
      .waitForFunction(
        () => {
          const map = JSON.parse(localStorage.getItem('guardrr.settings') ?? '{}').cue?.rotationMap;
          return map?.fives === 4 && map?.sixes === 4.5;
        },
        null,
        { timeout: 3000 },
      )
      .then(() => true)
      .catch(() => false);
    check('Fives & sixes are saved with the rotation map', savedFives);
    await page.getByRole('switch', { name: 'Fives & sixes' }).click();
    await page.getByRole('radio', { name: /Say calls as counts/ }).click();
    await page.getByRole('switch', { name: 'Include "and" calls (e.g. "2 and")' }).click();
    await page.getByTestId('call-shortcut-all').click();
    check('back to counts and every call', await page.getByText('Calls: 1–16').isVisible());

    // 5c2. Count-off patterns: a straight "1 2 3 4" over the count-in, then the call.
    await page.getByRole('switch', { name: /Speak the count-off/ }).click();
    await page.getByRole('radio', { name: 'Straight count: 1 to 8' }).click();
    check(
      'the straight count-off is summarized as 1 2 3 4',
      await page.getByText('Speak the count-off (1 2 3 4, then the call)').isVisible(),
    );
    await page.evaluate(() => (window.__speech.length = 0));
    await page.getByRole('button', { name: 'Start practice' }).click();
    // Stop after the call but before the release, so no session is recorded.
    await page.waitForTimeout((COUNT_IN - LEAD_COUNTS + 1.5) * (60_000 / (BPM + 1)));
    await page.getByRole('button', { name: 'Stop practice' }).click();
    const countedOff = await page.evaluate(() => window.__speech.map((u) => u.text));
    check(
      'the straight count-off speaks one, two, three, four before the call',
      countedOff.slice(0, 4).join(' ') === 'one two three four' && countedOff.length === 5,
      countedOff.map((t) => `"${t}"`).join(', ') || 'none',
    );
    // "Ready, and": two words on the counts just before the call.
    await page.getByRole('radio', { name: /^Ready, and/ }).click();
    check(
      '"Ready, and" is summarized in words',
      await page.getByText('Speak the count-off ("ready, and", then the call)').isVisible(),
    );
    await page.evaluate(() => (window.__speech.length = 0));
    await page.getByRole('button', { name: 'Start practice' }).click();
    await page.waitForTimeout((COUNT_IN - LEAD_COUNTS + 1.5) * (60_000 / (BPM + 1)));
    await page.getByRole('button', { name: 'Stop practice' }).click();
    const readied = await page.evaluate(() => window.__speech.map((u) => u.text));
    check(
      '"Ready, and" speaks ready, and, then the call',
      readied.slice(0, 2).join(' ') === 'ready and' && readied.length === 3,
      readied.map((t) => `"${t}"`).join(', ') || 'none',
    );
    const savedReady = await page
      .waitForFunction(
        () =>
          JSON.parse(localStorage.getItem('guardrr.settings') ?? '{}').cue?.countOffPattern ===
          'ready',
        null,
        { timeout: 3000 },
      )
      .then(() => true)
      .catch(() => false);
    check('"Ready, and" is saved', savedReady);
    // "Your words": the performer's own cue, one word per count, just before the call.
    await page.getByRole('radio', { name: /^Your words/ }).click();
    const wordsField = page.getByTestId('count-off-words');
    await wordsField.fill('Hit it!');
    check(
      'your words are summarized as typed, cleaned up',
      await page.getByText('Speak the count-off ("hit, it", then the call)').isVisible(),
    );
    check(
      'the note says which counts your words land on',
      (await page.getByTestId('count-off-words-note').textContent()) ===
        // 16-count phrase: the call is on 16 - lead + 1, so two words on the two counts before it.
        `Spoken on counts ${16 - LEAD_COUNTS - 1}–${16 - LEAD_COUNTS}, one word per count, then the call.`,
      await page.getByTestId('count-off-words-note').textContent(),
    );
    await page.evaluate(() => (window.__speech.length = 0));
    await page.getByRole('button', { name: 'Start practice' }).click();
    await page.waitForTimeout((COUNT_IN - LEAD_COUNTS + 1.5) * (60_000 / (BPM + 1)));
    await page.getByRole('button', { name: 'Stop practice' }).click();
    const ownWords = await page.evaluate(() => window.__speech.map((u) => u.text));
    check(
      'your words are spoken, then the call',
      ownWords.slice(0, 2).join(' ') === 'hit it' && ownWords.length === 3,
      ownWords.map((t) => `"${t}"`).join(', ') || 'none',
    );
    const savedWords = await page
      .waitForFunction(
        () =>
          JSON.parse(localStorage.getItem('guardrr.settings') ?? '{}').cue?.countOffWords?.join(
            ' ',
          ) === 'hit it',
        null,
        { timeout: 3000 },
      )
      .then(() => true)
      .catch(() => false);
    check('your words are saved', savedWords);
    // A lone "-" holds a count; "+" joins two words said on one count.
    await wordsField.fill('go - and+a');
    check(
      'a held count shows as a dash and joined words as said',
      await page.getByText('Speak the count-off ("go, –, and a", then the call)').isVisible(),
    );
    check(
      'the note names the held count',
      (await page.getByTestId('count-off-words-note').textContent()) ===
        `Spoken on counts ${16 - LEAD_COUNTS - 2}–${16 - LEAD_COUNTS}, count ${16 - LEAD_COUNTS - 1} held, then the call.`,
      await page.getByTestId('count-off-words-note').textContent(),
    );
    await page.evaluate(() => (window.__speech.length = 0));
    await page.getByRole('button', { name: 'Start practice' }).click();
    await page.waitForTimeout((COUNT_IN - LEAD_COUNTS + 1.5) * (60_000 / (BPM + 1)));
    await page.getByRole('button', { name: 'Stop practice' }).click();
    const heldWords = await page.evaluate(() => window.__speech.map((u) => u.text));
    check(
      'the held count is silent and joined words are said together',
      heldWords.slice(0, 2).join(' | ') === 'go | and a' && heldWords.length === 3,
      heldWords.map((t) => `"${t}"`).join(', ') || 'none',
    );
    await wordsField.fill('one two three four five six seven eight');
    check(
      'too many words are flagged under the field',
      /^8 words but only \d+ counts? before the call/.test(
        (await page.getByTestId('count-off-words-note').textContent()) ?? '',
      ),
      await page.getByTestId('count-off-words-note').textContent(),
    );
    await wordsField.fill('hit it');
    await page.getByRole('radio', { name: 'Prep count: 5 6, 5 6 7 8' }).click();
    await page.getByRole('switch', { name: /Speak the count-off/ }).click();
    check(
      'the count-off pattern chips hide when the count-off is off',
      (await page.getByTestId('count-off-pattern').count()) === 0,
    );

    // 5c3. Call buzz: the switch and its style are saved with the other sound options.
    const callBuzz = page.getByRole('switch', { name: 'Buzz with the call' });
    await callBuzz.click();
    const savedBuzz = await page
      .waitForFunction(
        () =>
          JSON.parse(localStorage.getItem('guardrr.settings') ?? '{}').cue?.callHaptics === true,
        null,
        { timeout: 3000 },
      )
      .then(() => true)
      .catch(() => false);
    check('the call buzz switch is saved', savedBuzz);
    await page.getByRole('radio', { name: /^Buzz the number/ }).click();
    const savedStyle = await page
      .waitForFunction(
        () =>
          JSON.parse(localStorage.getItem('guardrr.settings') ?? '{}').cue?.callHapticStyle ===
          'count',
        null,
        { timeout: 3000 },
      )
      .then(() => true)
      .catch(() => false);
    check('"Buzz the number" is saved', savedStyle);
    const buzzNote = (await page.getByTestId('call-buzz-note').textContent()) ?? '';
    check(
      '"Buzz the number" says which calls are too long to tap out',
      /over 8 counts get the double buzz/.test(buzzNote),
      buzzNote,
    );
    await page.getByRole('radio', { name: /^Taps in fours/ }).click();
    const savedGrouped = await page
      .waitForFunction(
        () =>
          JSON.parse(localStorage.getItem('guardrr.settings') ?? '{}').cue?.callHapticStyle ===
          'grouped',
        null,
        { timeout: 3000 },
      )
      .then(() => true)
      .catch(() => false);
    check('"Taps in fours" is saved', savedGrouped);
    const groupedNote = (await page.getByTestId('call-buzz-note').textContent()) ?? '';
    check(
      '"Taps in fours" explains the groups and its 12-count limit',
      /four taps, a pause, then three/.test(groupedNote) && !/over 8 counts/.test(groupedNote),
      groupedNote,
    );
    const feel = page.getByTestId('feel-call-buzz');
    const feelLabel = (await feel.textContent()) ?? '';
    check(
      'the "Feel it" button names the longest call that taps out in fours',
      /^Feel an? \d+( and)?$/.test(feelLabel),
      feelLabel,
    );
    await feel.click();
    await page.getByRole('radio', { name: 'Feel a 3', exact: true }).click();
    const pickedLabel = (await page.getByTestId('feel-call-buzz').textContent()) ?? '';
    check(
      'tapping a call under "Call to feel" picks it for the button',
      pickedLabel === 'Feel a 3',
      pickedLabel,
    );
    await page.getByRole('radio', { name: /^Double buzz/ }).click();
    check(
      'the double buzz has no "Call to feel" chips (it feels the same for every call)',
      (await page.getByTestId('feel-call-picker').count()) === 0,
    );
    check(
      'the double buzz can be felt too',
      ((await page.getByTestId('feel-call-buzz').textContent()) ?? '') === 'Feel the buzz',
    );
    check(
      'the double buzz needs no note',
      (await page.getByTestId('call-buzz-note').count()) === 0,
    );
    await callBuzz.click();
    check(
      'the call buzz chips hide when the buzz is off',
      (await page.getByTestId('call-buzz-style').count()) === 0,
    );

    // 5c4. Appearance: Dark overrides the (light) browser, survives a reload,
    // and System follows the browser again.
    const pageBackground = () =>
      page.getByTestId('settings-page').evaluate((el) => getComputedStyle(el).backgroundColor);
    const LIGHT_BG = 'rgb(255, 255, 255)';
    const DARK_BG = 'rgb(13, 17, 23)';
    check('the theme follows the light browser by default', (await pageBackground()) === LIGHT_BG);
    check(
      'Appearance says it follows the phone',
      (await page.getByTestId('appearance-note').textContent()) ===
        'Following the phone: light right now.',
    );
    await page.getByRole('radio', { name: 'Always dark' }).click();
    check('Appearance → Dark turns the app dark', (await pageBackground()) === DARK_BG);
    const savedDark = await page
      .waitForFunction(
        () => JSON.parse(localStorage.getItem('guardrr.settings') ?? '{}').appearance === 'dark',
        null,
        { timeout: 3000 },
      )
      .then(() => true)
      .catch(() => false);
    check('the chosen appearance is saved', savedDark);
    await page.reload();
    await page.getByRole('button', { name: 'Start practice' }).waitFor();
    await page
      .waitForFunction(
        (bg) =>
          getComputedStyle(document.querySelector('[data-testid="settings-page"]'))
            .backgroundColor === bg,
        DARK_BG,
        { timeout: 3000 },
      )
      .catch(() => {});
    check('Dark survives a reload', (await pageBackground()) === DARK_BG);
    await page.getByTestId('go-to-settings').click();
    await page.getByRole('radio', { name: "Match the phone's appearance" }).click();
    check('Appearance → System follows the browser again', (await pageBackground()) === LIGHT_BG);

    // 5c'. Practice display: Big makes the count much larger, and is saved.
    const countFontSize = () =>
      page.getByTestId('display-count').evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    const normalCount = await countFontSize();
    await page.getByRole('radio', { name: 'Big practice display, for across the floor' }).click();
    const bigCount = await countFontSize();
    check(
      'Practice display → Big about doubles the count',
      normalCount === 120 && bigCount >= 240,
      `${normalCount}px → ${bigCount}px`,
    );
    const savedBig = await page
      .waitForFunction(
        () => JSON.parse(localStorage.getItem('guardrr.settings') ?? '{}').displaySize === 'big',
        null,
        { timeout: 3000 },
      )
      .then(() => true)
      .catch(() => false);
    check('the practice display size is saved', savedBig);
    await page.getByRole('radio', { name: 'Normal practice display' }).click();
    check('Practice display → Normal restores the count', (await countFontSize()) === 120);

    // 5d. History filters: with an older hand-tuned session added, chips narrow
    // the totals and rows to one preset.
    await page.evaluate(() => {
      const stored = JSON.parse(localStorage.getItem('guardrr.history'));
      stored.sessions.push({
        startedAt: Date.now() - 3 * 86_400_000,
        durationMs: 90_000,
        bpm: 100,
        phraseLength: 8,
        tosses: 3,
        drops: 0,
        timesCalled: { 2: 3 },
        timesDropped: {},
      });
      localStorage.setItem('guardrr.history', JSON.stringify(stored));
    });
    await page.reload();
    await page.getByRole('button', { name: 'Start practice' }).waitFor();
    const filterChip = (key) => page.getByTestId(`history-filter-${key}`);
    check(
      'History offers All / Standard 16 / No preset filters',
      (await filterChip('all').getAttribute('aria-checked')) === 'true' &&
        (await filterChip('preset:Standard 16').isVisible()) &&
        (await filterChip('none').isVisible()) &&
        (await page.getByText(/^2 sessions · 4 tosses/).isVisible()),
    );
    await filterChip('none').click();
    check(
      'the No preset filter shows only the hand-tuned session',
      (await page.getByText(/^1 session · 3 tosses/).isVisible()) &&
        (await page.getByText('100 BPM · 8 counts').isVisible()) &&
        !(await historyRow.isVisible()),
    );
    await filterChip('preset:Standard 16').click();
    check(
      'the Standard 16 filter shows only its session',
      (await page.getByText(/^1 session · 1 toss · 0% caught/).isVisible()) &&
        (await historyRow.isVisible()) &&
        !(await page.getByText('100 BPM · 8 counts').isVisible()),
    );
    const [filtered] = await Promise.all([
      page.waitForEvent('download', { timeout: 5000 }),
      page.getByTestId('history-share').click(),
    ]);
    const filteredCsv = fs
      .readFileSync(await filtered.path(), 'utf8')
      .trim()
      .split('\r\n');
    check(
      'Share with a filter sends only the filtered sessions',
      filteredCsv.length === 2 && filteredCsv[1].includes(',Standard 16,'),
      `${filteredCsv.length - 1} row(s)`,
    );
    await page.reload();
    await page.getByRole('button', { name: 'Start practice' }).waitFor();
    check(
      'the chosen History filter survives a reload',
      (await filterChip('preset:Standard 16').getAttribute('aria-checked')) === 'true' &&
        (await page.getByText(/^1 session · 1 toss · 0% caught/).isVisible()),
    );
    await filterChip('all').click();

    // 5d1. Tempo filter: the two sessions differ in tempo and phrase, so tempo chips show.
    const tempoChip = (key) => page.getByTestId(`history-tempo-${key}`);
    check(
      'History offers tempo chips when sessions differ in tempo',
      (await tempoChip('all').getAttribute('aria-checked')) === 'true' &&
        (await tempoChip('tempo:100/8').isVisible()) &&
        (await tempoChip('tempo:120/16').isVisible()),
    );
    await tempoChip('tempo:100/8').click();
    check(
      'the 100 BPM chip shows only the 100 BPM session',
      (await page.getByText(/^1 session · 3 tosses/).isVisible()) &&
        !(await historyRow.isVisible()),
    );
    await page.reload();
    await page.getByRole('button', { name: 'Start practice' }).waitFor();
    check(
      'the chosen tempo filter survives a reload',
      (await tempoChip('tempo:100/8').getAttribute('aria-checked')) === 'true' &&
        (await page.getByText(/^1 session · 3 tosses/).isVisible()),
    );
    await filterChip('preset:Standard 16').click();
    check(
      'a preset with one tempo hides the tempo chips',
      !(await tempoChip('all').isVisible()) &&
        (await page.getByText(/^1 session · 1 toss · 0% caught/).isVisible()),
    );
    await filterChip('all').click();
    await tempoChip('all').click();

    // 5d1a. Close tempos share a chip: a session nudged to 102 BPM joins the 100 BPM one.
    await page.evaluate(() => {
      const stored = JSON.parse(localStorage.getItem('guardrr.history'));
      const slow = stored.sessions.find((r) => r.bpm === 100);
      stored.sessions.push({ ...slow, startedAt: slow.startedAt - 86_400_000, bpm: 102 });
      localStorage.setItem('guardrr.history', JSON.stringify(stored));
    });
    await page.reload();
    await page.getByRole('button', { name: 'Start practice' }).waitFor();
    const groupChip = tempoChip('tempo:100-102/8');
    const groupLabel = (await groupChip.textContent().catch(() => '')) ?? '';
    check(
      'tempos a few BPM apart share one chip ("100–102 BPM")',
      /^100–102 BPM · 8/.test(groupLabel) && !(await tempoChip('tempo:100/8').isVisible()),
      groupLabel,
    );
    await groupChip.click();
    check(
      'the grouped chip shows both sessions',
      await page.getByText(/^2 sessions · 6 tosses/).isVisible(),
    );
    await tempoChip('all').click();
    await page.evaluate(() => {
      const stored = JSON.parse(localStorage.getItem('guardrr.history'));
      stored.sessions = stored.sessions.filter((r) => r.bpm !== 102);
      localStorage.setItem('guardrr.history', JSON.stringify(stored));
    });
    await page.reload();
    await page.getByRole('button', { name: 'Start practice' }).waitFor();

    // 5d1b. Tapping a call under "Dropped most" lists its sessions, even without a trend yet.
    const droppedOnce = await page.evaluate(() => {
      const stored = JSON.parse(localStorage.getItem('guardrr.history'));
      return Object.keys(stored.sessions.find((r) => r.drops > 0).timesDropped)[0];
    });
    await page.getByTestId(`history-hardest-${droppedOnce}`).click();
    const hardestDetail = page.getByTestId('history-call-detail');
    const hardestText = (await hardestDetail.textContent().catch(() => '')) ?? '';
    check(
      'tapping a call under Dropped most lists its sessions',
      /every session/.test(hardestText) &&
        /\d+ sessions? · \d+ toss(es)? · \d+% caught/.test(hardestText),
      hardestText.slice(0, 120) || 'no detail',
    );
    await page.getByTestId(`history-hardest-${droppedOnce}`).click();
    check('a second tap on the call hides its sessions', !(await hardestDetail.isVisible()));

    // 5d2. Catch-rate trend: the dropped call practiced again, cleanly, reads "getting better".
    const historyBefore = await page.evaluate(() => {
      const json = localStorage.getItem('guardrr.history');
      const stored = JSON.parse(json);
      const dropped = stored.sessions.find((r) => r.drops > 0);
      const droppedCall = Object.keys(dropped.timesDropped)[0];
      // Only the dropped session and the clean one below may have this call: the older
      // hand-tuned session (5d) is a 2, and the random call dropped can be a 2 as well.
      // (History is restored right after this check.)
      stored.sessions = stored.sessions.filter(
        (r) => r === dropped || !(r.timesCalled[droppedCall] > 0),
      );
      stored.sessions.unshift({
        startedAt: Date.now(),
        durationMs: 60_000,
        bpm: 120,
        phraseLength: 16,
        tosses: 4,
        drops: 0,
        timesCalled: { [droppedCall]: 4 },
        timesDropped: {},
      });
      localStorage.setItem('guardrr.history', JSON.stringify(stored));
      return json;
    });
    await page.reload();
    await page.getByRole('button', { name: 'Start practice' }).waitFor();
    const trendRow = page.getByLabel(/: caught 0%, then 100%, over 2 sessions: getting better$/);
    check(
      'History shows the catch-rate trend of a dropped call',
      (await trendRow.count()) === 1 && (await page.getByText('0% → 100%').isVisible()),
      await page
        .getByTestId('history-trends')
        .textContent()
        .catch(() => 'no trends'),
    );
    await trendRow.click();
    const detailPanel = page.getByTestId('history-call-detail');
    const detailText = (await detailPanel.textContent().catch(() => '')) ?? '';
    check(
      'tapping a trend lists every session of that call',
      /2 sessions · \d+ toss(es)? · \d+% caught/.test(detailText) &&
        /\d+ of \d+100%/.test(detailText) &&
        /0 of \d+0%/.test(detailText),
      detailText.slice(0, 120),
    );
    await page.getByTestId('history-call-detail-close').click();
    check('Close hides the sessions of the call', !(await detailPanel.isVisible()));
    await page.evaluate((json) => localStorage.setItem('guardrr.history', json), historyBefore);
    await page.reload();
    await page.getByRole('button', { name: 'Start practice' }).waitFor();

    // 5e. History: delete a session, undo it, then clear all (asks first) and reload.
    await page.getByTestId('history-edit').click();
    await page.getByRole('button', { name: /^Delete session Today/ }).click();
    check(
      'deleting a session offers Undo',
      (await page.getByText(/^Deleted Today/).isVisible()) && !(await historyRow.isVisible()),
    );
    await page.getByTestId('history-undo').click();
    check('Undo puts the session back', await historyRow.isVisible());
    await page.getByTestId('history-clear').click();
    await page.getByTestId('history-clear-confirm').click();
    check('Clear all empties History', await page.getByText('No sessions saved.').isVisible());
    await page.getByTestId('history-edit').click();
    await page.waitForTimeout(500);
    await page.reload();
    await page.getByRole('button', { name: 'Start practice' }).waitFor();
    check(
      'cleared History stays cleared after a reload',
      (await page.getByText('History', { exact: true }).count()) === 0,
    );

    // 5f. Presets of your own: save, name clash, survive a reload, reorder, delete with Undo.
    const mine = page.getByRole('radio', { name: 'Full range, your preset' });
    await page.getByTestId('preset-save').click();
    await page.getByTestId('preset-name').fill('Full range');
    await page.getByTestId('preset-save-confirm').click();
    check(
      'saving a preset adds it, selected',
      (await mine.isVisible()) && (await mine.getAttribute('aria-checked')) === 'true',
    );
    await page.getByRole('radio', { name: 'Standard 16' }).click();
    await page.getByTestId('call-shortcut-odd').click();
    await page.getByTestId('preset-save').click();
    await page.getByTestId('preset-name').fill('standard 16');
    await page.getByTestId('preset-save-confirm').click();
    check(
      'a preset name already in use is refused',
      await page.getByText('A preset already has that name.').isVisible(),
    );
    await page.getByRole('button', { name: 'Cancel' }).click();
    await page.waitForTimeout(1500);
    await page.reload();
    await page.getByRole('button', { name: 'Start practice' }).waitFor();
    await mine.click();
    check(
      'a saved preset survives a reload and applies its calls',
      await page.getByText('Calls: 1–16').isVisible(),
    );
    // Rename it, then write a new tempo and new calls back to it.
    const renamed = page.getByRole('radio', { name: 'Everything, your preset' });
    await page.getByTestId('preset-rename').click();
    await page.getByTestId('preset-name').fill('Everything');
    await page.getByTestId('preset-save-confirm').click();
    check(
      'renaming a preset keeps it selected',
      (await renamed.getAttribute('aria-checked')) === 'true' && (await mine.count()) === 0,
    );
    await page.getByRole('button', { name: 'BPM plus 1' }).click();
    const update = page.getByTestId('preset-update');
    const tempoOffer = (await update.textContent()) ?? '';
    await update.click();
    check(
      'a new tempo can be saved to the preset',
      /^Save \d+ BPM to “Everything”$/.test(tempoOffer) && (await update.count()) === 0,
      tempoOffer,
    );
    await page.getByTestId('call-shortcut-odd').click();
    const settingsOffer = (await update.textContent()) ?? '';
    await update.click();
    check(
      'changed calls can be written back to the preset',
      settingsOffer === 'Update “Everything”' &&
        (await renamed.getAttribute('aria-checked')) === 'true',
      settingsOffer,
    );
    await page.waitForTimeout(500);
    await page.reload();
    await page.getByRole('button', { name: 'Start practice' }).waitFor();
    await page.getByRole('radio', { name: 'Standard 16' }).click();
    await renamed.click();
    check(
      'the rename and the update survive a reload',
      await page.getByText(/^Odd calls 1–15 · 16 counts/).isVisible(),
    );
    await page.getByTestId('preset-rename').click();
    await page.getByTestId('preset-name').fill('Full range');
    await page.getByTestId('preset-save-confirm').click();
    await page.getByTestId('preset-delete').click();
    check(
      'deleting a preset offers Undo',
      (await page.getByText('Deleted “Full range”').isVisible()) && (await mine.count()) === 0,
    );
    await page.getByTestId('preset-undo').click();
    check('Undo puts the preset back', await mine.isVisible());
    // Move it after a second preset of your own; the order survives a reload.
    await page.getByRole('radio', { name: 'Standard 16' }).click();
    await page.getByTestId('call-shortcut-even').click();
    await page.getByTestId('preset-save').click();
    await page.getByTestId('preset-name').fill('Evens');
    await page.getByTestId('preset-save-confirm').click();
    await mine.click();
    check(
      'the first of your presets can only move later',
      (await page.getByTestId('preset-move-later').isVisible()) &&
        (await page.getByTestId('preset-move-earlier').count()) === 0,
    );
    await page.getByTestId('preset-move-later').click();
    const yours = page.getByRole('radio', { name: /, your preset$/ });
    await page.waitForTimeout(1500);
    await page.reload();
    await page.getByRole('button', { name: 'Start practice' }).waitFor();
    const order = await yours.evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
    check(
      'moving a preset later reorders the chips, after a reload too',
      order.join(' | ') === 'Evens, your preset | Full range, your preset' &&
        (await page.getByTestId('preset-move-earlier').isVisible()),
      order.join(' | '),
    );
    await page.getByTestId('preset-delete').click();
    await page.waitForTimeout(500);
    await page.reload();
    await page.getByRole('button', { name: 'Start practice' }).waitFor();
    check('a deleted preset stays deleted after a reload', (await mine.count()) === 0);

    // 5g. Change the phrase length while practicing: the toss in the air finishes its
    // 16-count phrase, then 8-count phrases follow without pressing Stop.
    const live = await browser.newContext({
      viewport: { width: 390, height: 844 },
      permissions: ['camera'],
    });
    await live.addInitScript(instrument);
    const livePage = await live.newPage();
    livePage.on('pageerror', (e) => errors.push(`pageerror (live): ${e.message}`));
    await livePage.goto(base);
    await livePage.getByTestId('go-to-settings').click();
    await livePage.getByRole('radio', { name: 'Standard 16' }).click();
    await livePage.getByTestId('go-to-practice').click();
    await livePage.getByRole('button', { name: 'Start practice' }).click();
    await livePage.waitForTimeout(5.5 * MS_PER_COUNT); // count-in click 6
    await livePage.getByTestId('go-to-settings').click();
    await livePage
      .getByRole('radiogroup', { name: 'Counts per phrase' })
      .getByRole('radio', { name: '8 counts', exact: true })
      .click();
    // The note updates on the render after the tap: wait for it (up to a count)
    // rather than reading it straight away, which raced the re-render.
    const noteEl = livePage.getByTestId('live-settings-note');
    await livePage
      .waitForFunction(
        () =>
          /toss \d/.test(
            document.querySelector('[data-testid="live-settings-note"]')?.textContent ?? '',
          ),
        null,
        { timeout: MS_PER_COUNT },
      )
      .catch(() => {});
    const liveNote = await noteEl.textContent();
    check(
      'changing the phrase while practicing says which toss it starts with',
      liveNote === 'Your changes start with toss 2.',
      `"${liveNote}"`,
    );
    await livePage.screenshot({ path: path.join(outDir, 'live-change.png'), fullPage: true });
    // Releases: click 9 (toss 1, 16 counts), then 25 (toss 2) and 33 (toss 3, 8 counts).
    const waitStart = Date.now();
    // Right after toss 2 is released (and before it can be caught), Drop marks toss 1.
    const dropTargetText = await livePage
      .waitForFunction(
        () => document.querySelector('[data-testid="drop-target"]')?.textContent || null,
        null,
        { timeout: 22 * MS_PER_COUNT, polling: 'raf' },
      )
      .then((h) => h.jsonValue())
      .catch(() => null);
    check(
      'right after a release, Drop marks the toss before it',
      /^toss 1 · /.test(dropTargetText ?? ''),
      `"${dropTargetText}"`,
    );
    // A voice can be picked while practicing (no sample: the next call is spoken with it).
    const voiceNote = (await livePage.getByTestId('voice-note').textContent()) ?? '';
    await livePage.getByTestId('voice-picker').click();
    const voiceListOpen = await livePage
      .getByRole('radiogroup', { name: 'Voices' })
      .isVisible()
      .catch(() => false);
    check(
      'while practicing, the voice list opens and says the next call uses the pick',
      voiceListOpen && /next call/.test(voiceNote),
      `list open: ${voiceListOpen}, note "${voiceNote}"`,
    );
    await livePage.getByTestId('voice-picker').click();
    await livePage.waitForTimeout(Math.max(0, 29 * MS_PER_COUNT - (Date.now() - waitStart)));
    const liveClicks = (await livePage.evaluate(() => window.__plays)).filter(
      (p) => p.kind !== 'and',
    );
    const accents = liveClicks.flatMap((p, i) => (p.kind === 'accent' ? [i + 1] : []));
    check(
      'new phrase length starts at the next free toss (releases on clicks 9, 25, 33)',
      accents.join(',') === '9,25,33',
      `accents on clicks ${accents.join(', ')}`,
    );
    check(
      'the metronome kept going through the change',
      liveClicks.length >= 34,
      `${liveClicks.length} clicks`,
    );
    await livePage.getByTestId('go-to-practice').click();
    await livePage.getByRole('button', { name: 'Stop practice' }).click();
    // History keeps each drill of the session: toss 1 on Standard 16, the rest on 8 counts.
    const liveSaved = await livePage
      .waitForFunction(
        () => {
          const raw = localStorage.getItem('guardrr.history');
          const session = raw && JSON.parse(raw).sessions[0];
          return session && session.parts ? session : null;
        },
        null,
        { timeout: 3000 },
      )
      .then((h) => h.jsonValue())
      .catch(() => null);
    const liveParts = liveSaved?.parts ?? [];
    check(
      'a session that changed its phrase length is saved as two parts',
      liveParts.length === 2 &&
        liveParts[0].preset === 'Standard 16' &&
        liveParts[0].phraseLength === 16 &&
        liveParts[0].tosses === 1 &&
        liveParts[1].phraseLength === 8 &&
        liveParts[0].tosses + liveParts[1].tosses === liveSaved.tosses,
      JSON.stringify(liveParts.map((p) => [p.preset ?? null, p.phraseLength, p.tosses])),
    );
    await livePage.getByTestId('go-to-settings').click();
    check(
      'the History row names the change ("Standard 16 → 120 BPM · 8")',
      await livePage
        .getByText('Standard 16 → 120 BPM · 8', { exact: true })
        .isVisible()
        .catch(() => false),
    );
    // Share (no filter): the mixed session is two CSV rows, one per drill, numbered in "Part".
    const [partsDownload] = await Promise.all([
      livePage.waitForEvent('download', { timeout: 5000 }),
      livePage.getByTestId('history-share').click(),
    ]);
    const partsCsv = fs.readFileSync(await partsDownload.path(), 'utf8').split('\r\n');
    const partRows = partsCsv.filter((row) => / of 2$/.test(row));
    check(
      'the shared CSV has a row per drill of the mixed session ("1 of 2", "2 of 2")',
      partsCsv[0].endsWith(',Part') &&
        partRows.length === 2 &&
        /,Standard 16,\d+,16,[\d.]+,1,/.test(partRows[0]) &&
        partRows[0].endsWith(',1 of 2') &&
        /,,120,8,/.test(partRows[1]) &&
        partRows[1].endsWith(',2 of 2'),
      `${partsCsv[0]} | ${partRows.join(' | ')}`,
    );
    await livePage.getByTestId('history-filter-preset:Standard 16').click();
    check(
      'the Standard 16 filter keeps only that drill’s toss',
      await livePage
        .getByText(/^1 session · 1 toss\b/)
        .isVisible()
        .catch(() => false),
    );
    // Under that filter, Delete takes out only the Standard 16 part (with Undo).
    await livePage.getByTestId('history-edit').click();
    check(
      'editing a filtered mixed session says ✕ deletes only the part shown',
      await livePage
        .getByTestId('history-part-note')
        .isVisible()
        .catch(() => false),
    );
    const storedFirst = () =>
      livePage.evaluate(() => {
        const raw = localStorage.getItem('guardrr.history');
        return raw ? JSON.parse(raw).sessions[0] : null;
      });
    if (liveSaved) await livePage.getByTestId(`history-delete-${liveSaved.startedAt}`).click();
    await livePage.waitForTimeout(300);
    const trimmed = await storedFirst();
    const undoText = (await livePage.getByTestId('history-undo').getAttribute('aria-label')) ?? '';
    check(
      'deleting the filtered part keeps the rest of the session',
      trimmed?.startedAt === liveSaved?.startedAt &&
        !trimmed?.parts &&
        trimmed?.phraseLength === 8 &&
        trimmed?.preset === undefined &&
        trimmed?.tosses === liveSaved.tosses - 1 &&
        /^Undo: Deleted Standard 16 · 120 BPM from /.test(undoText),
      `${JSON.stringify(trimmed && [trimmed.phraseLength, trimmed.tosses, trimmed.parts])}, "${undoText}"`,
    );
    await livePage.getByTestId('history-undo').click();
    await livePage.waitForTimeout(300);
    const restored = await storedFirst();
    check(
      'Undo brings the deleted part back',
      restored?.parts?.length === 2 && restored.tosses === liveSaved?.tosses,
      JSON.stringify(restored?.parts?.map((p) => [p.phraseLength, p.tosses])),
    );
    // Under the filter there's one red link: "Clear all history" waits for the filter to come off.
    check(
      'under a filter "Clear all history" gives way to a hint',
      !(await livePage.getByTestId('history-clear').isVisible()) &&
        (await livePage.getByTestId('history-clear-hint').isVisible()),
    );
    // "Delete these 1" under the same filter does the same, after asking.
    await livePage.getByTestId('history-delete-shown').click();
    const shownNote = (await livePage.getByTestId('history-delete-shown-note').textContent()) ?? '';
    await livePage.getByTestId('history-delete-shown-confirm').click();
    await livePage.waitForTimeout(300);
    const afterShown = await storedFirst();
    const shownUndo = (await livePage.getByTestId('history-undo').getAttribute('aria-label')) ?? '';
    check(
      '"Delete these N" under the filter keeps the other part, then Undo',
      /mixed sessions keep their other parts/.test(shownNote) &&
        afterShown?.startedAt === liveSaved?.startedAt &&
        !afterShown?.parts &&
        afterShown?.phraseLength === 8 &&
        /^Undo: Deleted 1 session \(Standard 16\)/.test(shownUndo),
      `"${shownNote}", ${JSON.stringify(afterShown && [afterShown.phraseLength, afterShown.parts])}, "${shownUndo}"`,
    );
    await livePage.getByTestId('history-undo').click();
    await livePage.waitForTimeout(300);
    check(
      'Undo after "Delete these N" brings the whole session back',
      (await storedFirst())?.parts?.length === 2,
    );
    await live.close();

    // 5d. "Start changes now": a live change starts after a fresh count-in, same session.
    const now = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await now.addInitScript(instrument);
    const nowPage = await now.newPage();
    nowPage.on('pageerror', (e) => errors.push(`pageerror (apply now): ${e.message}`));
    await nowPage.goto(base);
    await nowPage.getByTestId('go-to-settings').click();
    await nowPage.getByRole('radio', { name: 'Standard 16' }).click();
    await nowPage.getByTestId('go-to-practice').click();
    await nowPage.getByRole('button', { name: 'Start practice' }).click();
    await nowPage.waitForTimeout((COUNT_IN + 2.5) * MS_PER_COUNT); // toss 1 in the air
    await nowPage.getByTestId('go-to-settings').click();
    await nowPage
      .getByRole('radiogroup', { name: 'Counts per phrase' })
      .getByRole('radio', { name: '8 counts', exact: true })
      .click();
    const applyNowButton = nowPage.getByTestId('apply-now');
    await applyNowButton.waitFor({ timeout: MS_PER_COUNT }).catch(() => {});
    const applyNowLabel = (await applyNowButton.count())
      ? await applyNowButton.getAttribute('aria-label')
      : null;
    check(
      'a live change that waits longer than a count-in offers "Start changes now"',
      applyNowLabel === 'Start your changes now: count-in of 8, then toss 2',
      `"${applyNowLabel}"`,
    );
    await nowPage.screenshot({ path: path.join(outDir, 'apply-now.png'), fullPage: true });
    const appliedFrom = (await nowPage.evaluate(() => window.__plays)).length;
    if (applyNowLabel) await applyNowButton.click();
    check('starting the changes hides the offer', (await applyNowButton.count()) === 0);
    await nowPage.waitForTimeout((COUNT_IN + 8 + 1.5) * MS_PER_COUNT);
    const appliedCounts = (await nowPage.evaluate(() => window.__plays))
      .slice(appliedFrom)
      .filter((p) => p.kind !== 'and');
    const appliedAccents = appliedCounts.flatMap((p, i) => (p.kind === 'accent' ? [i + 1] : []));
    check(
      'the new 8-count phrase starts right after a count-in (releases on clicks 9, 17)',
      // (A count-in as long as the phrase starts on its count 1, so click 1 may be accented too.)
      appliedAccents
        .filter((c) => c > 1)
        .slice(0, 2)
        .join(',') === '9,17',
      `accents on clicks ${appliedAccents.join(', ')}`,
    );
    await nowPage.getByTestId('go-to-practice').click();
    await nowPage.getByRole('button', { name: 'Stop practice' }).click();
    await nowPage.getByTestId('go-to-settings').click();
    const nowTotals = nowPage.getByLabel(/^\d+ sessions?, \d+ toss(es)?/);
    const nowTotalsText = (await nowTotals.count())
      ? await nowTotals.first().getAttribute('aria-label')
      : null;
    check(
      'starting changes now keeps one History entry (1 session, 3 tosses)',
      /^1 session, 3 tosses/.test(nowTotalsText ?? ''),
      `"${nowTotalsText}"`,
    );
    // Catch streaks: three tosses, none dropped (the last may still be in the air at Stop).
    const nowStreak = nowPage.getByTestId('stats-streak');
    const nowStreakText = (await nowStreak.count()) ? await nowStreak.textContent() : null;
    check(
      'the stats card shows the catch streak (Streak 2 or 3)',
      /^Streak [23]$/.test(nowStreakText ?? ''),
      `"${nowStreakText}"`,
    );
    const bestStreak = nowPage.getByTestId('history-best-streak');
    const bestStreakText = (await bestStreak.count()) ? await bestStreak.textContent() : null;
    check(
      'History names the best streak, saved with the session',
      new RegExp(`^Best streak: ${nowStreakText?.slice(7)} in a row · Today `).test(
        bestStreakText ?? '',
      ),
      `"${bestStreakText}"`,
    );
    await now.close();

    // 5d'. Show my streak: without a goal, the practice page counts catches in a row.
    const streakCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await streakCtx.addInitScript(instrument);
    const streakPage = await streakCtx.newPage();
    streakPage.on('pageerror', (e) => errors.push(`pageerror (show streak): ${e.message}`));
    await streakPage.goto(base);
    await streakPage.getByTestId('go-to-settings').click();
    await streakPage
      .getByRole('radiogroup', { name: 'Counts per phrase' })
      .getByRole('radio', { name: '8 counts', exact: true })
      .click();
    await streakPage.getByRole('switch', { name: 'Show my streak while practicing' }).click();
    await streakPage.getByTestId('go-to-practice').click();
    const streakOnly = streakPage.getByTestId('goal-progress');
    const streakBefore = await streakOnly.textContent();
    await streakPage.getByRole('button', { name: 'Start practice' }).click();
    const streakCounted = await streakPage
      .getByText('1 in a row', { exact: true })
      .waitFor({ timeout: 15_000 })
      .then(() => true)
      .catch(() => false);
    check(
      'Show my streak counts catches in a row without a goal',
      streakBefore === 'Streak: 0 in a row' && streakCounted,
      `"${streakBefore}"`,
    );
    await streakPage.getByRole('button', { name: 'Stop practice' }).click();
    await streakPage.waitForTimeout(600); // settings are saved shortly after a change
    await streakPage.reload();
    const streakKept = await streakPage
      .getByTestId('goal-progress')
      .textContent({ timeout: 5000 })
      .catch(() => null);
    check('Show my streak is kept after a reload', streakKept === 'Streak: 0 in a row');
    await streakCtx.close();

    // 5d''. Streak goal: three in a row, then stop, say it, and keep going.
    const goalCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await goalCtx.addInitScript(instrument);
    const goalPage = await goalCtx.newPage();
    goalPage.on('pageerror', (e) => errors.push(`pageerror (goal): ${e.message}`));
    await goalPage.goto(base);
    await goalPage.getByTestId('go-to-settings').click();
    await goalPage
      .getByRole('radiogroup', { name: 'Counts per phrase' })
      .getByRole('radio', { name: '8 counts', exact: true })
      .click();
    await goalPage.getByRole('radio', { name: '3 caught in a row' }).click();
    await goalPage.getByRole('switch', { name: 'Stop when I get there' }).click();
    const goalNote = await goalPage.getByTestId('streak-goal-note').textContent();
    check(
      'a streak goal says what it will do',
      /^Stops at 3 in a row and says “three in a row”/.test(goalNote ?? ''),
      `"${goalNote}"`,
    );
    await goalPage.getByTestId('go-to-practice').click();
    const goalLine = goalPage.getByTestId('goal-progress');
    check(
      'the practice page shows the goal before Start',
      (await goalLine.textContent()) === 'Goal: 3 in a row',
    );
    await goalPage.getByRole('button', { name: 'Start practice' }).click();
    const oneCaught = await goalPage
      .getByText('1 of 3 in a row', { exact: true })
      .waitFor({ timeout: 15_000 })
      .then(() => true)
      .catch(() => false);
    check('the practice page counts towards the goal', oneCaught);
    await goalPage
      .getByTestId('interrupted-note')
      .waitFor({ timeout: 20_000 })
      .catch(() => {});
    const goalStopped = (await goalPage.getByTestId('interrupted-note').count())
      ? await goalPage.getByTestId('interrupted-note').textContent()
      : null;
    check(
      'practice stops at three in a row',
      /^3 in a row! Goal reached after 3 tosses/.test(goalStopped ?? '') &&
        (await goalPage.getByRole('button', { name: 'Start practice' }).isVisible()),
      `"${goalStopped}"`,
    );
    const goalSaid = await goalPage.evaluate(() => window.__speech.at(-1)?.text);
    check('the voice says the goal', goalSaid === 'three in a row', `"${goalSaid}"`);
    await goalPage.screenshot({ path: path.join(outDir, 'streak-goal.png'), fullPage: true });
    // On its side the note must not cover the camera button or push Start / settings off.
    await goalPage.setViewportSize({ width: 844, height: 390 });
    await goalPage.waitForTimeout(300);
    const box = (locator) => locator.boundingBox();
    const noteBox = await box(goalPage.getByTestId('interrupted-note'));
    const goalStartBox = await box(goalPage.getByRole('button', { name: 'Start practice' }));
    const linkBox = await box(goalPage.getByTestId('go-to-settings'));
    check(
      'on its side the stopped note leaves the buttons alone',
      Boolean(
        noteBox &&
        goalStartBox &&
        linkBox &&
        noteBox.x + noteBox.width <= goalStartBox.x &&
        linkBox.y + linkBox.height <= 390,
      ),
      JSON.stringify({ note: noteBox, start: goalStartBox, link: linkBox }),
    );
    await goalPage.setViewportSize({ width: 390, height: 844 });
    await goalPage.getByTestId('resume-practice').click();
    await goalPage.waitForTimeout(MS_PER_COUNT);
    check(
      '"Keep going" plays on in the same session',
      (await goalPage.getByRole('button', { name: 'Stop practice' }).isVisible()) &&
        (await goalPage.getByTestId('interrupted-note').count()) === 0,
    );
    await goalPage.getByRole('button', { name: 'Stop practice' }).click();

    // History marks the session that got there.
    await goalPage.getByTestId('go-to-settings').click();
    await goalPage.waitForTimeout(600);
    const goalsLine = await goalPage.getByTestId('history-goals').textContent();
    const goalRow = await goalPage.getByTestId(/^history-goal-/).allTextContents();
    check(
      'History shows the streak goal was reached',
      goalsLine === 'Streak goal reached in 1 of 1 session' &&
        goalRow.length === 1 &&
        goalRow[0] === '✓ 3 in a row',
      JSON.stringify({ goalsLine, goalRow }),
    );
    // Share: the CSV says the session's best streak, its goal and that it was reached.
    const [goalDownload] = await Promise.all([
      goalPage.waitForEvent('download', { timeout: 5000 }),
      goalPage.getByTestId('history-share').click(),
    ]);
    const goalCsv = fs.readFileSync(await goalDownload.path(), 'utf8').split('\r\n');
    const goalHeader = goalCsv[0].split(',');
    const goalCells = goalCsv[1].split(',');
    const goalCell = (name) => goalCells[goalHeader.indexOf(name)];
    check(
      'the shared CSV has Best streak, Streak goal and Goal reached ("3", "yes")',
      Number(goalCell('Best streak')) >= 3 &&
        goalCell('Streak goal') === '3' &&
        goalCell('Goal reached') === 'yes' &&
        goalCells.length === goalHeader.length,
      `${goalCsv[0]} | ${goalCsv[1]}`,
    );

    // A preset of your own keeps the goal: off, reload, and the preset sets it again.
    const goalRadio = (name) => goalPage.getByRole('radio', { name, exact: true });
    await goalPage.getByTestId('call-shortcut-odd').click();
    await goalPage.getByTestId('preset-save').click();
    await goalPage.getByTestId('preset-name').fill('Threes');
    await goalPage.getByRole('switch', { name: 'Keep the goal too' }).click();
    await goalPage.getByTestId('preset-save-confirm').click();
    const keptGoal = await goalPage.getByTestId('preset-goal').textContent();
    await goalRadio('No streak goal').click();
    const goalOffer = await goalPage.getByTestId('preset-update').textContent();
    check(
      'a preset keeps its streak goal and offers to save another',
      keptGoal === 'Goal: 3 in a row, then stop' && goalOffer === 'Save goal to “Threes”',
      JSON.stringify({ keptGoal, goalOffer }),
    );
    await goalRadio('Quick 8').click();
    await goalPage.waitForTimeout(600); // settings are saved shortly after a change
    await goalPage.reload();
    await goalPage.getByTestId('go-to-settings').click();
    const goalOff = await goalRadio('No streak goal').getAttribute('aria-checked');
    await goalRadio('Threes, your preset').click();
    check(
      'applying the preset after a reload sets its goal',
      goalOff === 'true' &&
        (await goalRadio('3 caught in a row').getAttribute('aria-checked')) === 'true' &&
        (await goalPage.getByRole('switch', { name: 'Stop when I get there' }).isChecked()),
    );
    // The toss set is kept with the goal: save a set of 20 to the preset, turn
    // the set off, and applying the preset brings it back.
    const setRadio = (name) => goalRadio(name).getAttribute('aria-checked');
    await goalRadio('20 tosses, then stop').click();
    const setOffer = await goalPage.getByTestId('preset-update').textContent();
    await goalPage.getByTestId('preset-update').click();
    const keptSet = await goalPage.getByTestId('preset-goal').textContent();
    await goalRadio('No set, practice until Stop').click();
    await goalRadio('Threes, your preset').click();
    check(
      'a preset keeps its toss set with the goal and sets it when applied',
      setOffer === 'Save goal to “Threes”' &&
        keptSet === 'Goal: 3 in a row, then stop · set of 20' &&
        (await setRadio('20 tosses, then stop')) === 'true',
      JSON.stringify({ setOffer, keptSet }),
    );
    await goalPage.getByTestId('preset-keep-goal').click();
    check(
      'a preset can stop keeping its goal',
      (await goalPage.getByTestId('preset-goal').count()) === 0 &&
        (await goalRadio('3 caught in a row').getAttribute('aria-checked')) === 'true',
    );
    await goalCtx.close();

    // 5d'''''. A set of 10 tosses: counted through, then practice stops by
    // itself and says "done", with no call for an eleventh toss. The page clock
    // fast-forwards through the set.
    const setCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await setCtx.addInitScript(instrument);
    const setPage = await setCtx.newPage();
    setPage.on('pageerror', (e) => errors.push(`pageerror (set): ${e.message}`));
    await setPage.clock.install();
    await setPage.goto(base);
    await setPage.getByTestId('go-to-settings').click();
    await setPage
      .getByRole('radiogroup', { name: 'Counts per phrase' })
      .getByRole('radio', { name: '8 counts', exact: true })
      .click();
    await setPage.getByRole('radio', { name: '10 tosses, then stop' }).click();
    const setNote = await setPage.getByTestId('toss-set-note').textContent();
    check(
      'a toss set says how long it takes',
      /^Stops after the 10th toss's phrase: about \d+:\d\d at \d+ BPM\.$/.test(setNote ?? ''),
      `"${setNote}"`,
    );
    await setPage.getByTestId('go-to-practice').click();
    await setPage.getByRole('button', { name: 'Start practice' }).click();
    const setCounting = await setPage
      .getByText('Toss 1 of 10', { exact: true })
      .waitFor({ timeout: 15_000 })
      .then(() => true)
      .catch(() => false);
    check('the practice page counts through the set', setCounting);
    await setPage.clock.runFor(60_000);
    await setPage
      .getByTestId('interrupted-note')
      .waitFor({ timeout: 15_000 })
      .catch(() => {});
    const setDone = (await setPage.getByTestId('interrupted-note').count())
      ? await setPage.getByTestId('interrupted-note').textContent()
      : null;
    const setSpeech = await setPage.evaluate(() => window.__speech.map((s) => s.text));
    const setCalls = setSpeech.filter((t) => NUMBER_WORDS.test(t));
    check(
      'practice stops by itself after the set, says "done", and calls no eleventh toss',
      /^Set done: 10 tosses, 10 caught/.test(setDone ?? '') &&
        setSpeech.at(-1) === 'done' &&
        setCalls.length === 10 &&
        (await setPage.getByRole('button', { name: 'Start practice' }).isVisible()) &&
        (await setPage.getByTestId('resume-practice').count()) === 0,
      JSON.stringify({ setDone, last: setSpeech.at(-1), calls: setCalls.length }),
    );
    // History keeps the set, finished.
    await setPage.getByTestId('go-to-settings').click();
    const setsLine = (await setPage.getByTestId('history-sets').count())
      ? await setPage.getByTestId('history-sets').textContent()
      : null;
    const storedSet = await setPage.evaluate(
      () => JSON.parse(localStorage.getItem('guardrr.history') ?? '{}').sessions?.[0]?.set,
    );
    check(
      'History marks the finished set',
      setsLine === 'Set finished in 1 of 1 session' &&
        storedSet === 10 &&
        (await setPage.getByText('✓ Set of 10', { exact: true }).count()) === 1,
      `"${setsLine}", stored ${storedSet}`,
    );
    // Rest between sets: the break counts down, "next set" ten seconds before,
    // then the next set starts by itself.
    await setPage
      .getByRole('radio', {
        name: '30 seconds rest, then the next set starts by itself',
        exact: true,
      })
      .click();
    const restNote = await setPage.getByTestId('set-rest-note').textContent();
    await setPage.getByTestId('go-to-practice').click();
    await setPage.getByRole('button', { name: 'Start practice' }).click();
    // The 8-count set takes about 34 s at 155 BPM.
    await setPage.clock.runFor(40_000);
    await setPage
      .getByTestId('stay-stopped')
      .waitFor({ timeout: 15_000 })
      .catch(() => {});
    const resting = (await setPage.getByTestId('interrupted-note').count())
      ? await setPage.getByTestId('interrupted-note').textContent()
      : null;
    await setPage.clock.runFor(21_000);
    const headsUp = await setPage.evaluate(() =>
      window.__speech.map((s) => s.text).filter((t) => t === 'next set'),
    );
    await setPage.clock.runFor(10_000);
    const nextSetStarted = await setPage
      .getByRole('button', { name: 'Stop practice' })
      .waitFor({ timeout: 15_000 })
      .then(() => true)
      .catch(() => false);
    check(
      'a rest between sets counts down, says "next set", then starts the next set',
      /^After a set, a 0:30 break/.test(restNote ?? '') &&
        /Next set in 0:[12]\d\.$/.test(resting ?? '') &&
        headsUp.length === 1 &&
        nextSetStarted,
      JSON.stringify({ restNote, resting, headsUp: headsUp.length, nextSetStarted }),
    );
    if (nextSetStarted) await setPage.getByRole('button', { name: 'Stop practice' }).click();
    // A round of 2 sets: "Set 1 of 2 done", the break, then "all sets done" and no rest.
    await setPage.getByTestId('go-to-settings').click();
    await setPage.getByRole('radio', { name: '2 sets, then stop', exact: true }).click();
    const countNote = await setPage.getByTestId('set-count-note').textContent();
    await setPage.getByTestId('go-to-practice').click();
    await setPage.getByRole('button', { name: 'Start practice' }).click();
    await setPage.clock.runFor(40_000);
    await setPage
      .getByTestId('stay-stopped')
      .waitFor({ timeout: 15_000 })
      .catch(() => {});
    const firstOfRound = (await setPage.getByTestId('interrupted-note').count())
      ? await setPage.getByTestId('interrupted-note').textContent()
      : null;
    await setPage.clock.runFor(31_000);
    await setPage.clock.runFor(40_000);
    await setPage
      .getByRole('button', { name: 'Start practice' })
      .waitFor({ timeout: 15_000 })
      .catch(() => {});
    const roundDone = (await setPage.getByTestId('interrupted-note').count())
      ? await setPage.getByTestId('interrupted-note').textContent()
      : null;
    const roundSpeech = await setPage.evaluate(() => window.__speech.map((s) => s.text));
    check(
      'a round of 2 sets says which set is done, then stops with "all sets done"',
      /^2 sets of 10 with 0:30 rests: about/.test(countNote ?? '') &&
        /^Set 1 of 2 done: 10 tosses/.test(firstOfRound ?? '') &&
        /^All 2 sets done: 20 tosses, \d+ caught/.test(roundDone ?? '') &&
        roundSpeech.at(-1) === 'all sets done' &&
        (await setPage.getByTestId('stay-stopped').count()) === 0,
      JSON.stringify({ countNote, firstOfRound, roundDone, last: roundSpeech.at(-1) }),
    );
    // History marks which set of the round each session was (newest first).
    await setPage.getByTestId('go-to-settings').click();
    const roundRows = await setPage.getByTestId(/^history-set-/).allTextContents();
    check(
      'History marks the sets of the round "Set 2 of 2" and "Set 1 of 2"',
      roundRows[0] === '✓ Set 2 of 2' && roundRows[1] === '✓ Set 1 of 2',
      JSON.stringify(roundRows),
    );
    const roundsLine = await setPage.getByTestId('history-rounds').textContent();
    check(
      'History counts the round as done: "All sets done in 1 of 1 round"',
      roundsLine === 'All sets done in 1 of 1 round',
      roundsLine,
    );
    // Building up to tempo over the round: the first set slower, the last at the saved tempo.
    await setPage.getByRole('radio', { name: '5 BPM faster each set', exact: false }).click();
    const buildNote = await setPage.getByTestId('tempo-build-note').textContent();
    await setPage.getByTestId('go-to-practice').click();
    const buildTitle = await setPage
      .getByText(/ BPM · /)
      .first()
      .textContent();
    await setPage.getByRole('button', { name: 'Start practice' }).click();
    await setPage.clock.runFor(8_000);
    await setPage.getByRole('button', { name: 'Stop practice' }).click();
    await setPage.getByTestId('go-to-settings').click();
    const builtRow = (await setPage.getByText(/^150 BPM · /).count())
      ? await setPage
          .getByText(/^150 BPM · /)
          .first()
          .textContent()
      : null;
    check(
      'a round that builds up to tempo plays set 1 at 150 of 155 BPM and History keeps it',
      buildNote === 'Sets at 150 and 155 BPM: the last set is at your tempo.' &&
        /^150 → 155 BPM · /.test(buildTitle ?? '') &&
        /150 BPM/.test(builtRow ?? ''),
      JSON.stringify({ buildNote, buildTitle, builtRow }),
    );
    // A preset kept with its goal keeps the build-up too: turn it off, apply, back to +5.
    await setPage.getByTestId('preset-save').click();
    await setPage.getByTestId('preset-name').fill('Build');
    await setPage.getByRole('switch', { name: 'Keep the goal too' }).click();
    await setPage.getByTestId('preset-save-confirm').click();
    const keptBuild = await setPage.getByTestId('preset-goal').textContent();
    const buildRadio = (name) => setPage.getByRole('radio', { name, exact: false });
    await buildRadio('Off, every set at the same tempo').click();
    const buildOffer = await setPage.getByTestId('preset-update').textContent();
    await setPage.getByRole('radio', { name: 'Quick 8', exact: true }).click();
    await setPage.getByRole('radio', { name: 'Build, your preset', exact: true }).click();
    check(
      'a preset keeps the build-up to tempo with its round and sets it again',
      /2 sets of 10, 0:30 rests, \+5 BPM each$/.test(keptBuild ?? '') &&
        buildOffer === 'Save goal to “Build”' &&
        (await buildRadio('5 BPM faster each set').getAttribute('aria-checked')) === 'true',
      JSON.stringify({ keptBuild, buildOffer }),
    );
    await setCtx.close();

    // 5d'''. "Call the ones I drop more often": a drop marked while practicing
    // brings that call up more often; saved with the settings.
    const focusCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await focusCtx.addInitScript(instrument);
    const focusPage = await focusCtx.newPage();
    focusPage.on('pageerror', (e) => errors.push(`pageerror (call focus): ${e.message}`));
    await focusPage.goto(base);
    await focusPage.getByTestId('go-to-settings').click();
    const focusSwitch = focusPage.getByRole('switch', { name: 'Call the ones I drop more often' });
    const focusNote = focusPage.getByTestId('call-focus-note');
    const focusOff = !(await focusSwitch.isChecked()) && (await focusNote.count()) === 0;
    await focusSwitch.click();
    const noDrops = await focusNote.textContent();
    check(
      'calling dropped calls more often is off by default, and asks for drops when on',
      focusOff && /^No drops marked around 155 BPM yet/.test(noDrops ?? ''),
      `"${noDrops}"`,
    );
    await focusPage.getByTestId('go-to-practice').click();
    await focusPage.getByRole('button', { name: 'Start practice' }).click();
    await focusPage.getByRole('button', { name: 'Drop', exact: true }).click({ timeout: 15_000 });
    const droppedCall = await focusPage.evaluate(() => window.__speech[0]?.text);
    await focusPage.getByRole('button', { name: 'Stop practice' }).click();
    await focusPage.waitForTimeout(600);
    await focusPage.reload();
    await focusPage.getByTestId('go-to-settings').click();
    await focusNote.waitFor({ timeout: 5000 }).catch(() => {});
    await focusPage.waitForTimeout(300);
    const afterDrop = (await focusNote.count()) ? await focusNote.textContent() : null;
    const digits = { three: '3', four: '4', five: '5' };
    const expected = (droppedCall ?? '').replace(/^\w+/, (w) => digits[w] ?? w);
    check(
      'a dropped call comes up more often, also after a reload',
      (await focusSwitch.isChecked()) &&
        afterDrop === `More often now: ${expected} (2×). From your recent drops around 155 BPM.`,
      `"${afterDrop}" after dropping "${droppedCall}"`,
    );
    // That session is marked in History (and stays marked after a reload).
    const focusRow = (await focusPage.getByTestId('history-focus').count())
      ? await focusPage.getByTestId('history-focus').textContent()
      : null;
    const storedFocus = await focusPage.evaluate(
      () => JSON.parse(localStorage.getItem('guardrr.history') ?? '{}').sessions?.[0]?.focusDropped,
    );
    check(
      'History marks the session where dropped calls came up more often',
      focusRow === 'Dropped calls more often in 1 of 1 session' &&
        storedFocus === true &&
        (await focusPage.getByText('Drops called more', { exact: true }).count()) === 1,
      `"${focusRow}", stored ${storedFocus}`,
    );
    await focusCtx.close();

    // 5d'. Show the "and": the "&" lights up beside the count and the countdown goes in halves.
    const ands = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await ands.addInitScript(instrument);
    const andsPage = await ands.newPage();
    andsPage.on('pageerror', (e) => errors.push(`pageerror (show ands): ${e.message}`));
    await andsPage.goto(base);
    await andsPage.getByTestId('go-to-settings').click();
    await andsPage.getByRole('switch', { name: 'Show the "and"' }).click();
    const savedAnds = await andsPage
      .waitForFunction(
        () => JSON.parse(localStorage.getItem('guardrr.settings') ?? '{}').showAnds === true,
        null,
        { timeout: 3000 },
      )
      .then(() => true)
      .catch(() => false);
    check('Show the "and" is saved', savedAnds);
    await andsPage.getByTestId('go-to-practice').click();
    await andsPage.getByRole('button', { name: 'Start practice' }).click();
    // A half-count countdown lasts one tick, so poll every frame (waitFor polls slower).
    const halfCountdown = await andsPage
      .waitForFunction(
        () =>
          [...document.querySelectorAll('div')].some((d) => /^\d*½ to catch$/.test(d.textContent)),
        null,
        { polling: 'raf', timeout: (COUNT_IN + 6) * MS_PER_COUNT },
      )
      .then(() => true)
      .catch(() => false);
    check('with Show the "and", the countdown goes in halves', halfCountdown);
    // Sample the "&" for a few counts: it is shown on some ticks and hidden on others.
    const andOpacities = new Set();
    // And the ring in the phrase strip: one ring on an "and", none on a count.
    const stripRings = new Set();
    for (let i = 0; i < 12; i++) {
      stripRings.add(
        await andsPage.evaluate(
          () => document.querySelectorAll('[data-testid="phrase-strip-and"]').length,
        ),
      );
      andOpacities.add(
        await andsPage
          .getByTestId('display-and')
          .evaluate((el) => getComputedStyle(el).opacity)
          .catch(() => 'missing'),
      );
      await andsPage.waitForTimeout(MS_PER_COUNT / 4);
    }
    check(
      'the "&" beside the count lights on the "and"s only',
      andOpacities.has('1') && andOpacities.has('0'),
      [...andOpacities].join(', '),
    );
    check(
      'the current strip dot is a ring on the "and"s only',
      stripRings.has(0) && stripRings.has(1) && stripRings.size === 2,
      [...stripRings].join(', '),
    );
    await andsPage.getByRole('button', { name: 'Stop practice' }).click();
    await ands.close();

    // 5d''. Hold the screen: Start locks the screen the way it is (upright here), Stop unlocks
    // (expo-screen-orientation unlocks by locking to the default: "natural" on the web).
    // Headless Chromium can't really lock, so record the calls the app makes. It reports the
    // (landscape) monitor's orientation, so the app goes by the tall window: "portrait".
    const hold = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await hold.addInitScript(instrument);
    await hold.addInitScript(() => {
      window.__orientationCalls = [];
      if (screen.orientation) {
        screen.orientation.lock = async (type) => {
          window.__orientationCalls.push(`lock ${type}`);
        };
        screen.orientation.unlock = () => {
          window.__orientationCalls.push('unlock');
        };
      }
    });
    const holdPage = await hold.newPage();
    holdPage.on('pageerror', (e) => errors.push(`pageerror (hold screen): ${e.message}`));
    await holdPage.goto(base);
    await holdPage.getByTestId('go-to-settings').click();
    await holdPage.getByRole('switch', { name: 'Hold the screen while practicing' }).click();
    const savedHold = await holdPage
      .waitForFunction(
        () => JSON.parse(localStorage.getItem('guardrr.settings') ?? '{}').holdScreen === true,
        null,
        { timeout: 3000 },
      )
      .then(() => true)
      .catch(() => false);
    check('Hold the screen is saved', savedHold);
    await holdPage.getByTestId('go-to-practice').click();
    await holdPage.getByRole('button', { name: 'Start practice' }).click();
    const lockCalls = await holdPage
      .waitForFunction(() => window.__orientationCalls.length > 0, null, { timeout: 3000 })
      .then(() => holdPage.evaluate(() => window.__orientationCalls.join(', ')))
      .catch(() => '');
    check('Start holds the screen upright', lockCalls === 'lock portrait', `"${lockCalls}"`);
    await holdPage.getByRole('button', { name: 'Stop practice' }).click();
    const unlockCalls = await holdPage
      .waitForFunction(() => window.__orientationCalls.length > 1, null, { timeout: 3000 })
      .then(() => holdPage.evaluate(() => window.__orientationCalls.join(', ')))
      .catch(() => '');
    check(
      'Stop lets the screen turn again',
      unlockCalls === 'lock portrait, lock natural',
      `"${unlockCalls}"`,
    );
    await hold.close();

    // 5e. Leaving the screen stops the session and says so (timers pause in the background).
    const away = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await away.addInitScript(instrument);
    const awayPage = await away.newPage();
    awayPage.on('pageerror', (e) => errors.push(`pageerror (away): ${e.message}`));
    await awayPage.goto(base);
    await awayPage.getByTestId('go-to-settings').click();
    await awayPage.getByRole('radio', { name: 'Standard 16' }).click();
    await awayPage.getByTestId('go-to-practice').click();
    await awayPage.getByRole('button', { name: 'Start practice' }).click();
    await awayPage.waitForTimeout((COUNT_IN + 2.5) * MS_PER_COUNT); // just past the first release
    const setVisibility = (state) =>
      awayPage.evaluate((v) => {
        Object.defineProperty(document, 'visibilityState', { value: v, configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
      }, state);
    await setVisibility('hidden');
    const awayStoppedAt = (await awayPage.evaluate(() => window.__plays)).length;
    await awayPage.waitForTimeout(3 * MS_PER_COUNT);
    check(
      'going to the background stops the metronome',
      (await awayPage.evaluate(() => window.__plays)).length === awayStoppedAt,
    );
    await setVisibility('visible');
    const awayNote = awayPage.getByTestId('interrupted-note');
    const awayNoteText = (await awayNote.isVisible()) ? await awayNote.textContent() : null;
    check(
      'coming back shows Start and why it stopped',
      (await awayPage.getByRole('button', { name: 'Start practice' }).isVisible()) &&
        /^Stopped when Guardrr left the screen, after 1 toss \(0:0\d\)\. It's saved in History\./.test(
          awayNoteText ?? '',
        ),
      `"${awayNoteText}"`,
    );
    await awayPage.screenshot({ path: path.join(outDir, 'left-the-screen.png'), fullPage: true });
    const resumeButton = awayPage.getByTestId('resume-practice');
    check(
      'coming back offers Resume at the next toss',
      (await resumeButton.isVisible()) &&
        (await resumeButton.textContent()) === 'Resume · toss 2' &&
        /Resume keeps counting this session; Start begins a new one\.$/.test(awayNoteText ?? ''),
      `"${(await resumeButton.count()) ? await resumeButton.textContent() : 'no Resume'}"`,
    );
    // Resume: a fresh count-in, then toss 2 of the same session.
    const resumedFrom = (await awayPage.evaluate(() => window.__plays)).length;
    await resumeButton.click();
    check('Resume clears the note', (await awayNote.count()) === 0);
    await awayPage.waitForTimeout((COUNT_IN + 2.5) * MS_PER_COUNT);
    const resumedCounts = (await awayPage.evaluate(() => window.__plays))
      .slice(resumedFrom)
      .filter((p) => p.kind !== 'and');
    const resumedAccent = resumedCounts.findIndex((p) => p.kind === 'accent');
    check(
      'Resume plays a fresh count-in before the next release',
      resumedAccent === COUNT_IN,
      `first accent at click ${resumedAccent + 1}`,
    );
    await awayPage.getByRole('button', { name: 'Stop practice' }).click();
    await awayPage.getByTestId('go-to-settings').click();
    const awayTotals = awayPage.getByLabel(/^\d+ sessions?, \d+ toss(es)?/);
    const awayTotalsText = (await awayTotals.count())
      ? await awayTotals.first().getAttribute('aria-label')
      : null;
    check(
      'a resumed session stays one History entry (1 session, 2 tosses)',
      /^1 session, 2 tosses/.test(awayTotalsText ?? ''),
      `"${awayTotalsText}"`,
    );
    await awayPage.getByTestId('go-to-practice').click();
    // Leaving again, then Start: a new session, and the note goes away.
    await awayPage.getByRole('button', { name: 'Start practice' }).click();
    await awayPage.waitForTimeout((COUNT_IN + 2.5) * MS_PER_COUNT);
    await setVisibility('hidden');
    await setVisibility('visible');
    await awayPage.getByRole('button', { name: 'Start practice' }).click();
    check('Start clears the note', (await awayNote.count()) === 0);
    await awayPage.waitForTimeout((COUNT_IN + 2.5) * MS_PER_COUNT);
    // 5f. A plain Stop can be undone for two minutes: Resume, same session (so 3
    // sessions so far — resumed, left the screen, this one — not 4).
    await awayPage.getByRole('button', { name: 'Stop practice' }).click();
    const stopNoteText = (await awayNote.isVisible()) ? await awayNote.textContent() : null;
    check(
      'a plain Stop offers Resume for two minutes',
      /^Stopped after 1 toss \(0:0\d\), saved in History\. Resume within 2 minutes keeps counting this session; Start begins a new one\.$/.test(
        stopNoteText ?? '',
      ) && (await resumeButton.textContent()) === 'Resume · toss 2',
      `"${stopNoteText}"`,
    );
    await awayPage.screenshot({ path: path.join(outDir, 'stopped-resume.png'), fullPage: true });
    await resumeButton.click();
    await awayPage.waitForTimeout((COUNT_IN + 2.5) * MS_PER_COUNT);
    await awayPage.getByRole('button', { name: 'Stop practice' }).click();
    await awayPage.getByTestId('go-to-settings').click();
    const stopTotalsText = (await awayTotals.count())
      ? await awayTotals.first().getAttribute('aria-label')
      : null;
    check(
      'Resume after Stop keeps one History entry (3 sessions, 5 tosses)',
      /^3 sessions, 5 tosses/.test(stopTotalsText ?? ''),
      `"${stopTotalsText}"`,
    );
    // The two resumed sessions say so in History; the one left without Resume doesn't.
    const resumedRows = await awayPage
      .locator('[data-testid^="history-resumed-"]')
      .allTextContents();
    check(
      'History marks the two resumed sessions "Resumed · N s away"',
      resumedRows.length === 2 && resumedRows.every((t) => /^Resumed · \d+ s away$/.test(t)),
      JSON.stringify(resumedRows),
    );
    await away.close();

    // 6. Dark theme renders.
    const dark = await browser.newContext({
      colorScheme: 'dark',
      viewport: { width: 390, height: 844 },
    });
    await dark.addInitScript(instrument);
    const darkPage = await dark.newPage();
    darkPage.on('pageerror', (e) => errors.push(`pageerror (dark): ${e.message}`));
    await darkPage.goto(base);
    await darkPage.getByRole('button', { name: 'Start practice' }).waitFor();
    const bg = await darkPage.evaluate(() => {
      let el = document.querySelector('[aria-label="Start practice"]');
      while (el) {
        const c = getComputedStyle(el).backgroundColor;
        if (el.getAttribute('aria-label') !== 'Start practice' && c !== 'rgba(0, 0, 0, 0)')
          return c;
        el = el.parentElement;
      }
      return '';
    });
    check('dark theme background', bg === 'rgb(13, 17, 23)', bg);
    await darkPage.screenshot({ path: path.join(outDir, 'dark.png'), fullPage: true });

    // 7. A call that can't be said before the release is flagged (Quads 155, 1 count early).
    await darkPage.getByTestId('go-to-settings').click();
    await darkPage.waitForTimeout(600);
    for (let i = 0; i < 3; i++) {
      await darkPage.getByRole('button', { name: /^Call \d before release .* minus 1$/ }).click();
    }
    const tooLong = darkPage.getByLabel(/^Warning: “three and” takes about/);
    check(
      'a call too long for one lead count is flagged',
      await tooLong
        .waitFor({ timeout: 5_000 })
        .then(() => true)
        .catch(() => false),
    );
    await darkPage.getByRole('radio', { name: 'Faster speech' }).click();
    check(
      'the Faster voice clears the spoken-call warning',
      await tooLong
        .waitFor({ state: 'detached', timeout: 5_000 })
        .then(() => true)
        .catch(() => false),
    );

    // 8. The voice list on a phone with many voices: novelty voices tucked away, search.
    const voiceCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await voiceCtx.addInitScript(instrument);
    await voiceCtx.addInitScript(() => {
      const names = [
        ['Samantha', 'voice.compact.en-US'],
        ['Ava', 'voice.enhanced.en-US'],
        ['Evan', 'voice.compact.en-US'],
        ['Zoe', 'voice.premium.en-US'],
        ['Daniel', 'voice.compact.en-GB'],
        ['Karen', 'voice.compact.en-AU'],
        ['Moira', 'voice.compact.en-IE'],
        ['Rishi', 'voice.compact.en-IN'],
        ['Bubbles', 'speech.synthesis.voice'],
        ['Zarvox', 'speech.synthesis.voice'],
      ];
      const list = names.map(([name, kind]) => ({
        name,
        lang: kind.split('.').pop().startsWith('en-') ? kind.split('.').pop() : 'en-US',
        voiceURI: `com.apple.${kind}.${name}`,
        localService: true,
        default: false,
      }));
      window.speechSynthesis.getVoices = () => list;
    });
    const voicePage = await voiceCtx.newPage();
    voicePage.on('pageerror', (e) => errors.push(`pageerror (voices): ${e.message}`));
    await voicePage.goto(base);
    await voicePage.getByRole('button', { name: 'Start practice' }).waitFor();
    await voicePage.getByTestId('go-to-settings').click();
    await voicePage.waitForTimeout(600);
    await voicePage.getByTestId('voice-picker').click();
    const voiceRadios = voicePage.getByRole('radiogroup', { name: 'Voices' }).getByRole('radio');
    const toggle = voicePage.getByRole('button', { name: 'Show 2 novelty voices' });
    const hidden =
      (await toggle
        .waitFor({ timeout: 5_000 })
        .then(() => true)
        .catch(() => false)) &&
      (await voicePage.getByRole('radio', { name: /Bubbles/ }).count()) === 0;
    check('novelty voices are tucked behind "Show 2 novelty voices"', hidden);
    await voicePage.getByLabel('Search voices').fill('bubb');
    const found = await voiceRadios.evaluateAll((els) =>
      els.map((el) => el.getAttribute('aria-label')),
    );
    check(
      'searching the voice list finds a novelty voice',
      found.length === 2 && /Bubbles/.test(found[1]),
      found.join(', '),
    );

    // Calls in Spanish: the voice test, the voice list and the calls follow.
    await voicePage.getByLabel('Search voices').fill('');
    await voicePage.getByTestId('voice-picker').click();
    await voicePage.getByRole('radio', { name: 'Spanish' }).click();
    await voicePage.evaluate(() => (window.__speech.length = 0));
    await voicePage.getByRole('button', { name: 'Test voice' }).click();
    const tested = await voicePage.evaluate(() => window.__speech.at(-1));
    check(
      'Calls in Español: Test voice says "cinco" in Spanish',
      tested?.text === 'cinco' && /^es/.test(tested?.lang ?? ''),
      JSON.stringify(tested),
    );
    await voicePage.getByTestId('voice-picker').click();
    check(
      'Calls in Español: the voice list looks for Spanish voices',
      await voicePage
        .getByText(/No other Spanish voices found/)
        .waitFor({ timeout: 5_000 })
        .then(() => true)
        .catch(() => false),
    );
    await voicePage.getByTestId('voice-picker').click();
    await voicePage.getByTestId('go-to-practice').click();
    await voicePage.waitForTimeout(600);
    await voicePage.evaluate(() => (window.__speech.length = 0));
    await voicePage.getByRole('button', { name: 'Start practice' }).click();
    await voicePage.waitForFunction(() => window.__speech.length > 0, null, { timeout: 10_000 });
    const firstCall = await voicePage.evaluate(() => window.__speech[0]);
    await voicePage.getByRole('button', { name: 'Stop practice' }).click();
    check(
      'Calls in Español: the first call is spoken in Spanish ("tres y", "cuatro" …)',
      /^(tres|cuatro|cinco)( y)?$/.test(firstCall?.text ?? '') && /^es/.test(firstCall?.lang ?? ''),
      JSON.stringify(firstCall),
    );
    await voiceCtx.close();

    // The phone on its side: count | cues side by side, the buttons beside the
    // card (not on top of it), and turning the phone keeps the same page in view.
    const sideCtx = await browser.newContext({
      viewport: { width: 844, height: 390 },
      permissions: ['camera'],
    });
    await sideCtx.addInitScript(instrument);
    const sidePage = await sideCtx.newPage();
    sidePage.on('pageerror', (e) => errors.push(`pageerror (landscape): ${e.message}`));
    await sidePage.goto(base);
    const sideStart = sidePage.getByRole('button', { name: 'Start practice' });
    await sideStart.waitFor({ timeout: 20_000 });
    const countColumn = sidePage.getByTestId('display-count-column');
    check('landscape puts the count and the cues side by side', await countColumn.isVisible());
    const sideCard = await sidePage.getByTestId('display-cue-column').locator('..').boundingBox();
    const sideStartBox = await sideStart.boundingBox();
    const fits =
      sideCard &&
      sideStartBox &&
      sideCard.y >= 0 &&
      sideCard.y + sideCard.height <= 390 &&
      sideCard.x + sideCard.width <= 844;
    const apart = sideCard && sideStartBox && sideStartBox.x >= sideCard.x + sideCard.width;
    check(
      'landscape card fits the screen, with Start beside it',
      Boolean(fits && apart),
      JSON.stringify({ card: sideCard, start: sideStartBox }),
    );
    await sidePage.getByTestId('go-to-settings').click();
    await sidePage.waitForTimeout(600);
    await sidePage.setViewportSize({ width: 390, height: 844 });
    await sidePage.waitForTimeout(400);
    const back = await sidePage.getByTestId('go-to-practice').boundingBox();
    check(
      'turning the phone upright keeps the settings page in view',
      Boolean(back && back.x >= 0 && back.x < 390),
      JSON.stringify(back),
    );
    await sidePage.getByTestId('go-to-practice').click();
    await sidePage.waitForTimeout(600);
    check(
      'upright again, the display stacks in one column',
      (await sidePage.getByTestId('display-count-column').count()) === 0,
    );
    await sideCtx.close();

    // A phone with a Dynamic Island (insets faked: Chromium reports none). The
    // web safe-area provider measures a hidden element padded with
    // env(safe-area-inset-*); a stylesheet overrides that padding.
    const islandCtx = await browser.newContext({ viewport: { width: 393, height: 852 } });
    await islandCtx.addInitScript(instrument);
    await islandCtx.addInitScript(() => {
      const add = () => {
        const style = document.createElement('style');
        style.id = 'fake-insets';
        style.textContent = 'div[style*="safe-area-inset"] { padding: 59px 0 34px 0 !important; }';
        document.documentElement.appendChild(style);
      };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add);
      else add();
    });
    const islandPage = await islandCtx.newPage();
    islandPage.on('pageerror', (e) => errors.push(`pageerror (island): ${e.message}`));
    await islandPage.goto(base);
    await islandPage.getByRole('button', { name: 'Start practice' }).waitFor({ timeout: 20_000 });
    await islandPage.waitForTimeout(300);
    const islandTitle = await islandPage.getByText('Guardrr', { exact: true }).boundingBox();
    const islandDots = await islandPage.getByTestId('page-dots').boundingBox();
    check(
      'with a Dynamic Island the title sits below it and the page dots above the home indicator',
      Boolean(
        islandTitle &&
        islandDots &&
        islandTitle.y >= 59 &&
        islandDots.y + islandDots.height <= 852 - 34,
      ),
      JSON.stringify({ title: islandTitle, dots: islandDots }),
    );
    await islandPage.setViewportSize({ width: 852, height: 393 });
    await islandPage.evaluate(() => {
      document.getElementById('fake-insets').textContent =
        'div[style*="safe-area-inset"] { padding: 0 59px 21px 59px !important; }';
      // The provider re-reads the insets when the window changes size.
      window.dispatchEvent(new Event('resize'));
    });
    await islandPage.waitForTimeout(600);
    const islandCard = await islandPage
      .getByTestId('display-cue-column')
      .locator('..')
      .boundingBox();
    const islandStart = await islandPage
      .getByRole('button', { name: 'Start practice' })
      .boundingBox();
    check(
      'on its side the card and the buttons keep clear of the island on both sides',
      Boolean(
        islandCard &&
        islandStart &&
        islandCard.x >= 59 &&
        islandStart.x + islandStart.width <= 852 - 59,
      ),
      JSON.stringify({ card: islandCard, start: islandStart }),
    );
    await islandCtx.close();
  } catch (e) {
    check('smoke test ran to the end', false, e instanceof Error ? e.message : String(e));
  } finally {
    await browser.close();
    server.close();
  }

  check('no errors in the browser console', errors.length === 0, errors.slice(0, 5).join(' | '));
  const failed = results.filter((r) => !r.ok);
  fs.writeFileSync(
    path.join(outDir, 'smoke-report.json'),
    JSON.stringify({ passed: failed.length === 0, results }, null, 2),
  );
  console.log(`\n${results.length - failed.length}/${results.length} smoke checks passed`);
  process.exit(failed.length === 0 ? 0 : 1);
}

void main();
