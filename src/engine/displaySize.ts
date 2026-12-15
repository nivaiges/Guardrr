/**
 * Practice display size: the normal card, or a big one for reading across
 * the floor.
 *
 * Performers often prop the phone against a wall or a bag a few meters away
 * while they spin. At that distance the normal 120-pt count and 30-pt
 * headline are hard to read, so "Big" sizes the count to the screen: as large
 * as two digits (phrases go up to 32 counts) can be while still fitting the
 * width and leaving room for the headline, the phrase strip and the buttons.
 *
 * With the phone on its side (wider than tall) the display goes side by side:
 * the count on the left, the cues and the phrase strip on the right, and the
 * Start/Drop buttons in a column at the right edge, because stacking them
 * leaves a 390-pt-high screen no room for the count at all.
 *
 * Pure layout math, no React: the component passes the window size in.
 */

import { LANDSCAPE_TOP, NO_INSETS, PageMargins, pageMargins } from './safeArea';
import { STRIP_DOT_SIZE } from './stripLayout';

export type DisplaySize = 'normal' | 'big';

/** In the order the Settings chips show them. */
export const DISPLAY_SIZES: readonly DisplaySize[] = ['normal', 'big'];

export const DEFAULT_DISPLAY_SIZE: DisplaySize = 'normal';

export function isDisplaySize(value: unknown): value is DisplaySize {
  return value === 'normal' || value === 'big';
}

/** Chip text. */
export function displaySizeLabel(size: DisplaySize): string {
  return size === 'normal' ? 'Normal' : 'Big';
}

/** Screen-reader label of each chip. */
export function displaySizeAccessibilityLabel(size: DisplaySize): string {
  return size === 'normal'
    ? 'Normal practice display'
    : 'Big practice display, for across the floor';
}

/** The note under the chips. */
export function displaySizeNote(size: DisplaySize): string {
  return size === 'normal'
    ? 'Big makes the count and cues readable from a few meters away.'
    : 'The count fills the width, with larger cues and phrase dots.';
}

/**
 * How the practice page is arranged: stacked (portrait: top bar, display,
 * buttons) or side by side (landscape: count | cues, buttons in a column).
 */
export type PracticeLayout = 'stacked' | 'sideBySide';

/** Side by side as soon as the window is wider than it is tall. */
export function practiceLayout(windowWidth: number, windowHeight: number): PracticeLayout {
  return windowWidth > windowHeight ? 'sideBySide' : 'stacked';
}

/** Sizes, in points, the practice display uses. */
export interface DisplayMetrics {
  /** Stacked (portrait) or side by side (landscape), see practiceLayout. */
  layout: PracticeLayout;
  /** Max width of the display card (null = full width minus the page margin). */
  maxWidth: number | null;
  /** The big count. */
  countFontSize: number;
  countLineHeight: number;
  /** "Release!", "Catch!", "4 count". */
  headlineFontSize: number;
  /** The headline on the release and the catch. */
  headlineHighlightFontSize: number;
  /** "Catch on 4", "Release in 3 counts". */
  detailFontSize: number;
  /** "2 to catch". */
  countdownFontSize: number;
  /** "Toss 4 · Next 5" values. */
  callValueFontSize: number;
  /** Largest phrase-strip dot (the strip still shrinks to fit, see stripLayout.ts). */
  maxDotSize: number;
}

export const NORMAL_DISPLAY_METRICS: DisplayMetrics = {
  layout: 'stacked',
  maxWidth: 360,
  countFontSize: 120,
  countLineHeight: 132,
  headlineFontSize: 30,
  headlineHighlightFontSize: 36,
  detailFontSize: 18,
  countdownFontSize: 16,
  callValueFontSize: 24,
  maxDotSize: STRIP_DOT_SIZE,
};

/** Page margin on each side plus the card's own padding on each side. */
export const BIG_DISPLAY_HORIZONTAL_INSET = 16 * 2 + 16 * 2;
/** Width of a two-digit count, in ems, for a heavy tabular font (with margin). */
export const TWO_DIGIT_EM_WIDTH = 1.3;
/** Share of the screen height the count may take, leaving room for the rest. */
export const BIG_COUNT_HEIGHT_SHARE = 0.3;
/** Full-size phrase-strip dot on the big display (normal: STRIP_DOT_SIZE). */
export const BIG_STRIP_DOT_SIZE = 22;
/**
 * Portrait: what the big card shares the height with — the 60-pt top bar, and
 * the Start row and settings link with their gaps (the page margins are added).
 */
const STACKED_TOP_BAR = 60;
const STACKED_CONTROLS = 62 + 10 + 35 + 10;
/** Height of the streak goal line above the Start button, with its gap. */
export const GOAL_LINE_HEIGHT = 42;
/** The big card around a count of n pt is about 1.5 n + 136 pt high (measured). */
const BIG_CARD_HEIGHT_PER_COUNT = 1.5;
const BIG_CARD_FIXED_HEIGHT = 136;
/** Never smaller than the normal count, never absurd on a tablet. */
export const BIG_COUNT_MAX = 300;

// Landscape. The practice page keeps clear of the notch / Dynamic Island on
// both sides (at least 44 pt, more when the phone's safe-area insets say so —
// see pageMargins), a slim top bar above the display, the page dots below it,
// and a column for the buttons on the right.

/** Width of the Start / Drop column on the right in landscape. */
export const LANDSCAPE_CONTROLS_WIDTH = 190;
/** The round camera button that sets the top bar's height in landscape. */
export const LANDSCAPE_TOP_BAR_BUTTON = 60;
/** Top bar (title, camera flip) above the display in landscape, with no insets. */
export const LANDSCAPE_TOP_BAR_HEIGHT = LANDSCAPE_TOP + LANDSCAPE_TOP_BAR_BUTTON;
/** The card's own padding: 16 pt each side, 14 pt top and bottom (over the camera). */
const CARD_PADDING_X = 16 * 2;
const CARD_PADDING_Y = 14 * 2;
/** Share of the card's width the count's column may take; the cues get the rest. */
export const SIDE_BY_SIDE_COUNT_SHARE = 0.45;
/** The normal card in landscape: wide enough for the count and the cues side by side. */
export const SIDE_BY_SIDE_NORMAL_MAX_WIDTH = 600;

/**
 * Room, in points, the card has in landscape on a window of this size, inside
 * these page margins (default: a phone with no notch).
 */
export function sideBySideCardSize(
  windowWidth: number,
  windowHeight: number,
  margins: PageMargins = pageMargins(NO_INSETS, true),
): { width: number; height: number } {
  return {
    width: Math.max(
      0,
      windowWidth - margins.sideLeft - margins.sideRight - LANDSCAPE_CONTROLS_WIDTH,
    ),
    height: Math.max(
      0,
      windowHeight - margins.practiceTop - LANDSCAPE_TOP_BAR_BUTTON - margins.landscapeBottom,
    ),
  };
}

function sideBySideMetrics(
  size: DisplaySize,
  windowWidth: number,
  windowHeight: number,
  margins?: PageMargins,
): DisplayMetrics {
  if (size === 'normal') {
    return {
      ...NORMAL_DISPLAY_METRICS,
      layout: 'sideBySide',
      maxWidth: SIDE_BY_SIDE_NORMAL_MAX_WIDTH,
    };
  }
  const card = sideBySideCardSize(windowWidth, windowHeight, margins);
  // "16" fits the count's column, and the count's line fits the card's height.
  const byWidth =
    (Math.max(0, card.width - CARD_PADDING_X) * SIDE_BY_SIDE_COUNT_SHARE) / TWO_DIGIT_EM_WIDTH;
  const byHeight = Math.max(0, card.height - CARD_PADDING_Y) / 1.1;
  return { ...scaledBigMetrics(byWidth, byHeight), layout: 'sideBySide' };
}

/** Big metrics for a count limited by these two sizes (see displayMetrics). */
function scaledBigMetrics(byWidth: number, byHeight: number): DisplayMetrics {
  const count = Math.floor(
    Math.min(
      BIG_COUNT_MAX,
      Math.max(NORMAL_DISPLAY_METRICS.countFontSize, Math.min(byWidth, byHeight)),
    ),
  );
  // Text around the count grows by the same factor, a bit less for the
  // headline (it's words, it has to fit "Mark time" on one line).
  const factor = count / NORMAL_DISPLAY_METRICS.countFontSize;
  const scaled = (n: number, damping = 1) => Math.round(n * (1 + (factor - 1) * damping));
  return {
    layout: 'stacked',
    maxWidth: null,
    countFontSize: count,
    countLineHeight: Math.round(count * 1.1),
    headlineFontSize: scaled(NORMAL_DISPLAY_METRICS.headlineFontSize, 0.5),
    headlineHighlightFontSize: scaled(NORMAL_DISPLAY_METRICS.headlineHighlightFontSize, 0.5),
    detailFontSize: scaled(NORMAL_DISPLAY_METRICS.detailFontSize, 0.4),
    countdownFontSize: scaled(NORMAL_DISPLAY_METRICS.countdownFontSize, 0.4),
    callValueFontSize: scaled(NORMAL_DISPLAY_METRICS.callValueFontSize, 0.5),
    maxDotSize: BIG_STRIP_DOT_SIZE,
  };
}

/**
 * Metrics for a display size on a window of the given size (points). In
 * landscape both sizes go side by side (see sideBySideMetrics). In portrait
 * "Normal" ignores the window; "Big" scales the count so "16" fits the width and the
 * count takes at most ~30% of the height, and scales the text around it.
 * On a short phone the count shrinks further so the card stays between the top
 * bar and the buttons (`extraControls`: the height of anything above Start).
 * `margins` (from pageMargins) keep both layouts clear of a notch.
 */
export function displayMetrics(
  size: DisplaySize,
  windowWidth: number,
  windowHeight: number,
  margins?: PageMargins,
  extraControls = 0,
): DisplayMetrics {
  if (practiceLayout(windowWidth, windowHeight) === 'sideBySide')
    return sideBySideMetrics(size, windowWidth, windowHeight, margins);
  if (size === 'normal') return NORMAL_DISPLAY_METRICS;
  const byWidth = Math.max(0, windowWidth - BIG_DISPLAY_HORIZONTAL_INSET) / TWO_DIGIT_EM_WIDTH;
  const { practiceTop, controlsBottom } = margins ?? pageMargins(NO_INSETS, false);
  const room =
    windowHeight -
    practiceTop -
    STACKED_TOP_BAR -
    STACKED_CONTROLS -
    controlsBottom -
    extraControls;
  const byHeight = Math.min(
    Math.max(0, windowHeight) * BIG_COUNT_HEIGHT_SHARE,
    (room - BIG_CARD_FIXED_HEIGHT) / BIG_CARD_HEIGHT_PER_COUNT,
  );
  return scaledBigMetrics(byWidth, byHeight);
}
