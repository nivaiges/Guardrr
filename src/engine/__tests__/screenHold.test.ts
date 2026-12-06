import {
  DEFAULT_HOLD_SCREEN,
  DeviceOrientation,
  holdScreenNote,
  practiceScreenLock,
  screenLockLabel,
} from '../screenHold';

describe('practiceScreenLock', () => {
  it('lets the screen turn when the setting is off, practicing or not', () => {
    expect(DEFAULT_HOLD_SCREEN).toBe(false);
    expect(practiceScreenLock(false, true, 'portraitUp', false)).toBeNull();
    expect(practiceScreenLock(false, false, 'landscapeLeft', true)).toBeNull();
  });

  it('lets the screen turn between sessions even with the setting on', () => {
    expect(practiceScreenLock(true, false, 'portraitUp', false)).toBeNull();
    expect(practiceScreenLock(true, false, 'landscapeRight', true)).toBeNull();
  });

  it('holds the exact way the phone was at Start, same edge down', () => {
    const cases: [DeviceOrientation, string][] = [
      ['portraitUp', 'portraitUp'],
      ['portraitDown', 'portraitDown'],
      ['landscapeLeft', 'landscapeLeft'],
      ['landscapeRight', 'landscapeRight'],
    ];
    for (const [orientation, lock] of cases) {
      const windowLandscape = orientation.startsWith('landscape');
      expect(practiceScreenLock(true, true, orientation, windowLandscape)).toBe(lock);
    }
  });

  it('goes by the window when the reported orientation disagrees with it', () => {
    // A desktop browser reports the monitor (landscape) for a tall window.
    expect(practiceScreenLock(true, true, 'landscapeLeft', false)).toBe('portrait');
    expect(practiceScreenLock(true, true, 'portraitUp', true)).toBe('landscape');
  });

  it('falls back to the window shape when the orientation is unknown', () => {
    expect(practiceScreenLock(true, true, 'unknown', false)).toBe('portrait');
    expect(practiceScreenLock(true, true, 'unknown', true)).toBe('landscape');
  });
});

describe('labels', () => {
  it('names a lock upright or on its side', () => {
    expect(screenLockLabel('portraitUp')).toBe('upright');
    expect(screenLockLabel('portraitDown')).toBe('upright');
    expect(screenLockLabel('portrait')).toBe('upright');
    expect(screenLockLabel('landscapeLeft')).toBe('on its side');
    expect(screenLockLabel('landscapeRight')).toBe('on its side');
    expect(screenLockLabel('landscape')).toBe('on its side');
  });

  it('explains the switch both ways', () => {
    expect(holdScreenNote(true)).toMatch(/when you pressed Start/);
    expect(holdScreenNote(true)).toMatch(/Turn the phone before Start/);
    expect(holdScreenNote(false)).toMatch(/turns with the phone/);
  });
});
