import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Choice, TextField, Failure, Busy } from "@/components/common";
import { api, refreshData } from "@/lib/api";
import type { Organization, Theme } from "@/lib/types";
import { ThemeDetails } from "@/components/theme-details";
export function CorporateAppearance({
  organization,
}: {
  organization: Organization;
}) {
  const [theme, setTheme] = useState<Theme>({ ...organization.theme });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<Error>();
  const [draftVersion, setDraftVersion] = useState(organization.version);
  async function upload(file: File | undefined, purpose: string) {
    if (!file) return;
    setPending(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("purpose", purpose);
      const asset = await api("/assets", "POST", form);
      setTheme((previous) => ({
        ...previous,
        [purpose === "CORPORATE_LOGO" ? "logoAssetId" : "backgroundAssetId"]:
          asset.id,
        ...(purpose === "CORPORATE_BACKGROUND"
          ? { backgroundKind: "image" as const }
          : {}),
      }));
    } catch (error) {
      setError(error as Error);
    } finally {
      setPending(false);
    }
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(undefined);
    try {
      const saved = await api("/organization", "PATCH", {
        version: draftVersion,
        theme,
      });
      setDraftVersion(saved.version);
      await refreshData();
      toast.success("Identidade visual da empresa atualizada.");
    } catch (error) {
      setError(error as Error);
    } finally {
      setPending(false);
    }
  }
  return (
    <Card variant="plain" className="mt-10">
      <CardHeader>
        <CardTitle>Identidade visual da empresa</CardTitle>
        <CardDescription>
          Os padrões oficiais são aplicados no catálogo e herdados pelos painéis
          sem personalização.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form id="corporate-theme" onSubmit={save}>
          <FieldGroup>
            <ThemeDetails theme={theme} onChange={setTheme} includeRadius />
            <div className="grid gap-5 sm:grid-cols-3">
              <TextField
                label="Destaque"
                field="corporate-accent"
                type="color"
                value={theme.accent || "#f25017"}
                onChange={(event) =>
                  setTheme({ ...theme, accent: event.target.value })
                }
              />
              <TextField
                label="Fundo claro"
                field="corporate-background"
                type="color"
                value={theme.background || "#fafafa"}
                onChange={(event) =>
                  setTheme({ ...theme, background: event.target.value })
                }
              />
              <TextField
                label="Texto claro"
                field="corporate-text"
                type="color"
                value={theme.text || "#111116"}
                onChange={(event) =>
                  setTheme({ ...theme, text: event.target.value })
                }
              />
              <TextField
                label="Fundo escuro"
                field="corporate-dark-background"
                type="color"
                value={theme.dark?.background || "#111116"}
                onChange={(event) =>
                  setTheme({
                    ...theme,
                    dark: { ...theme.dark, background: event.target.value },
                  })
                }
              />
              <TextField
                label="Texto escuro"
                field="corporate-dark-text"
                type="color"
                value={theme.dark?.text || "#ffffff"}
                onChange={(event) =>
                  setTheme({
                    ...theme,
                    dark: { ...theme.dark, text: event.target.value },
                  })
                }
              />
            </div>
            <Choice
              label="Fonte da empresa"
              value={theme.font || "humanist"}
              options={[
                { value: "humanist", label: "Work Sans" },
                { value: "system", label: "Fonte do dispositivo" },
                { value: "serif", label: "Serifada" },
              ]}
              onChange={(font) =>
                setTheme({ ...theme, font: font as Theme["font"] })
              }
            />
            <Choice
              label="Tipo de fundo"
              value={theme.backgroundKind || "solid"}
              options={[
                { value: "solid", label: "Cor sólida" },
                { value: "gradient", label: "Gradiente" },
                { value: "image", label: "Imagem" },
              ]}
              onChange={(backgroundKind) =>
                setTheme({
                  ...theme,
                  backgroundKind: backgroundKind as Theme["backgroundKind"],
                })
              }
            />
            {theme.backgroundKind === "gradient" && (
              <Choice
                label="Gradiente"
                value={theme.gradient || "forest"}
                options={[
                  { value: "forest", label: "Floresta" },
                  { value: "ocean", label: "Oceano" },
                  { value: "iris", label: "Íris" },
                ]}
                onChange={(gradient) =>
                  setTheme({
                    ...theme,
                    gradient: gradient as Theme["gradient"],
                  })
                }
              />
            )}
            <Field>
              <FieldLabel htmlFor="corporate-logo">
                Logo da organização
              </FieldLabel>
              <Input
                id="corporate-logo"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(event) =>
                  void upload(event.target.files?.[0], "CORPORATE_LOGO")
                }
              />
              <Field orientation="horizontal">
                <Switch
                  id="logo-public"
                  checked={!!theme.logoPublic}
                  onCheckedChange={(logoPublic) =>
                    setTheme({ ...theme, logoPublic })
                  }
                />
                <FieldLabel htmlFor="logo-public">
                  Permitir este logo na página pública
                </FieldLabel>
              </Field>
              {theme.logoAssetId && (
                <img
                  src={`/api/v1/assets/${theme.logoAssetId}`}
                  alt="Prévia do logo da organização"
                  className="size-16 object-contain"
                />
              )}
            </Field>
            {theme.backgroundKind === "image" && (
              <Field>
                <FieldLabel htmlFor="corporate-image">
                  Imagem de fundo
                </FieldLabel>
                <Input
                  id="corporate-image"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(event) =>
                    void upload(event.target.files?.[0], "CORPORATE_BACKGROUND")
                  }
                />
              </Field>
            )}
            <Card
              style={
                {
                  "--card": theme.background || "#fafafa",
                  "--card-foreground": theme.text || "#111116",
                } as React.CSSProperties
              }
            >
              <CardHeader>
                <CardTitle>Prévia da identidade</CardTitle>
              </CardHeader>
              <CardContent>
                <p>{organization.name}</p>
              </CardContent>
              <CardFooter>
                <span>As alterações só são aplicadas depois de salvar.</span>
              </CardFooter>
            </Card>
            {error && <Failure error={error} />}
          </FieldGroup>
        </form>
      </CardContent>
      <CardFooter>
        <Button
          variant="outline"
          type="button"
          onClick={() => {
            setTheme({ ...organization.theme });
            setDraftVersion(organization.version);
            setError(undefined);
          }}
        >
          Descartar e carregar versão atual
        </Button>
        <Button form="corporate-theme" disabled={pending}>
          {pending ? <Busy /> : "Salvar identidade visual"}
        </Button>
      </CardFooter>
    </Card>
  );
}
