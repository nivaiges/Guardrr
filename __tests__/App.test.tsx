/**
 * The whole App under fake timers: the practice page, Start → count-in →
 * call → Stop, History saved on Stop (in storage and on the settings page),
 * leaving the screen mid-session (stop + Resume), a preset applied from the
 * settings page, Drop and the History card, the swipe hint retiring on the
 * first visit to settings, Start changes now, and the side-by-side layout with
 * the phone on its side, and margins clear of a notch. Clicks, speech, haptics, keep-awake, the camera and
 * sharing are replaced by recorders; storage is the AsyncStorage jest mock,
 * so the real settings / history / preset stores run.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AppState, AppStateStatus, StyleSheet } from 'react-native';
import * as SafeArea from 'react-native-safe-area-context';

import App from '../App';
import { HISTORY_STORAGE_KEY, SETTINGS_STORAGE_KEY, serializeSettings } from '../src/engine';
import { DEFAULT_PRACTICE_SETTINGS } from '../src/engine/storedSettings';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: () => Promise.resolve(),
  hide: () => {},
}));

jest.mock('expo-system-ui', () => ({ setBackgroundColorAsync: () => Promise.resolve() }));

const mockSpoken: string[] = [];
const mockClicks: string[] = [];

jest.mock('../src/audio', () => ({
  configurePracticeAudio: () => Promise.resolve(),
  createClickPlayer: () => ({
    play: (kind: string) => mockClicks.push(kind),
    release: () => {},
  }),
  createVoice: () => ({
    say: (text: string) => mockSpoken.push(text),
    stop: () => {},
  }),
  useCallVoices: () => ({ voices: [], reload: () => {} }),
}));

const mockScreenHold = jest.fn();
jest.mock('../src/feedback', () => ({
  createHapticPlayer: () => ({ play: () => {}, stop: () => {} }),
  useKeepAwakeWhile: () => {},
  useScreenHoldWhile: (...args: unknown[]) => mockScreenHold(...args),
}));

jest.mock('../src/components/CameraBackdrop', () => ({ CameraBackdrop: () => null }));

jest.mock('../src/sharing', () => ({
  shareHistory: () => Promise.resolve({ kind: 'shared' }),
  shareOutcomeMessage: () => null,
}));

/** 120 BPM: a count every 500 ms. 8-count phrases, only 5s, called 4 early, 8-count count-in. */
const MS_PER_COUNT = 500;
const SAVED = {
  ...DEFAULT_PRACTICE_SETTINGS,
  bpm: 120,
  toss: { phraseLength: 8, leadCounts: 4, allowedTossCounts: [5], allowRepeats: true },
  cue: { ...DEFAULT_PRACTICE_SETTINGS.cue, countOff: false },
  countIn: 8,
  // Seen, so the practice page link has its short text.
  swipeHintSeen: true,
};

/** Listeners the App registered with AppState (lock button, app switch). */
let appStateListeners: ((state: AppStateStatus) => void)[] = [];

async function renderApp(saved = SAVED) {
  await AsyncStorage.setItem(SETTINGS_STORAGE_KEY, serializeSettings(saved));
  await render(<App />);
  // Let the stores read storage (promises) and the settings apply.
  await act(async () => {
    jest.advanceTimersByTime(10);
  });
}

async function playMs(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

async function storedHistory(): Promise<
  {
    startedAt: number;
    tosses: number;
    bpm: number;
    drops?: number;
    phraseLength: number;
    goal?: number;
    focusDropped?: boolean;
    round?: { set: number; sets: number };
  }[]
> {
  const json = await AsyncStorage.getItem(HISTORY_STORAGE_KEY);
  if (!json) return [];
  const parsed = JSON.parse(json);
  return parsed.sessions ?? [];
}

beforeEach(async () => {
  jest.useFakeTimers();
  mockSpoken.length = 0;
  mockClicks.length = 0;
  mockScreenHold.mockClear();
  appStateListeners = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    appStateListeners.push(listener as (state: AppStateStatus) => void);
    return {
      remove: () => {
        appStateListeners = appStateListeners.filter((l) => l !== listener);
      },
    } as ReturnType<typeof AppState.addEventListener>;
  });
  await AsyncStorage.clear();
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('App', () => {
  it('opens on the practice page with the saved tempo and phrase', async () => {
    await renderApp();
    expect(screen.getByText('120 BPM · 8 counts · call on 5')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Start practice' })).toBeTruthy();
    expect(screen.getByText('Settings & stats ›')).toBeTruthy();
    expect(screen.getByTestId('display-count')).toHaveTextContent('–');
  });

  it('starts, counts in, calls the toss, and saves the session to History on Stop', async () => {
    await renderApp();
    await fireEvent.press(screen.getByRole('button', { name: 'Start practice' }));
    expect(screen.getByRole('button', { name: 'Stop practice' })).toBeTruthy();
    expect(mockClicks.length).toBeGreaterThan(0);

    // The call is spoken 4 counts before the release (count 5 of the count-in).
    await playMs(4 * MS_PER_COUNT + 10);
    expect(mockSpoken).toContain('five');

    // Through the first release and catch, then the next call, then Stop.
    await playMs(10 * MS_PER_COUNT);
    expect(screen.getByTestId('display-count')).not.toHaveTextContent('–');
    await fireEvent.press(screen.getByRole('button', { name: 'Stop practice' }));
    expect(screen.getByRole('button', { name: 'Start practice' })).toBeTruthy();
    await playMs(10);

    const sessions = await storedHistory();
    expect(sessions).toHaveLength(1);
    expect(sessions[0]).toMatchObject({ bpm: 120 });
    expect(sessions[0].tosses).toBeGreaterThanOrEqual(1);

    // Nothing more is spoken after Stop.
    const spokenAtStop = mockSpoken.length;
    await playMs(20 * MS_PER_COUNT);
    expect(mockSpoken).toHaveLength(spokenAtStop);
  });

  it('saves a second session as its own History entry', async () => {
    await renderApp();
    for (let i = 0; i < 2; i++) {
      await fireEvent.press(screen.getByRole('button', { name: 'Start practice' }));
      await playMs(14 * MS_PER_COUNT);
      await fireEvent.press(screen.getByRole('button', { name: 'Stop practice' }));
      await playMs(1_000);
    }
    expect(await storedHistory()).toHaveLength(2);
  });

  it('stops when the app leaves the screen, saves the session and offers Resume', async () => {
    await renderApp();
    await fireEvent.press(screen.getByRole('button', { name: 'Start practice' }));
    await playMs(14 * MS_PER_COUNT);
    expect(appStateListeners.length).toBeGreaterThan(0);

    await act(async () => {
      for (const l of appStateListeners) l('background');
    });
    await playMs(10);
    expect(screen.getByRole('button', { name: 'Start practice' })).toBeTruthy();
    expect(screen.getByTestId('interrupted-note')).toHaveTextContent(
      /Stopped when Guardrr left the screen, after 1 toss/,
    );
    expect(await storedHistory()).toHaveLength(1);

    // Back on the screen: Resume continues the same session (same History entry).
    await act(async () => {
      for (const l of appStateListeners) l('active');
    });
    await fireEvent.press(screen.getByTestId('resume-practice'));
    expect(screen.getByRole('button', { name: 'Stop practice' })).toBeTruthy();
    expect(screen.queryByTestId('interrupted-note')).toBeNull();
    await playMs(14 * MS_PER_COUNT);
    await fireEvent.press(screen.getByRole('button', { name: 'Stop practice' }));
    await playMs(10);
    const sessions = await storedHistory();
    expect(sessions).toHaveLength(1);
    expect(sessions[0].tosses).toBeGreaterThanOrEqual(2);
  });

  it('offers Resume for two minutes after a plain Stop, in the same session', async () => {
    await renderApp();
    // Stop before the first toss: nothing to resume, no note.
    await fireEvent.press(screen.getByRole('button', { name: 'Start practice' }));
    await playMs(4 * MS_PER_COUNT);
    await fireEvent.press(screen.getByRole('button', { name: 'Stop practice' }));
    expect(screen.queryByTestId('interrupted-note')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Start practice' }));
    await playMs(14 * MS_PER_COUNT);
    await fireEvent.press(screen.getByRole('button', { name: 'Stop practice' }));
    await playMs(10);
    expect(screen.getByTestId('interrupted-note')).toHaveTextContent(
      /^Stopped after 1 toss \(0:0\d\), saved in History\. Resume within 2 minutes keeps counting this session; Start begins a new one\.$/,
    );
    expect(screen.getByRole('button', { name: 'Resume practice at toss 2' })).toBeTruthy();
    const before = await storedHistory();

    // A minute later Resume still continues the same History entry.
    await playMs(60_000);
    await fireEvent.press(screen.getByTestId('resume-practice'));
    expect(screen.queryByTestId('interrupted-note')).toBeNull();
    await playMs(14 * MS_PER_COUNT);
    await fireEvent.press(screen.getByRole('button', { name: 'Stop practice' }));
    await playMs(10);
    const sessions = await storedHistory();
    expect(sessions).toHaveLength(1);
    expect(sessions[0].startedAt).toBe(before.at(-1)?.startedAt);
    expect(sessions[0].tosses).toBeGreaterThanOrEqual(2);

    // Past two minutes the offer and its note are gone; Start begins a new session.
    expect(screen.getByTestId('resume-practice')).toBeTruthy();
    await playMs(2 * 60_000 + 10);
    expect(screen.queryByTestId('interrupted-note')).toBeNull();
    expect(screen.queryByTestId('resume-practice')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Start practice' }));
    await playMs(14 * MS_PER_COUNT);
    await fireEvent.press(screen.getByRole('button', { name: 'Stop practice' }));
    await playMs(10);
    expect(await storedHistory()).toHaveLength(2);
  });

  it('applies a preset from the settings page and saves it', async () => {
    await renderApp();
    await fireEvent.press(screen.getByTestId('go-to-settings'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Big tosses' }));
    // Settings are saved half a second after the last change (debounced).
    await playMs(600);
    expect(screen.getByText('108 BPM · 16 counts · call on 9')).toBeTruthy();
    const stored = JSON.parse((await AsyncStorage.getItem(SETTINGS_STORAGE_KEY)) ?? '{}');
    expect(stored).toMatchObject({ bpm: 108, toss: { phraseLength: 16, leadCounts: 8 } });
  });
  it('marks a drop, keeps it after Stop and shows it on the History card', async () => {
    await renderApp();
    expect(screen.queryByRole('button', { name: /^Drop/ })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Start practice' }));
    // Count-in (8), then the release on 1 and the catch on 5: two counts after it.
    await playMs(15 * MS_PER_COUNT);
    await fireEvent.press(screen.getByRole('button', { name: /^Drop/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Stop practice' }));
    await playMs(10);

    const sessions = await storedHistory();
    expect(sessions).toHaveLength(1);
    expect(sessions[0]).toMatchObject({ tosses: 1, drops: 1 });

    await fireEvent.press(screen.getByTestId('go-to-settings'));
    expect(screen.getByLabelText(/^1 session, 1 toss, 0% caught,/)).toBeTruthy();
    expect(
      screen.getByLabelText(/: 1 toss, 1 dropped, 0% caught, .*120 BPM, 8-count phrase$/),
    ).toBeTruthy();
  });

  it('counts towards a streak goal, stops there, says it, and keeps going in the same session', async () => {
    await renderApp({ ...SAVED, streakGoal: { count: 3, stop: true } });
    expect(screen.getByTestId('goal-progress')).toHaveTextContent('Goal: 3 in a row');
    await fireEvent.press(screen.getByRole('button', { name: 'Start practice' }));
    // Count-in (8), tosses released on counts 9, 17 and 25 and caught four counts later.
    await playMs(22 * MS_PER_COUNT);
    expect(screen.getByTestId('goal-progress')).toHaveTextContent('2 of 3 in a row');
    // The third catch is on count 29; the goal waits two counts for a Drop.
    await playMs(7 * MS_PER_COUNT);
    expect(screen.getByTestId('goal-progress')).toHaveTextContent('✓ 3 in a row');
    expect(screen.getByRole('button', { name: 'Stop practice' })).toBeTruthy();
    expect(mockSpoken).not.toContain('three in a row');
    await playMs(MS_PER_COUNT);
    expect(screen.getByRole('button', { name: 'Start practice' })).toBeTruthy();
    expect(mockSpoken.at(-1)).toBe('three in a row');
    expect(screen.getByTestId('interrupted-note')).toHaveTextContent(
      /^3 in a row! Goal reached after 3 tosses \(0:15\), saved in History\./,
    );
    expect(await storedHistory()).toHaveLength(1);
    expect(screen.getByTestId('history-goals')).toHaveTextContent(/reached in 1 of 1 session$/);

    // A drop noticed only now takes the goal back, in History too.
    await fireEvent.press(screen.getByRole('button', { name: /^Drop/ }));
    expect(screen.getByTestId('interrupted-note')).toHaveTextContent(/^Marked as a drop/);
    expect(screen.getByText('2 of 3 in a row')).toBeTruthy();

    // Changing the goal after Stop doesn't relabel the session.
    await fireEvent.press(screen.getByRole('radio', { name: '10 caught in a row' }));
    expect(screen.getByText('2 of 3 in a row')).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: '3 caught in a row' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Undo drop' }));

    // Keep going: the same session, on to 6 in a row.
    await fireEvent.press(screen.getByRole('button', { name: 'Keep going at toss 4' }));
    expect(screen.getByRole('button', { name: 'Stop practice' })).toBeTruthy();
    await playMs(14 * MS_PER_COUNT);
    expect(screen.getByTestId('goal-progress')).toHaveTextContent('4 of 6 in a row');
    await playMs(16 * MS_PER_COUNT + 10);
    expect(mockSpoken.at(-1)).toBe('six in a row');
    expect(screen.getByRole('button', { name: 'Start practice' })).toBeTruthy();
    const sessions = await storedHistory();
    expect(sessions).toHaveLength(1);
    expect(sessions[0]).toMatchObject({ tosses: 6, goal: 3 });
  });

  it('marks a session in History when dropped calls came up more often', async () => {
    await renderApp({ ...SAVED, focusDropped: true });
    await fireEvent.press(screen.getByRole('button', { name: 'Start practice' }));
    await playMs(14 * MS_PER_COUNT);
    await fireEvent.press(screen.getByRole('button', { name: 'Stop practice' }));
    const [session] = await storedHistory();
    expect(session).toMatchObject({ tosses: 1, focusDropped: true });
    expect(screen.getByTestId('history-focus')).toHaveTextContent(
      'Dropped calls more often in 1 of 1 session',
    );
    // Turning it off after Stop doesn't relabel the session.
    await fireEvent.press(screen.getByRole('switch', { name: /drop more often/i }));
    expect(screen.getByTestId(`history-focus-${session.startedAt}`)).toBeTruthy();
  });

  it('says a streak goal and plays on, when the phrase leaves room before the next call', async () => {
    const goal = { count: 3, stop: false };
    await renderApp({
      ...SAVED,
      streakGoal: goal,
      toss: { ...SAVED.toss, phraseLength: 16 },
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Start practice' }));
    // Third release on count 41, caught on 45, said on 47; the next call is on 53.
    await playMs(45.5 * MS_PER_COUNT);
    expect(mockSpoken).not.toContain('three in a row');
    await playMs(MS_PER_COUNT);
    expect(mockSpoken.at(-1)).toBe('three in a row');
    await playMs(6 * MS_PER_COUNT);
    expect(mockSpoken.at(-1)).toBe('five');
    expect(screen.getByRole('button', { name: 'Stop practice' })).toBeTruthy();
    expect(mockSpoken.filter((t) => t === 'three in a row')).toHaveLength(1);
  });

  it('only shows a streak goal when the next call comes with the catch', async () => {
    await renderApp({ ...SAVED, streakGoal: { count: 3, stop: false } });
    await fireEvent.press(screen.getByRole('button', { name: 'Start practice' }));
    await playMs(31.5 * MS_PER_COUNT);
    expect(screen.getByTestId('goal-progress')).toHaveTextContent('✓ 3 in a row');
    expect(new Set(mockSpoken)).toEqual(new Set(['five']));
  });

  it('sets and saves the streak goal from the settings page', async () => {
    await renderApp();
    expect(screen.queryByTestId('goal-progress')).toBeNull();
    await fireEvent.press(screen.getByTestId('go-to-settings'));
    expect(screen.queryByLabelText('Stop when I get there')).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: '10 caught in a row' }));
    await fireEvent(screen.getByLabelText('Stop when I get there'), 'valueChange', true);
    expect(screen.getByTestId('streak-goal-note')).toHaveTextContent(
      /^Stops at 10 in a row and says “ten in a row”/,
    );
    expect(screen.getByTestId('goal-progress')).toHaveTextContent('Goal: 10 in a row');
    await playMs(1000);
    const stored = JSON.parse((await AsyncStorage.getItem(SETTINGS_STORAGE_KEY)) ?? '{}');
    expect(stored.streakGoal).toEqual({ count: 10, stop: true });
  });

  it('counts the streak on the practice page without a goal, when asked', async () => {
    await renderApp({ ...SAVED, showStreak: true });
    expect(screen.getByTestId('goal-progress')).toHaveTextContent('Streak: 0 in a row');
    await fireEvent.press(screen.getByRole('button', { name: 'Start practice' }));
    // Count-in (8), tosses released on counts 9 and 17, caught on 13 and 21.
    await playMs(22 * MS_PER_COUNT);
    expect(screen.getByTestId('goal-progress')).toHaveTextContent('2 in a row');
    expect(screen.getByLabelText('Streak: 2 caught in a row')).toBeTruthy();
    // The third toss (released on 25) marked as a drop while it's in the air.
    await playMs(4 * MS_PER_COUNT);
    await fireEvent.press(screen.getByRole('button', { name: /^Drop/ }));
    await playMs(4 * MS_PER_COUNT);
    expect(screen.getByTestId('goal-progress')).toHaveTextContent('0 in a row · best 2');
    // Nothing is spoken for it: the streak goal's "ten in a row" needs a goal.
    expect(new Set(mockSpoken)).toEqual(new Set(['five']));
  });

  it('turns "Show my streak" on from the Goal settings, only without a goal', async () => {
    await renderApp();
    expect(screen.queryByTestId('goal-progress')).toBeNull();
    await fireEvent.press(screen.getByTestId('go-to-settings'));
    await fireEvent(screen.getByLabelText('Show my streak while practicing'), 'valueChange', true);
    expect(screen.getByTestId('show-streak-note')).toHaveTextContent(/counts catches in a row/);
    expect(screen.getByTestId('goal-progress')).toHaveTextContent('Streak: 0 in a row');
    // A goal counts the streak itself: the toggle steps aside (and stays saved).
    await fireEvent.press(screen.getByRole('radio', { name: '10 caught in a row' }));
    expect(screen.queryByLabelText('Show my streak while practicing')).toBeNull();
    expect(screen.getByTestId('goal-progress')).toHaveTextContent('Goal: 10 in a row');
    await playMs(1000);
    const stored = JSON.parse((await AsyncStorage.getItem(SETTINGS_STORAGE_KEY)) ?? '{}');
    expect(stored.showStreak).toBe(true);
  });

  it('stops by itself after a toss set, says "done" and saves the set', async () => {
    await renderApp({ ...SAVED, tossSet: 10 });
    expect(screen.getByTestId('goal-progress')).toHaveTextContent('Set: 10 tosses');
    await fireEvent.press(screen.getByRole('button', { name: 'Start practice' }));
    // Count-in (8), then releases on counts 9, 17, 25, … 81; the set ends on count 89.
    await playMs(25 * MS_PER_COUNT);
    expect(screen.getByTestId('goal-progress')).toHaveTextContent('Toss 3 of 10');
    expect(screen.getByLabelText('Set: toss 3 of 10')).toBeTruthy();
    await playMs(62 * MS_PER_COUNT);
    expect(screen.getByTestId('goal-progress')).toHaveTextContent('✓ Toss 10 of 10');
    expect(screen.getByRole('button', { name: 'Stop practice' })).toBeTruthy();
    expect(mockSpoken.filter((t) => t === 'five')).toHaveLength(10);
    await playMs(MS_PER_COUNT);
    expect(screen.getByRole('button', { name: 'Start practice' })).toBeTruthy();
    expect(mockSpoken.at(-1)).toBe('done');
    // No call for an eleventh toss.
    expect(mockSpoken.filter((t) => t === 'five')).toHaveLength(10);
    expect(screen.getByTestId('interrupted-note')).toHaveTextContent(
      /^Set done: 10 tosses, 10 caught \(0:4\d\), saved in History\. Start begins the next set\.$/,
    );
    expect(screen.queryByTestId('resume-practice')).toBeNull();
    const sessions = await storedHistory();
    expect(sessions).toHaveLength(1);
    expect(sessions[0]).toMatchObject({ tosses: 10, set: 10 });
    // History says the set was finished.
    await fireEvent.press(screen.getByTestId('go-to-settings'));
    expect(screen.getByTestId('history-sets')).toHaveTextContent('Set finished in 1 of 1 session');
    expect(screen.getByTestId(`history-set-${sessions[0].startedAt}`)).toHaveTextContent(
      '✓ Set of 10',
    );

    // Start begins the next set: a new session.
    await fireEvent.press(screen.getByRole('button', { name: 'Start practice' }));
    expect(screen.queryByTestId('interrupted-note')).toBeNull();
    expect(screen.getByTestId('goal-progress')).toHaveTextContent('Set: 10 tosses');
    await fireEvent.press(screen.getByRole('button', { name: 'Stop practice' }));
  });

  describe('rest between sets', () => {
    /**
     * Count-in (8) plus 10 phrases of 8, then the count where the set ends
     * (on its own act, so the App has rendered the last toss first).
     */
    async function playSetOf10() {
      await playMs(87 * MS_PER_COUNT);
      await playMs(MS_PER_COUNT);
    }

    it('counts the break down, says "next set", then starts the next set', async () => {
      await renderApp({ ...SAVED, tossSet: 10, setRest: 30 });
      await fireEvent.press(screen.getByRole('button', { name: 'Start practice' }));
      await playSetOf10();
      expect(screen.getByRole('button', { name: 'Start practice' })).toBeTruthy();
      expect(mockSpoken.at(-1)).toBe('done');
      expect(screen.getByTestId('interrupted-note')).toHaveTextContent(
        /^Set done: 10 tosses, 10 caught \(0:4\d\), saved in History\. Next set in 0:30\.$/,
      );
      await playMs(12_000);
      expect(screen.getByTestId('interrupted-note')).toHaveTextContent(/Next set in 0:1[78]\.$/);
      expect(mockSpoken.at(-1)).toBe('done');
      // Ten seconds before: "next set", once.
      await playMs(8_000);
      expect(mockSpoken.at(-1)).toBe('next set');
      await playMs(5_000);
      expect(mockSpoken.filter((t) => t === 'next set')).toHaveLength(1);
      expect(screen.getByRole('button', { name: 'Start practice' })).toBeTruthy();
      // The break runs out: the next set starts by itself, as a new session.
      await playMs(5_500);
      expect(screen.getByRole('button', { name: 'Stop practice' })).toBeTruthy();
      expect(screen.queryByTestId('interrupted-note')).toBeNull();
      expect(screen.getByTestId('goal-progress')).toHaveTextContent('Set: 10 tosses');
      await playMs(14 * MS_PER_COUNT);
      expect(screen.getByTestId('goal-progress')).toHaveTextContent('Toss 1 of 10');
      await fireEvent.press(screen.getByRole('button', { name: 'Stop practice' }));
      expect(await storedHistory()).toHaveLength(2);
    });

    it('stays stopped when asked, and Start begins the next set early', async () => {
      await renderApp({ ...SAVED, tossSet: 10, setRest: 60 });
      await fireEvent.press(screen.getByRole('button', { name: 'Start practice' }));
      await playSetOf10();
      expect(screen.getByTestId('interrupted-note')).toHaveTextContent(/Next set in 1:00\.$/);
      await fireEvent.press(
        screen.getByRole('button', { name: 'Stay stopped. Next set in 1 minute' }),
      );
      expect(screen.getByTestId('interrupted-note')).toHaveTextContent(
        /Start begins the next set\.$/,
      );
      expect(screen.queryByTestId('stay-stopped')).toBeNull();
      await playMs(70_000);
      expect(screen.getByRole('button', { name: 'Start practice' })).toBeTruthy();
      expect(mockSpoken).not.toContain('next set');

      // Another set, this time started early from the break.
      await fireEvent.press(screen.getByRole('button', { name: 'Start practice' }));
      await playSetOf10();
      expect(screen.getByTestId('stay-stopped')).toBeTruthy();
      await playMs(5_000);
      await fireEvent.press(screen.getByRole('button', { name: 'Start practice' }));
      expect(screen.queryByTestId('interrupted-note')).toBeNull();
      // The old countdown doesn't start anything later.
      await fireEvent.press(screen.getByRole('button', { name: 'Stop practice' }));
      await playMs(70_000);
      expect(screen.getByRole('button', { name: 'Start practice' })).toBeTruthy();
      expect(mockSpoken).not.toContain('next set');
    });

    it('drops the countdown when the app leaves the screen', async () => {
      await renderApp({ ...SAVED, tossSet: 10, setRest: 30 });
      await fireEvent.press(screen.getByRole('button', { name: 'Start practice' }));
      await playSetOf10();
      expect(screen.getByTestId('stay-stopped')).toBeTruthy();
      await act(async () => {
        for (const l of appStateListeners) l('background');
      });
      await act(async () => {
        for (const l of appStateListeners) l('active');
      });
      await playMs(40_000);
      expect(screen.getByRole('button', { name: 'Start practice' })).toBeTruthy();
      expect(screen.getByTestId('interrupted-note')).toHaveTextContent(
        /Start begins the next set\.$/,
      );
    });

    it('stops after the last set of a round, and Start begins a new round', async () => {
      await renderApp({ ...SAVED, tossSet: 10, setRest: 30, setCount: 2 });
      expect(screen.getByTestId('goal-progress')).toHaveTextContent('Set: 10 tosses · 2 sets');
      await fireEvent.press(screen.getByRole('button', { name: 'Start practice' }));
      expect(screen.getByTestId('goal-progress')).toHaveTextContent('Set 1 of 2: 10 tosses');
      await playMs(14 * MS_PER_COUNT);
      expect(screen.getByTestId('goal-progress')).toHaveTextContent('Toss 1 of 10 · Set 1 of 2');
      await playMs(73 * MS_PER_COUNT);
      await playMs(MS_PER_COUNT);
      expect(mockSpoken.at(-1)).toBe('done');
      expect(screen.getByTestId('interrupted-note')).toHaveTextContent(
        /^Set 1 of 2 done: 10 tosses, 10 caught \(0:4\d\), saved in History\. Next set in 0:30\.$/,
      );
      // The break runs out: set 2 of the same round.
      await playMs(30_500);
      expect(screen.getByRole('button', { name: 'Stop practice' })).toBeTruthy();
      expect(screen.getByTestId('goal-progress')).toHaveTextContent('Set 2 of 2: 10 tosses');
      // The break ended on a rest-timer tick, off the beat: play it in steps so
      // each toss and catch renders before the set ends.
      for (let i = 0; i < 90; i++) await playMs(MS_PER_COUNT);
      // The last set: no rest, "all sets done", the round added up.
      expect(mockSpoken.at(-1)).toBe('all sets done');
      expect(mockSpoken.filter((t) => t === 'done')).toHaveLength(1);
      expect(screen.queryByTestId('stay-stopped')).toBeNull();
      expect(screen.getByTestId('interrupted-note')).toHaveTextContent(
        /^All 2 sets done: 20 tosses, 20 caught \(1:\d\d practicing\), saved in History\. Start begins a new round\.$/,
      );
      await playMs(60_000);
      expect(screen.getByRole('button', { name: 'Start practice' })).toBeTruthy();
      const sessions = await storedHistory();
      expect(sessions).toHaveLength(2);
      // History knows which set of the round each was (newest first).
      expect(sessions.map((r) => r.round)).toEqual([
        { set: 2, sets: 2 },
        { set: 1, sets: 2 },
      ]);
      // A new round starts at set 1.
      await fireEvent.press(screen.getByRole('button', { name: 'Start practice' }));
      expect(screen.getByTestId('goal-progress')).toHaveTextContent('Set 1 of 2: 10 tosses');
      await fireEvent.press(screen.getByRole('button', { name: 'Stop practice' }));
    });

    it('builds up to tempo over a round, the last set at the saved tempo', async () => {
      await renderApp({ ...SAVED, tossSet: 10, setRest: 30, setCount: 2, tempoBuild: 10 });
      expect(screen.getByText(/110 → 120 BPM/)).toBeTruthy();
      await fireEvent.press(screen.getByRole('button', { name: 'Start practice' }));
      // Set 1 at 110 BPM: 88 counts of about 545 ms, played in steps.
      for (let i = 0; i < 100; i++) await playMs(MS_PER_COUNT);
      expect(mockSpoken.at(-1)).toBe('done');
      // The break shows the next set's tempo: the saved one, as it's the last.
      expect(screen.getByText(/^120 BPM/)).toBeTruthy();
      expect(screen.getByTestId('interrupted-note')).toHaveTextContent(
        /Next set in 0:[23]\d at 120 BPM\.$/,
      );
      // Ten seconds before, the voice names it too.
      await playMs(21_000);
      expect(mockSpoken.at(-1)).toBe('next set, 120');
      await playMs(9_500);
      expect(screen.getByTestId('goal-progress')).toHaveTextContent('Set 2 of 2: 10 tosses');
      await playMs(20 * MS_PER_COUNT);
      await fireEvent.press(screen.getByRole('button', { name: 'Stop practice' }));
      const sessions = await storedHistory();
      // History keeps each set's own tempo (newest first); the saved tempo never moved.
      expect(sessions.map((r) => r.bpm)).toEqual([120, 110]);
      expect(JSON.parse((await AsyncStorage.getItem(SETTINGS_STORAGE_KEY)) ?? '{}').bpm).toBe(120);
      // Start begins a new round, slow again.
      await fireEvent.press(screen.getByRole('button', { name: 'Start practice' }));
      expect(screen.getByText(/110 → 120 BPM/)).toBeTruthy();
      expect(screen.getByTestId('goal-progress')).toHaveTextContent('Set 1 of 2: 10 tosses');
      await fireEvent.press(screen.getByRole('button', { name: 'Stop practice' }));
    });

    it('keeps the round when Start begins the next set early, not after Stay stopped', async () => {
      await renderApp({ ...SAVED, tossSet: 10, setRest: 60, setCount: 3 });
      await fireEvent.press(screen.getByRole('button', { name: 'Start practice' }));
      await playSetOf10();
      await playMs(5_000);
      await fireEvent.press(screen.getByRole('button', { name: 'Start practice' }));
      expect(screen.getByTestId('goal-progress')).toHaveTextContent('Set 2 of 3: 10 tosses');
      await playSetOf10();
      expect(screen.getByTestId('interrupted-note')).toHaveTextContent(/^Set 2 of 3 done: /);
      await fireEvent.press(screen.getByTestId('stay-stopped'));
      await fireEvent.press(screen.getByRole('button', { name: 'Start practice' }));
      expect(screen.getByTestId('goal-progress')).toHaveTextContent('Set 1 of 3: 10 tosses');
      await fireEvent.press(screen.getByRole('button', { name: 'Stop practice' }));
    });

    it("doesn't rest after a set stopped early", async () => {
      await renderApp({ ...SAVED, tossSet: 10, setRest: 30 });
      await fireEvent.press(screen.getByRole('button', { name: 'Start practice' }));
      await playMs(30 * MS_PER_COUNT);
      await fireEvent.press(screen.getByRole('button', { name: 'Stop practice' }));
      expect(screen.queryByTestId('stay-stopped')).toBeNull();
      await playMs(40_000);
      expect(screen.getByRole('button', { name: 'Start practice' })).toBeTruthy();
    });
  });

  it('shows the streak goal and the set on one line', async () => {
    await renderApp({ ...SAVED, tossSet: 10, streakGoal: { count: 3, stop: false } });
    expect(screen.getByTestId('goal-progress')).toHaveTextContent(
      'Goal: 3 in a row · Set: 10 tosses',
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Start practice' }));
    await playMs(14 * MS_PER_COUNT);
    expect(screen.getByTestId('goal-progress')).toHaveTextContent('1 of 3 in a row · Toss 1 of 10');
    await fireEvent.press(screen.getByRole('button', { name: 'Stop practice' }));
  });

  it('sets and saves the toss set from the settings page', async () => {
    await renderApp();
    await fireEvent.press(screen.getByTestId('go-to-settings'));
    expect(screen.getByTestId('toss-set-note')).toHaveTextContent(/^Practice runs until Stop\./);
    await fireEvent.press(screen.getByRole('radio', { name: '20 tosses, then stop' }));
    // 8-count count-in plus 20 phrases of 8 at 120 BPM: 168 counts.
    expect(screen.getByTestId('toss-set-note')).toHaveTextContent(
      "Stops after the 20th toss's phrase: about 1:24 at 120 BPM.",
    );
    expect(screen.getByTestId('goal-progress')).toHaveTextContent('Set: 20 tosses');
    await playMs(1000);
    const stored = JSON.parse((await AsyncStorage.getItem(SETTINGS_STORAGE_KEY)) ?? '{}');
    expect(stored.tossSet).toBe(20);
  });

  it('offers a rest between sets once a set is on, and saves it', async () => {
    await renderApp();
    await fireEvent.press(screen.getByTestId('go-to-settings'));
    expect(screen.queryByTestId('set-rest')).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: '20 tosses, then stop' }));
    expect(screen.getByTestId('set-rest-note')).toHaveTextContent(
      'After a set, Start begins the next one.',
    );
    await fireEvent.press(
      screen.getByRole('radio', { name: '1 minute rest, then the next set starts by itself' }),
    );
    expect(screen.getByTestId('set-rest-note')).toHaveTextContent(
      /^After a set, a 1:00 break, then the next set starts by itself/,
    );
    await playMs(1000);
    const stored = JSON.parse((await AsyncStorage.getItem(SETTINGS_STORAGE_KEY)) ?? '{}');
    expect(stored.setRest).toBe(60);
    // No set, no rest row (the rest stays saved for the next set).
    await fireEvent.press(screen.getByRole('radio', { name: 'No set, practice until Stop' }));
    expect(screen.queryByTestId('set-rest')).toBeNull();
  });

  it('offers a number of sets once a rest is on, and saves it', async () => {
    await renderApp({ ...SAVED, tossSet: 20 });
    await fireEvent.press(screen.getByTestId('go-to-settings'));
    expect(screen.queryByTestId('set-count')).toBeNull();
    await fireEvent.press(
      screen.getByRole('radio', { name: '1 minute rest, then the next set starts by itself' }),
    );
    expect(screen.getByTestId('set-count-note')).toHaveTextContent(
      'Sets keep coming until Stop (or Stay stopped during a break).',
    );
    await fireEvent.press(screen.getByRole('radio', { name: '3 sets, then stop' }));
    expect(screen.getByTestId('set-count-note')).toHaveTextContent(
      /^3 sets of 20 with 1:00 rests: about \d+:\d\d in all, then practice stops/,
    );
    await playMs(1000);
    const stored = JSON.parse((await AsyncStorage.getItem(SETTINGS_STORAGE_KEY)) ?? '{}');
    expect(stored.setCount).toBe(3);
    // No rest, no sets row (the number stays saved).
    await fireEvent.press(
      screen.getByRole('radio', { name: 'No rest timer, Start begins the next set' }),
    );
    expect(screen.queryByTestId('set-count')).toBeNull();
  });

  it('offers building up to tempo once a number of sets is on, and saves it', async () => {
    await renderApp({ ...SAVED, tossSet: 20, setRest: 60 });
    await fireEvent.press(screen.getByTestId('go-to-settings'));
    expect(screen.queryByTestId('tempo-build')).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: '3 sets, then stop' }));
    expect(screen.getByTestId('tempo-build-note')).toHaveTextContent('Every set at 120 BPM.');
    const sameTempo = screen.getByTestId('set-count-note').props.children as string;
    await fireEvent.press(
      screen.getByRole('radio', { name: '10 BPM faster each set, the last set at your tempo' }),
    );
    expect(screen.getByTestId('tempo-build-note')).toHaveTextContent(
      'Sets at 100, 110 and 120 BPM: the last set is at your tempo.',
    );
    // Slower sets take longer: the round's time adds each set up at its own tempo.
    expect(screen.getByTestId('set-count-note')).not.toHaveTextContent(sameTempo);
    await playMs(1000);
    const stored = JSON.parse((await AsyncStorage.getItem(SETTINGS_STORAGE_KEY)) ?? '{}');
    expect(stored.tempoBuild).toBe(10);
    // No end, no build-up row (the step stays saved).
    await fireEvent.press(
      screen.getByRole('radio', { name: 'No end, sets keep coming until Stop' }),
    );
    expect(screen.queryByTestId('tempo-build')).toBeNull();
  });

  describe('Call the ones I drop more often', () => {
    const THREE_OR_FIVE = { ...SAVED, toss: { ...SAVED.toss, allowedTossCounts: [3, 5] } };
    /** A saved session in which half the 5s were dropped. */
    const FIVES_DROPPED = {
      startedAt: 1_000,
      durationMs: 60_000,
      bpm: 120,
      phraseLength: 8,
      tosses: 32,
      drops: 8,
      timesCalled: { '3': 16, '5': 16 },
      timesDropped: { '5': 8 },
    };

    async function fivesCalled(focusDropped: boolean): Promise<number> {
      await AsyncStorage.setItem(
        HISTORY_STORAGE_KEY,
        JSON.stringify({ version: 1, sessions: [FIVES_DROPPED] }),
      );
      mockSpoken.length = 0;
      // The same random seed every time.
      jest.spyOn(Math, 'random').mockReturnValue(0.3);
      await renderApp({ ...THREE_OR_FIVE, focusDropped });
      await fireEvent.press(screen.getByRole('button', { name: 'Start practice' }));
      await playMs(40 * 8 * MS_PER_COUNT);
      await fireEvent.press(screen.getByRole('button', { name: 'Stop practice' }));
      await screen.unmount();
      return mockSpoken.filter((t) => t === 'five').length;
    }

    it('calls a 5 more often when History says it gets dropped', async () => {
      const evenly = await fivesCalled(false);
      const focused = await fivesCalled(true);
      expect(evenly).toBeGreaterThan(12);
      expect(evenly).toBeLessThan(28);
      expect(focused).toBeGreaterThan(evenly);
      expect(focused).toBeLessThan(40);
    });

    it('is saved, and says what it does as drops are marked', async () => {
      await renderApp({ ...SAVED, toss: { ...SAVED.toss, allowedTossCounts: [5, 6] } });
      await fireEvent.press(screen.getByTestId('go-to-settings'));
      const toggle = screen.getByLabelText('Call the ones I drop more often');
      await fireEvent(toggle, 'valueChange', true);
      const note = () => screen.getByTestId('call-focus-note');
      expect(note()).toHaveTextContent(/^No drops marked around 120 BPM yet/);
      await playMs(600);
      const stored = JSON.parse((await AsyncStorage.getItem(SETTINGS_STORAGE_KEY)) ?? '{}');
      expect(stored.focusDropped).toBe(true);

      await fireEvent.press(screen.getByRole('button', { name: 'Start practice' }));
      await playMs(15 * MS_PER_COUNT);
      await fireEvent.press(screen.getByRole('button', { name: /^Drop/ }));
      expect(note()).toHaveTextContent(/^More often now: [56] \(2×\)\. From your recent drops/);
      await fireEvent.press(screen.getByRole('button', { name: 'Stop practice' }));
      await playMs(10);
      // Saved in History now: counted once, not twice.
      expect(note()).toHaveTextContent(/^More often now: [56] \(2×\)\. From your recent drops/);
    });
  });

  it('retires the swipe hint on the first visit to the settings page', async () => {
    await renderApp({ ...SAVED, swipeHintSeen: false });
    expect(screen.getByText('Swipe left for settings & stats ›')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('go-to-settings'));
    await playMs(600);
    expect(screen.getByText('Settings & stats ›')).toBeTruthy();
    const stored = JSON.parse((await AsyncStorage.getItem(SETTINGS_STORAGE_KEY)) ?? '{}');
    expect(stored).toMatchObject({ swipeHintSeen: true });
  });

  it('starts a phrase change now, in the same session, with Start changes now', async () => {
    await renderApp();
    await fireEvent.press(screen.getByRole('button', { name: 'Start practice' }));
    await playMs(14 * MS_PER_COUNT);
    await fireEvent.press(screen.getByTestId('go-to-settings'));

    // While practicing a new phrase length waits for its toss…
    await fireEvent.press(screen.getByRole('radio', { name: '16 counts' }));
    expect(screen.getByText('120 BPM · 8 counts · call on 5')).toBeTruthy();
    expect(screen.getByTestId('live-settings-note')).toBeTruthy();

    // …unless it's started now: the subtitle switches at once.
    await fireEvent.press(screen.getByTestId('apply-now'));
    expect(screen.getByText('120 BPM · 16 counts · call on 13')).toBeTruthy();
    expect(screen.queryByTestId('apply-now')).toBeNull();
    expect(screen.getByRole('button', { name: 'Stop practice' })).toBeTruthy();

    // Through the fresh count-in and the next toss in the 16-count phrase, then Stop.
    await playMs(26 * MS_PER_COUNT);
    await fireEvent.press(screen.getByRole('button', { name: 'Stop practice' }));
    await playMs(10);
    const sessions = await storedHistory();
    expect(sessions).toHaveLength(1);
    expect(sessions[0]).toMatchObject({ phraseLength: 16 });
    expect(sessions[0].tosses).toBeGreaterThanOrEqual(2);
  });

  it('goes side by side with the phone on its side, and back when it turns upright', async () => {
    const dims = jest.requireActual<{ default: () => unknown }>(
      'react-native/Libraries/Utilities/useWindowDimensions',
    );
    const window = { width: 844, height: 390, scale: 3, fontScale: 1 };
    const spy = jest.spyOn(dims, 'default').mockImplementation(() => window);
    await renderApp();
    expect(screen.getByTestId('display-count-column')).toContainElement(
      screen.getByTestId('display-count'),
    );
    // Practice works the same way: Start, through the count-in, Drop shows up.
    await fireEvent.press(screen.getByRole('button', { name: 'Start practice' }));
    await playMs(14 * MS_PER_COUNT);
    expect(screen.getByRole('button', { name: 'Drop' })).toBeTruthy();

    // Upright again: one column, and the session keeps going.
    spy.mockImplementation(() => ({ ...window, width: 390, height: 844 }));
    await fireEvent.press(screen.getByTestId('go-to-settings'));
    await fireEvent.press(screen.getByTestId('go-to-practice'));
    expect(screen.queryByTestId('display-count-column')).toBeNull();
    expect(screen.getByRole('button', { name: 'Stop practice' })).toBeTruthy();

    // On its side again, the note after leaving the screen takes the display's
    // place: the button column has no room for it.
    spy.mockImplementation(() => window);
    await act(async () => {
      for (const l of appStateListeners) l('background');
    });
    expect(screen.getByTestId('interrupted-note')).toBeTruthy();
    expect(screen.queryByTestId('display-count')).toBeNull();
    await fireEvent.press(screen.getByTestId('resume-practice'));
    expect(screen.queryByTestId('interrupted-note')).toBeNull();
    expect(screen.getByTestId('display-count-column')).toBeTruthy();
  });
  it('keeps clear of the Dynamic Island and the home indicator, upright and on its side', async () => {
    const style = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style);
    // No insets (the jest window, like the web): the old fixed margins.
    await renderApp();
    expect(style('practice-top-bar')).toMatchObject({ paddingTop: 56 });
    expect(style('page-dots-bar')).toMatchObject({ bottom: 12 });
    screen.unmount();

    // An iPhone with a Dynamic Island, upright.
    const insets = jest.spyOn(SafeArea, 'useSafeAreaInsets');
    insets.mockReturnValue({ top: 59, right: 0, bottom: 34, left: 0 });
    await renderApp();
    expect(style('practice-top-bar')).toMatchObject({ paddingTop: 71 });
    expect(style('page-dots-bar')).toMatchObject({ bottom: 34 });
    expect(
      StyleSheet.flatten(screen.getByTestId('settings-page').props.contentContainerStyle),
    ).toMatchObject({ paddingTop: 71, paddingBottom: 58 });
    screen.unmount();

    // On its side: the island's inset on both sides of the practice page.
    const dims = jest.requireActual<{ default: () => unknown }>(
      'react-native/Libraries/Utilities/useWindowDimensions',
    );
    jest
      .spyOn(dims, 'default')
      .mockImplementation(() => ({ width: 852, height: 393, scale: 3, fontScale: 1 }));
    insets.mockReturnValue({ top: 0, right: 59, bottom: 21, left: 59 });
    await renderApp();
    expect(screen.getByTestId('display-count-column')).toBeTruthy();
    expect(style('practice-top-bar')).toMatchObject({ paddingLeft: 67, paddingRight: 67 });
    expect(style('page-dots-bar')).toMatchObject({ bottom: 21 });
  });

  it('holds the screen while practicing once "Hold the screen" is on', async () => {
    await renderApp();
    const last = () => mockScreenHold.mock.calls.at(-1);
    // Off by default: never held, practicing or not.
    expect(last()).toEqual([false, false, false]);
    await fireEvent.press(screen.getByTestId('go-to-settings'));
    await fireEvent(screen.getByLabelText('Hold the screen while practicing'), 'valueChange', true);
    expect(screen.getByTestId('hold-screen-note')).toHaveTextContent(/when you pressed Start/);
    await playMs(600);
    const stored = JSON.parse((await AsyncStorage.getItem(SETTINGS_STORAGE_KEY)) ?? '{}');
    expect(stored).toMatchObject({ holdScreen: true });

    await fireEvent.press(screen.getByTestId('go-to-practice'));
    await fireEvent.press(screen.getByRole('button', { name: 'Start practice' }));
    // The test window is upright (750 × 1334).
    expect(last()).toEqual([true, true, false]);
    await fireEvent.press(screen.getByRole('button', { name: 'Stop practice' }));
    expect(last()).toEqual([true, false, false]);
  });
});
