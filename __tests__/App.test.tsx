/**
 * The whole App under fake timers: the practice page, Start → count-in →
 * call → Stop, History saved on Stop (in storage and on the settings page),
 * leaving the screen mid-session (stop + Resume), and a preset applied from
 * the settings page. Clicks, speech, haptics, keep-awake, the camera and
 * sharing are replaced by recorders; storage is the AsyncStorage jest mock,
 * so the real settings / history / preset stores run.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AppState, AppStateStatus } from 'react-native';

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

jest.mock('../src/feedback', () => ({
  createHapticPlayer: () => ({ play: () => {}, stop: () => {} }),
  useKeepAwakeWhile: () => {},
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

async function storedHistory(): Promise<{ startedAt: number; tosses: number; bpm: number }[]> {
  const json = await AsyncStorage.getItem(HISTORY_STORAGE_KEY);
  if (!json) return [];
  const parsed = JSON.parse(json);
  return parsed.sessions ?? [];
}

beforeEach(async () => {
  jest.useFakeTimers();
  mockSpoken.length = 0;
  mockClicks.length = 0;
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
});
