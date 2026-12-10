/**
 * DaiDai 2.0 — Lightweight Semantic Color Tokens & Contrast Helpers (UX-P1)
 *
 * Grounded in the empirical Stage E palette (code baseline f501d64).
 * Preserves emerald (#10B981) capture CTAs per PO-UX-05 while standardizing
 * primary indigo (#6366F1) and accessible contrast pairs for selected text.
 */

export const COLORS = {
  // Surfaces & Canvas
  canvas: '#FFFDF9',
  surface: '#FFFFFF',
  surfaceSubtle: '#F8FAFC',
  surfaceMuted: '#F1F5F9',

  // Borders
  border: '#E2E8F0',
  borderSubtle: '#F1F5F9',

  // Typography Hierarchy
  textPrimary: '#0F172A',
  textSecondary: '#334155',
  textMuted: '#64748B',
  textPlaceholder: '#94A3B8',
  textOnDark: '#FFFFFF',

  // Primary Brand Accent (Indigo)
  primary: '#6366F1',
  primaryPressed: '#4F46E5',
  primarySoft: '#EEF2FF',
  primaryBorder: '#C7D2FE',
  primaryInkOnSoft: '#1E1B4B',

  // Capture CTA, Taiwanese Partner & Success (Emerald)
  success: '#10B981',
  successDark: '#059669',
  successSoft: '#ECFDF5',
  successSoftHighlight: '#D1FAE5',
  successBorder: '#A7F3D0',
  successInkOnSoft: '#064E3B',

  // Warning & Native Caution (Amber)
  warning: '#F59E0B',
  warningSoft: '#FEF3C7',
  warningInkOnSoft: '#78350F',

  // Danger, Error & Offline Alert (Red)
  danger: '#EF4444',
  dangerDark: '#B91C1C',
  dangerSoft: '#FEF2F2',
  dangerBorder: '#FECACA',
  dangerInkOnSoft: '#991B1B',
} as const;

export type AppColorRole = keyof typeof COLORS;

/** Curated >= 4.5:1 foreground inks matching pastel highlight fills used across the app. */
const SELECTION_INK_BY_HIGHLIGHT: Record<string, string> = {
  '#EEF2FF': COLORS.primaryInkOnSoft, // 14.30:1
  '#E0E7FF': COLORS.primaryInkOnSoft, // 12.98:1
  '#D1FAE5': COLORS.successInkOnSoft, // 8.57:1
  '#ECFDF5': COLORS.successInkOnSoft, // 9.57:1
  '#FEF3C7': COLORS.warningInkOnSoft, // 8.15:1
  '#FEE2E2': COLORS.dangerInkOnSoft,  // 7.12:1
  '#4F46E5': COLORS.textOnDark,       // 6.29:1
};

function parseHexRgb(hex: string): [number, number, number] | null {
  const normalized = hex.trim().replace(/^#/, '');
  if (/^[0-9A-Fa-f]{3}$/.test(normalized)) {
    const r = parseInt(normalized[0] + normalized[0], 16);
    const g = parseInt(normalized[1] + normalized[1], 16);
    const b = parseInt(normalized[2] + normalized[2], 16);
    return [r, g, b];
  }
  if (/^[0-9A-Fa-f]{6}$/.test(normalized)) {
    const r = parseInt(normalized.slice(0, 2), 16);
    const g = parseInt(normalized.slice(2, 4), 16);
    const b = parseInt(normalized.slice(4, 6), 16);
    return [r, g, b];
  }
  return null;
}

/** WCAG 2.1 relative luminance for sRGB hex color. */
export function getRelativeLuminance(hex: string): number {
  const rgb = parseHexRgb(hex);
  if (!rgb) return 0;
  const [rLin, gLin, bLin] = rgb.map((channel) => {
    const srgb = channel / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rLin + 0.7152 * gLin + 0.0722 * bLin;
}

/** WCAG 2.1 contrast ratio between two hex colors (1.0 to 21.0). */
export function getContrastRatio(foregroundHex: string, backgroundHex: string): number {
  const l1 = getRelativeLuminance(foregroundHex);
  const l2 = getRelativeLuminance(backgroundHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Resolves a high-contrast foreground color for selected text against `highlightColor`.
 * Honors an explicit `explicitTextColor` when provided, otherwise uses curated
 * semantic inks or picks the candidate with highest WCAG contrast ratio.
 */
export function resolveSelectedTextColor(
  highlightColor: string,
  explicitTextColor?: string
): string {
  if (explicitTextColor && explicitTextColor.trim()) {
    return explicitTextColor.trim();
  }
  const key = highlightColor.trim().toUpperCase();
  if (SELECTION_INK_BY_HIGHLIGHT[key]) {
    return SELECTION_INK_BY_HIGHLIGHT[key];
  }

  // Fallback for arbitrary hex colors: compare white vs dark ink candidates.
  const candidates: string[] = [COLORS.textOnDark, COLORS.textPrimary, '#000000'];
  let best: string = COLORS.textPrimary;
  let bestRatio = -1;
  for (const candidate of candidates) {
    const ratio = getContrastRatio(candidate, highlightColor);
    if (ratio > bestRatio) {
      bestRatio = ratio;
      best = candidate;
    }
  }
  return best;
}

/**
 * Computes safe padding for OfflineNotice rendered directly under SafeAreaProvider
 * above NavigationContainer so top notch/status-bar clearance is always respected
 * without introducing navigation wrappers.
 */
export function computeOfflineNoticePadding(
  topInset: number = 0,
  leftInset: number = 0,
  rightInset: number = 0
): { paddingTop: number; paddingBottom: number; paddingLeft: number; paddingRight: number } {
  const safeTop = Number.isFinite(topInset) && topInset > 0 ? topInset : 0;
  const safeLeft = Number.isFinite(leftInset) && leftInset > 0 ? leftInset : 0;
  const safeRight = Number.isFinite(rightInset) && rightInset > 0 ? rightInset : 0;
  return {
    paddingTop: safeTop > 0 ? safeTop + 6 : 6,
    paddingBottom: 6,
    paddingLeft: Math.max(16, safeLeft),
    paddingRight: Math.max(16, safeRight),
  };
}
