import { SessionRecord } from '../history';
import {
  ALL_SESSIONS,
  ALL_TEMPOS,
  combinedFilterLabel,
  filterByTempo,
  parseTempoFilterKey,
  resolveTempoFilter,
  sessionTempoKey,
  TEMPO_GROUP_SPAN_BPM,
  tempoFilterLabel,
  tempoFilters,
} from '../historyFilter';

function record(startedAt: number, bpm: number, phraseLength = 16, preset?: string): SessionRecord {
  return {
    startedAt,
    durationMs: 60_000,
    bpm,
    phraseLength,
    tosses: 4,
    drops: 0,
    timesCalled: { '5': 4 },
    timesDropped: {},
    ...(preset ? { preset } : {}),
  };
}

// Newest first, like stored history.
const HISTORY = [record(500, 155), record(400, 120), record(300, 155), record(200, 96)];

describe('sessionTempoKey', () => {
  it('groups by tempo and phrase length', () => {
    expect(sessionTempoKey(record(1, 155))).toBe('tempo:155/16');
    expect(sessionTempoKey(record(1, 155, 8))).toBe('tempo:155/8');
  });
});

describe('tempoFilters', () => {
  it('offers All tempos, then each tempo slowest first with session counts', () => {
    expect(tempoFilters(HISTORY)).toEqual([
      { key: ALL_TEMPOS, label: 'All tempos', sessions: 4 },
      { key: 'tempo:96/16', label: '96 BPM', sessions: 1 },
      { key: 'tempo:120/16', label: '120 BPM', sessions: 1 },
      { key: 'tempo:155/16', label: '155 BPM', sessions: 2 },
    ]);
  });

  it('is empty when every session shares one tempo and phrase length', () => {
    expect(tempoFilters([record(2, 155), record(1, 155)])).toEqual([]);
    expect(tempoFilters([])).toEqual([]);
  });

  it('names the phrase length once sessions use more than one', () => {
    const labels = tempoFilters([record(3, 155, 8), record(2, 155, 16), record(1, 120, 16)]).map(
      (f) => f.label,
    );
    expect(labels).toEqual(['All tempos', '120 BPM · 16', '155 BPM · 8', '155 BPM · 16']);
  });
});

describe('resolveTempoFilter / filterByTempo', () => {
  it('keeps only the chosen tempo, in order', () => {
    expect(filterByTempo(HISTORY, 'tempo:155/16').map((r) => r.startedAt)).toEqual([500, 300]);
  });

  it('falls back to All tempos when nothing matches or only one tempo is left', () => {
    expect(resolveTempoFilter(HISTORY, 'tempo:200/16')).toBe(ALL_TEMPOS);
    expect(filterByTempo(HISTORY, 'tempo:200/16')).toHaveLength(4);
    // A preset filter can leave one tempo: the tempo chips disappear, so show everything.
    const oneTempo = [record(2, 155), record(1, 155)];
    expect(resolveTempoFilter(oneTempo, 'tempo:155/16')).toBe(ALL_TEMPOS);
    expect(filterByTempo(oneTempo, 'tempo:155/16')).toHaveLength(2);
  });

  it('returns a copy for All tempos', () => {
    const all = filterByTempo(HISTORY, ALL_TEMPOS);
    expect(all).toEqual(HISTORY);
    expect(all).not.toBe(HISTORY);
  });
});

describe('labels', () => {
  it('spells the tempo out for sharing', () => {
    expect(tempoFilterLabel('tempo:120/16')).toBe('120 BPM · 16 counts');
    expect(tempoFilterLabel(ALL_TEMPOS)).toBeNull();
    expect(tempoFilterLabel('preset:Quads 155')).toBeNull();
  });

  it('joins the preset and tempo filters', () => {
    expect(combinedFilterLabel('preset:Quads 155', 'tempo:155/16')).toBe(
      'Quads 155 · 155 BPM · 16 counts',
    );
    expect(combinedFilterLabel(ALL_SESSIONS, 'tempo:120/8')).toBe('120 BPM · 8 counts');
    expect(combinedFilterLabel('preset:Quick 8', ALL_TEMPOS)).toBe('Quick 8');
    expect(combinedFilterLabel(ALL_SESSIONS, ALL_TEMPOS)).toBeNull();
  });
});

describe('parseTempoFilterKey', () => {
  it('keeps well-formed keys', () => {
    expect(parseTempoFilterKey('tempo:155/16')).toBe('tempo:155/16');
    expect(parseTempoFilterKey(ALL_TEMPOS)).toBe(ALL_TEMPOS);
    expect(parseTempoFilterKey('tempo:150-154/16')).toBe('tempo:150-154/16');
  });

  it('falls back to All tempos for anything else', () => {
    for (const raw of [
      undefined,
      null,
      155,
      'tempo:',
      'tempo:0/16',
      'tempo:155',
      'preset:x',
      'tempo:1550/16',
      'tempo:154-150/16',
      'tempo:150-/16',
    ]) {
      expect(parseTempoFilterKey(raw)).toBe(ALL_TEMPOS);
    }
  });
});

describe('close tempos share a chip', () => {
  it('spans at most a few BPM', () => {
    expect(TEMPO_GROUP_SPAN_BPM).toBe(4);
  });

  it('groups tempos nudged a step or two into one chip, labelled by what was played', () => {
    const nudged = [record(5, 155), record(4, 153), record(3, 150), record(2, 120), record(1, 121)];
    expect(tempoFilters(nudged)).toEqual([
      { key: ALL_TEMPOS, label: 'All tempos', sessions: 5 },
      { key: 'tempo:120-121/16', label: '120–121 BPM', sessions: 2 },
      { key: 'tempo:150-153/16', label: '150–153 BPM', sessions: 2 },
      { key: 'tempo:155/16', label: '155 BPM', sessions: 1 },
    ]);
  });

  it('starts a new chip past the span, counted from the slowest tempo in the chip', () => {
    // 150..154 is one chip; 155 is five above 150, so it starts the next one.
    const keys = tempoFilters([record(3, 150), record(2, 154), record(1, 155)]).map((f) => f.key);
    expect(keys).toEqual([ALL_TEMPOS, 'tempo:150-154/16', 'tempo:155/16']);
  });

  it('never groups different phrase lengths', () => {
    const labels = tempoFilters([record(2, 155, 8), record(1, 154, 16)]).map((f) => f.label);
    expect(labels).toEqual(['All tempos', '154 BPM · 16', '155 BPM · 8']);
  });

  it('offers no chips when every tempo falls in one group', () => {
    expect(tempoFilters([record(3, 155), record(2, 153), record(1, 156)])).toEqual([]);
    expect(resolveTempoFilter([record(2, 155), record(1, 153)], 'tempo:155/16')).toBe(ALL_TEMPOS);
  });

  it('keeps every session in the chosen group, in order', () => {
    const nudged = [record(4, 120), record(3, 152), record(2, 96), record(1, 150)];
    expect(filterByTempo(nudged, 'tempo:150-152/16').map((r) => r.startedAt)).toEqual([3, 1]);
  });

  it('moves a saved single tempo to the group that now holds it', () => {
    // Filter saved as "155 BPM"; a session at 153 since grouped them.
    const later = [record(3, 153), ...HISTORY];
    expect(resolveTempoFilter(later, 'tempo:155/16')).toBe('tempo:153-155/16');
    expect(filterByTempo(later, 'tempo:155/16').map((r) => r.startedAt)).toEqual([3, 500, 300]);
  });

  it('moves a saved group to what is left of it after a delete', () => {
    expect(resolveTempoFilter(HISTORY, 'tempo:153-155/16')).toBe('tempo:155/16');
    expect(resolveTempoFilter(HISTORY, 'tempo:150-153/16')).toBe(ALL_TEMPOS);
    expect(resolveTempoFilter(HISTORY, 'tempo:153-155/8')).toBe(ALL_TEMPOS);
  });

  it('keeps a session nudged mid-practice whole instead of splitting it', () => {
    const nudgedLive: SessionRecord = {
      ...record(9, 155),
      tosses: 6,
      parts: [
        {
          bpm: 152,
          phraseLength: 16,
          durationMs: 30_000,
          tosses: 2,
          drops: 0,
          timesCalled: { '5': 2 },
          timesDropped: {},
        },
        {
          bpm: 155,
          phraseLength: 16,
          durationMs: 30_000,
          tosses: 4,
          drops: 0,
          timesCalled: { '5': 4 },
          timesDropped: {},
        },
      ],
    };
    const shown = filterByTempo([nudgedLive, ...HISTORY], 'tempo:152-155/16');
    expect(shown[0]).toBe(nudgedLive);
    expect(
      tempoFilters([nudgedLive, ...HISTORY]).find((f) => f.key === 'tempo:152-155/16'),
    ).toEqual({ key: 'tempo:152-155/16', label: '152–155 BPM', sessions: 3 });
  });

  it('spells a group out for sharing', () => {
    expect(tempoFilterLabel('tempo:150-154/16')).toBe('150–154 BPM · 16 counts');
    expect(combinedFilterLabel('preset:Quads 155', 'tempo:153-155/16')).toBe(
      'Quads 155 · 153–155 BPM · 16 counts',
    );
  });
});
