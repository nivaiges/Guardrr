/**
 * Hold the screen still while practicing.
 *
 * The app turns with the phone (upright, or side by side on its side). A
 * phone propped against a bag or lying nearly flat on the gym floor can flip
 * its screen when it gets bumped by a dropped flag or a foot, mid-phrase.
 * With "Hold the screen" on, pressing Start freezes the screen the way it is
 * at that moment (upright, or on its side with the same edge down), and Stop
 * lets it turn again. Picking the way it is at Start, rather than asking the
 * performer to choose "upright" or "sideways" in Settings, means one switch
 * covers both ways of propping the phone.
 *
 * Pure: the caller reads the phone's orientation and window size and applies
 * the result with expo-screen-orientation (src/feedback/screenHold.ts).
 */

/** How the phone is held right now, as the platform reports it. */
export type DeviceOrientation =
  'portraitUp' | 'portraitDown' | 'landscapeLeft' | 'landscapeRight' | 'unknown';

/**
 * What to lock the screen to. `portrait` / `landscape` (either edge down) are
 * the fallbacks when the platform can't say which way up the phone is.
 */
export type ScreenLock =
  'portraitUp' | 'portraitDown' | 'portrait' | 'landscapeLeft' | 'landscapeRight' | 'landscape';

export const DEFAULT_HOLD_SCREEN = false;

/**
 * The lock to apply, or null to let the screen turn freely.
 *
 * @param hold the "Hold the screen" setting
 * @param running whether a session is playing
 * @param orientation the phone's orientation, read when the session started
 * @param windowLandscape whether the window is wider than tall (the fallback
 *   when the orientation is unknown or disagrees with the window, e.g. a
 *   desktop browser reporting the monitor's orientation)
 */
export function practiceScreenLock(
  hold: boolean,
  running: boolean,
  orientation: DeviceOrientation,
  windowLandscape: boolean,
): ScreenLock | null {
  if (!hold || !running) return null;
  // Trust the reported orientation only when it agrees with the window: a
  // desktop browser reports the monitor's orientation, not the window's.
  const reportedLandscape = orientation.startsWith('landscape');
  if (orientation !== 'unknown' && reportedLandscape === windowLandscape) return orientation;
  return windowLandscape ? 'landscape' : 'portrait';
}

/** What "Hold the screen" is held to, for the practice page and screen readers. */
export function screenLockLabel(lock: ScreenLock): string {
  return lock.startsWith('landscape') ? 'on its side' : 'upright';
}

/** The note under the switch in Settings → Appearance. */
export function holdScreenNote(hold: boolean): string {
  return hold
    ? 'While practicing, the screen stays the way it was when you pressed Start (upright or on its side), even if the phone gets bumped. Turn the phone before Start.'
    : 'The screen turns with the phone, even mid-practice.';
}
