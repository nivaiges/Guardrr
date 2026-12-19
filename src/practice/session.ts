/**
 * A practice session: drives the scheduler, turns ticks into cues and hands
 * them to the click player, the voice and a listener (the UI).
 *
 * Plain TypeScript with injected outputs so it runs under Jest fake timers;
 * usePracticeSession wraps it for React.
 */

import {
  CallWeight,
  CueOptions,
  HapticKind,
  LiveCueTimeline,
  PendingSettingsChange,
  PracticeCue,
  Scheduler,
  SchedulerOptions,
  TossSettings,
  callPulsePattern,
  createRng,
  createScheduler,
  countOffWord,
  cueWithinSet,
  spokenCountOffWord,
  firstCountIndex,
  randomSeed,
} from '../engine';
import type { ClickPlayer, Voice } from '../audio';
import type { HapticPlayer } from '../feedback';

export interface PracticeSessionOptions {
  bpm: number;
  settings: TossSettings;
  cueOptions?: CueOptions;
  clicks: Pick<ClickPlayer, 'play'>;
  voice: Voice;
  /** Vibration output; omit for none. */
  haptics?: HapticPlayer;
  /** Called on every tick with the cue (after sound and speech were triggered). */
  onCue?: (cue: PracticeCue) => void;
  /**
   * Counts of metronome before the first release (see countIn.ts);
   * 0 or omitted = a full lead-in phrase.
   */
  countIn?: number;
  /**
   * How often each call should come up, asked for each time a call is picked
   * (right as it is spoken); omit, or return undefined, for an even pick.
   */
  callWeights?: () => CallWeight | undefined;
  /**
   * Releases this run may still play (a toss set, see tossSet.ts), asked on
   * every tick so a change of set applies right away; omit, or return null,
   * to play until stop().
   */
  releasesLeft?: () => number | null;
  /**
   * Called once when the set is over: on the downbeat after the last toss's
   * phrase, which doesn't play. The session has stopped itself by then.
   */
  onSetDone?: () => void;
  /** Seed for the call sequence; random when omitted. */
  seed?: number;
  /** Scheduler overrides (clock/timers) for tests. */
  schedulerOverrides?: Pick<SchedulerOptions, 'now' | 'setTimer' | 'clearTimer'>;
}

export interface PracticeSession {
  start(): void;
  stop(): void;
  setBpm(bpm: number): void;
  /**
   * New toss settings. While running they start at the next phrase whose call
   * hasn't been spoken (see LiveCueTimeline); otherwise on the next start.
   * Throws on invalid settings, changing nothing.
   */
  setSettings(settings: TossSettings): void;
  /** Click/vibration options; apply from the next tick. */
  setCueOptions(options: CueOptions | undefined): void;
  /** Voice for the next call (the current one finishes in the old voice). */
  setVoice(voice: Voice): void;
  /** The toss settings of the phrase being played (the latest ones when stopped). */
  activeSettings(): TossSettings;
  /** A settings change waiting for its phrase, while running. */
  pendingChange(): PendingSettingsChange | null;
  readonly running: boolean;
  /** Calls made so far this run, oldest first. */
  callHistory(): readonly number[];
}

/** "and" ticks are needed for "and" catches and the optional "and" click. */
export const TICKS_PER_COUNT = 2;

export function createPracticeSession(options: PracticeSessionOptions): PracticeSession {
  let timeline: LiveCueTimeline | null = null;
  let scheduler: Scheduler | null = null;
  let bpm = options.bpm;
  let settings = options.settings;
  let cueOptions = options.cueOptions;
  let voice = options.voice;
  /** The settings the run started with: the count-in is always their lead-in phrase. */
  let startSettings = settings;
  /** Once a call has been spoken the count-off is over (a word would cut the call off). */
  let callSpoken = false;

  /** The call buzz taps out the call when asked and it fits; otherwise the double buzz. */
  function playHaptic(cue: PracticeCue, kind: HapticKind): void {
    const haptics = options.haptics;
    if (!haptics) return;
    if (
      kind === 'call' &&
      cueOptions?.callHapticStyle !== undefined &&
      cueOptions.callHapticStyle !== 'double' &&
      cue.nextCall !== null &&
      haptics.playPulses &&
      timeline
    ) {
      // Counts left until the next release (count 1 of the next phrase).
      const countsToRelease = timeline.activeSettings().phraseLength - cue.count + 1;
      const pulses = callPulsePattern(
        cue.nextCall,
        bpm,
        countsToRelease,
        cueOptions.callHapticStyle,
      );
      if (pulses) {
        haptics.playPulses(pulses);
        return;
      }
    }
    haptics.play(kind);
  }

  function onTick(raw: Parameters<SchedulerOptions['onTick']>[0]): void {
    if (!timeline) return;
    const cue = cueWithinSet(timeline.cueAt(raw, cueOptions), options.releasesLeft?.() ?? null);
    if (cue === 'end') {
      scheduler?.stop();
      options.haptics?.stop?.();
      options.onSetDone?.();
      return;
    }
    if (cue.click) options.clicks.play(cue.click);
    if (cue.haptic) playHaptic(cue, cue.haptic);
    if (cue.speak) {
      voice.say(cue.speak);
      callSpoken = true;
    } else if (cueOptions?.countOff && !callSpoken && cue.phrase === 0 && cue.subdivision === 0) {
      const word = countOffWord(
        cue.count,
        options.countIn ?? 0,
        startSettings,
        cueOptions.countOffPattern,
        cueOptions.countOffWords,
      );
      if (word) {
        voice.say(spokenCountOffWord(word, cueOptions.countOffPattern, cueOptions.callLanguage));
      }
    }
    options.onCue?.(cue);
  }

  const isRunning = () => scheduler?.running ?? false;

  return {
    start() {
      if (scheduler?.running) return;
      startSettings = settings;
      callSpoken = false;
      // Validates the settings up front (throws before anything plays).
      // The scheduler counts from 0; a short count-in starts part-way into the lead-in phrase.
      timeline = new LiveCueTimeline(
        settings,
        createRng(options.seed ?? randomSeed()),
        firstCountIndex(options.countIn ?? 0, settings),
        TICKS_PER_COUNT,
        options.callWeights,
      );
      scheduler = createScheduler({
        bpm,
        ticksPerCount: TICKS_PER_COUNT,
        onTick,
        ...options.schedulerOverrides,
      });
      scheduler.start();
    },
    stop() {
      scheduler?.stop();
      voice.stop();
      options.haptics?.stop?.();
    },
    setBpm(next) {
      bpm = next;
      scheduler?.setBpm(next);
    },
    setSettings(next) {
      if (isRunning() && timeline) {
        timeline.scheduleSettings(next);
      } else {
        // Same validation as start(), so a bad change fails here and not on Start.
        new LiveCueTimeline(next, createRng(0));
      }
      settings = next;
    },
    setCueOptions(next) {
      cueOptions = next;
    },
    setVoice(next) {
      voice = next;
    },
    activeSettings() {
      return isRunning() && timeline ? timeline.activeSettings() : settings;
    },
    pendingChange() {
      return isRunning() ? (timeline?.pendingChange() ?? null) : null;
    },
    get running() {
      return isRunning();
    },
    callHistory() {
      return timeline?.callHistory() ?? [];
    },
  };
}
