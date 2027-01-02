import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { Pressable, Text } from 'react-native';

import {
  DEFAULT_PRACTICE_SETTINGS,
  DEFAULT_ROTATION_MAP,
  PRACTICE_PRESETS,
  PracticePreset,
  PracticeSettings,
  RotationMap,
  applyPreset,
  deleteCustomPreset,
  moveCustomPreset,
  presetNameMessage,
  renameCustomPreset,
  restoreCustomPreset,
  saveCustomPreset,
  setPresetGoal,
  updateCustomPreset,
} from '../../engine';
import { PresetPicker } from '../PresetPicker';

/** Odd calls only: matches no built-in preset. */
const HAND_TUNED: PracticeSettings = {
  ...DEFAULT_PRACTICE_SETTINGS,
  bpm: 132,
  toss: {
    phraseLength: 16,
    leadCounts: 4,
    allowedTossCounts: [3, 5, 7],
    allowRepeats: true,
  },
};

let clock = 1_700_000_000_000;

/** The picker wired to the real preset logic, the way SettingsPanel does it. */
function Harness({
  initial = HAND_TUNED,
  presets = [],
}: {
  initial?: PracticeSettings;
  presets?: PracticePreset[];
}) {
  const [settings, setSettings] = useState(initial);
  const [custom, setCustom] = useState<PracticePreset[]>(presets);
  return (
    <>
      <PresetPicker
        settings={settings}
        customPresets={custom}
        onApply={(p) => setSettings((s) => applyPreset(s, p))}
        onSave={(name, keep) => {
          const result = saveCustomPreset(custom, settings, name, clock++, keep);
          setCustom(result.presets);
          return result;
        }}
        onDelete={(id) => {
          const { presets, deleted } = deleteCustomPreset(custom, id);
          setCustom(presets);
          return deleted;
        }}
        onRestore={(deleted) => setCustom((c) => restoreCustomPreset(c, deleted))}
        onRename={(id, name) => {
          const result = renameCustomPreset(custom, id, name);
          setCustom(result.presets);
          return result;
        }}
        onUpdate={(id) => {
          const result = updateCustomPreset(custom, id, settings);
          setCustom(result.presets);
          return result;
        }}
        onKeepGoal={(id, goal, set, round) => {
          const result = setPresetGoal(custom, id, goal, set, round);
          setCustom(result.presets);
          return result;
        }}
        onMove={(id, direction) => setCustom((c) => moveCustomPreset(c, id, direction).presets)}
      />
      {/* Stand-in for the tempo stepper elsewhere in Settings. */}
      <SettingsProbe settings={settings} onTempo={(bpm) => setSettings((s) => ({ ...s, bpm }))} />
      {/* Stand-in for Settings → Sound → Accent on 1. */}
      <Pressable
        testID="toggle-accent"
        onPress={() =>
          setSettings((s) => ({ ...s, cue: { ...s.cue, accentDownbeat: !s.cue.accentDownbeat } }))
        }
      >
        <Text testID="accent">{settings.cue.accentDownbeat ? 'accent' : 'no accent'}</Text>
      </Pressable>
      {/* Stand-in for Settings → Goal: 10 in a row, or Off. */}
      <Pressable
        testID="goal-10"
        onPress={() => setSettings((s) => ({ ...s, streakGoal: { count: 10, stop: true } }))}
      />
      <Pressable
        testID="goal-off"
        onPress={() => setSettings((s) => ({ ...s, streakGoal: { count: 0, stop: false } }))}
      />
      <Text testID="goal">{`goal ${settings.streakGoal.count}`}</Text>
      {/* Stand-in for Settings → Goal → Tosses in a set: 20, or Off. */}
      <Pressable testID="set-20" onPress={() => setSettings((s) => ({ ...s, tossSet: 20 }))} />
      <Pressable testID="set-off" onPress={() => setSettings((s) => ({ ...s, tossSet: 0 }))} />
      <Text testID="set">{`set ${settings.tossSet}`}</Text>
      {/* Stand-in for Settings → Goal → Rest between sets (1:00) and Sets (3). */}
      <Pressable
        testID="round-3"
        onPress={() => setSettings((s) => ({ ...s, setRest: 60, setCount: 3 }))}
      />
      <Pressable
        testID="round-off"
        onPress={() => setSettings((s) => ({ ...s, setRest: 0, setCount: 0 }))}
      />
      <Text testID="round">{`rest ${settings.setRest} sets ${settings.setCount}`}</Text>
      {/* Stand-in for Settings → Goal → Sets → Build up to tempo: +5, or Off. */}
      <Pressable testID="build-5" onPress={() => setSettings((s) => ({ ...s, tempoBuild: 5 }))} />
      <Pressable testID="build-off" onPress={() => setSettings((s) => ({ ...s, tempoBuild: 0 }))} />
      <Text testID="build">{`build ${settings.tempoBuild}`}</Text>
      {/* Stand-in for Settings → Calls → Say calls as / the rotation map. */}
      <NamingProbe
        settings={settings}
        onChange={(callNaming, rotationMap) =>
          setSettings((s) => ({ ...s, cue: { ...s.cue, callNaming, rotationMap } }))
        }
      />
    </>
  );
}

function SettingsProbe({
  settings,
  onTempo,
}: {
  settings: PracticeSettings;
  onTempo: (bpm: number) => void;
}) {
  return (
    <Pressable testID="tempo-up" onPress={() => onTempo(settings.bpm + 4)}>
      <Text testID="probe">{`${settings.bpm} ${settings.toss.allowedTossCounts.join(',')}`}</Text>
    </Pressable>
  );
}

const SLOW_QUADS: RotationMap = { single: 2, double: 3, triple: 3.5, quad: 4 };

function NamingProbe({
  settings,
  onChange,
}: {
  settings: PracticeSettings;
  onChange: (naming: 'counts' | 'rotations', map: RotationMap) => void;
}) {
  const { callNaming, rotationMap } = settings.cue;
  return (
    <>
      <Pressable testID="say-counts" onPress={() => onChange('counts', rotationMap)} />
      <Pressable testID="say-rotations" onPress={() => onChange('rotations', rotationMap)} />
      <Pressable testID="slow-quads" onPress={() => onChange(callNaming, SLOW_QUADS)} />
      <Pressable
        testID="default-names"
        onPress={() => onChange(callNaming, DEFAULT_ROTATION_MAP)}
      />
      <Text testID="naming">{`${callNaming} quad ${rotationMap.quad}`}</Text>
    </>
  );
}

const chip = (name: string) => screen.getByRole('radio', { name });

async function saveAs(name: string) {
  await fireEvent.press(screen.getByTestId('preset-save'));
  await fireEvent.changeText(screen.getByTestId('preset-name'), name);
  await fireEvent.press(screen.getByTestId('preset-save-confirm'));
}

describe('<PresetPicker>', () => {
  it('lists the built-in presets and highlights the one the settings match', async () => {
    await render(<Harness initial={DEFAULT_PRACTICE_SETTINGS} />);
    for (const p of PRACTICE_PRESETS) expect(chip(p.name)).toBeOnTheScreen();
    expect(chip('Quads 155')).toBeSelected();
    expect(screen.queryByTestId('preset-save')).toBeNull();
  });

  it('applies a preset on tap', async () => {
    await render(<Harness />);
    await fireEvent.press(chip('Quick 8'));
    expect(chip('Quick 8')).toBeSelected();
    expect(screen.getByTestId('probe')).toHaveTextContent('120 2,3,4,5');
  });

  it('saves hand-tuned settings under a name, then selects the new preset', async () => {
    await render(<Harness />);
    expect(screen.getByText(/Custom settings — save them/)).toBeOnTheScreen();
    await saveAs('  Odd   ones ');
    // Names are tidied, and custom chips say they're yours.
    expect(chip('Odd ones, your preset')).toBeSelected();
    expect(screen.queryByTestId('preset-name')).toBeNull();
    expect(screen.getByTestId('preset-rename')).toBeOnTheScreen();
  });

  it('refuses an empty or taken name and keeps the form open', async () => {
    await render(<Harness />);
    await saveAs('quick 8');
    expect(screen.getByText(presetNameMessage('taken'))).toBeOnTheScreen();
    expect(screen.getByTestId('preset-name')).toBeOnTheScreen();

    // Typing clears the error; an empty name gets its own message.
    await fireEvent.changeText(screen.getByTestId('preset-name'), '');
    expect(screen.queryByText(presetNameMessage('taken'))).toBeNull();
    await fireEvent.press(screen.getByTestId('preset-save-confirm'));
    expect(screen.getByText(presetNameMessage('empty'))).toBeOnTheScreen();
    expect(screen.queryByRole('radio', { name: /your preset/ })).toBeNull();
  });

  it('renames a preset of your own', async () => {
    await render(<Harness />);
    await saveAs('Odd ones');
    await fireEvent.press(screen.getByTestId('preset-rename'));
    await fireEvent.changeText(screen.getByTestId('preset-name'), 'Odds');
    await fireEvent.press(screen.getByTestId('preset-save-confirm'));
    expect(chip('Odds, your preset')).toBeSelected();
    expect(screen.queryByRole('radio', { name: 'Odd ones, your preset' })).toBeNull();
  });

  it('offers to save a new tempo to the preset it came from', async () => {
    await render(<Harness />);
    await saveAs('Odd ones');
    await fireEvent.press(screen.getByTestId('tempo-up'));
    const update = screen.getByRole('button', { name: 'Save 136 BPM to preset Odd ones' });
    await fireEvent.press(update);
    expect(screen.queryByTestId('preset-update')).toBeNull();
  });

  it('deletes a preset of your own, with Undo putting it back', async () => {
    await render(<Harness />);
    await saveAs('Odd ones');
    await fireEvent.press(screen.getByRole('button', { name: 'Delete preset Odd ones' }));
    expect(screen.queryByRole('radio', { name: 'Odd ones, your preset' })).toBeNull();
    expect(screen.getByText('Deleted “Odd ones”')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Undo delete Odd ones' }));
    expect(chip('Odd ones, your preset')).toBeSelected();
    expect(screen.queryByTestId('preset-undo')).toBeNull();
  });

  it('moves a preset of your own earlier and later', async () => {
    const mine = (name: string, calls: number[], now: number) =>
      saveCustomPreset(
        [],
        { ...HAND_TUNED, toss: { ...HAND_TUNED.toss, allowedTossCounts: calls } },
        name,
        now,
      ).saved as PracticePreset;
    const presets = [mine('Odds', [3, 5, 7], 1), mine('Evens', [2, 4, 6], 2)];
    await render(<Harness presets={presets} />);
    const order = () =>
      screen
        .getAllByRole('radio')
        .map((r) => r.props.accessibilityLabel as string)
        .filter((n) => n.endsWith('your preset'));
    expect(order()).toEqual(['Odds, your preset', 'Evens, your preset']);

    // The settings match Odds (first): it can only move later.
    expect(chip('Odds, your preset')).toBeSelected();
    expect(screen.queryByTestId('preset-move-earlier')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Move preset Odds later' }));
    expect(order()).toEqual(['Evens, your preset', 'Odds, your preset']);
    expect(screen.queryByTestId('preset-move-later')).toBeNull();
    await fireEvent.press(screen.getByTestId('preset-move-earlier'));
    expect(order()).toEqual(['Odds, your preset', 'Evens, your preset']);
  });

  describe('rotation names', () => {
    it('saves the names with the preset and brings them back when applied', async () => {
      await render(<Harness />);
      await fireEvent.press(screen.getByTestId('say-rotations'));
      await fireEvent.press(screen.getByTestId('slow-quads'));
      expect(screen.getByRole('button', { name: 'Save as preset' })).toHaveProp(
        'accessibilityHint',
        'Saves the tempo, phrase, calls and rotation names under a name',
      );
      await saveAs('Rifle quads');
      expect(screen.getByText(/said as rotations · 132 BPM to start/)).toBeOnTheScreen();

      // Elsewhere: another preset, calls said as counts with the default map.
      await fireEvent.press(chip('Quick 8'));
      await fireEvent.press(screen.getByTestId('say-counts'));
      await fireEvent.press(screen.getByTestId('default-names'));
      expect(screen.getByTestId('naming')).toHaveTextContent('counts quad 3.5');

      await fireEvent.press(chip('Rifle quads, your preset'));
      expect(screen.getByTestId('naming')).toHaveTextContent('rotations quad 4');
      expect(screen.getByTestId('probe')).toHaveTextContent('132 3,5,7');
    });

    it('offers to save changed names to the matching preset of your own', async () => {
      await render(<Harness />);
      await fireEvent.press(screen.getByTestId('say-rotations'));
      await saveAs('Rifle quads');
      expect(screen.queryByTestId('preset-update')).toBeNull();

      await fireEvent.press(screen.getByTestId('slow-quads'));
      const update = screen.getByRole('button', {
        name: 'Save the rotation names to preset Rifle quads',
      });
      expect(update).toHaveTextContent('Save rotation names to “Rifle quads”');
      await fireEvent.press(update);
      expect(screen.queryByTestId('preset-update')).toBeNull();

      // Saying calls as counts is personal: nothing to save.
      await fireEvent.press(screen.getByTestId('say-counts'));
      expect(screen.queryByTestId('preset-update')).toBeNull();
    });

    it('leaves how calls are said alone for a preset saved without names', async () => {
      await render(<Harness />);
      await saveAs('Odd ones');
      expect(screen.getByText(/called 4 early · 132 BPM to start$/)).toBeOnTheScreen();
      await fireEvent.press(chip('Quick 8'));
      await fireEvent.press(screen.getByTestId('say-rotations'));
      await fireEvent.press(chip('Odd ones, your preset'));
      expect(screen.getByTestId('naming')).toHaveTextContent('rotations quad 3.5');
    });
  });

  describe('keeping the sounds', () => {
    const QUIET: PracticeSettings = {
      ...HAND_TUNED,
      cue: { ...HAND_TUNED.cue, accentDownbeat: false, andClicks: true },
    };

    it('offers the switch only when saving, off by default, and explains it', async () => {
      await render(<Harness initial={QUIET} />);
      await fireEvent.press(screen.getByTestId('preset-save'));
      const toggle = screen.getByRole('switch', { name: 'Keep the sounds too' });
      expect(toggle).not.toBeChecked();
      expect(screen.getByText(/your sounds stay as they are/)).toBeOnTheScreen();
      await fireEvent(toggle, 'valueChange', true);
      expect(
        screen.getByText(/^No accent, “and” clicks, no count-off\. Applying/),
      ).toBeOnTheScreen();
    });

    it('saves the sounds, shows them under the presets and brings them back', async () => {
      await render(<Harness initial={QUIET} />);
      await fireEvent.press(screen.getByTestId('preset-save'));
      await fireEvent.changeText(screen.getByTestId('preset-name'), 'Quiet');
      await fireEvent(
        screen.getByRole('switch', { name: 'Keep the sounds too' }),
        'valueChange',
        true,
      );
      await fireEvent.press(screen.getByTestId('preset-save-confirm'));
      expect(chip('Quiet, your preset')).toBeSelected();
      expect(screen.getByText(/keeps its sounds/)).toBeOnTheScreen();
      expect(screen.getByTestId('preset-sounds')).toHaveTextContent(
        'Sounds: No accent, “and” clicks, no count-off',
      );

      // Turn the accent back on: offered as a sounds update; elsewhere and back restores it.
      await fireEvent.press(screen.getByTestId('toggle-accent'));
      expect(
        screen.getByRole('button', { name: 'Save the sounds to preset Quiet' }),
      ).toBeOnTheScreen();
      await fireEvent.press(chip('Quick 8'));
      expect(screen.getByTestId('accent')).toHaveTextContent(/^accent$/);
      expect(screen.queryByTestId('preset-sounds')).toBeNull();
      await fireEvent.press(chip('Quiet, your preset'));
      expect(screen.getByTestId('accent')).toHaveTextContent('no accent');
    });

    it('updates the sounds with "Save sounds to …"', async () => {
      await render(<Harness initial={QUIET} />);
      await fireEvent.press(screen.getByTestId('preset-save'));
      await fireEvent(
        screen.getByRole('switch', { name: 'Keep the sounds too' }),
        'valueChange',
        true,
      );
      await fireEvent.press(screen.getByTestId('preset-save-confirm'));
      await fireEvent.press(screen.getByTestId('toggle-accent'));
      await fireEvent.press(screen.getByTestId('preset-update'));
      expect(screen.queryByTestId('preset-update')).toBeNull();
      expect(screen.getByTestId('preset-sounds')).toHaveTextContent(
        'Sounds: Accent on 1, “and” clicks, no count-off',
      );
    });

    it('leaves the sounds alone for a preset saved without them', async () => {
      await render(<Harness initial={QUIET} />);
      await saveAs('Plain');
      expect(screen.queryByTestId('preset-sounds')).toBeNull();
      await fireEvent.press(screen.getByTestId('toggle-accent'));
      expect(screen.queryByTestId('preset-update')).toBeNull();
      await fireEvent.press(chip('Quick 8'));
      await fireEvent.press(chip('Plain, your preset'));
      expect(screen.getByTestId('accent')).toHaveTextContent(/^accent$/);
    });
  });

  describe('with a streak goal', () => {
    const keepGoal = () => screen.getByRole('switch', { name: 'Keep the goal too' });

    it('says nothing about goals until one is in use', async () => {
      await render(<Harness />);
      await fireEvent.press(screen.getByTestId('preset-save'));
      expect(screen.queryByTestId('preset-keep-goal-too')).toBeNull();
      await fireEvent.press(screen.getByTestId('preset-save-confirm'));
      expect(screen.queryByTestId('preset-keep-goal')).toBeNull();
    });

    it('saves the goal, shows it under the presets and sets it when applied', async () => {
      await render(<Harness />);
      await fireEvent.press(screen.getByTestId('goal-10'));
      await fireEvent.press(screen.getByTestId('preset-save'));
      expect(keepGoal()).not.toBeChecked();
      await fireEvent(keepGoal(), 'valueChange', true);
      expect(screen.getByText(/^10 in a row, then stop; no set\. Applying/)).toBeOnTheScreen();
      await fireEvent.changeText(screen.getByTestId('preset-name'), 'Tens');
      await fireEvent.press(screen.getByTestId('preset-save-confirm'));
      expect(screen.getByTestId('preset-goal')).toHaveTextContent('Goal: 10 in a row, then stop');

      // Goal off: offered as an update, not saved by itself.
      await fireEvent.press(screen.getByTestId('goal-off'));
      expect(
        screen.getByRole('button', { name: 'Save the goal to preset Tens' }),
      ).toBeOnTheScreen();
      await fireEvent.press(chip('Quick 8'));
      expect(screen.getByTestId('goal')).toHaveTextContent('goal 0');
      expect(screen.queryByTestId('preset-goal')).toBeNull();
      await fireEvent.press(chip('Tens, your preset'));
      expect(screen.getByTestId('goal')).toHaveTextContent('goal 10');
    });

    it('adds the goal to a preset saved earlier, and takes it off again', async () => {
      await render(<Harness />);
      await saveAs('Plain');
      await fireEvent.press(screen.getByTestId('goal-10'));
      expect(screen.queryByTestId('preset-update')).toBeNull();
      await fireEvent.press(
        screen.getByRole('button', { name: 'Keep goal: 10 in a row, with preset Plain' }),
      );
      expect(screen.getByTestId('preset-goal')).toBeOnTheScreen();
      expect(screen.getByText(/keeps its goal/)).toBeOnTheScreen();
      await fireEvent.press(
        screen.getByRole('button', { name: 'Don’t keep a goal with preset Plain' }),
      );
      expect(screen.queryByTestId('preset-goal')).toBeNull();
      expect(screen.getByTestId('goal')).toHaveTextContent('goal 10');
    });

    it('keeps a toss set with the goal, even without a streak goal', async () => {
      await render(<Harness />);
      await fireEvent.press(screen.getByTestId('set-20'));
      await fireEvent.press(screen.getByTestId('preset-save'));
      await fireEvent(keepGoal(), 'valueChange', true);
      expect(
        screen.getByText('No streak goal; set of 20. Applying the preset sets both.'),
      ).toBeOnTheScreen();
      await fireEvent.changeText(screen.getByTestId('preset-name'), 'Twenties');
      await fireEvent.press(screen.getByTestId('preset-save-confirm'));
      expect(screen.getByTestId('preset-goal')).toHaveTextContent('Goal: set of 20');

      // A set of its own: offered as an update; applying the preset brings 20 back.
      await fireEvent.press(screen.getByTestId('set-off'));
      expect(
        screen.getByRole('button', { name: 'Save the goal to preset Twenties' }),
      ).toBeOnTheScreen();
      await fireEvent.press(chip('Quick 8'));
      expect(screen.getByTestId('set')).toHaveTextContent('set 0');
      await fireEvent.press(chip('Twenties, your preset'));
      expect(screen.getByTestId('set')).toHaveTextContent('set 20');
    });

    it('adds the goal and set to a preset saved earlier', async () => {
      await render(<Harness />);
      await saveAs('Plain');
      await fireEvent.press(screen.getByTestId('goal-10'));
      await fireEvent.press(screen.getByTestId('set-20'));
      await fireEvent.press(
        screen.getByRole('button', {
          name: 'Keep goal: 10 in a row, set of 20, with preset Plain',
        }),
      );
      expect(screen.getByTestId('preset-goal')).toHaveTextContent(
        'Goal: 10 in a row, then stop · set of 20',
      );
    });

    it('keeps the rest and the number of sets with the set', async () => {
      await render(<Harness />);
      await fireEvent.press(screen.getByTestId('set-20'));
      await fireEvent.press(screen.getByTestId('round-3'));
      await fireEvent.press(screen.getByTestId('preset-save'));
      await fireEvent(keepGoal(), 'valueChange', true);
      expect(
        screen.getByText(
          'No streak goal; 3 sets of 20, 1:00 rests. Applying the preset sets both.',
        ),
      ).toBeOnTheScreen();
      await fireEvent.changeText(screen.getByTestId('preset-name'), 'Rounds');
      await fireEvent.press(screen.getByTestId('preset-save-confirm'));
      expect(screen.getByTestId('preset-goal')).toHaveTextContent('Goal: 3 sets of 20, 1:00 rests');

      // No rest of its own: offered as an update; applying the preset brings the round back.
      await fireEvent.press(screen.getByTestId('round-off'));
      expect(
        screen.getByRole('button', { name: 'Save the goal to preset Rounds' }),
      ).toBeOnTheScreen();
      await fireEvent.press(chip('Quick 8'));
      expect(screen.getByTestId('round')).toHaveTextContent('rest 0 sets 0');
      await fireEvent.press(chip('Rounds, your preset'));
      expect(screen.getByTestId('round')).toHaveTextContent('rest 60 sets 3');
    });

    it('keeps the build-up to tempo with the round', async () => {
      await render(<Harness />);
      await fireEvent.press(screen.getByTestId('set-20'));
      await fireEvent.press(screen.getByTestId('round-3'));
      await fireEvent.press(screen.getByTestId('build-5'));
      await fireEvent.press(screen.getByTestId('preset-save'));
      await fireEvent(keepGoal(), 'valueChange', true);
      expect(
        screen.getByText(
          'No streak goal; 3 sets of 20, 1:00 rests, +5 BPM each. Applying the preset sets both.',
        ),
      ).toBeOnTheScreen();
      await fireEvent.changeText(screen.getByTestId('preset-name'), 'Build');
      await fireEvent.press(screen.getByTestId('preset-save-confirm'));
      expect(screen.getByTestId('preset-goal')).toHaveTextContent(
        'Goal: 3 sets of 20, 1:00 rests, +5 BPM each',
      );

      // Turning the build off is offered as an update; applying the preset brings it back.
      await fireEvent.press(screen.getByTestId('build-off'));
      expect(
        screen.getByRole('button', { name: 'Save the goal to preset Build' }),
      ).toBeOnTheScreen();
      await fireEvent.press(chip('Build, your preset'));
      expect(screen.getByTestId('build')).toHaveTextContent('build 5');
    });

    it('keeps the build-up when the goal is added to a preset already saved', async () => {
      await render(<Harness />);
      await fireEvent.press(screen.getByTestId('preset-save'));
      await fireEvent.changeText(screen.getByTestId('preset-name'), 'Plain');
      await fireEvent.press(screen.getByTestId('preset-save-confirm'));
      await fireEvent.press(screen.getByTestId('set-20'));
      await fireEvent.press(screen.getByTestId('round-3'));
      await fireEvent.press(screen.getByTestId('build-5'));
      await fireEvent.press(
        screen.getByRole('button', {
          name: 'Keep goal: 3 sets of 20, 1:00 rests, +5 BPM each, with preset Plain',
        }),
      );
      expect(screen.getByTestId('preset-goal')).toHaveTextContent(
        'Goal: 3 sets of 20, 1:00 rests, +5 BPM each',
      );
    });
  });
});
