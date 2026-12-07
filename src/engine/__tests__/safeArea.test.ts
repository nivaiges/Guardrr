import {
  CONTROLS_BOTTOM,
  DOTS_BOTTOM,
  LANDSCAPE_BOTTOM_INSET,
  LANDSCAPE_SIDE_INSET,
  LANDSCAPE_TOP,
  NO_INSETS,
  PORTRAIT_TOP,
  SETTINGS_BOTTOM,
  SETTINGS_SIDE,
  pageMargins,
} from '../safeArea';

describe('page margins from the safe-area insets', () => {
  it('a phone without a notch (or the web) keeps the old fixed margins', () => {
    expect(pageMargins(NO_INSETS, false)).toEqual({
      practiceTop: PORTRAIT_TOP,
      controlsBottom: CONTROLS_BOTTOM,
      sideLeft: LANDSCAPE_SIDE_INSET,
      sideRight: LANDSCAPE_SIDE_INSET,
      landscapeBottom: LANDSCAPE_BOTTOM_INSET,
      dotsBottom: DOTS_BOTTOM,
      settingsTop: PORTRAIT_TOP,
      settingsBottom: SETTINGS_BOTTOM,
      settingsLeft: SETTINGS_SIDE,
      settingsRight: SETTINGS_SIDE,
    });
    expect(pageMargins(NO_INSETS, true).practiceTop).toBe(LANDSCAPE_TOP);
  });

  it('an older iPhone (20-pt status bar, no home indicator) is inside the old margins too', () => {
    const m = pageMargins({ top: 20, right: 0, bottom: 0, left: 0 }, false);
    expect(m.practiceTop).toBe(PORTRAIT_TOP);
    expect(m.dotsBottom).toBe(DOTS_BOTTOM);
  });

  it('upright with a Dynamic Island: below the island, dots and buttons above the home indicator', () => {
    const m = pageMargins({ top: 59, right: 0, bottom: 34, left: 0 }, false);
    expect(m.practiceTop).toBe(71);
    expect(m.settingsTop).toBe(71);
    // The dots sit on top of the 34-pt home indicator, the buttons keep their gap above the dots.
    expect(m.dotsBottom).toBe(34);
    expect(m.controlsBottom - m.dotsBottom).toBe(CONTROLS_BOTTOM - DOTS_BOTTOM);
    expect(m.settingsBottom).toBe(58);
    // Sides: nothing there upright.
    expect(m.settingsLeft).toBe(SETTINGS_SIDE);
  });

  it('on its side, each side clears its own inset (island left, or right, or both)', () => {
    const both = pageMargins({ top: 0, right: 59, bottom: 21, left: 59 }, true);
    expect(both.sideLeft).toBe(67);
    expect(both.sideRight).toBe(67);
    expect(both.practiceTop).toBe(LANDSCAPE_TOP);
    expect(both.dotsBottom).toBe(21);
    expect(both.landscapeBottom).toBeGreaterThan(LANDSCAPE_BOTTOM_INSET);
    // An Android phone with the camera cutout on the left only.
    const leftOnly = pageMargins({ top: 0, right: 0, bottom: 0, left: 80 }, true);
    expect(leftOnly.sideLeft).toBe(88);
    expect(leftOnly.sideRight).toBe(LANDSCAPE_SIDE_INSET);
    // The settings page moves its content in from the island too.
    expect(leftOnly.settingsLeft).toBe(88);
    expect(leftOnly.settingsRight).toBe(SETTINGS_SIDE);
  });

  it('ignores nonsense insets (negative, NaN) instead of shrinking the margins', () => {
    const m = pageMargins({ top: -10, right: NaN, bottom: Infinity, left: -1 }, true);
    expect(m).toEqual(pageMargins(NO_INSETS, true));
  });

  it('rounds fractional insets to whole points', () => {
    const m = pageMargins({ top: 47.33, right: 0, bottom: 34.4, left: 0 }, false);
    expect(Number.isInteger(m.practiceTop)).toBe(true);
    expect(Number.isInteger(m.dotsBottom)).toBe(true);
    expect(m.practiceTop).toBe(59);
  });
});
