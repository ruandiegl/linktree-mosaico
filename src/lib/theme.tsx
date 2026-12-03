import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useState,
  type ReactNode,
} from "react";
type Mode = "light" | "dark" | "system";
const storageKey = "mosaico-color-mode";
const mode = (value: string | null): Mode =>
  value === "system" ? "system" : value === "light" ? "light" : "dark";
const Context = createContext<{
  theme: Mode;
  resolvedTheme: "light" | "dark";
  setTheme: (value: string) => void;
  setThemeOverride: (value: Mode | undefined) => void;
} | null>(null);
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [override, setThemeOverride] = useState<Mode>();
  const [theme, setSelected] = useState<Mode>(() => {
    try {
      return mode(localStorage.getItem(storageKey));
    } catch {
      return "dark";
    }
  });
  const [systemDark, setSystemDark] = useState(
    () => matchMedia("(prefers-color-scheme: dark)").matches,
  );
  const setTheme = useCallback((value: string) => {
    const selected = mode(value);
    setSelected(selected);
    try {
      localStorage.setItem(storageKey, selected);
    } catch {
      /* Visual preference also works with storage disabled. */
    }
  }, []);
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const changed = () => setSystemDark(media.matches);
    media.addEventListener("change", changed);
    const sync = (event: StorageEvent) => {
      if (event.key === storageKey) setSelected(mode(event.newValue));
    };
    window.addEventListener("storage", sync);
    return () => {
      media.removeEventListener("change", changed);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const selected = override || theme;
  const resolvedTheme =
    selected === "system" ? (systemDark ? "dark" : "light") : selected;
  useLayoutEffect(() => {
    document.documentElement.classList.toggle("dark", resolvedTheme === "dark");
    document.documentElement.style.colorScheme = resolvedTheme;
  }, [resolvedTheme]);
  return (
    <Context value={{ theme, resolvedTheme, setTheme, setThemeOverride }}>
      {children}
    </Context>
  );
}
export function useTheme() {
  const context = useContext(Context);
  if (!context) throw new Error("ThemeProvider ausente.");
  return context;
}
