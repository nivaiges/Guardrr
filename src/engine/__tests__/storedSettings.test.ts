import { DEFAULT_TOSS_SETTINGS } from '../announce';
import { withPhraseLength, withTossRange } from '../editSettings';
import {
  DEFAULT_PRACTICE_SETTINGS,
  PracticeSettings,
  parseStoredSettings,
  serializeSettings,
} from '../storedSettings';

const custom: PracticeSettings = {
  bpm: 144,
  toss: withTossRange(withPhraseLength(DEFAULT_TOSS_SETTINGS, 8), {
    min: 2,
    max: 6,
    andCounts: true,
  }),
  cue: {
    accentDownbeat: false,
    andClicks: true,
    haptics: false,
    catchHaptics: true,
    callHaptics: true,
    callHapticStyle: 'count',
    countOff: true,
    countOffPattern: 'custom',
    countOffWords: ['hit', 'it'],
    callNaming: 'rotations',
    rotationMap: { single: 3, double: 4, triple: 5, quad: 6 },
    callLanguage: 'de',
  },
  countIn: 4,
  voiceRate: 0.8,
  voice: 'com.apple.voice.enhanced.Ava',
  camera: { enabled: false, facing: 'back' },
  swipeHintSeen: true,
  historyFilter: 'preset:Quads 155',
  historyTempoFilter: 'tempo:155/16',
  appearance: 'dark',
  displaySize: 'big',
  showAnds: true,
  holdScreen: true,
  streakGoal: { count: 10, stop: true },
  showStreak: true,
  focusDropped: true,
  tossSet: 20,
  setRest: 60,
  setCount: 3,
  tempoBuild: 5,
};

describe('stored settings', () => {
  it('round-trips', () => {
    expect(parseStoredSettings(serializeSettings(custom))).toEqual(custom);
    expect(parseStoredSettings(serializeSettings(DEFAULT_PRACTICE_SETTINGS))).toEqual(
      DEFAULT_PRACTICE_SETTINGS,
    );
  });

  it('keeps rotation names and repairs a bad map', () => {
    const parse = (cue: unknown) => parseStoredSettings(JSON.stringify({ cue })).cue;
    expect(parse({ callNaming: 'rotations' }).callNaming).toBe('rotations');
    expect(parse({ callNaming: 'names' }).callNaming).toBe('counts');
    expect(parse({}).rotationMap).toEqual({ single: 2, double: 2.5, triple: 3, quad: 3.5 });
    // Out of order (a double before the single): back to the default map.
    expect(
      parse({ rotationMap: { single: 4, double: 3, triple: 5, quad: 6 } }).rotationMap,
    ).toEqual(DEFAULT_PRACTICE_SETTINGS.cue.rotationMap);
  });

  it('stores a version number', () => {
    expect(JSON.parse(serializeSettings(custom)).version).toBe(1);
  });

  it.each([null, undefined, '', 'not json', '[]', '42', 'null', '{'])(
    'falls back to defaults for %p',
    (json) => {
      expect(parseStoredSettings(json)).toEqual(DEFAULT_PRACTICE_SETTINGS);
    },
  );

  it('keeps a stored count-in and repairs a bad one', () => {
    const parse = (countIn: unknown) => parseStoredSettings(JSON.stringify({ countIn })).countIn;
    expect(parse(0)).toBe(0);
    expect(parse(12)).toBe(12);
    expect(parse(-4)).toBe(8);
    expect(parse(2.5)).toBe(8);
    expect(parse('8')).toBe(8);
    expect(parse(999)).toBe(8);
  });

  it('keeps a stored voice and repairs a bad one', () => {
    const parse = (voice: unknown) => parseStoredSettings(JSON.stringify({ voice })).voice;
    expect(parse('en-us-x-sfg-local')).toBe('en-us-x-sfg-local');
    expect(parse(null)).toBeNull();
    expect(parse(undefined)).toBeNull();
    expect(parse('')).toBeNull();
    expect(parse(7)).toBeNull();
  });

  it('defaults settings saved before the count-in existed to an 8-count count-in', () => {
    expect(parseStoredSettings(JSON.stringify({ bpm: 100 })).countIn).toBe(8);
  });

  it('fills in missing fields with defaults', () => {
    expect(parseStoredSettings(JSON.stringify({ bpm: 90 }))).toEqual({
      ...DEFAULT_PRACTICE_SETTINGS,
      bpm: 90,
    });
    expect(parseStoredSettings(JSON.stringify({ cue: { andClicks: true } })).cue).toEqual({
      accentDownbeat: true,
      andClicks: true,
      haptics: true,
      catchHaptics: false,
      callHaptics: false,
      callHapticStyle: 'double',
      countOff: false,
      countOffPattern: 'prep',
      countOffWords: ['ready', 'set'],
      callNaming: 'counts',
      rotationMap: { single: 2, double: 2.5, triple: 3, quad: 3.5 },
      callLanguage: 'en',
    });
  });

  it('keeps custom count-off words and repairs bad ones', () => {
    const parse = (countOffWords: unknown) =>
      parseStoredSettings(JSON.stringify({ cue: { countOffWords } })).cue.countOffWords;
    expect(parse(['and', 'go'])).toEqual(['and', 'go']);
    expect(parse([])).toEqual([]);
    expect(parse(['GO!', 7])).toEqual(['go']);
    expect(parse('go')).toEqual(['ready', 'set']);
  });

  it('keeps the count-off pattern and repairs a bad one', () => {
    const parse = (countOffPattern: unknown) =>
      parseStoredSettings(JSON.stringify({ cue: { countOffPattern } })).cue.countOffPattern;
    expect(parse('quick')).toBe('quick');
    expect(parse('straight')).toBe('straight');
    expect(parse('custom')).toBe('custom');
    expect(parse('ready-and')).toBe('prep');
    expect(parse(3)).toBe('prep');
  });

  it('keeps the History filter and repairs a bad one', () => {
    const parse = (historyFilter: unknown) =>
      parseStoredSettings(JSON.stringify({ historyFilter })).historyFilter;
    expect(parse('preset:Odd drill')).toBe('preset:Odd drill');
    expect(parse('none')).toBe('none');
    expect(parse('preset:')).toBe('all');
    expect(parse(42)).toBe('all');
    expect(parseStoredSettings(JSON.stringify({})).historyFilter).toBe('all');
  });

  it('keeps the History tempo filter and repairs a bad one', () => {
    const parse = (historyTempoFilter: unknown) =>
      parseStoredSettings(JSON.stringify({ historyTempoFilter })).historyTempoFilter;
    expect(parse('tempo:120/8')).toBe('tempo:120/8');
    expect(parse('tempo:abc')).toBe('all');
    expect(parse(true)).toBe('all');
    expect(parseStoredSettings(JSON.stringify({})).historyTempoFilter).toBe('all');
  });

  it('keeps a saved haptics choice and repairs a bad one', () => {
    expect(parseStoredSettings(JSON.stringify({ cue: { haptics: false } })).cue.haptics).toBe(
      false,
    );
    expect(parseStoredSettings(JSON.stringify({ cue: { haptics: 'yes' } })).cue.haptics).toBe(true);
  });

  it('keeps a saved catch-tap choice, off for settings saved before it existed', () => {
    expect(parseStoredSettings(JSON.stringify({ cue: { haptics: true } })).cue.catchHaptics).toBe(
      false,
    );
    const on = JSON.stringify({ cue: { catchHaptics: true } });
    expect(parseStoredSettings(on).cue.catchHaptics).toBe(true);
  });

  it('keeps a saved call-buzz choice, off for settings saved before it existed', () => {
    expect(parseStoredSettings(JSON.stringify({ cue: { haptics: true } })).cue.callHaptics).toBe(
      false,
    );
    expect(
      parseStoredSettings(JSON.stringify({ cue: { callHaptics: true } })).cue.callHaptics,
    ).toBe(true);
    expect(parseStoredSettings(JSON.stringify({ cue: { callHaptics: 1 } })).cue.callHaptics).toBe(
      false,
    );
  });

  it('keeps the call-buzz style, the double buzz for old or bad values', () => {
    const style = (callHapticStyle: unknown) =>
      parseStoredSettings(JSON.stringify({ cue: { callHaptics: true, callHapticStyle } })).cue
        .callHapticStyle;
    expect(style('count')).toBe('count');
    expect(style('double')).toBe('double');
    expect(style('grouped')).toBe('grouped');
    expect(style(undefined)).toBe('double');
    expect(style('morse')).toBe('double');
    expect(style(5)).toBe('double');
  });

  it('clamps or replaces a bad BPM', () => {
    expect(parseStoredSettings(JSON.stringify({ bpm: 9999 })).bpm).toBe(400);
    expect(parseStoredSettings(JSON.stringify({ bpm: 99.6 })).bpm).toBe(100);
    expect(parseStoredSettings(JSON.stringify({ bpm: 'fast' })).bpm).toBe(155);
  });

  it('repairs invalid toss fields one at a time', () => {
    const toss = parseStoredSettings(
      JSON.stringify({
        toss: { phraseLength: 8, leadCounts: 99, allowedTossCounts: [3, 'x', 0, 2.25, 5] },
      }),
    ).toss;
    expect(toss).toEqual({
      phraseLength: 8,
      leadCounts: 4,
      allowedTossCounts: [3, 5],
      allowRepeats: true,
    });
  });

  it('drops calls that no longer fit and resets when none do', () => {
    const fits = parseStoredSettings(
      JSON.stringify({ toss: { phraseLength: 4, leadCounts: 2, allowedTossCounts: [3, 7] } }),
    );
    expect(fits.toss.allowedTossCounts).toEqual([3]);
    const none = parseStoredSettings(
      JSON.stringify({ toss: { phraseLength: 4, leadCounts: 2, allowedTossCounts: [7, 9] } }),
    );
    expect(none.toss).toEqual(DEFAULT_PRACTICE_SETTINGS.toss);
  });

  it('pulls default lead counts into a short phrase', () => {
    const toss = parseStoredSettings(
      JSON.stringify({ toss: { phraseLength: 2, allowedTossCounts: [1] } }),
    ).toss;
    expect(toss.leadCounts).toBe(2);
  });

  it('starts with the front camera on, and repairs a bad camera block', () => {
    expect(DEFAULT_PRACTICE_SETTINGS.camera).toEqual({ enabled: true, facing: 'front' });
    const parse = (camera: unknown) => parseStoredSettings(JSON.stringify({ camera })).camera;
    expect(parse({ enabled: false, facing: 'back' })).toEqual({ enabled: false, facing: 'back' });
    expect(parse({ enabled: 'no', facing: 'side' })).toEqual({ enabled: true, facing: 'front' });
    expect(parse(null)).toEqual({ enabled: true, facing: 'front' });
    // Settings saved before the camera existed get the camera on.
    expect(parseStoredSettings(JSON.stringify({ bpm: 120 })).camera.enabled).toBe(true);
  });

  it('shows the swipe hint until the settings page has been seen', () => {
    expect(DEFAULT_PRACTICE_SETTINGS.swipeHintSeen).toBe(false);
    const parse = (swipeHintSeen: unknown) =>
      parseStoredSettings(JSON.stringify({ swipeHintSeen })).swipeHintSeen;
    expect(parse(true)).toBe(true);
    expect(parse('yes')).toBe(false);
    expect(parse(undefined)).toBe(false);
  });

  it('follows the phone appearance unless one was chosen', () => {
    expect(DEFAULT_PRACTICE_SETTINGS.appearance).toBe('system');
    const parse = (appearance: unknown) =>
      parseStoredSettings(JSON.stringify({ appearance })).appearance;
    expect(parse('light')).toBe('light');
    expect(parse('dark')).toBe('dark');
    expect(parse('system')).toBe('system');
    expect(parse('auto')).toBe('system');
    expect(parse(true)).toBe('system');
    // Settings saved before the option existed follow the phone, as before.
    expect(parseStoredSettings(JSON.stringify({ bpm: 120 })).appearance).toBe('system');
  });

  it('shows the "and"s only when asked', () => {
    expect(DEFAULT_PRACTICE_SETTINGS.showAnds).toBe(false);
    expect(parseStoredSettings(JSON.stringify({ showAnds: true })).showAnds).toBe(true);
    expect(parseStoredSettings(JSON.stringify({ showAnds: 'yes' })).showAnds).toBe(false);
    // Settings saved before the option existed keep the count-only display.
    expect(parseStoredSettings(JSON.stringify({ bpm: 120 })).showAnds).toBe(false);
  });

  it('shows the streak without a goal only when asked', () => {
    expect(DEFAULT_PRACTICE_SETTINGS.showStreak).toBe(false);
    expect(parseStoredSettings(JSON.stringify({ showStreak: true })).showStreak).toBe(true);
    expect(parseStoredSettings(JSON.stringify({ showStreak: 'on' })).showStreak).toBe(false);
    // Settings saved before the option existed keep the practice page as it was.
    expect(parseStoredSettings(JSON.stringify({ bpm: 120 })).showStreak).toBe(false);
  });

  it('lets the screen turn unless "Hold the screen" was chosen', () => {
    expect(DEFAULT_PRACTICE_SETTINGS.holdScreen).toBe(false);
    expect(parseStoredSettings(JSON.stringify({ holdScreen: true })).holdScreen).toBe(true);
    expect(parseStoredSettings(JSON.stringify({ holdScreen: 'on' })).holdScreen).toBe(false);
    // Settings saved before the option existed keep turning with the phone.
    expect(parseStoredSettings(JSON.stringify({ bpm: 120 })).holdScreen).toBe(false);
  });

  it('calls every toss as often unless "Call the ones I drop more often" was chosen', () => {
    expect(DEFAULT_PRACTICE_SETTINGS.focusDropped).toBe(false);
    expect(parseStoredSettings(JSON.stringify({ focusDropped: true })).focusDropped).toBe(true);
    expect(parseStoredSettings(JSON.stringify({ focusDropped: 1 })).focusDropped).toBe(false);
    // Settings saved before the option existed keep the even pick.
    expect(parseStoredSettings(JSON.stringify({ bpm: 120 })).focusDropped).toBe(false);
  });

  it('practices until Stop unless a set was chosen', () => {
    expect(DEFAULT_PRACTICE_SETTINGS.tossSet).toBe(0);
    expect(parseStoredSettings(JSON.stringify({ tossSet: 30 })).tossSet).toBe(30);
    expect(parseStoredSettings(JSON.stringify({ tossSet: 25 })).tossSet).toBe(0);
    expect(parseStoredSettings(JSON.stringify({ tossSet: '20' })).tossSet).toBe(0);
    // Settings saved before the option existed have no set.
    expect(parseStoredSettings(JSON.stringify({ bpm: 120 })).tossSet).toBe(0);
  });

  it('waits for Start between sets unless a rest was chosen', () => {
    expect(DEFAULT_PRACTICE_SETTINGS.setRest).toBe(0);
    expect(parseStoredSettings(JSON.stringify({ setRest: 90 })).setRest).toBe(90);
    expect(parseStoredSettings(JSON.stringify({ setRest: 45 })).setRest).toBe(0);
    expect(parseStoredSettings(JSON.stringify({ setRest: '60' })).setRest).toBe(0);
    // Settings saved before the option existed have no rest timer.
    expect(parseStoredSettings(JSON.stringify({ bpm: 120 })).setRest).toBe(0);
  });

  it('keeps sets coming unless a number of sets was chosen', () => {
    expect(DEFAULT_PRACTICE_SETTINGS.setCount).toBe(0);
    expect(parseStoredSettings(JSON.stringify({ setCount: 4 })).setCount).toBe(4);
    expect(parseStoredSettings(JSON.stringify({ setCount: 1 })).setCount).toBe(0);
    expect(parseStoredSettings(JSON.stringify({ setCount: '3' })).setCount).toBe(0);
    // Settings saved before the option existed have no end.
    expect(parseStoredSettings(JSON.stringify({ bpm: 120 })).setCount).toBe(0);
  });

  it('keeps every set at one tempo unless a build-up was chosen', () => {
    expect(DEFAULT_PRACTICE_SETTINGS.tempoBuild).toBe(0);
    expect(parseStoredSettings(JSON.stringify({ tempoBuild: 10 })).tempoBuild).toBe(10);
    expect(parseStoredSettings(JSON.stringify({ tempoBuild: 4 })).tempoBuild).toBe(0);
    expect(parseStoredSettings(JSON.stringify({ tempoBuild: '5' })).tempoBuild).toBe(0);
    // Settings saved before the option existed don't build up.
    expect(parseStoredSettings(JSON.stringify({ bpm: 120 })).tempoBuild).toBe(0);
  });

  it('keeps the normal practice display unless Big was chosen', () => {
    expect(DEFAULT_PRACTICE_SETTINGS.displaySize).toBe('normal');
    const parse = (displaySize: unknown) =>
      parseStoredSettings(JSON.stringify({ displaySize })).displaySize;
    expect(parse('big')).toBe('big');
    expect(parse('normal')).toBe('normal');
    expect(parse('huge')).toBe('normal');
    expect(parse(2)).toBe('normal');
    // Settings saved before the option existed keep the normal display.
    expect(parseStoredSettings(JSON.stringify({ bpm: 120 })).displaySize).toBe('normal');
  });
});
