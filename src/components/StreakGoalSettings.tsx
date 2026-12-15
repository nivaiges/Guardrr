import { StyleSheet, Text, View } from 'react-native';

import {
  STREAK_GOAL_OPTIONS,
  StreakGoal,
  streakGoalAccessibilityLabel,
  streakGoalLabel,
} from '../engine';
import { Theme, themed, useTheme } from '../theme';
import { Segmented, Toggle } from './controls';

/** Settings → Goal: catches in a row to aim for, and whether practice stops there. */
export function StreakGoalSettings({
  goal,
  onChange,
  note,
}: {
  goal: StreakGoal;
  onChange: (goal: StreakGoal) => void;
  /** What will happen at the goal (streakGoalNote). */
  note: string;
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
  }),
);
