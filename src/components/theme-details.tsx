import { Choice, TextField } from "@/components/common";
import type { Theme, Palette } from "@/lib/types";
export function ThemeDetails({
  theme,
  onChange,
  dark = false,
  includeRadius = false,
}: {
  theme: Theme;
  onChange: (theme: Theme) => void;
  dark?: boolean;
  includeRadius?: boolean;
}) {
  const palette = dark ? theme.dark || {} : theme;
  function set(values: Palette) {
    onChange(
      dark
        ? { ...theme, dark: { ...theme.dark, ...values } }
        : { ...theme, ...values },
    );
  }
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <TextField
        field="themeBorder"
        label="Cor das bordas"
        type="color"
        value={palette.border || (dark ? "#3c5547" : "#dce4df")}
        onChange={(event) => set({ border: event.target.value })}
      />
      <TextField
        field="themeFocus"
        label="Cor do foco do teclado"
        type="color"
        value={palette.focus || (dark ? "#b9dcb0" : "#277254")}
        onChange={(event) => set({ focus: event.target.value })}
      />
      <Choice
        label="Tamanho do texto"
        value={theme.baseSize || "medium"}
        onChange={(baseSize) =>
          onChange({ ...theme, baseSize: baseSize as Theme["baseSize"] })
        }
        options={[
          { value: "small", label: "Compacto · 14 px" },
          { value: "medium", label: "Padrão · 16 px" },
          { value: "large", label: "Ampliado · 18 px" },
        ]}
      />
      {includeRadius && (
        <Choice
          label="Formato dos cartões"
          value={theme.radius || "soft"}
          onChange={(radius) =>
            onChange({ ...theme, radius: radius as Theme["radius"] })
          }
          options={[
            { value: "soft", label: "Suave" },
            { value: "square", label: "Reto" },
            { value: "round", label: "Arredondado" },
          ]}
        />
      )}
    </div>
  );
}
