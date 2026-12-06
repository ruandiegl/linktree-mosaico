import { createContext, useContext } from "react";

export const HomeControls = createContext<{
  editing: boolean;
  setEditing: (value: boolean) => void;
  requestEdit: () => void;
  requestFavorite: (id: string) => void;
  favoriteIntent?: string;
  clearFavoriteIntent: () => void;
} | null>(null);
export function useHomeControls() {
  const context = useContext(HomeControls);
  if (!context) throw new Error("Página de links ausente.");
  return context;
}
