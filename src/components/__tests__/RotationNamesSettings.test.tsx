import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';

import {
  CallNaming,
  DEFAULT_ROTATION_MAP,
  QUADS_TOSS_SETTINGS,
  RotationMap,
  TossSettings,
} from '../../engine';
import { RotationNamesSettings } from '../RotationNamesSettings';

interface State {
  naming: CallNaming;
  map: RotationMap;
  settings: TossSettings;
}

/** The section with real state, as SettingsPanel uses it; reports every change. */
function Harness({ initial, onState }: { initial: State; onState?: (s: State) => void }) {
  const [state, setState] = useState(initial);
  const set = (next: State) => {
    setState(next);
    onState?.(next);
  };
  return (
    <RotationNamesSettings
      naming={state.naming}
      map={state.map}
      onChange={(naming, map) => set({ ...state, naming, map })}
      settings={state.settings}
      onSettingsChange={(settings) => set({ ...state, settings })}
    />
  );
}

const COUNTS: State = {
  naming: 'counts',
  map: DEFAULT_ROTATION_MAP,
  settings: QUADS_TOSS_SETTINGS,
};

describe('<RotationNamesSettings>', () => {
  it('says calls as counts by default and hides the map', async () => {
    await render(<Harness initial={COUNTS} />);
    expect(screen.getByLabelText(/Say calls as counts/).props.accessibilityState.selected).toBe(
      true,
    );
    expect(screen.queryByText('Double')).toBeNull();
    expect(screen.getByText(/Pick Rotations/)).toBeOnTheScreen();
  });

  it('shows a stepper per rotation once Rotations is picked', async () => {
    const states: State[] = [];
    await render(<Harness initial={COUNTS} onState={(s) => states.push(s)} />);
    await fireEvent.press(screen.getByLabelText(/Say calls as rotations/));
    expect(states.at(-1)?.naming).toBe('rotations');
    expect(screen.getByLabelText('Single: 2')).toBeOnTheScreen();
    expect(screen.getByLabelText('Double: 2&')).toBeOnTheScreen();
    expect(screen.getByLabelText('Triple: 3')).toBeOnTheScreen();
    expect(screen.getByLabelText('Quad: 3&')).toBeOnTheScreen();
    // Quads 155 calls 4, 4&, 5 too: those keep their counts.
    expect(screen.getByTestId('unnamed-calls-note')).toHaveTextContent(
      '4, 4 and, 5 have no name and are still called as counts.',
    );
  });

  it('steps a rotation by one call and stops at its neighbour', async () => {
    const states: State[] = [];
    await render(
      <Harness initial={{ ...COUNTS, naming: 'rotations' }} onState={(s) => states.push(s)} />,
    );
    await fireEvent.press(screen.getByLabelText('Quad later'));
    expect(states.at(-1)?.map.quad).toBe(4);
    expect(screen.getByLabelText('Quad: 4')).toBeOnTheScreen();
    // The double sits right before the triple, so it can't move later.
    expect(screen.getByLabelText('Double later').props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(screen.getByLabelText('Single earlier'));
    expect(states.at(-1)?.map.single).toBe(1);
    expect(screen.getByLabelText('Single earlier').props.accessibilityState.disabled).toBe(true);
  });

  it('"Use these calls" practices only the named tosses', async () => {
    const states: State[] = [];
    await render(
      <Harness initial={{ ...COUNTS, naming: 'rotations' }} onState={(s) => states.push(s)} />,
    );
    await fireEvent.press(screen.getByTestId('use-rotation-calls'));
    expect(states.at(-1)?.settings.allowedTossCounts).toEqual([2, 2.5, 3, 3.5]);
    expect(screen.getByText('Practicing these calls')).toBeOnTheScreen();
    expect(screen.queryByTestId('unnamed-calls-note')).toBeNull();
  });

  it('says when a name needs a longer phrase', async () => {
    const long = { single: 3, double: 5, triple: 7, quad: 9 };
    const eight = { ...QUADS_TOSS_SETTINGS, phraseLength: 8, allowedTossCounts: [3, 5] };
    await render(<Harness initial={{ naming: 'rotations', map: long, settings: eight }} />);
    expect(screen.getByText('One name needs a longer phrase.')).toBeOnTheScreen();
  });
});

describe('<RotationNamesSettings> fives & sixes', () => {
  const ROTATIONS_ON: State = { ...COUNTS, naming: 'rotations' };

  it('adds Fives and Sixes after the quad, and removes them again', async () => {
    const states: State[] = [];
    await render(<Harness initial={ROTATIONS_ON} onState={(s) => states.push(s)} />);
    expect(screen.queryByLabelText(/^Fives:/)).toBeNull();
    expect(screen.getByText(/Rifle and sabre/)).toBeOnTheScreen();
    await fireEvent(screen.getByLabelText('Fives & sixes'), 'valueChange', true);
    expect(states.at(-1)?.map).toEqual({ ...DEFAULT_ROTATION_MAP, fives: 4, sixes: 4.5 });
    expect(screen.getByLabelText('Fives: 4')).toBeOnTheScreen();
    expect(screen.getByLabelText('Sixes: 4&')).toBeOnTheScreen();
    // The quad now stops before the fives.
    expect(screen.getByLabelText('Quad later').props.accessibilityState.disabled).toBe(true);
    await fireEvent(screen.getByLabelText('Fives & sixes'), 'valueChange', false);
    expect(states.at(-1)?.map).toEqual(DEFAULT_ROTATION_MAP);
    expect(screen.queryByLabelText(/^Sixes:/)).toBeNull();
  });

  it('warns when "fives" and a spoken "five" are both called', async () => {
    const rifle = { ...DEFAULT_ROTATION_MAP, fives: 4, sixes: 4.5 };
    await render(<Harness initial={{ ...ROTATIONS_ON, map: rifle }} />);
    // Quads 155 still calls 5, said "five".
    expect(screen.getByTestId('sounds-alike-note')).toHaveTextContent(/"Fives" sounds like "5"/);
    await fireEvent.press(screen.getByTestId('use-rotation-calls'));
    expect(screen.queryByTestId('sounds-alike-note')).toBeNull();
  });

  it("can't be turned on when the quad is already at the end", async () => {
    const late = { single: 29, double: 30, triple: 31, quad: 31.5 };
    await render(<Harness initial={{ ...ROTATIONS_ON, map: late }} />);
    expect(screen.getByLabelText('Fives & sixes').props.disabled).toBe(true);
  });
});
