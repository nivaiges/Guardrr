import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  AppState,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  ScrollViewInstance,
  StyleSheet,
  Text,
  View,
  useColorScheme,
  useWindowDimensions,
} from 'react-native';
import {
  SafeAreaProvider,
  initialWindowMetrics,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';

import { createVoice, useCallVoices } from './src/audio';
import { AppearanceSettings } from './src/components/AppearanceSettings';
import { CameraBackdrop } from './src/components/CameraBackdrop';
import { CameraSettings } from './src/components/CameraSettings';
import { PageDots } from './src/components/PageDots';
import { PracticeDisplay } from './src/components/PracticeDisplay';
import { PresetPicker } from './src/components/PresetPicker';
import { SessionHistoryCard } from './src/components/SessionHistoryCard';
import { SessionStatsCard } from './src/components/SessionStatsCard';
import { SettingsPanel } from './src/components/SettingsPanel';
import { StreakGoalSettings } from './src/components/StreakGoalSettings';
import {
  CallBuzzSample,
  CameraSettings as CameraSettingsValue,
  CueOptions,
  EMPTY_STATS,
  GOAL_LINE_HEIGHT,
  GoalHit,
  LANDSCAPE_CONTROLS_WIDTH,
  PageIndex,
  PracticeCue,
  PracticePreset,
  RunningSession,
  SessionContext,
  StatsSummary,
  TossSettings,
  applyPreset,
  callFocusNote,
  canResume,
  catchStreak,
  displayMetrics,
  dropButtonText,
  dropEvidence,
  focusWeights,
  interruptedNote,
  resumeWindowMs,
  stopResumeNote,
  applyNowOffer,
  changesStartedNowAnnouncement,
  effectiveCountIn,
  goalProgress,
  streakLine,
  goalProgressLabel,
  goalProgressSpoken,
  goalSpeechFits,
  goalSpeechText,
  goalStoppedNote,
  otherPage,
  pageMargins,
  practiceLayout,
  pageFromOffset,
  practiceDisplay,
  practiceResumedAnnouncement,
  practiceStartedAnnouncement,
  practiceStoppedAnnouncement,
  presetForToss,
  resolveVoice,
  restCountdownSpoken,
  restEndsAt,
  restHeadsUpDue,
  restHeadsUpSpeechText,
  restOver,
  restSecondsLeft,
  setRestingNote,
  setCountNote,
  setDurationMs,
  EMPTY_ROUND,
  RoundTotals,
  addSetToRound,
  effectiveSetCount,
  roundDoneAnnouncement,
  roundDoneNote,
  roundDoneSpeechText,
  roundOver,
  roundProgressLabel,
  roundSetLabel,
  roundTempos,
  setTempo,
  effectiveTempoBuild,
  tempoBuildNote,
  voiceTestPhraseIn,
  sessionRecord,
  setDoneNote,
  setDoneSpeechText,
  setProgress,
  setProgressLabel,
  setProgressSpoken,
  settingsLinkLabel,
  tossSetNote,
  shouldStopForAppState,
  streakGoalNote,
  summarizeStats,
} from './src/engine';
import { createHapticPlayer, HapticPlayer, useScreenHoldWhile } from './src/feedback';
import { TossSetOptions, usePracticeSession, useStreakGoal } from './src/practice';
import { shareHistory, shareOutcomeMessage } from './src/sharing';
import { useCustomPresets, usePersistedSettings, useSessionHistory } from './src/storage';
import { AppearanceContext, Theme, themeForAppearance, themed } from './src/theme';

// Keep the splash up until the saved settings are read, so the app doesn't
// open in the default theme/tempo and then switch to the saved ones.
SplashScreen.preventAutoHideAsync().catch(() => {});
/** Hide the splash after this long even if storage never answers. */
const SPLASH_TIMEOUT_MS = 2_000;
/** How often the rest countdown looks at the clock (it shows whole seconds). */
const REST_TICK_MS = 250;

/** What a saved session is labelled with besides its start time. */
type SessionLabel = Omit<SessionContext, 'startedAt'>;

/**
 * The safe-area provider reads the notch / Dynamic Island / home-indicator
 * insets for the whole app (zero on the web and on phones without them).
 */
export default function App() {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <GuardrrApp />
    </SafeAreaProvider>
  );
}

function GuardrrApp() {
  const { settings: saved, setSettings: update, loaded } = usePersistedSettings();
  useEffect(() => {
    if (loaded) {
      SplashScreen.hide();
      return;
    }
    const timer = setTimeout(() => SplashScreen.hide(), SPLASH_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [loaded]);
  // App provides the appearance to every component (see AppearanceContext),
  // so it resolves its own theme from the saved preference directly.
  const { appearance } = saved;
  const theme = themeForAppearance(appearance, useColorScheme());
  const styles = getStyles(theme);
  useEffect(() => {
    // Root view color behind the app (keyboard, rotation, overscroll) follows the theme.
    SystemUI.setBackgroundColorAsync(theme.background).catch(() => {});
  }, [theme]);
  const { bpm, toss: settings, cue: cueOptions, countIn, voiceRate } = saved;
  const { voices, reload: reloadVoices } = useCallVoices(cueOptions.callLanguage);
  // A saved voice the phone no longer has falls back to the system default.
  const voice = resolveVoice(saved.voice, voices);
  const setBpm = (next: number) => update((s) => ({ ...s, bpm: next }));
  const setSettings = (toss: TossSettings) => update((s) => ({ ...s, toss }));
  const setCueOptions = (cue: CueOptions) => update((s) => ({ ...s, cue: { ...s.cue, ...cue } }));
  const setCountIn = (next: number) => update((s) => ({ ...s, countIn: next }));
  const setVoiceRate = (next: number) => update((s) => ({ ...s, voiceRate: next }));
  const setVoice = (next: string | null) => update((s) => ({ ...s, voice: next }));
  const { camera } = saved;
  const setCamera = (next: CameraSettingsValue) => update((s) => ({ ...s, camera: next }));
  const flipCamera = () =>
    update((s) => ({
      ...s,
      camera: { ...s.camera, facing: s.camera.facing === 'front' ? 'back' : 'front' },
    }));
  /** Say something in the voice of the calls (or in `preview`; null = the system default). */
  const sayAloud = (text: string, preview?: string | null) =>
    createVoice({
      rate: voiceRate,
      voice: preview === undefined ? voice : (preview ?? undefined),
      callLanguage: cueOptions.callLanguage,
    }).say(text);
  const testVoice = (preview?: string | null) =>
    sayAloud(voiceTestPhraseIn(cueOptions.callLanguage), preview);
  // One player for the Settings preview, so a second press replaces pulses still playing.
  const previewHaptics = useRef<HapticPlayer | null>(null);
  const feelBuzz = (sample: CallBuzzSample) => {
    previewHaptics.current ??= createHapticPlayer();
    const player = previewHaptics.current;
    if (sample.pulses && player.playPulses) player.playPulses(sample.pulses);
    else player.play('call');
  };
  const applyPresetToSettings = (preset: PracticePreset) => update((s) => applyPreset(s, preset));
  const {
    presets: customPresets,
    savePreset,
    deletePreset,
    restorePreset,
    renamePreset,
    updatePreset,
    keepGoal,
    movePreset,
  } = useCustomPresets();
  // Each toss is counted under the drill it was played as (History keeps the parts).
  const presetNameFor = useCallback(
    (toss: TossSettings) => presetForToss(toss, customPresets)?.name ?? null,
    [customPresets],
  );
  const {
    history,
    saveSession,
    deleteSession,
    deleteShown,
    clearHistory,
    restoreSessions,
    updatedAt: historyUpdatedAt,
  } = useSessionHistory();
  // "Call the ones I drop more often": each pick leans towards them (callFocus.ts).
  const { focusDropped } = saved;
  const callWeightsFor = useCallback(
    (session: RunningSession) =>
      focusDropped ? focusWeights(dropEvidence(history, bpm, session)) : undefined,
    [focusDropped, history, bpm],
  );
  // Toss set: the session stops itself after so many tosses (tossSet.ts).
  const { tossSet } = saved;
  // The sets finished so far in this round (setRounds.ts); a fresh Start begins a new one.
  const [round, setRound] = useState<RoundTotals>(EMPTY_ROUND);
  const roundSets = effectiveSetCount(saved.setCount, saved.tossSet, saved.setRest);
  // Building up to tempo (tempoBuild.ts): each set of the round is faster, the last at `bpm`.
  const tempoStep = effectiveTempoBuild(saved.tempoBuild, roundSets);
  const playTempo = setTempo(bpm, tempoStep, round.sets + 1, roundSets);
  // Building up, the break names the next set's tempo ("Next set in 0:42 at 145 BPM").
  const nextSetTempo = tempoStep > 0 ? playTempo : undefined;
  const onSetDone = useRef<() => void>(() => {});
  const setOptions = useMemo<TossSetOptions>(
    () => ({ tosses: tossSet, onDone: () => onSetDone.current() }),
    [tossSet],
  );
  const {
    running,
    cue,
    stats,
    startedAt,
    activeSettings,
    pendingChange,
    start,
    resume,
    applyNow,
    nextCountIndex,
    stop,
    toggleDrop,
  } = usePracticeSession(
    playTempo,
    settings,
    cueOptions,
    countIn,
    voiceRate,
    voice,
    saved.showAnds,
    presetNameFor,
    callWeightsFor,
    setOptions,
  );
  // Right after a release Drop marks the toss before it (see DROP_GRACE_COUNTS).
  // "Say calls as": stats and History name calls the way the voice says them.
  const callNames = useMemo(
    () => ({ callNaming: cueOptions.callNaming, rotationMap: cueOptions.rotationMap }),
    [cueOptions.callNaming, cueOptions.rotationMap],
  );
  const drop = dropButtonText(stats, callNames);
  // After Stop the session is in History, so deleting it there forgets its drops too.
  const focusNote = focusDropped
    ? callFocusNote(
        settings.allowedTossCounts,
        dropEvidence(history, bpm, running ? { stats, startedAt } : null),
        bpm,
        callNames,
      )
    : '';
  // The finished session goes into the history on Stop, and is re-saved if a
  // drop is marked (or undone) after Stop. While practicing, it is saved when
  // the app goes to the background, so a session isn't lost if the app is
  // closed from there.
  // The session is labelled with the tempo, phrase, preset, streak goal, toss set (and
  // which set of the round it is) and whether dropped calls came up more often, at Stop;
  // changing settings after Stop doesn't relabel it (only a late drop re-saves).
  const playing = useMemo<SessionLabel>(
    () => ({
      bpm: playTempo,
      phraseLength: activeSettings.phraseLength,
      preset: presetForToss(activeSettings, customPresets)?.name ?? null,
      goal: saved.streakGoal.count,
      focusDropped,
      set: tossSet,
      round: roundSets > 0 ? { set: round.sets + 1, sets: roundSets } : null,
    }),
    [
      playTempo,
      activeSettings,
      customPresets,
      saved.streakGoal.count,
      focusDropped,
      tossSet,
      roundSets,
      round.sets,
    ],
  );
  const [stoppedWith, setStoppedWith] = useState<SessionLabel | null>(null);
  const label = running || stoppedWith === null ? playing : stoppedWith;
  const record = useMemo(
    () => (startedAt === null ? null : sessionRecord(stats, { startedAt, ...label })),
    [stats, startedAt, label],
  );
  const latestRecord = useRef(record);
  useEffect(() => {
    latestRecord.current = record;
  }, [record]);
  useEffect(() => {
    if (!running && record) saveSession(record);
    // Re-save only when the totals change (a late drop), not on every new object.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, record?.tosses, record?.drops, saveSession]);
  // Shown on the practice page after the app stopped the session itself (it left
  // the screen, or reached its streak goal): when it stopped (for Resume) and the
  // session's summary at that moment.
  const [interrupted, setInterrupted] = useState<{
    atMs: number;
    summary: StatsSummary;
    /** The catches in a row that stopped it, when it was the goal. */
    goalStreak?: number;
    /** Stop was pressed: Resume is offered only briefly (STOP_RESUME_WINDOW_MS). */
    byStop?: boolean;
    /** The toss set was over (nothing to resume: Start begins the next set). */
    setDone?: boolean;
    /** Which set of the round it was ("Set 1 of 3"), in a round of sets. */
    setOfRound?: string | null;
    /** The round's totals, when that set was its last. */
    roundDone?: RoundTotals;
  } | null>(null);
  // Resume is offered for a while after leaving the screen (RESUME_WINDOW_MS);
  // re-checked each time the app comes back to the screen.
  const [resumable, setResumable] = useState(false);
  // The break after a finished set (setRest.ts): when it ends, and how long it was.
  const [rest, setRest] = useState<{ endsAt: number; seconds: number } | null>(null);
  const [restLeft, setRestLeft] = useState(0);
  // Timers pause in the background (docs/background-audio.md): stop the
  // session instead of resuming mid-phrase with the time away counted.
  const stopForNow = (goalStreak?: number) => {
    const summary = summarizeStats(stats);
    const atMs = Date.now();
    setStoppedWith(playing);
    stop();
    setInterrupted({ atMs, summary, goalStreak });
    setResumable(canResume(atMs, atMs, summary.tosses));
  };
  const onAppState = useRef<(state: string) => void>(() => {});
  useEffect(() => {
    onAppState.current = (state) => {
      if (state === 'active' && interrupted && !running) {
        const window = resumeWindowMs(interrupted.byStop === true);
        const can = canResume(interrupted.atMs, Date.now(), interrupted.summary.tosses, window);
        setResumable(can);
        // After a plain Stop the note is only there for Resume.
        if (!can && interrupted.byStop) setInterrupted(null);
      }
      if (shouldStopForAppState(state, running)) stopForNow();
      // Timers pause in the background too: no next set starting on the way back.
      if (state !== 'active') setRest(null);
    };
  });
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active' && latestRecord.current) saveSession(latestRecord.current);
      onAppState.current(state);
    });
    return () => sub.remove();
  }, [saveSession]);
  // The set is over: the session has stopped itself; say "done" and show the set.
  useEffect(() => {
    onSetDone.current = () => {
      const summary = summarizeStats(stats);
      setStoppedWith(playing);
      const atMs = Date.now();
      const nextRound = addSetToRound(round, summary);
      const over = roundOver(nextRound.sets, roundSets);
      setInterrupted({
        atMs,
        summary,
        setDone: true,
        setOfRound: roundSetLabel(nextRound.sets, roundSets),
        roundDone: over ? nextRound : undefined,
      });
      setResumable(false);
      if (over) {
        // The last set of the round: no rest, and the next Start begins a new round.
        sayAloud(roundDoneSpeechText(cueOptions.callLanguage));
        setRest(null);
        setRestLeft(0);
        setRound(EMPTY_ROUND);
        AccessibilityInfo.announceForAccessibility(roundDoneAnnouncement(nextRound));
        return;
      }
      setRound(nextRound);
      sayAloud(setDoneSpeechText(cueOptions.callLanguage));
      // Rest between sets: count the break down, then start the next set.
      const endsAt = restEndsAt(atMs, saved.setRest);
      setRest(endsAt === null ? null : { endsAt, seconds: saved.setRest });
      setRestLeft(endsAt === null ? 0 : restSecondsLeft(endsAt, atMs));
      AccessibilityInfo.announceForAccessibility(practiceStoppedAnnouncement(summary));
    };
  });
  // Streak goal: say "ten in a row", and stop there when asked to.
  const { streakGoal } = saved;
  useStreakGoal({
    goalCount: streakGoal.count,
    running,
    startedAt,
    stats,
    cue,
    phraseLength: activeSettings.phraseLength,
    onReached: (hit: GoalHit, at: PracticeCue) => {
      const { callLanguage } = cueOptions;
      const text = goalSpeechText(hit.streak, callLanguage);
      if (streakGoal.stop) {
        stopForNow(hit.streak);
        sayAloud(text);
      } else if (
        // Not over a count-off (the count-in is phrase 0), nor into the next call.
        at.phrase > 0 &&
        goalSpeechFits(hit.streak, at.count, activeSettings, bpm, voiceRate, callLanguage)
      ) {
        sayAloud(text);
      }
    },
  });
  // Without a session the line shows the goal itself.
  const progress = goalProgress(running ? stats : EMPTY_STATS, streakGoal.count);
  // "Show my streak": without a goal, still count catches in a row.
  const streakOnly = !progress && saved.showStreak ? streakLine(catchStreak(stats), running) : null;
  const inSet = setProgress(running ? stats.tosses : 0, tossSet);
  const inRound = roundProgressLabel(round.sets, roundSets, running);
  // Before the round's first toss of a set: "Set 2 of 3: 10 tosses" rather than both.
  const setOpening = inRound && running && inSet && inSet.toss === 0;
  const setText = setOpening ? `${inRound}: ${inSet.target} tosses` : null;
  // One line for both: "7 of 10 in a row · Toss 12 of 20".
  const goalLine =
    progress || streakOnly || inSet
      ? {
          text: [
            progress && goalProgressLabel(progress, running),
            streakOnly?.text,
            setText ?? (inSet && setProgressLabel(inSet, running)),
            !setOpening && inRound,
          ]
            .filter(Boolean)
            .join(' · '),
          spoken: [
            progress && goalProgressSpoken(progress),
            streakOnly?.spoken,
            setText ?? (inSet && setProgressSpoken(inSet, running)),
            !setOpening && inRound,
          ]
            .filter(Boolean)
            .join(', '),
          reached: progress?.reached ?? false,
        }
      : null;
  // One short screen-reader announcement per Start/Stop (no-op without one).
  const onStart = () => {
    setStoppedWith(null);
    setInterrupted(null);
    setResumable(false);
    // Start during a break (or the break running out) goes on with the round.
    if (!rest) setRound(EMPTY_ROUND);
    const startTempo = rest ? playTempo : setTempo(bpm, tempoStep, 1, roundSets);
    setRest(null);
    start(startTempo);
    AccessibilityInfo.announceForAccessibility(practiceStartedAnnouncement(startTempo, settings));
  };
  // Continue the interrupted session (same History entry), with a fresh count-in.
  const onResume = () => {
    if (
      !interrupted ||
      !canResume(
        interrupted.atMs,
        Date.now(),
        interrupted.summary.tosses,
        resumeWindowMs(interrupted.byStop === true),
      )
    ) {
      setResumable(false);
      return;
    }
    setStoppedWith(null);
    setInterrupted(null);
    setResumable(false);
    resume();
    AccessibilityInfo.announceForAccessibility(
      practiceResumedAnnouncement(interrupted.summary.tosses),
    );
  };
  // Start pending phrase/call changes now instead of at their toss (a fresh count-in).
  const applyNowButton = running
    ? applyNowOffer(
        pendingChange,
        nextCountIndex,
        effectiveCountIn(countIn, settings),
        stats.tosses,
      )
    : null;
  const onApplyNow = () => {
    applyNow();
    AccessibilityInfo.announceForAccessibility(changesStartedNowAnnouncement(stats.tosses));
  };
  const onStop = () => {
    const summary = summarizeStats(stats);
    setStoppedWith(playing);
    stop();
    // A Stop tapped by mistake (or a quick grip fix) can be undone for a short while.
    if (summary.tosses > 0) {
      setInterrupted({ atMs: Date.now(), summary, byStop: true });
      setResumable(true);
    }
    AccessibilityInfo.announceForAccessibility(
      practiceStoppedAnnouncement(summary, resumeWindowMs(true)),
    );
  };
  // The note after a plain Stop goes away with its Resume offer.
  const stopOfferAt = interrupted?.byStop && resumable ? interrupted.atMs : null;
  useEffect(() => {
    if (stopOfferAt === null) return;
    const left = stopOfferAt + resumeWindowMs(true) - Date.now();
    const id = setTimeout(
      () => {
        setInterrupted((i) => (i?.byStop && i.atMs === stopOfferAt ? null : i));
        setResumable(false);
      },
      Math.max(0, left + 1),
    );
    return () => clearTimeout(id);
  }, [stopOfferAt]);
  // The rest countdown: on the wall clock, "next set" ten seconds before, then Start.
  const onRestTick = useRef<(previous: number, now: number) => number>(() => 0);
  useEffect(() => {
    onRestTick.current = (previous, now) => {
      if (!rest) return 0;
      const left = restSecondsLeft(rest.endsAt, now);
      if (restHeadsUpDue(previous, left, rest.seconds)) {
        sayAloud(restHeadsUpSpeechText(cueOptions.callLanguage, nextSetTempo));
      }
      setRestLeft(left);
      if (restOver(rest.endsAt, now)) onStart();
      return left;
    };
  });
  useEffect(() => {
    if (!rest) return;
    let previous = restSecondsLeft(rest.endsAt, Date.now());
    const id = setInterval(() => {
      previous = onRestTick.current(previous, Date.now());
    }, REST_TICK_MS);
    return () => clearInterval(id);
  }, [rest]);
  const onStayStopped = () => {
    setRest(null);
    setRound(EMPTY_ROUND);
    AccessibilityInfo.announceForAccessibility('Rest timer off. Start begins the next set.');
  };

  // While practicing, show what is playing: changed settings wait for their toss.
  const display = practiceDisplay(cue, activeSettings, cueOptions);

  // Two pages side by side: practice (camera) and settings & stats.
  const { width, height } = useWindowDimensions();
  // Phone on its side: count | cues, with the buttons in a column on the right.
  const landscape = practiceLayout(width, height) === 'sideBySide';
  // Margins clear of the notch / Dynamic Island / home indicator (at least the old fixed ones).
  const margins = pageMargins(useSafeAreaInsets(), landscape);
  const displaySizeMetrics = displayMetrics(
    saved.displaySize,
    width,
    height,
    margins,
    goalLine ? GOAL_LINE_HEIGHT : 0,
  );
  // "Hold the screen": no turning mid-practice when the phone gets bumped.
  useScreenHoldWhile(saved.holdScreen, running, width > height);
  const pager = useRef<ScrollViewInstance>(null);
  const [page, setPage] = useState<PageIndex>(0);
  const onPagerScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) =>
    setPage(pageFromOffset(e.nativeEvent.contentOffset.x, width));
  const goToPage = (p: PageIndex) => {
    pager.current?.scrollTo({ x: p * width, animated: true });
    setPage(p);
  };
  // Turning the phone changes the page width: keep the same page in view.
  const pageRef = useRef(page);
  useEffect(() => {
    pageRef.current = page;
  }, [page]);
  useEffect(() => {
    pager.current?.scrollTo({ x: pageRef.current * width, animated: false });
  }, [width]);
  // The first visit to the settings page retires the "swipe left" hint.
  const { swipeHintSeen } = saved;
  useEffect(() => {
    if (page === 1 && !swipeHintSeen) update((s) => ({ ...s, swipeHintSeen: true }));
  }, [page, swipeHintSeen, update]);

  // Why the app stopped the session, with Resume. On its side (a narrow button
  // column) or with the Big display there's no room for it beside the idle
  // "Ready" card, so it takes the card's place until the next Start.
  const noteReplacesDisplay = landscape || saved.displaySize === 'big';
  const stoppedNote =
    interrupted && !running ? (
      <View style={styles.notePill}>
        <Text style={styles.noteText} testID="interrupted-note">
          {interrupted.setDone
            ? interrupted.roundDone
              ? roundDoneNote(interrupted.roundDone)
              : rest
                ? setRestingNote(
                    interrupted.summary,
                    restLeft,
                    interrupted.setOfRound ?? null,
                    nextSetTempo,
                  )
                : setDoneNote(interrupted.summary)
            : interrupted.byStop
              ? stopResumeNote(interrupted.summary)
              : interrupted.goalStreak === undefined
                ? interruptedNote(interrupted.summary, resumable)
                : goalStoppedNote(
                    interrupted.goalStreak,
                    catchStreak(stats).current,
                    interrupted.summary,
                    resumable,
                  )}
        </Text>
        {resumable ? (
          <Pressable
            testID="resume-practice"
            style={({ pressed }) => [styles.resumeButton, pressed && styles.pressed]}
            onPress={onResume}
            accessibilityRole="button"
            accessibilityLabel={`${interrupted.goalStreak === undefined ? 'Resume practice' : 'Keep going'} at toss ${interrupted.summary.tosses + 1}`}
            accessibilityHint="Keeps counting this session, after a fresh count-in"
          >
            <Text style={styles.resumeText}>
              {interrupted.goalStreak === undefined ? 'Resume' : 'Keep going'} · toss{' '}
              {interrupted.summary.tosses + 1}
            </Text>
          </Pressable>
        ) : null}
        {interrupted.setDone && rest ? (
          <Pressable
            testID="stay-stopped"
            style={({ pressed }) => [styles.resumeButton, pressed && styles.pressed]}
            onPress={onStayStopped}
            accessibilityRole="button"
            accessibilityLabel={`Stay stopped. ${restCountdownSpoken(restLeft, nextSetTempo)}`}
            accessibilityHint="Turns the rest timer off; Start begins the next set"
          >
            <Text style={styles.resumeText}>Stay stopped</Text>
          </Pressable>
        ) : null}
      </View>
    ) : null;

  return (
    <AppearanceContext.Provider value={appearance}>
      <View style={styles.root}>
        <ScrollView
          ref={pager}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onScroll={onPagerScroll}
          scrollEventThrottle={32}
          keyboardShouldPersistTaps="handled"
        >
          {/* Page 1: practice, over the camera. */}
          <View style={[styles.practicePage, { width, height }]} testID="practice-page">
            <CameraBackdrop
              enabled={camera.enabled}
              facing={camera.facing}
              active={page === 0}
              landscape={landscape}
            />
            <View
              testID="practice-top-bar"
              style={[
                styles.topBar,
                landscape
                  ? {
                      paddingTop: margins.practiceTop,
                      paddingLeft: margins.sideLeft,
                      paddingRight: margins.sideRight,
                    }
                  : { paddingTop: margins.practiceTop },
              ]}
            >
              <View style={styles.titlePill}>
                <Text style={styles.title} accessibilityRole="header">
                  Guardrr
                </Text>
                <Text style={styles.subtitle}>
                  {playTempo === bpm ? bpm : `${playTempo} → ${bpm}`} BPM ·{' '}
                  {activeSettings.phraseLength} counts · call on{' '}
                  {activeSettings.phraseLength - activeSettings.leadCounts + 1}
                </Text>
              </View>
              {camera.enabled ? (
                <Pressable
                  testID="camera-flip"
                  style={({ pressed }) => [styles.roundButton, pressed && styles.pressed]}
                  onPress={flipCamera}
                  accessibilityRole="button"
                  accessibilityLabel={
                    camera.facing === 'front' ? 'Switch to back camera' : 'Switch to front camera'
                  }
                  hitSlop={8}
                >
                  <Text style={styles.roundButtonText}>⟲</Text>
                  <Text style={styles.roundButtonLabel}>
                    {camera.facing === 'front' ? 'Front' : 'Back'}
                  </Text>
                </Pressable>
              ) : null}
            </View>

            <View
              style={
                landscape
                  ? [
                      styles.bodyLandscape,
                      {
                        paddingLeft: margins.sideLeft,
                        paddingRight: margins.sideRight,
                        paddingBottom: margins.landscapeBottom,
                      },
                    ]
                  : styles.body
              }
            >
              <View style={[styles.displayArea, landscape && styles.displayAreaLandscape]}>
                {stoppedNote && noteReplacesDisplay ? (
                  stoppedNote
                ) : (
                  <PracticeDisplay
                    model={display}
                    overlay
                    metrics={displaySizeMetrics}
                    showAnds={saved.showAnds}
                  />
                )}
              </View>

              <View
                style={[
                  styles.controls,
                  { paddingBottom: margins.controlsBottom },
                  landscape && styles.controlsLandscape,
                ]}
              >
                {stoppedNote && !noteReplacesDisplay ? (
                  stoppedNote
                ) : goalLine ? (
                  <View
                    style={[styles.goalPill, goalLine.reached && styles.goalPillReached]}
                    accessible
                    accessibilityLabel={goalLine.spoken}
                  >
                    <Text style={styles.goalText} testID="goal-progress">
                      {goalLine.text}
                    </Text>
                  </View>
                ) : null}
                <View style={[styles.buttonRow, landscape && styles.buttonColumn]}>
                  <Pressable
                    style={[styles.startButton, running && styles.stopButton]}
                    onPress={running ? onStop : onStart}
                    accessibilityRole="button"
                    accessibilityLabel={running ? 'Stop practice' : 'Start practice'}
                    accessibilityHint={
                      running
                        ? undefined
                        : 'Starts the metronome; the first toss is called during the count-in'
                    }
                  >
                    <Text style={styles.startText}>{running ? 'Stop' : 'Start'}</Text>
                  </Pressable>
                  {drop ? (
                    <Pressable
                      style={({ pressed }) => [
                        styles.dropButton,
                        landscape && styles.dropButtonLandscape,
                        pressed && styles.pressed,
                      ]}
                      onPress={toggleDrop}
                      accessibilityRole="button"
                      accessibilityLabel={drop.label}
                      accessibilityHint={drop.hint}
                    >
                      <Text style={styles.dropText}>{drop.label}</Text>
                      {drop.detail ? (
                        <Text style={styles.dropDetail} testID="drop-target">
                          {drop.detail}
                        </Text>
                      ) : null}
                    </Pressable>
                  ) : null}
                </View>
                <Pressable
                  testID="go-to-settings"
                  style={({ pressed }) => [styles.pageLink, pressed && styles.pressed]}
                  onPress={() => goToPage(1)}
                  accessibilityRole="button"
                  accessibilityLabel="Settings, stats and history"
                  accessibilityHint="Or swipe left"
                >
                  <Text style={styles.pageLinkText}>{settingsLinkLabel(swipeHintSeen)}</Text>
                </Pressable>
              </View>
            </View>
          </View>

          {/* Page 2: everything else, one swipe to the right. */}
          <ScrollView
            style={[styles.settingsPage, { width, height }]}
            contentContainerStyle={[
              styles.container,
              {
                paddingTop: margins.settingsTop,
                paddingBottom: margins.settingsBottom,
                paddingLeft: margins.settingsLeft,
                paddingRight: margins.settingsRight,
              },
            ]}
            keyboardShouldPersistTaps="handled"
            testID="settings-page"
          >
            <View style={styles.settingsHeader}>
              <Pressable
                testID="go-to-practice"
                style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
                onPress={() => goToPage(0)}
                accessibilityRole="button"
                accessibilityLabel="Back to practice"
                accessibilityHint="Or swipe right"
              >
                <Text style={styles.backText}>‹ Practice</Text>
              </Pressable>
              <Text style={styles.settingsTitle} accessibilityRole="header">
                Settings & stats
              </Text>
            </View>

            <SessionStatsCard
              stats={stats}
              running={running}
              names={callNames}
              history={history}
              nowMs={historyUpdatedAt}
            />
            <SessionHistoryCard
              history={history}
              names={callNames}
              nowMs={historyUpdatedAt}
              onDelete={deleteSession}
              onDeleteShown={deleteShown}
              onClear={clearHistory}
              onRestore={restoreSessions}
              onShare={async (sessions, filterLabel) =>
                shareOutcomeMessage(
                  await shareHistory(sessions, Date.now(), filterLabel, callNames),
                )
              }
              filterKey={saved.historyFilter}
              onFilterChange={(historyFilter) => update((s) => ({ ...s, historyFilter }))}
              tempoKey={saved.historyTempoFilter}
              onTempoChange={(historyTempoFilter) => update((s) => ({ ...s, historyTempoFilter }))}
            />

            <PresetPicker
              settings={saved}
              customPresets={customPresets}
              onApply={applyPresetToSettings}
              onSave={(name, keep) => savePreset(saved, name, keep)}
              onDelete={deletePreset}
              onRestore={restorePreset}
              onRename={renamePreset}
              onUpdate={(id) => updatePreset(id, saved)}
              onKeepGoal={keepGoal}
              onMove={movePreset}
            />

            <StreakGoalSettings
              goal={streakGoal}
              onChange={(next) => update((s) => ({ ...s, streakGoal: next }))}
              note={streakGoalNote(streakGoal, settings, bpm, voiceRate, cueOptions.callLanguage)}
              tossSet={tossSet}
              onTossSetChange={(next) => update((s) => ({ ...s, tossSet: next }))}
              tossSetNote={tossSetNote(
                tossSet,
                settings,
                bpm,
                countIn,
                streakGoal.count > 0 && streakGoal.stop,
              )}
              setRest={saved.setRest}
              onSetRestChange={(next) => update((s) => ({ ...s, setRest: next }))}
              setCount={saved.setCount}
              onSetCountChange={(next) => update((s) => ({ ...s, setCount: next }))}
              showStreak={saved.showStreak}
              onShowStreakChange={(next) => update((s) => ({ ...s, showStreak: next }))}
              setCountNote={setCountNote(
                saved.setCount,
                tossSet,
                saved.setRest,
                // Each set's length at its own tempo, when the round builds up to tempo.
                roundTempos(bpm, saved.tempoBuild, saved.setCount).map((tempo) =>
                  setDurationMs(tossSet, settings, tempo, countIn),
                ),
              )}
              tempoBuild={saved.tempoBuild}
              onTempoBuildChange={(next) => update((s) => ({ ...s, tempoBuild: next }))}
              tempoBuildNote={tempoBuildNote(saved.tempoBuild, bpm, saved.setCount)}
            />
            <CameraSettings camera={camera} onChange={setCamera} />
            <AppearanceSettings
              value={appearance}
              onChange={(next) => update((s) => ({ ...s, appearance: next }))}
              displaySize={saved.displaySize}
              onDisplaySizeChange={(next) => update((s) => ({ ...s, displaySize: next }))}
              showAnds={saved.showAnds}
              onShowAndsChange={(next) => update((s) => ({ ...s, showAnds: next }))}
              holdScreen={saved.holdScreen}
              onHoldScreenChange={(next) => update((s) => ({ ...s, holdScreen: next }))}
            />

            <SettingsPanel
              bpm={bpm}
              onBpmChange={setBpm}
              settings={settings}
              onSettingsChange={setSettings}
              cueOptions={cueOptions}
              onCueOptionsChange={setCueOptions}
              countIn={countIn}
              onCountInChange={setCountIn}
              voiceRate={voiceRate}
              onVoiceRateChange={setVoiceRate}
              voices={voices}
              voice={voice ?? null}
              onVoiceChange={setVoice}
              onReloadVoices={reloadVoices}
              onTestVoice={testVoice}
              onFeelBuzz={feelBuzz}
              running={running}
              focusDropped={focusDropped}
              onFocusDroppedChange={(next) => update((s) => ({ ...s, focusDropped: next }))}
              focusNote={focusNote}
              pendingChange={pendingChange}
              applyNow={applyNowButton}
              onApplyNow={onApplyNow}
            />
          </ScrollView>
        </ScrollView>
        <View
          testID="page-dots-bar"
          style={[styles.dots, { bottom: margins.dotsBottom }]}
          pointerEvents="box-none"
        >
          <PageDots page={page} onPress={() => goToPage(otherPage(page))} />
        </View>
        <StatusBar style={theme.dark ? 'light' : 'dark'} />
      </View>
    </AppearanceContext.Provider>
  );
}

const getStyles = themed((t: Theme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: t.background },
    practicePage: { backgroundColor: t.background, overflow: 'hidden' },
    topBar: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: 12,
      // paddingTop comes from pageMargins (56 pt upright, more below a notch). In
      // landscape the bar is that margin + the 60-pt button (LANDSCAPE_TOP_BAR_HEIGHT
      // with no insets), with the side margins from pageMargins too.
      paddingHorizontal: 16,
    },
    titlePill: {
      flexShrink: 1,
      paddingVertical: 6,
      paddingHorizontal: 12,
      borderRadius: 14,
      backgroundColor: t.background + 'CC',
    },
    title: { fontSize: 22, fontWeight: '700', color: t.text },
    subtitle: { fontSize: 13, color: t.textMuted },
    roundButton: {
      width: 60,
      height: 60,
      borderRadius: 30,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.background + 'CC',
    },
    roundButtonText: { fontSize: 22, lineHeight: 24, color: t.text, fontWeight: '700' },
    roundButtonLabel: { fontSize: 11, fontWeight: '600', color: t.text },
    pressed: { opacity: 0.7 },
    body: { flex: 1 },
    bodyLandscape: {
      flex: 1,
      flexDirection: 'row',
      // Side and bottom padding from pageMargins.
    },
    displayArea: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 16,
    },
    displayAreaLandscape: { paddingHorizontal: 0 },
    // paddingBottom from pageMargins: room for the page dots above the home indicator.
    controls: { alignItems: 'center', paddingHorizontal: 16, gap: 10 },
    controlsLandscape: {
      width: LANDSCAPE_CONTROLS_WIDTH,
      justifyContent: 'center',
      paddingLeft: 12,
      paddingRight: 0,
      paddingBottom: 0,
    },
    notePill: {
      maxWidth: 420,
      paddingVertical: 8,
      paddingHorizontal: 14,
      borderRadius: 16,
      backgroundColor: t.background + 'E6',
    },
    goalPill: {
      paddingVertical: 6,
      paddingHorizontal: 14,
      borderRadius: 16,
      backgroundColor: t.background + 'CC',
    },
    goalPillReached: { backgroundColor: t.phase.catch },
    goalText: { fontSize: 17, fontWeight: '700', color: t.text, fontVariant: ['tabular-nums'] },
    noteText: { fontSize: 14, lineHeight: 19, color: t.text, textAlign: 'center' },
    resumeButton: {
      alignSelf: 'center',
      marginTop: 8,
      paddingVertical: 10,
      paddingHorizontal: 22,
      borderRadius: 22,
      borderWidth: 2,
      borderColor: t.primary,
    },
    resumeText: { fontSize: 17, fontWeight: '700', color: t.text },
    // bottom from pageMargins: just above the home indicator.
    dots: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
    buttonRow: { flexDirection: 'row', gap: 12, justifyContent: 'center' },
    buttonColumn: { flexDirection: 'column', alignSelf: 'stretch' },
    startButton: {
      paddingVertical: 18,
      minWidth: 150,
      alignItems: 'center',
      borderRadius: 32,
      backgroundColor: t.primary,
    },
    stopButton: { backgroundColor: t.danger },
    startText: { color: t.onPrimary, fontSize: 22, fontWeight: '700' },
    dropButton: {
      // The row stretches it to the Start button's height; a second line
      // ("toss 3 · 5") fits without changing it.
      paddingVertical: 6,
      justifyContent: 'center',
      minWidth: 130,
      alignItems: 'center',
      borderRadius: 32,
      borderWidth: 2,
      borderColor: t.dangerText,
      backgroundColor: t.background + 'CC',
    },
    // In the landscape column nothing stretches it: as tall as the Start button.
    dropButtonLandscape: { minHeight: 64 },
    dropText: { color: t.text, fontSize: 20, fontWeight: '700' },
    dropDetail: { color: t.dangerText, fontSize: 13, fontWeight: '600' },
    pageLink: {
      paddingVertical: 8,
      paddingHorizontal: 14,
      borderRadius: 16,
      backgroundColor: t.background + 'CC',
    },
    pageLinkText: { fontSize: 15, fontWeight: '600', color: t.text },
    settingsPage: { backgroundColor: t.background },
    container: {
      flexGrow: 1,
      backgroundColor: t.background,
      alignItems: 'center',
      // Padding from pageMargins (24 / 56 / 48 pt, more around a notch).
    },
    settingsHeader: {
      width: '100%',
      maxWidth: 480,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    backButton: {
      paddingVertical: 8,
      paddingHorizontal: 12,
      borderRadius: 16,
      backgroundColor: t.control,
    },
    backText: { fontSize: 15, fontWeight: '600', color: t.text },
    settingsTitle: { fontSize: 22, fontWeight: '700', color: t.text },
  }),
);
