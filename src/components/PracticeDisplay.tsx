import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  DisplayMetrics,
  NORMAL_DISPLAY_METRICS,
  PhraseBeat,
  PracticeDisplay as DisplayModel,
  countdownText,
  displayAccessibilityLabel,
  phraseStripLayout,
} from '../engine';
import { Theme, themed, useTheme } from '../theme';

function Beat({
  beat,
  size,
  andHole,
}: {
  beat: PhraseBeat;
  size: number;
  /**
   * With "Show the and": on the current count's "and" the dot gets a hole in
   * this color (the display's background), so it reads solid on the count and
   * as a ring on its "and". Null: no hole.
   */
  andHole: string | null;
}) {
  // The "and" marker hangs off the right edge; it grows with the dot.
  const and = Math.max(5, Math.round(size / 3));
  // Inside the dot, so it never crowds the next one even at the smallest size.
  const hole = Math.max(3, Math.round(size * 0.4));
  const theme = useTheme();
  const styles = getStyles(theme);
  const color = theme.marker[beat.marker ?? 'idle'];
  return (
    <View
      style={[
        styles.beat,
        { width: size, height: size, borderRadius: size / 2, borderColor: color },
        (beat.past || beat.current) && { backgroundColor: color },
        beat.current && styles.beatCurrent,
      ]}
    >
      {andHole !== null && beat.andCurrent && (
        <View
          testID="phrase-strip-and"
          style={{ backgroundColor: andHole, width: hole, height: hole, borderRadius: hole / 2 }}
        />
      )}
      {beat.catchOnAnd && (
        <View
          style={[
            styles.andDot,
            { backgroundColor: color, width: and, height: and, borderRadius: and / 2 },
          ]}
        />
      )}
    </View>
  );
}

/**
 * The big count/cue display with a strip showing where you are in the phrase.
 *
 * For screen readers it is a single element labelled with the whole state
 * (no live region): the metronome and the spoken call are the real-time cues,
 * and a screen reader reading every count would talk over them.
 */
export function PracticeDisplay({
  model,
  overlay = false,
  metrics = NORMAL_DISPLAY_METRICS,
  showAnds = false,
}: {
  model: DisplayModel;
  /**
   * Leave room for an "&" beside the count, shown on "and" cues. The room is
   * kept on counts too (and mirrored on the left), so the count never shifts.
   * The current dot in the phrase strip turns into a ring on its "and".
   */
  showAnds?: boolean;
  /** Font and dot sizes: normal, or big for across the floor (see displaySize.ts). */
  metrics?: DisplayMetrics;
  /**
   * Shown over the camera: slightly see-through, tighter, no legend (the
   * legend's colors are explained on the settings page).
   */
  overlay?: boolean;
}) {
  const theme = useTheme();
  const styles = getStyles(theme);
  const highlight = model.phase === 'release' || model.phase === 'catch';
  // Fit the strip to the measured width (0 until the first layout pass).
  const [stripWidth, setStripWidth] = useState(0);
  const strip = phraseStripLayout(model.beats.length, stripWidth, metrics.maxDotSize);
  const big = metrics.maxWidth === null;
  // Landscape: count on the left, everything else on the right.
  const sideBySide = metrics.layout === 'sideBySide';
  const callValue = { fontSize: metrics.callValueFontSize };
  // The "&" is a third of the count, sitting at the count's baseline.
  const andSize = { fontSize: Math.round(metrics.countFontSize / 3) };
  const callRow = (
    <View style={styles.callRow}>
      <View style={styles.callPair}>
        <Text style={styles.callLabel}>Toss</Text>
        <Text style={[styles.callValue, callValue]} maxFontSizeMultiplier={big ? 1 : 1.5}>
          {model.callLabel ?? '–'}
        </Text>
      </View>
      <View style={styles.callPair}>
        <Text style={styles.callLabel}>Next</Text>
        <Text style={[styles.callValue, callValue]} maxFontSizeMultiplier={big ? 1 : 1.5}>
          {model.nextCallLabel ?? '–'}
        </Text>
      </View>
    </View>
  );
  const countRow = (
    <View style={styles.countRow}>
      {showAnds ? <Text style={[styles.and, andSize, styles.andHidden]}>{'&'}</Text> : null}
      {/* Already huge: don't let large-text settings push it off screen. */}
      <Text
        style={[
          styles.count,
          { fontSize: metrics.countFontSize, lineHeight: metrics.countLineHeight },
        ]}
        maxFontSizeMultiplier={1}
        testID="display-count"
      >
        {model.count ?? '–'}
      </Text>
      {showAnds ? (
        <Text
          style={[styles.and, andSize, !model.onAnd && styles.andHidden]}
          maxFontSizeMultiplier={1}
          testID="display-and"
        >
          {'&'}
        </Text>
      ) : null}
    </View>
  );
  const cues = (
    <>
      <Text
        style={[
          styles.headline,
          {
            fontSize: highlight ? metrics.headlineHighlightFontSize : metrics.headlineFontSize,
          },
        ]}
        // Big is already sized to the screen: don't let large text push it off.
        maxFontSizeMultiplier={big ? 1 : 1.4}
        numberOfLines={big ? 1 : undefined}
        adjustsFontSizeToFit={big}
      >
        {model.headline}
      </Text>
      <Text style={[styles.detail, { fontSize: metrics.detailFontSize }]}>{model.detail}</Text>
      <Text style={[styles.countdown, { fontSize: metrics.countdownFontSize }]}>
        {countdownText(model)}
      </Text>

      <View
        style={[styles.strip, { gap: strip.gap }]}
        onLayout={(e) => setStripWidth(e.nativeEvent.layout.width)}
      >
        {strip.rows.map((row) => (
          <View
            key={row[0]}
            testID="phrase-strip-row"
            style={[styles.stripRow, { gap: strip.gap }]}
          >
            {row.map((count) => (
              <Beat
                key={count}
                beat={model.beats[count - 1]}
                size={strip.dotSize}
                andHole={showAnds ? theme.phase[model.phase] : null}
              />
            ))}
          </View>
        ))}
      </View>
      {overlay || big ? null : (
        <View style={styles.legend}>
          {(['release', 'catch', 'call'] as const).map((marker) => (
            <Text key={marker} style={styles.legendItem}>
              <Text style={{ color: theme.marker[marker] }}>●</Text> {marker}
            </Text>
          ))}
        </View>
      )}
    </>
  );
  return (
    <View
      style={[
        styles.display,
        sideBySide && styles.sideBySide,
        overlay && styles.overlay,
        { maxWidth: metrics.maxWidth ?? '100%' },
        // 85% opaque over the camera: the phase color still reads at a glance.
        { backgroundColor: theme.phase[model.phase] + (overlay ? 'D9' : '') },
      ]}
      accessible
      accessibilityLabel={displayAccessibilityLabel(model)}
    >
      {sideBySide ? (
        <>
          <View style={styles.countColumn} testID="display-count-column">
            {countRow}
          </View>
          <View style={styles.cueColumn} testID="display-cue-column">
            {callRow}
            {cues}
          </View>
        </>
      ) : (
        <>
          {callRow}
          {countRow}
          {cues}
        </>
      )}
    </View>
  );
}

const getStyles = themed((t: Theme) =>
  StyleSheet.create({
    display: {
      marginTop: 24,
      width: '100%',
      alignItems: 'center',
      paddingVertical: 20,
      paddingHorizontal: 16,
      borderRadius: 16,
    },
    overlay: { marginTop: 0, paddingVertical: 14 },
    sideBySide: { flexDirection: 'row', alignItems: 'center', columnGap: 16 },
    countColumn: { alignItems: 'center', justifyContent: 'center' },
    cueColumn: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    callRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      alignItems: 'baseline',
      // Rotation names ("Triple") are wider than counts: keep the pairs apart.
      columnGap: 16,
      rowGap: 4,
    },
    callPair: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
    callLabel: { fontSize: 14, color: t.textMuted, textTransform: 'uppercase', letterSpacing: 1 },
    callValue: {
      fontSize: 24,
      fontWeight: '700',
      color: t.text,
      minWidth: 40,
      fontVariant: ['tabular-nums'],
    },
    countRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center' },
    and: { fontWeight: '800', color: t.text, marginHorizontal: 4 },
    andHidden: { opacity: 0 },
    count: {
      fontSize: 120,
      lineHeight: 132,
      fontWeight: '800',
      color: t.text,
      fontVariant: ['tabular-nums'],
    },
    headline: { fontSize: 30, fontWeight: '700', color: t.text, textAlign: 'center' },
    detail: { fontSize: 18, marginTop: 6, color: t.text, textAlign: 'center' },
    countdown: { fontSize: 16, marginTop: 4, color: t.textMuted, fontVariant: ['tabular-nums'] },
    strip: { marginTop: 16, alignSelf: 'stretch', alignItems: 'center' },
    stripRow: { flexDirection: 'row', justifyContent: 'center' },
    beat: {
      borderWidth: 2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    beatCurrent: { transform: [{ scale: 1.4 }] },
    andDot: { position: 'absolute', right: -6 },
    legend: { flexDirection: 'row', gap: 12, marginTop: 10 },
    legendItem: { fontSize: 12, color: t.textMuted },
  }),
);
