import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { TextField, Choice, Busy, Failure } from "@/components/common";
import { api, useApi, refreshData, ApiError } from "@/lib/api";
import type { LinkRecord, Section, Tag } from "@/lib/types";
import { LinkTags } from "@/components/link-tags";
import { IconPicker } from "@/components/icon-picker";
import { LinkColorPicker } from "@/components/link-color-picker";
import { buttonForeground } from "@/lib/contrast";
import {
  CardAppearanceFields,
  readCardAppearance,
} from "@/components/card-appearance";

export function LinkEditor({
  open,
  onClose,
  link,
  official = false,
  publicDefaults = false,
  sections = [],
}: {
  open: boolean;
  onClose: () => void;
  link?: LinkRecord;
  official?: boolean;
  publicDefaults?: boolean;
  sections?: Section[];
}) {
  const [icon, setIcon] = useState(link?.icon || "Globe");
  const [background, setBackground] = useState(
    link?.style.background || "#ffffff",
  );
  const [textColor, setTextColor] = useState(
    link?.style.color || buttonForeground(background),
  );
  const [section, setSection] = useState(
    link?.sectionId ||
      sections.find((s) => s.isDefault)?.id ||
      sections[0]?.id ||
      "",
  );
  const [featured, setFeatured] = useState(!!link?.featured);
  const [visibility, setVisibility] = useState(
    link?.visibility || (publicDefaults ? "PUBLIC" : "PRIVATE"),
  );
  const [homepage, setHomepage] = useState(
    link ? !!link.showOnHomepage : publicDefaults,
  );
  const [seed, setSeed] = useState(!!link?.seedOnboarding);
  const [pending, setPending] = useState(false);
  const responsibles = useApi<{ id: string; user: { displayName: string } }[]>(
    ["catalog-responsibles"],
    "/admin/catalog/responsibles",
    official && open,
  );
  const [responsible, setResponsible] = useState(
    link?.responsibleMembershipId || "current",
  );
  const [error, setError] = useState<ApiError>();
  const [selectedTags, setSelectedTags] = useState(
    link?.tags?.map((item) => item.tag.id) || [],
  );
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(undefined);
    const form = new FormData(event.currentTarget);
    try {
      let tagIds = [...selectedTags];
      const newTag = String(form.get("newTag") || "").trim();
      if (newTag) {
        const path = official ? "/admin/catalog/tags" : "/me/tags";
        const existing = await api<Tag[]>(official ? "/catalog/tags" : path);
        const matching = existing.find(
          (tag) =>
            tag.name.toLocaleLowerCase("pt-BR") ===
            newTag.toLocaleLowerCase("pt-BR"),
        );
        const tag =
          matching || (await api<Tag>(path, "POST", { name: newTag }));
        tagIds = [...new Set([...tagIds, tag.id])];
        setSelectedTags(tagIds);
      }
      const saved = await api(
        `${official ? "/admin/catalog/links" : "/me/links"}${link ? `/${link.id}` : ""}`,
        link ? "PATCH" : "POST",
        {
          title: form.get("title"),
          description: form.get("description"),
          url: form.get("url"),
          icon,
          style: {
            background: form.get("background"),
            ...readCardAppearance(form),
          },
          sectionId: official ? section || undefined : undefined,
          dashboardSectionId: official ? undefined : section || undefined,
          addToDashboard: !official && !link,
          featured,
          ...(official
            ? { visibility, showOnHomepage: publicDefaults || homepage }
            : {}),
          seedOnboarding: seed,
          responsibleMembershipId:
            official && responsible !== "current" ? responsible : undefined,
          version: link?.version,
          tagIds,
        },
      );
      await refreshData();
      toast.success(link ? "Link atualizado." : "Link adicionado.");
      if (saved.duplicate) toast("Já existe outro link com este endereço.");
      onClose();
    } catch (error) {
      setError(error as ApiError);
    } finally {
      setPending(false);
    }
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!value) onClose();
      }}
    >
      <DialogContent className="max-h-[90svh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {publicDefaults
              ? link
                ? "Editar link da página"
                : "Adicionar link à página"
              : link
                ? "Editar link"
                : official
                  ? "Adicionar link oficial"
                  : "Um novo atalho para você"}
          </DialogTitle>
          <DialogDescription>
            {publicDefaults
              ? "Escolha os detalhes e a publicação deste link na página pública."
              : official
                ? "As alterações ficam disponíveis para toda a empresa."
                : "Este link é pessoal. Só você pode ver e organizar."}
          </DialogDescription>
        </DialogHeader>
        <form id="link-form" onSubmit={save}>
          <FieldGroup>
            <TextField
              field="title"
              label="Nome do link"
              placeholder="Ex.: Minha documentação"
              defaultValue={link?.title}
              required
              maxLength={100}
              error={error?.fieldErrors?.title}
            />
            <TextField
              field="url"
              label="Endereço"
              placeholder="https://"
              defaultValue={link?.url}
              required
              maxLength={2048}
              error={error?.fieldErrors?.url}
              description="Use o endereço completo, sem senhas ou tokens."
            />
            <Field>
              <FieldLabel htmlFor="description">Descrição</FieldLabel>
              <Textarea
                id="description"
                name="description"
                defaultValue={link?.description}
                maxLength={300}
                placeholder="O que você encontra neste link?"
              />
            </Field>
            <IconPicker value={icon} onChange={setIcon} official={official} />
            <LinkColorPicker
              name="background"
              label="Cor da caixa"
              value={background}
              onChange={(color) => {
                setBackground(color);
                if (color.toLowerCase() !== background.toLowerCase())
                  setTextColor(buttonForeground(color));
              }}
            />
            <CardAppearanceFields
              style={link?.style}
              textColor={textColor}
              onTextColorChange={setTextColor}
            />
            {sections.length > 0 && (
              <Choice
                label={official ? "Grupo da empresa" : "Grupo no meu painel"}
                value={section}
                options={sections
                  .filter((s) => !s.archivedAt)
                  .map((s) => ({ value: s.id, label: s.name }))}
                onChange={setSection}
              />
            )}{" "}
            {official && (
              <>
                <Choice
                  label={
                    publicDefaults
                      ? "Publicação do link"
                      : "Quem pode ver este link?"
                  }
                  value={visibility}
                  onChange={(value) =>
                    setVisibility(value as "PUBLIC" | "PRIVATE")
                  }
                  options={[
                    {
                      value: "PRIVATE",
                      label: publicDefaults
                        ? "Oculto para visitantes"
                        : "Somente pessoas da empresa",
                    },
                    { value: "PUBLIC", label: "Público — qualquer pessoa" },
                  ]}
                />
                {!publicDefaults && (
                  <Field orientation="horizontal">
                    <Switch
                      id="homepage"
                      checked={homepage}
                      onCheckedChange={setHomepage}
                    />
                    <FieldLabel htmlFor="homepage">
                      Mostrar na página inicial
                    </FieldLabel>
                  </Field>
                )}
                {visibility === "PUBLIC" && (publicDefaults || homepage) && (
                  <p className="text-sm text-muted-foreground">
                    Ao salvar, o nome, a descrição, o endereço e o ícone ficarão
                    visíveis para qualquer visitante.
                  </p>
                )}
                <Choice
                  label="Responsável pelo link"
                  value={responsible}
                  onChange={setResponsible}
                  options={[
                    {
                      value: "current",
                      label: "Manter responsável ou atribuir a mim",
                    },
                    ...(responsibles.data || []).map((member) => ({
                      value: member.id,
                      label: member.user.displayName,
                    })),
                  ]}
                />
                <Field orientation="horizontal">
                  <Switch
                    id="featured"
                    checked={featured}
                    onCheckedChange={setFeatured}
                  />
                  <FieldLabel htmlFor="featured">Destacar o link</FieldLabel>
                </Field>
                <Field orientation="horizontal">
                  <Switch id="seed" checked={seed} onCheckedChange={setSeed} />
                  <FieldLabel htmlFor="seed">
                    Adicionar ao painel de novos colaboradores
                  </FieldLabel>
                </Field>
              </>
            )}
            <LinkTags
              official={official}
              value={selectedTags}
              onChange={setSelectedTags}
            />
            {error && <Failure error={error} />}
          </FieldGroup>
        </form>
        <DialogFooter>
          <Button
            variant="outline"
            type="button"
            onClick={onClose}
            disabled={pending}
          >
            Cancelar
          </Button>
          <Button form="link-form" type="submit" disabled={pending}>
            {pending ? (
              <Busy>Salvando</Busy>
            ) : link ? (
              "Salvar alterações"
            ) : (
              "Adicionar link"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
