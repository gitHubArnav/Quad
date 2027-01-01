export type AppearanceTheme = "system" | "light" | "dark";
export type AppearanceFont = "quad" | "geist" | "dm-sans" | "ibm-plex" | "geist-mono";
export type AppearanceSize = "small" | "standard" | "large";

export type Appearance = {
  theme: AppearanceTheme;
  font: AppearanceFont;
  size: AppearanceSize;
};

export const APPEARANCE_COOKIE = "quad-appearance";
export const DEFAULT_APPEARANCE: Appearance = { theme: "system", font: "ibm-plex", size: "standard" };

const themes: AppearanceTheme[] = ["system", "light", "dark"];
const fonts: AppearanceFont[] = ["quad", "geist", "dm-sans", "ibm-plex", "geist-mono"];
const sizes: AppearanceSize[] = ["small", "standard", "large"];

export function parseAppearance(value?: string | null): Appearance {
  if (!value) return DEFAULT_APPEARANCE;
  const [theme, font, size] = value.split("|");
  return {
    theme: themes.includes(theme as AppearanceTheme) ? (theme as AppearanceTheme) : DEFAULT_APPEARANCE.theme,
    font: fonts.includes(font as AppearanceFont) ? (font as AppearanceFont) : DEFAULT_APPEARANCE.font,
    size: sizes.includes(size as AppearanceSize) ? (size as AppearanceSize) : DEFAULT_APPEARANCE.size,
  };
}

export function serializeAppearance(value: Appearance): string {
  return `${value.theme}|${value.font}|${value.size}`;
}
