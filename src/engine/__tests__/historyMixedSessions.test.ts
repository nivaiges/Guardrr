import { SessionPart, SessionRecord, sessionRowDetail, summarizeHistory } from '../history';
import {
  filterByTempo,
  filterHistory,
  historyFilters,
  narrowSession,
  sessionDrills,
  tempoFilters,
} from '../historyFilter';
import { callDetail } from '../historyTrend';

function part(bpm: number, tosses: number, drops: number, preset?: string): SessionPart {
  return {
    bpm,
    phraseLength: 16,
    ...(preset ? { preset } : {}),
    durationMs: tosses * 6000,
    tosses,
    drops,
    timesCalled: { '5': tosses },
    timesDropped: drops ? { '5': drops } : {},
  };
}

function single(startedAt: number, bpm: number, preset?: string): SessionRecord {
  return {
    startedAt,
    durationMs: 60_000,
    bpm,
    phraseLength: 16,
    tosses: 4,
    drops: 0,
    timesCalled: { '5': 4 },
    timesDropped: {},
    ...(preset ? { preset } : {}),
  };
}

/** Warmed up hand-tuned at 140, then switched to Quads 155 and stopped there. */
const MIXED: SessionRecord = {
  startedAt: 900,
  durationMs: 10 * 6000,
  bpm: 155,
  phraseLength: 16,
  preset: 'Quads 155',
  tosses: 10,
  drops: 3,
  timesCalled: { '5': 10 },
  timesDropped: { '5': 3 },
  parts: [part(140, 4, 1), part(155, 6, 2, 'Quads 155')],
};

const HISTORY = [MIXED, single(800, 120), single(700, 155, 'Quads 155')];

describe('narrowSession', () => {
  it('keeps a one-drill session whole or not at all', () => {
    const r = single(1, 120);
    expect(narrowSession(r, (d) => d.bpm === 120)).toBe(r);
    expect(narrowSession(r, (d) => d.bpm === 155)).toBeNull();
  });

  it('keeps a mixed session whole when every drill matches', () => {
    expect(narrowSession(MIXED, () => true)).toBe(MIXED);
    expect(narrowSession(MIXED, () => false)).toBeNull();
  });

  it('narrows a mixed session to the matching drill', () => {
    expect(narrowSession(MIXED, (d) => d.bpm === 140)).toEqual({
      startedAt: 900,
      durationMs: 24_000,
      bpm: 140,
      phraseLength: 16,
      tosses: 4,
      drops: 1,
      timesCalled: { '5': 4 },
      timesDropped: { '5': 1 },
    });
  });

  it('lists a session’s drills', () => {
    expect(sessionDrills(MIXED).map((d) => d.bpm)).toEqual([140, 155]);
    expect(sessionDrills(single(1, 96)).map((d) => d.bpm)).toEqual([96]);
  });
});

describe('filters with mixed sessions', () => {
  it('counts a mixed session under every preset it played', () => {
    expect(historyFilters(HISTORY)).toEqual([
      { key: 'all', label: 'All', sessions: 3 },
      { key: 'preset:Quads 155', label: 'Quads 155', sessions: 2 },
      { key: 'none', label: 'No preset', sessions: 2 },
    ]);
  });

  it('keeps only the matching drill’s tosses under a preset filter', () => {
    const quads = filterHistory(HISTORY, 'preset:Quads 155');
    expect(quads.map((r) => [r.startedAt, r.tosses, r.drops])).toEqual([
      [900, 6, 2],
      [700, 4, 0],
    ]);
    const none = filterHistory(HISTORY, 'none');
    expect(none.map((r) => [r.startedAt, r.bpm, r.tosses])).toEqual([
      [900, 140, 4],
      [800, 120, 4],
    ]);
  });

  it('offers each tempo a mixed session played, counting the session once per tempo', () => {
    const twice: SessionRecord = {
      ...MIXED,
      startedAt: 950,
      parts: [part(140, 4, 1), part(155, 6, 2, 'Quads 155')],
    };
    expect(tempoFilters([twice, ...HISTORY])).toEqual([
      { key: 'all', label: 'All tempos', sessions: 4 },
      { key: 'tempo:120/16', label: '120 BPM', sessions: 1 },
      { key: 'tempo:140/16', label: '140 BPM', sessions: 2 },
      { key: 'tempo:155/16', label: '155 BPM', sessions: 3 },
    ]);
  });

  it('narrows to one tempo, so its catch rate leaves the warm-up out', () => {
    const fast = filterByTempo(HISTORY, 'tempo:155/16');
    const summary = summarizeHistory(fast, 1000);
    expect(summary.tosses).toBe(10);
    expect(summary.drops).toBe(2);
    expect(summary.caught).toBe('80%');
    expect(summary.rows[0].bpm).toBe(155);
  });

  it('feeds narrowed sessions to the call detail', () => {
    const detail = callDetail(filterByTempo(HISTORY, 'tempo:140/16'), 5, 1000);
    expect(detail?.rows.map((r) => [r.startedAt, r.caughtOf, r.drill])).toEqual([
      [900, '3 of 4', '140 BPM · 16 counts'],
    ]);
  });
});

describe('sessionRowDetail for mixed sessions', () => {
  const drill = (bpm: number, preset?: string, phraseLength = 16) => ({
    bpm,
    phraseLength,
    ...(preset ? { preset } : {}),
  });
  const detail = (parts: ReturnType<typeof drill>[]) =>
    sessionRowDetail({ bpm: 0, phraseLength: 0, preset: null, parts: parts as SessionPart[] });

  it('names the tempo change inside one preset', () => {
    expect(detail([drill(140, 'Quads'), drill(155, 'Quads')])).toBe('Quads · 140 → 155 BPM');
  });

  it('names the tempo change of hand-tuned settings', () => {
    expect(detail([drill(120), drill(132), drill(144)])).toBe('120 → 132 → 144 BPM · 16 counts');
  });

  it('names each drill when presets or phrase lengths differ', () => {
    expect(detail([drill(140), drill(155, 'Quads 155')])).toBe('140 BPM · 16 → Quads 155');
    expect(detail([drill(120, undefined, 8), drill(120)])).toBe('120 BPM · 8 → 120 BPM · 16');
  });

  it('shortens long changes to the first and last', () => {
    expect(detail([drill(100), drill(110), drill(120), drill(130)])).toBe(
      '100 → … → 130 BPM · 16 counts',
    );
  });

  it('shows the mixed line in the History rows', () => {
    expect(sessionRowDetail(summarizeHistory([MIXED], 1000).rows[0])).toBe(
      '140 BPM · 16 → Quads 155',
    );
  });
});
