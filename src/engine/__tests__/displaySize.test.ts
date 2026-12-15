import {
  BIG_COUNT_MAX,
  BIG_STRIP_DOT_SIZE,
  DEFAULT_DISPLAY_SIZE,
  DISPLAY_SIZES,
  GOAL_LINE_HEIGHT,
  LANDSCAPE_CONTROLS_WIDTH,
  LANDSCAPE_TOP_BAR_HEIGHT,
  NORMAL_DISPLAY_METRICS,
  SIDE_BY_SIDE_COUNT_SHARE,
  SIDE_BY_SIDE_NORMAL_MAX_WIDTH,
  TWO_DIGIT_EM_WIDTH,
  displayMetrics,
  displaySizeAccessibilityLabel,
  displaySizeLabel,
  displaySizeNote,
  isDisplaySize,
  practiceLayout,
  sideBySideCardSize,
} from '../displaySize';
import { LANDSCAPE_BOTTOM_INSET, LANDSCAPE_SIDE_INSET, NO_INSETS, pageMargins } from '../safeArea';
import { STRIP_DOT_SIZE } from '../stripLayout';

describe('display size', () => {
  it('starts with the normal display', () => {
    expect(DEFAULT_DISPLAY_SIZE).toBe('normal');
    expect(DISPLAY_SIZES).toEqual(['normal', 'big']);
  });

  it('recognizes only the two sizes', () => {
    for (const s of DISPLAY_SIZES) expect(isDisplaySize(s)).toBe(true);
    for (const v of ['Big', 'large', '', null, undefined, 1, {}])
      expect(isDisplaySize(v)).toBe(false);
  });

  it('labels the chips and explains them', () => {
    expect(DISPLAY_SIZES.map(displaySizeLabel)).toEqual(['Normal', 'Big']);
    expect(displaySizeAccessibilityLabel('big')).toMatch(/across the floor/);
    expect(displaySizeNote('normal')).toMatch(/few meters/);
    expect(displaySizeNote('big')).toMatch(/fills the width/);
  });

  it("keeps today's sizes for Normal, whatever the window", () => {
    expect(displayMetrics('normal', 390, 844)).toBe(NORMAL_DISPLAY_METRICS);
    expect(displayMetrics('normal', 1024, 1366)).toBe(NORMAL_DISPLAY_METRICS);
    expect(NORMAL_DISPLAY_METRICS).toMatchObject({
      maxWidth: 360,
      countFontSize: 120,
      headlineFontSize: 30,
      maxDotSize: STRIP_DOT_SIZE,
    });
  });

  it('about doubles the count on a 390 x 844 phone, and "16" still fits the width', () => {
    const m = displayMetrics('big', 390, 844);
    expect(m.maxWidth).toBeNull();
    expect(m.countFontSize).toBeGreaterThanOrEqual(240);
    // Two digits fit inside the card (390 minus page margin and card padding).
    expect(m.countFontSize * TWO_DIGIT_EM_WIDTH).toBeLessThanOrEqual(390 - 64);
    // At most ~30% of the height, so the headline, strip and buttons still fit.
    expect(m.countLineHeight).toBeLessThanOrEqual(844 * 0.33);
    expect(m.headlineFontSize).toBeGreaterThan(30);
    expect(m.headlineHighlightFontSize).toBeGreaterThan(m.headlineFontSize);
    expect(m.detailFontSize).toBeGreaterThan(18);
    expect(m.maxDotSize).toBe(BIG_STRIP_DOT_SIZE);
  });

  it('keeps the headline short enough for "Mark time" on a small phone (320 pt)', () => {
    const m = displayMetrics('big', 320, 568);
    // "Mark time" is ~9 characters at ~0.6 em each in a bold font.
    expect(m.headlineFontSize * 9 * 0.6).toBeLessThanOrEqual(320 - 64);
    expect(m.countFontSize * TWO_DIGIT_EM_WIDTH).toBeLessThanOrEqual(320 - 64);
  });

  it('stacks in portrait and goes side by side once the window is wider than tall', () => {
    expect(practiceLayout(390, 844)).toBe('stacked');
    expect(practiceLayout(500, 500)).toBe('stacked');
    expect(practiceLayout(844, 390)).toBe('sideBySide');
    expect(displayMetrics('big', 390, 844).layout).toBe('stacked');
    expect(displayMetrics('normal', 390, 844).layout).toBe('stacked');
    expect(displayMetrics('big', 844, 390).layout).toBe('sideBySide');
    expect(displayMetrics('normal', 844, 390).layout).toBe('sideBySide');
  });

  it('leaves the card the room between the notch insets, top bar, dots and buttons', () => {
    expect(sideBySideCardSize(844, 390)).toEqual({
      width: 844 - 2 * LANDSCAPE_SIDE_INSET - LANDSCAPE_CONTROLS_WIDTH,
      height: 390 - LANDSCAPE_TOP_BAR_HEIGHT - LANDSCAPE_BOTTOM_INSET,
    });
    expect(sideBySideCardSize(100, 50)).toEqual({ width: 0, height: 0 });
  });

  it('on a phone with a Dynamic Island (59-pt side insets, 21-pt home indicator) the card shrinks to fit', () => {
    const margins = pageMargins({ top: 0, left: 59, right: 59, bottom: 21 }, true);
    const card = sideBySideCardSize(852, 393, margins);
    expect(card).toEqual({
      width: 852 - 67 - 67 - LANDSCAPE_CONTROLS_WIDTH,
      height: 393 - 12 - 60 - margins.landscapeBottom,
    });
    expect(card.width).toBeLessThan(sideBySideCardSize(852, 393).width);
    // The big count follows the smaller card.
    const m = displayMetrics('big', 852, 393, margins);
    expect(m.countFontSize * TWO_DIGIT_EM_WIDTH).toBeLessThanOrEqual(
      (card.width - 32) * SIDE_BY_SIDE_COUNT_SHARE + 1,
    );
    expect(m.countFontSize).toBeLessThan(displayMetrics('big', 852, 393).countFontSize);
  });

  it('keeps the normal sizes in landscape, on a wider card', () => {
    const m = displayMetrics('normal', 844, 390);
    expect(m).toEqual({
      ...NORMAL_DISPLAY_METRICS,
      layout: 'sideBySide',
      maxWidth: SIDE_BY_SIDE_NORMAL_MAX_WIDTH,
    });
  });

  it('a phone on its side (844 x 390): a bigger count than normal, inside its column and the card', () => {
    const m = displayMetrics('big', 844, 390);
    const card = sideBySideCardSize(844, 390);
    expect(m.maxWidth).toBeNull();
    expect(m.countFontSize).toBeGreaterThanOrEqual(170);
    // "16" fits the count's share of the card, the line fits the card's height.
    expect(m.countFontSize * TWO_DIGIT_EM_WIDTH).toBeLessThanOrEqual(
      (card.width - 32) * SIDE_BY_SIDE_COUNT_SHARE + 1,
    );
    expect(m.countLineHeight).toBeLessThanOrEqual(card.height - 28);
    expect(m.headlineFontSize).toBeGreaterThan(30);
    expect(m.maxDotSize).toBe(BIG_STRIP_DOT_SIZE);
  });

  it('on a short phone (375 x 667) the big card stays between the top bar and the buttons', () => {
    // Top bar 56 + 60, buttons and link 117 + the margin below them; the card is ~1.5 n + 136.
    const { controlsBottom } = pageMargins(NO_INSETS, false);
    const cardHeight = (count: number) => 1.5 * count + 136;
    const plain = displayMetrics('big', 375, 667).countFontSize;
    expect(cardHeight(plain)).toBeLessThanOrEqual(667 - 116 - 117 - controlsBottom);
    // The streak goal line takes its height from the card too.
    const withGoal = displayMetrics('big', 375, 667, undefined, GOAL_LINE_HEIGHT).countFontSize;
    expect(withGoal).toBeLessThan(plain);
    expect(withGoal).toBeGreaterThan(120);
    // A taller phone has room for both at the full size.
    expect(displayMetrics('big', 390, 844, undefined, GOAL_LINE_HEIGHT)).toEqual(
      displayMetrics('big', 390, 844),
    );
  });

  it('in landscape a small phone (568 x 320) still gets the normal count, a tablet the cap', () => {
    expect(displayMetrics('big', 568, 320).countFontSize).toBe(120);
    expect(displayMetrics('big', 2732, 2048).countFontSize).toBe(BIG_COUNT_MAX);
    // A wide, short window is limited by the height.
    const short = displayMetrics('big', 1400, 400);
    expect(short.countLineHeight).toBeLessThanOrEqual(sideBySideCardSize(1400, 400).height - 28);
  });

  it('never goes below the normal count, nor above the cap on a tablet', () => {
    expect(displayMetrics('big', 100, 100).countFontSize).toBe(120);
    expect(displayMetrics('big', 0, 0).countFontSize).toBe(120);
    expect(displayMetrics('big', 2048, 2732).countFontSize).toBe(BIG_COUNT_MAX);
  });
});
