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
  parseStoredPresetRound,
  parseStoredPresetSet,
  presetRoundDiffers,
  presetRoundOf,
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
      label: 'Save the goal to preset Tens',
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

describe('the round kept with the set', () => {
  /** 3 sets of 20 with a minute between. */
  const round: PracticeSettings = { ...drill, tossSet: 20, setRest: 60, setCount: 3 };
  const save = (settings: PracticeSettings, goal = true) =>
    saveCustomPreset([], settings, 'Rounds', 1000, { goal });

  it('says the rest and the number of sets with the set', () => {
    const three = { rest: 60, sets: 3 };
    expect(describePresetGoal(TEN_STOP, 20, three)).toBe(
      '10 in a row, then stop · 3 sets of 20, 1:00 rests',
    );
    expect(describePresetGoal(NO_GOAL, 20, { rest: 30, sets: 0 })).toBe('sets of 20, 0:30 rests');
    expect(describePresetGoal(NO_GOAL, 20, { rest: 0, sets: 0 })).toBe('set of 20');
    expect(describePresetGoal(NO_GOAL, 0, three)).toBe('none');
    expect(keepGoalNote(NO_GOAL, 20, three)).toBe(
      'No streak goal; 3 sets of 20, 1:00 rests. Applying the preset sets both.',
    );
    expect(keepGoalLinkText(TEN_STOP, 20, three)).toBe(
      'Keep goal: 10 in a row, 3 sets of 20, 1:00 rests',
    );
  });

  it('is only kept with a set, and the number of sets only with a rest', () => {
    expect(presetRoundOf(0, 60, 3)).toBeUndefined();
    expect(presetRoundOf(20, 60, 3)).toEqual({ rest: 60, sets: 3, build: 0 });
    expect(presetRoundOf(20, 0, 3)).toEqual({ rest: 0, sets: 0 });
    expect(save(round).saved!.round).toEqual({ rest: 60, sets: 3, build: 0 });
    expect(save({ ...round, tossSet: 0 }).saved).not.toHaveProperty('round');
    expect(save(round, false).saved).not.toHaveProperty('round');
  });

  it('sets the rest and the sets when applied; without a rest, leaves the hidden sets alone', () => {
    const elsewhere: PracticeSettings = { ...drill, tossSet: 50, setRest: 120, setCount: 5 };
    expect(applyPreset(elsewhere, save(round).saved!)).toMatchObject({
      tossSet: 20,
      setRest: 60,
      setCount: 3,
    });
    expect(applyPreset(elsewhere, save({ ...round, setRest: 0 }).saved!)).toMatchObject({
      setRest: 0,
      setCount: 5,
    });
    // A warm-up without a set, older presets and built-ins leave the round alone.
    const warmUp = save({ ...round, tossSet: 0 }).saved!;
    expect(applyPreset(elsewhere, warmUp)).toMatchObject({ tossSet: 0, setRest: 120 });
    const { round: _round, ...older } = save(round).saved!;
    expect(applyPreset(elsewhere, older)).toMatchObject({ tossSet: 20, setRest: 120 });
    expect(applyPreset(elsewhere, PRACTICE_PRESETS[0]).setCount).toBe(5);
  });

  it('offers "Save goal to …" when the rest or the counted sets change', () => {
    const { presets } = save(round);
    expect(presetUpdateOffer(round, presets, null)).toBeNull();
    expect(presetUpdateOffer({ ...round, setRest: 90 }, presets, null)?.kind).toBe('goal');
    expect(presetUpdateOffer({ ...round, setCount: 4 }, presets, null)?.kind).toBe('goal');
    expect(presetRoundDiffers({ rest: 0, sets: 0 }, 0, 4)).toBe(false);
    expect(presetRoundDiffers(undefined, 60, 4)).toBe(false);
    const { round: _round, ...older } = presets[0];
    expect(presetGoalDiffers({ ...round, setRest: 90 }, older)).toBe(false);
  });

  it('is updated with the goal, and dropped when the set is', () => {
    const { presets } = save(round);
    const four = { ...round, setCount: 4 };
    expect(updateCustomPreset(presets, presets[0].id, four).changed!.round).toEqual({
      rest: 60,
      sets: 4,
      build: 0,
    });
    const noSet = updateCustomPreset(presets, presets[0].id, { ...round, tossSet: 0 }).changed!;
    expect(noSet.set).toBe(0);
    expect(noSet).not.toHaveProperty('round');
  });

  it('is kept and dropped with the goal on a preset already saved', () => {
    const plain = save(round, false).presets;
    const kept = setPresetGoal(plain, plain[0].id, NO_GOAL, 20, { rest: 60, sets: 3 }).changed!;
    expect(kept).toMatchObject({ set: 20, round: { rest: 60, sets: 3 } });
    expect(
      setPresetGoal(plain, plain[0].id, NO_GOAL, 0, { rest: 60, sets: 3 }).changed,
    ).not.toHaveProperty('round');
    expect(setPresetGoal([kept], kept.id, null).changed).not.toHaveProperty('round');
  });

  it('round-trips through storage; a broken round, or one without a set, is dropped', () => {
    const { presets } = save(round);
    expect(serializeCustomPresets(presets)).toMatch(/"round":\{"rest":60,"sets":3,"build":0\}/);
    expect(parseStoredCustomPresets(serializeCustomPresets(presets))).toEqual(presets);
    const raw = JSON.parse(serializeCustomPresets(presets));
    raw.presets[0].round = { rest: 45, sets: 3 };
    expect(parseStoredCustomPresets(JSON.stringify(raw))[0]).not.toHaveProperty('round');
    raw.presets[0].round = { rest: 60, sets: 3 };
    raw.presets[0].set = 0;
    expect(parseStoredCustomPresets(JSON.stringify(raw))[0]).not.toHaveProperty('round');
    for (const junk of [null, 60, { rest: 60 }, { rest: 60, sets: 9 }, { rest: '60', sets: 3 }])
      expect(parseStoredPresetRound(junk)).toBeUndefined();
    expect(parseStoredPresetRound({ rest: 0, sets: 4 })).toEqual({ rest: 0, sets: 0 });
  });
});

describe('the build-up kept with the round', () => {
  /** 4 sets of 20 with a minute between, 5 BPM faster each set. */
  const building: PracticeSettings = {
    ...drill,
    tossSet: 20,
    setRest: 60,
    setCount: 4,
    tempoBuild: 5,
  };
  const save = (settings: PracticeSettings) =>
    saveCustomPreset([], settings, 'Build', 1000, { goal: true });

  it('is kept only with rests and a number of sets, 0 for none', () => {
    expect(presetRoundOf(20, 60, 4, 5)).toEqual({ rest: 60, sets: 4, build: 5 });
    expect(presetRoundOf(20, 60, 0, 5)).toEqual({ rest: 60, sets: 0 });
    expect(presetRoundOf(20, 0, 4, 5)).toEqual({ rest: 0, sets: 0 });
    expect(save(building).saved!.round).toEqual({ rest: 60, sets: 4, build: 5 });
    expect(save({ ...building, tempoBuild: 0 }).saved!.round!.build).toBe(0);
  });

  it('says the step with the round', () => {
    const round = { rest: 60, sets: 4, build: 5 };
    expect(describePresetGoal(NO_GOAL, 20, round)).toBe('4 sets of 20, 1:00 rests, +5 BPM each');
    expect(describePresetGoal(NO_GOAL, 20, { ...round, build: 0 })).toBe(
      '4 sets of 20, 1:00 rests',
    );
    expect(keepGoalLinkText(TEN_STOP, 20, round)).toBe(
      'Keep goal: 10 in a row, 4 sets of 20, 1:00 rests, +5 BPM each',
    );
  });

  it('sets the step when applied; older presets and rounds without an end leave it alone', () => {
    const elsewhere: PracticeSettings = { ...DEFAULT_PRACTICE_SETTINGS, tempoBuild: 10 };
    expect(applyPreset(elsewhere, save(building).saved!).tempoBuild).toBe(5);
    expect(applyPreset(elsewhere, save({ ...building, tempoBuild: 0 }).saved!).tempoBuild).toBe(0);
    const older = save(building).saved!;
    const { build: _build, ...oldRound } = older.round!;
    expect(applyPreset(elsewhere, { ...older, round: oldRound }).tempoBuild).toBe(10);
    expect(applyPreset(elsewhere, save({ ...building, setCount: 0 }).saved!).tempoBuild).toBe(10);
  });

  it('offers "Save goal to …" when the step changes, only for presets that keep one', () => {
    const { presets } = save(building);
    expect(presetUpdateOffer(building, presets, null)).toBeNull();
    expect(presetUpdateOffer({ ...building, tempoBuild: 10 }, presets, null)?.kind).toBe('goal');
    const { build: _build, ...oldRound } = presets[0].round!;
    const older = [{ ...presets[0], round: oldRound }];
    expect(presetUpdateOffer({ ...building, tempoBuild: 10 }, older, null)).toBeNull();
    expect(presetRoundDiffers({ rest: 60, sets: 4, build: 5 }, 60, 4)).toBe(false);
  });

  it('round-trips through storage; a broken step loses only itself', () => {
    const { presets } = save(building);
    expect(parseStoredCustomPresets(serializeCustomPresets(presets))).toEqual(presets);
    for (const junk of [7, '5', -5, null])
      expect(parseStoredPresetRound({ rest: 60, sets: 4, build: junk })).toEqual({
        rest: 60,
        sets: 4,
      });
    expect(parseStoredPresetRound({ rest: 60, sets: 0, build: 5 })).toEqual({ rest: 60, sets: 0 });
    expect(parseStoredPresetRound({ rest: 60, sets: 4, build: 10 })).toEqual({
      rest: 60,
      sets: 4,
      build: 10,
    });
  });
});
