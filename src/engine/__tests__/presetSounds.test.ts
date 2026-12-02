import {
  parseStoredCustomPresets,
  presetSoundsDiffer,
  presetUpdateButton,
  presetUpdateOffer,
  saveCustomPreset,
  serializeCustomPresets,
  updateCustomPreset,
} from '../customPresets';
import { applyPreset } from '../presets';
import {
  KEEP_SOUNDS_LABEL,
  PRESET_SOUNDS_DESCRIPTION,
  PresetSounds,
  applyPresetSounds,
  describePresetSounds,
  keepSoundsNote,
  parseStoredPresetSounds,
  presetSoundsOf,
  samePresetSounds,
} from '../presetSounds';
import {
  DEFAULT_CUE_OPTIONS,
  DEFAULT_PRACTICE_SETTINGS,
  PracticeSettings,
} from '../storedSettings';

/** A drill with its own sound: no accent, "and" clicks, the captain's "hit it" count-off. */
const captain: PracticeSettings = {
  ...DEFAULT_PRACTICE_SETTINGS,
  bpm: 132,
  toss: { phraseLength: 8, leadCounts: 4, allowedTossCounts: [3, 5, 7], allowRepeats: false },
  cue: {
    ...DEFAULT_CUE_OPTIONS,
    accentDownbeat: false,
    andClicks: true,
    countOff: true,
    countOffPattern: 'custom',
    countOffWords: ['hit', 'it'],
    // Personal: never kept.
    haptics: false,
    callHaptics: true,
  },
};

const sounds = (over: Partial<PresetSounds> = {}): PresetSounds => ({
  ...presetSoundsOf(DEFAULT_CUE_OPTIONS),
  ...over,
});

describe('preset sounds', () => {
  it('keeps the clicks and the count-off, nothing personal', () => {
    expect(presetSoundsOf(captain.cue)).toEqual({
      accentDownbeat: false,
      andClicks: true,
      countOff: true,
      countOffPattern: 'custom',
      countOffWords: ['hit', 'it'],
    });
    const kept = presetSoundsOf(captain.cue);
    kept.countOffWords.push('now');
    expect(captain.cue.countOffWords).toEqual(['hit', 'it']);
  });

  it('compares only what can be heard', () => {
    expect(samePresetSounds(sounds(), sounds())).toBe(true);
    expect(samePresetSounds(sounds(), sounds({ accentDownbeat: false }))).toBe(false);
    expect(samePresetSounds(sounds(), sounds({ andClicks: true }))).toBe(false);
    // Count-off off: its pattern and words don't matter.
    expect(samePresetSounds(sounds(), sounds({ countOffPattern: 'quick' }))).toBe(true);
    const on = { countOff: true };
    expect(samePresetSounds(sounds(on), sounds({ ...on, countOffPattern: 'quick' }))).toBe(false);
    // Words only matter with "Your words".
    expect(samePresetSounds(sounds(on), sounds({ ...on, countOffWords: ['go'] }))).toBe(true);
    const custom = { countOff: true, countOffPattern: 'custom' as const };
    expect(
      samePresetSounds(
        sounds({ ...custom, countOffWords: ['go'] }),
        sounds({ ...custom, countOffWords: ['go'] }),
      ),
    ).toBe(true);
    expect(
      samePresetSounds(
        sounds({ ...custom, countOffWords: ['go'] }),
        sounds({ ...custom, countOffWords: ['go', 'go'] }),
      ),
    ).toBe(false);
  });

  it('applies the sounds and leaves the rest of the cue alone', () => {
    const applied = applyPresetSounds(DEFAULT_CUE_OPTIONS, presetSoundsOf(captain.cue));
    expect(applied).toEqual({
      ...DEFAULT_CUE_OPTIONS,
      accentDownbeat: false,
      andClicks: true,
      countOff: true,
      countOffPattern: 'custom',
      countOffWords: ['hit', 'it'],
    });
    expect(applied.haptics).toBe(DEFAULT_CUE_OPTIONS.haptics);
  });

  it('describes the sounds in a line', () => {
    expect(describePresetSounds(sounds())).toBe('Accent on 1, no count-off');
    expect(describePresetSounds(presetSoundsOf(captain.cue))).toBe(
      'No accent, “and” clicks, count-off “hit it”',
    );
    expect(describePresetSounds(sounds({ countOff: true }))).toBe(
      'Accent on 1, count-off “5 6, 5 6 7 8”',
    );
    expect(KEEP_SOUNDS_LABEL).toMatch(/sounds/);
    expect(keepSoundsNote(captain.cue)).toMatch(/^No accent, .*voice and haptics stay yours\.$/);
  });

  it('reads stored sounds, and nothing from junk', () => {
    expect(parseStoredPresetSounds(presetSoundsOf(captain.cue))).toEqual(
      presetSoundsOf(captain.cue),
    );
    for (const junk of [null, undefined, 'loud', 1, [], {}])
      expect(parseStoredPresetSounds(junk)).toBeUndefined();
    expect(parseStoredPresetSounds({ ...sounds(), andClicks: 'yes' })).toBeUndefined();
    expect(parseStoredPresetSounds({ ...sounds(), countOffPattern: 'shout' })).toBeUndefined();
    // "Your words" with no usable words would speak nothing.
    expect(
      parseStoredPresetSounds({ ...sounds(), countOffPattern: 'custom', countOffWords: ['!!'] }),
    ).toBeUndefined();
    // Words are cleaned like typed ones.
    expect(parseStoredPresetSounds({ ...sounds(), countOffWords: ['HIT', 'it!'] })).toMatchObject({
      countOffWords: ['hit', 'it'],
    });
  });
});

describe('custom presets that keep their sounds', () => {
  const save = (keepSounds: boolean) => saveCustomPreset([], captain, 'Captain', 1000, keepSounds);

  it('saves the sounds only when asked, and says so in the description', () => {
    const without = save(false).saved!;
    expect(without.sounds).toBeUndefined();
    expect(without.description).not.toMatch(PRESET_SOUNDS_DESCRIPTION);

    const kept = save(true).saved!;
    expect(kept.sounds).toEqual(presetSoundsOf(captain.cue));
    expect(kept.description).toBe(
      `Calls 3, 5, 7 · 8 counts · called 4 early · no repeats · ${PRESET_SOUNDS_DESCRIPTION}`,
    );
  });

  it('brings the sounds back when applied, keeping the personal options', () => {
    const preset = save(true).saved!;
    const elsewhere: PracticeSettings = {
      ...DEFAULT_PRACTICE_SETTINGS,
      cue: { ...DEFAULT_CUE_OPTIONS, haptics: true, catchHaptics: true },
    };
    const applied = applyPreset(elsewhere, preset);
    expect(presetSoundsOf(applied.cue)).toEqual(presetSoundsOf(captain.cue));
    expect(applied.cue).toMatchObject({ haptics: true, catchHaptics: true, callHaptics: false });

    // A preset without sounds leaves them alone.
    const plain = applyPreset(elsewhere, save(false).saved!);
    expect(plain.cue).toBe(elsewhere.cue);
  });

  it('offers "Save sounds to …" when the sounds of a matching preset change', () => {
    const presets = save(true).presets;
    expect(presetUpdateOffer(captain, presets, null)).toBeNull();
    const louder: PracticeSettings = { ...captain, cue: { ...captain.cue, accentDownbeat: true } };
    expect(presetSoundsDiffer(louder, presets[0])).toBe(true);
    const offer = presetUpdateOffer(louder, presets, null);
    expect(offer).toMatchObject({ kind: 'sounds', preset: { id: presets[0].id } });
    expect(presetUpdateButton(offer!, louder.bpm)).toEqual({
      text: 'Save sounds to “Captain”',
      label: 'Save the sounds to preset Captain',
    });
    // Changing a personal option (haptics) is not a sound change.
    const buzz: PracticeSettings = { ...captain, cue: { ...captain.cue, catchHaptics: true } };
    expect(presetUpdateOffer(buzz, presets, null)).toBeNull();
    // The tempo offer comes first.
    expect(presetUpdateOffer({ ...louder, bpm: 140 }, presets, null)?.kind).toBe('tempo');
  });

  it('never offers sounds for a preset that does not keep them', () => {
    const presets = save(false).presets;
    const louder: PracticeSettings = { ...captain, cue: { ...captain.cue, accentDownbeat: true } };
    expect(presetSoundsDiffer(louder, presets[0])).toBe(false);
    expect(presetUpdateOffer(louder, presets, null)).toBeNull();
  });

  it('updates the sounds of a preset that keeps them, and only of such a preset', () => {
    const louder: PracticeSettings = { ...captain, cue: { ...captain.cue, accentDownbeat: true } };
    const kept = save(true).presets;
    const updated = updateCustomPreset(kept, kept[0].id, louder).changed!;
    expect(updated.sounds?.accentDownbeat).toBe(true);
    expect(updated.description).toMatch(PRESET_SOUNDS_DESCRIPTION);

    const plain = save(false).presets;
    expect(updateCustomPreset(plain, plain[0].id, louder).changed!.sounds).toBeUndefined();
  });

  it('round-trips through storage; broken sounds only lose the sounds', () => {
    const presets = save(true).presets;
    expect(parseStoredCustomPresets(serializeCustomPresets(presets))).toEqual(presets);

    const raw = JSON.parse(serializeCustomPresets(presets));
    raw.presets[0].sounds = { accentDownbeat: 'maybe' };
    const [loaded] = parseStoredCustomPresets(JSON.stringify(raw));
    expect(loaded.sounds).toBeUndefined();
    expect(loaded.toss).toEqual(presets[0].toss);
    expect(loaded.description).not.toMatch(PRESET_SOUNDS_DESCRIPTION);

    // Presets saved before sounds existed load unchanged.
    const plain = save(false).presets;
    const json = serializeCustomPresets(plain);
    expect(json).not.toMatch(/sounds/);
    expect(parseStoredCustomPresets(json)).toEqual(plain);
  });
});
