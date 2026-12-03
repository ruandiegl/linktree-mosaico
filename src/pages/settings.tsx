import { useState, type FormEvent, type CSSProperties } from "react";
import { ManagementHeader } from "@/components/management";
import { ChangePasswordDialog } from "@/components/change-password-dialog";
import { LinkTile } from "@/components/link-tile";
import {
  Monitor,
  Moon,
  Sun,
  RotateCcw,
  ShieldCheck,
  Laptop,
} from "lucide-react";
import { toast } from "sonner";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldDescription,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { CookiePreferencesButton } from "@/components/cookies";
import { ThemeDetails } from "@/components/theme-details";
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from "@/components/ui/collapsible";
import {
  Busy,
  Failure,
  Loading,
  TextField,
  Choice,
  roleName,
} from "@/components/common";
import { api, useApi, refreshData } from "@/lib/api";
import type { Dashboard, Profile, Theme, Palette } from "@/lib/types";

export function AppearancePage() {
  const panel = useApi<Dashboard>(["dashboard"], "/me/dashboard");
  return panel.isPending ? (
    <Loading />
  ) : panel.error || !panel.data ? (
    <Failure error={panel.error} />
  ) : (
    <AppearanceForm key={panel.data.id} panel={panel.data} />
  );
}
function AppearanceForm({ panel }: { panel: Dashboard }) {
  const [theme, setTheme] = useState<Theme>({ ...panel.themeOverrides });
  const [mode, setMode] = useState(panel.mode);
  const [density, setDensity] = useState(panel.density);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<Error>();
  const [reset, setReset] = useState("");
  const [draftVersion, setDraftVersion] = useState(panel.version);
  const editingDark =
    mode === "dark" ||
    (mode === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  const palette = editingDark ? theme.dark || {} : theme;
  function setPalette(values: Palette) {
    setTheme((previous) =>
      editingDark
        ? { ...previous, dark: { ...previous.dark, ...values } }
        : { ...previous, ...values },
    );
  }
  const presets = [
    { name: "Mosaico", accent: "#f25017", background: "#fafafa" },
    { name: "Oceano", accent: "#245a7a", background: "#f2f7fa" },
    { name: "Íris", accent: "#624781", background: "#f7f4fa" },
    { name: "Argila", accent: "#8b463d", background: "#fbf6f2" },
  ];
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(undefined);
    try {
      const saved = await api("/me/dashboard", "PATCH", {
        version: draftVersion,
        mode,
        density,
        themeOverrides: theme,
      });
      setDraftVersion(saved.version);
      await refreshData();
      toast.success("Sua aparência foi salva.");
    } catch (error) {
      setError(error as Error);
    } finally {
      setPending(false);
    }
  }
  async function upload(file?: File) {
    if (!file) return;
    setPending(true);
    try {
      const body = new FormData();
      body.append("file", file);
      body.append("purpose", "PERSONAL_BACKGROUND");
      const asset = await api("/assets", "POST", body);
      setTheme((t) => ({
        ...t,
        backgroundAssetId: asset.id,
        backgroundKind: "image",
      }));
      toast.success("Imagem pronta para a prévia. Salve para aplicar.");
    } catch (error) {
      setError(error as Error);
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <ManagementHeader
        title="Minha aparência"
        description="Experimente uma aparência. Só muda para você depois de salvar."
      />
      <div className="settings-grid">
        <form onSubmit={save} className="settings-stack">
          <Card variant="plain">
            <CardHeader>
              <CardTitle>Aparência do painel</CardTitle>
              <CardDescription>
                Escolha o que deixa sua rotina mais confortável.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FieldGroup>
                <Field>
                  <FieldLabel>Modo de exibição</FieldLabel>
                  <ToggleGroup
                    type="single"
                    value={mode}
                    onValueChange={(value) => {
                      if (value) setMode(value as Dashboard["mode"]);
                    }}
                    aria-label="Modo de exibição"
                  >
                    <ToggleGroupItem value="light">
                      <Sun />
                      Claro
                    </ToggleGroupItem>
                    <ToggleGroupItem value="dark">
                      <Moon />
                      Escuro
                    </ToggleGroupItem>
                    <ToggleGroupItem value="system">
                      <Monitor />
                      Sistema
                    </ToggleGroupItem>
                  </ToggleGroup>
                </Field>
                <Field>
                  <FieldLabel>Paleta</FieldLabel>
                  <ToggleGroup
                    type="single"
                    value={palette.accent || presets[0].accent}
                    onValueChange={(value) => {
                      const preset = presets.find((p) => p.accent === value);
                      if (preset)
                        setPalette({
                          accent: preset.accent,
                          background: editingDark
                            ? "#111116"
                            : preset.background,
                          surface: editingDark ? "#1b1b23" : "#ffffff",
                          text: editingDark ? "#ffffff" : "#111116",
                        });
                    }}
                    aria-label="Paleta do painel"
                    className="flex-wrap"
                  >
                    {presets.map((preset) => (
                      <ToggleGroupItem key={preset.name} value={preset.accent}>
                        <span
                          className="palette-swatch"
                          style={{ background: preset.accent }}
                        />
                        {preset.name}
                      </ToggleGroupItem>
                    ))}
                  </ToggleGroup>
                </Field>
                <Collapsible>
                  <CollapsibleTrigger asChild>
                    <Button type="button" variant="outline">
                      Mais opções de aparência
                    </Button>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="pt-5">
                    <FieldGroup>
                      <ThemeDetails
                        theme={theme}
                        onChange={setTheme}
                        dark={editingDark}
                      />
                      <div className="grid grid-cols-2 gap-5">
                        <TextField
                          field="background"
                          label="Fundo"
                          type="color"
                          value={
                            palette.background ||
                            (editingDark ? "#111116" : "#fafafa")
                          }
                          onChange={(event) =>
                            setPalette({ background: event.target.value })
                          }
                        />
                        <TextField
                          field="text"
                          label="Texto"
                          type="color"
                          value={
                            palette.text ||
                            (editingDark ? "#ffffff" : "#111116")
                          }
                          onChange={(event) =>
                            setPalette({ text: event.target.value })
                          }
                        />
                      </div>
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
                            backgroundKind:
                              backgroundKind as Theme["backgroundKind"],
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
                      <Choice
                        label="Tipografia"
                        value={theme.font || "humanist"}
                        options={[
                          { value: "humanist", label: "Work Sans, acolhedora" },
                          { value: "system", label: "Fonte do dispositivo" },
                          { value: "serif", label: "Serifada, editorial" },
                        ]}
                        onChange={(font) =>
                          setTheme({ ...theme, font: font as Theme["font"] })
                        }
                      />
                      <Choice
                        label="Formato dos cartões"
                        value={theme.radius || "soft"}
                        options={[
                          { value: "soft", label: "Cantos suaves" },
                          { value: "square", label: "Cantos discretos" },
                          { value: "round", label: "Cantos arredondados" },
                        ]}
                        onChange={(radius) =>
                          setTheme({
                            ...theme,
                            radius: radius as Theme["radius"],
                          })
                        }
                      />
                      <Choice
                        label="Espaçamento"
                        value={density}
                        options={[
                          { value: "comfortable", label: "Confortável" },
                          { value: "compact", label: "Compacto" },
                        ]}
                        onChange={(value) =>
                          setDensity(value as Dashboard["density"])
                        }
                      />
                      <Field>
                        <FieldLabel htmlFor="background-file">
                          Imagem de fundo
                        </FieldLabel>
                        <Input
                          id="background-file"
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={(event) =>
                            void upload(event.target.files?.[0])
                          }
                        />
                        <FieldDescription>
                          PNG, JPEG ou WebP. Até 5 MB. A imagem permanece
                          privada.
                        </FieldDescription>
                        {theme.backgroundAssetId && (
                          <Button
                            type="button"
                            variant="ghost"
                            onClick={() =>
                              setTheme({ ...theme, backgroundAssetId: null })
                            }
                          >
                            Remover imagem da aparência
                          </Button>
                        )}
                      </Field>
                    </FieldGroup>
                  </CollapsibleContent>
                </Collapsible>
                {error && <Failure error={error} />}
              </FieldGroup>
            </CardContent>
            <CardFooter className="gap-3">
              <Button type="submit" disabled={pending}>
                {pending ? <Busy>Salvando</Busy> : "Salvar aparência"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setTheme({ ...panel.themeOverrides });
                  setDraftVersion(panel.version);
                  setMode(panel.mode);
                  setDensity(panel.density);
                  setError(undefined);
                }}
              >
                Descartar prévia
              </Button>
            </CardFooter>
          </Card>
          <Button
            type="button"
            variant="outline"
            onClick={() => setReset("STYLE")}
          >
            <RotateCcw data-icon="inline-start" />
            Restaurar padrões
          </Button>
        </form>
        <div className="settings-stack">
          <div className="section-heading">
            <h2>Uma prévia do seu espaço</h2>
            <Badge variant="secondary">Ainda não salva</Badge>
          </div>
          <div
            className="preview-board"
            style={
              {
                background:
                  palette.background || (editingDark ? "#111116" : "#fafafa"),
                color: palette.text || (editingDark ? "#ffffff" : "#111116"),
                ...(theme.backgroundKind === "image" && theme.backgroundAssetId
                  ? {
                      backgroundImage: `linear-gradient(#fafafadd,#fafafadd),url(/api/v1/assets/${theme.backgroundAssetId})`,
                      backgroundSize: "cover",
                    }
                  : theme.backgroundKind === "gradient"
                    ? {
                        backgroundImage: {
                          forest: "linear-gradient(135deg,#e7f0e8,#d2e2cf)",
                          ocean: "linear-gradient(135deg,#e3f0f8,#c9dfe9)",
                          iris: "linear-gradient(135deg,#f0e9f5,#dcd1e9)",
                        }[theme.gradient || "forest"],
                      }
                    : {}),
              } as CSSProperties
            }
          >
            <h2 className="mb-5">Meu dia a dia</h2>
            <LinkTile
              link={{
                title: "Seu próximo atalho",
                description: "Uma amostra de como seus links vão ficar.",
                url: "https://example.com",
                icon: "Link2",
              }}
              style={{
                background:
                  palette.surface || (editingDark ? "#1b1b23" : "#ffffff"),
                color: palette.text || (editingDark ? "#ffffff" : "#111116"),
                border: palette.border,
                radius: theme.radius,
              }}
            />
          </div>
          <p className="text-sm text-muted-foreground">
            Os estilos próprios de cada cartão continuam preservados. O tema só
            atualiza os valores que eles herdam.
          </p>
        </div>
      </div>
      <AlertDialog
        open={!!reset}
        onOpenChange={(open) => {
          if (!open) setReset("");
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>O que você quer restaurar?</AlertDialogTitle>
            <AlertDialogDescription>
              Seus links pessoais e favoritos serão preservados em todas as
              opções.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Choice
            label="Escopo da restauração"
            value={reset || "STYLE"}
            options={[
              { value: "STYLE", label: "Aparência: remover estilos pessoais" },
              { value: "ORDER", label: "Ordem: organizar alfabeticamente" },
              { value: "ALL", label: "Painel: reunir todos os links em Geral" },
            ]}
            onChange={setReset}
          />
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                try {
                  await api("/me/dashboard/reset", "POST", {
                    version: panel.version,
                    scope: reset,
                  });
                  await refreshData();
                  setTheme({});
                  toast.success("Padrões restaurados.");
                } catch (error) {
                  toast.error((error as Error).message);
                }
              }}
            >
              Restaurar padrões
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
export function AccountPage({ profile }: { profile: Profile }) {
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [draft, setDraft] = useState({
    name: profile.displayName,
    version: profile.version,
  });
  const [profileError, setProfileError] = useState<Error>();
  const sessions = useApi<
    { id: string; context: string; createdAt: string; lastSeenAt: string }[]
  >(["sessions"], "/me/sessions");
  const [pending, setPending] = useState(false);
  async function revoke(path: string, method: string) {
    setPending(true);
    try {
      await api(path, method);
      await refreshData();
      toast.success("Sessões encerradas.");
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <ManagementHeader
        title="Conta e segurança"
        description="Seu acesso, suas sessões e suas preferências."
      />
      <div className="settings-grid">
        <div className="settings-stack">
          <Card variant="plain">
            <CardHeader>
              <CardTitle>Seu perfil</CardTitle>
              <CardDescription>
                Informações da sua conta corporativa.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                id="profile-form"
                onSubmit={async (event) => {
                  event.preventDefault();
                  setPending(true);
                  setProfileError(undefined);
                  try {
                    const saved = await api("/me/profile", "PATCH", draft);
                    setDraft({
                      name: saved.displayName,
                      version: saved.version,
                    });
                    await refreshData();
                    toast.success("Nome atualizado.");
                  } catch (error) {
                    setProfileError(error as Error);
                  } finally {
                    setPending(false);
                  }
                }}
              >
                <FieldGroup>
                  <TextField
                    label="Nome"
                    field="displayName"
                    value={draft.name}
                    onChange={(event) =>
                      setDraft({ ...draft, name: event.target.value })
                    }
                    required
                    maxLength={100}
                  />
                  <TextField
                    label="Email"
                    field="email"
                    value={profile.email}
                    readOnly
                  />
                  <Badge variant="secondary">
                    {roleName[profile.role || "MEMBER"]}
                  </Badge>
                  {profileError && <Failure error={profileError} />}
                </FieldGroup>
              </form>
            </CardContent>
            <CardFooter>
              <p className="text-sm text-muted-foreground">
                Para corrigir seu email, fale com a equipe técnica.
              </p>
              <Button form="profile-form" disabled={pending}>
                Salvar nome
              </Button>
              {profileError && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setDraft({
                      name: profile.displayName,
                      version: profile.version,
                    });
                    setProfileError(undefined);
                  }}
                >
                  Descartar e carregar nome atual
                </Button>
              )}
            </CardFooter>
          </Card>
          <Card variant="plain">
            <CardHeader>
              <CardTitle>Senha</CardTitle>
              <CardDescription>
                Atualize a senha usada para entrar na sua conta.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                variant="outline"
                onClick={() => setPasswordOpen(true)}
                disabled={pending}
              >
                Trocar senha
              </Button>
            </CardContent>
          </Card>
          <Card variant="plain">
            <CardHeader>
              <CardTitle>Privacidade e cookies</CardTitle>
              <CardDescription>
                Somente cookies necessários, com preferências sempre acessíveis.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <CookiePreferencesButton />
            </CardContent>
          </Card>
        </div>
        <Card variant="plain">
          <CardHeader>
            <CardTitle>Sessões ativas</CardTitle>
            <CardDescription>
              Encerre acessos que você não reconhece.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-5">
              {sessions.data?.map((session) => (
                <div
                  key={session.id}
                  className="flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <Laptop />
                    <div>
                      <p>
                        {session.context === "PLATFORM"
                          ? "Gestão técnica"
                          : "Portal da empresa"}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        Desde{" "}
                        {new Date(session.createdAt).toLocaleString("pt-BR")}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={pending}
                    onClick={() =>
                      void revoke(`/me/sessions/${session.id}`, "DELETE")
                    }
                  >
                    Encerrar
                  </Button>
                </div>
              ))}
            </div>
            {sessions.error && <Failure error={sessions.error} />}
          </CardContent>
          <CardFooter>
            <Button
              variant="outline"
              disabled={pending}
              onClick={() => void revoke("/me/sessions/revoke-others", "POST")}
            >
              <ShieldCheck data-icon="inline-start" />
              Encerrar outras sessões
            </Button>
          </CardFooter>
        </Card>
      </div>
      {passwordOpen && (
        <ChangePasswordDialog onClose={() => setPasswordOpen(false)} />
      )}
    </>
  );
}
