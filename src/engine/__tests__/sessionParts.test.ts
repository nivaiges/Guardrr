import { CallSequence, DEFAULT_TOSS_SETTINGS } from '../announce';
import {
  MAX_SESSION_PARTS,
  SessionRecord,
  parseStoredHistory,
  serializeHistory,
  sessionParts,
  sessionRecord,
} from '../history';
import { cueForTick } from '../practice';
import { createRng } from '../random';
import {
  DrillLabel,
  EMPTY_STATS,
  SessionStats,
  StatsPart,
  recordCue,
  resumeStats,
  statsDurationMs,
  toggleDrop,
} from '../stats';

const MS_PER_TICK = 250; // 120 BPM, two ticks per count
const PHRASE = DEFAULT_TOSS_SETTINGS.phraseLength;

const SLOW: DrillLabel = { bpm: 140, phraseLength: PHRASE, preset: null };
const FAST: DrillLabel = { bpm: 155, phraseLength: PHRASE, preset: 'Quads 155' };

/**
 * Play counts with a drill label chosen per count, folding every cue into
 * the stats (the way usePracticeSession does), starting at `fromCount`.
 */
function play(
  counts: number,
  drillAt: (count: number) => DrillLabel | undefined,
  start: { stats?: SessionStats; fromCount?: number; atMs?: number } = {},
) {
  const calls = new CallSequence(DEFAULT_TOSS_SETTINGS, createRng(5));
  let stats = start.stats ?? EMPTY_STATS;
  const from = start.fromCount ?? 0;
  const t0 = start.atMs ?? 1000;
  for (let tick = from * 2; tick < (from + counts) * 2; tick++) {
    const countIndex = Math.floor(tick / 2);
    const cue = cueForTick(
      { tick, countIndex, subdivision: tick % 2 },
      DEFAULT_TOSS_SETTINGS,
      calls,
    );
    stats = recordCue(stats, cue, t0 + (tick - from * 2) * MS_PER_TICK, drillAt(countIndex));
  }
  return stats;
}

/** Counts played before toss n's release (the lead-in phrase comes first). */
const releaseOf = (toss: number) => toss * PHRASE;

describe('session parts (stats)', () => {
  it('keeps no parts when cues are not labelled', () => {
    const stats = play(PHRASE * 4, () => undefined);
    expect(stats.tosses).toBe(3);
    expect(stats.parts).toBeUndefined();
  });

  it('keeps one part for a session played as one drill', () => {
    const stats = play(PHRASE * 4, () => SLOW);
    expect(stats.parts).toHaveLength(1);
    expect(stats.parts?.[0]).toMatchObject({ ...SLOW, fromToss: 1, fromMs: 0, tosses: 3 });
    expect(stats.parts?.[0].timesCalled).toEqual(stats.timesCalled);
  });

  it('starts a new part at the first release under another drill', () => {
    // The tempo changes mid-phrase (before toss 3's release): toss 3 is the first fast one.
    const switchAt = releaseOf(3) - 5;
    const stats = play(PHRASE * 6, (c) => (c < switchAt ? SLOW : FAST));
    const parts = stats.parts as readonly StatsPart[];
    expect(parts.map((p) => [p.bpm, p.fromToss, p.tosses])).toEqual([
      [140, 1, 2],
      [155, 3, 3],
    ]);
    // The fast part began at toss 3's release: 3 phrases of counts after the first cue.
    expect(parts[1].fromMs).toBe(releaseOf(3) * 2 * MS_PER_TICK);
    expect(parts[0].tosses + parts[1].tosses).toBe(stats.tosses);
  });

  it('counts a drop in the part of the toss it marks, even after the drill changed', () => {
    let stats = play(PHRASE * 3, () => SLOW); // tosses 1 and 2, slow
    // Toss 3 is released fast; within the grace counts Drop marks toss 2 (slow).
    stats = play(1, () => FAST, { stats, fromCount: PHRASE * 3, atMs: 50_000 });
    expect(stats.tosses).toBe(3);
    stats = toggleDrop(stats);
    const [slow, fast] = stats.parts as readonly StatsPart[];
    expect(slow.drops).toBe(1);
    expect(fast.drops).toBe(0);
    expect(stats.drops).toBe(1);
    // Undo takes it back out of the same part.
    stats = toggleDrop(stats);
    expect((stats.parts as readonly StatsPart[])[0]).toMatchObject({ drops: 0, timesDropped: {} });
  });

  it('starts the part after a Resume without counting the time away', () => {
    const first = play(PHRASE * 3, () => SLOW);
    const resumed = resumeStats(first);
    // The new run has its own count-in phrase, then fast tosses; an hour later.
    const stats = play(PHRASE * 3, () => FAST, { stats: resumed, atMs: 3_600_000 });
    const [slow, fast] = stats.parts as readonly StatsPart[];
    expect(slow.tosses).toBe(2);
    expect(fast.fromToss).toBe(3);
    expect(fast.fromMs).toBe(statsDurationMs(first) + PHRASE * 2 * MS_PER_TICK);
    expect(statsDurationMs(stats)).toBeLessThan(60_000);
  });
});

describe('session parts (History record)', () => {
  const startedAt = Date.UTC(2026, 11, 8, 18);

  function mixed() {
    const switchAt = releaseOf(3) - 5;
    let stats = play(PHRASE * 6, (c) => (c < switchAt ? SLOW : FAST));
    stats = toggleDrop(stats); // the latest (fast) toss, after it was caught
    return stats;
  }

  it('saves no parts for a one-drill session', () => {
    const stats = play(PHRASE * 4, () => SLOW);
    const record = sessionRecord(stats, { startedAt, ...SLOW });
    expect(record?.parts).toBeUndefined();
  });

  it('saves each drill with its own tosses, drops and time', () => {
    const stats = mixed();
    const record = sessionRecord(stats, { startedAt, ...FAST }) as SessionRecord;
    expect(record.bpm).toBe(155);
    expect(record.parts).toEqual([
      expect.objectContaining({ bpm: 140, phraseLength: 16, tosses: 2, drops: 0 }),
      expect.objectContaining({ bpm: 155, preset: 'Quads 155', tosses: 3, drops: 1 }),
    ]);
    expect(record.parts?.[0]).not.toHaveProperty('preset');
    const time = (record.parts ?? []).reduce((t, p) => t + p.durationMs, 0);
    expect(time).toBe(record.durationMs);
  });

  it('merges a drill played twice into one part', () => {
    const parts: StatsPart[] = [
      {
        ...SLOW,
        fromToss: 1,
        fromMs: 0,
        tosses: 2,
        drops: 1,
        timesCalled: { 3: 2 },
        timesDropped: { 3: 1 },
      },
      {
        ...FAST,
        fromToss: 3,
        fromMs: 10_000,
        tosses: 1,
        drops: 0,
        timesCalled: { 4: 1 },
        timesDropped: {},
      },
      {
        ...SLOW,
        fromToss: 4,
        fromMs: 15_000,
        tosses: 1,
        drops: 0,
        timesCalled: { 5: 1 },
        timesDropped: {},
      },
    ];
    expect(sessionParts(parts, 20_000)).toEqual([
      {
        bpm: 140,
        phraseLength: 16,
        durationMs: 15_000,
        tosses: 3,
        drops: 1,
        timesCalled: { 3: 2, 5: 1 },
        timesDropped: { 3: 1 },
      },
      {
        bpm: 155,
        phraseLength: 16,
        preset: 'Quads 155',
        durationMs: 5_000,
        tosses: 1,
        drops: 0,
        timesCalled: { 4: 1 },
        timesDropped: {},
      },
    ]);
  });

  it('folds the oldest drills together past the part limit', () => {
    const parts: StatsPart[] = Array.from({ length: MAX_SESSION_PARTS + 3 }, (_, i) => ({
      bpm: 100 + i,
      phraseLength: 16,
      preset: null,
      fromToss: i + 1,
      fromMs: i * 1000,
      tosses: 1,
      drops: 0,
      timesCalled: { 3: 1 },
      timesDropped: {},
    }));
    const out = sessionParts(parts, parts.length * 1000) ?? [];
    expect(out).toHaveLength(MAX_SESSION_PARTS);
    expect(out[0]).toMatchObject({ bpm: 103, tosses: 4, durationMs: 4000 });
    expect(out.reduce((n, p) => n + p.tosses, 0)).toBe(parts.length);
  });

  it('round-trips parts through storage', () => {
    const record = sessionRecord(mixed(), { startedAt, ...FAST }) as SessionRecord;
    const [back] = parseStoredHistory(serializeHistory([record]));
    expect(back).toEqual(record);
  });

  it('drops unreadable or inconsistent parts but keeps the session', () => {
    const record = sessionRecord(mixed(), { startedAt, ...FAST }) as SessionRecord;
    const parts = record.parts ?? [];
    const variants: unknown[] = [
      [parts[0]], // one part is not a mixed session
      [parts[0], { ...parts[1], bpm: -1 }],
      [parts[0], { ...parts[1], tosses: parts[1].tosses + 1 }], // disagrees with its own calls
      [parts[0], { ...parts[1], timesCalled: {}, tosses: 0 }],
      [parts[0], parts[1], parts[1]], // adds up to more than the session
      'parts',
    ];
    for (const bad of variants) {
      const [back] = parseStoredHistory(
        serializeHistory([{ ...record, parts: bad } as SessionRecord]),
      );
      expect(back).toBeDefined();
      expect(back.tosses).toBe(record.tosses);
      expect(back.parts).toBeUndefined();
    }
  });
});
