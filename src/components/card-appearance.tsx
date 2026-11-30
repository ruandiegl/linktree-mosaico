import { useState } from "react";
import { TextField, Choice } from "@/components/common";
import type { CardStyle } from "@/lib/types";
export function CardAppearanceFields({ style = {} }: { style?: CardStyle }) {
  const [radius, setRadius] = useState<string>(style.radius || "soft");
  const [shadow, setShadow] = useState<string>(style.shadow || "none");
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <TextField
        field="cardText"
        label="Texto do cartão"
        type="color"
        defaultValue={style.color || "#183c30"}
      />
      <TextField
        field="cardBorder"
        label="Borda do cartão"
        type="color"
        defaultValue={style.border || "#d8e3dc"}
      />
      <Choice
        label="Formato do cartão"
        field="cardRadius"
        value={radius}
        onChange={setRadius}
        options={[
          { value: "soft", label: "Suave" },
          { value: "square", label: "Reto" },
          { value: "round", label: "Arredondado" },
        ]}
      />
      <Choice
        label="Sombra do cartão"
        field="cardShadow"
        value={shadow}
        onChange={setShadow}
        options={[
          { value: "none", label: "Sem sombra" },
          { value: "soft", label: "Discreta" },
          { value: "raised", label: "Elevada" },
        ]}
      />
    </div>
  );
}
export function readCardAppearance(form: FormData) {
  return {
    color: form.get("cardText"),
    border: form.get("cardBorder"),
    radius: form.get("cardRadius"),
    shadow: form.get("cardShadow"),
  };
}
