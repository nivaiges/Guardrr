import {
  parseStoredCustomPresets,
  presetGoalDiffers,
  presetUpdateButton,
  presetUpdateOffer,
  saveCustomPreset,
  serializeCustomPresets,
  setPresetGoal,
  updateCustomPreset,
} from '../customPresets';
import {
  KEEP_GOAL_LABEL,
  PRESET_GOAL_DESCRIPTION,
  canKeepGoal,
  describePresetGoal,
  keepGoalLinkText,
  keepGoalNote,
  parseStoredPresetGoal,
  parseStoredPresetSet,
  presetSetDiffers,
  samePresetGoal,
} from '../presetGoal';
import { PRACTICE_PRESETS, applyPreset } from '../presets';
import { DEFAULT_PRACTICE_SETTINGS, PracticeSettings } from '../storedSettings';
import { StreakGoal } from '../streakGoal';

const TEN_STOP: StreakGoal = { count: 10, stop: true };
const NO_GOAL: StreakGoal = { count: 0, stop: false };

/** A drill of its own, worked on until ten are caught in a row. */
const drill: PracticeSettings = {
  ...DEFAULT_PRACTICE_SETTINGS,
  bpm: 132,
  toss: { phraseLength: 8, leadCounts: 4, allowedTossCounts: [3, 5, 7], allowRepeats: true },
  streakGoal: TEN_STOP,
};
const withGoal = (streakGoal: StreakGoal): PracticeSettings => ({ ...drill, streakGoal });

describe('preset goal', () => {
  it('compares what the goals do: "stop" means nothing without a goal', () => {
    expect(samePresetGoal(TEN_STOP, { ...TEN_STOP })).toBe(true);
    expect(samePresetGoal(TEN_STOP, { count: 10, stop: false })).toBe(false);
    expect(samePresetGoal(TEN_STOP, { count: 5, stop: true })).toBe(false);
    expect(samePresetGoal(NO_GOAL, { count: 0, stop: true })).toBe(true);
  });

  it('says the goal in a few words', () => {
    expect(describePresetGoal(TEN_STOP)).toBe('10 in a row, then stop');
    expect(describePresetGoal({ count: 5, stop: false })).toBe('5 in a row');
    expect(describePresetGoal(NO_GOAL)).toBe('none');
    expect(KEEP_GOAL_LABEL).toMatch(/goal/);
    expect(keepGoalNote(TEN_STOP)).toBe(
      '10 in a row, then stop; no set. Applying the preset sets both.',
    );
    expect(keepGoalNote(NO_GOAL)).toBe(
      'No streak goal, no set. Applying the preset turns both off.',
    );
    expect(keepGoalLinkText(TEN_STOP)).toBe('Keep goal: 10 in a row');
    expect(keepGoalLinkText(NO_GOAL)).toBe('Keep “no goal”');
  });

  it('is offered once a goal is in use: set now, or kept by a preset', () => {
    expect(canKeepGoal(NO_GOAL, [])).toBe(false);
    expect(canKeepGoal(NO_GOAL, [{}])).toBe(false);
    expect(canKeepGoal(TEN_STOP, [])).toBe(true);
    expect(canKeepGoal(NO_GOAL, [{}, { goal: TEN_STOP }])).toBe(true);
  });

  it('reads stored goals, and nothing from junk', () => {
    expect(parseStoredPresetGoal(TEN_STOP)).toEqual(TEN_STOP);
    expect(parseStoredPresetGoal(NO_GOAL)).toEqual(NO_GOAL);
    for (const junk of [
      null,
      undefined,
      10,
      'ten',
      [],
      {},
      { count: 7, stop: true }, // not a goal on offer
      { count: 10 },
      { count: '10', stop: true },
    ])
      expect(parseStoredPresetGoal(junk)).toBeUndefined();
  });
});

describe('custom presets that keep their goal', () => {
  const save = (goal: boolean, settings = drill) =>
    saveCustomPreset([], settings, 'Tens', 1000, { goal });

  it('saves the goal only when asked, and says so in the description', () => {
    const without = save(false).saved!;
    expect(without).not.toHaveProperty('goal');
    expect(without.description).not.toMatch(PRESET_GOAL_DESCRIPTION);
    const kept = save(true).saved!;
    expect(kept.goal).toEqual(TEN_STOP);
    expect(kept).not.toHaveProperty('sounds');
    expect(kept.description).toMatch(/ · keeps its goal$/);
    const both = saveCustomPreset([], drill, 'Both', 1, { goal: true, sounds: true }).saved!;
    expect(both.description).toMatch(/ · keeps its sounds · keeps its goal$/);
  });

  it('sets the goal when applied; "no goal" turns it off; other presets leave it alone', () => {
    const elsewhere = withGoal({ count: 3, stop: false });
    expect(applyPreset(elsewhere, save(true).saved!).streakGoal).toEqual(TEN_STOP);
    const warmUp = save(true, withGoal(NO_GOAL)).saved!;
    expect(applyPreset(elsewhere, warmUp).streakGoal).toEqual(NO_GOAL);
    expect(applyPreset(elsewhere, save(false).saved!).streakGoal).toBe(elsewhere.streakGoal);
    expect(applyPreset(elsewhere, PRACTICE_PRESETS[0]).streakGoal).toBe(elsewhere.streakGoal);
  });

  it('offers "Save goal to …" when the goal of a matching preset changes, after the rest', () => {
    const { presets } = save(true);
    expect(presetUpdateOffer(drill, presets, null)).toBeNull();
    const five = withGoal({ count: 5, stop: true });
    expect(presetGoalDiffers(five, presets[0])).toBe(true);
    const offer = presetUpdateOffer(five, presets, null);
    expect(offer).toMatchObject({ kind: 'goal', preset: { id: presets[0].id } });
    expect(presetUpdateButton(offer!, five.bpm)).toEqual({
      text: 'Save goal to “Tens”',
      label: 'Save the streak goal to preset Tens',
    });
    expect(presetUpdateOffer({ ...five, bpm: 140 }, presets, null)?.kind).toBe('tempo');
    expect(presetUpdateOffer(five, save(false).presets, null)).toBeNull();
  });

  it('updates the goal of a preset that keeps one, and only of such a preset', () => {
    const five = withGoal({ count: 5, stop: false });
    const kept = save(true).presets;
    expect(updateCustomPreset(kept, kept[0].id, five).changed!.goal).toEqual(five.streakGoal);
    const plain = save(false).presets;
    expect(updateCustomPreset(plain, plain[0].id, five).changed).not.toHaveProperty('goal');
  });

  it('keeps or drops the goal of a preset already saved, and changes nothing else', () => {
    const plain = saveCustomPreset([], drill, 'Tens', 1000, { sounds: true }).presets;
    const added = setPresetGoal(plain, plain[0].id, TEN_STOP);
    expect(added.changed).toEqual({
      ...plain[0],
      goal: TEN_STOP,
      description: `${plain[0].description} · ${PRESET_GOAL_DESCRIPTION}`,
    });
    expect(setPresetGoal(added.presets, plain[0].id, null).presets).toEqual(plain);
    expect(setPresetGoal(plain, 'custom-404', TEN_STOP)).toEqual({
      presets: plain,
      changed: null,
      problem: 'missing',
    });
  });

  it('round-trips through storage; a broken goal only loses the goal', () => {
    const { presets } = save(true);
    expect(parseStoredCustomPresets(serializeCustomPresets(presets))).toEqual(presets);
    const raw = JSON.parse(serializeCustomPresets(presets));
    raw.presets[0].goal = { count: 1000, stop: true };
    const [loaded] = parseStoredCustomPresets(JSON.stringify(raw));
    expect(loaded).not.toHaveProperty('goal');
    expect(loaded.toss).toEqual(presets[0].toss);
    // Presets saved before goals could be kept load unchanged.
    const plain = save(false).presets;
    expect(serializeCustomPresets(plain)).not.toMatch(/goal/);
    expect(parseStoredCustomPresets(serializeCustomPresets(plain))).toEqual(plain);
  });
});

describe('the toss set kept with the goal', () => {
  const setOf20: PracticeSettings = { ...drill, tossSet: 20 };
  const save = (settings: PracticeSettings, goal = true) =>
    saveCustomPreset([], settings, 'Twenties', 1000, { goal });

  it('says the set with the goal', () => {
    expect(describePresetGoal(TEN_STOP, 20)).toBe('10 in a row, then stop · set of 20');
    expect(describePresetGoal(NO_GOAL, 20)).toBe('set of 20');
    expect(describePresetGoal(NO_GOAL, 0)).toBe('none');
    expect(keepGoalNote(TEN_STOP, 20)).toBe(
      '10 in a row, then stop; set of 20. Applying the preset sets both.',
    );
    expect(keepGoalNote(NO_GOAL, 30)).toBe(
      'No streak goal; set of 30. Applying the preset sets both.',
    );
    expect(keepGoalLinkText(TEN_STOP, 20)).toBe('Keep goal: 10 in a row, set of 20');
    expect(keepGoalLinkText(NO_GOAL, 20)).toBe('Keep goal: set of 20');
  });

  it('is offered once a set is on, even without a streak goal', () => {
    expect(canKeepGoal(NO_GOAL, [], 0)).toBe(false);
    expect(canKeepGoal(NO_GOAL, [], 10)).toBe(true);
  });

  it('is saved with the goal (0 for none) and never without it', () => {
    expect(save(setOf20).saved!.set).toBe(20);
    expect(save(drill).saved!.set).toBe(0);
    expect(save(setOf20, false).saved).not.toHaveProperty('set');
  });

  it('sets the set when applied; presets without one leave it alone', () => {
    const elsewhere: PracticeSettings = { ...drill, tossSet: 50 };
    expect(applyPreset(elsewhere, save(setOf20).saved!).tossSet).toBe(20);
    expect(applyPreset(elsewhere, save(drill).saved!).tossSet).toBe(0);
    expect(applyPreset(elsewhere, save(setOf20, false).saved!).tossSet).toBe(50);
    // A preset kept with its goal before sets came along has no set.
    const { set: _set, ...older } = save(setOf20).saved!;
    expect(applyPreset(elsewhere, older).tossSet).toBe(50);
    expect(applyPreset(elsewhere, PRACTICE_PRESETS[0]).tossSet).toBe(50);
  });

  it('offers "Save goal to …" when the set changes, but not for an older preset', () => {
    const { presets } = save(setOf20);
    expect(presetUpdateOffer(setOf20, presets, null)).toBeNull();
    const thirty = { ...setOf20, tossSet: 30 };
    expect(presetUpdateOffer(thirty, presets, null)?.kind).toBe('goal');
    const { set: _set, ...older } = presets[0];
    expect(presetGoalDiffers(thirty, older)).toBe(false);
    expect(presetSetDiffers(undefined, 30)).toBe(false);
    expect(presetSetDiffers(20, 20)).toBe(false);
    expect(presetSetDiffers(0, 20)).toBe(true);
  });

  it('is updated with the goal, and added to an older preset on update', () => {
    const thirty = { ...setOf20, tossSet: 30 };
    const { presets } = save(setOf20);
    expect(updateCustomPreset(presets, presets[0].id, thirty).changed!.set).toBe(30);
    const { set: _set, ...older } = presets[0];
    expect(updateCustomPreset([older], older.id, thirty).changed!.set).toBe(30);
    const plain = save(setOf20, false).presets;
    expect(updateCustomPreset(plain, plain[0].id, thirty).changed).not.toHaveProperty('set');
  });

  it('is kept and dropped with the goal on a preset already saved', () => {
    const plain = save(setOf20, false).presets;
    const added = setPresetGoal(plain, plain[0].id, TEN_STOP, 20).changed!;
    expect(added).toMatchObject({ goal: TEN_STOP, set: 20 });
    const dropped = setPresetGoal([added], added.id, null, 20).changed!;
    expect(dropped).not.toHaveProperty('goal');
    expect(dropped).not.toHaveProperty('set');
  });

  it('round-trips through storage; a broken or goal-less set is dropped', () => {
    const { presets } = save(setOf20);
    expect(serializeCustomPresets(presets)).toMatch(/"set":20/);
    expect(parseStoredCustomPresets(serializeCustomPresets(presets))).toEqual(presets);
    const raw = JSON.parse(serializeCustomPresets(presets));
    raw.presets[0].set = 15;
    expect(parseStoredCustomPresets(JSON.stringify(raw))[0]).not.toHaveProperty('set');
    delete raw.presets[0].goal;
    raw.presets[0].set = 20;
    expect(parseStoredCustomPresets(JSON.stringify(raw))[0]).not.toHaveProperty('set');
    for (const junk of [null, '20', 15, -1, 20.5])
      expect(parseStoredPresetSet(junk)).toBeUndefined();
    expect(parseStoredPresetSet(0)).toBe(0);
  });
});
