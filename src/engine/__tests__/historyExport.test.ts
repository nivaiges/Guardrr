import { SessionPart, SessionRecord } from '../history';
import {
  HISTORY_CSV_FOCUS_HEADER,
  HISTORY_CSV_SET_HEADER,
  HISTORY_CSV_HEADER,
  HISTORY_CSV_NAME_HEADER,
  HISTORY_CSV_PART_HEADER,
  callCountsCell,
  csvCell,
  csvColumnsFor,
  csvDateTime,
  csvNameLabel,
  csvUsesFocus,
  csvUsesRounds,
  csvUsesSets,
  csvUsesNames,
  csvUsesParts,
  historyCsv,
  historyCsvHeader,
  historyShareTitle,
  sessionCsvRow,
  sessionCsvRows,
} from '../historyExport';
import { CallNameOptions } from '../practice';
import { DEFAULT_ROTATION_MAP } from '../rotations';

/** Single 2, double 2&, triple 3, quad 3&. */
const ROTATIONS: CallNameOptions = { callNaming: 'rotations', rotationMap: DEFAULT_ROTATION_MAP };

const AT = new Date(2026, 10, 8, 18, 5).getTime(); // Nov 8 2026, 6:05 PM local

function record(overrides: Partial<SessionRecord> = {}): SessionRecord {
  return {
    startedAt: AT,
    durationMs: 318_000,
    bpm: 155,
    phraseLength: 16,
    tosses: 8,
    drops: 2,
    timesCalled: { '4': 3, '3.5': 2, '3': 3 },
    timesDropped: { '4': 2 },
    preset: 'Quads 155',
    ...overrides,
  };
}

describe('csvCell', () => {
  it('leaves plain text and numbers alone', () => {
    expect(csvCell('Quads 155')).toBe('Quads 155');
    expect(csvCell(155)).toBe('155');
  });

  it('quotes commas, quotes and line breaks', () => {
    expect(csvCell('Odd, slow')).toBe('"Odd, slow"');
    expect(csvCell('The "big" one')).toBe('"The ""big"" one"');
    expect(csvCell('two\nlines')).toBe('"two\nlines"');
  });

  it('defuses text a spreadsheet would run as a formula', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell('+1')).toBe("'+1");
    expect(csvCell('-drill')).toBe("'-drill");
    expect(csvCell('@me')).toBe("'@me");
  });
});

describe('csvDateTime', () => {
  it('gives a sortable local date and a 24-hour time', () => {
    expect(csvDateTime(AT)).toEqual({ date: '2026-11-08', time: '18:05' });
    expect(csvDateTime(new Date(2026, 0, 2, 7, 9).getTime())).toEqual({
      date: '2026-01-02',
      time: '07:09',
    });
  });
});

describe('callCountsCell', () => {
  it('lists calls smallest first with "&" for "and" calls', () => {
    expect(callCountsCell({ '4': 3, '3.5': 2, '3': 3 })).toBe('3: 3; 3&: 2; 4: 3');
  });

  it('is empty when nothing was dropped, and skips junk', () => {
    expect(callCountsCell({})).toBe('');
    expect(callCountsCell({ '5': 0, x: 3, '0': 2 } as Record<string, number>)).toBe('');
  });
});

describe('sessionCsvRow', () => {
  it('has one cell per header column', () => {
    expect(sessionCsvRow(record())).toBe(
      '2026-11-08,18:05,Quads 155,155,16,5.3,8,2,75,3: 3; 3&: 2; 4: 3,4: 2',
    );
  });

  it('leaves the preset empty for hand-tuned settings', () => {
    const row = sessionCsvRow(record({ preset: undefined, drops: 0, timesDropped: {} }));
    expect(row.split(',')).toHaveLength(HISTORY_CSV_HEADER.length);
    expect(row).toBe('2026-11-08,18:05,,155,16,5.3,8,0,100,3: 3; 3&: 2; 4: 3,');
  });

  it('escapes a preset name with a comma', () => {
    expect(sessionCsvRow(record({ preset: 'Odd, slow' }))).toContain(',"Odd, slow",');
  });
});

describe('historyCsv', () => {
  it('is a header line and the sessions newest first, CRLF-terminated', () => {
    const older = record({ startedAt: AT - 86_400_000, preset: undefined });
    const csv = historyCsv([older, record()]);
    const lines = csv.split('\r\n');
    expect(lines[0]).toBe(
      'Date,Time,Preset,BPM,Counts per phrase,Minutes,Tosses,Dropped,Caught %,Calls,Drops by call',
    );
    expect(lines[1].startsWith('2026-11-08,')).toBe(true);
    expect(lines[2].startsWith('2026-11-07,18:05,,')).toBe(true);
    expect(lines[3]).toBe('');
    expect(lines).toHaveLength(4);
  });

  it('is just the header for an empty history', () => {
    expect(historyCsv([])).toBe(HISTORY_CSV_HEADER.join(',') + '\r\n');
  });
});

describe('historyShareTitle', () => {
  it('counts the sessions', () => {
    expect(historyShareTitle([record()])).toBe('Guardrr history (1 session)');
    expect(historyShareTitle([record(), record({ startedAt: 1 })])).toBe(
      'Guardrr history (2 sessions)',
    );
  });

  it('names the History filter when one is chosen', () => {
    expect(historyShareTitle([record()], 'Quads 155')).toBe(
      'Guardrr history: Quads 155 (1 session)',
    );
    expect(historyShareTitle([record()], null)).toBe('Guardrr history (1 session)');
  });
});

describe('rotation-name columns', () => {
  it('are added only when calls are said by rotation with a map', () => {
    expect(csvUsesNames()).toBe(false);
    expect(csvUsesNames({ callNaming: 'counts', rotationMap: DEFAULT_ROTATION_MAP })).toBe(false);
    expect(csvUsesNames({ callNaming: 'rotations' })).toBe(false);
    expect(csvUsesNames(ROTATIONS)).toBe(true);
    expect(historyCsvHeader()).toEqual([...HISTORY_CSV_HEADER]);
    expect(historyCsvHeader(ROTATIONS)).toEqual([
      ...HISTORY_CSV_HEADER,
      ...HISTORY_CSV_NAME_HEADER,
    ]);
  });

  it('label named calls by name and the rest by count', () => {
    expect(csvNameLabel(3, ROTATIONS)).toBe('Triple');
    expect(csvNameLabel(3.5, ROTATIONS)).toBe('Quad');
    expect(csvNameLabel(4, ROTATIONS)).toBe('4');
    expect(csvNameLabel(4.5, ROTATIONS)).toBe('4&');
    expect(csvNameLabel(3, {})).toBe('3');
  });

  it('callCountsCell takes a label for each call', () => {
    const byName = (call: number) => csvNameLabel(call, ROTATIONS);
    expect(callCountsCell({ '4': 3, '3.5': 2, '3': 3 }, byName)).toBe('Triple: 3; Quad: 2; 4: 3');
  });

  it('repeat calls and drops by name after the unchanged count columns', () => {
    const plain = sessionCsvRow(record());
    expect(sessionCsvRow(record(), ROTATIONS)).toBe(`${plain},Triple: 3; Quad: 2; 4: 3,4: 2`);
    expect(sessionCsvRow(record(), { callNaming: 'counts' })).toBe(plain);
  });

  it('keep one cell per header column, empty when nothing was dropped', () => {
    const row = sessionCsvRow(record({ drops: 0, timesDropped: {} }), ROTATIONS);
    expect(row.split(',')).toHaveLength(historyCsvHeader(ROTATIONS).length);
    expect(row.endsWith(',Triple: 3; Quad: 2; 4: 3,')).toBe(true);
  });

  it("follow today's map, like History", () => {
    const remapped: CallNameOptions = {
      callNaming: 'rotations',
      rotationMap: { single: 2, double: 3, triple: 4, quad: 5 },
    };
    expect(
      sessionCsvRow(record(), remapped).endsWith(',Double: 3; 3&: 2; Triple: 3,Triple: 2'),
    ).toBe(true);
  });

  it("appear in the whole export's header and every row", () => {
    const lines = historyCsv([record(), record({ startedAt: AT - 60_000 })], ROTATIONS).split(
      '\r\n',
    );
    expect(lines[0].endsWith(',Drops by call,Calls by name,Drops by name')).toBe(true);
    expect(lines[1].endsWith(',4: 2,Triple: 3; Quad: 2; 4: 3,4: 2')).toBe(true);
    expect(lines[2].split(',')).toHaveLength(13);
    expect(historyCsv([], ROTATIONS)).toBe(historyCsvHeader(ROTATIONS).join(',') + '\r\n');
  });
});

describe('mixed sessions', () => {
  /** 140 BPM hand-tuned for 2 tosses, then Quads 155 for 6; the record keeps the drill at Stop. */
  const mixed = record({
    parts: [
      {
        bpm: 140,
        phraseLength: 16,
        durationMs: 60_000,
        tosses: 2,
        drops: 1,
        timesCalled: { '3': 2 },
        timesDropped: { '3': 1 },
      },
      {
        bpm: 155,
        phraseLength: 16,
        preset: 'Quads 155',
        durationMs: 258_000,
        tosses: 6,
        drops: 1,
        timesCalled: { '4': 3, '3.5': 2, '3': 1 },
        timesDropped: { '4': 1 },
      },
    ],
    timesDropped: { '4': 1, '3': 1 },
  });

  it('are spotted only when a session has two or more parts', () => {
    expect(csvUsesParts([])).toBe(false);
    expect(csvUsesParts([record()])).toBe(false);
    expect(csvUsesParts([record({ parts: [] })])).toBe(false);
    expect(csvUsesParts([record(), mixed])).toBe(true);
    expect(historyCsvHeader({}, { parts: true })).toEqual([
      ...HISTORY_CSV_HEADER,
      HISTORY_CSV_PART_HEADER,
    ]);
    expect(historyCsvHeader(ROTATIONS, { parts: true }).slice(-3)).toEqual([
      ...HISTORY_CSV_NAME_HEADER,
      'Part',
    ]);
  });

  it('get one row per part in the order played, each with its own drill', () => {
    expect(sessionCsvRows(mixed)).toEqual([
      '2026-11-08,18:05,,140,16,1,2,1,50,3: 2,3: 1,1 of 2',
      '2026-11-08,18:05,Quads 155,155,16,4.3,6,1,83,3: 1; 3&: 2; 4: 3,4: 1,2 of 2',
    ]);
  });

  it('add up to the session in every column a coach would sum', () => {
    const rows = sessionCsvRows(mixed).map((row) => row.split(','));
    const sum = (col: number) => rows.reduce((t, cells) => t + Number(cells[col]), 0);
    expect(sum(5)).toBeCloseTo(mixed.durationMs / 60_000, 1);
    expect(sum(6)).toBe(mixed.tosses);
    expect(sum(7)).toBe(mixed.drops);
  });

  it('leave Caught % empty for a part with no tosses', () => {
    const idle = record({
      tosses: 2,
      drops: 0,
      timesCalled: { '3': 2 },
      timesDropped: {},
      parts: [
        {
          bpm: 140,
          phraseLength: 16,
          durationMs: 6_000,
          tosses: 0,
          drops: 0,
          timesCalled: {},
          timesDropped: {},
        },
        {
          bpm: 155,
          phraseLength: 16,
          durationMs: 60_000,
          tosses: 2,
          drops: 0,
          timesCalled: { '3': 2 },
          timesDropped: {},
        },
      ],
    });
    expect(sessionCsvRows(idle)[0]).toBe('2026-11-08,18:05,,140,16,0.1,0,0,,,,1 of 2');
  });

  it('add the Part column to the whole export, empty for one-drill sessions', () => {
    const lines = historyCsv([record({ startedAt: AT - 86_400_000 }), mixed]).split('\r\n');
    expect(lines[0].endsWith(',Drops by call,Part')).toBe(true);
    expect(lines[1].endsWith(',1 of 2')).toBe(true);
    expect(lines[2].endsWith(',2 of 2')).toBe(true);
    expect(lines[3].startsWith('2026-11-07,')).toBe(true);
    expect(lines[3].endsWith(',4: 2,')).toBe(true);
    expect(lines[3].split(',')).toHaveLength(HISTORY_CSV_HEADER.length + 1);
    expect(lines).toHaveLength(5);
  });

  it('keep the name columns before Part when calls are said by rotation', () => {
    const [first] = sessionCsvRows(mixed, ROTATIONS);
    expect(first.endsWith(',3: 2,3: 1,Triple: 2,Triple: 1,1 of 2')).toBe(true);
  });

  it('leave an export without mixed sessions exactly as before', () => {
    const csv = historyCsv([record()]);
    expect(csv.split('\r\n')[0]).not.toContain('Part');
    expect(sessionCsvRows(record())).toEqual([sessionCsvRow(record())]);
  });
});

describe('the "Dropped calls more often" column', () => {
  const focused = record({ focusDropped: true });

  it('is added only when a session in the export had it on', () => {
    expect(csvUsesFocus([record()])).toBe(false);
    expect(csvUsesFocus([record(), focused])).toBe(true);
    expect(historyCsv([record()]).split('\r\n')[0]).not.toContain(HISTORY_CSV_FOCUS_HEADER);
    expect(historyCsvHeader({}, { focus: true })).toEqual([
      ...HISTORY_CSV_HEADER,
      'Dropped calls more often',
    ]);
  });

  it('says "yes" for those sessions and stays empty for the others', () => {
    const lines = historyCsv([record({ startedAt: AT - 86_400_000 }), focused]).split('\r\n');
    expect(lines[0].endsWith(',Drops by call,Dropped calls more often')).toBe(true);
    expect(lines[1].endsWith(',4: 2,yes')).toBe(true);
    expect(lines[2].endsWith(',4: 2,')).toBe(true);
    for (const line of lines.slice(0, 3))
      expect(line.split(',')).toHaveLength(HISTORY_CSV_HEADER.length + 1);
  });

  it('goes after the name columns and before Part, on every part of a mixed session', () => {
    expect(historyCsvHeader(ROTATIONS, { parts: true, focus: true }).slice(-4)).toEqual([
      ...HISTORY_CSV_NAME_HEADER,
      'Dropped calls more often',
      'Part',
    ]);
    const mixed = record({
      focusDropped: true,
      tosses: 8,
      parts: [
        {
          bpm: 140,
          phraseLength: 16,
          durationMs: 60_000,
          tosses: 2,
          drops: 0,
          timesCalled: { '3': 2 },
          timesDropped: {},
        },
        {
          bpm: 155,
          phraseLength: 16,
          preset: 'Quads 155',
          durationMs: 258_000,
          tosses: 6,
          drops: 2,
          timesCalled: { '4': 3, '3.5': 2, '3': 1 },
          timesDropped: { '4': 2 },
        },
      ],
    });
    const rows = sessionCsvRows(mixed, ROTATIONS);
    expect(rows[0].endsWith(',Triple: 2,,yes,1 of 2')).toBe(true);
    expect(rows[1].endsWith(',yes,2 of 2')).toBe(true);
  });
});

describe('the toss set columns', () => {
  const finished = record({ set: 8 });

  it('are added only when a session in the export was a set', () => {
    expect(csvUsesSets([record()])).toBe(false);
    expect(csvUsesSets([record(), finished])).toBe(true);
    expect(historyCsv([record()]).split('\r\n')[0]).not.toContain('Set');
    expect(historyCsvHeader({}, { sets: true })).toEqual([
      ...HISTORY_CSV_HEADER,
      'Set',
      'Set finished',
    ]);
  });

  it('give the set and whether it was finished, empty for sessions without one', () => {
    const lines = historyCsv([
      record({ startedAt: AT - 2 * 86_400_000 }),
      record({ startedAt: AT - 86_400_000, set: 20 }),
      finished,
    ]).split('\r\n');
    expect(lines[0].endsWith(',Drops by call,Set,Set finished')).toBe(true);
    expect(lines[1].endsWith(',4: 2,8,yes')).toBe(true);
    expect(lines[2].endsWith(',4: 2,20,no')).toBe(true);
    expect(lines[3].endsWith(',4: 2,,')).toBe(true);
    for (const line of lines.slice(0, 4))
      expect(line.split(',')).toHaveLength(HISTORY_CSV_HEADER.length + 2);
  });

  it('go after "Dropped calls more often" and before Part, on every part of a mixed session', () => {
    expect(historyCsvHeader(ROTATIONS, { parts: true, focus: true, sets: true }).slice(-6)).toEqual(
      [...HISTORY_CSV_NAME_HEADER, 'Dropped calls more often', ...HISTORY_CSV_SET_HEADER, 'Part'],
    );
    const part = (bpm: number, tosses: number): SessionPart => ({
      bpm,
      phraseLength: 16,
      durationMs: 60_000,
      tosses,
      drops: 0,
      timesCalled: { '3': tosses },
      timesDropped: {},
    });
    const mixed = record({ set: 10, tosses: 10, drops: 0, parts: [part(140, 4), part(155, 6)] });
    const rows = sessionCsvRows(mixed);
    expect(rows[0].endsWith(',10,yes,1 of 2')).toBe(true);
    expect(rows[1].endsWith(',10,yes,2 of 2')).toBe(true);
  });
});

describe('the Round column', () => {
  const inRound = (startedAt: number, set: number, sets: number) =>
    record({ startedAt, set: 8, round: { set, sets } });

  it('is added only when a session in the export was a set of a round', () => {
    expect(csvUsesRounds([record(), record({ set: 8 })])).toBe(false);
    expect(csvUsesRounds([record(), inRound(AT, 1, 2)])).toBe(true);
    expect(historyCsv([record({ set: 8 })]).split('\r\n')[0]).not.toContain('Round');
    expect(historyCsvHeader({}, { parts: true, sets: true, rounds: true }).slice(-4)).toEqual([
      ...HISTORY_CSV_SET_HEADER,
      'Round',
      'Part',
    ]);
  });

  it('says which set of its round each session was, empty outside a round', () => {
    const lines = historyCsv([
      record({ startedAt: AT - 86_400_000, set: 20 }),
      inRound(AT - 1000, 1, 3),
      inRound(AT, 2, 3),
    ]).split('\r\n');
    expect(lines[0].endsWith(',Set,Set finished,Round')).toBe(true);
    expect(lines[1].endsWith(',8,yes,2 of 3')).toBe(true);
    expect(lines[2].endsWith(',8,yes,1 of 3')).toBe(true);
    expect(lines[3].endsWith(',20,no,')).toBe(true);
    for (const line of lines.slice(0, 4))
      expect(line.split(',')).toHaveLength(HISTORY_CSV_HEADER.length + 3);
  });
});

describe('csvColumnsFor', () => {
  it('turns on only the optional columns the history needs', () => {
    expect(csvColumnsFor([record()])).toEqual({
      parts: false,
      focus: false,
      sets: false,
      rounds: false,
    });
    expect(
      csvColumnsFor([
        record({ focusDropped: true }),
        record({ set: 8, round: { set: 1, sets: 2 } }),
      ]),
    ).toEqual({ parts: false, focus: true, sets: true, rounds: true });
  });
});
