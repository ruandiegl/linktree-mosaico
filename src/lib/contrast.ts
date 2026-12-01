function luminance(hex: string) {
  const c = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
}
export function buttonForeground(accent: string) {
  const light = luminance(accent);
  const dark = luminance("#111116");
  if ((light + 0.05) / (dark + 0.05) >= 4.5) return "#111116";
  return 1.05 / (light + 0.05) >= 4.5 ? "#ffffff" : "#000000";
}
