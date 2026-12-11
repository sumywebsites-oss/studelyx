export const STUDELYX_THEME = {
  mode: "dark" as const,
  accent: "#6f98dc",
  gradientStart: "#8aade6",
  gradientEnd: "#4f73b3",
};

const LEGACY_ACCENTS = new Set(["#7c6cf2", "#755ee8"]);
const LEGACY_GRADIENT_ENDS = new Set(["#48c9b0"]);

export function usesLegacyBrandPalette(settings?: {
  accentColor?: string;
  gradientStart?: string;
  gradientEnd?: string;
  surfaceColor?: string;
}) {
  if (!settings) return false;
  const accent = settings.accentColor?.trim().toLowerCase();
  const start = settings.gradientStart?.trim().toLowerCase();
  const end = settings.gradientEnd?.trim().toLowerCase();
  const hasCustomSurface = Boolean(settings.surfaceColor?.trim());

  return (
    !hasCustomSurface &&
    (!accent || LEGACY_ACCENTS.has(accent)) &&
    (!start || LEGACY_ACCENTS.has(start)) &&
    (!end || LEGACY_GRADIENT_ENDS.has(end))
  );
}
