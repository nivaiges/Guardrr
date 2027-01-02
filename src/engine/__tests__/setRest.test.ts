import { CALL_LANGUAGES } from '../callWords';
import {
  DEFAULT_SET_REST,
  REST_HEADS_UP_SECONDS,
  SET_REST_OPTIONS,
  parseStoredSetRest,
  restCountdownLabel,
  restCountdownSpoken,
  restEndsAt,
  restHeadsUpDue,
  restHeadsUpSpeechText,
  restOver,
  restSecondsLeft,
  setRestAccessibilityLabel,
  setRestLabel,
  setRestNote,
  setRestingNote,
} from '../setRest';

describe('rest between sets', () => {
  it('offers no rest, then 30 s to 2 min, and parses what was saved', () => {
    expect(SET_REST_OPTIONS).toEqual([0, 30, 60, 90, 120]);
    expect(DEFAULT_SET_REST).toBe(0);
    for (const s of SET_REST_OPTIONS) expect(parseStoredSetRest(s)).toBe(s);
    for (const bad of [undefined, null, '60', 45, -30, NaN, {}]) {
      expect(parseStoredSetRest(bad)).toBe(0);
    }
  });

  it('labels the chips', () => {
    expect(SET_REST_OPTIONS.map(setRestLabel)).toEqual(['Off', '0:30', '1:00', '1:30', '2:00']);
    expect(setRestAccessibilityLabel(0)).toBe('No rest timer, Start begins the next set');
    expect(setRestAccessibilityLabel(90)).toBe(
      '1 minute 30 seconds rest, then the next set starts by itself',
    );
  });

  it('explains the setting', () => {
    expect(setRestNote(0)).toBe('After a set, Start begins the next one.');
    expect(setRestNote(60)).toBe(
      'After a set, a 1:00 break, then the next set starts by itself (with the count-in). ' +
        'The voice says “next set” 10 seconds before.',
    );
  });

  it('ends the break on the wall clock', () => {
    expect(restEndsAt(5000, 0)).toBeNull();
    expect(restEndsAt(5000, 30)).toBe(35_000);
    const end = 35_000;
    expect(restSecondsLeft(end, 5000)).toBe(30);
    expect(restSecondsLeft(end, 5001)).toBe(30);
    expect(restSecondsLeft(end, 6000)).toBe(29);
    expect(restSecondsLeft(end, 34_999)).toBe(1);
    expect(restSecondsLeft(end, 35_000)).toBe(0);
    expect(restSecondsLeft(end, 99_000)).toBe(0);
    expect(restOver(end, 34_999)).toBe(false);
    expect(restOver(end, 35_000)).toBe(true);
    // A late timer doesn't make it longer.
    expect(restOver(end, 36_500)).toBe(true);
  });

  it('says "next set" once, when the time left crosses ten seconds', () => {
    expect(REST_HEADS_UP_SECONDS).toBe(10);
    // Looked at every second through a 30-second break.
    const due: number[] = [];
    for (let left = 30; left > 0; left--) {
      if (restHeadsUpDue(left, left - 1, 30)) due.push(left - 1);
    }
    expect(due).toEqual([10]);
    // A late look that skipped past ten still says it.
    expect(restHeadsUpDue(12, 8, 30)).toBe(true);
    // Not at the very end (the count-in is about to start), nor twice.
    expect(restHeadsUpDue(11, 0, 30)).toBe(false);
    expect(restHeadsUpDue(10, 9, 30)).toBe(false);
    // Not for a break no longer than the heads-up.
    expect(restHeadsUpDue(11, 10, 10)).toBe(false);
  });

  it('counts down on the practice page', () => {
    expect(restCountdownLabel(42)).toBe('Next set in 0:42');
    expect(restCountdownLabel(90)).toBe('Next set in 1:30');
    expect(restCountdownSpoken(42)).toBe('Next set in 42 seconds');
    expect(setRestingNote({ tosses: 20, catches: 18, duration: '2:10' }, 58)).toBe(
      'Set done: 20 tosses, 18 caught (2:10), saved in History. Next set in 0:58.',
    );
    expect(setRestingNote({ tosses: 1, catches: 1, duration: '0:08' }, 5)).toBe(
      'Set done: 1 toss, 1 caught (0:08), saved in History. Next set in 0:05.',
    );
  });

  it("names the next set's tempo when the round builds up to it", () => {
    expect(restCountdownLabel(42, 145)).toBe('Next set in 0:42 at 145 BPM');
    expect(restCountdownSpoken(42, 145)).toBe('Next set in 42 seconds at 145 BPM');
    expect(restCountdownLabel(42, 0)).toBe('Next set in 0:42');
    expect(
      setRestingNote({ tosses: 20, catches: 18, duration: '2:10' }, 58, 'Set 1 of 4', 145),
    ).toBe(
      'Set 1 of 4 done: 20 tosses, 18 caught (2:10), saved in History. Next set in 0:58 at 145 BPM.',
    );
    expect(restHeadsUpSpeechText('en', 145)).toBe('next set, 145');
    expect(restHeadsUpSpeechText('es', 150)).toBe('siguiente serie, 150');
    expect(restHeadsUpSpeechText('en', undefined)).toBe('next set');
  });

  it('says "next set" in every call language', () => {
    expect(restHeadsUpSpeechText()).toBe('next set');
    const words = CALL_LANGUAGES.map((language) => restHeadsUpSpeechText(language));
    expect(new Set(words).size).toBe(CALL_LANGUAGES.length);
    for (const w of words) expect(w.length).toBeGreaterThan(0);
  });
});
