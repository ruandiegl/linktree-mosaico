import { useEffect } from "react";
import { useTheme } from "@/lib/theme";
import { useApi } from "@/lib/api";
import type { Dashboard, Profile } from "@/lib/types";
import { buttonForeground } from "@/lib/contrast";
export function WorkspaceTheme({
  profile,
  personal,
}: {
  profile: Profile;
  personal: boolean;
}) {
  const { setThemeOverride: setTheme, resolvedTheme } = useTheme();
  const panel = useApi<Dashboard>(
    ["dashboard"],
    "/me/dashboard",
    profile.context === "PORTAL" && personal,
  );
  useEffect(() => {
    if (personal) setTheme(panel.data?.mode || "system");
    return () => setTheme(undefined);
  }, [personal, panel.data?.mode, setTheme]);
  useEffect(() => {
    if (!personal) return;
    const global = profile.organization?.theme;
    const overrides = personal ? panel.data?.themeOverrides : undefined;
    const theme = {
      ...global,
      ...overrides,
      dark: { ...global?.dark, ...overrides?.dark },
    };
    const palette = resolvedTheme === "dark" ? theme.dark : theme;
    const root = document.documentElement;
    const mapping = {
      accent: "--primary",
      background: "--background",
      surface: "--card",
      text: "--foreground",
      border: "--border",
      focus: "--ring",
    } as const;
    const properties = [
      ...Object.values(mapping),
      "--primary-foreground",
      "--card-foreground",
      "--muted-foreground",
      "--font-sans",
      "--radius",
      "--link-radius",
      "--workspace-background",
      "font-size",
    ];
    for (const [key, variable] of Object.entries(mapping)) {
      const value = palette[key as keyof typeof mapping];
      if (value) root.style.setProperty(variable, value);
      else root.style.removeProperty(variable);
    }
    if (palette.text) root.style.setProperty("--card-foreground", palette.text);
    if (palette.text || palette.surface || palette.background)
      root.style.setProperty(
        "--muted-foreground",
        palette.text || (resolvedTheme === "dark" ? "#ffffff" : "#111116"),
      );
    if (palette.accent)
      root.style.setProperty(
        "--primary-foreground",
        buttonForeground(palette.accent),
      );
    else root.style.removeProperty("--primary-foreground");
    if (theme.font)
      root.style.setProperty(
        "--font-sans",
        {
          humanist: '"Work Sans", sans-serif',
          system: "system-ui, sans-serif",
          serif: "Georgia, serif",
        }[theme.font],
      );
    if (theme.radius) {
      root.style.setProperty(
        "--radius",
        { soft: ".85rem", square: ".3rem", round: "1.4rem" }[theme.radius],
      );
      root.style.setProperty(
        "--link-radius",
        { soft: "10px", square: "3px", round: "24px" }[theme.radius],
      );
    }
    if (theme.baseSize)
      root.style.fontSize = { small: "14px", medium: "16px", large: "18px" }[
        theme.baseSize
      ];
    const gradients = {
      forest: "linear-gradient(135deg,#e7f0e8,#d2e2cf)",
      ocean: "linear-gradient(135deg,#e3f0f8,#c9dfe9)",
      iris: "linear-gradient(135deg,#f0e9f5,#dcd1e9)",
    };
    const background =
      theme.backgroundKind === "image" && theme.backgroundAssetId
        ? `linear-gradient(color-mix(in srgb,var(--background),transparent 8%),color-mix(in srgb,var(--background),transparent 8%)),url(/api/v1/assets/${theme.backgroundAssetId})`
        : theme.backgroundKind === "gradient"
          ? `linear-gradient(color-mix(in srgb,var(--background),transparent 15%),color-mix(in srgb,var(--background),transparent 15%)),${gradients[theme.gradient || "forest"]}`
          : "none";
    root.style.setProperty("--workspace-background", background);
    return () => {
      for (const property of properties) root.style.removeProperty(property);
    };
  }, [
    personal,
    profile.organization?.theme,
    panel.data?.themeOverrides,
    resolvedTheme,
  ]);
  return null;
}
