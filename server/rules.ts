import { z } from "zod";

export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}
export function ensure(
  condition: unknown,
  status = 400,
  code = "INVALID_INPUT",
  message = "Confira os dados informados.",
): asserts condition {
  if (!condition) throw new AppError(status, code, message);
}
export const id = z.uuid();
export const version = z.number().int().positive();
export const name = z.string().trim().min(1).max(100);
export const color = z
  .string()
  .regex(/^#[0-9a-f]{6}$/i, "Use uma cor hexadecimal válida.");
export const paletteSchema = z.object({
  accent: color.optional(),
  background: color.optional(),
  surface: color.optional(),
  text: color.optional(),
  border: color.optional(),
  focus: color.optional(),
});
export const socialLinkSchema = z.object({
  name: z.string().trim().min(1).max(60),
  url: z
    .string()
    .trim()
    .min(1)
    .max(2048)
    .refine((value) => {
      try {
        return new URL(validateUrl(value)).protocol === "https:";
      } catch {
        return false;
      }
    }, "Informe um endereço HTTPS público, sem credenciais."),
  icon: z
    .string()
    .min(1)
    .max(60)
    .regex(/^(?:[A-Za-z][A-Za-z0-9]*|brand:[a-z0-9-]+)$/),
});
export const homePatchSchema = z.object({
  version,
  name: z.string().trim().min(1).max(100).optional(),
  description: z.string().trim().max(300).optional(),
  logoAssetId: id.nullable().optional(),
  logoPublic: z.boolean().optional(),
  socialLinks: z.array(socialLinkSchema).max(12).optional(),
});
export const themeSchema = paletteSchema.extend({
  publicHome: z
    .object({ socialLinks: z.array(socialLinkSchema).max(12) })
    .optional(),
  dark: paletteSchema.optional(),
  font: z.enum(["system", "humanist", "serif"]).optional(),
  radius: z.enum(["soft", "square", "round"]).optional(),
  backgroundAssetId: id.nullable().optional(),
  logoAssetId: id.nullable().optional(),
  logoPublic: z.boolean().optional(),
  backgroundKind: z.enum(["solid", "gradient", "image"]).optional(),
  gradient: z.enum(["forest", "ocean", "iris"]).optional(),
  baseSize: z.enum(["small", "medium", "large"]).optional(),
});
export const styleSchema = z.object({
  background: color.optional(),
  color: color.optional(),
  icon: z.string().max(60).optional(),
  border: color.optional(),
  radius: z.enum(["soft", "square", "round"]).optional(),
  shadow: z.enum(["none", "soft", "raised"]).optional(),
});
export const stylePatchSchema = z.object({
  background: color.nullable().optional(),
  color: color.nullable().optional(),
  icon: z.string().max(60).nullable().optional(),
  border: color.nullable().optional(),
  radius: z.enum(["soft", "square", "round"]).nullable().optional(),
  shadow: z.enum(["none", "soft", "raised"]).nullable().optional(),
});
export const themePatchSchema = themeSchema.extend({
  accent: color.nullable().optional(),
  background: color.nullable().optional(),
  surface: color.nullable().optional(),
  text: color.nullable().optional(),
  border: color.nullable().optional(),
  focus: color.nullable().optional(),
  dark: z
    .object({
      accent: color.nullable().optional(),
      background: color.nullable().optional(),
      surface: color.nullable().optional(),
      text: color.nullable().optional(),
      border: color.nullable().optional(),
      focus: color.nullable().optional(),
    })
    .nullable()
    .optional(),
  font: z.enum(["system", "humanist", "serif"]).nullable().optional(),
  radius: z.enum(["soft", "square", "round"]).nullable().optional(),
  baseSize: z.enum(["small", "medium", "large"]).nullable().optional(),
  backgroundKind: z.enum(["solid", "gradient", "image"]).nullable().optional(),
  gradient: z.enum(["forest", "ocean", "iris"]).nullable().optional(),
});
export function mergeOverrides(
  existing: unknown,
  changes: Record<string, unknown>,
): Record<string, unknown> {
  const result: Record<string, unknown> =
    existing && typeof existing === "object" && !Array.isArray(existing)
      ? { ...existing }
      : {};
  for (const [key, value] of Object.entries(changes)) {
    if (value === null) delete result[key];
    else if (value && typeof value === "object" && !Array.isArray(value))
      result[key] = mergeOverrides(
        result[key],
        value as Record<string, unknown>,
      );
    else if (value !== undefined) result[key] = value;
  }
  return result;
}
export const linkSchema = z.object({
  title: name,
  description: z.string().trim().max(300).default(""),
  url: z.string().trim().min(1).max(2048),
  icon: z.string().max(60).default("Globe"),
  style: styleSchema.default({}),
  sectionId: id.optional(),
  featured: z.boolean().default(false),
  visibility: z.enum(["PRIVATE", "PUBLIC"]).optional(),
  showOnHomepage: z.boolean().optional(),
  seedOnboarding: z.boolean().default(false),
  responsibleMembershipId: id.optional(),
  tagIds: z.array(id).max(10).default([]),
  addToDashboard: z.boolean().default(false),
  dashboardSectionId: id.optional(),
  version: version.optional(),
});
export function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}
export function validateUrl(value: string, exceptions: string[] = []) {
  ensure(
    !Array.from(value).some(
      (character) =>
        character.charCodeAt(0) <= 32 || character.charCodeAt(0) === 127,
    ),
    400,
    "INVALID_URL",
    "O endereço contém caracteres inválidos.",
  );
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new AppError(400, "INVALID_URL", "Informe um endereço completo.");
  }
  ensure(
    !url.username && !url.password,
    400,
    "INVALID_URL",
    "Não inclua credenciais no endereço.",
  );
  if (url.protocol === "mailto:") {
    ensure(
      /^[^@\s,;?]+@[^@\s,;?]+\.[^@\s,;?]+$/.test(url.pathname) &&
        !url.search &&
        !url.hash,
      400,
      "INVALID_URL",
      "Informe somente um destinatário de email.",
    );
    return value;
  }
  ensure(
    ["https:", "http:"].includes(url.protocol),
    400,
    "INVALID_URL",
    "Use HTTPS ou um destino interno autorizado.",
  );
  const host = url.hostname;
  const special =
    url.protocol === "http:" ||
    !host.includes(".") ||
    /\.(local|localhost|internal|lan|home|test|invalid)$/.test(host) ||
    /^[\d.]+$/.test(host) ||
    host.includes(":") ||
    !!url.port;
  ensure(
    !special || exceptions.includes(url.origin),
    400,
    "INVALID_URL",
    "Este destino interno precisa ser autorizado pelo administrador.",
  );
  return url.href;
}
function luminance(hex: string) {
  const channels = [1, 3, 5]
    .map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}
export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((a, b) => b - a);
  return (hi + 0.05) / (lo + 0.05);
}
export function validateTheme(theme: z.infer<typeof themeSchema>) {
  for (const [palette, background, surface] of [
    [theme, "#fafafa", "#ffffff"],
    [theme.dark, "#111116", "#1b1b23"],
  ] as const) {
    if (palette?.focus)
      for (const adjacent of [
        palette.background || background,
        palette.surface || surface,
      ])
        ensure(
          contrast(palette.focus, adjacent) >= 3,
          400,
          "LOW_CONTRAST",
          "O foco do teclado precisa ter contraste de pelo menos 3:1.",
        );
  }
  const text = theme.text || "#111116";
  for (const background of [
    theme.background || "#fafafa",
    theme.surface || "#ffffff",
  ])
    ensure(
      contrast(text, background) >= 4.5,
      400,
      "LOW_CONTRAST",
      "Escolha texto e fundo com contraste de pelo menos 4,5:1.",
    );
  if (theme.dark)
    for (const background of [
      theme.dark.background || "#111116",
      theme.dark.surface || "#1b1b23",
    ])
      ensure(
        contrast(theme.dark.text || "#ffffff", background) >= 4.5,
        400,
        "LOW_CONTRAST",
        "Confira também o contraste das cores do modo escuro.",
      );
  for (const accent of [theme.accent, theme.dark?.accent].filter(
    (value): value is string => !!value,
  ))
    ensure(
      Math.max(
        contrast(accent, "#111116"),
        contrast(accent, "#ffffff"),
        contrast(accent, "#000000"),
      ) >= 4.5,
      400,
      "LOW_CONTRAST",
      "Escolha uma cor de destaque que mantenha o contraste dos botões.",
    );
}
export function validateStyle(style: z.infer<typeof styleSchema>) {
  if (style.background || style.color)
    ensure(
      contrast(style.color || "#111116", style.background || "#ffffff") >= 4.5,
      400,
      "LOW_CONTRAST",
      "O texto do cartão precisa ter contraste de pelo menos 4,5:1.",
    );
}
export function validateOrder(actual: string[], requested: string[]) {
  ensure(
    actual.length === requested.length &&
      new Set(requested).size === requested.length &&
      actual.every((x) => requested.includes(x)),
    400,
    "INVALID_ORDER",
    "A ordem precisa conter todos os itens uma única vez.",
  );
}
