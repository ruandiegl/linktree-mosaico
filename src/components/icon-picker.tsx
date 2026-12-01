import { useId, useState } from "react";
import { ChevronDown, Search } from "lucide-react";
import {
  TextField,
  Failure,
  Blank,
  iconOptions,
  linkIcon,
} from "@/components/common";
import { brandOptions } from "@/components/brand-icons";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupInput,
  InputGroupAddon,
} from "@/components/ui/input-group";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { normalizeText } from "@/lib/space";
import { api } from "@/lib/api";

export function IconPicker({
  value,
  onChange,
  official = false,
  allowUpload = true,
}: {
  value: string;
  onChange: (icon: string) => void;
  official?: boolean;
  allowUpload?: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<Error>();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("all");
  const options = [...iconOptions, ...brandOptions];
  const selected = options.find((option) => option.value === value);
  const Icon = linkIcon(value);
  const matches = options.filter(
    (option) =>
      (kind === "all" ||
        (kind === "brands"
          ? option.value.startsWith("brand:")
          : !option.value.startsWith("brand:"))) &&
      normalizeText(option.label).includes(normalizeText(search)),
  );
  return (
    <div className="flex flex-col gap-4">
      <Field>
        <FieldLabel htmlFor={id}>Ícone</FieldLabel>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              id={id}
              type="button"
              variant="outline"
              className="w-full justify-between"
              aria-label="Escolher ícone"
            >
              <span className="flex items-center gap-2">
                {value.startsWith("asset:") ? (
                  <img
                    src={`/api/v1/assets/${value.slice(6)}`}
                    alt=""
                    className="size-5"
                  />
                ) : (
                  <Icon />
                )}
                {selected?.label || "Imagem enviada"}
              </span>
              <ChevronDown />
            </Button>
          </PopoverTrigger>
          <PopoverContent
            aria-label="Escolher ícone"
            align="start"
            className="w-[min(340px,calc(100vw-40px))]"
          >
            <InputGroup>
              <InputGroupInput
                aria-label="Buscar ícones"
                placeholder="Instagram, Figma, email…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              <InputGroupAddon>
                <Search />
              </InputGroupAddon>
            </InputGroup>
            <ToggleGroup
              type="single"
              value={kind}
              onValueChange={(value) => value && setKind(value)}
              aria-label="Tipo de ícone"
            >
              <ToggleGroupItem value="all">Todos</ToggleGroupItem>
              <ToggleGroupItem value="default">Padrão</ToggleGroupItem>
              <ToggleGroupItem value="brands">Marcas</ToggleGroupItem>
            </ToggleGroup>
            <div className="max-h-64 overflow-y-auto">
              {matches.length ? (
                <ToggleGroup
                  type="single"
                  value={value}
                  onValueChange={(icon) => {
                    if (icon) {
                      onChange(icon);
                      setOpen(false);
                    }
                  }}
                  size="icon-picker"
                  variant="outline"
                  className="grid w-full grid-cols-4"
                  aria-label="Ícones disponíveis"
                >
                  {matches.map((option) => {
                    const Glyph = linkIcon(option.value);
                    return (
                      <ToggleGroupItem
                        key={option.value}
                        value={option.value}
                        title={option.label}
                        aria-label={option.label}
                      >
                        <Glyph aria-hidden="true" />
                        <span>{option.label}</span>
                      </ToggleGroupItem>
                    );
                  })}
                </ToggleGroup>
              ) : (
                <Blank
                  title="Ícone não encontrado"
                  description="Tente outro nome."
                />
              )}
            </div>
          </PopoverContent>
        </Popover>
      </Field>
      {allowUpload && (
        <Collapsible>
          <CollapsibleTrigger asChild>
            <Button type="button" variant="ghost" size="sm">
              Ou enviar uma imagem
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="pt-3">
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
                  form.set(
                    "purpose",
                    official ? "CORPORATE_ICON" : "PERSONAL_ICON",
                  );
                  const image = await api<{ id: string }>(
                    "/assets",
                    "POST",
                    form,
                  );
                  onChange(`asset:${image.id}`);
                } catch (e) {
                  setError(e as Error);
                } finally {
                  setPending(false);
                }
              }}
            />
          </CollapsibleContent>
        </Collapsible>
      )}
      {allowUpload && value.startsWith("asset:") && (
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
