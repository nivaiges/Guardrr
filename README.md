# Guardrr

A practice tool for colorguard performers to sharpen toss technique.

## The premise

A metronome plays continuously at your tempo, grouped into phrases (16 counts by default).
A toss prep is typically counted "5 6, 5 6 7 8" and you **release on count 1** of the phrase.
Shortly before the release, Guardrr **speaks a random toss count** (by default the app starts
on **Quads 155**: 155 BPM, calls 3, 3 and, 4, 4 and, 5). You release
on 1, **catch on the called count** (a "5" is caught on count 5, a "6" on count 6), keep marking
time until the phrase ends, and the cycle repeats with a new random call.

Calls can be on any count the phrase allows (up to 16 in a 16-count phrase), and optionally on
"and" counts — a "2 and" is caught on the "and" after 2. A "1" is a pop toss, caught on the "and"
of the release. See [docs/colorguard-research.md](docs/colorguard-research.md) for the counting
conventions this is based on.

The app opens on the **practice screen**: the **front camera** fills the screen (mirrored, like
a mirror) so you can watch your toss, with the count display and **Start** / **Drop** over it. The
round button at the top right **flips** to the back camera, for propping the phone up facing you.
Nothing is recorded. **Swipe left** (or tap **Settings & stats ›**) for everything else: stats,
History, presets, camera options and settings. Two dots at the bottom show which page you're on.

Press **Start** and practice. The display shows the current count, the toss being
thrown and the next call once it's spoken, flashes **Release!** and **Catch!**, counts down to the
catch, and has a dot per count of the phrase marking the release, the call and the catch.

On the settings page a **session stats** card shows how many tosses were called, how long
you've practiced, which call came up most, a bar per call and the latest calls (it stays visible
after Stop until the next Start). Tap **Drop** when you drop a toss: it marks the latest toss
(tap again to undo) and the card shows your catch rate and which calls you drop. A **catch
streak** line counts the tosses caught in a row since the last drop ("Streak 7 · best 12"); the
toss still in the air isn't counted until it's caught.

Set a **streak goal** (Settings → Goal: 3, 5, 10 or 20 catches in a row) and the practice page
counts towards it ("7 of 10 in a row"). Two counts after the catch that gets you there, time
enough to tap Drop, the voice says "ten in a row" and goes on to 20; with **Stop when I get
there** practice stops instead, and **Keep going** picks the same session up again. History marks
each session that had a goal ("✓ 10 in a row", or "7 of 10 in a row") and counts how many got there.
History → Share gives a coach the same in the CSV: **Best streak**, **Streak goal** and **Goal
reached** columns, added only when a session in the export has them. No goal, but still want the
count in view? **Show my streak while practicing** (Settings → Goal, with the goal Off) puts "7 in
a row" on the practice page, "2 in a row · best 9" after a drop.

Or practice in **sets** (Settings → Goal → Tosses in a set: 10, 20, 30 or 50). The practice page
counts through the set ("Toss 7 of 20"); after the last toss you catch and mark time to the end of
the phrase as always, then the metronome stops where the next release would be, no call for a toss
past the set, and the voice says "done". The note shows the set ("Set done: 20 tosses, 17 caught")
and Start begins the next one. The setting says how long a set takes at your tempo. With a **rest
between sets** (0:30, 1:00, 1:30 or 2:00) the note counts the break down ("Next set in 0:42"), the
voice says "next set" ten seconds before, and the next set starts by itself with its count-in, so
you can get water without walking back to the phone; "Stay stopped" turns the countdown off.
Pick a number of **Sets** (2–5) as well and the phone runs the whole round ("Set 2 of 3"), then
says "all sets done"; History marks each session with its place in the round ("✓ Set 2 of 3").
To learn a toss at a new tempo, **Build up to tempo** (+3, +5 or +10 BPM) makes each set of the
round faster than the last and ends on your tempo: 4 sets at 155 with +5 play at 140, 145, 150 and
155 ("140 → 155 BPM" on the practice page). Your tempo setting never moves.

Every session with at least one toss is saved to **History** (on the phone, up to 200 sessions):
all-time sessions, tosses, catch rate and practice time, your best catch streak and when, the
calls you drop most, and a list of
recent sessions with their date, tosses, catch rate and length. Tap **Edit** to delete a session
or clear the whole history (it asks first); every delete can be undone right after. A session
that changed drills part-way (the tempo nudged up, a live change, Resume with other settings)
keeps each drill separately: its row reads "140 BPM → Quads 155", and the preset and tempo
filters count only the matching drill's tosses, so a warm-up doesn't muddle the catch rate.
Tempos a few BPM apart share one chip ("152–155 BPM"), so nudging the tempo or tap tempo landing
a beat off doesn't split one drill across chips. Under a filter, Edit offers **Delete these N**
for just the sessions shown (Clear all waits until the filter is off).
Deleting such a row under a filter takes out only the part it shows, and **Share** sends it as
one CSV row per drill (numbered "1 of 2", "2 of 2" in a **Part** column), so every toss sits
next to the tempo it was thrown at and the rows still add up to the session.

**Presets** set up a whole drill in one tap: _Standard 16_, _Quick 8_, _Singles & doubles_
(short tosses with "and" catches), _Big tosses_ (5–8, called 8 counts early) and _Slow 32_. Set
things up your own way and tap **Save as preset…** to keep it as a chip of your own (up to 12;
select one to rename or delete it, with Undo). Tweak one of your presets and **Update "name"**
writes the change back to it; change only the tempo and it offers **Save 150 BPM to "name"**.
Saved while calls are said as rotations, a preset of your own also keeps the rotation names
(a quad has a different count at 120 than at 155): applying it says calls by name again, and
moving a name offers **Save rotation names to "name"**. Switch on **Keep the sounds too** when
saving and the preset also keeps its clicks and count-off (accent on 1, the quiet "and" clicks,
the spoken count-off and your own count-off words) — handy for a drill with its own captain's cue.
The voice and the haptics always stay yours. With a streak goal or a set on, **Keep the goal too**
keeps the whole Goal section with the preset ("10 in a row, then stop · 3 sets of 20, 1:00
rests"), so each drill brings its own; **Keep goal** adds it to a preset you saved earlier.

Below that you can fine-tune:

- **Tempo** — BPM stepper (±1 / ±5) or **tap tempo**; both work while practicing.
- **Phrase** — counts per phrase (4 / 8 / 12 / 16 / 24 / 32), how many counts before the release
  the call is spoken, and the **count-in** before the first toss (4, 8 or a full phrase), optionally with the voice counting it off ("5 6, 5 6 7 8", a straight 1–8, a quick "5 6 7 8", just "ready, and" right before the call, or your own words such as "hit it" — a lone "-" holds a count and "+" joins two words on one, as in "ready - and+a") up to the first call.
- **Calls** — shortest and longest toss, optional "and" calls, a chip per call to **hand-pick**
  exactly which ones come up (e.g. only 3, 5 and 7), **All / Odd / Even** shortcuts to pick a
  whole group in one tap, and whether the same call may come twice in a
  row. **Call the ones I drop more often** brings up the calls you mark with Drop up to three
  times as often (from your last 10 sessions around this tempo, plus the one you're in), says which
  ones, and eases off as you catch them again. **Say calls as: Rotations** speaks a call by its name — "double" instead of "two and" —
  once you've set the count each **Single / Double / Triple / Quad** is caught on at your tempo
  (default single 2, double 2&, triple 3, quad 3&) — rifle and sabre can switch on **Fives &
  sixes** for two more names after the quad (with a warning when "fives" would be called next to
  a spoken "five"); **Use these calls** drills just those. The
  screen still shows "Catch on 2&", and calls without a name are said as counts. The session
  stats, History and the Drop button name calls the same way ("Triple ✗"), and History → Share
  adds **Calls by name / Drops by name** columns to the CSV.
- **Sound** — accent on count 1, an optional quiet click on the "and"s, a vibration on every
  release (count 1) you can feel even when the gym is loud, an optional lighter tap on every
  catch, and an optional **buzz with the call** — a double buzz ("look at the screen") or **Buzz
  the number**, which taps out the call itself (a 5 is five taps; "3&" is three taps and a
  lighter one), or **Taps in fours**, which splits long calls into groups (a 7 is four taps, a
  pause, then three). A **Feel a 5** button plays the buzz on the phone without practicing; tap a call under **Call to feel** to try that one instead.
- **Calls in** — English (default), Español, Français, Deutsch, Nederlands, Italiano or
  Português: the call ("cinco", "dos y", "tre e") and the count-off are said in that language by one of its voices. Rotation names and
  your own count-off words are said as written.
- **Voice** — which of the phone's voices (in the calls' language) speaks the call (tap one to hear it; Apple's
  singing/whispering novelty voices sit behind one row, and a long list can be searched), how fast
  it's spoken (Slow / Normal / Fast / Faster) and a **Test voice** button to check speed and
  volume before you start.

Everything can be changed while practicing, without pressing Stop: tempo, sounds, voice and voice
speed apply right away (a voice picked mid-practice is heard on the next call); phrase, lead counts
and calls (or a preset) start with the next toss that hasn't been called yet — the toss in the air
finishes its phrase first, and Settings says which toss the change starts with. When that's further
away than a count-in, **Start changes now** restarts the phrase with a fresh count-in instead
(same session, same stats). Only previews (Test voice, Feel a 5) wait for Stop. Combinations that work but may be
surprising (e.g. the next call spoken before a long toss is caught, or a call too long to say
before the release at a fast tempo with a short lead) are explained under the settings. Settings are saved on the phone and come back the next time you open the app.
The screen stays on while practicing; if you lock the phone or switch apps, practice stops (the
metronome can't keep time in the background yet — see
[docs/background-audio.md](docs/background-audio.md)) and the practice page says so when you come
back, with a **Resume** button for 30 minutes that keeps counting the same session after a fresh
count-in (one History entry; the time away isn't counted as practice, and History shows it:
"Resumed · 4 min away"). The app follows the phone's light/dark appearance (or always light / always dark: Settings → Appearance).
If the phone is propped up across the floor, Settings → Appearance → Practice display → **Big**
roughly doubles the count and enlarges the cues so they read from a few meters away.
Turn the phone on its side and the practice page goes side by side: the count on the left, the
call, cues and phrase strip on the right, Start and Drop in a column beside the card (Normal or
Big). If a bump mid-phrase flips the screen, Settings → Appearance → **Hold the screen while
practicing** keeps it the way it was when you pressed Start (upright or on its side) until Stop.
On a phone with a notch or Dynamic Island, both pages keep clear of it and of the home indicator
(upright and on its side, whichever side the island is on).
Settings → Appearance → **Show the "and"** lights an "&" beside the count on every "and" (handy
for "and" calls like 3& or 4&), turns the current dot in the phrase strip into a ring on its
"and", and counts down to the catch in halves ("1½ to catch").
With VoiceOver or TalkBack on, Start and Stop are announced (tempo and call count, then the
session summary) and the big display reads its whole state when focused — but the screen reader
never narrates counts during practice, so it can't talk over the metronome or the call.
Defaults: 120 BPM, 16-count phrase, calls 1–7 spoken on count 13 (the "5" of the last
"5 6 7 8"), an 8-count count-in (the first release is 4 seconds after Start) and the "Fast" voice.

## Screenshots

Web build at phone size (390 × 844), regenerated with `npm run screenshots` whenever the UI
changes ([scripts/screenshots.js](scripts/screenshots.js)). The green pattern behind the
practice screen is Chromium's fake camera; on the phone it's you.

| Ready                                   | The call                                                         | Release                                                | Catch                                                       |
| --------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------ | ----------------------------------------------------------- |
| ![Ready](docs/screenshots/01-ready.png) | ![Call spoken during the count-in](docs/screenshots/02-call.png) | ![Release on count 1](docs/screenshots/03-release.png) | ![Catch on the called count](docs/screenshots/04-catch.png) |

| Stats & history                                                        | Editing History                                               | Calls                                                                       | Dark theme                                                         |
| ---------------------------------------------------------------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| ![Stats and history after Stop](docs/screenshots/05-stats-history.png) | ![History in edit mode](docs/screenshots/06-history-edit.png) | ![Settings → Calls with Odd picked](docs/screenshots/07-settings-calls.png) | ![Dark theme on the release](docs/screenshots/08-dark-release.png) |

| Saving a preset                                             | Your preset                                                      | Updating it                                                                                  | Changing while practicing                                                                                                      |
| ----------------------------------------------------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| ![Naming a new preset](docs/screenshots/09-save-preset.png) | ![The saved preset, selected](docs/screenshots/10-my-preset.png) | ![Changed calls: update the preset or save a new one](docs/screenshots/11-update-preset.png) | ![8 counts picked mid-practice: "Your changes start with toss 2", with Start changes now](docs/screenshots/12-live-change.png) |

| Sharing History                                                        | History of one preset                                                      | Moving a preset                                                                          | Spoken count-off                                                                |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| ![History shared as a CSV file](docs/screenshots/13-history-share.png) | ![History filtered to Standard 16](docs/screenshots/14-history-filter.png) | ![A second preset of your own, with "Move earlier"](docs/screenshots/15-move-preset.png) | ![Speak the count-off: "5 6, then the call"](docs/screenshots/16-count-off.png) |

| Drop, just after a release                                                                        | History at one tempo                                                  | Every session of one call                                                                  | Straight count-off                                                                             |
| ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| ![Right after toss 2 is released, Drop still marks toss 1](docs/screenshots/17-drop-previous.png) | ![History filtered to 120 BPM](docs/screenshots/18-history-tempo.png) | ![Tapping the 7's trend lists every session with a 7](docs/screenshots/19-call-detail.png) | ![Count-off counted 1–8: "1 2 3 4, then the call"](docs/screenshots/20-count-off-straight.png) |

| A call from "Dropped most"                                                                                       | A call from the session stats                                                                                    | Buzz with the call                                                                  | Appearance: Dark                                                                                       |
| ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| ![Tapping the 5 under "Dropped most" in Quads 155 lists its one session](docs/screenshots/21-dropped-detail.png) | ![Tapping a call in "Last session" lists every session it came up in](docs/screenshots/22-stats-call-detail.png) | ![Settings → Sound with "Buzz with the call" on](docs/screenshots/23-call-buzz.png) | ![Settings → Appearance set to Dark while the phone is light](docs/screenshots/24-appearance-dark.png) |

| Buzz the number                                                                                  | Taps in fours                                                                                                | Call to feel                                                                                    | "Ready, and" count-off                                                                               |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| ![Call buzz set to "Buzz the number": a 5 is five taps](docs/screenshots/25-buzz-the-number.png) | ![Call buzz set to "Taps in fours": a 7 is four taps, a pause, three](docs/screenshots/26-taps-in-fours.png) | ![Call to feel: 4& picked, the button says "Feel a 4 and"](docs/screenshots/27-feel-a-call.png) | ![Count it as "Ready, and": two words just before the call](docs/screenshots/28-count-off-ready.png) |

| Your own count-off words                                                                                                                            | Left the screen                                                                                                      | A voice mid-practice                                                                                                 |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| ![Count it as "Your words": "ready - hit it" spoken on counts 9–12 with count 10 held, then the call](docs/screenshots/29-count-off-your-words.png) | ![Stopped when Guardrr left the screen, after 1 toss, with Resume · toss 2](docs/screenshots/30-left-the-screen.png) | ![The voice list open while practicing: the next call uses the pick](docs/screenshots/31-voice-while-practicing.png) |

| Practice display: Big                                                                               | Big display on the release                                                                   | Big display in the air                                                                         |
| --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| ![Settings → Appearance → Practice display set to Big](docs/screenshots/32-big-display-setting.png) | ![The big display on the release: a 250-pt "1"](docs/screenshots/33-big-display-release.png) | ![The big display mid-toss: "4 count", 2 to catch](docs/screenshots/34-big-display-in-air.png) |

| Say calls as: Rotations                                                                                                      | A named call                                                                                            | Named toss in the air                                                                 |
| ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| ![Settings → Calls → Say calls as Rotations: Single 2, Double 2&, Triple 3, Quad 3&](docs/screenshots/35-rotation-names.png) | ![The call spoken as "triple": Next Triple, release in 4 counts](docs/screenshots/36-rotation-call.png) | ![A triple in the air: "Triple", catch on 3](docs/screenshots/37-rotation-in-air.png) |

| Stats by rotation name                                                                                                                                      | A preset that keeps the names                                                                                                       | Fives & sixes (rifle, sabre)                                                                                                           |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| ![Last session named by rotation: Triple called most, Triple (3) — every session, Latest: Triple · Quad · Triple ✗](docs/screenshots/38-rotation-stats.png) | ![Rifle 155, "said as rotations", offering Save rotation names after the quad moved](docs/screenshots/39-preset-rotation-names.png) | ![Fives on 4 and Sixes on 4& after the quad, with a warning that "Fives" sounds like the count 5](docs/screenshots/40-fives-sixes.png) |

| Show the "and"                                                                                                                                         | The "&" on an "and"                                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| ![Settings → Appearance → Show the "and" on: an "&" lights up on every "and", the countdown goes in halves](docs/screenshots/41-show-ands-setting.png) | ![A 4& in the air on the "and" of 1: a big "1 &", 3 to catch, the first strip dot a ring](docs/screenshots/42-show-ands-in-air.png) |

| Saving a preset with its sounds                                                                                                               | A preset that keeps its sounds                                                                                               |
| --------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| ![The save form with Keep the sounds too on: Accent on 1, "and" clicks, count-off "5 6, 5 6 7 8"](docs/screenshots/43-preset-keep-sounds.png) | ![Ands with clicks selected: "keeps its sounds", and the sounds listed under it](docs/screenshots/44-preset-with-sounds.png) |

| The call can't be said in time                                                                                                                                                   |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![Quads 155 called 1 count early: a warning that "three and" takes about 0.5 s to say at Fast but the release comes 0.4 s after the call](docs/screenshots/45-call-too-long.png) |

| A long voice list                                                                                                                           | Searching it                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| ![18 English voices: the 8 novelty voices tucked behind "Show 8 novelty voices", a search field on top](docs/screenshots/46-voice-list.png) | ![Searching "uk" leaves Daniel (UK) and Serena (UK)](docs/screenshots/47-voice-search.png) |

| Calls in Español                                                                                                                                                                                                          |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![Calls in: Español chosen; the note says calls and the count-off are said in Spanish ("cinco", "dos y"); the voice list shows Jorge (Spain), Mónica (Spain), Paulina (Mexico)](docs/screenshots/58-calls-in-spanish.png) |

| On its side (844 × 390)                                                                                                                                            | On its side, Big                                                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| ![Landscape on the release: "1" on the left, Release! and the phrase strip on the right, Stop and Drop beside the card](docs/screenshots/48-landscape-release.png) | ![Landscape Big mid-toss: a 184-pt "2", "4 count", 2 to catch](docs/screenshots/49-landscape-big-in-air.png) |

| An iPhone with a Dynamic Island                                                                                                                                  | On its side                                                                                                                                                 |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![393 × 852 with a Dynamic Island: the title below the island, Stop and Drop and the page dots above the home indicator](docs/screenshots/50-dynamic-island.png) | ![852 × 393 on its side: the card starts clear of the island on the left, the buttons clear of the right edge](docs/screenshots/51-dynamic-island-side.png) |

| A session that changed drills                                                                                                   | The same History at 155 BPM                                                                                       |
| ------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| ![Today's session reads "140 BPM → Quads 155"; it counts under both 140 BPM and 155 BPM](docs/screenshots/52-history-mixed.png) | ![Filtered to 155 BPM: only the Quads 155 part, 18 tosses, 78% caught](docs/screenshots/53-history-mixed-155.png) |

| Edit at 155 BPM: ✕ deletes only the part shown                                                                                                          | After deleting it                                                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![Editing the 155 BPM filter: "Filtered: ✕ on a mixed session deletes only the part shown." above the row](docs/screenshots/54-history-delete-part.png) | ![Undo bar "Deleted Quads 155 · 155 BPM from Today"; the 140 BPM warm-up of that session is still in History](docs/screenshots/55-history-part-deleted.png) |

| Edit at 140 BPM → Delete these 2                                                                                                                                                              | After deleting them                                                                                                                                       |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![Under the 140 BPM chip: "Delete the 2 sessions shown? 140 BPM · 16 counts — mixed sessions keep their other parts." with Cancel and Delete 2](docs/screenshots/56-history-delete-shown.png) | ![Undo bar "Deleted 2 sessions (140 BPM · 16 counts)"; only the Quads 155 part of today's session is left](docs/screenshots/57-history-shown-deleted.png) |

| Close tempos share a chip                                                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![Chips 120 BPM, 140 BPM and 152–155 BPM (3 sessions, one nudged 153 → 155); Edit shows "Delete these 3" and "To clear all history, take the filter off."](docs/screenshots/59-history-tempo-group.png) |

| Streak goal: 3 in a row, then stop                                                                      | Counting towards it                                                                                       | Reached                                                                                                                      | Reached, phone on its side                                                                                             |
| ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| ![Settings → Goal: Catches in a row 3, "Stop when I get there" on](docs/screenshots/60-streak-goal.png) | ![Practice page with "2 of 3 in a row" above Stop and Drop](docs/screenshots/61-streak-goal-progress.png) | ![Stopped: "3 in a row! Goal reached after 3 tosses", with Keep going · toss 4](docs/screenshots/62-streak-goal-reached.png) | ![Landscape: the note in the display's place, Start and Drop beside it](docs/screenshots/63-streak-goal-landscape.png) |

| Saving a preset with its goal and set                                                                                                                                    | A preset that keeps its goal                                                                                                                    | Which sessions got there                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| ![The save form with Keep the goal too on: "10 in a row, then stop; 3 sets of 20, 1:00 rests. Applying the preset sets both."](docs/screenshots/64-preset-keep-goal.png) | ![Odd tens selected: "Goal: 10 in a row, then stop · 3 sets of 20, 1:00 rests", with Don't keep goal](docs/screenshots/65-preset-with-goal.png) | ![History: "Streak goal reached in 2 of 3 sessions", rows reading "✓ 10 in a row" and "7 of 10 in a row"](docs/screenshots/66-history-goals.png) |

| Call the ones I drop more often                                                                                                                                   | Those sessions in History                                                                                                                                                   |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![Settings → Calls with the switch on: "More often now: 5 (3×), 4 and (1.5×). From your recent drops around 155 BPM."](docs/screenshots/67-call-dropped-more.png) | ![History: "Dropped calls more often in 2 of 4 sessions", and "Drops called more" under those sessions and in the 5's detail](docs/screenshots/68-history-dropped-more.png) |

| A set of 10 tosses                                                                                                                       | Counting through it                                                                                 | Set done                                                                                                                                 |
| ---------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| ![Settings → Goal → Tosses in a set: 10, "Stops after the 10th toss's phrase: about 1:05 at 155 BPM."](docs/screenshots/69-toss-set.png) | ![Practice page with "Toss 2 of 10" above Stop and Drop](docs/screenshots/70-toss-set-progress.png) | ![Stopped: "Set done: 10 tosses, 10 caught (1:04), saved in History. Start begins the next set."](docs/screenshots/71-toss-set-done.png) |

| Sets in History                                                                                                                                                                                                              |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![History: "Set finished in 4 of 5 sessions", "All sets done in 1 of 2 rounds", rows reading "Set 2 of 3: 12 of 20", "✓ Set 1 of 3", "✓ Set 2 of 2", "✓ Set 1 of 2" and "✓ Set of 30"](docs/screenshots/72-history-sets.png) |

| Rest between sets                                                                                                                                                    | The break counting down                                                                                                                                  |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![Settings → Goal → Rest between sets: 1:00, "After a set, a 1:00 break, then the next set starts by itself (with the count-in)."](docs/screenshots/73-set-rest.png) | ![Stopped: "Set done: 10 tosses, 10 caught (1:04), saved in History. Next set in 0:43." with a Stay stopped button](docs/screenshots/74-set-resting.png) |

| Sets in a round                                                                                                                                                   | All sets done                                                                                                                                          |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| ![Settings → Goal → Sets: 2, "2 sets of 10 with 0:30 rests: about 2:40 in all, then practice stops and says “all sets done”."](docs/screenshots/75-set-count.png) | ![Stopped: "All 2 sets done: 20 tosses, 20 caught (2:09 practicing), saved in History. Start begins a new round."](docs/screenshots/76-round-done.png) |

| Build up to tempo                                                                                                                                    | The first set, slower                                                                                                                           |
| ---------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| ![Settings → Goal → Build up to tempo: +5, "Sets at 140, 145, 150 and 155 BPM: the last set is at your tempo."](docs/screenshots/81-tempo-build.png) | ![Practicing set 1 of 4 at "140 → 155 BPM · 16 counts · call on 13", "Toss 2 of 20 · Set 1 of 4"](docs/screenshots/82-tempo-build-practice.png) |

| The break names the next set's tempo                                                                                                                                                    | A preset keeps the build-up                                                                                                                 |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| ![Stopped after set 1 of 4: "Set 1 of 4 done: 20 tosses, 20 caught (2:20), saved in History. Next set in 0:38 at 145 BPM." with Stay stopped](docs/screenshots/84-tempo-build-rest.png) | ![Presets: "Odd build" selected, "Goal: 4 sets of 20, 1:00 rests, +5 BPM each" under its description](docs/screenshots/83-preset-build.png) |

| Resume after Stop                                                                                                                                                                                      | Resumed, with the time away, in History                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| ![Stopped: "Stopped after 1 toss (0:05), saved in History. Resume within 2 minutes keeps counting this session; Start begins a new one." with Resume · toss 2](docs/screenshots/77-stopped-resume.png) | ![History card: one session of 2 tosses with "Resumed · 4 s away" under the drill](docs/screenshots/80-history-resumed.png) |

| Show my streak (no goal)                                                                                                                        | Counting it while practicing                                                                                  |
| ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| ![Settings → Goal: Off, "Show my streak while practicing" on, "The practice page counts catches in a row"](docs/screenshots/78-show-streak.png) | ![Practice page with "1 in a row · best 2" above Stop and Drop](docs/screenshots/79-show-streak-practice.png) |

## Tech

- [Expo](https://expo.dev) (SDK 58) + React Native + TypeScript
- `expo-speech` for spoken calls, `expo-audio` for metronome clicks (generated by
  `scripts/generate-clicks.js` into `assets/sounds/`), `expo-haptics` for the release buzz, catch tap and call buzz,
  `expo-keep-awake` while practicing, `expo-system-ui` for the themed root background,
  `expo-splash-screen` (config plugin) for the launch screen, `react-native-safe-area-context` for the
  notch / Dynamic Island / home-indicator insets
- App icon, adaptive-icon layers, splash image and favicon are generated by
  `scripts/generate-icons.js` (no dependencies; re-run after changing the artwork)
- Pure, framework-free timing/sequence logic in [`src/engine/`](src/engine) with Jest tests;
  audio in [`src/audio/`](src/audio), the practice session/hook in [`src/practice/`](src/practice),
  saved settings (AsyncStorage) in [`src/storage/`](src/storage), haptics/keep-awake in [`src/feedback/`](src/feedback), light/dark palettes in
  [`src/theme/`](src/theme) (contrast-tested), UI components in [`src/components/`](src/components)
  with component tests (React Native Testing Library) in `src/components/__tests__/`
- ESLint (`eslint-config-expo`) + Prettier; GitHub Actions CI runs typecheck, lint, format check and tests

## Development

```bash
npm install
npm start            # Expo dev server — scan the QR code with Expo Go
npm test             # Jest
npm run typecheck    # tsc --noEmit
npm run lint         # ESLint
npm run format       # Prettier
npm run test:smoke   # build for web and run the headless smoke test
npm run screenshots  # build for web and refresh docs/screenshots/
npm run check:morning  # everything below, as the morning check runs it
```

### Morning check

Every morning after the overnight build, an automated check runs everything that can be tested
without a phone (`scripts/morning-check.sh`):

1. Typecheck, lint, format check and the Jest unit tests.
2. Builds the **iOS** and **Android** JavaScript bundles (`expo export`), so a change that only
   breaks one platform's bundle is caught.
3. Builds the **web** version and runs `e2e/smoke.js` in headless Chromium: presses Start and
   practices for ~7 seconds, checking the tempo and drift of the clicks, the count-in, when the
   call is spoken and when the release lands, Drop / Undo drop, Stop, that settings and the session history
   survive a reload, that hand-picked calls (3, 5, 7) are the only ones spoken, that a dropped call is listed as coming up more often when that's on, the Odd / All call shortcuts, calls spoken by rotation name (the name columns in the shared CSV, and a preset that keeps the names), a preset that keeps its sounds, deleting, restoring and clearing History, that the phrase strip fits on one row, the dark theme, the Appearance override, the Big practice display, Show the "and", the side-by-side layout in landscape (and turning the phone back upright), Hold the screen (Start locks, Stop unlocks), the layout on a phone with a Dynamic Island (faked insets, upright and on its side), a live phrase change saved as two parts in History (and shared as two CSV rows), the streak goal's columns in the shared CSV, Show my streak without a goal (kept after a reload), and that nothing logs an error. Clicks and speech are recorded, not
   played.

It runs in two places: the **Morning check** GitHub workflow (summary, screenshots and logs on
the run page; also runnable by hand from the Actions tab), and a Claude scheduled task that
notifies your phone only when something fails. Real sound, speech, haptics and timing on a phone
still need a hands-on check — each CHANGELOG entry lists what to try.

See [ROADMAP.md](ROADMAP.md) for what's next and [CHANGELOG.md](CHANGELOG.md) for what's shipped.
