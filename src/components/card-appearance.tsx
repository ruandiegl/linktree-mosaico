import { useState } from "react";
import { TextField, Choice } from "@/components/common";
import type { CardStyle } from "@/lib/types";
export function CardAppearanceFields({
  style = {},
  textColor,
  onTextColorChange,
}: {
  style?: CardStyle;
  textColor: string;
  onTextColorChange: (color: string) => void;
}) {
  const [radius, setRadius] = useState<string>(style.radius || "soft");
  const [shadow, setShadow] = useState<string>(style.shadow || "none");
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <TextField
        field="cardText"
        label="Texto do cartão"
        type="color"
        value={textColor}
        onChange={(event) => onTextColorChange(event.target.value)}
      />
      <TextField
        field="cardBorder"
        label="Borda do cartão"
        type="color"
        defaultValue={style.border || "#dcdce2"}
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
