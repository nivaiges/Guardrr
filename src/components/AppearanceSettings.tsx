import { StyleSheet, Text, View, useColorScheme } from 'react-native';

import {
  APPEARANCE_PREFERENCES,
  AppearancePreference,
  DISPLAY_SIZES,
  DisplaySize,
  appearanceAccessibilityLabel,
  appearanceLabel,
  appearanceNote,
  displaySizeAccessibilityLabel,
  displaySizeLabel,
  displaySizeNote,
  holdScreenNote,
} from '../engine';
import { Theme, themed, useTheme } from '../theme';
import { Segmented, Toggle } from './controls';

/**
 * Settings → Appearance: follow the phone's light/dark setting, or force
 * one; the practice display's size (Big for across the floor); and whether
 * the screen holds still while practicing.
 */
export function AppearanceSettings({
  value,
  onChange,
  displaySize,
  onDisplaySizeChange,
  showAnds = false,
  onShowAndsChange,
  holdScreen = false,
  onHoldScreenChange,
}: {
  value: AppearancePreference;
  onChange: (value: AppearancePreference) => void;
  displaySize: DisplaySize;
  onDisplaySizeChange: (value: DisplaySize) => void;
  /** Show every "and" on the practice display; the toggle is hidden without a handler. */
  showAnds?: boolean;
  onShowAndsChange?: (value: boolean) => void;
  /** Hold the screen the way it was at Start; the toggle is hidden without a handler. */
  holdScreen?: boolean;
  onHoldScreenChange?: (value: boolean) => void;
}) {
  const styles = getStyles(useTheme());
  const systemScheme = useColorScheme();
  return (
    <View style={styles.block}>
      <Text style={styles.heading} accessibilityRole="header">
        Appearance
      </Text>
      <Segmented<AppearancePreference>
        label="Theme"
        options={APPEARANCE_PREFERENCES}
        value={value}
        onChange={onChange}
        optionLabel={appearanceLabel}
        optionAccessibilityLabel={appearanceAccessibilityLabel}
        testID="appearance"
      />
      <Text style={styles.note} testID="appearance-note">
        {appearanceNote(value, systemScheme)}
      </Text>
      <View style={styles.gap} />
      <Segmented<DisplaySize>
        label="Practice display"
        options={DISPLAY_SIZES}
        value={displaySize}
        onChange={onDisplaySizeChange}
        optionLabel={displaySizeLabel}
        optionAccessibilityLabel={displaySizeAccessibilityLabel}
        testID="display-size"
      />
      <Text style={styles.note} testID="display-size-note">
        {displaySizeNote(displaySize)}
      </Text>
      {onShowAndsChange ? (
        <>
          <Toggle label='Show the "and"' value={showAnds} onChange={onShowAndsChange} />
          <Text style={styles.note} testID="show-ands-note">
            {showAnds
              ? 'An "&" lights up beside the count on every "and"; the countdown goes in halves.'
              : 'The count changes on the numbers only (and on catches that land on an "and").'}
          </Text>
        </>
      ) : null}
      {onHoldScreenChange ? (
        <>
          <Toggle
            label="Hold the screen while practicing"
            value={holdScreen}
            onChange={onHoldScreenChange}
          />
          <Text style={styles.note} testID="hold-screen-note">
            {holdScreenNote(holdScreen)}
          </Text>
        </>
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
    gap: { height: 12 },
  }),
);
