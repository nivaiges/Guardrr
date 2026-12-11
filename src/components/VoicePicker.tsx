import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import {
  VoiceInfo,
  noVoiceMatchText,
  noveltyToggleLabel,
  voiceLabel,
  voiceListView,
  voicePickerMode,
} from '../engine';
import { Theme, themed, useTheme } from '../theme';

export interface VoicePickerProps {
  /** Voices on this phone for the calls' language, best first. */
  voices: readonly VoiceInfo[];
  /** The calls' language in English ("Spanish"), for the empty-list note. Default "English". */
  languageName?: string;
  /** Chosen voice identifier, or null for the system default. */
  value: string | null;
  onChange: (voice: string | null) => void;
  /** Speak a sample with this voice (null = system default). */
  onPreview: (voice: string | null) => void;
  /** Called when the list opens, so it can be re-read. */
  onOpen?: () => void;
  /**
   * While practicing, tapping a voice only picks it (a sample would talk
   * over the calls); the next call is spoken with it.
   */
  running: boolean;
}

/**
 * A row showing the current voice that opens a list: tapping a voice picks
 * it and speaks a sample, so voices can be compared by ear. While practicing
 * it picks without a sample; the next call is the sample.
 *
 * Apple's novelty voices (Bubbles, Zarvox …) are tucked behind a "Show N
 * novelty voices" row, and a long list gets a search field (voiceList.ts).
 */
export function VoicePicker({
  voices,
  languageName = 'English',
  value,
  onChange,
  onPreview,
  onOpen,
  running,
}: VoicePickerProps) {
  const mode = voicePickerMode(running);
  const styles = getStyles(useTheme());
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [showNovelty, setShowNovelty] = useState(false);
  const current = value ? voices.find((v) => v.identifier === value) : undefined;
  const currentLabel = current
    ? voiceLabel(current)
    : value && voices.length === 0
      ? 'Saved voice'
      : 'System default';
  const toggle = () => {
    if (!open) onOpen?.();
    setOpen(!open);
  };
  const choose = (id: string | null) => {
    onChange(id);
    if (mode.previews) onPreview(id);
  };
  const view = voiceListView(voices, {
    query,
    showNovelty,
    selected: current ? current.identifier : null,
  });
  const searching = view.searchable && query.trim().length > 0;
  const options: { id: string | null; label: string }[] = [
    { id: null, label: 'System default' },
    ...view.shown.map((v) => ({ id: v.identifier, label: voiceLabel(v) })),
  ];

  return (
    <View>
      <Pressable
        style={styles.row}
        onPress={toggle}
        accessibilityRole="button"
        accessibilityLabel={`Voice: ${currentLabel}`}
        accessibilityHint={open ? 'Closes the voice list' : 'Opens the list of voices'}
        accessibilityState={{ expanded: open }}
        testID="voice-picker"
      >
        <Text style={styles.label}>Voice</Text>
        <Text style={styles.value} numberOfLines={1}>
          {currentLabel} {open ? '▴' : '▾'}
        </Text>
      </Pressable>
      {open && view.searchable ? (
        <TextInput
          style={styles.search}
          value={query}
          onChangeText={setQuery}
          placeholder={`Search ${voices.length} voices`}
          placeholderTextColor={styles.searchPlaceholder.color}
          accessibilityLabel="Search voices"
          autoCapitalize="none"
          autoCorrect={false}
          clearButtonMode="while-editing"
          returnKeyType="search"
          testID="voice-search"
        />
      ) : null}
      {open ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          style={styles.list}
          nestedScrollEnabled
          accessibilityRole="radiogroup"
          accessibilityLabel="Voices"
        >
          {options.map((o) => {
            const selected = o.id === (current ? value : null);
            return (
              <Pressable
                key={o.id ?? 'default'}
                style={({ pressed }) => [
                  styles.option,
                  selected && styles.optionSelected,
                  pressed && styles.optionPressed,
                ]}
                onPress={() => choose(o.id)}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                aria-checked={selected}
                accessibilityLabel={o.label}
                accessibilityHint={mode.optionHint}
              >
                <Text style={[styles.optionText, selected && styles.optionTextSelected]}>
                  {o.label}
                </Text>
              </Pressable>
            );
          })}
          {view.noMatches ? <Text style={styles.empty}>{noVoiceMatchText(query)}</Text> : null}
          {voices.length === 0 ? (
            <Text style={styles.empty}>
              No other {languageName} voices found. Add voices in your phone&apos;s text-to-speech
              settings, then reopen this list.
            </Text>
          ) : null}
        </ScrollView>
      ) : null}
      {open && view.noveltyCount > 0 && !searching ? (
        <Pressable
          style={({ pressed }) => [styles.toggle, pressed && styles.optionPressed]}
          onPress={() => setShowNovelty(!showNovelty)}
          accessibilityRole="button"
          accessibilityLabel={noveltyToggleLabel(view.noveltyCount, showNovelty)}
          accessibilityHint="Voices that sing or whisper; too slow for a timed call"
          testID="voice-novelty-toggle"
        >
          <Text style={styles.toggleText}>
            {noveltyToggleLabel(view.noveltyCount, showNovelty)}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const getStyles = themed((t: Theme) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 12,
      gap: 12,
    },
    label: { fontSize: 16, color: t.text },
    value: { fontSize: 16, fontWeight: '600', color: t.text, flexShrink: 1 },
    list: { maxHeight: 320, borderRadius: 12, backgroundColor: t.control },
    option: { paddingVertical: 12, paddingHorizontal: 14 },
    optionSelected: { backgroundColor: t.primary },
    optionPressed: { backgroundColor: t.controlPressed },
    optionText: { fontSize: 16, color: t.text },
    optionTextSelected: { color: t.onPrimary, fontWeight: '600' },
    empty: { fontSize: 14, color: t.textMuted, padding: 14 },
    toggle: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10 },
    toggleText: { fontSize: 15, color: t.textMuted, fontWeight: '600' },
    search: {
      fontSize: 16,
      color: t.text,
      backgroundColor: t.surface,
      borderWidth: 2,
      borderColor: t.control,
      borderRadius: 10,
      paddingVertical: 8,
      paddingHorizontal: 12,
      marginBottom: 8,
    },
    searchPlaceholder: { color: t.textMuted },
  }),
);
