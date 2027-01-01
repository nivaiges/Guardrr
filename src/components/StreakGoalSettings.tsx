import { StyleSheet, Text, View } from 'react-native';

import {
  SET_COUNT_OPTIONS,
  SET_REST_OPTIONS,
  STREAK_GOAL_OPTIONS,
  StreakGoal,
  TEMPO_BUILD_OPTIONS,
  TOSS_SET_OPTIONS,
  setRestAccessibilityLabel,
  setRestLabel,
  setCountAccessibilityLabel,
  setCountLabel,
  setRestNote,
  showStreakNote,
  streakGoalAccessibilityLabel,
  streakGoalLabel,
  tempoBuildAccessibilityLabel,
  tempoBuildLabel,
  tossSetAccessibilityLabel,
  tossSetLabel,
} from '../engine';
import { Theme, themed, useTheme } from '../theme';
import { Segmented, Toggle } from './controls';

/**
 * Settings → Goal: catches in a row to aim for and whether practice stops
 * there, and a set of so many tosses after which it stops (tossSet.ts), with
 * an optional rest before the next set starts by itself (setRest.ts) and,
 * with a rest, how many sets make a round before practice stops (setRounds.ts),
 * and, in a round, how much faster each set is (tempoBuild.ts).
 */
export function StreakGoalSettings({
  goal,
  onChange,
  note,
  tossSet,
  onTossSetChange,
  tossSetNote,
  setRest,
  onSetRestChange,
  setCount,
  onSetCountChange,
  setCountNote,
  tempoBuild,
  onTempoBuildChange,
  tempoBuildNote,
  showStreak = false,
  onShowStreakChange,
}: {
  goal: StreakGoal;
  onChange: (goal: StreakGoal) => void;
  /** What will happen at the goal (streakGoalNote). */
  note: string;
  /** Tosses in a set; 0 = none. The set row is shown only with onTossSetChange. */
  tossSet?: number;
  onTossSetChange?: (tosses: number) => void;
  /** When the set stops practice (tossSetNote). */
  tossSetNote?: string;
  /** Seconds of rest between sets; the row is shown with onSetRestChange once a set is on. */
  setRest?: number;
  onSetRestChange?: (seconds: number) => void;
  /** Sets in a round; the row is shown with onSetCountChange once a rest is on. */
  setCount?: number;
  onSetCountChange?: (sets: number) => void;
  /** How long the round takes (setCountNote). */
  setCountNote?: string;
  /** BPM faster each set; the row is shown with onTempoBuildChange once a number of sets is on. */
  tempoBuild?: number;
  onTempoBuildChange?: (step: number) => void;
  /** Which tempo each set plays at (tempoBuildNote). */
  tempoBuildNote?: string;
  /**
   * Without a goal, count catches in a row on the practice page anyway. The
   * toggle shows only with a handler and no goal (a goal's line counts it).
   */
  showStreak?: boolean;
  onShowStreakChange?: (value: boolean) => void;
}) {
  const styles = getStyles(useTheme());
  return (
    <View style={styles.block}>
      <Text style={styles.heading} accessibilityRole="header">
        Goal
      </Text>
      <Segmented
        label="Catches in a row"
        options={STREAK_GOAL_OPTIONS}
        value={goal.count}
        onChange={(count) => onChange({ ...goal, count })}
        optionLabel={streakGoalLabel}
        optionAccessibilityLabel={streakGoalAccessibilityLabel}
        testID="streak-goal"
      />
      {goal.count > 0 ? (
        <Toggle
          label="Stop when I get there"
          value={goal.stop}
          onChange={(stop) => onChange({ ...goal, stop })}
        />
      ) : null}
      <Text style={styles.note} testID="streak-goal-note">
        {note}
      </Text>
      {onShowStreakChange && goal.count === 0 ? (
        <>
          <Toggle
            label="Show my streak while practicing"
            value={showStreak}
            onChange={onShowStreakChange}
          />
          <Text style={styles.note} testID="show-streak-note">
            {showStreakNote(showStreak)}
          </Text>
        </>
      ) : null}
      {onTossSetChange ? (
        <View style={styles.set}>
          <Segmented
            label="Tosses in a set"
            options={TOSS_SET_OPTIONS}
            value={tossSet ?? 0}
            onChange={onTossSetChange}
            optionLabel={tossSetLabel}
            optionAccessibilityLabel={tossSetAccessibilityLabel}
            testID="toss-set"
          />
          {tossSetNote ? (
            <Text style={styles.note} testID="toss-set-note">
              {tossSetNote}
            </Text>
          ) : null}
          {onSetRestChange && (tossSet ?? 0) > 0 ? (
            <View style={styles.set}>
              <Segmented
                label="Rest between sets"
                options={SET_REST_OPTIONS}
                value={setRest ?? 0}
                onChange={onSetRestChange}
                optionLabel={setRestLabel}
                optionAccessibilityLabel={setRestAccessibilityLabel}
                testID="set-rest"
              />
              <Text style={styles.note} testID="set-rest-note">
                {setRestNote(setRest ?? 0)}
              </Text>
              {onSetCountChange && (setRest ?? 0) > 0 ? (
                <View style={styles.set}>
                  <Segmented
                    label="Sets"
                    options={SET_COUNT_OPTIONS}
                    value={setCount ?? 0}
                    onChange={onSetCountChange}
                    optionLabel={setCountLabel}
                    optionAccessibilityLabel={setCountAccessibilityLabel}
                    testID="set-count"
                  />
                  {setCountNote ? (
                    <Text style={styles.note} testID="set-count-note">
                      {setCountNote}
                    </Text>
                  ) : null}
                  {onTempoBuildChange && (setCount ?? 0) > 0 ? (
                    <View style={styles.set}>
                      <Segmented
                        label="Build up to tempo"
                        options={TEMPO_BUILD_OPTIONS}
                        value={tempoBuild ?? 0}
                        onChange={onTempoBuildChange}
                        optionLabel={tempoBuildLabel}
                        optionAccessibilityLabel={tempoBuildAccessibilityLabel}
                        testID="tempo-build"
                      />
                      {tempoBuildNote ? (
                        <Text style={styles.note} testID="tempo-build-note">
                          {tempoBuildNote}
                        </Text>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              ) : null}
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const getStyles = themed((t: Theme) =>
  StyleSheet.create({
    block: { width: '100%', maxWidth: 480, marginTop: 24 },
    heading: {
      fontSize: 13,
      fontWeight: '700',
      letterSpacing: 1,
      textTransform: 'uppercase',
      color: t.textMuted,
      marginBottom: 8,
    },
    note: { fontSize: 14, color: t.textMuted, marginTop: 4 },
    set: { marginTop: 16 },
  }),
);
