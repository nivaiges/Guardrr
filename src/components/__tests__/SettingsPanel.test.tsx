import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { useState } from 'react';

import {
  ApplyNowOffer,
  CueOptions,
  DEFAULT_CUE_OPTIONS,
  PendingSettingsChange,
  QUADS_TOSS_SETTINGS,
  TossSettings,
} from '../../engine';
import { SettingsPanel } from '../SettingsPanel';

interface State {
  bpm: number;
  settings: TossSettings;
  cue: CueOptions;
  countIn: number;
  voiceRate: number;
  voice: string | null;
  focusDropped: boolean;
}

const INITIAL: State = {
  bpm: 155,
  settings: QUADS_TOSS_SETTINGS,
  cue: DEFAULT_CUE_OPTIONS,
  countIn: 8,
  voiceRate: 1.1,
  voice: null,
  focusDropped: false,
};

interface HarnessProps {
  initial?: Partial<State>;
  onState?: (s: State) => void;
  running?: boolean;
  pendingChange?: PendingSettingsChange | null;
  applyNow?: ApplyNowOffer | null;
  onApplyNow?: () => void;
  onTestVoice?: (voice?: string | null) => void;
  onFeelBuzz?: Parameters<typeof SettingsPanel>[0]['onFeelBuzz'];
}

/** The panel with real state for every setting, the way App wires it. */
function Harness({ initial, onState, ...rest }: HarnessProps) {
  const [state, setState] = useState<State>({ ...INITIAL, ...initial });
  const set = (patch: Partial<State>) =>
    setState((prev) => {
      const next = { ...prev, ...patch };
      onState?.(next);
      return next;
    });
  return (
    <SettingsPanel
      bpm={state.bpm}
      onBpmChange={(bpm) => set({ bpm })}
      settings={state.settings}
      onSettingsChange={(settings) => set({ settings })}
      cueOptions={state.cue}
      onCueOptionsChange={(cue) => set({ cue })}
      countIn={state.countIn}
      onCountInChange={(countIn) => set({ countIn })}
      voiceRate={state.voiceRate}
      onVoiceRateChange={(voiceRate) => set({ voiceRate })}
      voices={[]}
      voice={state.voice}
      onVoiceChange={(voice) => set({ voice })}
      onTestVoice={rest.onTestVoice ?? (() => {})}
      onFeelBuzz={rest.onFeelBuzz}
      running={rest.running ?? false}
      focusDropped={state.focusDropped}
      onFocusDroppedChange={(focusDropped) => set({ focusDropped })}
      focusNote="More often now: 5 (2×)."
      pendingChange={rest.pendingChange}
      applyNow={rest.applyNow}
      onApplyNow={rest.onApplyNow}
    />
  );
}

function last(states: State[]): State {
  const s = states.at(-1);
  if (!s) throw new Error('no state change');
  return s;
}

describe('<SettingsPanel>', () => {
  it('steps the BPM by 1 and 5', async () => {
    const states: State[] = [];
    await render(<Harness onState={(s) => states.push(s)} />);
    expect(screen.getByLabelText('BPM: 155')).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText('BPM plus 5'));
    expect(last(states).bpm).toBe(160);
    await fireEvent.press(screen.getByLabelText('BPM minus 1'));
    expect(screen.getByLabelText('BPM: 159')).toBeOnTheScreen();
  });

  it('sets the BPM from tap tempo', async () => {
    const states: State[] = [];
    let now = 0;
    const spy = jest.spyOn(performance, 'now').mockImplementation(() => now);
    try {
      await render(<Harness onState={(s) => states.push(s)} />);
      const tap = screen.getByLabelText('Tap tempo');
      expect(screen.getByText('tap the beat')).toBeOnTheScreen();
      // 500 ms apart = 120 BPM.
      for (let i = 0; i < 4; i++) {
        await fireEvent.press(tap);
        now += 500;
      }
      expect(screen.getByText('4 taps')).toBeOnTheScreen();
      expect(last(states).bpm).toBe(120);
    } finally {
      spy.mockRestore();
    }
  });

  it('changes the phrase length and says which count the call lands on', async () => {
    const states: State[] = [];
    await render(<Harness onState={(s) => states.push(s)} />);
    expect(screen.getByText(/^Call 4 before release \(on count 13\)$/)).toBeOnTheScreen();
    const phrase = screen.getByLabelText('Counts per phrase');
    await fireEvent.press(within(phrase).getByLabelText('8 counts'));
    expect(last(states).settings.phraseLength).toBe(8);
    expect(screen.getByText(/^Call 4 before release \(on count 5\)$/)).toBeOnTheScreen();
  });

  it('says which calls come up more often only while that is on', async () => {
    const states: State[] = [];
    await render(<Harness onState={(s) => states.push(s)} />);
    const toggle = screen.getByLabelText('Call the ones I drop more often');
    expect(screen.queryByTestId('call-focus-note')).toBeNull();
    await fireEvent(toggle, 'valueChange', true);
    expect(last(states).focusDropped).toBe(true);
    expect(screen.getByTestId('call-focus-note')).toHaveTextContent('More often now: 5 (2×).');
  });

  it('shows the count-off patterns only with the count-off on, and the word field for "Your words"', async () => {
    const states: State[] = [];
    await render(<Harness onState={(s) => states.push(s)} />);
    expect(screen.queryByTestId('count-off-pattern')).toBeNull();
    await fireEvent(screen.getByLabelText(/^Speak the count-off/), 'valueChange', true);
    expect(last(states).cue.countOff).toBe(true);
    expect(screen.getByTestId('count-off-pattern')).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText(/^Your words:/));
    expect(last(states).cue.countOffPattern).toBe('custom');
    expect(screen.getByLabelText(/Speak the count-off \(.*then the call\)/)).toBeOnTheScreen();
  });

  it('passes rotation names through to the cue options', async () => {
    const states: State[] = [];
    await render(<Harness onState={(s) => states.push(s)} />);
    await fireEvent.press(screen.getByLabelText(/Say calls as rotations/));
    expect(last(states).cue.callNaming).toBe('rotations');
    await fireEvent(screen.getByLabelText('Fives & sixes'), 'valueChange', true);
    expect(last(states).cue.rotationMap).toMatchObject({ fives: 4, sixes: 4.5 });
    // Other cue options are kept.
    expect(last(states).cue.haptics).toBe(DEFAULT_CUE_OPTIONS.haptics);
  });

  it('reveals the call buzz styles and plays "Feel a …" on the phone', async () => {
    const onFeelBuzz = jest.fn();
    await render(<Harness onFeelBuzz={onFeelBuzz} />);
    expect(screen.queryByTestId('call-buzz-style')).toBeNull();
    await fireEvent(screen.getByLabelText('Buzz with the call'), 'valueChange', true);
    await fireEvent.press(screen.getByLabelText(/^Buzz the number:/));
    const feel = screen.getByTestId('feel-call-buzz');
    await fireEvent.press(feel);
    expect(onFeelBuzz).toHaveBeenCalledTimes(1);
    expect(onFeelBuzz.mock.calls[0][0].call).not.toBeNull();
  });

  it('locks the previews while practicing, but not the settings', async () => {
    const onTestVoice = jest.fn();
    const onFeelBuzz = jest.fn();
    await render(
      <Harness
        running
        onTestVoice={onTestVoice}
        onFeelBuzz={onFeelBuzz}
        initial={{ cue: { ...DEFAULT_CUE_OPTIONS, callHaptics: true } }}
      />,
    );
    expect(screen.getByLabelText('Test voice').props.accessibilityState.disabled).toBe(true);
    expect(screen.getByTestId('feel-call-buzz').props.accessibilityState.disabled).toBe(true);
    expect(screen.getByText(/^Stop to feel the buzz/)).toBeOnTheScreen();
    expect(screen.getByLabelText('BPM plus 1').props.accessibilityState.disabled).toBe(false);
    expect(screen.getByTestId('live-settings-note')).toHaveTextContent(
      'Changes start with the next toss that hasn’t been called yet.',
    );
  });

  it('tests the voice when stopped', async () => {
    const onTestVoice = jest.fn();
    await render(<Harness onTestVoice={onTestVoice} />);
    expect(screen.queryByTestId('live-settings-note')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Test voice'));
    expect(onTestVoice).toHaveBeenCalledTimes(1);
  });

  it('says when a pending change starts and offers to start it now', async () => {
    const onApplyNow = jest.fn();
    const pending: PendingSettingsChange = {
      settings: { ...QUADS_TOSS_SETTINGS, phraseLength: 8 },
      phrase: 3,
      startsAtCountIndex: 40,
      committed: false,
    };
    const offer: ApplyNowOffer = {
      label: 'Start changes now',
      accessibilityLabel: 'Start changes now, 6 counts sooner',
      countsSooner: 6,
    };
    await render(
      <Harness running pendingChange={pending} applyNow={offer} onApplyNow={onApplyNow} />,
    );
    expect(screen.getByTestId('live-settings-note')).toHaveTextContent(
      'Your changes start with toss 3.',
    );
    await fireEvent.press(screen.getByTestId('apply-now'));
    expect(onApplyNow).toHaveBeenCalledTimes(1);
  });

  it('lists settings warnings at the bottom', async () => {
    // A 7 in an 8-count phrase, called 4 early (on count 5): the call comes mid-toss.
    const settings: TossSettings = {
      phraseLength: 8,
      leadCounts: 4,
      allowedTossCounts: [7],
      allowRepeats: true,
    };
    await render(<Harness initial={{ settings }} />);
    expect(screen.getAllByLabelText(/^Warning: /).length).toBeGreaterThan(0);
  });

  it('warns when the call is still being spoken at the release, until the voice is faster', async () => {
    // 150 BPM, "seven" called 1 count early (400 ms) with the Slow voice (~0.6 s).
    const settings: TossSettings = {
      phraseLength: 16,
      leadCounts: 1,
      allowedTossCounts: [3, 7],
      allowRepeats: true,
    };
    await render(<Harness initial={{ settings, bpm: 150, voiceRate: 0.8 }} />);
    expect(screen.getByLabelText(/^Warning: “seven” takes about 0\.6 s/)).toHaveTextContent(
      /call 2 counts before the release or pick the Faster voice\./,
    );
    await fireEvent.press(screen.getByRole('radio', { name: 'Faster speech' }));
    expect(screen.queryByLabelText(/^Warning: “seven”/)).toBeNull();
  });

  it('drops the spoken-call warning once the call is made earlier', async () => {
    const settings: TossSettings = {
      phraseLength: 16,
      leadCounts: 1,
      allowedTossCounts: [7],
      allowRepeats: true,
    };
    await render(<Harness initial={{ settings, bpm: 150, voiceRate: 0.8 }} />);
    expect(screen.getByLabelText(/^Warning: “seven”/)).toBeTruthy();
    await fireEvent.press(
      screen.getByRole('button', { name: 'Call 1 before release (on count 16) plus 1' }),
    );
    expect(screen.queryByLabelText(/^Warning: “seven”/)).toBeNull();
  });

  it('has no warnings for the default drill', async () => {
    await render(<Harness />);
    expect(screen.queryAllByLabelText(/^Warning: /)).toHaveLength(0);
  });

  it('switches the calls to another language and drops the voice of the old one', async () => {
    const states: State[] = [];
    await render(
      <Harness initial={{ voice: 'com.apple.voice.Samantha' }} onState={(s) => states.push(s)} />,
    );
    expect(screen.queryByText(/said in Spanish/)).toBeNull();
    await fireEvent.press(screen.getByLabelText('Spanish'));
    expect(last(states).cue.callLanguage).toBe('es');
    expect(last(states).voice).toBeNull();
    expect(screen.getByText(/said in Spanish \(“cinco”, “dos y”\)/)).toBeOnTheScreen();
    // The voice list looks for Spanish voices now.
    await fireEvent.press(screen.getByLabelText(/^Voice/));
    expect(screen.getByText(/No other Spanish voices found/)).toBeOnTheScreen();
  });

  it('warns with the call as said in the chosen language', async () => {
    // 200 BPM, one lead count: "siete" (2 syllables) can't be said in 300 ms.
    await render(
      <Harness
        initial={{
          bpm: 200,
          voiceRate: 1,
          settings: { ...QUADS_TOSS_SETTINGS, leadCounts: 1, allowedTossCounts: [7] },
          cue: { ...DEFAULT_CUE_OPTIONS, callLanguage: 'es' },
        }}
      />,
    );
    expect(screen.getByText(/“siete” takes about 0.5 s/)).toBeOnTheScreen();
  });
});
