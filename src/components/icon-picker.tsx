import { useState } from "react";
import { Choice, TextField, Failure, iconOptions } from "@/components/common";
import { api } from "@/lib/api";

export function IconPicker({
  value,
  onChange,
  official = false,
}: {
  value: string;
  onChange: (icon: string) => void;
  official?: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<Error>();
  return (
    <div className="flex flex-col gap-4">
      <Choice
        label="Ícone"
        value={value}
        onChange={onChange}
        options={[
          ...iconOptions,
          ...(value.startsWith("asset:")
            ? [{ value, label: "Imagem enviada" }]
            : []),
        ]}
      />
      <TextField
        field="iconFile"
        label="Ou envie um ícone"
        type="file"
        accept="image/png,image/jpeg,image/webp"
        disabled={pending}
        description={
          pending ? "Enviando imagem…" : "PNG, JPEG ou WebP, até 2 MB."
        }
        onChange={async (event) => {
          const file = event.currentTarget.files?.[0];
          if (!file) return;
          setPending(true);
          setError(undefined);
          try {
            const form = new FormData();
            form.set("file", file);
            form.set("purpose", official ? "CORPORATE_ICON" : "PERSONAL_ICON");
            const image = await api<{ id: string }>("/assets", "POST", form);
            onChange(`asset:${image.id}`);
          } catch (e) {
            setError(e as Error);
          } finally {
            setPending(false);
          }
        }}
      />
      {value.startsWith("asset:") && (
        <img
          src={`/api/v1/assets/${value.slice(6)}`}
          alt="Prévia do ícone"
          className="size-12 object-contain"
        />
      )}
      {error && <Failure error={error} />}
    </div>
  );
}
