import { useCallback, useEffect, useRef, useState } from 'react';

import { ClickPlayer, configurePracticeAudio, createClickPlayer, createVoice } from '../audio';
import {
  CallWeight,
  CueOptions,
  EMPTY_STATS,
  PendingSettingsChange,
  PracticeCue,
  RunningSession,
  SessionStats,
  TossSettings,
  recordCue,
  resumeStats,
  setReleasesLeft,
  toggleDrop,
} from '../engine';
import { createHapticPlayer, useKeepAwakeWhile } from '../feedback';
import { PracticeSession, createPracticeSession } from './session';

export interface PracticeSessionState {
  running: boolean;
  /**
   * Latest cue: every count, an "and" when a catch lands on it, and every
   * "and" when `showAnds` is on.
   */
  cue: PracticeCue | null;
  /** Stats of the current run, or of the last one after Stop (reset on Start). */
  stats: SessionStats;
  /** Wall-clock time (epoch ms) of the latest Start, or null before the first. */
  startedAt: number | null;
  /** Toss settings of the phrase being played (the given settings when stopped). */
  activeSettings: TossSettings;
  /** Settings changed while practicing that wait for their phrase, or null. */
  pendingChange: PendingSettingsChange | null;
  /** Session count index of the next count (counts played since the latest Start). */
  nextCountIndex: number;
  /** Start a new session; `atBpm` starts it at that tempo instead (a round building up to tempo). */
  start(atBpm?: number): void;
  /**
   * Start a new run that continues the last session's stats (same start
   * time, tosses, drops; the time stopped isn't counted), with a fresh
   * count-in. Used after leaving the screen stopped practice.
   */
  resume(): void;
  /**
   * While practicing, restart the phrase now with the latest settings: a
   * fresh count-in, the same session (like resume, without stopping), so a
   * pending change doesn't wait for its toss. See applyNowOffer.
   */
  applyNow(): void;
  stop(): void;
  /** Mark (or un-mark) the latest toss as dropped; also works after Stop. */
  toggleDrop(): void;
}

export interface TossSetOptions {
  /** Tosses in the set; 0 = no set. */
  tosses: number;
  /** Called once when the set is over; the session has already stopped (running is false). */
  onDone: () => void;
}

/**
 * React wrapper around createPracticeSession. Changing `bpm` while running
 * re-tempos smoothly; click options and the voice apply right away; toss
 * settings start at the next phrase whose call hasn't been spoken.
 */
export function usePracticeSession(
  bpm: number,
  settings: TossSettings,
  cueOptions?: CueOptions,
  countIn?: number,
  voiceRate?: number,
  /** Voice identifier (already checked against the phone's voices); undefined = system default. */
  voice?: string,
  /** Re-render on every "and" too (the display shows them); applies from the next tick. */
  showAnds = false,
  /**
   * Name of the preset some toss settings match, or null: each release is
   * counted under the drill it was played as (tempo, phrase, preset), so a
   * session that changes drills part-way keeps each part (SessionStats.parts).
   */
  presetNameFor?: (settings: TossSettings) => string | null,
  /**
   * How often each call should come up given the session so far (see
   * callFocus.ts), asked for at every pick, so a drop marked just before a
   * call already counts. Omit, or return undefined, for an even pick.
   */
  callWeightsFor?: (session: RunningSession) => CallWeight | undefined,
  /**
   * A toss set (see tossSet.ts): the session stops itself after `tosses`
   * tosses (counted over the whole session, so Resume finishes the set) and
   * calls `onDone`. 0 or omitted plays until stop(). Read on every tick.
   */
  set?: TossSetOptions,
): PracticeSessionState {
  const [running, setRunning] = useState(false);
  const [cue, setCue] = useState<PracticeCue | null>(null);
  const [stats, setStats] = useState<SessionStats>(EMPTY_STATS);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const session = useRef<PracticeSession | null>(null);
  const clicks = useRef<ClickPlayer | null>(null);
  const bpmRef = useRef(bpm);
  const showAndsRef = useRef(showAnds);
  const presetNameRef = useRef(presetNameFor);
  const callWeightsRef = useRef(callWeightsFor);
  const setRef = useRef(set);
  /** Tosses of the session before the latest run (Resume and "start now" continue it). */
  const tossesBeforeRun = useRef(0);
  /** Wall-clock time the last run stopped (Stop, leaving the screen, a set done). */
  const stoppedAt = useRef<number | null>(null);
  /** The session as last rendered, for picking calls between renders. */
  const soFar = useRef<RunningSession>({ stats, startedAt });
  const [activeSettings, setActiveSettings] = useState(settings);
  const [pendingChange, setPendingChange] = useState<PendingSettingsChange | null>(null);
  const [nextCountIndex, setNextCountIndex] = useState(0);
  useKeepAwakeWhile(running);

  // Keep the latest pending change object only when it differs, so ticks don't re-render.
  const syncFromSession = useCallback((s: PracticeSession) => {
    setActiveSettings(s.activeSettings());
    const next = s.pendingChange();
    setPendingChange((prev) =>
      prev?.phrase === next?.phrase &&
      prev?.committed === next?.committed &&
      prev?.settings === next?.settings
        ? prev
        : next,
    );
  }, []);

  useEffect(() => {
    void configurePracticeAudio();
    clicks.current = createClickPlayer();
    return () => {
      session.current?.stop();
      clicks.current?.release();
      clicks.current = null;
    };
  }, []);

  useEffect(() => {
    showAndsRef.current = showAnds;
  }, [showAnds]);

  useEffect(() => {
    presetNameRef.current = presetNameFor;
  }, [presetNameFor]);

  useEffect(() => {
    callWeightsRef.current = callWeightsFor;
  }, [callWeightsFor]);

  useEffect(() => {
    setRef.current = set;
  }, [set]);

  useEffect(() => {
    soFar.current = { stats, startedAt };
  }, [stats, startedAt]);

  useEffect(() => {
    bpmRef.current = bpm;
    session.current?.setBpm(bpm);
  }, [bpm]);

  useEffect(() => {
    const s = session.current;
    if (!s) {
      setActiveSettings(settings);
      return;
    }
    try {
      s.setSettings(settings);
    } catch {
      // The settings screen only produces valid settings; keep playing the old ones.
    }
    syncFromSession(s);
  }, [settings, syncFromSession]);

  useEffect(() => {
    session.current?.setCueOptions(cueOptions);
  }, [cueOptions]);

  const callLanguage = cueOptions?.callLanguage;
  useEffect(() => {
    session.current?.setVoice(createVoice({ rate: voiceRate, voice, callLanguage }));
  }, [voiceRate, voice, callLanguage]);

  const stop = useCallback(() => {
    if (session.current) stoppedAt.current = Date.now();
    session.current?.stop();
    session.current = null;
    setRunning(false);
    setCue(null);
    setPendingChange(null);
  }, []);

  const begin = useCallback(
    (continueSession: boolean, resumed = continueSession) => {
      if (session.current?.running || !clicks.current) return;
      tossesBeforeRun.current = continueSession ? soFar.current.stats.tosses : 0;
      if (continueSession) {
        // Wall-clock time, so a locked phone's sleep still counts as away.
        const awayMs =
          resumed && stoppedAt.current !== null ? Date.now() - stoppedAt.current : undefined;
        setStats((prev) => resumeStats(prev, { resumed, awayMs }));
        setStartedAt((prev) => prev ?? Date.now());
      } else {
        const now = Date.now();
        setStats(EMPTY_STATS);
        setStartedAt(now);
        // With a short count-in the first call is picked before the next render.
        soFar.current = { stats: EMPTY_STATS, startedAt: now };
      }
      stoppedAt.current = null;
      setNextCountIndex(0);
      const s = createPracticeSession({
        bpm: bpmRef.current,
        settings,
        cueOptions,
        countIn,
        clicks: clicks.current,
        voice: createVoice({ rate: voiceRate, voice, callLanguage: cueOptions?.callLanguage }),
        haptics: createHapticPlayer(),
        callWeights: () => callWeightsRef.current?.(soFar.current),
        releasesLeft: () => setReleasesLeft(setRef.current?.tosses ?? 0, tossesBeforeRun.current),
        onSetDone: () => {
          if (session.current !== s) return;
          stoppedAt.current = Date.now();
          session.current = null;
          setRunning(false);
          setCue(null);
          setPendingChange(null);
          setRef.current?.onDone();
        },
        onCue: (c) => {
          // recordCue returns the same object for silent ticks, so this only
          // re-renders when something was counted.
          const now = performance.now();
          // The drill this tick was played as: a change of settings takes
          // over on its release tick, so the new toss counts under it.
          const playing = s.activeSettings();
          const drill = {
            bpm: bpmRef.current,
            phraseLength: playing.phraseLength,
            preset: presetNameRef.current?.(playing) ?? null,
          };
          setStats((prev) => recordCue(prev, c, now, drill));
          // Re-render on counts, and on an "and" only when a catch lands there
          // (or on every "and" when the display shows them).
          if (c.subdivision === 0 || c.catch || showAndsRef.current) setCue(c);
          if (c.subdivision === 0) {
            setNextCountIndex((n) => n + 1);
            syncFromSession(s);
          }
        },
      });
      session.current = s;
      s.start();
      setRunning(true);
      syncFromSession(s);
    },
    [settings, cueOptions, countIn, voiceRate, voice, syncFromSession],
  );
  const start = useCallback(
    (atBpm?: number) => {
      // The tempo for the next render is already on its way; start at it now.
      if (atBpm !== undefined && !session.current?.running) bpmRef.current = atBpm;
      begin(false);
    },
    [begin],
  );
  const resume = useCallback(() => begin(true), [begin]);
  const applyNow = useCallback(() => {
    if (!session.current?.running) return;
    // Not stop(): `running` stays true, so the session isn't saved or ended.
    session.current.stop();
    session.current = null;
    setCue(null);
    setPendingChange(null);
    // The same run carries on under new settings: not counted as a Resume.
    begin(true, false);
  }, [begin]);

  const toggleLatestDrop = useCallback(() => setStats((prev) => toggleDrop(prev)), []);

  return {
    running,
    cue,
    stats,
    startedAt,
    activeSettings: running ? activeSettings : settings,
    pendingChange,
    nextCountIndex,
    start,
    resume,
    applyNow,
    stop,
    toggleDrop: toggleLatestDrop,
  };
}
