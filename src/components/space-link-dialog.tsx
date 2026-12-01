import { useState, type FormEvent } from "react";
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
import { Button } from "@/components/ui/button";
import { TextField, Choice, Failure, Busy } from "@/components/common";
import { IconPicker } from "@/components/icon-picker";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { SavedLinkPicker } from "@/components/saved-link-picker";
import { api, ApiError } from "@/lib/api";
import { buttonForeground } from "@/lib/contrast";
import type { Dashboard, Item } from "@/lib/types";

export function SpaceLinkDialog({
  dashboard,
  item,
  initialCategory,
  onClose,
  onSaved,
}: {
  dashboard: Dashboard;
  item?: Item;
  initialCategory?: string;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const official = !!item && !item.personal;
  const [tab, setTab] = useState("new");
  const original = { ...item?.link.style, ...item?.styleOverrides };
  const [title, setTitle] = useState(
    item?.labelOverride || item?.link.title || "",
  );
  const [description, setDescription] = useState(item?.link.description || "");
  const [url, setUrl] = useState(item?.link.url || "");
  const [icon, setIcon] = useState(original.icon || item?.link.icon || "Globe");
  const [color, setColor] = useState(original.background || "#F25017");
  const [category, setCategory] = useState(
    initialCategory ||
      item?.dashboardSectionId ||
      dashboard.sections.find((section) => section.isDefault)!.id,
  );
  const [version] = useState(dashboard.version);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiError>();
  async function save(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(undefined);
    try {
      const style = {
        ...original,
        background: color,
        color: buttonForeground(color),
        icon,
      };
      if (item)
        await api(
          item.inclusionId
            ? `/me/dashboard/items/${item.inclusionId}`
            : `/me/home/items/${item.id}`,
          "PATCH",
          {
            version,
            labelOverride: official ? title : null,
            styleOverrides: style,
            ...(!official
              ? {
                  personalLink: {
                    version: item.link.version,
                    title,
                    description,
                    url,
                    icon,
                    style,
                  },
                }
              : {}),
          },
        );
      else
        await api("/me/links", "POST", {
          title,
          description,
          url,
          icon,
          style,
          addToDashboard: true,
          dashboardSectionId: category,
        });
      await onSaved();
      onClose();
    } catch (error) {
      setError(error as ApiError);
    } finally {
      setPending(false);
    }
  }
  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{item ? "Editar link" : "Adicionar link"}</DialogTitle>
          <DialogDescription>
            {official
              ? "Personalize o nome, a cor e o ícone só no seu espaço."
              : "Escolha os detalhes do seu atalho."}
          </DialogDescription>
        </DialogHeader>
        {!item && (
          <ToggleGroup
            type="single"
            value={tab}
            onValueChange={(value) => value && setTab(value)}
            aria-label="Como adicionar link"
          >
            <ToggleGroupItem value="new">Novo link</ToggleGroupItem>
            <ToggleGroupItem value="saved">Links salvos</ToggleGroupItem>
          </ToggleGroup>
        )}
        {tab === "saved" && (
          <SavedLinkPicker
            dashboard={dashboard}
            onSaved={onSaved}
            onClose={onClose}
          />
        )}
        <form id="space-link-form" onSubmit={save} hidden={tab !== "new"}>
          <FieldGroup>
            <TextField
              field="space-title"
              label="Nome"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={100}
              placeholder="Meu portfólio"
              required
            />
            <Field>
              <FieldLabel htmlFor="space-description">Descrição</FieldLabel>
              <Textarea
                id="space-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                maxLength={300}
                readOnly={official}
                placeholder="O que você encontra neste link?"
              />
            </Field>
            <TextField
              field="space-url"
              label="Endereço do link"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              readOnly={official}
              maxLength={2048}
              inputMode="url"
              placeholder="https://"
              required
              description={
                official
                  ? "Endereço e descrição são gerenciados pela empresa."
                  : undefined
              }
            />
            {!item && (
              <Choice
                label="Categoria"
                value={category}
                onChange={setCategory}
                options={dashboard.sections.map((section) => ({
                  value: section.id,
                  label: section.name,
                }))}
              />
            )}
            <div className="grid grid-cols-[1fr_100px] items-start gap-4">
              <IconPicker value={icon} onChange={setIcon} allowUpload={false} />
              <TextField
                field="space-color"
                label="Cor da caixa"
                type="color"
                value={color}
                onChange={(event) => setColor(event.target.value)}
              />
            </div>
            {error && <Failure error={error} />}
          </FieldGroup>
        </form>
        <DialogFooter hidden={tab !== "new"}>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={pending}
          >
            Cancelar
          </Button>
          <Button type="submit" form="space-link-form" disabled={pending}>
            {pending ? (
              <Busy>Salvando</Busy>
            ) : item ? (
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
