# Guardrr Roadmap

## Next up (priority)

- [x] **Research colorguard toss technique, then generalize toss counts.** Feedback from Niv (2026-10-22): "toss counts can be on any count ideally." Before coding, do web research on colorguard toss technique and counting conventions (how tosses are named/counted — singles, doubles, triples, quads, "5 count", etc.; where release happens relative to count 1 and "and" counts; how air time maps to the catch count; typical toss lengths; prep patterns like "5 6, 5 6 7 8"). Write findings to `docs/colorguard-research.md` with sources, infer the right model without asking Niv, and record the decisions in CHANGELOG. Then update the engine so toss counts aren't artificially limited (any count the phrase allows; resolves the "1"-count question below) and adjust tests.

- [x] 1. Scaffold Expo TS app, README with the premise, ROADMAP.md, CHANGELOG.md, Jest + ESLint + Prettier configured, CI workflow (`.github/workflows/ci.yml` running typecheck + tests).
- [x] 2. Engine: count/phrase model (bpm → ms per count, phrase position, count 1 detection) + tests.
- [x] 3. Engine: announcement scheduling (lead counts before release) + random toss-count picker (range, no-repeat option, seedable) + tests.
- [x] 4. Drift-correcting scheduler/clock + tests with fake timers.
- [x] 5. Metronome audio playback with accent on count 1; start/stop button.
- [x] 6. TTS announcement of the called count wired to the engine.
- [x] 7. Settings UI: BPM (stepper + tap tempo), phrase length, lead counts, toss range.
- [x] 8. Big visual display: current count, called toss count, "release"/"catch" cues.
- [x] 9. Persist settings (AsyncStorage).
- [x] 10. Practice presets (e.g. "Standard 16", "Quick 8"), session stats (tosses called, history).
- [x] 11. Polish: haptics on count 1, keep-awake during practice, dark theme, app icon/splash, accessibility.
  - [x] Haptics on every release (count 1), toggle in Settings → Sound.
  - [x] Keep the screen awake while practicing.
  - [x] Dark theme following the system appearance (WCAG AA contrast tested).
  - [x] App icon and splash screen (generated flag-and-toss artwork, `scripts/generate-icons.js`).
  - [x] Accessibility pass: one screen-reader label for the display, Start/Stop announcements (no per-count narration over the TTS call), headers, larger-text layout. Reduce-motion: nothing animates yet, so nothing to reduce.
- [ ] 12. Later ideas: voice choice/rate, count-in, custom prep patterns, background audio, recorded voice option.
  - [x] Count-in: 4 counts, 8 counts (default) or a full phrase before the first toss; never shorter than the lead counts.
  - [x] Voice rate: Slow / Normal / Fast (default, the old fixed 1.1) / Faster, plus a Test voice button.
  - [x] Voice choice: picker of the phone's offline English voices (calls are English words), phone's region and enhanced voices first, tap to preview.
  - [x] Custom prep patterns: the spoken count-off can be the prep "5 6, 5 6 7 8", a straight
        "1 2 3 4 5 6 7 8" or a quick "5 6 7 8" (Settings → Phrase → "Count it as").
  - [x] Prep patterns beyond the count-off: a spoken "ready, and" on the two counts just before
        the call (Settings → Phrase → "Count it as" → "Ready, and").
  - [x] Custom count-off words (a word list the performer types, e.g. a captain's own cue) —
        Settings → Phrase → "Count it as" → "Your words", spoken one per count just before the call.
  - [ ] Background audio (keep the metronome going with the screen locked). Researched
        ([docs/background-audio.md](docs/background-audio.md)): Android pauses JS timers in the
        background, so it needs clicks _and_ calls on a native audio clock (react-native-audio-api
        plus recorded calls). Until then practice stops cleanly when the app leaves the screen.
  - [x] Stop practice when the app goes to the background (lock button, app switch) instead of
        resuming mid-phrase with the time away counted; a note on the practice page says why.
  - [ ] Recorded voice option.

- [x] **Niv's feedback 2026-11-05:** front camera on by default behind the practice display, with a
      flip button (top right) for the back camera; move stats, History, presets and settings to a second
      page you swipe to; default to **Quads 155** (155 BPM, calls 3, 3&, 4, 4&, 5).
- [ ] Camera: check on device that the preview doesn't add audio/haptic latency or drain the
      battery too fast in a long session; consider a "dim display" option.
- [ ] Camera: optional recording of a session (needs microphone permission decision, storage).
- [x] Practice page: page dots / a swipe hint the first time the app opens.

## Discovered along the way

- [x] Morning check: typecheck, lint, unit tests, iOS/Android/web bundles and a headless web smoke test, every morning (GitHub workflow + scheduled task that notifies on failure).
- [x] Display: the 16-dot phrase strip wrapped onto a second line on a 390-pt-wide phone — dots now shrink to fit, long phrases split into even rows (`phraseStripLayout`).
- [ ] Morning check on real platforms: Maestro flows on an Android emulator in CI (free), and iOS simulator later (needs macOS runners).
- [ ] Extend the smoke test as features land (e.g. count-in options). Hand-picked calls, call shortcuts, History editing, custom presets, the voice list (novelty row, search), dropped calls more often (note, History mark) and toss sets (History mark, kept with a preset too, rest between sets, a round of sets, a round in History, rounds counted in History) the streak goal columns in Share, Resume after a plain Stop, Show my streak, Resumed in History, the time away, held / joined count-off words and the build-up kept with a preset: done.

- [x] Validate that a called toss count fits inside the phrase (e.g. a 7-count toss in an 8-count phrase is fine; in a 4-count phrase it isn't).
- [ ] Decide whether TTS lead time needs compensation for speech-engine latency (measure on device).
- [x] Engine support for settings warnings (`settingsWarnings`): call spoken before the current toss is caught, calls dropped for not fitting, no-repeat with one call. Settings UI (#7) must display them.
- [x] "1"-count semantics: decided from research — a "1" is a pop toss caught on the "and" of 1 (see `docs/colorguard-research.md`).
- [x] Settings UI: toggle for "and" calls and a toss range up to the phrase length (engine supports both).
- [x] Audio (#5) should tick with `ticksPerCount: 2` so "and" catches get a cue; consider an optional quieter "and" click. (Engine/audio support `andClicks`; needs a toggle in #7.)
- [x] Settings UI: toggles for the count-1 accent and the quiet "and" click (`CueOptions`).
- [ ] Measure click latency on device; if expo-audio player start jitter is audible, move clicks to react-native-audio-api with lookahead scheduling (the scheduler already supports `lookaheadMs`).
- [x] Optional preset mapping rotation names (single/double/triple/quad) to count calls —
      Settings → Calls → **Say calls as: Rotations**, a stepper per name, "Use these calls".
- [ ] Rotation names: check on device that "single", "double", "triple", "quad" are clear and
      quick enough at 155 BPM (two syllables vs. one for "four"), and whether "quad" needs to be
      said "quads" as some guards call it.
- [x] Rotation names: save the map with a custom preset (a quad's count changes with the tempo) —
      a preset saved with **Say calls as: Rotations** keeps the names and brings them back;
      "Save rotation names to …" when the map moves.
- [x] Rotation names: optionally "fives" / "sixes" for rifle and sabre — Settings → Calls →
      Rotations → **Fives & sixes** adds two names after the quad, with a warning when "fives"
      would be called next to a spoken "five".
- [ ] Fives & sixes: check on device that "fives" and "sixes" are told apart from "five" / "six"
      at 155 BPM even with the warning heeded, and whether rifle lines want "quints" instead.
- [ ] Presets with names: check on device whether applying a preset _without_ names should switch
      back to counts (today it leaves how calls are said alone), and whether built-in presets
      like Quads 155 should carry a suggested map.
- [x] History / stats name calls by rotation too ("Triple ✗", "Dropped most: Double") with
      "Say calls as: Rotations"; a call's detail keeps the count ("Double (2 and)").
- [x] Rotation names in the History CSV export — with "Say calls as: Rotations", Share adds
      **Calls by name** / **Drops by name** columns after the unchanged count columns.
- [x] Settings UI: hand-pick a non-contiguous set of calls (e.g. only 3, 5 and 7) — call chips in Settings → Calls.
- [x] Apply phrase/call settings changes while practicing at the next phrase boundary instead of requiring Stop → Start (`LiveCueTimeline`; sounds and voice speed apply at once).
- [ ] Settings UI: a real BPM slider if the stepper + tap tempo isn't enough (needs `@react-native-community/slider`, a native module).
- [x] UI component tests (`@testing-library/react-native`): practice display, call picker, page
      dots, settings controls (stepper, segments, switch) and the preset picker's save / rename /
      update / delete-undo / move flows.
- [x] Component tests: SessionStatsCard (totals, tally, latest, call detail) and
      SessionHistoryCard (filters, share, trends, call detail, delete/undo, clear all).
- [x] Component tests: VoicePicker, AppearanceSettings, CountOffWordsField.
- [x] Component tests for SettingsPanel (tempo, phrase, count-off, rotation names, call buzz,
      previews locked while practicing, live note, warnings).
- [x] App-level component flows (Start/Stop with fake timers and mocked audio/speech).
  - [x] `usePracticeSession` flows: Start → count-in → call → release, Drop, Stop, Resume vs
        Start, Show the "and" applied mid-session (clicks, voice, haptics, keep-awake mocked).
  - [x] The whole `App` (`__tests__/App.test.tsx`): Start → call → Stop saving History (storage
        and screen), a second session, leaving the screen (stop, saved, Resume = same entry) and a
        preset applied from the settings page.
  - [x] App tests: Drop and the History card after Stop, the swipe-hint retiring on the first
        visit to settings, and Start changes now.
- [ ] Accessibility: the Segmented and preset "radio" chips pass `selected` (plus `aria-checked`);
      check on device whether TalkBack reads them as "selected" or wants `checked` for radios.
- [x] Display: a larger count for propping the phone up across the floor — Settings → Appearance →
      Practice display → **Big** (count sized to the screen, about 2×; bigger cues and phrase dots).
      Settings already live on the second page, so no separate "practice mode" was needed.
- [ ] Big display: check on device how far away it actually reads (gym lighting, camera behind it),
      and whether performers want the Toss/Next row hidden or the camera off in Big.
- [x] Big display: in landscape (phone on its side) the count is capped by the height; consider a
      side-by-side layout (count left, cues right) if performers prop the phone sideways — the
      app now turns, and in landscape the practice page goes side by side (count | cues, buttons
      in a column), Normal and Big (`practiceLayout`, `displayMetrics`).
- [x] Landscape: clear the notch / Dynamic Island on both sides — the app now reads the phone's
      safe-area insets (`react-native-safe-area-context`) and every margin is at least the old
      fixed one plus whatever the inset needs (`pageMargins`), upright and on its side.
- [ ] Safe area on device: check the island/indicator insets come through on a real iPhone (and
      an Android phone with a camera cutout and gesture bar), that the camera preview turns with
      the phone, and that the pager lands on the right page after turning while on settings.
- [x] Landscape: an option to stop the screen turning by itself while the phone is jostled during
      a toss — Settings → Appearance → **Hold the screen while practicing**: Start holds the screen
      the way it is (upright or on its side, same edge down), Stop lets it turn
      (`practiceScreenLock`, expo-screen-orientation).
- [ ] Hold the screen on device: check the lock lands before the first bump (it's applied right
      after Start), that Stop really lets the phone turn again on both platforms, and whether
      performers want it on by default.
- [ ] Hold the screen on iPad: iPadOS ignores orientation locks while the app can multitask
      (split view); `requiresFullScreen` would allow it but gives up split view — decide if anyone
      practices with an iPad.
- [x] Display: show the "and" ticks too — Settings → Appearance → **Show the "and"**: an "&"
      lights up beside the count on every "and", the countdown goes in halves ("1½ to catch").
- [ ] Show the "and": check on device that re-rendering twice per count at 155 BPM doesn't make
      the clicks or the call stutter on older Android phones (the camera preview runs too).
- [x] Show the "and": light the "and" in the phrase strip too — the current dot turns into a ring
      (a hole in the display's color) on its "and", solid again on the next count.
- [ ] Strip ring: check on device that the ring reads from a distance at the smallest strip size
      (32-count phrases on a narrow phone); if not, also shrink the current dot on the "and".
- [ ] Saved settings: migrate by `version` if the stored shape ever changes (v1 today; unknown fields are ignored).
- [x] Save past sessions (date, tosses, duration, tally) so stats survive Stop → Start and app restarts; a simple history list (History card).
- [x] User-saved custom presets ("save current settings as…") — Presets → Save as preset…, delete with Undo, up to 12.
- [x] Optional light haptic on the catch count (Settings → Sound → "Light tap on the catch").
- [x] Optional haptic on the call too (for performers who can't hear the voice) — Settings → Sound →
      "Double buzz with the call" (system warning pattern, so it never feels like the release or catch).
- [ ] Call buzz: check on device that the double pulse is distinct from the release buzz on both
      iPhone and Android, and that it doesn't land late at 155 BPM.
- [x] Call buzz: an option to buzz the call's number (e.g. 5 short pulses for a 5) if glancing at
      the screen mid-toss is too hard — Settings → Sound → Call buzz → "Buzz the number"; an "and"
      call adds a lighter tap after a pause; calls that can't be tapped out in time keep the double buzz.
- [ ] Buzz the number: check on device that 120–200 ms pulses can be counted by feel (phone in a
      pocket or on the floor), and whether the Android motor needs wider gaps than the iPhone's.
- [x] Buzz the number: optionally group long calls (e.g. 7 = 4 + 3 taps) if counting more than
      five taps mid-toss is hard — Call buzz → "Taps in fours" (calls up to 12 tap out).
- [x] Call buzz: a "Feel a 5" button in Settings to try the taps without starting a session.
- [ ] Taps in fours: check on device that "4 and" (four taps, pause, light tap) and "5" (four
      taps, pause, one tap) feel different enough; if not, give the "and" tap a longer pause.
- [x] Feel a 5: let the performer pick which call to feel — "Call to feel" chips under the
      call buzz style (tap plays it; default stays the longest one that taps out).
- [ ] "Ready, and": check on device that the TTS "and" isn't clipped or swallowed at 155 BPM
      (one short word per count); if it is, try "ready… and" as one utterance.
- [x] Calls: quick All / Odd / Even shortcuts above the call chips (no "Clear": a session needs at least one call).
- [x] Calls: reword the "Picked by hand" note per shortcut ("Odd counts only." / "Even counts only.").
- [x] In-app theme override (System / Light / Dark) — Settings → Appearance; saved, System still
      follows the phone live.
- [x] Launch: hold the splash screen until the saved settings are read (at most 2 s), so a saved
      Dark/Light or tempo doesn't flash the defaults first.
- [ ] Appearance: native pieces (switch tracks, keyboard, alerts) still follow the phone; consider
      `Appearance.setColorScheme` on iOS if that looks off (on Android it can restart the activity).
- [ ] iOS: dark and tinted app-icon variants (iOS 18+); today the one icon is used everywhere.
- [ ] Accessibility on device: check VoiceOver/TalkBack announcements don't collide with the spoken call when Start is pressed close to a call, and whether a screen-reader user would want an option to hear the phase changes too.
- [ ] Respect reduce-motion once anything animates (e.g. the "and"-tick flash idea above).
- [x] Count-in: optionally speak the count-off ("5 6, 5 6 7 8") over the count-in clicks instead of clicks alone.
- [ ] Count-off: check on device that the TTS words land on the clicks at fast tempos (speech-engine
      latency); if they lag, pre-roll each word by the measured latency or use recorded count words.
- [x] Warn in Settings when a call can't be said before the release (high tempo, 1–2 lead
      counts, slow voice): estimated from syllables and the voice speed, with the lead counts or
      voice speed that would fit (`callTooLongWarning`).
- [ ] Spoken-call warning: time real calls on device ("three and", "seven and", "triple" at each
      speed) and tune `MS_PER_SYLLABLE` (250 ms at 1.0 today), adding the engine's start-up delay
      once measured.
- [x] Stats: let the performer mark drops (e.g. a big "Drop" button) to track a catch rate, not just calls made.
- [x] Drop button: a grace period for drops marked just after the next release — for 2 counts after a
      release (until that toss is caught) Drop marks the toss before it; the button says which ("toss 3 · 5").
- [ ] Drop grace period: check on device that 2 counts is the right length (Quick 8 with a 7 leaves
      one count between the catch and the next release).
- [x] Save drops with past sessions, to show the catch rate per call over time (History → "Dropped most").
- [x] Catch streaks: tosses caught in a row since the last drop — "Streak 7 · best 12" in the
      stats card, and History's best streak with its date ("Best streak: 9 in a row · Dec 12"),
      following the filters (a session narrowed to one of its drills has no streak shown).
- [x] Streak on the practice page without a goal: Settings → Goal → **Show my streak while
      practicing** (shown while the goal is Off) puts "7 in a row" / "2 in a row · best 9" in the
      goal line above Stop and Drop (`streakLine`); off by default.
- [ ] Streaks on device: check whether "Show my streak" should be on by default, and whether the
      toss in the air at "Start changes now" should break the streak rather than count as caught.
- [x] Streak goals: 3, 5, 10 or 20 caught in a row (Settings → Goal), counted on the practice page,
      spoken when reached ("ten in a row"), with an optional stop and Keep going.
- [ ] Streak goals on device: check that two counts is long enough to tap Drop before the goal is
      said or practice stops, that "ten in a row" isn't mistaken for a call, and whether the goal
      line reads from a distance (it's 17 pt, also with the Big display).
- [x] Streak goals: kept with a preset of your own (**Keep the goal too**, or **Keep goal** on one
      saved earlier; "no goal" can be kept for a warm-up), and shown in History ("✓ 10 in a row",
      "Streak goal reached in 2 of 3 sessions").
- [ ] Goals per drill on device: check whether a preset _without_ a goal should turn the goal off
      (today it leaves it alone, like the sounds), and whether a goal changed mid-session should
      be kept per part of a mixed session.
- [x] History share: **Best streak**, **Streak goal** and **Goal reached** columns (after Round,
      before Part; left out when no session needs them).
- [ ] History share on device: check with a coach whether the CSV is getting too wide to read on a
      phone (up to 21 columns with everything on), and whether a "short" export is wanted.
- [x] Practice the weak spots: **Call the ones I drop more often** (Settings → Calls) — up to 3×
      as often, from the drops marked around this tempo in the last 10 sessions and the running
      one; a note names the calls (`callFocus.ts`).
- [ ] Dropped calls more often on device: check that up to 3× feels right (enough practice on the
      weak call without guessing it), and whether it should be kept with a preset, like the goal.
- [x] Dropped calls more often: with it on, a session's catch rate reads lower (more of the hard
      calls) — History marks those sessions ("Drops called more", "Dropped calls more often in 2
      of 4 sessions", in a call's detail too) and Share adds a column for them.
- [ ] Marked sessions on device: check whether a History chip to show or hide them is wanted, or
      whether the trend should leave them out.
- [x] Toss sets: Settings → Goal → Tosses in a set (10, 20, 30, 50). Practice counts through the
      set ("Toss 7 of 20"), plays the last toss's phrase to its end, then stops by itself (no call
      for a toss past the set) and says "done"; the setting says how long a set takes.
- [ ] Toss sets on device: check that "done" is heard clearly right after the last click.
- [x] Rest between sets: Settings → Goal → Rest between sets (0:30, 1:00, 1:30, 2:00). After a
      finished set the note counts down ("Next set in 0:42"), the voice says "next set" ten
      seconds before, and the next set starts by itself (count-in, new History session); "Stay
      stopped" turns it off, Start begins early, leaving the screen drops it (`setRest.ts`).
- [ ] Rest on device: check that "next set" ten seconds before is enough to pick the flag up.
- [x] Number of sets: Settings → Goal → **Sets** (No end, 2–5), once a rest is on. The practice
      line reads "Set 2 of 3: 20 tosses" / "Toss 7 of 20 · Set 2 of 3", the break's note "Set 1
      of 3 done: …"; after the last set there's no rest, the voice says "all sets done" and the
      note adds the round up ("All 3 sets done: 60 tosses, 55 caught (6:30 practicing)").
      Start during a break keeps the round; Stay stopped, Stop or a fresh Start begin a new one
      (`setRounds.ts`).
- [ ] Rounds on device: check "all sets done" is told apart from a set's "done".
- [x] Rounds with presets: **Keep the goal too** keeps the rest and the number of sets with the
      set ("Goal: 3 sets of 20, 1:00 rests"); only with a set, the number only with a rest, and
      older presets leave the rest alone (`PresetRound` in `presetGoal.ts`).
- [x] Rounds in History: each session of a round keeps its place ("✓ Set 2 of 3", "Set 2 of 3:
      12 of 20" when stopped early; "set 2 of 3, 20 tosses, finished" for screen readers).
- [x] Rounds in History, added up: the totals say "All sets done in 1 of 2 rounds" (a round is
      told by its sets following on: same number of sets, same set length, the next set), and
      Share adds a **Round** column ("2 of 3") when a session was played in one
      (`historyRounds` in `history.ts`).
- [ ] Rounds in History on device: check whether a coach wants the sets of one round shown as
      one row (folded, with the round's totals) rather than a row per set.
- [x] Toss sets in History: a session practiced as a set reads "✓ Set of 20" (or "Set: 12 of
      20" when stopped early), the totals say "Set finished in 2 of 3 sessions", and Share adds
      **Set** / **Set finished** columns.
- [x] Toss sets: keep the set with a preset (like the streak goal) — **Keep the goal too** keeps
      the whole Goal section (streak goal and set, "Goal: 10 in a row, then stop · set of 20");
      offered once a set is on, "Save goal to …" when the set moves.
- [ ] Sets with presets on device: check whether one switch for both is right, or whether
      performers want the set kept without the streak goal (and the other way round).
- [ ] Sets in History on device: check whether a filter for full sets only is wanted (to compare
      catch rates set against set), and whether an early-stopped set should read differently
      when the app left the screen rather than Stop being pressed.
- [x] History: deleting one drill of a mixed session no longer leaves the whole session's best
      streak on what's left.
- [x] Stopped note (left the screen, goal reached) on its side or with the Big display: it covered
      the camera button and pushed the settings link off the screen; it now takes the display's place.
- [x] Big display on a short phone (375 × 667): the card ran under the title and the camera button.
- [x] Voice picker: Apple's novelty voices ("Bubbles", "Zarvox", "Bad News" …) tucked behind a
      "Show N novelty voices" row (the chosen voice always stays listed), and a search field once
      a phone has more than 8 English voices (`voiceListView`).
- [ ] Voice picker on device: check the real iOS identifiers of the novelty voices match
      (`com.apple.speech.synthesis.voice.*`), whether any Android engine ships novelty voices, and
      whether 8 is the right point for the search field.
- [x] Localized calls — Settings → Voice → **Calls in**: English (default), Español, Français,
      Deutsch, Nederlands. Calls, the count-off and "ready, and" in that language, by its voices;
      rotation names and your own words as written (`callWords.ts`).
- [ ] Calls in other languages on device: check each phone's Spanish/French/German/Dutch voices
      say "dos y", "quatre et", "drei und", "twee en" clearly at 155 BPM, and whether guards that
      count in those languages say the "and" at all (or "y" vs. "e" in Portuguese, if asked).
- [x] Calls in Italian and Portuguese — Settings → Voice → Calls in → **Italiano** ("tre e",
      "ventitré") or **Português** (Brazilian forms, "dois e", "vinte e um"; pt-BR voice by default).
- [ ] Calls in Italian / Portuguese on device: check the voices say "tre e" / "dois e" cleanly at
      155 BPM, and whether guards in Portugal want the European forms ("dezasseis").
- [ ] More call languages if guards ask (Japanese); rotation names in the language ("doble",
      "triple") if guards use them.
- [x] History: delete one session / clear all (Edit → Delete per session, "Clear all history" with an inline confirm; Undo after every delete).
- [x] History: catch-rate trend per call over time — bars for each call dropped most, last 10 sessions,
      "67% → 90% ↑ better"; follows the History filter.
- [x] History trend: a per-call detail view — tap a call's trend row for every session it came up in
      (date, drill, "2 of 4", 50%), right under the row; follows the filters.
- [x] Call detail: open it from "Dropped most" too — calls without a trend yet (one session)
      open right under that line.
- [x] Call detail: open it from the session stats ("Last session") as well — tap a call's row
      (underlined when it has saved sessions); lists every session across all of History.
- [ ] Accessibility on device: check VoiceOver/TalkBack can focus each call inside the
      "Dropped most" line separately (nested tappable text).
- [x] History: export/share sessions (CSV) for a coach — History → Share (share sheet; a .csv download on the web).
- [ ] History: swipe a row to delete (today: Edit → ✕), if Edit mode feels slow on device.
- [x] History: filter by tempo / phrase length — a second row of chips ("120 BPM", "155 BPM · 8"),
      shown when the sessions left span two or more tempos; saved across restarts.
- [ ] History filters: if two chip rows feel busy on device, fold them into one "Filter" menu.
- [x] Accessibility (web): radio/checkbox chips expose `aria-checked` (RN Web ignores `accessibilityState`).
- [x] Custom presets: rename, and "update preset with current settings" (also "Save N BPM to …").
- [x] Custom presets: reorder — Move earlier / Move later on a selected preset of your own.
- [ ] Custom presets: drag to reorder, if Move earlier / later feels slow with many presets.
- [x] Page dots: tap to switch pages.
- [x] Page dots: no longer under the iOS home indicator — they sit on top of its inset, with the
      buttons above them (`pageMargins`).
- [x] Custom presets: optionally include sound options — **Keep the sounds too** when saving keeps
      the accent, the "and" clicks and the count-off (pattern and own words); "Save sounds to …"
      when they change. The voice and haptics stay personal.
- [ ] Presets with sounds: check on device whether performers also want the voice speed kept per
      drill (e.g. Faster for Quads 155), and whether applying a preset _without_ sounds should
      leave them as they are (today) or reset them to the defaults.
- [x] Show which preset a History session used (the preset's name at save time, under each session's date).
- [x] History: a session whose tempo, phrase length or preset changed mid-practice keeps each
      drill as a part (up to 12); rows read "140 BPM → Quads 155", and the preset/tempo filters,
      trend, call detail and Share count only the matching part.
- [x] History parts: Share writes one CSV row per drill of a mixed session (same date and time,
      that drill's BPM, preset and counts, "1 of 2" in a last **Part** column); exports without a
      mixed session are unchanged.
- [ ] History share: check with a coach whether the Part rows are easy to pivot, or whether a
      session-total row should be kept as well.
- [x] History parts: Edit → Delete under a filter deletes only the part the row shows ("Deleted
      Quads 155 · 155 BPM from Today …", Undo); the rest of the session stays, and a late re-save
      (a Drop after Stop) stays without the deleted part.
- [ ] Delete a part on device: check the "Filtered: ✕ … deletes only the part shown" note is
      noticed.
- [x] History: under a filter, Edit offers **Delete these N** beside "Clear all history" — asks
      first ("Delete the 2 sessions shown? 140 BPM · 16 counts — mixed sessions keep their other
      parts."), deletes the shown sessions and only the shown part of a mixed one, one Undo.
- [x] Delete these N: two red links under a filter ("Delete these N", "Clear all history") could
      be confused — under a filter only "Delete these N" shows, with "To clear all history, take
      the filter off." in place of Clear all.
- [x] History parts: nudging the tempo a few BPM at a time added a chip per step — tempos of one
      phrase length within 4 BPM of a chip's slowest share it ("152–155 BPM"), and a session
      nudged inside that span stays whole under its chip; a saved filter follows its tempo.
- [ ] Tempo groups on device: check 4 BPM is the right span (tap tempo jitter vs. a real step
      from 150 to 155 that a performer wants kept apart).
- [x] Live changes: choose a voice while practicing — the list stays open during practice and
      picks without a sample; the next call is spoken with the new voice.
- [x] Live changes: optional "apply now" — **Start changes now** under the live note restarts the
      phrase with a fresh count-in (same session), shown only while that's sooner than waiting.
- [ ] Start changes now: check on device that the restart sounds clean (the old call or count-off
      cut off mid-word) and whether the toss in the air should be marked somehow in the stats.
- [ ] Voice mid-practice: check on device that switching voices between calls doesn't add a delay
      to the next call (some engines load a voice on first use).
- [x] History: changing the tempo or preset after Stop no longer relabels the finished session.
- [ ] History share: check on device what Messages/Mail/Notes do with the CSV text; if a coach
      needs a real attachment, share a .csv file instead (needs `expo-sharing` + `expo-file-system`).
- [x] History: filter by preset (e.g. catch rate on Quads 155 only) — chips above the totals;
      Share sends only the filtered sessions.
- [x] History: remember the chosen filter across app restarts.
- [x] Smoke test: the live-change check ("changes start with toss 2") was flaky — it read the note
      before the re-render after the tap (not a timing problem in the app); it now waits for it.
- [x] Stats: "called most" wrapped onto two lines when calls tied ("4, 4 and") — short labels, "+N" past two.
- [x] Screenshots: the "in the air" shots (34, 37) timed out about one run in three; they now
      freeze the page clock after the release and step it until the countdown shows.
- [x] Smoke test: the catch-rate trend check failed about one run in seven (when the random dropped
      call was a 2, the same call as an older test session); it now isolates the dropped call.
- [ ] Your words: check on device that short words ("it", "and") aren't swallowed at fast tempos.
- [x] Your words: two words on one count — "+" joins them ("and+a" is spoken "and a").
- [x] Your words: let a custom cue start earlier than the counts just before the call — a lone
      "-" holds a count ("ready - - set" starts four counts before the call); holds count toward
      fitting, and the note names them ("count 10 held").
- [ ] Held / joined words on device: check "and a" fits in one count at 155 BPM, and whether
      performers want a hold that keeps a word ringing instead of a plain click.
- [x] Unit tests: the History date test failed in US time zones (Nov 1, when clocks fall back, is
      25 hours long); it now builds "yesterday" from the local date.
- [x] Left the screen: a "Resume" button that continues the same session (same stats, a fresh
      count-in) — "Resume · toss 8" in the note for 30 minutes; one History entry, time away not counted.
- [ ] Resume: check on device that 30 minutes is the right window (a water break vs. the end of a
      rehearsal block).
- [x] Resume after a plain Stop: for 2 minutes after Stop (with a toss made) the note offers
      "Resume · toss N" in the same session, then goes away; screen readers hear the offer too
      (`STOP_RESUME_WINDOW_MS`, `stopResumeNote`).
- [ ] Resume after Stop on device: check 2 minutes is enough to undo a mis-tap and pick the flag
      back up, and that the note in place of the goal line for those 2 minutes doesn't get in the way.
- [x] Resume: a session resumed with different settings keeps each drill as its own part (see
      History parts above), instead of being saved with the last tempo/phrase.
- [x] Resume: show "resumed" in History — a resumed session's row reads "Resumed" ("Resumed 2×")
      under the drill, screen readers hear "resumed once", and the shared CSV gets a "Resumed"
      column when a session in it was resumed (Start changes now isn't counted).
- [x] Resumed in History: the time away — a resumed row reads "Resumed · 4 min away" (all breaks
      added up, Stop or leaving the screen to Resume, wall-clock so a locked phone counts), screen
      readers hear "resumed once, 4 minutes away", and Share adds a "Minutes away" column.
- [ ] Time away on device: check whether a coach wants each run's time (or each break) listed
      separately rather than the total, and whether the time away belongs in the totals line.
- [x] Build up to tempo over a round — Settings → Goal → Sets → **Build up to tempo** (+3 / +5 /
      +10 BPM): each set of the round faster than the last, the last set at the saved tempo
      (140, 145, 150, 155); History keeps each set's tempo, the saved tempo never moves.
- [x] Build up with presets: a preset kept with its goal keeps the step with its round ("4 sets of
      20, 1:00 rests, +5 BPM each"), 0 to turn it off; older presets leave the step alone.
- [x] Build up in the break: "Next set in 0:42 at 145 BPM" on the practice page, and the voice says
      "next set, 145" ten seconds before.
- [ ] Build up on device: check whether +3/+5/+10 are the right steps, and that "next set, 145" is
      quick enough to follow in the break (or whether the number alone is better).
- [ ] Build up without a round: a step every N tosses within one long run (needs re-tempo at a
      phrase boundary, which the session can already do smoothly), if performers ask.
- [ ] Left the screen: check on device that a short trip to Control Center / a notification
      banner doesn't stop practice (iOS reports `inactive`, not `background`), and what Android
      reports for the notification shade.
