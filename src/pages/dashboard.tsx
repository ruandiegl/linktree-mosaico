import { useState, type FormEvent, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Search,
  Plus,
  FolderPlus,
  SlidersHorizontal,
  LayoutGrid,
  List,
  ChevronDown,
  ChevronUp,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  InputGroup,
  InputGroupInput,
  InputGroupAddon,
} from "@/components/ui/input-group";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { FieldGroup } from "@/components/ui/field";
import { Badge } from "@/components/ui/badge";
import { LinkCard, DragGrip } from "@/components/link-card";
import { LinkEditor } from "@/components/link-editor";
import { IconPicker } from "@/components/icon-picker";
import {
  CardAppearanceFields,
  readCardAppearance,
} from "@/components/card-appearance";
import {
  Loading,
  Failure,
  Blank,
  TextField,
  Choice,
} from "@/components/common";
import { api, useApi, refreshData, queryClient, ApiError } from "@/lib/api";
import type {
  Dashboard as DashboardData,
  Item,
  Profile,
  Section,
} from "@/lib/types";
import { cn } from "@/lib/utils";

function SortableCard({
  item,
  enabled,
  children,
}: {
  item: Item;
  enabled: boolean;
  children: (handle: ReactNode) => ReactNode;
}) {
  const sortable = useSortable({ id: item.id, disabled: !enabled });
  return (
    <div
      ref={sortable.setNodeRef}
      style={{
        transform: CSS.Transform.toString(sortable.transform),
        transition: sortable.transition,
        opacity: sortable.isDragging ? 0.5 : 1,
      }}
    >
      {children(<DragGrip {...sortable.attributes} {...sortable.listeners} />)}
    </div>
  );
}
function SortableGroup({
  section,
  enabled,
  children,
}: {
  section: Section;
  enabled: boolean;
  children: ReactNode;
}) {
  const sortable = useSortable({
    id: `group:${section.id}`,
    disabled: !enabled,
  });
  return (
    <section
      className="link-section"
      ref={sortable.setNodeRef}
      style={{
        transform: CSS.Transform.toString(sortable.transform),
        transition: sortable.transition,
        opacity: sortable.isDragging ? 0.5 : 1,
      }}
    >
      {enabled && (
        <DragGrip
          ref={sortable.setActivatorNodeRef}
          aria-label={`Arrastar grupo ${section.name}`}
          {...sortable.attributes}
          {...sortable.listeners}
        />
      )}{" "}
      {children}
    </section>
  );
}
const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
export function DashboardPage({
  profile,
  editor = false,
}: {
  profile: Profile;
  editor?: boolean;
}) {
  const query = useApi<DashboardData>(["dashboard"], "/me/dashboard");
  const data = query.data;
  const favoritesOnly = useLocation().pathname.endsWith("/favoritos");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState(editor);
  const [adding, setAdding] = useState(false);
  const [styleIcon, setStyleIcon] = useState("Globe");
  const [dialog, setDialog] = useState<{
    kind: "group" | "move" | "style";
    item?: Item;
    groupId?: string;
    version?: number;
  }>();
  const [pending, setPending] = useState(false);
  const [mutationError, setMutationError] = useState<ApiError>();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  if (query.isPending) return <Loading />;
  if (query.error || !data)
    return <Failure error={query.error} retry={() => void query.refetch()} />;
  const panel = data;
  function openDialog(value: NonNullable<typeof dialog>) {
    setMutationError(undefined);
    setStyleIcon(
      value.item?.styleOverrides.icon || value.item?.link.icon || "Globe",
    );
    const next = { ...value, version: panel.version };
    setDialog(next);
  }
  async function mutate(
    path: string,
    method: string,
    body: unknown,
    message?: string,
  ) {
    setPending(true);
    setMutationError(undefined);
    try {
      await api(path, method, body);
      await refreshData();
      if (message) toast.success(message);
      return true;
    } catch (error) {
      setMutationError(error as ApiError);
      toast.error((error as Error).message);
      await query.refetch();
      return false;
    } finally {
      setPending(false);
    }
  }
  async function order(sections: DashboardData["order"]) {
    const before = panel;
    queryClient.setQueryData<DashboardData>(["dashboard"], {
      ...panel,
      order: sections,
      sections: sections.map((s) =>
        panel.sections.find((group) => group.id === s.id)!,
      ),
      items: sections.flatMap((s) =>
        s.itemIds
          .map((id, position) => {
            const item = panel.items.find((item) => item.id === id);
            return item
              ? { ...item, dashboardSectionId: s.id, position }
              : undefined;
          })
          .filter((item): item is Item => !!item),
      ),
    });
    if (
      !(await mutate(
        "/me/dashboard/order",
        "PUT",
        { version: panel.version, sections },
        "Organização salva.",
      ))
    ) {
      queryClient.setQueryData(["dashboard"], before);
      await query.refetch();
    }
  }
  async function toggleFavorite(item: Item) {
    if (pending) return;
    const before = panel;
    queryClient.setQueryData<DashboardData>(["dashboard"], {
      ...panel,
      items: panel.items.map((row) =>
        row.id === item.id ? { ...row, favorite: !row.favorite } : row,
      ),
    });
    if (
      !(await mutate(`/me/dashboard/items/${item.id}`, "PATCH", {
        favorite: !item.favorite,
        version: panel.version,
      }))
    ) {
      queryClient.setQueryData(["dashboard"], before);
      await query.refetch();
    }
  }
  function move(item: Item, targetId: string, beforeId?: string) {
    const sections = panel.order.map((s) => ({
      ...s,
      itemIds: s.itemIds.filter((id) => id !== item.id),
    }));
    const target = sections.find((s) => s.id === targetId)!;
    const index = beforeId ? target.itemIds.indexOf(beforeId) : -1;
    target.itemIds.splice(
      index < 0 ? target.itemIds.length : index,
      0,
      item.id,
    );
    void order(sections);
  }
  function moveRelative(item: Item, offset: number) {
    const sections = panel.order.map((s) => ({
      ...s,
      itemIds: [...s.itemIds],
    }));
    const section = sections.find((s) => s.id === item.dashboardSectionId)!;
    const index = section.itemIds.indexOf(item.id);
    const target = Math.max(
      0,
      Math.min(section.itemIds.length - 1, index + offset),
    );
    [section.itemIds[index], section.itemIds[target]] = [
      section.itemIds[target],
      section.itemIds[index],
    ];
    void order(sections);
  }
  function drag(event: DragEndEvent) {
    if (!event.over || event.active.id === event.over.id) return;
    const activeId = String(event.active.id);
    const overId = String(event.over.id);
    const targetGroup = overId.startsWith("group:")
      ? overId.slice(6)
      : panel.items.find((item) => item.id === overId)?.dashboardSectionId;
    if (activeId.startsWith("group:") && targetGroup) {
      const groups = [...panel.order];
      const from = groups.findIndex((s) => s.id === activeId.slice(6));
      const to = groups.findIndex((s) => s.id === targetGroup);
      if (from >= 0 && to >= 0 && from !== to) {
        const [moving] = groups.splice(from, 1);
        groups.splice(to, 0, moving);
        void order(groups);
      }
      return;
    }
    const item = panel.items.find((item) => item.id === event.active.id);
    const target = panel.items.find((item) => item.id === event.over!.id);
    if (item && target) move(item, target.dashboardSectionId, target.id);
    else if (item && targetGroup) move(item, targetGroup);
  }
  function reorderGroup(groupId: string, offset: number) {
    const groups = [...panel.order];
    const index = groups.findIndex((s) => s.id === groupId);
    const destination = Math.max(
      0,
      Math.min(groups.length - 1, index + offset),
    );
    [groups[index], groups[destination]] = [groups[destination], groups[index]];
    void order(groups);
  }
  async function submitDialog(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    if (dialog?.kind === "group") {
      if (
        await mutate(
          dialog.groupId
            ? `/me/dashboard/sections/${dialog.groupId}`
            : "/me/dashboard/sections",
          dialog.groupId ? "PATCH" : "POST",
          {
            version: dialog.version,
            name: values.get("name"),
            ...(dialog.groupId ? { color: values.get("groupColor") } : {}),
          },
          "Grupo salvo.",
        )
      )
        setDialog(undefined);
    } else if (dialog?.kind === "move" && dialog.item) {
      move(dialog.item, String(values.get("target")));
      setDialog(undefined);
    } else if (
      dialog?.item &&
      (await mutate(
        `/me/dashboard/items/${dialog.item.id}`,
        "PATCH",
        {
          version: dialog.version,
          labelOverride: values.get("labelOverride"),
          styleOverrides: {
            icon: styleIcon,
            background: values.get("background"),
            ...readCardAppearance(values),
          },
        },
        "Cartão personalizado.",
      ))
    )
      setDialog(undefined);
  }
  const matches = (item: Item) =>
    (!favoritesOnly || item.favorite) &&
    normalize(
      `${item.labelOverride || ""} ${item.link.title} ${item.link.description} ${item.link.url} ${item.link.tags?.map((t) => t.tag.name).join(" ") || ""}`,
    ).includes(normalize(search));
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="greeting">Olá, {profile.displayName.split(" ")[0]}.</p>
          <h1>
            {favoritesOnly ? "Seus favoritos, bem aqui." : "Editar meu espaço"}
          </h1>
          <p className="text-muted-foreground">
            {favoritesOnly
              ? "Um caminho mais curto para o que você usa sempre."
              : "Os links que fazem parte da sua rotina. Do seu jeito."}
          </p>
        </div>
        <Button onClick={() => setAdding(true)} size="lg">
          <Plus data-icon="inline-start" />
          Adicionar link
        </Button>
      </div>
      <div className="workspace-toolbar">
        <InputGroup className="max-w-md">
          <InputGroupInput
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Encontrar no meu painel…"
            aria-label="Buscar no meu painel"
          />
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
        </InputGroup>
        <div className="flex flex-wrap items-center gap-2">
          <ToggleGroup
            type="single"
            value={panel.layout}
            onValueChange={(value) => {
              if (value)
                void mutate("/me/dashboard", "PATCH", {
                  version: panel.version,
                  layout: value,
                });
            }}
            aria-label="Disposição dos links"
          >
            <ToggleGroupItem value="grid" aria-label="Grade">
              <LayoutGrid />
            </ToggleGroupItem>
            <ToggleGroupItem value="list" aria-label="Lista">
              <List />
            </ToggleGroupItem>
          </ToggleGroup>
          <Button
            variant={editing ? "secondary" : "outline"}
            disabled={pending}
            onClick={() => {
              if (editor) window.location.assign("/meu-espaco");
              else setEditing(!editing);
            }}
          >
            <SlidersHorizontal data-icon="inline-start" />
            {editing ? "Concluir edição" : "Organizar"}
          </Button>
        </div>
      </div>
      {pending && (
        <p className="save-feedback" role="status">
          Salvando alterações…
        </p>
      )}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={drag}
        accessibility={{
          screenReaderInstructions: {
            draggable:
              "Para mover, pressione espaço. Use as setas para escolher a posição. Pressione espaço para soltar ou Escape para cancelar.",
          },
          announcements: {
            onDragStart: ({ active }) =>
              `Movendo ${panel.items.find((item) => item.id === active.id)?.link.title || panel.sections.find((section) => `group:${section.id}` === active.id)?.name || "grupo"}.`,
            onDragOver: ({ over }) =>
              over ? "Posição de destino selecionada." : "Escolha um destino.",
            onDragEnd: () => "Movimento concluído. A organização será salva.",
            onDragCancel: () => "Movimento cancelado.",
          },
        }}
      >
        <SortableContext
          items={panel.sections.map((section) => `group:${section.id}`)}
          strategy={verticalListSortingStrategy}
        >
          <div
            className={cn(
              "dashboard-groups",
              panel.density === "compact" && "density-compact",
            )}
          >
            {panel.sections.map((section, groupIndex) => {
              const items = panel.items.filter(
                (item) =>
                  item.dashboardSectionId === section.id && matches(item),
              );
              if (
                !items.length &&
                (search ||
                  favoritesOnly ||
                  (!editing && panel.items.length > 0))
              )
                return null;
              return (
                <SortableGroup
                  key={section.id}
                  section={section}
                  enabled={editing && !pending}
                >
                  <div className="section-heading">
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`${section.collapsed ? "Expandir" : "Recolher"} ${section.name}`}
                        onClick={() =>
                          void mutate(
                            `/me/dashboard/sections/${section.id}`,
                            "PATCH",
                            {
                              version: panel.version,
                              collapsed: !section.collapsed,
                            },
                          )
                        }
                      >
                        {section.collapsed ? (
                          <ChevronDown data-icon="inline-start" />
                        ) : (
                          <ChevronUp data-icon="inline-start" />
                        )}
                      </Button>
                      <span
                        className="size-2 shrink-0 rounded-full"
                        style={{ backgroundColor: section.color }}
                        aria-hidden="true"
                      />
                      <h2>{section.name}</h2>
                      <Badge variant="secondary">{items.length}</Badge>
                    </div>
                    {editing && (
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Mover grupo ${section.name} antes`}
                          disabled={groupIndex === 0 || pending}
                          onClick={() => reorderGroup(section.id, -1)}
                        >
                          <ArrowUp data-icon="inline-start" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Mover grupo ${section.name} depois`}
                          disabled={
                            groupIndex === panel.sections.length - 1 || pending
                          }
                          onClick={() => reorderGroup(section.id, 1)}
                        >
                          <ArrowDown data-icon="inline-start" />
                        </Button>
                        <Button
                          variant="ghost"
                          onClick={() =>
                            openDialog({ kind: "group", groupId: section.id })
                          }
                        >
                          Editar grupo
                        </Button>
                      </div>
                    )}
                  </div>
                  {!section.collapsed && (
                    <SortableContext
                      items={items.map((item) => item.id)}
                      strategy={rectSortingStrategy}
                    >
                      <div
                        className={cn(
                          "links-grid",
                          panel.layout === "list" && "links-list",
                        )}
                      >
                        {items.map((item) => (
                          <SortableCard
                            key={item.id}
                            item={item}
                            enabled={editing && !pending}
                          >
                            {(handle) => (
                              <LinkCard
                                link={item.link}
                                item={item}
                                personal={item.personal}
                                editing={editing}
                                favorite={item.favorite}
                                dragHandle={handle}
                                onFavorite={() => void toggleFavorite(item)}
                                onEdit={() =>
                                  openDialog({ kind: "style", item })
                                }
                                onRemove={() =>
                                  void mutate(
                                    `/me/dashboard/items/${item.id}`,
                                    "DELETE",
                                    { version: panel.version },
                                    "Removido do painel. O link continua disponível.",
                                  )
                                }
                                onMove={() =>
                                  openDialog({ kind: "move", item })
                                }
                                onBefore={
                                  editing
                                    ? () => moveRelative(item, -1)
                                    : undefined
                                }
                                onAfter={
                                  editing
                                    ? () => moveRelative(item, 1)
                                    : undefined
                                }
                              />
                            )}
                          </SortableCard>
                        ))}
                      </div>
                      {!items.length && (
                        <Blank
                          title="Este grupo está esperando seus links"
                          description="Adicione um link pessoal ou escolha um recurso no catálogo da empresa."
                          action={
                            <Button
                              variant="outline"
                              onClick={() => setAdding(true)}
                            >
                              Adicionar um link
                            </Button>
                          }
                        />
                      )}
                    </SortableContext>
                  )}
                </SortableGroup>
              );
            })}
          </div>
        </SortableContext>
      </DndContext>
      {!panel.items.some(matches) && (search || favoritesOnly) && (
        <Blank
          title={
            search
              ? "Nenhum link encontrado"
              : "Guarde seus primeiros favoritos"
          }
          description={
            search
              ? "Tente outro nome, descrição ou endereço."
              : "Use a estrela de um cartão para encontrá-lo aqui."
          }
        />
      )}
      <Button
        variant="ghost"
        onClick={() => {
          setEditing(true);
          openDialog({ kind: "group" });
        }}
      >
        <FolderPlus data-icon="inline-start" />
        Criar um grupo
      </Button>
      <LinkEditor
        key={adding ? "new-open" : "new-closed"}
        open={adding}
        onClose={() => setAdding(false)}
        sections={panel.sections}
      />
      <Dialog
        open={!!dialog}
        onOpenChange={(value) => {
          if (!value) setDialog(undefined);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {dialog?.kind === "group"
                ? dialog.groupId
                  ? "Editar grupo"
                  : "Criar um grupo"
                : dialog?.kind === "move"
                  ? "Mover para outro grupo"
                  : "Seu cartão, do seu jeito"}
            </DialogTitle>
            <DialogDescription>
              Esta alteração afeta apenas o seu painel.
            </DialogDescription>
          </DialogHeader>
          <form id="panel-dialog" onSubmit={submitDialog}>
            <FieldGroup>
              {dialog?.kind === "group" ? (
                <>
                  <TextField
                    field="name"
                    label="Nome do grupo"
                    defaultValue={
                      panel.sections.find((s) => s.id === dialog.groupId)?.name
                    }
                    required
                    maxLength={60}
                  />
                  {dialog.groupId && (
                    <TextField
                      field="groupColor"
                      label="Cor do grupo"
                      type="color"
                      defaultValue={
                        panel.sections.find((s) => s.id === dialog.groupId)
                          ?.color || "#277254"
                      }
                    />
                  )}
                </>
              ) : dialog?.kind === "move" ? (
                <MoveField
                  sections={panel.sections}
                  current={dialog.item?.dashboardSectionId}
                />
              ) : (
                <>
                  <TextField
                    field="labelOverride"
                    label="Nome no meu painel"
                    defaultValue={
                      dialog?.item?.labelOverride || dialog?.item?.link.title
                    }
                    required
                    maxLength={100}
                  />
                  <IconPicker value={styleIcon} onChange={setStyleIcon} />
                  <CardAppearanceFields
                    style={{
                      ...dialog?.item?.link.style,
                      ...dialog?.item?.styleOverrides,
                    }}
                  />
                  <TextField
                    field="background"
                    label="Cor do cartão"
                    type="color"
                    defaultValue={
                      dialog?.item?.styleOverrides.background ||
                      dialog?.item?.link.style.background ||
                      "#e6f3df"
                    }
                  />
                </>
              )}
            </FieldGroup>
          </form>
          {mutationError && (
            <>
              <Failure error={mutationError} />
              {mutationError.code === "VERSION_CONFLICT" && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setDialog((previous) =>
                      previous
                        ? { ...previous, version: panel.version }
                        : undefined,
                    );
                    setMutationError(undefined);
                  }}
                >
                  Usar versão atual e manter estes campos
                </Button>
              )}
            </>
          )}
          <DialogFooter>
            {dialog?.kind === "style" && dialog.item && (
              <Button
                variant="outline"
                disabled={pending}
                onClick={async () => {
                  if (
                    await mutate(
                      `/me/dashboard/items/${dialog.item!.id}`,
                      "PATCH",
                      {
                        version: dialog.version,
                        labelOverride: null,
                        styleOverrides: {
                          background: null,
                          color: null,
                          icon: null,
                          border: null,
                          radius: null,
                          shadow: null,
                        },
                      },
                      "Estilo da empresa restaurado.",
                    )
                  )
                    setDialog(undefined);
                }}
              >
                Usar estilo de origem
              </Button>
            )}
            <Button variant="outline" onClick={() => setDialog(undefined)}>
              Cancelar
            </Button>
            <Button type="submit" form="panel-dialog" disabled={pending}>
              Salvar
            </Button>
          </DialogFooter>
          {dialog?.kind === "group" &&
            dialog.groupId &&
            !panel.sections.find((s) => s.id === dialog.groupId)?.isDefault && (
              <Button
                variant="destructive"
                disabled={pending}
                onClick={async () => {
                  const target = panel.sections.find((s) => s.isDefault)!;
                  if (
                    await mutate(
                      `/me/dashboard/sections/${dialog.groupId}`,
                      "DELETE",
                      { version: panel.version, targetSectionId: target.id },
                      "Grupo removido. Os itens foram movidos para Geral.",
                    )
                  )
                    setDialog(undefined);
                }}
              >
                Remover grupo e mover links para Geral
              </Button>
            )}
        </DialogContent>
      </Dialog>
    </>
  );
}
function MoveField({
  sections,
  current,
}: {
  sections: DashboardData["sections"];
  current?: string;
}) {
  const [value, setValue] = useState(current || sections[0].id);
  return (
    <>
      <Choice
        label="Grupo de destino"
        value={value}
        options={sections.map((s) => ({ value: s.id, label: s.name }))}
        onChange={setValue}
      />
      <input type="hidden" name="target" value={value} />
    </>
  );
}
