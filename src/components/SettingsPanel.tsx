import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  ApplyNowOffer,
  CALL_BUZZ_STYLES,
  CALL_LANGUAGES,
  CallLanguage,
  DEFAULT_CALL_LANGUAGE,
  callLanguageEnglishName,
  callLanguageLabel,
  callLanguageNote,
  COUNT_IN_OPTIONS,
  CallBuzzSample,
  CallBuzzStyle,
  DEFAULT_CALL_BUZZ_STYLE,
  COUNT_OFF_PATTERNS,
  CountOffPattern,
  CueOptions,
  DEFAULT_COUNT_OFF_PATTERN,
  DEFAULT_CUSTOM_COUNT_OFF_WORDS,
  MAX_BPM,
  MIN_BPM,
  PHRASE_LENGTH_OPTIONS,
  PendingSettingsChange,
  TossSettings,
  VOICE_RATE_OPTIONS,
  VoiceInfo,
  addTap,
  announceCountInPhrase,
  callBuzzNote,
  callBuzzSample,
  callBuzzSampleCalls,
  callBuzzSampleLabel,
  callBuzzStyleLabel,
  callSetNote,
  countInLabel,
  countOffPatternLabel,
  countOffSummary,
  describeWarning,
  displayLabelForCall,
  effectiveCountIn,
  liveSettingsNote,
  settingsWarnings,
  callTooLongWarning,
  describeCallTooLong,
  tapTempoBpm,
  tossRangeOf,
  voicePickerMode,
  withAllowRepeats,
  withAndCalls,
  withLeadCounts,
  withPhraseLength,
  withTossRange,
} from '../engine';
import { Theme, themed, useTheme } from '../theme';
import { CallPicker } from './CallPicker';
import { CountOffWordsField } from './CountOffWordsField';
import { RotationNamesSettings } from './RotationNamesSettings';
import { Segmented, Stepper, Toggle } from './controls';
import { VoicePicker } from './VoicePicker';

export interface SettingsPanelProps {
  bpm: number;
  onBpmChange: (bpm: number) => void;
  settings: TossSettings;
  onSettingsChange: (settings: TossSettings) => void;
  cueOptions: CueOptions;
  onCueOptionsChange: (options: CueOptions) => void;
  /** Counts before the first release; 0 = a full phrase. */
  countIn: number;
  onCountInChange: (countIn: number) => void;
  voiceRate: number;
  onVoiceRateChange: (rate: number) => void;
  /** English voices on this phone, best first. */
  voices: readonly VoiceInfo[];
  /** Chosen voice identifier, or null for the system default. */
  voice: string | null;
  onVoiceChange: (voice: string | null) => void;
  /** Re-read the voice list (when the picker opens). */
  onReloadVoices?: () => void;
  /** Speak a sample call at the chosen speed, with `voice` if given (else the chosen one). */
  onTestVoice: (voice?: string | null) => void;
  /** Play a call buzz sample on the phone (Settings → Sound → "Feel a 5"). */
  onFeelBuzz?: (sample: CallBuzzSample) => void;
  /**
   * While practicing everything can change: tempo, sounds and voice speed
   * right away, phrase and calls from the next toss not yet called (see
   * `pendingChange`). A voice picked while practicing is heard on the next
   * call; only previews (Test voice, Feel a 5) wait for Stop, as they'd talk over the practice.
   */
  running: boolean;
  /** Call the ones dropped more often, more often (see callFocus.ts). */
  focusDropped: boolean;
  onFocusDroppedChange: (focus: boolean) => void;
  /** Which calls that brings up right now, shown while it's on (callFocusNote). */
  focusNote: string;
  /** Phrase/call changes waiting for their toss while practicing. */
  pendingChange?: PendingSettingsChange | null;
  /** "Start changes now" under the live note, when restarting is sooner (applyNowOffer). */
  applyNow?: ApplyNowOffer | null;
  onApplyNow?: () => void;
}

function TapTempoButton({ onBpm }: { onBpm: (bpm: number) => void }) {
  const styles = getStyles(useTheme());
  const taps = useRef<number[]>([]);
  const [count, setCount] = useState(0);
  const onPress = () => {
    taps.current = addTap(taps.current, performance.now());
    setCount(taps.current.length);
    const bpm = tapTempoBpm(taps.current);
    if (bpm !== null) onBpm(bpm);
  };
  return (
    <Pressable
      style={({ pressed }) => [styles.tap, pressed && styles.tapPressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Tap tempo"
      accessibilityHint="Tap along with the beat to set the BPM"
    >
      <Text style={styles.tapText}>Tap tempo</Text>
      <Text style={styles.tapHint}>{count < 2 ? 'tap the beat' : `${count} taps`}</Text>
    </Pressable>
  );
}

function VoiceRatePicker({
  value,
  onChange,
  disabled,
}: {
  value: number;
  onChange: (rate: number) => void;
  disabled: boolean;
}) {
  // Segmented works on numbers; index the options so labels stay words.
  const index = Math.max(
    0,
    VOICE_RATE_OPTIONS.findIndex((o) => o.rate === value),
  );
  return (
    <Segmented
      label="Call speed"
      options={VOICE_RATE_OPTIONS.map((_, i) => i)}
      value={index}
      onChange={(i) => onChange(VOICE_RATE_OPTIONS[i].rate)}
      disabled={disabled}
      optionLabel={(i) => VOICE_RATE_OPTIONS[i].label}
      optionAccessibilityLabel={(i) => `${VOICE_RATE_OPTIONS[i].label} speech`}
    />
  );
}

export function SettingsPanel({
  bpm,
  onBpmChange,
  settings,
  onSettingsChange,
  cueOptions,
  onCueOptionsChange,
  countIn,
  onCountInChange,
  voiceRate,
  onVoiceRateChange,
  voices,
  voice,
  onVoiceChange,
  onReloadVoices,
  onTestVoice,
  onFeelBuzz,
  running,
  focusDropped,
  onFocusDroppedChange,
  focusNote,
  pendingChange = null,
  applyNow = null,
  onApplyNow,
}: SettingsPanelProps) {
  const styles = getStyles(useTheme());
  const range = tossRangeOf(settings);
  const callNote = callSetNote(settings);
  const announceCount = announceCountInPhrase(settings.phraseLength, settings.leadCounts);
  // The call's own warnings, plus one when the voice can't finish the call
  // before the release (it depends on the tempo and the voice speed too).
  const callTooLong = callTooLongWarning(settings, bpm, voiceRate, cueOptions);
  const warnings = [
    ...settingsWarnings(settings).map((w) => ({ code: w.code, text: describeWarning(w) })),
    ...(callTooLong ? [{ code: callTooLong.code, text: describeCallTooLong(callTooLong) }] : []),
  ];
  // Previews speak, so they'd talk over the practice calls.
  const previewLocked = running;
  const liveNote = liveSettingsNote(running, pendingChange);
  const voiceNote = voicePickerMode(running).note;
  const countInUsed = effectiveCountIn(countIn, settings);
  const countOffPattern = cueOptions.countOffPattern ?? DEFAULT_COUNT_OFF_PATTERN;
  const callLanguage = cueOptions.callLanguage ?? DEFAULT_CALL_LANGUAGE;
  const countOffWords = cueOptions.countOffWords ?? DEFAULT_CUSTOM_COUNT_OFF_WORDS;
  const countOff = countOffSummary(countIn, settings, countOffPattern, countOffWords);
  const callBuzzStyle = cueOptions.callHapticStyle ?? DEFAULT_CALL_BUZZ_STYLE;
  const buzzNote = callBuzzNote(callBuzzStyle, settings, bpm);
  // The call picked under "Feel a …" (not saved: it's only for trying the taps).
  const [feelCall, setFeelCall] = useState<number | null>(null);
  const buzzSampleCalls = callBuzzSampleCalls(callBuzzStyle, settings);
  const buzzSample = callBuzzSample(callBuzzStyle, settings, bpm, feelCall);
  const buzzSampleLabel = callBuzzSampleLabel(buzzSample);

  return (
    <View style={styles.panel}>
      <Text style={styles.heading} accessibilityRole="header">
        Tempo
      </Text>
      <Stepper
        label="BPM"
        value={bpm}
        min={MIN_BPM}
        max={MAX_BPM}
        bigStep={5}
        onChange={onBpmChange}
      />
      <TapTempoButton onBpm={onBpmChange} />

      <Text style={styles.heading} accessibilityRole="header">
        Phrase
      </Text>
      {liveNote ? (
        <Text style={styles.note} accessibilityLiveRegion="polite" testID="live-settings-note">
          {liveNote}
        </Text>
      ) : null}
      {applyNow && onApplyNow ? (
        <Pressable
          style={({ pressed }) => [styles.tap, pressed && styles.tapPressed]}
          onPress={onApplyNow}
          accessibilityRole="button"
          accessibilityLabel={applyNow.accessibilityLabel}
          accessibilityHint="Restarts the phrase with a fresh count-in; this session keeps counting"
          testID="apply-now"
        >
          <Text style={styles.tapText}>{applyNow.label}</Text>
          <Text style={styles.tapHint}>after a count-in</Text>
        </Pressable>
      ) : null}
      <Segmented
        label="Counts per phrase"
        options={PHRASE_LENGTH_OPTIONS}
        value={settings.phraseLength}
        onChange={(n) => onSettingsChange(withPhraseLength(settings, n))}
      />
      <Stepper
        label={`Call ${settings.leadCounts} before release (on count ${announceCount})`}
        value={settings.leadCounts}
        min={1}
        max={settings.phraseLength}
        onChange={(n) => onSettingsChange(withLeadCounts(settings, n))}
      />
      <Segmented
        label={`Count-in before the first toss (${countInUsed} counts)`}
        options={COUNT_IN_OPTIONS}
        value={countIn}
        onChange={onCountInChange}
        optionLabel={countInLabel}
        optionAccessibilityLabel={(n) => (n === 0 ? 'A full phrase' : `${n} counts`)}
      />
      <Toggle
        label={
          countOff
            ? `Speak the count-off (${countOff}, then the call)`
            : countOffPattern === 'custom'
              ? 'Speak the count-off (your words, then the call)'
              : 'Speak the count-off (no room before the call: shorten the lead)'
        }
        value={cueOptions.countOff ?? false}
        onChange={(v) => onCueOptionsChange({ ...cueOptions, countOff: v })}
      />
      {cueOptions.countOff ? (
        <Segmented<CountOffPattern>
          label="Count it as"
          options={COUNT_OFF_PATTERNS}
          value={countOffPattern}
          onChange={(p) => onCueOptionsChange({ ...cueOptions, countOffPattern: p })}
          optionLabel={countOffPatternLabel}
          optionAccessibilityLabel={countOffPatternAccessibilityLabel}
          testID="count-off-pattern"
        />
      ) : null}
      {cueOptions.countOff && countOffPattern === 'custom' ? (
        <CountOffWordsField
          words={countOffWords}
          onChange={(words) => onCueOptionsChange({ ...cueOptions, countOffWords: words })}
          countIn={countIn}
          settings={settings}
        />
      ) : null}

      <Text style={styles.heading} accessibilityRole="header">
        Calls
      </Text>
      <Stepper
        label="Shortest toss"
        value={range.min}
        min={1}
        max={range.max}
        onChange={(min) => onSettingsChange(withTossRange(settings, { ...range, min }))}
      />
      <Stepper
        label="Longest toss"
        value={range.max}
        min={range.min}
        max={settings.phraseLength}
        onChange={(max) => onSettingsChange(withTossRange(settings, { ...range, max }))}
      />
      <Toggle
        label={'Include "and" calls (e.g. "2 and")'}
        value={range.andCounts}
        onChange={(andCounts) => onSettingsChange(withAndCalls(settings, andCounts))}
      />
      <CallPicker settings={settings} onChange={onSettingsChange} />
      {callNote ? <Text style={styles.note}>{callNote}</Text> : null}
      <Toggle
        label="Allow the same call twice in a row"
        value={settings.allowRepeats}
        onChange={(v) => onSettingsChange(withAllowRepeats(settings, v))}
      />
      <Toggle
        label="Call the ones I drop more often"
        value={focusDropped}
        onChange={onFocusDroppedChange}
      />
      {focusDropped ? (
        <Text style={styles.note} testID="call-focus-note">
          {focusNote}
        </Text>
      ) : null}
      <RotationNamesSettings
        naming={cueOptions.callNaming}
        map={cueOptions.rotationMap}
        onChange={(callNaming, rotationMap) =>
          onCueOptionsChange({ ...cueOptions, callNaming, rotationMap })
        }
        settings={settings}
        onSettingsChange={onSettingsChange}
      />

      <Text style={styles.heading} accessibilityRole="header">
        Sound
      </Text>
      <Toggle
        label="Accent count 1"
        value={cueOptions.accentDownbeat ?? true}
        onChange={(accentDownbeat) => onCueOptionsChange({ ...cueOptions, accentDownbeat })}
      />
      <Toggle
        label={'Quiet click on the "and"s'}
        value={cueOptions.andClicks ?? false}
        onChange={(andClicks) => onCueOptionsChange({ ...cueOptions, andClicks })}
      />
      <Toggle
        label="Vibrate on the release (count 1)"
        value={cueOptions.haptics ?? true}
        onChange={(haptics) => onCueOptionsChange({ ...cueOptions, haptics })}
      />
      <Toggle
        label="Light tap on the catch"
        value={cueOptions.catchHaptics ?? false}
        onChange={(catchHaptics) => onCueOptionsChange({ ...cueOptions, catchHaptics })}
      />
      <Toggle
        label="Buzz with the call"
        value={cueOptions.callHaptics ?? false}
        onChange={(callHaptics) => onCueOptionsChange({ ...cueOptions, callHaptics })}
      />
      {cueOptions.callHaptics ? (
        <>
          <Segmented<CallBuzzStyle>
            label="Call buzz"
            options={CALL_BUZZ_STYLES}
            value={callBuzzStyle}
            onChange={(callHapticStyle) => onCueOptionsChange({ ...cueOptions, callHapticStyle })}
            optionLabel={callBuzzStyleLabel}
            optionAccessibilityLabel={callBuzzStyleAccessibilityLabel}
            testID="call-buzz-style"
          />
          {buzzNote ? (
            <Text style={styles.note} testID="call-buzz-note">
              {buzzNote}
            </Text>
          ) : null}
          {onFeelBuzz && buzzSampleCalls.length > 1 && buzzSample.call !== null ? (
            <Segmented<number>
              label="Call to feel"
              options={buzzSampleCalls}
              value={buzzSample.call}
              onChange={(call) => {
                setFeelCall(call);
                onFeelBuzz(callBuzzSample(callBuzzStyle, settings, bpm, call));
              }}
              disabled={previewLocked}
              optionLabel={displayLabelForCall}
              optionAccessibilityLabel={(call) => callBuzzSampleLabel({ call, pulses: [] })}
              testID="feel-call-picker"
            />
          ) : null}
          {onFeelBuzz ? (
            <Pressable
              style={({ pressed }) => [styles.tap, pressed && styles.tapPressed]}
              onPress={() => onFeelBuzz(buzzSample)}
              disabled={previewLocked}
              accessibilityRole="button"
              accessibilityLabel={buzzSampleLabel}
              accessibilityHint={
                buzzSample.pulses
                  ? 'Taps out this call on the phone, as it would during practice'
                  : 'Plays the double buzz on the phone'
              }
              accessibilityState={{ disabled: previewLocked }}
              testID="feel-call-buzz"
            >
              <Text style={[styles.tapText, previewLocked && styles.dimmed]}>
                {buzzSampleLabel}
              </Text>
            </Pressable>
          ) : null}
          {onFeelBuzz && previewLocked ? (
            <Text style={styles.note}>Stop to feel the buzz (it would run into the practice).</Text>
          ) : null}
        </>
      ) : null}

      <Text style={styles.heading} accessibilityRole="header">
        Voice
      </Text>
      <Segmented<CallLanguage>
        label="Calls in"
        options={CALL_LANGUAGES}
        value={callLanguage}
        onChange={(language) => {
          if (language === callLanguage) return;
          onCueOptionsChange({ ...cueOptions, callLanguage: language });
          // A voice of the old language would mispronounce the new words.
          onVoiceChange(null);
        }}
        optionLabel={callLanguageLabel}
        optionAccessibilityLabel={callLanguageEnglishName}
        testID="call-language"
      />
      {callLanguageNote(callLanguage) ? (
        <Text style={styles.note}>{callLanguageNote(callLanguage)}</Text>
      ) : null}
      <VoicePicker
        voices={voices}
        languageName={callLanguageEnglishName(callLanguage)}
        value={voice}
        onChange={onVoiceChange}
        onPreview={onTestVoice}
        onOpen={onReloadVoices}
        running={running}
      />
      <VoiceRatePicker value={voiceRate} onChange={onVoiceRateChange} disabled={false} />
      <Pressable
        style={({ pressed }) => [styles.tap, pressed && styles.tapPressed]}
        onPress={() => onTestVoice()}
        disabled={previewLocked}
        accessibilityRole="button"
        accessibilityLabel="Test voice"
        accessibilityHint="Speaks a sample call with the chosen voice and speed"
        accessibilityState={{ disabled: previewLocked }}
      >
        <Text style={[styles.tapText, previewLocked && styles.dimmed]}>Test voice</Text>
      </Pressable>
      {voiceNote ? (
        <Text style={styles.note} testID="voice-note">
          {voiceNote}
        </Text>
      ) : null}

      {warnings.length > 0 ? (
        <View style={styles.warnings} accessibilityRole="summary" accessibilityLiveRegion="polite">
          {warnings.map((w) => (
            <Text key={w.code} style={styles.warning} accessibilityLabel={`Warning: ${w.text}`}>
              ⚠︎ {w.text}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const getStyles = themed((t: Theme) =>
  StyleSheet.create({
    panel: { width: '100%', maxWidth: 480, marginTop: 24 },
    heading: {
      fontSize: 13,
      fontWeight: '700',
      letterSpacing: 1,
      textTransform: 'uppercase',
      color: t.textMuted,
      marginTop: 20,
      marginBottom: 4,
    },
    note: { fontSize: 14, color: t.textMuted, marginBottom: 4 },
    tap: {
      marginTop: 4,
      paddingVertical: 14,
      borderRadius: 12,
      backgroundColor: t.control,
      alignItems: 'center',
    },
    tapPressed: { backgroundColor: t.controlPressed },
    tapText: { fontSize: 18, fontWeight: '700', color: t.text },
    dimmed: { opacity: 0.4 },
    tapHint: { fontSize: 13, color: t.textMuted, marginTop: 2 },
    warnings: {
      marginTop: 16,
      padding: 12,
      borderRadius: 12,
      backgroundColor: t.warningBackground,
      gap: 8,
    },
    warning: { fontSize: 14, color: t.warningText },
  }),
);

function countOffPatternAccessibilityLabel(pattern: CountOffPattern): string {
  switch (pattern) {
    case 'prep':
      return 'Prep count: 5 6, 5 6 7 8';
    case 'straight':
      return 'Straight count: 1 to 8';
    case 'quick':
      return 'Quick count: 5 6 7 8';
    case 'ready':
      return 'Ready, and: two words just before the call';
    case 'custom':
      return 'Your words: your own cue, one word per count, just before the call';
  }
}

function callBuzzStyleAccessibilityLabel(style: CallBuzzStyle): string {
  switch (style) {
    case 'double':
      return 'Double buzz: a call was made, look at the screen';
    case 'count':
      return 'Buzz the number: one tap per count of the call';
    case 'grouped':
      return 'Taps in fours: one tap per count, with a pause after every four';
  }
}
