import { useId, useState } from "react";
import { Check, Palette } from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { buttonForeground } from "@/lib/contrast";

// Confirmed brand colors and the existing dark card surface requested for links.
const palette = [
  { name: "Laranja principal", color: "#f25017" },
  { name: "Laranja de apoio", color: "#fb8627" },
  { name: "Branco", color: "#ffffff" },
  { name: "Escuro", color: "#1b1b23" },
];
const validHex = /^#[0-9a-f]{6}$/i;

export function LinkColorPicker({
  value,
  onChange,
  name,
  label = "Cor da caixa",
}: {
  value: string;
  onChange: (color: string) => void;
  name?: string;
  label?: string;
}) {
  const id = useId();
  const [custom, setCustom] = useState(
    () => !palette.some((option) => option.color === value.toLowerCase()),
  );
  const [customColor, setCustomColor] = useState(value);
  const [hex, setHex] = useState(value);
  function chooseCustom(color: string) {
    const normalized = color.toLowerCase();
    setCustomColor(normalized);
    setHex(normalized);
    onChange(normalized);
  }
  return (
    <FieldSet>
      <FieldLegend variant="label" id={id + "-label"}>
        {label}
      </FieldLegend>
      {name && <input type="hidden" name={name} value={value} />}
      <ToggleGroup
        type="single"
        variant="outline"
        size="color-picker"
        className="grid w-full grid-cols-2"
        value={custom ? "custom" : value.toLowerCase()}
        aria-labelledby={id + "-label"}
        onValueChange={(selected) => {
          if (!selected) return;
          if (selected === "custom") {
            setCustom(true);
            setHex(customColor);
            onChange(customColor);
          } else {
            setCustom(false);
            onChange(selected);
          }
        }}
      >
        {palette.map((option) => (
          <ToggleGroupItem
            key={option.color}
            value={option.color}
            aria-label={option.name + " " + option.color.toUpperCase()}
          >
            <span
              className="link-color-swatch"
              style={{
                backgroundColor: option.color,
                color: buttonForeground(option.color),
              }}
              aria-hidden="true"
            >
              {!custom && value.toLowerCase() === option.color && <Check />}
            </span>
            <span className="link-color-option">
              <span>{option.name}</span>
              <span className="link-color-code">
                {option.color.toUpperCase()}
              </span>
            </span>
          </ToggleGroupItem>
        ))}
        <ToggleGroupItem
          value="custom"
          aria-label="Cor personalizada"
          className="col-span-2"
        >
          <Palette aria-hidden="true" />
          <span className="link-color-option">
            <span>Cor personalizada</span>
            <span className="link-color-code">Escolha sua cor</span>
          </span>
        </ToggleGroupItem>
      </ToggleGroup>
      {custom && (
        <FieldGroup className="grid grid-cols-[64px_minmax(0,1fr)] gap-3">
          <Field>
            <FieldLabel htmlFor={id + "-color"}>Cor</FieldLabel>
            <Input
              id={id + "-color"}
              type="color"
              value={customColor}
              onChange={(event) => chooseCustom(event.target.value)}
            />
          </Field>
          <Field data-invalid={!validHex.test(hex)}>
            <FieldLabel htmlFor={id + "-hex"}>Cor hexadecimal</FieldLabel>
            <Input
              id={id + "-hex"}
              value={hex}
              onChange={(event) => {
                setHex(event.target.value);
                if (validHex.test(event.target.value))
                  chooseCustom(event.target.value);
              }}
              pattern="#[0-9a-fA-F]{6}"
              minLength={7}
              maxLength={7}
              required
              spellCheck={false}
              autoComplete="off"
              aria-invalid={!validHex.test(hex)}
              aria-describedby={id + "-help"}
            />
            <FieldDescription id={id + "-help"}>
              Use # e seis caracteres. Ex.: #245A73.
            </FieldDescription>
          </Field>
        </FieldGroup>
      )}
    </FieldSet>
  );
}
