import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowUp, ArrowDown, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldDescription,
  FieldSet,
  FieldLegend,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { IconPicker } from "@/components/icon-picker";
import { Busy, Failure, Loading, TextField } from "@/components/common";
import { api, refreshData } from "@/lib/api";
import type { SocialLink } from "@/lib/social-links";
import { CatalogPage } from "@/pages/catalog";
import { ManagementHeader } from "@/components/management";

type Settings = {
  version: number;
  name: string;
  description: string;
  logoAssetId: string | null;
  logoPublic: boolean;
  socialLinks: SocialLink[];
};
type Channel = SocialLink & { key: string };

export function PublicPageAdmin() {
  return (
    <>
      <ManagementHeader
        title="Página pública"
        description="Cuide dos links e da identidade que seus visitantes veem."
      />
      <Tabs defaultValue="links">
        <TabsList
          aria-label="Administrar página pública"
          className="grid w-full max-w-md grid-cols-2 group-data-horizontal/tabs:h-auto"
        >
          <TabsTrigger
            value="links"
            className="min-h-11 min-w-0 whitespace-normal"
          >
            Links e categorias
          </TabsTrigger>
          <TabsTrigger
            value="header"
            className="min-h-11 min-w-0 whitespace-normal"
          >
            Cabeçalho e redes sociais
          </TabsTrigger>
        </TabsList>
        <TabsContent
          value="links"
          forceMount
          className="data-[state=inactive]:hidden"
        >
          <CatalogPage administrative publicPage />
        </TabsContent>
        <TabsContent
          value="header"
          forceMount
          className="data-[state=inactive]:hidden"
        >
          <HeaderSettings />
        </TabsContent>
      </Tabs>
    </>
  );
}
function HeaderSettings() {
  const query = useQuery({
    queryKey: ["public-page-settings"],
    queryFn: () => api<Settings>("/admin/home"),
    refetchOnWindowFocus: false,
  });
  if (query.isPending) return <Loading />;
  if (!query.data)
    return <Failure error={query.error} retry={() => void query.refetch()} />;
  return (
    <SettingsForm
      key={query.data.version}
      initial={query.data}
      reload={() => void query.refetch()}
    />
  );
}
function SettingsForm({
  initial,
  reload,
}: {
  initial: Settings;
  reload: () => void;
}) {
  const [name, setName] = useState(initial.name);
  const [description, setDescription] = useState(initial.description);
  const [logo, setLogo] = useState(initial.logoAssetId);
  const [logoPublic, setLogoPublic] = useState(initial.logoPublic);
  const [channels, setChannels] = useState<Channel[]>(
    initial.socialLinks.map((link) => ({ ...link, key: crypto.randomUUID() })),
  );
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<Error>();
  function update(key: string, changes: Partial<SocialLink>) {
    setChannels((rows) =>
      rows.map((row) => (row.key === key ? { ...row, ...changes } : row)),
    );
  }
  function move(index: number, direction: number) {
    setChannels((rows) => {
      const next = [...rows];
      const target = index + direction;
      if (target < 0 || target >= next.length) return rows;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }
  async function upload(file?: File) {
    if (!file) return;
    setPending(true);
    setError(undefined);
    try {
      const data = new FormData();
      data.append("file", file);
      data.append("purpose", "CORPORATE_LOGO");
      const asset = await api<{ id: string }>("/assets", "POST", data);
      setLogo(asset.id);
      setLogoPublic(true);
    } catch (error) {
      setError(error as Error);
    } finally {
      setPending(false);
    }
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(undefined);
    try {
      await api("/admin/home", "PATCH", {
        version: initial.version,
        name,
        description,
        logoAssetId: logo,
        logoPublic,
        socialLinks: channels.map(({ name, url, icon }) => ({
          name,
          url,
          icon,
        })),
      });
      await refreshData();
      toast.success("Página pública atualizada.");
    } catch (error) {
      setError(error as Error);
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <ManagementHeader
        embedded
        title="Cabeçalho e redes sociais"
        description="O conteúdo salvo aqui fica visível para qualquer visitante."
      />
      <form id="public-page-form" onSubmit={save}>
        <fieldset disabled={pending} className="min-w-0">
          <Card variant="plain">
            <CardHeader>
              <CardTitle>Identidade da empresa</CardTitle>
              <CardDescription>
                Nome, descrição e logo exibidos acima dos links.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FieldGroup>
                <TextField
                  field="public-name"
                  label="Nome da página"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                  maxLength={100}
                />
                <Field>
                  <FieldLabel htmlFor="public-description">
                    Descrição da página
                  </FieldLabel>
                  <Textarea
                    id="public-description"
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    maxLength={300}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="public-logo">Logo da página</FieldLabel>
                  <Input
                    id="public-logo"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(event) => void upload(event.target.files?.[0])}
                  />
                  <FieldDescription>
                    PNG, JPEG ou WebP. Até salvar, o arquivo enviado fica
                    privado.
                  </FieldDescription>
                </Field>
                {logo && (
                  <>
                    <img
                      src={`/api/v1/assets/${logo}`}
                      alt="Prévia do logo da página"
                      className="max-h-24 max-w-64 object-contain"
                    />
                    <Field orientation="horizontal">
                      <Switch
                        id="public-logo-visible"
                        checked={logoPublic}
                        onCheckedChange={setLogoPublic}
                      />
                      <FieldLabel htmlFor="public-logo-visible">
                        Publicar este logo para visitantes
                      </FieldLabel>
                    </Field>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setLogo(null);
                        setLogoPublic(false);
                      }}
                    >
                      Usar logo original
                    </Button>
                  </>
                )}
              </FieldGroup>
            </CardContent>
          </Card>
          <Card variant="plain" className="mt-10">
            <CardHeader>
              <CardTitle>Redes sociais</CardTitle>
              <CardDescription>
                Adicione, escolha o ícone e organize os atalhos circulares do
                cabeçalho. Até 12 canais.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FieldGroup>
                {channels.map((row, index) => (
                  <FieldSet key={row.key}>
                    <FieldLegend>Canal {index + 1}</FieldLegend>
                    <FieldGroup>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-touch"
                          aria-label={`Subir canal ${index + 1}`}
                          disabled={index === 0}
                          onClick={() => move(index, -1)}
                        >
                          <ArrowUp />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-touch"
                          aria-label={`Descer canal ${index + 1}`}
                          disabled={index === channels.length - 1}
                          onClick={() => move(index, 1)}
                        >
                          <ArrowDown />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-touch"
                          aria-label={`Remover canal ${index + 1}`}
                          onClick={() =>
                            setChannels((rows) =>
                              rows.filter((channel) => channel.key !== row.key),
                            )
                          }
                        >
                          <X />
                        </Button>
                      </div>
                      <TextField
                        field={`channel-name-${row.key}`}
                        label={`Nome do canal ${index + 1}`}
                        value={row.name}
                        onChange={(event) =>
                          update(row.key, { name: event.target.value })
                        }
                        required
                        maxLength={60}
                      />
                      <TextField
                        field={`channel-url-${row.key}`}
                        label={`Endereço do canal ${index + 1}`}
                        type="url"
                        value={row.url}
                        onChange={(event) =>
                          update(row.key, { url: event.target.value })
                        }
                        placeholder="https://instagram.com/suaempresa"
                        required
                        maxLength={2048}
                      />
                      <IconPicker
                        value={row.icon}
                        onChange={(icon) => update(row.key, { icon })}
                        allowUpload={false}
                      />
                    </FieldGroup>
                  </FieldSet>
                ))}
                {!channels.length && (
                  <p className="text-muted-foreground">
                    Sem redes sociais no cabeçalho. Adicione um canal para
                    exibir os ícones.
                  </p>
                )}
                <Button
                  type="button"
                  variant="outline"
                  disabled={channels.length >= 12}
                  onClick={() =>
                    setChannels((rows) => [
                      ...rows,
                      {
                        key: crypto.randomUUID(),
                        name: "",
                        url: "",
                        icon: "Globe",
                      },
                    ])
                  }
                >
                  <Plus data-icon="inline-start" />
                  Adicionar rede social
                </Button>
                {error && (
                  <>
                    <Failure error={error} />
                    <Button type="button" variant="outline" onClick={reload}>
                      Descartar alterações e recarregar
                    </Button>
                  </>
                )}
              </FieldGroup>
            </CardContent>
            <CardFooter>
              <Button type="submit">
                {pending ? <Busy>Salvando</Busy> : "Salvar página pública"}
              </Button>
            </CardFooter>
          </Card>
        </fieldset>
      </form>
    </>
  );
}
