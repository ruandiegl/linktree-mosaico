import { useState, type FormEvent } from "react";
import {
  FolderCog,
  Plus,
  Pencil,
  Archive,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { TextField, Failure } from "@/components/common";
import { api, useApi, refreshData } from "@/lib/api";
import type { Section, Tag } from "@/lib/types";
export function CatalogTools() {
  const [open, setOpen] = useState(false);
  const sections = useApi<Section[]>(
    ["admin-sections"],
    "/admin/catalog/sections?status=all",
    open,
  );
  const tags = useApi<Tag[]>(["official-tags"], "/catalog/tags", open);
  const [editing, setEditing] = useState<Section>();
  const [error, setError] = useState<Error>();
  const [pending, setPending] = useState(false);
  async function run(path: string, method: string, data?: unknown) {
    setPending(true);
    setError(undefined);
    try {
      await api(path, method, data);
      await refreshData();
      setEditing(undefined);
      toast.success("Catálogo atualizado.");
      return true;
    } catch (error) {
      setError(error as Error);
      return false;
    } finally {
      setPending(false);
    }
  }
  function section(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void run(
      `/admin/catalog/sections${editing ? `/${editing.id}` : ""}`,
      editing ? "PATCH" : "POST",
      { name: data.get("name"), version: editing?.version },
    );
  }
  return (
    <>
      <Button variant="outline" className="mb-6" onClick={() => setOpen(true)}>
        <FolderCog data-icon="inline-start" />
        Grupos e tags oficiais
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Organizar o catálogo</DialogTitle>
            <DialogDescription>
              Os grupos e as tags são compartilhados com toda a empresa.
            </DialogDescription>
          </DialogHeader>
          <Tabs defaultValue="groups">
            <TabsList>
              <TabsTrigger value="groups">Grupos</TabsTrigger>
              <TabsTrigger value="tags">Tags</TabsTrigger>
            </TabsList>
            <TabsContent value="groups">
              <form onSubmit={section} className="my-5">
                <FieldGroup>
                  <TextField
                    key={editing?.id || "new"}
                    label={
                      editing ? "Novo nome do grupo" : "Nome do novo grupo"
                    }
                    field="name"
                    defaultValue={editing?.name}
                    required
                    maxLength={60}
                  />
                  <div className="flex gap-2">
                    <Button disabled={pending} type="submit">
                      <Plus data-icon="inline-start" />
                      {editing ? "Salvar grupo" : "Criar grupo"}
                    </Button>
                    {editing && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setEditing(undefined)}
                      >
                        Cancelar edição
                      </Button>
                    )}
                  </div>
                </FieldGroup>
              </form>
              <div className="flex flex-col gap-3">
                {sections.data?.map((group) => (
                  <div
                    key={group.id}
                    className="flex items-center justify-between gap-3"
                  >
                    <span>
                      {group.name}
                      {group.archivedAt ? " (arquivado)" : ""}
                    </span>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Renomear ${group.name}`}
                        onClick={() => setEditing(group)}
                      >
                        <Pencil data-icon="inline-start" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`${group.archivedAt ? "Restaurar" : "Arquivar"} ${group.name}`}
                        disabled={group.isDefault || pending}
                        onClick={() =>
                          void run(
                            `/admin/catalog/sections/${group.id}/${group.archivedAt ? "restore" : "archive"}`,
                            "POST",
                            {
                              version: group.version,
                              targetSectionId: sections.data?.find(
                                (s) => s.isDefault,
                              )?.id,
                            },
                          )
                        }
                      >
                        {group.archivedAt ? (
                          <RotateCcw data-icon="inline-start" />
                        ) : (
                          <Archive data-icon="inline-start" />
                        )}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </TabsContent>
            <TabsContent value="tags">
              <form
                className="my-5"
                onSubmit={(event) => {
                  event.preventDefault();
                  const form = event.currentTarget;
                  const data = new FormData(form);
                  void run("/admin/catalog/tags", "POST", {
                    name: data.get("tagName"),
                  }).then((ok) => {
                    if (ok) form.reset();
                  });
                }}
              >
                <FieldGroup>
                  <TextField
                    label="Nova tag"
                    field="tagName"
                    required
                    maxLength={30}
                  />
                  <Button disabled={pending}>
                    <Plus data-icon="inline-start" />
                    Criar tag
                  </Button>
                </FieldGroup>
              </form>
              <div className="flex flex-col gap-3">
                {tags.data?.map((tag) => (
                  <div
                    key={tag.id}
                    className="flex items-center justify-between gap-3"
                  >
                    <span>{tag.name}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Remover tag ${tag.name}`}
                      disabled={pending}
                      onClick={() =>
                        void run(`/admin/catalog/tags/${tag.id}`, "DELETE")
                      }
                    >
                      <Trash2 data-icon="inline-start" />
                    </Button>
                  </div>
                ))}
              </div>
            </TabsContent>
          </Tabs>
          {error && <Failure error={error} />}
        </DialogContent>
      </Dialog>
    </>
  );
}
