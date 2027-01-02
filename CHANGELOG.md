# Changelog

## 2027-01-02

### Added

- **Presets keep the build-up to tempo.** A preset saved with **Keep the goal too** now keeps
  Settings → Goal → Sets → Build up to tempo with its round: the goal line reads "Goal: 4 sets of
  20, 1:00 rests, +5 BPM each", applying the preset sets the step (Off too), and changing the step
  offers "Save goal to …". "Keep goal: …" on a preset already saved keeps it as well.
- **The break names the next set's tempo.** In a round that builds up to tempo, the note after a
  set reads "Set 1 of 4 done: … Next set in 0:38 at 145 BPM.", screen readers hear the tempo with
  the countdown, and the voice says "next set, 145" ten seconds before the set starts.
- Engine: `PresetRound.build` (presetGoal.ts) through `presetRoundOf`, `presetRoundDiffers`,
  `applyPresetRound` and `parseStoredPresetRound`; `restCountdownLabel`, `restCountdownSpoken`,
  `setRestingNote` and `restHeadsUpSpeechText` take the next set's tempo.
- 8 new unit, component and App tests (1244 total), 1 new smoke check (196); screenshots
  83-preset-build and 84-tempo-build-rest.

### Decisions

- **The step lives with the round.** It only means something in a round with rests and a number of
  sets, so that's the only time a preset keeps it; a preset whose round has no end leaves the
  step as it is, like the hidden number of sets without a rest.
- **Presets from before today leave the step alone** (they have no `build`), so nothing changes for
  drills already saved until they're saved again; a broken stored step loses only itself.
- **Say the tempo only while building up.** A round without a build still hears just "next set";
  the tempo is added as digits, which each voice reads in its own language ("siguiente serie,
  150").

### To test on your phone

- No new native code: works in the current development build or Expo Go.
- Settings → Goal: Tosses in a set 10, Rest 0:30, Sets 3, Build up to tempo +10. Save a preset with
  Keep the goal too; the goal line should end "+10 BPM each". Set Build up to Off, apply another
  preset, then yours: +10 should be back.
- Start that round: after set 1 the note should say "… at 145 BPM" (at 155), and ten seconds
  before set 2 you should hear "next set, 145". Check the number is clear and not rushed.

## 2027-01-01

### Added

- **Build up to tempo over a round of sets.** Settings → Goal → Sets → **Build up to tempo**: Off
  (default), +3, +5 or +10 BPM. Each set of the round plays that much faster than the one before,
  and the last set is at your tempo — 4 sets of 20 at Quads 155 with +5 play at 140, 145, 150 and 155. The note lists the tempos ("Sets at 140, 145, 150 and 155 BPM: the last set is at your
  tempo."), the practice page title reads "140 → 155 BPM" until the last set, the round's time in
  the Sets note adds each set up at its own tempo, and History records each set at the tempo it
  was played at. The row shows once a number of sets is picked.
- Engine: `tempoBuild.ts` (`TEMPO_BUILD_OPTIONS`, `setTempo`, `roundTempos`, `effectiveTempoBuild`,
  `tempoBuildNote`, labels and parsing), `PracticeSettings.tempoBuild`; `setCountNote` takes a list
  of set lengths; `usePracticeSession().start(atBpm)` starts a new session at a given tempo.
- 10 new unit and App tests (1236 total), 1 new smoke check (195); screenshots 81-tempo-build and
  82-tempo-build-practice, and 75-set-count now shows the new row.

### Decisions

- **End on your tempo, don't start there.** A speed-trainer build usually aims _at_ a tempo, so the
  saved tempo is the last set's, the tempo setting never changes by itself, and a preset's tempo
  stays the tempo the drill is aimed at. Sets never go below 20 BPM (the note says so if the step
  would).
- **Only in a round.** Without a number of sets there's no last set to land on; without a rest
  each set is started by hand, where the tempo stepper already does the job.
- **Stop mid-round keeps the tempo for Resume.** After a plain Stop the title still shows that
  set's tempo (Resume continues it); Start begins a new round at the slowest set.
- **Not kept with presets yet.** A preset's Goal switch keeps the set, rest and number of sets;
  whether the build belongs there too is on the roadmap for device testing.

### To test on your phone

- No new native code: works in the current development build or Expo Go.
- Settings → Goal: Tosses in a set 10, Rest 0:30, Sets 3, Build up to tempo +10. At 155 BPM the
  title should read "135 → 155 BPM"; Start and listen for the slower clicks, then the break, then
  set 2 at 145 and set 3 at 155 ("155 BPM" in the title). History should show 135, 145 and 155.

## 2026-12-31

### Added

- **Held counts in Your words.** A lone `-` in Settings → Phrase → Count it as → Your words holds
  a count: a plain click with nothing said. That lets a cue start earlier than the counts right
  before the call — "ready - - set" says "ready" four counts before the call and "set" just before
  it. The note under the field names the held counts ("Spoken on counts 9–12, count 10 held, then
  the call.") and the count-off summary shows a hold as a dash ("ready, –, hit, it").
- **Two words on one count.** `+` joins short words said on one count: "and+a one" is two counts,
  spoken "and a", "one".
- Engine: `COUNT_OFF_REST`, `COUNT_OFF_JOIN`, `isCountOffRest` (countIn.ts); `parseCountOffWords`,
  `customCountOffNote`, `countOffSummary` and `spokenCountOffWord` handle both.
- 8 new unit, component and session tests (1225 total), 3 new smoke checks (194); screenshot
  29-count-off-your-words now shows "ready - hit it" with count 10 held.

### Decisions

- **A dash, not a new chip.** Typing `-` is the quickest way to say "nothing here" on a phone
  keyboard, and an auto-replaced en or em dash counts too (so does `_`). A hyphen _inside_ a word
  ("go-go") still stays part of the word.
- **Holds before the first word are dropped.** They'd only be silent clicks that take up count-in
  room; holds after a word (even the last one, to leave a quiet count before the call) are kept.
- **Holds count toward fitting.** "go - -" with only two counts before the call is flagged like
  too many words ("3 counts with the holds but only 2 …") — all of the cue or none, as before.
- **`+` instead of trusting the hyphen.** Some voices read "and-a" as one odd word; "and+a" is
  always said as two words. Saved words from before today are unchanged.

### To test on your phone

- No new native code: works in the current development build or Expo Go.
- Settings → Phrase → Count it as → Your words: type `ready - - set`, Start, and listen for
  "ready", two plain clicks, "set", then the call. Then try `and+a one` at 155 BPM and check "and
  a" fits in one count.

## 2026-12-30

### Added

- **Resumed sessions say how long the break was.** A resumed History row now reads "Resumed · 4
  min away" ("Resumed 2× · 9 min away" for all breaks added up), and screen readers hear "resumed
  once, 4 minutes away". The time runs from Stop (or leaving the screen) to Resume, so the
  count-in after Resume is practice, not time away.
- **Share: a Minutes away column.** When a resumed session in the export knows its time away, the
  History CSV gets "Minutes away" right after "Resumed" (to a tenth, like Minutes; repeated on
  each part row of a mixed session).
- Engine: `SessionStats.awayMs` (added by `resumeStats(stats, { awayMs })`), `SessionRecord.awayMs`,
  `formatAway` / `formatAwaySpoken` (stats.ts), `sessionResumedLabel` / `sessionResumedSpoken`
  take the time away, `csvUsesAway` and `HISTORY_CSV_AWAY_HEADER` (historyExport.ts).
- 15 new unit, component and hook tests (1217 total); the smoke check for resumed rows now reads
  the time away (191 checks); screenshot 80-history-resumed shows "Resumed · 4 s away".

### Decisions

- **Wall-clock time, not the metronome's clock.** Practice time uses `performance.now()`, which
  can stand still while a phone sleeps; the break uses `Date.now()` so a locked phone's nap
  counts. A negative or unreadable break (the phone's clock changed) is left out rather than
  guessed.
- **One total, not each break.** Same reasoning as yesterday's count: the row stays one line. Per-run
  times stay on the roadmap until a coach asks.
- **Only for a real Resume.** Start changes now never stopped, so it adds nothing. Sessions
  resumed before today have no time away and read "Resumed" as before; their CSV cell is empty.
- Other re-rendered screenshots only differed in camera-feed and clock pixels and weren't committed.

### To test on your phone

- No new native code: works in the current development build or Expo Go.
- Start, make a toss, Stop, wait about a minute, tap **Resume · toss 2**, make a toss, Stop. On
  the settings page History's newest row should read "Resumed · 1 min away". Also try locking the
  phone mid-practice for a few minutes, then Resume: the break should include the time locked.
  Share should add a "Minutes away" column.

## 2026-12-29

### Added

- **Resumed sessions say so in History.** A session resumed after Stop or after leaving the
  screen is one History entry for two or more runs, which read as one long session. Its row now
  has a **Resumed** line under the drill ("Resumed 2×" past once), and screen readers hear
  "…, 16-count phrase, resumed once".
- **Share: a Resumed column.** When a session in the export was resumed, the History CSV gets a
  "Resumed" column (after the goal columns, before Part) with the times resumed, empty for the
  rest. A history without resumes exports exactly as before.
- Engine: `SessionStats.resumes` (counted by `resumeStats`), `SessionRecord.resumed`,
  `sessionResumedLabel` / `sessionResumedSpoken` (history.ts), `csvUsesResumes` and
  `HISTORY_CSV_RESUMED_HEADER` (historyExport.ts).
- 11 new unit, component and hook tests (1202 total), 1 new smoke check (191); new screenshot
  80-history-resumed in the README.

### Decisions

- **Start changes now isn't a Resume.** It restarts the run under new settings without ever
  stopping, so it isn't counted (it already shows as parts when the drill changed).
- **A count, not the time of each run.** The row stays one line taller at most; the run times
  can come later if coaches want them (new roadmap item).
- **Kept through History edits.** Deleting one drill of a mixed session, or a filter narrowing it,
  keeps the mark — the runs were still split.
- Stored records only gain an optional field, so older History reads as before (unreadable counts
  are dropped without the session). Other re-rendered screenshots only differed in camera-feed and
  clock pixels and weren't committed.

### To test on your phone

- No new native code: works in the current development build or Expo Go.
- Start, make a toss, Stop, tap **Resume · toss 2**, make another toss, Stop. On the settings page
  History's newest row should read "Resumed" under the drill; resume it twice and it reads
  "Resumed 2×". Share should add a Resumed column. Tap **Start changes now** mid-practice
  (change the tempo first): that session should _not_ say Resumed.

## 2026-12-28

### Added

- **Show my streak while practicing.** Without a streak goal, the practice page used to say
  nothing about catches in a row; the count was only in the stats on the settings page. Settings
  → Goal now has **Show my streak while practicing** (offered while Catches in a row is Off): the
  line above Stop and Drop reads "Streak: 0 in a row" before Start, then "7 in a row", and "2 in a
  row · best 9" after a marked drop. With a set on it shares the line ("3 in a row · Toss 7 of
  20"). Screen readers hear "Streak: 2 caught in a row, best 9".
- Engine: `streakLine`, `showStreakNote` (streakGoal.ts); a saved `showStreak` setting, off by
  default (older saved settings keep the page as it was).
- 7 new unit and app tests (1191 total), 2 new smoke checks (190); new screenshots
  78-show-streak and 79-show-streak-practice in the README.

### Decisions

- **Off by default, and only without a goal.** A goal's own line already counts the streak ("7 of
  10 in a row"), so the toggle steps aside while a goal is on (its value stays saved). Nothing is
  spoken for it: "ten in a row" stays the goal's call, so the voice keeps to calls.
- **In the goal line, not on the display card.** The line already has its place above the
  buttons (and is accounted for in the Big display's sizing), so the count and cues don't move.
- **The best run shows only once it's ahead of the current one**, so a clean session reads just
  "7 in a row".
- **Not kept with presets.** Like the "and" display, it's how a performer likes the screen, not
  part of a drill.
- Screenshots 69, 73 and 75 (Goal section with a set) were refreshed since they now show the
  toggle; other re-rendered shots only differed in camera-feed and clock pixels and weren't committed.

### To test on your phone

- No new native code: works in the current development build or Expo Go.
- Settings → Goal, Catches in a row **Off**, turn on **Show my streak while practicing**. Start:
  the line above Stop should count "1 in a row", "2 in a row"; tap Drop after a catch and the next
  one should read "1 in a row · best 2". Check it reads from where you toss (it's the same size as
  the goal line).

## 2026-12-27

### Added

- **Resume after Stop.** A Stop tapped by mistake (a flag brushing the phone, a tap meant for
  Drop) or for a quick grip fix no longer splits the session in two. For **2 minutes** after
  Stop, once a toss was made, the practice page reads "Stopped after 7 tosses (2:15), saved in
  History. Resume within 2 minutes keeps counting this session; Start begins a new one." with a
  **Resume · toss 8** button. Resume plays a fresh count-in and keeps counting the same History
  entry (a set or a round goes on where it was); the note goes away with the offer, and Start
  still begins a new session at once.
- Screen readers hear the offer with the Stop: "Stopped. 7 tosses in 2 minutes 5 seconds. Resume
  is offered for 2 minutes, at toss 8."
- Engine: `STOP_RESUME_WINDOW_MS`, `resumeWindowMs`, `stopResumeNote`; `canResume` takes the window
  to check (interruption.ts); `practiceStoppedAnnouncement` takes an optional window.
- 8 new unit and component tests (1183 total), new smoke checks (188 in all); new screenshot
  77-stopped-resume in the README.

### Decisions

- **2 minutes, not the 30 after leaving the screen.** Stop is usually meant, so the offer is
  short enough not to hang around after every drill, but long enough to undo a mis-tap and pick
  the flag up. Coming back to the app after the window takes the note away too.
- **No note when nothing was tossed** (Stop during the count-in): Start is the same thing.
- **The note takes the goal line's place** (or the display's, on its side or with the Big
  display) like the other stop notes, for those 2 minutes only.
- Today's screenshot run also re-rendered other shots with only camera-feed and clock pixels
  changed; those weren't committed.

### To test on your phone

- No new native code: works in the current development build or Expo Go.
- Start, let one toss go, tap Stop: the note and **Resume · toss 2** should show. Tap Resume
  within 2 minutes, toss once more, Stop: History should show one session with 2 tosses. Wait
  past 2 minutes after a Stop and the note should go away by itself.

## 2026-12-26

### Added

- **Streaks and goals in Share.** History → Share now gives a coach each session's **Best
  streak** (its longest run of catches in a row) and, when a streak goal was on, the **Streak
  goal** ("10") and whether it was reached (**Goal reached**: "yes" / "no") — the same as the
  History row's "✓ 10 in a row". They go after Round and before Part, and are left out of an
  export where no session needs them, so a coach's existing sheet keeps its columns in place.
- Engine: `HISTORY_CSV_STREAK_HEADER`, `HISTORY_CSV_GOAL_HEADER`, `csvUsesStreaks`,
  `csvUsesGoals`, and `CsvColumns` / `csvColumnsFor` (historyExport.ts).
- 6 new unit tests (1175 total), 1 new smoke check (187).

### Changed

- `historyCsvHeader` and `sessionCsvRows` take the optional columns as one `CsvColumns` object
  instead of four positional true/false arguments (six with today's), worked out once by
  `csvColumnsFor(history)`. The CSV itself is unchanged by this.

### Decisions

- **Repeated on each part.** A session's streak and goal ran across all its drills, so a mixed
  session's rows each carry them, like the set columns. A coach sums Tosses, not streaks.
- **Best streak shows whenever something was caught in a row**, so almost every export has it
  now; the goal columns only appear once a session had a goal. A goal with nothing caught reads
  "no", never empty.
- Nothing on screen changed today, so the screenshots weren't refreshed.

### To test on your phone

- No new native code: works in the current development build or Expo Go.
- Practice with a streak goal of 3, then History → Share into Notes or a spreadsheet: the row
  should end "…, 3, 3, yes" (Best streak, Streak goal, Goal reached).

## 2026-12-25

### Added

- **History adds up the rounds.** Under "Set finished in …", History now says how many rounds of
  sets had every set done: "All sets done in 1 of 2 rounds". It follows the History filter like
  the other totals, and stays hidden until a session was played in a round.
- **Round column in Share.** When a session in the export was a set of a round, the CSV gets a
  **Round** column ("2 of 3", empty outside a round) after Set / Set finished, so a coach can
  sort a round's sets together. Exports without a round read exactly as before.
- Engine: `historyRounds`, `HistoryRound`, `roundsFinishedLabel`, `HistorySummary.rounds`
  (history.ts); `csvUsesRounds`, `HISTORY_CSV_ROUND_HEADER` (historyExport.ts).
- 9 new unit and component tests (1169 total), 1 new smoke check (185); screenshot 72 refreshed
  (its sample history now has a finished round of 2 next to the round of 3 stopped early).

### Decisions

- **A round is told by its sets following on.** Sessions don't keep a round id, and older ones
  couldn't get one, so a session joins the round before it when it's the next set of the same
  number of sets and the same set length. Set 1 again (a fresh Start), a set deleted from
  History, a different drill in between or a different set length begins a new round. A round
  counts as done only when every set from 1 on is there and was finished.
- **Rows stay one per set.** Folding a round into one row would hide which set the drops came
  in; whether a coach wants that is on the roadmap as a check on device.

### To test on your phone

- No new native code: works in the current development build or Expo Go.
- Play a round of 2 sets of 10 (Settings → Goal), then stop one partway: History should read
  "All sets done in 1 of 2 rounds". Share it and check the Round column reads "2 of 2", "1 of 2".

## 2026-12-24

### Added

- **Presets keep the whole round.** "Keep the goal too" already kept the streak goal and the toss
  set; it now keeps the **rest between sets** and the **number of sets** with them. Save "3 × 20
  with a minute between" as a preset and one tap brings the whole drill back. The line under the
  preset reads "Goal: 10 in a row, then stop · 3 sets of 20, 1:00 rests"; the note in the save
  form and the "Keep goal" link on a preset saved earlier say the same. Change the rest or the
  number of sets and "Save goal to …" is offered, like a change of the streak goal.
- **History marks the sets of a round.** A session played as part of a round keeps which set it
  was: the row reads "✓ Set 2 of 3" (finished) or "Set 2 of 3: 12 of 20" (stopped early), and
  screen readers hear "set 2 of 3, 20 tosses, finished".
- Engine: `PresetRound`, `presetRoundOf`, `presetRoundDiffers`, `applyPresetRound`,
  `parseStoredPresetRound` (presetGoal.ts); `PracticePreset.round`; `SessionRecord.round` /
  `SessionContext.round` (history.ts); `setPresetGoal` takes the round.
- 12 new unit, component and App tests (1160 total), 1 new smoke check (184); screenshots 64, 65
  and 72 refreshed.

### Decisions

- **A round is only kept with a set.** A warm-up preset without a set leaves your rest alone, so
  the next drill with a set still has it; the number of sets is only applied when the kept rest
  is on (it's hidden otherwise). Presets kept with their goal before today have no round and
  leave the rest and the number of sets as they are.
- **"✓ Set 2 of 3", not "✓ Set 2 of 3 · 20 tosses".** The longer line was cut short in the
  History row; the row's tosses column already says 20. A round only marks History when it has a
  number of sets ("No end" sets stay "✓ Set of 20").
- Share (CSV) is unchanged for now: a Round column is on the roadmap if a coach asks for it.

### To test on your phone

- No new native code: works in the current development build or Expo Go.
- Settings → Goal: set of 10, 0:30 rest, 2 sets; save a preset with **Keep the goal too**. Pick
  Quick 8, then your preset: the rest and Sets should come back.
- Play the round through, then look at History: the two sessions should read "✓ Set 2 of 2" and
  "✓ Set 1 of 2".

## 2026-12-23

### Added

- **A number of sets.** Once a rest between sets is on, Settings → Goal offers **Sets**: No end
  (the default: sets keep coming until Stop) or 2, 3, 4 or 5. The note says how long the round
  takes with its rests ("3 sets of 20 with 1:00 rests: about 8:30 in all, then practice stops
  and says “all sets done”"). Pick 3 × 20 with a minute between and walk away: the phone runs
  the whole drill.
- The practice page says where the round is: "Set 2 of 3: 20 tosses" before the first toss,
  then "Toss 7 of 20 · Set 2 of 3"; the break's note reads "Set 1 of 3 done: …, Next set in 0:42."
- After the **last set** there's no rest: the voice says **"all sets done"** (series terminadas,
  séries terminées, alle Sätze fertig, alle sets klaar, serie finite, séries concluídas) instead
  of "done", and the note adds the round up: "All 3 sets done: 60 tosses, 55 caught (6:30
  practicing), saved in History. Start begins a new round."
- Engine: `setRounds.ts` — `SET_COUNT_OPTIONS`, `parseStoredSetCount`, `effectiveSetCount`,
  `setCountNote`, `roundSetLabel`, `roundProgressLabel`, `roundOver`, `addSetToRound`,
  `roundDoneNote`, `roundDoneAnnouncement`, `roundDoneSpeechText`; `PracticeSettings.setCount`;
  `setRestingNote` takes which set of the round it was.
- 13 new unit and App tests (1148 total), 1 new smoke check (183); screenshots 75 and 76.

### Decisions

- **Only with a rest.** Without a rest the performer starts each set by hand and can simply stop;
  a count only matters when the phone runs the sets by itself. The number stays saved when the
  rest is turned off.
- **What ends a round:** Stay stopped, Stop during a set, the streak goal stopping practice,
  leaving the screen during a break, or a Start that isn't during a break. Start during a break
  (early) goes on with the round, like the break running out; Resume after leaving the screen
  mid-set keeps it too.
- **The round's time is time practicing** (the sets added up, not the breaks): it's the number
  that compares set against set. The note under the setting estimates the whole thing, breaks
  included, since that's what fits a rehearsal slot.
- Each set is still its own History session, as yesterday. Marking a session "Set 2 of 3" is on
  the roadmap to check rather than built.

### To test on your phone

- No new native code: works in the current development build or Expo Go.
- Settings → Goal: a set of 10, 0:30 rest, 2 sets. Start and walk away: set 1, "done", "next
  set", set 2, then "all sets done" and nothing more. Check "all sets done" is clear and doesn't
  sound like a call.
- Press Start during the break: the line should read "Set 2 of 2". Press Stay stopped instead and
  Start: back to "Set 1 of 2".
- Not verifiable here: how the TTS "all sets done" sounds on device (checked in the browser and
  tests).

## 2026-12-22

### Added

- **Rest between sets.** Once a toss set is on, Settings → Goal offers **Rest between sets**:
  Off (the default), 0:30, 1:00, 1:30 or 2:00. After a set runs to its end, the note on the
  practice page counts the break down ("Set done: 20 tosses, 18 caught (2:10), saved in History.
  Next set in 0:42."), the voice says **"next set"** ten seconds before the end, and the next set
  starts by itself with its count-in, as a new session in History. Get water, reset the flag, and
  the phone calls you back.
- **Stay stopped** under the countdown turns it off (the note goes back to "Start begins the next
  set"); Start still begins the next set early.
- "next set" is said in the calls' language (siguiente serie, série suivante, nächster Satz,
  volgende set, prossima serie, próxima série).
- Engine: `setRest.ts` — `SET_REST_OPTIONS`, `parseStoredSetRest`, `restEndsAt`,
  `restSecondsLeft`, `restOver`, `restHeadsUpDue`, `restHeadsUpSpeechText`, `setRestNote`,
  `setRestingNote`, `restCountdownLabel` / `restCountdownSpoken`; `PracticeSettings.setRest`.
- 13 new unit and App tests (1135 total), 1 new smoke check (182); screenshots 73 and 74.

### Decisions

- **Only a set that ran to its end rests.** A set stopped early (Stop, the streak goal, the app
  leaving the screen) waits for Start, as before: stopping early means something else is going on.
- **The countdown runs on the wall clock** (an absolute end time, looked at four times a second),
  so a late timer never stretches the break. The countdown itself is a UI timer, not the
  metronome's scheduler: nothing has to land on a beat until the count-in starts.
- **Leaving the screen drops the countdown.** Timers pause in the background
  (docs/background-audio.md), and a set starting by itself the moment the app comes back would be
  a surprise. The note goes back to "Start begins the next set".
- **"next set" ten seconds before**, once, and only for breaks longer than that (all of today's
  options). Not repeated at the very end: the count-in that follows is the countdown.
- **The rest isn't kept with a preset** for now (**Keep the goal too** keeps the streak goal and
  the set): it's more about the performer and the gym than the drill. On the roadmap to check.
- Dropped the "short break timer" question from the toss-set device check: it's this.

### To test on your phone

- No new native code: works in the current development build or Expo Go.
- Pick a set of 10 and a 0:30 rest, practice the set and walk away from the phone: you should hear
  "done", then "next set" about 20 seconds later, then the count-in. Check "next set" is loud and
  early enough to pick the flag up.
- Press **Stay stopped** during a break: nothing should start. Lock the phone during a break and
  come back: nothing should start either.
- Not verifiable here: how the TTS "next set" sounds on device (checked in the browser and tests).

## 2026-12-21

### Added

- **A preset of your own keeps its toss set.** Settings → Presets → Save as preset… →
  **Keep the goal too** now keeps the whole Settings → Goal section: the streak goal _and_ the
  tosses in a set. The note says what applying the preset will do ("10 in a row, then stop; set
  of 20. Applying the preset sets both."), and the line under the preset reads "Goal: 10 in a
  row, then stop · set of 20". A set of 20 for the quads and a set of 10 for the warm-up are now
  one tap each.
- The switch is offered as soon as a set is on, even without a streak goal ("No streak goal; set
  of 20"). On a preset saved earlier, the link keeps both: "Keep goal: 10 in a row, set of 20".
- Choosing another set while a preset that keeps its goal is selected offers **Save goal to
  "…"**, like a changed streak goal; Update writes the current set too.
- Engine: `PracticePreset.set`, `presetSetDiffers`, `parseStoredPresetSet`;
  `describePresetGoal`, `keepGoalNote`, `keepGoalLinkText` and `canKeepGoal` take the set;
  `setPresetGoal` and `useCustomPresets().keepGoal` take it as a last argument.
- 10 new unit and component tests (1122 total), 1 new smoke check (181); screenshots 64 and 65
  show a set of 20 kept with the goal.

### Decisions

- **One switch for the Goal section** rather than a third "Keep the set too": the streak goal and
  the set sit together under Settings → Goal and both say how long a drill runs, so the save form
  stays short. If performers want one without the other, it's on the roadmap.
- **"No set" is kept too** (as 0), like "no goal": a warm-up preset kept with its goal turns a set
  off. Presets kept with a goal before today have no set and leave yours alone when applied, until
  they're updated or the goal is kept again.
- The line under the preset now starts **"Goal:"** instead of "Streak goal:", and screen readers
  hear "Save the goal to preset …" / "Don't keep a goal with preset …", since it covers both.

### To test on your phone

- No new native code: works in the current development build or Expo Go.
- Pick a set of 20, save a preset with **Keep the goal too**, pick another preset, then yours:
  the set should come back to 20. Try a preset kept with "no set" to turn a set off.
- A preset you kept with a goal before today should leave your set alone until you tap
  "Save goal to …" or Update.

## 2026-12-20

### Added

- **History shows toss sets.** A session practiced with Settings → Goal → Tosses in a set reads
  **✓ Set of 20** under its date when the set was finished, or **Set: 12 of 20** when it was
  stopped early. The totals add "Set finished in 2 of 3 sessions" (following the filters), and
  screen readers hear "set of 20 finished" / "set of 20 stopped after 12" on the row.
- **Share (CSV)**: **Set** (its length) and **Set finished** (yes / no) columns, after "Dropped
  calls more often" and before "Part". Exports without a set read exactly as before.
- Engine: `SessionRecord.set`, `SessionContext.set`, `SessionRow.set`, `HistorySummary.sets`,
  `sessionSet`, `sessionSetLabel`, `sessionSetSpoken`, `setsFinishedLabel`,
  `HISTORY_CSV_SET_HEADER`, `csvUsesSets`.
- 12 new unit, component and App tests (1112 total), 1 new smoke check (180), screenshot 72.

### Decisions

- **Saved at Stop, like the streak goal**: the set chosen when practice stopped labels the
  session; changing it afterwards doesn't relabel it. Whether it was finished follows from the
  tosses (a set made shorter mid-practice and passed still counts as finished).
- **A set covers the whole session**, so narrowing History to one drill of a mixed session, or
  deleting a drill, drops the set from what's left (as with the best streak and goal). In the
  CSV every part row repeats the session's set.
- **Shown in History but not kept with presets yet**: comparing full sets was the first ask;
  per-preset set lengths stay on the roadmap until someone runs different sets per drill.

### To test on your phone

- No new native code: works in the current development build or Expo Go.
- Practice a set of 10 to the end, then one you stop part-way: History should read "✓ Set of 10"
  and "Set: n of 10". Share and check the two new columns in your sheet app.
- Sessions saved before today have no set (the app didn't keep it yet).

## 2026-12-19

### Added

- **Tosses in a set** (Settings → Goal: Off, 10, 20, 30 or 50). Practice by reps: the practice
  page counts through the set ("Set: 20 tosses", then "Toss 7 of 20"; on one line with a streak
  goal: "4 of 10 in a row · Toss 7 of 20"). After the last toss you catch and mark time to the end
  of the phrase as always; the metronome then stops where the next release would be, and the voice
  says "done" (in the calls' language: "listo", "terminé", "fertig", …). The note reads "Set done:
  20 tosses, 17 caught (2:08), saved in History. Start begins the next set."
- The setting says how long a set takes at your tempo, count-in included: "Stops after the 20th
  toss's phrase: about 2:06 at 155 BPM."
- Engine: `tossSet.ts` (`TOSS_SET_OPTIONS`, `cueWithinSet`, `setReleasesLeft`, `setProgress`,
  `setProgressLabel`, `tossSetNote`, `setDoneNote`, `setDoneSpeechText`, …),
  `PracticeSettings.tossSet`; `createPracticeSession` takes `releasesLeft` / `onSetDone`;
  `usePracticeSession` takes the set (`TossSetOptions`).
- 20 new unit, hook and App tests (1100 total), 3 new smoke checks (179), screenshots 69–71.

### Decisions

- **The set ends on the downbeat after the last phrase**, not at the last catch: the performer
  still marks time to the end of the phrase, as in every other phrase, and nothing is cut off. The
  call for a toss past the set is never spoken, buzzed or shown as "Next".
- **Counted over the session**: if the app leaves the screen part-way, Resume finishes the same set
  (a set of 20 resumed after 12 plays 8 more). After a finished set there's no Resume: Start begins
  the next set as a new History entry, so each set can be compared.
- **It works with the streak goal**: with "Stop when I get there" on too, whichever comes first
  stops practice (the setting note says so).
- **Changing the set while practicing applies right away**; a set already passed ends at the next
  downbeat.
- **Not part of presets yet, and not marked in History**: a set is how long you practice, not
  what. Both are on the roadmap if wanted.

### To test on your phone

- No new native code: works in the current development build or Expo Go.
- Pick a set of 10, Start, and practice it out: does the stop feel natural at the end of the
  phrase, and is "done" clear right after the last click?
- Lock the phone part-way, come back, Resume: it should finish the set, not start a new one.
- Audio and speech can't be heard in this headless environment; timing is covered by fake-timer
  tests and the web smoke test.

## 2026-12-18

### Added

- **History marks sessions practiced with "Call the ones I drop more often".** Those sessions read
  **Drops called more** under their date and in a call's detail, and the totals add "Dropped calls
  more often in 2 of 4 sessions" (following the filters), so a lower catch rate there isn't taken
  for a bad day. Screen readers hear "dropped calls more often" on the row.
- **Share (CSV)**: a **Dropped calls more often** column ("yes" on each row of such a session,
  parts included), before "Part". Exports without such a session are exactly as before.
- Engine: `SessionRecord.focusDropped`, `SessionContext.focusDropped`, `SessionRow.focusDropped`,
  `HistorySummary.focus`, `FOCUS_ROW_LABEL`, `focusSessionsLabel`, `CallDetailRow.focusDropped`,
  `HISTORY_CSV_FOCUS_HEADER`, `csvUsesFocus`.
- 12 new unit, component and App tests (1080 total), 1 new smoke check (176), screenshot 68.

### Decisions

- **Saved at Stop, like the streak goal**: turning the switch off after Stop doesn't relabel the
  session, and a session where it was turned on part-way is marked as a whole (it's one switch,
  not per drill). Filters and deleting one drill keep the mark.
- **Marked, not filtered out**: the trends, "Dropped most" and the drop evidence still count these
  sessions. A drop is a drop; the mark just explains the lower rate. A History filter for them can
  follow if the trend still confuses.
- **Short row label** ("Drops called more") because it shares the date column with the drill; the
  longer "Dropped calls more often" fit in a call's detail but was cut off ("…") in the rows.

### To test on your phone

- No new native code: works in the current development build or Expo Go.
- Practice with the switch on, Stop, and look at History: does "Drops called more" make the lower
  catch rate make sense at a glance? Share and check the new column opens cleanly in your sheet app.
- Sessions saved before today aren't marked (the app didn't keep it yet).

## 2026-12-17

### Added

- **Call the ones I drop more often** (Settings → Calls, off by default). The random call leans
  towards the calls you mark with Drop: up to three times as often for one dropped 40% of the time
  or more. Every call keeps coming up, and one you catch again drifts back to normal. A note under
  the switch names them: "More often now: 5 (3×), 4 and (1.5×). From your recent drops around 155
  BPM."
- Engine: `callFocus.ts` (`dropEvidence`, `focusWeight`, `focusWeights`, `focusedCalls`,
  `callFocusNote`), a `weight` option for `pickTossCount`, weights read per pick in `CallSequence`
  and `LiveCueTimeline`, `PracticeSettings.focusDropped`; `usePracticeSession` takes
  `callWeightsFor`.
- 28 new unit and component tests (1068 total), 2 new smoke checks (175), screenshot 67.

### Decisions

- **Only drops around the same tempo count** (within 4 BPM, like the History chips): a 5 at 155 is
  a shorter toss than a 5 at 120. The phrase length doesn't matter. It uses the last 10 sessions
  played there plus the running one.
- **The call is picked as it's spoken**, so a drop marked one count before already counts. A call
  that has been spoken never changes.
- **One drop isn't a pattern**: every call starts with four assumed catches, so a call dropped on
  its only toss comes up about 2×, and 1.25× if the next 15 are caught.
- **Not part of presets**: it's about the performer, not the drill. With it off, calls are picked
  exactly as before.

### To test on your phone

- No new native code: works in the current development build or Expo Go.
- Turn it on, practice Quads 155 and tap Drop on the calls you miss. Do they come back more often
  without getting predictable? If it's too much or too little, say so: it's one number.
- It only knows what you mark, so it does nothing unless you use Drop.
- With it on you get more of your hard calls, so expect a lower catch rate for the session; the
  per-call trends in History stay comparable.

## 2026-12-16

### Added

- **A streak goal per drill.** With a goal set, saving a preset of your own offers **Keep the goal
  too**; applying the preset then sets it ("Streak goal: 10 in a row, then stop" under the
  presets). Change the goal and it offers **Save goal to "name"**. Presets saved earlier get a
  **Keep goal: 10 in a row** link, and **Don't keep goal** takes it off again.
- **Goals in History.** A session that had a goal shows how it went under its date ("✓ 10 in a
  row", "7 of 10 in a row"), and the summary counts them: "Streak goal reached in 2 of 3 sessions".
- Engine: `presetGoal.ts`, `PracticePreset.goal`, `setPresetGoal`, `presetGoalDiffers`,
  `SessionRecord.goal`, `sessionGoal`, `HistorySummary.goals`. `saveCustomPreset` takes
  `{ sounds, goal }` instead of a `keepSounds` flag.
- 22 new unit and component tests (1040 total) and 4 new smoke checks (173). Screenshots 64–66.

### Fixed

- **Best streak after deleting one drill of a session**: deleting a part under a filter left the
  whole session's best streak on what remained, even if the run was in the deleted part.

### Decisions

- **Off by default, and hidden until a goal is in use**, so the save form stays short for anyone
  who doesn't use goals. Once one preset keeps a goal, others can keep "no goal" (a warm-up that
  turns it off).
- **A preset without a goal leaves yours alone**, the built-in ones too, like the sounds.
- **Reached is worked out from the session's best streak**, not stored: a Drop marked after Stop
  takes the ✓ back, and Undo returns it. The goal kept is the one set at Stop; changing it
  afterwards doesn't relabel the session.
- **No goal shown for part of a mixed session** (a filter, or a deleted drill): the run may have
  crossed into the other part. Sessions saved before today have no goal.

### To test on your phone

- No new native code: works in the current development build or Expo Go.
- Set Goal 10 with Stop on, pick Odd calls, Save as preset → Keep the goal too. Turn the goal off,
  tap another preset, then yours: the goal should be back at 10.
- Applying a preset with a goal mid-practice sets the goal right away, while its calls wait for
  their toss: check that doesn't feel odd.

## 2026-12-15

### Added

- **Streak goals** (Settings → Goal → Catches in a row: Off, 3, 5, 10, 20). The practice page
  counts towards the goal above the buttons ("7 of 10 in a row", then a green "✓ 10 in a row"),
  and the voice says "ten in a row" in the language of the calls. It then counts on to the next
  multiple (20, 30 …); a marked drop starts over from 0.
- **Stop when I get there** (off by default): practice stops at the goal, says it, and shows "10 in
  a row! Goal reached after 14 tosses (3:05)", with **Keep going · toss 15** to continue the same
  session towards 20.
- Engine: `streakGoal.ts` (`goalReached`, `goalProgress`, `goalSpeechText`, `goalSpeechFits`,
  `streakGoalNote`, `goalStoppedNote`), `TossRecord.caughtAtCount`, `PracticeSettings.streakGoal`;
  `useStreakGoal` watches a running session.
- Smoke test: the goal set, counted, reached, said, the stopped note on its side, and Keep going.
  Screenshots 60–63; the presets shots now show the Goal section under them.

### Fixed

- **The stopped note with the phone on its side** (also the older "Stopped when Guardrr left the
  screen"): in the narrow button column it covered the camera button and pushed the settings link
  off the screen. On its side, and with the Big display, it now takes the idle display's place.
- **Big display on a short phone** (375 × 667): the card ran under the title and the camera button.
  The count now shrinks to keep the card between the top bar and the buttons.

### Decisions

- **A goal waits two counts after the catch.** The app can't see a drop, so it leaves time to tap
  Drop first. It never waits past the last count of the phrase, so a stop always comes before the
  next release. A drop marked after the stop takes the goal back in the note.
- **The goal is never said over a call or the prep.** When going on, it's spoken only if the voice
  finishes before the next call; otherwise it just shows on screen, and the note under the setting
  says so (e.g. 8-count phrases with 5s called 4 early). Stopping always says it.
- **Reached once per streak**: Drop then Undo, or Keep going, doesn't say the same goal again.
- **Off by default**, and not part of presets yet (added to the roadmap).

### To test on your phone

- No new native code: works in the current development build or Expo Go.
- Goal 3 with Stop on, Quads 155: after the third catch, is two counts enough to reach Drop? Then
  tap Drop after it stopped: the note should say 3 in a row doesn't count yet.
- Goal 3 without Stop: "three in a row" should be finished before the next call on 13. The speech
  timing is an estimate; it couldn't be measured here (no audio or voices in this environment).

## 2026-12-14

### Added

- **Catch streaks.** The stats card shows the tosses caught in a row since the last drop,
  under its figures: "Streak 7", or "Streak 2 · best 9" once a drop broke a longer run.
  Screen readers hear "Catch streak: 2 caught in a row, best 9". The line appears after the
  first catch.
- **Best streak in History.** Each saved session keeps its best streak; History names the best
  of the sessions shown and when ("Best streak: 9 in a row · Yesterday 6:05 PM"), and follows
  the preset/tempo filters.
- Engine: `catchStreak`, `streakLabel`, `streakSpoken`; `SessionStats.droppedTosses` (the toss
  numbers marked dropped, whole session); `summarizeStats` gains `streak` / `bestStreak`;
  `SessionRecord.bestStreak` (optional) and `HistorySummary.bestStreak`.
- Smoke test: no streak after a session whose only toss was dropped; "Streak 2" and the History
  line after a 3-toss session (162 checks). 21 new unit and component tests (994 total).
  Screenshots refreshed (05 and the other stats/History shots show the streak lines).

### Decisions

- **A toss counts once it's caught** (its catch count was reached) or marked dropped; the toss in
  the air doesn't, so the streak never shows a toss that may still be dropped. At Stop, a toss
  still in the air isn't counted.
- **Drops are kept by toss number for the whole session**, not just the last 50 tosses, so a
  streak stays exact in a long session, and undoing a drop joins the two runs back together. A
  drop marked in the grace period just after a release lands on the toss before, as before.
- **A filter that shows only part of a mixed session hides that session's streak**: the run may
  have crossed the warm-up drill, so it can't be credited to the drill shown.
- **Older sessions have no streak** (it wasn't recorded) and are simply skipped for the best;
  a stored streak longer than the tosses not dropped is ignored rather than trusted.
- **No CSV column yet**: the export's columns stay as they are; a coach can ask for it.
- Not on the practice page yet: the display is already busy with the count, cues and Drop.
  Added to the roadmap as a question for the phone.

### To test on your phone

- No new native code: works in the current development build or Expo Go.
- Practice a few phrases, tap Drop once, keep going: Settings & stats → "Streak 2 · best 4"
  (numbers vary). Stop, then check History shows "Best streak: … in a row · Today …".
- Tap Drop right after a release (the grace period, "toss 3 · 5"): the streak should restart
  from the toss before, and Undo drop should put it back.

## 2026-12-13

### Added

- **Close tempos share one History chip** (roadmap: "maybe group tempos within a few BPM").
  Tempos of the same phrase length within 4 BPM of a chip's slowest tempo are one chip, labelled
  by the tempos actually played: "152–155 BPM", "120–121 BPM". Nudging the tempo a step at a
  time, or tap tempo landing on 153 one day and 155 the next, no longer adds a chip per step, and
  a session nudged mid-practice (153 → 155) stays whole under its chip instead of being split
  into parts. Share and the confirm questions name the range ("152–155 BPM · 16 counts").
- **One red link under a filter** (roadmap: "maybe 'Clear all' should hide while a filter is
  on"). While a filter hides sessions, Edit shows only **Delete these N**; where "Clear all
  history" was, a grey line reads "To clear all history, take the filter off." Back on All, Clear
  all returns.
- Engine: `TEMPO_GROUP_SPAN_BPM`; tempo keys may be ranges (`tempo:150-154/16`), and
  `resolveTempoFilter` maps a saved key to the group that now overlaps it.
- Smoke test: a 102 BPM session joins the 100 BPM one in a "100–102 BPM · 8" chip that shows
  both; under a filter Clear all gives way to the hint (159 checks). Screenshot
  `59-history-tempo-group`; 54 and 56 refreshed. 11 new unit and component tests (973 total).

### Decisions

- **Groups are built from the slowest tempo up and span at most 4 BPM** (150–154; 155 starts the
  next chip). A chain rule ("each within 2 of the next") could swallow 140 to 160 one step at a
  time; a fixed span can't. 4 BPM covers tap-tempo jitter and a ±1/±2 nudge while keeping a
  deliberate step of 5 (the stepper's big step) apart.
- **Phrase lengths are never grouped**: 155 · 8 and 154 · 16 are different drills.
- **A saved filter follows its tempo**: a filter saved as "155 BPM" becomes "153–155 BPM" once a
  153 session joins it, and a range shrinks back when sessions are deleted, instead of falling
  back to All tempos.
- **Clear all hides rather than asks twice**: under a filter, "Clear all history" deleting
  sessions the screen doesn't show was the confusing part. It's one tap on All away. An open
  "Delete all N?" question stays if a chip is tapped under it.

### To test on your phone

- No new native code: works in the current development build or Expo Go.
- Practice twice at tempos a couple of BPM apart (e.g. 153 and 155) and once at 140: History's
  tempo chips read "140 BPM" and "153–155 BPM".
- Pick a chip and tap Edit: "Delete these N" and the grey "take the filter off" line; tap All
  and "Clear all history" is back.

## 2026-12-12

### Added

- **Shared History has one row per drill** (roadmap: "consider one row per part"). A session
  that changed tempo, phrase length or preset part-way used to be one CSV row labelled with the
  drill at Stop, so tosses thrown at 140 BPM were filed under 155. Now each drill is its own row
  (same date and time, in the order played) with that drill's preset, BPM, counts, minutes,
  tosses, drops and calls, and a last **Part** column reads "1 of 2", "2 of 2". The rows add up
  to the session's totals, so summing a column in a spreadsheet still gives the right numbers.
  A filtered Share follows the same rule for the parts it keeps.
- **Calls in Italian and Portuguese.** Settings → Voice → Calls in now offers **Italiano** and
  **Português** after Nederlands. Italian: "cinque", "tre e", "ventuno", "ventitré", count-off
  "cinque sei, cinque sei sette otto", "pronti, e". Portuguese: "cinco", "dois e", "dezesseis",
  "vinte e um", "prontos, e". Voice labels name Italy, Portugal and Brazil; the spoken-call
  warning counts the final e these languages say ("sette", "sete" are two syllables).
- Engine: `sessionCsvRows`, `csvUsesParts`, `HISTORY_CSV_PART_HEADER`; `historyCsvHeader` takes a
  `parts` flag. `CallLanguage` gains `it` and `pt`.
- Smoke test: after the live phrase change, Share downloads a CSV with a Part column and two rows
  for that session ("Standard 16 … 1 of 2", "120 BPM · 8 … 2 of 2") — 156 checks. Screenshots
  45–47 and 58 refreshed (the "Calls in" chips now wrap onto three rows). 8 new unit tests
  (962 total).

### Decisions

- **The Part column appears only when the export has a mixed session**, and goes last (after the
  rotation-name columns), so a coach's sheet built on the existing columns keeps working.
  One-drill sessions in the same export leave it empty.
- **No session-total row next to the part rows**: it would double-count tosses for anyone
  summing a column. The History card still shows the totals.
- **Caught % is empty for a part with no tosses** (e.g. the tempo was changed again before the
  first release) rather than 0% or an error.
- **Portuguese uses the Brazilian forms** ("dezesseis", "dezenove", "catorze") and a pt-BR voice
  unless the phone is set to another Portuguese: Brazil's marching bands are where most
  Portuguese-speaking guards are, and calls past 15 are rare. A Portugal phone gets a pt-PT
  voice reading the same words.
- **The "and" is "e" in both languages** ("uno e due e", "um e dois e"), as musicians count.
- Japanese stays on the list for later: guards there mostly count in English, and the number
  words need more care (on'yomi vs. kun'yomi, "shi"/"yon").

### To test on your phone

- No new native code: works in the current development build or Expo Go.
- Share History after a session where you changed the tempo mid-practice; open the CSV in a
  spreadsheet: two rows for that session, each with its own BPM, and "1 of 2" / "2 of 2" at the
  end.
- Settings → Voice → Calls in → Italiano → Test voice should say "cinque"; Português should say
  "cinco" with a Brazilian voice (or the phone's own Portuguese). Can't be heard here (no real
  TTS in this environment).

## 2026-12-11

### Added

- **Calls in Spanish, French, German or Dutch** (roadmap: "Localized calls — today calls are
  always English words"). Settings → Voice → **Calls in**: English (default), Español,
  Français, Deutsch, Nederlands. The call ("cinco", "dos y", "vingt et un", "drei und"), the
  count-off ("cinco seis, cinco seis siete ocho"), "ready, and" ("listos, y") and the Test voice
  button are spoken in that language. The voice list shows only that language's voices, the
  phone's own variety first ("Paulina (Mexico)" on a Mexican phone), and with no voice picked
  the phone's voice for that language speaks. A note under the choice says what's translated.
  Changes apply live while practicing, like the voice.
- The spoken-call warning times the call as said in the chosen language ("siete" is two
  syllables, "sept" one).
- Engine: `callWords.ts` (`numberWordIn` 0–64 with each language's compounds — "veintiuno",
  "trente et un", "einundzwanzig", "tweeëntwintig" — `callWordsIn`, `andWordIn`,
  `readyWordIn`, `speechTagFor`, `callLanguageNote`); `CueOptions.callLanguage` (stored,
  default `en`); `spokenCountOffWord`; `syllablesIn` / `callVoices` / `callLanguage` take the
  language. Voice labels name Spanish, French, German and Dutch regions.
- Smoke test: with Español chosen, Test voice says "cinco" in es-ES, the voice list looks for
  Spanish voices and the first call is Spanish (155 checks). Screenshot `58-calls-in-spanish`;
  45–47 refreshed for the new row. 25 new unit and component tests (954 total).

### Decisions

- **English stays the default on every phone.** Guards mostly count in English whatever
  their country, so a German phone keeps English calls until "Calls in" is changed (the old
  behavior).
- **These four languages first** (European and Latin-American winter guard circuits). More
  can be added the same way if anyone asks.
- **The "and" is each language's musical counting word**: y / et / und / en ("uno y dos y").
- **Rotation names and your own count-off words are said as written** — they're the guard's
  own jargon ("double", "hit it"), not numbers to translate. Display labels stay digits
  ("5", "2&"), and History and the CSV are unchanged.
- **Switching languages clears the chosen voice**: an English voice reading "cinco" sounds
  wrong, so the phone's voice for the new language speaks until you pick one.
- **Not kept in presets**: like the voice, the call language is personal.

### To test on your phone

- No new native code: works in the current development build or Expo Go.
- Settings → Voice → Calls in → Español → Test voice should say "cinco". If the phone has no
  Spanish voice the list says so (download one in the phone's text-to-speech settings); the
  system may then fall back to an English voice reading Spanish words — worth hearing once.
- Practice Quads 155 in Español with the count-off on: listen for "tres y" / "cuatro y" landing
  before the release. Can't be checked here (no real TTS in this environment).

## 2026-12-10

### Added

- **"Delete these N" under a History filter** (roadmap: "whether 'Clear all history' under a
  filter should offer 'Delete these N' too"). Clearing out a drill you no longer practice meant
  tapping ✕ on every session under its chip. Now Edit under a preset or tempo chip offers
  **Delete these N** above "Clear all history". It asks first: "Delete the 2 sessions shown?",
  with the filter's name and, when a mixed session is among them, "— mixed sessions keep their
  other parts." Confirming deletes every session the filter shows (not just the rows on screen)
  and takes only the shown part out of a mixed one, the same as its ✕ does since yesterday. The
  undo bar reads "Deleted 2 sessions (140 BPM · 16 counts)", and one Undo brings them all back,
  along with the filter.
- Engine: `deleteShownFromHistory` (built on the single-session and part deletes, so late
  re-saves after Stop still respect it) and `filteredDeletionMessage`.
  `useSessionHistory().deleteShown`, `SessionHistoryCard`'s `onDeleteShown`.
- Smoke test: "Delete these 1" under the Standard 16 filter keeps the 8-count part, and Undo
  brings the whole session back (152 checks). Screenshots `56-history-delete-shown` and
  `57-history-shown-deleted` in the README. 9 new unit and component tests (929 total).

### Decisions

- **Shown only when it differs from "Clear all history"**: under a filter that hides some
  sessions or narrows a mixed one. When the filter shows every session whole (e.g. every
  session is Quads 155), only "Clear all history" is offered.
- **One confirm at a time**: while either question is open, the other button is hidden, so two
  red "Delete" buttons are never on screen together.
- **"Clear all history" is unchanged** and still deletes everything, filtered or not.

### To test on your phone

- No new native code: works in the current development build or Expo Go.
- With sessions at two tempos (one of them mixed, e.g. 140 → 155 in one session), Settings →
  History → 140 BPM chip → Edit → Delete these N → Delete. The 155 BPM part of the mixed session
  should stay under All; Undo should bring everything back with the 140 BPM chip still chosen.

## 2026-12-09

### Added

- **Delete just one part of a mixed session** (roadmap: "History parts: … Edit → Delete under a
  filter still deletes the whole session"). Since yesterday a session that changed drills shows
  only its matching part under a preset or tempo chip — but its ✕ still deleted the whole
  session, so deleting "the 155 BPM session" silently took the 140 BPM warm-up with it. Now ✕ on
  a narrowed row takes out only that part: "Deleted Quads 155 · 155 BPM from Today 5:05 PM", with
  Undo. The rest of the session stays, with its totals recomputed from the parts left. In Edit
  mode a note says "Filtered: ✕ on a mixed session deletes only the part shown", and the button's
  screen-reader label names the part. Unfiltered rows, and filtered rows that show the whole
  session, delete the session as before.
- Engine: `withoutDrills`, `deleteDrillsFromHistory`, `drillsLabel`, and `HistoryState.trimmed`
  (in memory, like the deleted list); `deletionMessage` takes the drills taken out;
  `restoreToHistory` undoes a part delete. `useSessionHistory().deleteSession` takes optional
  drills.
- Smoke test: after the live phrase change, deleting the Standard 16 part under its filter keeps
  the 8-count part and Undo brings it back (150 checks). Screenshots `54-history-delete-part` and
  `55-history-part-deleted` in the README. 16 new unit and component tests (920 total).

### Decisions

- **The part left keeps the drill at Stop as its label when that drill is still there**,
  otherwise the last part left; one part left becomes an ordinary one-drill session (no parts).
- **A part delete is remembered until Undo**, the same way a deleted session is: if the session
  is saved again after Stop (a Drop marked late, the app going to the background), the new copy
  is saved without the deleted part, and Undo restores the newest whole copy, not the stale one.
  Two part deletes in a row undo one at a time.
- **"Clear all history" still clears everything**, filtered or not: its confirm says "Delete all
  N sessions?" with the full count, so it isn't ambiguous. Left a roadmap note in case a
  "Delete these N" is wanted under a filter.

### To test on your phone

- No new native code: works in the current development build or Expo Go.
- Practice at 140 BPM, step up to 155 while practicing, toss a few, Stop. Settings → History →
  155 BPM chip → Edit → ✕: the undo bar should name the 155 BPM part, and under All tempos the
  session should still be there with just its 140 BPM tosses. Undo brings it back whole.

## 2026-12-08

### Added

- **History keeps each drill of a mixed session** (roadmap: "History: a session whose phrase
  length changed mid-practice is saved with the last phrase length; consider saving each
  segment", and "Resume: a session resumed with different settings is saved with the last
  tempo/phrase"). Warming up at 140 BPM and nudging up to 155 used to file the whole session
  under 155 BPM, so the 155 BPM chip's catch rate included the warm-up tosses. Now every toss is
  counted under the drill it was played as (tempo, phrase length and preset at its release), and
  a session that changed drills is saved with one part per drill: the row reads "140 BPM → Quads
  155" (or "Quads 155 · 140 → 155 BPM" when only the tempo changed), the session shows up under
  both tempo chips, and each chip counts only its own part's tosses, drops and time. The trend,
  call detail and Share follow the filtered parts.
- Engine: `SessionStats.parts` (`recordCue` takes an optional drill label; Drop counts in the part
  of the toss it marks, so a late drop after a change lands right), `SessionRecord.parts` with
  `sessionParts` (merges a drill played twice, folds the oldest past 12 parts), stored-data
  checks (parts must add up to the session or they're dropped, never the session),
  `narrowSession` / `sessionDrills` for the filters, and the mixed row line in
  `sessionRowDetail`.
- `usePracticeSession` takes a preset lookup and labels each tick; a settings change takes over on
  its release tick, so its first toss counts under the new drill.
- Smoke test: the live phrase-change run checks the saved parts, the row line and the preset
  filter (147 checks). Screenshots `52-history-mixed` and `53-history-mixed-155` in the README.
  26 new unit and hook tests (904 total).

### Decisions

- **Parts are added to the record, not a new record shape.** The totals and the Stop label stay
  as they were, so the stored version stays 1 and an older build reads the same session it
  always did (it just ignores `parts`). A one-drill session saves no parts at all.
- **A part starts at a release, not at the tap.** The tempo can be stepped mid-phrase; the toss in
  the air belongs to the drill it was released under. A drill played twice (140 → 155 → 140) is
  one part, in the order first played.
- **Filters narrow sessions rather than hiding them.** A mixed session matching a chip shows with
  just that part's numbers and label, under its own date, so everything downstream (summary,
  trend, call detail, CSV) works unchanged.
- The row line drops the phrase length unless it changed ("140 BPM → Quads 155"): with it, the
  line was cut off under the date on a 390-pt phone.

### To test on your phone

- No new native code: works in the current development build or Expo Go.
- Start at 140 BPM, step up to 155 while practicing, toss a few, Stop: does History show
  "… 140 → 155 BPM", and do the 140 and 155 chips each show just their tosses?
- Mark a Drop right after the first fast toss is released (it marks the toss before it): it
  should count against 140 BPM, not 155.

## 2026-12-07

### Added

- **Keep clear of the notch, Dynamic Island and home indicator** (roadmap: "Landscape on device:
  check the 44-pt side margins clear the notch / Dynamic Island on both sides …
  `react-native-safe-area-context` if not" and "Page dots: check on device they don't sit under
  the iOS home indicator"). The app used fixed margins: 56 pt above both pages, 44 pt each side of
  the practice page on its side, and the page dots 12 pt from the bottom. On an iPhone with a
  Dynamic Island that put the dots right on the home indicator, and on its side the island
  (about 11–48 pt from the edge, inset 59 pt) overlapped the card's edge. The app now reads the
  phone's safe-area insets, and each margin is the larger of the old value and the inset plus a
  small gap: on an iPhone 15 upright the title sits 71 pt down and the dots 34 pt up (Start and
  Drop move up with them); on its side the card and the buttons stay 67 pt from each edge, and the
  settings page moves its content in from the island too.
- Engine: `pageMargins` and `SafeInsets` (`src/engine/safeArea.ts`); `sideBySideCardSize` and
  `displayMetrics` take the margins, so the Big count on its side shrinks to the card it really
  has. New dependency: **react-native-safe-area-context** (`SafeAreaProvider` around the app,
  `useSafeAreaInsets`), with its own Jest mock in `jest.setup.js`.
- Smoke test: fakes Dynamic Island insets in headless Chromium, upright and on its side (144
  checks). Screenshots `50-dynamic-island` and `51-dynamic-island-side` in the README gallery,
  with the island and home indicator drawn in. 8 new unit and App tests (878 total).

### Decisions

- **The insets are a floor added to the old margins, never a replacement.** Phones without a
  notch, Android phones that report nothing, and the web (zero insets) look exactly as before,
  and all 49 existing screenshots came out unchanged apart from the moving camera stand-in.
- **Each side clears its own inset.** iOS reports the island's inset on both sides in landscape,
  but an Android camera cutout is on one side only; the other side keeps 44 pt rather than giving
  up space for nothing.
- **Read the insets with `react-native-safe-area-context`**, the library Expo bundles in Expo Go
  and pins per SDK, rather than `SafeAreaView` from React Native (iOS only, deprecated) or
  guessing from the window size. Versions pinned from `expo/bundledNativeModules.json` (~5.10.1)
  because `npx expo install` couldn't reach the Expo API from this run; the Expo docs page couldn't
  be fetched either, so the API came from the installed package's source and types.

### To test on your phone

- **Needs a new development build** (`eas build --profile development`): the safe-area library is
  a native module (it is in Expo Go, so Expo Go works too). Not verifiable here: the web build
  only proves the layout follows the insets it's given.
- Upright: is the title clear of the island, and are the page dots above the home indicator bar
  without Start and Drop feeling too high?
- On its side, both ways round: does the card start clear of the island, with the buttons clear
  of the other edge? On Android, check a phone with a camera cutout and a gesture bar.

## 2026-12-06

### Added

- **Hold the screen while practicing** (roadmap: "Landscape: consider an option to lock the
  practice page upright, if the screen turning by itself while the phone is jostled during a toss
  gets annoying"). Since yesterday the app turns with the phone. A phone propped against a bag or
  lying nearly flat on the gym floor can flip its screen when a flag or a foot bumps it, right in
  the middle of a phrase. Settings → Appearance → **Hold the screen while practicing** freezes the
  screen the way it is when you press Start (upright, or on its side with the same edge down) and
  lets it turn again on Stop. Off by default; saved with the other settings.
- Engine: `practiceScreenLock`, `screenLockLabel`, `holdScreenNote` (`src/engine/screenHold.ts`)
  and a `holdScreen` saved setting. The lock itself: `useScreenHoldWhile`
  (`src/feedback/screenHold.ts`) on top of **expo-screen-orientation** (new dependency).
- Smoke test: turns the switch on, checks it's saved, that Start locks and Stop unlocks (142
  checks). Screenshots 24, 32 and 41 refreshed (the switch is under the Appearance options).
  16 new unit, component and App tests (870 total).

### Fixed

- Before it shipped: the first version trusted the platform's reported orientation, and a
  desktop browser (and headless Chromium) reports the monitor's, so a tall window was held in
  landscape. When the reported orientation disagrees with the window's shape, the window wins.

### Decisions

- **One switch that holds "the way it is at Start", rather than a choice of Upright / Sideways.**
  It covers both ways of propping the phone, and nothing has to be changed when you switch
  between them: turn the phone first, then press Start.
- **Only while practicing.** Settings and stats still turn with the phone, and so does the
  practice page between sessions, so the switch never leaves the app stuck sideways.
- **Off by default**, so nothing changes for anyone who likes the screen turning (and so a
  phone picked up upright and then propped sideways before Start still turns).
- **Same edge down**, not just "landscape": holding either landscape edge would still let the
  screen flip upside down when the phone gets turned over.
- iPad: iPadOS ignores orientation locks while an app supports split view (`supportsTablet` is
  on). Left as is; on the roadmap.

### To test on your phone

- **Needs a new development build** (`eas build --profile development`): expo-screen-orientation
  is a native module, so an over-the-air update won't carry it. (Yesterday's build is needed for
  turning anyway.) Not verifiable here: the web build only proves the calls are made.
- Turn the switch on, prop the phone sideways, Start, then nudge or turn the phone: does the
  screen stay put? After Stop, does it turn again?
- Start upright and turn the phone during practice: the screen should stay upright.
- Does it feel like it should be on by default?

## 2026-12-05

### Added

- **Practice with the phone on its side** (roadmap: "Big display: in landscape … consider a
  side-by-side layout (count left, cues right) if performers prop the phone sideways"). Until
  today the app was locked upright, so a phone propped sideways across the floor showed the
  display on its side. It now turns with the phone, and in landscape the practice page goes side
  by side: the count on the left of the card; the Toss/Next row, the headline, the countdown and
  the phrase strip on the right; Start, Drop and the settings link in a column at the right edge;
  a slimmer top bar. It works with both display sizes: Normal keeps its usual fonts on a wider
  card, and Big sizes the count to its column (about 184 pt on an 844 × 390 phone, up from a
  120-pt count that didn't fit at all). "Turn on camera" moves up into the top bar's row so it
  doesn't sit on the card. Settings and stats look the same as before, just wider.
- Engine: `practiceLayout`, `sideBySideCardSize` and a `layout` field on `DisplayMetrics`
  (`src/engine/displaySize.ts`).
- Smoke test: a landscape page checks the card fits the screen with Start beside it, and that
  turning the phone upright on the settings page keeps that page in view (139 checks).
  Screenshots `48-landscape-release` and `49-landscape-big-in-air` in the README gallery. 7 new
  unit, component and App tests (854 total).

### Fixed

- The pager now scrolls back to the page you were on when the window width changes (turning the
  phone), instead of being left at the old width's offset, half-way between two pages.

### Decisions

- **Turn with the phone, rather than lock to landscape or add a setting.** `app.json` now says
  `"orientation": "default"`, so whichever way the phone sits wins. The settings page simply
  gets wider; only the practice page has a landscape layout. If the screen flipping by itself
  while the phone gets bumped turns out to be annoying, a "keep upright" option is on the
  roadmap. **This needs a new development build** (the orientation is native config, not
  something an update can change).
- **Side by side as soon as the window is wider than it is tall**, for both display sizes: even
  the Normal card, stacked, doesn't fit a 390-pt-high screen once the top bar and buttons take
  their share (the first try overlapped everything).
- **Fixed 44-pt side margins instead of reading the safe-area insets.** That's about the notch on
  current iPhones and leaves the camera preview full-screen behind it; reading the real insets
  would need `react-native-safe-area-context` (a native module). On the roadmap to check.
- **The count gets at most 45% of the card's width**, so the headline ("Mark time", "4 count")
  and the 16-dot strip still fit on the right at Big.

### To test on your phone

- **Needs a new build** (`eas build --profile development`): an over-the-air update won't let the
  app turn.
- Prop the phone sideways and start a session, Normal and Big: does the count read from across
  the floor? Does anything sit under the notch / Dynamic Island on either side?
- Does the camera preview turn with the phone (and stay mirrored for the front camera)?
- On the settings page, turn the phone: do you stay on settings, or land half-way between pages?
- Does the screen flipping when you bump the phone mid-toss get in the way?

## 2026-12-04

### Added

- **A tidier voice list** (roadmap: "Voice picker: … whether it needs a search box or a 'hide
  novelty voices' filter"). An iPhone lists every English voice it has, including Apple's
  novelty voices — Bubbles, Zarvox, Bad News, Cellos, Whisper and friends, which sing, gargle or
  whisper the words and can't say "three and" on time. Settings → Voice now hides them behind
  one **Show N novelty voices** row under the list (tap again to hide them). A voice you already
  picked stays in the list even if it's one of them. Once the phone has more than 8 English
  voices, a **Search N voices** field sits above the list: every word you type has to appear in
  the voice's name, so "uk enh" finds "Daniel (UK, enhanced)", and a search looks through the
  novelty voices too. Nothing new is saved.
- Engine: `voiceListView`, `isNoveltyVoice`, `voiceMatches` (`src/engine/voiceList.ts`).
- Smoke test: a page with 10 iPhone-like voices checks the novelty row and that searching "bubb"
  finds Bubbles (135 checks). Screenshots `46-voice-list` and `47-voice-search` in the README
  gallery. 21 new unit and component tests (847 total).

### Fixed

- Screenshots: the big-display and rotation "in the air" shots timed out about one run in
  three (a triple is in the air for under 0.8 s at 155 BPM and a busy machine missed it between
  polls). They now freeze the page clock after the release and step it, like the "and" shot.

### Decisions

- **Novelty means Apple's effect voices, by name, from Apple only.** The list is the 19 macOS/iOS
  "speech synthesis" voices that sing or play an effect (Albert, Bad News, Bahh, Bells, Boing,
  Bubbles, Cellos, Deranged, Good News, Hysterical, Jester, Organ, Pipe Organ, Princess,
  Superstar, Trinoids, Whisper, Wobble, Zarvox). The old plain MacinTalk voices (Fred, Kathy,
  Junior, Ralph) speak normally and stay. A voice only counts if its identifier is Apple's (or,
  on the web, just its name), so an Android voice called "Organ" wouldn't vanish.
- **Hidden, not removed.** Some performers may like Whisper for a quiet practice room, so the
  voices are one tap away rather than gone, and the toggle isn't saved: it's a way to browse,
  not a setting.
- **Search only for long lists** (more than 8 voices — about what fits in the list without
  scrolling). Most Android phones list a handful of voices and get no search field.

### To test on your phone

- iPhone: Settings → Voice. Are Bubbles, Zarvox & co. gone from the list and behind "Show N
  novelty voices"? Does the count look right? Is anything still in the list that sings or
  whispers (then its name should go on the list)?
- Type "uk" or "enhanced" in the search: does the keyboard cover the results? (The list is in
  the scrolling settings page; if it hides, tell me and I'll scroll it into view.)
- Android: do you see the search field at all (how many English voices does your phone list)?

## 2026-12-03

### Added

- **A warning when the call can't be said before the release** (roadmap: "a Slow call still
  finishes before the release at high tempos with 1–2 lead counts; if not, warn in Settings").
  At a fast tempo with the call made only a count or two early, a two- or three-syllable call
  ("seven and", "triple") can still be talking when count 1 comes. Settings now says so with the
  other warnings at the bottom, e.g. Quads 155 called 1 count early: “three and” takes about 0.5 s
  to say at Fast, but the release comes 0.4 s after the call. To hear it all before you let go,
  call 2 counts before the release or pick the Faster voice. It goes away as soon as the lead,
  tempo, calls or voice speed make room, and it follows **Say calls as: Rotations** ("triple" is
  two syllables where "three" is one).
- Engine: `callTooLongWarning` / `describeCallTooLong` (`src/engine/callTiming.ts`), with
  `syllablesIn` and `estimatedSpeechMs`.
- **Whole-App tests, part three** (roadmap: "App tests: Drop and the History card after Stop, the
  swipe hint, Start changes now"): a drop marked mid-session is saved and shows on the History
  card (the Drop button stays after Stop to undo it); the first visit to settings retires the
  "Swipe left" hint and saves it; a phrase change made while practicing waits for its toss until
  **Start changes now** switches it at once, in the same History entry.
- Smoke test: the warning shows for Quads 155 called 1 count early and Faster clears it (133
  checks). Screenshot `45-call-too-long` in the README gallery. 23 new unit, component and App
  tests (826 total).

### Decisions

- **An estimate from syllables, not a measurement.** TTS engines don't say how long an utterance
  will take before speaking it, so the app counts syllables (a table for every number word, "and"
  and the rotation names; vowel groups for anything else) at about 4 a second at speed 1.0,
  divided by the voice speed (Slow 0.8 … Faster 1.3). The speech engine's start-up delay is left
  out until it's measured on a phone (it's its own roadmap item), so the warning is for
  combinations that can't work, not a promise that everything else lands on time.
- **Warn only when the call is still talking at the release** (no extra margin). With a margin,
  default calls with one lead count at 155 BPM would warn all the time; the bar is "you can't
  hear it all before you let go". The longest call to say decides, not the biggest number ("three
  and" is longer than "eight").
- **The fix it suggests is concrete**: the fewest lead counts that leave room (left out when that
  would be longer than the phrase) and the slowest voice speed that would fit, or else a slower
  tempo. No built-in preset warns, even with the Slow voice.

### To test on your phone

- Quads 155, lead 1 count (Settings → Phrase → Call 1 before release), voice Fast: does "three
  and" really run into count 1? Then try Faster: does it fit now, as the app claims?
- At Slow, does a "seven" with one lead count at 150 BPM sound late? If the warning is too eager
  or too shy, tell me which calls and speeds — the 250 ms per syllable is a first guess.

## 2026-12-02

### Added

- **Presets that keep their sounds** (roadmap: "Custom presets: optionally include sound
  options"). Settings → Presets → **Save as preset…** now has a **Keep the sounds too** switch
  (off by default). On, the preset also keeps the **accent on 1**, the **quiet "and" clicks** and
  the **spoken count-off** (on/off, its pattern, and your own words), and a note under the switch
  says exactly what will be kept. Applying the preset brings them back; the preset's line says
  "keeps its sounds" and a second line lists them ("Sounds: No accent, “and” clicks, count-off
  “hit it”"). Change the clicks or the count-off afterwards and Presets offers **Save sounds to
  "name"**; **Update "name"** refreshes them too.
- **Whole-App tests** (roadmap: "App-level component flows", second part): `__tests__/App.test.tsx`
  renders the real `App` under fake timers with clicks, speech, haptics, keep-awake, the camera and
  sharing mocked, and the AsyncStorage jest mock so the real settings / History / preset stores
  run. Covered: the practice page with the saved tempo, Start → count-in → "five" → Stop with the
  session saved to History, a second session as its own entry, leaving the screen mid-session
  (stopped, saved, the note, Resume continuing the same History entry) and a preset applied from
  the settings page and saved.
- Smoke test: a preset saved with its sounds lists them, offers "Save sounds to …" after the
  accent changes, and turns the accent back off when applied (131 checks). Screenshots
  `43-preset-keep-sounds` and `44-preset-with-sounds` in the README gallery. 20 new unit,
  component and App tests (803 total).

### Decisions

- **What counts as "sounds": the clicks and the count-off only.** Those belong to a drill (a
  captain's "hit it" for one routine, "and" clicks for a drill full of "and" catches, no accent
  for a straight-time warm-up). The **voice** isn't kept because a voice belongs to one phone (a
  preset shared later or restored on a new phone would point at a voice that isn't there), and
  its speed stays with it for now. **Haptics** aren't kept: how a performer wants to feel the
  cues doesn't change with the drill.
- **Opt-in per preset, off by default**, so existing habits don't change: a preset saved without
  sounds still leaves them alone when applied, and never offers to save them.
- Sounds don't decide which preset is "selected" (like rotation names): the drill does. A sound
  change on a selected preset that keeps sounds is offered as an update instead.
- Comparing sounds ignores what you can't hear: the pattern only matters with the count-off on,
  the words only with "Your words". Stored sounds that don't parse only lose the sounds; the
  drill still loads, and presets saved before today load unchanged.

### To test on your phone

- Turn off **Accent count 1** (or pick a count-off), **Save as preset…**, switch on **Keep the
  sounds too**, save. Apply another preset, then yours: does the accent go off again?
- Is "Keep the sounds too" clear enough, or would you expect it to keep the voice speed as well?
- The App tests run in Jest only; audio and speech on a real phone are not part of them.

## 2026-12-01

### Added

- **The "and" in the phrase strip** (roadmap: "Show the and: consider lighting the and in the
  phrase strip too"). With Settings → Appearance → **Show the "and"** on, the current dot in the
  strip under the count now turns into a **ring** on every "and" — a hole in the display's color
  in the middle of the filled dot — and is solid again on the next count. So at a glance the
  strip says "on 5" vs "on 5 &", matching the "&" beside the big number.
- Engine: each phrase-strip beat has `andCurrent` (the cue is that count's "and"), so the strip
  is still drawn from the pure display model.
- Smoke test: with Show the "and" on, the display shows exactly one ring on some ticks and none
  on others (129 checks). Screenshot `42-show-ands-in-air` refreshed (the first dot is a ring).
  4 new unit and component tests (783 total).

### Decisions

- **A ring, not a half dot between two dots.** A tick in the gap after the current dot was the
  first idea, but the current dot is drawn 1.4× its size, which leaves 1–3 pt of gap at the
  sizes a 16- or 32-count phrase uses on a phone — the tick would touch both dots. The hole sits
  inside the dot, so it can't crowd anything at any strip size, and solid → ring → solid is a
  change of shape (not just color), which reads better for color-blind performers.
- **Only with Show the "and"**, like the "&": off by default, the strip still changes on the
  numbers only. A catch on an "and" keeps its own little side dot; on that "and" the dot gets the
  ring as well.
- The hole is 40% of the dot (at least 3 pt) and takes the display's phase color, so it stays a
  "hole" as the background changes for release / catch.

### To test on your phone

- Show the "and" on, Quads 155: can you tell solid from ring on the current dot from where you
  stand, in Normal and Big? Is it more useful than the "&" or just extra flicker?
- Try a 32-count phrase (smallest dots): is the ring still visible?
- Rendering is verified in the web build; how it reads in a gym is not.

## 2026-11-30

### Added

- **Show the "and"** (roadmap: "Display: flash on and ticks too"). Settings → Appearance →
  **Show the "and"** (off by default, saved). With it on, an **"&"** lights up beside the big
  count on every "and" — so "1 &" in the air for a 4& — and the countdown goes in halves:
  "2½ to catch", "1½ to catch", "½ to catch". Useful with "and" calls (3&, 4&) at Quads 155,
  where the catch lands between two numbers.
- Screen readers: the display's label says "Count 1 and of 16." on an "and", and half a count
  before a catch on a count it now says "Catch on the next count." (not "the next and").
- **Hook tests for the practice session** (roadmap: "App-level component flows", first part):
  `usePracticeSession` under fake timers with clicks, voice, haptics and keep-awake mocked —
  Start → count-in → call ("five" on count 5) → release on count 9, Drop, Stop (stats kept,
  keep-awake off, nothing plays after), Resume (same session, fresh count-in) vs Start, and
  Show the "and" switched on mid-session.
- Smoke test: Show the "and" is saved, the countdown goes in halves, and the "&" is lit on some
  ticks and hidden on others (128 checks). Screenshots `41-show-ands-setting` and
  `42-show-ands-in-air` in the README gallery. 20 new unit, component and hook tests (779 total).

### Decisions

- **Off by default.** The screen re-rendering twice per count is more work (and more visual
  noise) than most performers need; the clicks already mark the "and"s when "and" clicks are on.
- **No animation, just a state change**, so there's nothing for reduce-motion to turn off. The
  "&" keeps its room (invisible) on counts, mirrored on the left, so the number never shifts
  sideways twice a count.
- The phrase strip doesn't change on the "and": the current dot stays on its count. The "&" is a
  third the size of the count, so it grows with the Big display.
- Screenshot `42` freezes the page clock (Playwright `page.clock`) and steps it to an "and" in the
  air, because an "and" lasts less than 0.2 s at 155 BPM.

### To test on your phone

- Settings → Appearance → **Show the "and"**, then practice Quads 155: is the "&" readable at a
  glance, and does the screen keep up with 155 BPM without the clicks or the call stuttering
  (especially on Android with the camera on)?
- Is "½ to catch" useful, or would you rather the countdown stay in whole counts with the "&"?
- Rendering is verified in the web build; smoothness on a real phone is not.

## 2026-11-29

### Added

- **Fives & sixes for rifle and sabre** (roadmap: "Rotation names: optionally fives / sixes").
  Settings → Calls → **Say calls as: Rotations** now has a **Fives & sixes** switch. On, two
  more steppers appear after the quad — **Fives** and **Sixes**, starting on the next two calls
  after the quad (4 and 4& on the default map) — and the voice says "fives" / "sixes" for them.
  **Use these calls** includes them; stats, History, the CSV and presets that keep rotation
  names all carry them like the other names.
- **"Sounds alike" warning.** With fives/sixes on, if a picked call is still said as a count
  that sounds like one of them ("five", "five and", "six", "six and"), a warning box says so:
  _"Fives" sounds like "5". Name those calls or leave them out to keep the calls apart._
  (Quads 155 calls 5, so you'll see it straight away; **Use these calls** clears it.)
- **SettingsPanel component tests**: BPM stepper and tap tempo, phrase length and the call's
  count, count-off patterns and the "Your words" field, rotation names reaching the saved cue
  options, call buzz styles and "Feel a …", previews locked while practicing, the live note and
  "Start changes now", and the warnings box.
- Smoke test: Fives & sixes add 4 and 4& to the named calls and are saved (125 checks). New
  screenshot `40-fives-sixes` in the README gallery. 24 new unit and component tests (759 total).

### Decisions

- **A pair, off by default.** Most flag lines never throw fives or sixes; an always-on pair
  would add two steppers and two names nobody uses. A stored map has both or neither (one alone
  is treated as broken and falls back to the four names), so older saved maps and presets read
  unchanged.
- **Spoken as "fives" / "sixes"**, the plural guards use (per the glossary in
  `docs/colorguard-research.md`), rather than "quint"/"sext". The cost is that "fives" is close
  to "five" — hence the warning instead of silently allowing both in one drill.
- Turning the pair on can't push the quad: if the quad already sits at the end of the longest
  phrase (32) the switch is disabled.

### To test on your phone

- Turn on **Rotations → Fives & sixes**, tap **Use these calls** and practice: are "fives" and
  "sixes" clear at 155 BPM, and do rifle performers say them that way (or "quints")?
- Leave 5 in the calls to see the warning; does it read clearly in the yellow box?
- Speech itself isn't verifiable headlessly; the smoke test checks the calls and saved map.

## 2026-11-28

### Added

- **Custom presets keep the rotation names** (roadmap: "save the map with a custom preset").
  How many counts a quad takes changes with the tempo, so a preset of your own saved while
  Settings → Calls → **Say calls as: Rotations** is on now stores the name → count map with it:
  - The preset's line ends **"· said as rotations"**, and the Save button's screen-reader hint
    says the names are kept.
  - Applying it turns **Rotations** back on with that map (other sound options untouched).
  - With the preset selected, moving a name (e.g. Quad later) offers **Save rotation names to
    "Rifle 155"**; changing the tempo still offers "Save N BPM to …" (and saves the names too).
- Smoke test: save a named preset, switch to counts and Quick 8, apply it again → Rotations is
  back (123 checks). New screenshot `39-preset-rotation-names` in the README gallery. 20 new unit
  and component tests (735 total).

### Decisions

- **Only presets saved with Rotations carry names.** Applying a preset without a map leaves how
  calls are said alone, so built-ins and older presets behave exactly as before.
- **Saying calls as counts is personal.** Switching to Counts never offers to "update" a named
  preset, and updating a named preset while on Counts keeps its names.
- **Names don't make a drill new.** Two presets can't differ only by their names (the duplicate
  check still compares tempo-free toss settings); move the names with "Save rotation names to …"
  instead.
- Stored presets stay `version: 1`: the map is an optional field, older presets read fine, and
  a broken map drops only the names, not the preset.

### To test on your phone

- Turn on **Say calls as: Rotations**, set the quad where you catch it at your tempo, then
  Presets → Save as preset…. Switch to Counts and another preset, tap yours: is the voice back
  to "quad"? (Names are verified in the web build and smoke test; the spoken voice is not.)
- With your preset selected, move the Quad and check the "Save rotation names to …" button.

## 2026-11-27

### Added

- **Rotation names in the shared History CSV** (roadmap: "Rotation names in the History CSV
  export"). With Settings → Calls → **Say calls as: Rotations**, History → **Share** adds two
  columns at the end: **Calls by name** (`Triple: 3; Quad: 2; 4: 3`) and **Drops by name**
  (`4: 2`). Calls without a name stay as counts (`4`, `4&`). With **Counts** the CSV is exactly
  as before.
- **Component tests** for `VoicePicker` (open/close, iOS and Android voice labels, pick with a
  sample vs. pick-only while practicing, a saved voice the phone no longer lists, the empty
  list), `AppearanceSettings` (theme chips, the follow-the-phone note for dark / light /
  unknown, Normal / Big display) and `CountOffWordsField` (typing, cleanup on blur, where the
  words land, too many words for the counts before the call, the 8-word cap).
- Smoke test: with Rotations on, the downloaded CSV has the two name columns. 24 new unit and
  component tests (715 total); 121 smoke checks.

### Decisions

- **Extra columns, not renamed ones.** The count columns (`Calls`, `Drops by call`) stay first
  and unchanged so a coach's spreadsheet built on them keeps working; the name columns are only
  added when calls are said by name, so a counts-only performer's CSV doesn't grow empty columns.
- **Today's names, like History.** Sessions are stored as counts; the name columns use the map
  you have now, the same labels the History card shows. The count columns next to them keep a
  remap visible.

### To test on your phone

- Turn on **Say calls as: Rotations**, practice a few phrases, then History → Share into Notes
  or a spreadsheet: do the two new columns line up under their headers? (Nothing here depends on
  audio/TTS; verified in the web build's download.)
- No visible UI changed today, so the screenshots are unchanged.

## 2026-11-26

### Added

- **Stats and History name calls by rotation** (roadmap: "History / stats still label calls as
  counts; show the rotation name there too"). With Settings → Calls → **Say calls as:
  Rotations**, everything that lists calls now reads them the way the voice said them:
  - Session stats: the tally ("Triple", "Quad"), **called most** and **Latest: Triple · Quad ·
    Triple ✗**.
  - History: **Dropped most: Double (63% caught)** and the catch-rate trend rows.
  - The Drop button's grace-period label and hint: "toss 3 · Quad".
  - A call's detail list keeps the count in its heading — **"Triple (3) — every session"** — so
    an older session still makes sense after you remap a name.
  - Calls without a name (e.g. 4 on the default map) still read as counts. With **Counts**
    nothing changes.
- Label columns in the stats tally and History trends widen for names, and "called most" shows
  one name plus "+N" when calls tie (the full list is read to screen readers), so nothing wraps.
- **Component tests** for `SessionStatsCard` (totals, tally, latest, names, call detail) and
  `SessionHistoryCard` over real history state (totals, preset filter narrowing totals and Share,
  "Dropped most" and trends as counts or names, call detail open/close, Edit → delete with Undo,
  Clear all with its confirm).
- New screenshot `38-rotation-stats` in the README gallery. 21 new tests (691 total).

### Decisions

- **Today's names label saved sessions.** Sessions are stored as counts (as before); History
  shows each call by the name it has now. That keeps one label per call across the screen, and
  the detail heading's count ("Double (2 and)") makes a remap visible.
- **The CSV export keeps counts** — it's for a coach who may not use your names; a name column
  is on the roadmap if wanted.
- The engine functions (`summarizeStats`, `summarizeHistory`, `callTrend(s)`, `callDetail`,
  `dropButtonText`, `mostCalledLabel/Spoken`) take the naming options as an optional last
  argument, so every other caller is unchanged.

### To test on your phone

- With **Say calls as: Rotations** on, practice a few phrases, mark a drop, Stop and swipe to
  the second page: do "Triple ✗" and "Dropped most: Double" read naturally?
- Remap a name (e.g. Quad on 4) and check that History's labels follow and the detail heading
  shows the new count.
- Nothing here depends on audio/TTS; verified in the web build (screenshot 38).

## 2026-11-25

### Added

- **Say calls by rotation name** (roadmap: "Optional preset mapping rotation names
  (single/double/triple/quad) to count calls"). Settings → Calls → **Say calls as: Counts /
  Rotations**. With Rotations the voice says **"double"** instead of "two and" for a named call,
  and the practice display shows "Double" as the headline and in Toss / Next — while **"Catch on
  2&"** keeps the count the catch lands on. Calls without a name are still said as counts.
  - A stepper per name (**Single, Double, Triple, Quad**) sets the count each is caught on, one
    call at a time (2 → 2& → 3 …). Names stay in order: a double can't be caught before the single.
    Default: The DrillMaster's single 2, double 2&, triple 3, quad 3&.
  - **Use these calls** practices only the named calls that fit the phrase ("Practicing these
    calls" once it's in use); a note lists picked calls that have no name, e.g. _"4, 4 and, 5 have
    no name and are still called as counts."_ on Quads 155.
  - Saved with the other settings; a bad stored map falls back to the default.
  - Engine: `src/engine/rotations.ts`; `speechTextForCall` / `displayLabelForCall` take the naming
    options, and `practiceDisplay` takes them as a third argument.
- Practice display: the Toss and Next pairs are spaced apart so a name like "Triple" doesn't run
  into "NEXT".
- Smoke test: 120 checks (Use these calls, a call spoken as "triple", the choice saved). New
  screenshots `35-rotation-names`, `36-rotation-call`, `37-rotation-in-air` in the README gallery.
- 23 new unit and component tests (670 total).

### Decisions

- **Names map to counts, not the other way round.** Research (2026-10-23) showed a double's
  count length depends on the performer, the height and the tempo, so the count stays the model
  and a name is a label the performer sets. That keeps the release/catch timing, the phrase
  strip, warnings and stats exactly as they were.
- **The screen keeps the count** ("Catch on 2&"): the name tells you what to throw, the count
  tells you when it lands — the one thing the metronome can actually cue.
- **Four names** (single to quad), the common flag/rifle vocabulary; "fives"/"sixes" can come
  later. A name maps to one call; two names can't share a count.
- A **cue option**, like the voice and sounds: it isn't part of a preset and changes apply to the
  next call even while practicing. History and stats still show counts for now.

### To test on your phone

- Settings → Calls → Say calls as → Rotations, tap **Use these calls** and practice at 155 BPM:
  are "single", "double", "triple" and "quad" clear and finished before the release?
- Set the counts to how your guard actually catches them at that tempo (e.g. Quad on 4) and check
  the steppers feel right.
- Not verifiable here: real TTS timing of the longer words; the web build recorded "triple"
  being spoken on the call count.

## 2026-11-24

### Added

- **UI component tests** (roadmap: "UI component tests (needs `@testing-library/react-native`)").
  Until today only the pure logic behind the screens was tested; now the components themselves
  are rendered and tapped in Jest with React Native Testing Library 14 (dev dependency only, no
  native code, nothing changes in the app):
  - `PracticeDisplay` — ready dash and legend, the single screen-reader label, release headline
    and toss, "3 to catch", one phrase dot per count, Big sizes (no legend, no large-text scaling),
    phase color (see-through over the camera) and a forced Dark appearance.
  - `CallPicker` — tap chips to add/remove calls with the summary following, All / Odd / Even
    marking which is in use, the last call can't be removed, "Call 3 and" labels, disabled state.
  - `PageDots` — page label and hint, tap to switch, plain indicator without a handler.
  - `Stepper` / `Segmented` / `Toggle` — ±1 and ±5 steps, a big step clamped at the limits
    (238 + 5 → 240), buttons disabled at the limits, radios with the chosen one selected.
  - `PresetPicker`, wired to the real preset logic — apply, save under a tidied name, taken and
    empty names refused, rename, "Save 136 BPM to …", delete with Undo, Move earlier / later.
- 34 new tests (647 total). CI runs them with the rest (`npx jest`).

### Decisions

- **RNTL 14 + `test-renderer`**, the current pairing for React 19.3 / RN 0.88, rather than the
  deprecated `react-test-renderer`. Tests live next to the components in
  `src/components/__tests__/` and use the same `jest-expo` preset as the engine tests.
- **Test through real state**: each picker is rendered inside a small harness holding the
  settings in `useState` and calling the same engine functions Settings uses, so a test catches a
  component and its logic drifting apart, not just a callback firing.
- No visible change today, so the README screenshots weren't regenerated.

### To test on your phone

- Nothing new to try — the app behaves exactly as yesterday. (Still open from yesterday: the Big
  practice display from 2–3 m away.)

## 2026-11-23

### Added

- **Big practice display** (roadmap: "Display: optional full-screen practice mode … for propping
  the phone up across the floor"). Settings → Appearance → **Practice display: Normal / Big**.
  Big sizes the count to the screen — as large as a two-digit count can be while fitting the
  width and taking at most ~30% of the height: **250 pt on a 390 × 844 phone, up from 120**.
  The headline ("Release!", "4 count"), the "Catch on" line, the countdown and the Toss / Next
  values grow with it, and the phrase dots go up to 22 pt (they still shrink to fit 16 on a row).
  Saved with the other settings; Normal looks exactly as before.
  - Engine: `src/engine/displaySize.ts` (`displayMetrics(size, width, height)`, labels and note);
    `phraseStripLayout` takes an optional larger full dot size.
- Smoke test: 116 checks (Big makes the count 120 → 250 px, is saved, Normal restores it).
  New screenshots `32-big-display-setting`, `33-big-display-release`, `34-big-display-in-air`
  in the README gallery.
- 10 new unit tests (613 total).

### Decisions

- **A size option, not a separate "practice mode".** Since 2026-11-05 the practice page already
  shows only the display, Stop/Drop and the camera (settings are a swipe away), so the missing
  piece for across-the-floor practice was just size. Big keeps the same screen and controls.
- **Sized by math, not a fixed number**: the count fits "16" (phrases go up to 32 counts) across
  the card and leaves room for the headline, strip and buttons; never smaller than Normal and
  capped at 300 pt on tablets. Words grow by half as much as the count so "Mark time" stays on
  one line on a 320-pt phone; on iOS/Android the headline also shrinks to fit if needed.
- **Large-text settings don't enlarge Big further** (it's already sized to the screen and would
  push the buttons off), while Normal keeps honouring them as before.
- Lives under Appearance rather than Camera or Phrase, next to Light/Dark — it's about how the
  display looks, not what's practiced.

### To test on your phone

- Settings → Appearance → Practice display → Big, prop the phone 2–3 m away and Start Quads 155:
  can you read the count and "Catch on 4" mid-toss? Try with the front camera on and off.
- Try a 32-count phrase (counts 10–32 are two digits) and check nothing is clipped.
- Not verifiable here: real-device font metrics and readability at a distance; the web build
  (screenshots 33–34) and the unit tests cover the layout math.

## 2026-11-22

### Added

- **Pick a voice while practicing** (roadmap: "Live changes: choose a voice while practicing").
  The voice list no longer locks during practice. Tapping a voice only picks it — no sample,
  which would talk over the calls — and the next call is spoken with it, so the next call _is_
  the sample. The note under Voice says _"Pick a voice and hear it on the next call. Stop to test
  one on its own."_ Test voice and Feel a 5 still wait for Stop.
  - Engine: `voicePickerMode(running)` (`voices.ts`).
- **Start changes now** (roadmap: "Live changes: optional apply now"). When a phrase or call
  change made mid-practice is waiting for a toss that's further away than a count-in, a
  **Start changes now** button appears under _"Your changes start with toss N."_ It restarts
  the phrase straight away with a fresh count-in under the new settings and keeps the same
  session: toss numbers keep counting, stats carry on, and History keeps one entry. Screen
  readers hear _"Changes start now. Toss 8 is next, after the count-in."_
  - Engine: `applyNowOffer` (`liveSettings.ts`), `changesStartedNowAnnouncement`.
  - `usePracticeSession` gains `applyNow()` and `nextCountIndex`.
- Smoke test: 113 checks (voice list opens mid-practice; the offer appears for a 16 → 8 change
  during toss 1; after it, the 8-count releases land on clicks 9 and 17; still one session
  with 3 tosses). New screenshot `31-voice-while-practicing`; `12-live-change` now shows the
  button.
- 8 new unit tests (603 total).

### Decisions

- **Only offered when it's actually sooner.** Waiting takes until the pending toss's release;
  restarting takes the count-in (your count-in setting under the new phrase). The button
  disappears as the change gets closer, and never shows once the change's call has been spoken
  (a count-in is never shorter than the lead counts, so waiting is always quicker then).
- **A fresh count-in, not a mid-phrase jump.** The new settings need their lead counts to speak
  the first call anyway, and a count-in gives the performer time to reset. It reuses Resume's
  machinery (`resumeStats`), so the restart gap isn't counted in the session's time.
- **The toss in the air still counts** as a toss (it was released); only its catch cue is cut.
  Drop still marks it during the grace counts.
- **Voice picks don't preview while practicing** rather than previewing quietly between calls:
  any sample would land near a count-off or call at practice tempos.

### To test on your phone

- Start Standard 16, go to Settings mid-toss, pick 8 counts: **Start changes now** should
  appear; tap it — a count-in, then 8-count phrases. Stop and check History shows one session.
- While practicing, open Voice and pick another voice: the next call should be in that voice,
  with no sample spoken over the clicks.
- Not verifiable here: real TTS voice switching latency and how the cut-off call sounds; the
  web build (speech recorded, not played) and the unit tests cover the logic.

## 2026-11-21

### Added

- **Resume after leaving the screen** (roadmap: "Left the screen: a Resume button"). When the
  lock button or an app switch stopped practice, the note on the practice page now ends with
  _"Resume keeps counting this session; Start begins a new one."_ and a **Resume · toss 8**
  button under it. Resume plays a fresh count-in (your count-in setting), then carries on with
  the same session: toss numbers keep counting up, earlier drops and calls stay in the stats, and
  History keeps **one entry** for it, with the time away **not** counted in its duration. Start
  still begins a brand-new session. Screen readers hear _"Resumed. Toss 8 is next, after the
  count-in."_
  - Engine: `resumeStats`, `statsDurationMs` and `SessionStats.earlierMs` (`stats.ts`);
    `canResume`, `RESUME_WINDOW_MS` and `interruptedNote(summary, resumable)`
    (`interruption.ts`); `practiceResumedAnnouncement`.
  - `usePracticeSession` gains `resume()`.
- Smoke test: 108 checks (Resume is offered at toss 2, clears the note, plays a full count-in
  before the next release, and the History totals read "1 session, 2 tosses"). Screenshot
  `30-left-the-screen` now shows the Resume button.
- 13 new unit tests (595 total).

### Decisions

- **Offered for 30 minutes after leaving the screen**, then only Start. A phone call or a text is
  a pause; coming back after a long break is a new practice (you'd re-warm up anyway). The window
  is checked again each time the app comes back to the screen, and when Resume is tapped.
- **Only after leaving the screen, not after Stop.** Stop is a deliberate end; the note (and
  its Resume) disappears on the next Start.
- **Only with at least one toss.** Before the first toss, Resume and Start would be the same.
- **Fresh count-in, new calls.** Calls are random and the phrase position is lost, so Resume
  starts a new phrase after the count-in rather than trying to rejoin the old one.
- Settings changed while stopped apply to the resumed run, and the History entry is labelled with
  the tempo/phrase/preset at the final Stop (the same rule as live changes).

### To test on your phone

- Start Quads 155, make a few tosses, lock the phone for a few seconds, unlock: the note should
  offer **Resume · toss N**. Tap it: a count-in, then the next toss. Stop and check History shows
  one session with all the tosses and about the time you actually practiced.
- Lock the phone for more than 30 minutes mid-practice: on return only Start should be offered.
- Not verifiable here: app-state changes on a real phone; the web build (a hidden tab counts as
  the background) and the unit tests cover the logic.

## 2026-11-20

### Added

- **Practice stops when Guardrr leaves the screen** (roadmap: "Background audio" — researched
  first, see below). Pressing the lock button or switching apps mid-practice now stops the
  session like Stop: it's saved to History with the time actually practiced, and when you come
  back the practice page says _"Stopped when Guardrr left the screen, after 7 tosses (2:15).
  They're saved in History. Tap Start to go again."_ The note goes away on the next Start.
  Before, the metronome went silent in the background and, on return, picked up mid-phrase with
  the time away counted in the session's duration.
  - Engine: `shouldStopForAppState`, `interruptedNote` (`src/engine/interruption.ts`).
- **Research: `docs/background-audio.md`** — what keeping the metronome going with the screen
  locked would take, read from the exact Expo SDK 58 / React Native 0.88 code in use.
- Smoke test: 104 checks (going to the background stops the clicks; coming back shows Start and
  the note; Start clears it). New screenshot `30-left-the-screen` in the README gallery.
- 7 new unit tests (582 total).

### Fixed

- **A unit test failed in US time zones**: the History date test put "yesterday" 25 hours
  before 6:30 PM on Nov 1 — the day US clocks fall back, so that's 6:30 PM, not 5:30 PM. CI
  runs in UTC, so it only showed up locally. The test now builds the date from the calendar
  (checked in New York, Los Angeles, London, UTC, Tokyo and Sydney). A test bug, not an app bug.

### Decisions

- **No background playback yet.** React Native on Android stops JS timers while the app is in
  the background (`JavaTimerManager.onHostPause`), and Guardrr's clicks, calls and buzzes are
  all started from JS. expo-audio's background mode keeps the audio session alive but doesn't
  restart those timers. iOS could be kept alive with a silent loop, but one setting that works
  on iPhone and silently doesn't on Android is worse than a clean stop. Real background
  practice needs clicks and recorded calls on a native audio clock (react-native-audio-api),
  which is also the fix for the click- and speech-latency items still on the roadmap.
- **Stop, not pause.** Calls are random, so there's nothing to resume mid-phrase; a fresh
  Start gives a fresh count-in to get back in time. A "Resume" that keeps the same session's
  stats is on the roadmap if interruptions turn out to be common.
- **Only `background` stops it.** iOS reports `inactive` for Control Center, notification
  banners and the app switcher opening; timers keep running then, so practice continues.
- The expo-audio config plugin is **not** added to `app.json`: it would turn on background
  playback and add the microphone permission by default, and neither is used yet.

### To test on your phone

- Start practice, press the lock button for a few seconds, unlock: practice should be stopped,
  with the note above Start, and the session in History with roughly the time before you left.
- Swipe down Control Center (iPhone) or the notification shade (Android) mid-practice: does
  practice keep going? (Expected on iPhone; on Android the shade may count as leaving.)
- Not verifiable here: app-state changes on a real phone. Today's checks cover the logic, and
  the web build (a hidden browser tab counts as the background).

## 2026-11-19

### Added

- **Your own count-off words** (roadmap: "Custom count-off words"). A fifth "Count it as" chip
  under Settings → Phrase → Speak the count-off: **Your words**. Type a cue — a captain's "hit
  it", "and set", "ready set go" — and the voice says it **one word per count, ending on the
  count just before the call**, like "Ready, and". The toggle reads _Speak the count-off ("hit,
  it", then the call)_, and a note under the field says where the words land (_"Spoken on
  counts 11–12, one word per count, then the call."_) or that there are more words than counts
  before the call (the field turns red).
  - Engine: `CountOffPattern` gains `'custom'`; `CueOptions.countOffWords` (saved; older
    settings start from "ready set"); `parseCountOffWords`, `formatCountOffWords`,
    `parseStoredCountOffWords`, `countsBeforeCall`, `customCountOffNote`. "Ready, and" now
    runs through the same code (`cueWord`) as your words.
  - UI: `CountOffWordsField` (saved as you type).
- Smoke test: 101 checks (your words are cleaned up, spoken before the call, saved, and flagged
  when too many). New screenshot `29-count-off-your-words` in the README gallery.
- 13 new unit tests (575 total).

### Fixed

- The README gallery's last row was shifted one column ("Call to feel" sat under "Taps in
  fours"); each screenshot now sits under its own heading.
- **Flaky smoke test**: the catch-rate trend check failed about one run in seven — when the
  random call dropped earlier in the test was a 2, it shared its call with an older test
  session and read "100% → 100%, steady". The check now keeps only the two sessions it means.
  (A test bug, not an app bug.)

### Decisions

- **One word per count, ending just before the call**, the same place as "Ready, and": with the
  default lead of 4 there's no room for a cue near the release anyway, and the call is the "go".
- **All the words or none.** A cue cut short ("…it") means nothing, so with more words than
  counts before the call nothing is spoken and the note says how to make room (shorter lead,
  longer count-in, fewer words). With the default 8-count count-in and lead 4, up to 4 words fit.
- **Up to 8 words of up to 16 letters**, lower-cased (some voices spell out "SET" as letters),
  punctuation dropped except apostrophes and hyphens ("let's", "one-two"). Accented letters are
  kept, but the voice still speaks English (your chosen voice).
- **An empty field is allowed** (the count-off is silent, the note says to type words) rather
  than snapping back to "ready set" while you're editing.

### To test on your phone

- Settings → Phrase → **Speak the count-off** → **Your words**, type your captain's cue, then
  Start with Quads 155: do the words land on the clicks right before the call, and are short
  words like "it" clear at 155 BPM?
- Type a long cue (5+ words) and check the note turns red and explains it; lengthen the
  count-in to **Phrase** and see it fit.
- Not verifiable here: speech timing runs only on a device; today's checks cover the word
  timing logic, the saved words, the spoken words (web speech mock) and the Settings UI.

## 2026-11-18

### Added

- **Call to feel** (roadmap: "Feel a 5: optionally let the performer pick which call to feel").
  Under Settings → Sound → Call buzz, when the style is Buzz the number or Taps in fours, a row
  of your calls appears above the Feel button. **Tapping a call plays it on the phone at once**
  and makes it the button's call ("Feel a 4 and"), so you can compare 4& and 5 back to back.
  A call that wouldn't tap out at your tempo and lead plays the double buzz, as it would in
  practice. The Double buzz style has no chips (it feels the same for every call).
  - Engine: `callBuzzSample` takes an optional picked call; `callBuzzSampleCalls`.
- **"Ready, and" count-off** (roadmap: "Prep patterns beyond the count-off"). A fourth
  "Count it as" chip under Settings → Phrase → Speak the count-off: instead of numbers, the voice
  says **"ready" and "and" on the two counts just before the call**, and the call is the "go".
  The toggle reads _Speak the count-off ("ready, and", then the call)_.
  - Engine: `CountOffPattern` gains `'ready'` (saved; older settings keep their pattern).
- Smoke test: 96 checks ("Ready, and" is spoken right before the call and saved; picking a
  call to feel renames the button; no chips for the double buzz). New screenshots
  `27-feel-a-call` and `28-count-off-ready` in the README gallery.
- 10 new unit tests (562 total).

### Decisions

- **The picked call isn't saved.** It's only for trying the taps; when you change your calls or
  reopen the app, the button goes back to the longest call that taps out (the hardest one).
- **Tapping a chip plays right away** rather than only selecting it — one tap to feel a call is
  the point; the button replays it.
- **"Ready, and" is tied to the call, not the release.** The count-off always stops when the
  call is spoken, so with the default lead of 4 the number patterns have almost no room ("5 6
  7 8" has none). Two words right before the call fit any lead, and the call itself becomes the
  cue to go.
- **Both words or none**: with less than two counts of count-in before the call (e.g. a 4-count
  count-in with a lead of 3) nothing is spoken — a lone "and" means nothing.
- A custom word list was left for later (roadmap): it needs a text field and a way to time the
  words, and "ready, and" covers the common spoken cue.

### To test on your phone

- Settings → Sound → Buzz with the call → **Buzz the number**, then tap **4&** and **5** under
  **Call to feel**: can you tell them apart?
- Settings → Phrase → **Speak the count-off** → **Ready, and**, then Start with Quads 155: you
  should hear "ready, and" on counts 3 and 4 of the count-in, then the call on 5. Is the short
  "and" clear at 155 BPM, or clipped?
- Not verifiable here: haptics and speech timing only run on a device; today's checks cover the
  logic, the saved setting, the spoken words (web speech mock) and the Settings UI.

## 2026-11-17

### Added

- **Taps in fours** (roadmap: "Buzz the number: optionally group long calls"). A third call
  buzz style in Settings → Sound → Call buzz, next to Double buzz and Buzz the number. Long
  calls are split into **groups of four with a pause between groups** — a **7 is four taps, a
  pause, then three**; a 5 is four taps, a pause, one. Calls up to 4 feel exactly as with Buzz
  the number. Because groups are easier to count, calls **up to 12** tap out (8 in one row).
  - Engine: `CallBuzzStyle` gains `'grouped'`; `pulseGroups`, `maxPulses`, `PULSE_GROUP_SIZE`,
    `MAX_GROUPED_PULSES`; `callPulsePattern`, `callsTooLongToBuzz` take the style; the note
    under the chips explains the groups and the 12-count limit.
- **Feel a 5** — a button under the call buzz style that plays the buzz on the phone right
  away, so you can learn the taps without starting a session. It plays the **longest call in
  your set that taps out** at your tempo and lead (the hardest one you'll get), or the double
  buzz. Disabled while practicing, like Test voice.
  - Engine: `callBuzzSample`, `callBuzzSampleLabel` ("Feel a 5", "Feel an 8").
- Smoke test: 91 checks (Taps in fours is saved and explained; the Feel button names its call).
  New screenshot `26-taps-in-fours` in the README gallery.
- 15 new unit tests (552 total).

### Decisions

- **Groups of four**, not balanced halves (7 = 4 + 3, not 3 + 4 or 3 + 2 + 2): the first group
  is always a full four, so the performer only has to count the last group — "four, then
  three". Four is about as many quick taps as people count reliably without counting one by one.
- **The pause between groups is one extra gap** (two gaps total), the same as the pause before
  an "and" tap. The "and" tap stays lighter, which is what tells "4 and" from "5" — flagged
  below to check on a phone.
- **Same 120–200 ms spacing and the same half-count margin before the release**, so a grouped
  call needs a little more room; calls that don't fit still fall back to the double buzz.
- **The Feel button plays the longest call that fits**, rather than a fixed 5, so it shows the
  groups and the "and" tap when your set has them and never demonstrates a call that would
  really get the double buzz at your tempo.

### To test on your phone

- Settings → Sound → **Buzz with the call** → **Taps in fours**, then press **Feel a …**: does
  the pause between groups stand out? With Quads 155 it plays a 5 (four, pause, one).
- Add 4& and 5 to your calls and compare by feel: is the light "and" tap clearly different from
  a fifth medium tap? If not, tell me and the "and" will get a longer pause.
- Not verifiable here: haptics only run on a device; today's checks cover the timing logic, the
  saved setting and the Settings UI.

## 2026-11-16

### Added

- **Buzz the number** (roadmap: "Call buzz: an option to buzz the call's number"). The call buzz
  in Settings → Sound (now **Buzz with the call**) has two styles when it's on:
  - **Double buzz** (default, as before) — a double pulse that says "a call was made, look".
  - **Buzz the number** — the call itself as taps, so you can feel it without looking: a **5 is
    five taps**, a **3&** is three taps, a pause, and one lighter tap. A pop toss ("1") is a single tap.
  - The note under the chips explains the taps, or names any calls that can't be tapped out in
    time at your tempo and lead (_"Call 3 doesn't fit as taps before the release at 155 BPM, so it
    gets the double buzz."_); calls over 8 counts always get the double buzz.
  - Engine: `CallBuzzStyle`, `callPulsePattern`, `callsTooLongToBuzz`, `callBuzzNote`;
    `CueOptions.callHapticStyle` (saved; settings from before today keep the double buzz).
  - Feedback: the haptic player gains `playPulses` (timed medium/light impacts) and `stop`; Stop
    cancels pulses that haven't played yet, and a new call replaces any left over.
- Smoke test: 87 checks (the style is saved, explains itself, and hides with the switch). New
  screenshot `25-buzz-the-number` in the README gallery.
- 23 new unit tests (537 total).

### Decisions

- **Pulses 120–200 ms apart.** Wider adds nothing; closer and phone motors blur into one buzz.
  The pattern is spread over the counts left before the release and must end **half a count
  before it**, so the heavy release buzz always stands apart. At Quads 155 with 4 lead counts
  every call (3–5&) taps out at the full 200 ms.
- **Fall back to the double buzz rather than squeeze.** A call that can't fit legibly (fast
  tempo with 1 lead count, or more than 8 taps) still buzzes — just the double pulse — so the
  performer never misses that a call was made.
- **The "and" is a lighter tap after a double gap**, not an extra tap, so "3&" can't be confused
  with a 4.
- **Plain timers for the pulses.** A pattern lasts under a second, so drift doesn't matter; the
  call itself still starts on the drift-corrected count tick.

### To test on your phone

- Settings → Sound → **Buzz with the call** on → **Buzz the number**, then practice Quads 155
  with the phone in a pocket: can you count the taps for 3, 4 and 5, and tell 3& (three, pause,
  light tap) from 4? Are 200 ms gaps comfortable, and does the last tap end clearly before the
  release buzz?
- With 1 lead count (Settings → Phrase), the note should say which calls get the double buzz.
- Android: the "medium" impact can feel weak on some phones — note if the taps are hard to feel.
- Not verifiable here: haptics only run on a device (the web build has no vibration motor API in
  use), so today's checks cover the timing logic, the saved setting and the Settings UI.

## 2026-11-15

### Added

- **Appearance: System / Light / Dark** (roadmap: "In-app theme override"). A new **Appearance**
  section in Settings (under Camera) lets you force the dark or light theme instead of following
  the phone — e.g. dark in a dim gym at night without switching the whole phone to dark mode, or
  light outdoors in sunlight. **System** (the default) still follows the phone live, and the note
  under the chips says what it means right now (_"Following the phone: light right now."_). The
  choice is saved with the other settings; settings saved before today keep following the phone.
  - Engine: `AppearancePreference`, `APPEARANCE_PREFERENCES`, `resolveDark`, `appearanceLabel`,
    `appearanceNote`; `PracticeSettings.appearance`.
  - Theme: `AppearanceContext` (App provides the saved choice), `themeForAppearance`; `useTheme`
    resolves the choice against the phone's scheme, so every component follows it unchanged.
- **No flash of the defaults at launch.** The splash screen now stays up until the saved
  settings are read (at most 2 s, in case storage never answers), so the app opens straight in
  your saved theme and tempo instead of showing Quads 155 in the phone's theme for a moment.
- Smoke test: 83 checks (Dark overriding a light browser, being saved, surviving a reload, and
  System following the browser again are new). Screenshot `24-appearance-dark` added to the
  README gallery.
- 8 new unit tests (514 total).

### Decisions

- **The override lives in the app's own theme, not `Appearance.setColorScheme`.** React Native's
  override also recolors native pieces (switch tracks, the keyboard), but on Android it goes
  through the system night-mode setting, which can recreate the activity — that would cut off a
  running practice. Our palette covers everything Guardrr draws; native switch tracks keep the
  phone's look (they read fine on both themes).
- **Three chips, System first**, like the phone's own setting; System stays the default so
  nothing changes for anyone who doesn't touch it.
- **Appearance sits next to Camera**, the other "how the practice page looks" setting, rather
  than with Sound.

### To test on your phone

- Settings → Appearance → **Dark** with the phone in light mode: both pages, the status bar and
  the practice display colors should switch at once. Close and reopen the app — it should open
  dark, with no flash of light after the splash.
- Back to **System**, then change the phone's appearance in Control Center / quick settings: the
  app should follow it while open.

## 2026-11-14

### Added

- **Double buzz with the call** (roadmap: "Optional haptic on the call too"). A new switch in
  Settings → Sound makes the phone give a double pulse on the count the call is spoken, so a
  performer who can't hear the voice (loud gym, music playing, hard of hearing) knows to glance
  at the screen for the call. Off by default; saved with the other sound options.
  - Engine: `CueOptions.callHaptics`, `HapticKind` gains `'call'`.
  - Feedback: `createHapticPlayer` plays the call with `Haptics.notificationAsync(Warning)`.
- **Open a call's sessions from the session stats** (roadmap: "Call detail: open it from the
  session stats"). In **Last session** (or **This session** while practicing), a call that
  already has saved sessions is underlined; tap its row to list every session it came up in —
  date, drill, "2 of 4", 50% — right under the row. Tap again or **Close** to hide it. A hint
  under the bars says the rows are tappable.
  - UI: the panel is now one `CallDetailPanel` shared by History and the stats card.
- Smoke test: 77 checks (the call-buzz switch being saved, and opening/closing a call from the
  session stats are new). Screenshots `22-stats-call-detail` and `23-call-buzz` added to the
  README gallery.
- 5 new unit tests (506 total).

### Decisions

- **The call buzz is a "look at the screen" signal, not the number itself.** A haptic can't
  say "five" quickly enough at 155 BPM with a 4-count lead, so it uses the system's distinct
  warning pattern (double pulse) and the screen shows the call. Buzzing the number as pulses is
  on the roadmap in case glancing proves too hard.
- **One vibration per tick: release, then call, then catch.** The release buzz is the one the
  toss depends on; the call carries new information, so it beats the catch tap when a call is
  spoken on the count a toss is caught (e.g. a 13 with a 4-count lead in 16).
- **The first call buzzes too**, in the count-in, since it is spoken there.
- **The stats card's call detail covers all of History**, not the History card's filters: it's
  about the call you just practiced, wherever it came up. Calls with no saved sessions yet
  (the running session is saved at Stop) aren't tappable.

### To test on your phone

- Settings → Sound → turn on **Double buzz with the call**, and Start with the phone in your
  pocket or on the floor: you should feel a double pulse when the call is spoken that feels
  different from the heavy buzz on the release. (Haptics can't be felt in the headless web
  check, so this is untested on a device.)
- After a session, tap a call in **Last session**; the list should match that call's rows in
  History.

## 2026-11-13

### Added

- **Choose how the count-off is counted** (roadmap #12: "Custom prep patterns"). With
  **Speak the count-off** on, a new row of chips — **Count it as** — offers:
  - **5 6, 5 6 7 8** — the prep count, as before (default);
  - **1 – 8** — a straight "one, two, three … eight" for drills counted in from a full eight;
  - **5 6 7 8** — only the last four counts.

  The switch's summary follows the choice (e.g. _"Speak the count-off (1 2 3 4, then the
  call)"_ with the default 4-count lead). As before, the voice always stops before the call.
  The choice is saved with the other sound options.
  - Engine: `CountOffPattern`, `COUNT_OFF_PATTERNS`, `countOffPatternLabel`,
    `isCountOffPattern`; `countOffWord`/`countOffWords`/`countOffSummary` take a pattern;
    `CueOptions.countOffPattern`.

- **Open a call's sessions from "Dropped most"** (roadmap: "Call detail: open it from
  'Dropped most'"). The calls in the "Dropped most" line are now tappable (underlined). A call
  with trend bars opens its list under its trend row, as before; a call you've only practiced
  in one session so far — no trend yet — opens it right under the "Dropped most" line. Tap
  again or **Close** to hide it.
  - Engine: `callDetailAnchor` (historyTrend.ts).
- Smoke test: 73 checks (the straight count-off being spoken, its chips hiding when the
  count-off is off, and opening/closing a call from "Dropped most" are new). Screenshots
  `20-count-off-straight` and `21-dropped-detail` added to the README gallery.
- 11 new unit tests (501 total).

### Decisions

- **"Custom prep patterns" means the count-off words, as three fixed choices.** The prep
  ("5 6, 5 6 7 8") is how guards are counted in; a straight eight and a quick "5 6 7 8" are
  the other common ways to start a drill. A free-text word list would need a TTS check per
  word and a new editor; three chips cover the common cases now (a custom list is on the
  roadmap if needed).
- **Prep and straight need 8 counts of count-in.** With a 4-count count-in all three patterns
  fall back to "5 6 7 8", the only count that fits.
- **A detail opened from "Dropped most" moves under the trend row when the call has one**, so
  there is only ever one detail panel and its bars stay in view.
- `Segmented` (the chip-row control) now accepts text options as well as numbers.

### To test on your phone

- Turn on **Speak the count-off**, pick **1 – 8** and Start: you should hear "one, two, three,
  four" over the count-in clicks and then the call, without the words lagging behind the
  clicks at 155 BPM.
- In History, tap a call under "Dropped most" — with VoiceOver on too, if you can, to check
  each call can be focused on its own.

## 2026-11-12

### Added

- **Filter History by tempo** (roadmap: "History: filter by tempo / phrase length"). A second
  row of chips under the preset chips — **All tempos**, **120 BPM**, **155 BPM** — narrows the
  totals, "Dropped most", the trends, the session list and Share to one tempo. When your
  sessions use more than one phrase length, the chips say which (**155 BPM · 8**). The row
  only appears when the sessions shown span two or more tempos, so picking a preset that you
  always practice at one tempo hides it. Your choice is remembered after a restart, like the
  preset filter. A shared CSV is titled with the filters, e.g. _"Guardrr history: 120 BPM · 16 counts"_.
  - Engine: `tempoFilters`, `resolveTempoFilter`, `filterByTempo`, `tempoFilterLabel`,
    `combinedFilterLabel`, `parseTempoFilterKey`; `PracticeSettings.historyTempoFilter`.
- **Every session of one call** (roadmap: "History trend: a per-call detail view"). Tap a
  call's trend row under "Dropped most" and a panel opens right under it: _"7 — every
  session"_, its totals (_4 sessions · 15 tosses · 67% caught_) and each session newest first
  with its date, drill and how many of that call you caught (**2 of 4 · 50%**). Tap the row
  again or **Close** to hide it. It follows both filters. Lists up to 25 sessions, then "and N
  older sessions".
  - Engine: `callDetail`, `CALL_DETAIL_SESSIONS` (historyTrend.ts).
- Smoke test: 68 checks (tempo chips, the tempo filter surviving a reload, a one-tempo preset
  hiding them, and the call detail opening/closing are new). Screenshots `18-history-tempo`
  and `19-call-detail` added to the README gallery.
- 19 new unit tests (490 total).

### Decisions

- **Tempo and phrase length are one filter, not two.** A tempo means little without its
  phrase ("120 BPM" in Quick 8 vs Standard 16 are different drills), and two more chip rows
  would crowd History. The phrase length is only named when it actually varies.
- **The tempo filter is applied after the preset filter, and its chips are built from what
  the preset leaves.** Inside a preset there is usually one tempo, so the row disappears
  instead of offering a choice that changes nothing; the saved tempo comes back when you
  return to All.
- **The call detail opens in place, not on a new screen.** The app has no navigation stack
  yet (two swipe pages), and an inline panel keeps the trend bars it explains in view.
- The detail counts drops per call the same way the trend does (never more drops than
  tosses), so its totals and the "Dropped most" numbers always agree under the same filter.

### To test on your phone

- Practice a couple of sessions at different tempos (e.g. Quads 155 and a slower drill),
  then try the tempo chips in History — tell me if two rows of chips feel too busy.
- Tap a call's trend bars: the list of sessions should open right under it and be easy to
  close while scrolling.

## 2026-11-11

### Added

- **Drop marks the right toss right after a release** (roadmap: "Drop button: a grace period").
  For the first 2 counts after a release — as long as the new toss hasn't been caught — Drop
  marks the toss _before_ it, and the button gets a second line saying which: **Drop · toss 3 ·
  5**. So in Quick 8 with a 7 (caught one count before the next release), a drop tapped a beat
  late still lands on the toss you dropped. A second tap undoes it, as before. Screen readers
  hear "Marks the previous toss (5) as dropped".
  - Engine: `dropTarget`, `dropButtonText`, `DROP_GRACE_COUNTS`; toss records remember when
    they were released and whether their catch was reached.
- **Catch-rate trend per call in History** (roadmap: "History: catch-rate trend per call").
  Under "Dropped most", each of those calls gets a row of small bars — its catch rate in each of
  its last 10 sessions, oldest on the left — then _earlier → later_ and **↑ better**, **↓
  worse** or _steady_. It follows the History filter (e.g. only Quads 155 sessions).
  - Engine: `callTrend`, `callTrends`, `trendHalves`, `trendDirection` (historyTrend.ts).
- Smoke test: 62 checks (Drop naming toss 1 right after toss 2 is released, and a trend reading
  "getting better" are new). Screenshot `17-drop-previous` added to the README gallery.
- 20 new unit tests (471 total).

### Fixed

- "Called most" in the session stats wrapped onto two lines when calls tied ("4, 4 and"),
  pushing the tally down. It now uses the short labels ("4, 4&") and past two ties reads
  "1, 2 +3"; screen readers still hear every call.

### Decisions

- **Grace = 2 counts, and only while the new toss is in the air.** Nobody can know a toss just
  released will be dropped, so a tap then means the last one. Two counts covers a late tap after
  a catch on the count before the release, without stealing taps for long. A "1" (caught on the
  "and" of 1) ends the grace at its catch. The first toss of a run has nothing before it, so Drop
  marks it. Stopping during the grace keeps the same target, so a drop tapped right after Stop
  also lands on the toss just caught.
- **Trend = earlier half vs later half, toss-weighted.** A call's sessions are split in two (the
  middle one left out when odd) and each half's tosses pooled, so a 2-toss session can't swing
  it. Under 5 points of change reads as _steady_ (one drop in 20 tosses is noise). The numbers
  shown ("50% → 88%") are those two halves, so the words and numbers always agree — the first
  attempt showed the first and last session ("100% → 100% ↑ better"), which was confusing.
- Trends are shown only for the calls in "Dropped most" (at most 3) and only once a call came
  up in 2 or more sessions, to keep History short.

### To test on your phone

- Quick 8 with a 7 in the calls: drop one on purpose and tap **Drop** just after the next
  release. The button should read "toss N · 7" and the stats should mark that 7. Tell me if
  2 counts feels too short or too long.
- After a few sessions with drops, check the trend bars under "Dropped most" read sensibly.

## 2026-11-10

### Added

- **Spoken count-off** (roadmap: "Count-in: optionally speak the count-off"). New switch under
  the count-in in Settings: **Speak the count-off**. The voice counts the guard in over the
  count-in clicks the way a captain would — "five, six, five six seven eight" over an 8-count
  (or full-phrase) count-in, the 5 and 6 held for two counts each, or a quick "five six seven
  eight" over a 4-count one — and stops as soon as the first call is due. The switch's label
  says what you'll hear with your settings: with Quads 155 (call 4 counts early) it's _"5 6, then
  the call"_; with a 2-count lead, _"5 6, 5 6, then the call"_. Off by default; saved with the
  sound options and kept when you switch presets.
  - Engine: `countOffWord`, `countOffWords`, `countOffSummary` (countIn.ts); `CueOptions.countOff`.
- **History remembers its filter.** The preset chip you picked in History (e.g. _Quads 155_)
  comes back after the app restarts instead of resetting to All.
  - Engine: `parseHistoryFilterKey`; `PracticeSettings.historyFilter`.
- Smoke test: 60 checks (the History filter surviving a reload is new). Screenshot
  `16-count-off` added to the README gallery.
- 15 new unit tests (451 total).

### Fixed

- The flaky smoke check "changes start with toss 2" read the note under Phrase right after the
  tap, before React re-rendered it, so it sometimes saw the generic "next toss that hasn't been
  called yet". It now waits (up to one count) for the toss number. The app itself was fine — the
  accent check in the same run always showed the change landing on toss 2. Passed 3 runs in a row.

### Decisions

- The count-off is lined up with the **end** of the lead-in phrase, so the "8" always falls on
  the count before the release whatever the phrase length (16, 32, 8…).
- **The call wins.** Count-off words stop on the count the first call is spoken (lead counts
  before the release) and never come back that run, so a word can't cut the call off (each new
  utterance stops the last one). Since the lead is always at least 1, the spoken "eight" is
  always replaced by the call — you hear "5 6, 5 6 7" then the call with a 1-count lead.
- Words, not digits, are sent to the speech engine ("five", like the calls), and only during the
  count-in: later phrases keep their prep silent, since the call is already being spoken there.
- A count-in of 5–7 counts (possible with a long lead) gets the quick "5 6 7 8" on its last
  4 counts. If the lead swallows the whole count-off, the switch says so ("no room before the
  call: shorten the lead") instead of silently doing nothing.
- A saved History filter whose sessions were all deleted shows All but isn't forgotten:
  History loads after the settings, so dropping an unmatched key on load would lose a valid
  choice. It's only replaced when you tap another chip.

### To test on your phone

- Turn on **Speak the count-off**, set the count-in to 8 and press Start: check the "five …
  six …" lands on the clicks and the call still comes out clean. Try it at 155 BPM with the
  _Fast_ voice — if the words drag behind the clicks, tell me (speech latency can't be measured
  here; noted in the roadmap).
- Pick a preset chip in History, close the app fully and reopen: the same chip should be
  selected.

## 2026-11-09

### Added

- **Filter History by preset** (roadmap: "History: filter or total by preset"). When your
  history spans more than one preset, chips appear above the totals — _All 5 · Quads 155 2 ·
  Standard 16 2 · No preset 1_. Tap one and the totals, catch rate, "Dropped most" and the
  session list cover only that drill. **Share** sends what you're looking at: with a filter on,
  only those sessions, titled _Guardrr history: Quads 155 (2 sessions)_.
  - Engine: `historyFilters`, `filterHistory`, `resolveHistoryFilter`, `historyFilterLabel`;
    `historyShareTitle` takes the filter's label.
- **Reorder your presets** (roadmap: "Custom presets: reorder"). Select one of your own presets
  and **‹ Move earlier** / **Move later ›** appear next to Rename, so the drills you use most
  come first. Saved right away. Built-in presets always stay first.
  - Engine: `presetMoves`, `moveCustomPreset`; `useCustomPresets().movePreset`.
- Smoke test: 6 new checks (59 total) — the three filters and a filtered Share on a history with
  an older hand-tuned session; moving a preset and the order surviving a reload. Screenshots
  `14-history-filter` and `15-move-preset` added to the README gallery (the sample history now
  has a Quads 155 session too).
- 20 new unit tests (436 total).

### Decisions

- Filters group sessions by the **preset name saved with them**, most recently practiced first,
  then "No preset" (hand-tuned settings and sessions from before presets were recorded). Names
  that differ only in case stay apart — they were different presets when saved.
- The chips only show when there's something to choose (two groups or more), and a filter whose
  sessions are all deleted falls back to All. The choice isn't saved yet; it resets to All when
  the app reopens (roadmap item added).
- Edit → **Clear all history** still clears everything, not just the filtered sessions — its
  confirm already says how many ("Delete all 5 sessions?").
- Reordering uses **Move earlier / Move later** buttons rather than drag-and-drop: no new native
  module (drag needs a gesture library), works with a screen reader ("Moved Odd drill earlier: 1
  of 2 of your presets"), and with at most 12 presets a few taps is enough. Drag stays on the
  roadmap.

### To test on your phone

- Practice a few tosses with two different presets, Stop, and swipe to History: tap a preset
  chip and check the totals and rows only cover that preset. Tap **Share** with a filter on and
  check the CSV only has those sessions.
- Save two presets of your own, select one and tap **Move earlier / Move later**; restart the
  app and check the order stuck.
- The smoke test's live-change check failed once on the first run here (a timing check on a busy
  machine) and passed on a re-run; nothing in today's change touches it. Noted in the roadmap.

## 2026-11-08

### Added

- **History shows the preset of each session** (roadmap: "show which preset a History session
  used"). A small line under each date reads _Quads 155 · 155 BPM_, or _120 BPM · 16 counts_
  for hand-tuned settings and for sessions saved before today. A screen reader hears the preset
  too.
- **Share your history as CSV** (roadmap: "export/share sessions (CSV) for a coach"). History →
  **Share** opens the phone's share sheet with every saved session as CSV text — one row per
  session, newest first: date, time, preset, BPM, counts per phrase, minutes, tosses, dropped,
  caught %, calls and drops by call (`3: 3; 3&: 2`). It pastes straight into Numbers / Sheets /
  Excel. On the web (no share sheet) it downloads `guardrr-history-YYYY-MM-DD.csv`.
  - Engine: `presetForToss`, `SessionRecord.preset`, `sessionRowDetail`, `historyCsv`,
    `csvCell`; `src/sharing/shareHistory.ts` wraps React Native's `Share`.
- Smoke test: 3 new checks (53 total), including the downloaded CSV's contents. Screenshot
  `13-history-share` added to the README gallery.
- 27 new unit tests (416 total).

### Fixed

- Changing the tempo (or tapping another preset) after Stop relabelled the finished session the
  next time it was re-saved — after a late Drop, or when the app went to the background. The
  smoke test caught it: a session practiced at 120 BPM was saved as 121 after a BPM + 1 and a
  reload. A session now keeps the tempo, phrase and preset that were playing at Stop.

### Decisions

- A session stores the preset's **name at save time**, not its id: renaming or deleting a preset
  later doesn't rewrite history, and nothing breaks when a custom preset is gone. Sessions keep
  the preset matched by what was playing at Stop (like the phrase length), ignoring tempo — the
  tempo is shown next to it.
- Sharing sends the CSV as **text** through React Native's built-in `Share` rather than a file
  attachment: no new native module (works in Expo Go), and the text pastes into a spreadsheet.
  A real `.csv` attachment would need `expo-sharing` + `expo-file-system`; added to the roadmap
  in case a coach needs one.
- CSV details: local, sortable dates (`2026-11-08`, `18:05`), minutes with one decimal, "&" for
  an "and" call, CRLF line endings. Preset names are typed by the performer, so a leading
  `= + - @` is defused (prefixed with `'`) so it can't run as a spreadsheet formula.

### To test on your phone

- Practice a few tosses with Quads 155, Stop, and swipe to History: the new row should say
  _Quads 155 · 155 BPM_. Change the tempo afterwards: the row shouldn't change.
- Tap **Share** in History and send it to yourself in Messages or Mail, then paste it into a
  spreadsheet: one column per field. Tell me if your coach would rather get a file attachment.
- The share sheet can't be opened here; on the web build the CSV download was checked in a
  headless browser.

## 2026-11-07

### Added

- **Change settings without stopping** (roadmap: "apply phrase/call settings changes while
  practicing at the next phrase boundary"). Every setting stays tappable while practicing:
  - Tempo, the accent, "and" clicks, release/catch vibration and voice speed apply right away.
  - Phrase length, lead counts, calls, repeats and presets start with **the next toss that hasn't
    been called yet**: the toss in the air finishes its old phrase, and the first new call is
    spoken with the new lead counts. Settings → Phrase says _Your changes start with toss 2._
  - The count display and the title show what is playing until then.
  - Only choosing and testing voices waits for Stop — the previews would talk over the calls.
  - Engine: `LiveCueTimeline` (segments of settings with continuous phrase numbers),
    `liveSettingsNote`, `sameTossSettings`; `CallSequence` takes the previous call so "no
    repeats" holds across a change. Session: `setSettings`, `setCueOptions`, `setVoice`,
    `activeSettings`, `pendingChange`.
- **Tap the page dots** to switch between practice and settings (a screen reader hears "Page 1 of
  2: Practice — Shows Settings & stats").
- Smoke test: 4 new checks (50 total), including a real 18-second run that switches from 16 to 8
  counts mid-practice and checks the releases land on clicks 9, 25 and 33. Screenshot
  `12-live-change` added to the README gallery.
- 22 new unit tests (389 total).

### Decisions

- **When a change starts:** at the first release whose call neither the old nor the new settings
  would have spoken yet (the larger of the two lead counts decides). Example at 16 counts,
  called 4 early: change to 8 counts on count 3 of toss 1 → toss 2 (16 counts later) is the first
  8-count phrase, called 2 early on count 15 of toss 1's phrase instead of count 13.
- Changing again before that call is spoken replaces the pending change; going back to what's
  playing cancels it. After the call is spoken it can't be taken back, so a further change queues
  behind it.
- A new voice speed applies from the next call (the current call finishes at the old speed).
- History saves a session with the phrase length that was playing at Stop.
- The page dots are one target that flips pages (not one per dot): with two pages that's the same
  thing, and an 8-pt dot is too small to aim at. Its tap area is small (8 pt around the pill), but
  note it now catches taps where it overlaps the settings page while scrolling.

### To test on your phone

- Start practicing, swipe to Settings, change the phrase from 16 to 8 (or tap another preset):
  the toss in the air should finish normally, the next call should come at the new lead, and
  the count display should switch to 8 dots on that release — no hiccup in the clicks.
- Toggle "Accent count 1" and the "and" clicks while practicing: they should change on the next
  click. Change "Call speed": the next call should use it.
- Tap the two dots at the bottom: they should switch pages; check they're not under the home
  indicator.
- Audio, speech and vibration can't be heard here; the timing of the switch was checked in a
  headless browser (clicks and accents recorded).

## 2026-11-06

### Added

- **Rename your presets.** Select one of your own presets: **Rename** sits next to **Delete**.
  The name form opens with the current name; the same rules as saving apply (no empty names, no
  name another preset already has; changing only the letter case is fine).
- **Update a preset with new settings** (roadmap: "update preset with current settings"). Apply
  one of your presets and change its calls, phrase or lead counts: Presets says _Changed from
  "name"_ and offers **Update "name"** next to **Save as new…**. Change only the tempo and it
  offers **Save 150 BPM to "name"**. Built-in presets are never changed.
  - Engine: `renameCustomPreset`, `renameProblem`, `updateCustomPreset`, `presetUpdateOffer`;
    the `useCustomPresets` hook gains `renamePreset` / `updatePreset`.
- **Page dots** at the bottom of both pages, and a first-open hint: the practice link reads
  **Swipe left for settings & stats ›** until you've opened the settings page once (remembered).
  Page math lives in `src/engine/pages.ts` and clamps iOS overscroll to a real page.
- Smoke test: 7 new checks (46 total). Screenshot `11-update-preset` added to the README gallery.
- 15 new unit tests (367 total).

### Fixed

- An Odd/Even preset saved with "and" calls was described as "Odd calls 1–15 and"; it now reads
  "Odd calls 1–15 with ands". Spotted in today's screenshots.

### Decisions

- **Update** is offered for the custom preset you applied (or saved) last on the settings page,
  remembered until you apply another preset; it isn't remembered across app restarts (after a
  restart, apply the preset again first). This keeps the button from guessing which preset a
  random tweak belongs to.
- Update is refused if the new settings already match another preset, so there are still never
  two chips for one drill.
- Rename, Update and Delete stay available while practicing; they don't touch the running drill.
- The "seen the settings page" flag lives in the stored settings blob (`swipeHintSeen`) rather
  than a new storage key; settings saved before today show the hint once.

### To test on your phone

- First open after `git pull`: the link under Start should say "Swipe left for settings &
  stats ›"; swipe left once and it goes back to "Settings & stats ›", also after a restart.
- Check the two dots sit clear of the iPhone home indicator on the practice page and don't cover
  anything important at the bottom of the settings page.
- Save a preset, rename it, change its calls and tap **Update**; tap another preset and back:
  the update should stick.

## 2026-11-05

### Changed (Niv's feedback, same day)

- **Camera on the practice screen.** The front camera fills the screen behind the count display
  (mirrored), so you can watch your toss. The round **⟲ Front/Back** button at the top right flips
  to the back camera. Settings → Camera turns the preview off or picks the camera; both are saved.
  Preview only: nothing is recorded, and the app doesn't ask for the microphone.
  The camera pauses while the settings page is showing, to save battery.
- **Two pages.** The practice page has only the essentials: title and tempo, the flip button, the
  count display (85% opaque over the camera, no legend), Start / Drop and a **Settings & stats ›**
  link. Swipe left for stats, History, presets, camera and settings (**‹ Practice** to go back).
- **Default is Quads 155**: 155 BPM, 16 counts, called on 13, calls 3, 3 and, 4, 4 and, 5. It's
  also the first preset. "Standard 16" (120 BPM, 1–7) is still there.
- Smoke test: 4 new checks (39 total) using Chromium's fake camera; screenshots show the fake
  camera's green test pattern behind the practice screen.

### Decisions (camera, pages, quads)

- Quad calls: my research notes say a quad is caught on the "and" of 3 (beginners drift to 4); at
  155 BPM a count is ~0.39 s, so a quad's air time spans about 3–5 counts. Hence 3, 3&, 4, 4&, 5.
- Swiping uses a horizontal paging ScrollView (core React Native, works on web and in Expo Go)
  rather than a new navigation library; it's still one screen in the app's terms.
- Saved settings from before today keep their tempo and calls (tap **Quads 155** to switch);
  they get the camera on.
- Camera permission is asked as soon as the practice page shows. If it's refused, a **Turn on
  camera** / **Allow camera in Settings** button shows instead of the preview.

### To test on your phone (camera)

- First open: iOS should ask for the camera; the front camera should fill the screen behind the
  count. Tap the top-right button: back camera. Kill and reopen the app: the same camera.
- Practice with the camera on: clicks, the spoken call and the vibration should stay on time.
- Swipe left and right between the pages while practicing; the metronome must not stop.
- The camera needs a fresh `npm install` after `git pull` (new package: expo-camera), then restart
  `npx expo start`.

### Added (earlier today)

- **Your own presets** (discovered item "save current settings as…"): when the settings match no
  preset, Presets shows **Save as preset…**. The name is prefilled ("My preset 1", "My preset 2",
  …), and a name already used by any preset — built-in ones included, in any letter case — is
  refused with "A preset already has that name." Saved presets appear as outlined chips after the
  built-in ones and work the same way: one tap sets the tempo, phrase, lead counts, calls and
  repeats. Select one of yours to get **Delete "name"**, with an Undo bar right after.
  - Engine (`src/engine/customPresets.ts`): `saveCustomPreset`, `deleteCustomPreset`,
    `restoreCustomPreset`, `presetNameProblem`, `suggestPresetName`, `describeToss`,
    `matchingAnyPreset`, `canSavePreset`, and parsing/serializing under `guardrr.customPresets`.
  - Storage: `createCustomPresetStore` and the `useCustomPresets` hook.
- Smoke test: 6 new checks (35 total) — save a preset (it shows selected), a name clash is refused,
  the preset survives a reload and applies its calls, delete offers Undo, Undo brings it back,
  and a deleted preset stays deleted after a reload.
- Screenshots: `09-save-preset` (naming a preset) and `10-my-preset` (the saved preset selected).
- 23 new unit tests (349 total).

### Fixed

- Screen readers on the web build couldn't tell which chip was picked (preset, phrase length,
  count-in, voice, calls): React Native Web ignores `accessibilityState`. The chips now also set
  `aria-checked`, which iOS/Android read too. Found while writing today's smoke checks.

### Decisions

- A custom preset is the same thing as a built-in one: tempo + toss settings. Sound options
  (accent, "and" clicks, haptics, voice) stay personal and aren't changed by any preset.
- **Save** is offered only when the settings match no preset (tempo ignored, like the built-ins),
  so there are never two chips for the same drill. To save a variation, change a setting first.
- Up to 12 presets of your own, names up to 24 characters — beyond that the chip row stops being
  a quick pick. When full, the note says to delete one first.
- Saving and deleting stay available while practicing (they don't touch the running settings);
  applying a preset is still locked until Stop.
- Descriptions are generated from the settings, e.g. "Calls 3, 5, 7 · 8 counts · called 4 early
  · no repeats"; odd/even sets are named ("Odd calls 1–15") instead of listing eight numbers.
- Stored presets are untrusted like the other saved data: unreadable ones, repeated names, copies
  of a built-in preset and presets whose calls no longer fit their phrase are skipped on load.
- No rename yet (delete and save again); added to the roadmap with "update preset".

### To test on your phone

- Settings → Calls → Odd, then Presets → Save as preset… → type a name → Save. The new chip should
  be selected. Pick Standard 16, then your chip again: tempo, phrase and calls should come back.
- Close and reopen the app: your preset should still be there.
- Check the name field: the keyboard's Done key should save, and the field shouldn't hide behind
  the keyboard on a small phone (if it does, note it — the screen doesn't scroll for the keyboard
  yet).
- With VoiceOver/TalkBack: your chips read "<name>, your preset", and the selected chip reads as
  checked.

## 2026-11-04

### Added

- **Edit History** (discovered item): the History card has an **Edit** button. While editing,
  each session shows a ✕ button to delete it, and **Clear all history** at the bottom asks
  "Delete all N sessions?" (Cancel / Delete all) before deleting. After any delete an
  "Deleted Today 6:05 PM · Undo" bar stays up until the next delete or **Done**, so a mis-tap is
  one tap to fix. Screen readers hear "Deleted …. Undo is available."
  - Engine (`src/engine/history.ts`): `HistoryState`, `saveToHistory`, `deleteFromHistory`,
    `clearHistory`, `restoreToHistory`, `deletionMessage`.
  - `useSessionHistory` gains `deleteSession`, `clearHistory` and `restoreSessions`.
- Smoke test: 5 new checks (29 total) — delete a session and see Undo, Undo brings it back,
  Clear all empties History, a cleared History stays cleared after a reload, and the Odd note.
- 17 new unit tests (326 total).
- **Screenshots** (Niv's request): `npm run screenshots` builds the web version and captures 8
  phone-size screens (ready, the call, release, catch, stats & history, editing History, Settings
  → Calls, dark theme) into `docs/screenshots/`, shown in the README. Audio/speech are stubbed and
  the session's random seed is fixed so the first call is always a "4 count".

### Fixed

- The note under the call chips said "Picked by hand" even when the **Odd** or **Even** shortcut
  was selected. It now says "Odd counts only." / "Even counts only." for those (`callSetNote`);
  "Picked by hand." is kept for any other set that isn't a plain range.

### Decisions

- Confirm inline in the card rather than with `Alert.alert`: React Native Web's `Alert` does
  nothing, and the smoke test (and any web build) needs the same flow as the phone. Single
  deletes don't ask — Undo is quicker than a dialog for one row.
- A session deleted since the app opened can't come back by itself: the app re-saves the last
  session when a Drop is marked after Stop or when it goes to the background, and those
  re-saves are now ignored for deleted sessions. Only Undo restores it. Undo keeps a copy saved
  since (newer) over the deleted one.
- While editing, the ✕ buttons replace the time column so dates still fit on a 390-pt-wide
  phone ("Today 9:03 AM" was cut off to "Today 9:0…" with both).
- Red ✕ text on the grey control color is checked for AA contrast in both themes.

### To test on your phone

- History → Edit: delete a session, tap Undo — it should come back in the same place. Then
  Clear all history → Delete all, close and reopen the app: History should be gone.
- Delete the session you just stopped, then tap Drop / Undo drop on the stats card: the deleted
  session must not reappear in History.
- With VoiceOver/TalkBack: each ✕ reads "Delete session <date>", and a delete announces Undo.

## 2026-11-03

### Added

- **Call shortcuts** (discovered item): Settings → Calls has **All / Odd / Even** buttons above
  the call chips. One tap picks every call the phrase allows, only the odd counts (1, 3, 5, …) or
  only the even counts (2, 4, 6, …); the button matching the current set shows as selected, and
  the chips stay editable afterwards (e.g. Odd, then tap 1 off to drill 3, 5, 7, … without pops).
  - Engine (`src/engine/editSettings.ts`): `CALL_SHORTCUTS`, `callsForShortcut`,
    `withCallShortcut`, `callShortcutOf`.
- Smoke test: 2 new checks (24 total) — Odd picks 1, 3, …, 15 and All picks 1–16 in a 16-count
  phrase.
- 7 new unit tests (309 total).

### Decisions

- Shortcuts keep the current "and" setting: with "and" calls on, Odd picks each odd count and its
  "and" (3, 3 and, 5, 5 and, …). "1 and" is never added — it's the pop toss ("1") under another
  name. Parity goes by the whole count, so "4 and" counts as even.
- No "Clear" button: a session needs at least one call, so clearing would leave an invalid set.
  To build a small set, pick Odd or Even and tap chips off.
- "All" means every call the phrase allows (1–16 in a 16-count phrase), not the 1–7 default;
  the shortest/longest steppers still set any contiguous range.
- Unselected shortcut buttons use the control colors (dark text on light grey / light text on
  dark grey) rather than blue text, which wouldn't meet AA contrast in the dark theme.

### To test on your phone

- Settings → Calls: tap Odd and practice a few phrases — only odd calls should come up. Tap
  Even, then turn on "Include "and" calls": the "and" after each even count should light up.
- Check the three buttons fit on one row with your phone's text size turned up.

## 2026-11-02

### Added

- **Hand-picked calls** (discovered item): Settings → Calls now has a chip for every call the
  phrase allows (1–16 in a 16-count phrase, plus "and" chips such as "3&" when "and" calls are
  on). Tap a chip to add or remove that call, e.g. to drill only 3, 5 and 7. The line above the
  chips summarizes the set ("Calls: 1–7", "Calls: 2–5 with "and"s", "Calls: 3, 5, 7").
  - Engine (`src/engine/editSettings.ts`): `callChoices`, `withCallToggled`, `isCallRange`,
    `withAndCalls`, `callSetSummary`.
  - Smoke test: 3 new checks (22 total) — pick 3, 5, 7; the set survives a reload; only one of
    them is spoken.
- **Light tap on the catch** (discovered item): Settings → Sound → "Light tap on the catch" (off
  by default) adds a light haptic on every catch — on the called count, or on its "and" for "and"
  calls and pop tosses. The release keeps its heavy buzz; each can be switched on its own. Saved
  with the other sound settings.
- 16 new unit tests (302 total).

### Decisions

- The shortest/longest steppers still edit a contiguous range: changing either turns a
  hand-picked set back into the full range between them (a note under the chips says so). Simpler
  than keeping two editors in sync, and the chips are one tap away.
- "1 and" is not offered as a chip: it's caught at the same moment as the pop toss ("1"), so it
  would be the same toss under two names. Picking one swaps out the other if old settings had it.
- The last picked call can't be removed (a session needs at least one call).
- Flipping "Include "and" calls" keeps a hand-picked set's shape: on adds the "and" after each
  picked count (3, 5 → 3, 3 and, 5, 5 and); off removes the "and" calls.
- Shortening the phrase keeps the hand-picked calls that still fit (3, 5, 7, 12 → 3, 5, 7 in an
  8-count phrase); if none fit, it falls back to the outer range, pulled in.
- The catch tap uses `ImpactFeedbackStyle.Light` so it never feels like the release (`Heavy`).

### To test on your phone

- Settings → Calls: tap chips so only 3, 5 and 7 are lit, practice a few phrases — only those
  should be called. Close and reopen the app: the set should still be picked.
- Turn on "Light tap on the catch" and practice with headphones off: the light tap should land
  on the catch count (and on the "and" for "and" calls), clearly different from the release buzz.
  Not verifiable here (no haptics in the headless browser).

## 2026-11-01

### Added

- **Session history** (discovered item): every session with at least one toss is saved on Stop
  (and saved again if a drop is marked or undone after Stop, or when the app goes to the
  background mid-session), keyed by its start time. A new **History** card under the session
  stats shows all-time sessions, tosses, catch rate and practice time, **"Dropped most"** (the up
  to 3 calls with the lowest catch rate across all sessions), and the latest 5 sessions (date,
  tosses, catch rate, length) with **Show more** for up to 25. Kept on the phone (AsyncStorage,
  key `guardrr.history`), newest 200 sessions.
  - Engine: `src/engine/history.ts` — `sessionRecord`, `upsertSession`, `serializeHistory` /
    `parseStoredHistory` (tolerant: unreadable or self-inconsistent records are skipped, never
    thrown), `formatSessionDate` ("Today 6:05 PM", "Oct 28 7:00 PM") and `summarizeHistory`.
  - Storage: `createHistoryStore` (writes immediately, one at a time and in order, skips
    unchanged writes, reports errors without throwing) and the `useSessionHistory` hook.
- Smoke test: 2 new checks (19 total) — the 16-count phrase strip is one row, and the practiced
  session (with its drop) is in History after a reload.
- 34 new unit tests (286 total).

### Fixed

- **Phrase strip wrapping** (discovered item): on a 390-pt-wide phone the 16th dot wrapped onto a
  line of its own. `phraseStripLayout` (pure, tested) now sizes the dots to the measured width
  (13 pt instead of 14 there) and only adds rows for long phrases, as even splits of at most 16
  per row (32 → 2 × 16, 24 → 2 × 12).
- Session durations are whole milliseconds; the first history build stored fractional ones (from
  `performance.now()`) that the stored-history parser then rejected — caught by the new smoke
  check before it shipped.

### Decisions

- A session is only saved once something was tossed; a Start → Stop inside the count-in isn't
  history.
- The tempo saved with a session is the tempo at Stop (it can change while practicing).
- No delete/clear yet: React Native's `Alert` confirm doesn't work on web (used by the smoke
  test), so a proper confirm dialog comes with that roadmap item.
- "Dropped most" ranks calls by catch rate (ties: the call tossed more often) rather than raw
  drop count. A call tossed once and dropped once ranks first; the per-call trend item on the
  roadmap should give a better picture.

### To test on your phone

- Practice a few short sessions, mark some drops, then fully close and reopen the app: History
  should list them with the right dates and catch rates.
- Mark a drop right after Stop — the latest History row should update.
- Check the phrase strip on your phone: 16 dots on one row; switch to the _Slow 32_ preset — two
  rows of 16.

## 2026-10-31

### Added

- **Morning check** (asked for by Niv): `npm run check:morning` runs typecheck, lint, format, unit
  tests, builds the iOS, Android and web bundles, then a **headless smoke test** of the real app
  (`e2e/smoke.js`, web build in Chromium) — 17 checks including tempo/drift of the clicks, the
  count-in, call and release timing, Drop, Stop, saved settings and the dark theme. It runs daily
  in the new **Morning check** GitHub workflow (11:41 UTC) and in a Claude scheduled task at
  6:41 New York time that notifies only on failure.
- The app now also builds for web (`react-dom`, `react-native-web`, `@expo/metro-runtime` at the
  SDK 58 versions) — needed for the smoke test; not meant as a product target.

- **Voice choice** (roadmap #12): Settings → Voice now has a **Voice** row that opens the phone's
  English voices; tapping one selects it and speaks a sample call, so voices can be compared by
  ear. "System default" is always first. `src/engine/voices.ts` (`callVoices`, `voiceLabel`,
  `resolveVoice`, `callLanguage`) keeps the filtering, ranking and naming pure and tested;
  `loadCallVoices`/`useCallVoices` read the list through `Speech.getAvailableVoicesAsync()` and
  re-read it each time the picker opens. The choice is saved with the other settings.
- **Drop button and catch rate** (discovered item): once the first toss is released a **Drop**
  button appears under Start. It marks the latest toss as dropped and turns into **Undo drop**
  for a mis-tap. The stats card then shows the **catch rate** (tosses not marked dropped), drops
  per call next to the tally (✗2) and ✗ on dropped tosses in the latest list; the screen-reader
  Stop summary mentions drops ("Stopped. 4 tosses, 1 drop, 75% caught, in 1 minute.").
- New `dangerText` theme color for drop marks (AA contrast in light and dark, tested).
- 26 new tests (252 total).

### Changed

- With no voice chosen, the call is now spoken in the phone's English (en-GB, en-AU, …) or US
  English, instead of the phone's language: on a phone set to e.g. Spanish the old code asked a
  Spanish voice to read "five".

### Decisions

- **Only English voices are offered**, not "the phone's language" as the roadmap first said:
  the calls are English words ("five", "two and"). Localized calls are a separate roadmap item.
- **Android "-network" voices are hidden**: they stream from a server, so their start delay is
  unpredictable — the one thing a timed call can't afford. Android voice ids like
  `en-us-x-sfg-local` are shown as "Voice SFG (US)".
- A saved voice the phone no longer has (deleted download, settings on another phone) silently
  falls back to the system default; while the voice list is still loading the saved one is used.
- **Drop marks only the latest released toss.** Simple and predictable; a drop noticed after the
  next release would mark the new toss (tap again to undo). A grace period is on the roadmap if
  this turns out to be a problem in practice. Drop also works after Stop, for the last toss.
- Catch rate = tosses not marked dropped ÷ tosses released; it only appears once something was
  dropped, so sessions where nobody uses the button look as before.

### To test on your phone

- Settings → Voice → Voice: check the list looks sensible (iOS may list many novelty voices),
  tap a few to hear them, pick one, press Start and confirm the call uses it. Restart the app and
  check the choice is remembered. Voice lists and TTS can't be checked headless.
- Android: check the list isn't empty on first open (some engines report voices only after the
  first utterance — reopening the list re-reads it).
- Practice a few phrases, tap **Drop** after one toss, check the ✗ and catch rate in the stats
  card, then tap **Undo drop** and check it disappears.

## 2026-10-30

### Added

- **Count-in** (roadmap #12): choose 4 counts, 8 counts or a full phrase of metronome before the
  first toss (Settings → Phrase). `src/engine/countIn.ts` (`effectiveCountIn`, `firstCountIndex`)
  keeps the phrase model as is and simply starts the clock part-way through the lead-in phrase:
  with 16 counts and an 8-count count-in the first click is count 9 and the first release comes
  8 counts after Start. The practice session shifts the scheduler's ticks by that offset.
- **Call speed** (roadmap #12): Slow (0.8) / Normal (1.0) / Fast (1.1) / Faster (1.3) in
  Settings → Voice, and a **Test voice** button that says "five" at the chosen speed.
- Both are saved with the other settings (missing or invalid stored values fall back to the
  defaults, so settings saved yesterday still load). `Segmented` now takes custom option labels.
- 20 new tests (226 total).

### Decisions

- **Default count-in is 8 counts**, not a full phrase: 8 counts is the length of the usual
  "5 6, 5 6 7 8" count-off, and with the defaults the first release is now 4 s after Start
  instead of 8 s. "Phrase" in the picker restores the old behavior.
- The count-in is **never shorter than the lead counts** (the first call must be spoken after
  the metronome starts) and never longer than a phrase; the setting label shows the count-in
  actually used.
- Presets don't change the count-in or the voice speed — like the sound options, they're
  personal.
- Named speeds rather than a free rate slider: TTS rates sound different per engine, and a few
  clearly different steps are easier to choose by ear. Fast stays the default (it was the fixed
  rate until now). Voice _choice_ is next on the list.

### To test on your phone

- Press Start with the defaults: the first click should be an unaccented count, the call on the
  5th click, and the first release (accented click + buzz) on the 9th click.
- Try the 4-count count-in with 4 lead counts: the call is spoken on the very first click.
- Settings → Voice: try each speed with Test voice, then practice at a fast tempo (e.g. 160 BPM)
  with Slow to see whether the call still lands before the release. TTS timing can't be checked
  headless.

## 2026-10-29

### Added

- **App icon and splash screen** (roadmap #11): a gold flag on a tilted white pole with a dotted
  toss arc, on the app blue. `scripts/generate-icons.js` draws it with no dependencies (pure
  Node + zlib, 4×4 supersampled, deterministic) into `assets/`: the iOS icon, Android adaptive
  foreground/background/monochrome layers (art kept inside the mask's safe zone), the splash
  image and the favicon.
- Splash via the **`expo-splash-screen` config plugin** (SDK 58 has no top-level native `splash`
  key anymore): blue background in light mode, the app's dark background in dark mode.
- **Accessibility pass** (roadmap #11):
  - `src/engine/accessibility.ts`: one screen-reader label for the whole practice display
    ("Count 2 of 16. 5 count. Catch on 5. 3 counts to the catch. Toss: 5."), "&" always read as
    "and", spoken durations, and Start/Stop announcements ("Started. 120 BPM, 16-count phrase,
    call on count 13." / "Stopped. 7 tosses in 2 minutes 5 seconds.").
  - Start/Stop announce through `AccessibilityInfo.announceForAccessibility`; the button has a
    label and hint.
  - Section titles are headers; settings warnings are a polite live region read as
    "Warning: …".
  - Large text: the giant count ignores the font-size setting (it's already 120 pt), the
    headline and call row cap their scaling and wrap instead of overflowing.
- 17 new tests (206 total).

### Changed

- Removed the live region on the display headline: TalkBack read it on every count, on top of
  the metronome and the spoken call.

### Decisions

- **No per-count screen-reader narration.** The click and the spoken call are the real-time
  cues; a screen reader reading counts would collide with them. The display is still fully
  readable on focus.
- Reduce-motion has nothing to act on yet (nothing animates); it's on the roadmap for when
  something does.
- The icon is generated from code rather than drawn in an editor, so it's easy to tweak and
  reproducible; swap in designed artwork any time by replacing the PNGs in `assets/`.
- Installed `expo-splash-screen@~58.0.10` with `npm install` at the SDK 58 pinned version
  (same reason as before: `npx expo install` can't reach the Expo API from the build
  environment). Checked with `npx expo prebuild` in a scratch copy that the plugin writes the
  light/dark splash colors, and that the Android bundle still exports. Roadmap #11 is done.

### To test on your phone

- The new icon and splash only show in a **development build** (`eas build --profile
development`) — Expo Go shows its own icon and splash.
- Turn on VoiceOver/TalkBack: Start should say "Started. 120 BPM…", Stop should give the
  summary, and swiping to the big display should read the current count and call. Check that
  the Start announcement doesn't overlap the first spoken call badly.
- Set the largest text size: the screen should stay readable without the count clipping.

## 2026-10-28

### Added

- **Haptics on the release** (roadmap #11): the engine marks `haptic: 'release'` on every count 1
  once tosses start (never in the lead-in); the practice session plays a heavy impact through
  `expo-haptics` (`src/feedback/haptics.ts`). New **"Vibrate on the release (count 1)"** toggle
  under Sound, saved with the other sound options (default on; older saved settings pick up the
  default).
- **Keep-awake while practicing** (roadmap #11): `expo-keep-awake` is activated on Start and
  released on Stop/unmount (`src/feedback/keepAwake.ts`).
- **Dark theme** (roadmap #11): every color now comes from light/dark palettes in `src/theme/`,
  picked from the system appearance (`useColorScheme`); `app.json` uses
  `userInterfaceStyle: "automatic"`, and `expo-system-ui` sets the root background so there's no
  white flash in dark mode. The status bar follows the theme.
- `src/theme/contrast.ts` (WCAG contrast ratio) and tests that check both palettes: 4.5:1 for
  text on every background it sits on (each display phase included) and 3:1 for the phrase-strip
  dots and stats bars.
- 20 new tests (189 total).

### Changed

- A few light-theme colors moved to pass the contrast tests: the "catch" display background is a
  lighter green, the idle phrase-strip dot is darker, and the legend under the strip is now muted
  text with a colored bullet (the yellow "release" label was hard to read).

### Decisions

- Only the release buzzes, not the catch or every count: one strong, predictable pulse is easier to
  feel through a pocket or the floor; a lighter catch buzz is a roadmap idea.
- Haptics are on by default (they cost nothing on phones without a haptic engine — errors are
  swallowed) and, like the other sound options, change on the next Start.
- Followed the system appearance rather than adding an in-app theme switch for now.
- App icon/splash and the accessibility pass are still open under #11.
- Verified the Android bundle builds with `npx expo export`. Haptics, keep-awake and the dark
  theme can't be seen or felt headless.

### To test on your phone

- `npm install` first (new native modules: `expo-haptics`, `expo-keep-awake`, `expo-system-ui`;
  all are in Expo Go).
- Start practice: the phone should buzz on each release (count 1 of every phrase after the
  lead-in). Turn "Vibrate on the release" off and Start again — no buzz.
- Leave the phone untouched past its auto-lock time while practicing — the screen should stay on;
  after Stop it should lock normally.
- Switch the phone to dark mode: the app should turn dark (including the release/in-air/catch
  colors on the big display) without restarting.

## 2026-10-27

### Added

- **Practice presets** (roadmap #10), `src/engine/presets.ts` + `src/components/PresetPicker.tsx`:
  - _Standard 16_ (120 BPM, calls 1–7 on the "5" of 5-6-7-8 — same as the defaults), _Quick 8_
    (120 BPM, 8-count phrase, calls 2–5), _Singles & doubles_ (112 BPM, 8 counts, 2–4 with "and"
    calls, no repeats), _Big tosses_ (108 BPM, calls 5–8 spoken 8 counts early, no repeats),
    _Slow 32_ (96 BPM, 32-count phrase, calls 1–7).
  - `applyPreset` sets tempo, phrase, lead counts, calls and repeats; `matchingPreset` highlights
    the preset the settings still match.
- **Session stats** (roadmap #10), `src/engine/stats.ts` + `src/components/SessionStatsCard.tsx`:
  tosses called, elapsed time, the most called count(s), a bar per call and the latest calls.
  `recordCue` folds the same per-tick cues that drive the click, voice and display; history keeps
  the last 50 tosses, the tally covers the whole session.
- `usePracticeSession` now also returns `stats` (reset on Start, kept after Stop).
- 28 new tests (169 total).

### Decisions

- Presets set the tempo too, but leave the sound options (accent, "and" clicks) alone — those are
  personal, not part of a drill.
- A preset stays highlighted when only the BPM changes (tap tempo shouldn't "lose" the preset);
  changing phrase, lead counts, calls or repeats switches the label to "Custom settings".
- Every preset is built only from what the settings editor can show (a contiguous range), checked
  by a test, so applying one never shows something the editor can't represent. The first draft of
  _Singles & doubles_ (2, 2&, 3, 3&) failed that test and became 2–4.
- Presets are locked while practicing, like the other phrase/call settings.
- A toss counts as soon as it's released on count 1, even if you press Stop before the catch.
  "Called most" lists ties together.
- Stats live only in memory for now; saving past sessions is on the roadmap. No "drop" tracking
  yet — the app can't know whether you caught it (roadmap idea: a Drop button).
- Verified the Android bundle builds with `npx expo export`.

### To test on your phone

- Tap each preset and check the settings below change to match (and the BPM). Then nudge the BPM —
  the preset should stay highlighted; change the phrase length — it should switch to "Custom".
- Practice a few phrases and watch the stats card: the toss count should go up exactly on each
  "Release!", the bars should match the calls you heard, and the card should still be there after
  Stop.
- Audio, speech and on-device timing couldn't be checked in this headless environment.

## 2026-10-26

### Added

- **Big practice display** (roadmap #8), `src/components/PracticeDisplay.tsx`:
  - Current toss and next call ("Toss 5 · Next 3"), the count in large type, and a headline:
    "Lead-in", "Release!", "5 count" while the flag is in the air, "Catch!", "Mark time".
  - Background color per phase (yellow on release, blue in the air, green on the catch).
  - "3 to catch" countdown in the air (or 'catch on the "and"'), "Release in 4 counts" once the
    next call has been spoken.
  - A strip with one dot per count of the phrase: played counts fill in, the current one is
    larger, and the release (yellow), call (blue) and catch (green) counts are marked; an "and"
    catch gets a small extra dot.
- `src/engine/display.ts` — `practiceDisplay(cue, settings)`: the pure view model behind it
  (phase, headline, detail, countdowns, phrase strip).
- **Settings are saved** (roadmap #9): BPM, phrase, calls and sound options persist across app
  restarts.
  - `src/engine/storedSettings.ts` — versioned `serializeSettings` / `parseStoredSettings`. Parsing
    never throws: corrupt JSON gives defaults, each missing/invalid field falls back to its
    default, BPM is clamped, calls that no longer fit are dropped.
  - `src/storage/` — `createSettingsStore` (debounced 500 ms writes, skips unchanged writes,
    reports storage errors instead of throwing) and the `usePersistedSettings` hook (loads on
    launch, flushes when the app goes to the background).
  - Dependency: `@react-native-async-storage/async-storage` 2.2.0 (included in Expo Go).
- 29 new tests (141 total).

### Decisions

- The display is driven by the same per-tick cues as audio and speech, so what you see can't
  disagree with what you hear. It re-renders on counts and on "and" catches only, to keep React
  work off the "and" ticks.
- On count 1 of a pop toss ("1") the strip marks the catch rather than the release, since both
  land on count 1.
- AsyncStorage over expo-sqlite's key-value store: it's the roadmap's choice, tiny, and in Expo Go.
  `npx expo install` couldn't reach the Expo API from this unattended run, so the version is
  pinned from `expo/bundledNativeModules.json` (as before). Verified the Android bundle builds with
  `npx expo export`.
- If the saved settings are still loading when you change something, your change wins.

### To test on your phone

- Press Start and watch a few phrases: does the color flip to yellow on "Release!" and green on
  "Catch!" exactly with the click? Is the count readable from across the floor?
- Check the dot strip on an 8-count and a 32-count phrase (32 dots wrap onto two rows).
- Change BPM, phrase length and the call range, force-quit the app and reopen it — the settings
  should be the same.
- Audio, speech and the visual timing on a device couldn't be checked in this headless environment.

## 2026-10-25

### Added

- **Settings screen** (roadmap #7), below the display (the screen now scrolls):
  - Tempo: BPM stepper with ±1 / ±5 buttons and a **Tap tempo** button. Both change the tempo live while practicing.
  - Phrase: counts per phrase (4 / 8 / 12 / 16 / 24 / 32) and lead counts, labelled with the count the call lands on ("Call 4 before release (on count 13)").
  - Calls: shortest / longest toss (up to the phrase length), "and" calls toggle, repeats toggle.
  - Sound: accent on count 1, quiet click on the "and"s.
  - Settings warnings shown in plain English under the settings.
- `src/engine/tapTempo.ts` — `addTap` / `tapTempoBpm`: median of the recent tap intervals (one hesitant tap doesn't skew it), resets after a 2 s pause, keeps the last 8 taps, clamped to 20–400 BPM.
- `src/engine/editSettings.ts` — `withPhraseLength`, `withLeadCounts`, `withTossRange`, `withAllowRepeats`, `tossRangeOf`, `tossCountsForRange`, `clampBpm`, `PHRASE_LENGTH_OPTIONS`. Every edit returns valid settings (shortening the phrase pulls lead counts and the call range in), checked by a 500-step random-edit test.
- `describeWarning` in `src/engine/warnings.ts`.
- `src/components/controls.tsx` (Stepper, Toggle, Segmented — core React Native only, with accessibility roles/labels) and `src/components/SettingsPanel.tsx`.
- 21 new tests (112 total).

### Decisions

- **No slider for BPM yet**: core React Native has none, and `@react-native-community/slider` is a native module. A ±1/±5 stepper plus tap tempo covers it; a slider is on the roadmap if wanted.
- Only the tempo can change while practicing. Phrase, call and sound settings are disabled while running and apply on the next Start, since the call sequence is built at start (applying them at the next phrase boundary is on the roadmap).
- The UI edits calls as a contiguous range (shortest..longest). With "and" calls on, "1 and" is left out when "1" is in range, because a pop toss is already caught on the "and" of 1. Hand-picking a set like 3/5/7 is on the roadmap.
- A longer phrase leaves the call range alone (calls 1–7 stay 1–7 in a 32-count phrase) rather than stretching it.
- No UI component tests yet (would need `@testing-library/react-native`); the logic behind the UI is pure and tested. Verified the Android bundle builds with `npx expo export`.

### To test on your phone

- Tap tempo: tap 4–8 times along with a song or another metronome — does the BPM match? Does it feel responsive while practicing?
- Try an 8-count phrase: the call range should shrink to fit, and the warning about the next call being spoken before 5/6/7 are caught should appear.
- Turn on "and" calls and listen for "two and" style calls; turn on the quiet "and" click.
- Check the settings fit on a small screen and the switches/buttons are easy to hit. Settings aren't saved yet (roadmap #9) — they reset when the app restarts.

## 2026-10-24

### Added

- **The app is playable** (roadmap #5 and #6): Start/Stop, a metronome with an accented count 1, and the toss call spoken on count 13 of each phrase. The screen shows the current count, "Lead-in" / "Toss: 5" / "Release!" / "Catch!", the next call once it has been spoken, and a BPM −/+ stepper (5 BPM steps, changes tempo live without a jump).
- `src/engine/practice.ts` — `cueForTick`: per-tick click kind (accent / count / optional quiet "and"), spoken text, release/catch (including "and" catches on the "and" tick), current and next call. `speechTextForCall` spells calls out ("five", "two and"); `displayLabelForCall` gives "2&".
- `src/audio/` — `createClickPlayer` (expo-audio, round-robin pools of preloaded players per click), `configurePracticeAudio` (plays in silent mode, mixes with music), `createVoice` (expo-speech, cuts off a previous call).
- `scripts/generate-clicks.js` — synthesizes the three 50 ms WAV clicks deterministically, so there are no third-party sound licenses to worry about.
- `src/practice/` — `createPracticeSession` (scheduler at 2 ticks per count → cues → clicks/voice/UI) and the `usePracticeSession` hook.
- Dependencies: `expo-audio` ~58.0.9, `expo-speech` ~58.0.3 (both included in Expo Go); `globals` as an explicit dev dependency for linting the Node script.
- 24 new tests (91 total), including a fake-timer session test that the first call is spoken exactly 6 s in at 120 BPM.

### Decisions

- Clicks use expo-audio players (seek to 0 + play) driven by the JS drift-correcting scheduler, as planned. Player start latency/jitter can't be measured headless; if it's audible, the next step is react-native-audio-api with lookahead (roadmap item added).
- The scheduler always runs at 2 ticks per count so "and" catches get a cue; the "and" click itself is off by default.
- Calls are spoken as words, at rate 1.1, and a new call cuts off any unfinished one.
- No `expo-audio` config plugin in `app.json`: it is only needed for recording/background audio, and adding it would request microphone permission.
- The Expo docs site couldn't be fetched from this unattended run, so the expo-audio / expo-speech APIs were taken from the installed SDK 58 type definitions. `npx expo install` couldn't reach the Expo API either; versions are pinned from `expo/bundledNativeModules.json`. Verified the Android bundle builds with `npx expo export`.

### To test on your phone

- `npm install && npm start`, open in Expo Go, press **Start**. Check: clicks are steady and count 1 sounds higher; after 16 counts of lead-in, a number is spoken on count 13; the screen flashes "Release!" on 1 and "Catch!" on the called count.
- Listen for timing: are the clicks even at 120 and at 180+ BPM? Does the spoken call land early enough to react to (it may need latency compensation)?
- Try with the ringer switch on silent (should still play) and with music playing (should mix, not pause it).
- None of the audio or speech could be heard in this headless environment.

## 2026-10-23

### Added

- `docs/colorguard-research.md` — research on how colorguard tosses are named (rotations vs counts), where releases and catches land (release on 1, an N-count caught on N, catches on "and" counts for doubles/quads), and preps, with sources.
- `src/engine/calls.ts` — what a call means: `isValidCall`, `catchPositionOf`, `catchCountOf`, `catchesOnAnd`, `callLabel` ("2 and"), `airTimeCounts`.
- Calls on **any count** the phrase allows (`maxTossCount`) and optional **"and" calls** in half-count steps (`tossCountsInRange(min, max, { andCounts: true })`). `eventsAtCount` gains `catchOnAnd`.
- `src/engine/scheduler.ts` — drift-correcting `createScheduler` (roadmap #4): absolute target times, re-arms for `target − now`, "and" subdivisions (`ticksPerCount: 2`), audio lookahead, tempo change without a jump, and skipping (not bursting) ticks after a stall. Clock/timers injected.
- `src/engine/warnings.ts` — `settingsWarnings` for the future settings UI.
- 24 new tests (67 total), including fake-timer proof that 200 late timers don't accumulate drift (and that a naive chained `setTimeout` does).

### Changed

- A **"1" call is now a pop toss caught on the "and" of 1**, not on the release count itself (released and caught on the same count is impossible). Resolves the open "1"-count question.
- `normalizeTossCounts` accepts half-count values (2.5) and rejects anything else non-integer.

### Decisions

- Kept the count-based model (catch on the called count) rather than rotation names: how many counts a double takes depends on height and tempo. A rotation-name preset is on the roadmap.
- Default call range stays 1–7 with "and" calls off; the engine now allows anything up to the phrase's last count, so the settings UI just needs to expose it.
- A catch on the "and" after the phrase's last count doesn't fit (it would collide with the next release).
- The scheduler skips ticks more than one interval late (e.g. the JS thread stalled) rather than playing them in a burst, and reports them via `onSkip`.

### To test on your phone

- Nothing visible yet — engine only. Timing accuracy of the scheduler on a real device (JS timers under load) can't be verified headless; it will be audible once the metronome (#5) lands.

## 2026-10-22

### Added

- `src/engine/random.ts` — seedable Mulberry32 RNG (`createRng`), `tossCountsInRange`, `normalizeTossCounts`, and `pickTossCount` (uniform pick, optional no-repeat that falls back gracefully when only one count is allowed).
- `src/engine/announce.ts` — announcement scheduling and per-count events: `announceCountInPhrase`, `announcementCountIndex`, `phraseAnnouncedAt`, `tossCountsThatFit` / `validateTossSettings`, a memoized deterministic `CallSequence` (one call per phrase), and `eventsAtCount` (announce / release / catch / current call for any count).
- `DEFAULT_TOSS_SETTINGS`: 16-count phrase, 4 lead counts, calls 1–7, repeats allowed.
- 25 new unit tests (determinism, uniformity, no-repeat, fit-in-phrase, full-cycle event walk, announced call == caught call).

### Decisions

- **Phrase 0 is a lead-in** with no toss: the first call must be spoken before a release, so the first release is count 1 of phrase 1. With defaults that's 16 counts (8 s at 120 BPM) of metronome before the first toss. A shorter count-in can come later (roadmap #12).
- **Lead counts** = counts before the release on which the call is spoken (1..phraseLength). Default 4 → the call lands on count 13 of 16, the "5" of the final "5 6 7 8".
- **Catch count = called number** (a "5" is caught on count 5), per the premise. That makes a "1" release-and-catch on the same count — flagged in ROADMAP for Niv to confirm.
- Allowed toss counts larger than the phrase are silently dropped (e.g. 5–7 in a 4-count phrase); if none fit, settings are rejected.
- `CallSequence` memoizes, so the call announced is guaranteed to be the one shown/caught, and a seed makes a whole session reproducible.

### To test on your phone

- Nothing visible changed — this is pure engine logic, fully covered by Jest. The app screen is the same as yesterday.

## 2026-10-21

### Added

- Expo SDK 58 TypeScript app scaffold (`blank-typescript` template, single screen, no router yet).
- Jest (`jest-expo` preset), ESLint (`eslint-config-expo` flat config + `eslint-config-prettier`) and Prettier.
- npm scripts: `test`, `typecheck`, `lint`, `format`, `format:check`.
- GitHub Actions CI (`.github/workflows/ci.yml`): typecheck, lint, format check, tests on push to `main` and PRs.
- `src/engine/timing.ts` — pure count/phrase model: `msPerCount`, `countStartTime` (absolute, non-accumulating), `countIndexAt`, `phrasePosition` (phrase, 1-based count, downbeat/last-count flags), `countIndexOf`, `countsUntilNextDownbeat`, with input validation (BPM 20–400, phrase length 1–64) and unit tests.
- README with the app premise, ROADMAP.md, this changelog.

### Decisions

- Started with a single `App.tsx` screen instead of expo-router to keep things simple; can migrate when settings/presets need navigation.
- Count indices are 0-based absolute counts since start; counts within a phrase are 1-based (count 1 = release). Count times are always computed from the start time (`start + i × msPerCount`) so the future scheduler can't accumulate drift.
- Dependencies were installed with `npm install` pinned to the SDK 58 versions from `expo/bundledNativeModules.json`, because `npx expo install` couldn't reach the Expo API from the build environment.
- Dropped the template's Expo LICENSE file; the project has no license yet (Niv to choose).

### To test on your phone

- `npm install && npm start`, open in Expo Go: you should see the Guardrr title screen with "120 BPM · 16-count phrase · 500 ms per count". No audio yet — not verifiable headless anyway.
