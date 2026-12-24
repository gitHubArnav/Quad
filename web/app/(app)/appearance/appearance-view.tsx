"use client";

import { useEffect, useState } from "react";
import { SettingsSection } from "@/components/quad/SettingsSection";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { APPEARANCE_COOKIE, parseAppearance, serializeAppearance, type Appearance, type AppearanceFont } from "@/lib/appearance";

const fonts: { value: AppearanceFont; label: string; sample: string }[] = [
  { value: "quad", label: "Quad Sans", sample: "Helvetica · Arial" },
  { value: "geist", label: "Geist Sans", sample: "Modern product UI" },
  { value: "dm-sans", label: "DM Sans", sample: "Friendly and readable" },
  { value: "ibm-plex", label: "IBM Plex Sans", sample: "Technical and structured" },
  { value: "geist-mono", label: "Geist Mono", sample: "Monospaced" },
];

function readAppearanceCookie(): Appearance {
  const prefix = `${APPEARANCE_COOKIE}=`;
  const item = document.cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith(prefix));
  if (!item) return parseAppearance();
  try {
    return parseAppearance(decodeURIComponent(item.slice(prefix.length)));
  } catch {
    return parseAppearance();
  }
}

function applyAppearance(value: Appearance) {
  document.documentElement.dataset.theme = value.theme;
  document.documentElement.dataset.font = value.font;
  document.documentElement.dataset.fontSize = value.size;
  document.body.style.colorScheme = value.theme === "system" ? "light dark" : value.theme;

  const dark = value.theme === "dark" || (value.theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  const icon = document.querySelector<HTMLLinkElement>('link[rel~="icon"]');
  if (icon) icon.href = dark ? "/brand/quad-logo-dark.png" : "/brand/quad-logo-light.png";
  const themeColors = document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]');
  themeColors.forEach((meta, index) => {
    if (index > 0) meta.remove();
    else {
      meta.content = dark ? "#111827" : "#F4F2EC";
      meta.removeAttribute("media");
    }
  });

  const encoded = encodeURIComponent(serializeAppearance(value));
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${APPEARANCE_COOKIE}=${encoded}; Max-Age=31536000; Path=/; SameSite=Lax${secure}`;
  try {
    localStorage.setItem(APPEARANCE_COOKIE, serializeAppearance(value));
  } catch {
    // The cookie still persists the setting if local storage is unavailable.
  }
}

export function AppearanceView({ initial }: { initial: Appearance }) {
  const [value, setValue] = useState(initial);

  useEffect(() => {
    setValue(readAppearanceCookie());
    const onStorage = (event: StorageEvent) => {
      if (event.key !== APPEARANCE_COOKIE || !event.newValue) return;
      const next = parseAppearance(event.newValue);
      setValue(next);
      applyAppearance(next);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const update = (change: Partial<Appearance>) => {
    const next = { ...value, ...change };
    setValue(next);
    applyAppearance(next);
  };

  return (
    <>
      <SettingsSection id="theme" title="Theme">
        <SegmentedControl
          value={value.theme}
          onChange={(theme) => update({ theme })}
          label="Color theme"
          size="lg"
          options={[
            { value: "system", label: "System" },
            { value: "light", label: "Light" },
            { value: "dark", label: "Dark" },
          ]}
        />
      </SettingsSection>

      <SettingsSection id="font" title="Font">
        <div role="radiogroup" aria-label="Font family" className="grid gap-2 sm:grid-cols-2">
          {fonts.map((font) => {
            const selected = value.font === font.value;
            return (
              <button
                key={font.value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => update({ font: font.value })}
                className={`min-h-16 rounded-md border px-4 py-3 text-left transition-colors ${selected ? "border-blue-600 bg-blue-50 text-ink" : "border-rule bg-surface text-ink-2 hover:bg-surface-hover"}`}
              >
                <span className="block font-semibold" style={{ fontFamily: font.value === "quad" ? "Helvetica, Arial, sans-serif" : undefined }}>{font.label}</span>
                <span className="meta mt-1 block text-ink-3">{font.sample}</span>
              </button>
            );
          })}
        </div>
      </SettingsSection>

      <SettingsSection id="font-size" title="Font size">
        <SegmentedControl
          value={value.size}
          onChange={(size) => update({ size })}
          label="Font size"
          size="lg"
          options={[
            { value: "small", label: "Small" },
            { value: "standard", label: "Standard" },
            { value: "large", label: "Large" },
          ]}
        />
      </SettingsSection>
      <p className="sr-only" role="status" aria-live="polite">Appearance saved.</p>
    </>
  );
}
