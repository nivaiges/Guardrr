/**
 * "Hold the screen": while practicing, keep the screen the way it was at
 * Start instead of turning with the phone (see src/engine/screenHold.ts).
 */

import * as ScreenOrientation from 'expo-screen-orientation';
import { useEffect, useRef } from 'react';

import { DeviceOrientation, ScreenLock, practiceScreenLock } from '../engine';

type ScreenOrientationModule = Pick<
  typeof ScreenOrientation,
  'getOrientationAsync' | 'lockAsync' | 'unlockAsync'
>;

const { Orientation, OrientationLock } = ScreenOrientation;

/** The platform's orientation, in the engine's words. */
export function toDeviceOrientation(orientation: ScreenOrientation.Orientation): DeviceOrientation {
  switch (orientation) {
    case Orientation.PORTRAIT_UP:
      return 'portraitUp';
    case Orientation.PORTRAIT_DOWN:
      return 'portraitDown';
    case Orientation.LANDSCAPE_LEFT:
      return 'landscapeLeft';
    case Orientation.LANDSCAPE_RIGHT:
      return 'landscapeRight';
    default:
      return 'unknown';
  }
}

const LOCKS: Record<ScreenLock, ScreenOrientation.OrientationLock> = {
  portraitUp: OrientationLock.PORTRAIT_UP,
  portraitDown: OrientationLock.PORTRAIT_DOWN,
  portrait: OrientationLock.PORTRAIT,
  landscapeLeft: OrientationLock.LANDSCAPE_LEFT,
  landscapeRight: OrientationLock.LANDSCAPE_RIGHT,
  landscape: OrientationLock.LANDSCAPE,
};

/** The expo-screen-orientation lock for an engine lock. */
export function toOrientationLock(lock: ScreenLock): ScreenOrientation.OrientationLock {
  return LOCKS[lock];
}

export interface ScreenHoldController {
  /**
   * Hold (true) or release (false). Holding reads the phone's orientation
   * first; a release before that read finishes cancels the hold.
   */
  set(hold: boolean, windowLandscape: boolean): void;
}

export function createScreenHoldController(
  screen: ScreenOrientationModule = ScreenOrientation,
): ScreenHoldController {
  let wanted = false;
  let locked = false;
  // Bumped on every change, so a slow orientation read can't lock after a release.
  let generation = 0;
  return {
    set(hold, windowLandscape) {
      if (hold === wanted) return;
      wanted = hold;
      const current = ++generation;
      if (!hold) {
        if (!locked) return;
        locked = false;
        // Best effort: platforms without orientation locks (most desktop browsers) reject.
        screen.unlockAsync().catch(() => {});
        return;
      }
      screen
        .getOrientationAsync()
        .then(toDeviceOrientation, (): DeviceOrientation => 'unknown')
        .then((orientation) => {
          if (current !== generation) return;
          const lock = practiceScreenLock(true, true, orientation, windowLandscape);
          if (!lock) return;
          locked = true;
          return screen.lockAsync(toOrientationLock(lock));
        })
        .catch(() => {});
    },
  };
}

/**
 * Holds the screen while `hold && running`, the way it was when that became
 * true; lets it turn again on Stop, when the setting goes off, and on unmount.
 */
export function useScreenHoldWhile(hold: boolean, running: boolean, windowLandscape: boolean) {
  const controller = useRef<ScreenHoldController | null>(null);
  controller.current ??= createScreenHoldController();
  // The window shape only matters at the moment the hold starts.
  const landscape = useRef(windowLandscape);
  // Declared first so it runs before the hold effect below on the same render.
  useEffect(() => {
    landscape.current = windowLandscape;
  }, [windowLandscape]);
  const active = hold && running;
  useEffect(() => {
    controller.current?.set(active, landscape.current);
  }, [active]);
  useEffect(() => () => controller.current?.set(false, false), []);
}
