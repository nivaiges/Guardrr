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
      '10 in a row, then stop. Applying the preset sets this goal.',
    );
    expect(keepGoalNote(NO_GOAL)).toMatch(/turns the streak goal off/);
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
