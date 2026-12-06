import { Orientation, OrientationLock } from 'expo-screen-orientation';

import { createScreenHoldController, toDeviceOrientation, toOrientationLock } from '..';

jest.mock('expo-haptics', () => ({}));
jest.mock('expo-keep-awake', () => ({}));

function fakeScreen(orientation: Promise<Orientation> = Promise.resolve(Orientation.PORTRAIT_UP)) {
  return {
    getOrientationAsync: jest.fn(() => orientation),
    lockAsync: jest.fn(() => Promise.resolve()),
    unlockAsync: jest.fn(() => Promise.resolve()),
  };
}

/** Let the orientation read and the lock (chained promises) settle. */
async function settle() {
  for (let i = 0; i < 5; i++) await Promise.resolve();
}

describe('orientation mapping', () => {
  it('maps the platform orientation to the engine and back to a lock', () => {
    expect(toDeviceOrientation(Orientation.PORTRAIT_UP)).toBe('portraitUp');
    expect(toDeviceOrientation(Orientation.PORTRAIT_DOWN)).toBe('portraitDown');
    expect(toDeviceOrientation(Orientation.LANDSCAPE_LEFT)).toBe('landscapeLeft');
    expect(toDeviceOrientation(Orientation.LANDSCAPE_RIGHT)).toBe('landscapeRight');
    expect(toDeviceOrientation(Orientation.UNKNOWN)).toBe('unknown');
    expect(toOrientationLock('portraitUp')).toBe(OrientationLock.PORTRAIT_UP);
    expect(toOrientationLock('landscapeRight')).toBe(OrientationLock.LANDSCAPE_RIGHT);
    expect(toOrientationLock('landscape')).toBe(OrientationLock.LANDSCAPE);
    expect(toOrientationLock('portrait')).toBe(OrientationLock.PORTRAIT);
  });
});

describe('createScreenHoldController', () => {
  it('locks the way the phone is at Start and unlocks on Stop', async () => {
    const screen = fakeScreen(Promise.resolve(Orientation.LANDSCAPE_LEFT));
    const controller = createScreenHoldController(screen);
    controller.set(true, true);
    await settle();
    expect(screen.lockAsync).toHaveBeenCalledWith(OrientationLock.LANDSCAPE_LEFT);
    controller.set(false, true);
    expect(screen.unlockAsync).toHaveBeenCalledTimes(1);
  });

  it('never unlocks a screen it did not lock, and ignores repeats', async () => {
    const screen = fakeScreen();
    const controller = createScreenHoldController(screen);
    controller.set(false, false);
    expect(screen.unlockAsync).not.toHaveBeenCalled();
    controller.set(true, false);
    controller.set(true, false);
    await settle();
    expect(screen.getOrientationAsync).toHaveBeenCalledTimes(1);
    expect(screen.lockAsync).toHaveBeenCalledTimes(1);
  });

  it('cancels the hold when Stop comes before the orientation is read', async () => {
    let resolve: (o: Orientation) => void = () => {};
    const screen = fakeScreen(new Promise((r) => (resolve = r)));
    const controller = createScreenHoldController(screen);
    controller.set(true, false);
    controller.set(false, false);
    resolve(Orientation.PORTRAIT_UP);
    await settle();
    expect(screen.lockAsync).not.toHaveBeenCalled();
    expect(screen.unlockAsync).not.toHaveBeenCalled();
  });

  it('falls back to the window shape when the orientation read fails', async () => {
    const screen = fakeScreen(Promise.reject(new Error('unsupported')));
    const controller = createScreenHoldController(screen);
    controller.set(true, true);
    await settle();
    expect(screen.lockAsync).toHaveBeenCalledWith(OrientationLock.LANDSCAPE);
  });

  it('swallows platforms that refuse to lock or unlock', async () => {
    const screen = fakeScreen();
    screen.lockAsync.mockImplementation(() => Promise.reject(new Error('no lock')));
    screen.unlockAsync.mockImplementation(() => Promise.reject(new Error('no lock')));
    const controller = createScreenHoldController(screen);
    controller.set(true, false);
    await settle();
    expect(() => controller.set(false, false)).not.toThrow();
    await settle();
  });
});
