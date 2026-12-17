import {
  DropEvidence,
  FOCUS_MAX_WEIGHT,
  FOCUS_SESSIONS,
  callFocusNote,
  dropEvidence,
  focusWeight,
  focusWeights,
  focusedCalls,
} from '../callFocus';
import { SessionRecord } from '../history';
import { createRng, pickTossCount } from '../random';
import { EMPTY_STATS, SessionStats } from '../stats';

const session = (startedAt: number, patch: Partial<SessionRecord> = {}): SessionRecord => ({
  startedAt,
  durationMs: 60_000,
  bpm: 155,
  phraseLength: 16,
  tosses: 10,
  drops: 2,
  timesCalled: { '3': 5, '5': 5 },
  timesDropped: { '5': 2 },
  ...patch,
});

const stats = (patch: Partial<SessionStats>): SessionStats => ({ ...EMPTY_STATS, ...patch });

const evidence = (
  called: Record<string, number>,
  dropped: Record<string, number>,
): DropEvidence => ({ called, dropped });

describe('dropEvidence', () => {
  it('adds up saved sessions near the tempo, whatever their phrase length', () => {
    const history = [
      session(4),
      session(3, { bpm: 151, phraseLength: 8 }),
      session(2, { bpm: 150 }), // 5 BPM off
      session(1, { bpm: 120 }),
    ];
    expect(dropEvidence(history, 155)).toEqual(evidence({ '3': 10, '5': 10 }, { '5': 4 }));
  });

  it('takes only the matching drills of a mixed session', () => {
    const part = { phraseLength: 16, durationMs: 1, tosses: 1, drops: 1 };
    const mixed = session(1, {
      parts: [
        { ...part, bpm: 120, timesCalled: { '3': 1 }, timesDropped: { '3': 1 } },
        { ...part, bpm: 155, timesCalled: { '5': 1 }, timesDropped: { '5': 1 } },
      ],
    });
    expect(dropEvidence([mixed], 155)).toEqual(evidence({ '5': 1 }, { '5': 1 }));
  });

  it('looks at the latest sessions only, not counting those at other tempos', () => {
    const old = session(0, { timesCalled: { '7': 9 }, timesDropped: { '7': 9 } });
    const recent = Array.from({ length: FOCUS_SESSIONS }, (_, i) => session(100 - i));
    const elsewhere = session(200, { bpm: 90 });
    expect(dropEvidence([elsewhere, ...recent, old], 155).called['7']).toBeUndefined();
    expect(dropEvidence([elsewhere, ...recent.slice(1), old], 155).called['7']).toBe(9);
  });

  it('adds the running session, and skips the copy of it already in History', () => {
    const running = stats({ tosses: 2, timesCalled: { '4': 2 }, timesDropped: { '4': 1 } });
    const history = [session(50), session(40)];
    expect(dropEvidence(history, 155, { stats: running, startedAt: 50 })).toEqual(
      evidence({ '3': 5, '5': 5, '4': 2 }, { '5': 2, '4': 1 }),
    );
  });

  it('takes only the parts of the running session near the tempo', () => {
    const part = { phraseLength: 16, preset: null, fromToss: 1, fromMs: 0, tosses: 1, drops: 1 };
    const running = stats({
      timesCalled: { '3': 1, '5': 1 },
      timesDropped: { '3': 1, '5': 1 },
      parts: [
        { ...part, bpm: 120, timesCalled: { '3': 1 }, timesDropped: { '3': 1 } },
        { ...part, bpm: 157, timesCalled: { '5': 1 }, timesDropped: { '5': 1 } },
      ],
    });
    expect(dropEvidence([], 155, { stats: running, startedAt: 1 })).toEqual(
      evidence({ '5': 1 }, { '5': 1 }),
    );
  });
});

describe('focusWeight', () => {
  it('is 1 for calls never tossed or never dropped', () => {
    expect(focusWeight(5, evidence({}, {}))).toBe(1);
    expect(focusWeight(5, evidence({ '5': 30 }, {}))).toBe(1);
  });

  it('rises with the drop rate, up to the maximum', () => {
    const at = (drops: number) => focusWeight(5, evidence({ '5': 16 }, { '5': drops }));
    expect(at(2)).toBeCloseTo(1.5);
    expect(at(4)).toBeCloseTo(2);
    expect(at(8)).toBe(FOCUS_MAX_WEIGHT);
    expect(at(16)).toBe(FOCUS_MAX_WEIGHT);
  });

  it('is careful with a single drop, and comes back down as the call is caught', () => {
    const once = focusWeight(5, evidence({ '5': 1 }, { '5': 1 }));
    expect(once).toBeCloseTo(2);
    const later = focusWeight(5, evidence({ '5': 16 }, { '5': 1 }));
    expect(later).toBeCloseTo(1.25);
  });

  it('never trusts more drops than tosses', () => {
    expect(focusWeight(5, evidence({ '5': 1 }, { '5': 50 }))).toBeCloseTo(2);
  });

  it('brings every call up, the dropped one more often', () => {
    const weight = focusWeights(evidence({ '5': 16 }, { '5': 8 }));
    const rng = createRng(4);
    const times = new Map<number, number>();
    for (let i = 0; i < 5000; i++) {
      const call = pickTossCount([3, 4, 5], rng, { weight });
      times.set(call, (times.get(call) ?? 0) + 1);
    }
    expect(times.get(5)! / times.get(3)!).toBeCloseTo(3, 0);
    expect(times.get(4)!).toBeGreaterThan(800);
  });
});

describe('callFocusNote', () => {
  const CALLS = [3, 3.5, 4, 4.5, 5];

  it('asks for drops when there are none near the tempo', () => {
    expect(callFocusNote(CALLS, evidence({ '3': 4 }, {}), 155)).toBe(
      'No drops marked around 155 BPM yet, so every call comes up as often. Tap Drop when you drop one.',
    );
  });

  it('says so when the drops are too few, or the same for every call', () => {
    const even =
      'No call is dropped much more than the others around 155 BPM, so each comes up about as often.';
    expect(callFocusNote(CALLS, evidence({ '3': 40 }, { '3': 1 }), 155)).toBe(even);
    const alike = evidence({ '3': 16, '4': 16 }, { '3': 8, '4': 8 });
    expect(callFocusNote([3, 4], alike, 155)).toBe(even);
  });

  it('names the calls that come up more often, most first', () => {
    const seen = evidence({ '3': 16, '4.5': 16, '5': 16 }, { '4.5': 8, '5': 2 });
    expect(focusedCalls(CALLS, seen).map((c) => c.call)).toEqual([4.5, 5]);
    expect(callFocusNote(CALLS, seen, 155)).toBe(
      'More often now: 4 and (3×), 5 (1.5×). From your drops around 155 BPM, lately.',
    );
  });

  it('leaves out dropped calls that are not picked, and shortens a long list', () => {
    const all = { '3': 16, '3.5': 16, '4': 16, '4.5': 16, '5': 16 };
    const drops = { '3': 8, '3.5': 8, '4': 8, '4.5': 8, '5': 8 };
    expect(callFocusNote([2, 3, 4], evidence(all, drops), 155)).toMatch(
      /: 3 \(3×\), 4 \(3×\)\. From/,
    );
    expect(callFocusNote([2, ...CALLS], evidence(all, drops), 155)).toContain('4 (3×) and 2 more.');
  });

  it('uses rotation names when calls are said that way', () => {
    const names = {
      callNaming: 'rotations' as const,
      rotationMap: { single: 2, double: 3, triple: 4, quad: 5 },
    };
    expect(callFocusNote(CALLS, evidence({ '5': 16 }, { '5': 8 }), 155, names)).toContain(
      'Quad (3×)',
    );
  });

  it('needs two calls to choose from', () => {
    expect(callFocusNote([5], evidence({ '5': 4 }, { '5': 4 }), 155)).toBe(
      'Needs two or more calls to choose from.',
    );
  });
});
