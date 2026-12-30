import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';

import {
  CallNameOptions,
  DEFAULT_ROTATION_MAP,
  HistoryState,
  SessionPart,
  SessionRecord,
  clearHistory,
  deleteDrillsFromHistory,
  deleteFromHistory,
  deleteShownFromHistory,
  restoreToHistory,
} from '../../engine';
import { SessionHistoryCard } from '../SessionHistoryCard';

const NAMES: CallNameOptions = { callNaming: 'rotations', rotationMap: DEFAULT_ROTATION_MAP };
const DAY = 86_400_000;
const NOW = new Date(2026, 10, 26, 12).getTime();

function record(
  startedAt: number,
  called: Record<string, number>,
  dropped: Record<string, number>,
  extra: Partial<SessionRecord> = {},
): SessionRecord {
  return {
    startedAt,
    durationMs: 60_000,
    bpm: 155,
    phraseLength: 16,
    tosses: Object.values(called).reduce((a, b) => a + b, 0),
    drops: Object.values(dropped).reduce((a, b) => a + b, 0),
    timesCalled: called,
    timesDropped: dropped,
    ...extra,
  };
}

// Newest first: two Quads 155 sessions where the double got better, and one at 120 BPM.
const HISTORY: SessionRecord[] = [
  record(NOW - 1000, { '2.5': 4, '4': 4 }, { '2.5': 1 }, { preset: 'Quads 155' }),
  record(NOW - DAY, { '2.5': 4 }, { '2.5': 2 }, { preset: 'Quads 155' }),
  record(NOW - 2 * DAY, { '5': 4 }, {}, { bpm: 120 }),
];

/** The card over real history state, deleting and restoring as App's storage hook does. */
function Harness({
  initial = HISTORY,
  names,
  onShare,
}: {
  initial?: SessionRecord[];
  names?: CallNameOptions;
  onShare?: (sessions: readonly SessionRecord[], label: string | null) => Promise<string | null>;
}) {
  const [state, setState] = useState<HistoryState>({ sessions: initial, deleted: [] });
  return (
    <SessionHistoryCard
      history={state.sessions}
      names={names}
      nowMs={NOW}
      onDelete={(startedAt, drills) => {
        const { state: next, removed } = drills
          ? deleteDrillsFromHistory(state, startedAt, drills)
          : deleteFromHistory(state, [startedAt]);
        setState(next);
        return removed;
      }}
      onDeleteShown={(shown) => {
        const { state: next, removed } = deleteShownFromHistory(state, shown);
        setState(next);
        return removed;
      }}
      onClear={() => {
        const { state: next, removed } = clearHistory(state);
        setState(next);
        return removed;
      }}
      onRestore={(records) => setState((s) => restoreToHistory(s, records))}
      onShare={onShare}
    />
  );
}

describe('SessionHistoryCard', () => {
  it('shows nothing without saved sessions', async () => {
    await render(<Harness initial={[]} />);
    expect(screen.queryByText('History')).toBeNull();
  });

  it('totals every session and narrows them with a preset chip', async () => {
    await render(<Harness />);
    expect(screen.getByLabelText('3 sessions, 16 tosses, 81% caught, 3:00 in total')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('history-filter-preset:Quads 155'));
    expect(screen.getByLabelText('2 sessions, 12 tosses, 75% caught, 2:00 in total')).toBeTruthy();
  });

  it('names the best catch streak of the sessions shown, and when', async () => {
    const streaks = [
      record(NOW - 1000, { '4': 8 }, {}, { preset: 'Quads 155', bestStreak: 8 }),
      record(NOW - DAY, { '5': 12 }, { '5': 1 }, { bpm: 120, bestStreak: 9 }),
    ];
    await render(<Harness initial={streaks} />);
    expect(screen.getByTestId('history-best-streak')).toBeTruthy();
    expect(
      screen.getByLabelText('Best streak: 9 caught in a row, Yesterday 12:00 PM'),
    ).toBeTruthy();
    await fireEvent.press(screen.getByTestId('history-filter-preset:Quads 155'));
    expect(screen.getByLabelText('Best streak: 8 caught in a row, Today 11:59 AM')).toBeTruthy();
  });

  it('shows no best streak for sessions saved before streaks were kept', async () => {
    await render(<Harness />);
    expect(screen.queryByTestId('history-best-streak')).toBeNull();
  });

  it('shows which sessions reached their streak goal', async () => {
    const goals = [
      record(NOW - 1000, { '4': 12 }, {}, { preset: 'Quads 155', bestStreak: 12, goal: 10 }),
      record(NOW - DAY, { '5': 12 }, { '5': 1 }, { bpm: 120, bestStreak: 7, goal: 10 }),
      record(NOW - 2 * DAY, { '5': 4 }, {}, { bpm: 120, bestStreak: 4 }),
    ];
    await render(<Harness initial={goals} />);
    expect(screen.getByTestId('history-goals')).toHaveTextContent(
      'Streak goal reached in 1 of 2 sessions',
    );
    expect(screen.getByTestId(`history-goal-${NOW - 1000}`)).toHaveTextContent('✓ 10 in a row');
    expect(screen.getByTestId(`history-goal-${NOW - DAY}`)).toHaveTextContent('7 of 10 in a row');
    expect(screen.queryByTestId(`history-goal-${NOW - 2 * DAY}`)).toBeNull();
    expect(screen.getByLabelText(/^Today .*, streak goal of 10 reached$/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('history-filter-preset:Quads 155'));
    expect(screen.getByTestId('history-goals')).toHaveTextContent(/1 of 1 session$/);
  });

  it('says nothing about goals when no session had one', async () => {
    await render(<Harness />);
    expect(screen.queryByTestId('history-goals')).toBeNull();
  });

  it('shows how far each session got through its toss set', async () => {
    const sets = [
      record(NOW - 1000, { '4': 20 }, {}, { preset: 'Quads 155', set: 20 }),
      record(NOW - DAY, { '5': 12 }, { '5': 1 }, { bpm: 120, set: 30 }),
      record(NOW - 2 * DAY, { '5': 4 }, {}, { bpm: 120 }),
    ];
    await render(<Harness initial={sets} />);
    expect(screen.getByTestId('history-sets')).toHaveTextContent('Set finished in 1 of 2 sessions');
    expect(screen.getByTestId(`history-set-${NOW - 1000}`)).toHaveTextContent('✓ Set of 20');
    expect(screen.getByTestId(`history-set-${NOW - DAY}`)).toHaveTextContent('Set: 12 of 30');
    expect(screen.queryByTestId(`history-set-${NOW - 2 * DAY}`)).toBeNull();
    expect(screen.getByLabelText(/^Today .*, set of 20 finished$/)).toBeTruthy();
    expect(screen.getByLabelText(/^Yesterday .*, set of 30 stopped after 12$/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('history-filter-preset:Quads 155'));
    expect(screen.getByTestId('history-sets')).toHaveTextContent(/1 of 1 session$/);
  });

  it('says nothing about sets when no session had one', async () => {
    await render(<Harness />);
    expect(screen.queryByTestId('history-sets')).toBeNull();
    expect(screen.queryByTestId('history-rounds')).toBeNull();
  });

  it('counts the rounds of sets that had every set done', async () => {
    const MIN = 60_000;
    const set = (minutesAgo: number, n: number, sets: number, extra: Partial<SessionRecord> = {}) =>
      record(
        NOW - minutesAgo * MIN,
        { '4': 20 },
        {},
        {
          preset: 'Quads 155',
          set: 20,
          round: { set: n, sets },
          ...extra,
        },
      );
    const rounds = [
      set(10, 2, 2, { bpm: 140, preset: undefined }),
      set(13, 1, 2, { bpm: 140, preset: undefined }),
      set(40, 2, 3),
      set(43, 1, 3),
      set(70, 1, 2, { tosses: 12, timesCalled: { '4': 12 } }),
    ];
    await render(<Harness initial={rounds} />);
    expect(screen.getByTestId('history-rounds')).toHaveTextContent(
      'All sets done in 1 of 3 rounds',
    );
    expect(screen.getByTestId('history-sets')).toHaveTextContent('Set finished in 4 of 5 sessions');
    // The count follows the filter.
    await fireEvent.press(screen.getByTestId('history-filter-preset:Quads 155'));
    expect(screen.getByTestId('history-rounds')).toHaveTextContent(/0 of 2 rounds$/);
  });

  it('marks the sessions whose calls leaned towards the dropped ones', async () => {
    const focused = [
      record(NOW - 1000, { '2.5': 4 }, { '2.5': 2 }, { preset: 'Quads 155', focusDropped: true }),
      record(NOW - DAY, { '2.5': 4 }, { '2.5': 1 }, { preset: 'Quads 155' }),
      record(NOW - 2 * DAY, { '5': 4 }, {}, { bpm: 120, focusDropped: true }),
    ];
    await render(<Harness initial={focused} />);
    expect(screen.getByTestId('history-focus')).toHaveTextContent(
      'Dropped calls more often in 2 of 3 sessions',
    );
    expect(screen.getByTestId(`history-focus-${NOW - 1000}`)).toHaveTextContent(
      'Drops called more',
    );
    expect(screen.queryByTestId(`history-focus-${NOW - DAY}`)).toBeNull();
    expect(
      screen.getByLabelText(/^Today .*16-count phrase, dropped calls more often$/),
    ).toBeTruthy();
    // A call's detail marks them too.
    await fireEvent.press(screen.getByTestId('history-trend-2.5'));
    expect(screen.getByTestId(`call-detail-focus-${NOW - 1000}`)).toBeTruthy();
    expect(screen.queryByTestId(`call-detail-focus-${NOW - DAY}`)).toBeNull();
    // The count follows the filter.
    await fireEvent.press(screen.getByTestId('history-filter-preset:Quads 155'));
    expect(screen.getByTestId('history-focus')).toHaveTextContent(/1 of 2 sessions$/);
  });

  it('marks the sessions that were resumed, for the screen reader too', async () => {
    const resumed = [
      record(NOW - 1000, { '5': 4 }, {}, { resumed: 1 }),
      record(NOW - DAY, { '5': 4 }, {}),
      record(NOW - 2 * DAY, { '5': 4 }, {}, { resumed: 2 }),
    ];
    await render(<Harness initial={resumed} />);
    expect(screen.getByTestId(`history-resumed-${NOW - 1000}`)).toHaveTextContent('Resumed');
    expect(screen.getByTestId(`history-resumed-${NOW - 2 * DAY}`)).toHaveTextContent('Resumed 2×');
    expect(screen.queryByTestId(`history-resumed-${NOW - DAY}`)).toBeNull();
    expect(screen.getByLabelText(/^Today .*16-count phrase, resumed once$/)).toBeTruthy();
    expect(screen.getByLabelText(/16-count phrase, resumed 2 times$/)).toBeTruthy();
  });

  it('adds the time away to a resumed row when it was saved', async () => {
    const away = [
      record(NOW - 1000, { '5': 4 }, {}, { resumed: 1, awayMs: 4 * 60_000 }),
      record(NOW - DAY, { '5': 4 }, {}, { resumed: 2 }),
    ];
    await render(<Harness initial={away} />);
    expect(screen.getByTestId(`history-resumed-${NOW - 1000}`)).toHaveTextContent(
      'Resumed · 4 min away',
    );
    expect(screen.getByTestId(`history-resumed-${NOW - DAY}`)).toHaveTextContent('Resumed 2×');
    expect(
      screen.getByLabelText(/^Today .*16-count phrase, resumed once, 4 minutes away$/),
    ).toBeTruthy();
  });

  it('says nothing about it when no session had it on', async () => {
    await render(<Harness />);
    expect(screen.queryByTestId('history-focus')).toBeNull();
    expect(screen.queryByText('Drops called more')).toBeNull();
  });

  it('shares only the sessions the filter shows', async () => {
    const onShare = jest.fn(async (sessions: readonly SessionRecord[]) =>
      sessions.length === 2 ? 'Shared 2 sessions' : null,
    );
    await render(<Harness onShare={onShare} />);
    await fireEvent.press(screen.getByTestId('history-filter-preset:Quads 155'));
    await fireEvent.press(screen.getByTestId('history-share'));
    expect(onShare).toHaveBeenCalledWith(
      [HISTORY[0], HISTORY[1]],
      expect.stringContaining('Quads 155'),
    );
    expect((await screen.findByTestId('history-share-note')).props.children).toBe(
      'Shared 2 sessions',
    );
  });

  it('labels the calls dropped most and their trend as counts', async () => {
    await render(<Harness />);
    expect(screen.getByTestId('history-hardest-2.5').props.children).toBe('2 and');
    expect(screen.getByLabelText(/^2 and: caught 50%, then 75%, over 2 sessions/)).toBeTruthy();
  });

  it('names them by rotation, and opens the details with the count', async () => {
    await render(<Harness names={NAMES} />);
    expect(screen.getByTestId('history-hardest-2.5').props.children).toBe('Double');
    expect(screen.getByLabelText(/^Double: caught 50%, then 75%, over 2 sessions/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('history-trend-2.5'));
    expect(screen.getByText('Double (2 and) — every session')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('history-call-detail-close'));
    expect(screen.queryByText('Double (2 and) — every session')).toBeNull();
  });

  it('deletes a session with Undo', async () => {
    await render(<Harness />);
    await fireEvent.press(screen.getByTestId('history-edit'));
    await fireEvent.press(screen.getByTestId(`history-delete-${NOW - 1000}`));
    expect(screen.getByLabelText(/^Undo: Deleted Today/)).toBeTruthy();
    expect(screen.getByLabelText('2 sessions, 8 tosses, 75% caught, 2:00 in total')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('history-undo'));
    expect(screen.getByLabelText('3 sessions, 16 tosses, 81% caught, 3:00 in total')).toBeTruthy();
  });

  it('under a filter, deletes only the part of a mixed session shown, with Undo', async () => {
    const part = (bpm: number, tosses: number, drops: number, preset?: string): SessionPart => ({
      bpm,
      phraseLength: 16,
      ...(preset ? { preset } : {}),
      durationMs: 30_000,
      tosses,
      drops,
      timesCalled: { '5': tosses },
      timesDropped: drops ? { '5': drops } : {},
    });
    // Warmed up hand-tuned at 140, then Quads 155.
    const mixed = record(
      NOW - 500,
      { '5': 8 },
      { '5': 1 },
      { preset: 'Quads 155', parts: [part(140, 4, 1), part(155, 4, 0, 'Quads 155')] },
    );
    await render(<Harness initial={[mixed, ...HISTORY]} />);
    await fireEvent.press(screen.getByTestId('history-edit'));
    // Unfiltered, the row is the whole session: no note, a plain delete label.
    expect(screen.queryByTestId('history-part-note')).toBeNull();
    await fireEvent.press(screen.getByTestId('history-filter-preset:Quads 155'));
    expect(screen.getByTestId('history-part-note')).toBeTruthy();
    expect(screen.getByLabelText(/^Delete Quads 155 · 155 BPM from session Today/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId(`history-delete-${NOW - 500}`));
    expect(screen.getByLabelText(/^Undo: Deleted Quads 155 · 155 BPM from Today/)).toBeTruthy();
    expect(screen.getByLabelText(/^2 sessions, 12 tosses, 75% caught/)).toBeTruthy();
    // The warm-up is still there under All.
    await fireEvent.press(screen.getByTestId('history-filter-all'));
    expect(screen.getByLabelText(/^4 sessions, 20 tosses, 80% caught/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('history-undo'));
    expect(screen.getByLabelText(/^4 sessions, 24 tosses, 83% caught/)).toBeTruthy();
  });

  it('under a filter, "Delete these N" deletes what is shown (one part of a mixed session)', async () => {
    const part = (bpm: number, tosses: number, drops: number, preset?: string): SessionPart => ({
      bpm,
      phraseLength: 16,
      ...(preset ? { preset } : {}),
      durationMs: 30_000,
      tosses,
      drops,
      timesCalled: { '5': tosses },
      timesDropped: drops ? { '5': drops } : {},
    });
    const mixed = record(
      NOW - 500,
      { '5': 8 },
      { '5': 1 },
      { preset: 'Quads 155', parts: [part(140, 4, 1), part(155, 4, 0, 'Quads 155')] },
    );
    await render(<Harness initial={[mixed, ...HISTORY]} />);
    await fireEvent.press(screen.getByTestId('history-edit'));
    // Unfiltered there is only "Clear all history".
    expect(screen.queryByTestId('history-delete-shown')).toBeNull();
    expect(screen.queryByTestId('history-clear-hint')).toBeNull();
    await fireEvent.press(screen.getByTestId('history-filter-preset:Quads 155'));
    expect(screen.getByText('Delete these 3')).toBeTruthy();
    // One red link under a filter: "Clear all history" waits for All.
    expect(screen.queryByTestId('history-clear')).toBeNull();
    expect(screen.getByTestId('history-clear-hint')).toHaveTextContent(
      'To clear all history, take the filter off.',
    );
    await fireEvent.press(screen.getByTestId('history-delete-shown'));
    expect(screen.getByText('Delete the 3 sessions shown?')).toBeTruthy();
    expect(screen.getByTestId('history-delete-shown-note')).toHaveTextContent(
      'Quads 155 — mixed sessions keep their other parts.',
    );
    // Only one confirm at a time, and no hint beside it.
    expect(screen.queryByTestId('history-clear')).toBeNull();
    expect(screen.queryByTestId('history-clear-hint')).toBeNull();
    await fireEvent.press(screen.getByTestId('history-delete-shown-cancel'));
    expect(screen.queryByText('Delete the 3 sessions shown?')).toBeNull();
    expect(screen.getByTestId('history-clear-hint')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('history-delete-shown'));
    await fireEvent.press(screen.getByTestId('history-delete-shown-confirm'));
    expect(screen.getByLabelText(/^Undo: Deleted 3 sessions \(Quads 155\)/)).toBeTruthy();
    // The warm-up and the 120 BPM session are left; the Quads 155 chip is gone.
    expect(screen.getByLabelText(/^2 sessions, 8 tosses/)).toBeTruthy();
    expect(screen.queryByTestId('history-filter-preset:Quads 155')).toBeNull();
    await fireEvent.press(screen.getByTestId('history-undo'));
    // Undo brings the sessions back, and with them the chosen filter.
    expect(screen.getByLabelText(/^3 sessions, 16 tosses, 81% caught/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('history-filter-all'));
    expect(screen.getByLabelText(/^4 sessions, 24 tosses, 83% caught/)).toBeTruthy();
    // Back on All, "Clear all history" is back.
    expect(screen.getByTestId('history-clear')).toBeTruthy();
    expect(screen.queryByTestId('history-clear-hint')).toBeNull();
  });

  it('keeps an open "Delete all" question when a filter is chosen under it', async () => {
    await render(<Harness />);
    await fireEvent.press(screen.getByTestId('history-edit'));
    await fireEvent.press(screen.getByTestId('history-clear'));
    await fireEvent.press(screen.getByTestId('history-filter-preset:Quads 155'));
    expect(screen.getByText('Delete all 3 sessions?')).toBeTruthy();
    expect(screen.queryByTestId('history-delete-shown')).toBeNull();
    expect(screen.queryByTestId('history-clear-hint')).toBeNull();
    await fireEvent.press(screen.getByTestId('history-clear-cancel'));
    expect(screen.getByTestId('history-delete-shown')).toBeTruthy();
    expect(screen.getByTestId('history-clear-hint')).toBeTruthy();
  });

  it('hides "Delete these N" when the filter shows every session whole', async () => {
    const quads = HISTORY.slice(0, 2);
    await render(<Harness initial={quads} />);
    await fireEvent.press(screen.getByTestId('history-edit'));
    expect(screen.queryByTestId('history-delete-shown')).toBeNull();
    expect(screen.getByTestId('history-clear')).toBeTruthy();
  });

  it('asks before clearing everything, and can bring it all back', async () => {
    await render(<Harness />);
    await fireEvent.press(screen.getByTestId('history-edit'));
    await fireEvent.press(screen.getByTestId('history-clear'));
    expect(screen.getByText('Delete all 3 sessions?')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('history-clear-cancel'));
    expect(screen.queryByText('Delete all 3 sessions?')).toBeNull();
    await fireEvent.press(screen.getByTestId('history-clear'));
    await fireEvent.press(screen.getByTestId('history-clear-confirm'));
    expect(screen.getByText('No sessions saved.')).toBeTruthy();
    expect(screen.getByText('Deleted 3 sessions')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('history-undo'));
    expect(screen.getByLabelText(/^3 sessions, 16 tosses/)).toBeTruthy();
  });
});
