/**
 * Page margins that keep clear of the phone's notch, Dynamic Island, status
 * bar and home indicator.
 *
 * The app used fixed margins: 56 pt above both pages (enough for an older
 * iPhone's status bar), 44 pt on each side of the practice page on its side
 * (a guess at the notch), and the page dots 12 pt from the bottom edge, right
 * under the iPhone's home indicator. The phone now reports its safe-area
 * insets (react-native-safe-area-context), and each margin becomes the larger
 * of the old fixed value and the inset plus a small gap. Phones without a
 * notch (and the web build, which reports zero) look exactly as before; a
 * phone with a Dynamic Island gets the room it needs on whichever side it is.
 *
 * Pure math, no React: App passes the insets in.
 */

/** Safe-area insets in points, as the phone reports them. */
export type SafeInsets = { top: number; right: number; bottom: number; left: number };

export const NO_INSETS: SafeInsets = { top: 0, right: 0, bottom: 0, left: 0 };

/** Where everything on both pages sits, in points from the screen edges. */
export type PageMargins = {
  /** Above the practice page's top bar (title, camera button). */
  practiceTop: number;
  /** Below Start / Drop / the settings link on the upright practice page. */
  controlsBottom: number;
  /** Left and right of the practice page on its side (top bar and body). */
  sideLeft: number;
  sideRight: number;
  /** Below the side-by-side card on the practice page on its side (room for the dots). */
  landscapeBottom: number;
  /** Bottom edge of the page dots. */
  dotsBottom: number;
  /** Above and below the settings page's content. */
  settingsTop: number;
  settingsBottom: number;
  /** Left and right of the settings page's content. */
  settingsLeft: number;
  settingsRight: number;
};

// The fixed margins the app used before it read the insets: the floors.
/** Above the top bar / settings header, upright. */
export const PORTRAIT_TOP = 56;
/** Above the top bar on its side (the status bar is hidden in landscape on iPhones). */
export const LANDSCAPE_TOP = 12;
/** Each side of the practice page on its side. */
export const LANDSCAPE_SIDE_INSET = 44;
/** Below the side-by-side card, where the page dots go. */
export const LANDSCAPE_BOTTOM_INSET = 36;
/** Below the practice buttons, upright, where the page dots go. */
export const CONTROLS_BOTTOM = 40;
/** Page dots from the bottom edge. */
export const DOTS_BOTTOM = 12;
/** Settings page content: sides and bottom. */
export const SETTINGS_SIDE = 24;
export const SETTINGS_BOTTOM = 48;

/** Gap between an inset and what sits next to it. */
export const INSET_GAP = 8;
/** Room the page dots take above their bottom edge (dot row plus its padding). */
const DOTS_ROOM = CONTROLS_BOTTOM - DOTS_BOTTOM;

function clean(n: number): number {
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/**
 * Margins for both pages, given the phone's safe-area insets and whether the
 * practice page is side by side (phone on its side). Every margin is at least
 * its old fixed value.
 */
export function pageMargins(insets: SafeInsets, landscape: boolean): PageMargins {
  const top = clean(insets.top);
  const right = clean(insets.right);
  const bottom = clean(insets.bottom);
  const left = clean(insets.left);
  // The dots sit just above the home indicator, never on it.
  const dotsBottom = Math.max(DOTS_BOTTOM, Math.round(bottom));
  const practiceTop = landscape
    ? Math.max(LANDSCAPE_TOP, Math.round(top + INSET_GAP))
    : Math.max(PORTRAIT_TOP, Math.round(top + 12));
  return {
    practiceTop,
    controlsBottom: Math.max(CONTROLS_BOTTOM, dotsBottom + DOTS_ROOM),
    sideLeft: Math.max(LANDSCAPE_SIDE_INSET, Math.round(left + INSET_GAP)),
    sideRight: Math.max(LANDSCAPE_SIDE_INSET, Math.round(right + INSET_GAP)),
    landscapeBottom: Math.max(LANDSCAPE_BOTTOM_INSET, dotsBottom + DOTS_ROOM - 4),
    dotsBottom,
    settingsTop: Math.max(PORTRAIT_TOP, Math.round(top + 12)),
    settingsBottom: Math.max(SETTINGS_BOTTOM, Math.round(bottom + 24)),
    settingsLeft: Math.max(SETTINGS_SIDE, Math.round(left + INSET_GAP)),
    settingsRight: Math.max(SETTINGS_SIDE, Math.round(right + INSET_GAP)),
  };
}
